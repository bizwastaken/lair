import type {PageSummary} from './types';
import type {PartyDesk} from './party';
import {absDay,fmtLong,parseDate,validDate,type Calendar,type GDate} from './calendar.ts';

export const groups={
  Quest:['Quests','scroll-text'], Promise:['Promises','flag'], 'Loose end':['Loose ends','feather'],
  Task:['Tasks','check'], Objective:['Objectives','users'], Event:['Events','calendar-days']
} as const;
export type Kind=keyof typeof groups;
export type Source=[id:string,status:string,body:string];
export interface Thread {
  key:string;
  kind:Kind;
  text:string;
  note:PageSummary;
  detail:string;
  days?:number;
}
export const closed=(status:string)=>/^(?:done|complete[d]?|closed|failed|cancelled|canceled|resolved|abandoned|finished|archived|inactive|expired)$/i.test(status.trim());
export function noteThreads(md:string){return scan(md).map(({kind,text})=>({kind,text}))}

/** Tick a thread off in its note. Returns undefined when the note no longer lists it. */
export function finishLine(md:string,kind:Kind,text:string):string|undefined{
  const lines=md.split('\n');
  const found=scan(md).filter(t=>t.kind===kind&&t.text===text);
  for(const {line} of found){
    lines[line]=lines[line].replace(/^(\s*(?:>\s*)*)([-*+]\s+|\d+[.)]\s+)?(?:\[ \]\s+)?/,(_,lead,bullet)=>lead+(bullet??'- ')+'[x] ');
  }
  return found.length?lines.join('\n'):undefined;
}

function scan(md:string){
  const out:{kind:Kind;text:string;line:number}[]=[];
  const stack:{level:number;kind?:Kind}[]=[];
  let fence='';
  // Comments leave their line breaks behind, so every line keeps its number in the note.
  for(const [at,raw] of md.replace(/%%[\s\S]*?(?:%%|$)/g,c=>c.replace(/[^\n]/g,'')).split(/\r?\n/).entries()){
    const line=raw.replace(/^\s*(?:>\s*)+/,'').trim();
    if(fence){
      if(line.startsWith(fence)&&!line.replaceAll(fence[0],''))fence='';
      continue;
    }
    const start=/^(`{3,}|~{3,})/.exec(line);
    if(start){fence=start[1];continue}
    if(!line)continue;
    const header=/^(#{1,6})\s+(.+)$/.exec(line);
    if(header){
      const title=header[2].replace(/[*_:]+$/g,'').trim();
      const level=header[1].length;
      while(stack.length&&stack.at(-1)!.level>=level)stack.pop();
      const kind=/^(?:outstanding )?promises?$/i.test(title)?'Promise':
        /^(?:loose ends?|open threads?|unresolved threads?|unfinished business|open questions?)$/i.test(title)?'Loose end':stack.at(-1)?.kind;
      stack.push({level,kind});
      continue;
    }
    const bullet=/^(?:[-*+]|\d+[.)])\s+/.test(line);
    let text=line.replace(/^(?:[-*+]|\d+[.)])\s+/,'');
    const check=bullet&&/^\[(.)\](?:\s+|$)/.exec(text);
    if(check&&check[1]!==' ')continue;
    if(check)text=text.slice(check[0].length);
    const prefix=/^(?:\*\*)?(promise|thread|loose end):(?:\*\*)?\s*/i.exec(text);
    const tag=/(?:^|\s)#(promise|thread)(?=\s|$)/i.exec(text);
    const marker=prefix?.[1]??tag?.[1];
    const kind=marker?(marker.toLowerCase()==='promise'?'Promise':'Loose end'):
      stack.at(-1)?.kind??(check?'Task':undefined);
    if(!kind||(!marker&&!bullet))continue;
    if(prefix)text=text.slice(prefix[0].length);
    if(tag)text=text.replace(/(^|\s)#(?:promise|thread)(?=\s|$)/ig,' ');
    text=text.trim();
    if(text&&!/^~~.*~~$/.test(text))out.push({kind,text,line:at});
  }
  return out;
}

export function collectThreads(sources:Source[],pages:ReadonlyMap<string,PageSummary>,ids:Map<string,string>,
  members:Set<string>,party:PartyDesk|undefined,cal:Calendar,today:GDate){
  const entries=new Map<string,Thread>();
  const statusById=new Map(sources.map(([id,status])=>[id,status]));
  const now=absDay(cal,today);
  const add=(note:PageSummary,kind:Kind,text:string,detail:string,days?:number)=>{
    const key=JSON.stringify([note.id,kind,kind==='Quest'||kind==='Event'?'':text]);
    entries.set(key,{note,kind,text,detail,key,days});
  };
  for(const [id,status,body] of sources){
    const p=pages.get(id);
    if(!p)continue;
    const quest=p.type_id===(ids.get('quest')??'quest');
    const event=p.type_id===(ids.get('event')??'event');
    if((quest||event)&&closed(status))continue;
    if(quest)add(p,'Quest',p.title,[p.subtype,status||'Open'].filter(Boolean).join(' · '));
    if(event){
      const date=parseDate(p.date),end=parseDate(p.end);
      if(validDate(cal,date)){
        const days=absDay(cal,date)-now;
        if(days>=0||validDate(cal,end)&&absDay(cal,end)>=now){
          const when=days<0?'Ongoing':days===0?'Today':days===1?'Tomorrow':'In '+days+' days';
          add(p,'Event',p.title,when+' · '+fmtLong(cal,date),Math.max(0,days));
        }
      }
    }
    if(!/[#[:]/.test(body))continue;
    for(const item of noteThreads(body))add(p,item.kind,item.text,p.title);
  }
  for(const member of members){
    const p=pages.get(member);
    if(!p)continue;
    for(const goal of party?.objectives?.[member]??[]){
      if(goal.done)continue;
      const target=goal.note?pages.get(goal.note):undefined;
      if(target?.type_id===(ids.get('quest')??'quest'))continue;
      if(goal.note&&closed(statusById.get(goal.note)??''))continue;
      add(p,'Objective',target?target.title:goal.name,p.title);
    }
  }
  return [...entries.values()].sort((a,b)=>(a.days??Infinity)-(b.days??Infinity)||b.note.updated-a.note.updated||a.note.title.localeCompare(b.note.title));
}

export function planLine(t:Thread){
  const link='[['+t.note.title+']]';
  return '- '+(t.kind==='Quest'||t.kind==='Event'?link:t.text+' — '+link);
}
