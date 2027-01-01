//! Lair's storage layer: one SQLite file per world, with full-text search.
//!
//! Everything the UI needs goes through the small set of functions here, which
//! `lib.rs` exposes as Tauri commands. The browser fallback in
//! `src/lib/api/local.ts` mirrors this behaviour, so keep the two in step.

use once_cell::sync::Lazy;
use regex::Regex;
use rusqlite::{params, Connection, OpenFlags, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::path::{Path, PathBuf};

pub type Result<T> = std::result::Result<T, String>;

fn e<E: std::fmt::Display>(err: E) -> String {
    err.to_string()
}

const SCHEMA: &str = r#"
CREATE TABLE IF NOT EXISTS note_files (id TEXT PRIMARY KEY,category TEXT NOT NULL,filename TEXT NOT NULL,digest TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS note_exports (id TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS types (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  plural TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '',
  subtypes TEXT NOT NULL DEFAULT '[]',
  fields TEXT NOT NULL DEFAULT '[]',
  body_template TEXT NOT NULL DEFAULT '',
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS pages (
  id TEXT PRIMARY KEY,
  type_id TEXT NOT NULL,
  title TEXT NOT NULL,
  subtype TEXT NOT NULL DEFAULT '',
  parent_id TEXT,
  icon TEXT NOT NULL DEFAULT '',
  banner TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  props TEXT NOT NULL DEFAULT '{}',
  body TEXT NOT NULL DEFAULT '',
  pinned INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS note_versions (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  page_id TEXT NOT NULL,
  title TEXT NOT NULL,
  stamp INTEGER NOT NULL,
  deleted INTEGER NOT NULL,
  snapshot TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS version_page ON note_versions(page_id, seq);
CREATE INDEX IF NOT EXISTS pages_type ON pages(type_id);
CREATE INDEX IF NOT EXISTS pages_title ON pages(title COLLATE NOCASE);
CREATE TABLE IF NOT EXISTS links (src TEXT NOT NULL, dst TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS links_src ON links(src);
CREATE INDEX IF NOT EXISTS links_dst ON links(dst);
CREATE TABLE IF NOT EXISTS relations (
  id TEXT PRIMARY KEY,
  a TEXT NOT NULL,
  b TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  attitude TEXT NOT NULL DEFAULT 'neutral',
  note TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS boards (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  data TEXT NOT NULL DEFAULT '{}',
  updated INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS maps (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  image TEXT NOT NULL DEFAULT '',
  data TEXT NOT NULL DEFAULT '{}',
  updated INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS battlemaps (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  image TEXT NOT NULL DEFAULT ''
);
CREATE TRIGGER IF NOT EXISTS note_insert AFTER INSERT ON pages BEGIN INSERT INTO note_exports SELECT new.id WHERE NOT EXISTS(SELECT 1 FROM note_exports WHERE id=new.id); END;
CREATE TRIGGER IF NOT EXISTS note_update AFTER UPDATE ON pages BEGIN INSERT INTO note_exports SELECT new.id WHERE NOT EXISTS(SELECT 1 FROM note_exports WHERE id=new.id); END;
CREATE TRIGGER IF NOT EXISTS note_delete AFTER DELETE ON pages BEGIN INSERT INTO note_exports SELECT old.id WHERE NOT EXISTS(SELECT 1 FROM note_exports WHERE id=old.id); END;
CREATE TRIGGER IF NOT EXISTS note_group AFTER UPDATE OF plural ON types WHEN old.plural<>new.plural BEGIN
  INSERT INTO note_exports SELECT id FROM pages WHERE type_id=new.id AND id NOT IN (SELECT id FROM note_exports);
END;
CREATE VIRTUAL TABLE IF NOT EXISTS pages_fts USING fts5(id UNINDEXED, title, summary, body, tokenize='porter unicode61');
"#;

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct PageType {
    pub id: String,
    pub name: String,
    pub plural: String,
    #[serde(default)]
    pub icon: String,
    #[serde(default)]
    pub color: String,
    #[serde(default)]
    pub subtypes: Value,
    #[serde(default)]
    pub fields: Value,
    #[serde(default)]
    pub body_template: String,
    #[serde(default)]
    pub sort: i64,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct PageSummary {
    pub id: String,
    pub type_id: String,
    pub title: String,
    pub subtype: String,
    pub parent_id: Option<String>,
    pub icon: String,
    pub banner: String,
    pub summary: String,
    pub pinned: bool,
    pub updated: i64,
    /// In-world date (`fc-date`) and end date (`fc-end`, for periods), "" when unset.
    pub date: String,
    pub end: String,
    /// Original note path for folder-based tools. Empty for native pages.
    #[serde(default)]
    pub obsidian_path: String,
    #[serde(default)]
    pub handout: bool,
    #[serde(default)]
    pub stat_only: bool,
    /// Property names that point at the requested note, on backlink results only.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub via: Vec<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Page {
    #[serde(default)]
    pub id: String,
    pub type_id: String,
    pub title: String,
    #[serde(default)]
    pub subtype: String,
    #[serde(default)]
    pub parent_id: Option<String>,
    #[serde(default)]
    pub icon: String,
    #[serde(default)]
    pub banner: String,
    #[serde(default)]
    pub summary: String,
    #[serde(default)]
    pub props: Value,
    #[serde(default)]
    pub body: String,
    #[serde(default)]
    pub pinned: bool,
    #[serde(default)]
    pub created: i64,
    #[serde(default)]
    pub updated: i64,
}

/// An infinite canvas. `data` is JSON Canvas (Obsidian's format): {nodes, edges}, plus `view`.
#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Board {
    #[serde(default)]
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub data: Value,
    #[serde(default)]
    pub updated: i64,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct BoardSummary {
    pub id: String,
    pub name: String,
    pub updated: i64,
    pub nodes: i64,
}

/// A map image with pins. `data` is {pins: [{id, x, y, title?, map?, label?, color?}]}; x and y are 0..1.
/// A pin points at a page (by title) and/or another map (by id), which is how maps nest.
#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct WorldMap {
    #[serde(default)]
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub image: String,
    #[serde(default)]
    pub data: Value,
    #[serde(default)]
    pub updated: i64,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct BattleMap {
    #[serde(default)]
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub image: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct MapSummary {
    #[serde(default)]
    pub category: String,
    #[serde(default)]
    pub caption: String,
    pub id: String,
    pub name: String,
    pub image: String,
    pub updated: i64,
    pub pins: i64,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Relation {
    #[serde(default)]
    pub id: String,
    pub a: String,
    pub b: String,
    #[serde(default)]
    pub label: String,
    #[serde(default)]
    pub attitude: String,
    #[serde(default)]
    pub note: String,
}

#[derive(Serialize, Clone, Debug)]
pub struct SearchHit {
    pub id: String,
    pub title: String,
    pub type_id: String,
    pub snippet: String,
}

#[derive(Serialize, Clone, Debug)]
pub struct Graph {
    pub nodes: Vec<PageSummary>,
    pub edges: Vec<(String, String)>,
}

/// Everything the lists show about a note, without its text. Read with `Db::summaries`.
const SUMMARIES: &str = "SELECT id, type_id, title, subtype, parent_id, icon, banner, summary, pinned, updated, COALESCE(CAST(json_extract(props, '$.\"fc-date\"') AS TEXT), ''), COALESCE(CAST(json_extract(props, '$.\"fc-end\"') AS TEXT), ''), COALESCE(CAST(json_extract(props, '$.obsidian_path') AS TEXT), ''), json_type(props, '$._handout') IS 'object', body = '' AND banner = '' AND summary LIKE '% · CR %' FROM pages";

static WIKILINK: Lazy<Regex> = Lazy::new(|| Regex::new(r"\[\[([^\]\|#]+)(?:#[^\]\|]*)?(?:\|[^\]]*)?\]\]").unwrap());

/// Titles linked from a page body and from any string property values.
pub fn extract_links(body: &str, props: &Value) -> Vec<String> {
    let mut out: Vec<String> = WIKILINK
        .captures_iter(body)
        .map(|c| c[1].trim().to_lowercase())
        .collect();
    fn walk(v: &Value, out: &mut Vec<String>) {
        match v {
            Value::String(s) => out.extend(WIKILINK.captures_iter(s).map(|c| c[1].trim().to_lowercase())),
            Value::Array(a) => a.iter().for_each(|x| walk(x, out)),
            Value::Object(o) => o.values().for_each(|x| walk(x, out)),
            _ => {}
        }
    }
    walk(props, &mut out);
    out.sort();
    out.dedup();
    out
}

/// Text with every link to one title pointed at another. Headings and shown words are kept.
/// Keep in step with relinkText in src/lib/links.ts.
fn relink(text: &str, from: &str, to: &str) -> String {
    let was = from.trim().to_lowercase();
    WIKILINK
        .replace_all(text, |c: &regex::Captures| {
            let (all, title) = (c.get(0).unwrap(), c.get(1).unwrap());
            if title.as_str().trim().to_lowercase() == was {
                format!("[[{to}{}", &all.as_str()[title.end() - all.start()..])
            } else {
                all.as_str().to_string()
            }
        })
        .into_owned()
}

/// The same for every string inside a JSON value. True when something changed.
fn relink_value(value: &mut Value, from: &str, to: &str) -> bool {
    match value {
        Value::String(s) => {
            let next = relink(s, from, to);
            let changed = next != *s;
            *s = next;
            changed
        }
        Value::Array(list) => list.iter_mut().fold(false, |any, v| relink_value(v, from, to) || any),
        Value::Object(map) => map.values_mut().fold(false, |any, v| relink_value(v, from, to) || any),
        _ => false,
    }
}

pub fn now() -> i64 {
    chrono::Utc::now().timestamp_millis()
}

pub struct Db {
    pub conn: Connection,
    pub path: PathBuf,
}

impl Db {
    /// Only an explicit New campaign may create a database. A missing drive may return later.
    pub fn campaign(dir: &Path, create: bool) -> Result<Db> {
        let path = dir.join("world.lair");
        if create {
            if path.exists() {
                return Err("This folder already holds a campaign. Use Open folder to continue it.".into());
            }
            std::fs::File::create_new(&path).map_err(e)?;
        } else if !path.is_file() {
            return Err("No world.lair found. Check the campaign folder or reconnect the drive.".into());
        }
        let db=Self::open(&path)?;
        db.conn.execute("INSERT OR IGNORE INTO note_exports SELECT id FROM pages WHERE id NOT IN (SELECT id FROM note_files)",[]).map_err(e)?;
        db.export_pending();
        Ok(db)
    }

    /// What a book's cover shows, read without changing the file. None when there is no world to read.
    pub fn cover(dir: &Path) -> Option<HashMap<String, Value>> {
        let path = dir.join("world.lair");
        if !path.is_file() {
            return None;
        }
        let read = || -> rusqlite::Result<HashMap<String, Value>> {
            let conn = Connection::open_with_flags(&path, OpenFlags::SQLITE_OPEN_READ_ONLY)?;
            conn.busy_timeout(std::time::Duration::from_millis(500))?;
            let mut st = conn.prepare("SELECT key, value FROM settings WHERE key IN ('name','kind','cover','coverText','banner','leather')")?;
            let rows = st.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))?;
            rows.map(|row| row.map(|(k, v)| (k, serde_json::from_str(&v).unwrap_or(Value::String(v))))).collect()
        };
        // The file is there even if it can't be read just now, so the book stays on the shelf under its folder's name.
        Some(read().unwrap_or_default())
    }

    pub fn open(path: &Path) -> Result<Db> {
        if let Some(dir) = path.parent() {
            std::fs::create_dir_all(dir).map_err(e)?;
        }
        let conn = Connection::open(path).map_err(e)?;
        // DELETE journal (not WAL) keeps the world a single file, which is safer on a USB stick.
        conn.execute_batch("PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON;").map_err(e)?;
        conn.execute_batch(SCHEMA).map_err(e)?;
        Self::separate_battlemaps(&conn)?;
        Ok(Db { conn, path: path.to_path_buf() })
    }

    /// Copy the world at `path` into `dir` once a day and keep the newest 14.
    /// Lair passes a folder on the computer's own drive, so losing the USB never loses the world.
    /// It reads a little at a time over its own connection, so the world can be used meanwhile.
    pub fn daily_backup(path: &Path, dir: &Path) -> Result<()> {
        std::fs::create_dir_all(dir).map_err(e)?;
        let stem = "world";
        let target = dir.join(format!("{}-{}.db", stem, chrono::Local::now().format("%Y-%m-%d")));
        if !target.exists() {
            // Named as a backup only once it is whole. A copy cut short is started again next time.
            let part = dir.join("unfinished.db");
            let _ = std::fs::remove_file(&part);
            if let Err(err) = Self::copy(path, &part) {
                let _ = std::fs::remove_file(&part);
                return Err(err);
            }
            std::fs::rename(&part, &target).map_err(e)?;
        }
        let mut files: Vec<_> = std::fs::read_dir(dir)
            .map_err(e)?
            .filter_map(|f| f.ok())
            .filter(|f| f.file_name().to_string_lossy().starts_with(stem))
            .collect();
        files.sort_by_key(|f| f.file_name());
        while files.len() > 14 {
            let f = files.remove(0);
            let _ = std::fs::remove_file(f.path());
        }
        Ok(())
    }

    /// A copy of the world as it was just before the app replaced itself. Only the newest is kept.
    pub fn backup_before_update(path: &Path, dir: &Path) -> Result<()> {
        std::fs::create_dir_all(dir).map_err(e)?;
        let part = dir.join("unfinished-update.db");
        let _ = std::fs::remove_file(&part);
        if let Err(err) = Self::copy(path, &part) {
            let _ = std::fs::remove_file(&part);
            return Err(err);
        }
        std::fs::rename(&part, dir.join("before-update.db")).map_err(e)
    }

    fn copy(path: &Path, to: &Path) -> Result<()> {
        let from = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY).map_err(e)?;
        let mut into = Connection::open(to).map_err(e)?;
        let copy = rusqlite::backup::Backup::new(&from, &mut into).map_err(e)?;
        // 1 MB at a time. A note saved in between restarts the copy, so it is always of one moment.
        copy.run_to_completion(256, std::time::Duration::from_millis(5), None).map_err(e)
    }

    // ---------- settings ----------

    pub fn settings(&self) -> Result<HashMap<String, Value>> {
        let mut st = self.conn.prepare("SELECT key, value FROM settings").map_err(e)?;
        let rows = st
            .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))
            .map_err(e)?;
        let mut out = HashMap::new();
        for row in rows {
            let (k, v) = row.map_err(e)?;
            out.insert(k, serde_json::from_str(&v).unwrap_or(Value::String(v)));
        }
        Ok(out)
    }

    pub fn set_setting(&self, key: &str, value: &Value) -> Result<()> {
        self.conn
            .execute(
                "INSERT INTO settings(key, value) VALUES(?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                params![key, value.to_string()],
            )
            .map_err(e)?;
        Ok(())
    }

    // ---------- types ----------

    pub fn list_types(&self) -> Result<Vec<PageType>> {
        let mut st = self
            .conn
            .prepare("SELECT id, name, plural, icon, color, subtypes, fields, body_template, sort FROM types ORDER BY sort, name")
            .map_err(e)?;
        let rows = st
            .query_map([], |r| {
                Ok(PageType {
                    id: r.get(0)?,
                    name: r.get(1)?,
                    plural: r.get(2)?,
                    icon: r.get(3)?,
                    color: r.get(4)?,
                    subtypes: serde_json::from_str(&r.get::<_, String>(5)?).unwrap_or(Value::Array(vec![])),
                    fields: serde_json::from_str(&r.get::<_, String>(6)?).unwrap_or(Value::Array(vec![])),
                    body_template: r.get(7)?,
                    sort: r.get(8)?,
                })
            })
            .map_err(e)?;
        rows.collect::<std::result::Result<_, _>>().map_err(e)
    }

    pub fn save_type(&self, mut t: PageType) -> Result<PageType> {
        if t.id.is_empty() {
            t.id = uuid::Uuid::new_v4().to_string();
        }
        self.conn
            .execute(
                "INSERT INTO types(id, name, plural, icon, color, subtypes, fields, body_template, sort)
                 VALUES(?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
                 ON CONFLICT(id) DO UPDATE SET name=excluded.name, plural=excluded.plural, icon=excluded.icon,
                   color=excluded.color, subtypes=excluded.subtypes, fields=excluded.fields,
                   body_template=excluded.body_template, sort=excluded.sort",
                params![t.id, t.name, t.plural, t.icon, t.color, t.subtypes.to_string(), t.fields.to_string(), t.body_template, t.sort],
            )
            .map_err(e)?;
        self.export_pending();
        Ok(t)
    }

    pub fn delete_type(&self, id: &str) -> Result<()> {
        let used: i64 = self
            .conn
            .query_row("SELECT COUNT(*) FROM pages WHERE type_id = ?1", params![id], |r| r.get(0))
            .map_err(e)?;
        if used > 0 {
            return Err(format!("{used} pages still use this type. Move or delete them first."));
        }
        self.conn.execute("DELETE FROM types WHERE id = ?1", params![id]).map_err(e)?;
        Ok(())
    }

    /// File notes under another type. Nothing else about them changes, not even when they were edited.
    /// Returns the notes that moved, so the move can be undone.
    pub fn move_notes(&mut self, ids: &[String], type_id: &str) -> Result<Vec<String>> {
        let tx = self.conn.transaction().map_err(e)?;
        let known: i64 = tx
            .query_row("SELECT COUNT(*) FROM types WHERE id = ?1", params![type_id], |r| r.get(0))
            .map_err(e)?;
        if known == 0 {
            return Err("That category does not exist.".into());
        }
        let mut moved = vec![];
        for id in ids {
            if tx.execute("UPDATE pages SET type_id = ?2 WHERE id = ?1 AND type_id <> ?2", params![id, type_id]).map_err(e)? > 0 {
                moved.push(id.clone());
            }
        }
        tx.commit().map_err(e)?;
        self.export_pending();
        Ok(moved)
    }

    // ---------- pages ----------

    pub fn list_pages(&self) -> Result<Vec<PageSummary>> {
        self.summaries(&format!("{SUMMARIES} ORDER BY title COLLATE NOCASE"), [])
    }

    fn summaries(&self, sql: &str, params: impl rusqlite::Params) -> Result<Vec<PageSummary>> {
        let mut st = self
            .conn
            .prepare(sql)
            .map_err(e)?;
        let rows = st
            .query_map(params, |r| {
                Ok(PageSummary {
                    id: r.get(0)?,
                    type_id: r.get(1)?,
                    title: r.get(2)?,
                    subtype: r.get(3)?,
                    parent_id: r.get(4)?,
                    icon: r.get(5)?,
                    banner: r.get(6)?,
                    summary: r.get(7)?,
                    pinned: r.get::<_, i64>(8)? != 0,
                    updated: r.get(9)?,
                    date: r.get(10)?,
                    end: r.get(11)?,
                    obsidian_path: r.get(12)?,
                    handout: r.get(13)?,
                    stat_only: r.get(14)?,
                    via: Vec::new(),
                })
            })
            .map_err(e)?;
        rows.collect::<std::result::Result<_, _>>().map_err(e)
    }

    // One local read for the Dashboard. Never haul portraits, custom banners
    // or the remaining property bags through IPC to find a few checklists.
    /// Status, text, whether the party knows and who gave it, for every note.
    pub fn thread_sources(&self) -> Result<Vec<(String, String, String, bool, String)>> {
        let mut st = self.conn.prepare(
            "SELECT id, COALESCE(CAST(json_extract(props,'$.status') AS TEXT),
             CAST(json_extract(props,'$.Status') AS TEXT), ''), body,
             COALESCE(json_type(props,'$.known')='true', 0),
             COALESCE(CAST(json_extract(props,'$.giver') AS TEXT), CAST(json_extract(props,'$.Giver') AS TEXT), '') FROM pages"
        ).map_err(e)?;
        let rows = st.query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?))).map_err(e)?;
        rows.collect::<std::result::Result<_, _>>().map_err(e)
    }

    /// The few properties that say who someone is and where they are, for every note.
    /// Portraits and other large properties stay out of it.
    pub fn note_facts(&self) -> Result<Vec<(String, String, Value)>> {
        let mut st = self.conn.prepare(
            "SELECT p.id, lower(j.key), j.type, CAST(j.value AS TEXT) FROM pages p, json_each(p.props) j
             WHERE lower(j.key) IN ('role','status','attitude','ancestry','aliases','faction','factions',
             'location','home','residence','settlement','region','where','poi','building','district','town','city',
             'province','kingdom','realm','continent','world','plane','continents','realms','regions',
             'provinces','settlements','districts','buildings','services','capital','keeper',
             'residents','inhabitants','locals','leaders','leader','ruler','owner','giver','habitat','influence','base','headquarters','territory') AND j.type IN ('text','array','integer','real')"
        ).map_err(e)?;
        let rows = st.query_map([], |r| {
            let (kind, text): (String, String) = (r.get(2)?, r.get(3)?);
            let value = if kind == "array" { serde_json::from_str(&text).unwrap_or_default() } else { Value::String(text) };
            Ok((r.get(0)?, r.get(1)?, value))
        }).map_err(e)?;
        rows.collect::<std::result::Result<_, _>>().map_err(e)
    }

    pub fn get_page(&self, id: &str) -> Result<Option<Page>> {
        self.conn
            .query_row(
                "SELECT id, type_id, title, subtype, parent_id, icon, banner, summary, props, body, pinned, created, updated FROM pages WHERE id = ?1",
                params![id],
                |r| {
                    Ok(Page {
                        id: r.get(0)?,
                        type_id: r.get(1)?,
                        title: r.get(2)?,
                        subtype: r.get(3)?,
                        parent_id: r.get(4)?,
                        icon: r.get(5)?,
                        banner: r.get(6)?,
                        summary: r.get(7)?,
                        props: serde_json::from_str(&r.get::<_, String>(8)?).unwrap_or(Value::Object(Default::default())),
                        body: r.get(9)?,
                        pinned: r.get::<_, i64>(10)? != 0,
                        created: r.get(11)?,
                        updated: r.get(12)?,
                    })
                },
            )
            .optional()
            .map_err(e)
    }

    // Keep the first and latest previous state per five-minute interval.
    // The snapshot and the change share a transaction, including on deletion.
    fn remember(tx: &rusqlite::Transaction<'_>, old: Option<Page>, next: Option<&Page>, stamp: i64) -> Result<()> {
        let Some(mut p) = old else { return Ok(()) };
        if let Some(n) = next {
            if p.title == n.title && p.summary == n.summary && p.body == n.body && p.props == n.props
                && p.subtype == n.subtype && p.type_id == n.type_id && p.parent_id == n.parent_id {
                return Ok(());
            }
            // Don't multiply embedded artwork on every autosave.
            if p.banner.starts_with("data:") { p.banner.clear(); }
            if p.props.get("_gmBanner").and_then(Value::as_str).is_some_and(|v| v.starts_with("data:")) {
                p.props.as_object_mut().unwrap().remove("_gmBanner");
            }
            tx.execute("DELETE FROM note_versions WHERE page_id=?1 AND stamp>=?2 AND deleted=0
                AND seq<>(SELECT MIN(seq) FROM note_versions WHERE page_id=?1 AND stamp>=?2 AND deleted=0)",
                params![p.id, stamp - stamp % 300000]).map_err(e)?;
        }
        tx.execute("INSERT INTO note_versions(page_id,title,stamp,deleted,snapshot) VALUES(?1,?2,?3,?4,?5)",
            params![p.id,p.title,stamp,next.is_none(),serde_json::to_string(&p).map_err(e)?]).map_err(e)?;
        tx.execute("DELETE FROM note_versions WHERE page_id=?1 AND seq NOT IN
            (SELECT seq FROM note_versions WHERE page_id=?1 ORDER BY seq DESC LIMIT 24)", params![p.id]).map_err(e)?;
        Ok(())
    }

    pub fn note_versions(&self) -> Result<Vec<Value>> {
        let mut stmt = self.conn.prepare("SELECT seq,page_id,title,stamp,deleted FROM note_versions ORDER BY seq DESC").map_err(e)?;
        let rows = stmt.query_map([], |r| Ok(serde_json::json!({
            "seq":r.get::<_,i64>(0)?, "page":r.get::<_,String>(1)?, "title":r.get::<_,String>(2)?,
            "stamp":r.get::<_,i64>(3)?, "deleted":r.get::<_,bool>(4)?
        }))).map_err(e)?;
        rows.collect::<std::result::Result<Vec<_>,_>>().map_err(e)
    }

    pub fn note_version(&self, seq:i64) -> Result<Page> {
        let data:String = self.conn.query_row("SELECT snapshot FROM note_versions WHERE seq=?1",
            params![seq], |r| r.get(0)).map_err(e)?;
        serde_json::from_str(&data).map_err(e)
    }

    pub fn save_page(&mut self, mut p: Page) -> Result<Page> {
        let previous=if p.id.is_empty(){None}else{self.get_page(&p.id)?};
        let t = now();
        if p.id.is_empty() {
            p.id = uuid::Uuid::new_v4().to_string();
            p.created = t;
        }
        if p.created == 0 {
            p.created = t;
        }
        p.updated = t;
        if !p.props.is_object() {
            p.props = Value::Object(Default::default());
        }
        let links = extract_links(&p.body, &p.props);
        let tx = self.conn.transaction().map_err(e)?;
        Self::remember(&tx,previous,Some(&p),t)?;
        tx.execute(
            "INSERT INTO pages(id, type_id, title, subtype, parent_id, icon, banner, summary, props, body, pinned, created, updated)
             VALUES(?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
             ON CONFLICT(id) DO UPDATE SET type_id=excluded.type_id, title=excluded.title, subtype=excluded.subtype,
               parent_id=excluded.parent_id, icon=excluded.icon, banner=excluded.banner, summary=excluded.summary,
               props=excluded.props, body=excluded.body, pinned=excluded.pinned, updated=excluded.updated",
            params![p.id, p.type_id, p.title, p.subtype, p.parent_id, p.icon, p.banner, p.summary, p.props.to_string(), p.body, p.pinned as i64, p.created, p.updated],
        )
        .map_err(e)?;
        tx.execute("DELETE FROM links WHERE src = ?1", params![p.id]).map_err(e)?;
        for l in &links {
            tx.execute("INSERT INTO links(src, dst) VALUES(?1, ?2)", params![p.id, l]).map_err(e)?;
        }
        tx.execute("DELETE FROM pages_fts WHERE id = ?1", params![p.id]).map_err(e)?;
        tx.execute(
            "INSERT INTO pages_fts(id, title, summary, body) VALUES(?1, ?2, ?3, ?4)",
            params![p.id, p.title, p.summary, p.body],
        )
        .map_err(e)?;
        tx.commit().map_err(e)?;
        self.export_pending();
        Ok(p)
    }

    /// Point every link to one title at another, in notes, on boards and on maps. Anything in `skip` is
    /// open on screen, which changes it itself. Notes keep the date they were last edited. Returns the notes changed.
    pub fn rename_links(&mut self, from: &str, to: &str, skip: &[String]) -> Result<Vec<String>> {
        let was = from.trim().to_lowercase();
        if was.is_empty() || to.trim().is_empty() || to.contains(['[', ']', '|', '#', '\n']) {
            return Err("Links can't use that name.".into());
        }
        let sources: Vec<String> = self
            .conn
            .prepare("SELECT DISTINCT src FROM links WHERE dst = ?1")
            .map_err(e)?
            .query_map(params![was], |r| r.get(0))
            .map_err(e)?
            .collect::<std::result::Result<_, _>>()
            .map_err(e)?;
        let mut notes = vec![];
        for id in sources.into_iter().filter(|id| !skip.contains(id)) {
            let Some(old) = self.get_page(&id)? else { continue };
            let mut next = old.clone();
            next.body = relink(&old.body, from, to);
            if relink_value(&mut next.props, from, to) || next.body != old.body {
                notes.push((old, next));
            }
        }
        let t = now();
        let tx = self.conn.transaction().map_err(e)?;
        let mut changed = vec![];
        for (old, next) in notes {
            Self::remember(&tx, Some(old), Some(&next), t)?;
            tx.execute("UPDATE pages SET body = ?2, props = ?3 WHERE id = ?1", params![next.id, next.body, next.props.to_string()]).map_err(e)?;
            tx.execute("DELETE FROM links WHERE src = ?1", params![next.id]).map_err(e)?;
            for l in extract_links(&next.body, &next.props) {
                tx.execute("INSERT INTO links(src, dst) VALUES(?1, ?2)", params![next.id, l]).map_err(e)?;
            }
            tx.execute("UPDATE pages_fts SET body = ?2 WHERE id = ?1", params![next.id, next.body]).map_err(e)?;
            changed.push(next.id);
        }
        let boards: Vec<(String, String)> = {
            let mut st = tx.prepare("SELECT id, data FROM boards").map_err(e)?;
            let rows = st.query_map([], |r| Ok((r.get(0)?, r.get(1)?))).map_err(e)?;
            rows.collect::<std::result::Result<_, _>>().map_err(e)?
        };
        for (id, raw) in boards {
            let Ok(mut data) = serde_json::from_str::<Value>(&raw) else { continue };
            let mut any = relink_value(&mut data, from, to);
            // A card on a board names its note without brackets.
            for file in data["nodes"].as_array_mut().into_iter().flatten().filter_map(|n| n.get_mut("file")) {
                if file.as_str().is_some_and(|f| f.to_lowercase() == was) {
                    *file = Value::String(to.into());
                    any = true;
                }
            }
            if any {
                tx.execute("UPDATE boards SET data = ?2 WHERE id = ?1", params![id, data.to_string()]).map_err(e)?;
            }
        }
        let maps: Vec<(String, String)> = {
            let mut st = tx.prepare("SELECT id, data FROM maps").map_err(e)?;
            let rows = st.query_map([], |r| Ok((r.get(0)?, r.get(1)?))).map_err(e)?;
            rows.collect::<std::result::Result<_, _>>().map_err(e)?
        };
        for (id, raw) in maps.into_iter().filter(|(id, _)| !skip.contains(id)) {
            let Ok(mut data) = serde_json::from_str::<Value>(&raw) else { continue };
            let mut any = false;
            // A place knows its note by id, except on older and imported maps.
            for pin in data["pins"].as_array_mut().into_iter().flatten() {
                if pin["pageId"].as_str().is_some_and(|id| !id.is_empty()) {
                    continue;
                }
                let Some(title) = pin.get_mut("title") else { continue };
                if title.as_str().is_some_and(|t| t.trim().to_lowercase() == was) {
                    *title = Value::String(to.into());
                    any = true;
                } else {
                    any = relink_value(title, from, to) || any;
                }
            }
            if any {
                tx.execute("UPDATE maps SET data = ?2 WHERE id = ?1", params![id, padded(&data)]).map_err(e)?;
            }
        }
        tx.commit().map_err(e)?;
        self.export_pending();
        Ok(changed)
    }

    pub fn delete_page(&mut self, id: &str) -> Result<()> {
        let previous=self.get_page(id)?;
        let tx = self.conn.transaction().map_err(e)?;
        Self::remember(&tx,previous,None,now())?;
        tx.execute("DELETE FROM pages WHERE id = ?1", params![id]).map_err(e)?;
        tx.execute("DELETE FROM links WHERE src = ?1", params![id]).map_err(e)?;
        tx.execute("DELETE FROM pages_fts WHERE id = ?1", params![id]).map_err(e)?;
        tx.execute("DELETE FROM relations WHERE a = ?1 OR b = ?1", params![id]).map_err(e)?;
        tx.execute("UPDATE pages SET parent_id = NULL WHERE parent_id = ?1", params![id]).map_err(e)?;
        tx.commit().map_err(e)?;
        self.export_pending();
        Ok(())
    }

    /// Pages whose body or properties link to `id` by title.
    pub fn backlinks(&self, id: &str) -> Result<Vec<PageSummary>> {
        let title: Option<String> = self
            .conn
            .query_row("SELECT title FROM pages WHERE id = ?1", params![id], |r| r.get(0))
            .optional()
            .map_err(e)?;
        let Some(title) = title else { return Ok(vec![]) };
        let title = title.trim().to_lowercase();
        // Fetch only properties for matching sources. A body mention alone carries no role.
        let mut statement = self.conn.prepare(
            "SELECT p.id, p.props FROM pages p JOIN links l ON l.src = p.id
             WHERE l.dst = ?1 AND p.id != ?2"
        ).map_err(e)?;
        let rows = statement.query_map(params![title, id], |r| {
            let json: String = r.get(1)?;
            let props: Value = serde_json::from_str(&json).unwrap_or_default();
            let keys: Vec<String> = props.as_object().into_iter().flatten()
                .filter(|(k,v)| !k.starts_with('_') && extract_links("", v).contains(&title))
                .map(|(k,_)| k.clone()).collect();
            Ok((r.get::<_,String>(0)?,keys))
        }).map_err(e)?;
        let mut sources = rows.collect::<std::result::Result<HashMap<_,_>,_>>().map_err(e)?;
        if sources.is_empty() { return Ok(vec![]); }
        let from = format!("{SUMMARIES} WHERE id IN (SELECT src FROM links WHERE dst = ?1) ORDER BY title COLLATE NOCASE");
        Ok(self.summaries(&from, params![title])?.into_iter().filter_map(|mut page| {
            page.via = sources.remove(&page.id)?;
            Some(page)
        }).collect())
    }

    pub fn search(&self, q: &str, limit: i64) -> Result<Vec<SearchHit>> {
        let terms: Vec<String> = q
            .split_whitespace()
            .map(|t| t.chars().filter(|c| c.is_alphanumeric()).collect::<String>())
            .filter(|t| !t.is_empty())
            .map(|t| format!("\"{t}\"*"))
            .collect();
        if terms.is_empty() {
            return Ok(vec![]);
        }
        let mut st = self
            .conn
            .prepare(
                "SELECT f.id, p.title, p.type_id, snippet(pages_fts, 3, '<mark>', '</mark>', '…', 12)
                 FROM pages_fts f JOIN pages p ON p.id = f.id
                 WHERE pages_fts MATCH ?1 ORDER BY bm25(pages_fts, 0.0, 10.0, 4.0, 1.0) LIMIT ?2",
            )
            .map_err(e)?;
        let rows = st
            .query_map(params![terms.join(" "), limit], |r| {
                Ok(SearchHit { id: r.get(0)?, title: r.get(1)?, type_id: r.get(2)?, snippet: r.get(3)? })
            })
            .map_err(e)?;
        rows.collect::<std::result::Result<_, _>>().map_err(e)
    }

    pub fn graph(&self) -> Result<Graph> {
        let nodes = self.list_pages()?;
        let by_title: HashMap<String, String> = nodes.iter().map(|n| (n.title.to_lowercase(), n.id.clone())).collect();
        let mut edges = vec![];
        {
            let mut st = self.conn.prepare("SELECT src, dst FROM links").map_err(e)?;
            let rows = st.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?))).map_err(e)?;
            for row in rows {
                let (src, dst) = row.map_err(e)?;
                if let Some(d) = by_title.get(&dst) {
                    if *d != src {
                        edges.push((src, d.clone()));
                    }
                }
            }
        }
        for r in self.list_relations(None)? {
            edges.push((r.a, r.b));
        }
        Ok(Graph { nodes, edges })
    }

    // ---------- relations ----------

    pub fn list_relations(&self, page: Option<&str>) -> Result<Vec<Relation>> {
        let sql = "SELECT id, a, b, label, attitude, note FROM relations WHERE ?1 IS NULL OR a = ?1 OR b = ?1";
        let mut st = self.conn.prepare(sql).map_err(e)?;
        let rows = st
            .query_map(params![page], |r| {
                Ok(Relation { id: r.get(0)?, a: r.get(1)?, b: r.get(2)?, label: r.get(3)?, attitude: r.get(4)?, note: r.get(5)? })
            })
            .map_err(e)?;
        rows.collect::<std::result::Result<_, _>>().map_err(e)
    }

    pub fn save_relation(&self, mut r: Relation) -> Result<Relation> {
        if r.id.is_empty() {
            r.id = uuid::Uuid::new_v4().to_string();
        }
        self.conn
            .execute(
                "INSERT INTO relations(id, a, b, label, attitude, note) VALUES(?1, ?2, ?3, ?4, ?5, ?6)
                 ON CONFLICT(id) DO UPDATE SET a=excluded.a, b=excluded.b, label=excluded.label, attitude=excluded.attitude, note=excluded.note",
                params![r.id, r.a, r.b, r.label, r.attitude, r.note],
            )
            .map_err(e)?;
        Ok(r)
    }

    pub fn delete_relation(&self, id: &str) -> Result<()> {
        self.conn.execute("DELETE FROM relations WHERE id = ?1", params![id]).map_err(e)?;
        Ok(())
    }

    pub fn list_boards(&self) -> Result<Vec<BoardSummary>> {
        let mut st = self
            .conn
            .prepare("SELECT id, name, updated, COALESCE(json_array_length(data, '$.nodes'), 0) FROM boards ORDER BY updated DESC")
            .map_err(e)?;
        let rows = st
            .query_map([], |r| Ok(BoardSummary { id: r.get(0)?, name: r.get(1)?, updated: r.get(2)?, nodes: r.get(3)? }))
            .map_err(e)?;
        rows.collect::<std::result::Result<_, _>>().map_err(e)
    }

    pub fn get_board(&self, id: &str) -> Result<Option<Board>> {
        self.conn
            .query_row("SELECT id, name, data, updated FROM boards WHERE id = ?1", params![id], |r| {
                Ok(Board {
                    id: r.get(0)?,
                    name: r.get(1)?,
                    data: serde_json::from_str(&r.get::<_, String>(2)?).unwrap_or(Value::Null),
                    updated: r.get(3)?,
                })
            })
            .optional()
            .map_err(e)
    }

    pub fn board_by_name(&self, name: &str) -> Result<Option<String>> {
        self.conn
            .query_row("SELECT id FROM boards WHERE name = ?1 COLLATE NOCASE", params![name], |r| r.get(0))
            .optional()
            .map_err(e)
    }

    pub fn save_board(&self, mut b: Board) -> Result<Board> {
        if b.id.is_empty() {
            b.id = uuid::Uuid::new_v4().to_string();
        }
        if b.data.is_null() {
            b.data = serde_json::json!({ "nodes": [], "edges": [] });
        }
        b.updated = now();
        self.conn
            .execute(
                "INSERT INTO boards(id, name, data, updated) VALUES(?1, ?2, ?3, ?4)
                 ON CONFLICT(id) DO UPDATE SET name=excluded.name, data=excluded.data, updated=excluded.updated",
                params![b.id, b.name, b.data.to_string(), b.updated],
            )
            .map_err(e)?;
        Ok(b)
    }

    pub fn delete_board(&self, id: &str) -> Result<()> {
        self.conn.execute("DELETE FROM boards WHERE id = ?1", params![id]).map_err(e)?;
        Ok(())
    }

    // Notes need reverse links without loading every atlas image or route.
    pub fn map_pins(&self) -> Result<Vec<Value>> {
        let mut st = self.conn.prepare(
            "SELECT id, name, coalesce(json_extract(data, '$.pins'),'[]'), json_extract(data, '$.noteId') FROM maps
             WHERE json_array_length(data, '$.pins') > 0 OR json_type(data, '$.noteId')='text' ORDER BY name COLLATE NOCASE"
        ).map_err(e)?;
        let rows = st.query_map([], |r| {
            let raw: String = r.get(2)?;
            let pins: Value = serde_json::from_str(&raw).unwrap_or_default();
            Ok(serde_json::json!({"id":r.get::<_,String>(0)?, "name":r.get::<_,String>(1)?, "pins":pins,"noteId":r.get::<_,Option<String>>(3)?}))
        }).map_err(e)?;
        rows.collect::<std::result::Result<_, _>>().map_err(e)
    }

    // Old VTT uploads were automatically named "Battle map N". Never move
    // annotated or linked atlas records, even if their name matches.
    fn separate_battlemaps(conn: &Connection) -> Result<()> {
        let tx = conn.unchecked_transaction().map_err(e)?;
        if tx.query_row("SELECT EXISTS(SELECT 1 FROM settings WHERE key='battleLibraryV1')", [], |r| r.get::<_, bool>(0)).map_err(e)? {
            return Ok(());
        }
        let mut linked = std::collections::HashSet::new();
        let mut maps = Vec::new();
        {
            let mut st = tx.prepare("SELECT id,name,data FROM maps").map_err(e)?;
            let rows = st.query_map([], |r| Ok((r.get::<_,String>(0)?,r.get::<_,String>(1)?,r.get::<_,String>(2)?))).map_err(e)?;
            for row in rows {
                let (id,name,json) = row.map_err(e)?;
                let data: Value = serde_json::from_str(&json).unwrap_or_default();
                if let Some(pins) = data["pins"].as_array() {
                    for pin in pins {
                        if let Some(target) = pin["map"].as_str() { linked.insert(target.to_owned()); }
                    }
                }
                let plain = data.as_object().is_some_and(|obj| obj.keys().all(|k| k=="pins"))
                    && data["pins"].as_array().is_some_and(Vec::is_empty);
                maps.push((id,name,plain));
            }
        }
        for (id,name,plain) in maps {
            if plain && !linked.contains(&id) && name.strip_prefix("Battle map ").is_some_and(|n| !n.is_empty() && n.bytes().all(|b| b.is_ascii_digit())) {
                tx.execute("INSERT INTO battlemaps SELECT id,name,image FROM maps WHERE id=?1", [&id]).map_err(e)?;
                tx.execute("DELETE FROM maps WHERE id=?1", [&id]).map_err(e)?;
            } else {
                // Preserve a populated legacy fight as a separate, image-free mat.
                // A grid calibration alone is left archived in settings.
                let key = format!("battle.{id}");
                let raw: Option<String> = tx.query_row("SELECT value FROM settings WHERE key=?1", [&key], |r| r.get(0)).optional().map_err(e)?;
                if let Some(raw) = raw {
                    let scene: Value = serde_json::from_str(&raw).unwrap_or_default();
                    if scene["fog"]==true || ["tokens","walls","strokes"].iter().any(|k| scene[*k].as_array().is_some_and(|a| !a.is_empty())) {
                        let new_id = uuid::Uuid::new_v4().to_string();
                        tx.execute("INSERT INTO battlemaps(id,name) VALUES(?1,?2)", params![new_id,format!("Recovered encounter · {name}")]).map_err(e)?;
                        tx.execute("INSERT INTO settings VALUES(?1,?2)",params![format!("battle.{new_id}"),raw]).map_err(e)?;
                    }
                }
            }
        }
        tx.execute("DELETE FROM settings WHERE key='tableMap' AND value NOT IN (SELECT json_quote(id) FROM battlemaps)", []).map_err(e)?;
        tx.execute("INSERT INTO settings VALUES('battleLibraryV1','true')", []).map_err(e)?;
        tx.commit().map_err(e)
    }

    pub fn list_battlemaps(&self) -> Result<Vec<BattleMap>> {
        let mut st = self.conn.prepare("SELECT id,name,image FROM battlemaps ORDER BY name COLLATE NOCASE").map_err(e)?;
        let rows = st.query_map([], |r| Ok(BattleMap {id:r.get(0)?,name:r.get(1)?,image:r.get(2)?})).map_err(e)?;
        rows.collect::<std::result::Result<_,_>>().map_err(e)
    }

    pub fn save_battlemap(&self, mut map: BattleMap) -> Result<BattleMap> {
        if map.id.is_empty() {
            map.id = uuid::Uuid::new_v4().to_string();
            self.conn.execute("INSERT INTO battlemaps VALUES(?1,?2,?3)",params![map.id,map.name,map.image]).map_err(e)?;
        } else if self.conn.execute("UPDATE battlemaps SET name=?2,image=?3 WHERE id=?1",params![map.id,map.name,map.image]).map_err(e)? == 0 {
            return Err("Battlemap not found".into());
        }
        Ok(map)
    }

    /// Returns the moving map it showed, if no other map shows it.
    pub fn delete_battlemap(&self, id: &str) -> Result<Option<String>> {
        let tx = self.conn.unchecked_transaction().map_err(e)?;
        let file = moving_file(&tx, "SELECT image FROM battlemaps WHERE id=?1", id)?;
        if tx.execute("DELETE FROM battlemaps WHERE id=?1",[id]).map_err(e)? > 0 {
            tx.execute("DELETE FROM settings WHERE key IN (?1,?3) OR (key='tableMap' AND value=json_quote(?2))",params![format!("battle.{id}"),id,format!("scenery.{id}")]).map_err(e)?;
        }
        let unused = unused_file(&tx, file)?;
        tx.commit().map_err(e)?;
        Ok(unused)
    }

    pub fn list_maps(&self) -> Result<Vec<MapSummary>> {
        let mut st = self
            .conn
            .prepare("SELECT id, name, image, updated, COALESCE(json_array_length(data, '$.pins'), 0), COALESCE(json_extract(data, '$.category'), ''), COALESCE(json_extract(data, '$.caption'), '') FROM maps ORDER BY name COLLATE NOCASE")
            .map_err(e)?;
        let rows = st
            .query_map([], |r| Ok(MapSummary { id: r.get(0)?, name: r.get(1)?, image: r.get(2)?, updated: r.get(3)?, pins: r.get(4)?, category: r.get(5)?, caption: r.get(6)? }))
            .map_err(e)?;
        rows.collect::<std::result::Result<_, _>>().map_err(e)
    }

    pub fn get_map(&self, id: &str) -> Result<Option<WorldMap>> {
        self.conn
            .query_row("SELECT id, name, image, data, updated FROM maps WHERE id = ?1", params![id], |r| {
                Ok(WorldMap {
                    id: r.get(0)?,
                    name: r.get(1)?,
                    image: r.get(2)?,
                    data: serde_json::from_str(&r.get::<_, String>(3)?).unwrap_or(Value::Null),
                    updated: r.get(4)?,
                })
            })
            .optional()
            .map_err(e)
    }

    pub fn save_map(&self, mut m: WorldMap) -> Result<WorldMap> {
        if m.id.is_empty() {
            m.id = uuid::Uuid::new_v4().to_string();
        }
        if m.data.is_null() {
            m.data = serde_json::json!({ "pins": [] });
        }
        m.updated = now();
        self.conn
            .execute(
                "INSERT INTO maps(id, name, image, data, updated) VALUES(?1, ?2, ?3, ?4, ?5)
                 ON CONFLICT(id) DO UPDATE SET name=excluded.name, image=excluded.image, data=excluded.data, updated=excluded.updated",
                params![m.id, m.name, m.image, padded(&m.data), m.updated],
            )
            .map_err(e)?;
        Ok(m)
    }

    /// Save a map's pins and view, and leave its picture as it is.
    pub fn save_map_data(&self, id: &str, name: &str, data: &Value) -> Result<()> {
        let saved = self.conn
            .execute("UPDATE maps SET name=?2, data=?3, updated=?4 WHERE id=?1", params![id, name, padded(data), now()])
            .map_err(e)?;
        if saved == 0 { return Err("Map not found".into()); }
        Ok(())
    }

    /// Returns the moving map it showed, if no other map shows it.
    pub fn delete_map(&self, id: &str) -> Result<Option<String>> {
        let file = moving_file(&self.conn, "SELECT image FROM maps WHERE id=?1", id)?;
        self.conn.execute("DELETE FROM maps WHERE id = ?1", params![id]).map_err(e)?;
        unused_file(&self.conn, file)
    }
}

/// A map's data with spaces after it, up to a whole number of 4 KB blocks. JSON ignores them.
/// SQLite writes only the blocks that changed when a row keeps its length. Otherwise it writes the whole
/// row again, and the map's picture is in the same row: megabytes to a USB stick each time a map is moved.
fn padded(data: &Value) -> String {
    let mut text = data.to_string();
    let spare = text.len().next_multiple_of(4096) - text.len();
    text.extend(std::iter::repeat_n(' ', spare));
    text
}

/// Swap a picture the interface already has for its mark. Keep in step with `mark` in src/lib/api/tauri.ts.
pub fn skip_known(known: &Option<HashMap<String, String>>, id: &str, image: &mut String) {
    let Some(had) = known.as_ref().and_then(|k| k.get(id)) else { return };
    let n = image.len();
    if n <= 10000 { return; }
    let part = |at: usize| image.get(at..at + 48).unwrap_or_default();
    let mark = ["same", &n.to_string(), part(n >> 2), part(n >> 1), part(n - 48)].join("|");
    if *had == mark { *image = mark; }
}

/// The moving map a map shows. Its pictures live in files, unlike every other map's.
fn moving_file(conn: &Connection, sql: &str, id: &str) -> Result<Option<String>> {
    let image: Option<String> = conn.query_row(sql, [id], |r| r.get(0)).optional().map_err(e)?;
    Ok(image.filter(|i| i.starts_with(crate::moving::FOLDER)))
}

fn unused_file(conn: &Connection, file: Option<String>) -> Result<Option<String>> {
    let Some(file) = file else { return Ok(None) };
    let used: bool = conn
        .query_row("SELECT EXISTS(SELECT 1 FROM battlemaps WHERE image=?1) OR EXISTS(SELECT 1 FROM maps WHERE image=?1)", [&file], |r| r.get(0))
        .map_err(e)?;
    Ok((!used).then_some(file))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_new_campaign_creates_a_world() {
        let dir = std::env::temp_dir().join(format!("gm-test-{}", uuid::Uuid::new_v4()));
        assert!(Db::campaign(&dir, false).is_err());
        assert!(!dir.exists());
        std::fs::create_dir(&dir).unwrap();
        assert!(Db::campaign(&dir, false).is_err());
        assert!(!dir.join("world.lair").exists());
        drop(Db::campaign(&dir, true).unwrap());
        assert!(Db::campaign(&dir, true).is_err());
        drop(Db::campaign(&dir, false).unwrap());
        std::fs::remove_file(dir.join("world.lair")).unwrap();
        std::fs::remove_dir(dir).unwrap();
    }

    #[test]
    fn a_cover_is_read_without_touching_the_world() {
        let dir = std::env::temp_dir().join(format!("gm-test-{}", uuid::Uuid::new_v4()));
        assert!(Db::cover(&dir).is_none());
        std::fs::create_dir(&dir).unwrap();
        let db = Db::campaign(&dir, true).unwrap();
        db.set_setting("name", &serde_json::json!("The Well")).unwrap();
        db.set_setting("coverText", &serde_json::json!({"font": "carved"})).unwrap();
        db.set_setting("prefsV1", &serde_json::json!({"a": 1})).unwrap();
        // Readable while it is open, and unchanged afterwards.
        assert_eq!(Db::cover(&dir).unwrap().len(), 2);
        drop(db);
        let before = std::fs::read(dir.join("world.lair")).unwrap();
        assert_eq!(Db::cover(&dir).unwrap()["name"], serde_json::json!("The Well"));
        assert_eq!(std::fs::read(dir.join("world.lair")).unwrap(), before);
        assert_eq!(std::fs::read_dir(&dir).unwrap().count(), 1);
        std::fs::write(dir.join("world.lair"), b"not a database").unwrap();
        assert!(Db::cover(&dir).unwrap().is_empty());
        std::fs::remove_file(dir.join("world.lair")).unwrap();
        std::fs::remove_dir(dir).unwrap();
    }

    fn temp_db() -> Db {
        let dir = std::env::temp_dir().join(format!("lair-test-{}", uuid::Uuid::new_v4()));
        Db::open(&dir.join("world.db")).unwrap()
    }

    #[test]
    fn markdown_copies_follow_renames_without_overwriting_manual_files() {
        let dir = std::env::temp_dir().join(format!("gm-notes-{}", uuid::Uuid::new_v4()));
        let notes = dir.join("Notes/npc");
        std::fs::create_dir_all(&notes).unwrap();
        let mut db = Db::campaign(&dir, true).unwrap();
        let mut npc = db.save_page(page("Aria", "Merchant")).unwrap();
        let mut other = db.save_page(page("Aria", "Guard")).unwrap();
        assert!(std::fs::read_to_string(notes.join("Aria (2).md")).unwrap().contains("Guard"));
        other.title = "Journal".into();
        other.body = "Met [[Aria]]".into();
        db.save_page(other).unwrap();
        assert!(!notes.join("Aria (2).md").exists());
        npc.title = "June".into();
        db.save_page(npc.clone()).unwrap();
        db.rename_links("Aria", "June", &[]).unwrap();
        assert!(!notes.join("Aria.md").exists());
        assert!(std::fs::read_to_string(notes.join("Journal.md")).unwrap().contains("[[June]]"));
        npc.title = "JUNE".into();
        db.save_page(npc.clone()).unwrap();
        assert!(std::fs::read_dir(&notes).unwrap().any(|entry| entry.unwrap().file_name() == "JUNE.md"));
        std::fs::write(notes.join("JUNE.md"), "External changes").unwrap();
        std::fs::write(notes.join("May.md"), "Original").unwrap();
        npc.title = "May".into();
        db.save_page(npc.clone()).unwrap();
        assert!(std::fs::read_to_string(notes.join("May (2).md")).unwrap().contains("Merchant"));
        db.delete_page(&npc.id).unwrap();
        assert!(!notes.join("May (2).md").exists());
        assert_eq!(std::fs::read_to_string(notes.join("May.md")).unwrap(), "Original");
        assert_eq!(std::fs::read_to_string(notes.join("JUNE.md")).unwrap(), "External changes");
        drop(db);
        std::fs::remove_dir_all(dir).unwrap();
    }

    fn page(title: &str, body: &str) -> Page {
        Page {
            id: String::new(),
            type_id: "npc".into(),
            title: title.into(),
            subtype: String::new(),
            parent_id: None,
            icon: String::new(),
            banner: String::new(),
            summary: String::new(),
            props: serde_json::json!({}),
            body: body.into(),
            pinned: false,
            created: 0,
            updated: 0,
        }
    }

    #[test]
    fn note_facts_leave_large_and_empty_properties_behind() {
        let mut db = temp_db();
        let mut p = page("Someone", "");
        p.props = serde_json::json!({"Location":"[[Town]]","faction":["[[Guild]]","Watch"],"banner":"omit","role":null,"status":"Dead","Influence":"Strong","base":"[[Town]]","Realm":"[[North]]","districts":["[[Docks]]"]});
        let p = db.save_page(p).unwrap();
        let mut facts = db.note_facts().unwrap();
        facts.sort_by(|a, b| a.1.cmp(&b.1));
        assert_eq!(facts, vec![
            (p.id.clone(), "base".into(), "[[Town]]".into()),
            (p.id.clone(), "districts".into(), serde_json::json!(["[[Docks]]"])),
            (p.id.clone(), "faction".into(), serde_json::json!(["[[Guild]]","Watch"])),
            (p.id.clone(), "influence".into(), "Strong".into()),
            (p.id.clone(), "location".into(), "[[Town]]".into()),
            (p.id.clone(), "realm".into(), "[[North]]".into()),
            (p.id.clone(), "status".into(), "Dead".into()),
        ]);
    }

    #[test]
    fn links_follow_a_renamed_note_everywhere() {
        let mut db = temp_db();
        let mut p = page("Session", "[[Jenny]], [[ jenny |She]] and [[Jenny#Past|then]], not [[Jenny Wren]] or ![[Jenny]]x");
        p.props = serde_json::json!({"cast":["[[Jenny]]","[[Bo]]"],"note":"Jenny"});
        let p = db.save_page(p).unwrap();
        let open = db.save_page(page("Open", "[[Jenny]]")).unwrap();
        let other = db.save_page(page("Other", "Jenny")).unwrap();
        let board = Board { id: String::new(), name: "Web".into(), updated: 0, data: serde_json::json!({"nodes":[{"type":"file","file":"Jenny"},{"type":"text","text":"See [[Jenny]]"},{"type":"file","file":"Bo"}]}) };
        let board = db.save_board(board).unwrap();
        db.conn.execute("INSERT INTO maps(id,name,data) VALUES('m','Map',?1),('n','Shown',?1)", params![serde_json::json!({"pins":[{"title":"jenny"},{"title":"Jenny","pageId":"x"},{"label":"Jenny"}]}).to_string()]).unwrap();

        assert_eq!(db.rename_links("Jenny", "Jenny Vale", &[open.id.clone(), "n".into()]).unwrap(), vec![p.id.clone()]);
        let after = db.get_page(&p.id).unwrap().unwrap();
        assert_eq!(after.body, "[[Jenny Vale]], [[Jenny Vale|She]] and [[Jenny Vale#Past|then]], not [[Jenny Wren]] or ![[Jenny Vale]]x");
        assert_eq!(after.props, serde_json::json!({"cast":["[[Jenny Vale]]","[[Bo]]"],"note":"Jenny"}));
        assert_eq!(after.updated, p.updated);
        assert_eq!(db.get_page(&open.id).unwrap().unwrap().body, "[[Jenny]]");
        assert_eq!(db.get_page(&other.id).unwrap().unwrap().body, "Jenny");
        let nodes = db.get_board(&board.id).unwrap().unwrap().data;
        assert_eq!(nodes, serde_json::json!({"nodes":[{"type":"file","file":"Jenny Vale"},{"type":"text","text":"See [[Jenny Vale]]"},{"type":"file","file":"Bo"}]}));
        let pins = |id: &str| -> Value { serde_json::from_str(&db.conn.query_row::<String, _, _>("SELECT data FROM maps WHERE id=?1", params![id], |r| r.get(0)).unwrap()).unwrap() };
        assert_eq!(pins("m"), serde_json::json!({"pins":[{"title":"Jenny Vale"},{"title":"Jenny","pageId":"x"},{"label":"Jenny"}]}));
        assert_eq!(pins("n")["pins"][0]["title"], "jenny");
        // Links and search know the new name, and doing it again changes nothing.
        let renamed = db.save_page(page("Jenny Vale", "")).unwrap();
        assert!(db.backlinks(&renamed.id).unwrap().iter().any(|b| b.id == p.id));
        assert!(db.rename_links("Jenny", "Jenny Vale", &[open.id.clone()]).unwrap().is_empty());
        for bad in ["", "A|B", "A#B", "[A]"] { assert!(db.rename_links("Jenny", bad, &[]).is_err()); }
    }

    #[test]
    fn thread_sources_track_edits_and_deletion() {
        let mut db = temp_db();
        let mut p = page("Quest", "- [ ] Ask");
        p.props = serde_json::json!({"status":"Active","_gmBanner":"omit"});
        let mut p = db.save_page(p).unwrap();
        assert_eq!(db.thread_sources().unwrap(), vec![(p.id.clone(), "Active".into(), "- [ ] Ask".into(), false, String::new())]);
        p.props = serde_json::json!({"Status":"Done","known":true,"giver":"[[Mira]]"});
        let saved = db.save_page(p).unwrap();
        let row = db.thread_sources().unwrap().remove(0);
        assert_eq!((row.1.as_str(), row.3, row.4.as_str()), ("Done", true, "[[Mira]]"));
        db.delete_page(&saved.id).unwrap();
        assert!(db.thread_sources().unwrap().is_empty());
    }

    #[test]
    fn version_history_survives_deletion() {
        let mut db=temp_db();
        let mut p=db.save_page(page("A", "first")).unwrap();
        db.save_page(p.clone()).unwrap();
        assert!(db.note_versions().unwrap().is_empty());
        for body in ["second","third","fourth"] {
            p.body=body.into();
            db.save_page(p.clone()).unwrap();
        }
        db.delete_page(&p.id).unwrap();
        let versions=db.note_versions().unwrap();
        let read=|v:&Value| db.note_version(v["seq"].as_i64().unwrap()).unwrap().body;
        assert_eq!(read(versions.last().unwrap()), "first");
        assert_eq!(read(&versions[1]), "third");
        assert_eq!(read(&versions[0]), "fourth");
        assert_eq!(versions[0]["deleted"], true);
        assert!(db.get_page(&p.id).unwrap().is_none());
    }

    #[test]
    fn summaries_expose_imported_paths_without_changing_native_pages() {
        let mut db = temp_db();
        let mut imported = page("A", "");
        imported.props = serde_json::json!({"obsidian_path": "Assets/Roll Tables/A.md", "_handout":{"style":"letter"}});
        db.save_page(imported).unwrap();
        db.save_page(page("B", "")).unwrap();
        let rows = db.list_pages().unwrap();
        assert_eq!(rows[0].obsidian_path, "Assets/Roll Tables/A.md");
        assert_eq!(rows[1].obsidian_path, "");
        assert!(rows[0].handout && !rows[1].handout);
    }

    #[test]
    fn backlinks_distinguish_fields_from_mentions() {
        let mut db = temp_db();
        let target = db.save_page(page("É", "")).unwrap();
        let mut source = page("A", "[[É]]");
        source.props = serde_json::json!({"location":"[[é|where]]","places":["[[É]]"],"other":"[[B]]"});
        db.save_page(source).unwrap();
        db.save_page(page("B", "See [[É]]")).unwrap();
        let back = db.backlinks(&target.id).unwrap();
        assert_eq!(back.len(), 2);
        assert_eq!(back[0].via, vec!["location","places"]);
        assert!(back[1].via.is_empty());
    }

    #[test]
    fn links_backlinks_search_graph() {
        let mut db = temp_db();
        let a = db.save_page(page("Soren Ferwake", "A former Lantern.")).unwrap();
        let mut b = page("Nessa Reid", "Helped [[Soren Ferwake|Soren]] escape [[Project Providence]].");
        b.props = serde_json::json!({ "location": "[[Yatamon]]" });
        let b = db.save_page(b).unwrap();
        assert_eq!(extract_links(&b.body, &b.props), vec!["project providence", "soren ferwake", "yatamon"]);
        let back = db.backlinks(&a.id).unwrap();
        assert_eq!(back.len(), 1);
        assert_eq!(back[0].title, "Nessa Reid");
        let hits = db.search("lant", 10).unwrap();
        assert_eq!(hits[0].title, "Soren Ferwake");
        let g = db.graph().unwrap();
        assert_eq!(g.edges, vec![(b.id.clone(), a.id.clone())]);
        db.delete_page(&a.id).unwrap();
        assert!(db.get_page(&a.id).unwrap().is_none());
        assert!(db.search("lantern", 10).unwrap().is_empty());
    }

    #[test]
    fn boards() {
        let db = temp_db();
        let b = db
            .save_board(Board { id: String::new(), name: "Mystery".into(), data: serde_json::json!({ "nodes": [{ "id": "a" }, { "id": "b" }], "edges": [] }), updated: 0 })
            .unwrap();
        let list = db.list_boards().unwrap();
        assert_eq!(list.len(), 1);
        assert_eq!(list[0].nodes, 2);
        assert_eq!(db.get_board(&b.id).unwrap().unwrap().data["nodes"][1]["id"], "b");
        assert_eq!(db.board_by_name("mystery").unwrap(), Some(b.id.clone()));
        db.delete_board(&b.id).unwrap();
        assert!(db.list_boards().unwrap().is_empty());
    }

    #[test]
    fn maps() {
        let db = temp_db();
        let m = db
            .save_map(WorldMap { id: String::new(), name: "Obojima".into(), image: "assets/map.png".into(), data: Value::Null, updated: 0 })
            .unwrap();
        assert_eq!(m.data["pins"], serde_json::json!([]));
        assert!(db.list_maps().unwrap()[0].category.is_empty());
        let mut m2 = m.clone();
        m2.data = serde_json::json!({"pins":[],"noteId":"world-note"});
        db.save_map(m2.clone()).unwrap();
        assert_eq!(db.map_pins().unwrap()[0]["noteId"], "world-note");
        m2.data = serde_json::json!({ "category":"Settlement", "caption":"Trading port", "look":{"finish":"woodland"}, "pins": [{ "id": "p", "x": 0.5, "y": 0.25, "title": "Yatamon" }] });
        db.save_map(m2).unwrap();
        let directory = db.map_pins().unwrap();
        assert_eq!(directory[0]["pins"][0]["id"], "p");
        assert!(directory[0].get("image").is_none());
        let list = db.list_maps().unwrap();
        assert_eq!((list.len(), list[0].pins), (1, 1));
        assert_eq!(list[0].category, "Settlement");
        assert_eq!(list[0].caption, "Trading port");
        assert_eq!(db.get_map(&m.id).unwrap().unwrap().data["look"]["finish"], "woodland");
        assert_eq!(db.get_map(&m.id).unwrap().unwrap().data["pins"][0]["title"], "Yatamon");
        db.delete_map(&m.id).unwrap();
        assert!(db.list_maps().unwrap().is_empty());
    }

    #[test]
    fn separate_map_libraries() {
        let db = temp_db();
        db.conn.execute("DELETE FROM settings WHERE key='battleLibraryV1'",[]).unwrap();
        for (id,name,pins) in [("world","Map 1",serde_json::json!([{"map":"town"}])),("town","Battle map 1",serde_json::json!([])),("battle","Battle map 2",serde_json::json!([]))] {
            db.save_map(WorldMap {id:id.into(),name:name.into(),image:id.into(),data:serde_json::json!({"pins":pins}),updated:0}).unwrap();
        }
        db.set_setting("tableMap",&serde_json::json!("world")).unwrap();
        db.set_setting("battle.world",&serde_json::json!({"tokens":[{"x":3}]})).unwrap();
        db.set_setting("battle.battle",&serde_json::json!({"grid":15})).unwrap();
        db.set_setting("scenery.battle",&serde_json::json!("data:image/webp;base64,AA")).unwrap();
        Db::separate_battlemaps(&db.conn).unwrap();
        Db::separate_battlemaps(&db.conn).unwrap();
        assert_eq!(db.list_maps().unwrap().len(),2);
        assert_eq!(db.map_pins().unwrap().len(),1);
        assert!(db.get_map("battle").unwrap().is_none());
        let list = db.list_battlemaps().unwrap();
        assert_eq!(list.len(),2);
        assert!(list.iter().all(|m| m.image=="battle"||m.image.is_empty()));
        let recovered=list.iter().find(|m| m.image.is_empty()).unwrap();
        assert_eq!(db.settings().unwrap()[&format!("battle.{}",recovered.id)]["tokens"][0]["x"],3);
        assert!(!db.settings().unwrap().contains_key("tableMap"));
        db.delete_battlemap("world").unwrap();
        assert!(db.get_map("world").unwrap().is_some());
        db.delete_battlemap("battle").unwrap();
        assert!(!db.settings().unwrap().contains_key("battle.battle"));
        assert!(!db.settings().unwrap().contains_key("scenery.battle"));
        let m=db.save_battlemap(BattleMap{id:String::new(),name:"Arena".into(),image:"test".into()}).unwrap();
        assert!(db.get_map(&m.id).unwrap().is_none());
        db.delete_map(&m.id).unwrap();
        assert_eq!(db.list_battlemaps().unwrap().len(),2);
        // A moving map's file goes with the last map that shows it.
        let film=|| BattleMap{id:String::new(),name:"River".into(),image:"moving-maps/River.mp4".into()};
        let (one,two)=(db.save_battlemap(film()).unwrap(),db.save_battlemap(film()).unwrap());
        let world=db.save_map(WorldMap{id:String::new(),name:"River".into(),image:film().image,data:Value::Null,updated:0}).unwrap();
        assert_eq!(db.delete_battlemap(&one.id).unwrap(),None);
        assert_eq!(db.delete_battlemap(&two.id).unwrap(),None);
        assert_eq!(db.delete_map(&world.id).unwrap().as_deref(),Some("moving-maps/River.mp4"));
        assert_eq!(db.delete_battlemap(&m.id).unwrap(),None);
    }

    #[test]
    fn moving_notes_keeps_everything_but_their_type() {
        let mut db = temp_db();
        let kind = |id: &str| PageType {
            id: id.into(), name: id.into(), plural: id.into(), icon: String::new(), color: String::new(),
            subtypes: serde_json::json!([]), fields: serde_json::json!([]), body_template: String::new(), sort: 0,
        };
        db.save_type(kind("ships")).unwrap();
        db.save_type(kind("item")).unwrap();
        let mut p = page("The Gull", "Links to [[Port]].");
        p.type_id = "ships".into();
        p.subtype = "Sloop".into();
        let p = db.save_page(p).unwrap();
        assert!(db.delete_type("ships").is_err());
        assert!(db.move_notes(&[p.id.clone()], "gone").is_err());
        assert_eq!(db.move_notes(&[p.id.clone(), "nobody".into()], "item").unwrap(), vec![p.id.clone()]);
        assert!(db.move_notes(&[p.id.clone()], "item").unwrap().is_empty());
        let after = db.get_page(&p.id).unwrap().unwrap();
        assert_eq!((after.type_id.as_str(), after.subtype.as_str(), after.body.as_str(), after.updated), ("item", "Sloop", p.body.as_str(), p.updated));
        db.delete_type("ships").unwrap();
    }

    #[test]
    fn moving_a_map_does_not_write_its_picture_again() {
        let db = temp_db();
        let picture = format!("data:image/webp;base64,{}", "Az09".repeat(500_000));
        let data = |x: f64| serde_json::json!({"pins":[{"id":"a","x":0.5,"y":0.5}],"view":{"x":x,"y":2,"k":1}});
        let m = db.save_map(WorldMap { id: String::new(), name: "World".into(), image: picture.clone(), data: data(1.0), updated: 0 }).unwrap();
        db.conn.execute_batch("PRAGMA cache_spill=OFF").unwrap();
        // The rollback journal holds each block that is about to change.
        let written = |x: f64| {
            db.conn.execute_batch("BEGIN").unwrap();
            db.save_map_data(&m.id, "World", &data(x)).unwrap();
            let journal = std::fs::metadata(format!("{}-journal", db.path.display())).unwrap().len();
            db.conn.execute_batch("COMMIT").unwrap();
            journal
        };
        assert!(written(-1234.5678) < 100_000);
        assert!(written(7.0) < 100_000);
        let after = db.get_map(&m.id).unwrap().unwrap();
        assert_eq!((after.image, &after.data), (picture, &data(7.0)));
        assert_eq!(db.list_maps().unwrap()[0].pins, 1);
        assert_eq!(db.map_pins().unwrap()[0]["pins"][0]["id"], "a");
        assert!(db.save_map_data("gone", "World", &data(1.0)).is_err());
    }

    #[test]
    fn a_picture_the_interface_has_is_not_sent_again() {
        let picture = "0123456789".repeat(2000);
        // What `mark` in tauri.ts makes of the same picture.
        let mark = format!("same|20000|{0}|{0}|{1}", &picture[..48], &picture[2..50]);
        let known = Some(HashMap::from([("m".to_string(), mark.clone())]));
        let sent = |id: &str, image: &str| { let mut i = image.to_string(); skip_known(&known, id, &mut i); i };
        assert_eq!(sent("m", &picture), mark);
        assert_eq!(sent("other", &picture), picture);
        assert_eq!(sent("m", &(picture.clone() + "x")), picture.clone() + "x");
        assert_eq!(sent("m", ""), "");
    }

    #[test]
    fn a_backup_is_whole_even_while_notes_are_saved() {
        let mut db = temp_db();
        for i in 0..40 {
            db.save_page(page(&format!("Note {i}"), &"words ".repeat(20000))).unwrap();
        }
        let dir = db.path.parent().unwrap().join("backups");
        // What an earlier copy left behind when the app was closed halfway.
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("unfinished.db"), b"half a copy").unwrap();
        let (from, to) = (db.path.clone(), dir.clone());
        let copying = std::thread::spawn(move || Db::daily_backup(&from, &to));
        for i in 0..5 {
            db.save_page(page(&format!("Later {i}"), "text")).unwrap();
            std::thread::sleep(std::time::Duration::from_millis(10));
        }
        copying.join().unwrap().unwrap();
        let files: Vec<_> = std::fs::read_dir(&dir).unwrap().map(|f| f.unwrap().path()).collect();
        assert_eq!(files.len(), 1);
        let copy = Db::open(&files[0]).unwrap();
        assert!((40..=45).contains(&copy.list_pages().unwrap().len()));
        assert_eq!(copy.conn.query_row("PRAGMA integrity_check", [], |r| r.get::<_, String>(0)).unwrap(), "ok");
        // Once a day: a second opening leaves the copy alone.
        let made = std::fs::metadata(&files[0]).unwrap().modified().unwrap();
        Db::daily_backup(&db.path, &dir).unwrap();
        assert_eq!(std::fs::metadata(&files[0]).unwrap().modified().unwrap(), made);
    }

    /// Timings on a big made-up campaign: cargo test --release -- --ignored --nocapture
    #[test]
    #[ignore]
    fn how_long_a_big_campaign_takes() {
        let mut db = temp_db();
        let tx = db.conn.transaction().unwrap();
        for i in 0..1000 {
            let banner = if i % 4 == 0 { format!("data:image/webp;base64,{}", "A".repeat(400_000)) } else { String::new() };
            tx.execute("INSERT INTO pages(id,type_id,title,banner,body,created,updated) VALUES(?1,'npc',?1,?2,?3,1,1)",
                params![format!("p{i}"), banner, "words ".repeat(600)]).unwrap();
            tx.execute("INSERT INTO links VALUES(?1,?2)", params![format!("p{i}"), format!("p{}", i % 100)]).unwrap();
        }
        tx.commit().unwrap();
        let time = |name: &str, f: &dyn Fn()| { let t = std::time::Instant::now(); f(); println!("{name}: {:?}", t.elapsed()); };
        time("whole copy", &|| Db::daily_backup(&db.path, &db.path.parent().unwrap().join("backups")).unwrap());
        time("list_pages", &|| { db.list_pages().unwrap(); });
        time("backlinks", &|| assert_eq!(db.backlinks("p5").unwrap().len(), 9));
    }

    #[test]
    fn settings_and_types() {
        let db = temp_db();
        db.set_setting("name", &serde_json::json!("Obojima")).unwrap();
        assert_eq!(db.settings().unwrap()["name"], serde_json::json!("Obojima"));
        let t = db
            .save_type(PageType {
                id: String::new(),
                name: "NPC".into(),
                plural: "NPCs".into(),
                icon: "user".into(),
                color: "".into(),
                subtypes: serde_json::json!([]),
                fields: serde_json::json!([]),
                body_template: String::new(),
                sort: 0,
            })
            .unwrap();
        assert_eq!(db.list_types().unwrap().len(), 1);
        db.delete_type(&t.id).unwrap();
        Db::daily_backup(&db.path, &db.path.parent().unwrap().join("backups")).unwrap();
    }
}
