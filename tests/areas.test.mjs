import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newScene,areaStart,areaEnd,areaCells,areaSize,slideArea,roomWalls} from '../src/modules/vtt/scene.ts';

// 24 columns on a 1200-wide map: every square is 50 units.
const scene=newScene();
const p=(x,y)=>({x,y});
const area=(kind,a,b)=>({kind,a,b,ink:'#000000'});

test('a 20 ft radius from a corner covers the same squares in every direction',()=>{
  const cells=areaCells(area('circle',p(500,400),p(700,400)),scene,800);
  assert.equal(cells.length,52);
  for(const c of cells)assert.ok(cells.some(d=>d.x===1000-c.x&&d.y===800-c.y));
  assert.equal(areaSize(area('circle',p(500,400),p(700,400)),scene),'20 ft radius');
});
test('a line covers one row and leaves out the caster',()=>{
  const cells=areaCells(area('line',p(125,125),p(425,125)),scene,800);
  assert.deepEqual(cells.map(c=>c.x),[175,225,275,325,375,425]);
  assert.ok(cells.every(c=>c.y===125));
});
test('a cone widens away from the caster and never covers them',()=>{
  const cells=areaCells(area('cone',p(125,425),p(425,425)),scene,800);
  const column=x=>cells.filter(c=>c.x===x).length;
  assert.equal(column(125),0);
  assert.ok(column(175)>=1&&column(375)>column(225));
});
test('squares snap to corners and stay square whichever way they are dragged',()=>{
  const a=areaStart('square',p(412,389),scene,800);
  assert.deepEqual(a,p(400,400));
  const b=areaEnd('square',a,p(260,330),scene);
  assert.deepEqual(b,p(250,250));
  assert.equal(areaCells(area('square',a,b),scene,800).length,9);
});
test('areas are clipped to the map and follow an offset grid',()=>{
  assert.equal(areaCells(area('circle',p(0,0),p(100,0)),scene,800).length,3);
  const shifted={...scene,dx:20,dy:-10};
  const a=areaStart('square',p(400,400),shifted,800);
  assert.deepEqual(a,p(410,395));
  assert.equal(areaCells(area('square',a,areaEnd('square',a,p(510,495),shifted)),shifted,800).length,4);
});
test('nothing is covered before an area has a size',()=>{
  assert.deepEqual(areaCells(area('circle',p(400,400),p(400,400)),scene,800),[]);
});
test('a kept area slides by whole squares',()=>{
  const next=slideArea({...area('circle',p(500,400),p(700,400)),id:'x'},p(80,-20),scene);
  assert.deepEqual([next.a,next.b,next.id],[p(600,400),p(800,400),'x']);
});
test('a room next to another shares its wall and keeps its door',()=>{
  const first=roomWalls(p(100,100),p(300,300),[]);
  assert.equal(first.length,4);
  const second=roomWalls(p(300,100),p(500,300),first);
  assert.equal(second.length,3);
  assert.ok(second.every(w=>!(w.a.x===300&&w.b.x===300)));
  // A longer side only gets the part that is missing.
  const longer=roomWalls(p(300,100),p(500,400),first);
  assert.ok(longer.some(w=>w.a.x===300&&w.b.x===300&&Math.abs(w.a.y-w.b.y)===100));
  // A door in the shared wall is never bricked up.
  const split=[...first.filter(w=>!(w.a.x===300&&w.b.x===300)),{a:p(300,100),b:p(300,180)},{a:p(300,180),b:p(300,220),door:true,open:true},{a:p(300,220),b:p(300,300)}];
  assert.equal(roomWalls(p(300,100),p(500,300),split).length,3);
});
