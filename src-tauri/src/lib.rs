mod homebrew;
mod updates;
mod worker;
mod modules;
mod moving;
mod pictures;
mod sounds;
mod db;
mod note_files;
mod campaign_files;
mod wayfarer;
mod wayfarer_login;
mod import;

use db::{BattleMap, Board, BoardSummary, Db, Graph, MapSummary, WorldMap, Page, PageSummary, PageType, Relation, SearchHit};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, State};

/// The open world (a folder holding `world.lair`), if any.
pub struct AppState {
    db: Mutex<Option<Db>>,
}

type R<T> = Result<T, String>;

/// Commands that must run on the window's own thread, because they change windows.
/// Every other plain command reads or writes files, and runs in the queue in worker.rs.
const ON_WINDOW: [&str; 4] = ["tv_fullscreen", "close_pane", "set_zoom", "finish_closing"];

/// How long closing waits for the page to hand over its last saves, in case the page has stopped.
const LAST_SAVES: std::time::Duration = std::time::Duration::from_secs(5);

#[tauri::command]
async fn export_markdown(app: AppHandle, name: String, text: String) -> R<bool> {
    use tauri_plugin_dialog::DialogExt;
    let Some(file) = app.dialog().file().add_filter("Markdown", &["md"])
        .set_file_name(name).blocking_save_file() else { return Ok(false) };
    let path = file.into_path().map_err(|e| e.to_string())?;
    if path.extension().and_then(|s| s.to_str()) != Some("md") {
        return Err("Choose a Markdown file".into());
    }
    std::fs::write(path, text).map_err(|e| e.to_string())?;
    Ok(true)
}

/// Per-device settings, kept in the app's config folder (never on the USB).
#[derive(Serialize, Deserialize, Default, Clone)]
pub struct DeviceConfig {
    /// Folder of the world opened last on this device.
    pub last: Option<String>,
    /// Worlds opened on this device, newest first.
    pub recent: Vec<String>,
    #[serde(default)]
    pub deleted: Vec<String>,
    /// Shared assets folder (for example E:\Obsidian\Vault Assets).
    pub library: Option<String>,
    /// Extra folders of songs for the Soundbar, played from where they are.
    #[serde(default)]
    pub music: Vec<String>,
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
    // Keep the previous library intact if a folder move cannot be recorded.
    let tmp = p.with_extension(format!("{}.tmp", uuid::Uuid::new_v4()));
    let result = std::fs::write(&tmp, serde_json::to_string_pretty(c).unwrap())
        .and_then(|_| std::fs::rename(&tmp, &p));
    if result.is_err() { let _ = std::fs::remove_file(&tmp); }
    result.map_err(|e| e.to_string())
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

#[tauri::command]
fn set_music_folders(app: AppHandle, paths: Vec<String>) -> R<DeviceConfig> {
    let mut c = read_config(&app);
    c.music = paths;
    write_config(&app, &c)?;
    Ok(c)
}

/// Back up a world once the app has settled. Copying it first would hold up the first opening of each day.
fn backup_later(world: PathBuf, to: PathBuf) {
    static ONE: Mutex<()> = Mutex::new(());
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_secs(10));
        // Opening one world after another never copies two at once.
        let _one = ONE.lock().unwrap_or_else(|e| e.into_inner());
        if let Err(err) = Db::daily_backup(&world, &to) {
            log::warn!("backup failed: {err}");
        }
    });
}

/// Open (or create) the world in `folder`. Returns the world's settings.
#[tauri::command]
fn open_world(app: AppHandle, s: State<AppState>, folder: String, create: bool) -> R<HashMap<String, Value>> {
    let dir = PathBuf::from(&folder);
    // A new book may name a folder that doesn't exist yet. Opening never makes one.
    if create {
        if dir.file_name().is_some_and(|n| n.eq_ignore_ascii_case("Deleted campaigns")) {
            return Err("Choose a name other than Deleted campaigns.".into());
        }
        std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        note_files::real_dir(&dir).map_err(|e| e.to_string())?;
        if std::fs::read_dir(&dir).map_err(|e| e.to_string())?.next().is_some() {
            return Err("This folder already holds files. Choose a different campaign name.".into());
        }
    }
    let db = Db::campaign(&dir, create)?;
    if let Ok(to) = backup_dir(&app, &dir) {
        backup_later(db.path.clone(), to);
    }
    let settings = db.settings()?;
    *s.db.lock().map_err(|e| e.to_string())? = Some(db);
    let mut c = read_config(&app);
    if let Some(moved) = c.library.as_deref().and_then(|l| relocate_library(l, &folder, |p| Path::new(p).is_dir())) {
        c.library = Some(moved);
    }
    for path in c.music.iter_mut() {
        if let Some(moved) = relocate_library(path, &folder, |p| Path::new(p).is_dir()) {
            *path = moved;
        }
    }
    if c.library.as_deref().is_none_or(|path| !Path::new(path).is_dir()) {
        c.library = Path::new(&folder).ancestors()
            .map(|parent| parent.join("Obsidian").join("Vault Assets"))
            .find(|path| path.join("compendium.json.gz").is_file())
            .map(|path| path.to_string_lossy().into_owned())
            .or(c.library);
    }
    c.deleted.retain(|r| r != &folder);
    c.last = Some(folder.clone());
    c.recent.retain(|r| r != &folder);
    c.recent.insert(0, folder);
    c.recent.truncate(SHELF);
    write_config(&app, &c)?;
    Ok(settings)
}

/// The most books the shelf remembers.
const SHELF: usize = 200;

#[derive(Serialize)]
struct Book {
    folder: String,
    /// False when the drive is unplugged or the folder has moved.
    found: bool,
    settings: HashMap<String, Value>,
    deleted: bool,
}

/// Every world this device knows, with what its cover needs. Reads the files and never changes them.
#[tauri::command]
async fn shelf(app: AppHandle) -> Vec<Book> {
    let config=read_config(&app);
    let read = |folder: String| {
        let deleted=config.deleted.contains(&folder);
        let settings = Db::cover(Path::new(&folder));
        Book { found: settings.is_some(), settings: settings.unwrap_or_default(), folder, deleted }
    };
    config.recent.into_iter().chain(config.deleted.iter().cloned()).map(read).collect()
}

#[tauri::command]
fn change_campaign(app: AppHandle, s: State<AppState>, folder:String, action:String, name:String)->R<String>{
    let mut active=s.db.lock().map_err(|e|e.to_string())?;
    let next=campaign_files::change(&mut active,read_config(&app),&folder,&action,&name,|c|write_config(&app,c))?;
    if let Some(db)=active.as_ref(){
        if let Ok(to)=backup_dir(&app,Path::new(&next)){backup_later(db.path.clone(),to)}
    }
    Ok(next)
}

/// Take a world off the shelf. Its folder is left alone.
#[tauri::command]
fn forget_world(app: AppHandle, folder: String) -> R<DeviceConfig> {
    let mut c = read_config(&app);
    c.recent.retain(|r| r != &folder);
    c.deleted.retain(|r| r != &folder);
    if c.last.as_ref()==Some(&folder){c.last=None}
    write_config(&app, &c)?;
    Ok(c)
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
fn import_obsidian(app: AppHandle, s: State<AppState>, vault: String) -> R<import::ImportReport> {
    let vault_dir = PathBuf::from(&vault);
    let mut report = with_db(&s, |db| {
        let world_dir = db.path.parent().map(Path::to_path_buf).unwrap_or_default();
        import::import_vault(db, &vault_dir, &world_dir)
    })?;
    // The vault's shared assets folder (music, rules, art) becomes this device's library.
    let mut c = read_config(&app);
    if c.library.as_deref().map(|l| !Path::new(l).is_dir()).unwrap_or(true) {
        if let Some(assets) = vault_dir.parent().map(|p| p.join("Vault Assets")).filter(|p| p.is_dir()) {
            c.library = Some(assets.to_string_lossy().to_string());
            write_config(&app, &c)?;
            report.library = c.library.clone();
        }
    }
    // Keep a single reference pack alongside the shared music and rules. Never
    // overwrite an existing pack or copy it into a campaign.
    if let Some(dir) = c.library.as_deref().map(Path::new).filter(|p| p.is_dir()) {
        let dest = dir.join(COMPENDIUM);
        if !dest.exists() {
            let source = vault_dir.join(".obsidian/plugins/wayfarer-compendium/library.json.gz");
            if let Ok(mut reader) = std::fs::File::open(source) {
                if let Ok(mut writer) = std::fs::File::create_new(&dest) {
                    if std::io::copy(&mut reader, &mut writer).is_err() {
                        drop(writer);
                        let _ = std::fs::remove_file(&dest);
                    }
                }
            }
        }
        report.compendium = dest.is_file();
    }
    Ok(report)
}

/// File name used in shared assets and in older campaign folders.
const COMPENDIUM: &str = "compendium.json.gz";

/// USB drive letters change between computers. If the saved library folder is
/// missing, try the same path on the drive the world was opened from.
fn relocate_library(library: &str, world: &str, exists: impl Fn(&str) -> bool) -> Option<String> {
    if exists(library) {
        return None;
    }
    let drive = |p: &str| {
        let b = p.as_bytes();
        (b.len() >= 2 && b[1] == b':' && b[0].is_ascii_alphabetic()).then(|| p[..1].to_string())
    };
    let (Some(_), Some(w)) = (drive(library), drive(world)) else { return None };
    let moved = format!("{}{}", w, &library[1..]);
    exists(&moved).then_some(moved)
}

#[derive(Serialize)]
pub struct LibraryFile {
    pub path: String,
    /// Path inside its folder, with forward slashes.
    pub rel: String,
    pub kind: &'static str,
    /// "music" for a folder chosen in the Soundbar, "added" for songs kept with the world.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub from: Option<&'static str>,
}

/// Images, audio and Markdown in a folder (searched up to 8 levels deep).
fn walk_library(dir: &Path, rel: &str, depth: u32, out: &mut Vec<LibraryFile>) {
    if depth > 8 || out.len() > 30000 {
        return;
    }
    let Ok(rd) = std::fs::read_dir(dir) else { return };
    for entry in rd.flatten() {
        let p = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        if name.starts_with('.') {
            continue;
        }
        let rel = if rel.is_empty() { name } else { format!("{rel}/{name}") };
        // The listing already says what most entries are. Asking again for each file is slow on a USB stick.
        let folder = entry.file_type().map(|t| if t.is_symlink() { p.is_dir() } else { t.is_dir() }).unwrap_or(false);
        if folder {
            walk_library(&p, &rel, depth + 1, out);
            continue;
        }
        let ext = p.extension().and_then(|e| e.to_str()).unwrap_or("").to_lowercase();
        let kind = match ext.as_str() {
            "png" | "jpg" | "jpeg" | "webp" | "gif" | "avif" | "svg" => "image",
            e if sounds::EXTENSIONS.contains(&e) => "audio",
            "md" => "text",
            _ => continue,
        };
        out.push(LibraryFile { path: p.to_string_lossy().to_string(), rel, kind, from: None });
    }
}

/// The shared library, then the Soundbar's own folders and the songs added to this world.
#[tauri::command(async)]
fn list_library(app: AppHandle, s: State<AppState>) -> R<Vec<LibraryFile>> {
    let config = read_config(&app);
    let mut out = vec![];
    if let Some(root) = &config.library {
        walk_library(Path::new(root), "", 0, &mut out);
    }
    let mut songs = |dir: &Path, name: &str, from: &'static str| {
        let mut found = vec![];
        walk_library(dir, name, 0, &mut found);
        out.extend(found.into_iter().filter(|f| f.kind == "audio").map(|f| LibraryFile { from: Some(from), ..f }));
    };
    for (path, name) in sounds::folder_names(&config.music) {
        songs(Path::new(&path), &name, "music");
    }
    if let Ok(world) = world_dir(&s) {
        songs(&world.join(sounds::FOLDER), sounds::NAME, "added");
    }
    out.sort_by_cached_key(|f| f.rel.to_lowercase());
    Ok(out)
}

/// Copy one song into the world. The bytes are the request's body; its folder and file name are headers.
#[tauri::command(async)]
fn add_song(s: State<AppState>, request: tauri::ipc::Request) -> R<()> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else { return Err("The song did not arrive in one piece.".into()) };
    let header = |key: &str| request.headers().get(key).and_then(|v| v.to_str().ok()).map(sounds::decode).unwrap_or_default();
    sounds::add(&world_dir(&s)?, &header("folder"), &header("name"), bytes)
}

/// Delete the world's own copy of an added song. Songs in the user's folders can't be named here.
#[tauri::command(async)]
fn remove_song(s: State<AppState>, rel: String) -> R<()> {
    sounds::remove(&world_dir(&s)?, &rel)
}

/// Add the next piece of a moving map. The bytes are the request's body, so a large video never has to fit in memory.
#[tauri::command(async)]
fn add_map_part(s: State<AppState>, request: tauri::ipc::Request) -> R<()> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else { return Err("The map did not arrive in one piece.".into()) };
    let header = |key: &str| request.headers().get(key).and_then(|v| v.to_str().ok()).unwrap_or_default();
    moving::append(&world_dir(&s)?, header("id"), header("first") == "1", bytes)
}

/// Name a moving map once all of it has arrived. The body is its still picture.
#[tauri::command(async)]
fn finish_map_file(s: State<AppState>, request: tauri::ipc::Request) -> R<String> {
    let tauri::ipc::InvokeBody::Raw(still) = request.body() else { return Err("The map did not arrive in one piece.".into()) };
    let header = |key: &str| request.headers().get(key).and_then(|v| v.to_str().ok()).map(sounds::decode).unwrap_or_default();
    moving::finish(&world_dir(&s)?, &header("id"), &header("name"), still)
}

#[tauri::command(async)]
fn cancel_map_file(s: State<AppState>, id: String) -> R<()> {
    moving::cancel(&world_dir(&s)?, &id)
}

fn world_dir(s: &State<AppState>) -> R<PathBuf> {
    with_db(s, |db| db.path.parent().map(Path::to_path_buf).ok_or_else(|| "No world folder.".into()))
}

#[tauri::command]
fn list_modules(s: State<AppState>) -> R<Vec<modules::ModuleFiles>> {
    modules::list(&world_dir(&s)?)
}

#[tauri::command]
fn save_module(s: State<AppState>, id: String, manifest: String, code: String) -> R<()> {
    modules::save(&world_dir(&s)?, &id, &manifest, &code)
}

#[tauri::command]
fn delete_module(s: State<AppState>, id: String) -> R<()> {
    modules::delete(&world_dir(&s)?, &id)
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
fn move_notes(s: State<AppState>, ids: Vec<String>, type_id: String) -> R<Vec<String>> {
    with_db(&s, |db| db.move_notes(&ids, &type_id))
}

#[tauri::command(async)]
fn rename_links(s: State<AppState>, from: String, to: String, skip: Vec<String>) -> R<Vec<String>> {
    with_db(&s, |db| db.rename_links(&from, &to, &skip))
}

/// Keep a picture pasted into a note. The bytes are the request's body.
#[tauri::command(async)]
fn add_picture(s: State<AppState>, request: tauri::ipc::Request) -> R<String> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else { return Err("The picture did not arrive in one piece.".into()) };
    let name = request.headers().get("name").and_then(|v| v.to_str().ok()).map(sounds::decode).unwrap_or_default();
    pictures::add(&world_dir(&s)?, &name, bytes)
}

#[tauri::command]
fn list_pages(s: State<AppState>) -> R<Vec<PageSummary>> {
    with_db(&s, |db| db.list_pages())
}

#[tauri::command]
fn thread_sources(s: State<AppState>) -> R<Vec<(String, String, String, bool, String)>> {
    with_db(&s, |db| db.thread_sources())
}

#[tauri::command]
fn note_facts(s: State<AppState>) -> R<Vec<(String, String, serde_json::Value)>> {
    with_db(&s, |db| db.note_facts())
}

#[tauri::command]
fn get_page(s: State<AppState>, id: String) -> R<Option<Page>> {
    with_db(&s, |db| db.get_page(&id))
}

#[tauri::command]
fn note_versions(s: State<AppState>) -> R<Vec<Value>> {
    with_db(&s, |db| db.note_versions())
}

#[tauri::command]
fn note_version(s: State<AppState>, seq: i64) -> R<Page> {
    with_db(&s, |db| db.note_version(seq))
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
fn map_pins(s: State<AppState>) -> R<Vec<Value>> {
    with_db(&s, |db| db.map_pins())
}

#[tauri::command]
fn list_battlemaps(s: State<AppState>, known: Option<HashMap<String, String>>) -> R<Vec<BattleMap>> {
    let mut maps = with_db(&s, |db| db.list_battlemaps())?;
    for m in &mut maps { db::skip_known(&known, &m.id, &mut m.image); }
    Ok(maps)
}

#[tauri::command]
fn save_battlemap(s: State<AppState>, map: BattleMap) -> R<BattleMap> {
    with_db(&s, |db| db.save_battlemap(map))
}

#[tauri::command]
fn delete_battlemap(s: State<AppState>, id: String) -> R<()> {
    let unused = with_db(&s, |db| db.delete_battlemap(&id))?;
    drop_map_file(&s, unused)
}

#[tauri::command]
fn list_maps(s: State<AppState>, known: Option<HashMap<String, String>>) -> R<Vec<MapSummary>> {
    let mut maps = with_db(&s, |db| db.list_maps())?;
    for m in &mut maps { db::skip_known(&known, &m.id, &mut m.image); }
    Ok(maps)
}

#[tauri::command]
fn get_map(s: State<AppState>, id: String, known: Option<HashMap<String, String>>) -> R<Option<WorldMap>> {
    let mut map = with_db(&s, |db| db.get_map(&id))?;
    if let Some(m) = &mut map { db::skip_known(&known, &m.id, &mut m.image); }
    Ok(map)
}

#[tauri::command]
fn save_map(s: State<AppState>, map: WorldMap) -> R<WorldMap> {
    with_db(&s, |db| db.save_map(map))
}

/// Save everything but the picture.
#[tauri::command]
fn save_map_data(s: State<AppState>, id: String, name: String, data: Value) -> R<()> {
    with_db(&s, |db| db.save_map_data(&id, &name, &data))
}

#[tauri::command]
fn delete_map(s: State<AppState>, id: String) -> R<()> {
    let unused = with_db(&s, |db| db.delete_map(&id))?;
    drop_map_file(&s, unused)
}

/// Delete a moving map's file once no map shows it.
fn drop_map_file(s: &State<AppState>, image: Option<String>) -> R<()> {
    if let Some(image) = image {
        moving::remove(&world_dir(s)?, &image);
    }
    Ok(())
}

#[tauri::command]
fn delete_board(s: State<AppState>, id: String) -> R<()> {
    with_db(&s, |db| db.delete_board(&id))
}

/// Remove a pop-out after its page closed itself. WebView2 ends the page but leaves the empty window behind.
#[tauri::command]
fn close_pane(app: AppHandle, title: String) {
    for (label, pane) in app.webview_windows() {
        if label.starts_with("pane-") && pane.title().is_ok_and(|t| t == title) { let _ = pane.destroy(); }
    }
}

/// The page has saved everything it was still holding back, so the window can go.
#[tauri::command]
fn finish_closing(app: AppHandle) {
    if let Some(window) = app.get_webview_window("main") { let _ = window.destroy(); }
}

/// A screen left of or above the main one has negative positions, which WebView2 reports as huge
/// unsigned numbers. Placing a window there would crash the app.
fn signed(place: f64) -> f64 { place as i64 as i32 as f64 }

/// Draw the app's windows larger or smaller, as a browser's zoom does. The player screen (`except`) stays at
/// its true size, because the map on it is measured against the TV.
#[tauri::command]
fn set_zoom(app: AppHandle, scale: f64, except: String) -> R<()> {
    if !(0.5..=2.0).contains(&scale) { return Err("That size is out of range".into()); }
    for (_, window) in app.webview_windows() {
        let own = window.title().is_ok_and(|t| t == except);
        window.set_zoom(if own { 1.0 } else { scale }).map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Toggle full screen for the player window. It goes to a display the DM isn't using,
/// so the players' view never covers the DM's own screen.
#[tauri::command]
fn tv_fullscreen(app: AppHandle, title: String) -> R<bool> {
    let tv = app.webview_windows().into_iter()
        .find(|(label, w)| label.starts_with("pane-") && w.title().is_ok_and(|t| t == title))
        .map(|(_, w)| w).ok_or("The player screen is not open")?;
    let text = |e: tauri::Error| e.to_string();
    if tv.is_fullscreen().map_err(text)? {
        tv.set_fullscreen(false).map_err(text)?;
        return Ok(true);
    }
    let main = app.get_webview_window("main").ok_or("The main window is not open")?;
    let desk = main.current_monitor().map_err(text)?.map(|m| *m.position());
    let here = tv.current_monitor().map_err(text)?.map(|m| *m.position());
    if here == desk {
        let other = tv.available_monitors().map_err(text)?.into_iter().find(|m| Some(*m.position()) != desk);
        if let Some(m) = other { tv.set_position(*m.position()).map_err(text)?; }
    }
    tv.set_fullscreen(true).map_err(text)?;
    Ok(true)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut context = tauri::generate_context!();
    let main = context.config_mut().app.windows.remove(0);
    let files = std::sync::Arc::new(worker::Worker::new());
    let queue = files.clone();
    let in_order = move |handler: fn(tauri::ipc::Invoke) -> bool| move |invoke: tauri::ipc::Invoke| {
        if ON_WINDOW.contains(&invoke.message.command()) { return handler(invoke); }
        queue.run(move || { handler(invoke); });
        true
    };
    let builder = tauri::Builder::default().plugin(tauri_plugin_dialog::init());
    // macOS: Tauri's stock menu binds Cmd+W to "Close Window", which would close the
    // whole app instead of the current note tab. Keep everything else it offers.
    #[cfg(target_os = "macos")]
    let builder = builder.menu(mac_menu).on_menu_event(|app, event| {
        // Quitting closes the window first, so the last changes are saved.
        if event.id() == "quit" {
            match app.get_webview_window("main") {
                Some(window) => { let _ = window.close(); }
                None => app.exit(0),
            }
        }
    });
    builder
        .setup(move |app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default().level(log::LevelFilter::Info).build(),
                )?;
            }
            app.manage(AppState { db: Mutex::new(None) });
            // A related WebView lets the main window move a live pane without
            // starting another app instance or opening another world connection.
            let handle = app.handle().clone();
            let builder = tauri::WebviewWindowBuilder::from_config(app, &main)?;
            #[cfg(desktop)]
            let builder = builder.on_new_window(move |url, features| {
                use tauri::webview::NewWindowResponse;
                if url.as_str() != "about:blank" { return NewWindowResponse::Deny; }
                let dropped = features.position();
                let mut child = tauri::WebviewWindowBuilder::new(
                    &handle, format!("pane-{}",uuid::Uuid::new_v4()), tauri::WebviewUrl::External(url)
                ).window_features(features)
                 .min_inner_size(370.0, 340.0)
                 .disable_drag_drop_handler()
                 .on_navigation(|url| url.as_str()=="about:blank")
                 .on_document_title_changed(|window, title| { let _ = window.set_title(&title); });
                if let Some(at) = dropped { child = child.position(signed(at.x), signed(at.y)); }
                match child.build() {
                    Ok(window) => NewWindowResponse::Create { window },
                    Err(_) => NewWindowResponse::Deny,
                }
            });
            let window = builder.build()?;
            // The usual window doesn't fit on a laptop, so it fills the screen there.
            if let Ok(Some(m)) = window.current_monitor() {
                let room = m.size().to_logical::<f64>(m.scale_factor());
                if room.width < 1560.0 || room.height < 980.0 { let _ = window.maximize(); }
            }
            let app_handle = app.handle().clone();
            let asked = std::sync::atomic::AtomicBool::new(false);
            window.on_window_event(move |event| match event {
                // The page saves a moment after each change, so it is asked for the last ones first.
                tauri::WindowEvent::CloseRequested { api, .. } => {
                    api.prevent_close();
                    if asked.swap(true, std::sync::atomic::Ordering::SeqCst) { return; }
                    let app = app_handle.clone();
                    if app.emit("closing", ()).is_err() { return finish_closing(app); }
                    std::thread::spawn(move || {
                        std::thread::sleep(LAST_SAVES);
                        finish_closing(app);
                    });
                }
                tauri::WindowEvent::Destroyed => {
                    for (label,child) in app_handle.webview_windows() {
                        if label.starts_with("pane-") { let _ = child.destroy(); }
                    }
                }
                _ => {}
            });
            Ok(())
        })
        .invoke_handler(in_order(tauri::generate_handler![
            updates::github_releases,
            updates::open_releases,
            updates::compare_builds,
            updates::install_update,
            homebrew::read_homebrew,
            homebrew::save_homebrew,
            device_config,
            set_library,
            set_music_folders,
            open_world,
            close_world,
            shelf,
            forget_world,
            change_campaign,
            list_library,
            add_song,
            add_map_part,
            finish_map_file,
            cancel_map_file,
            remove_song,
            export_markdown,
            wayfarer::wayfarer,
            wayfarer::open_wayfarer,
            import_obsidian,
            world_info,
            list_modules,
            save_module,
            delete_module,
            get_settings,
            set_setting,
            list_types,
            save_type,
            delete_type,
            move_notes,
            rename_links,
            add_picture,
            list_pages,
            thread_sources,
            note_facts,
            get_page,
            note_versions,
            note_version,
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
            map_pins,
            tv_fullscreen,
            close_pane,
            finish_closing,
            set_zoom,
            list_battlemaps, save_battlemap, delete_battlemap,
            list_maps,
            get_map,
            save_map,
            save_map_data,
            delete_map
        ]))
        .build(context)
        .expect("error while running Gamemaster")
        // Closing the window waits for what was still being saved.
        .run(move |_, event| if let tauri::RunEvent::Exit = event {
            files.finish(std::time::Duration::from_secs(20));
            updates::open_new_copy();
        });
}

#[cfg(target_os = "macos")]
fn mac_menu<R: tauri::Runtime>(app: &tauri::AppHandle<R>) -> tauri::Result<tauri::menu::Menu<R>> {
    use tauri::menu::{AboutMetadata, Menu, MenuItem, PredefinedMenuItem as Item, Submenu};
    let info = app.package_info();
    let about = AboutMetadata {
        name: Some(info.name.clone()),
        version: Some(info.version.to_string()),
        ..Default::default()
    };
    Menu::with_items(app, &[
        &Submenu::with_items(app, info.name.clone(), true, &[
            &Item::about(app, None, Some(about))?,
            &Item::separator(app)?,
            &Item::services(app, None)?,
            &Item::separator(app)?,
            &Item::hide(app, None)?,
            &Item::hide_others(app, None)?,
            &Item::separator(app)?,
            &MenuItem::with_id(app, "quit", format!("Quit {}", info.name), true, Some("Cmd+Q"))?,
        ])?,
        // Cut, copy and paste only work in a macOS web view when the menu offers them.
        &Submenu::with_items(app, "Edit", true, &[
            &Item::undo(app, None)?,
            &Item::redo(app, None)?,
            &Item::separator(app)?,
            &Item::cut(app, None)?,
            &Item::copy(app, None)?,
            &Item::paste(app, None)?,
            &Item::select_all(app, None)?,
        ])?,
        &Submenu::with_items(app, "View", true, &[&Item::fullscreen(app, None)?])?,
        &Submenu::with_items(app, "Window", true, &[
            &Item::minimize(app, None)?,
            &Item::maximize(app, None)?,
        ])?,
    ])
}

#[cfg(test)]
mod tests {
    use super::{relocate_library, signed};

    #[test]
    fn a_window_can_open_on_a_screen_to_the_left() {
        assert_eq!(signed(4_294_966_596.0), -700.0);
        assert_eq!(signed(-700.0), -700.0);
        assert_eq!(signed(2560.0), 2560.0);
    }

    #[test]
    fn library_follows_the_usb_drive_letter() {
        let on_f = |p: &str| p.starts_with("F:");
        assert_eq!(relocate_library(r"E:\Obsidian\Vault Assets", r"F:\Lair\Worlds\Obojima", on_f).as_deref(), Some(r"F:\Obsidian\Vault Assets"));
        assert_eq!(relocate_library(r"F:\Obsidian\Vault Assets", r"F:\Lair\Worlds\Obojima", on_f), None);
        assert_eq!(relocate_library("/Volumes/USB/Vault Assets", "/Volumes/USB/Lair", |_| false), None);
    }
}
