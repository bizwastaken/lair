// How the battlemap library is arranged (setting `battleShelfV1`): what is pinned, and which group each map is in.
import type {BattleMap} from '../../lib/types';
export interface Shelf {pins:string[];/** Map id to group name. */ groups:Record<string,string>}

/** Read what was saved, leaving out anything that isn't what it should be. */
export function readShelf(saved:unknown):Shelf{
  const from=(saved&&typeof saved==='object'?saved:{}) as Partial<Shelf>;
  const groups=from.groups&&typeof from.groups==='object'?from.groups:{};
  return {pins:Array.isArray(from.pins)?from.pins.filter(p=>typeof p==='string'):[],
    groups:Object.fromEntries(Object.entries(groups).flatMap(([id,name])=>typeof name==='string'&&name.trim()?[[id,name.trim()]]:[]))};
}
export const groupNames=(shelf:Shelf,maps:BattleMap[])=>[...new Set(maps.flatMap(m=>shelf.groups[m.id]??[]))].sort((a,b)=>a.localeCompare(b));

/** The library in the order it is shown: pinned first, then each group, then the rest. */
export function sections(maps:BattleMap[],shelf:Shelf,find=''){
  const wanted=find.trim().toLowerCase();
  const found=maps.filter(m=>(m.name+' '+(shelf.groups[m.id]??'')).toLowerCase().includes(wanted));
  const loose=found.filter(m=>!shelf.pins.includes(m.id)),names=groupNames(shelf,maps);
  return [
    {title:'Pinned',group:false,maps:found.filter(m=>shelf.pins.includes(m.id))},
    ...names.map(title=>({title,group:true,maps:loose.filter(m=>shelf.groups[m.id]===title)})),
    {title:names.length?'Not in a group':'Your battlemaps',group:false,maps:loose.filter(m=>!shelf.groups[m.id])},
  ].filter(s=>s.maps.length);
}
export function pin(shelf:Shelf,id:string):Shelf{
  return {...shelf,pins:shelf.pins.includes(id)?shelf.pins.filter(p=>p!==id):[...shelf.pins,id]};
}
/** Put a map in a group. An existing group is matched whatever the capitals. An empty name takes it out. */
export function group(shelf:Shelf,maps:BattleMap[],id:string,name:string):Shelf{
  const groups={...shelf.groups},clean=name.trim().slice(0,40);
  if(clean)groups[id]=groupNames(shelf,maps).find(g=>g.toLowerCase()===clean.toLowerCase())??clean;else delete groups[id];
  return {...shelf,groups};
}
export function renameGroup(shelf:Shelf,from:string,to:string):Shelf{
  const clean=to.trim().slice(0,40);
  return clean?{...shelf,groups:Object.fromEntries(Object.entries(shelf.groups).map(([id,g])=>[id,g===from?clean:g]))}:shelf;
}
/** Forget a deleted map. */
export function forget(shelf:Shelf,id:string):Shelf{
  const groups={...shelf.groups};delete groups[id];
  return {pins:shelf.pins.filter(p=>p!==id),groups};
}
