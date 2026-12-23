import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newScene} from '../src/modules/vtt/scene.ts';
import {circlePath,shapePath,squaresAlong} from '../src/modules/vtt/fog.ts';

const scene={...newScene(),grid:24};
test('a fast drag paints every square it crosses, once',()=>{
  assert.equal(squaresAlong({x:25,y:25},{x:475,y:25},scene,800).length,10);
  assert.deepEqual(squaresAlong({x:60,y:60},{x:70,y:70},scene,800),['M50.0 50.0L100.0 50.0L100.0 100.0L50.0 100.0Z']);
});
test('squares follow a shifted grid and stop at the map',()=>{
  assert.match(squaresAlong({x:60,y:60},{x:60,y:60},{...scene,dx:50,dy:0},800)[0],/^M25\.0 50\.0/);
  assert.equal(squaresAlong({x:1175,y:25},{x:1500,y:25},scene,800).length,1);
});
test('circles and outlines are closed shapes',()=>{
  assert.equal(circlePath({x:100,y:100},50),'M50.0 100.0a50.0 50.0 0 1 0 100.0 0a50.0 50.0 0 1 0 -100.0 0Z');
  assert.equal(shapePath([{x:0,y:0},{x:9,y:0},{x:9,y:9}]),'M0.0 0.0L9.0 0.0L9.0 9.0Z');
});
