// HP and condition changes that can be reversed one at a time, in any order.
import type {Timers} from './conditionTimers';
export interface Change {
  id:string;member:string;name:string;round?:number;
  hp?:number;temp?:number;
  added?:string[];removed?:string[];timers?:Timers;
}
type Member={id:string;name:string;hp:number;max:number;temp:number;conditions:string[];timers?:Timers};

export function changesBetween(before:Member[],after:Member[],uid:()=>string,round?:number):Change[]{
  const old=new Map(before.map(m=>[m.id,m]));
  return after.flatMap(m=>{
    const was=old.get(m.id);
    if(!was)return [];
    const hp=m.hp-was.hp,temp=m.temp-was.temp;
    const added=m.conditions.filter(c=>!was.conditions.includes(c));
    const removed=was.conditions.filter(c=>!m.conditions.includes(c));
    if(!hp&&!temp&&!added.length&&!removed.length)return [];
    // Keep the timer a removed condition had, so it can come back unchanged.
    const timers=Object.fromEntries(removed.flatMap(c=>was.timers?.[c]?[[c,{...was.timers[c]}]]:[]));
    return [{id:uid(),member:m.id,name:m.name,...(round&&{round}),...(hp&&{hp}),...(temp&&{temp}),
      ...(added.length&&{added}),...(removed.length&&{removed}),...(Object.keys(timers).length&&{timers})}];
  });
}

/** Reverse one change and leave everything that happened since in place. */
export function reverseChange(m:Member,change:Change){
  if(change.hp)m.hp=Math.max(0,Math.min(m.max||Infinity,m.hp-change.hp));
  if(change.temp)m.temp=Math.max(0,m.temp-change.temp);
  for(const c of change.added??[])if(m.timers)delete m.timers[c];
  m.conditions=m.conditions.filter(c=>!change.added?.includes(c));
  for(const c of change.removed??[])if(!m.conditions.includes(c)){
    m.conditions.push(c);
    const timer=change.timers?.[c];
    if(timer)(m.timers??={})[c]={...timer};
  }
}

export function describeChange(c:Change){
  const signed=(n:number)=>(n>0?'+':'−')+Math.abs(n);
  return [c.hp&&signed(c.hp)+' HP',c.temp&&signed(c.temp)+' temp HP',
    ...(c.added??[]).map(k=>k+' added'),...(c.removed??[]).map(k=>k+' removed')].filter(Boolean).join(' · ');
}
