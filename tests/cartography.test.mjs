import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newScene,place,distance,calibrate,squareCenter,squares,pathCells,templateEnd} from '../src/modules/vtt/scene.ts';
import {describe,scaleFor,lengthOf} from '../src/lib/maps/routes.ts';

test('trace a printed grid from either direction, preserving fractional columns',()=>{
  const a={x:64,y:109},b={x:299,y:109};
  for(const [p,q] of [[a,b],[b,a],[a,{x:65,y:344}]]){
    const scene={...newScene(),...calibrate(p,q,5),feet:10};
    assert.equal(scene.grid,1200/47);
    assert.equal(distance(a,b,scene),50);
    const {x,y}=place({x:68,y:111},scene,800);
    assert.ok(Math.abs(x-87.5)<1e-9&&Math.abs(y-132.5)<1e-9);
  }
  assert.equal(calibrate(a,a,1),undefined);
  assert.equal(calibrate(a,b,0),undefined);
  assert.equal(calibrate(a,b,1.5),undefined);
});

test('large tokens snap by their footprint and fit inside an offset grid',()=>{
  const scene={...newScene(),dx:20,dy:-20};
  assert.deepEqual(place({x:0,y:850},scene,800,2),{x:60,y:740});
  assert.deepEqual(place({x:1199,y:-20},scene,800,3),{x:1085,y:115});
  assert.deepEqual(place({x:500,y:0},scene,80,4),{x:510,y:40});
  scene.snap=false;
  assert.deepEqual(place({x:0,y:800},scene,800,4),{x:100,y:700});
});

test('route distances use image proportions and count all legs',()=>{
  const points=[{x:0,y:0},{x:.5,y:0},{x:.5,y:1}];
  const scale=scaleFor(points.slice(0,2),.5,12,'mi');
  assert.equal(lengthOf(points,.5),1);
  assert.equal(describe(points,.5,scale),'24 mi');
  assert.equal(describe(points,2,scale),'60 mi');
  assert.equal(describe(points,2),'3 points');
  assert.equal(scaleFor([points[0],points[0]],.5,1,'km'),undefined);
  assert.equal(scaleFor(points.slice(0,2),.5,0,'km'),undefined);
});

test('battle rulers use grid cells regardless of snap or offset',()=>{
  const scene={...newScene(),snap:false,dx:20,dy:-20};
  const cell=(x,y)=>squareCenter({x,y},scene,800);
  const start=cell(11,41),end=cell(165,145);
  assert.deepEqual(start,{x:35,y:65});
  assert.equal(distance(start,cell(59,89),scene),0);
  assert.equal(distance(cell(59,89),cell(61,90),scene),5);
  assert.equal(squares(start,end,scene),3);
  assert.equal(distance(end,start,scene),15);
  assert.equal(pathCells(start,end,scene).length,3);
  assert.deepEqual(pathCells(start,end,scene).at(-1),end);
  assert.deepEqual(pathCells(end,end,scene),[]);
  scene.diagonal='alternating';
  scene.feet=10;
  assert.equal(distance(start,end,scene),40);
  assert.equal(distance(end,start,scene),40);
  assert.equal(distance(start,cell(165,41),scene),30);
});

test('spell sizes use whole grid increments and preserve direction',()=>{
  const scene=newScene(),origin={x:50,y:50};
  assert.deepEqual(templateEnd(origin,{x:104,y:122},scene),{x:110,y:130});
  assert.deepEqual(templateEnd(origin,origin,scene),origin);
});

test('atlas ruler uses a straight line and can be recalibrated without moving the endpoints',()=>{
  const path=[{x:.2,y:.4},{x:.5,y:.6}];
  assert.equal(describe(path,2,undefined,1200),'600 px');
  assert.equal(describe(path,2,scaleFor(path,2,25,'mi')),'25 mi');
  assert.equal(describe(path,2,scaleFor(path,2,1.5,'km')),'1.5 km');
});
