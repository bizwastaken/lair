// Travelling a route a day at a time: how far the party gets, and what the dice say on the way.
import {lengthOf,effortOf,pointAt,dayReach,walking,type MapScale,type Pace,type Waypoint} from './routes.ts';
import type {Territory} from './atlas.ts';
import {passed as made,type Meal,type Test} from './survival.ts';

export type Check={roll:number;need:number;text?:string;
  /** Whether the lookout saw it coming. */
  seen?:Test};
export type Day={
  day:number;date:string;
  /** Where the day began, so it can be taken back. */
  from:number;trail?:number;x:number;y:number;
  weather?:string;passed?:string[];road?:Check;night?:Check;
  /** Finding the way, and the hours lost when it went wrong. */
  way?:{test:Test;lost:number};meal?:Meal;
};
export type Journey={
  name:string;points:Waypoint[];pace?:Pace;
  /** How much of the way is behind them, in the same measure as effortOf. */
  gone:number;days:Day[];
  /** Across open country, with no road to follow. */
  wild?:boolean;
};

export const speeds={slow:{name:'Slow',rate:.75,note:'Can travel stealthily'},normal:{name:'Normal',rate:1,note:''},fast:{name:'Fast',rate:1.25,note:'Worse at noticing danger'}} as const;
export type Speed=keyof typeof speeds;

// An encounter happens on this number or higher on a d20.
export const dangers={safe:{name:'Safe',need:20},normal:{name:'Normal',need:18},risky:{name:'Risky',need:15},deadly:{name:'Deadly',need:11}} as const;
export type Danger=keyof typeof dangers;

export const effort=(j:Pick<Journey,'points'|'pace'>,aspect:number)=>effortOf(j.points,aspect,j.pace?.rough);
export const spotOn=(j:Pick<Journey,'points'|'pace'>,aspect:number,at:number)=>pointAt(j.points,aspect,at,j.pace?.rough);
/** The stretch covered between two amounts of effort, as points on the drawn line. */
export function walked(j:Pick<Journey,'points'|'pace'>,aspect:number,from:number,to:number,step=.012){
  const n=Math.max(1,Math.min(120,Math.ceil((to-from)/step)));
  return Array.from({length:n+1},(_,i)=>spotOn(j,aspect,from+(to-from)*i/n));
}

/** How far one day takes them. Travel ends at the last stop. */
export function dayOn(j:Journey,aspect:number,scale:MapScale|undefined,speed:Speed,lost=0){
  const total=effort(j,aspect),pace=j.pace??walking(scale),reach=dayReach(scale,pace)*speeds[speed].rate*Math.max(.1,1-lost/pace.hours);
  if(!reach||j.gone>=total)return;
  // A few steps short is as good as there.
  const to=j.gone+reach>=total-reach*.02?total:j.gone+reach;
  const passed:string[]=[];
  for(let i=1;i<j.points.length-1;i++){
    const at=effortOf(j.points.slice(0,i+1),aspect,j.pace?.rough);
    if(at>j.gone+1e-9&&at<=to&&j.points[i].pin)passed.push(j.points[i].pin!);
  }
  return {to,arrived:to===total,passed,...spotOn(j,aspect,to)};
}
/** Whether the ground at a point on the way is marked as difficult. */
export function roughAt(j:Pick<Journey,'points'|'pace'>,aspect:number,at:number){
  const i=j.points.findIndex((_,n)=>n>0&&effortOf(j.points.slice(0,n+1),aspect,j.pace?.rough)>=at-1e-9);
  return !!j.pace?.rough||!!j.points[i]?.rough;
}
export function daysLeft(j:Journey,aspect:number,scale:MapScale|undefined,speed:Speed='normal'){
  const reach=dayReach(scale,j.pace??walking(scale))*speeds[speed].rate;
  return reach?Math.max(0,Math.ceil((effort(j,aspect)-j.gone)/reach-.02)):0;
}

/** The same way walked backwards. Rough ground belongs to a stretch, so it moves to the stretch's other end. */
export function reversed(points:Waypoint[]):Waypoint[]{
  return points.map((_,j)=>{
    const {rough:_rough,...stop}=points[points.length-1-j];
    return j&&points[points.length-j].rough?{...stop,rough:true}:stop;
  });
}
/** Set out from where the party stands: turn the route round if they are at its far end, and walk to the start if they are off it. */
export function setOut(points:Waypoint[],party:Waypoint|undefined,aspect:number):Waypoint[]{
  const copy=points.map(p=>({...p}));
  if(!party||copy.length<2)return copy;
  const far=(p:Waypoint)=>lengthOf([party,p],aspect);
  const way=far(copy.at(-1)!)<far(copy[0])?reversed(copy):copy;
  return far(way[0])>.004?[{x:party.x,y:party.y,...(party.pin&&{pin:party.pin})},...way]:way;
}

/** The territory under a spot. The smallest wins, so a haunted wood inside a kingdom counts as the wood. */
export function landAt(lands:Territory[],at:{x:number;y:number}):Territory|undefined{
  const area=(t:Territory)=>Math.abs(t.points.reduce((n,p,i)=>{const q=t.points[(i+1)%t.points.length];return n+p.x*q.y-q.x*p.y},0));
  const inside=(t:Territory)=>t.points.reduce((yes,p,i)=>{
    const q=t.points[(i+1)%t.points.length];
    return (p.y>at.y)!==(q.y>at.y)&&at.x<p.x+(q.x-p.x)*(at.y-p.y)/(q.y-p.y)?!yes:yes;
  },false);
  return lands.filter(t=>t.overlay!=='history'&&inside(t)).sort((a,b)=>area(a)-area(b))[0];
}

/** Northern seasons by month, stretched over calendars with more or fewer months. */
export function seasonOf(month:number,months=12){
  const m=Math.floor(month*12/Math.max(1,months));
  return m<2||m===11?'Winter':m<5?'Spring':m<8?'Summer':'Autumn';
}

const sum=(t:Test)=>t.roll+t.bonus;
const line=(label:string,c:Check|undefined)=>c?'- '+label+': '+(c.text??'nothing happens')+' (d20: '+c.roll+')'+(c.text&&c.seen?', '+(made(c.seen)?'seen coming':'a surprise')+' ('+sum(c.seen)+')':''):'';
export const lostText=(way:{lost:number})=>way.lost?'Lost for '+way.lost+(way.lost===1?' hour':' hours'):'Kept to the way';
export const mealText=(m:Meal)=>[m.test?(m.found?'Foraged '+m.found:'Found nothing to eat'):'',m.short?(m.ate?m.short+(m.short===1?' goes':' go')+' hungry':'Everyone goes hungry'):'Ate '+m.ate].filter(Boolean).join('. ');
/** The journey as Markdown, for session notes. */
export function journeyNotes(j:Journey,date:(iso:string)=>string,name:(pin:string)=>string){
  return ['## '+j.name,...j.days.map(d=>[
    '### Day '+d.day+', '+date(d.date),
    d.weather&&'- Weather: '+d.weather,
    d.passed?.some(name)&&'- Passed '+d.passed.map(name).filter(Boolean).join(', '),
    d.way&&'- '+lostText(d.way)+' ('+sum(d.way.test)+')',
    line('On the way',d.road),line('At night',d.night),
    d.meal&&'- Food: '+mealText(d.meal)
  ].filter(Boolean).join('\n'))].join('\n\n')+'\n';
}
