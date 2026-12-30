import test from 'node:test';
import assert from 'node:assert/strict';
import {readFights,resumeFights,renumberCombats,fightName,joinFights,moveRow,shownToPlayers,takeOut} from '../src/lib/tools/fights.ts';

const row=(id,extra={})=>({id,name:id,side:'foe',init:10,bonus:0,hp:5,max:5,temp:0,ac:10,conditions:[],...extra});
const fight=(ids,turn=0,extra={})=>({list:ids.map(i=>typeof i==='string'?row(i):i),turn,round:1,started:true,...extra});

test('the current fight and other fights load together, even after closing the last extra fight', ()=>{
  const main=fight(['a']), legacy=fight(['b'],0,{id:'old'}), extra=fight(['c'],0,{id:'new'});
  assert.deepEqual(readFights(main,[legacy]),{combat:main,others:[legacy]});
  assert.deepEqual(readFights({...main,otherFights:[extra]},[legacy]),{combat:main,others:[extra]});
  assert.deepEqual(readFights({...main,otherFights:[]},[legacy]),{combat:main,others:[]});
});

test('named fight saves reopen paused at the right turn without changing the saved copy',()=>{
  const entry={combat:fight(['a',row('b',{hp:3,conditions:['Prone']})],1,{round:6}),others:[fight(['c']),fight([],0,{started:false})]};
  const restored=resumeFights(entry);
  assert.equal(restored.combat.turn,1);
  assert.equal(restored.combat.round,6);
  assert.ok(restored.combat.paused && restored.others[0].paused && !restored.others[1].paused);
  restored.combat.list[1].conditions.pop();
  restored.combat.list[1].hp=0;
  assert.equal(entry.combat.paused,undefined);
  assert.deepEqual(resumeFights(entry).combat.list[1],row('b',{hp:3,conditions:['Prone']}));
});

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
  assert.equal(fightName([undefined]),'Combat 1');
  assert.equal(fightName(['Combat 1']),'Combat 2');
  assert.equal(fightName(['Cellar'],'Cellar'),'Cellar 2');
  assert.equal(fightName(['Cellar'],'Roof'),'Roof');
});
test('players see the fight on screen, or the one still running',()=>{
  const a=fight(['a']),b=fight(['b']),idle={...fight(['c']),started:false};
  assert.equal(shownToPlayers(a,[b]),a);
  assert.equal(shownToPlayers(idle,[b]),b);
  assert.equal(shownToPlayers(idle,[]),undefined);
});

test('automatic combat labels close gaps and respect renamed combats',()=>{
  const fights=[{name:'Fight 2'},{name:'Gate'},{name:'Combat 4'},{name:'Combat 2',customName:true}];
  renumberCombats(fights);
  assert.deepEqual(fights.map(f=>f.name),['Combat 1','Gate','Combat 3','Combat 2']);
  fights.shift();
  renumberCombats(fights);
  assert.deepEqual(fights.map(f=>f.name),['Gate','Combat 1','Combat 2']);
});
