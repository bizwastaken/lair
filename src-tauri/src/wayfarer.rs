use serde_json::{json, Value};
use std::time::Duration;

const API: &str = "https://wayfarerclient.party/api/v2";

fn campaign_url(id: &str) -> Result<String, String> {
    if id.is_empty() || id.len() > 200 || !id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_') {
        return Err("Invalid campaign ID".into());
    }
    Ok(format!("{API}/campaigns/{id}/initiative"))
}

fn page_url(code: Option<&str>) -> Result<String, String> {
    match code {
        None => Ok("https://wayfarerclient.party/".into()),
        Some(c) if c.len() == 10 && c.bytes().all(|b| b.is_ascii_hexdigit()) =>
            Ok(format!("https://wayfarerclient.party/play.html?device={c}")),
        Some(_) => Err("Invalid pairing code".into()),
    }
}

/// Open the Wayfarer website, or its approval page for a pairing code.
#[tauri::command]
pub fn open_wayfarer(code: Option<String>) -> Result<(), String> {
    crate::updates::open_in_browser(&page_url(code.as_deref())?)
}

// Never take a URL, arbitrary HTTP verb or account operation from the webview.
#[tauri::command]
pub async fn wayfarer(action: String, params: Value) -> Result<Value, String> {
    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(12))
        .build().map_err(|_| "Could not initialise Wayfarer")?;
    let request = match action.as_str() {
        "start" => client.post(format!("{API}/devices/start")).json(&json!({"name":"Gamemaster · Initiative"})),
        "poll" => client.post(format!("{API}/devices/poll")).json(&json!({"deviceSecret":params["deviceSecret"]})),
        "campaigns" => client.get(format!("{API}/me/campaigns")),
        "disconnect" => client.post(format!("{API}/devices/disconnect")).json(&json!({})),
        "publish" => {
            let id = params["id"].as_str().ok_or("Missing campaign")?;
            let order = &params["order"];
            client.post(campaign_url(id)?).json(&json!({
                "id":id, "action":"publish", "running":order["running"],
                "rows":order["rows"], "round":order["round"], "turn":order["turn"]
            }))
        }
        _ => return Err("Unsupported Wayfarer operation".into()),
    };
    let request = if matches!(action.as_str(), "start" | "poll") {
        request
    } else {
        request.bearer_auth(params["token"].as_str().ok_or("Sign in to Wayfarer")?)
    };
    let response = request.send().await.map_err(|_| "Wayfarer is unreachable")?;
    if !response.status().is_success() {
        return Err(format!("Wayfarer returned {}", response.status()));
    }
    response.json().await.map_err(|_| "Invalid Wayfarer response".into())
}

#[test]
fn pages_only_accept_a_pairing_code() {
    assert_eq!(page_url(None).unwrap(), "https://wayfarerclient.party/");
    assert!(page_url(Some("A1B2C3D4E5")).unwrap().ends_with("?device=A1B2C3D4E5"));
    assert!(page_url(Some("A1B2&x=1..")).is_err());
    assert!(page_url(Some("")).is_err());
}

#[test]
fn campaign_path_is_one_segment() {
    assert!(campaign_url("../other").is_err());
    assert!(campaign_url("game-1_2").unwrap().ends_with("/game-1_2/initiative"));
}
