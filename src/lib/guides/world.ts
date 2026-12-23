// What counts as knowledge of the world. The wiki is about places, peoples, factions, gods
// and history. Rooms, dungeons, quests and the notes that run a session are not part of it.
import type {PageSummary,PageType} from '../types';
import {cardTypeIds} from '../seed.ts';
import {isPartyMember} from '../noteFolders.ts';

type Note=Pick<PageSummary,'id'|'type_id'|'subtype'|'parent_id'>;
/** The starter kind behind each note type, so campaigns with their own type ids work too. */
export const typeKeys=(types:PageType[])=>new Map([...cardTypeIds(types)].map(([key,id])=>[id,key]));

const TABLE=new Set(['quest','session','notepad','encounter','shop','table','template','scene']);
/** Places made of rooms. */
const DELVE=new Set(['dungeon','crypt','lair','room','chamber']);
/** Places whose notes inside are rooms rather than places in the world. */
const INDOORS=new Set([...DELVE,'tavern','shop','temple','fortress','tower','academy','cave','ruins','building','house','inn']);
const low=(s:string)=>s.trim().toLowerCase();

export function ofTheWorld(note:Note,keys:Map<string,string>,byId:ReadonlyMap<string,Note>):boolean{
  const key=keys.get(note.type_id)??low(note.type_id);
  if(TABLE.has(key)||isPartyMember(note.subtype))return false;
  if(key!=='location')return true;
  if(DELVE.has(low(note.subtype)))return false;
  const seen=new Set([note.id]);
  for(let up=note.parent_id&&byId.get(note.parent_id);up&&!seen.has(up.id);up=up.parent_id&&byId.get(up.parent_id)){
    if((keys.get(up.type_id)??low(up.type_id))==='location'&&INDOORS.has(low(up.subtype)))return false;
    seen.add(up.id);
  }
  return true;
}

/** Details that keep track of the game instead of describing the world. */
const TRACKING=new Set(['status','attitude','disposition','date','created','modified','updated','played','giver','quests','owner','attunement','members','cr','xp',
  'player','played_by','ac','hp','hp_max','init','initiative','speed','pp','pins','pinv','tags','tag','id','uid','aliases','publish','source','page']);
const word=(s:string)=>low(s).replace(/[^a-z0-9]+/g,'_');
export const describes=(f:{key:string;label:string})=>!TRACKING.has(word(f.key))&&!TRACKING.has(word(f.label));

/** Headings that prepare a scene, along with everything under them. */
const PREP=/^(rooms?|chambers?|room \S+|encounters?|random encounters?|traps?|hazards?|treasures?|loot|rewards?|secrets?( and clues)?|clues?|hooks?|plot hooks?|adventure hooks?|scenes?|at the table|dm notes?|gm notes?|statblocks?|stat blocks?|tactics)$/i;
export const isPrep=(heading:string)=>PREP.test(heading.trim());

/** Chapters go from the land and its peoples to its past, then to single things in it. */
const ORDER=['location','species','faction','gods','event','lore','ecology','creature','character','item'];
export const chapterAt=(key:string)=>{const i=ORDER.indexOf(key);return i<0?ORDER.length:i};
/** Gods have a chapter of their own, whichever kind of note they were written as. */
export const chapterKey=(key:string,subtype:string)=>/^(deity|god|goddess|gods|pantheon)$/i.test(subtype.trim())?'gods':key;

const SCALE=[['world','plane','demiplane'],['continent','empire'],['kingdom','duchy'],['region','province'],['city'],['town','port','settlement'],['village','hamlet','outpost'],['district']];
const size=(kind:string)=>{const i=SCALE.findIndex(s=>s.includes(low(kind)));return i<0?SCALE.length:i};
const when=(date='')=>{const m=/^(-?\d+)-(\d+)-(\d+)/.exec(date.trim());return m?+m[1]*10000+ +m[2]*100+ +m[3]:Infinity};
const az=new Intl.Collator(undefined,{numeric:true});
/** Places from large to small, history in the order it happened, everything else by name. */
export function inOrder(key:string,a:{title:string;subtype:string;date?:string},b:{title:string;subtype:string;date?:string}){
  const by=key==='location'?size(a.subtype)-size(b.subtype):key==='event'?when(a.date)-when(b.date):0;
  return (Number.isFinite(by)?by:when(a.date)===when(b.date)?0:by)||az.compare(a.title,b.title);
}
