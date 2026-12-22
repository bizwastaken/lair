import type {PageSummary,PageType} from './types';

type Folder={label:string;kinds:string[]};
const sections:Record<string,Record<string,string[]>>={
  location:{
    Settlements:['Settlement','City','Town','Hamlet','Village','Port','Outpost'],
    Realms:['Kingdom','Empire','Duchy'],
    Regions:['Region','Continent','Province'],
    Districts:['District'],
    Buildings:['Tavern','Shop','Temple','Fortress','Tower','Academy'],
    Wilderness:['Forest','Mountain','Island','Swamp','Desert'],
    Waters:['River','Lake','Sea'],
    Routes:['Road','Pass','Portal'],
    Dungeons:['Dungeon','Cave','Crypt','Lair'],
    Ruins:['Ruins'],
    Landmarks:['Landmark','Shrine'],
    Planes:['Plane','Demiplane'],
    Worlds:['World'],
  },
  character:{NPCs:['NPC'],Merchants:['Merchant'],Patrons:['Patron']},
  item:{Equipment:['Weapon','Armor'],Treasures:['Artifact','Wondrous'],Supplies:['Potion','Consumable','Mundane'],Spells:['Spell']},
  faction:{Guilds:['Guild'],Orders:['Order'],Cults:['Cult'],Houses:['Noble House'],Families:['Family'],Tribes:['Tribe'],Crews:['Crew'],Governments:['Government']},
  quest:{Main:['Main'],Side:['Side'],Personal:['Personal']},
  creature:{Beasts:['Beast'],Spirits:['Spirit'],Monstrosities:['Monstrosity'],Undead:['Undead'],Humanoids:['Humanoid']},
  event:{Milestones:['Quest','Coronation'],Battles:['Battle','War'],Festivals:['Festival'],Prophecies:['Prophecy'],Disasters:['Disaster'],Periods:['Era','Reign']},
  notepad:{Ideas:['Idea'],Clues:['Clue'],Rumours:['Rumour'],Reminders:['Reminder']},
};
const fallback:Record<string,string[]>={species:['Ancestry','Lineage','Culture']};

// Keep older archetypes on their original notes, but file them with other NPCs.
export const legacyRole = (s:string) => ['Hero','Villain','Mage'].includes(s);
export const isPartyMember = (s:string) => s?.trim().toLowerCase()==='party member';
export const characterGroup = (s:string) => !s || legacyRole(s) ? 'NPC' : s;

export const sessionCategory=(s:string)=>/^(preparation|prep|recap|interlude)$/i.test(s.trim());

export function noteKinds(type:PageType,key=type.id){
  if(key==='session')return type.subtypes.filter(s=>!sessionCategory(s));
  if(key==='character')return type.subtypes.filter(s=>!legacyRole(s));
  return type.subtypes.length?type.subtypes:fallback[key]??[];
}
export function foldersFor(key:string,type:PageType,pages:PageSummary[],party=false){
  if(key==='session')return [];
  const group=(s:string)=>key==='character'&&!party?characterGroup(s):s;
  const options=party?['Party member']:[...noteKinds(type,key),...pages.map(p=>group(p.subtype))];
  const remaining=new Map<string,string>();
  for(const s of options)if(s&&(!party&&key==='character'?!isPartyMember(s):true))remaining.set(s.toLowerCase(),s);
  const list:Folder[]=[];
  for(const [label,values] of Object.entries(party?{Members:['Party member']}:sections[key]??{})){
    const kinds=values.flatMap(v=>remaining.get(v.toLowerCase())??[]);
    for(const v of values)remaining.delete(v.toLowerCase());
    if(kinds.length)list.push({label,kinds});
  }
  for(const kind of remaining.values())list.push({label:kind,kinds:[kind]});
  if(!list.length)list.push({label:'General',kinds:['']});
  else if(pages.some(p=>!group(p.subtype)))list.push({label:'Unsorted',kinds:['']});
  const ids=new Set(pages.map(p=>p.id));
  const roots=pages.filter(p=>!p.parent_id||!ids.has(p.parent_id));
  return list.map(f=>({...f,pages:roots.filter(p=>f.kinds.some(k=>k.toLowerCase()===(group(p.subtype)||'').toLowerCase()))}));
}

// Only offer actual destinations. Unsorted is for notes that predate a kind.
export function creationFolders(key:string,type:PageType,pages:PageSummary[]):Folder[]{
  return foldersFor(key,type,pages.filter(p=>p.type_id===type.id))
    .filter(f=>f.kinds.some(Boolean))
    .map(({label,kinds})=>({label,kinds}));
}

export function matchingKinds(folders:Folder[],query:string){
  const term=query.trim().toLowerCase();
  const words=term.split(/\s+/);
  return folders.flatMap(({label,kinds})=>kinds.map(kind=>({label,kind})))
    .filter(({label,kind})=>words.every(word=>(label+' '+kind).toLowerCase().includes(word)))
    .sort((a,b)=>Number(b.kind.toLowerCase()===term)-Number(a.kind.toLowerCase()===term));
}
