// The timer's lengths: reading what someone types, and showing it. The counting is in deskTimers.svelte.ts.
/** A ready-made length on the timer. Without a name it shows its time. */
export interface TimerButton {name:string;secs:number}
export const MAX_BUTTONS=8;
export const MAX_SECS=24*3600;
export const usualButtons:TimerButton[]=[1,3,5,10].map(m=>({name:'',secs:m*60}));

const two=(n:number)=>String(n).padStart(2,'0');
/** 0:59, 12:00, 1:05:00, and −0:15 once it is past zero. */
export function clock(s:number):string{
  const n=Math.abs(s),h=Math.floor(n/3600),m=Math.floor(n/60)%60;
  return (s<0?'−':'')+(h?h+':'+two(m):m)+':'+two(n%60);
}
/** The shortest way to write a length: 30s, 5m, 2h, or 1:30. */
export function shortTime(secs:number):string{
  if(secs<60)return secs+'s';
  if(secs%3600===0)return secs/3600+'h';
  return secs%60?clock(secs):secs<3600?secs/60+'m':clock(secs);
}
/** In words, for hints: 1 minute 30 seconds. */
export function longTime(secs:number):string{
  const part=(n:number,word:string)=>n?[n+' '+word+(n===1?'':'s')]:[];
  return [...part(Math.floor(secs/3600),'hour'),...part(Math.floor(secs/60)%60,'minute'),...part(secs%60,'second')].join(' ')||'0 seconds';
}
/** Reads 5 (minutes), 2:30, 1:00:00, 45s, 1.5m or 1h 30m. Null when it isn't a length the timer can use. */
export function readTime(text:string):number|null{
  const t=text.trim().toLowerCase().replace(',','.');
  let secs:number;
  if(/^\d+(\.\d+)?$/.test(t))secs=Number(t)*60;
  else if(/^\d*(:\d{1,2}){1,2}$/.test(t)){
    const parts=t.split(':').map(Number);
    if(parts.slice(1).some(n=>n>59))return null;
    secs=parts.reduce((sum,n)=>sum*60+n,0);
  }else{
    const m=/^(?:(\d+(?:\.\d+)?)\s*h(?:(?:ou)?rs?)?)?\s*(?:(\d+(?:\.\d+)?)\s*m(?:in(?:ute)?s?)?)?\s*(?:(\d+)\s*s(?:ec(?:ond)?s?)?)?$/.exec(t);
    if(!t||!m)return null;
    secs=Number(m[1]??0)*3600+Number(m[2]??0)*60+Number(m[3]??0);
  }
  secs=Math.round(secs);
  return secs>0&&secs<=MAX_SECS?secs:null;
}
/** Saved buttons, without anything that can't be used. Null when nothing was saved. */
export function readButtons(value:unknown):TimerButton[]|null{
  if(!Array.isArray(value))return null;
  return value.filter(b=>b&&Number.isInteger(b.secs)&&b.secs>0&&b.secs<=MAX_SECS)
    .map(b=>({name:typeof b.name==='string'?b.name.trim().slice(0,24):'',secs:b.secs})).slice(0,MAX_BUTTONS);
}
