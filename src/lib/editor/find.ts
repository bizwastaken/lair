import type {Heading} from './sections';

export interface Destination {
  start:number;
  before:string;
  match:string;
  after:string;
  context:string;
  level:number;
}

// Keep original offsets for jumps, including non-ASCII text. Ignore hidden template prompts.
export function destinations(body:string,outline:Heading[],query:string):Destination[]{
  const q=query.trim();
  if(!q)return outline.map(h=>({start:h.start,before:h.text,match:'',after:'',context:'',level:h.level}));
  const result:Destination[]=[];
  const pattern=new RegExp(q.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g,'\\$&'),'iu');
  let start=0,index=0,context='';
  for(const line of body.split('\n')){
    const heading=outline[index]?.start===start?outline[index++]:undefined;
    if(heading)context=heading.text;
    const hit=!/^%%\?/.test(line)&&pattern.exec(line);
    if(hit){
      const pos=hit.index,end=pos+hit[0].length;
      result.push({start:start+pos,before:(pos>48?'…':'')+line.slice(Math.max(0,pos-48),pos).replace(/^(?:#{1,6} |>\s?(?:\[![\w-]+\][+-]? )?)/,''),
        match:hit[0],after:line.slice(end,end+70)+(line.length>end+70?'…':''),
        context:heading?'':context,level:heading?.level??0});
    }
    start+=line.length+1;
  }
  return result;
}
