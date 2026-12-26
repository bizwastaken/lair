//! Moving maps (videos and GIFs). They are too large for the database, so each is a file in
//! `<world>/moving-maps/` with a still picture of it beside it, named the same with `.webp` added.
use crate::sounds::safe;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::Duration;

pub const FOLDER: &str = "moving-maps";
const EXTENSIONS: [&str; 8] = ["mp4", "m4v", "webm", "mov", "gif", "webp", "png", "avif"];

/// The file while it is still arriving.
fn part(world: &Path, id: &str) -> Result<PathBuf, String> {
    let id = uuid::Uuid::parse_str(id).map_err(|e| e.to_string())?;
    Ok(world.join(FOLDER).join(format!(".{id}.part")))
}

/// Add the next piece of a file. The first piece starts it.
pub fn append(world: &Path, id: &str, first: bool, bytes: &[u8]) -> Result<(), String> {
    let path = part(world, id)?;
    if first {
        let dir = world.join(FOLDER);
        std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        sweep(&dir);
    }
    let mut open = std::fs::OpenOptions::new();
    let mut file = if first { open.write(true).create_new(true) } else { open.append(true) }.open(&path).map_err(|e| e.to_string())?;
    file.write_all(bytes).map_err(|e| {
        let _ = std::fs::remove_file(&path);
        e.to_string()
    })
}

/// Clear pieces left behind by a copy that never finished, such as when the USB was pulled out.
fn sweep(dir: &Path) {
    for entry in std::fs::read_dir(dir).into_iter().flatten().flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        let old = entry.metadata().and_then(|m| m.modified()).ok().and_then(|t| t.elapsed().ok()).is_some_and(|age| age > Duration::from_secs(86_400));
        if old && name.starts_with('.') && name.ends_with(".part") {
            let _ = std::fs::remove_file(entry.path());
        }
    }
}

pub fn cancel(world: &Path, id: &str) -> Result<(), String> {
    let _ = std::fs::remove_file(part(world, id)?);
    Ok(())
}

/// Give a file that has arrived its name, and save its still. Returns what a map keeps as its image.
pub fn finish(world: &Path, id: &str, name: &str, still: &[u8]) -> Result<String, String> {
    let from = part(world, id)?;
    let (stem, ext) = name.rsplit_once('.').unwrap_or((name, ""));
    let ext = ext.to_lowercase();
    if !EXTENSIONS.contains(&ext.as_str()) {
        let _ = std::fs::remove_file(&from);
        return Err(format!("“{name}” is not a kind of moving map Gamemaster can play."));
    }
    let stem = Some(safe(stem)).filter(|s| !s.is_empty()).unwrap_or_else(|| "Map".into());
    let dir = world.join(FOLDER);
    for n in 1..1000 {
        let file = if n == 1 { format!("{stem}.{ext}") } else { format!("{stem} ({n}).{ext}") };
        // Creating the still first claims the name.
        let picture = dir.join(format!("{file}.webp"));
        let to = dir.join(&file);
        if to.exists() {
            continue;
        }
        let mut made = match std::fs::File::create_new(&picture) {
            Ok(made) => made,
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(e.to_string()),
        };
        return made.write_all(still).and_then(|_| std::fs::rename(&from, &to)).map(|_| format!("{FOLDER}/{file}")).map_err(|e| {
            let _ = std::fs::remove_file(&picture);
            let _ = std::fs::remove_file(&from);
            e.to_string()
        });
    }
    let _ = std::fs::remove_file(&from);
    Err("There are too many maps with that name.".into())
}

/// Delete the file behind a map's image. Images kept in the database, and anything outside the folder, are left alone.
pub fn remove(world: &Path, image: &str) {
    let Some(file) = image.strip_prefix(FOLDER).and_then(|f| f.strip_prefix('/')) else { return };
    if file.is_empty() || file.starts_with('.') || file.contains(['/', '\\', ':']) {
        return;
    }
    let dir = world.join(FOLDER);
    let _ = std::fs::remove_file(dir.join(file));
    let _ = std::fs::remove_file(dir.join(format!("{file}.webp")));
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn moving_maps_arrive_in_pieces_and_leave_whole() {
        let world = std::env::temp_dir().join(format!("gm-moving-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&world).unwrap();
        std::fs::write(world.join("world.lair"), b"keep").unwrap();
        let add = |name: &str| {
            let id = uuid::Uuid::new_v4().to_string();
            append(&world, &id, true, b"one").unwrap();
            append(&world, &id, false, b"two").unwrap();
            finish(&world, &id, name, b"still")
        };
        assert_eq!(add("River: 30x20.MP4").unwrap(), "moving-maps/River_ 30x20.mp4");
        assert_eq!(add("River: 30x20.mp4").unwrap(), "moving-maps/River_ 30x20 (2).mp4");
        assert_eq!(add("../../x.gif").unwrap(), "moving-maps/_.._x.gif");
        assert!(add("notes.exe").is_err());
        let dir = world.join(FOLDER);
        assert_eq!(std::fs::read(dir.join("River_ 30x20.mp4")).unwrap(), b"onetwo");
        assert_eq!(std::fs::read(dir.join("River_ 30x20.mp4.webp")).unwrap(), b"still");
        // Nothing half finished is left, and a piece can't start a file or name a path.
        assert_eq!(std::fs::read_dir(&dir).unwrap().count(), 6);
        assert!(append(&world, &uuid::Uuid::new_v4().to_string(), false, b"x").is_err());
        assert!(append(&world, "../world.lair", true, b"x").is_err());
        for other in ["moving-maps/../world.lair", "world.lair", "data:image/webp;base64,AA", "moving-maps/", "moving-maps/..\\world.lair"] {
            remove(&world, other);
        }
        assert!(world.join("world.lair").exists());
        remove(&world, "moving-maps/River_ 30x20.mp4");
        assert_eq!(std::fs::read_dir(&dir).unwrap().count(), 4);
        std::fs::remove_dir_all(&world).unwrap();
    }
}
