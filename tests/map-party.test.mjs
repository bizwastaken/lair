import {test} from 'node:test';
import assert from 'node:assert/strict';
import {byRoad,curve,lengthOf,nameStretch,smooth,step,trace} from '../src/lib/maps/routes.ts';
import {snapPlace} from '../src/lib/maps/whereabouts.ts';
import {nameSpot,partyPin} from '../src/lib/maps/atlas.ts';

test('flag drops snap to the closest marker face or tip at any zoom',()=>{
  const a={x:.5,y:.5},b={x:.53,y:.5};
  const find=(x,y,w=1000)=>snapPlace([a,b],{x,y},w,500,()=>15);
  assert.equal(find(.5,.47),a);
  assert.equal(find(.53,.5),b);
  assert.equal(find(.52,.47),b);
  assert.equal(find(.45,.47),undefined);
  assert.equal(find(.45,.47,400),a);
});
test('a dragged flag can reach further for a place, and still takes the closest',()=>{
  const a={x:.5,y:.5},b={x:.6,y:.5};
  const find=(x,reach)=>snapPlace([a,b],{x,y:.5},1000,500,()=>0,reach);
  assert.equal(find(.46),undefined);
  assert.equal(find(.46,56),a);
  assert.equal(find(.56,56),b);
  assert.equal(find(.4,56),undefined);
});

const stop=(x,y,pin,rough)=>({x,y,...(pin&&{pin}),...(rough&&{rough})});
const route=(id,points)=>({id,name:id,points});

test('a journey joins saved routes at the pins they share',()=>{
  const routes=[route('a',[stop(0,0,'home'),stop(.1,0),stop(.2,0,'inn')]),route('b',[stop(.2,.3,'keep'),stop(.2,0,'inn')])];
  const way=byRoad('home','keep',routes,1);
  assert.deepEqual(way.map(p=>[p.x,p.y]),[[0,0],[.1,0],[.2,0],[.2,.3]]);
  assert.ok(Math.abs(lengthOf(way,1)-.5)<1e-9);
  assert.equal(byRoad('home','island',routes,1),undefined);
  assert.equal(byRoad('home','home',routes,1),undefined);
});
test('difficult ground counts double and stays on its own stretch when walked back',()=>{
  const routes=[route('pass',[stop(0,0,'a'),stop(.1,0,'',true),stop(.4,0,'b')])];
  assert.deepEqual(byRoad('b','a',routes,1).map(p=>!!p.rough),[false,false,true]);
  assert.deepEqual(byRoad('a','b',routes,1).map(p=>!!p.rough),[false,true,false]);
  const both=[route('short',[stop(0,0,'a'),stop(.4,0,'b',true)]),route('long',[stop(0,0,'a'),stop(.2,.2),stop(.4,0,'b')])];
  assert.equal(byRoad('a','b',both,1).length,3);
});
test('a drawn road passes through every stop and never loops',()=>{
  assert.equal(curve([{x:1,y:1}]),'');
  const points=[{x:0,y:0},{x:100,y:0},{x:100,y:100}];
  const numbers=curve(points).match(/-?[\d.]+/g).map(Number);
  assert.deepEqual(numbers.slice(-2),[100,100]);
  assert.ok(numbers.every(n=>n>=-34&&n<=134));
  assert.ok(!curve([points[0],points[0],points[1]]).includes('NaN'));
});
test('territory names stay inside, avoid pins and disappear when too small',()=>{
  const box=[{x:0,y:0},{x:400,y:0},{x:400,y:200},{x:0,y:200}];
  const free=nameSpot(box,'North March',[]);
  assert.ok(Math.abs(free.x-200)<1&&Math.abs(free.y-100)<14);
  const pin={l:140,r:260,t:60,b:140};
  const moved=nameSpot(box,'North March',[pin]);
  assert.ok(moved.y+moved.size*.7<=pin.t+1||moved.y-moved.size*.7>=pin.b-1);
  assert.equal(nameSpot(box.map(p=>({x:p.x/8,y:p.y/8})),'North March',[]),undefined);
});
test('the party shows on the pin that leads to them, however deep the maps go',()=>{
  const index=[{id:'world',name:'',pins:[{id:'w',x:0,y:0,map:'region'}]},{id:'region',name:'',pins:[{id:'r',x:0,y:0,map:'town'},{id:'back',x:0,y:0,map:'world'}]},{id:'town',name:'',pins:[{id:'inn',x:0,y:0,pageId:'inn'}]}];
  const here=pin=>pin.pageId==='inn';
  for(const [map,pin] of [['world','w'],['region','r'],['town','inn']])assert.equal(partyPin(index.find(m=>m.id===map).pins,index,here)?.id,pin);
  assert.equal(partyPin(index[0].pins,index,()=>false),undefined);
});

test('road names sit on the straight part and hide when nothing fits',()=>{
  const straight=trace([{x:0,y:0},{x:300,y:0}]);
  assert.ok(Math.abs(nameStretch(straight,100)-.5)<.01);
  assert.equal(nameStretch(straight,280),undefined);
  // A hairpin followed by a long straight: the name belongs on the straight.
  const bent=trace([{x:0,y:0},{x:40,y:60},{x:80,y:0},{x:400,y:0}]);
  assert.ok(nameStretch(bent,120)*lengthOf(bent,1)-60>=130);
  // An S-bend crosses the ruler in the middle, so it must not pass for straight.
  assert.equal(nameStretch(trace([0,25,-25,25,-25,25,0].map((y,i)=>({x:i*30,y}))),130),undefined);
  assert.equal(Math.round(straight.at(-1).x),300);
});

test('a dragged way keeps its bends, drops the wobble and can be taken back',()=>{
  const drag=points=>points.reduce((way,[x,y])=>step(way,{x,y},1,.01),[]);
  const out=Array.from({length:20},(_,i)=>[i*.02,0]),up=Array.from({length:10},(_,i)=>[.38,(i+1)*.02]);
  assert.equal(drag([[0,0],[.001,0],[.02,0]]).length,2);
  const bent=drag([...out,...up]);
  const kept=smooth(bent,1,.007);
  assert.equal(kept.length,3);
  assert.ok(Math.abs(kept[1].x-.38)<1e-9&&kept[1].y===0);
  assert.equal(smooth(drag(out.map(([x],i)=>[x,i%2*.004])),1,.007).length,2);
  // Back down the same way, then on to the right.
  const back=drag([...out,...up,...up.toReversed(),[.4,0],[.42,0]]);
  assert.ok(back.every(p=>p.y<.03));
  // Shape on screen is what counts, so height is measured in the same unit as width.
  assert.equal(smooth([{x:0,y:0},{x:.5,y:.02},{x:1,y:0}],.2,.007).length,2);
});
