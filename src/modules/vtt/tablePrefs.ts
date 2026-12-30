// How the VTT behaves on every battlemap (setting `vttV1`). What belongs to one map lives in its Scene.
import {freshSight,newScene,type Scene} from './scene.ts';

export interface TablePrefs {
  /** The tool bar down the left side. */ rail:boolean;
  /** How far one notch of the wheel zooms, in percent. */ zoomSpeed:number;
  /** How dark fog looks to the DM, in percent. */ shade:number;
  /** Weather over the DM's map too. */ skyHere:boolean;
  /** Videos and GIFs play on the DM's map too. */ moveHere:boolean;
  turnBar:boolean;
}
export const tableDefaults:TablePrefs={rail:true,zoomSpeed:100,shade:66,skyHere:true,moveHere:true,turnBar:true};
export const tableLimits={zoomSpeed:[25,300,25],shade:[20,95,5]} as const;

/** Read what was saved, ignoring anything unknown or out of range. */
export function readTable(saved:unknown):TablePrefs{
  const from=(saved&&typeof saved==='object'?saved:{}) as Record<string,unknown>,out:TablePrefs={...tableDefaults};
  for(const [key,usual] of Object.entries(tableDefaults)){
    const value=from[key],limits=(tableLimits as unknown as Record<string,[number,number]>)[key];
    if(typeof value!==typeof usual)continue;
    if(limits){if(Number.isFinite(value))Object.assign(out,{[key]:Math.min(limits[1],Math.max(limits[0],value as number))})}
    else Object.assign(out,{[key]:value});
  }
  return out;
}

// What a new battlemap can take over from another one. Its grid's size and position belong to the picture.
const shared=['gridKind','diagonal','show','snap','feet','unit','opacity','gridInk','gridWidth','labels','bars','sight','rev','clears','blocks','light','lightStrength','weather','weatherStrength','wind','scenery'] as const;
export type SceneStart=Partial<Pick<Scene,typeof shared[number]>>;
export function startFrom(scene:Scene):SceneStart{
  // Its own picture stays with it.
  return Object.fromEntries(shared.filter(key=>key!=='scenery'||scene.scenery!=='own').map(key=>[key,scene[key]])) as SceneStart;
}
export function readStart(saved:unknown):SceneStart{
  if(!saved||typeof saved!=='object')return {};
  const usual=newScene();
  if('sight' in saved)saved=freshSight(saved as Partial<Scene>);
  return Object.fromEntries(shared.filter(key=>typeof (saved as Scene)[key]===typeof usual[key]).map(key=>[key,(saved as Scene)[key]])) as SceneStart;
}
