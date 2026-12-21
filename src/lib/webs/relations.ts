import type {PageSummary,Relation} from '../types';

export function connections(pages:PageSummary[], relations:Relation[], links:[string,string][]){
  const graph=new Map<string,Map<string,string>>();
  const ids=new Set(pages.map(p=>p.id));
  function add(a:string,b:string,description:string){
    if(a===b || !ids.has(a) || !ids.has(b))return;
    let group=graph.get(a);
    if(!group) graph.set(a,group=new Map());
    if(!group.has(b)) group.set(b,description);
  }
  for(const r of relations){
    const label=r.label || r.attitude || 'Related';
    add(r.a,r.b,'→ '+label);
    add(r.b,r.a,'← '+label);
  }
  for(const p of pages)if(p.parent_id){
    add(p.parent_id,p.id,'Contains');
    add(p.id,p.parent_id,'Inside');
  }
  for(const [a,b] of links){
    add(a,b,'Links to');
    add(b,a,'Linked from');
  }
  return graph;
}

// The nearest parent wins when several paths reach the same card.
export function relationTree(graph:ReturnType<typeof connections>, root:string, depth:number){
  const children=new Map<string,string[]>();
  const seen=new Set([root]);
  let level=[root];
  for(let d=0;d<depth && level.length;d++){
    const next:string[]=[];
    for(const id of level){
      const branch:string[]=[];
      for(const other of graph.get(id)?.keys()??[]){
        if(seen.has(other))continue;
        seen.add(other);
        branch.push(other);
        next.push(other);
      }
      children.set(id,branch);
    }
    level=next;
  }
  const nodes:{id:string;x:number;y:number;sub:string}[]=[];
  const paths:string[]=[];
  let rows=0,maxDepth=0;
  function visit(id:string,d:number,sub:string):number{
    const x=d*260;
    maxDepth=Math.max(maxDepth,d);
    const ys=(children.get(id)??[]).map(child=>visit(child,d+1,graph.get(id)!.get(child)!));
    const y=ys.length?(ys[0]+ys[ys.length-1])/2:rows++*79;
    for(const cy of ys)paths.push('M'+(x+202)+' '+(y+30)+' C'+(x+231)+' '+(y+30)+' '+(x+231)+' '+(cy+30)+' '+(x+260)+' '+(cy+30));
    nodes.push({id,x,y,sub});
    return y;
  }
  visit(root,0,'');
  return {nodes,paths,width:202+maxDepth*260,height:Math.max(60,rows*79-19)};
}
