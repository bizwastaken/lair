// Quest notes as a journal. Objectives are the checklist lines of the note itself, so
// nothing is stored twice and the Quest Board, Threads and the note always agree.
import type {PageSummary} from './types';
import {WIKILINK} from './links.ts';
import {closed} from './threads.ts';
import {calloutKind} from './callouts.ts';

export interface Objective {
  /** The words after the checkbox, without the session link. */ text:string;
  /** The same words as they stand in the note. */ raw:string;
  done:boolean;
  /** What happened: the lines indented under it. */ note:string;
  /** Title of the session it was finished in. */ session:string;
  line:number;
  /** Line after its last indented one. */ end:number;
}
export interface Quest {objectives:Objective[];goal:string;reward:string;leads:string[]}

const CHECK=/^(\s*(?:[-*+]|\d+[.)])\s+)\[([ xX])\]\s+(.*?)\s*$/;
const BULLET=/^\s*(?:[-*+]|\d+[.)])\s+/;
const SESSION=/\s+— \[\[([^\]|#]+)\]\]$/;
const indent=(line:string)=>/^\s*/.exec(line)![0].replace(/\t/g,'    ').length;
/** Text without link brackets, embeds or bold marks, for places that can't show Markdown. */
export const plain=(s:string)=>s.replace(/!?\[\[/g,'[[').replace(WIKILINK,(_,name,alias)=>alias||name).replace(/\*\*|__|~~/g,'').trim();

/** Every line with comments and code blanked out, so line numbers still match the note. */
function readable(body:string){
  let fence='';
  return body.replace(/%%[\s\S]*?(?:%%|$)/g,c=>c.replace(/[^\n]/g,'')).split('\n').map(line=>{
    const mark=/^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if(fence){if(mark?.startsWith(fence))fence='';return ''}
    if(mark){fence=mark;return ''}
    return line;
  });
}

/** `isSession` tells a session link added by the journal from a link the DM wrote. */
export function readQuest(md:string,isSession:(title:string)=>boolean=()=>true):Quest{
  const lines=readable(md.replaceAll('\r\n','\n'));
  const all:(Objective&{section:string})[]=[];
  const text:Record<string,string[]>={goal:[],reward:[],leads:[]};
  let section='',level=0,secret=false;
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    const head=/^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if(head){
      const name=/^(objectives?|goals?|rewards?|leads?)$/i.exec(plain(head[2]).replace(/:$/,''))?.[1].toLowerCase().replace(/s$/,'');
      if(name||head[1].length<=level){section=name??'';level=head[1].length}
      continue;
    }
    const check=CHECK.exec(line);
    if(check?.[3]){
      const done=check[2]!==' ',depth=indent(line),told:string[]=[];
      const session=done?SESSION.exec(check[3])?.[1].trim()??'':'';
      const known=session&&isSession(session)?session:'';
      let end=i+1;
      while(end<lines.length&&lines[end].trim()&&indent(lines[end])>depth&&!CHECK.test(lines[end]))told.push(lines[end++].replace(BULLET,'').trim());
      all.push({section,raw:check[3],text:known?check[3].replace(SESSION,''):check[3],done,session:known,note:told.join('\n'),line:i,end});
      i=end-1;
      continue;
    }
    // Private notes have a box of their own.
    secret=line.startsWith('>')&&(secret||calloutKind(/^>\s*\[!([\w-]+)\]/.exec(line)?.[1]??'')==='secret');
    if(secret)continue;
    if(section==='goal'||section==='reward')text[section].push(line);
    if(section==='lead'&&BULLET.test(line)&&line.replace(BULLET,'').trim())text.leads.push(line.replace(BULLET,'').trim());
  }
  // A note with an Objectives heading means that list. Older notes can have their checklist anywhere.
  const own=all.filter(o=>o.section==='objective');
  return {
    objectives:(own.length?own:all).map(({section:_,...o})=>o),
    goal:text.goal.join('\n').trim(),reward:text.reward.join('\n').trim(),leads:text.leads
  };
}

/** Which objective is meant, however the note has moved around it. */
export interface Which {raw:string;done:boolean;nth:number}
export function which(list:Objective[],o:Objective):Which{
  const same=list.filter(x=>x.raw===o.raw&&x.done===o.done);
  return {raw:o.raw,done:o.done,nth:same.indexOf(o)};
}
function change(md:string,at:Which,edit:(lines:string[],o:Objective)=>void):string|undefined{
  const crlf=md.includes('\r\n'),body=md.replaceAll('\r\n','\n');
  const o=readQuest(body).objectives.filter(x=>x.raw===at.raw&&x.done===at.done)[at.nth];
  if(!o)return;
  const lines=body.split('\n');
  edit(lines,o);
  const out=lines.join('\n');
  return crlf?out.replaceAll('\n','\r\n'):out;
}
/** Tick an objective, and link the session it happened in. Undefined when the note no longer has it. */
export const finish=(md:string,at:Which,session='')=>change(md,at,(lines,o)=>{
  lines[o.line]=lines[o.line].replace(/\[ \]/,'[x]').trimEnd()+(session?` — [[${session}]]`:'');
});
/** Untick it. Only a link to a session comes off again. */
export const reopen=(md:string,at:Which,session='')=>change(md,at,(lines,o)=>{
  const line=lines[o.line].replace(/\[[xX]\]/,'[ ]').trimEnd();
  lines[o.line]=session?line.replace(SESSION,''):line;
});
/** Write what happened under an objective, in place of what was there. */
export const tell=(md:string,at:Which,note:string)=>change(md,at,(lines,o)=>{
  const lead=/^\s*/.exec(lines[o.line])![0]+'  ';
  lines.splice(o.line+1,o.end-o.line-1,...note.split(/\r?\n/).map(s=>s.trim()).filter(Boolean).map(s=>lead+'- '+s));
});
/** Add objectives after the last one, or under a new heading behind the goal. */
export function addObjectives(md:string,texts:string[]):string{
  const items=texts.map(t=>t.replace(/\s+/g,' ').trim()).filter(Boolean).map(t=>'- [ ] '+t);
  if(!items.length)return md;
  const crlf=md.includes('\r\n'),body=md.replaceAll('\r\n','\n'),lines=body.split('\n'),seen=readable(body);
  const headings=seen.flatMap((l,i)=>{const m=/^(#{1,6})\s+(.+?):?\s*#*\s*$/.exec(l);return m?[{at:i,level:m[1].length,name:m[2].toLowerCase()}]:[]});
  const own=headings.find(h=>/^objectives?$/.test(h.name));
  const last=readQuest(body).objectives.at(-1);
  if(last){
    const lead=/^\s*/.exec(lines[last.line])![0];
    lines.splice(last.end,0,...items.map(t=>lead+t));
  }else if(own)lines.splice(own.at+1,0,'',...items);
  else{
    const goal=headings.findIndex(h=>/^goals?$/.test(h.name));
    const next=goal<0?undefined:headings.slice(goal+1).find(h=>h.level<=headings[goal].level);
    const level='#'.repeat(goal<0?2:headings[goal].level);
    const at=next?.at??lines.length;
    const gap=at>0&&lines[at-1].trim()?[''] :[];
    lines.splice(at,0,...gap,level+' Objectives','',...items,...(next?['']:[]));
  }
  const out=lines.join('\n').replace(/^\n+/,'');
  return crlf?out.replaceAll('\n','\r\n'):out;
}
/** A private note nobody but the DM sees. */
export const addSecret=(md:string,text:string)=>md.trimEnd()+(md.trim()?'\n\n':'')+'> [!secret]\n'+text.trim().split(/\r?\n/).map(l=>'> '+l).join('\n')+'\n';

/** What goes on the TV: the current objective and the story so far. Nothing still to come, and nothing private. */
export function playerPage(q:Quest,over=false):string{
  const now=over?undefined:q.objectives.find(o=>!o.done);
  const text=(s:string)=>plain(s).replace(/([\\`*_[\]<>#])/g,'\\$1');
  return [
    ...(now?['### ◆ '+text(now.text)]:[]),
    ...q.objectives.filter(o=>o.done).reverse().map(o=>'**'+text(o.text)+'**'+(o.note?'\n\n'+o.note.split('\n').map(text).join('\n\n'):''))
  ].join('\n\n');
}

// ----- the list -----

export const GROUPINGS=[['kind','Kind of quest'],['place','Where it happens'],['giver','Who gave it'],['status','Status']] as const;
export type Grouping=typeof GROUPINGS[number][0];
export const PARTS=[['next','What to do next, in the list'],['story','The story so far'],['secrets','Private notes'],['reward','Reward'],['links','Linked notes']] as const;
export type Part=typeof PARTS[number][0];
export interface JournalSettings {by:Grouping;hide:Part[];hideDone:boolean}
export const JOURNAL_KEY='questJournalV1';
export function readJournal(value:unknown):JournalSettings{
  const v=(value&&typeof value==='object'?value:{}) as Partial<Record<keyof JournalSettings,unknown>>;
  return {
    by:GROUPINGS.find(([id])=>id===v.by)?.[0]??'kind',
    hide:PARTS.map(([id])=>id).filter(id=>Array.isArray(v.hide)&&v.hide.includes(id)),
    hideDone:v.hideDone===true
  };
}

export interface QuestRow {page:PageSummary;status:string;place:string;giver:string;next:string}
export interface QuestGroup {label:string;rows:{row:QuestRow;depth:number;kids:number}[]}
export const kindLabel=(kind:string)=>!kind?'Other quests':/quests?$/i.test(kind)?kind.replace(/quest$/i,m=>m+'s'):kind+' quests';
/** Quests under headings, with quests inside quests below their parent. Finished ones come last. */
export function groupQuests(rows:QuestRow[],by:Grouping,kinds:string[]=[]):QuestGroup[]{
  const label=(r:QuestRow)=>by==='status'?r.status||'No status':closed(r.status)?'Finished':
    by==='place'?r.place||'No place yet':by==='giver'?r.giver||'Nobody yet':kindLabel(r.page.subtype);
  const order=['Active','On hold',...kinds.map(kindLabel)];
  const last=(l:string)=>['Other quests','No place yet','Nobody yet','No status'].includes(l)?1:l==='Finished'||by==='status'&&closed(l)?2:0;
  const place=(l:string)=>{const i=order.indexOf(l);return i<0?order.length:i};
  const names=[...new Set(rows.map(label))].sort((a,b)=>last(a)-last(b)||place(a)-place(b)||a.localeCompare(b));
  return names.map(name=>{
    const mine=rows.filter(r=>label(r)===name).sort((a,b)=>a.page.title.localeCompare(b.page.title,undefined,{numeric:true}));
    const ids=new Set(mine.map(r=>r.page.id)),seen=new Set<string>(),out:QuestGroup['rows']=[];
    const walk=(row:QuestRow,depth:number)=>{
      if(seen.has(row.page.id))return;
      seen.add(row.page.id);
      const kids=mine.filter(r=>r.page.parent_id===row.page.id&&!seen.has(r.page.id));
      out.push({row,depth,kids:kids.length});
      for(const kid of kids)walk(kid,depth+1);
    };
    for(const r of mine)if(!r.page.parent_id||!ids.has(r.page.parent_id))walk(r,0);
    // Two quests can each be set inside the other. List them all the same.
    for(const r of mine)walk(r,0);
    return {label:name,rows:out};
  });
}
