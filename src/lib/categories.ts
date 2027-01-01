// The categories in the notes sidebar: their names, icons, groups and order. Every note type is a
// category, and so is the Party (characters of the kind "Party member"). Names and icons live on the
// type; the setting `sidebarV1` holds the rest. Worlds without it look as they always have.
import type {PageType} from './types';
import {ENCYCLOPEDIA,listsGroup,type Kind} from './books.ts';
import {cardTypeIds,STARTER_TYPES} from './seed.ts';

export const PARTY='_party';
/** What the DM chose for one category. `hidden` unset leaves it to the kind of book. */
export interface CategoryLook {name?:string;one?:string;icon?:string;hidden?:boolean}
export interface SidebarLayout {groups:{id:string;name:string;cats:string[]}[];cats:Record<string,CategoryLook>}
export interface Category {
  /** The type's id, or PARTY. */
  id:string; type:PageType; party:boolean;
  /** The built-in type it stands for, whatever its name. A category the DM made has its own id here. */
  key:string; builtIn:boolean;
  name:string; one:string; icon:string; hidden?:boolean;
}
export interface CategoryGroup {id:string;name:string;cats:Category[]}

const FIRST={world:'World Encyclopedia',log:'Adventure Log'};
const LABELS:Record<string,string>={location:'Atlas',session:'Session Notes',creature:'Bestiary',notepad:'Saved notepads'};
/** The Atlas comes first in its group. */
const atlasFirst=(a:string,b:string)=>Number(b==='location')-Number(a==='location');
const LOG=['session','quest','note','party'];
/** Left out of the sidebar until a filter finds one. The Notepad has its own button. */
export const isNotepad=(type:PageType)=>type.id==='notepad';
const starter=(key:string)=>STARTER_TYPES.find(t=>t.id===key);
const text=(v:unknown)=>typeof v==='string'&&v.trim()?v.trim().slice(0,60):undefined;

/** Read the saved layout, dropping anything that isn't one. */
export function readLayout(raw:unknown):SidebarLayout{
  const saved=raw&&typeof raw==='object'?raw as Partial<SidebarLayout>:{};
  const seen=new Set<string>(),ids=new Set<string>();
  const groups=(Array.isArray(saved.groups)?saved.groups:[]).flatMap(g=>{
    if(!g||typeof g.id!=='string'||ids.has(g.id))return [];
    ids.add(g.id);
    const cats=(Array.isArray(g.cats)?g.cats:[]).filter(id=>typeof id==='string'&&!seen.has(id)&&!!seen.add(id));
    return [{id:g.id,name:text(g.name)??'Notes',cats}];
  });
  const cats:Record<string,CategoryLook>={};
  for(const [id,look] of Object.entries(saved.cats&&typeof saved.cats==='object'?saved.cats:{})){
    if(!look||typeof look!=='object')continue;
    const clean:CategoryLook={name:text(look.name),one:text(look.one),icon:text(look.icon)};
    if(typeof look.hidden==='boolean')clean.hidden=look.hidden;
    cats[id]=clean;
  }
  return {groups:groups.length?groups:[{id:'world',name:FIRST.world,cats:[]},{id:'log',name:FIRST.log,cats:[]}],cats};
}

/** Every category in its group. A type the layout doesn't know yet joins the group it would start in. */
export function sidebarGroups(types:PageType[],raw:unknown):CategoryGroup[]{
  const layout=readLayout(raw);
  const keys=new Map([...cardTypeIds(types)].map(([key,id])=>[id,key]));
  const all=new Map<string,Category>();
  for(const type of types){
    if(isNotepad(type))continue;
    const key=keys.get(type.id)??type.id,look=layout.cats[type.id]??{},base=starter(key);
    // Atlas, Bestiary and the like are only the names of types that still have their first one.
    const usual=LABELS[key]&&type.plural===base?.plural?LABELS[key]:type.plural||type.name;
    all.set(type.id,{id:type.id,type,party:false,key,builtIn:!!base,name:look.name??usual,one:type.name,
      icon:look.icon??(key==='location'&&type.icon===base?.icon?'globe':type.icon),hidden:look.hidden});
  }
  const people=[...all.values()].find(c=>c.key==='character');
  if(people&&!all.has('party')){
    const look=layout.cats[PARTY]??{};
    all.set(PARTY,{id:PARTY,type:people.type,party:true,key:'character',builtIn:true,
      name:look.name??'Party',one:look.one??'Party member',icon:look.icon??'users',hidden:look.hidden});
  }
  const groups=layout.groups.map(g=>({id:g.id,name:g.name,cats:g.cats.flatMap(id=>{
    const cat=all.get(id);
    all.delete(id);
    return cat??[];
  })}));
  for(const cat of [...all.values()].sort((a,b)=>atlasFirst(a.key,b.key))){
    const home=cat.party||LOG.includes(cat.key)?'log':'world';
    (groups.find(g=>g.id===home)??groups[home==='log'?groups.length-1:0]).cats.push(cat);
  }
  return groups;
}

/** What the DM chose, or, until they do, what this kind of book lists. */
export const isHidden=(cat:Category,kind:Kind,notes:number)=>cat.hidden??!(cat.party||listsGroup(kind,cat.key,notes));

// ----- changes. Each returns a whole new layout to save. -----

export function layoutOf(groups:CategoryGroup[],raw:unknown):SidebarLayout{
  return {groups:groups.map(g=>({id:g.id,name:g.name,cats:g.cats.map(c=>c.id)})),cats:readLayout(raw).cats};
}
export function withLook(layout:SidebarLayout,id:string,look:CategoryLook):SidebarLayout{
  return {...layout,cats:{...layout.cats,[id]:{...layout.cats[id],...look}}};
}
/** Show or hide everything in a group. */
export const hideGroup=(layout:SidebarLayout,group:CategoryGroup,hidden:boolean):SidebarLayout=>
  group.cats.reduce((l,c)=>withLook(l,c.id,{hidden}),layout);
/** Put a category into a group, before another one or at the end. */
export function placeCategory(layout:SidebarLayout,id:string,group:string,before?:string):SidebarLayout{
  if(id===before||!layout.groups.some(g=>g.id===group))return layout;
  return {...layout,groups:layout.groups.map(g=>{
    const cats=g.cats.filter(c=>c!==id);
    if(g.id===group){
      const at=before?cats.indexOf(before):-1;
      cats.splice(at<0?cats.length:at,0,id);
    }
    return {...g,cats};
  })};
}
/** One place up or down, into the next group when it is at the edge of its own. */
export function stepCategory(layout:SidebarLayout,id:string,by:1|-1):SidebarLayout{
  const at=layout.groups.findIndex(g=>g.cats.includes(id));
  if(at<0)return layout;
  const cats=layout.groups[at].cats,i=cats.indexOf(id),to=i+by;
  if(to>=0&&to<cats.length)return placeCategory(layout,by>0?cats[to]:id,layout.groups[at].id,by>0?id:cats[to]);
  const next=layout.groups[at+by];
  return next?placeCategory(layout,id,next.id,by>0?next.cats[0]:undefined):layout;
}
export function stepGroup(layout:SidebarLayout,id:string,by:1|-1):SidebarLayout{
  const groups=[...layout.groups],at=groups.findIndex(g=>g.id===id),to=at+by;
  if(at<0||to<0||to>=groups.length)return layout;
  [groups[at],groups[to]]=[groups[to],groups[at]];
  return {...layout,groups};
}
/** Its categories join the group above, or the one below the first. The last group stays. */
export function removeGroup(layout:SidebarLayout,id:string):SidebarLayout{
  const at=layout.groups.findIndex(g=>g.id===id);
  if(at<0||layout.groups.length<2)return layout;
  const heir=layout.groups[at?at-1:1].id,cats=layout.groups[at].cats;
  return {...layout,groups:layout.groups.filter(g=>g.id!==id).map(g=>g.id!==heir?g:{...g,cats:at?[...g.cats,...cats]:[...cats,...g.cats]})};
}

// ----- ready-made sets -----

export interface CategorySet {
  id:string;name:string;text:string;hide:string[];groups?:{world:string;log:string};
  /** Built-in key (or PARTY) to [name, one of them, icon]. */
  names?:Record<string,[string,string,string?]>;
}
const EXTRAS=['faction','event','lore','ecology','species'];
export const SETS:CategorySet[]=[
  {id:'everything',name:'Everything',text:'The full set, for a long campaign in a detailed world.',hide:[]},
  {id:'essentials',name:'Essentials',text:'What most tables use every week. The rest is hidden until you want it.',hide:EXTRAS},
  {id:'oneshot',name:'One-shot',text:'Enough to prepare and run a single evening.',hide:[...ENCYCLOPEDIA,'quest']},
  {id:'scifi',name:'Science fiction',text:'The same tools with names that suit ships and stars.',hide:['ecology'],groups:{world:'Database',log:'Mission Log'},
    names:{character:['Contacts','Contact'],location:['Star Map','Location','orbit'],item:['Gear','Gear','box'],creature:['Lifeforms','Lifeform'],
      quest:['Missions','Mission','flag'],session:['Session Logs','Session'],[PARTY]:['Crew','Crew member']}},
];
/** The set each kind of book starts with, which is what it has always listed. */
export const setFor=(kind:Kind)=>({campaign:'everything',adventure:'essentials',oneshot:'oneshot'})[kind];

/** The type found by name alone must keep that name, or the tools would lose it. */
export const nameFixed=(cat:Category)=>cat.builtIn&&!cat.party&&cat.type.id!==cat.key;

/** Built-in categories take the set's names, icons and places. The DM's own keep theirs, and no note changes. */
export function applySet(set:CategorySet,types:PageType[],raw:unknown):{layout:SidebarLayout;types:PageType[]}{
  const before=sidebarGroups(types,raw),cats:Record<string,CategoryLook>={...readLayout(raw).cats};
  const changed:PageType[]=[];
  const places=new Map<string,string>();
  for(const cat of before.flatMap(g=>g.cats))if(cat.builtIn){
    const key=cat.party?PARTY:cat.key,named=set.names?.[key];
    places.set(key,cat.id);
    cats[cat.id]={name:named?.[0],one:cat.party?named?.[1]:undefined,icon:named?.[2],hidden:set.hide.includes(key)};
    const base=starter(cat.key);
    if(cat.party||!base)continue;
    const next={...cat.type,plural:named?.[0]??base.plural,name:nameFixed(cat)?cat.type.name:named?.[1]??base.name,icon:named?.[2]??base.icon};
    if(next.plural!==cat.type.plural||next.name!==cat.type.name||next.icon!==cat.type.icon)changed.push(next);
  }
  const own=(id:string)=>before.find(g=>g.id===id)?.cats.filter(c=>!c.builtIn).map(c=>c.id)??[];
  const starts=(log:boolean)=>STARTER_TYPES.filter(t=>LOG.includes(t.id)===log).sort((a,b)=>atlasFirst(a.id,b.id)).flatMap(t=>places.get(t.id)??[]);
  const party=places.get(PARTY);
  return {types:changed,layout:{cats,groups:[
    {id:'world',name:set.groups?.world??FIRST.world,cats:[...starts(false),...own('world')]},
    {id:'log',name:set.groups?.log??FIRST.log,cats:[...starts(true),...(party?[party]:[]),...own('log')]},
    ...before.filter(g=>!['world','log'].includes(g.id)&&own(g.id).length).map(g=>({id:g.id,name:g.name,cats:own(g.id)})),
  ]}};
}
/** Whether the built-in categories look exactly as this set leaves them. */
export function wearsSet(set:CategorySet,types:PageType[],raw:unknown,kind:Kind,notes:(cat:Category)=>number):boolean{
  const sign=(types:PageType[],raw:unknown)=>JSON.stringify(sidebarGroups(types,raw).map(g=>[g.name,
    g.cats.filter(c=>c.builtIn).map(c=>[c.id,c.name,c.one,c.icon,isHidden(c,kind,notes(c))])]).filter(g=>g[1].length));
  const next=applySet(set,types,raw);
  return sign(types,raw)===sign(types.map(t=>next.types.find(n=>n.id===t.id)??t),next.layout);
}

/** What works with a built-in category, so the DM knows what hiding or renaming it touches. */
const USED:Record<string,string>={
  character:'Party, Initiative, relationships and Sidekick names use these notes.',
  location:'Place cards, map pins, Shops and Sidekick use these notes.',
  faction:'Map territories and the diplomacy web use these notes.',
  item:'Party belongings and Sidekick use these notes.',
  creature:'Describe creatures, their habitats and their place in this world. Link a statblock from the Library when needed.',
  event:'The calendar and timeline add new events here.',
  quest:'Threads lists these notes with your other threads and follows their status.',
  session:'The Dashboard, Threads and Sidekick use these notes.',
  [PARTY]:'The Dashboard, Initiative and currency splitting use these notes.',
};
export function aboutCategory(cat:Category){
  if(!cat.builtIn)return 'You made this category. Search, links, pins and templates work with it like any other.';
  const used=USED[cat.party?PARTY:cat.key];
  return used?used+' They keep working if you rename or hide it. It is built in, so it can be hidden but not removed.'
    :'No tool relies on this one. It is built in, so it can be hidden but not removed.';
}
/** Built-in types a world has lost, in the order they started. */
export function missingTypes(types:PageType[]):PageType[]{
  const ids=cardTypeIds(types);
  return STARTER_TYPES.filter(t=>!ids.has(t.id)).map((t,i)=>({...t,sort:Math.max(0,...types.map(t=>t.sort))+1+i,
    fields:t.fields.map(f=>f.ref?{...f,ref:ids.get(f.ref)??f.ref}:f)}));
}
