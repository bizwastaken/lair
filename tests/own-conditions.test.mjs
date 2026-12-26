import test from 'node:test';
import assert from 'node:assert/strict';
import {nameProblem,readOwn,renameOn,withOwn} from '../src/lib/tools/ownConditions.ts';

test('A campaign keeps its own conditions in order',()=>{
  const one=withOwn([],{name:' Soaked ',text:' Cold hurts more. '}),two=withOwn(one,{name:'Bleeding',text:''});
  assert.deepEqual(two,[{name:'Bleeding',text:''},{name:'Soaked',text:'Cold hurts more.'}]);
  assert.deepEqual(withOwn(two,{name:'Wet',text:''},'Soaked').map(c=>c.name),['Bleeding','Wet']);
  assert.deepEqual(readOwn([null,{name:''},{name:'Cursed'}]),[{name:'Cursed',text:''}]);
  assert.deepEqual(readOwn(undefined),[]);
});
test('A name is used once',()=>{
  assert.ok(nameProblem('prone ',['Prone']));
  assert.ok(nameProblem(' ',[]));
  assert.equal(nameProblem('soaked',['Prone','Soaked'],'Soaked'),'');
});
test('Creatures follow a renamed or deleted condition',()=>{
  const row={conditions:['Prone','Soaked'],timers:{Soaked:{rounds:2,ends:'end'}}};
  assert.ok(renameOn(row,'Soaked','Wet'));
  assert.deepEqual(row,{conditions:['Prone','Wet'],timers:{Wet:{rounds:2,ends:'end'}}});
  renameOn(row,'Wet');
  assert.deepEqual(row,{conditions:['Prone'],timers:{}});
  assert.ok(!renameOn(row,'Wet','Damp'));
});
