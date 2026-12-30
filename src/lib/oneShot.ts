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
  ['premise',/^premise$/i,'Premise'],['opening',/^(?:opening(?: scene)?|strong start)$/i,'Strong Start'],['scenes',/^(?:potential )?scenes$/i,'Potential Scenes'],
  ['clock',/^(?:escalation|if nobody stops (?:them|him|her|it))$/i,'If Nobody Stops Them'],
  ['people',/^(?:(?:important|key) npcs|people|characters)$/i,'People'],['secrets',/^secrets(?: (?:and|&) clues)?$/i,'Secrets and Clues'],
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
const SIDE=/^(?:scenes|clock|people|secrets)$/;
/** The opening is everything before the scenes that has no place of its own beside them. */
function openingAt(c:Cut):number[]{
  const scenes=find(c,'scenes');
  return c.parts.flatMap((p,i)=>{
    const role=roleOf(p.name);
    return role?SIDE.test(role)?[]:[i]:i<scenes?[i]:[];
  });
}
export function opening(body:string){
  const c=cut(body,2);
  return glue({...c,parts:openingAt(c).map(i=>c.parts[i])}).replace(/^\n+|\n+$/g,'');
}
/** Write the opening as one piece of note. A heading that belongs beside the scenes stays a subheading in here. */
export function setOpening(body:string,words:string){
  const c=cut(body,2),own=openingAt(c),next=cut(contain(words.replace(/\n+$/,''),1)+'\n',2);
  next.parts=next.parts.map(p=>SIDE.test(roleOf(p.name)??'')?{...p,line:'#'+p.line}:p);
  const at=own[0]??0,rest=c.parts.filter((_,i)=>!own.includes(i));
  return glue({lead:next.lead,bare:next.bare,parts:[...rest.slice(0,at),...next.parts,...rest.slice(at)]});
}
/** Written sections after the scenes with no place of their own, such as Climax, Puzzle or the DM's headings. */
export function extras(body:string,open=''){
  const c=cut(body,2),own=openingAt(c);
  return c.parts.map((p,at)=>({...p,at})).filter(p=>!own.includes(p.at)&&!roleOf(p.name)&&(p.name===open||isWritten(p.text)));
}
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
  const names=(readScene(part.text).facts.find(isLeads)?.text??'').split(';').map(n=>n.trim().toLowerCase()).filter(Boolean);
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
  const {facts,rest}=readScene(part.text),kept=facts.filter(f=>!isLeads(f));
  return setScene(body,at,writeScene(names.length?[...kept,{label:'Leads to',text:names.join('; ')}]:kept,rest));
}

/** Add a scene to the end, before the final one. With `beside`, it is another way through that scene's step. */
export function addScene(body:string,name:string,beside?:number):{body:string;at:number}{
  const c=inside(body),line=steps(body);
  if(!isWritten(c.lead)&&content(c.lead).split('\n').every(line=>!line.trim()||line.trim().startsWith('|'))){
    c.lead=c.lead.trim()?promptOf(c.lead)+'\n':'';
  }
  const step=beside===undefined?undefined:line.find(s=>s.some(v=>v.at===beside));
  const last=line.at(-1)?.[0];
  const at=step?step.at(-1)!.at+1:last&&FINAL.test(last.name)?last.at:c.parts.length;
  if(step)name='Or: '+name.trim();
  const before=c.parts[at-1];
  if(before)c.parts[at-1]={...before,text:before.text.trimEnd()+'\n'};
  c.parts.splice(at,0,{line:'### '+name.trim(),name:name.trim(),text:blankScene()});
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
/** The short facts shown in the box beside a scene, and the names older outlines used for them. */
export const FACTS:{label:string;was:RegExp;hint:string}[]=[
  {label:'Where',was:/^(?:where|location|place)$/i,hint:'Add a place'},
  {label:'How long',was:/^(?:how long|duration|time|minutes)$/i,hint:'Such as 30 min'},
];
/** The headings a scene starts with. Older outlines had these as labelled lines, so those open as headings too. */
export const SCENE:{label:string;was:RegExp;hint:string}[]=[
  {label:'What happens',was:/^(?:what happens|summary|setup)$/i,hint:'What does the party find, and who is there?'},
  {label:'If they’re stuck',was:/^(?:if they['’]re stuck|hints?)$/i,hint:'What clue can you hand them?'},
  {label:'If it goes wrong',was:/^(?:if it goes wrong|complications?)$/i,hint:'What makes it worse?'},
];
export const FINALE:typeof SCENE=[
  {label:'The villain wants',was:/^the villain wants$/i,hint:'What are they trying to finish?'},
  {label:'Tactics',was:/^tactics$/i,hint:'How do they fight, and when do they run?'},
  {label:'Flees when',was:/^flees when$/i,hint:'What makes them give up?'},
  {label:'If they win',was:/^if they win$/i,hint:'What does the party get, and what changes?'},
  {label:'If they lose',was:/^if they lose$/i,hint:'What happens next?'},
];
export const usual=(label:string)=>FACTS.find(f=>f.was.test(label))?.label??label;
const FACT=/^[-*] \*\*([^*]+?):\*\*[^\S\n]?(.*)$/;
const short=(label:string)=>LEADS.test(label)||FACTS.some(f=>f.was.test(label));
/** Take the short facts out of the labelled lines a scene starts with. Everything else is its words. */
export function readScene(text:string):{facts:Fact[];rest:string}{
  const facts:Fact[]=[],rest:string[]=[],lines=text.split('\n');
  let i=0,into:string[]|undefined;
  for(;i<lines.length;i++){
    const m=FACT.exec(lines[i]);
    if(m&&short(m[1])){facts.push({label:m[1],text:m[2]});into=[]}
    else if(m){into=undefined;rest.push(lines[i])}
    else if(/^ {2}\S/.test(lines[i])&&into&&lines[i-1].trim())facts.at(-1)!.text+='\n'+lines[i].slice(2);
    else if(!lines[i].trim()||/^ {2}/.test(lines[i])){into=undefined;rest.push(lines[i])}
    else break;
  }
  return {facts:facts.map(f=>({...f,text:f.text.trimEnd()})),rest:[...rest,...lines.slice(i)].join('\n').trim()};
}
export const writeScene=(facts:Fact[],rest:string)=>[
  facts.map(f=>`- **${f.label}:** `+f.text.replace(/\n/g,'\n  ')).join('\n'),rest.trim(),
].filter(Boolean).join('\n\n');
export const isLeads=(f:Fact)=>LEADS.test(f.label);
/** Where and How long, whether or not the scene has them yet. */
export const boxFacts=(text:string):Fact[]=>{
  const {facts}=readScene(text);
  return FACTS.map(f=>facts.find(v=>f.was.test(v.label))??{label:f.label,text:''});
};
export function setFact(body:string,at:number,label:string,text:string){
  const part=scenes(body)[at];
  if(!part)return body;
  const {facts,rest}=readScene(part.text),i=facts.findIndex(f=>f.label===label),fact={label,text};
  if(i<0)facts.splice(FACTS.findIndex(f=>f.label===label),0,fact);else facts[i]=fact;
  return setScene(body,at,writeScene(facts,rest));
}
/** Change each line outside code. */
function eachLine(text:string,change:(line:string)=>string){
  let fence=false;
  return text.split('\n').map(l=>{
    if(/^\s*(```|~~~)/.test(l)){fence=!fence;return l}
    return fence?l:change(l);
  }).join('\n');
}
const headed=(f:{label:string;hint:string},words='')=>['#### '+f.label,words||'%%? '+f.hint+' %%',''];
/** The labelled lines of an older outline, as the headings they stand for. */
function asHeadings(text:string){
  const lines=text.split('\n'),out:string[]=[];
  let fence=false;
  for(let i=0;i<lines.length;i++){
    if(/^\s*(```|~~~)/.test(lines[i]))fence=!fence;
    const m=!fence&&FACT.exec(lines[i]),kind=m&&[...SCENE,...FINALE].find(f=>f.was.test(m[1]));
    if(!m||!kind){out.push(lines[i]);continue}
    const words=[m[2]];
    while(i+1<lines.length&&(/^ {2}/.test(lines[i+1])||!lines[i+1].trim()&&/^ {2}/.test(lines[i+2]??'')))words.push(lines[++i].slice(2));
    if(out.length&&out.at(-1)!.trim())out.push('');
    out.push(...headed(kind,words.join('\n').trim()));
    if(lines[i+1]!==undefined&&!lines[i+1].trim())i++;
  }
  return out.join('\n');
}
/** A scene's words as a note of their own: its headings read as main headings, two levels up. */
export const sceneWords=(text:string)=>eachLine(asHeadings(readScene(text).rest),l=>l.replace(/^#{4,6}(?=\s)/,h=>h.slice(2))).trim();
export function setSceneWords(body:string,at:number,words:string){
  const part=scenes(body)[at];
  if(!part)return body;
  const typed=readScene(eachLine(words,l=>l.replace(/^#{1,6}(?=\s)/,h=>'#'.repeat(Math.min(6,Math.max(4,h.length+2))))));
  // A short fact typed into the words moves to the box, in place of the one there.
  const facts=readScene(part.text).facts.filter(f=>!typed.facts.some(t=>usual(t.label)===usual(f.label)));
  return setScene(body,at,writeScene([...facts,...typed.facts],typed.rest));
}
const blankFacts=FACTS.map(f=>'- **'+f.label+':** ').join('\n');
export const blankScene=(last=false)=>blankFacts+'\n\n'+(last?[SCENE[0],...FINALE]:SCENE).flatMap(f=>headed(f)).join('\n');

// ----- callouts, people and secrets -----

const callout=(head:string,inner:string)=>head+'\n'+(inner.trim()||'').split('\n').map(l=>('> '+l).trimEnd()).join('\n');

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
