// A session note is one note, shown a tab at a time. The tabs are read from its own main headings,
// so notes written before tabs open the same way and nothing about how they are saved is different.
import {contain,cut,glue,isWritten,roleOf,sceneName,scenes,setScene,addScene as addTo,type Cut,type Part} from './oneShot.ts';

export type Group='plan'|'clues'|'people'|'log';
export const GROUPS:{id:Group;name:string;/** The heading a new one starts with. */ line:string;is:RegExp}[]=[
  {id:'plan',name:'Plan',line:'',is:/^$/},
  {id:'clues',name:'Clues',line:'## Secrets and Clues',is:/^(?:secrets|clues|secrets (?:and|&) clues|clues (?:and|&) secrets)$/i},
  {id:'people',name:'People',line:'## People and Places',is:/^(?:people|people (?:and|&) places|key npcs|npcs|cast|characters)$/i},
  {id:'log',name:'Log',line:'## Log',is:/^(?:log|session log|recap|summary|what happened|learned|gained|rewards|loot|treasure|next time|next session)$/i},
];
const groupOf=(name:string):Group=>GROUPS.find(g=>g.is.test(name.trim()))?.id??'plan';
const scenesAt=(c:Cut)=>c.parts.findIndex(p=>roleOf(p.name)==='scenes');
/** Words above the first scene are part of the plan. */
function sceneLead(p:Part){
  const inner=cut(p.text,3);
  return isWritten(inner.lead)?inner.lead:'';
}

/** One tab's words, as a piece of note with its own headings. */
export function groupText(body:string,id:Group){
  const c=cut(body,2),at=scenesAt(c);
  const parts=c.parts.flatMap((p,i)=>{
    if(i!==at)return groupOf(p.name)===id?[p]:[];
    const lead=id==='plan'&&sceneLead(p);
    return lead?[{...p,text:lead}]:[];
  });
  return glue({lead:id==='plan'?c.lead:'',bare:id!=='plan'||c.bare,parts}).replace(/^\n+|\s+$/g,'');
}
/** Write a tab back. Every other tab's words stay exactly as they were. */
export function setGroup(body:string,id:Group,words:string){
  const c=cut(body,2),scene=scenesAt(c),shown=id==='plan'&&scene>=0&&!!sceneLead(c.parts[scene]);
  const next=cut(contain(words.trimEnd(),1)+'\n',2);
  // A heading that belongs to another tab stays in this one as a subheading, or it would leave while you type.
  let taken=false;
  const mine:Part[]=[];
  let lead='';
  const put=(p:Part)=>{if(mine.length)mine[mine.length-1]={...mine.at(-1)!,text:[mine.at(-1)!.text.trimEnd(),'#'+p.line,p.text].join('\n')};else lead=[lead.trimEnd(),'#'+p.line,p.text].filter((v,i)=>v||i===2).join('\n')};
  if(id==='plan')lead=next.lead;
  else if(next.lead.trim())mine.push({line:GROUPS.find(g=>g.id===id)!.line,name:'',text:next.lead});
  for(const p of next.parts){
    if(shown&&!taken&&roleOf(p.name)==='scenes'){
      taken=true;
      const inner=cut(c.parts[scene].text,3);
      mine.push({...p,text:glue({...inner,lead:contain(p.text,4),bare:false})});
    }else if(roleOf(p.name)!=='scenes'&&groupOf(p.name)===id)mine.push(p);
    else if(id!=='plan'&&!mine.length)mine.push({line:GROUPS.find(g=>g.id===id)!.line,name:'',text:'#'+p.line+'\n'+p.text});
    else put(p);
  }
  // The words above the scenes were deleted. The scenes were not.
  if(shown&&!taken){
    const inner=cut(c.parts[scene].text,3);
    if(inner.parts.length)mine.push({...c.parts[scene],text:glue({...inner,lead:'',bare:false})});
  }
  const own=c.parts.flatMap((p,i)=>i===scene?shown?[i]:[]:groupOf(p.name)===id?[i]:[]);
  const parts:Part[]=[];
  const same=own.length===mine.length;
  c.parts.forEach((p,i)=>{
    const n=own.indexOf(i);
    if(n<0)parts.push(p);
    else if(same)parts.push(mine[n]);
    else if(!n)parts.push(...mine);
  });
  if(!own.length&&mine.length){
    if(id==='plan')parts.unshift(...mine);
    else{
      // New sections go in the usual order: plan, scenes, clues, people, log.
      const order=GROUPS.findIndex(g=>g.id===id);
      const after=c.parts.findIndex((p,i)=>i!==scene&&GROUPS.findIndex(g=>g.id===groupOf(p.name))>order);
      parts.splice(after<0?parts.length:after,0,...mine);
    }
  }
  const spaced=parts.map((p,i)=>i<parts.length-1&&mine.includes(p)?{...p,text:p.text.trimEnd()+'\n'}:p);
  const first=id==='plan'?lead:c.lead,last=spaced.length?first.trim()?first.trimEnd()+'\n':'':first;
  // A new last section needs a blank line above it.
  const at=spaced.findIndex(p=>mine.includes(p));
  if(at>0&&!own.length&&spaced[at-1].text.trim()&&!/\n$/.test(spaced[at-1].text))spaced[at-1]={...spaced[at-1],text:spaced[at-1].text+'\n'};
  return glue({lead:id==='plan'?last:c.lead,bare:id==='plan'?!last&&!!spaced.length:c.bare,parts:spaced});
}

export interface SceneTab {at:number;name:string}
export const sceneTabs=(body:string):SceneTab[]=>scenes(body).map((p,at)=>({at,name:sceneName(p)}));
const shift=(text:string,change:(h:string)=>string)=>{
  let fence=false;
  return text.split('\n').map(l=>{
    if(/^\s*(```|~~~)/.test(l)){fence=!fence;return l}
    return fence?l:l.replace(/^#{1,6}(?=\s)/,change);
  }).join('\n');
};
/** A scene's words read as a note of their own, so its headings show two levels up. */
export const sceneText=(body:string,at:number)=>shift(scenes(body)[at]?.text??'',h=>h.length>3?h.slice(2):h).trim();
export const setSceneText=(body:string,at:number,words:string)=>
  setScene(body,at,'\n'+shift(words.trim(),h=>'#'.repeat(Math.min(6,Math.max(4,h.length+2)))));
export function addScene(body:string,name:string){
  const made=addTo(body,name);
  return {...made,body:setScene(made.body,made.at,'\n')};
}

/** Which tab a place in the whole note is on, and where in that tab's words. */
export function placeOf(body:string,start:number):{tab:Group|number;offset:number}{
  const until=body.slice(0,start).split('\n').length-1,all=body.replace(/\r\n/g,'\n').split('\n');
  const line=all[until]??'',c=cut(all.slice(0,until+1).join('\n'),2),part=c.parts.at(-1);
  let tab:Group|number='plan';
  if(part&&roleOf(part.name)==='scenes'&&c.parts.findIndex(p=>roleOf(p.name)==='scenes')===c.parts.length-1){
    const inner=cut(part.text,3).parts;
    if(inner.length)tab=inner.length-1;
  }else if(part)tab=groupOf(part.name);
  const words=typeof tab==='number'?sceneText(body,tab):groupText(body,tab);
  const plain=(l:string)=>l.replace(/^#+\s*/,'').trim(),lines=words.split('\n');
  const at=lines.findIndex(l=>plain(l)===plain(line));
  return {tab,offset:at<1?0:lines.slice(0,at).join('\n').length+1};
}
