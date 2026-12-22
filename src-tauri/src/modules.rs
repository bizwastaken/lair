//! Community modules (beta): `<world>/modules/<id>/module.json` + `main.js`.
//! Rust only stores the files. The interface runs them in a sandbox (src/lib/modules).
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::io::Read;
use std::path::{Path, PathBuf};

const MAX: u64 = 1_000_000;

#[derive(Serialize)]
pub struct ModuleFiles {
    pub folder: String,
    pub manifest: String,
    pub code: String,
    /// Changes whenever either file does, so an edited module has to be approved again.
    pub hash: String,
}

/// Lowercase letters, digits and dashes, 2 to 40 long: never a path.
fn valid_id(id: &str) -> bool {
    (2..=40).contains(&id.len())
        && !id.starts_with('-')
        && id.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}

fn folder(world: &Path, id: &str) -> Result<PathBuf, String> {
    if !valid_id(id) {
        return Err("That module id is not allowed.".into());
    }
    Ok(world.join("modules").join(id))
}

/// Missing, oversized and unreadable files come back empty; the interface explains the problem.
fn read(path: &Path) -> String {
    let mut text = String::new();
    let Ok(file) = std::fs::File::open(path) else { return text };
    match file.take(MAX + 1).read_to_string(&mut text) {
        Ok(size) if size as u64 <= MAX => text,
        _ => String::new(),
    }
}

pub fn list(world: &Path) -> Result<Vec<ModuleFiles>, String> {
    let Ok(entries) = std::fs::read_dir(world.join("modules")) else { return Ok(vec![]) };
    let mut out: Vec<ModuleFiles> = entries
        .flatten()
        .filter(|e| e.file_type().is_ok_and(|t| t.is_dir()))
        .filter_map(|e| {
            let folder = e.file_name().into_string().ok().filter(|n| !n.starts_with('.'))?;
            let manifest = read(&e.path().join("module.json"));
            let code = read(&e.path().join("main.js"));
            let mut sha = Sha256::new();
            sha.update((manifest.len() as u64).to_le_bytes());
            sha.update(manifest.as_bytes());
            sha.update(code.as_bytes());
            let hash = sha.finalize().iter().map(|b| format!("{b:02x}")).collect();
            Some(ModuleFiles { folder, manifest, code, hash })
        })
        .collect();
    out.sort_by(|a, b| a.folder.cmp(&b.folder));
    Ok(out)
}

pub fn save(world: &Path, id: &str, manifest: &str, code: &str) -> Result<(), String> {
    let dir = folder(world, id)?;
    if manifest.len() as u64 > MAX || code.len() as u64 > MAX {
        return Err("Module files must be smaller than 1 MB.".into());
    }
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    std::fs::write(dir.join("module.json"), manifest).map_err(|e| e.to_string())?;
    std::fs::write(dir.join("main.js"), code).map_err(|e| e.to_string())
}

/// Removes the two module files, then the folder if nothing else is in it.
pub fn delete(world: &Path, id: &str) -> Result<(), String> {
    let dir = folder(world, id)?;
    for name in ["module.json", "main.js"] {
        match std::fs::remove_file(dir.join(name)) {
            Err(e) if e.kind() != std::io::ErrorKind::NotFound => return Err(e.to_string()),
            _ => {}
        }
    }
    if std::fs::remove_dir(&dir).is_err() && dir.is_dir() {
        return Err(format!("The {id} folder holds other files, so it was left in place."));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn modules_stay_in_their_folder_and_change_hash_when_edited() {
        let world = std::env::temp_dir().join(format!("lair-modules-{}", uuid::Uuid::new_v4()));
        assert!(list(&world).unwrap().is_empty());
        for bad in ["..", "../x", "a/b", "A-b", "-ab", "", "a", "a\\b", "c:x"] {
            assert!(save(&world, bad, "{}", "x").is_err(), "{bad}");
            assert!(delete(&world, bad).is_err(), "{bad}");
        }
        save(&world, "loot-split", "{\"id\":\"loot-split\"}", "one").unwrap();
        let first = list(&world).unwrap().remove(0);
        assert_eq!((first.folder.as_str(), first.code.as_str(), first.hash.len()), ("loot-split", "one", 64));
        save(&world, "loot-split", "{\"id\":\"loot-split\"}", "two").unwrap();
        assert_ne!(list(&world).unwrap()[0].hash, first.hash);
        std::fs::write(world.join("modules/loot-split/notes.txt"), "mine").unwrap();
        assert!(delete(&world, "loot-split").is_err());
        assert!(world.join("modules/loot-split/notes.txt").is_file());
        std::fs::remove_file(world.join("modules/loot-split/notes.txt")).unwrap();
        delete(&world, "loot-split").unwrap();
        assert!(list(&world).unwrap().is_empty());
        std::fs::remove_dir_all(world).unwrap();
    }
}
