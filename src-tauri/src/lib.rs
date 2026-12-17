mod db;
mod import;

use db::{Board, BoardSummary, Db, Graph, MapSummary, WorldMap, Page, PageSummary, PageType, Relation, SearchHit};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};

/// The open world (a folder holding `world.lair`), if any.
pub struct AppState {
    db: Mutex<Option<Db>>,
}

type R<T> = Result<T, String>;

/// Per-device settings, kept in the app's config folder (never on the USB).
#[derive(Serialize, Deserialize, Default, Clone)]
pub struct DeviceConfig {
    /// Folder of the world opened last on this device.
    pub last: Option<String>,
    /// Worlds opened on this device, newest first.
    pub recent: Vec<String>,
    /// Shared assets folder (for example E:\Obsidian\Vault Assets).
    pub library: Option<String>,
}

fn config_path(app: &AppHandle) -> R<PathBuf> {
    Ok(app.path().app_config_dir().map_err(|e| e.to_string())?.join("device.json"))
}

fn read_config(app: &AppHandle) -> DeviceConfig {
    config_path(app)
        .ok()
        .and_then(|p| std::fs::read_to_string(p).ok())
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn write_config(app: &AppHandle, c: &DeviceConfig) -> R<()> {
    let p = config_path(app)?;
    if let Some(d) = p.parent() {
        std::fs::create_dir_all(d).map_err(|e| e.to_string())?;
    }
    std::fs::write(p, serde_json::to_string_pretty(c).unwrap()).map_err(|e| e.to_string())
}

/// Backups go to the computer's own drive, one folder per world.
fn backup_dir(app: &AppHandle, world: &Path) -> R<PathBuf> {
    let name = world.file_name().and_then(|s| s.to_str()).unwrap_or("world");
    let safe: String = name.chars().map(|c| if c.is_alphanumeric() || c == '-' || c == '_' { c } else { '_' }).collect();
    Ok(app.path().app_data_dir().map_err(|e| e.to_string())?.join("backups").join(safe))
}

fn with_db<T>(s: &State<AppState>, f: impl FnOnce(&mut Db) -> R<T>) -> R<T> {
    let mut guard = s.db.lock().map_err(|e| e.to_string())?;
    match guard.as_mut() {
        Some(db) => f(db),
        None => Err("No world is open.".into()),
    }
}

#[tauri::command]
fn device_config(app: AppHandle) -> DeviceConfig {
    read_config(&app)
}

#[tauri::command]
fn set_library(app: AppHandle, path: Option<String>) -> R<DeviceConfig> {
    let mut c = read_config(&app);
    c.library = path;
    write_config(&app, &c)?;
    Ok(c)
}

/// Open (or create) the world in `folder`. Returns the world's settings.
#[tauri::command]
fn open_world(app: AppHandle, s: State<AppState>, folder: String) -> R<HashMap<String, Value>> {
    let dir = PathBuf::from(&folder);
    let db = Db::open(&dir.join("world.lair"))?;
    if let Err(err) = backup_dir(&app, &dir).and_then(|b| db.daily_backup(&b)) {
        log::warn!("backup failed: {err}");
    }
    let settings = db.settings()?;
    *s.db.lock().map_err(|e| e.to_string())? = Some(db);
    let mut c = read_config(&app);
    c.last = Some(folder.clone());
    c.recent.retain(|r| r != &folder);
    c.recent.insert(0, folder);
    c.recent.truncate(8);
    write_config(&app, &c)?;
    Ok(settings)
}

#[tauri::command]
fn close_world(app: AppHandle, s: State<AppState>) -> R<()> {
    *s.db.lock().map_err(|e| e.to_string())? = None;
    let mut c = read_config(&app);
    c.last = None;
    write_config(&app, &c)
}

#[tauri::command]
fn world_info(s: State<AppState>) -> R<Value> {
    with_db(&s, |db| Ok(serde_json::json!({ "path": db.path.to_string_lossy(), "backend": "sqlite" })))
}

/// One-time import of an Obsidian vault into the open world.
#[tauri::command]
fn import_obsidian(s: State<AppState>, vault: String) -> R<import::ImportReport> {
    with_db(&s, |db| {
        let world_dir = db.path.parent().map(Path::to_path_buf).unwrap_or_default();
        import::import_vault(db, Path::new(&vault), &world_dir)
    })
}

#[derive(Serialize)]
pub struct LibraryFile {
    pub path: String,
    pub rel: String,
    pub kind: &'static str,
}

/// Images and audio in the shared library folder (searched up to 6 levels deep).
#[tauri::command]
fn list_library(app: AppHandle) -> R<Vec<LibraryFile>> {
    let Some(root) = read_config(&app).library else { return Ok(vec![]) };
    let root = PathBuf::from(root);
    let mut out = vec![];
    fn walk(root: &Path, dir: &Path, depth: u32, out: &mut Vec<LibraryFile>) {
        if depth > 6 || out.len() > 5000 {
            return;
        }
        let Ok(rd) = std::fs::read_dir(dir) else { return };
        for entry in rd.flatten() {
            let p = entry.path();
            let name = entry.file_name().to_string_lossy().to_string();
            if name.starts_with('.') {
                continue;
            }
            if p.is_dir() {
                walk(root, &p, depth + 1, out);
                continue;
            }
            let ext = p.extension().and_then(|e| e.to_str()).unwrap_or("").to_lowercase();
            let kind = match ext.as_str() {
                "png" | "jpg" | "jpeg" | "webp" | "gif" | "avif" | "svg" => "image",
                "mp3" | "ogg" | "wav" | "flac" | "m4a" => "audio",
                _ => continue,
            };
            let rel = p.strip_prefix(root).unwrap_or(&p).to_string_lossy().replace('\\', "/");
            out.push(LibraryFile { path: p.to_string_lossy().to_string(), rel, kind });
        }
    }
    walk(&root, &root, 0, &mut out);
    out.sort_by(|a, b| a.rel.to_lowercase().cmp(&b.rel.to_lowercase()));
    Ok(out)
}

#[tauri::command]
fn get_settings(s: State<AppState>) -> R<HashMap<String, Value>> {
    with_db(&s, |db| db.settings())
}

#[tauri::command]
fn set_setting(s: State<AppState>, key: String, value: Value) -> R<()> {
    with_db(&s, |db| db.set_setting(&key, &value))
}

#[tauri::command]
fn list_types(s: State<AppState>) -> R<Vec<PageType>> {
    with_db(&s, |db| db.list_types())
}

#[tauri::command]
fn save_type(s: State<AppState>, t: PageType) -> R<PageType> {
    with_db(&s, |db| db.save_type(t))
}

#[tauri::command]
fn delete_type(s: State<AppState>, id: String) -> R<()> {
    with_db(&s, |db| db.delete_type(&id))
}

#[tauri::command]
fn list_pages(s: State<AppState>) -> R<Vec<PageSummary>> {
    with_db(&s, |db| db.list_pages())
}

#[tauri::command]
fn get_page(s: State<AppState>, id: String) -> R<Option<Page>> {
    with_db(&s, |db| db.get_page(&id))
}

#[tauri::command]
fn save_page(s: State<AppState>, page: Page) -> R<Page> {
    with_db(&s, |db| db.save_page(page))
}

#[tauri::command]
fn delete_page(s: State<AppState>, id: String) -> R<()> {
    with_db(&s, |db| db.delete_page(&id))
}

#[tauri::command]
fn backlinks(s: State<AppState>, id: String) -> R<Vec<PageSummary>> {
    with_db(&s, |db| db.backlinks(&id))
}

#[tauri::command]
fn search(s: State<AppState>, q: String, limit: Option<i64>) -> R<Vec<SearchHit>> {
    with_db(&s, |db| db.search(&q, limit.unwrap_or(20)))
}

#[tauri::command]
fn graph(s: State<AppState>) -> R<Graph> {
    with_db(&s, |db| db.graph())
}

#[tauri::command]
fn list_relations(s: State<AppState>, page: Option<String>) -> R<Vec<Relation>> {
    with_db(&s, |db| db.list_relations(page.as_deref()))
}

#[tauri::command]
fn save_relation(s: State<AppState>, r: Relation) -> R<Relation> {
    with_db(&s, |db| db.save_relation(r))
}

#[tauri::command]
fn delete_relation(s: State<AppState>, id: String) -> R<()> {
    with_db(&s, |db| db.delete_relation(&id))
}

#[tauri::command]
fn list_boards(s: State<AppState>) -> R<Vec<BoardSummary>> {
    with_db(&s, |db| db.list_boards())
}

#[tauri::command]
fn get_board(s: State<AppState>, id: String) -> R<Option<Board>> {
    with_db(&s, |db| db.get_board(&id))
}

#[tauri::command]
fn save_board(s: State<AppState>, board: Board) -> R<Board> {
    with_db(&s, |db| db.save_board(board))
}

#[tauri::command]
fn list_maps(s: State<AppState>) -> R<Vec<MapSummary>> {
    with_db(&s, |db| db.list_maps())
}

#[tauri::command]
fn get_map(s: State<AppState>, id: String) -> R<Option<WorldMap>> {
    with_db(&s, |db| db.get_map(&id))
}

#[tauri::command]
fn save_map(s: State<AppState>, map: WorldMap) -> R<WorldMap> {
    with_db(&s, |db| db.save_map(map))
}

#[tauri::command]
fn delete_map(s: State<AppState>, id: String) -> R<()> {
    with_db(&s, |db| db.delete_map(&id))
}

#[tauri::command]
fn delete_board(s: State<AppState>, id: String) -> R<()> {
    with_db(&s, |db| db.delete_board(&id))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default().level(log::LevelFilter::Info).build(),
                )?;
            }
            app.manage(AppState { db: Mutex::new(None) });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            device_config,
            set_library,
            open_world,
            close_world,
            list_library,
            import_obsidian,
            world_info,
            get_settings,
            set_setting,
            list_types,
            save_type,
            delete_type,
            list_pages,
            get_page,
            save_page,
            delete_page,
            backlinks,
            search,
            graph,
            list_relations,
            save_relation,
            delete_relation,
            list_boards,
            get_board,
            save_board,
            delete_board,
            list_maps,
            get_map,
            save_map,
            delete_map
        ])
        .run(tauri::generate_context!())
        .expect("error while running Lair");
}
