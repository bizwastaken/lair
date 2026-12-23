// How the VTT behaves on every battlemap (setting `vttV1`). What belongs to one map lives in its Scene.
import {newScene,type Scene} from './scene.ts';

export interface TablePrefs {
  /** The tool bar down the left side. */ rail:boolean;
  /** Its words, not only when pointed at. */ names:boolean;
  /** How far one notch of the wheel zooms, in percent. */ zoomSpeed:number;
  /** How dark fog looks to the DM, in percent. */ shade:number;
  stripes:boolean;
  noteSize:number;
  /** Numbers on the note markers. */ noteNumbers:boolean;
  ruler:'both'|'distance';
  /** Weather over the DM's map too. */ weatherHere:boolean;
  turnBar:boolean;
  /** How far out of focus the scenery is, against the size of the window, so a big screen looks the same. */ haze:number;
  dots:boolean;
}
export const tableDefaults:TablePrefs={rail:true,names:false,zoomSpeed:100,shade:66,stripes:true,noteSize:100,noteNumbers:false,ruler:'both',weatherHere:false,turnBar:true,haze:48,dots:true};
export const tableLimits={zoomSpeed:[25,300,25],shade:[20,95,5],noteSize:[60,180,10],haze:[4,100,4]} as const;

/** Read what was saved, ignoring anything unknown or out of range. */
export function readTable(saved:unknown):TablePrefs{
  const from=(saved&&typeof saved==='object'?saved:{}) as Record<string,unknown>,out:TablePrefs={...tableDefaults};
  for(const [key,usual] of Object.entries(tableDefaults)){
    const value=from[key],limits=(tableLimits as unknown as Record<string,[number,number]>)[key];
    if(typeof value!==typeof usual)continue;
    if(limits){if(Number.isFinite(value))Object.assign(out,{[key]:Math.min(limits[1],Math.max(limits[0],value as number))})}
    else if(key!=='ruler'||value==='both'||value==='distance')Object.assign(out,{[key]:value});
  }
  return out;
}

// What a new battlemap can take over from another one. Its grid's size and position belong to the picture.
const shared=['diagonal','show','snap','feet','unit','opacity','gridInk','gridWidth','labels','bars','sight','clears','blocks','light','lightStrength','weather','weatherStrength','scenery'] as const;
export type SceneStart=Partial<Pick<Scene,typeof shared[number]>>;
export function startFrom(scene:Scene):SceneStart{
  // Its own picture stays with it.
  return Object.fromEntries(shared.filter(key=>key!=='scenery'||scene.scenery!=='own').map(key=>[key,scene[key]])) as SceneStart;
}
export function readStart(saved:unknown):SceneStart{
  if(!saved||typeof saved!=='object')return {};
  const usual=newScene();
  return Object.fromEntries(shared.filter(key=>typeof (saved as Scene)[key]===typeof usual[key]).map(key=>[key,(saved as Scene)[key]])) as SceneStart;
}
