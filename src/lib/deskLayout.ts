// Which widgets are on the Dashboard and where (setting `deskLayoutV1`).
// Four places, so the page fits any screen: a strip across the top, then left, middle and right.
import type {Kind} from './books.ts';

export const DESK_KEY='deskLayoutV1';
export const ZONES=['top','left','middle','right'] as const;
export type Zone=typeof ZONES[number];
/** `w` is how many of these fit side by side in a wide place. Left out, the widget is full width. */
export interface Placed {id:string;w?:2|3}
export type Desk=Record<Zone,Placed[]>;
export interface DeskWidget {
  id:string;name:string;icon:string;text:string;
  /** Where it goes when added with a click. */ zone:Zone;
  /** The core module it belongs to. Switched off, the widget is hidden and keeps its place. */ module?:string;
  /** Only offered in this kind of book. */ only?:Kind;
  /** A tool rather than a card: it gets a frame, a title and its own scrolling. */ tool?:boolean;
}
export const DESK_WIDGETS:DeskWidget[]=[
  {id:'party',name:'Party',icon:'users',zone:'top',text:'Hit points, armour class and passive Perception.'},
  {id:'story',name:'The adventure',icon:'scroll-text',zone:'middle',only:'oneshot',text:'The one-shot note, ready to run from.'},
  {id:'session',name:'Next session',icon:'feather',zone:'left',text:'What you have planned, and what happened last time.'},
  {id:'today',name:'Today',icon:'calendar-days',zone:'left',text:'The date, the moon and the next dated events.'},
  {id:'threads',name:'Threads',icon:'message-square',zone:'middle',module:'threads',text:'Open quests, tasks and promises.'},
  {id:'recent',name:'Recent and pinned',icon:'hourglass',zone:'right',text:'Pages you wrote lately, or the ones you pinned.'},
  {id:'ideas',name:'Idea pad',icon:'feather',zone:'right',text:'Write something down before it gets away.'},
  {id:'sessions',name:'Sessions',icon:'scroll-text',zone:'left',text:'Every session in order.'},
  {id:'cast',name:'People and places',icon:'castle',zone:'right',text:'Characters, places, creatures, items and quests in one list.'},
  {id:'calendar',name:'Calendar',icon:'calendar-days',zone:'right',tool:true,text:'The month, with what happens on each day.'},
  {id:'initiative',name:'Initiative',icon:'swords',zone:'right',module:'initiative',tool:true,text:'Track the fight without leaving the Dashboard.'},
  {id:'dice',name:'Dice',icon:'dices',zone:'right',module:'dice',tool:true,text:'Roll any dice and keep a log.'},
  {id:'soundbar',name:'Soundbar',icon:'music',zone:'right',module:'soundbar',tool:true,text:'Music and ambience.'},
  {id:'travel',name:'Travel',icon:'compass',zone:'right',module:'travel',tool:true,text:'Pace and travel time.'},
  {id:'rules',name:'Rules',icon:'book-marked',zone:'right',module:'rules',tool:true,text:'Look up conditions and rules.'},
  {id:'timer',name:'Timer',icon:'hourglass',zone:'right',tool:true,text:'Count down a turn, a break or a ritual.'},
];
/** Widgets from community modules are saved as `module:` and the module's id. */
export const ADDED='module:';

const desk=(top:string[],left:string[],middle:string[],right:string[]):Desk=>{
  const list=(ids:string[])=>ids.map(id=>({id}));
  return {top:list(top),left:list(left),middle:list(middle),right:list(right)};
};
export function defaultDesk(kind:Kind):Desk{
  if(kind==='oneshot')return desk(['party'],[],['story'],['cast','ideas']);
  if(kind==='adventure')return desk(['party'],[],['session','sessions'],['cast','ideas']);
  return desk(['party'],['session','today'],['threads'],['recent','ideas']);
}
/** The saved layout, without unknown or repeated widgets. An added module that is missing keeps its place. */
export function readDesk(saved:unknown,kind:Kind):Desk{
  if(!saved||typeof saved!=='object'||Array.isArray(saved))return defaultDesk(kind);
  const seen=new Set<string>(),out=desk([],[],[],[]);
  for(const zone of ZONES){
    const list=(saved as Record<string,unknown>)[zone];
    if(!Array.isArray(list))continue;
    for(const item of list){
      const id=item?.id,known=typeof id==='string'&&(id.startsWith(ADDED)||DESK_WIDGETS.some(w=>w.id===id&&(!w.only||w.only===kind)));
      if(!known||seen.has(id))continue;
      seen.add(id);
      out[zone].push(wide(zone)&&(item.w===2||item.w===3)?{id,w:item.w}:{id});
    }
  }
  return out;
}
export const wide=(zone:Zone)=>zone==='top'||zone==='middle';
export const zoneOf=(d:Desk,id:string)=>ZONES.find(z=>d[z].some(p=>p.id===id));
const without=(d:Desk,id:string):Desk=>Object.fromEntries(ZONES.map(z=>[z,d[z].filter(p=>p.id!==id)])) as Desk;
export const removeWidget=without;
/** Move a widget, or add it, in front of `before` or at the end of a place. */
export function putWidget(d:Desk,id:string,zone:Zone,before:string|null=null):Desk{
  if(before===id)return d;
  const old=ZONES.flatMap(z=>d[z]).find(p=>p.id===id),next=without(d,id);
  const list=[...next[zone]],at=before?list.findIndex(p=>p.id===before):-1;
  list.splice(at<0?list.length:at,0,old?.w&&wide(zone)?old:{id});
  return {...next,[zone]:list};
}
/** Full width, then half, then a third. */
export function resizeWidget(d:Desk,id:string):Desk{
  return Object.fromEntries(ZONES.map(z=>[z,d[z].map(p=>p.id!==id||!wide(z)?p:p.w===2?{id,w:3}:p.w===3?{id}:{id,w:2})])) as Desk;
}
