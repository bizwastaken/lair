//! Lair's storage layer: one SQLite file per world, with full-text search.
//!
//! Everything the UI needs goes through the small set of functions here, which
//! `lib.rs` exposes as Tauri commands. The browser fallback in
//! `src/lib/api/local.ts` mirrors this behaviour, so keep the two in step.

use once_cell::sync::Lazy;
use regex::Regex;
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::path::{Path, PathBuf};

pub type Result<T> = std::result::Result<T, String>;

fn e<E: std::fmt::Display>(err: E) -> String {
    err.to_string()
}

const SCHEMA: &str = r#"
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
pub struct MapSummary {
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

pub fn now() -> i64 {
    chrono::Utc::now().timestamp_millis()
}

pub struct Db {
    pub conn: Connection,
    pub path: PathBuf,
}

impl Db {
    pub fn open(path: &Path) -> Result<Db> {
        if let Some(dir) = path.parent() {
            std::fs::create_dir_all(dir).map_err(e)?;
        }
        let conn = Connection::open(path).map_err(e)?;
        // DELETE journal (not WAL) keeps the world a single file, which is safer on a USB stick.
        conn.execute_batch("PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON;").map_err(e)?;
        conn.execute_batch(SCHEMA).map_err(e)?;
        Ok(Db { conn, path: path.to_path_buf() })
    }

    /// Copy the world file into `dir` once a day and keep the newest 14.
    /// Lair passes a folder on the computer's own drive, so losing the USB never loses the world.
    pub fn daily_backup(&self, dir: &Path) -> Result<()> {
        std::fs::create_dir_all(&dir).map_err(e)?;
        let stem = "world";
        let target = dir.join(format!("{}-{}.db", stem, chrono::Local::now().format("%Y-%m-%d")));
        if !target.exists() {
            self.conn
                .execute("VACUUM INTO ?1", params![target.to_string_lossy()])
                .map_err(e)?;
        }
        let mut files: Vec<_> = std::fs::read_dir(&dir)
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

    // ---------- pages ----------

    pub fn list_pages(&self) -> Result<Vec<PageSummary>> {
        let mut st = self
            .conn
            .prepare("SELECT id, type_id, title, subtype, parent_id, icon, banner, summary, pinned, updated, COALESCE(CAST(json_extract(props, '$.\"fc-date\"') AS TEXT), ''), COALESCE(CAST(json_extract(props, '$.\"fc-end\"') AS TEXT), ''), COALESCE(CAST(json_extract(props, '$.obsidian_path') AS TEXT), '') FROM pages ORDER BY title COLLATE NOCASE")
            .map_err(e)?;
        let rows = st
            .query_map([], |r| {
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
                })
            })
            .map_err(e)?;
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

    pub fn save_page(&mut self, mut p: Page) -> Result<Page> {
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
        Ok(p)
    }

    pub fn delete_page(&mut self, id: &str) -> Result<()> {
        let tx = self.conn.transaction().map_err(e)?;
        tx.execute("DELETE FROM pages WHERE id = ?1", params![id]).map_err(e)?;
        tx.execute("DELETE FROM links WHERE src = ?1", params![id]).map_err(e)?;
        tx.execute("DELETE FROM pages_fts WHERE id = ?1", params![id]).map_err(e)?;
        tx.execute("DELETE FROM relations WHERE a = ?1 OR b = ?1", params![id]).map_err(e)?;
        tx.execute("UPDATE pages SET parent_id = NULL WHERE parent_id = ?1", params![id]).map_err(e)?;
        tx.commit().map_err(e)?;
        Ok(())
    }

    /// Pages whose body or properties link to `id` by title.
    pub fn backlinks(&self, id: &str) -> Result<Vec<PageSummary>> {
        let title: Option<String> = self
            .conn
            .query_row("SELECT lower(title) FROM pages WHERE id = ?1", params![id], |r| r.get(0))
            .optional()
            .map_err(e)?;
        let Some(title) = title else { return Ok(vec![]) };
        let ids: Vec<String> = {
            let mut st = self.conn.prepare("SELECT DISTINCT src FROM links WHERE dst = ?1 AND src != ?2").map_err(e)?;
            let rows = st.query_map(params![title, id], |r| r.get(0)).map_err(e)?;
            rows.collect::<std::result::Result<_, _>>().map_err(e)?
        };
        let all = self.list_pages()?;
        Ok(all.into_iter().filter(|p| ids.contains(&p.id)).collect())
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

    pub fn list_maps(&self) -> Result<Vec<MapSummary>> {
        let mut st = self
            .conn
            .prepare("SELECT id, name, image, updated, COALESCE(json_array_length(data, '$.pins'), 0) FROM maps ORDER BY name COLLATE NOCASE")
            .map_err(e)?;
        let rows = st
            .query_map([], |r| Ok(MapSummary { id: r.get(0)?, name: r.get(1)?, image: r.get(2)?, updated: r.get(3)?, pins: r.get(4)? }))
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
                params![m.id, m.name, m.image, m.data.to_string(), m.updated],
            )
            .map_err(e)?;
        Ok(m)
    }

    pub fn delete_map(&self, id: &str) -> Result<()> {
        self.conn.execute("DELETE FROM maps WHERE id = ?1", params![id]).map_err(e)?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_db() -> Db {
        let dir = std::env::temp_dir().join(format!("lair-test-{}", uuid::Uuid::new_v4()));
        Db::open(&dir.join("world.db")).unwrap()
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
    fn summaries_expose_imported_paths_without_changing_native_pages() {
        let mut db = temp_db();
        let mut imported = page("A", "");
        imported.props = serde_json::json!({"obsidian_path": "Assets/Roll Tables/A.md"});
        db.save_page(imported).unwrap();
        db.save_page(page("B", "")).unwrap();
        let rows = db.list_pages().unwrap();
        assert_eq!(rows[0].obsidian_path, "Assets/Roll Tables/A.md");
        assert_eq!(rows[1].obsidian_path, "");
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
        let mut m2 = m.clone();
        m2.data = serde_json::json!({ "pins": [{ "id": "p", "x": 0.5, "y": 0.25, "title": "Yatamon" }] });
        db.save_map(m2).unwrap();
        let list = db.list_maps().unwrap();
        assert_eq!((list.len(), list[0].pins), (1, 1));
        assert_eq!(db.get_map(&m.id).unwrap().unwrap().data["pins"][0]["title"], "Yatamon");
        db.delete_map(&m.id).unwrap();
        assert!(db.list_maps().unwrap().is_empty());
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
        db.daily_backup(&db.path.parent().unwrap().join("backups")).unwrap();
    }
}
