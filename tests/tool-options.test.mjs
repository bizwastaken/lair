import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {prefDefaults,prefLimits,prefLists,readPrefs} from '../src/lib/prefs.ts';
import {tableDefaults,tableLimits} from '../src/modules/vtt/tablePrefs.ts';
import {CORE_MODULES} from '../src/lib/modules/core.ts';
import {OPTIONS,optionsOn} from '../src/lib/settings/options.ts';
import {SETTINGS_TABS} from '../src/lib/settings/tabs.ts';
import {facets,find} from '../src/lib/tools/compendiumFilter.ts';
import {referenceFacts} from '../src/lib/tools/referenceFormat.ts';
import {ruleText} from '../src/lib/tools/statblockText.ts';

test('A module has an options button only when it has options, and every option belongs to a module or page',()=>{
  for(const m of CORE_MODULES)assert.equal(!!m.options,!!optionsOn('core:'+m.id).length,m.name);
  const pages=new Set([...SETTINGS_TABS.map(t=>t.id),...CORE_MODULES.map(m=>'core:'+m.id)]);
  for(const o of OPTIONS)for(const tab of [o.tab,...o.also??[]])assert.ok(pages.has(tab),tab);
});

test('An option that was taken out goes back to normal and leaves nothing behind',()=>{
  const read=readPrefs({prefsV1:{navButtons:false,previewDelay:1500,diceSet:[],travelHours:16,spellcheck:true}});
  assert.deepEqual(read,{...prefDefaults,spellcheck:true});
});

test('Every option has a usual value its control can show',()=>{
  const usual={prefs:prefDefaults,table:tableDefaults,world:{initiativeTogether:true}};
  const limits={prefs:prefLimits,table:tableLimits};
  for(const o of OPTIONS){
    const store=o.store??'prefs',value=usual[store][o.key];
    assert.notEqual(value,undefined,o.key);
    if(o.many)for(const v of value)assert.ok(o.choices.some(([c])=>c===v),o.key+' '+v);
    else if(o.choices)assert.ok(o.choices.some(([c])=>c===value),o.key);
    else if(typeof value==='number')assert.ok(limits[store]?.[o.key],o.key);
  }
});

test('A choice of several keeps only what it knows, and may be empty',()=>{
  for(const key of prefLists){
    const known=prefDefaults[key];
    assert.deepEqual(readPrefs({prefsV1:{[key]:[]}})[key],[],key);
    assert.deepEqual(readPrefs({prefsV1:{[key]:[known[0],'nonsense']}})[key],[known[0]],key);
    assert.deepEqual(readPrefs({prefsV1:{[key]:'nonsense'}})[key],prefDefaults[key],key);
  }
});

const starter=JSON.parse(gunzipSync(fs.readFileSync(new URL('../public/starter/srd.json.gz',import.meta.url)))).entities
  .map(e=>({slug:e.slug,name:e.name,kind:e.entityType,source:e.data.source,data:e.data}));
const named=(kind,name)=>starter.find(e=>e.kind===kind&&e.name===name);

test('The free rules are complete, credited and free of leftovers',()=>{
  const count=kind=>starter.filter(e=>e.kind===kind).length;
  assert.deepEqual([count('monster'),count('spell'),count('condition')],[330,339,15]);
  assert.equal(new Set(starter.map(e=>e.slug)).size,starter.length);
  for(const e of starter){
    assert.equal(e.source,'SRD 5.2.1');
    assert.doesNotMatch(JSON.stringify(e),/undefined|NaN|\{base\}|\[object/,e.name);
    if(e.kind==='monster')assert.ok(e.data.hp.average>0&&e.data.ac>0&&(e.data.actions??e.data.reactions)?.length,e.name);
    if(['spell','condition'].includes(e.kind))assert.ok(e.data.description,e.name);
  }
  assert.match(fs.readFileSync(new URL('../public/starter/CREDITS.md',import.meta.url),'utf8'),/Creative Commons Attribution 4\.0/);
});

test('The free rules read the same as a compendium does',()=>{
  const dragon=named('monster','Adult Red Dragon');
  assert.deepEqual([dragon.data.cr,dragon.data.hp.average,dragon.data.saves,dragon.data.skills.perception],['17',256,{dex:6,wis:7},13]);
  assert.match(ruleText(dragon.data.actions.find(a=>a.name==='Rend').entries[0],{abilities:dragon.data.abilities,pb:6}),/`atk:\+14`/);
  assert.equal(named('monster','Goblin Warrior').data.cr,'1/4');
  assert.deepEqual(Object.fromEntries(referenceFacts(named('spell','Fireball')))['Components'],'V, S, M (a ball of bat guano and sulfur)');
  assert.ok(find('Creatures',starter.filter(e=>e.kind==='monster'),'cr 1/4 goblin').some(e=>e.name==='Goblin Warrior'));
  assert.ok(facets('Spells',starter.filter(e=>e.kind==='spell')).some(f=>f.key==='class'&&f.options.some(([v])=>v==='warlock')));
});
