// Behaviour options (setting `prefsV1`). Looks live in styleSettings.ts.
// Defaults match how Gamemaster behaved before the option existed, unless noted. partyView, creatureSort, levelMusic,
// levelAmbience, timelineView, websTab and starterNote have no row in Settings: the tool's own buttons set them.
// An option that is taken out goes back to its default and is dropped from the campaign the next time one is saved.
import type {SessionLayout} from './editor/sessionLayout.ts';
import type {Settings} from './types';

export interface Prefs {
  startView:'last'|'home';
  spellcheck:boolean;
  autoPair:boolean;
  formatBar:boolean;
  openLocked:boolean;
  newNoteType:string;
  sessionLayout:SessionLayout;
  confirmDelete:boolean;
  reduceMotion:boolean;
  skipFallen:boolean;
  fadeSeconds:number;
  levelMusic:boolean;
  levelAmbience:boolean;
  oneBackground:boolean;
  /** How the Dashboard shows the players. */
  partyView:'cards'|'list';
  fightRows:'small'|'normal'|'large';
  fightBudget:boolean;
  creatureFollow:boolean;
  creatureSort:'name'|'cr';
  statText:number;
  statTabs:boolean;
  travelUnit:'mi'|'km';
  restChance:number;
  threadKinds:string[];
  shopVariation:number;
  timelineView:'chronicle'|'line'|'years'|'months'|'days';
  websTab:'all'|'relations'|'family'|'factions'|'hierarchy';
  boardSnap:boolean;
  /** Say so in a tool while it shows the free rules that come with the app. */
  starterNote:boolean;
  hotkeys:Record<string,string>;
}

export const prefDefaults:Prefs={
  startView:'last',sessionLayout:'page',
  spellcheck:false,autoPair:false,formatBar:true,openLocked:false,newNoteType:'',confirmDelete:true,reduceMotion:false,
  skipFallen:true,fadeSeconds:0.8,
  // As in the owner's Obsidian soundboard: music is levelled, ambience plays as recorded.
  levelMusic:true,levelAmbience:false,oneBackground:true,
  partyView:'cards',fightRows:'normal',fightBudget:true,creatureFollow:true,creatureSort:'name',statText:100,statTabs:true,
  travelUnit:'mi',restChance:50,
  threadKinds:['Thread','Promise','Loose end','Task','Objective','Event'],
  shopVariation:10,timelineView:'chronicle',websTab:'all',boardSnap:true,starterNote:true,
  hotkeys:{}
};

export const prefLimits={
  fadeSeconds:[0,5,0.2],
  statText:[80,150,5],restChance:[0,100,5],
  shopVariation:[0,50,5]
} as const;
export const prefChoices={
  startView:['last','home'],sessionLayout:['page','side','scene','fold'],partyView:['cards','list'],
  fightRows:['small','normal','large'],creatureSort:['name','cr'],travelUnit:['mi','km'],
  timelineView:['chronicle','line','years','months','days'],websTab:['all','relations','family','factions','hierarchy']
} as const;
/** Options where any number can be on. The defaults list them all, in the order they are shown. */
export const prefLists=['threadKinds'] as const;

/** Read saved options, ignoring anything unknown or out of range. */
export function readPrefs(settings:Settings):Prefs{
  const saved=settings.prefsV1&&typeof settings.prefsV1==='object'?settings.prefsV1 as Record<string,unknown>:{};
  const out:Prefs={...prefDefaults,hotkeys:{}};
  for(const key of prefLists)out[key]=[...prefDefaults[key]];
  for(const key of Object.keys(prefDefaults) as (keyof Prefs)[]){
    const value=saved[key];
    if(typeof prefDefaults[key]==='boolean'&&typeof value==='boolean')Object.assign(out,{[key]:value});
  }
  for(const [key,[min,max]] of Object.entries(prefLimits)){
    const n=saved[key];
    if(typeof n==='number'&&Number.isFinite(n))Object.assign(out,{[key]:Math.min(max,Math.max(min,n))});
  }
  for(const [key,allowed] of Object.entries(prefChoices)){
    if((allowed as readonly unknown[]).includes(saved[key]))Object.assign(out,{[key]:saved[key]});
  }
  for(const key of prefLists){
    const list=saved[key];
    if(Array.isArray(list))out[key]=prefDefaults[key].filter(v=>list.includes(v));
  }
  if(typeof saved.newNoteType==='string')out.newNoteType=saved.newNoteType;
  if(saved.hotkeys&&typeof saved.hotkeys==='object')
    for(const [id,combo] of Object.entries(saved.hotkeys))if(typeof combo==='string')out.hotkeys[id]=combo;
  return out;
}
