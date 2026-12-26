import test from 'node:test';
import assert from 'node:assert/strict';
import {beforeClosing,saveWaiting} from '../src/lib/unsaved.ts';

test('closing waits for every save, even when one fails',async()=>{
  const seen=[];
  const stops=[
    beforeClosing(()=>{throw Error('no disk')}),
    beforeClosing(async()=>{await new Promise(r=>setTimeout(r,20));seen.push('map')}),
    beforeClosing(()=>{seen.push('note')}),
  ];
  await saveWaiting();
  assert.deepEqual(seen.sort(),['map','note']);
  stops.forEach(stop=>stop());
});

test('a screen that has gone is not saved again',async()=>{
  let saves=0;
  beforeClosing(()=>saves++)();
  await saveWaiting();
  assert.equal(saves,0);
});
