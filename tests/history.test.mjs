import {test} from 'node:test';
import assert from 'node:assert/strict';
import {changesBetween,reverseChange,describeChange} from '../src/lib/tools/combatLog.ts';
import {sellOne,reverseSale} from '../src/lib/tools/tableMath.ts';

const member=(patch={})=>({id:'a',name:'Aria',hp:20,max:30,temp:0,conditions:[],...patch});
const diff=(before,after)=>changesBetween([before],[after],()=>'x',2);

test('one HP change reverses without touching later ones, and knows real damage taken',()=>{
  const [hit]=diff(member({hp:5}),member({hp:0}));
  assert.equal(describeChange(hit),'−5 HP');
  const now=member({hp:8,conditions:['Prone']});
  reverseChange(now,hit);
  assert.equal(now.hp,13);
  assert.deepEqual(now.conditions,['Prone']);
  const full=member({hp:30});
  reverseChange(full,hit);
  assert.equal(full.hp,30);
  const [heal]=diff(member({hp:0}),member({hp:12}));
  const hurt=member({hp:4});
  reverseChange(hurt,heal);
  assert.equal(hurt.hp,0);
});
test('conditions come back with their timer, and unchanged or new rows are not logged',()=>{
  const before=member({conditions:['Blinded'],timers:{Blinded:{rounds:2,ends:'end'}}});
  const [change]=diff(before,member({conditions:['Prone']}));
  assert.equal(describeChange(change),'Prone added · Blinded removed');
  const now=member({conditions:['Prone','Charmed']});
  reverseChange(now,change);
  assert.deepEqual(now.conditions,['Charmed','Blinded']);
  assert.deepEqual(now.timers,{Blinded:{rounds:2,ends:'end'}});
  assert.deepEqual(diff(member(),member()),[]);
  assert.deepEqual(changesBetween([],[member()],()=>'x'),[]);
});
test('any sale can be reversed later, even when its row is gone',()=>{
  const rope={slug:'rope',qty:2},lamp={slug:'lamp',qty:1,baseCp:50,name:'Lamp'};
  const shop={id:'s',name:'Shop',kind:'Supplies',percent:100,till:0,stock:[rope,lamp]};
  sellOne(shop,rope,100,'Rope','1',1);
  sellOne(shop,lamp,55,'Lamp','2',2);
  sellOne(shop,lamp,55,'Lamp','none left',3);
  sellOne(shop,rope,90,'Rope','3',4);
  assert.deepEqual(shop.sales.map(s=>s.id),['3','2','1']);
  assert.equal(shop.till,245);
  const reopened=JSON.parse(JSON.stringify(shop));
  reopened.stock=reopened.stock.filter(r=>r.slug!=='lamp');
  reverseSale(reopened,'1');
  assert.equal(reopened.stock[0].qty,1);
  assert.equal(reopened.till,145);
  reverseSale(reopened,'2');
  assert.deepEqual(reopened.stock[1],{...lamp,qty:1});
  reverseSale(reopened,'2');
  assert.equal(reopened.till,90);
});
