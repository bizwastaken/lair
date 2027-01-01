//! Explorer copies are one-way. Never change an imported vault, hand-written
//! files or copies edited outside Gamemaster. The SQLite page is authoritative.
use crate::db::{Db, Page};
use rusqlite::{params, OptionalExtension};
use sha2::{Digest, Sha256};
use std::{fs, io::{self,Write}, path::{Path,PathBuf}};

pub fn component(title:&str) -> String {
    let text:String=title.chars().map(|c| if c.is_control() || "<>:\"/\\|?*".contains(c) {' '} else {c}).collect();
    let short:String=text.split_whitespace().collect::<Vec<_>>().join(" ").chars().take(60).collect();
    let safe=short.trim_end_matches([' ','.']);
    let stem=safe.split('.').next().unwrap_or("").trim().to_ascii_uppercase();
    if matches!(stem.as_str(),"CON"|"PRN"|"NUL"|"AUX"|"CONIN$"|"CONOUT$")||
        (stem.len()==4&&(stem.starts_with("COM")||stem.starts_with("LPT"))&&stem.as_bytes()[3].is_ascii_digit()){
        format!("_{safe}")
    }else{safe.into()}
}

pub fn real_dir(dir:&Path)->io::Result<()> {
    if !fs::symlink_metadata(dir)?.file_type().is_dir(){
        return Err(io::Error::other("Choose a regular campaign folder."));
    }
    Ok(())
}

fn folder(parent:&Path,name:&str)->io::Result<PathBuf>{
    let path=parent.join(name);
    match fs::create_dir(&path){
        Err(e) if e.kind()!=io::ErrorKind::AlreadyExists=>return Err(e),
        _=>{}
    }
    real_dir(&path)?;
    Ok(path)
}

#[cfg(unix)]
fn same_file(first:&Path,second:&Path)->bool {
    use std::os::unix::fs::MetadataExt;
    match (fs::metadata(first),fs::metadata(second)) {
        (Ok(first),Ok(second)) => first.dev()==second.dev() && first.ino()==second.ino(),
        _ => false,
    }
}
#[cfg(not(unix))]
fn same_file(first:&Path,second:&Path)->bool {
    fs::canonicalize(first).is_ok_and(|p|fs::canonicalize(second).ok()==Some(p))
}

fn replace_copy(temp:&Path,previous:&Path,dest:&Path)->io::Result<()> {
    if previous==dest { return fs::rename(temp,dest); }
    // Vacate the old spelling first. Case-insensitive volumes can preserve it
    // when replacing a file through a differently cased destination.
    let backup=previous.with_file_name(format!(".{}.tmp",uuid::Uuid::new_v4()));
    fs::rename(previous,&backup)?;
    if let Err(error)=fs::rename(temp,dest) {
        fs::rename(backup,previous)?;
        return Err(error);
    }
    fs::remove_file(backup)
}

fn digest(bytes:&[u8])->String {Sha256::digest(bytes).iter().map(|b|format!("{b:02x}")).collect()}

fn markdown(p:&Page)->String {
    let mut meta=serde_json::json!({"id":p.id,"type":p.type_id,"title":p.title});
    if !p.subtype.is_empty(){meta["subtype"]=p.subtype.clone().into()}
    if !p.summary.is_empty(){meta["summary"]=p.summary.clone().into()}
    if !p.banner.is_empty()&&!p.banner.starts_with("data:"){meta["picture"]=p.banner.clone().into()}
    if p.props.as_object().is_some_and(|v|!v.is_empty()){
        let mut props=p.props.clone();
        if props["_gmBanner"].as_str().is_some_and(|v|v.starts_with("data:")){props.as_object_mut().unwrap().remove("_gmBanner");}
        meta["properties"]=props;
    }
    format!("---\n{}---\n\n# {}\n\n{}",serde_yaml::to_string(&meta).unwrap_or_default(),p.title,p.body)
}

type Result<T>=std::result::Result<T,Box<dyn std::error::Error>>;

impl Db {
    // Check the digest as well as the path before replacing or retiring a file.
    fn previous_copy(&self,root:&Path,id:&str)->Result<Option<(PathBuf,String)>>{
        let saved:Option<(String,String,String)>=self.conn.query_row(
            "SELECT category, filename, digest FROM note_files WHERE id=?1",[id],
            |r|Ok((r.get(0)?,r.get(1)?,r.get(2)?))).optional()?;
        let Some((group,file,hash))=saved else{return Ok(None)};
        if group.is_empty()||component(&group)!=group||!file.ends_with(".md")||file.contains(['/', '\\', ':']){
            return Ok(None)
        }
        let dir=root.join(group);
        let path=dir.join(file);
        if real_dir(&dir).is_err() || !fs::symlink_metadata(&path).is_ok_and(|m|m.file_type().is_file()){
            return Ok(None)
        }
        let content=fs::read(&path)?;
        Ok((digest(&content)==hash).then_some((path,hash)))
    }

    fn write_copy(&self,id:&str)->Result<()> {
        let root=folder(self.path.parent().ok_or("Missing campaign folder")?,"Notes")?;
        let old=self.previous_copy(&root,id)?;
        if let Some(p)=self.get_page(id)? {
            let plural:String=self.conn.query_row("SELECT plural FROM types WHERE id=?1",[&p.type_id],|r|r.get(0)).optional()?.unwrap_or_else(||p.type_id.clone());
            let mut category=component(&plural);
            if category.is_empty(){category="Other".into()}
            let dir=folder(&root,&category)?;
            let mut base=component(&p.title);
            if base.is_empty(){base="Untitled".into()}
            let content=markdown(&p);
            let hash=digest(content.as_bytes());
            for index in 1.. {
                let name=if index==1{format!("{base}.md")}else{format!("{base} ({index}).md")};
                let dest=dir.join(&name);
                let existing=old.as_ref().filter(|(path,_)|path==&dest||
                    (path.to_string_lossy().eq_ignore_ascii_case(&dest.to_string_lossy())&&
                     same_file(path,&dest)));
                if let Some((previous,prior_hash))=existing {
                    if hash!=*prior_hash || previous!=&dest {
                        // A sibling file keeps the previous copy intact until the write succeeds.
                        let tmp=dir.join(format!(".{}.tmp",uuid::Uuid::new_v4()));
                        let mut output=fs::File::create_new(&tmp)?;
                        let result=output.write_all(content.as_bytes());
                        drop(output);
                        if let Err(err)=result.and_then(|_|replace_copy(&tmp,previous,&dest)){
                            let _=fs::remove_file(&tmp);
                            return Err(err.into())
                        }
                    }
                }else{
                    let mut output=match fs::File::create_new(&dest){
                        Ok(f)=>f,
                        Err(err) if err.kind()==io::ErrorKind::AlreadyExists=>continue,
                        Err(err)=>return Err(err.into())
                    };
                    if let Err(err)=output.write_all(content.as_bytes()){
                        drop(output);
                        let _=fs::remove_file(&dest);
                        return Err(err.into())
                    }
                }
                if existing.is_none(){
                    if let Some((path,_))=&old {
                        if let Err(err)=fs::remove_file(path){
                            let _=fs::remove_file(&dest);
                            return Err(err.into())
                        }
                    }
                }
                self.conn.execute("INSERT OR REPLACE INTO note_files(id,category,filename,digest) VALUES(?1,?2,?3,?4)",params![id,category,name,hash])?;
                break
            }
        }else{
            if let Some((path,_))=old{fs::remove_file(path)?}
            self.conn.execute("DELETE FROM note_files WHERE id=?1",[id])?;
        }
        self.conn.execute("DELETE FROM note_exports WHERE id=?1",[id])?;
        Ok(())
    }

    // Only retry missing or interrupted copies. Avoid scanning the entire USB
    // folder on each launch or holding a save transaction open during file I/O.
    pub fn export_pending(&self){
        if !self.path.ends_with("world.lair"){return}
        let pending=(||->rusqlite::Result<Vec<String>>{
            let mut st=self.conn.prepare("SELECT id FROM note_exports")?;
            st.query_map([],|r|r.get(0))?.collect()
        })();
        match pending {
            Ok(ids)=>for id in ids {
                if let Err(e)=self.write_copy(&id){log::warn!("Could not update Markdown copy {id}: {e}");}
            },
            Err(e)=>log::warn!("Could not list Markdown copies: {e}")
        }
    }
}
