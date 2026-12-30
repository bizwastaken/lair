// Coordinates are fractions of the image. Measure in image widths, independent
// of screen zoom, image resolution and the viewport aspect ratio.
// A stop can follow a pin. Rough marks difficult terrain on the stretch that ends at this stop.
export type Waypoint={x:number;y:number;pin?:string;rough?:boolean};
export type Pace={speed:number;unit:"mi"|"km";hours:number;rough:boolean};
export type MapRoute={trade?:boolean;pace?:Pace;id:string;name:string;points:Waypoint[];hidden?:boolean;secret?:boolean;range?:import('./cartography').Range};
export type MapScale={perWidth:number;unit:'mi'|'km'|'ft'|'m'};

const stretch=(a:Waypoint,b:Waypoint,aspect:number)=>Math.hypot(b.x-a.x,(b.y-a.y)*aspect);
export function lengthOf(points:Waypoint[],aspect:number){
  let total=0;
  for(let i=1;i<points.length;i++)total+=stretch(points[i-1],points[i],aspect);
  return total;
}
// Half speed takes as long as covering the stretch twice.
export function effortOf(points:Waypoint[],aspect:number,rough=false){
  let total=0;
  for(let i=1;i<points.length;i++)total+=stretch(points[i-1],points[i],aspect)*(rough||points[i].rough?2:1);
  return total;
}
type Place={id:string;x:number;y:number};
type Dot={x:number;y:number};
// Each stop leans along its neighbours, limited by the shorter stretch so tight bends never loop.
function bends(points:Dot[]){
  const lean=(i:number)=>{
    const p=points[i],a=points[i-1],b=points[i+1];
    if(!a||!b)return {x:0,y:0};
    const x=b.x-a.x,y=b.y-a.y,length=Math.hypot(x,y);
    const reach=Math.min(Math.hypot(p.x-a.x,p.y-a.y),Math.hypot(b.x-p.x,b.y-p.y))/3;
    return length?{x:x/length*reach,y:y/length*reach}:{x:0,y:0};
  };
  return points.slice(1).map((b,i)=>{
    const a=points[i],from=lean(i),to=lean(i+1);
    return [a,{x:a.x+from.x,y:a.y+from.y},{x:b.x-to.x,y:b.y-to.y},b];
  });
}
/** A smooth line through every stop, for drawing only. Distances still use the straight stretches. */
export function curve(points:Dot[],only?:number){
  const n=(p:Dot)=>+p.x.toFixed(2)+' '+ +p.y.toFixed(2);
  const parts=bends(points).filter((_,i)=>only===undefined||i===only);
  return parts.length?'M'+n(parts[0][0])+parts.map(([,c,d,b])=>' C'+[c,d,b].map(n).join(' ')).join(''):'';
}
/** Points along that same smooth line. */
export function trace(points:Dot[],steps=12):Dot[]{
  return bends(points).flatMap(([a,c,d,b],i)=>Array.from({length:steps+(i?0:1)},(_,j)=>{
    const t=(j+(i?1:0))/steps,u=1-t;
    const mix=(k:'x'|'y')=>u*u*u*a[k]+3*u*u*t*c[k]+3*u*t*t*d[k]+t*t*t*b[k];
    return {x:mix('x'),y:mix('y')};
  }));
}
/** Where a name of this width reads best along a line: the straightest part, near the middle.
 *  Returns a fraction of the length, or nothing when every part is too short or bent. */
export function nameStretch(line:Dot[],width:number,ends=30):number|undefined{
  const at=[0];
  for(let i=1;i<line.length;i++)at.push(at[i-1]+Math.hypot(line[i].x-line[i-1].x,line[i].y-line[i-1].y));
  const total=at.at(-1)!;
  if(!(total>=width+2*ends))return;
  const point=(d:number)=>{
    const i=Math.max(1,at.findIndex(v=>v>=d)),t=(d-at[i-1])/(at[i]-at[i-1]||1);
    return {x:line[i-1].x+(line[i].x-line[i-1].x)*t,y:line[i-1].y+(line[i].y-line[i-1].y)*t};
  };
  let best:number|undefined,score=-Infinity;
  for(let k=0;k<=20;k++){
    const start=ends+(total-width-2*ends)*k/20;
    const a=point(start),b=point(start+width);
    // How far the line strays from a straight ruler laid under the name. S-bends cross it, so look in several places.
    const bow=Math.max(...[.25,.5,.75].map(f=>{
      const m=point(start+width*f);
      return Math.abs((b.x-a.x)*(m.y-a.y)-(b.y-a.y)*(m.x-a.x))/(width*width);
    }));
    if(bow>.03||Math.hypot(b.x-a.x,b.y-a.y)<width*.97)continue;
    const value=-bow*10-Math.abs(k-10)/20;
    if(value>score){score=value;best=(start+width/2)/total}
  }
  return best;
}
/** The quickest way between two pins along saved routes, or nothing when they aren't joined. */
export function byRoad(from:string,to:string,routes:MapRoute[],aspect:number):Waypoint[]|undefined{
  const legs=new Map<string,{to:string;points:Waypoint[];cost:number}[]>();
  const add=(points:Waypoint[])=>{
    const a=points[0].pin!,b=points.at(-1)!.pin!;
    legs.set(a,[...legs.get(a)??[],{to:b,points,cost:effortOf(points,aspect)}]);
  };
  for(const {points} of routes){
    let start=-1;
    points.forEach((p,i)=>{
      if(!p.pin)return;
      if(start>=0){
        const leg=points.slice(start,i+1);
        add(leg);
        // Rough ground belongs to the stretch, so it moves to the other end on the way back.
        add(leg.map((_,j)=>{
          const {rough:_rough,...stop}=leg[leg.length-1-j];
          return j&&leg[leg.length-j].rough?{...stop,rough:true}:stop;
        }));
      }
      start=i;
    });
  }
  const best=new Map<string,{cost:number;points:Waypoint[]}>([[from,{cost:0,points:[]}]]);
  const done=new Set<string>();
  for(;;){
    let at:string|undefined;
    for(const [id,{cost}] of best)if(!done.has(id)&&(at===undefined||cost<best.get(at)!.cost))at=id;
    if(at===undefined)return;
    const here=best.get(at)!;
    if(at===to)return here.points.length>1?here.points:undefined;
    done.add(at);
    for(const leg of legs.get(at)??[]){
      const cost=here.cost+leg.cost;
      if(cost<(best.get(leg.to)?.cost??Infinity))best.set(leg.to,{cost,points:[...here.points,...leg.points.slice(here.points.length?1:0)]});
    }
  }
}
/** Add a step to the way the party pin is dragged. Going back over it takes back the part in between. */
export function step(way:Dot[],at:Dot,aspect:number,gap:number):Dot[]{
  const far=(p:Dot)=>Math.hypot(p.x-at.x,(p.y-at.y)*aspect);
  const last=way.at(-1);
  if(last&&far(last)<gap)return way;
  const back=way.findIndex(p=>far(p)<gap*1.5);
  // The step just taken is always close by, so only an older one means they turned round.
  return [...back>=0&&back<way.length-2?way.slice(0,back+1):way,{x:at.x,y:at.y}];
}
/** Only the bends that matter: drops every point closer than `slack` to the line without it. */
export function smooth<T extends Dot>(way:T[],aspect:number,slack:number):T[]{
  if(way.length<3)return way;
  const a=way[0],b=way.at(-1)!,dx=b.x-a.x,dy=(b.y-a.y)*aspect,span=dx*dx+dy*dy;
  let most=0,at=0;
  for(let i=1;i<way.length-1;i++){
    const x=way[i].x-a.x,y=(way[i].y-a.y)*aspect,t=span?Math.max(0,Math.min(1,(x*dx+y*dy)/span)):0;
    const off=Math.hypot(x-t*dx,y-t*dy);
    if(off>most){most=off;at=i}
  }
  return most>slack?[...smooth(way.slice(0,at+1),aspect,slack).slice(0,-1),...smooth(way.slice(at),aspect,slack)]:[a,b];
}
/** Stops saved before pins could be followed sit exactly on their pin. */
export function linkStops(routes:MapRoute[],pins:Place[]){
  for(const p of routes.flatMap(r=>r.points))if(!p.pin){
    const found=pins.find(v=>v.x===p.x&&v.y===p.y);
    if(found)p.pin=found.id;
  }
}
/** Move linked stops with their pins. A stop stays put when its pin is gone. */
export function followPins(routes:MapRoute[],pins:Place[]){
  const byId=new Map(pins.map(p=>[p.id,p]));
  for(const p of routes.flatMap(r=>r.points))if(p.pin){
    const pin=byId.get(p.pin);
    if(!pin)delete p.pin;
    else if(p.x!==pin.x||p.y!==pin.y){p.x=pin.x;p.y=pin.y}
  }
}
export const allRough=(points:Waypoint[])=>points.length>1&&points.slice(1).every(p=>p.rough);
export function scaleFor(points:Waypoint[],aspect:number,known:number,unit:MapScale['unit']):MapScale|undefined{
  const width=lengthOf(points,aspect);
  if(points.length!==2||!width||known<=0||!Number.isFinite(known/width))return;
  return {perWidth:known/width,unit};
}
export function describe(points:Waypoint[],aspect:number,scale?:MapScale,width?:number){
  if(!scale&&width)return +(lengthOf(points,aspect)*width).toFixed(1)+' px';
  if(!scale)return points.length+(points.length===1?' point':' points');
  const length=lengthOf(points,aspect)*scale.perWidth;
  return (length>0&&length<.01?'<0.01':Number(length.toFixed(2)))+' '+scale.unit;
}

const metres={ft:.3048,mi:1609.344,m:1,km:1000};
export function walking(scale?:MapScale):Pace{
  const metric=scale?.unit==='m'||scale?.unit==='km';
  return {unit:metric?'km':'mi',speed:metric?5:3,hours:8,rough:false};
}
export function validPace(p:Pace){
  return Number.isFinite(p.speed)&&p.speed>0&&Number.isInteger(p.hours)&&p.hours>=1&&p.hours<=24;
}
export function journey(points:Waypoint[],aspect:number,scale?:MapScale,pace=walking(scale)){
  if(!scale||points.length<2||!validPace(pace))return '';
  const distance=effortOf(points,aspect,pace.rough)*scale.perWidth*metres[scale.unit];
  const total=Math.max(1,Math.round(distance*60/(pace.speed*metres[pace.unit])));
  if(!distance||!Number.isSafeInteger(total))return '';
  const days=Math.floor(total/(pace.hours*60));
  const hours=Math.floor(total/60)%pace.hours;
  const mins=total%60;
  return [days?days+(days===1?' day':' days'):'',hours?hours+' hr':'',mins?mins+' min':''].filter(Boolean).join(' ');
}

/** The spot on the drawn line after this much effort. */
export function pointAt(points:Waypoint[],aspect:number,effort:number,rough=false):Dot{
  const lines=bends(points.map(p=>({x:p.x,y:p.y*aspect})));
  let gone=0;
  for(let i=1;i<points.length;i++){
    const length=stretch(points[i-1],points[i],aspect)*(rough||points[i].rough?2:1);
    if(length&&effort<=gone+length){
      // Steps along a curve bunch up near its ends, so measure along it.
      const [a,c,d,b]=lines[i-1],line=Array.from({length:33},(_,k)=>{
        const t=k/32,u=1-t,mix=(v:'x'|'y')=>u*u*u*a[v]+3*u*u*t*c[v]+3*u*t*t*d[v]+t*t*t*b[v];
        return {x:mix('x'),y:mix('y')};
      });
      const parts=line.slice(1).map((p,k)=>Math.hypot(p.x-line[k].x,p.y-line[k].y));
      let left=parts.reduce((n,v)=>n+v,0)*Math.max(0,(effort-gone)/length),k=0;
      while(k<31&&left>parts[k])left-=parts[k++];
      const t=parts[k]?Math.min(1,left/parts[k]):0;
      return {x:line[k].x+(line[k+1].x-line[k].x)*t,y:(line[k].y+(line[k+1].y-line[k].y)*t)/aspect};
    }
    gone+=length;
  }
  const {x,y}=points.at(-1)!;
  return {x,y};
}
/** Where each day on the road ends, on the drawn line. The last stop is the arrival, so it isn't a camp. */
export function camps(points:Waypoint[],aspect:number,scale?:MapScale,pace=walking(scale)):{x:number;y:number;day:number}[]{
  const day=dayReach(scale,pace);
  if(!day||points.length<2)return [];
  const out:{x:number;y:number;day:number}[]=[];
  // A camp a few steps from the end is only rounding.
  const total=effortOf(points,aspect,pace.rough);
  while(out.length<200&&(out.length+1)*day<total-day*.02)
    out.push({...pointAt(points,aspect,(out.length+1)*day,pace.rough),day:out.length+1});
  return out;
}
/** How far one day's travel reaches, as a fraction of the map's width. */
export function dayReach(scale?:MapScale,pace=walking(scale)){
  if(!scale||!validPace(pace))return 0;
  const reach=pace.speed*metres[pace.unit]*pace.hours/(scale.perWidth*metres[scale.unit]);
  return Number.isFinite(reach)?reach:0;
}
