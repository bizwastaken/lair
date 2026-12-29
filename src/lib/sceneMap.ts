// The row of steps is authoritative. A step can contain alternatives.
// The first and last steps are reserved for the two recap notes.
export type Path = [string,string];
export interface SceneMap {
  start:string;
  finish:string;
  steps:string[][];
  routes:Path[];
}
export const mapKey=(id:string)=>'sceneMapV1.'+id;
export const emptyMap=():SceneMap=>({start:'',finish:'',steps:[],routes:[]});
export const columns=(m:SceneMap)=>[[m.start],...m.steps,[m.finish]];
export function linearPaths(m:SceneMap):Path[]{
  const all=columns(m);
  return all.slice(1).flatMap((group,i)=>all[i].flatMap(a=>group.map(b=>[a,b] as Path)));
}
export function paths(m:SceneMap){return [...linearPaths(m),...m.routes]}
export function canConnect(m:SceneMap,from:string,to:string){
  const cols=columns(m);
  const a=cols.findIndex(col=>col.includes(from)), b=cols.findIndex(col=>col.includes(to));
  return !!from&&!!to&&a>=0&&b>a+1&&!m.routes.some(([x,y])=>x===from&&y===to);
}
// Removing a note rejoins its neighbours. Never reuse a missing note's index for an arrow.
export function cleanMap(m:SceneMap,exists:(id:string)=>boolean):SceneMap{
  const valid=(id:string)=>id&&exists(id)?id:'';
  const start=valid(m.start),finish=valid(m.finish);
  const seen=new Set([start,finish,'']);
  const steps=m.steps.map(group=>group.filter(id=>{
    if(seen.has(id)||!valid(id))return false;
    seen.add(id);return true;
  })).filter(group=>group.length);
  const clean:SceneMap={start,finish,steps,routes:[]};
  for(const [a,b] of m.routes)if(canConnect(clean,a,b))clean.routes.push([a,b]);
  return clean;
}
export function neighbours(m:SceneMap,id:string){
  const all=paths(m);
  return {before:all.filter(([,b])=>b===id).map(([a])=>a).filter(Boolean),
    after:all.filter(([a])=>a===id).map(([,b])=>b).filter(Boolean)};
}

export function sceneMarks(note:{body:string;props:Record<string,unknown>}){
  const has=(key:string)=>typeof note.props[key]==='string'&&!!note.props[key].trim();
  return {
    encounter:has('_sceneEncounter')||/^```encounter\s*$/im.test(note.body),
    treasure:has('_sceneTreasure')
  };
}
