import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_CALENDAR,STANDARD_CALENDAR,absDay,addDays,monthDays,monthWeeks,weekOf,weekday} from '../src/lib/calendar.ts';
import {dayMarks} from '../src/lib/calendar-ui/timeline.ts';

const eight={...STANDARD_CALENDAR,weekdays:'ABCDEFGH'.split(''),months:Array.from({length:12},(_,i)=>({name:'M'+i,length:30}))};
test('a month is whole weeks, with the neighbouring days at the ends',()=>{
  for(const c of [eight,STANDARD_CALENDAR])for(const year of [-3,0,1,1989])for(let m=0;m<12;m++){
    const rows=monthWeeks(c,year,m),days=rows.flatMap(r=>r.days);
    assert.ok(rows.every(r=>r.days.length===c.weekdays.length));
    days.forEach((d,i)=>{assert.equal(absDay(c,d),absDay(c,days[0])+i);assert.equal(weekday(c,d),i%c.weekdays.length)});
    assert.equal(days.filter(d=>d.month===m&&d.year===year).length,monthDays(c,year,m));
    assert.ok(rows.every(r=>r.days.some(d=>d.month===m)));
  }
});
test('week numbers count up through the year',()=>{
  for(const c of [eight,STANDARD_CALENDAR,{...eight,overflow:false}]){
    const n=Array.from({length:12},(_,m)=>monthWeeks(c,1989,m).map(r=>r.n)).flat();
    assert.equal(n[0],1);
    n.slice(1).forEach((x,i)=>assert.ok(x-n[i]===1||c.overflow&&x===n[i],n.join()));
  }
});
test('weeks that restart each month leave gaps, and festivals stand alone',()=>{
  const rows=monthWeeks({...eight,overflow:false,firstWeekDay:2},5,0);
  assert.deepEqual(rows[0].days.slice(0,3),[null,null,{year:5,month:0,day:1}]);
  const summer=monthWeeks(DEFAULT_CALENDAR,1492,6);
  assert.deepEqual(summer.map(r=>r.days.length),[10,10,10,1,1]);
  assert.ok(summer[3].feast&&summer[4].feast);
  assert.ok(summer.slice(0,3).every(r=>r.days.every(Boolean)));
});
test('stepping by weeks reaches every day once',()=>{
  for(const c of [eight,DEFAULT_CALENDAR]){
    let d={year:1491,month:11,day:20},last=absDay(c,weekOf(c,d).days.filter(Boolean)[0])-1;
    for(let i=0;i<60;i++){
      const days=weekOf(c,d).days.filter(Boolean);
      for(const x of days)assert.equal(absDay(c,x),++last);
      d=addDays(c,days.at(-1),1);
    }
  }
});
test('long periods and ages do not mark every day',()=>{
  const page=(title,subtype='')=>({id:title,title,subtype,type_id:'event'});
  const at=(month,day,year=10)=>({year,month,day}),first=absDay(eight,at(3,1)),last=first+29;
  const {days,through}=dayMarks(eight,[
    {page:page('Feast'),start:at(3,5),end:null},
    {page:page('Fair'),start:at(2,29),end:at(3,2)},
    {page:page('War'),start:at(1,1),end:at(6,1)},
    {page:page('Age of Ice'),start:at(0,1,1),end:null},
  ],first,last,absDay(eight,at(5,1)));
  assert.deepEqual([...days].map(([n,l])=>[n-first,l.map(e=>e.page.title).join()]).sort((a,b)=>a[0]-b[0]),[[0,'Fair'],[1,'Fair'],[4,'Feast']]);
  assert.deepEqual(through.map(e=>e.page.title).sort(),['Age of Ice','War']);
});
