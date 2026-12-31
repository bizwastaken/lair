import type {PageSummary} from './types';
import type {PartyDesk} from './party';
import {readSteps} from './steps.ts';
import {absDay,fmtLong,parseDate,validDate,type Calendar,type GDate} from './calendar.ts';

export const groups={
  Thread:['Your threads','message-square'], Promise:['Promises','flag'], 'Loose end':['Loose ends','feather'],
  Task:['Tasks','check'], Objective:['Objectives','users'], Event:['Events','calendar-days']
} as const;
export type Kind=keyof typeof groups;
export type Source=[id:string,status:string,body:string,known?:boolean,giver?:string];
export interface Thread {
  key:string;
  kind:Kind;
  text:string;
  note:PageSummary;
  detail:string;
  days?:number;
  finished?:boolean;
  /** Only on a thread with a note of its own: what the note holds. */
  own?:{body:string;known:boolean;giver:string};
}
export const closed=(status:string)=>/^(?:done|complete[d]?|closed|failed|cancelled|canceled|resolved|abandoned|finished|archived|inactive|expired)$/i.test(status.trim());
/** Threads with a note of their own keep the key they had as quests, so pins and archived ones stay put. */
export const noteKey=(id:string)=>JSON.stringify([id,'Quest','']);
export function noteThreads(md:string,skip:ReadonlySet<number>=new Set()){return scan(md).filter(t=>!skip.has(t.line)).map(({kind,text})=>({kind,text}))}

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
  members:Set<string>,party:PartyDesk|undefined,cal:Calendar,today:GDate,includeFinished=false){
  const entries=new Map<string,Thread>();
  const statusById=new Map(sources.map(([id,status])=>[id,status]));
  const now=absDay(cal,today);
  const add=(note:PageSummary,kind:Kind,text:string,detail:string,days?:number,own?:Thread['own'])=>{
    const key=own?noteKey(note.id):JSON.stringify([note.id,kind,kind==='Event'?'':text]);
    entries.set(key,{note,kind,text,detail,key,days,own});
  };
  for(const [id,status,body,known=false,giver=''] of sources){
    const p=pages.get(id);
    if(!p)continue;
    const thread=p.type_id===(ids.get('quest')??'quest');
    const event=p.type_id===(ids.get('event')??'event');
    if((thread||event)&&closed(status)){
      // Keep the note itself available in Archived, even without replies.
      // Its checklist must never produce new open tasks.
      if(thread&&includeFinished){
        const key=noteKey(id);
        entries.set(key,{key,note:p,kind:'Thread',text:p.title,detail:[p.subtype,status].filter(Boolean).join(' · '),
          own:{body,known,giver},finished:true});
      }
      continue;
    }
    if(thread)add(p,'Thread',p.title,[p.subtype,status||'Open'].filter(Boolean).join(' · '),undefined,{body,known,giver});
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
    // The steps of a thread are ticked off inside it, not listed as tasks too.
    for(const item of noteThreads(body,new Set(thread?readSteps(body).map(s=>s.line):[])))add(p,item.kind,item.text,p.title);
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
