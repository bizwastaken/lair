import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {byOtherName,choices,findSpells,readQuery,spellsIn} from '../src/lib/tools/spellSearch.ts';
import {schoolIcon} from '../src/lib/tools/spellIcons.ts';
import {castingTime,referenceFacts} from '../src/lib/tools/referenceFormat.ts';

const starter=JSON.parse(gunzipSync(fs.readFileSync(new URL('../public/starter/srd.json.gz',import.meta.url)))).entities
  .map(e=>({slug:e.slug,name:e.name,kind:e.entityType,source:e.data.source,data:e.data}));
const spell=(name,source,data={})=>({slug:source+name,name,kind:'spell',source,data:{level:1,school:'evocation',edition:source==='SRD 5.1'?'2014':'2024',...data}});
const names=hits=>hits.map(h=>h.name);

test('Two names for one spell make one card, found by either',()=>{
  const spells=spellsIn([spell('Arcane Hand','SRD 5.2'),spell('Bigby’s Hand','XPHB'),spell('Feeblemind','SRD 5.1'),spell('Befuddlement','XPHB'),spell('Mage Hand','XPHB')]);
  assert.deepEqual(names(spells),['Befuddlement','Bigby’s Hand','Mage Hand']);
  assert.deepEqual(names(findSpells(spells,'arcane hand')),['Bigby’s Hand']);
  assert.ok(byOtherName(findSpells(spells,'feeblemind')[0],'feeblemind'));
  assert.ok(!byOtherName(findSpells(spells,'bigby')[0],'bigby'));
  // On its own the shorter name stays, and the full one still finds it.
  assert.deepEqual(names(findSpells(spellsIn([spell('Arcane Hand','SRD 5.2')]),"bigby's hand")),['Arcane Hand']);
});

test('Levels can be typed',()=>{
  assert.deepEqual(readQuery('level 3 fire'),{level:'3',text:'fire'});
  assert.deepEqual(readQuery('3rd-level fire'),{level:'3',text:'fire'});
  assert.deepEqual(readQuery('fire cantrip'),{level:'0',text:'fire'});
  assert.deepEqual(readQuery('fireball'),{level:undefined,text:'fireball'});
});

test('The free spells are searched by name, effect and filters',()=>{
  const spells=spellsIn(starter);
  assert.equal(spells.length,339);
  assert.equal(findSpells(spells,'fireball')[0].name,'Fireball');
  assert.ok(findSpells(spells,'level 3 fire').every(s=>s.level===3));
  assert.ok(names(findSpells(spells,'level 3 fire')).includes('Fireball'));
  const wizard=findSpells(spells,'',{class:'wizard',level:'1',ritual:true});
  assert.ok(wizard.length&&wizard.every(s=>s.ritual&&s.level===1&&s.classes.includes('wizard')));
  assert.deepEqual(choices(spells,'cast'),['Action','Bonus action','Reaction','Longer']);
  assert.match(findSpells(spells,'invisible')[0].name,/Invisib/);
  assert.deepEqual(names(findSpells(spells,'fire damage')),names(findSpells(spells,'fire')));
  assert.ok(!names(findSpells(spells,'mage').filter(s=>s.rank<5)).includes('Acid Splash'));
  assert.deepEqual(findSpells(spells,'zzzz'),[]);
});

test('Casting times and materials read the same whichever book wrote them',()=>{
  assert.deepEqual(['1 action','action','bonus-action','1 bonus','1 bonus (after a hit)','1minute','10minutes','reaction','1 action or 8 hours'].map(castingTime),
    ['Action','Action','Bonus action','Bonus action','Bonus action (after a hit)','1 minute','10 minutes','Reaction','Action or 8 hours']);
  const facts=Object.fromEntries(referenceFacts(spell('Test','XPHB',{components:{v:true,m:{text:'a pearl worth 100+ GP',cost:10000}}})));
  assert.equal(facts.Components,'V, M (a pearl worth 100+ GP)');
});

test('Every school in the free rules has its own icon',()=>{
  const schools=[...new Set(spellsIn(starter).map(s=>s.school))],icons=schools.map(schoolIcon);
  assert.equal(schools.length,8);
  assert.equal(new Set([...icons,schoolIcon('')]).size,9);
  assert.equal(schoolIcon('Evocation'),schoolIcon('evocation'));
  assert.equal(schoolIcon('constructor'),schoolIcon('unknown'));
});
