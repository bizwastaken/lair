//! Campaign folders are only moved within their parent. No command erases a
//! directory or accepts an arbitrary destination path from the webview.
use crate::{db::Db, note_files::{component,real_dir}, DeviceConfig, R};
use std::{fs,path::{Path,PathBuf}};

const DELETED:&str="Deleted campaigns";

fn checked(dir:&Path)->R<()> {
    if !dir.is_absolute() || dir.file_name().is_none() || dir.parent().is_none(){
        return Err("Choose a campaign folder.".into())
    }
    real_dir(dir).map_err(|e|e.to_string())?;
    if !fs::symlink_metadata(dir.join("world.lair")).is_ok_and(|m|m.file_type().is_file()) ||
        !Db::cover(dir).is_some_and(|c|c.contains_key("name")){
        return Err("This campaign is unavailable. Check the folder or reconnect the drive.".into())
    }
    for entry in fs::read_dir(dir).map_err(|e|e.to_string())?{
        let file=entry.map_err(|e|e.to_string())?;
        if !matches!(file.file_name().to_str(),Some("world.lair"|"assets"|"pictures"|"music"|"moving-maps"|"modules"|"Notes"|".DS_Store"|"desktop.ini"|"Thumbs.db")){
            return Err(format!("The campaign folder also contains {}. Move unrelated files out of this folder before moving the campaign.",file.file_name().to_string_lossy()))
        }
    }
    Ok(())
}

fn destination(dir:&Path,action:&str,name:&str)->R<PathBuf>{
    checked(dir)?;
    let parent=dir.parent().unwrap();
    let leaf=dir.file_name().unwrap();
    let target=match action{
        "rename"=>{
            let mut safe=component(name);
            if safe.starts_with('_')&&!name.starts_with('_')&&!name.contains('.') {safe=format!("{} book",&safe[1..])}
            if safe.is_empty(){return Err("Choose another campaign name.".into())}
            if safe.eq_ignore_ascii_case(DELETED){safe.push_str(" book")}
            parent.join(safe)
        }
        "delete"=>{
            let bin=parent.join(DELETED);
            if !bin.exists(){fs::create_dir(&bin).map_err(|e|e.to_string())?}
            real_dir(&bin).map_err(|e|e.to_string())?;
            bin.join(leaf)
        }
        "restore" if parent.ends_with(DELETED)=>{
            real_dir(parent).map_err(|e|e.to_string())?;
            parent.parent().ok_or("Missing campaign location.")?.join(leaf)
        }
        _=>return Err("Unknown campaign action.".into())
    };
    if target!=dir && fs::symlink_metadata(&target).is_ok(){
        let same=target.to_string_lossy().eq_ignore_ascii_case(&dir.to_string_lossy()) &&
            real_dir(&target).is_ok() && target.canonicalize().is_ok_and(|p|dir.canonicalize().ok()==Some(p));
        if !same{return Err("A folder with this name already exists. Nothing was replaced.".into())}
    }
    Ok(target)
}

fn update_paths(c:&mut DeviceConfig,dir:&Path,target:&Path,action:&str){
    let old=dir.to_string_lossy();
    let new=target.to_string_lossy().to_string();
    if c.last.as_deref()==Some(&old){
        c.last=if action=="delete"{None}else{Some(new.clone())};
    }
    c.deleted.retain(|p|p!=&*old&&p!=&new);
    c.recent.retain(|p|p!=&new||p==&*old);
    match action {
        "delete"=>{c.recent.retain(|p|p!=&*old);c.deleted.insert(0,new);}
        "restore"=>c.recent.insert(0,new),
        _=>for path in &mut c.recent{if path==&*old{*path=new.clone()}}
    }
    for path in c.library.iter_mut().chain(c.music.iter_mut()){
        if let Ok(suffix)=Path::new(path).strip_prefix(dir){
            *path=target.join(suffix).to_string_lossy().into_owned();
        }
    }
}

/// Drop the open connection before moving a directory on Windows. On failure
/// reopen the original world before accepting the next queued save.
pub fn change(active:&mut Option<Db>,mut config:DeviceConfig,folder:&str,action:&str,name:&str,
              mut save:impl FnMut(&DeviceConfig)->R<()>)->R<String>{
    let dir=Path::new(folder);
    let known=if action=="restore"{&config.deleted}else{&config.recent};
    if !known.iter().any(|f|f==folder){return Err("This campaign is no longer listed.".into())}
    let opened=active.is_some();
    if let Some(db)=active.as_ref(){
        if action!="rename"||db.path.parent()!=Some(dir){return Err("Close the open campaign first.".into())}
    }
    let target=destination(dir,action,name.trim())?;
    let previous=config.clone();
    update_paths(&mut config,dir,&target,action);
    drop(active.take());
    let moved=target!=dir;
    let mut relocated=false;
    let mut saved=false;
    let result=(||->R<()>{
        if moved{
            fs::rename(dir,&target).map_err(|e|format!("Could not move the campaign folder. {e}"))?;
            relocated=true;
        }
        let db=if action=="rename"{Some(Db::campaign(&target,false)?)}else{None};
        save(&config)?;
        saved=true;
        if let Some(db)=db{
            db.set_setting("name",&name.trim().into())?;
            if opened{*active=Some(db)}
        }
        Ok(())
    })();
    if let Err(err)=result{
        if relocated{fs::rename(&target,dir).map_err(|e|format!("The campaign is at {}. Reopen it there. {e}",target.display()))?}
        if opened{*active=Some(Db::campaign(dir,false)?)}
        if saved{save(&previous)?}
        return Err(err)
    }
    Ok(target.to_string_lossy().into_owned())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn open_campaign_renames_safely_and_can_be_restored() {
        let root = std::env::temp_dir().join(format!("gm-library-{}", uuid::Uuid::new_v4()));
        let dir = root.join("Old");
        fs::create_dir_all(dir.join("assets")).unwrap();
        let path = dir.to_string_lossy().into_owned();
        let mut config = DeviceConfig {
            last: Some(path.clone()), recent: vec![path.clone()],
            library: Some(dir.join("assets").to_string_lossy().into_owned()),
            ..Default::default()
        };
        let mut active = Some(Db::campaign(&dir, true).unwrap());
        active.as_ref().unwrap().set_setting("name", &"Old".into()).unwrap();
        fs::create_dir(root.join("Taken")).unwrap();
        assert!(change(&mut active, config.clone(), &path, "rename", "Taken", |_| Ok(())).is_err());
        assert!(change(&mut active, config.clone(), &path, "rename", "New", |_| Err("read only".into())).is_err());
        assert_eq!(active.as_ref().unwrap().settings().unwrap()["name"], "Old");
        assert!(dir.join("world.lair").exists());
        let new = change(&mut active, config.clone(), &path, "rename", "New", |c| {config=c.clone(); Ok(())}).unwrap();
        assert_eq!(config.last.as_ref(), Some(&new));
        assert_eq!(config.recent, vec![new.clone()]);
        assert_eq!(Path::new(config.library.as_ref().unwrap()), root.join("New/assets"));
        assert_eq!(active.as_ref().unwrap().settings().unwrap()["name"], "New");
        assert!(!dir.exists());
        drop(active.take());
        let deleted = change(&mut active, config.clone(), &new, "delete", "", |c| {config=c.clone(); Ok(())}).unwrap();
        assert!(config.last.is_none() && config.recent.is_empty());
        assert_eq!(config.deleted, vec![deleted.clone()]);
        assert!(root.join("Deleted campaigns/New/world.lair").is_file());
        let restored = change(&mut active, config.clone(), &deleted, "restore", "", |c| {config=c.clone(); Ok(())}).unwrap();
        assert_eq!(restored, new);
        assert!(config.deleted.is_empty());
        assert_eq!(config.recent, vec![new]);
        assert_eq!(Db::cover(&root.join("New")).unwrap()["name"], "New");
        fs::remove_dir_all(root).unwrap();
    }
}
