import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_CALENDAR as cal,STANDARD_CALENDAR,resolveCalendar,addDays,absDay,fromAbs,monthDays,fmtLong,weekday,validDate} from '../src/lib/calendar.ts';
import {STARTER_TYPES,ATLAS_KINDS} from '../src/lib/seed.ts';
import {BUILTIN_TEMPLATES} from '../src/lib/templates.ts';

test('Harptos default keeps numbered months and leaves saved calendars alone',()=>{
  assert.equal(resolveCalendar().name,'Calendar of Harptos');
  assert.equal(resolveCalendar(STANDARD_CALENDAR).harptos,undefined);
  assert.equal(resolveCalendar({name:'Custom'}).weekdays.length,7);
  assert.equal(cal.weekdays.length,10);
  assert.equal(fmtLong(cal,{year:1492,month:0,day:1}),'1 Hammer 1492 DR');
  const festivals=['Midwinter','','','Greengrass','','','Midsummer','','Highharvestide','','Feast of the Moon',''];
  for(const [month,name] of festivals.entries()){
    assert.equal(monthDays(cal,1491,month),name?31:30);
    if(name)assert.equal(fmtLong(cal,{year:1491,month,day:31}),name+' 1491 DR');
    assert.equal(weekday(cal,{year:1491,month,day:1}),0);
  }
});
test('Shieldmeet and date arithmetic survive festival, year and era boundaries',()=>{
  const midsummer={year:1492,month:6,day:31};
  assert.equal(fmtLong(cal,addDays(cal,midsummer,1)),'Shieldmeet 1492 DR');
  assert.equal(fmtLong(cal,addDays(cal,midsummer,2)),'1 Eleasis 1492 DR');
  assert.equal(validDate(cal,{year:1493,month:6,day:32}),false);
  for(const y of [-4,-1,0,1,1491,1492,1493]){
    const first=absDay(cal,{year:y,month:0,day:1});
    const end=absDay(cal,{year:y+1,month:0,day:1});
    assert.equal(end-first,y%4===0?366:365);
    for(let n=first;n<end;n++){
      const d=fromAbs(cal,n);
      assert.equal(d.year,y);
      assert.ok(validDate(cal,d));
      assert.equal(absDay(cal,d),n);
    }
  }
});
test('every atlas variant has exactly one guided template',()=>{
  const kinds=STARTER_TYPES.find(t=>t.id==='location').subtypes;
  assert.equal(new Set(kinds).size,kinds.length);
  for(const name of ATLAS_KINDS)assert.ok(kinds.includes(name));
  for(const name of kinds)assert.equal(BUILTIN_TEMPLATES.filter(t=>t.typeId==='location'&&t.subtype===name).length,1,name);
});
import {referenceRows,isWorldFact,defaultColumns,compareValues} from '../src/lib/props/reference.ts';

test('character infobox and pin previews prioritise lore even on a populated combat sheet',()=>{
  const keys=['AC','hp','max_hp','initiative','pp','player','status','location','role','faction','ancestry'];
  const fields=keys.map(key=>({key,kind:'text'}));
  assert.deepEqual(referenceRows(fields,'character').map(f=>f.key),['role','ancestry','location','faction']);
  assert.deepEqual(keys.filter(k=>isWorldFact(k,'character')),['status','location','role','faction','ancestry']);
});

test('automatic note table columns favour useful world facts at each pane width',()=>{
  const fields=['subtype','status','ac','hp','role','location','faction','ancestry'].map(key=>({key,kind:'text'}));
  const used=new Set(['subtype','ac','hp']);
  assert.deepEqual(defaultColumns(fields,'character',used,1280),['subtype']);
  for(const key of ['faction','status','location','role'])used.add(key);
  assert.deepEqual(defaultColumns(fields,'character',used,1024),['subtype','role','location','faction']);
  assert.deepEqual(defaultColumns(fields,'character',used,460),['subtype']);
  assert.deepEqual(defaultColumns(fields,'character',new Set(),1024),[]);
});

test('table sorting uses natural order, handles negative numbers and keeps missing values last',()=>{
  const names=['Session 11','','Session 2'];
  assert.deepEqual(names.sort((a,b)=>compareValues(a,b,1)),['Session 2','Session 11','']);
  assert.deepEqual(names.sort((a,b)=>compareValues(a,b,-1)),['Session 11','Session 2','']);
  assert.ok(compareValues('-10','-2',1,true)<0);
});
