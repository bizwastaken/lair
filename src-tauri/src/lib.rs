mod updates;
mod modules;
mod db;
mod wayfarer;
mod import;

use db::{BattleMap, Board, BoardSummary, Db, Graph, MapSummary, WorldMap, Page, PageSummary, PageType, Relation, SearchHit};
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

/// Ask where to save a text file, and write it. False when the user cancels.
fn save_text(app: &AppHandle, kind: &str, ext: &str, name: String, text: String) -> R<bool> {
    use tauri_plugin_dialog::DialogExt;
    let Some(file) = app.dialog().file().add_filter(kind, &[ext])
        .set_file_name(name).blocking_save_file() else { return Ok(false) };
    let path = file.into_path().map_err(|e| e.to_string())?;
    if path.extension().and_then(|s| s.to_str()) != Some(ext) {
        return Err(format!("Choose a file ending in .{ext}"));
    }
    std::fs::write(path, text).map_err(|e| e.to_string())?;
    Ok(true)
}

#[tauri::command]
async fn export_markdown(app: AppHandle, name: String, text: String) -> R<bool> {
    save_text(&app, "Markdown", "md", name, text)
}

/// A wiki for the players: one web page with its pictures inside.
#[tauri::command]
async fn export_guide(app: AppHandle, name: String, html: String) -> R<bool> {
    save_text(&app, "Web page", "html", name, html)
}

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
fn open_world(app: AppHandle, s: State<AppState>, folder: String, create: bool) -> R<HashMap<String, Value>> {
    let dir = PathBuf::from(&folder);
    // A new book may name a folder that doesn't exist yet. Opening never makes one.
    if create {
        std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    }
    let db = Db::campaign(&dir, create)?;
    if let Err(err) = backup_dir(&app, &dir).and_then(|b| db.daily_backup(&b)) {
        log::warn!("backup failed: {err}");
    }
    let settings = db.settings()?;
    *s.db.lock().map_err(|e| e.to_string())? = Some(db);
    let mut c = read_config(&app);
    if let Some(moved) = c.library.as_deref().and_then(|l| relocate_library(l, &folder, |p| Path::new(p).is_dir())) {
        c.library = Some(moved);
    }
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
}

/// Every world this device knows, with what its cover needs. Reads the files and never changes them.
#[tauri::command]
async fn shelf(app: AppHandle) -> Vec<Book> {
    let read = |folder: String| {
        let settings = Db::cover(Path::new(&folder));
        Book { found: settings.is_some(), settings: settings.unwrap_or_default(), folder }
    };
    read_config(&app).recent.into_iter().map(read).collect()
}

/// Take a world off the shelf. Its folder is left alone.
#[tauri::command]
fn forget_world(app: AppHandle, folder: String) -> R<DeviceConfig> {
    let mut c = read_config(&app);
    c.recent.retain(|r| r != &folder);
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
    pub rel: String,
    pub kind: &'static str,
}

/// Images, audio and Markdown in the shared library folder (searched up to 8 levels deep).
#[tauri::command]
fn list_library(app: AppHandle) -> R<Vec<LibraryFile>> {
    let Some(root) = read_config(&app).library else { return Ok(vec![]) };
    let root = PathBuf::from(root);
    let mut out = vec![];
    fn walk(root: &Path, dir: &Path, depth: u32, out: &mut Vec<LibraryFile>) {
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
            if p.is_dir() {
                walk(root, &p, depth + 1, out);
                continue;
            }
            let ext = p.extension().and_then(|e| e.to_str()).unwrap_or("").to_lowercase();
            let kind = match ext.as_str() {
                "png" | "jpg" | "jpeg" | "webp" | "gif" | "avif" | "svg" => "image",
                "mp3" | "ogg" | "wav" | "flac" | "m4a" | "opus" | "webm" => "audio",
                "md" => "text",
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
fn list_pages(s: State<AppState>) -> R<Vec<PageSummary>> {
    with_db(&s, |db| db.list_pages())
}

#[tauri::command]
fn thread_sources(s: State<AppState>) -> R<Vec<(String, String, String)>> {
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
fn list_battlemaps(s: State<AppState>) -> R<Vec<BattleMap>> {
    with_db(&s, |db| db.list_battlemaps())
}

#[tauri::command]
fn save_battlemap(s: State<AppState>, map: BattleMap) -> R<BattleMap> {
    with_db(&s, |db| db.save_battlemap(map))
}

#[tauri::command]
fn delete_battlemap(s: State<AppState>, id: String) -> R<()> {
    with_db(&s, |db| db.delete_battlemap(&id))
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

/// Remove a pop-out after its page closed itself. WebView2 ends the page but leaves the empty window behind.
#[tauri::command]
fn close_pane(app: AppHandle, title: String) {
    for (label, pane) in app.webview_windows() {
        if label.starts_with("pane-") && pane.title().is_ok_and(|t| t == title) { let _ = pane.destroy(); }
    }
}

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
    let builder = tauri::Builder::default().plugin(tauri_plugin_dialog::init());
    // macOS: Tauri's stock menu binds Cmd+W to "Close Window", which would close the
    // whole app instead of the current note tab. Keep everything else it offers.
    #[cfg(target_os = "macos")]
    let builder = builder.menu(mac_menu);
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
                let child = tauri::WebviewWindowBuilder::new(
                    &handle, format!("pane-{}",uuid::Uuid::new_v4()), tauri::WebviewUrl::External(url)
                ).window_features(features)
                 .min_inner_size(370.0, 340.0)
                 .disable_drag_drop_handler()
                 .on_navigation(|url| url.as_str()=="about:blank")
                 .on_document_title_changed(|window, title| { let _ = window.set_title(&title); })
                 .build();
                match child {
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
            window.on_window_event(move |event| {
                if let tauri::WindowEvent::Destroyed = event {
                    for (label,child) in app_handle.webview_windows() {
                        if label.starts_with("pane-") { let _ = child.destroy(); }
                    }
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            updates::github_releases,
            updates::open_releases,
            device_config,
            set_library,
            open_world,
            close_world,
            shelf,
            forget_world,
            list_library,
            export_markdown,
            export_guide,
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
            set_zoom,
            list_battlemaps, save_battlemap, delete_battlemap,
            list_maps,
            get_map,
            save_map,
            delete_map
        ])
        .run(context)
        .expect("error while running Gamemaster");
}

#[cfg(target_os = "macos")]
fn mac_menu<R: tauri::Runtime>(app: &tauri::AppHandle<R>) -> tauri::Result<tauri::menu::Menu<R>> {
    use tauri::menu::{AboutMetadata, Menu, PredefinedMenuItem as Item, Submenu};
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
            &Item::quit(app, None)?,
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
    use super::relocate_library;

    #[test]
    fn library_follows_the_usb_drive_letter() {
        let on_f = |p: &str| p.starts_with("F:");
        assert_eq!(relocate_library(r"E:\Obsidian\Vault Assets", r"F:\Lair\Worlds\Obojima", on_f).as_deref(), Some(r"F:\Obsidian\Vault Assets"));
        assert_eq!(relocate_library(r"F:\Obsidian\Vault Assets", r"F:\Lair\Worlds\Obojima", on_f), None);
        assert_eq!(relocate_library("/Volumes/USB/Vault Assets", "/Volumes/USB/Lair", |_| false), None);
    }
}
