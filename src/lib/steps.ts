// The steps and reward of a thread that has a note. They are the note's own checklist lines and
// Reward section, so nothing is stored twice and the thread and its note always agree.
import {WIKILINK} from './links.ts';

export interface Step {
  /** The words after the checkbox, without the session link. */ text:string;
  /** The same words as they stand in the note. */ raw:string;
  done:boolean;
  /** What happened: the lines indented under it. */ note:string;
  /** Title of the session it was finished in. */ session:string;
  line:number;
  /** Line after its last indented one. */ end:number;
}

const CHECK=/^(\s*(?:[-*+]|\d+[.)])\s+)\[([ xX])\]\s+(.*?)\s*$/;
const BULLET=/^\s*(?:[-*+]|\d+[.)])\s+/;
/** Older quests call them objectives. */
const HEADING=/^(?:steps?|objectives?)$/i;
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

export function readSteps(md:string):Step[]{
  const lines=readable(md.replaceAll('\r\n','\n'));
  const all:(Step&{own:boolean})[]=[];
  let own=false,level=0;
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    const head=/^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if(head){
      const named=HEADING.test(plain(head[2]).replace(/:$/,''));
      if(named||head[1].length<=level){own=named;level=head[1].length}
      continue;
    }
    const check=CHECK.exec(line);
    if(!check?.[3])continue;
    const done=check[2]!==' ',depth=indent(line),told:string[]=[];
    const session=done?SESSION.exec(check[3])?.[1].trim()??'':'';
    let end=i+1;
    while(end<lines.length&&lines[end].trim()&&indent(lines[end])>depth&&!CHECK.test(lines[end]))told.push(lines[end++].replace(BULLET,'').trim());
    all.push({own,raw:check[3],text:session?check[3].replace(SESSION,''):check[3],done,session,note:told.join('\n'),line:i,end});
    i=end-1;
  }
  // A note with a Steps heading means that list. Older notes can have their checklist anywhere.
  const listed=all.filter(o=>o.own);
  return (listed.length?listed:all).map(({own:_,...o})=>o);
}

/** The steps as the DM left them: `at` is the place of a step the note already had. */
export interface Row {at?:number;text:string}
const same=(a:Step[],b:Step[])=>a.length===b.length&&a.every((s,i)=>s.raw===b[i].raw&&s.done===b[i].done);
/** Work on the lines of a note whose steps are still the ones on screen. Undefined when they have changed. */
function change(md:string,seen:Step[],edit:(lines:string[],steps:Step[])=>void):string|undefined{
  const crlf=md.includes('\r\n'),lines=md.replaceAll('\r\n','\n').split('\n'),steps=readSteps(md);
  if(!same(steps,seen))return;
  edit(lines,steps);
  return lines.join(crlf?'\r\n':'\n');
}
/** Tick a step, or untick it. A session noted behind it comes off again. */
export const tick=(md:string,seen:Step[],at:number)=>change(md,seen,(lines,steps)=>{
  const s=steps[at];
  if(s)lines[s.line]=s.done?lines[s.line].replace(/\[[xX]\]/,'[ ]').trimEnd().replace(SESSION,''):lines[s.line].replace(/\[ \]/,'[x]');
});
/** Reword, remove and add steps. Whatever is written under a step stays with it. */
export function setSteps(md:string,seen:Step[],rows:Row[]):string|undefined{
  const clean=(t:string)=>t.replace(/\s+/g,' ').trim(),texts=new Map(rows.flatMap(r=>r.at===undefined?[]:[[r.at,clean(r.text)] as const]));
  const out=change(md,seen,(lines,steps)=>{
    for(const [i,s] of [...steps.entries()].reverse()){
      const text=texts.get(i);
      if(!text)lines.splice(s.line,s.end-s.line);
      else if(text!==s.raw)lines[s.line]=lines[s.line].replace(CHECK,(_,lead,mark)=>lead+'['+mark+'] '+text);
    }
  });
  return out===undefined?undefined:addSteps(out,rows.filter(r=>r.at===undefined).map(r=>r.text));
}
interface Head {at:number;level:number;name:string}
const heads=(seen:string[]):Head[]=>seen.flatMap((l,i)=>{const m=/^(#{1,6})\s+(.+?):?\s*#*\s*$/.exec(l);return m?[{at:i,level:m[1].length,name:plain(m[2])}]:[]});
/** Add steps after the last one, or under a new heading behind the goal. */
export function addSteps(md:string,texts:string[]):string{
  const items=texts.map(t=>t.replace(/\s+/g,' ').trim()).filter(Boolean).map(t=>'- [ ] '+t);
  if(!items.length)return md;
  const crlf=md.includes('\r\n'),body=md.replaceAll('\r\n','\n'),lines=body.split('\n'),headings=heads(readable(body));
  const own=headings.find(h=>HEADING.test(h.name));
  const last=readSteps(body).at(-1);
  if(last){
    const lead=/^\s*/.exec(lines[last.line])![0];
    lines.splice(last.end,0,...items.map(t=>lead+t));
  }else if(own)lines.splice(own.at+1,0,'',...items);
  else{
    const goal=headings.findIndex(h=>/^goals?$/i.test(h.name));
    const next=goal<0?undefined:headings.slice(goal+1).find(h=>h.level<=headings[goal].level);
    const level='#'.repeat(goal<0?2:headings[goal].level);
    const at=next?.at??lines.length;
    const gap=at>0&&lines[at-1].trim()?[''] :[];
    lines.splice(at,0,...gap,level+' Steps','',...items,...(next?['']:[]));
  }
  const out=lines.join('\n').replace(/^\n+/,'');
  return crlf?out.replaceAll('\n','\r\n'):out;
}

/** The lines right under the Reward heading. A smaller heading or a box below them is left out. */
function rewardLines(lines:string[]){
  const seen=readable(lines.join('\n')),all=heads(seen),head=all.find(h=>/^rewards?$/i.test(h.name));
  if(!head)return;
  let to=all.find(h=>h.at>head.at)?.at??lines.length;
  for(let i=head.at+1;i<to;i++)if(seen[i].startsWith('>'))to=i;
  return {from:head.at+1,to,seen};
}
export function readReward(md:string):string{
  const at=rewardLines(md.replaceAll('\r\n','\n').split('\n'));
  return at?at.seen.slice(at.from,at.to).join('\n').trim():'';
}
/** Write the reward in its section, keeping the writing prompt. A note without one gets it at the end. */
export function setReward(md:string,text:string):string{
  const crlf=md.includes('\r\n'),lines=md.replaceAll('\r\n','\n').split('\n'),at=rewardLines(lines);
  if(readReward(md)===text.trim())return md;
  if(at){
    const kept=lines.slice(at.from,at.to).filter((l,i)=>l.trim()&&!at.seen[at.from+i].trim());
    lines.splice(at.from,at.to-at.from,...kept,'',...(text.trim()?[text.trim(),'']:[]));
  }else lines.splice(0,lines.length,...(md.trim()?[lines.join('\n').trimEnd(),'']:[]),'## Reward','',text.trim(),'');
  const out=lines.join('\n');
  return crlf?out.replaceAll('\n','\r\n'):out;
}

/** What goes on the player screen: the current step and the ones behind it. Nothing still to come. */
export function playerPage(steps:Pick<Step,'text'|'done'|'note'>[]):string{
  const now=steps.find(o=>!o.done);
  const text=(s:string)=>plain(s).replace(/([\\`*_[\]<>#])/g,'\\$1');
  return [
    ...(now?['### ◆ '+text(now.text)]:[]),
    ...steps.filter(o=>o.done).reverse().map(o=>'**'+text(o.text)+'**'+(o.note?'\n\n'+o.note.split('\n').map(text).join('\n\n'):''))
  ].join('\n\n');
}
