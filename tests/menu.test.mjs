import {test} from 'node:test';
import assert from 'node:assert/strict';
import {beside,byLetter,flyout,step,towards} from '../src/lib/menu.ts';
const room={w:1000,h:700},size={w:200,h:300};
test('a menu opens from the pointer, towards the side with room',()=>{
  assert.deepEqual(beside({x:100,y:100},size,room),{x:100,y:100,from:'left top'});
  assert.deepEqual(beside({x:950,y:650},size,room),{x:750,y:350,from:'right bottom'});
});
test('a menu that fits on neither side still stays on screen',()=>{
  const spot=beside({x:150,y:200},size,{w:300,h:380});
  assert.equal(spot.x,92);
  assert.equal(spot.y,72);
  assert.equal(beside({x:5,y:5},{w:400,h:900},{w:300,h:380}).y,8);
});
test('a second menu sits beside its row and flips at the edge',()=>{
  assert.equal(flyout({x:100,y:50,w:200,h:30},size,room).x,304);
  assert.deepEqual(flyout({x:780,y:600,w:200,h:30},size,room),{x:576,y:392,from:'right top'});
});
test('only a pointer on its way into the second menu keeps it open',()=>{
  const menu={x:300,y:100,w:200,h:200};
  assert.equal(towards({x:200,y:110},{x:206,y:116},menu),true);
  assert.equal(towards({x:200,y:110},{x:200,y:116},menu),false);
  assert.equal(towards({x:200,y:110},{x:201,y:116},menu),false);
  assert.equal(towards({x:200,y:110},{x:190,y:112},menu),false);
  // The same when it opened on the left.
  assert.equal(towards({x:600,y:110},{x:592,y:114},menu),true);
  assert.equal(towards({x:600,y:110},{x:608,y:114},menu),false);
});
test('arrow keys skip dividers and disabled rows, and go round',()=>{
  const rows=[false,true,false,true];
  assert.equal(step(rows,-1,1),1);
  assert.equal(step(rows,-1,-1),3);
  assert.equal(step(rows,1,1),3);
  assert.equal(step(rows,3,1),1);
  assert.equal(step([false,false],-1,1),-1);
  assert.equal(step([],-1,1),-1);
});
test('typing a letter moves to the next row that starts with it',()=>{
  const labels=['Open',undefined,'Pin','Open beside'];
  assert.equal(byLetter(labels,-1,'o'),0);
  assert.equal(byLetter(labels,0,'O'),3);
  assert.equal(byLetter(labels,3,'o'),0);
  assert.equal(byLetter(labels,0,'z'),-1);
});
