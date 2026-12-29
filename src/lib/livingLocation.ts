import type {Page,PageSummary} from './types';
import {settlements,type NoteLink} from './connections.ts';
import type {FactRow} from './api';
import type {Shop} from './tools/tableMath';
import {collectPeople} from './people.ts';
import {absDay,parseDate,validDate,fmtLong,type Calendar,type GDate} from './calendar.ts';
import {closed} from './threads.ts';
import {linkTitle,WIKILINK} from './links.ts';

export interface LocalContext {page:Page;maps:{id:string;name:string;pin?:string}[]}
export interface LocalRow {title:string;detail:string;note?:string;shop?:string;map?:string;pin?:string;day?:number;offset?:number}
export const categories={People:'users',Factions:'shield',Shops:'store',Threads:'message-square',Events:'calendar-days',Rumours:'message-square',Maps:'map',Places:'map-pin'} as const;
export type Category=keyof typeof categories;

// Read only the rumours section. Template prompts, checked lines and quoted callouts stay out.
export function rumours(body:string){
  const lines:{title:string;offset:number}[]=[];
  let next=0;
  let level=0,fence='';
  for(const raw of body.replace(/%%[\s\S]*?(?:%%|$)/g,v=>v.replace(/[^\n]/g,' ')).split('\n')){
    const offset=next;
    next+=raw.length+1;
    const line=raw.trim();
    if(fence){if(line.startsWith(fence))fence='';continue}
    const start=/^(```|~~~)/.exec(line);
    if(start){fence=start[1];continue}
    const heading=/^(#+)\s+(.+)$/.exec(line);
    if(heading){
      if(/^rumou?rs?$/i.test(heading[2]))level=heading[1].length;
      else if(heading[1].length<=level)level=0;
      continue;
    }
    if(!level||/^(?:>|<!--)/.test(line))continue;
    const text=line.replace(/^(?:[-*+]|\d+\.)\s*/,'').replace(/^\[ \]\s*/,'').trim();
    if(text&&!/^(?:\[[^\s]\]|~~)/.test(text))lines.push({offset,title:text.replace(WIKILINK,(_,title,alias)=>alias||title)});
  }
  return lines;
}

export function localDirectory({page,maps}:LocalContext,links:NoteLink[],pages:PageSummary[],types:Map<string,string>,
  facts:FactRow[],shops:Shop[],cal:Calendar,today:GDate){
  const out=new Map<Category,LocalRow[]>();
  const add=(key:Category,row:LocalRow)=>{
    if(!out.has(key))out.set(key,[]);
    out.get(key)!.push(row);
  };
  const type=(key:string)=>types.get(key)??key;
  const here=page.title.trim().toLowerCase();
  const fields=new Map<string,Record<string,unknown>>();
  for(const [id,key,value] of facts){
    if(!fields.has(id))fields.set(id,{});
    fields.get(id)![key]=value;
  }
  const value=(id:string,key:string)=>String(fields.get(id)?.[key]??'').trim();
  const names=(input:unknown)=>(Array.isArray(input)?input:[input]).map(v=>linkTitle(String(v??'')).toLowerCase()).filter(Boolean);
  const byId=new Map(links.map(link=>[link.page.id,link]));
  const now=absDay(cal,today);
  const controls=names(page.props.faction);
  // Follow contained districts and buildings, including nested shops. Never infer a
  // location from a passing reference in prose. A separate settlement has its own directory.
  const byTitle=new Map(pages.filter(p=>p.type_id===type('location')).map(p=>[p.title.toLowerCase(),p.id]));
  const otherTowns=new Set(pages.filter(p=>p.type_id===type('location')&&settlements.test(p.subtype)).map(p=>p.id));
  const children=new Map<string,string[]>();
  const inside=new Set([page.id]);
  for(const p of pages){
    if(p.type_id!==type('location')||p.id===page.id)continue;
    const linked=['Establishments','Places within','Settlements'].includes(byId.get(p.id)?.group??'');
    const parent=linked?page.id:p.parent_id||['settlement','location','region'].map(key=>byTitle.get(linkTitle(value(p.id,key)).toLowerCase())).find(Boolean);
    if(!parent)continue;
    if(!children.has(parent))children.set(parent,[]);
    children.get(parent)!.push(p.id);
  }
  for(const id of inside){
    for(const child of children.get(id)??[])if(!otherTowns.has(child))inside.add(child);
  }
  const people=collectPeople(pages,facts,type('character'),type('location'));
  for(const {page:p,place,role,kind,gone} of people){
    if(gone)continue;
    const inTown=place?place.toLowerCase()===here||inside.has(byTitle.get(place.toLowerCase())??''):byId.get(p.id)?.group==='Residents';
    if(inTown)add('People',{note:p.id,title:p.title,detail:[role||kind,place.toLowerCase()!==here?place:''].filter(Boolean).join(' · ')});
  }
  const stocks=new Map(shops.filter(s=>s.page).map(s=>[s.page,s]));
  for(const p of pages){
    if(p.id===page.id)continue;
    const link=byId.get(p.id);
    const tied=(...keys:string[])=>!!here&&keys.some(k=>names(fields.get(p.id)?.[k]).some(name=>name===here||inside.has(byTitle.get(name)??'')));
    const local=inside.has(p.parent_id??'')||tied('location','settlement');
    const status=value(p.id,'status');
    const base={note:p.id,title:p.title};
    if(p.type_id===type('faction')){
      const controlsHere=controls.includes(p.title.toLowerCase())||link?.reason==='Ruled by';
      const based=tied('base','headquarters');
      if(!controlsHere&&!based&&!local&&!tied('territory')&&link?.group!=='Local factions'&&link?.group!=='Owners')continue;
      const role=controlsHere?'Governs':based?'Headquarters':link?.group==='Owners'?'Owner':tied('territory')?'Territory':'Local presence';
      add('Factions',{...base,detail:[role,value(p.id,'influence'),value(p.id,'attitude')].filter(Boolean).join(' · ')});
    }else if(p.type_id===type('location')&&(inside.has(p.id)||local||tied('region')||['Establishments','Places within','Settlements'].includes(link?.group??''))){
      const shop=stocks.get(p.id);
      if((shop||/^(shop|tavern|inn|market)$/i.test(p.subtype))&&!closed(status)&&!/^destroyed$/i.test(status)){
        add('Shops',{...base,detail:shop?.keeper||p.subtype,shop:shop?.id});
      }else add('Places',{...base,detail:p.subtype});
    }else if(p.type_id===type('quest')&&(local||link?.group==='Local threads')&&!closed(status)&&!/^on hold$/i.test(status)){
      add('Threads',{...base,detail:status||'Open'});
    }else if(p.type_id===type('event')&&(local||link?.group==='Local events')){
      const d=parseDate(p.date),end=parseDate(p.end);
      if(!validDate(cal,d)||absDay(cal,d)>now)continue;
      const ongoing=validDate(cal,end)&&absDay(cal,end)>=now;
      add('Events',{...base,day:ongoing?now:absDay(cal,d),detail:ongoing?'Ongoing':fmtLong(cal,d)});
    }else if(/^rumou?r$/i.test(p.subtype)&&(local||link)&&!closed(status))add('Rumours',{...base,detail:p.summary});
  }
  const counts=new Map<string,number>();
  for(const m of maps)if(m.pin)counts.set(m.id,(counts.get(m.id)??0)+1);
  const numbers=new Map<string,number>();
  const seen=new Set<string>();
  for(const m of maps){
    if(!m.pin&&counts.has(m.id))continue;
    const id=JSON.stringify([m.id,m.pin]);
    if(seen.has(id))continue;
    seen.add(id);
    const n=(numbers.get(m.id)??0)+1;
    numbers.set(m.id,n);
    add('Maps',{map:m.id,pin:m.pin,title:m.name,detail:!m.pin?'Open map':counts.get(m.id)===1?'View pin':'Pin '+n});
  }
  for(const line of rumours(page.body))add('Rumours',{note:page.id,...line,detail:page.title});
  const sort=new Intl.Collator(undefined,{numeric:true});
  for(const rows of out.values())rows.sort((a,b)=>(b.day??0)-(a.day??0)||sort.compare(a.title,b.title));
  return out;
}
