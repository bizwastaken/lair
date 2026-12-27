//! Looking for a newer Gamemaster on GitHub, and on Windows replacing this copy with it.
//! No campaign names, paths or credentials are part of any request.

use crate::db::Db;
use crate::{AppState, backup_dir};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Manager};

const REPO: &str = "https://api.github.com/repos/bizwastaken/lair";
const WINDOWS_COPY: &str = "Lair-windows-portable.exe";

/// The new copy to open once this one has closed.
static NEXT: Mutex<Option<PathBuf>> = Mutex::new(None);

type R<T> = Result<T, String>;

async fn ask_github(path: &str) -> R<reqwest::Response> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(10))
        .redirect(reqwest::redirect::Policy::none())
        .user_agent("Gamemaster-release-check")
        .build().map_err(|e| e.to_string())?;
    client.get(format!("{REPO}{path}")).send().await.map_err(|e| e.to_string())
}

async fn github_json(path: &str) -> R<Value> {
    ask_github(path).await?.error_for_status().map_err(|e| e.to_string())?
        .json().await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn github_releases() -> R<Value> {
    github_json("/releases").await
}

/// How commit `to` relates to `from`: ahead, behind, identical or diverged. Unknown when GitHub lacks one of them.
#[tauri::command]
pub async fn compare_builds(from: String, to: String) -> R<String> {
    if ![&from, &to].iter().all(|c| c.len() == 40 && c.chars().all(|c| c.is_ascii_hexdigit())) {
        return Err("Not a commit".into());
    }
    let answer = ask_github(&format!("/compare/{from}...{to}?per_page=1")).await?;
    if answer.status() == reqwest::StatusCode::NOT_FOUND { return Ok("unknown".into()); }
    let answer: Value = answer.error_for_status().map_err(|e| e.to_string())?.json().await.map_err(|e| e.to_string())?;
    relation(&answer).ok_or_else(|| "Invalid response".into())
}

/// Publishing adds a merge commit of its own. With no file changed, it is the build this copy already is.
fn relation(answer: &Value) -> Option<String> {
    let status = answer["status"].as_str()?;
    let same = status == "ahead" && answer["files"].as_array().is_some_and(|f| f.is_empty());
    Some(if same { "identical" } else { status }.into())
}

/// Replace this copy with the download under `tag`, then close. Closing saves as always, and the new copy opens after.
#[tauri::command]
pub async fn install_update(app: AppHandle, tag: String) -> R<()> {
    if !cfg!(windows) || cfg!(debug_assertions) { return Err("This copy can't update itself. Use the download page.".into()); }
    if tag.is_empty() || !tag.chars().all(|c| c.is_ascii_alphanumeric() || c == '.') { return Err("Unknown version".into()); }
    let release = github_json(&format!("/releases/tags/{tag}")).await
        .map_err(|_| "Could not reach the download on GitHub. Try again in a few minutes.")?;
    let (url, digest) = windows_copy(&release).ok_or("This version has no Windows copy to install. Use the download page.")?;
    let bytes = download(&url).await.map_err(|_| "The download didn't finish. Nothing was changed.")?;
    if !genuine(&bytes, &digest) { return Err("The download was damaged, so it wasn't used. Nothing was changed.".into()); }

    let world = app.state::<AppState>().db.lock().map_err(|e| e.to_string())?.as_ref().map(|db| db.path.clone());
    if let Some((world, dir)) = world.as_ref().and_then(|w| Some((w, w.parent()?))) {
        Db::backup_before_update(world, &backup_dir(&app, dir)?)
            .map_err(|e| format!("The campaign couldn't be backed up, so nothing was changed. {e}"))?;
    }
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    swap(&exe, &bytes).map_err(|e| format!("The new copy couldn't be put in place, so your old one was kept. {e}"))?;
    *NEXT.lock().unwrap_or_else(|e| e.into_inner()) = Some(exe);
    match app.get_webview_window("main") {
        Some(window) => window.close().map_err(|e| e.to_string())?,
        None => app.exit(0),
    }
    Ok(())
}

/// Called as the app ends, once every save is on disk, so two copies never have the campaign open.
pub fn open_new_copy() {
    let Some(exe) = NEXT.lock().unwrap_or_else(|e| e.into_inner()).take() else { return };
    let mut command = std::process::Command::new(&exe);
    if let Some(dir) = exe.parent() { command.current_dir(dir); }
    if let Err(err) = command.spawn() { log::warn!("could not open the new copy: {err}"); }
}

/// The address and checksum of the Windows copy, only if it comes from our own releases.
fn windows_copy(release: &Value) -> Option<(String, String)> {
    let file = release["assets"].as_array()?.iter().find(|a| a["name"] == WINDOWS_COPY)?;
    let url = file["browser_download_url"].as_str()?;
    let digest = file["digest"].as_str()?.strip_prefix("sha256:")?;
    url.starts_with("https://github.com/bizwastaken/lair/releases/download/").then(|| (url.into(), digest.into()))
}

async fn download(url: &str) -> R<Vec<u8>> {
    // GitHub hands downloads on to its own file servers. Nowhere else is followed.
    let policy = reqwest::redirect::Policy::custom(|next| {
        let host = next.url().host_str().unwrap_or_default();
        let ours = host == "github.com" || host.ends_with(".githubusercontent.com");
        if ours && next.url().scheme() == "https" && next.previous().len() < 5 { next.follow() } else { next.stop() }
    });
    let client = reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(10))
        .read_timeout(Duration::from_secs(30))
        .redirect(policy)
        .user_agent("Gamemaster-release-check")
        .build().map_err(|e| e.to_string())?;
    let answer = client.get(url).send().await.map_err(|e| e.to_string())?.error_for_status().map_err(|e| e.to_string())?;
    Ok(answer.bytes().await.map_err(|e| e.to_string())?.to_vec())
}

fn genuine(bytes: &[u8], digest: &str) -> bool {
    let sum: String = Sha256::digest(bytes).iter().map(|b| format!("{b:02x}")).collect();
    bytes.starts_with(b"MZ") && sum.eq_ignore_ascii_case(digest)
}

/// Put `bytes` where `exe` is. Windows won't overwrite an app that is open, but lets it be renamed.
/// The old copy stays beside it, so there is always one that works.
fn swap(exe: &Path, bytes: &[u8]) -> R<()> {
    let text = |e: std::io::Error| e.to_string();
    let name = exe.file_stem().and_then(|s| s.to_str()).ok_or("Unknown file name")?;
    let fresh = exe.with_file_name(format!("{name} (new version).exe"));
    let old = exe.with_file_name(format!("{name} (previous version).exe"));
    let put = || -> std::io::Result<()> {
        let mut file = std::fs::File::create(&fresh)?;
        std::io::Write::write_all(&mut file, bytes)?;
        file.sync_all()
    };
    let moved = put().and_then(|_| if old.exists() { std::fs::remove_file(&old) } else { Ok(()) })
        .and_then(|_| std::fs::rename(exe, &old));
    if let Err(err) = moved {
        let _ = std::fs::remove_file(&fresh);
        return Err(text(err));
    }
    std::fs::rename(&fresh, exe).map_err(|err| {
        let _ = std::fs::rename(&old, exe);
        let _ = std::fs::remove_file(&fresh);
        text(err)
    })
}

#[tauri::command]
pub fn open_releases() -> Result<(), String> {
    open_in_browser("https://github.com/bizwastaken/lair/releases")
}

// Callers build the address here in Rust. Never pass one through from the webview.
pub fn open_in_browser(url: &str) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    let mut command = {
        // Unlike explorer.exe, this keeps query strings intact.
        let mut c = std::process::Command::new("rundll32.exe");
        c.arg("url.dll,FileProtocolHandler");
        c
    };
    #[cfg(target_os = "macos")]
    let mut command = std::process::Command::new("open");
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    let mut command = std::process::Command::new("xdg-open");
    command.arg(url).spawn().map(|_| ()).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn only_our_own_checked_downloads_are_used() {
        let from = |url: &str, digest: Value| windows_copy(&json!({ "assets": [
            { "name": "Lair-mac.app.zip" },
            { "name": WINDOWS_COPY, "browser_download_url": url, "digest": digest },
        ] }));
        let ours = "https://github.com/bizwastaken/lair/releases/download/latest/Lair-windows-portable.exe";
        assert_eq!(from(ours, json!("sha256:ab")), Some((ours.into(), "ab".into())));
        assert_eq!(from(ours, Value::Null), None);
        assert_eq!(from("https://github.com/someone/else/releases/download/a.exe", json!("sha256:ab")), None);
        assert_eq!(windows_copy(&json!({ "assets": [] })), None);
    }

    #[test]
    fn publishing_the_same_files_is_not_an_update() {
        let from = |answer: Value| relation(&answer);
        assert_eq!(from(json!({ "status": "ahead", "files": [] })), Some("identical".into()));
        assert_eq!(from(json!({ "status": "ahead", "files": [{}] })), Some("ahead".into()));
        assert_eq!(from(json!({ "status": "diverged", "files": [] })), Some("diverged".into()));
        assert_eq!(from(json!({})), None);
    }

    #[test]
    fn a_damaged_download_is_refused() {
        let sum = |b: &[u8]| Sha256::digest(b).iter().map(|b| format!("{b:02x}")).collect::<String>();
        assert!(genuine(b"MZ app", &sum(b"MZ app")));
        assert!(!genuine(b"MZ ap", &sum(b"MZ app")));
        assert!(!genuine(b"<html>", &sum(b"<html>")));
    }

    /// Not a test of its own: `an_open_app_is_replaced` runs a copy of this program that stays open here.
    #[test]
    #[ignore]
    fn stay_open() {
        std::thread::sleep(Duration::from_secs(60));
    }

    #[test]
    fn an_open_app_is_replaced_and_kept_twice_over() {
        let dir = std::env::temp_dir().join(format!("gm-swap-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let exe = dir.join("Gamemaster.exe");
        let old = dir.join("Gamemaster (previous version).exe");
        std::fs::copy(std::env::current_exe().unwrap(), &exe).unwrap();
        let first = std::fs::read(&exe).unwrap();
        let mut open = std::process::Command::new(&exe)
            .args(["--ignored", "--exact", "updates::tests::stay_open"])
            .stdout(std::process::Stdio::null()).spawn().unwrap();
        std::thread::sleep(Duration::from_millis(500));
        assert!(open.try_wait().unwrap().is_none(), "the copy should still be running");

        let one = swap(&exe, b"MZ one");
        let after = (std::fs::read(&exe).unwrap(), std::fs::read(&old).unwrap() == first);
        let _ = open.kill();
        let _ = open.wait();
        one.unwrap();
        assert_eq!(after, (b"MZ one".to_vec(), true));

        swap(&exe, b"MZ two").unwrap();
        assert_eq!(std::fs::read(&exe).unwrap(), b"MZ two");
        assert_eq!(std::fs::read(&old).unwrap(), b"MZ one");
        assert_eq!(std::fs::read_dir(&dir).unwrap().count(), 2, "nothing else is left behind");
        let _ = std::fs::remove_dir_all(&dir);
    }
}
