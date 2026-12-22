import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tickConditions} from '../src/lib/tools/conditionTimers.ts';

test('timers expire on their own edge and keep indefinite statuses',()=>{
  const row={conditions:['Blinded','Prone','Charmed'],timers:{
    Blinded:{rounds:2,ends:'start'},Prone:{rounds:1,ends:'end'},Invisible:{rounds:1,ends:'end'}
  }};
  assert.deepEqual(tickConditions(row,'start'),[]);
  assert.deepEqual(tickConditions(row,'end'),['Prone']);
  assert.deepEqual(tickConditions(row,'start'),['Blinded']);
  assert.deepEqual(row,{conditions:['Charmed'],timers:{}});
  assert.deepEqual(tickConditions({conditions:['Frightened']},'start'),[]);
});
