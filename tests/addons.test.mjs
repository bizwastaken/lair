import {test} from 'node:test';
import assert from 'node:assert/strict';
import {copper,stockPrice,priceText,asking} from '../src/lib/tools/tableMath.ts';
import {toggleDefence,hitPoints,attackText} from '../src/lib/tools/creatureBuilder.ts';

test('mixed prices accept all standard coins, reject junk, and round once',()=>{
  assert.equal(copper('1 pp 2gp 1 EP 2 sp 3 cp'),1273);
  assert.equal(copper('2.75'),275);
  assert.equal(copper('0.01 gp'),1);
  for(const price of ['-2 gp','abc','3sp 4','0','1 cp lost'])assert.equal(copper(price),undefined);
  for(const n of [1,10,50,100,229,10543])assert.equal(copper(priceText(n)),n);
});
test('old shop rows keep original prices, overrides and market variation stay separate',()=>{
  const shop={percent:100,attitude:-10,haggle:15};
  assert.equal(stockPrice({},2.5,shop),asking(2.5,shop));
  const row={baseCp:200,variation:10};
  assert.equal(stockPrice(row,2.5,shop),231);
  assert.equal(stockPrice(row,2.5,shop,-15),165);
  assert.equal(stockPrice(row,undefined,shop),231);
  assert.equal(stockPrice({},undefined,shop),0);
});
test('hit points follow size and constitution and attacks carry clickable dice',()=>{
  assert.deepEqual(hitPoints(4,'M',14),{formula:'4d8+8',average:26});
  assert.deepEqual(hitPoints(3,'Large',9),{formula:'3d10-3',average:13});
  assert.equal(hitPoints(0,'M',10),undefined);
  assert.match(attackText(false,5,2,2,'2d6','fire'),/atk:\+4.*Hit 9.*damage:2d6\+2/);
  assert.equal(attackText(true,60,0,2,'3','fire'),undefined);
});
test('defence tags move between rows and leave written exceptions alone',()=>{
  const fields={damage_resistances:'fire, bludgeoning from nonmagical attacks',damage_immunities:'cold',damage_vulnerabilities:''};
  Object.assign(fields,toggleDefence(fields,'damage_immunities','fire'));
  assert.equal(fields.damage_resistances,'bludgeoning from nonmagical attacks');
  assert.equal(fields.damage_immunities,'cold, fire');
  assert.deepEqual(toggleDefence(fields,'damage_immunities','fire'),{damage_immunities:'cold'});
});

import {bestAttack,challengeCheck,benchmark} from '../src/lib/tools/creatureBuilder.ts';
import {roundOfAttacks,saveDamage} from '../src/lib/tools/creatureBuilder.ts';
import {shopCatalogue} from '../src/lib/tools/tableMath.ts';
import stock from '../src/lib/tools/shopTables.json' with {type:'json'};
test('trade lists have distinct stock with prices and limits',()=>{
  assert.equal(Object.keys(stock).length,6);
  for(const text of Object.values(stock))assert.ok(shopCatalogue(text).length>=8);
  assert.deepEqual(shopCatalogue('- Paper · 1 sp · 4'),[{name:'Paper',baseCp:10,max:4}]);
  assert.deepEqual(shopCatalogue('- Paper · 1 sp · 0'),[]);
});
test('challenge guide uses the best single recognised attack and handles fractional CR',()=>{
  assert.deepEqual(bestAttack([attackText(true,60,2,2,'2d6','piercing'),'Melee +3 to hit. Hit 3 (1d6).']),{damage:9,bonus:4});
  assert.deepEqual(challengeCheck(40,13,5,3),{defence:'1/4',offence:'1/4',estimate:'1/4'});
  assert.equal(benchmark('30')[2],850);
  assert.equal(benchmark('1')[1],71);
});

test('a round follows the wording of Multiattack and symbolic compendium rolls',()=>{
  const stats={abilities:{str:18,dex:12,con:14,int:8,wis:10,cha:10},proficiency:3};
  const row=(name,dice,kind='Melee')=>({name,text:kind+' Attack Roll: `atk:STR+PB`, reach 5 ft. Hit: `dmg:'+dice+'` damage.'});
  const bite=row('Bite','2d10+STR'),claw=row('Claws','2d6+STR'),bow=row('Longbow','1d8+STR','Ranged');
  const round=(text,...rows)=>roundOfAttacks([{name:'Multiattack',text},...rows],stats);
  assert.deepEqual(round('The dragon can use its Frightful Presence. It then makes three attacks: one with its bite and two with its claws.',bite,claw),{damage:37,bonus:7,attacks:3});
  assert.equal(round('It makes one Bite attack and two Claws attacks.',bite,claw).damage,37);
  assert.equal(round('It makes two attacks, using Claws or Longbow in any combination.',bite,claw,bow).damage,22);
  assert.equal(round('It makes three Claws attacks or two Longbow attacks.',claw,bow).damage,33);
  assert.equal(round('It makes one Bite or Claws attack.',bite,claw).damage,15);
  assert.equal(round('It makes two Claws attacks. It can replace one attack with a Bite attack.',bite,claw).damage,22);
  assert.equal(round('It makes as many Bite attacks as it has heads.',bite).damage,15);
  assert.equal(roundOfAttacks([bite,claw],stats).attacks,1);
  const versatile={name:'Sword',text:'`atk:+5` Hit: `dmg:1d8+STR` slashing damage, or `dmg:1d10+STR` slashing damage if used with two hands.'};
  assert.equal(roundOfAttacks([versatile],stats).damage,8);
  assert.deepEqual(saveDamage([bite,{name:'Fire Breath (Recharge 5-6)',text:'Dexterity Saving Throw: `dc:18`. Failure: 56 (`damage:16d6`) Fire damage. Success: Half damage.'}],stats),[{name:'Fire Breath',damage:56}]);
});
