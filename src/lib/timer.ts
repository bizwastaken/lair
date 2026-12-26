// The timer's lengths: reading what someone types, and showing it. The counting is in deskTimers.svelte.ts.
export const MAX_SECS=24*3600;
const two=(n:number)=>String(n).padStart(2,'0');
/** 0:59, 12:00 and 1:05:00. */
export function clock(s:number):string{
  const h=Math.floor(s/3600),m=Math.floor(s/60)%60;
  return (h?h+':'+two(m):m)+':'+two(s%60);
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
