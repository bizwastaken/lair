export type Point={x:number;y:number};
export type Token=Point & {id:string;name:string;foe:boolean;page?:string;combat?:string;cells?:number};
/** A brush line, or a filled area whose edge is widened by the radius. */
export type Stroke={path:string;radius:number;reveal:boolean;area?:boolean};
export type Wall={a:Point;b:Point;door?:boolean;open?:boolean};
export interface Scene {
  diagonal:'single'|'alternating';grid:number;dx:number;dy:number;show:boolean;snap:boolean;feet:number;opacity:number;labels:boolean;
  walls:Wall[];tokens:Token[];fog:boolean;strokes:Stroke[];
  /** Where the party stands. Only the DM sees it. */ party?:Point;
  /** How far the party sees, in feet. 0 has no limit. */ sight:number;
}
export function newScene():Scene {
  return {diagonal:'single',grid:24,dx:0,dy:0,show:true,snap:true,feet:5,opacity:44,labels:false,walls:[],tokens:[],fog:false,strokes:[],sight:0};
}

// A horizontal or vertical run on a printed grid. Ignore wobble on the other axis.
export function calibrate(a:Point,b:Point,cells:number){
  const size=Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))/cells;
  if(!Number.isInteger(cells)||cells<1||!Number.isFinite(size)||size<6||size>600)return;
  const offset=(value:number)=>100*(value/size-Math.round(value/size));
  return {grid:1200/size,dx:offset(a.x),dy:offset(a.y)};
}

// The ruler follows the printed grid even when token snapping is disabled.
export function squareCenter(p:Point,scene:Scene,height:number){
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
  const {count,diagonals}=steps(a,b,scene);
  return count+(scene.diagonal==='alternating'?Math.floor(diagonals/2):0);
}
export function distance(a:Point,b:Point,scene:Scene){
  return +(squares(a,b,scene)*scene.feet).toFixed(4);
}

// One highlight per step along a shortest path, excluding the starting cell.
export function pathCells(a:Point,b:Point,scene:Scene){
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
