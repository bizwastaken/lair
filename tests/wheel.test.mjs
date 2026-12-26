import {test} from 'node:test';
import assert from 'node:assert/strict';
import {zoomFactor,middle,rings,seat,slice} from '../src/lib/wheel.ts';
test('zoom treats line and pixel input alike and caps jumps in both directions',()=>{
  const zoom=(deltaY,deltaMode=0,speed=1)=>zoomFactor({deltaY,deltaMode,ctrlKey:false},speed);
  assert.equal(zoom(3,1),zoom(96));
  assert.equal(zoom(1,2),zoom(100));
  assert.ok(zoom(-100,0,2)>zoom(-100));
  assert.equal(zoom(900),zoom(1e6));
  assert.ok(Math.abs(zoom(900)*zoom(-900)-1)<1e-9);
});
test('the wheel stays in view, and only shrinks when there is no room',()=>{
  assert.deepEqual(seat({x:500,y:400},{w:1000,h:800}),{x:500,y:400,scale:1});
  const corner=seat({x:0,y:800},{w:1000,h:800});
  assert.deepEqual(corner,{x:rings.size+8,y:800-rings.size-40,scale:1});
  const small=seat({x:10,y:10},{w:200,h:700});
  assert.ok(small.scale<1&&small.x===100);
});
test('the first tool is centred above the hub',()=>{
  const up=middle(-1/16,1/16,rings.inner);
  assert.ok(Math.abs(up.x)<1e-9&&up.y<0);
  assert.match(slice(0,.1,rings.inner),/^M.*Z$/);
});
