//! Notes live inside world.lair, so a file manager has nothing to show for one. This keeps a Markdown
//! copy in `<world>/Note copies/` and selects it in File Explorer or Finder.
use crate::sounds::safe;
use std::path::{Path, PathBuf};
use std::process::Command;

pub const FOLDER: &str = "Note copies";

/// Write a fresh copy of a note. It is read-only, because changes to it would never reach the note
/// and the next copy replaces it.
pub fn write(world: &Path, title: &str, text: &str) -> Result<PathBuf, String> {
    let dir = world.join(FOLDER);
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let name = safe(title);
    let path = dir.join(format!("{}.md", if name.is_empty() { "Note" } else { &name }));
    if path.exists() {
        read_only(&path, false)?;
    }
    std::fs::write(&path, text).map_err(|e| e.to_string())?;
    // Some USB formats can't mark a file read-only. The copy is still good.
    let _ = read_only(&path, true);
    Ok(path)
}

fn read_only(path: &Path, on: bool) -> Result<(), String> {
    let mut rights = std::fs::metadata(path).map_err(|e| e.to_string())?.permissions();
    rights.set_readonly(on);
    std::fs::set_permissions(path, rights).map_err(|e| e.to_string())
}

/// Open the file's folder with the file selected.
pub fn reveal(path: &Path) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    let mut command = {
        use std::os::windows::process::CommandExt;
        let mut c = Command::new("explorer.exe");
        // Explorer wants the quotes around the path alone, and only understands backslashes.
        c.raw_arg(format!("/select,\"{}\"", path.to_string_lossy().replace('/', "\\")));
        c
    };
    #[cfg(target_os = "macos")]
    let mut command = {
        let mut c = Command::new("open");
        c.arg("-R").arg(path);
        c
    };
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    let mut command = {
        let mut c = Command::new("xdg-open");
        c.arg(path.parent().unwrap_or(path));
        c
    };
    command.spawn().map(|_| ()).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_copy_is_replaced_by_a_newer_one_and_stays_in_its_folder() {
        let world = std::env::temp_dir().join(format!("gm-note-files-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&world).unwrap();
        let path = write(&world, "How The Grinch Stole Christmas", "one").unwrap();
        assert_eq!(path, world.join("Note copies/How The Grinch Stole Christmas.md"));
        assert!(std::fs::metadata(&path).unwrap().permissions().readonly());
        assert_eq!(write(&world, "How The Grinch Stole Christmas", "two").unwrap(), path);
        assert_eq!(std::fs::read_to_string(&path).unwrap(), "two");
        let odd = write(&world, "../../Who: \"me\"?", "three").unwrap();
        assert_eq!(odd.parent().unwrap(), world.join(FOLDER));
        assert!(write(&world, "...", "four").unwrap().ends_with("Note.md"));
        for file in std::fs::read_dir(world.join(FOLDER)).unwrap() {
            read_only(&file.unwrap().path(), false).unwrap();
        }
        std::fs::remove_dir_all(&world).unwrap();
    }
}
