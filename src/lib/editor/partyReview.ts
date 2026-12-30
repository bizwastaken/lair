import type {Text} from '@codemirror/state';
import type {Heading} from './sections';
import {asLink} from '../links.ts';

interface Entry {
  title:string;
  label:string;
  prefix:number;
  start:number;
  end:number;
  details:{start:number;indent:number;label:number}[];
}

// Read existing Markdown without taking over the editor. The first link
// identifies the character. Links in their notes are ordinary references.
export function reviewEntries(doc:Text,heading:Heading){
  const entries:Entry[]=[];
  let current:Entry|undefined;
  let fence='';
  for(let pos=heading.body+1;pos<heading.end;){
    const {text,from,to}=doc.lineAt(pos);
    pos=to+1;
    const delimiter=/^\s*(`{3,}|~{3,})/.exec(text);
    if(delimiter){
      if(!fence)fence=delimiter[1];
      else if(delimiter[1].startsWith(fence))fence='';
      current=undefined;
      continue;
    }
    if(fence)continue;
    if(/^#{1,6}\s/.test(text))break;
    const name=/^((?:[-+*][ \t]+)?)(?:\*\*)?\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/.exec(text);
    if(name&&name[2].trim()){
      current={title:name[2].trim(),label:(name[3]||name[2]).trim(),prefix:name[1].length,start:from,end:to,details:[]};
      entries.push(current);
      continue;
    }
    if(!current||!text.trim()||/^(?:[-+*]\s|\d+[.)]\s|>|%%|!\[|\|)/.test(text)){
      current=undefined;
      continue;
    }
    const indent=text.length-text.trimStart().length;
    const label=/^[\p{L}][\p{L} ’'\-]{0,24}:(?=\s|$)/u.exec(text.trimStart())?.[0].length??0;
    current.details.push({start:from,indent,label});
    current.end=to;
  }
  return entries;
}

export function addReviewMembers(doc:Text,h:Heading,entries:Entry[],names:string[]){
  const included=new Set(entries.map(e=>e.title.toLowerCase()));
  const missing=names.filter(name=>{
    const key=name.trim().toLowerCase();
    if(!key||included.has(key)||/[\r\n\[\]|#]/.test(name))return false;
    included.add(key);
    return true;
  });
  if(!missing.length)return;
  const lines=missing.map(name=>'- '+asLink(name)+' – ');
  // Replace only a completely blank template row. Keep any handwritten text.
  const last=entries.at(-1)?.end;
  const start=last??h.body;
  const rest=doc.sliceString(start,h.end).split(/^#{1,6} /m)[0];
  const blank=/^[-+*] +\[\[ *\]\] *[–-]? *$/m.exec(rest.split(/^\s*(?:```|~~~)/m)[0]);
  const from=blank?start+blank.index:last??(start+rest.trimEnd().length);
  const to=from+(blank?.[0].length??0);
  const gap=blank?'':last?'\n':'\n\n';
  const tail=doc.sliceString(to,h.end);
  const after=h.end<doc.length&&!tail.startsWith('\n\n')?(tail.startsWith('\n')?'\n':'\n\n'):'';
  return {from,to,insert:gap+lines.join('\n')+after,anchor:from+gap.length+lines[0].length,missing};
}

export function initials(name:string){
  if(!name.trim())return '';
  const words=name.trim().split(/\s+/);
  return (Array.from(words[0])[0]+(words.length>1?Array.from(words.at(-1)!)[0]:'')).toUpperCase();
}
