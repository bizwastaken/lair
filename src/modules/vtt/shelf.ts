// How the battlemap library is arranged (setting `battleShelfV1`): its folders, what is in them, and what is pinned.
import type {BattleMap} from '../../lib/types';
export interface Folder {id:string;name:string;/** The folder it is in. Empty at the top. */ parent:string;/** A preset name, or empty. */ colour:string;closed:boolean}
export interface Shelf {pins:string[];folders:Folder[];/** Map id to folder id. */ where:Record<string,string>}
export interface Branch {folder:Folder;folders:Branch[];maps:BattleMap[];/** Maps in it and in every folder inside it. */ count:number}
export const SHELF='battleShelfV1';

const text=(v:unknown)=>typeof v==='string'?v:'';
const byName=(a:{name:string},b:{name:string})=>a.name.localeCompare(b.name,undefined,{numeric:true});
/** Is `id` this folder, or somewhere inside it? */
export function within(folders:Folder[],id:string,outer:string){
  const seen=new Set<string>();
  for(let at=id;at&&!seen.has(at);at=folders.find(f=>f.id===at)?.parent??''){if(at===outer)return true;seen.add(at)}
  return false;
}
/** Read what was saved, leaving out anything that isn't what it should be, so no map can get lost. */
export function readShelf(saved:unknown):Shelf{
  const from=(saved&&typeof saved==='object'?saved:{}) as {pins?:unknown;folders?:unknown;where?:unknown;groups?:unknown};
  const pairs=(v:unknown)=>v&&typeof v==='object'?Object.entries(v).filter((p):p is [string,string]=>!!text(p[1]).trim()):[];
  let folders=(Array.isArray(from.folders)?from.folders:[]).filter(f=>f&&text(f.id)&&text(f.name))
    .map((f):Folder=>({id:f.id,name:f.name,parent:text(f.parent),colour:text(f.colour),closed:!!f.closed}));
  let where=pairs(from.where);
  // The first library had groups. Each one becomes a folder.
  for(const [id,name] of from.folders?[]:pairs(from.groups)){
    const key='group:'+name.trim();
    if(!folders.some(f=>f.id===key))folders.push({id:key,name:name.trim(),parent:'',colour:'',closed:false});
    where.push([id,key]);
  }
  const known=new Set(folders.map(f=>f.id));
  folders=folders.map(f=>known.has(f.parent)?f:{...f,parent:''});
  // A folder inside itself would never be shown.
  for(const f of folders)if(f.parent&&within(folders,f.parent,f.id))f.parent='';
  where=where.filter(([,f])=>known.has(f));
  return {pins:Array.isArray(from.pins)?from.pins.filter(p=>typeof p==='string'):[],folders,where:Object.fromEntries(where)};
}
/** What to show: folders first, then maps, by name, with pinned maps ahead. Searching keeps only what matches and the folders it is in. */
export function arrange(maps:BattleMap[],shelf:Shelf,find=''):{folders:Branch[];maps:BattleMap[]}{
  const wanted=find.trim().toLowerCase(),hit=(name:string)=>name.toLowerCase().includes(wanted);
  const pinned=(m:BattleMap)=>shelf.pins.includes(m.id)?0:1;
  const level=(parent:string,all:boolean)=>({
    maps:maps.filter(m=>(shelf.where[m.id]??'')===parent&&(all||hit(m.name))).sort((a,b)=>pinned(a)-pinned(b)||byName(a,b)),
    folders:shelf.folders.filter(f=>f.parent===parent).sort(byName).map((folder):Branch=>{
      const inside=level(folder.id,all||hit(folder.name));
      return {folder,...inside,count:inside.maps.length+inside.folders.reduce((n,f)=>n+f.count,0)};
    }).filter(b=>all||hit(b.folder.name)||b.count),
  });
  return level('',!wanted);
}
/** Every folder with its full path, such as "Dungeons / Crypts". */
export function paths(shelf:Shelf){
  const path=(f:Folder):string=>{const up=shelf.folders.find(p=>p.id===f.parent);return (up?path(up)+' / ':'')+f.name};
  return shelf.folders.map(f=>({id:f.id,name:path(f)})).sort(byName);
}
export const pin=(shelf:Shelf,id:string):Shelf=>({...shelf,pins:shelf.pins.includes(id)?shelf.pins.filter(p=>p!==id):[...shelf.pins,id]});
export const change=(shelf:Shelf,id:string,to:Partial<Folder>):Shelf=>({...shelf,folders:shelf.folders.map(f=>f.id===id?{...f,...to}:f)});
export const addFolder=(shelf:Shelf,folder:Folder):Shelf=>({...change(shelf,folder.parent,{closed:false}),folders:[...change(shelf,folder.parent,{closed:false}).folders,folder]});
/** Put a map in a folder, or at the top when `folder` is empty. */
export function putMap(shelf:Shelf,id:string,folder:string):Shelf{
  const where={...shelf.where};
  if(shelf.folders.some(f=>f.id===folder))where[id]=folder;else delete where[id];
  return {...shelf,where};
}
/** Put a folder in another one. A folder can't go inside itself. */
export const putFolder=(shelf:Shelf,id:string,parent:string):Shelf=>within(shelf.folders,parent,id)?shelf:change(shelf,id,{parent});
/** Remove a folder. What was in it moves up to where the folder was. */
export function dropFolder(shelf:Shelf,id:string):Shelf{
  const up=shelf.folders.find(f=>f.id===id)?.parent??'';
  return {...shelf,folders:shelf.folders.filter(f=>f.id!==id).map(f=>f.parent===id?{...f,parent:up}:f),
    where:Object.fromEntries(Object.entries(shelf.where).flatMap(([m,f])=>f!==id?[[m,f]]:up?[[m,up]]:[]))};
}
/** Forget a deleted map. */
export function forget(shelf:Shelf,id:string):Shelf{return {...putMap(shelf,id,''),pins:shelf.pins.filter(p=>p!==id)}}
