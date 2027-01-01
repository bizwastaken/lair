import type {Text} from '@codemirror/state';

import {highlights,highlightPrefix,type Tone} from '../noteHighlights.ts';

export type Style='highlight'|'bold'|'italic'|'link'|'heading'|'task';
export type Action=Style|{highlight:Tone}|{callout:string}|{target:string};
type Range={from:number;to:number};
type Edit=Range & {insert:string;anchor:number;head:number;removing:boolean};

// Calculate the replacement and selection together so an action is one undo step.
export function format(doc:Text,selection:Range,action:Action):Edit|undefined{
  let {from,to}=selection;
  const text=doc.sliceString(from,to);
  if(action!=='heading'&&action!=='task'&&(typeof action==='string'||!('callout' in action))){
    if(text.includes('\n')||text&&!text.trim())return;
    if(text){
      from+=text.length-text.trimStart().length;
      to-=text.length-text.trimEnd().length;
    }
    const row=doc.lineAt(from);
    const marking=action==='highlight'||typeof action==='object'&&'highlight' in action;
    if(marking){
      // Keep line structure intact when selecting a whole heading, bullet or quoted line.
      const lead=/^(?:> ?)?[ \t]*(?:#{1,6}[ \t]+|(?:[-*+]|\d+[.)])[ \t]+(?:\[[xX ]\][ \t]+)?)?/.exec(row.text)![0];
      from=Math.max(from,row.from+lead.length);
      if(from>=to||/^> ?\[!/.test(row.text))return;
    }
    const value=doc.sliceString(from,to);
    // Keep quote and callout markers intact, including the DM-only directive.
    const prefix=/^> ?(?:\[![\w-]+\][+-]? ?)?/.exec(row.text);
    if(prefix&&from<row.from+prefix[0].length)return;
    if(marking){
      const tone=action==='highlight'?'gold':action.highlight;
      const left=highlightPrefix(tone);
      const before=row.text.slice(0,from-row.from);
      if(before.lastIndexOf('[[')>before.lastIndexOf(']]')||before.lastIndexOf('](')>before.lastIndexOf(')'))return;
      for(const span of highlights(row.text)){
        const a=row.from+span.from,b=row.from+span.to;
        if(from>=b||to<=a)continue;
        // Selecting a word inside a highlight edits its colour without nesting markers.
        if(from<a||to>b)return;
        const removing=action==='highlight'||tone===span.tone;
        const insert=removing?span.text:left+span.text+'==';
        const anchor=a+(removing?0:left.length);
        return {from:a,to:b,insert,anchor,head:anchor+span.text.length,removing};
      }
      if(value.includes('==')||/^=|=$/.test(value)||before.endsWith('=')||row.text[to-row.from]==='='||
        (value.match(/\[\[/g)?.length??0)!==(value.match(/\]\]/g)?.length??0))return;
      const anchor=from+left.length;
      return {from,to,insert:left+value+'==',anchor,head:anchor+value.length,removing:false};
    }
    const link=action==='link'||typeof action==='object';
    const left=link?'[[':action==='bold'?'**':'*';
    const right=link?']]':left;
    const before=doc.sliceString(Math.max(0,from-4),from);
    const after=doc.sliceString(to,to+4);
    const outside=before.endsWith(left)&&after.startsWith(right);
    const inside=value.length>=left.length*2&&value.startsWith(left)&&value.endsWith(right);
    const stars=outside?Math.min(before.match(/\**$/)![0].length,after.match(/^\**/)![0].length):
      inside?Math.min(value.match(/^\*+/)?.[0].length??0,value.match(/\*+$/)?.[0].length??0):0;
    const removing=(outside||inside)&&(link||action==='bold'||stars%2===1);
    if(removing){
      if(outside){from-=left.length;to+=right.length}
      const content=outside?value:value.slice(left.length,-right.length);
      if(link&&/[[\]]/.test(content))return;
      const insert=link?content.split('|').at(-1)!:content;
      return {from,to,insert,anchor:from,head:from+insert.length,removing};
    }
    if(link&&/[[\]|#]/.test(value))return;
    if(link){
      const prefix=row.text.slice(0,from-row.from);
      if(prefix.lastIndexOf('[[')>prefix.lastIndexOf(']]'))return;
      if(typeof action==='object'){
        const title=action.target.trim();
        if(!title||/[[\]|#\n]/.test(title))return;
        const insert='[['+title+(value&&value!==title?'|'+value:'')+']]';
        return {from,to,insert,anchor:from+insert.length,head:from+insert.length,removing:false};
      }
    }
    const insert=left+value+right,anchor=from+left.length;
    return {from,to,insert,anchor,head:anchor+value.length,removing:false};
  }

  // A selection ending at the start of the next line excludes that line.
  const first=doc.lineAt(from),last=doc.lineAt(to>from&&doc.lineAt(to).from===to?to-1:to);
  from=first.from;to=last.to;
  const lines=doc.sliceString(from,to).split('\n');
  if(lines.some(l=>/^\s*(?:>|~~~|\x60\x60\x60|%%|\|)/.test(l)))return;
  let insert:string,removing=false;
  if(typeof action==='object'){
    // A callout consumes every following quoted line. Keep adjacent quotes separate.
    if(!('callout' in action)||!/^> \[![\w-]+\] [^\n]+\n> (?:- \*\*[\w '’]+:\*\* (?:\n> - \*\*[\w '’]+:\*\* )*)?$/.test(action.callout))return;
    if(lines.some(l=>/^\[![\w-]+\]/.test(l)))return;
    const next=action.callout.indexOf('\n',action.callout.indexOf('\n')+1);
    const start=next<0?action.callout.length:next;
    const content=lines.join('\n> ');
    insert=action.callout.slice(0,start)+content+action.callout.slice(start);
    if(last.number<doc.lines&&doc.line(last.number+1).text.startsWith('>'))insert+='\n';
    if(next>=0&&!text){
      const anchor=from+start+content.length;
      return {from,to,insert,anchor,head:anchor,removing};
    }
    if(text){
      // Park the caret on the next line so the finished callout renders immediately.
      if(to===doc.length)insert+='\n';
      const anchor=from+insert.length+(to<doc.length?1:0);
      return {from,to,insert,anchor,head:anchor,removing};
    }
  }else if(action==='heading'){
    if(lines.length!==1)return;
    removing=/^## /.test(lines[0]);
    insert=(removing?'':'## ')+lines[0].replace(/^#{1,6}\s+/,'');
  }else{
    const task=/^(\s*)[-+*] \[[ xX]\] /;
    removing=lines.every(l=>!l.trim()||task.test(l))&&lines.some(l=>task.test(l));
    insert=lines.map(l=>{
      if(removing)return l.replace(task,'$1');
      if(task.test(l)||(!l.trim()&&lines.length>1))return l;
      return l.replace(/^(\s*)(?:(?:[-+*]|\d+[.)])\s+)?/,'$1- [ ] ');
    }).join('\n');
  }
  return {from,to,insert,anchor:from+insert.length,head:from+insert.length,removing};
}
