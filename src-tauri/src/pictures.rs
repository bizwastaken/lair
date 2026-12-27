//! Pictures pasted into notes. Each is a file in `<world>/pictures/`, so notes stay small and quick to save.
use crate::sounds::safe;
use std::io::Write;
use std::path::Path;

pub const FOLDER: &str = "pictures";
const EXTENSIONS: [&str; 5] = ["webp", "png", "jpg", "jpeg", "gif"];

/// Save a picture under a free name. Returns the path a note shows it by.
pub fn add(world: &Path, name: &str, bytes: &[u8]) -> Result<String, String> {
    let (stem, ext) = name.rsplit_once('.').unwrap_or((name, ""));
    let ext = ext.to_lowercase();
    if bytes.is_empty() || !EXTENSIONS.contains(&ext.as_str()) {
        return Err("That is not a picture Gamemaster can keep.".into());
    }
    // A link can't hold these.
    let stem = safe(&stem.replace(['[', ']', '|', '#'], " "));
    let stem = if stem.is_empty() { "Picture".into() } else { stem };
    let dir = world.join(FOLDER);
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    for n in 1..10_000 {
        let file = if n == 1 { format!("{stem}.{ext}") } else { format!("{stem} ({n}).{ext}") };
        let path = dir.join(&file);
        let mut made = match std::fs::File::create_new(&path) {
            Ok(made) => made,
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(e.to_string()),
        };
        return made.write_all(bytes).map(|_| format!("{FOLDER}/{file}")).map_err(|e| {
            let _ = std::fs::remove_file(&path);
            e.to_string()
        });
    }
    Err("There are too many pictures with that name.".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pasted_pictures_never_replace_each_other_or_leave_the_folder() {
        let world = std::env::temp_dir().join(format!("gm-pictures-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&world).unwrap();
        assert_eq!(add(&world, "Jenny.webp", b"one").unwrap(), "pictures/Jenny.webp");
        assert_eq!(add(&world, "Jenny.webp", b"two").unwrap(), "pictures/Jenny (2).webp");
        assert_eq!(std::fs::read(world.join("pictures/Jenny.webp")).unwrap(), b"one");
        let odd = add(&world, "../../[Old] #1|x.PNG", b"three").unwrap();
        assert!(!odd.contains(['[', ']', '#', '|']) && odd.ends_with(".png"));
        assert_eq!(std::fs::read_dir(world.join("pictures")).unwrap().count(), 3);
        assert!(add(&world, "script.html", b"x").is_err());
        std::fs::remove_dir_all(&world).unwrap();
    }
}
