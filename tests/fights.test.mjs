import test from 'node:test';
import assert from 'node:assert/strict';
import {fightName,joinFights,moveRow,shownToPlayers,takeOut} from '../src/lib/tools/fights.ts';

const row=(id,extra={})=>({id,name:id,side:'foe',init:10,bonus:0,hp:5,max:5,temp:0,ac:10,conditions:[],...extra});
const fight=(ids,turn=0,extra={})=>({list:ids.map(i=>typeof i==='string'?row(i):i),turn,round:1,started:true,...extra});

test('taking someone out keeps the turn where it is',()=>{
  const f=fight(['a','b','c'],2);
  takeOut(f,c=>c.id==='a');
  assert.equal(f.list[f.turn].id,'c');
});
test('when it was their turn, the next in line is up',()=>{
  const f=fight(['a','b','c'],1);
  takeOut(f,c=>c.id==='b');
  assert.equal(f.list[f.turn].id,'c');
  const g=fight(['a','b','c'],2);
  takeOut(g,c=>c.id==='c');
  assert.equal(g.list[g.turn].id,'a');
  assert.equal(g.round,2);
});
test('a player goes to another fight with their wounds, conditions and summons',()=>{
  const from=fight([row('aria',{side:'party',character:'x',hp:2,conditions:['Prone'],order:1}),row('wolf',{side:'ally',summon:{owner:'x',key:'w'}}),'orc']);
  const to=fight(['bat']);
  assert.equal(moveRow(from,to,'aria'),true);
  assert.deepEqual(from.list.map(c=>c.id),['orc']);
  assert.deepEqual(to.list.map(c=>c.id),['bat','aria','wolf']);
  const aria=to.list[1];
  assert.deepEqual([aria.hp,aria.init,aria.conditions,'order' in aria],[2,null,['Prone'],false]);
  assert.equal(moveRow(from,to,'nobody'),false);
});
test('a player without a character takes only themselves',()=>{
  const from=fight([row('p',{side:'party'}),row('o',{summon:undefined})]),to=fight([]);
  moveRow(from,to,'p');
  assert.deepEqual(from.list.map(c=>c.id),['o']);
});
test('joining fights keeps the turn, totals and distinct names',()=>{
  const into=fight([row('1',{name:'Goblin 1'}),row('2',{name:'Goblin 2'})],1,{round:3});
  joinFights(into,fight([row('3',{name:'Goblin 1',init:17})],0,{round:5}));
  assert.equal(into.list[into.turn].id,'2');
  assert.equal(into.round,3);
  assert.deepEqual(into.list.map(c=>c.name),['Goblin 1','Goblin 2','Goblin 3']);
  assert.equal(into.list[2].init,17);
});
test('a fight that has not begun takes over the turn of the one that joins it',()=>{
  const into={...fight(['a']),started:false};
  joinFights(into,fight(['b','c'],1,{round:4}));
  assert.deepEqual([into.started,into.round,into.list[into.turn].id],[true,4,'c']);
});
test('fights get distinct names',()=>{
  assert.equal(fightName([undefined]),'Fight 1');
  assert.equal(fightName(['Fight 1']),'Fight 2');
  assert.equal(fightName(['Cellar'],'Cellar'),'Cellar 2');
  assert.equal(fightName(['Cellar'],'Roof'),'Roof');
});
test('players see the fight on screen, or the one still running',()=>{
  const a=fight(['a']),b=fight(['b']),idle={...fight(['c']),started:false};
  assert.equal(shownToPlayers(a,[b]),a);
  assert.equal(shownToPlayers(idle,[b]),b);
  assert.equal(shownToPlayers(idle,[]),undefined);
});
