import {test} from 'node:test';
import assert from 'node:assert/strict';
import {zoomFactor} from '../src/lib/wheel.ts';
test('zoom treats line and pixel input alike and caps jumps in both directions',()=>{
  const zoom=(deltaY,deltaMode=0,speed=1)=>zoomFactor({deltaY,deltaMode,ctrlKey:false},speed);
  assert.equal(zoom(3,1),zoom(96));
  assert.equal(zoom(1,2),zoom(100));
  assert.ok(zoom(-100,0,2)>zoom(-100));
  assert.equal(zoom(900),zoom(1e6));
  assert.ok(Math.abs(zoom(900)*zoom(-900)-1)<1e-9);
});
