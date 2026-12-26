use serde_json::{json, Value};
use std::time::Duration;

const API: &str = "https://wayfarerclient.party/api/v2";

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
    let items: Vec<Value> = pc["equipment"].as_array().into_iter().flatten()
        .filter(|i| i.is_object())
        .map(|i| {
            let mut row: serde_json::Map<_, _> = ["item", "name", "qty", "equipped", "attuned", "id", "in"].iter()
                .filter(|key| !i[**key].is_null())
                .map(|key| (key.to_string(), i[*key].clone()))
                .collect();
            // An item the player renamed.
            if let Some(name) = i["overrides"]["name"].as_str() {
                row.insert("name".into(), name.into());
            }
            row.into()
        })
        .collect();
    json!({"items":items, "coins":pc["currency"]})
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
        "start" => client.post(format!("{API}/devices/start")).json(&json!({"name":"Gamemaster"})),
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
            client.post(campaign_url(id, "initiative")?).json(&initiative_body(&action, &params)?)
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
        _ => return Err("Unsupported Wayfarer operation".into()),
    };
    let request = if matches!(action.as_str(), "start" | "poll") {
        request
    } else {
        request.bearer_auth(params["token"].as_str().ok_or("Sign in to Wayfarer")?)
    };
    let response = request.send().await.map_err(|_| "Wayfarer is unreachable")?;
    if action == "party" && response.status().as_u16() == 304 {
        return Ok(json!({"unchanged":true}));
    }
    if !response.status().is_success() {
        return Err(format!("Wayfarer returned {}", response.status()));
    }
    let body: Value = response.json().await.map_err(|_| "Invalid Wayfarer response")?;
    Ok(match action.as_str() {
        "party" => party_view(&body),
        "inventory" => inventory_view(&body),
        _ => body,
    })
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
    let view = inventory_view(&json!({"character":{"name":"Ari", "currency":{"gp":9}, "details":"secret", "equipment":[
        {"item":"[[rope]]", "qty":2, "in":"p", "state":{"charges":1}}, {"item":"[[sword]]", "equipped":true, "overrides":{"name":"Moon Blade"}}, null
    ]}}));
    assert_eq!(view, json!({"coins":{"gp":9}, "items":[{"item":"[[rope]]", "qty":2, "in":"p"}, {"item":"[[sword]]", "equipped":true, "name":"Moon Blade"}]}));
    assert_eq!(inventory_view(&json!({})), json!({"coins":null, "items":[]}));
    assert!(character_url("game", "../x").is_err());
    assert!(character_url("game", "pc-1").unwrap().ends_with("/campaigns/game/characters/pc-1"));
}
