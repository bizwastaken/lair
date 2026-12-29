// A one-shot is one note. Its page shows the note a scene at a time, read from the note's own headings,
// so the same text still opens as an ordinary note. Nothing here drops text it doesn't recognise.
import {written} from './sessions.ts';

export interface Part {/** The heading as written. */ line:string;name:string;/** Everything under it, untouched. */ text:string;/** Nothing under it, not even an empty line. */ bare?:boolean}
export interface Cut {lead:string;/** The first heading starts the text. */ bare?:boolean;parts:Part[]}

/** Split at one level of heading. Headings inside code are text. `glue` gives back exactly what went in. */
export function cut(body:string,level:number):Cut{
  const head=new RegExp('^#{'+level+'}\\s+(.*?)\\s*$'),parts:Part[]=[],lead:string[]=[];
  let fence=false,into=lead;
  const texts:string[][]=[];
  for(const line of body.replace(/\r\n/g,'\n').split('\n')){
    if(/^\s*(```|~~~)/.test(line))fence=!fence;
    const m=!fence&&head.exec(line);
    if(m){parts.push({line,name:m[1],text:''});texts.push(into=[])}
    else into.push(line);
  }
  parts.forEach((p,i)=>{p.text=texts[i].join('\n');p.bare=!texts[i].length});
  return {lead:lead.join('\n'),bare:!lead.length,parts};
}
export const glue=({lead,bare,parts}:Cut)=>[...lead||!bare||!parts.length?[lead]:[],...parts.map(p=>p.text||!p.bare?p.line+'\n'+p.text:p.line)].join('\n');

const PROMPT=/^\s*(%%\?.*?%%)[^\S\n]*(?:\n|$)/;
const promptOf=(text:string)=>PROMPT.exec(text)?.[1]??'';
/** The question a new section asks, for its empty box. */
export const question=(text='')=>promptOf(text).replace(/^\s*%%\?\s*|\s*%%$/g,'');
/** Words typed in one box stay in it: a heading can't start another scene, and an open code block can't swallow the rest. */
export function contain(words:string,level:number){
  let fence='';
  const lines=words.split('\n').map(l=>{
    const m=/^\s*(```|~~~)/.exec(l);
    if(m)fence=fence?'':m[1];
    return fence||m?l:l.replace(/^(#{1,6})(?=\s)/,h=>'#'.repeat(Math.max(h.length,level)));
  });
  return lines.join('\n')+(fence?'\n'+fence:'');
}
/** What was written under a heading, without its prompt. */
export const content=(text:string)=>text.replace(PROMPT,'').trim();
const fill=(p:Part,words:string):Part=>({...p,text:[promptOf(p.text),words.trim()&&'\n'+contain(words.trim(),3),''].filter((v,i)=>v||i===2).join('\n')});
/** Empty bullets, tick boxes and labelled lines are places to write, not writing. */
export const isWritten=(text:string)=>!!written(text.replace(/^>? *[-*](?: \[[ xX]\])?(?: \*\*[^*]+:\*\*)?[^\S\n]*$/gm,'')).trim();

export type Role='premise'|'opening'|'scenes'|'clock'|'people'|'secrets';
const ROLES:[Role,RegExp,string][]=[
  ['premise',/^premise$/i,'Premise'],['opening',/^opening(?: scene)?$/i,'Opening Scene'],['scenes',/^scenes$/i,'Scenes'],
  ['clock',/^(?:escalation|if nobody stops (?:them|him|her|it))$/i,'If Nobody Stops Them'],
  ['people',/^(?:key npcs|people|characters)$/i,'People'],['secrets',/^secrets(?: (?:and|&) clues)?$/i,'Secrets and Clues'],
];
export const roleOf=(name:string)=>ROLES.find(r=>r[1].test(name))?.[0];
const find=(c:Cut,role:Role)=>c.parts.findIndex(p=>roleOf(p.name)===role);
export function partOf(body:string,role:Role):Part|undefined{
  const c=cut(body,2);
  return c.parts[find(c,role)];
}
/** Write one section, adding it in its usual place when the note doesn't have it. */
export function setPart(body:string,role:Role,words:string):string{
  const c=cut(body,2);
  let at=find(c,role);
  if(at<0){
    if(!words.trim())return body;
    const order=ROLES.findIndex(r=>r[0]===role);
    const after=c.parts.findLastIndex(p=>{const r=roleOf(p.name);return !!r&&ROLES.findIndex(v=>v[0]===r)<order});
    at=after+1;
    if(at)c.parts[at-1]={...c.parts[at-1],text:c.parts[at-1].text.trimEnd()+'\n'};
    else if(c.lead.trim())c.lead=c.lead.trimEnd()+'\n';
    c.parts.splice(at,0,{line:'## '+ROLES[order][2],name:ROLES[order][2],text:''});
  }
  c.parts[at]=fill(c.parts[at],words);
  return glue(c);
}
/** Written sections with no place of their own, such as Climax, Puzzle or the DM's headings. */
export const extras=(body:string)=>cut(body,2).parts.map((p,at)=>({...p,at})).filter(p=>!roleOf(p.name)&&isWritten(p.text));
export function setExtra(body:string,at:number,words:string){
  const c=cut(body,2);
  if(!c.parts[at])return body;
  c.parts[at]=fill(c.parts[at],words);
  return glue(c);
}

// ----- scenes -----

const inside=(body:string):Cut=>cut(partOf(body,'scenes')?.text??'',3);
function putScenes(body:string,c:Cut):string{
  const all=cut(body,2),at=find(all,'scenes');
  if(at<0)return putScenes(setPart(body,'scenes','x'),c);
  all.parts[at]={...all.parts[at],text:glue(c)};
  return glue(all);
}
export const scenes=(body:string)=>inside(body).parts;
/** Words above the first scene, such as an older outline's table. */
export const scenesLead=(body:string)=>{const lead=inside(body).lead;return isWritten(lead)?content(lead):''};
/** "Scene 2: The caves" is shown as The caves, beside its number. */
export const sceneName=(p:Part)=>p.name.replace(OR,'').replace(/^scene\s+\d+\s*[:.–-]\s*(?=\S)/i,'');

// Scenes run in order. A heading that starts with "Or:" is another way through the same step,
// so a one-shot without any is a plain list and a branching one still reads well as a note.
const OR=/^or\s*:\s*/i;
const FINAL=/^(?:final scene|climax)$/i;
export interface Stop {at:number;name:string;/** 2, or 2a and 2b when there is a choice. */ number:string;alt:boolean}
export function steps(body:string):Stop[][]{
  const out:Stop[][]=[];
  scenes(body).forEach((p,at)=>{
    const alt=OR.test(p.name)&&!!out.length,stop={at,name:sceneName(p),number:'',alt};
    if(alt)out.at(-1)!.push(stop);else out.push([stop]);
  });
  out.forEach((s,i)=>s.forEach((v,j)=>v.number=(i+1)+(s.length>1?String.fromCharCode(97+j%26):'')));
  return out;
}
const LEADS=/^leads to$/i;
/** Where a scene goes: the scenes its "Leads to" line names, or everything in the next step. */
export function leadsTo(body:string,at:number):{chosen:boolean;stops:Stop[]}{
  const all=steps(body),i=all.findIndex(s=>s.some(v=>v.at===at)),part=scenes(body)[at];
  if(i<0||!part)return {chosen:false,stops:[]};
  const names=(readScene(part.text).facts.find(f=>LEADS.test(f.label))?.text??'').split(';').map(n=>n.trim().toLowerCase()).filter(Boolean);
  const stops=all.flat().filter(v=>v.at!==at&&names.includes(v.name.toLowerCase()));
  return stops.length?{chosen:true,stops}:{chosen:false,stops:all[i+1]??[]};
}
/** The scenes that lead to this one. A scene nothing leads to still follows the part before it. */
export function comesFrom(body:string,at:number):Stop[]{
  const all=steps(body),i=all.findIndex(s=>s.some(v=>v.at===at));
  const from=all.slice(0,Math.max(0,i)).flat().filter(s=>leadsTo(body,s.at).stops.some(v=>v.at===at));
  return from.length?from:all[i-1]??[];
}
/** Choose where a scene leads. None goes back to simply the next step. */
export function setLeads(body:string,at:number,names:string[]):string{
  const part=scenes(body)[at];
  if(!part)return body;
  const {facts,rest}=readScene(part.text),kept=facts.filter(f=>!LEADS.test(f.label));
  return setScene(body,at,writeScene(names.length?[...kept,{label:'Leads to',text:names.join('; ')}]:kept,rest));
}
export const isLeads=(f:Fact)=>LEADS.test(f.label);

/** Add a scene to the end, before the final one. With `beside`, it is another way through that scene's step. */
export function addScene(body:string,name:string,beside?:number):{body:string;at:number}{
  const c=inside(body),line=steps(body);
  if(!isWritten(c.lead))c.lead=c.lead.trim()?promptOf(c.lead)+'\n':'';
  const step=beside===undefined?undefined:line.find(s=>s.some(v=>v.at===beside));
  const last=line.at(-1)?.[0];
  const at=step?step.at(-1)!.at+1:last&&FINAL.test(last.name)?last.at:c.parts.length;
  if(step)name='Or: '+name.trim();
  const before=c.parts[at-1];
  if(before)c.parts[at-1]={...before,text:before.text.trimEnd()+'\n'};
  c.parts.splice(at,0,{line:'### '+name.trim(),name:name.trim(),text:SCENE.map(f=>`- **${f.label}:** `).join('\n')+'\n'});
  return {body:putScenes(body,c),at};
}
export function setScene(body:string,at:number,text:string){
  const c=inside(body);
  if(!c.parts[at])return body;
  c.parts[at]={...c.parts[at],text:contain(text.trimEnd(),4)+'\n'};
  return putScenes(body,c);
}
const named=(p:Part,name:string):Part=>({...p,line:'### '+name,name});
export function renameScene(body:string,at:number,to:string){
  const c=inside(body),part=c.parts[at],name=to.replace(/[;\n]/g,' ').trim();
  if(!part||!name)return body;
  const old=sceneName(part).toLowerCase();
  c.parts[at]=named(part,(OR.test(part.name)?'Or: ':'')+name);
  // Scenes that lead here follow the new name.
  c.parts=c.parts.map(p=>{
    const {facts,rest}=readScene(p.text),lead=facts.find(isLeads);
    const names=lead?.text.split(';').map(n=>n.trim())??[];
    if(!lead||!names.some(n=>n.toLowerCase()===old))return p;
    lead.text=names.map(n=>n.toLowerCase()===old?name:n).join('; ');
    return {...p,text:writeScene(facts,rest)+'\n'};
  });
  return putScenes(body,c);
}
/** Move a whole step, with every way through it. */
export function moveStep(body:string,from:number,to:number){
  const c=inside(body),order=steps(body);
  if(!order[from]||!order[to])return body;
  order.splice(to,0,...order.splice(from,1));
  c.parts=order.flat().map(v=>({...c.parts[v.at],text:c.parts[v.at].text.trimEnd()+'\n'}));
  return putScenes(body,c);
}
/** Turn a scene into another way through the step before it, or back into a step of its own. */
export function setAlternative(body:string,at:number,alt:boolean){
  const c=inside(body),part=c.parts[at];
  if(!part||!at)return body;
  c.parts[at]=named(part,(alt?'Or: ':'')+part.name.replace(OR,''));
  return putScenes(body,c);
}
export function removeScene(body:string,at:number){
  const c=inside(body),[gone]=c.parts.splice(at,1),next=c.parts[at];
  // Another way through the step takes its place.
  if(gone&&!OR.test(gone.name)&&next&&OR.test(next.name))c.parts[at]=named(next,next.name.replace(OR,''));
  return putScenes(body,c);
}

export interface Fact {/** As the note has it. */ label:string;text:string}
/** The lines every scene has, and the names older outlines used for them. */
export const SCENE:{label:string;was:RegExp;hint:string}[]=[
  {label:'Where',was:/^(?:where|location|place)$/i,hint:'The place this scene happens.'},
  {label:'How long',was:/^(?:how long|duration|time|minutes)$/i,hint:'A rough time, such as 30 min.'},
  {label:'What happens',was:/^(?:what happens|summary|setup)$/i,hint:'What the party finds, and who is there.'},
  {label:'If they’re stuck',was:/^(?:if they['’]re stuck|hints?)$/i,hint:'A clue you can hand them.'},
  {label:'If it goes wrong',was:/^(?:if it goes wrong|complications?)$/i,hint:'What makes it worse.'},
];
export const usual=(label:string)=>SCENE.find(f=>f.was.test(label))?.label??label;
/** A scene's labelled lines, and everything else written in it. */
export function readScene(text:string):{facts:Fact[];rest:string}{
  const facts:Fact[]=[],rest:string[]=[];
  let open:string[]|undefined,fence=false;
  const close:(()=>void)[]=[];
  for(const line of text.split('\n')){
    const m=!fence&&/^[-*] \*\*([^*]+?):\*\*[^\S\n]?(.*)$/.exec(line);
    if(m){
      const lines=[m[2]],fact={label:m[1],text:''};
      open=lines;facts.push(fact);close.push(()=>fact.text=lines.join('\n').trimEnd());
    }else if(open&&!fence&&(/^ {2}/.test(line)||!line.trim()))open.push(line.slice(2));
    else{
      open=undefined;
      if(/^\s*(```|~~~)/.test(line))fence=!fence;
      rest.push(line);
    }
  }
  close.forEach(f=>f());
  return {facts,rest:content(rest.join('\n'))};
}
export const writeScene=(facts:Fact[],rest:string)=>[
  facts.map(f=>`- **${f.label}:** `+f.text.replace(/\n(?=[^\n])/g,'\n  ')).join('\n'),rest.trim()&&(facts.length?'\n':'')+rest.trim(),
].filter(Boolean).join('\n');
/** For writing: the usual lines in order, then any others the scene has. */
export function allFacts(facts:Fact[]):Fact[]{
  const left=[...facts];
  const base=SCENE.map(f=>{
    const i=left.findIndex(v=>f.was.test(v.label));
    return i<0?{label:f.label,text:''}:left.splice(i,1)[0];
  });
  return [...base,...left];
}

// ----- callouts, people and secrets -----

/** Take the first callout of one kind out of some text, so its words can have a box of their own. */
export function takeCallout(text:string,kind:string):{head:string;inner:string;rest:string}{
  const lines=text.split('\n'),at=lines.findIndex(l=>new RegExp('^> *\\[!'+kind+'\\]','i').test(l));
  if(at<0)return {head:'',inner:'',rest:text.trim()};
  let end=at+1;
  while(end<lines.length&&/^>/.test(lines[end]))end++;
  return {head:lines[at],inner:lines.slice(at+1,end).map(l=>l.replace(/^> ?/,'')).join('\n').trim(),
    rest:[...lines.slice(0,at),...lines.slice(end)].join('\n').replace(/\n{3,}/g,'\n\n').trim()};
}
export const callout=(head:string,inner:string)=>head+'\n'+(inner.trim()||'').split('\n').map(l=>('> '+l).trimEnd()).join('\n');

export interface Person {name:string;linked:boolean;text:string}
export function people(text:string):{list:Person[];rest:string}{
  const list:Person[]=[],rest:string[]=[];
  let last:Person|undefined;
  for(const line of content(text).split('\n')){
    const m=/^[-*] (?:\*\*(?:\[\[([^\]|]+)(?:\|[^\]]*)?\]\]|([^*]+?)):?\*\*|\[\[([^\]|]+)(?:\|[^\]]*)?\]\])[\s:–—-]*(.*)$/.exec(line);
    if(m)list.push(last={name:(m[1]??m[2]??m[3]).replace(/:$/,'').trim(),linked:!m[2],text:m[4]});
    else if(last&&/^ {2,}\S/.test(line))last.text+='\n'+line.trim();
    else{last=undefined;rest.push(line)}
  }
  return {list,rest:rest.join('\n').trim()};
}
const TASK=/^(\s*[-*] \[)([ xX])(\] ?)(.*)$/;
export interface Secret {line:number;done:boolean;text:string}
export function secrets(text:string):{list:Secret[];rest:string}{
  const list:Secret[]=[],rest:string[]=[];
  text.split('\n').forEach((l,line)=>{
    const m=TASK.exec(l);
    if(!m)rest.push(l);
    else if(m[4].trim())list.push({line,done:m[2]!==' ',text:m[4]});
  });
  return {list,rest:content(rest.join('\n'))};
}
export function tick(body:string,line:number):string{
  const c=cut(body,2),at=find(c,'secrets');
  if(at<0)return body;
  const lines=c.parts[at].text.split('\n');
  lines[line]=lines[line]?.replace(TASK,(_,a,x,b,t)=>a+(x===' '?'x':' ')+b+t);
  c.parts[at]={...c.parts[at],text:lines.join('\n')};
  return glue(c);
}

/** An Obsidian encounter block reads as a short list of who is there. */
export const readable=(text:string)=>text.replace(/^```encounter[^\S\n]*\n([\s\S]*?)^```[^\S\n]*$/gm,(_,code:string)=>{
  const name=/^name:\s*(.+)$/m.exec(code)?.[1].trim();
  const foes=[...code.matchAll(/^\s*-\s*(?:(\d+)\s*:\s*)?([^\n:]+?)\s*$/gm)].map(m=>(m[1]??1)+' × '+m[2]);
  return callout('> [!combat] '+(name||'Encounter'),foes.join('\n\n'));
});
