// How a token moves while it is dragged: smoothly after the pointer, held back by walls, and into a square when let go.
import {place,type Point,type Scene,type Wall} from './scene.ts';
import {passable} from './barriers.ts';
import {pieces,wallLength} from './walls.ts';

type Line={a:Point;b:Point};
/** What holds a token back, and how far its middle stays from it. */
export type Bounds={lines:Line[];room:number};
export function bounds(walls:Wall[],size:number):Bounds{
  // Narrower than the narrowest open door, whatever the token's size, so every way through can be used.
  const gaps=walls.filter(passable).map(w=>wallLength(w)*.4).filter(n=>n>1);
  return {lines:walls.filter(w=>!passable(w)).flatMap(pieces),room:Math.min(size*.3,...gaps)};
}
export const free:Bounds={lines:[],room:0};

function closest({a,b}:Line,p:Point):Point{
  const x=b.x-a.x,y=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y||1)));
  return {x:a.x+x*t,y:a.y+y*t};
}
const apart=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const turn=(a:Point,b:Point,c:Point)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const meets=(p:Point,q:Point,{a,b}:Line)=>turn(p,q,a)*turn(p,q,b)<=0&&turn(a,b,p)*turn(a,b,q)<=0&&
  // On one line with it: only when they overlap.
  Math.max(p.x,q.x)>=Math.min(a.x,b.x)&&Math.max(a.x,b.x)>=Math.min(p.x,q.x)&&Math.max(p.y,q.y)>=Math.min(a.y,b.y)&&Math.max(a.y,b.y)>=Math.min(p.y,q.y);
/** True when a straight step would go through something. */
export const stopped=(from:Point,to:Point,{lines}:Bounds)=>lines.some(l=>meets(from,to,l));

/** Move towards a point, at most this far, sliding along walls but never through them. */
export function glide(from:Point,to:Point,{lines,room}:Bounds,reach=Infinity):Point{
  let at={x:from.x,y:from.y};
  for(let i=0;i<4000&&reach>.01;i++){
    const left=apart(at,to);
    if(left<.01)break;
    // One it stands right on can't say which side it belongs to, so that one lets it off.
    const near=lines.map(l=>({l,off:apart(at,closest(l,at))})).filter(n=>n.off>.01);
    const gap=near.reduce((least,n)=>Math.min(least,n.off),Infinity);
    if(gap>left+room)return reach>=left?{x:to.x,y:to.y}:{x:at.x+(to.x-at.x)*reach/left,y:at.y+(to.y-at.y)*reach/left};
    // Never far enough to reach the other side of the nearest wall.
    const step=Math.min(left,reach,Math.max(room*.4,gap-room),Math.max(.02,gap*.5));
    const next={x:at.x+(to.x-at.x)*step/left,y:at.y+(to.y-at.y)*step/left};
    const close=near.filter(n=>n.off<room+step*2);
    for(let push=0;push<3;push++)for(const {l,off} of close){
      // A token that begins closer than it should drifts out instead of jumping.
      const q=closest(l,next),now=apart(next,q),keep=Math.min(room,off+step*.4);
      if(now<keep&&now>1e-6){next.x=q.x+(next.x-q.x)*keep/now;next.y=q.y+(next.y-q.y)*keep/now}
    }
    if(close.some(n=>meets(at,next,n.l))||apart(next,to)>left-step*1e-5)break;
    reach-=step;at=next;
  }
  return at;
}

/** The nearest square on this side of the walls. With nowhere to go it stays where it is. */
export function settle(p:Point,scene:Scene,height:number,cells:number,held:Bounds):Point{
  const first=place(p,scene,height,cells);
  if(!stopped(p,first,held))return first;
  const size=1200/scene.grid,spots:Point[]=[];
  for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)spots.push(place({x:first.x+x*size,y:first.y+y*size},scene,height,cells));
  return spots.sort((a,b)=>apart(a,p)-apart(b,p)).find(s=>!stopped(p,s,held))??{x:p.x,y:p.y};
}
