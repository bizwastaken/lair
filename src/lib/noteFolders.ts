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
  character:{
    NPCs:['NPC'],
    Allies:['Ally','Companion','Hireling'],
    Villains:['Villain','Henchman','Rival'],
    Rulers:['Ruler','Noble','Official'],
    Patrons:['Patron'],
    Merchants:['Merchant','Innkeeper','Artisan'],
    Guards:['Guard','Soldier'],
    Clergy:['Priest'],
    Scholars:['Scholar','Mage'],
    Underworld:['Criminal','Spy'],
    Travellers:['Guide','Sailor','Performer'],
    Gods:['Deity'],
  },
  item:{Equipment:['Weapon','Armor'],Treasures:['Artifact','Wondrous'],Supplies:['Potion','Consumable','Mundane'],Spells:['Spell']},
  faction:{Guilds:['Guild'],Orders:['Order'],Cults:['Cult'],Houses:['Noble House'],Families:['Family'],Tribes:['Tribe'],Crews:['Crew'],Governments:['Government'],
    Schools:['School'],Societies:['Society'],Churches:['Church'],Covens:['Coven'],Military:['Military'],Rebellions:['Rebellion']},
  quest:{Main:['Main'],Side:['Side'],Personal:['Personal']},
  creature:{Aberrations:['Aberration'],Beasts:['Beast'],Celestials:['Celestial'],Constructs:['Construct'],Dragons:['Dragon'],
    Elementals:['Elemental'],Fey:['Fey'],Fiends:['Fiend'],Giants:['Giant'],Humanoids:['Humanoid'],Monstrosities:['Monstrosity'],
    Oozes:['Ooze'],Plants:['Plant'],Spirits:['Spirit'],Undead:['Undead']},
  event:{Milestones:['Milestone','Quest','Coronation'],Battles:['Battle','War'],Festivals:['Festival'],Prophecies:['Prophecy'],Disasters:['Disaster'],Periods:['Era','Reign']},
  notepad:{Ideas:['Idea'],Clues:['Clue'],Rumours:['Rumour'],Reminders:['Reminder']},
};
const fallback:Record<string,string[]>={species:['Ancestry','Lineage','Culture']};

// Keep older archetypes on their original notes, but file them with other NPCs.
export const legacyRole = (s:string) => s==='Hero';
export const isPartyMember = (s:string) => s?.trim().toLowerCase()==='party member';
export const characterGroup = (s:string) => !s || legacyRole(s) ? 'NPC' : s;

/** The sidebar folder a kind of character is filed in. Kinds the DM added have their own. */
export function characterFolder(kind:string){
  const key=kind.trim().toLowerCase();
  return Object.entries(sections.character).find(([,kinds])=>kinds.some(k=>k.toLowerCase()===key))?.[0]??kind;
}

/** The Atlas folder a kind of place is created from. Kinds the DM added have their own. */
export function placeSection(kind:string){
  const key=kind.trim().toLowerCase();
  return Object.entries(sections.location).find(([,kinds])=>kinds.some(k=>k.toLowerCase()===key))?.[0]??kind;
}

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
  // Every note sits in the folder for its kind. What it belongs to is on its own page, not in this list.
  return list.map(f=>({...f,pages:pages.filter(p=>f.kinds.some(k=>k.toLowerCase()===(group(p.subtype)||'').toLowerCase()))}));
}

// Only offer actual destinations. Unsorted is for notes that predate a kind.
export function creationFolders(key:string,type:PageType,pages:PageSummary[]):Folder[]{
  return foldersFor(key,type,pages.filter(p=>p.type_id===type.id))
    .filter(f=>f.kinds.some(Boolean))
    .map(({label,kinds})=>({label,kinds}));
}

/** `help` is what a kind is for, so "rumours" finds Tavern. Matches by name come first. */
export function matchingKinds(folders:Folder[],query:string,help:(kind:string)=>string=()=>''){
  const term=query.trim().toLowerCase();
  const words=term.split(/\s+/);
  return folders.flatMap(({label,kinds})=>kinds.map(kind=>({label,kind})))
    .map(c=>{
      const has=(text:string)=>words.every(word=>text.toLowerCase().includes(word));
      const rank=c.kind.toLowerCase()===term?3:has(c.label+' '+c.kind)?2:has(c.label+' '+c.kind+' '+help(c.kind))?1:0;
      return {...c,rank};
    })
    .filter(c=>c.rank).sort((a,b)=>b.rank-a.rank)
    .map(({label,kind})=>({label,kind}));
}
