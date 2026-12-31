import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTables, sources, draw, generate } from '../src/lib/tools/rollTables.ts';
import { roll } from '../src/lib/tools/dice.ts';
import { BUILTIN_TEMPLATES, sessionLayouts, sessionDefaults, customiseTemplate, splitSections, templateProps, matchesTemplate } from '../src/lib/templates.ts';
import { STARTER_TYPES } from '../src/lib/seed.ts';
import { extractLinks } from '../src/lib/links.ts';
import { allFields } from '../src/lib/props/fields.ts';
import { cues, calloutBlocks, noteCallouts } from '../src/lib/callouts.ts';
import { defaultBoard, CATALOG } from '../src/lib/dashboard.ts';

test('Ancestry notes belong to Species',()=>{
  assert.equal(BUILTIN_TEMPLATES.find(t=>t.id==='ancestry').typeId,'species');
});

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
import {tiles,lookup,compose,behind,optionsFor,fresh,several,seenKey,card,noteFrom,asTable} from '../src/lib/tools/widgetRolls.ts';
import {buttonIcons,tableFor,readLayout,defaultLayout,buttons,moveTile,tableId} from '../src/lib/tools/sidekickLayout.ts';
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
  const npc=await quickRoll('NPC','Human',catalog,readStock,()=>({total:1}));
  assert.match(npc.text,/ Baker who /);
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
  assert.deepEqual(BUILTIN_TEMPLATES.filter(t=>t.typeId==='session').map(t=>t.name),['Campaign session','Standalone session']);
  assert.match(campaign.body,/```quests/);
  assert.doesNotMatch(one.body,/```encounter/);
  assert.doesNotMatch(one.body,/## Puzzle/);
  for(const layout of sessionLayouts){
    assert.equal(layout.body.match(/^- \[ \]/gm).length,5);
    assert.equal(layout.typeId,'session');
    assert.doesNotMatch(layout.body,/attendance|\x60\x60\x60base|\{\{date\}\}/i);
    assert.match(layout.body,/> \[!read-aloud\] (Opening|Read aloud)/);
    assert.deepEqual(sessionDefaults(layout,'1492-01-01',new Date(2026,0,2)),{date:'2026-01-02',status:'Planned','fc-date':'1492-01-01'});
  }
  assert.deepEqual(sessionDefaults({...one,custom:true},'1492-01-01'),{});
  const headings=layout=>splitSections(layout.body).map(s=>s.heading).filter(Boolean);
  assert.deepEqual(headings(campaign),['## Quest Board','## Party Review','## Strong Start','## Scenes','### Major Scenes','### Minor Scenes','## Secrets and Clues','## NPCs','## Locations','## Downtime','## Monsters','## Rewards','## Log','## Next Time']);
  assert.deepEqual(headings(one),['## Premise','## Opening scene','## Scenes','### Escalation','### Scene 1','## Climax','## Key NPCs','## Secrets and clues','## Session log']);
  assert.match(one.body,/> \[!secret\]- Background/);
  assert.deepEqual(templateProps(one)._fields.map(f=>f.key),['setting','levels','length']);
  assert.ok(matchesTemplate(one,'oneshot'));
});

test('The standard template editor can omit optional session sections and keep the rest editable',()=>{
  for(const t of sessionLayouts){
    const parts=splitSections(t.body);
    const skip=t.id==='one-shot'?'## Key NPCs':'### Minor Scenes';
    const included=parts.flatMap((s,i)=>s.heading===skip?[]:[i]);
    const edited=customiseTemplate(t,included,[],[]);
    assert.ok(t.body.includes(skip));
    assert.ok(!edited.body.includes(skip));
    assert.match(edited.body,/^> \[!read-aloud\] (Opening|Read aloud)/m);
    assert.match(edited.body,/^- \[ \]/m);
    assert.match(edited.body,/^## (Next Time|Session log)$/m);
    if(t.id==='one-shot')assert.match(edited.body,/^> \[!secret\]- Background/m);
  }
});

test('callout tab skips empty prompts and keeps exact source positions across comments and repeated blocks',()=>{
  const example='> [!clue] Evidence\n> Found by the bridge.';
  const doc=['%%\n> [!secret]\n> hidden comment\n%%','> [!read-aloud] Opening\n> ','## Gate',example,example,'> [!gm]- Pact\n> Agreed'].join('\n');
  const found=noteCallouts(doc.replaceAll('\n','\r\n'));
  assert.deepEqual(found.map(c=>c.kind),['clue','clue','secret']);
  assert.deepEqual(found.map(c=>c.start),[doc.indexOf(example),doc.lastIndexOf(example),doc.indexOf('> [!gm]')]);
  assert.deepEqual(noteCallouts('> [!read-aloud] Opening\n> %% Leave blank %%'),[]);
});

const rollTile=(name,option='',again,catalog=stock)=>compose(lookup(catalog,name),option,catalog,readStock,roll,again);
test('every Sidekick button rolls from its table, for every type it offers',async()=>{
  for(const tile of tiles){
    const options=optionsFor(await readStock(lookup(stock,tile.name)));
    for(const option of ['',...options])for(let i=0;i<5;i++){
      const hit=await rollTile(tile.name,option);
      assert.ok(hit.text&&!/table:|undefined|\x60/.test(hit.text),tile.name+': '+hit.text);
      const {name,lines}=card(hit);
      assert.ok(name||lines.length);
      const kind=hit.parts?.Kind??hit.parts?.Land??hit.parts?.Quest;
      if(option)assert.ok(hit.name===option||kind===option||hit.text.includes(option),tile.name+' '+option);
    }
  }
  assert.ok(optionsFor(await readStock(lookup(stock,'Shop'))).includes('Bakery'));
  assert.ok(optionsFor(await readStock(lookup(stock,'NPC'))).includes('Elf'));
  assert.deepEqual(optionsFor(await readStock(lookup(stock,'Street'))),[]);
});
test('results are a name and one short line, and either can be rolled again alone',async()=>{
  for(const name of ['NPC','Tavern','Shop','Town','Street','Temple','Dungeon','Wilds','Group','Ship','Book','Land','Locations','Explore'])for(let i=0;i<40;i++){
    const hit=await rollTile(name);const {name:title,lines}=card(hit);
    assert.ok(title,name);assert.equal(lines.length,1,name+': '+hit.text);assert.equal(lines[0].label,'',hit.text);
    assert.ok(hit.text.startsWith(title+'\n'));
    assert.ok(name==='Locations'||lines[0].text.length<=140,hit.text);
  }
  for(const name of ['Encounter','Loot','Quest','Weather'])for(let i=0;i<40;i++)assert.equal(card(await rollTile(name)).lines.length,2);
  for(let i=0;i<20;i++){
    const first=await rollTile('Shop');
    const next=await rollTile('Shop','',{hit:first,slots:[0]});
    assert.equal(next.total,first.total);assert.equal(next.slots[1],first.slots[1]);
  }
  const elf=await rollTile('NPC','Elf');
  assert.equal((await rollTile('NPC','',{hit:elf,slots:[1]})).name,'Elf');
  await assert.rejects(rollTile('NPC','',{hit:{...elf,slots:['Old']},slots:[0]}),/changed/);
});
test('a sentence with a colon stays whole, while short labels still work',()=>{
  const line=text=>card({text}).lines[0];
  assert.deepEqual(line('A merchant offers a job: Guard a shipment tonight'),{label:'',text:'A merchant offers a job: Guard a shipment tonight',slot:-1});
  assert.deepEqual(line('If they lose: the bridge falls'),{label:'If they lose',text:'The bridge falls',slot:-1});
});
test('a line leads back to every table it was rolled from',async()=>{
  const npc=lookup(stock,'NPC');
  const hit={...await rollTile('NPC','Elf'),total:1};
  assert.deepEqual((await behind(npc,hit,0,stock,readStock)).map(s=>s.name),['Elf First Names','Elf Family Names']);
  assert.deepEqual((await behind(npc,hit,1,stock,readStock)).map(s=>s.name),['Jobs','Quirks']);
});
test('every button has thousands of possible results and rarely repeats a line',async()=>{
  const linked=/\x60table:\s*([^\x60#]+)(?:#([^\x60]+))?\x60/g;
  const find=(name,from)=>{const n=name.trim().toLowerCase();const all=stock.filter(s=>(s.folder+'/'+s.name).toLowerCase()===n||s.name.toLowerCase()===n);return all.find(s=>s.folder===from.folder)??all[0]};
  const cache=new Map();const parsed=s=>cache.get(s.key)??cache.set(s.key,parseTables(s.body)).get(s.key);
  const sizes=new Map();
  const size=(s,t)=>{const key=s.key+'#'+t.name;if(!sizes.has(key))sizes.set(key,t.rows.reduce((n,r)=>n+[...r.text.matchAll(linked)].reduce((m,[,name,section])=>{
    const next=find(name,s);return m*size(next,section?parsed(next).find(x=>x.name.toLowerCase()===section.trim().toLowerCase()):parsed(next)[0])},1),0));return sizes.get(key)};
  for(const tile of tiles.filter(t=>!t.extra)){
    const s=lookup(stock,tile.name);
    const count=parsed(s).reduce((n,t)=>n+size(s,t),0);
    if(process.env.SIZES)console.log(tile.name,count.toExponential(1));
    assert.ok(count>10_000,tile.name+' only has '+count);
  }
});
test('results do not repeat until a table runs out, then the oldest comes back',async()=>{
  const own=catalogFor([],{'Custom/Three':'- A\n- B\n- C'});
  let seen=[];
  const next=async()=>{const hit=await fresh(()=>rollTile('Three','',undefined,own),seen);const key=seenKey(hit);seen=[key,...seen.filter(k=>k!==key)];return hit.text};
  assert.deepEqual([await next(),await next(),await next()].sort(),['A','B','C']);
  const oldest=seen.at(-1);
  // 25 tries can miss one of three results about once in 25,000 runs.
  assert.equal((await next()).toLowerCase(),oldest);
});
test('Explore gives three different places of the chosen kind',async()=>{
  assert.equal(tiles.find(t=>t.name==='Explore').count,3);
  for(let i=0;i<10;i++){
    const hit=await several(3,()=>rollTile('Explore','Wilds'),[]);
    assert.equal(new Set(hit.set.map(h=>h.parts.Name)).size,3);
    for(const h of hit.set){assert.equal(h.name,'Wilds');assert.equal(card(h).lines.length,1);assert.ok(hit.text.includes(h.parts.Name))}
  }
});
test('a DM can add, arrange and lose their own table buttons',()=>{
  const own=catalogFor([],{'Custom/Gossip':asTable('The baker is late\n\nThe well is dry')});
  const source=own.find(s=>s.name==='Gossip');
  assert.equal(source.body,'- The baker is late\n- The well is dry');
  const id=tableId(source);
  const saved={tiles:[{id:'gen:NPC',label:'Person'},{id,icon:'star'},{id},{id:'gen:Nothing'},null,{id:5}],columns:9,open:'x',screenOff:['Cover',2]};
  const layout=readLayout(saved);
  assert.deepEqual([layout.columns,layout.open,layout.wide,layout.screenOff],[4,'last',false,['Cover']]);
  assert.deepEqual(buttons(layout,own).map(b=>b.label),['Person','Gossip']);
  assert.deepEqual(buttons(layout,stock).map(b=>b.label),['Person']);
  assert.equal(layout.tiles.length,3);
  assert.deepEqual(moveTile(layout.tiles,id,'gen:NPC').map(t=>t.id),[id,'gen:NPC','gen:Nothing']);
  assert.deepEqual(readLayout(undefined),defaultLayout());
  assert.deepEqual(readLayout({tiles:[]}).tiles,[]);
});
test('pasted Markdown tables are kept as they are',()=>{
  const table='| d2 | Result |\n| --- | --- |\n| 1 | A |\n| 2 | B |';
  assert.equal(asTable(table),table);
});
test('notes made from a roll take its name and keep the rest DM-only',()=>{
  const note=noteFrom({parts:{Name:'The Bell',Twist:'A'},text:'Loose line\nName: The Bell\nTwist: A'});
  assert.equal(note.title,'The Bell');
  assert.equal(note.body,'> [!secret] From Sidekick\n> Loose line\n>\n> **Twist:** A');
});
test('Sidekick wears the crystal ball until a known icon is chosen',()=>{
  assert.equal(sidekickIcon(undefined),'orb');
  assert.equal(sidekickIcon('toString'),'orb');
  for(const id of Object.keys(sidekickIcons))assert.equal(sidekickIcon(id),id);
});
test('every Sidekick button has an icon the app can draw',async()=>{
  const {readFileSync}=await import('node:fs');
  const drawn=readFileSync(new URL('../src/lib/components/Icon.svelte',import.meta.url),'utf8');
  const known=name=>new RegExp(`(^|[\\s,{])'?${name}'?\\s*:`,'m').test(drawn);
  for(const t of tiles)assert.ok(buttonIcons.includes(t.icon),t.name);
  assert.deepEqual(buttonIcons.filter(i=>!known(i)),[]);
  assert.equal(new Set(buttonIcons).size,buttonIcons.length);
});
test('a Sidekick button keeps its own icon and table, and falls back when they are gone',()=>{
  const own=[{key:'a',name:'Gossip',folder:'Custom'},{key:'b',name:'Omens',folder:'Custom'}];
  const layout=readLayout({icons:'beside',tiles:[{id:'gen:NPC',icon:'crown',table:'b'},{id:tableId({key:'a'}),icon:'nope',table:'gone'}]});
  assert.equal(layout.icons,'beside');
  const [npc,gossip]=buttons(layout,own);
  assert.deepEqual([npc.icon,npc.key,tableFor(npc,own).name],['crown','b','Omens']);
  assert.deepEqual([gossip.icon,gossip.key],['dices','a']);
  assert.equal(buttons(layout,[])[0].key,undefined);
  assert.equal(readLayout({icons:'x'}).icons,'above');
});
