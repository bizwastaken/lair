// Coordinates are fractions of the image. Measure in image widths, independent
// of screen zoom, image resolution and the viewport aspect ratio.
export type Waypoint={x:number;y:number};
export type Pace={speed:number;unit:"mi"|"km";hours:number;rough:boolean};
export type MapRoute={pace?:Pace;id:string;name:string;points:Waypoint[];hidden?:boolean};
export type MapScale={perWidth:number;unit:'mi'|'km'|'ft'|'m'};

export function lengthOf(points:Waypoint[],aspect:number){
  let total=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    total+=Math.hypot(b.x-a.x,(b.y-a.y)*aspect);
  }
  return total;
}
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
  const distance=lengthOf(points,aspect)*scale.perWidth*metres[scale.unit];
  const total=Math.max(1,Math.round(distance*(pace.rough?2:1)*60/(pace.speed*metres[pace.unit])));
  if(!distance||!Number.isSafeInteger(total))return '';
  const days=Math.floor(total/(pace.hours*60));
  const hours=Math.floor(total/60)%pace.hours;
  const mins=total%60;
  return [days?days+(days===1?' day':' days'):'',hours?hours+' hr':'',mins?mins+' min':''].filter(Boolean).join(' ');
}
