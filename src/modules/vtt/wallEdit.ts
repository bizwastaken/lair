// Editing walls that are already drawn: picking a part between grid corners, and what can be done with it.
import type {Point,Scene,Wall} from './scene.ts';
import {along,nearest,opening,part,wallLength,type Run} from './walls.ts';
import {become} from './barriers.ts';
import {cutWalls} from './sight.ts';

export type WallKind='wall'|'door'|'window';
/** One wall, door or window, and where on the line it starts and ends (0 to 1). */
export type Piece={wall:Wall;from:number;to:number};
/** Walls, doors and windows that follow on from each other as one line or curve. */
export type Trace={run:Run;pieces:Piece[]};
export type Span={from:number;to:number};
export const wallKind=(w:Wall):WallKind=>w.door?'door':w.window?'window':'wall';

const same=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)<1;
const shape=({a,b,bend}:Run):Run=>bend?{a:{...a},b:{...b},bend}:{a:{...a},b:{...b}};
const turned=({a,b,bend}:Run):Run=>shape({a:b,b:a,bend:bend?-bend:undefined});
const radius=(w:Run)=>{const c=Math.hypot(w.b.x-w.a.x,w.b.y-w.a.y),h=Math.abs(w.bend??0);return h<.5?Infinity:(c*c/4+h*h)/(2*h)};

/** Two runs as one, when the second carries straight on, or round the same circle, from where the first ends. */
export function fuse(u:Run,v:Run):Run|undefined{
  if(!same(u.b,v.a))return;
  const r=radius(u),length=wallLength(u)+wallLength(v);
  if(r===Infinity){
    if(radius(v)!==Infinity)return;
    const x=v.b.x-u.a.x,y=v.b.y-u.a.y,whole=Math.hypot(x,y);
    const off=Math.abs((u.b.x-u.a.x)*y-(u.b.y-u.a.y)*x)/(whole||1);
    return off<1&&Math.abs(whole-length)<1?shape({a:u.a,b:v.b}):undefined;
  }
  const turn=length/r;
  if(Math.sign(u.bend!)!==Math.sign(v.bend??0)||Math.abs(radius(v)-r)>Math.max(1,r*.01)||turn>Math.PI+.01)return;
  const run=shape({a:u.a,b:v.b,bend:Math.sign(u.bend!)*r*(1-Math.cos(turn/2))});
  // The same circle, not one that only touches it here.
  return nearest(run,u.b).away<1&&nearest(run,along(u,.5)).away<1?run:undefined;
}
/** The whole line a wall belongs to, running the way that wall was drawn. */
export function trace(walls:Wall[],wall:Wall):Trace{
  let run=shape(wall);
  const line=[wall],free=new Set(walls);free.delete(wall);
  for(let found=true;found;){
    found=false;
    for(const w of free)for(const v of [shape(w),turned(w)]){
      const after=fuse(run,v),before=after?undefined:fuse(v,run);
      if(!after&&!before)continue;
      run=after??before!;after?line.push(w):line.unshift(w);
      free.delete(w);found=true;break;
    }
  }
  const lengths=line.map(wallLength),whole=lengths.reduce((a,b)=>a+b,0)||1;
  let at=0;
  return {run,pieces:line.map((w,i)=>{const from=at/whole;at+=lengths[i];return {wall:w,from,to:i===line.length-1?1:at/whole}})};
}

/** Where a part can start and end: grid corners, and the ends of what is already there. */
export function stops({run,pieces}:Trace,scene:Pick<Scene,'grid'|'dx'|'dy'>):number[]{
  const size=1200/scene.grid,length=wallLength(run)||1,at=[0,...pieces.map(p=>p.to)],grid:number[]=[];
  if(radius(run)===Infinity){
    const x=run.b.x-run.a.x,y=run.b.y-run.a.y,across=Math.abs(x)>=Math.abs(y);
    const start=across?run.a.x:run.a.y,by=across?x:y,o=(across?scene.dx:scene.dy)/100;
    if(by){
      const ends=[start/size-o,(start+by)/size-o].sort((a,b)=>a-b);
      for(let k=Math.ceil(ends[0]);k<=ends[1];k++)grid.push(((k+o)*size-start)/by);
    }
  }else{const n=Math.max(1,Math.round(length/size));for(let i=1;i<n;i++)grid.push(i/n)}
  for(const t of grid)if(at.every(v=>Math.abs(v-t)*length>size*.1))at.push(t);
  return at.sort((a,b)=>a-b);
}
/** The part between two places on a line. It takes in every square touched, but forgives starting just short of a corner. */
export function span(at:number[],t0:number,t1:number):Span{
  const place=(t:number)=>{
    let i=0;while(i<at.length-2&&t>=at[i+1])i++;
    return i+(t-at[i])/(at[i+1]-at[i]||1);
  };
  const [low,high]=[place(t0),place(t1)].sort((a,b)=>a-b),last=at.length-1;
  let from=Math.floor(low+.25),to=Math.ceil(high-.25);
  if(to<=from){from=Math.floor((low+high)/2);to=from+1}
  from=Math.max(0,Math.min(last-1,from));
  return {from:at[from],to:at[Math.max(from+1,Math.min(last,to))]};
}
/** The same without the grid: exactly what was dragged over, or one square round a click. */
export function freeSpan(run:Run,t0:number,t1:number,size:number):Span{
  const [from,to]=[t0,t1].sort((a,b)=>a-b);
  if((to-from)*wallLength(run)>1)return {from,to};
  const [a,b]=opening(run,t0,size,false);
  return {from:a,to:b};
}
/** What a part is now, or nothing when it is a mix. */
export function kindAt({pieces}:Trace,{from,to}:Span):WallKind|undefined{
  const kinds=new Set(pieces.filter(p=>p.to>from+1e-6&&p.from<to-1e-6).map(p=>wallKind(p.wall)));
  return kinds.size===1?[...kinds][0]:undefined;
}
/** The one wall, door or window a part lies in. */
export const pieceAt=({pieces}:Trace,{from,to}:Span)=>pieces.find(p=>p.from<=from+1e-6&&p.to>=to-1e-6);

const settings=({a,b,bend,...rest}:Wall)=>JSON.stringify(Object.entries(rest).filter(([k,v])=>v!==undefined&&v!==false&&!(k==='style'&&v==='solid')).sort());
/** Take a part out of its line, and put something in its place if given. Returns the walls and where the new one is. */
export function replacePart(walls:Wall[],line:Trace,{from,to}:Span,make?:Wall,join=true):{walls:Wall[];at:number}{
  const length=wallLength(line.run);
  let rest=walls.flatMap(w=>{
    const p=line.pieces.find(v=>v.wall===w);
    if(!p||p.to<=from+1e-6||p.from>=to-1e-6)return [w];
    return ([[p.from,Math.min(p.to,from)],[Math.max(p.from,to),p.to]] as const)
      .filter(([a,b])=>(b-a)*length>1).map(([a,b])=>({...w,...part(line.run,a,b)}));
  });
  const gone=part(line.run,from,to);
  // Another plain wall may lie under this one, drawn twice.
  if(!gone.bend)rest=cutWalls(rest,gone,1);
  if(!make)return {walls:rest,at:-1};
  if(join&&wallKind(make)==='wall')for(let found=true;found;){
    found=false;
    for(const w of rest){
      if(wallKind(w)!=='wall'||settings(w)!==settings(make))continue;
      const joined=[shape(w),turned(w)].map(v=>fuse(make!,v)??fuse(v,make!)).find(Boolean);
      if(!joined)continue;
      make={...make,...joined};rest=rest.filter(v=>v!==w);found=true;break;
    }
  }
  return {walls:[...rest,make],at:rest.length};
}
/** Turn a part into a wall, door or window. */
export function changePart(walls:Wall[],line:Trace,where:Span,kind:WallKind){
  const inside=pieceAt(line,where),make:Wall={...inside?.wall,...part(line.run,where.from,where.to)};
  if(!inside||wallKind(inside.wall)!==kind){
    become(make,kind);
    if(kind==='wall'){
      // Filled in with the kind of wall it stands in.
      const middle=(where.from+where.to)/2,far=(p:Piece)=>Math.abs((p.from+p.to)/2-middle);
      const beside=line.pieces.filter(p=>wallKind(p.wall)==='wall').sort((a,b)=>far(a)-far(b))[0]?.wall.style;
      if(beside)make.style=beside;
    }
  }
  return replacePart(walls,line,where,make);
}
/** How far a door or window can slide: over the plain wall on either side of it. */
export function slideRoom({pieces}:Trace,wall:Wall):Span{
  const i=pieces.findIndex(p=>p.wall===wall);
  let a=i,b=i;
  while(a>0&&wallKind(pieces[a-1].wall)==='wall')a--;
  while(b<pieces.length-1&&wallKind(pieces[b+1].wall)==='wall')b++;
  return {from:pieces[a].from,to:pieces[b].to};
}
/** Move a door or window along its wall. */
export function slidePart(walls:Wall[],line:Trace,wall:Wall,from:number){
  const p=line.pieces.find(v=>v.wall===wall)!,wide=p.to-p.from,room=slideRoom(line,wall);
  const start=Math.max(room.from,Math.min(room.to-wide,from));
  if(Math.abs(start-p.from)<1e-6)return {walls,at:walls.indexOf(wall)};
  const filled=changePart(walls,line,p,'wall'),next=trace(filled.walls,filled.walls[filled.at]);
  // Filling it in can turn the line round, so find the place again on the new one.
  const a=nearest(next.run,along(line.run,start)).t,b=nearest(next.run,along(line.run,start+wide)).t;
  const where={from:Math.min(a,b),to:Math.max(a,b)};
  return replacePart(filled.walls,next,where,{...wall,...part(next.run,where.from,where.to)});
}
/** Move the place where two pieces of a line meet, such as the side of a door. */
export function moveJoint(walls:Wall[],{run,pieces}:Trace,i:number,t:number):Wall[]{
  const one=pieces[i],two=pieces[i+1],at=Math.max(one.from,Math.min(two.to,t));
  return walls.map(w=>w===one.wall?{...w,...part(run,one.from,at)}:w===two.wall?{...w,...part(run,at,two.to)}:w);
}
/** Move an end. Walls that meet there come along, and curves keep their shape. */
export function moveEnd(walls:Wall[],end:Point,to:Point):Wall[]{
  return walls.map(w=>{
    const a=same(w.a,end),b=same(w.b,end);
    if(!a&&!b)return w;
    const next={...w,a:a?{...to}:w.a,b:b?{...to}:w.b};
    if(w.bend)next.bend=w.bend*Math.hypot(next.b.x-next.a.x,next.b.y-next.a.y)/(Math.hypot(w.b.x-w.a.x,w.b.y-w.a.y)||1);
    return next;
  });
}
/** Walls long enough to be there. */
export const lasting=(w:Wall)=>wallLength(w)>=1;
