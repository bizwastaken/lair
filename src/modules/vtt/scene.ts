import {hexCenter,hexDelta,hexPath,hexCells} from './hex.ts';
import type {Light,Weather} from './light.ts';
import type {WallStyle,WindowView} from './barriers.ts';
import type {Scenery} from './scenery.ts';
export type Point={x:number;y:number};
export type Token=Point & {id:string;name:string;foe:boolean;page?:string;combat?:string;cells?:number};
/** A brush line, or a filled area whose edge is widened by the radius. */
export type Stroke={path:string;radius:number;reveal:boolean;area?:boolean};
export type Wall={a:Point;b:Point;/** How far the middle stands off the straight line; see walls.ts. */ bend?:number;door?:boolean;open?:boolean;/** Seen through, but not walked through. */ window?:boolean;
  /** What a plain wall does; see barriers.ts. */ style?:WallStyle;locked?:boolean;/** Plain wall to the players until it opens. */ secret?:boolean;/** A closed door that can be seen through. */ bars?:boolean;
  view?:WindowView;/** How it was before the shutters closed. */ was?:WindowView;/** How close the party must be to see through, in map units. */ near?:number;climb?:boolean};
export type AreaKind='circle'|'cone'|'line'|'square';
/** A spell or hazard drawn on the map. Players see it. */
export type Area={kind:AreaKind;a:Point;b:Point;ink:string;id?:string};
/** A private note on the map. Only the DM sees it. */
export type MapNote=Point & {id:string;text:string;page?:string;title?:string;/** Trap, loot and so on; see notes.ts. */ kind?:string;/** Triggered, taken, solved. */ done?:boolean};
export interface Scene {
  areas:Area[];notes:MapNote[];
  gridKind:'square'|'hex';
  diagonal:'single'|'alternating';grid:number;dx:number;dy:number;show:boolean;snap:boolean;feet:number;opacity:number;labels:boolean;
  walls:Wall[];tokens:Token[];fog:boolean;strokes:Stroke[];
  /** Where the party stands. Only the DM sees it. */ party?:Point;
  /** How far the party sees, in feet. 0 has no limit. */ sight:number;/** 1 once the 60-foot start was known, so a 0 here was chosen. */ rev?:number;
  /** What a square's distance is counted in. */ unit:'ft'|'m';
  /** Grid line colour, or '' to suit the map. */ gridInk:string;/** Percent. */ gridWidth:number;
  /** Health bars on tokens. */ bars:boolean;
  /** The party clears fog as it moves. */ clears:boolean;/** Walls hold tokens and the party marker back. */ blocks:boolean;
  light:Light;lightStrength:number;weather:Weather;weatherStrength:number;/** -100 blows left, 100 blows right. */ wind:number;
  /** What lies behind the map, on the DM's screen. */ scenery:Scenery;
  /** The ground when no battlemap is open, '' for a plain mat. Mats drawn on before this have none and stay plain and 3:2. */ ground?:string;
}
/** Maps saved before sight started at 60 feet all say 0, which was the start then. */
export function freshSight<T extends Partial<Scene>|undefined>(kept:T):T{
  return kept&&!kept.rev&&!kept.sight?{...kept,sight:kept.unit==='m'?18:60}:kept;
}
/** Five feet are 1.5 metres on every D&D map, so a square and what the party sees stay as large as they were. */
export function changeUnit(scene:Pick<Scene,'unit'|'feet'|'sight'>,unit:Scene['unit']):Partial<Scene>{
  if(unit===scene.unit)return {};
  const turn=(n:number)=>+(unit==='m'?n*.3:n/.3).toFixed(2);
  return {unit,feet:turn(scene.feet),sight:turn(scene.sight)};
}
export function newScene():Scene {
  return {gridKind:'square',diagonal:'single',grid:24,dx:0,dy:0,show:true,snap:true,feet:5,opacity:44,labels:false,areas:[],notes:[],walls:[],tokens:[],fog:false,strokes:[],sight:60,rev:1,
    unit:'ft',gridInk:'',gridWidth:100,bars:true,clears:true,blocks:true,light:'day',lightStrength:70,weather:'none',weatherStrength:70,wind:20,scenery:'valley'};
}

/** Nothing has been put on it, so its squares can still change size. */
export const untouched=(s:Partial<Scene>)=>empty(s)&&!s.strokes?.length;
/** Nothing shows on it. With the fog off, marks left by its brush can't be seen. */
export const empty=(s:Partial<Scene>)=>!s.party&&!s.fog&&![s.tokens,s.notes,s.walls,s.areas].some(list=>list?.length);

// A horizontal or vertical run on a printed grid. Ignore wobble on the other axis.
export function calibrate(a:Point,b:Point,cells:number){
  const size=Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))/cells;
  if(!Number.isInteger(cells)||cells<1||!Number.isFinite(size)||size<6||size>600)return;
  const offset=(value:number)=>100*(value/size-Math.round(value/size));
  return {grid:1200/size,dx:offset(a.x),dy:offset(a.y)};
}

// The ruler follows the printed grid even when token snapping is disabled.
export function squareCenter(p:Point,scene:Scene,height:number){
  if(scene.gridKind==='hex')return hexCenter(p,scene,height);
  const size=1200/scene.grid;
  function center(value:number,offset:number,limit:number){
    const start=offset/100;
    const index=Math.floor(Math.min(limit-1e-6,Math.max(0,value))/size-start+1e-9);
    return (index+start+.5)*size;
  }
  return {x:center(p.x,scene.dx,1200),y:center(p.y,scene.dy,height)};
}

function steps(a:Point,b:Point,scene:Scene){
  const size=1200/scene.grid;
  const x=Math.round((b.x-a.x)/size),y=Math.round((b.y-a.y)/size);
  return {x,y,count:Math.max(Math.abs(x),Math.abs(y)),diagonals:Math.min(Math.abs(x),Math.abs(y))};
}

export function squares(a:Point,b:Point,scene:Scene){
  if(scene.gridKind==='hex')return hexDelta(a,b,1200/scene.grid).count;
  const {count,diagonals}=steps(a,b,scene);
  return count+(scene.diagonal==='alternating'?Math.floor(diagonals/2):0);
}
export function distance(a:Point,b:Point,scene:Scene){
  return +(squares(a,b,scene)*scene.feet).toFixed(4);
}

// One highlight per step along a shortest path, excluding the starting cell.
export function pathCells(a:Point,b:Point,scene:Scene){
  if(scene.gridKind==='hex')return hexPath(a,b,1200/scene.grid);
  const {x,y,count}=steps(a,b,scene);
  const size=1200/scene.grid;
  return Array.from({length:count},(_,i)=>({
    x:a.x+Math.round((i+1)*x/count)*size,
    y:a.y+Math.round((i+1)*y/count)*size,
  }));
}

// Preserve a spell template's angle while sizing it in whole grid increments.
export function templateEnd(a:Point,b:Point,scene:Scene){
  const x=b.x-a.x,y=b.y-a.y,size=1200/scene.grid;
  const radius=Math.hypot(x,y);
  const ratio=radius?Math.round(radius/size)*size/radius:0;
  return {x:a.x+x*ratio,y:a.y+y*ratio};
}

export function place(p:Point,scene:Scene,height:number,cells=1){
  const size=1200/scene.grid;
  if(scene.snap&&scene.gridKind==='hex'&&cells*size<=Math.min(height,1200))return hexCenter(p,scene,height,cells);
  function axis(value:number,offset:number,limit:number){
    const half=cells*size/2;
    if(2*half>=limit)return limit/2;
    const start=offset*size/100+half;
    const first=Math.ceil((half-start)/size-1e-8);
    const last=Math.floor((limit-half-start)/size+1e-8);
    if(!scene.snap||first>last)return Math.max(half,Math.min(limit-half,value));
    return start+size*Math.max(first,Math.min(last,Math.round((value-start)/size)));
  }
  return {x:axis(p.x,scene.dx,1200),y:axis(p.y,scene.dy,height)};
}

export const areaInks=[['Fire','#cf5a2e'],['Cold','#4b8fb5'],['Poison','#7d9a3c'],['Light','#e9b44c'],['Shadow','#6d5688'],['Fog','#b9b4a8']] as const;

/** Circles can start on a corner, an edge or a square's centre. Cones and lines leave the caster's square. */
export function areaStart(kind:AreaKind,p:Point,scene:Scene,height:number):Point{
  if(scene.gridKind==='hex'||kind==='cone'||kind==='line')return squareCenter(p,scene,height);
  const step=1200/scene.grid/(kind==='circle'?2:1);
  const axis=(value:number,offset:number,limit:number)=>{
    const o=offset/100*1200/scene.grid;
    return Math.max(0,Math.min(limit,Math.round((value-o)/step)*step+o));
  };
  return {x:axis(p.x,scene.dx,1200),y:axis(p.y,scene.dy,height)};
}
export function areaEnd(kind:AreaKind,a:Point,p:Point,scene:Scene):Point{
  if(kind!=='square')return templateEnd(a,p,scene);
  const size=1200/scene.grid,x=p.x-a.x,y=p.y-a.y;
  const side=Math.round(Math.max(Math.abs(x),Math.abs(y))/size)*size;
  return {x:a.x+(x<0?-side:side),y:a.y+(y<0?-side:side)};
}
/** Corners of a cone, line or square. A 5e cone is as wide as it is long. */
export function areaCorners({kind,a,b}:Area,scene:Scene):Point[]{
  if(kind==='square')return [a,{x:b.x,y:a.y},b,{x:a.x,y:b.y}];
  const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy)||1;
  const half=kind==='cone'?.5:600/scene.grid/length;
  const x=-dy*half,y=dx*half;
  const far=[{x:b.x+x,y:b.y+y},{x:b.x-x,y:b.y-y}];
  return kind==='cone'?[a,...far]:[{x:a.x+x,y:a.y+y},...far,{x:a.x-x,y:a.y-y}];
}
/** Centres of the squares an area covers. The caster's own square is left out of cones and lines. */
export function areaCells(area:Area,scene:Scene,height:number):Point[]{
  const size=1200/scene.grid,{kind,a,b}=area;
  const reach=Math.hypot(b.x-a.x,b.y-a.y);
  if(reach<1)return [];
  const corners=kind==='circle'?[{x:a.x-reach,y:a.y-reach},{x:a.x+reach,y:a.y+reach}]:areaCorners(area,scene);
  const xs=corners.map(p=>p.x),ys=corners.map(p=>p.y);
  const inside=(p:Point)=>{
    if(kind==='circle')return Math.hypot(p.x-a.x,p.y-a.y)<=reach+.01;
    let side=0;
    for(let i=0;i<corners.length;i++){
      const c=corners[i],d=corners[(i+1)%corners.length];
      const turn=(d.x-c.x)*(p.y-c.y)-(d.y-c.y)*(p.x-c.x);
      if(Math.abs(turn)<size*.01)continue;
      if(side&&Math.sign(turn)!==side)return false;
      side=Math.sign(turn);
    }
    return true;
  };
  if(scene.gridKind==='hex')return hexCells(scene,height,xs,ys).filter(p=>
    !((kind==='cone'||kind==='line')&&Math.hypot(p.x-a.x,p.y-a.y)<size*.1)&&inside(p));
  const cells:Point[]=[];
  const first=squareCenter({x:Math.min(...xs),y:Math.min(...ys)},scene,height);
  for(let y=first.y;y<Math.min(height,Math.max(...ys)+size);y+=size)
    for(let x=first.x;x<Math.min(1200,Math.max(...xs)+size);x+=size){
      const p={x,y};
      if((kind==='cone'||kind==='line')&&Math.hypot(x-a.x,y-a.y)<size*.1)continue;
      if(inside(p))cells.push(p);
    }
  return cells;
}
export function areaSize({kind,a,b}:Area,scene:Scene){
  const size=1200/scene.grid;
  const count=Math.round((kind==='square'?Math.abs(b.x-a.x):Math.hypot(b.x-a.x,b.y-a.y))/size);
  return +(count*scene.feet).toFixed(4)+' '+scene.unit+' '+(kind==='circle'?'radius':kind);
}
/** Slide an area by whole squares so it stays lined up with the grid. */
export function slideArea(area:Area,by:Point,scene:Scene):Area{
  const size=1200/scene.grid;
  const {x,y}=scene.gridKind==='hex'?hexDelta({x:0,y:0},by,size):{x:Math.round(by.x/size)*size,y:Math.round(by.y/size)*size};
  return {...area,a:{x:area.a.x+x,y:area.a.y+y},b:{x:area.b.x+x,y:area.b.y+y}};
}
/** Four walls of a room, leaving out any stretch an existing wall or door already covers. */
export function roomWalls(a:Point,b:Point,walls:Wall[]):Wall[]{
  const c=[a,{x:b.x,y:a.y},b,{x:a.x,y:b.y}];
  return c.flatMap((from,i)=>{
    const to=c[(i+1)%4],length=Math.hypot(to.x-from.x,to.y-from.y);
    if(length<1)return [];
    const ux=(to.x-from.x)/length,uy=(to.y-from.y)/length;
    const along=(p:Point)=>(p.x-from.x)*ux+(p.y-from.y)*uy;
    const away=(p:Point)=>Math.abs((p.x-from.x)*uy-(p.y-from.y)*ux);
    const taken=walls.filter(w=>!w.bend&&away(w.a)<1&&away(w.b)<1)
      .map(w=>[along(w.a),along(w.b)].sort((m,n)=>m-n)).sort((m,n)=>m[0]-n[0]);
    const gaps:Wall[]=[];
    const add=(start:number,end:number)=>{
      if(end-start>1)gaps.push({a:{x:from.x+ux*start,y:from.y+uy*start},b:{x:from.x+ux*end,y:from.y+uy*end}});
    };
    let at=0;
    for(const [start,end] of taken){add(at,Math.min(start,length));at=Math.max(at,end)}
    add(at,length);
    return gaps;
  });
}
