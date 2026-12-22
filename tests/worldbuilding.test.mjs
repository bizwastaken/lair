import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTables, sources, draw, generate } from '../src/lib/tools/rollTables.ts';
import { roll } from '../src/lib/tools/dice.ts';
import { BUILTIN_TEMPLATES, sessionLayouts, sessionDefaults, splitSections, templateProps, matchesTemplate } from '../src/lib/templates.ts';
import { STARTER_TYPES } from '../src/lib/seed.ts';
import { extractLinks } from '../src/lib/links.ts';
import { allFields } from '../src/lib/props/fields.ts';
import { cues, calloutBlocks, noteCallouts } from '../src/lib/callouts.ts';
import { defaultBoard, CATALOG } from '../src/lib/dashboard.ts';

const fixed = (total) => () => ({ total });
test('percentile ranges retain exact weighting including 00', () => {
  const [t] = parseTables('| dice: d% | Outcome |\n| --- | --- |\n| 01–75 | A |\n| 76-99 | B |\n| 00 | C |');
  assert.equal(t.die, 'd100');
  assert.equal(draw(t, '', fixed(75)).text, 'A');
  assert.equal(draw(t, '', fixed(76)).text, 'B');
  assert.equal(draw(t, '', fixed(100)).text, 'C');
});
test('multiple dice use the Lair roller, preserve aliases and escaped pipes', () => {
  const [t] = parseTables('## Test\n2d6 | Entry | Extra\n---|---|---\n2-12 | [[A|B]] | X\\|Y');
  assert.equal(t.die, '2d6');
  assert.equal(draw(t, '', roll).text, 'Entry: [[A|B]] · Extra: X|Y');
});
test('bad tables never silently change the odds', () => {
  for (const body of ['1-3|A\n3-6|B','1-3|A\n5-6|B','1-5|A','1-7|A', '0-6|A','1-6|','1-6|A|B']) {
    const [t] = parseTables('d6|Outcome\n---|---\n' + body);
    assert.ok(t.error);
    assert.equal(draw(t, '', roll), null);
  }
});
test('frontmatter, quotes and fenced examples are excluded, lists and one-column tables work', () => {
  const [a,b,...other] = parseTables('---\n- X\n---\n~~~\n- X\n~~~\n> - X\n## A\n- A\n- B\n\n## B\n| Entry |\n|---|\n| C |');
  assert.equal(a.name, 'A');
  assert.equal(draw(a, '', fixed(2)).text, 'B');
  assert.equal(draw(b, '', roll).text, 'C');
  assert.equal(other.length, 0);
});
test('catalog recognises both path styles and distinguishes duplicate names', () => {
  const list = sources([{id:'a',title:'A',obsidian_path:'Assets\\Roll Tables\\Group\\A.md'}, {id:'b',title:'Roll Table: B'}, {id:'c',title:'Other'}],
    [{rel:'Roll Tables/A.md',kind:'text',url:'a'},{rel:'Rules/A.md',kind:'text'}]);
  assert.equal(list.length,3);
  assert.equal(list.find((s)=>s.pageId==='a').folder, 'Group');
  assert.equal(new Set(list.map((s)=>s.key)).size,3);
});
test('nested generators resolve headings, report missing references and stop cycles', async () => {
  const [a,b] = sources([{id:'a',title:'Roll Table: A'},{id:'b',title:'Roll Table: B'}],[]);
  const run = (md) => generate(a, parseTables('- ' + md)[0], [a,b],
    async (s) => parseTables(s===b ? '## X\n- first\n## Y\n- second' : '- `table: A`'), roll);
  assert.equal((await run('`table: B#Y` + `table: B#X`')).text,'second + first');
  await assert.rejects(run('`table: C`'),/Missing table/);
  await assert.rejects(run('`table: A`'),/Circular/);
});
test('template definitions work with starter types and editable infobox properties', () => {
  assert.equal(new Set(BUILTIN_TEMPLATES.map(t=>t.id)).size, BUILTIN_TEMPLATES.length);
  for (const t of BUILTIN_TEMPLATES) {
    const type = STARTER_TYPES.find(x => x.id === t.typeId);
    assert.ok(type);
    assert.ok(splitSections(t.body).some(s=>s.prompt));
    const fields = allFields({props:templateProps(t), subtype:t.subtype},type);
    for (const f of t.fields ?? []) {
      assert.equal(fields.filter(x => x.key === f.key).length,1);
      if(f.ref) assert.ok(STARTER_TYPES.some(x=>x.id===f.ref));
    }
  }
});
test('flora links create backlinks and pages do not share mutable field definitions', () => {
  const t = BUILTIN_TEMPLATES.find(t=>t.id==='flora');
  assert.ok(matchesTemplate(t, 'Flora gathering'));
  const props = templateProps(t);
  props._fields[0].label='Edited';
  assert.notEqual(templateProps(t)._fields[0].label,'Edited');
  assert.deepEqual(extractLinks('',{...props,habitat:['[[A]]'],fauna:['[[B]]']}),['a','b']);
});
test('play cues recognise hyphenated types, omit examples and separate adjacent secrets', () => {
  const blocks = cues('~~~\n> [!clue]\n> X\n~~~\n> [!read-aloud] A\n> B\n> [!secret]- C\n> D\n\n> [!check]\n> ');
  assert.deepEqual(blocks,['> [!read-aloud] A\n> B','> [!secret]- C\n> D']);
  for(const b of calloutBlocks) assert.equal(cues(b.text+'Text').length,1);
});
test('the board leaves Sidekick to the floating launcher and lays out every remaining widget without overlap', () => {
  const board = defaultBoard();
  assert.ok(!('sidekick' in CATALOG));
  assert.ok(!board.some(w=>w.kind==='sidekick'));
  for(const s of board){
    assert.ok(CATALOG[s.kind]);
    for(const w of board)if(w!==s)assert.ok(w.x+w.w<=s.x||s.x+s.w<=w.x||w.y+w.h<=s.y||s.y+s.h<=w.y);
  }
});

test('customisation keeps chosen sections and fields, adds callouts and leaves the preset intact', async () => {
  const { customiseTemplate } = await import('../src/lib/templates.ts');
  const base = BUILTIN_TEMPLATES.find((t)=>t.id==='flora');
  const copy = customiseTemplate(base,[1,3],['habitat'],[calloutBlocks[0].text]);
  assert.deepEqual(splitSections(copy.body).map(s=>s.heading),['','## Identification','## Gathering']);
  assert.deepEqual(copy.fields.map(f=>f.key),['habitat']);
  assert.ok(copy.body.includes('[!secret]'));
  assert.ok(base.body.includes('## Ecology'));
  assert.ok(base.fields.length > 1);
});

import { choices, quickRoll } from '../src/lib/tools/rollTables.ts';

test('Sidekick discovers names, combines NPC details and prefers world tables', async () => {
  const files = ['Names/Dara First Names', 'Names/Dara Family Names', 'Details/NPC/Jobs']
    .map((path, i) => ({ rel: 'Roll Tables/' + path + '.md', kind: 'text', url: ['A', 'B', 'C'][i] }));
  const catalog = sources([{id:'1', title:'Jobs', subtype:'', obsidian_path:'Roll Tables/Details/NPC/Jobs.md'}], files);
  assert.deepEqual(choices('NPC', catalog), ['Dara']);
  const hit = await quickRoll('NPC', '', catalog, async s => parseTables('- ' + (s.url ?? 'D')), () => ({total:1}));
  assert.equal(hit.text, 'A B · D');
});

test('Sidekick reports missing encounter notes and allows seasonal weather overrides', async () => {
  const catalog = sources([], ['Details/Encounter/Places Spirit', 'Weather/Winter']
    .map(path => ({rel:'Roll Tables/' + path + '.md', kind:'text', url:path})));
  const read = async () => parseTables('- Snow');
  const first = () => ({total:1});
  await assert.rejects(quickRoll('Encounter', '', catalog, read, first), /Spirit Encounters/);
  assert.equal((await quickRoll('Weather', 'Winter', catalog, read, first)).text, 'Snow');
  assert.match((await quickRoll('Weather', 'Summer', [], read, first)).text, /Hot/);
});
import { turnOrder } from '../src/lib/tools/turnOrder.ts';

test('Wayfarer publishes only visible initiative and clears ended combat', () => {
  const party = { id:'p', name:'Party', side:'party', init:18, hp:42, ac:15 };
  const foe = { id:'e', name:'Secret', side:'foe', init:12, hp:63, ac:18 };
  const combat = { started:true, list:[party, foe, {...foe, id:'h', hidden:true}], turn:1, round:2 };
  assert.deepEqual(turnOrder(combat), { running:true, round:2, turn:'e', rows:[
    {id:'p',kind:'party',name:'Party',init:18},
    {id:'e',kind:'enemy',faction:'hostile',enemyNumber:1}
  ] });
  assert.equal(turnOrder({...combat,turn:2}).turn,null);
  assert.deepEqual(turnOrder({...combat,started:false}),{running:false});
});

test('locking an NPC name keeps it and rolls a new job', async () => {
  const catalog = sources([], ['Names/Human First Names','Details/NPC/Jobs'].map(path=>({kind:'text',rel:'Roll Tables/'+path+'.md',url:path})));
  const hit = await quickRoll('NPC','Human',catalog,async s=>{
    assert.equal(s.name,'Jobs');
    return parseTables('- Baker');
  },()=>({total:1}),{Name:'Alex'});
  assert.equal(hit.text,'Alex · Baker');
});

import {sidekickIcon,sidekickIcons} from '../src/lib/tools/sidekickIcons.ts';
import {tiles,lookup,compose,tonesFor,currentTone,noteFrom,halves,surprise} from '../src/lib/tools/widgetRolls.ts';
import {catalogFor,checkTable} from '../src/lib/tools/tableLibrary.ts';
const stock=catalogFor([]);
const readStock=async s=>parseTables(s.body);
test('all generator tables and nested references resolve without a shared folder',async()=>{
  const catalog=catalogFor([]);assert.ok(catalog.length>=263);
  assert.equal(checkTable(catalog[0].body,catalog[0],catalog),'');
  for(const {name} of tiles){
    const s=lookup(catalog,name);assert.ok(s,name);
    for(const t of await readStock(s))for(const row of t.rows){
      let top=true;
      const result=await generate(s,t,catalog,readStock,()=>{const total=top?row.high:1;top=false;return {total}});
      assert.ok(result.text&&!result.text.includes('table:'));
    }
  }
  assert.equal(parseTables(lookup(catalog,'Wild Magic Surge').body)[0].die,'d100');
});
test('edits drive generator rolls, including linked NPC details, and protect referenced tables',async()=>{
  const catalog=catalogFor([],{'Details/NPC/Jobs':'- Baker','Generators/Tavern':'- The Bell'});
  const npc=await quickRoll('NPC','Human',catalog,readStock,()=>({total:1}),{Name:'Alma'});
  assert.equal(npc.parts.Job,'Baker');assert.equal(npc.parts.Name,'Alma');
  const tavern=lookup(catalog,'Tavern');
  assert.equal((await readStock(tavern))[0].rows[0].text,'The Bell');
  assert.match(checkTable('- `table: Tavern`',tavern,catalog),/Circular/);
  assert.match(checkTable('- `table: Missing`',tavern,catalog),/Missing/);
  assert.notEqual(lookup(stock,'Tavern').body,tavern.body);
});
test('explicit world overrides work and setting packs stay out of standard generators',()=>{
  const a={name:'Tavern',folder:'',pageId:'a'};
  assert.equal(lookup([...stock,a],'Tavern'),a);
  assert.throws(()=>lookup([...stock,a,a],'Tavern'),/Multiple/);
  assert.equal(catalogFor([{id:'a',title:'Ingredient index',obsidian_path:'Roll Tables/Brewing/Ingredient index.md'}]).length,stock.length);
  assert.ok(!JSON.stringify(stock).match(/obojima|nakudama|lantern row|yatamon/i));
});

test('campaign and one-shot sessions share one collection with separate preparation outlines',()=>{
  const [campaign,one]=sessionLayouts;
  for(const layout of sessionLayouts){
    assert.equal(layout.typeId,'session');
    assert.doesNotMatch(layout.body,/attendance|\x60\x60\x60(?:base|encounter)|\{\{date\}\}/i);
    assert.match(layout.body,/> \[!read-aloud\] Opening/);
    assert.deepEqual(sessionDefaults(layout,'1492-01-01',new Date(2026,0,2)),{date:'2026-01-02',status:'Planned','fc-date':'1492-01-01'});
  }
  assert.deepEqual(sessionDefaults({...one,custom:true},'1492-01-01'),{});
  assert.match(campaign.body,/## Party Review[\s\S]+## Strong Start[\s\S]+## Secrets and Clues[\s\S]+## Next Time/);
  assert.match(one.body,/## Premise[\s\S]+## Escalation[\s\S]+## Climax[\s\S]+## Session Log/);
  assert.deepEqual(templateProps(one)._fields.map(f=>f.key),['setting','levels','length']);
  assert.ok(matchesTemplate(one,'oneshot'));
});

test('callout tab skips empty prompts and keeps exact source positions across comments and repeated blocks',()=>{
  const example='> [!clue] Evidence\n> Found by the bridge.';
  const doc=['%%\n> [!secret]\n> hidden comment\n%%','> [!read-aloud] Opening\n> ','## Gate',example,example,'> [!gm]- Pact\n> Agreed'].join('\n');
  const found=noteCallouts(doc.replaceAll('\n','\r\n'));
  assert.deepEqual(found.map(c=>c.kind),['clue','clue','secret']);
  assert.deepEqual(found.map(c=>c.start),[doc.indexOf(example),doc.lastIndexOf(example),doc.indexOf('> [!gm]')]);
  assert.deepEqual(noteCallouts('> [!read-aloud] Opening\n> %% Leave blank %%'),[]);
});

const tileNamed=name=>tiles.find(t=>t.name===name);
const tableRows=(name,section)=>parseTables(stock.find(s=>s.folder==='Tones'&&s.name===name).body).find(t=>t.name===section).rows.map(r=>r.text);
test('every Sidekick tile rolls in every tone, and each tone fills every section',async()=>{
  const tones=tonesFor(stock);
  assert.equal(tones[0].name,'Classic');
  for(const {name,source} of tones){
    assert.deepEqual(parseTables(source.body).map(t=>t.name),['Places','Signs','Trouble','Twists','Wants'],name);
    for(const tile of tiles)for(let i=0;i<4;i++){
      const hit=await compose(tile,name,'',stock,readStock,roll);
      assert.ok(hit.text&&!/table:|undefined|\x60/.test(hit.text),name+' '+tile.name);
    }
  }
});
test('the chosen tone replaces Classic in recipes and adds one line elsewhere',async()=>{
  for(let i=0;i<10;i++){
    const scene=await compose(tileNamed('Scene'),'Horror','',stock,readStock,roll);
    assert.ok(tableRows('Horror','Twists').includes(scene.parts.Twist));
    assert.ok(tableRows('Horror','Places').includes(scene.parts.Where));
    const tavern=await compose(tileNamed('Tavern'),'Whimsy','',stock,readStock,roll);
    assert.ok(tableRows('Whimsy','Signs').includes(tavern.parts.Sign));
  }
  assert.equal((await compose(tileNamed('Tavern'),'Classic','',stock,readStock,roll)).parts.Sign,undefined);
  assert.ok((await compose(tileNamed('Scene'),surprise,'',stock,readStock,roll)).parts.Twist);
});
test('rerolling one line keeps the others and stays on the same row',async()=>{
  for(let i=0;i<20;i++){
    const first=await compose(tileNamed('Shop'),'Horror','',stock,readStock,roll);
    assert.deepEqual(first.loose,['Name','Owner','Sign']);
    const next=await compose(tileNamed('Shop'),'Horror','',stock,readStock,roll,{hit:first,label:'Name'});
    assert.equal(next.total,first.total);
    assert.deepEqual({...next.parts,Name:''},{...first.parts,Name:''});
  }
  const elf=await compose(tileNamed('NPC'),'Classic','Elf',stock,readStock,roll);
  assert.equal(elf.name,'Elf');
  assert.equal((await compose(tileNamed('NPC'),'Classic','',stock,readStock,roll,{hit:elf,label:'Job'})).name,'Elf');
});
test('campaign tones join the list, borrow missing sections and follow the world genre',async()=>{
  const own=catalogFor([],{'Custom/Tone: Heist':'## Twists\n- The vault is empty'});
  const tones=tonesFor(own);
  assert.ok(tones.some(t=>t.name==='Heist'));
  const hit=await compose(tileNamed('Scene'),'Heist','',own,readStock,roll);
  assert.equal(hit.parts.Twist,'The vault is empty');
  assert.ok(tableRows('Classic','Places').includes(hit.parts.Where));
  assert.equal(currentTone(undefined,'Cozy',tones),'Whimsy');
  assert.equal(currentTone('Heist','Cozy',tones),'Heist');
  assert.equal(currentTone('Deleted','Fantasy',tones),'Classic');
});
test('notes made from a roll take its name and keep the rest DM-only',()=>{
  const note=noteFrom({parts:{Name:'The Bell',Twist:'A'},text:'Loose line\nName: The Bell\nTwist: A'});
  assert.equal(note.title,'The Bell');
  assert.equal(note.body,'> [!secret] From Sidekick\n> Loose line\n>\n> **Twist:** A');
});
test('a Sidekick card keeps secrets apart and always leads somewhere',async()=>{
  for(const tile of tiles){
    assert.ok(tile.next.length,tile.name);
    for(const [,name] of tile.next)assert.ok(tileNamed(name)&&name!==tile.name,tile.name+' to '+name);
    for(let i=0;i<6;i++){
      const hit=await compose(tile,'Horror','',stock,readStock,roll);
      const {name,aloud,secret}=halves(tile,hit);
      assert.ok(name||aloud.length||secret.length,tile.name);
      const lines=[...aloud,...secret].filter(l=>l.label).map(l=>l.label);
      assert.deepEqual(lines.sort(),Object.keys(hit.parts??{}).filter(l=>l!=='Name').sort(),tile.name);
      for(const l of aloud)assert.ok(!['Twist','Wants','Trouble','Goal','Weakness','Reveals','Way in','Way past','If they lose'].includes(l.label),tile.name+' '+l.label);
    }
  }
  const custom=halves(tileNamed('Tavern'),{source:'Tavern',name:'Tavern',die:'d1',total:1,text:'The cook is a spy\nKnown for: Stew\nPlot: Poison',parts:{'Known for':'Stew',Plot:'Poison'}});
  assert.deepEqual(custom.aloud.map(l=>l.text),['Stew']);
  assert.deepEqual(custom.secret.map(l=>l.text),['The cook is a spy','Poison']);
});
test('Sidekick wears the crystal ball until a known icon is chosen',()=>{
  assert.equal(sidekickIcon(undefined),'orb');
  assert.equal(sidekickIcon('toString'),'orb');
  for(const id of Object.keys(sidekickIcons))assert.equal(sidekickIcon(id),id);
});
