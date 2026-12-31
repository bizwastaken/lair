// Starter types for a new world. Fields and body templates follow the
// Obojima / TheBadDM Obsidian templates so prep works the same way in Lair.
// Subtypes are only suggestions; every type is editable in World settings.

import type { Field, PageType } from './types';

/** Party card stats, shown on Home for Party members. */
export const PARTY_FIELDS: PageType['fields'] = ([
  { key: 'player', label: 'Player', kind: 'text' },
  { key: 'ac', label: 'AC', kind: 'number' },
  { key: 'hp', label: 'HP', kind: 'number' },
  { key: 'hp_max', label: 'Max HP', kind: 'number' },
  { key: 'init', label: 'Initiative', kind: 'text' },
  { key: 'speed', label: 'Speed', kind: 'text' },
  { key: 'pp', label: 'Passive Perception', kind: 'number' },
  { key: 'pins', label: 'Passive Insight', kind: 'number' },
  { key: 'pinv', label: 'Passive Investigation', kind: 'number' },
] as PageType['fields']).map((f) => ({ ...f, subtypes: ['Party member'] }));

const t = (p: Omit<PageType, 'id' | 'sort'> & { id: string }, sort: number): PageType => ({ ...p, sort });

export const CREATURE_KINDS=['Aberration','Beast','Celestial','Construct','Dragon','Elemental','Fey','Fiend','Giant','Humanoid','Monstrosity','Ooze','Plant','Spirit','Undead'];
export function missingCreatureKinds(existing:string[]){
  const known=new Set(['beast','spirit','monstrosity','undead','humanoid',...existing.map(k=>k.trim().toLowerCase())]);
  return CREATURE_KINDS.filter(k=>!known.has(k.toLowerCase()));
}

const atlasExpansion=['World','Empire','Duchy','Continent','Province','Tower','Academy','Swamp','Desert','Lake','Sea','Pass','Portal','Crypt','Lair','Shrine','Demiplane'];
export const ATLAS_KINDS=['Settlement','Village','Port','Outpost','District','Shop','Tavern','Temple','Fortress','Ruins','Cave','Forest','Mountain','Island','River','Road','Plane',...atlasExpansion];

export function missingAtlasKinds(existing:string[],alreadyExpanded:boolean){
  const known=new Set(existing.map(k=>k.trim().toLowerCase()));
  return (alreadyExpanded?atlasExpansion:ATLAS_KINDS).filter(k=>!known.has(k.toLowerCase()));
}

export const CHARACTER_KINDS=['NPC','Ally','Companion','Hireling','Villain','Henchman','Rival','Ruler','Noble','Official','Patron',
  'Merchant','Innkeeper','Artisan','Guard','Soldier','Priest','Scholar','Mage','Criminal','Spy','Guide','Sailor','Performer','Deity'];
/** Kinds to add once to a campaign made when there were only three. */
export function missingCharacterKinds(existing:string[]){
  const known=new Set(existing.map(k=>k.trim().toLowerCase()));
  return CHARACTER_KINDS.filter(k=>!known.has(k.toLowerCase()));
}

const factionExpansion=['School','Society','Church','Coven','Military','Rebellion'];
export const FACTION_KINDS=['Guild','Order','Cult','Noble House','Tribe','Crew','Government','Family',...factionExpansion];
/** Only the newer kinds, so one the DM removed from the first set stays removed. */
export function missingFactionKinds(existing:string[]){
  const known=new Set(existing.map(k=>k.trim().toLowerCase()));
  return factionExpansion.filter(k=>!known.has(k.toLowerCase()));
}

export const SESSION_BODY = '';
const logBody = '## Log\n%%? What happened at the table? %%\n\n## Learned\n%%? Which clues changed the party’s plans? %%\n\n## Gained\n%%? What did the party gain or lose? %%\n\n## Next Time\n%%? Where will the next session begin? %%\n\n';
const previousSessionBody = '## Party Review\n\n- \n\n## Strong Start\n\n\n\n## Scenes\n\n### Major Scenes\n\n#### \n\n### Minor Scenes\n\n#### \n\n## Secrets and Clues\n\n- [ ] \n';

// Leave existing notes and custom templates untouched.
export function starterBody(type:PageType|undefined,session:boolean){
  const body=type?.body_template??'';
  return session && [previousSessionBody,logBody].some(old=>body.replaceAll('\r\n','\n').trimEnd()===old.trimEnd())?SESSION_BODY:body;
}

const KNOWN:Field={key:'known',label:'Party knows',kind:'checkbox'};
export const STARTER_TYPES: PageType[] = [
  t(
    {
      id: 'character',
      name: 'Character',
      plural: 'Characters',
      icon: 'user-round',
      color: '#c9a36b',
      subtypes: [...CHARACTER_KINDS, 'Party member'],
      fields: [
        { key: 'status', label: 'Status', kind: 'select', options: ['Alive', 'Dead', 'Missing', 'Unknown'] },
        { key: 'attitude', label: 'Attitude', kind: 'select', options: ['Friendly', 'Neutral', 'Hostile'] },
        { key: 'role', label: 'Role', kind: 'text' },
        { key: 'location', label: 'Where', kind: 'link', ref: 'location' },
        { key: 'faction', label: 'Faction', kind: 'link', ref: 'faction' },
        { key: 'ancestry', label: 'Ancestry', kind: 'text' },
        { key: 'pronouns', label: 'Pronouns', kind: 'text' },
        { key: 'age', label: 'Age', kind: 'text' },
        { key: 'languages', label: 'Languages', kind: 'list' },
        { key: 'aliases', label: 'Aliases', kind: 'list' },
        ...PARTY_FIELDS,
      ],
      body_template: '## At the Table\n\n- \n\n## Connections\n\n',
    },
    0,
  ),
  t(
    {
      id: 'location',
      name: 'Location',
      plural: 'Locations',
      icon: 'map-pin',
      color: '#7fae8a',
      subtypes: ['Kingdom', 'City', 'Hamlet', 'Dungeon', 'Landmark', 'Region', 'Town', ...ATLAS_KINDS],
      fields: [
        { key: 'region', label: 'Region', kind: 'link', ref: 'location' },
        { key: 'faction', label: 'Controlled by', kind: 'link', ref: 'faction' },
      ],
      body_template: '## At a Glance\n\n- \n\n## Points of Interest\n\n- \n\n## People\n\n- \n',
    },
    1,
  ),
  t(
    {
      id: 'faction',
      name: 'Faction',
      plural: 'Factions',
      icon: 'shield',
      color: '#b77b6d',
      subtypes: [...FACTION_KINDS],
      fields: [
        { key: 'leader', label: 'Leader', kind: 'link', ref: 'character' },
        { key: 'base', label: 'Base', kind: 'link', ref: 'location' },
        { key: 'attitude', label: 'Attitude', kind: 'select', options: ['Friendly', 'Neutral', 'Hostile'] },
      ],
      body_template: '## Goals\n\n- \n\n## Members\n\n- \n',
    },
    2,
  ),
  t(
    {
      id: 'quest',
      name: 'Thread',
      plural: 'Threads',
      icon: 'message-square',
      color: '#d8b75e',
      subtypes: ['Main', 'Side', 'Personal'],
      fields: [
        { key: 'status', label: 'Status', kind: 'select', options: ['Active', 'On hold', 'Done', 'Failed'] },
        { key: 'giver', label: 'Given by', kind: 'link', ref: 'character' },
        { ...KNOWN },
        { key: 'location', label: 'Where', kind: 'link', ref: 'location' },
      ],
      body_template: '## Goal\n\n\n\n## Leads\n\n- \n',
    },
    3,
  ),
  t(
    {
      id: 'session',
      name: 'Session',
      plural: 'Sessions',
      icon: 'calendar-days',
      color: '#8ea7c9',
      subtypes: [],
      fields: [
        { key: 'date', label: 'Date', kind: 'date' },
        { key: 'fc-date', label: 'In-world date', kind: 'gamedate' },
        { key: 'status', label: 'Status', kind: 'select', options: ['Planned', 'Played'] },
        { key: 'quests', label: 'Threads', kind: 'links', ref: 'quest' },
      ],
      body_template: SESSION_BODY,
    },
    4,
  ),
  t(
    {
      id: 'item',
      name: 'Item',
      plural: 'Items',
      icon: 'gem',
      color: '#a68fc9',
      subtypes: ['Weapon', 'Armor', 'Artifact', 'Potion', 'Spell', 'Wondrous', 'Consumable', 'Mundane'],
      fields: [
        { key: 'rarity', label: 'Rarity', kind: 'select', options: ['Common', 'Uncommon', 'Rare', 'Very rare', 'Legendary', 'Artifact'] },
        { key: 'attunement', label: 'Attunement', kind: 'select', options: ['No', 'Yes'] },
        { key: 'owner', label: 'Owner', kind: 'link', ref: 'character' },
      ],
      body_template: '## Description\n\n\n\n## Properties\n\n- \n',
    },
    5,
  ),
  t(
    {
      id: 'creature',
      name: 'Creature',
      plural: 'Creatures',
      icon: 'paw-print',
      color: '#c98f5e',
      subtypes: [...CREATURE_KINDS],
      fields: [
        { key: 'cr', label: 'CR', kind: 'text' },
        { key: 'habitat', label: 'Habitat', kind: 'link', ref: 'location' },
      ],
      body_template: '## Appearance\n\n\n\n## Behaviour\n\n\n',
    },
    6,
  ),
  t(
    {
      id: 'event',
      name: 'Event',
      plural: 'Events',
      icon: 'hourglass',
      color: '#c97f9a',
      subtypes: ['Milestone', 'Battle', 'Festival', 'Prophecy', 'Coronation', 'Disaster', 'Discovery', 'Era', 'Reign', 'War'],
      fields: [
        { key: 'fc-date', label: 'In-world date', kind: 'gamedate' },
        { key: 'fc-end', label: 'Ends (for periods)', kind: 'gamedate' },
        { key: 'location', label: 'Where', kind: 'link', ref: 'location' },
      ],
      body_template: '## What Happened\n\n\n',
    },
    7,
  ),
  t(
    {
      id: 'lore',
      name: 'Lore',
      plural: 'Lore',
      icon: 'book-open',
      color: '#9fb0a0',
      subtypes: ['History', 'Religion', 'Magic', 'Culture', 'Literature', 'Government', 'Legend'],
      fields: [],
      body_template: '',
    },
    8,
  ),
  t({
    id: 'ecology', name: 'Ecology', plural: 'Ecology', icon: 'leaf', color: '#7fae8a',
    subtypes: ['Flora','Fauna'],
    fields: [
      { key:'biome', label:'Environment', kind:'text' },
      { key:'species', label:'Species', kind:'link', ref:'species' },
    ],
    body_template: '## Identification\n\n## Habitat\n\n## Interactions\n\n',
  },9),
  t({
    id: 'species', name: 'Species', plural: 'Species', icon: 'dna', color: '#a68fc9',
    subtypes: [],
    fields: [
      { key:'homeland', label:'Homelands', kind:'links', ref:'location' },
      { key:'languages', label:'Languages', kind:'list' },
      { key:'members', label:'Known members', kind:'links', ref:'character' },
    ],
    body_template: '## Traits\n\n## Communities\n\n## Origins\n\n',
  },10),
];

// The first set of choices in each Create group is also the set offered to older campaigns.
export const QUICK_TYPES:Record<string,string[]>={
  character:['NPC','Merchant','Patron'], ecology:['Flora','Fauna'],
  event:['Milestone','Battle','Festival','Prophecy','Coronation'],
  faction:['Guild','Order','Cult','Noble House','Tribe'],
  item:['Weapon','Armor','Artifact','Potion','Spell'],
  location:['Kingdom','City','Hamlet','Dungeon','Landmark','Region','Town'],
  lore:[],species:[],
};

export function cardTypeIds(types:PageType[]){
  const ids=new Map<string,string>();
  for(const base of STARTER_TYPES){
    const saved=types.find(t=>t.id===base.id)??types.find(t=>t.name.trim().toLowerCase()===base.name.toLowerCase())
      ??(base.id==='quest'?types.find(t=>t.name.trim().toLowerCase()==='quest'):undefined);
    if(saved)ids.set(base.id,saved.id);
  }
  return ids;
}

/** Quests became threads. Notes keep their type id and property keys, so only the names on them change.
 *  Anything the DM renamed stays as it is. `eventKinds` are the kinds of event the campaign has notes for. */
export function questsToThreads(types:PageType[],eventKinds:string[]):PageType[]{
  const ids=cardTypeIds(types),quest=ids.get('quest'),event=ids.get('event');
  return types.flatMap(t=>{
    const next={...t,fields:t.fields.map(f=>f.ref===(quest??'quest')&&f.label==='Quests'?{...f,label:'Threads'}:f)};
    if(t.id===quest){
      if(t.name==='Quest')next.name='Thread';
      if(t.plural==='Quests')next.plural='Threads';
      if(t.icon==='scroll-text')next.icon='message-square';
      if(!t.fields.some(f=>f.key==='known'))next.fields=[...next.fields,{...KNOWN}];
    }
    if(t.id===event&&!eventKinds.includes('Quest')&&!t.subtypes.includes('Milestone'))next.subtypes=t.subtypes.map(s=>s==='Quest'?'Milestone':s);
    return JSON.stringify(next)===JSON.stringify(t)?[]:[next];
  });
}

// Only run on first opening an older campaign. Preserve custom names, ordering,
// field definitions and original page IDs. Never re-add a later user deletion.
export function cardTypeAdditions(types:PageType[]):PageType[] {
  const updates:PageType[]=[];
  const ids=cardTypeIds(types);
  let last=Math.max(-1,...types.map(t=>t.sort));
  const key=(v:string)=>v.trim().toLowerCase();
  for(const base of STARTER_TYPES){
    if(!QUICK_TYPES[base.id])continue;
    const saved=types.find(t=>t.id===ids.get(base.id));
    if(!saved){
      updates.push({...base,sort:++last,fields:base.fields.map(f=>f.ref?{...f,ref:ids.get(f.ref)??f.ref}:f)});
      continue;
    }
    const existing=new Set(saved.subtypes.map(key));
    const add=QUICK_TYPES[base.id].filter(s=>!existing.has(key(s)));
    if(add.length)updates.push({...saved,subtypes:[...saved.subtypes,...add]});
  }
  return updates;
}
