// Coordinates are fractions of the image. Measure in image widths, independent
// of screen zoom, image resolution and the viewport aspect ratio.
// A stop can follow a pin. Rough marks difficult terrain on the stretch that ends at this stop.
export type Waypoint={x:number;y:number;pin?:string;rough?:boolean};
export type Pace={speed:number;unit:"mi"|"km";hours:number;rough:boolean};
export type MapRoute={pace?:Pace;id:string;name:string;points:Waypoint[];hidden?:boolean};
export type MapScale={perWidth:number;unit:'mi'|'km'|'ft'|'m'};

const stretch=(a:Waypoint,b:Waypoint,aspect:number)=>Math.hypot(b.x-a.x,(b.y-a.y)*aspect);
export function lengthOf(points:Waypoint[],aspect:number){
  let total=0;
  for(let i=1;i<points.length;i++)total+=stretch(points[i-1],points[i],aspect);
  return total;
}
// Half speed takes as long as covering the stretch twice.
function effortOf(points:Waypoint[],aspect:number,rough=false){
  let total=0;
  for(let i=1;i<points.length;i++)total+=stretch(points[i-1],points[i],aspect)*(rough||points[i].rough?2:1);
  return total;
}
type Place={id:string;x:number;y:number};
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
