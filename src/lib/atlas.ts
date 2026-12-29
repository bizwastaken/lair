import type {PageSummary} from './types';
import {placeSection} from './noteFolders.ts';

/** The Atlas in the sidebar, laid out by what a place is and then by where it is:
 *  Settlements by region, and everything inside a town under that region and town. */
export interface AtlasFolder {
  label:string;
  path:string;
  /** The region or town the folder is named after. */
  page?:PageSummary;
  folders:AtlasFolder[];
  pages:PageSummary[];
  /** Every place in it and in the folders inside it. */
  count:number;
}
export const GEOGRAPHIC='Geographic',PLANES='Planes',POINTS='Points of Interest',SETTLEMENTS='Settlements',WORLDS='Worlds',LOOSE='Miscellaneous';

const order=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
const land=['Regions','Realms'],nature=['Wilderness','Waters'];

export function atlasFolders(places:PageSummary[]):AtlasFolder[]{
  const byId=new Map(places.map(p=>[p.id,p]));
  /** What a place is inside, outermost first. The world holds everything, so it gets no folder. */
  const around=(place:PageSummary)=>{
    const chain:PageSummary[]=[],seen=new Set([place.id]);
    let up=byId.get(place.parent_id??'');
    while(up&&!seen.has(up.id)&&placeSection(up.subtype)!==WORLDS){
      seen.add(up.id);
      chain.unshift(up);
      up=byId.get(up.parent_id??'');
    }
    return chain;
  };
  const folder=(label:string,path:string,page?:PageSummary):AtlasFolder=>({label,path,page,folders:[],pages:[],count:0});
  const top=new Map<string,AtlasFolder>();
  for(const place of places){
    const section=placeSection(place.subtype);
    const inside=around(place);
    const name=section===WORLDS||section===PLANES?section
      :land.includes(section)||nature.includes(section)&&!inside.length?GEOGRAPHIC
      // A village that is part of a bigger settlement is somewhere to visit there.
      :section===SETTLEMENTS&&!inside.some(p=>placeSection(p.subtype)===SETTLEMENTS)?SETTLEMENTS:POINTS;
    if(!top.has(name))top.set(name,folder(name,name));
    let at=top.get(name)!;
    at.count++;
    if(name===SETTLEMENTS||name===POINTS)for(const page of inside){
      const path=at.path+'/'+page.id;
      let next=at.folders.find(f=>f.path===path);
      if(!next)at.folders.push(next=folder(page.title,path,page));
      next.count++;
      at=next;
    }
    at.pages.push(place);
  }
  const sort=(list:AtlasFolder[])=>{
    list.sort((a,b)=>order.compare(a.label,b.label));
    for(const f of list){sort(f.folders);f.pages.sort((a,b)=>order.compare(a.title,b.title))}
    return list;
  };
  const list=sort([...top.values()]);
  // Places that are not inside anything get a folder too, once there are others to sit beside.
  for(const f of list)if(f.folders.length&&f.pages.length){
    f.folders.push({...folder(LOOSE,f.path+'/'),pages:f.pages,count:f.pages.length});
    f.pages=[];
  }
  return list;
}

/** The folders to open, outermost first, to reach a place. */
export function atlasPath(folders:AtlasFolder[],id:string):string[]{
  for(const f of folders){
    if(f.pages.some(p=>p.id===id))return [f.path];
    const inside=atlasPath(f.folders,id);
    if(inside.length)return [f.path,...inside];
  }
  return [];
}

/** Whether a kind of place, by its creation folder, can be added in one of the folders above. */
export function belongsIn(top:string,section:string,inside:boolean){
  if(top===GEOGRAPHIC)return land.includes(section)||nature.includes(section);
  if(top===POINTS)return ![...land,SETTLEMENTS,PLANES,WORLDS].includes(section)&&(inside||!nature.includes(section));
  return section===top;
}
