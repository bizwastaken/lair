// No campaign identifiers, paths or credentials are needed for this request.
#[tauri::command]
pub async fn github_releases() -> Result<serde_json::Value, String> {
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(10))
        .redirect(reqwest::redirect::Policy::none())
        .user_agent("Gamemaster-release-check")
        .build().map_err(|e| e.to_string())?;
    let response = client.get("https://api.github.com/repos/bizwastaken/lair/releases")
        .send().await.map_err(|e| e.to_string())?
        .error_for_status().map_err(|e| e.to_string())?;
    response.json().await.map_err(|e| e.to_string())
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
