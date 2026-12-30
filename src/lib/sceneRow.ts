// Scene notes made while the app had a scene map. The order it stored is kept, and shown as a plain row.
type Stored={start?:string;finish?:string;steps?:string[][]};
export const rowKey=(id:string)=>'sceneMapV1.'+id;
export function sceneRow(stored:unknown,exists:(id:string)=>boolean):string[][]{
  const m=(stored??{}) as Stored,seen=new Set<string>();
  const keep=(id:string)=>!!id&&exists(id)&&!seen.has(id)&&!!seen.add(id);
  return [[m.start??''],...m.steps??[],[m.finish??'']].map(group=>group.filter(keep)).filter(group=>group.length);
}
