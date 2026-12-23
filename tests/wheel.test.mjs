import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fan,middle,rings,seat,slice} from '../src/modules/vtt/wheel.ts';
test('the wheel stays in view, and only shrinks when there is no room',()=>{
  assert.deepEqual(seat({x:500,y:400},{w:1000,h:800}),{x:500,y:400,scale:1});
  const corner=seat({x:0,y:800},{w:1000,h:800});
  assert.deepEqual(corner,{x:204,y:596,scale:1});
  const small=seat({x:10,y:10},{w:300,h:700});
  assert.ok(small.scale<1&&small.x===150);
});
test('the first word is at the top and the fan opens round its own word',()=>{
  const up=middle(-1/16,1/16,rings.inner);
  assert.ok(Math.abs(up.x)<1e-9&&up.y<0);
  const f=fan(2,8,3);
  assert.equal(f.length,3);
  assert.ok(Math.abs((f[0][0]+f[2][1])/2-.25)<1e-9);
  assert.ok(fan(0,8,7).at(-1)[1]-fan(0,8,7)[0][0]<1);
  assert.match(slice(0,.1,rings.inner),/^M.*Z$/);
});
