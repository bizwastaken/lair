use serde_json::{json, Value};
use std::time::Duration;

const API: &str = "https://wayfarerclient.party/api/v2";

fn campaign_url(id: &str) -> Result<String, String> {
    if id.is_empty() || id.len() > 200 || !id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_') {
        return Err("Invalid campaign ID".into());
    }
    Ok(format!("{API}/campaigns/{id}/initiative"))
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
fn campaign_path_is_one_segment() {
    assert!(campaign_url("../other").is_err());
    assert!(campaign_url("game-1_2").unwrap().ends_with("/game-1_2/initiative"));
}
