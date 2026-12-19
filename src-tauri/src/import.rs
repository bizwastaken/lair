//! One-time import of an Obsidian vault into a Lair world.
//!
//! Each Markdown note becomes a page. The frontmatter `type` (or `kind`) picks
//! the Lair type, the other frontmatter becomes properties, and the file name
//! becomes the title. Obsidian-only blocks (Meta Bind infoboxes, Bases and
//! Dataview queries) are removed because Lair shows that information itself.
//! Images referenced by `art`/`banner`/`image` are copied into `<world>/assets/`.

use crate::db::{Db, Page};
use once_cell::sync::Lazy;
use regex::Regex;
use serde::Serialize;
use serde_json::{Map, Value};
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use walkdir::WalkDir;

#[derive(Serialize, Default, Debug)]
pub struct ImportReport {
    /// True when a Calendarium calendar was found and saved as the world's calendar.
    pub calendar: bool,
    pub imported: usize,
    pub updated: usize,
    pub skipped: usize,
    /// The Wayfarer compendium was copied into the world folder.
    pub compendium: bool,
    /// The shared library folder that was set from the vault, if any.
    pub library: Option<String>,
    pub images: usize,
    /// Obsidian .canvas files brought in as boards.
    pub boards: usize,
    pub by_type: HashMap<String, usize>,
}

const SKIP_DIRS: &[&str] = &[".obsidian", ".trash", "templates", "template", ".git", "node_modules"];

/// Map an Obsidian `type:`/`kind:` value to a Lair type id and optional subtype.
pub fn map_type(raw: &str) -> (&'static str, &'static str) {
    match raw.trim().to_lowercase().as_str() {
        "npc" | "character" | "person" => ("character", "NPC"),
        "pc" | "player" | "party" | "party member" | "partymember" => ("character", "Party member"),
        "villain" | "bbeg" => ("character", "Villain"),
        "location" | "place" | "poi" => ("location", ""),
        "region" | "area" => ("location", "Region"),
        "city" | "town" | "village" | "settlement" => ("location", "Settlement"),
        "shop" | "store" | "tavern" | "inn" => ("location", "Shop"),
        "dungeon" | "lair" => ("location", "Dungeon"),
        "faction" | "organization" | "organisation" | "guild" => ("faction", ""),
        "quest" | "mission" => ("quest", ""),
        "session" | "sessionnote" | "session note" => ("session", ""),
        "item" | "magic item" | "loot" => ("item", ""),
        "creature" | "monster" | "beast" => ("creature", ""),
        "event" => ("event", ""),
        _ => ("lore", ""),
    }
}

/// Some vaults use `type: party` as a category for everything the party owns or chases
/// (quests, items, vehicles) and put the real kind in `kind:`. Players use `type: player`.
pub fn resolve_type(type_raw: &str, kind_raw: &str, rel_path: &str) -> (&'static str, &'static str) {
    if type_raw.trim().eq_ignore_ascii_case("party") {
        let by_kind = map_type(kind_raw);
        if by_kind.0 != "lore" {
            return by_kind;
        }
        if rel_path.contains("quest") {
            return ("quest", "");
        }
        if ["possession", "item", "vehicle", "loot", "inventory"].iter().any(|w| rel_path.contains(w)) {
            return ("item", "");
        }
        if rel_path.contains("player") {
            return ("character", "Party member");
        }
        return ("lore", "");
    }
    map_type(type_raw)
}

static FRONTMATTER: Lazy<Regex> = Lazy::new(|| Regex::new(r"(?s)\A---\r?\n(.*?)\r?\n---\r?\n?").unwrap());
static BLANK_RUN: Lazy<Regex> = Lazy::new(|| Regex::new(r"\n[ \t]*(?:\r?\n[ \t]*){2,}").unwrap());
static CODE_QUERY: Lazy<Regex> = Lazy::new(|| Regex::new(r"(?s)```(?:base|dataview|dataviewjs|meta-bind[\w-]*)\r?\n.*?```\r?\n?").unwrap());
static HINT: Lazy<Regex> = Lazy::new(|| Regex::new(r#"(?s)<small class="section-hint">.*?</small>\r?\n?"#).unwrap());
static BODY_IMAGE: Lazy<Regex> =
    Lazy::new(|| Regex::new(r"(?i)!\[\[([^\]|#]+\.(?:png|jpe?g|gif|webp|svg|avif))(\|[^\]]*)?\]\]").unwrap());
static EMBED_LINK: Lazy<Regex> = Lazy::new(|| Regex::new(r"!?\[\[([^\]|#]+)").unwrap());

/// Drop callout blocks that only hold Meta Bind VIEW fields (the old infoboxes).
fn strip_metabind_callouts(body: &str) -> String {
    let mut out = Vec::new();
    let lines: Vec<&str> = body.lines().collect();
    let mut i = 0;
    while i < lines.len() {
        let line = lines[i];
        if line.trim_start().starts_with("> [!") {
            let start = i;
            let mut j = i + 1;
            while j < lines.len() && lines[j].trim_start().starts_with('>') {
                j += 1;
            }
            let block = lines[start..j].join("\n");
            if block.contains("VIEW[") || block.contains("INPUT[") {
                i = j;
                while i < lines.len() && lines[i].trim().is_empty() && out.last().map_or(true, |l: &&str| l.trim().is_empty()) {
                    i += 1;
                }
                continue;
            }
        }
        out.push(line);
        i += 1;
    }
    out.join("\n")
}

pub fn clean_body(body: &str) -> String {
    let b = CODE_QUERY.replace_all(body, "");
    let b = HINT.replace_all(&b, "");
    let b = strip_metabind_callouts(&b);
    let b = b.replace("`VIEW[", "`").replace("`INPUT[", "`");
    BLANK_RUN.replace_all(b.trim(), "\n\n").to_string() + "\n"
}

/// Copy images embedded in a note body (`![[map.png]]`) into the world's assets and point the embed there.
fn copy_body_images(body: &str, files: &HashMap<String, PathBuf>, assets: &Path, report: &mut ImportReport) -> Result<String, String> {
    let mut err = None;
    let out = BODY_IMAGE.replace_all(body, |c: &regex::Captures| {
        let fname = Path::new(c[1].trim()).file_name().map(|f| f.to_string_lossy().to_lowercase()).unwrap_or_default();
        let Some(src) = files.get(&fname) else { return c[0].to_string() };
        let dest = assets.join(src.file_name().unwrap());
        if !dest.exists() {
            if let Err(e) = std::fs::create_dir_all(assets).and_then(|_| std::fs::copy(src, &dest)) {
                err = Some(e.to_string());
                return c[0].to_string();
            }
            report.images += 1;
        }
        format!("![[assets/{}{}]]", src.file_name().unwrap().to_string_lossy(), c.get(2).map(|m| m.as_str()).unwrap_or(""))
    });
    match err {
        Some(e) => Err(e),
        None => Ok(out.into_owned()),
    }
}

fn yaml_to_json(v: serde_yaml::Value) -> Value {
    serde_json::to_value(v).unwrap_or(Value::Null)
}

fn first_link_target(v: &Value) -> Option<String> {
    let s = match v {
        Value::String(s) => s.clone(),
        Value::Array(a) => a.first()?.as_str()?.to_string(),
        _ => return None,
    };
    EMBED_LINK.captures(&s).map(|c| c[1].trim().to_string()).or_else(|| Some(s.trim().to_string())).filter(|s| !s.is_empty())
}

/// Convert Calendarium's default calendar into Lair's calendar format, plus its current date as "YYYY-MM-DD".
pub fn convert_calendarium(data: &Value) -> Option<(Value, String)> {
    let cals = data.get("calendars")?.as_array()?;
    let default_id = data.get("defaultCalendar").and_then(|v| v.as_str());
    let cal = cals
        .iter()
        .find(|c| default_id.is_some() && c.get("id").and_then(|v| v.as_str()) == default_id)
        .or_else(|| cals.first())?;
    let st = cal.get("static")?;
    let names = |key: &str| -> Vec<Value> {
        st.get(key)
            .and_then(|v| v.as_array())
            .map(|a| a.iter().filter_map(|w| w.get("name").cloned()).collect())
            .unwrap_or_default()
    };
    let months: Vec<Value> = st
        .get("months")?
        .as_array()?
        .iter()
        .filter(|m| m.get("type").and_then(|t| t.as_str()).unwrap_or("month") == "month")
        .map(|m| serde_json::json!({ "name": m.get("name").cloned().unwrap_or_default(), "length": m.get("length").and_then(|l| l.as_i64()).unwrap_or(30) }))
        .collect();
    let moons: Vec<Value> = st
        .get("moons")
        .and_then(|v| v.as_array())
        .map(|a| {
            a.iter()
                .map(|m| serde_json::json!({ "name": m.get("name").cloned().unwrap_or_default(), "cycle": m.get("cycle").and_then(|c| c.as_f64()).unwrap_or(30.0), "offset": m.get("offset").and_then(|c| c.as_f64()).unwrap_or(0.0) }))
                .collect()
        })
        .unwrap_or_default();
    let eras: Vec<Value> = st
        .get("eras")
        .and_then(|v| v.as_array())
        .map(|a| {
            a.iter()
                .map(|e| {
                    let starting = e.get("isStartingEra").and_then(|b| b.as_bool()).unwrap_or(false);
                    let start = if starting { -1_000_000_000 } else { e.pointer("/date/year").and_then(|y| y.as_i64()).unwrap_or(1) };
                    serde_json::json!({ "name": e.get("name").cloned().unwrap_or_default(), "format": e.get("format").cloned().unwrap_or(Value::String("{{year}}".into())), "start": start })
                })
                .collect()
        })
        .unwrap_or_default();
    let calendar = serde_json::json!({
        "name": cal.get("name").cloned().unwrap_or(Value::String("Calendar".into())),
        "weekdays": names("weekdays"),
        "months": months,
        "moons": moons,
        "eras": eras,
        "firstWeekDay": st.get("firstWeekDay").and_then(|v| v.as_i64()).unwrap_or(0),
        "overflow": st.get("overflow").and_then(|v| v.as_bool()).unwrap_or(true),
    });
    let cur = cal.get("current")?;
    let today = format!(
        "{}-{:02}-{:02}",
        cur.get("year").and_then(|v| v.as_i64()).unwrap_or(1),
        cur.get("month").and_then(|v| v.as_i64()).unwrap_or(0) + 1,
        cur.get("day").and_then(|v| v.as_i64()).unwrap_or(1)
    );
    Some((calendar, today))
}

/// Import every note under `vault` into `db`. Pages with the same title and type are updated, not duplicated.
pub fn import_vault(db: &mut Db, vault: &Path, world_dir: &Path) -> Result<ImportReport, String> {
    if !vault.is_dir() {
        return Err(format!("{} is not a folder", vault.display()));
    }
    let mut report = ImportReport::default();

    // Index every file name so image references like [[Soren.jpg]] can be found anywhere in the vault.
    let mut files: HashMap<String, PathBuf> = HashMap::new();
    let mut notes: Vec<PathBuf> = Vec::new();
    let mut canvases: Vec<PathBuf> = Vec::new();
    let walker = WalkDir::new(vault).into_iter().filter_entry(|e| {
        let name = e.file_name().to_string_lossy().to_lowercase();
        !(e.file_type().is_dir() && e.depth() > 0 && (SKIP_DIRS.contains(&name.as_str()) || name.starts_with('.')))
    });
    for entry in walker.flatten() {
        if !entry.file_type().is_file() {
            continue;
        }
        let p = entry.path().to_path_buf();
        files.insert(entry.file_name().to_string_lossy().to_lowercase(), p.clone());
        if p.extension().and_then(|e| e.to_str()).map(|e| e.eq_ignore_ascii_case("md")).unwrap_or(false) {
            notes.push(p);
        } else if p.extension().and_then(|e| e.to_str()).map(|e| e.eq_ignore_ascii_case("canvas")).unwrap_or(false) {
            canvases.push(p);
        }
    }

    // Different generator folders can each have a Looks.md or Facts.md.
    // Never let one overwrite the other (or a Lore page) on a repeat import.
    let is_table = |path: &str| path.split('/').any(|part| part.eq_ignore_ascii_case("Roll Tables"));
    let pages = db.list_pages()?;
    let tables_by_path: HashMap<String, String> = pages.iter()
        .filter(|p| is_table(&p.obsidian_path))
        .map(|p| (p.obsidian_path.to_lowercase(), p.id.clone()))
        .collect();
    let existing: HashMap<(String, String), String> = pages
        .into_iter()
        .filter(|p| !is_table(&p.obsidian_path))
        .map(|p| ((p.type_id.clone(), p.title.to_lowercase()), p.id))
        .collect();
    let assets = world_dir.join("assets");

    // (page id, folder name) so parents can be linked after every page exists.
    let mut folders: Vec<(String, String)> = Vec::new();

    for path in notes {
        let Ok(raw) = std::fs::read_to_string(&path) else {
            report.skipped += 1;
            continue;
        };
        let title = path.file_stem().and_then(|s| s.to_str()).unwrap_or("Untitled").to_string();
        let (fm, body) = match FRONTMATTER.captures(&raw) {
            Some(c) => {
                let yaml: serde_yaml::Value = serde_yaml::from_str(&c[1]).unwrap_or(serde_yaml::Value::Null);
                (yaml_to_json(yaml), raw[c.get(0).unwrap().end()..].to_string())
            }
            None => (Value::Null, raw.clone()),
        };
        let mut props: Map<String, Value> = fm.as_object().cloned().unwrap_or_default();
        let type_raw = props
            .get("type")
            .or_else(|| props.get("kind"))
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let kind_raw = props.get("kind").and_then(|v| v.as_str()).unwrap_or("").to_string();
        let rel = path.strip_prefix(vault).unwrap_or(&path).to_string_lossy().to_lowercase();
        let (type_id, subtype) = resolve_type(&type_raw, &kind_raw, &rel);
        props.remove("type");
        props.remove("kind");
        let summary = props.remove("summary").and_then(|v| v.as_str().map(str::to_string)).unwrap_or_default();

        let mut banner = String::new();
        for key in ["art", "banner", "image", "cover"] {
            if let Some(v) = props.get(key) {
                if let Some(target) = first_link_target(v) {
                    let fname = Path::new(&target).file_name().map(|f| f.to_string_lossy().to_lowercase()).unwrap_or_default();
                    if fname.starts_with("placeholder") {
                        continue;
                    }
                    if let Some(src) = files.get(&fname) {
                        std::fs::create_dir_all(&assets).map_err(|e| e.to_string())?;
                        let dest = assets.join(src.file_name().unwrap());
                        if !dest.exists() {
                            std::fs::copy(src, &dest).map_err(|e| e.to_string())?;
                            report.images += 1;
                        }
                        banner = format!("assets/{}", src.file_name().unwrap().to_string_lossy());
                        break;
                    }
                }
            }
        }

        let folder = path
            .parent()
            .filter(|p| *p != vault)
            .and_then(|p| p.file_name())
            .map(|f| f.to_string_lossy().to_string())
            .unwrap_or_default();
        if let Ok(rel) = path.strip_prefix(vault) {
            props.insert("obsidian_path".into(), Value::String(rel.to_string_lossy().replace('\\', "/")));
        }

        let key = (type_id.to_string(), title.to_lowercase());
        let source = props.get("obsidian_path").and_then(Value::as_str).unwrap_or("");
        let id = if is_table(source) {
            tables_by_path.get(&source.to_lowercase())
        } else {
            existing.get(&key)
        }.cloned().unwrap_or_default();
        let is_update = !id.is_empty();
        let page = Page {
            id,
            type_id: type_id.into(),
            title: title.clone(),
            subtype: subtype.into(),
            parent_id: None,
            icon: String::new(),
            banner,
            summary,
            props: Value::Object(props),
            body: copy_body_images(&clean_body(&body), &files, &assets, &mut report)?,
            pinned: false,
            created: 0,
            updated: 0,
        };
        let saved = db.save_page(page)?;
        if is_update {
            report.updated += 1;
        } else {
            report.imported += 1;
        }
        *report.by_type.entry(type_id.to_string()).or_default() += 1;
        if !folder.is_empty() {
            folders.push((saved.id, folder));
        }
    }

    // Obsidian canvases become boards. Note cards point at pages by title; images are copied.
    for path in canvases {
        let Some(mut data) = std::fs::read_to_string(&path).ok().and_then(|s| serde_json::from_str::<Value>(&s).ok()) else {
            report.skipped += 1;
            continue;
        };
        if let Some(nodes) = data.get_mut("nodes").and_then(|n| n.as_array_mut()) {
            for node in nodes.iter_mut() {
                if node.get("type").and_then(|t| t.as_str()) != Some("file") {
                    continue;
                }
                let file = node.get("file").and_then(|f| f.as_str()).unwrap_or("").to_string();
                let fp = Path::new(&file);
                let ext = fp.extension().and_then(|e| e.to_str()).unwrap_or("").to_lowercase();
                let new_file = if ext == "md" {
                    fp.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_default()
                } else if ["png", "jpg", "jpeg", "webp", "gif", "svg"].contains(&ext.as_str()) {
                    let fname = fp.file_name().map(|f| f.to_string_lossy().to_lowercase()).unwrap_or_default();
                    match files.get(&fname) {
                        Some(src) => {
                            std::fs::create_dir_all(&assets).map_err(|e| e.to_string())?;
                            let dest = assets.join(src.file_name().unwrap());
                            if !dest.exists() {
                                std::fs::copy(src, &dest).map_err(|e| e.to_string())?;
                                report.images += 1;
                            }
                            format!("assets/{}", src.file_name().unwrap().to_string_lossy())
                        }
                        None => file.clone(),
                    }
                } else {
                    file.clone()
                };
                node["file"] = Value::String(new_file);
            }
        }
        let name = path.file_stem().and_then(|s| s.to_str()).unwrap_or("Board").to_string();
        let id = db.board_by_name(&name)?.unwrap_or_default();
        db.save_board(crate::db::Board { id, name, data, updated: 0 })?;
        report.boards += 1;
    }

    // Calendarium's calendar and current date become the world's calendar.
    let cal_path = vault.join(".obsidian").join("plugins").join("calendarium").join("data.json");
    if let Some((calendar, today)) = std::fs::read_to_string(&cal_path)
        .ok()
        .and_then(|s| serde_json::from_str::<Value>(&s).ok())
        .and_then(|v| convert_calendarium(&v))
    {
        db.set_setting("calendar", &calendar)?;
        db.set_setting("today", &Value::String(today))?;
        report.calendar = true;
    }

    // Nest pages under a page named like their folder (Obojima NPCs are filed by region and place).
    let by_title: HashMap<String, String> = db.list_pages()?.into_iter().map(|p| (p.title.to_lowercase(), p.id)).collect();
    for (id, folder) in folders {
        if let Some(parent) = by_title.get(&folder.to_lowercase()) {
            if *parent != id {
                db.conn
                    .execute("UPDATE pages SET parent_id = ?1 WHERE id = ?2", rusqlite::params![parent, id])
                    .map_err(|e| e.to_string())?;
            }
        }
    }
    Ok(report)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tables_with_the_same_name_keep_separate_ids_on_reimport() {
        let root = std::env::temp_dir().join(format!("lair-import-{}", uuid::Uuid::new_v4()));
        let vault = root.join("vault");
        let world = root.join("world");
        for group in ["A", "B"] {
            let dir = vault.join("Assets/Roll Tables").join(group);
            std::fs::create_dir_all(&dir).unwrap();
            std::fs::write(dir.join("Looks.md"), format!("- {group}")).unwrap();
        }
        std::fs::write(vault.join("Looks.md"), "Outside").unwrap();
        let mut db = Db::open(&world.join("world.lair")).unwrap();
        assert_eq!(import_vault(&mut db, &vault, &world).unwrap().imported, 3);
        let before = db.list_pages().unwrap();
        std::fs::write(vault.join("Assets/Roll Tables/A/Looks.md"), "- Changed").unwrap();
        assert_eq!(import_vault(&mut db, &vault, &world).unwrap().updated, 3);
        assert_eq!(db.list_pages().unwrap().len(), 3);
        for p in before {
            let page = db.get_page(&p.id).unwrap().unwrap();
            let expected = match p.obsidian_path.as_str() {
                "Assets/Roll Tables/A/Looks.md" => "- Changed",
                "Assets/Roll Tables/B/Looks.md" => "- B",
                _ => "Outside",
            };
            assert_eq!(page.body.trim(), expected);
        }
    }

    #[test]
    fn imports_a_small_vault() {
        let root = std::env::temp_dir().join(format!("lair-import-{}", uuid::Uuid::new_v4()));
        let vault = root.join("vault");
        let world = root.join("world");
        std::fs::create_dir_all(vault.join("Places/Yatamon")).unwrap();
        std::fs::create_dir_all(vault.join(".obsidian")).unwrap();
        std::fs::create_dir_all(vault.join("Assets/Templates")).unwrap();
        std::fs::write(vault.join("Places/Yatamon.md"), "---\ntype: location\n---\nA port.\n\n![[soren.png|300]]\n").unwrap();
        std::fs::write(vault.join("soren.png"), [137u8, 80, 78, 71]).unwrap();
        std::fs::write(
            vault.join("Places/Yatamon/Soren Ferwake.md"),
            "---\ntype: npc\nstatus: Alive\nsummary: Retired Lantern\nlocation: \"[[Yatamon]]\"\nart: \"[[soren.png]]\"\n---\n> [!infobox]+ Soren\n> | **Role** | `VIEW[{role}][text]` |\n\n## At the Table\n\n- Polite.\n\n```base\nfilters: x\n```\n",
        )
        .unwrap();
        std::fs::write(vault.join("Assets/Templates/NPC.md"), "---\ntype: npc\n---\n").unwrap();
        std::fs::write(vault.join(".obsidian/x.md"), "ignored").unwrap();
        std::fs::write(
            vault.join("Plot.canvas"),
            r#"{"nodes":[{"id":"a","type":"file","file":"Places/Yatamon.md","x":0,"y":0,"width":300,"height":200},{"id":"b","type":"file","file":"soren.png","x":400,"y":0,"width":200,"height":200},{"id":"c","type":"text","text":"Clue","x":0,"y":300,"width":200,"height":80}],"edges":[{"id":"e","fromNode":"a","toNode":"c"}]}"#,
        )
        .unwrap();

        let mut db = Db::open(&world.join("world.lair")).unwrap();
        let r = import_vault(&mut db, &vault, &world).unwrap();
        assert_eq!(r.imported, 2, "{r:?}");
        assert_eq!(r.images, 1);
        let pages = db.list_pages().unwrap();
        let soren = pages.iter().find(|p| p.title == "Soren Ferwake").unwrap();
        let yat = pages.iter().find(|p| p.title == "Yatamon").unwrap();
        assert!(db.get_page(&yat.id).unwrap().unwrap().body.contains("![[assets/soren.png|300]]"));
        let yatamon = pages.iter().find(|p| p.title == "Yatamon").unwrap();
        assert_eq!(soren.type_id, "character");
        assert_eq!(soren.subtype, "NPC");
        assert_eq!(soren.summary, "Retired Lantern");
        assert_eq!(soren.banner, "assets/soren.png");
        assert_eq!(soren.parent_id.as_deref(), Some(yatamon.id.as_str()));
        let full = db.get_page(&soren.id).unwrap().unwrap();
        assert!(!full.body.contains("VIEW["), "{}", full.body);
        assert!(!full.body.contains("```base"));
        assert!(full.body.starts_with("## At the Table"));
        assert_eq!(full.props["status"], "Alive");
        assert_eq!(db.backlinks(&yatamon.id).unwrap().len(), 1);

        assert!(!r.calendar);
        assert_eq!(r.boards, 1);
        let boards = db.list_boards().unwrap();
        let board = db.get_board(&boards[0].id).unwrap().unwrap();
        assert_eq!(board.name, "Plot");
        assert_eq!(board.data["nodes"][0]["file"], "Yatamon");
        assert_eq!(board.data["nodes"][1]["file"], "assets/soren.png");

        // Running it again updates instead of duplicating.
        let r2 = import_vault(&mut db, &vault, &world).unwrap();
        assert_eq!((r2.imported, r2.updated), (0, 2));
        assert_eq!(db.list_pages().unwrap().len(), 2);
        assert_eq!(db.list_boards().unwrap().len(), 1);
    }

    #[test]
    fn party_category_uses_kind_or_folder() {
        assert_eq!(resolve_type("party", "Quest", "party/quests/a.md"), ("quest", ""));
        assert_eq!(resolve_type("party", "Rod", "party/possessions/item references/rod.md"), ("item", ""));
        assert_eq!(resolve_type("party", "First Age Kei Truck", "party/possessions/vehicles/kei.md"), ("item", ""));
        assert_eq!(resolve_type("player", "", "party/players/toro.md"), ("character", "Party member"));
        assert_eq!(clean_body("a\n\n\n\n\nb"), "a\n\nb\n");
    }

    #[test]
    fn converts_calendarium() {
        let data = serde_json::json!({
            "defaultCalendar": "a",
            "calendars": [{
                "id": "a", "name": "Lantern Calendar",
                "current": { "day": 11, "month": 9, "year": 1989 },
                "static": {
                    "weekdays": [{ "name": "Seedsday" }, { "name": "Germsday" }],
                    "months": [{ "name": "Blazingbloom", "length": 30, "type": "month" }, { "name": "Feast", "length": 1, "type": "intercalary" }],
                    "moons": [{ "name": "Lunari", "cycle": 30, "offset": 15 }],
                    "eras": [{ "name": "AU", "format": "{{abs_year}} AU", "isStartingEra": true }, { "name": "PN", "format": "{{year}} PN", "date": { "year": 1 } }],
                    "firstWeekDay": 0, "overflow": true
                }
            }]
        });
        let (cal, today) = convert_calendarium(&data).unwrap();
        assert_eq!(today, "1989-10-11");
        assert_eq!(cal["months"].as_array().unwrap().len(), 1);
        assert_eq!(cal["weekdays"][1], "Germsday");
        assert_eq!(cal["eras"][1]["start"], 1);
        assert_eq!(cal["moons"][0]["cycle"], 30.0);
    }
}
