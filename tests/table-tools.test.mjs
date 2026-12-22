import test from 'node:test';
import assert from 'node:assert/strict';
import {referenceFacts,referenceType,speedLine} from "../src/lib/tools/referenceFormat.ts";
import {asking,award,budget,change,marketPrice,splitPurse,sameLevels} from '../src/lib/tools/tableMath.ts';
import {standard,validateCurrency,exchange,purseValue,localPrice,currencyNear} from '../src/lib/tools/currency.ts';
import {calloutKind} from '../src/lib/callouts.ts';

test('Currency splits in whole copper and accounts for every coin',()=>{
  assert.deepEqual(splitPurse({PP:3,GP:77,CP:7},5),{copper:10707,each:2141,remainder:2});
  assert.equal(splitPurse({EP:1,SP:3},0).each,80);
  assert.equal(change(2151,true),'2 PP · 1 GP · 1 EP · 1 CP');
  assert.equal(change(2151),'2 PP · 1 GP · 5 SP · 1 CP');
  assert.equal(marketPrice(1500),'15 GP');
  assert.equal(marketPrice(125),'1 GP · 2 SP · 5 CP');
  assert.equal(marketPrice(1),'1 CP');
});
test('Encounter budgets use each level, including mixed parties and fractional CR',()=>{
  assert.deepEqual(['','0','1/8','0.25','1/2','1','3','30'].map(award),[0,10,25,50,100,200,700,155000]);
  assert.deepEqual(budget([1,3],200),{low:200,moderate:300,high:500,label:'Low'});
  assert.equal(budget([1,3],201).label,'Moderate');
  assert.equal(budget([1,3],500).label,'High');
  assert.equal(budget([1,3],501).label,'Over budget');
  assert.equal(budget([],501).label,'Add a party');
});
test('Vault aliases preserve secret callouts and map common scene cues',()=>{
  for(const name of ['DM','GM','hidden','SECRET'])assert.equal(calloutKind(name),'secret');
  assert.equal(calloutKind('boxed'),'read-aloud');
  assert.equal(calloutKind('fight'),'combat');
});

test('Shop and note use one price rounded in copper, including older shops',()=>{
  assert.equal(asking(15,{percent:100}),1500);
  const shop={percent:105,attitude:15,haggle:-10};
  assert.equal(asking(1.25,shop),138);
  assert.equal(asking(1.25,shop,0),150);
  assert.equal(asking(.01,{percent:10,attitude:-10,haggle:-15}),1);
});
test('Reference facts preserve versatile damage, spell components and alternate movement',()=>{
  assert.deepEqual(referenceFacts({kind:'weapon',data:{cost:15,damage:{dice:'1d8',type:'slashing',versatile_dice:'1d10'}}}),
    [['Damage','1d8 slashing (1d10 versatile)'],['Cost','15 GP']]);
  const spell={kind:'spell',data:{school:'illusion',components:{v:true,s:true,m:false}}};
  assert.equal(referenceType(spell),'Cantrip · Illusion');
  assert.deepEqual(referenceFacts(spell),[['Components','V, S']]);
  assert.equal(speedLine({walk:30,fly:{number:60,condition:'(hover)'},canHover:true}),'30 ft., fly 60 ft. (hover)');
});

test('A custom purse and split conserve value even with no single-copper coin',()=>{
  const currency={id:'harbour',name:'Harbour',nations:['duskport'],coins:[
    {id:'a',name:'Scale',code:'SC',rate:5},
    {id:'b',name:'Crown',code:'CR',rate:200}
  ]};
  assert.equal(validateCurrency(currency,[standard]),'');
  assert.equal(purseValue(currency,{a:3,b:4}),815);
  assert.equal(exchange(815,standard,1).total,'8 GP · 1 SP · 5 CP');
  const split=exchange(817,currency,4);
  assert.equal(split.share,'1 CR');
  assert.equal(split.left,'3 SC · 2 CP');
  for(const value of [0,1,20,101,426,10300]){
    for(const people of [1,3,5,11]){
      const result=exchange(value,currency,people);
      assert.equal(result.each*people+result.remainder,value);
      assert.equal(result.each%5,0);
      assert.ok(result.remainder<5*people);
    }
  }
  currency.coins[1].rate=42;
  assert.match(validateCurrency(currency,[]),/multiples/);
  currency.coins[1].code='sc';
  assert.ok(validateCurrency(currency,[]));
});

test('shops quote the closest currency without changing the copper price',async()=>{
  const coin=(id,nations,rate)=>({id,name:id,nations,coins:[{id:'c',name:'Crown',code:'CR',rate}]});
  const realm=coin('realm',['kingdom'],50),port=coin('port',['harbour'],20);
  assert.equal(localPrice(125,standard),'1 GP · 2 SP · 5 CP');
  assert.equal(localPrice(125,realm),'2 CR · 25 CP');
  const places={
    shop:{id:'shop',parent_id:'harbour',props:{}},harbour:{id:'harbour',parent_id:'kingdom',props:{}},
    kingdom:{id:'kingdom',parent_id:null,props:{}},
    stall:{id:'stall',parent_id:null,props:{region:'[[The Kingdom]]'}},
    a:{id:'a',parent_id:'b',props:{}},b:{id:'b',parent_id:'a',props:{}},
  };
  const near=(id,list)=>currencyNear(id,list,async key=>places[key]??null,title=>title==='the kingdom'?'kingdom':undefined);
  assert.equal((await near('shop',[realm,port])).id,'port');
  assert.equal((await near('shop',[realm])).id,'realm');
  assert.equal((await near('stall',[realm])).id,'realm');
  assert.equal(await near('a',[realm]),undefined);
  assert.equal(await near(undefined,[realm]),undefined);
});
test('a level budget matches a party in any order, but not a different size',()=>{
  assert.ok(sameLevels([3,5,3],[5,3,3]));
  assert.ok(!sameLevels([3,3],[3,3,3]));
  assert.ok(!sameLevels([],[1]));
});
