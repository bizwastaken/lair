// The note graph's shape, kept apart from the drawing.
import type {PageSummary,Relation} from '../types';

export type Tie={a:string;b:string;relation?:Relation};

/** One line for each pair of notes. A relationship wins over a plain link, and "Inside" counts too. */
export function ties(pages:Pick<PageSummary,'id'|'parent_id'>[],links:[string,string][],relations:Relation[]):Tie[]{
  const ids=new Set(pages.map(p=>p.id)),found=new Map<string,Tie>();
  const add=(a:string,b:string,relation?:Relation)=>{
    if(a===b||!ids.has(a)||!ids.has(b))return;
    const key=a<b?a+' '+b:b+' '+a;
    if(!found.has(key))found.set(key,{a,b,relation});
  };
  for(const r of relations)add(r.a,r.b,r);
  for(const p of pages)if(p.parent_id)add(p.parent_id,p.id);
  for(const [a,b] of links)add(a,b);
  return [...found.values()];
}

export function neighbours(list:Tie[]){
  const map=new Map<string,Set<string>>();
  const add=(a:string,b:string)=>(map.get(a)??map.set(a,new Set()).get(a)!).add(b);
  for(const t of list){add(t.a,t.b);add(t.b,t.a)}
  return map;
}

/** Every note within `steps` of the first, with how far away it is. */
export function around(near:ReturnType<typeof neighbours>,from:string,steps:number){
  const found=new Map([[from,0]]);
  let edge=[from];
  for(let d=1;d<=steps;d++){
    const next:string[]=[];
    for(const id of edge)for(const other of near.get(id)??[])if(!found.has(other)){found.set(other,d);next.push(other)}
    edge=next;
  }
  return found;
}

/** Wide rings around one note. Each note sits near the one that leads to it. */
export function rings(near:ReturnType<typeof neighbours>,found:Map<string,number>,order:(a:string,b:string)=>number){
  const spots=new Map<string,{x:number;y:number}>(),angle=new Map<string,number>();
  let last=0;
  for(let d=0;;d++){
    const ids=[...found].filter(([,n])=>n===d).map(([id])=>id);
    if(!ids.length)return spots;
    if(!d){spots.set(ids[0],{x:0,y:0});angle.set(ids[0],0);continue}
    const lead=(id:string)=>Math.min(...[...near.get(id)??[]].filter(o=>found.get(o)===d-1).map(o=>angle.get(o)!));
    const at=new Map(ids.map(id=>[id,d>1?lead(id):0]));
    ids.sort((a,b)=>at.get(a)!-at.get(b)!||order(a,b));
    // Down the right side, then up the left, evenly spaced in height so the names stay clear of each other.
    const r=Math.max(last+10,ids.length*.5),half=Math.ceil(ids.length/2);
    ids.forEach((id,i)=>{
      const right=i<half,count=right?half:ids.length-half;
      const y=(right?1:-1)*(1-2*((right?i:i-half)+.5)/count);
      angle.set(id,i/ids.length);
      spots.set(id,{x:(right?1.5:-1.5)*Math.sqrt(1-y*y)*r,y:y*r});
    });
    last=r;
  }
}
