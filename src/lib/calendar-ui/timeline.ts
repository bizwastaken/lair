// What goes where on the Timeline, kept apart from the drawing.
import {absDay,daysPerYear,festival,fromAbs,monthDays,yearLabel,yearlyIn,type Calendar,type GDate,type Yearly} from '../calendar.ts';
import type {PageSummary} from '../types';

export type Dated={page:PageSummary;start:GDate;end:GDate|null};
/** First and last day as day numbers. */
export type Entry=Dated&{s:number;e:number};
/** `open` when the note gives no end, so it runs until the next age or today. */
export type Era=Entry&{open:boolean;row:number};

export function entries(cal:Calendar,list:Dated[]):Entry[]{
  return list.map(d=>{const s=absDay(cal,d.start);return {...d,s,e:d.end?Math.max(s,absDay(cal,d.end)):s}}).sort((a,b)=>a.s-b.s||b.e-a.e);
}

/** An Era by its kind, or a note named like "First Age" or "Age of Humanity". */
export function isEra(p:Pick<PageSummary,'title'|'subtype'>){
  return /^era$/i.test(p.subtype)||/^(the )?(age|era) of\b|\b(age|era)$/i.test(p.title);
}

export function splitEras(items:Entry[],today:number){
  const list=items.filter(i=>isEra(i.page)),rows:number[]=[];
  const eras=list.map((it,i):Era=>{
    const open=!it.end,next=list.slice(i+1).find(o=>o.s>it.s);
    const e=open?Math.max(it.s,next?next.s-1:today):it.e;
    let row=rows.findIndex(end=>end<=it.s);
    if(row<0)row=rows.push(e)-1;else rows[row]=e;
    return {...it,e,open,row};
  });
  return {eras,rest:items.filter(i=>!isEra(i.page))};
}

export type Spot=
  |{type:'one';it:Entry;left:number;bar:number;inside:boolean;lane:number}
  |{type:'many';items:Entry[];left:number;lane:number};

/** Lay one row of entries out in as few lanes as fit. Four or more crowded into one spot become a single "5 entries" to zoom into. */
export function pack(items:Entry[],x:(n:number)=>number,wide:(text:string)=>number,bundle=true){
  const ends:number[]=[],spots:Spot[]=[];
  const lane=(left:number,right:number)=>{
    let n=ends.findIndex(end=>end<left-10);
    if(n<0)n=ends.push(right)-1;else ends[n]=right;
    return n;
  };
  const single=(it:Entry)=>{
    const left=x(it.s),bar=it.e>it.s?Math.max(6,x(it.e+1)-left):0,name=wide(it.page.title);
    const inside=bar>name+8;
    spots.push({type:'one',it,left,bar,inside,lane:lane(left,left+(inside?bar:bar+name+(bar?6:14)))});
  };
  for(let i=0;i<items.length;){
    const it=items[i],left=x(it.s);
    let j=i;
    // Only single days bundle; a period keeps its true length.
    if(bundle&&it.e===it.s)while(j<items.length&&items[j].e===items[j].s&&x(items[j].s)-left<=40)j++;
    if(j-i>3&&items[j-1].s>it.s){
      spots.push({type:'many',items:items.slice(i,j),left,lane:lane(left,left+110)});
      i=j;
    }else{single(it);i++}
  }
  return {spots,lanes:Math.max(1,ends.length)};
}

export type Tick={at:number;label:string;major:boolean};
/** Lines for the stretch on screen only: years, then months, then days as you come closer. */
export function ticks(cal:Calendar,from:number,to:number,ppd:number):Tick[]{
  const out:Tick[]=[],year=daysPerYear(cal)*ppd,first=fromAbs(cal,Math.floor(from)).year,last=fromAbs(cal,Math.ceil(to)).year;
  const months=cal.months.length;
  if(!months||year/months<64){
    const every=[1,2,5,10,25,50,100,250,500,1000,2500,5000].find(n=>n*year>=84)??10000;
    for(let y=Math.ceil(first/every)*every;y<=last;y+=every)out.push({at:absDay(cal,{year:y,month:0,day:1}),label:yearLabel(cal,y),major:true});
    return out;
  }
  const daily=ppd>=26;
  for(let y=first;y<=last;y++)for(let m=0;m<months;m++){
    const at=absDay(cal,{year:y,month:m,day:1}),days=monthDays(cal,y,m);
    if(at+days<from||at>to)continue;
    const name=cal.months[m].name;
    out.push({at,label:(daily?'1 ':'')+name+(m&&!daily?'':' '+yearLabel(cal,y)),major:daily||!m});
    if(daily)for(let d=2;d<=days;d++)out.push({at:at+d-1,label:festival(cal,{year:y,month:m,day:d})?'':String(d),major:false});
  }
  return out;
}

/** The next yearly dates from today on, soonest first. One that is under way counts as now. */
export function comingUp(cal:Calendar,list:{page:PageSummary;on:Yearly}[],today:GDate,count:number){
  const now=absDay(cal,today);
  return list.flatMap(({page,on})=>{
    for(const year of [today.year,today.year+1]){
      const at=yearlyIn(cal,on,year);
      if(!at)continue;
      const s=absDay(cal,at.start),e=at.end?absDay(cal,at.end):s;
      if(e>=now)return [{page,...at,s,e,days:Math.max(0,s-now)}];
    }
    return [];
  }).sort((a,b)=>a.days-b.days||a.page.title.localeCompare(b.page.title)).slice(0,count);
}

export const fmtDayMonth=(c:Calendar,d:GDate)=>festival(c,d)??`${d.day} ${c.months[d.month]?.name??'Month '+(d.month+1)}`;

/** What to mark on each day between two day numbers. Ages, and periods longer than a month that cover it all, go in `through` instead of on every day. */
export function dayMarks(cal:Calendar,list:Dated[],first:number,last:number,today:number){
  const days=new Map<number,Entry[]>(),through:Entry[]=[];
  const mark=(n:number,it:Entry)=>{const on=days.get(n);if(on)on.push(it);else days.set(n,[it])};
  const {eras,rest}=splitEras(entries(cal,list),today),month=Math.max(...cal.months.map(m=>m.length));
  for(const it of eras)if(it.s<=last&&it.e>=first){
    through.push(it);
    if(it.s>=first)mark(it.s,it);
  }
  for(const it of rest)if(it.s<=last&&it.e>=first){
    if(it.s<=first&&it.e>=last&&it.e-it.s>=month)through.push(it);
    else for(let n=Math.max(it.s,first);n<=Math.min(it.e,last);n++)mark(n,it);
  }
  return {days,through};
}
