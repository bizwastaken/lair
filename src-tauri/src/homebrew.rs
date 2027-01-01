use crate::{config_path, read_config, R};
use rusqlite::{Connection, OpenFlags};
use serde_json::{json, Value};
use tauri::AppHandle;

fn library_path(app: &AppHandle) -> R<std::path::PathBuf> {
    if let Some(folder) = read_config(app).library {
        let portable = std::path::Path::new(&folder).join("homebrew.sqlite");
        if portable.is_file() { return Ok(portable); }
    }
    Ok(config_path(app)?.with_file_name("homebrew.sqlite"))
}

fn open(path: &std::path::Path) -> R<Connection> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    open_library(path)
}

fn open_library(path: &std::path::Path) -> R<Connection> {
    let db = Connection::open(path).map_err(|e| e.to_string())?;
    db.execute_batch(
        "CREATE TABLE IF NOT EXISTS library (id INTEGER PRIMARY KEY, revision INTEGER, body TEXT);
         INSERT OR IGNORE INTO library VALUES(1,0,'{}');"
    ).map_err(|e| e.to_string())?;
    Ok(db)
}

// Read legacy collections without opening a different campaign in the app.
#[tauri::command]
pub fn read_homebrew(app: AppHandle) -> R<Value> {
    let path = library_path(&app)?;
    let db = open(&path)?;
    let (revision, body): (i64, String) = db.query_row(
        "SELECT revision,body FROM library WHERE id=1", [], |r| Ok((r.get(0)?,r.get(1)?))
    ).map_err(|e| e.to_string())?;
    let mut sources = Vec::new();
    for folder in read_config(&app).recent {
        let path = std::path::Path::new(&folder).join("world.lair");
        if !path.is_file() { continue; }
        let Ok(world) = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY) else { continue };
        let Ok(mut query) = world.prepare(
            "SELECT key,value FROM settings WHERE key IN ('name','customCreatures','customSpells','customItems')"
        ) else { continue };
        let Ok(rows) = query.query_map([], |r| Ok((r.get::<_,String>(0)?,r.get::<_,String>(1)?))) else { continue };
        let mut source = json!({"folder":folder});
        for (key,value) in rows.flatten() {
            if let Ok(data) = serde_json::from_str(&value) { source[key] = data; }
        }
        sources.push(source);
    }
    Ok(json!({"revision":revision,"body":body,"store":path,"sources":sources}))
}

#[tauri::command]
pub fn save_homebrew(app: AppHandle, store: String, revision: i64, body: String) -> R<()> {
    let path = library_path(&app)?;
    if path != std::path::Path::new(&store) {
        return Err("The shared Library moved. Reopen the campaign before editing it.".into());
    }
    let db = open(&path)?;
    save(&db,revision,&body)
}

fn save(db: &Connection, revision: i64, body: &str) -> R<()> {
    let changed = db.execute(
        "UPDATE library SET revision=revision+1,body=?1 WHERE id=1 AND revision=?2",
        rusqlite::params![body,revision],
    ).map_err(|e| e.to_string())?;
    if changed == 0 { return Err("Library changed in another window. Reopen the campaign and try again.".into()); }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn library_survives_reopening_and_rejects_stale_writes() {
        let folder=std::env::temp_dir().join(uuid::Uuid::new_v4().to_string());
        std::fs::create_dir(&folder).unwrap();
        let file=folder.join("homebrew.sqlite");
        let body=r#"{"entries":[{"name":"Night Owl"}]}"#;
        {
            let first=open_library(&file).unwrap();
            let other=open_library(&file).unwrap();
            save(&first,0,body).unwrap();
            assert!(save(&other,0,"{}").is_err());
        }
        let reopened=open_library(&file).unwrap();
        let value:String=reopened.query_row("SELECT body FROM library WHERE revision=1",[],|r|r.get(0)).unwrap();
        assert_eq!(value,body);
        drop(reopened);
        std::fs::remove_file(file).unwrap();
        std::fs::remove_dir(folder).unwrap();
    }
}
