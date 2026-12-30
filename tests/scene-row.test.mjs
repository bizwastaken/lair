import test from 'node:test';
import assert from 'node:assert/strict';
import {sceneRow} from '../src/lib/sceneRow.ts';
const all=()=>true;
test('scene notes stay in order, with choices side by side',()=>{
  const m={start:'a',finish:'z',steps:[['1'],['2','3']],routes:[['1','z']]};
  assert.deepEqual(sceneRow(m,all),[['a'],['1'],['2','3'],['z']]);
  assert.deepEqual(sceneRow(m,id=>id!=='1'),[['a'],['2','3'],['z']]);
});
test('a session without scene notes has no row',()=>{
  assert.deepEqual(sceneRow(undefined,all),[]);
  assert.deepEqual(sceneRow({start:'',finish:'',steps:[]},all),[]);
});
