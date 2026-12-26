//! Songs added in the Soundbar one by one: copied to `<world>/music/<mood>/`, so they travel with it.
use std::io::Write;
use std::path::Path;

pub const FOLDER: &str = "music";
/// How `<world>/music` appears in the listing.
pub const NAME: &str = "Added music";
pub const EXTENSIONS: [&str; 7] = ["mp3", "ogg", "wav", "flac", "m4a", "opus", "webm"];

/// Undo encodeURIComponent, which the interface uses because headers are plain ASCII.
pub fn decode(text: &str) -> String {
    let b = text.as_bytes();
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        let hex = b.get(i + 1..i + 3).filter(|_| b[i] == b'%').and_then(|h| std::str::from_utf8(h).ok()).and_then(|h| u8::from_str_radix(h, 16).ok());
        out.push(hex.unwrap_or(b[i]));
        i += if hex.is_some() { 3 } else { 1 };
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// One folder or file name that works on Windows and Mac. Never a path.
pub fn safe(name: &str) -> String {
    let clean: String = name.chars().map(|c| if c.is_control() || r#"<>:"/\|?*"#.contains(c) { '_' } else { c }).take(120).collect();
    clean.trim_matches(|c: char| c == '.' || c.is_whitespace()).to_string()
}

/// Each folder with the name its songs are listed under. Two folders of one name are told apart by a number.
pub fn folder_names(paths: &[String]) -> Vec<(String, String)> {
    let mut out: Vec<(String, String)> = vec![];
    for path in paths {
        let last = path.trim_end_matches(['/', '\\']).rsplit(['/', '\\']).next().unwrap_or_default();
        let base = if last.is_empty() { "Music" } else { last };
        let mut name = base.to_string();
        let mut n = 2;
        while out.iter().any(|(_, used)| used.eq_ignore_ascii_case(&name)) {
            name = format!("{base} ({n})");
            n += 1;
        }
        out.push((path.clone(), name));
    }
    out
}

pub fn add(world: &Path, folder: &str, name: &str, bytes: &[u8]) -> Result<(), String> {
    let (stem, ext) = name.rsplit_once('.').unwrap_or((name, ""));
    let ext = ext.to_lowercase();
    if !EXTENSIONS.contains(&ext.as_str()) {
        return Err(format!("“{name}” is not a kind of song Gamemaster can play."));
    }
    let named = |text: &str, spare: &str| Some(safe(text)).filter(|t| !t.is_empty()).unwrap_or_else(|| spare.to_string());
    let (folder, stem) = (named(folder, "My songs"), named(stem, "Song"));
    let dir = world.join(FOLDER).join(folder);
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    for n in 1..1000 {
        let path = dir.join(if n == 1 { format!("{stem}.{ext}") } else { format!("{stem} ({n}).{ext}") });
        match std::fs::File::create_new(&path) {
            Ok(mut file) => {
                return file.write_all(bytes).map_err(|e| {
                    let _ = std::fs::remove_file(&path);
                    e.to_string()
                })
            }
            // The same song again is already here.
            Err(_) if std::fs::metadata(&path).is_ok_and(|m| m.len() == bytes.len() as u64) && std::fs::read(&path).is_ok_and(|old| old == bytes) => return Ok(()),
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(e.to_string()),
        }
    }
    Err("There are too many songs with that name.".into())
}

pub fn remove(world: &Path, rel: &str) -> Result<(), String> {
    let parts: Vec<&str> = rel.split('/').collect();
    let [NAME, inner @ ..] = parts.as_slice() else { return Err("Only songs added in the Soundbar can be removed.".into()) };
    if inner.is_empty() || inner.iter().any(|p| p.is_empty() || *p == "." || *p == ".." || p.contains(['\\', ':'])) {
        return Err("Only songs added in the Soundbar can be removed.".into());
    }
    let mut path = world.join(FOLDER);
    path.extend(inner);
    std::fs::remove_file(&path).map_err(|e| e.to_string())?;
    // Tidy an emptied mood folder. This fails, harmlessly, while songs are left in it.
    if inner.len() > 1 {
        let _ = path.parent().map(std::fs::remove_dir);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn songs_are_copied_in_and_only_those_can_be_removed() {
        let world = std::env::temp_dir().join(format!("gm-sounds-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&world).unwrap();
        std::fs::write(world.join("world.lair"), b"keep").unwrap();
        add(&world, "Pirate - Combat", "Sea: Battle?.MP3", b"one").unwrap();
        let first = world.join("music/Pirate - Combat/Sea_ Battle_.mp3");
        assert_eq!(std::fs::read(&first).unwrap(), b"one");
        // The same song is not copied twice, and a different one never replaces it.
        add(&world, "Pirate - Combat", "Sea: Battle?.mp3", b"one").unwrap();
        add(&world, "Pirate - Combat", "Sea: Battle?.mp3", b"two").unwrap();
        assert_eq!(std::fs::read(&first).unwrap(), b"one");
        assert_eq!(std::fs::read_dir(first.parent().unwrap()).unwrap().count(), 2);
        add(&world, "../..", "x.ogg", b"three").unwrap();
        assert!(std::fs::read_dir(world.join("music")).unwrap().count() == 2);
        assert!(add(&world, "Pirate", "notes.exe", b"no").is_err());
        for bad in ["Added music/../world.lair", "Music Player/x.mp3", "Added music", "Added music/..\\world.lair", "world.lair"] {
            assert!(remove(&world, bad).is_err(), "{bad}");
        }
        remove(&world, "Added music/Pirate - Combat/Sea_ Battle_.mp3").unwrap();
        remove(&world, "Added music/Pirate - Combat/Sea_ Battle_ (2).mp3").unwrap();
        assert!(!first.parent().unwrap().exists() && world.join("world.lair").exists());
        std::fs::remove_dir_all(&world).unwrap();
    }

    #[test]
    fn names_survive_the_trip_and_folders_stay_apart() {
        assert_eq!(decode("P%C5%8Dkemon%20100%25.mp3"), "Pōkemon 100%.mp3");
        assert_eq!(decode("50% off%"), "50% off%");
        let paths = [r"F:\Songs", "/Users/me/songs/", r"D:\"].map(String::from);
        let names: Vec<_> = folder_names(&paths).into_iter().map(|(_, n)| n).collect();
        assert_eq!(names, ["Songs", "songs (2)", "D:"]);
    }
}
