use serde_json::{json, Value};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::Duration;
use tauri::{AppHandle, Manager};
use crate::wayfarer_login;

const API: &str = "https://wayfarerclient.party/api/v2";
/// The interface looks for this text to return to its first step.
const DISCONNECTED: &str = "Wayfarer disconnected this computer. Connect it again.";

/// This computer's connection, for every campaign. The system's login store holds it, never the campaign folder.
struct Login {
    key: String,
    /// Where an earlier version kept it, and where it goes when the system has no login store.
    file: PathBuf,
}

impl Login {
    fn here(app: &AppHandle) -> Result<Self, String> {
        Ok(Self::at(&app.path().app_config_dir().map_err(|e| e.to_string())?))
    }

    fn at(config: &Path) -> Self {
        Self { key: format!("Gamemaster.Wayfarer.device.{}", digest(&config.display().to_string())), file: config.join("wayfarer.json") }
    }

    fn read(&self) -> Result<Option<String>, String> {
        let kept = wayfarer_login::recall(&self.key)?["token"].as_str().filter(|t| !t.is_empty()).map(String::from);
        Ok(kept.or_else(|| read_token(&self.file)))
    }

    fn save(&self, token: &str) -> Result<(), String> {
        if wayfarer_login::remember(&self.key, &json!({"token":token})).is_err() {
            return save_token(&self.file, token);
        }
        // Kept now, so a copy left in the file only matters to the next Disconnect.
        let _ = forget_token(&self.file);
        Ok(())
    }

    fn forget(&self) -> Result<(), String> {
        let kept = wayfarer_login::forget(&self.key);
        forget_token(&self.file).map_err(|e| format!("Could not remove the Wayfarer connection: {e}"))?;
        kept
    }

    /// Whether this computer is connected. Takes over what earlier versions saved: a file, or a login for one campaign.
    fn resume(&self, old: Option<&str>) -> Result<Value, String> {
        let mut token = self.read()?;
        if let Some(token) = token.as_deref().filter(|_| self.file.exists()) {
            self.save(token)?;
        }
        let mut campaign = Value::Null;
        if let Some(old) = old {
            // A damaged old login only means approving again.
            let login = wayfarer_login::recall(old).unwrap_or_default();
            if let (None, Some(before)) = (&token, login["token"].as_str().filter(|t| !t.is_empty())) {
                self.save(before)?;
                token = Some(before.to_owned());
            }
            campaign = login["id"].clone();
            // Left behind, it would connect this computer again after Disconnect.
            let _ = wayfarer_login::forget(old);
        }
        Ok(json!({"connected":token.is_some(), "campaign":campaign}))
    }
}

/// The name of the login an earlier version saved for one campaign folder.
fn old_login(world: &Path, key: &str) -> Result<String, String> {
    let key = uuid::Uuid::parse_str(key).map_err(|_| "Invalid login key")?;
    Ok(format!("Gamemaster.Wayfarer.{}", digest(&format!("{}:{key}", world.display()))))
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

// Wayfarer's character picture is separate from the player's account avatar.
// Media IDs are the SHA-256 of the complete data URL. Older snapshots still carry that URL.
const MAX_PORTRAIT: usize = 1_800_000;

fn media_id(id: &str) -> bool {
    id.len() == 64 && id.bytes().all(|b| b.is_ascii_hexdigit() && !b.is_ascii_uppercase())
}

fn picture_ref(member: &Value) -> Option<&str> {
    let url = member["portrait"]["url"].as_str()?;
    if let Some(id) = url.strip_prefix("/api/media/") {
        return media_id(id).then_some(id);
    }
    (url.len() <= MAX_PORTRAIT && ["png", "jpeg", "webp"].iter()
        .any(|ext| url.starts_with(&format!("data:image/{ext};base64,")))).then_some(url)
}

fn digest(url: &str) -> String {
    use sha2::{Digest, Sha256};
    Sha256::digest(url.as_bytes()).iter().map(|b| format!("{b:02x}")).collect()
}

fn picture_type(bytes: &[u8]) -> Result<&'static str, String> {
    if bytes.starts_with(b"\x89PNG\r\n\x1a\n") { return Ok("png"); }
    if bytes.starts_with(&[0xff, 0xd8, 0xff]) { return Ok("jpeg"); }
    if bytes.starts_with(b"RIFF") && bytes.get(8..12) == Some(b"WEBP") { return Ok("webp"); }
    Err("Invalid character picture".into())
}

async fn portrait(client: &reqwest::Client, token: &str, params: &Value, world: &Path) -> Result<Value, String> {
    use base64::{Engine, engine::general_purpose::STANDARD};
    let source = params["portrait"].as_str().ok_or("Missing portrait")?;
    let campaign = params["id"].as_str().ok_or("Missing campaign")?;
    let send_source = params["includeSource"].as_bool().unwrap_or(false);
    let remote = media_id(source);
    if !remote && (!source.starts_with("data:image/") || source.len() > MAX_PORTRAIT) {
        return Err("Invalid portrait reference".into());
    }
    let hash = if remote { source.to_owned() } else { digest(source) };
    let url = campaign_url(campaign, &format!("media/{hash}"))?;
    let stem = format!("wayfarer-{hash}");
    for ext in ["jpeg", "png", "webp"] {
        let path = format!("{}/{stem}.{ext}", crate::pictures::FOLDER);
        if world.join(&path).metadata().is_ok_and(|m| m.is_file() && m.len() > 0) {
            let data = if send_source {
                let bytes = std::fs::read(world.join(&path)).map_err(|_| "Could not read portrait")?;
                if bytes.len() > MAX_PORTRAIT * 3 / 4 { return Err("Portrait too large".into()); }
                Some(format!("data:image/{ext};base64,{}", STANDARD.encode(&bytes)))
            } else { None };
            return Ok(json!({"picture":path,"data":data}));
        }
    }
    let bytes = if remote {
        let mut response = client.get(url).bearer_auth(token).send().await.map_err(|_| "Wayfarer is unreachable")?;
        if !response.status().is_success() { return Err("Character portrait unavailable".into()); }
        let mut bytes = Vec::new();
        while let Some(chunk) = response.chunk().await.map_err(|_| "Incomplete portrait")? {
            if bytes.len() + chunk.len() > MAX_PORTRAIT * 3 / 4 { return Err("Portrait too large".into()); }
            bytes.extend_from_slice(&chunk);
        }
        bytes
    } else {
        let (_, data) = source.split_once(";base64,").ok_or("Invalid portrait")?;
        STANDARD.decode(data).map_err(|_| "Invalid portrait")?
    };
    let ext = picture_type(&bytes)?;
    if digest(&format!("data:image/{ext};base64,{}", STANDARD.encode(&bytes))) != hash {
        return Err("The portrait does not match the character sheet".into());
    }
    let path = crate::pictures::add(world, &format!("{stem}.{ext}"), &bytes)?;
    let data = send_source.then(|| format!("data:image/{ext};base64,{}", STANDARD.encode(&bytes)));
    Ok(json!({"picture":path,"data":data}))
}

fn portrait_crop(member: &Value) -> Option<Value> {
    let crop = &member["portrait"]["crop"];
    let (x,y,size) = (crop["x"].as_f64()?,crop["y"].as_f64()?,crop["size"].as_f64()?);
    (x >= 0.0 && y >= 0.0 && size > 0.0 && size <= 1.0 && x + size <= 1.000001)
        .then(|| json!({"x":x,"y":y,"size":size}))
}

/// Only the tracker and player note fields. Account avatars, money and notes stay behind.
fn party_view(party: &Value) -> Value {
    let members: Vec<Value> = party["party"].as_array().into_iter().flatten()
        .filter(|m| m["characterId"].is_string())
        .map(|m| json!({
            "characterId":m["characterId"], "name":m["name"], "connected":m["connected"],
            "summons":m["stats"]["summons"], "player":m["displayName"], "sheet":sheet(&m["stats"]),
            "saved":m["characterRevision"], "portrait":picture_ref(m), "portraitCrop":portrait_crop(m)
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
pub async fn wayfarer(app: AppHandle, s: tauri::State<'_, crate::AppState>, action: String, params: Value) -> Result<Value, String> {
    // Whatever names a campaign folder must mean the one that is open.
    let world = match params["world"].as_str() {
        Some(named) => {
            let world = crate::world_dir(&s)?;
            if world != Path::new(named) {
                return Err("Campaign changed".into());
            }
            Some(world)
        }
        None => None,
    };
    perform(&Login::here(&app)?, world.as_deref(), &action, &params).await
}

async fn perform(login: &Login, world: Option<&Path>, action: &str, params: &Value) -> Result<Value, String> {
    if action == "saved" {
        let old = world.zip(params["key"].as_str()).map(|(world, key)| old_login(world, key)).transpose()?;
        return login.resume(old.as_deref());
    }
    let saved = login.read()?;
    if action == "disconnect" {
        // Forget it here even when the website can't be reached.
        login.forget()?;
    }
    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(12))
        .build().map_err(|_| "Could not initialise Wayfarer")?;
    if action == "portrait" {
        return portrait(&client, saved.as_deref().ok_or(DISCONNECTED)?, params, world.ok_or("Missing campaign folder")?).await;
    }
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
        if login.read().is_ok_and(|now| now == saved) {
            let _ = login.forget();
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
                login.save(token)?;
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

#[cfg(windows)]
#[test]
fn earlier_logins_carry_over_and_disconnect_forgets_them_all() {
    let dir = std::env::temp_dir().join(format!("gamemaster-{}", uuid::Uuid::new_v4()));
    let login = Login::at(&dir);
    let old = old_login(&dir, &uuid::Uuid::new_v4().to_string()).unwrap();
    assert_eq!(login.resume(Some(&old)).unwrap(), json!({"connected":false, "campaign":null}));
    // A login for one campaign becomes this computer's, and brings its campaign.
    wayfarer_login::remember(&old, &json!({"token":"one", "id":"game"})).unwrap();
    let first = login.resume(Some(&old));
    let kept = login.read();
    let left = wayfarer_login::recall(&old);
    // A newer connection wins over another campaign's old login.
    wayfarer_login::remember(&old, &json!({"token":"two", "id":"other"})).unwrap();
    let second = login.resume(Some(&old));
    let still = login.read();
    login.forget().unwrap();
    // The file an earlier version wrote moves to the login store.
    save_token(&login.file, "filed").unwrap();
    let third = login.resume(None);
    let moved = !login.file.exists();
    let filed = login.read();
    login.forget().unwrap();
    assert_eq!(first.unwrap(), json!({"connected":true, "campaign":"game"}));
    assert_eq!(kept.unwrap().as_deref(), Some("one"));
    assert_eq!(left.unwrap(), Value::Null);
    assert_eq!(second.unwrap(), json!({"connected":true, "campaign":"other"}));
    assert_eq!(still.unwrap().as_deref(), Some("one"));
    assert_eq!(third.unwrap()["connected"], true);
    assert!(moved);
    assert_eq!(filed.unwrap().as_deref(), Some("filed"));
    assert_eq!(login.resume(Some(&old)).unwrap()["connected"], false);
    assert!(old_login(&dir, "../x").is_err());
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
    assert_eq!(view, json!({"revision":"abc", "party":[{"characterId":"a", "name":"Ari", "connected":true, "summons":[{"id":"w"}], "player":"Dana", "sheet":{"hp":3, "temp":5, "conditions":["prone"], "exhaustion":1, "concentrating":true}, "saved":7,"portrait":null,"portraitCrop":null}]}));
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

#[test]
fn only_character_media_is_accepted() {
    let id = "abc12345".repeat(8);
    let media = format!("/api/media/{id}");
    let member = json!({"characterId":"a","portrait":{"url":media},"profileAvatar":{"url":"other"}});
    let view = party_view(&json!({"party":[member]}));
    assert_eq!(view["party"][0]["portrait"], id);
    assert!(view["party"][0].get("profileAvatar").is_none());
    for url in ["https://other.example/image", "/api/media/../other", "data:image/svg+xml;base64,YQ=="] {
        assert_eq!(picture_ref(&json!({"portrait":{"url":url},"profileAvatar":{"url":media}})), None);
    }
}

#[test]
fn a_portrait_is_saved_once_and_can_be_reused_offline() {
    let world = std::env::temp_dir().join(format!("gm-portrait-{}", uuid::Uuid::new_v4()));
    let data = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
    let id = digest(data);
    tauri::async_runtime::block_on(async {
        let client = reqwest::Client::new();
        let params = |source: &str| json!({"id":"test","portrait":source});
        let saved = portrait(&client, "fixture", &params(data), &world).await.unwrap();
        assert_eq!(saved["picture"], format!("pictures/wayfarer-{id}.png"));
        assert_eq!(portrait(&client, "fixture", &params(&id), &world).await.unwrap(), saved);
        assert!(portrait(&client, "fixture", &params("data:image/png;base64,AAAA"), &world).await.is_err());
        assert!(portrait(&client, "fixture", &params("../../path"), &world).await.is_err());
        assert_eq!(std::fs::read_dir(world.join("pictures")).unwrap().count(), 1);
    });
    std::fs::remove_dir_all(world).unwrap();
}
