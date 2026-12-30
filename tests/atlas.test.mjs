import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ancestors,blockedMaps,landmark,validBorder,labelPoint,fitCamera,restoreCamera} from '../src/lib/maps/atlas.ts';
import {journey,walking,validPace,linkStops,followPins} from '../src/lib/maps/routes.ts';

const edge=(id,...children)=>({id,name:id,pins:children.map(map=>({map}))});
test('atlas shows the path entered and blocks indirect cycles across multiple parents',()=>{
  const index=[edge('world','south','north'),edge('south','town'),edge('north','town'),edge('town','inn')];
  assert.deepEqual(ancestors('inn',index,['world','north','town']),['world','north','town']);
  assert.deepEqual(ancestors('inn',index),['world','south','town']);
  assert.deepEqual(blockedMaps('town',index),new Set(['world','south','north','town']));
  assert.deepEqual(ancestors('town',[edge('town','inn'),edge('inn','town')]),['inn']);
});
test('camera keeps the same image point centred on a smaller screen and accepts older maps',()=>{
  assert.deepEqual(restoreCamera({x:15,y:20,k:2,w:800,h:600},600,500),{x:-85,y:-30,k:2});
  assert.deepEqual(restoreCamera({x:15,y:20,k:2},600,500),{x:15,y:20,k:2});
});
test('invalid borders are rejected, labels stay inside concave territories',()=>{
  const p=(x,y)=>({x,y});
  const a=p(0,0),b=p(1,0),c=p(1,1),d=p(0,1);
  assert(!validBorder([a,b,d,c]));
  assert(!validBorder([a,b,b,c,d]));
  assert(!validBorder([a,b,p(.5,0)]));
  assert(!validBorder([a,b,p(2,.5)]));
  const coast=[a,b,c,p(.8,1),p(.8,.2),p(.3,.2),p(.3,1),d];
  assert(validBorder(coast));
  assert.deepEqual(labelPoint(coast),p(.15,.5));
});
test('map symbols distinguish common location types and leave unknown kinds alone',()=>{
  assert.equal(landmark('PORT').icon,'ship');
  assert.notEqual(landmark('Temple').color,landmark('Tavern').color);
  assert.equal(landmark('Custom site'),undefined);
});
test('travel plans use the map scale, stored pace, daily limits and terrain',()=>{
  const points=[{x:0,y:0},{x:.5,y:0},{x:.5,y:1}];
  const plan=walking();
  for(const [unit,perWidth] of [['mi',24],['ft',126720],['m',38624.256],['km',38.624256]]){
    assert.equal(journey(points,.5,{unit,perWidth},plan),'1 day');
    assert.equal(journey(points,.5,{unit,perWidth},{...plan,rough:true}),'2 days');
  }
  assert.equal(journey(points,.5,{unit:'km',perWidth:47.5}),'1 day 1 hr 30 min');
  assert.equal(journey(points,.5,undefined),'');
  assert.equal(journey(points,.5,{unit:'mi',perWidth:30},{...plan,hours:0}),'');
  assert(!validPace({...plan,hours:25}));
  assert(!validPace({...plan,speed:0}));
});

test('stops follow their pin, and only rough stretches slow the journey',()=>{
  const pins=[{id:'town',x:.5,y:0}];
  const routes=[{id:'r',name:'Road',points:[{x:0,y:0},{x:.5,y:0},{x:1,y:0}]}];
  linkStops(routes,pins);
  assert.deepEqual(routes[0].points.map(p=>p.pin),[undefined,'town',undefined]);
  const scale={perWidth:48,unit:'mi'},pace={speed:3,unit:'mi',hours:8,rough:false};
  assert.equal(journey(routes[0].points,1,scale,pace),'2 days');
  routes[0].points[2].rough=true;
  assert.equal(journey(routes[0].points,1,scale,pace),'3 days');
  assert.equal(journey(routes[0].points,1,scale,{...pace,rough:true}),'4 days');
  pins[0].x=.25;
  followPins(routes,pins);
  assert.equal(routes[0].points[1].x,.25);
  assert.equal(journey(routes[0].points,1,scale,pace),'3 days 4 hr');
  followPins(routes,[]);
  assert.deepEqual(routes[0].points[1],{x:.25,y:0});
});

test('a fitted map fills the new viewport, while a panned map keeps its focal point',()=>{
  const image={w:2000,h:1000},room={w:1000,h:800};
  const fit=fitCamera(image,room);
  assert.deepEqual(fit,{x:30,y:165,k:.47});
  const tall=fitCamera(image,{w:1600,h:600});
  assert.deepEqual(restoreCamera({...fit,...room},1600,600,image),tall);
  assert.deepEqual(restoreCamera({x:70,y:148.5,k:.457,...room},1600,600,image),tall);
  assert.deepEqual(restoreCamera({...fit,...room,x:0},1600,600,image),{x:300,y:65,k:.47});
});
