// Behaviour options (setting `prefsV1`). Looks live in styleSettings.ts.
// Defaults match how Gamemaster behaved before the option existed, unless noted.
import type {Settings} from './types';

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
  travelPace:'Slow'|'Normal'|'Fast';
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
  levelMusic:true,levelAmbience:false,soundTarget:-18,soundEven:false,oneBackground:true,
  travelPace:'Normal',hotkeys:{}
};

export const prefLimits={
  toastSeconds:[2,10,1],previewDelay:[100,1500,100],diceLog:[10,100,10],fadeSeconds:[0,5,0.2],soundTarget:[-26,-12,1]
} as const;
export const prefChoices={
  startView:['last','home'],linkTarget:['here','beside'],travelPace:['Slow','Normal','Fast']
} as const;

/** Read saved options, ignoring anything unknown or out of range. */
export function readPrefs(settings:Settings):Prefs{
  const saved=settings.prefsV1&&typeof settings.prefsV1==='object'?settings.prefsV1 as Record<string,unknown>:{};
  const out:Prefs={...prefDefaults,hotkeys:{}};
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
  if(typeof saved.newNoteType==='string')out.newNoteType=saved.newNoteType;
  if(saved.hotkeys&&typeof saved.hotkeys==='object')
    for(const [id,combo] of Object.entries(saved.hotkeys))if(typeof combo==='string')out.hotkeys[id]=combo;
  return out;
}
