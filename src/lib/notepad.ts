// Which sections are on the Notepad, in what order (setting `notepadLayoutV1`).
// What is written in them is saved apart, so taking a section off never deletes anything:
// `deskNotes` holds the main writing, `notepadDeskV1` the tasks, timeframes, rolls and extra writing.

export const LAYOUT_KEY='notepadLayoutV1';
export const PAD_KEY='notepadDeskV1';
export interface Pad {
  tasks:{id:string;text:string;done:boolean}[];time:string;results:string[];choices:string[];
  /** Extra writing, by section id. */ texts?:Record<string,string>;
}
/** `w: 2` is half width. Left out, the section is full width. */
export interface Placed {id:string;w?:2}
export interface Layout {items:Placed[];names:Record<string,string>}
export interface Section {
  id:string;name:string;icon:string;text:string;
  /** Always full width. */ fixed?:boolean;
  /** No heading on the page, so there is nothing to rename. */ plain?:boolean;
}
export const SECTIONS:Section[]=[
  {id:'main',name:'Writing',icon:'feather',plain:true,text:'A page to write on, like any other note.'},
  {id:'rolls',name:'Quick rolls',icon:'dices',plain:true,fixed:true,text:'Three roll tables of your choice.'},
  {id:'todo',name:'To-Do',icon:'list-checks',text:'Tasks to tick off.'},
  {id:'time',name:'Timeframes',icon:'hourglass',text:'Deadlines, arrivals and events to keep in mind.'},
  {id:'goals',name:'Players’ Personal Goals',icon:'users',text:'What each party member wants.'},
  {id:'events',name:'Random Events',icon:'sparkles',text:'Roll an event, a complication or a rumour.'},
];
/** More pages to write on. Their ids are `text:` and something unique. */
export const EXTRA='text:';
const known=(id:unknown):id is string=>typeof id==='string'&&(SECTIONS.some(s=>s.id===id)||id.startsWith(EXTRA)&&id.length>EXTRA.length);
export const section=(id:string):Section=>SECTIONS.find(s=>s.id===id)??{id,name:'Extra writing',icon:'feather',text:'Another place to write, with its own heading.'};

const items=(...ids:string[]):Placed[]=>ids.map(id=>id.endsWith('/2')?{id:id.slice(0,-2),w:2}:{id});
export const PRESETS:{name:string;items:Placed[]}[]=[
  {name:'Just a page',items:items('main')},
  {name:'Page and tools',items:items('main','rolls','todo/2','time/2','goals/2','events/2')},
  {name:'Original layout',items:items('rolls','todo','events','goals','time','main')},
];

/** A Notepad nobody arranged is just a page, plus the sections that already hold something. */
export function defaultLayout(pad?:Partial<Pad>|null):Layout{
  const list=items('main');
  if(pad?.tasks?.length)list.push({id:'todo',w:2});
  if(pad?.time?.trim())list.push({id:'time',w:2});
  return {items:list,names:{}};
}
export function readLayout(saved:unknown,pad?:Partial<Pad>|null):Layout{
  const raw=saved as Partial<Layout>|null|undefined;
  if(!raw||typeof raw!=='object'||!Array.isArray(raw.items))return defaultLayout(pad);
  const seen=new Set<string>(),out:Layout={items:[],names:{}};
  for(const item of raw.items){
    const id=item?.id;
    if(!known(id)||seen.has(id))continue;
    seen.add(id);
    out.items.push(item.w===2&&!section(id).fixed?{id,w:2}:{id});
  }
  for(const [id,name] of Object.entries(raw.names??{}))if(known(id)&&typeof name==='string'&&name.trim())out.names[id]=name;
  return out;
}
/** Move a section, or add it, in front of `before` or at the end. */
export function putSection(l:Layout,id:string,before:string|null=null):Layout{
  if(before===id)return l;
  const list=l.items.filter(p=>p.id!==id),at=before?list.findIndex(p=>p.id===before):-1;
  list.splice(at<0?list.length:at,0,l.items.find(p=>p.id===id)??{id});
  return {...l,items:list};
}
export const removeSection=(l:Layout,id:string):Layout=>({...l,items:l.items.filter(p=>p.id!==id)});
export const resizeSection=(l:Layout,id:string):Layout=>section(id).fixed?l:({...l,items:l.items.map(p=>p.id!==id?p:p.w?{id}:{id,w:2})});
export function renameSection(l:Layout,id:string,name:string):Layout{
  const names={...l.names};
  if(name.trim())names[id]=name.trim();else delete names[id];
  return {...l,names};
}
/** Sections that can be added. Extra writing that was taken off is offered again while it holds text. */
export function spareSections(l:Layout,texts:Record<string,string>={}):Section[]{
  const on=new Set(l.items.map(p=>p.id));
  return [...SECTIONS,...Object.keys(texts).filter(id=>known(id)&&texts[id].trim()).map(section)]
    .filter(s=>!on.has(s.id)).map(s=>({...s,name:l.names[s.id]??s.name}));
}
/** Add a line at the end of some writing, as its own paragraph. */
export const addLine=(text:string,line:string)=>text.trim()?text.replace(/\s+$/,'')+'\n\n'+line:line;
