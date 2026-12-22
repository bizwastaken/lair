import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAmount,concentrationDC,readAmount} from '../src/lib/tools/damage.ts';
import {firstTurn,stepTurn} from '../src/lib/tools/turns.ts';
import {facets,find,crOf} from '../src/lib/tools/compendiumFilter.ts';
import {featureName,ruleText} from '../src/lib/tools/statblockText.ts';
import {natural,roll,variant} from '../src/lib/tools/dice.ts';

const body=(o={})=>({hp:20,max:20,temp:0,conditions:[],...o});
test('HP box reads damage, healing, temporary HP and sums',()=>{
  assert.deepEqual(readAmount('12'),{kind:'damage',value:12});
  assert.deepEqual(readAmount('-12'),{kind:'damage',value:12});
  assert.deepEqual(readAmount(' 8 + 5 '),{kind:'damage',value:13});
  assert.deepEqual(readAmount('27/2'),{kind:'damage',value:13});
  assert.deepEqual(readAmount('+5'),{kind:'heal',value:5});
  assert.deepEqual(readAmount('T5'),{kind:'temp',value:5});
  for(const bad of ['','x','5+','3-9','4/0','2d6','t'])assert.equal(readAmount(bad),undefined,bad);
});
test('Damage uses temporary HP first and never goes below zero',()=>{
  const c=body({temp:5});
  applyAmount(c,{kind:'damage',value:8});
  assert.deepEqual([c.hp,c.temp],[17,0]);
  applyAmount(c,{kind:'damage',value:99});
  assert.equal(c.hp,0);
  applyAmount(c,{kind:'heal',value:99});
  assert.equal(c.hp,20);
  const bare=body({hp:3,max:0});
  applyAmount(bare,{kind:'heal',value:4});
  assert.equal(bare.hp,7);
});
test('Concentration asks for a save, and ends at 0 HP',()=>{
  assert.deepEqual([1,21,22,90].map(concentrationDC),[10,10,11,30]);
  const c=body({hp:30,max:30,temp:4,conditions:['Prone','Concentrating'],timers:{Concentrating:{rounds:3}}});
  assert.equal(applyAmount(c,{kind:'damage',value:3}),10,'temporary HP still counts as damage taken');
  assert.equal(applyAmount(c,{kind:'heal',value:3}),undefined);
  assert.equal(applyAmount(c,{kind:'damage',value:0}),undefined);
  assert.equal(applyAmount(c,{kind:'damage',value:99}),undefined);
  assert.deepEqual(c.conditions,['Prone']);
  assert.deepEqual(c.timers,{});
});
test('Fallen creatures lose their turn but players keep theirs',()=>{
  const foe=(hp)=>({side:'foe',hp,max:10}),pc=(hp)=>({side:'party',hp,max:10});
  const list=[foe(0),pc(0),foe(0),foe(5),foe(0)];
  assert.equal(firstTurn(list,true),1);
  assert.equal(firstTurn(list,false),0);
  assert.deepEqual(stepTurn(list,1,1,1,true),{turn:3,round:1});
  assert.deepEqual(stepTurn(list,3,1,1,true),{turn:1,round:2});
  assert.deepEqual(stepTurn(list,1,2,-1,true),{turn:3,round:1});
  assert.deepEqual(stepTurn(list,1,1,1,false),{turn:2,round:1});
  assert.deepEqual(stepTurn([foe(0),foe(0)],0,1,1,true),{turn:1,round:1});
  assert.deepEqual(stepTurn([foe(5)],0,1,1,true),{turn:0,round:2});
  assert.equal(stepTurn([foe(5),{side:'foe',hp:0,max:0}],0,1,1,true).turn,1,'no HP recorded is not fallen');
});
const entry=(name,kind,data)=>({slug:name,name,kind,source:'XMM',data:{edition:'2024',...data}});
const beasts=[
  entry('Ghoul','monster',{cr:'1',type:'undead',environment:['swamp','urban']}),
  entry('Wight','monster',{cr:{cr:'3'},type:{type:'undead',tags:['elf']},environment:['any']}),
  entry('Rat','monster',{cr:'0.125',type:'beast',environment:['urban']}),
  entry('Imp','monster',{cr:'13',type:{type:{choose:['celestial','fiend']}},environment:['planar, nine hells']}),
  entry('Shade','monster',{type:'undead'})
];
const names=(q,p,s)=>find('Creatures',beasts,q,p,s).map(e=>e.name);
test('Creatures are found by challenge, type and place, typed or picked',()=>{
  assert.equal(crOf(beasts[2]),'1/8');
  assert.deepEqual(names('cr 3 undead'),['Wight']);
  assert.deepEqual(names('cr 1/8'),['Rat']);
  assert.deepEqual(names('cr 1'),['Ghoul'],'CR 1 is not CR 13');
  assert.deepEqual(names('fiend'),['Imp']);
  assert.deepEqual(names('elf'),['Wight']);
  assert.deepEqual(names('',{type:'undead',low:'1/2',high:'2'}),['Ghoul']);
  assert.deepEqual(names('',{high:'1'}),['Ghoul','Rat'],'no rating is left out once a limit is set');
  assert.deepEqual(names('',{place:'urban'},'cr'),['Rat','Ghoul']);
  assert.deepEqual(facets('Creatures',beasts).map(f=>f.key),['type','place']);
});
test('Spells ignore subclass names from imported packs',()=>{
  const spells=[entry('Fireball','spell',{level:3,school:'Evocation',classes:['wizard','archivist-imports-x']}),entry('Light','spell',{level:0,school:'evocation',classes:['cleric']})];
  const lists=Object.fromEntries(facets('Spells',spells).map(f=>[f.key,f.options]));
  assert.deepEqual(lists.class,[['cleric','Cleric'],['wizard','Wizard']]);
  assert.deepEqual(lists.level,[['0','Cantrip'],['3','Level 3']]);
  assert.equal(lists.school,undefined);
  assert.deepEqual(find('Spells',spells,'level 3',{}).map(e=>e.name),['Fireball']);
});
test('Stat block rolls can be changed from the menu',()=>{
  assert.equal(variant('1d20+4','advantage'),'2d20kh1+4');
  assert.equal(variant('d20-1','disadvantage'),'2d20kl1-1');
  assert.equal(variant('2d6+d8+3','critical'),'4d6+2d8+3');
  for(const e of ['2d20kh1+4','2d20kl1-1','4d6+2d8+3'])assert.ok(roll(e));
  assert.equal(natural({expr:'',total:24,mod:4,parts:[{die:20,rolls:[3,20],kept:[false,true]}]}),20);
  assert.equal(natural({expr:'',total:7,mod:4,parts:[{die:20,rolls:[3],kept:[true]}]}),undefined);
});
test('A creature in several books is listed once, newest first',()=>{
  const copies=['SRD 5.1','SRD 5.2','XMM','Custom'].map((source,i)=>({...entry('Wight','monster',{cr:'3',type:'undead',edition:i?'2024':'2014'}),slug:source,source}));
  assert.deepEqual(find('Creatures',copies,'wight').map(e=>e.source).sort(),['Custom','XMM']);
  assert.equal(find('Creatures',copies,'wight',{book:'*'}).length,4);
  assert.deepEqual(find('Creatures',copies,'',{book:'SRD 5.1'}).map(e=>e.source),['SRD 5.1']);
});
test('Stat blocks spell out saves, difficulty classes and recharge',()=>{
  const s={abilities:{con:16,dex:8,str:20},pb:3};
  assert.equal(ruleText('succeed on a `dc:CON` Constitution saving throw',s),'succeed on a DC 14 Constitution saving throw');
  assert.equal(ruleText('(escape `dc:15`)',s),'(escape DC 15)');
  assert.equal(ruleText('dex 21, each creature in a Cone',s),'Dexterity save, DC 21, each creature in a Cone');
  assert.equal(ruleText('covered by mucus. con 14, each',s),'covered by mucus. Constitution save, DC 14, each');
  assert.equal(ruleText('`atk:STR+PB` `atk:+4` `atk:DEX+PB`',s),'`atk:+8` `atk:+4` `atk:+2`');
  assert.equal(ruleText('`dmg:1d8+STR` `dmg:1d4+DEX` `dice:3d6`',s),'`damage:1d8+5` `damage:1d4-1` `dice:3d6`');
  assert.deepEqual(featureName({name:'Fire Breath 5'}),{name:'Fire Breath',limit:'Recharge 5–6',rolls:true});
  assert.deepEqual(featureName({name:'Scare',recharge:{type:'per_day',param:1}}),{name:'Scare',limit:'1/Day',rolls:false});
  assert.equal(featureName({name:'Cold Breath (Recharge 6)',recharge:{type:'recharge_on_roll',param:6}}).limit,'');
  assert.equal(featureName({name:'Bite'}).limit,'');
});
