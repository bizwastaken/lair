import test from 'node:test';
import assert from 'node:assert/strict';
import {addCoins,coinChange,coinText,readBag,slugName} from '../src/lib/tools/partyBags.ts';

test('A sheet becomes named rows, worn things first, with their container',()=>{
  const bag=readBag({items:[{item:'[[srd_item_silver-key]]',qty:2,in:'p1'},{item:'Wild Honey'},{item:'[[pack]]',id:'p1'},{item:'[[sword]]',equipped:true,attuned:true,qty:1},null],
    coins:{gp:12,sp:0,cp:-4,pp:'x',zz:3}},slug=>({pack:'Backpack',sword:'Moon Blade'})[slug]);
  assert.deepEqual(bag.items.map(i=>[i.name,i.qty,i.within]),[['Moon Blade',1,undefined],['Backpack',1,undefined],['Silver key',2,'Backpack'],['Wild Honey',1,undefined]]);
  assert.deepEqual(bag.coins,{gp:12});
});
test('An empty or odd reply is an empty bag',()=>{
  assert.deepEqual(readBag({}),{items:[],coins:{}});
  assert.deepEqual(readBag({items:'x'}),{items:[],coins:{}});
  assert.equal(slugName('a/b_c_rope-of-climbing'),'Rope of climbing');
});
test('Coins add up across the party',()=>{
  assert.equal(coinText(addCoins([{gp:1200,sp:3},{gp:5,cp:2},{}])),'1,205 gp · 3 sp · 2 cp');
  assert.equal(coinText(addCoins([])),'');
});
test('Changes name the sheet row and only the coins that moved',()=>{
  const bag=readBag({items:[{item:'[[rope]]',qty:2,at:0},{name:'Keepsake',at:3}]},()=>undefined);
  assert.deepEqual(bag.items.map(i=>[i.key,i.at]),[['Keepsake',3],['[[rope]]',0]]);
  assert.deepEqual(coinChange({gp:10,sp:4},{gp:3,sp:4,cp:0,pp:1}),{pp:1,gp:-7});
});
