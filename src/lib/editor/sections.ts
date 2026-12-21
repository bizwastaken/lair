import {parser} from '@lezer/markdown';

export interface Heading {
  start:number;
  end:number;
  body:number;
  level:number;
  parent:number;
  text:string;
}

// Only document-level Markdown headings count. A code example or a quote can
// contain its own headings without creating a movable section in the note.
export function headings(doc:string):Heading[]{
  const list:Heading[]=[], stack:Heading[]=[];
  const finish=(at:number)=>{
    const h=stack.pop()!;
    h.end=at;
  };
  for(let node=parser.parse(doc).topNode.firstChild;node;node=node.nextSibling){
    const match=/^ATXHeading([1-6])$/.exec(node.name);
    if(!match)continue;
    const level=Number(match[1]);
    while(stack.length&&stack.at(-1)!.level>=level)finish(node.from);
    const eol=doc.indexOf('\n',node.from);
    const body=eol<0?doc.length:eol;
    const h={start:node.from,body,end:doc.length,level,parent:stack.at(-1)?.start??-1,
      text:doc.slice(node.from,body).replace(/^#+\s*/,'').replace(/[*_\x60[\]]/g,'').trim()||'Untitled section'};
    list.push(h);
    stack.push(h);
  }
  return list;
}

// Exchange whole ranges with a neighbouring group, preserving the preamble,
// nested headings, blank lines and a final line with no newline.
export function reorder(doc:string,source:Heading,target:Heading){
  if(source.start===target.start||source.parent!==target.parent||source.level!==target.level)return;
  const down=source.start<target.start;
  const from=down?source.start:target.start;
  const cut=down?source.end:source.start;
  const to=down?target.end:source.end;
  const first=doc.slice(from,cut);
  const last=doc.slice(cut,to);
  // Leave each boundary's line breaks in place, even for an unterminated last line.
  const gap=first.match(/(?:\r?\n)+$/)?.[0]??'';
  const tail=last.match(/(?:\r?\n)+$/)?.[0]??'';
  if(!gap)return;
  const left=first.slice(0,first.length-gap.length);
  const right=last.slice(0,last.length-tail.length);
  const insert=right+gap+left+tail;
  return {from,to,insert,anchor:down?from+right.length+gap.length:from};
}

// Hide only untouched template sections. Keep intentional empty headings,
// code examples, and any heading with prose or a nested section beneath it.
export function readingText(doc:string){
  if(!doc.includes('%%?'))return doc;
  const chunks:string[]=[];
  let at=0;
  for(const h of headings(doc)){
    const body=doc.slice(h.body,h.end).trim();
    if(!/^%%\?(?:(?!%%)[\s\S])*%%$/.test(body))continue;
    chunks.push(doc.slice(at,h.start));
    at=h.end;
  }
  return chunks.join('')+doc.slice(at);
}
