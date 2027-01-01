import test from 'node:test';
import assert from 'node:assert/strict';
import {highlights,tableAmounts} from '../src/lib/noteHighlights.ts';

test('markers only apply to complete phrases on one line',()=>{
  const text='==gold== or ==violet: **a key**==. ==X==';
  const marks=[...highlights(text)];
  assert.deepEqual(marks.map(s=>[s.tone,text.slice(s.start,s.end)]),[
    ['gold','gold'],['violet','**a key**'],['gold','X']
  ]);
  for(const bad of ['a == b == c','===','=x=','==two\nlines==','\\==escaped==','==broken'])assert.deepEqual([...highlights(bad)],[]);
});

test('dice and coins include modifiers and denominations without colouring unrelated words',()=>{
  const text='Roll d20, 2d6 + 3, 1D8-1 or d100 for 1,250 gp, 10SP, 3 ep, 1 pp and 5 cp.';
  assert.deepEqual([...tableAmounts(text)].map(s=>text.slice(s.from,s.to)),
    ['d20','2d6 + 3','1D8-1','d100','1,250 gp','10SP','3 ep','1 pp','5 cp']);
  assert.deepEqual([...tableAmounts('food20 d20s d2000 20 hp 3 apples 10gps 2 XP')],[]);
});
