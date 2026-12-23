// Which widgets are on the Dashboard, in what order and at what size (setting `deskLayoutV2`).
// One grid of equal cells. Widgets fill it in order, so there are no columns to look after.
import type {Kind} from './books.ts';

export const DESK_KEY='deskLayoutV2';
/** The four-place layout used before. Read once, when a campaign has no newer one, and never changed. */
export const OLD_DESK_KEY='deskLayoutV1';
export const ROW=84,GAP=14;
export const SIZES=['S','M','L'] as const;
export type Size=typeof SIZES[number];
/** Columns and rows it covers. */
export type Span=[cols:number,rows:number];
/** One widget on the page. The rest are that widget's own choices. */
export interface Placed {
  id:string;size:Size;
  /** Timer: what it is for, and its length in seconds. */ name?:string;secs?:number;
  /** Pinned note: the page. */ page?:string;
  /** Picture. */ src?:string;
  /** Quick names: which people. */ people?:string;
}
export type Desk=Placed[];
export interface DeskWidget {
  id:string;name:string;icon:string;text:string;
  /** One entry means one set size. Only widgets that show more when bigger have several. */ sizes:Partial<Record<Size,Span>>;
  /** The size it is added at. */ size:Size;
  /** The core module it belongs to. Switched off, the widget is hidden and keeps its place. */ module?:string;
  /** Only offered in this kind of book. */ only?:Kind;
  /** Can be added more than once. */ many?:boolean;
  /** A tool rather than a card: it gets a frame, a title and its own scrolling. */ tool?:boolean;
}
/** Pictures are settings of their own, named after this. */
export const PICTURE='deskPicture.';
/** Everyone with a table of first and family names. */
export const PEOPLES=['Human','Dwarf','Elf','Halfling','Gnome','Orc','Dragonborn'];
const one=(cols:number,rows:number)=>({sizes:{M:[cols,rows] as Span},size:'M' as Size});
export const DESK_WIDGETS:DeskWidget[]=[
  {id:'party',name:'Party',icon:'users',sizes:{S:[2,2],M:[4,2],L:[6,1]},size:'L',text:'Hit points, armour class and passive Perception.'},
  {id:'story',name:'The adventure',icon:'scroll-text',sizes:{M:[4,6],L:[6,9]},size:'M',only:'oneshot',text:'The one-shot note, ready to run from.'},
  {id:'threads',name:'Threads',icon:'message-square',sizes:{S:[2,4],M:[4,6],L:[6,6]},size:'M',module:'threads',text:'Open quests, tasks and promises.'},
  {id:'session',name:'Next session',icon:'feather',...one(2,3),text:'What you have planned, and what happened last time.'},
  {id:'calendar',name:'Calendar',icon:'calendar-days',sizes:{S:[1,2],M:[2,3],L:[2,6]},size:'M',text:'Today, today with the next events, or the whole month.'},
  {id:'initiative',name:'Initiative',icon:'swords',sizes:{S:[2,4],M:[2,6]},size:'M',module:'initiative',tool:true,text:'Track the fight without leaving the Dashboard.'},
  {id:'timer',name:'Timer',icon:'hourglass',...one(1,2),many:true,text:'Count down a turn, a break or a ritual. Add as many as you need.'},
  {id:'dice',name:'Dice',icon:'dices',...one(2,3),module:'dice',tool:true,text:'Roll any dice and keep a log.'},
  {id:'note',name:'Pinned note',icon:'pin',sizes:{S:[2,2],M:[2,4],L:[4,4]},size:'M',many:true,text:'Keep a note in view, and write in it here.'},
  {id:'picture',name:'Picture',icon:'image',sizes:{S:[2,2],M:[2,3],L:[4,6]},size:'M',many:true,text:'A map, a portrait or a handout.'},
  {id:'soundbar',name:'Soundbar',icon:'music',sizes:{S:[2,1],M:[2,6]},size:'S',module:'soundbar',text:'What is playing, or the whole music library.'},
  {id:'weather',name:'Weather',icon:'cloud-sun',...one(1,2),text:'Roll for the weather.'},
  {id:'rest',name:'Long rest',icon:'moon',...one(1,2),text:'Roll to see if anything disturbs the night.'},
  {id:'names',name:'Quick names',icon:'user-round',...one(2,2),text:'Names for people the party meets, from your roll tables.'},
  {id:'travel',name:'Travel',icon:'compass',...one(2,2),module:'travel',tool:true,text:'Pace and travel time.'},
  {id:'rules',name:'Rules',icon:'book-marked',...one(2,3),module:'rules',tool:true,text:'Look up conditions and rules.'},
  {id:'recent',name:'Recent and pinned',icon:'hourglass',...one(2,3),text:'Pages you wrote lately, or the ones you pinned.'},
  {id:'ideas',name:'Idea pad',icon:'feather',...one(2,3),text:'Write something down before it gets away.'},
  {id:'cast',name:'People and places',icon:'castle',sizes:{S:[2,3],M:[2,6]},size:'S',text:'Characters, places, creatures, items and quests in one list.'},
  {id:'sessions',name:'Sessions',icon:'scroll-text',...one(2,3),text:'Every session in order.'},
];
/** Widgets from community modules are saved as `module:` and the module's id. */
export const ADDED='module:';
/** Nobody knows how much a community module draws, so these can always be resized. */
export const ADDED_SIZES={sizes:{S:[2,3],M:[2,6],L:[4,6]} as Record<Size,Span>,size:'S' as Size};

/** The widget an entry stands for. Several timers are `timer:` and something of their own. */
export const kindOf=(id:string)=>id.startsWith(ADDED)?id:id.split(':')[0];
const find=(id:string)=>DESK_WIDGETS.find(w=>w.id===kindOf(id));
const sizesOf=(id:string)=>find(id)??ADDED_SIZES;

export function newPlaced(id:string,desk:Desk=[]):Placed{
  const w=sizesOf(id);
  let key=id;
  if('many' in w&&w.many){
    let n=1;
    while(desk.some(p=>p.id===id+':'+n))n++;
    key=id+':'+n;
  }
  return {id:key,size:w.size};
}
/** Written short: `threads`, `party S`. */
function list(...items:(string|Placed)[]):Desk{
  const out:Desk=[];
  for(const item of items){
    if(typeof item!=='string'){out.push({...newPlaced(item.id,out),...item,id:newPlaced(item.id,out).id});continue}
    const [id,size]=item.split(' ');
    out.push({...newPlaced(id,out),...(size?{size:size as Size}:{})});
  }
  return out;
}
export function defaultDesk(kind:Kind):Desk{
  if(kind==='oneshot')return list('party','story','cast M','ideas','dice','rules');
  if(kind==='adventure')return list('party','session','sessions','cast M','ideas','recent');
  return list('party','threads','session','calendar','recent','ideas','cast');
}
/** Layouts to start from. The first is what a new book opens with. */
export const STARTS:{name:string;text:string;desk:(kind:Kind)=>Desk}[]=[
  {name:'Prep',text:'The layout this book started with.',desk:defaultDesk},
  {name:'At the table',text:'Everything for running a session.',desk:kind=>list('party M',
    {id:'timer',size:'M',name:'Players decide',secs:300},{id:'timer',size:'M',name:'Break',secs:600},
    'initiative','note','dice','weather','rest','names','soundbar',kind==='oneshot'?'story':'threads','picture','rules')},
  {name:'Blank',text:'Start from nothing.',desk:()=>[]},
];

const known=(id:unknown,kind:Kind):id is string=>{
  if(typeof id!=='string')return false;
  if(id.startsWith(ADDED))return id.length>ADDED.length;
  const w=find(id);
  return !!w&&(!w.only||w.only===kind)&&(w.many?/^[a-z]+:\w+$/.test(id):id===w.id);
};
/** The saved layout, without unknown or repeated widgets. An added module that is missing keeps its place. */
export function readDesk(saved:unknown,kind:Kind,old?:unknown):Desk{
  if(!Array.isArray(saved))return readOld(old,kind)??defaultDesk(kind);
  const seen=new Set<string>(),out:Desk=[];
  for(const item of saved as Partial<Placed>[]){
    const id=item?.id;
    if(!known(id,kind)||seen.has(id))continue;
    seen.add(id);
    const w=sizesOf(id),p:Placed={id,size:item.size&&w.sizes[item.size]?item.size:w.size};
    for(const key of ['name','page','src','people'] as const)if(typeof item[key]==='string')p[key]=item[key];
    if(typeof item.secs==='number'&&item.secs>0)p.secs=item.secs;
    out.push(p);
  }
  return out;
}
/** Keep every widget somebody had placed: across the top, then the middle, the left and the right. */
function readOld(old:unknown,kind:Kind):Desk|undefined{
  if(!old||typeof old!=='object'||Array.isArray(old))return;
  const out:Desk=[];
  for(const zone of ['top','middle','left','right']){
    const items=(old as Record<string,unknown>)[zone];
    if(!Array.isArray(items))continue;
    for(const item of items){
      let id=item?.id;
      if(typeof id!=='string')continue;
      // The month and the short card with today's date are now one widget.
      const size:Size|undefined=id==='calendar'?'L':id==='today'?'M':item.w===2||item.w===3?'S':undefined;
      if(id==='today')id='calendar';
      const placed=newPlaced(id,out),same=out.find(p=>p.id===placed.id);
      if(!known(placed.id,kind))continue;
      if(same){if(size==='L')same.size='L';continue}
      out.push(size&&sizesOf(id).sizes[size]?{...placed,size}:placed);
    }
  }
  return out;
}

export const removeWidget=(d:Desk,id:string):Desk=>d.filter(p=>p.id!==id);
/** Move a widget, or add it, in front of `before` or at the end. */
export function putWidget(d:Desk,item:Placed,before:string|null=null):Desk{
  if(before===item.id)return d;
  const next=removeWidget(d,item.id),at=before?next.findIndex(p=>p.id===before):-1;
  next.splice(at<0?next.length:at,0,d.find(p=>p.id===item.id)??item);
  return next;
}
export const changeWidget=(d:Desk,id:string,change:Partial<Placed>):Desk=>d.map(p=>p.id===id?{...p,...change,id}:p);
/** One step earlier or later, past widgets that are hidden right now. */
export function stepWidget(d:Desk,id:string,by:1|-1,shown:(p:Placed)=>boolean=()=>true):Desk{
  const seen=d.filter(shown),i=seen.findIndex(p=>p.id===id),me=seen[i];
  if(!me||i+by<0||i+by>=seen.length)return d;
  return putWidget(d,me,by<0?seen[i-1].id:seen[i+2]?.id??null);
}

/** Six cells across when there is room, then four, then two. */
export const columnsFor=(width:number)=>!width||width>=900?6:width>=580?4:2;
/** Party cards wrap, so their widget is as tall as the party needs. */
export function partyRows(members:number,width:number,pairs=false){
  const card=222,gap=10,add=44;
  const each=Math.max(1,Math.floor((width+gap)/(card+gap)));
  // The middle size has two to a row, and no button to add another.
  const rows=(lines:number)=>Math.max(1,Math.ceil((lines*(76+gap)-gap+GAP)/(ROW+GAP)));
  if(pairs)return rows(Math.ceil(members/Math.min(2,each)));
  let lines=Math.max(1,Math.ceil(members/each));
  const last=members-(lines-1)*each;
  if(members&&last*(card+gap)+add>width)lines++;
  return rows(lines);
}
/** The cells a widget covers on a page this wide. */
export function spanOf(p:Placed,width:number,members=0):Span{
  const [cols,rows]=sizesOf(p.id).sizes[p.size]??[2,3],all=columnsFor(width),c=Math.min(cols,all);
  if(p.id==='party'&&p.size!=='S')return [c,partyRows(members,width?(width+GAP)*c/all-GAP:1100,p.size==='M')];
  return [c,rows];
}
