// Behaviour options (setting `prefsV1`). Looks live in styleSettings.ts.
// Defaults match how Gamemaster behaved before the option existed, unless noted.
import type {Settings} from './types';
import {readButtons,usualButtons,type TimerButton} from './timer.ts';
import type {TimerSound} from './timerSound';

export interface Prefs {
  startView:'last'|'home';
  toastSeconds:number;
  spellcheck:boolean;
  lineNumbers:boolean;
  autoPair:boolean;
  formatBar:boolean;
  openLocked:boolean;
  linkTarget:'here'|'beside';
  newNoteType:string;
  confirmDelete:boolean;
  unlinked:boolean;
  settingsWindow:boolean;
  navButtons:boolean;
  sidekickButton:boolean;
  showPinned:boolean;
  showAssets:boolean;
  showLibrary:boolean;
  showCounts:boolean;
  shortcutHints:boolean;
  reduceMotion:boolean;
  previewDelay:number;
  diceLog:number;
  skipFallen:boolean;
  fadeSeconds:number;
  levelMusic:boolean;
  levelAmbience:boolean;
  soundTarget:number;
  soundEven:boolean;
  oneBackground:boolean;
  soundParts:string[];
  /** How the Dashboard shows the players. */
  partyView:'cards'|'list';
  travelPace:'Slow'|'Normal'|'Fast';
  fightRows:'small'|'normal'|'large';
  fightBudget:boolean;
  bloodied:boolean;
  creatureFollow:boolean;
  creatureSort:'name'|'cr';
  statText:number;
  statTabs:boolean;
  diceSet:string[];
  diceEdge:boolean;
  diceWorking:boolean;
  diceNaturals:boolean;
  travelHours:number;
  travelUnit:'mi'|'km';
  travelParts:string[];
  restChance:number;
  timerButtons:TimerButton[];
  /** Seconds the − and + buttons change it by. */
  timerStep:string;
  timerBar:boolean;
  /** Seconds left when the time changes colour. 0 is never. */
  timerWarn:number;
  timerEnd:'stop'|'over'|'repeat';
  timerSound:TimerSound;
  timerVolume:number;
  timerMessage:boolean;
  purseSplit:boolean;
  purseAsk:boolean;
  threadKinds:string[];
  threadRows:number;
  encounterRows:number;
  encounterSort:'name'|'cr';
  encounterParty:boolean;
  shopTrade:string;
  shopLines:number;
  shopPercent:number;
  shopVariation:number;
  templatesMine:boolean;
  timelineView:'chronicle'|'line'|'years'|'months'|'days';
  websTab:'all'|'relations'|'family'|'factions'|'hierarchy';
  webNames:number;
  boardSnap:boolean;
  boardGrid:number;
  /** Say so in a tool while it shows the free rules that come with the app. */
  starterNote:boolean;
  compendiumOpen:string;
  listRows:number;
  rulesOpen:'All'|'Rules'|'Conditions'|'Spells';
  rulesText:boolean;
  tablesOpen:'All'|'Pinned'|'Edited'|'Campaign';
  previewImage:boolean;
  previewText:boolean;
  previewFacts:number;
  historyTab:'Recently edited'|'Visited'|'Recovery';
  hotkeys:Record<string,string>;
}

export const prefDefaults:Prefs={
  startView:'last',toastSeconds:3,
  spellcheck:false,lineNumbers:false,autoPair:false,formatBar:true,openLocked:false,
  linkTarget:'here',newNoteType:'',confirmDelete:true,unlinked:true,
  settingsWindow:false,navButtons:true,sidekickButton:true,showPinned:true,showAssets:true,showLibrary:true,
  showCounts:true,shortcutHints:true,reduceMotion:false,
  previewDelay:400,diceLog:30,skipFallen:true,fadeSeconds:0.8,
  // As in the owner's Obsidian soundboard: music is levelled, ambience plays as recorded.
  levelMusic:true,levelAmbience:false,soundTarget:-18,soundEven:false,oneBackground:true,soundParts:['loop','volume','length'],
  partyView:'cards',travelPace:'Normal',
  fightRows:'normal',fightBudget:true,bloodied:true,creatureFollow:true,creatureSort:'name',statText:100,statTabs:true,
  diceSet:['4','6','8','10','12','20','100'],diceEdge:true,diceWorking:true,diceNaturals:false,
  travelHours:8,travelUnit:'mi',travelParts:['weather','rest','map','calendar'],restChance:50,
  timerButtons:usualButtons,timerStep:'60',timerBar:false,timerWarn:0,timerEnd:'stop',timerSound:'off',timerVolume:70,timerMessage:true,
  purseSplit:true,purseAsk:false,
  threadKinds:['Thread','Quest','Promise','Loose end','Task','Objective','Event'],threadRows:6,
  encounterRows:40,encounterSort:'name',encounterParty:true,
  shopTrade:'General goods',shopLines:8,shopPercent:100,shopVariation:10,
  templatesMine:false,
  timelineView:'chronicle',websTab:'all',webNames:12,boardSnap:true,boardGrid:20,
  starterNote:true,compendiumOpen:'Creatures',listRows:40,rulesOpen:'All',rulesText:true,tablesOpen:'All',
  previewImage:true,previewText:true,previewFacts:3,historyTab:'Recently edited',
  hotkeys:{}
};

export const prefLimits={
  toastSeconds:[2,10,1],previewDelay:[100,1500,100],diceLog:[10,100,10],fadeSeconds:[0,5,0.2],soundTarget:[-26,-12,1],
  statText:[80,150,5],travelHours:[4,16,1],restChance:[0,100,5],timerWarn:[0,60,5],timerVolume:[10,100,10],threadRows:[3,30,1],encounterRows:[10,100,10],
  shopLines:[1,30,1],shopPercent:[50,200,5],shopVariation:[0,50,5],webNames:[9,20,1],boardGrid:[5,50,5],listRows:[20,200,20],previewFacts:[0,8,1]
} as const;
export const prefChoices={
  startView:['last','home'],linkTarget:['here','beside'],partyView:['cards','list'],travelPace:['Slow','Normal','Fast'],
  fightRows:['small','normal','large'],creatureSort:['name','cr'],travelUnit:['mi','km'],encounterSort:['name','cr'],
  timerStep:['10','30','60','300'],timerEnd:['stop','over','repeat'],timerSound:['off','chime','bell','drum','horn'],
  shopTrade:['General goods','Armoury','Herbalist','Supplies','Outfitter','Curios'],
  timelineView:['chronicle','line','years','months','days'],websTab:['all','relations','family','factions','hierarchy'],
  compendiumOpen:['Creatures','Items','Spells','Conditions'],rulesOpen:['All','Rules','Conditions','Spells'],
  tablesOpen:['All','Pinned','Edited','Campaign'],historyTab:['Recently edited','Visited','Recovery']
} as const;
/** Options where any number can be on. The defaults list them all, in the order they are shown. */
export const prefLists=['diceSet','soundParts','travelParts','threadKinds'] as const;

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
  out.timerButtons=readButtons(saved.timerButtons)??usualButtons.map(b=>({...b}));
  if(typeof saved.newNoteType==='string')out.newNoteType=saved.newNoteType;
  if(saved.hotkeys&&typeof saved.hotkeys==='object')
    for(const [id,combo] of Object.entries(saved.hotkeys))if(typeof combo==='string')out.hotkeys[id]=combo;
  return out;
}
