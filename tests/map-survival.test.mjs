import {test} from 'node:test';
import assert from 'node:assert/strict';
import {eat,findWay,foodDays,outfit,passed,watch} from '../src/lib/maps/survival.ts';
import {dayOn,journeyNotes,roughAt} from '../src/lib/maps/journey.ts';
import {inRange,zoomLevel} from '../src/lib/maps/cartography.ts';
import {forPlayers} from '../src/lib/maps/playerMap.ts';

const dice=(...rolls)=>()=>rolls.shift();
const scale={perWidth:240,unit:'mi'};

test('finding the way: speed and rough ground count, and getting lost costs hours',()=>{
  assert.equal(findWay({bonus:2},false,'normal',8,dice(8)).lost,0);
  assert.equal(findWay({bonus:2},true,'normal',8,dice(8,4)).lost,4);
  assert.equal(findWay({},false,'slow',8,dice(5)).lost,0);
  assert.equal(findWay(undefined,false,'fast',8,dice(14,6)).lost,6);
  assert.equal(findWay(undefined,false,'normal',3,dice(1,6)).lost,2);
  assert.ok(passed(watch({bonus:4},'normal',dice(8))));assert.ok(!passed(watch({bonus:4},'fast',dice(8))));
});
test('lost hours shorten the day but never stop it',()=>{
  const j={name:'',points:[{x:0,y:0},{x:.5,y:0},{x:1,y:0,rough:true}],gone:0,days:[]};
  assert.ok(Math.abs(dayOn(j,1,scale,'normal',4).to-.05)<1e-9);
  assert.ok(dayOn(j,1,scale,'normal',99).to>0);
  assert.ok(!roughAt(j,1,.2));assert.ok(roughAt(j,1,.8));
});
test('food runs down, foraging adds to it, and nobody eats what is not there',()=>{
  const kit=outfit({on:true,food:5,mouths:4});
  assert.deepEqual(eat(kit,'plenty','normal',dice(20)),{found:0,ate:4,short:0});
  assert.deepEqual(eat({...kit,food:1},'plenty','normal',dice()),{found:0,ate:1,short:3});
  const hunter={...kit,food:0,jobs:{forager:{who:'Ash',bonus:1}}};
  const got=eat(hunter,'plenty','normal',dice(9,3));
  assert.deepEqual([got.found,got.ate,got.short,got.test.who],[4,4,0,'Ash']);
  assert.equal(eat(hunter,'little','normal',dice(15)).found,0);
  assert.equal(eat(hunter,'plenty','fast',dice()).test,undefined);
  assert.equal(foodDays(kit),1);assert.equal(outfit(undefined,5).mouths,5);assert.equal(outfit().on,false);
});
test('the log mentions lost hours and food only when they were tracked',()=>{
  const day={day:1,date:'x',from:0,x:0,y:0};
  const t={roll:3,bonus:1,need:10};
  assert.match(journeyNotes({name:'A',points:[],gone:0,days:[{...day,way:{test:t,lost:2},meal:{found:0,ate:2,short:2}}]},d=>d,()=>''),/Lost for 2 hours \(4\)[\s\S]*Food: 2 go hungry/);
  assert.doesNotMatch(journeyNotes({name:'A',points:[],gone:0,days:[day]},d=>d,()=>''),/Food|way/);
});
test('things show at their own zoom, and the TV gets the zoomed out view',()=>{
  assert.deepEqual([.5,1,2,5].map(zoomLevel),[0,0,1,2]);
  assert.deepEqual([undefined,'far','near','close'].map(r=>[0,1,2].map(l=>+inRange(r,l)).join('')),['111','100','011','001']);
  const seen=forPlayers({pins:[{id:'a',range:'near'},{id:'b',range:'far'}],routes:[{id:'r',range:'close'}],words:[{id:'w',text:'Sea'},{id:'s',text:'Lair',secret:true},{id:'n',text:'Inn',range:'near'}]});
  assert.deepEqual([seen.pins.map(p=>p.id),seen.routes.length,seen.words.map(t=>t.id)],[['b'],0,['w']]);
});
