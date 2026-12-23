import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_CALENDAR as cal,STANDARD_CALENDAR as std,absDay,fmtSpan,fmtStored,parseDate,parseYearly,yearlyIn} from '../src/lib/calendar.ts';
import {comingUp,entries,isEra,pack,splitEras,ticks} from '../src/lib/calendar-ui/timeline.ts';
import {around,neighbours,rings,ties} from '../src/lib/webs/graph.ts';

const page=(title,subtype='')=>({id:title,type_id:'event',title,subtype,summary:''});
const dated=(title,start,end)=>({page:page(title),start:parseDate(start),end:parseDate(end)});

test('yearly dates read the ways Calendarium writes them',()=>{
  assert.deepEqual(parseYearly('*-10-16'),{from:null,to:null,month:9,day:16,last:16});
  assert.deepEqual(parseYearly('*-03-[21-23]'),{from:null,to:null,month:2,day:21,last:23});
  assert.equal(parseYearly('[1990-*]-10-08').from,1990);
  assert.equal(parseYearly('[-5-10]-1-1').to,10);
  for(const no of ['1492-10-16','','*',null,'*-10'])assert.equal(parseYearly(no),null);
  assert.equal(yearlyIn(cal,parseYearly('[1990-*]-10-08'),1989),null);
  assert.equal(yearlyIn(std,parseYearly('*-02-30'),1490),null);
  assert.equal(fmtStored(std,'*-10-16'),'16 October, every year');
  assert.equal(fmtStored(std,'soon'),'');
});
test('lengths use the largest unit and whole years',()=>{
  const span=(a,b)=>fmtSpan(cal,parseDate(a),parseDate(b));
  assert.equal(span('1-01-01','801-01-01'),'800 years');
  assert.equal(span('1492-01-01','1492-01-01'),'1 day');
  assert.equal(span('1492-01-01','1492-01-08'),'8 days');
  assert.equal(span('1492-01-01','1492-06-30'),'6 months');
});
test('ages run on until the next one, and touching ages share a row',()=>{
  assert.ok(isEra(page('First Age'))&&isEra(page('Age of Humanity'))&&isEra(page('The Long Peace','Era')));
  assert.ok(!isEra(page('Ageing Cellar'))&&!isEra(page('Damage'))&&!isEra(page('Village')));
  const today=absDay(cal,parseDate('1492-01-01'));
  const {eras,rest}=splitEras(entries(cal,[dated('Second Age','500-01-01'),dated('First Age','1-01-01','500-01-01'),dated('Third Age','900-01-01'),dated('Fire','950-02-02')]),today);
  assert.deepEqual(eras.map(e=>[e.page.title,e.open,e.row]),[['First Age',false,0],['Second Age',true,0],['Third Age',true,0]]);
  assert.equal(eras[1].e,eras[2].s-1);
  assert.equal(eras[2].e,today);
  assert.deepEqual(rest.map(r=>r.page.title),['Fire']);
});
test('crowded entries bundle, separate ones do not, and nothing overlaps',()=>{
  const list=entries(cal,Array.from({length:9},(_,i)=>dated('Session '+i,'1492-01-0'+(i+1))));
  const far=pack(list,n=>(n-list[0].s)*.1,()=>80),near=pack(list,n=>(n-list[0].s)*200,()=>80);
  assert.equal(far.spots.length,1);
  assert.equal(far.spots[0].items.length,9);
  assert.equal(near.spots.length,9);
  assert.equal(near.lanes,1);
  // At the closest zoom, or all on one day, every entry shows.
  assert.equal(pack(list,n=>(n-list[0].s)*.1,()=>80,false).spots.length,9);
  assert.equal(pack(entries(cal,Array.from({length:5},(_,i)=>dated('S'+i,'1492-01-01'))),()=>0,()=>80).spots.length,5);
});
test('the ruler only draws what is on screen',()=>{
  const from=absDay(cal,parseDate('-2000-01-01')),to=absDay(cal,parseDate('2000-01-01'));
  assert.ok(ticks(cal,from,to,1200/(to-from)).length<20);
  const at=absDay(cal,parseDate('1492-07-20'));
  const days=ticks(cal,at,at+30,40);
  assert.ok(days.length<100&&days.some(t=>t.label.startsWith('1 Eleasis')));
});
test('the next yearly dates wrap past the new year',()=>{
  const list=['*-01-05','*-12-28','*-12-[28-30]'].map((d,i)=>({page:page('H'+i),on:parseYearly(d)}));
  const next=comingUp(cal,list,parseDate('1492-12-29'),3);
  assert.deepEqual(next.map(n=>[n.page.title,n.days]),[['H2',0],['H0',6],['H1',next[2].days]]);
  assert.equal(next[2].start.year,1493);
});
test('the graph keeps one tie per pair and measures steps from a note',()=>{
  const pages=['a','b','c','d','e'].map(id=>({id,parent_id:id==='c'?'b':null}));
  const list=ties(pages,[['a','b'],['b','a'],['c','d'],['a','gone']],[{id:'r',a:'b',b:'a',label:'Rival',attitude:'rival',note:''}]);
  assert.equal(list.length,3);
  assert.equal(list[0].relation.label,'Rival');
  const near=neighbours(list),found=around(near,'a',2);
  assert.deepEqual([...found],[['a',0],['b',1],['c',2]]);
  assert.equal(near.has('e'),false);
  const spots=rings(near,around(near,'a',3),(x,y)=>x.localeCompare(y)),r=id=>Math.hypot(spots.get(id).x,spots.get(id).y);
  assert.ok(r('a')===0&&r('b')<r('c')&&r('c')<r('d'));
  // A note whose way in is hidden still gets a place.
  const cut=new Map([['a',0],['c',2]]);
  for(const p of rings(near,cut,(x,y)=>x.localeCompare(y)).values())assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y));
});
