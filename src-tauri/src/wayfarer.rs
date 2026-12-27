use serde_json::{json, Value};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::Duration;
use tauri::{AppHandle, Manager};

const API: &str = "https://wayfarerclient.party/api/v2";
/// The interface looks for this text to return to its first step.
const DISCONNECTED: &str = "Wayfarer disconnected this computer. Connect it again.";

/// Each computer keeps its own connection in the app's config folder, never on the USB.
fn token_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_config_dir().map_err(|e| e.to_string())?.join("wayfarer.json"))
}

fn read_token(path: &Path) -> Option<String> {
    let saved: Value = serde_json::from_str(&std::fs::read_to_string(path).ok()?).ok()?;
    saved["token"].as_str().filter(|t| !t.is_empty()).map(String::from)
}

fn save_token(path: &Path, token: &str) -> Result<(), String> {
    let write = || -> std::io::Result<()> {
        if let Some(dir) = path.parent() {
            std::fs::create_dir_all(dir)?;
        }
        // Start from a new file, so its permissions are ours from the first byte.
        forget_token(path)?;
        let mut options = std::fs::OpenOptions::new();
        options.write(true).create_new(true);
        #[cfg(unix)]
        std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o600);
        options.open(path)?.write_all(json!({"token":token}).to_string().as_bytes())
    };
    write().map_err(|e| format!("Could not save the Wayfarer connection: {e}"))
}

fn forget_token(path: &Path) -> std::io::Result<()> {
    match std::fs::remove_file(path) {
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e),
        _ => Ok(()),
    }
}

/// The name shown on the website's Account page.
fn device_name() -> &'static str {
    if cfg!(target_os = "macos") {
        "Gamemaster on Mac"
    } else if cfg!(windows) {
        "Gamemaster on Windows"
    } else {
        "Gamemaster"
    }
}

fn campaign_url(id: &str, part: &str) -> Result<String, String> {
    if id.is_empty() || id.len() > 200 || !id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_') {
        return Err("Invalid campaign ID".into());
    }
    Ok(format!("{API}/campaigns/{id}/{part}"))
}

fn character_url(campaign: &str, character: &str) -> Result<String, String> {
    campaign_url(character, "")?;
    campaign_url(campaign, &format!("characters/{character}"))
}

fn page_url(code: Option<&str>) -> Result<String, String> {
    match code {
        None => Ok("https://wayfarerclient.party/".into()),
        Some(c) if c.len() == 10 && c.bytes().all(|b| b.is_ascii_hexdigit()) =>
            Ok(format!("https://wayfarerclient.party/play.html?device={c}")),
        Some(_) => Err("Invalid pairing code".into()),
    }
}

/// The body for one initiative action, rebuilt from the fields it is allowed to carry.
fn initiative_body(action: &str, params: &Value) -> Result<Value, String> {
    if action == "ask" {
        return Ok(json!({"action":"start", "characters":params["characters"]}));
    }
    let request = params["requestId"].as_str().ok_or("Missing initiative request")?;
    match action {
        "rolls" => Ok(json!({"action":"poll", "requestId":request})),
        "commit" => Ok(json!({"action":"commit", "requestId":request, "values":params["values"]})),
        "cancel" => Ok(json!({"action":"cancel", "requestId":request})),
        _ => Err("Unsupported Wayfarer operation".into()),
    }
}

/// One change to a character's items or coins, rebuilt from the fields it is allowed to carry.
fn change_body(change: &Value) -> Result<Value, String> {
    let fields: &[&str] = match change["action"].as_str() {
        Some("add") => &["action", "name", "item", "qty"],
        Some("quantity") => &["action", "index", "item", "from", "to"],
        Some("coins") => &["action", "coins"],
        _ => return Err("Unsupported inventory change".into()),
    };
    Ok(fields.iter()
        .filter(|key| !change[**key].is_null())
        .map(|key| (key.to_string(), change[*key].clone()))
        .collect::<serde_json::Map<_, _>>().into())
}

/// What a new player note starts with, and what the tracker keeps up to date in a fight.
fn sheet(stats: &Value) -> Value {
    ["level", "ac", "hp", "hpMax", "temp", "initiative", "speed", "species", "classes", "passives", "conditions", "exhaustion", "concentrating"].iter()
        .filter(|key| !stats[**key].is_null())
        .map(|key| (key.to_string(), stats[*key].clone()))
        .collect::<serde_json::Map<_, _>>().into()
}

/// Only what the tracker and a new player note need: no portraits, money or notes.
fn party_view(party: &Value) -> Value {
    let members: Vec<Value> = party["party"].as_array().into_iter().flatten()
        .filter(|m| m["characterId"].is_string())
        .map(|m| json!({
            "characterId":m["characterId"], "name":m["name"], "connected":m["connected"],
            "summons":m["stats"]["summons"], "player":m["displayName"], "sheet":sheet(&m["stats"]),
            "saved":m["characterRevision"]
        }))
        .collect();
    json!({"revision":party["revision"], "party":members})
}

/// One character's items and coins. Notes and everything else on the sheet stay behind.
fn inventory_view(reply: &Value) -> Value {
    let pc = &reply["character"];
    let items: Vec<Value> = pc["equipment"].as_array().into_iter().flatten().enumerate()
        .filter(|(_, i)| i.is_object())
        .map(|(at, i)| {
            let mut row: serde_json::Map<_, _> = ["item", "name", "qty", "equipped", "attuned", "id", "in"].iter()
                .filter(|key| !i[**key].is_null())
                .map(|key| (key.to_string(), i[*key].clone()))
                .collect();
            // An item the player renamed.
            if let Some(name) = i["overrides"]["name"].as_str() {
                row.insert("name".into(), name.into());
            }
            // Its place on the sheet, which a change has to name.
            row.insert("at".into(), at.into());
            row.into()
        })
        .collect();
    json!({"items":items, "coins":pc["currency"], "saved":reply["revision"]})
}

/// Open the Wayfarer website, or its approval page for a pairing code.
#[tauri::command]
pub fn open_wayfarer(code: Option<String>) -> Result<(), String> {
    crate::updates::open_in_browser(&page_url(code.as_deref())?)
}

// Never take a URL, arbitrary HTTP verb or account operation from the webview.
// The token stays here too: the webview only learns whether this computer is connected.
#[tauri::command]
pub async fn wayfarer(app: AppHandle, action: String, params: Value) -> Result<Value, String> {
    perform(&token_path(&app)?, &action, &params).await
}

async fn perform(path: &Path, action: &str, params: &Value) -> Result<Value, String> {
    let saved = read_token(path);
    if action == "saved" {
        return Ok(json!({"connected":saved.is_some()}));
    }
    if action == "disconnect" {
        // Forget it here even when the website can't be reached.
        forget_token(path).map_err(|e| format!("Could not remove the Wayfarer connection: {e}"))?;
    }
    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(12))
        .build().map_err(|_| "Could not initialise Wayfarer")?;
    let request = match action {
        "start" => client.post(format!("{API}/devices/start")).json(&json!({"name":device_name()})),
        "poll" => client.post(format!("{API}/devices/poll")).json(&json!({"deviceSecret":params["deviceSecret"]})),
        "campaigns" => client.get(format!("{API}/me/campaigns")),
        "disconnect" => client.post(format!("{API}/devices/disconnect")).json(&json!({})),
        "publish" => {
            let id = params["id"].as_str().ok_or("Missing campaign")?;
            let order = &params["order"];
            client.post(campaign_url(id, "initiative")?).json(&json!({
                "id":id, "action":"publish", "running":order["running"],
                "rows":order["rows"], "round":order["round"], "turn":order["turn"]
            }))
        }
        "ask" | "rolls" | "commit" | "cancel" => {
            let id = params["id"].as_str().ok_or("Missing campaign")?;
            client.post(campaign_url(id, "initiative")?).json(&initiative_body(action, params)?)
        }
        "party" => {
            let id = params["id"].as_str().ok_or("Missing campaign")?;
            let request = client.get(campaign_url(id, "party")?);
            match params["revision"].as_str() {
                Some(r) if !r.is_empty() && r.bytes().all(|b| b.is_ascii_alphanumeric()) =>
                    request.header("If-None-Match", format!("\"{r}\"")),
                _ => request,
            }
        }
        "inventory" => {
            let id = params["id"].as_str().ok_or("Missing campaign")?;
            let character = params["character"].as_str().ok_or("Missing character")?;
            client.get(character_url(id, character)?)
        }
        "change" => {
            let id = params["id"].as_str().ok_or("Missing campaign")?;
            let character = params["character"].as_str().ok_or("Missing character")?;
            client.post(character_url(id, character)? + "/inventory").json(&change_body(&params["change"])?)
        }
        _ => return Err("Unsupported Wayfarer operation".into()),
    };
    let request = if matches!(action, "start" | "poll") {
        request
    } else {
        request.bearer_auth(saved.as_deref().ok_or(DISCONNECTED)?)
    };
    let response = request.send().await.map_err(|_| "Wayfarer is unreachable")?;
    if action == "party" && response.status().as_u16() == 304 {
        return Ok(json!({"unchanged":true}));
    }
    if response.status().as_u16() == 401 && !matches!(action, "start" | "poll") {
        // Leave a newer connection alone if one was made while this request was away.
        if read_token(path) == saved {
            let _ = forget_token(path);
        }
        return Err(DISCONNECTED.into());
    }
    if action == "poll" && response.status().as_u16() == 410 {
        return Ok(json!({"expired":true}));
    }
    if !response.status().is_success() {
        // The website says why it refused a change, such as an item that is no longer there.
        if action == "change" && response.status().is_client_error() {
            let reason = response.json::<Value>().await.ok().and_then(|b| b["error"].as_str().map(|e| e.chars().take(200).collect()));
            return Err(reason.unwrap_or_else(|| "Wayfarer refused the change".into()));
        }
        return Err(format!("Wayfarer returned {}", response.status()));
    }
    let body: Value = response.json().await.map_err(|_| "Invalid Wayfarer response")?;
    Ok(match action {
        "party" => party_view(&body),
        "inventory" | "change" => inventory_view(&body),
        "poll" => match body["token"].as_str() {
            Some(token) => {
                save_token(path, token)?;
                json!({"connected":true})
            }
            None => json!({"pending":true}),
        },
        _ => body,
    })
}

#[test]
fn a_connection_is_kept_until_it_is_forgotten() {
    let dir = std::env::temp_dir().join(format!("gamemaster-{}", uuid::Uuid::new_v4()));
    let path = dir.join("config").join("wayfarer.json");
    assert_eq!(read_token(&path), None);
    save_token(&path, "first").unwrap();
    save_token(&path, "second").unwrap();
    assert_eq!(read_token(&path).as_deref(), Some("second"));
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        assert_eq!(std::fs::metadata(&path).unwrap().permissions().mode() & 0o777, 0o600);
    }
    forget_token(&path).unwrap();
    forget_token(&path).unwrap();
    assert_eq!(read_token(&path), None);
    std::fs::write(&path, "not json").unwrap();
    assert_eq!(read_token(&path), None);
    std::fs::remove_dir_all(dir).unwrap();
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
    assert!(campaign_url("../other", "party").is_err());
    assert!(campaign_url("game-1_2", "initiative").unwrap().ends_with("/game-1_2/initiative"));
}

#[test]
fn initiative_actions_only_send_their_own_fields() {
    let params = json!({"id":"game", "token":"secret", "requestId":"r1", "characters":["a"], "values":{"a":12}});
    assert_eq!(initiative_body("ask", &params).unwrap(), json!({"action":"start", "characters":["a"]}));
    assert_eq!(initiative_body("rolls", &params).unwrap(), json!({"action":"poll", "requestId":"r1"}));
    assert_eq!(initiative_body("commit", &params).unwrap(), json!({"action":"commit", "requestId":"r1", "values":{"a":12}}));
    assert_eq!(initiative_body("cancel", &params).unwrap(), json!({"action":"cancel", "requestId":"r1"}));
    assert!(initiative_body("rolls", &json!({})).is_err());
    assert!(initiative_body("delete", &params).is_err());
}

#[test]
fn party_keeps_only_names_summons_and_what_the_tracker_shows() {
    let view = party_view(&json!({"revision":"abc", "party":[
        {"characterId":"a", "characterRevision":7, "name":"Ari", "displayName":"Dana", "connected":true, "portrait":{"url":"x"}, "currency":{"gp":9}, "stats":{"hp":3, "temp":5, "conditions":["prone"], "exhaustion":1, "concentrating":true, "senses":{"darkvision":60}, "summons":[{"id":"w"}]}},
        {"characterId":null, "name":"Offline"}
    ]}));
    assert_eq!(view, json!({"revision":"abc", "party":[{"characterId":"a", "name":"Ari", "connected":true, "summons":[{"id":"w"}], "player":"Dana", "sheet":{"hp":3, "temp":5, "conditions":["prone"], "exhaustion":1, "concentrating":true}, "saved":7}]}));
}

#[test]
fn inventory_keeps_only_items_and_coins() {
    let view = inventory_view(&json!({"revision":4, "character":{"name":"Ari", "currency":{"gp":9}, "details":"secret", "equipment":[
        {"item":"[[rope]]", "qty":2, "in":"p", "state":{"charges":1}}, null, {"item":"[[sword]]", "equipped":true, "overrides":{"name":"Moon Blade"}}
    ]}}));
    assert_eq!(view, json!({"coins":{"gp":9}, "saved":4, "items":[{"item":"[[rope]]", "qty":2, "in":"p", "at":0}, {"item":"[[sword]]", "equipped":true, "name":"Moon Blade", "at":2}]}));
    assert_eq!(inventory_view(&json!({})), json!({"coins":null, "items":[], "saved":null}));
    assert!(character_url("game", "../x").is_err());
    assert!(character_url("game", "pc-1").unwrap().ends_with("/campaigns/game/characters/pc-1"));
}

#[test]
fn a_change_only_carries_its_own_fields() {
    let change = json!({"action":"coins", "coins":{"gp":-5}, "character":{"name":"x"}, "index":1});
    assert_eq!(change_body(&change).unwrap(), json!({"action":"coins", "coins":{"gp":-5}}));
    let change = json!({"action":"add", "name":"Rope", "qty":2, "revision":9});
    assert_eq!(change_body(&change).unwrap(), json!({"action":"add", "name":"Rope", "qty":2}));
    assert!(change_body(&json!({"action":"publish"})).is_err());
    assert!(change_body(&json!(null)).is_err());
}
