// What each wall, door and window does: whether it can be walked through, and what can be seen past it.
import type {Point,Wall} from './scene.ts';
import {nearest} from './walls.ts';

export const wallStyles={
  solid:['Solid','Blocks sight and movement.'],
  low:['Low','The party sees over it but can’t cross it. For fences and railings.'],
  curtain:['Curtain','Blocks sight, but the party can walk through. For curtains and illusions.'],
  cover:['Cover','The party sees it but not what is past it. For bushes and boulders.'],
} as const;
export type WallStyle=keyof typeof wallStyles;
export const windowViews={
  clear:['Clear','Seen through from any distance.'],
  near:['Up close','Seen through only when the party is close.'],
  fade:['By distance','The closer the party is, the further they see through it.'],
  shut:['Shutters closed','Not seen through at all.'],
} as const;
export type WindowView=keyof typeof windowViews;
/** Feet or metres, like the grid, unless the DM sets it. */
export const usualRange=10;

export const barrierName=(w:Wall)=>w.door?(w.secret?'Secret door':'Door'):w.window?'Window':'Wall';
/** Can the party walk through it? */
export const passable=(w:Wall)=>w.door?!!w.open:w.window?!!w.climb&&w.view!=='shut':w.style==='curtain';

export type Reach={/** Pixels in one foot or metre. */ unit:number;/** Half a square: the party stands somewhere inside theirs. */ half:number};
/** How far one can see past it from p: nothing, everything, or this many pixels. */
export function seenPast(w:Wall,p:Point,{unit,half}:Reach):number{
  if(w.door)return w.open||w.bars?Infinity:0;
  if(!w.window)return w.style==='low'?Infinity:0;
  if(!w.view||w.view==='clear')return Infinity;
  if(w.view==='shut')return 0;
  const range=(w.near??usualRange)*unit,away=Math.max(0,nearest(w,p).away-half);
  if(away>range+.01)return 0;
  // Right beside it there is nothing in the way. Further off the view shrinks to half a square.
  return w.view==='near'||away<half*.1?Infinity:Math.max(half,(1-away/range)*range*2);
}

/** Turn a barrier into another kind. Its place and curve stay. */
export function become(w:Wall,kind:'wall'|'door'|'window'){
  if(kind!=='door')for(const key of ['door','open','locked','secret','bars'] as const)delete w[key];
  if(kind!=='window')for(const key of ['window','view','was','near','climb'] as const)delete w[key];
  if(kind!=='wall')delete w.style;
  if(kind==='door'&&!w.door)Object.assign(w,{door:true,open:false});
  if(kind==='window')w.window=true;
}
/** Close a window's shutters, or open them on the view it had. */
export function shutters(w:Wall){
  if(w.view==='shut')w.view=w.was??'clear';
  else{w.was=w.view??'clear';w.view='shut'}
}
/** Give every other one of its kind the same settings. Whether a door is open or locked stays its own. */
export function matchAll(walls:Wall[],from:Wall){
  let changed=0;
  for(const w of walls){
    if(w===from||!!w.door!==!!from.door||!!w.window!==!!from.window)continue;
    const keys=from.door?['bars'] as const:from.window?['view','near','climb'] as const:['style'] as const;
    for(const key of keys)if(from[key]===undefined)delete w[key];else Object.assign(w,{[key]:from[key]});
    changed++;
  }
  return changed;
}
