export type TurnEdge='start'|'end';
export type Timers=Record<string,{rounds:number;ends:TurnEdge}>;

export function tickConditions(row:{conditions:string[];timers?:Timers},edge:TurnEdge){
  const expired:string[]=[];
  if(!row.timers)return expired;
  for(const [name,timer] of Object.entries(row.timers)){
    if(!row.conditions.includes(name)){delete row.timers[name];continue}
    if(timer.ends!==edge)continue;
    if(--timer.rounds<=0){
      expired.push(name);
      delete row.timers[name];
    }
  }
  if(expired.length)row.conditions=row.conditions.filter(name=>!expired.includes(name));
  return expired;
}
