// Walls are straight, or arcs of a circle. `bend` is how far the middle stands off the straight line between the ends.
import type {Point,Wall} from './scene.ts';
export type Run={a:Point;b:Point;bend?:number};

function arc({a,b,bend}:Run){
  const x=b.x-a.x,y=b.y-a.y,length=Math.hypot(x,y);
  if(!bend||Math.abs(bend)<.5||!length)return;
  const nx=-y/length,ny=x/length,h=Math.abs(bend),side=Math.sign(bend);
  const radius=(length*length/4+h*h)/(2*h),turn=4*Math.atan(2*h/length);
  const off=bend-side*radius;
  const centre={x:(a.x+b.x)/2+nx*off,y:(a.y+b.y)/2+ny*off};
  // With y pointing down, bulging to the left of a→b's normal runs against the clock.
  return {centre,radius,turn,way:-side,start:Math.atan2(a.y-centre.y,a.x-centre.x)};
}
export const wallLength=(w:Run)=>{const c=arc(w);return c?c.radius*c.turn:Math.hypot(w.b.x-w.a.x,w.b.y-w.a.y)};
/** The point a fraction of the way along. */
export function along(w:Run,t:number):Point{
  const c=arc(w);
  if(!c||t<=0||t>=1)return t<=0?{...w.a}:t>=1?{...w.b}:{x:w.a.x+(w.b.x-w.a.x)*t,y:w.a.y+(w.b.y-w.a.y)*t};
  const angle=c.start+c.way*c.turn*t;
  return {x:c.centre.x+c.radius*Math.cos(angle),y:c.centre.y+c.radius*Math.sin(angle)};
}
/** A stretch of a wall, with the same curve. */
export function part(w:Run,from:number,to:number):Run{
  const c=arc(w),run={a:along(w,from),b:along(w,to)};
  return c?{...run,bend:Math.sign(w.bend!)*c.radius*(1-Math.cos(c.turn*(to-from)/2))}:run;
}
/** Straight pieces close enough to the wall to see and move by. */
export function pieces(w:Run):{a:Point;b:Point}[]{
  const c=arc(w);
  if(!c)return [{a:w.a,b:w.b}];
  const count=Math.max(4,Math.ceil(c.turn/(Math.PI/16)));
  const points=Array.from({length:count+1},(_,i)=>along(w,i/count));
  return points.slice(1).map((b,i)=>({a:points[i],b}));
}
export function wallPath(w:Run){
  const c=arc(w),n=(v:number)=>+v.toFixed(2);
  return `M${n(w.a.x)} ${n(w.a.y)}`+(c?`A${n(c.radius)} ${n(c.radius)} 0 ${c.turn>Math.PI?1:0} ${c.way>0?1:0} ${n(w.b.x)} ${n(w.b.y)}`:`L${n(w.b.x)} ${n(w.b.y)}`);
}
/** Where on a wall a point is nearest, and how far off it is. */
export function nearest(w:Run,p:Point){
  const c=arc(w);
  let t:number;
  if(c){
    const full=2*Math.PI,angle=(((Math.atan2(p.y-c.centre.y,p.x-c.centre.x)-c.start)*c.way)%full+full)%full;
    t=angle<=c.turn?angle/c.turn:angle-c.turn<(full-c.turn)/2?1:0;
  }else{
    const x=w.b.x-w.a.x,y=w.b.y-w.a.y;
    t=Math.max(0,Math.min(1,((p.x-w.a.x)*x+(p.y-w.a.y)*y)/(x*x+y*y||1)));
  }
  const q=along(w,t);
  return {t,away:Math.hypot(q.x-p.x,q.y-p.y)};
}
/** The plain wall under a point, if one is close enough. */
export function wallAt(walls:Wall[],p:Point,reach:number){
  let best:{wall:Wall;t:number;away:number}|undefined;
  for(const wall of walls){
    if(wall.door||wall.window)continue;
    const hit=nearest(wall,p);
    if(hit.away<=reach&&hit.away<(best?.away??Infinity))best={wall,...hit};
  }
  return best;
}
/** One square of a wall round a point, lined up with the squares along a straight one. */
export function opening(w:Run,t:number,size:number,snap:boolean):[number,number]{
  const length=wallLength(w),wide=Math.min(1,size/length);
  const at=snap&&!w.bend?Math.floor(t*length/size+1e-6)*size/length:t-wide/2;
  const from=Math.max(0,Math.min(1-wide,at));
  return [from,from+wide];
}
/** Put a door or window into one stretch of a wall. The rest of the wall stays. */
export function openWall(walls:Wall[],wall:Wall,from:number,to:number,kind:Partial<Wall>):Wall[]{
  if(from>to)[from,to]=[to,from];
  const length=wallLength(wall);
  if((to-from)*length<1)return walls;
  return walls.flatMap(w=>w!==wall?[w]:[
    ...(from*length>1?[{...w,...part(w,0,from)}]:[]),
    {...part(w,from,to),...kind},
    ...((1-to)*length>1?[{...w,...part(w,to,1)}]:[]),
  ]);
}
/** How far to bend the wall a→b so that it passes the pointer. */
export function bendTo(a:Point,b:Point,p:Point,step=0){
  const x=b.x-a.x,y=b.y-a.y,length=Math.hypot(x,y)||1;
  const off=((p.y-(a.y+b.y)/2)*x-(p.x-(a.x+b.x)/2)*y)/length;
  const held=Math.max(-1.5*length,Math.min(1.5*length,off));
  return step?Math.round(held/step)*step:held;
}
/** A round wall in two halves. */
export const roundWall=(c:Point,radius:number):Run[]=>{
  const a={x:c.x-radius,y:c.y},b={x:c.x+radius,y:c.y};
  return [{a,b,bend:-radius},{a,b,bend:radius}];
};
