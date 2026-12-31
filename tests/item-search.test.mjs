import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {enchantment,findItems,itemsIn,sameName} from '../src/lib/tools/itemSearch.ts';
import {includeEntry,find,EVERY} from '../src/lib/tools/compendiumFilter.ts';
import {itemIcon} from '../src/lib/tools/itemIcons.ts';

const starter=JSON.parse(gunzipSync(fs.readFileSync(new URL('../public/starter/srd.json.gz',import.meta.url)))).entities
  .map(e=>({slug:e.slug,name:e.name,kind:e.entityType,source:e.data.source,data:e.data}));
const item=(name,source='SRD 5.2',data={},kind='item')=>({slug:source+name,name,kind,source,data:{edition:source==='SRD 5.1'?'2014':'2024',...data}});
const on=(name,base,data={})=>item(name,'SRD 5.2',{type:'weapon',rarity:'rare',base_item:`[[SRD 2024/Weapons/${base}]]`,...data});
const names=list=>list.map(i=>i.name);

test('One item under two names makes one card, found by either',()=>{
  const items=itemsIn([item('Acid','XPHB'),item('Acid (vial)','SRD 5.1'),item('Crossbow, hand','SRD 5.1',{},'weapon'),item('Hand Crossbow','XPHB',{},'weapon'),
    item('Restorative Ointment'),item('Keoghtom’s Ointment','XDMG',{rarity:'uncommon'}),item('Unidentified Ring')]);
  assert.deepEqual(names(items),['Acid','Hand Crossbow','Keoghtom’s Ointment']);
  assert.equal(findItems(items,'restorative ointment')[0].name,'Keoghtom’s Ointment');
});
test('Things that only sound alike stay apart',()=>{
  const items=itemsIn([item('Spell Scroll (Level 1)'),item('Spell Scroll (Level 2)'),item('Silver Bar (2-pound)','XDMG'),item('Silver Bar (5-pound)','XDMG'),item('Horn of Valhalla (Brass)'),item('Horn of Valhalla (Iron)')]);
  assert.equal(items.length,6);
  assert.equal(sameName('Spell Scroll (1st Level)'),sameName('Spell Scroll (Level 1)'));
});
test('An enchantment on many weapons is one card with its versions',()=>{
  assert.equal(enchantment('Flame Tongue Dart','Dart'),'Flame Tongue');
  assert.equal(enchantment('Vicious Weapon (Crossbow-Hand)','Crossbow, hand'),'Vicious Weapon');
  const items=itemsIn([on('Flame Tongue Dart','Dart'),on('Flame Tongue Spear','Spear'),on('Longsword (+1)','Longsword'),on('Mace (+1)','Mace'),on('Mace of Disruption','Mace'),
    on('Glaive of Warning','Glaive'),on('Weapon of Warning (Club)','Club'),on('Luck Sickle','Sickle'),on('Luck Blade (Rapier)','Rapier')]);
  assert.deepEqual(names(items),['Flame Tongue','Luck Blade','Mace of Disruption','Weapon +1','Weapon of Warning']);
  assert.deepEqual(items[0].versions.map(v=>v.on),['Dart','Spear']);
  const hit=findItems(items,'+1 longsword')[0];
  assert.equal(hit.name,'Weapon +1');
  assert.equal(findItems(hit.versions,'+1 longsword')[0].entry.name,'Longsword (+1)');
});
test('Kind, rarity and attunement narrow the list',()=>{
  const items=itemsIn([item('Ring of A','XDMG',{type:'ring',rarity:'rare',attunement:true}),item('Ring of B','XDMG',{type:'ring',rarity:'very rare'}),item('Rope','XPHB',{type:'adventuring gear',rarity:'none',cost:'1'})]);
  assert.deepEqual(names(findItems(items,'rare ring')),['Ring of A']);
  assert.deepEqual(names(findItems(items,'very rare ring')),['Ring of B']);
  assert.deepEqual(names(findItems(items,'',{kind:'Ring',attunement:true})),['Ring of A']);
  assert.equal(items[2].cost,'1 gp');
});
test('Weapon search keeps each Wayfarer source and enchanted variant available',()=>{
  const entries=[item('Pistol','Iron Coast',{},'weapon'),item('Pistol','Shattered Peaks',{},'weapon'),
    on('Flame Tongue Dart','Dart'),on('Flame Tongue Spear','Spear'),item('Staff of Dawn','Other',{type:'weapon'})];
  const gear=itemsIn(entries,true);
  assert.equal(itemsIn(entries).filter(i=>i.name==='Pistol').length,1);
  assert.deepEqual(findItems(gear,'Pistol').map(i=>i.entry.slug),['Iron CoastPistol','Shattered PeaksPistol']);
  assert.deepEqual(findItems(gear,'Pistol Shattered Peaks').map(i=>i.entry.slug),['Shattered PeaksPistol']);
  assert.equal(findItems(gear,'',{kind:'Weapon'}).length,entries.length);
  assert.equal(find('Items',entries,'',{kind:'weapon',book:EVERY}).length,entries.length);
});

test('Setting-specific equipment is available without changing creature and spell filters',()=>{
  assert.ok(includeEntry('weapon',{source:'Yatamon Homebrew'}));
  assert.ok(includeEntry('item',{type:'Weapon',source:'ObojimaTallGrass'}));
  assert.ok(!includeEntry('monster',{source:'ObojimaTallGrass'}));
  assert.ok(!includeEntry('spell',{source:'Yatamon'}));
  assert.ok(includeEntry('item',{type:'potion',source:'ObojimaTallGrass'}));
  assert.ok(includeEntry('armor',{source:'Yatamon'}));
  const rod=item('Budding Blossom Rod','AU',{type:'Rod',rarity:'uncommon'});
  assert.equal(findItems(itemsIn([rod]),'budding blossom rod')[0].entry.slug,rod.slug);
});

test('Every item in the free rules has a picture and one card',()=>{
  const items=itemsIn(starter),seen=names(items).map(n=>n.toLowerCase());
  assert.ok(items.length>200);
  assert.equal(new Set(seen).size,seen.length);
  for(const i of items)assert.match(itemIcon(i.entry),/^<svg/);
  const art=name=>itemIcon(items.find(i=>i.name===name).entry);
  assert.notEqual(art('Longbow'),art('Longsword'));
});
