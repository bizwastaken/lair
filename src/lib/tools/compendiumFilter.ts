// Finding things in the compendium by what they are, not only by name.
import type {Entry} from './compendium.svelte';
import {cap,sourceName,words} from './referenceFormat.ts';

export const RATINGS=['0','1/8','1/4','1/2',...Array.from({length:30},(_,i)=>String(i+1))];
const fractions:Record<string,string>={'0.125':'1/8','0.25':'1/4','0.5':'1/2'};
export function crOf(e:Entry):string{
  const cr=e.data.cr;
  if(cr==null)return '';
  const text=String(typeof cr==='object'?cr.cr??'':cr);
  return fractions[text]??text;
}
const rank=(e:Entry)=>RATINGS.indexOf(crOf(e));

const list=(v:unknown):unknown[]=>v==null||v===''?[]:Array.isArray(v)?v:[v];
/** A few stat blocks may be one of several types, such as celestial or fiend. */
export function typesOf(e:Entry):string[]{
  const t=e.data.type?.type??e.data.type;
  return list(t?.choose??t).filter((x):x is string=>typeof x==='string').map(x=>x.toLowerCase());
}
const placesOf=(e:Entry)=>list(e.data.environment).map(x=>String(x).replace(/^planar, /,'').toLowerCase()).filter(x=>x!=='any');
// Imported packs list subclasses beside classes; only the plain class names are useful here.
export const classesOf=(e:Entry)=>list(e.data.classes).map(String).filter(c=>/^[a-z]+$/i.test(c)).map(c=>c.toLowerCase());
/** Wayfarer catalogues many enchanted weapons as items. */
export const isWeapon=(kind:string,type:unknown)=>kind==='weapon'||(kind==='item'&&words(type).toLowerCase()==='weapon');

export const isGear=(kind:string)=>kind==='weapon'||kind==='item'||kind==='armor';

export function includeEntry(kind:string,data?:Entry['data'] | null){
  return isGear(kind) || kind==='spell' || !/obojima|yatamon/i.test(data?.source??'');
}

const itemKind=(e:Entry)=>{
  if(e.kind!=='item')return e.kind;
  const t=words(e.data.type).toLowerCase();
  if(['weapon','armor','potion','ring','scroll','wand','staff','rod','wondrous item','shield','ammunition','instrument'].includes(t))return t==='shield'?'armor':t;
  return e.data.rarity&&e.data.rarity!=='none'?'other magic item':'everyday gear';
};
const RARITIES=['common','uncommon','rare','very rare','legendary','artifact'];

/** Book choice that lists the same creature once for each book it is in. */
export const EVERY='*';
export type Picks=Record<string,string>;
export interface Facet {key:string;label:string;options:[string,string][]}
const readers:Record<string,Record<string,(e:Entry)=>string[]>>={
  Creatures:{type:typesOf,place:placesOf},
  Spells:{level:e=>[String(e.data.level??'')],class:classesOf,school:e=>[words(e.data.school).toLowerCase()]},
  Items:{kind:e=>[itemKind(e)],rarity:e=>[words(e.data.rarity).toLowerCase()].filter(r=>RARITIES.includes(r))},
  Conditions:{}
};
const labels:Record<string,string>={type:'Any type',place:'Any place',level:'Any level',class:'Any class',school:'Any school',kind:'Any kind',rarity:'Any rarity',book:'Newest version'};
const bookOf=(e:Entry)=>[sourceName(e)];
const named=(key:string,v:string)=>key==='level'?(v==='0'?'Cantrip':'Level '+v):key==='book'?v:cap(v);

/** The lists to choose from, holding only values that occur in this compendium. */
export function facets(kind:string,entries:Entry[]):Facet[]{
  return Object.entries({...readers[kind],book:bookOf}).map(([key,read])=>{
    const values=[...new Set(entries.flatMap(read))].filter(Boolean);
    if(key==='rarity')values.sort((a,b)=>RARITIES.indexOf(a)-RARITIES.indexOf(b));
    else values.sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
    const options=values.map(v=>[v,named(key,v)] as [string,string]);
    if(key==='book'&&values.length>1)options.unshift([EVERY,'Every version']);
    return {key,label:labels[key],options};
  }).filter(f=>f.options.length>1);
}

/** Books repeat each other. Keep one entry per name: 2024 first, then the full book over its free extract. */
export function newest(entries:Entry[]):Entry[]{
  const worth=(e:Entry)=>(e.data.edition==='2024'?2:0)+(e.source.startsWith('SRD')?0:1);
  const best=new Map<string,Entry>();
  for(const e of entries){
    // The DM's own creatures always show, even beside the one they were copied from.
    const key=e.source==='Custom'?'custom '+e.slug:e.kind+' '+e.name.toLowerCase();
    const held=best.get(key);
    if(!held||worth(e)>worth(held))best.set(key,e);
  }
  return [...best.values()];
}

/** Everything about an entry that can be typed into the search box. */
function about(e:Entry){
  const d=e.data;
  return (e.kind==='monster'?[...typesOf(e),...list(d.type?.tags).map(words),words(d.subtype),...placesOf(e),crOf(e)&&'cr '+crOf(e)]
    :e.kind==='spell'?[words(d.school),...classesOf(e),d.level?'level '+d.level:'cantrip',d.ritual?'ritual':'',d.concentration?'concentration':'']
    :[itemKind(e),sourceName(e),e.source,words(d.type),words(d.category).replace(/-/g,' '),words(d.rarity)]).join(' ').toLowerCase();
}

export function find(kind:string,entries:Entry[],query:string,picks:Picks={},sort:'name'|'cr'='name'):Entry[]{
  // "cr 3" and "level 3" belong together, so that 3 isn't looked for elsewhere.
  const text=query.trim().toLowerCase().replace(/\b(cr|level)\s*(\d+(?:\/\d)?)\b/g,'$1_$2');
  const words=text.split(/\s+/).filter(Boolean);
  const read=Object.entries({...readers[kind],book:bookOf});
  const low=RATINGS.indexOf(picks.low??''),high=RATINGS.indexOf(picks.high??'');
  const hits:{e:Entry;score:number}[]=[];
  for(const e of picks.book?entries:newest(entries)){
    if(low>=0&&rank(e)<low||high>=0&&(rank(e)<0||rank(e)>high))continue;
    if(!read.every(([key,values])=>!picks[key]||picks[key]===EVERY||values(e).includes(picks[key])))continue;
    const name=e.name.toLowerCase();
    if(words.length){
      const other=' '+about(e).replace(/\b(cr|level) (\S+)/g,'$1_$2')+' ';
      if(!words.every(w=>/^(cr|level)_/.test(w)?other.includes(' '+w+' '):name.includes(w)||other.includes(w)))continue;
    }
    const whole=query.trim().toLowerCase();
    // Exact, then starts with, then in the name, then matched by what it is. 2024 books first.
    const place=!whole?0:name===whole?0:name.startsWith(whole)?1:name.includes(whole)?2:3;
    hits.push({e,score:place*2+Number(!!whole&&e.data.edition!=='2024')});
  }
  return hits.sort((a,b)=>(sort==='cr'?rank(a.e)-rank(b.e):a.score-b.score)||a.e.name.localeCompare(b.e.name)).map(h=>h.e);
}
