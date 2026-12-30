import test from 'node:test';
import assert from 'node:assert/strict';
import {newestFirst} from '../src/lib/sessions.ts';
const order=(...list)=>list.map(v=>typeof v==='string'?{title:v}:v).sort(newestFirst).map(p=>p.title);
test('the newest session comes first, with 10 after 9',()=>{
  assert.deepEqual(order('1. The Earthquake','10. Home','9. Away','2. The Temple'),['10. Home','9. Away','2. The Temple','1. The Earthquake']);
  assert.deepEqual(order('Session 9','Session 10','8. A Dead Lovestory'),['Session 10','Session 9','8. A Dead Lovestory']);
});
test('sessions without a number go by date',()=>{
  assert.deepEqual(order({title:'Spring',date:'1492-3-9'},'Undated',{title:'Autumn',date:'1492-10-2'},'3. Numbered'),['3. Numbered','Autumn','Spring','Undated']);
});
