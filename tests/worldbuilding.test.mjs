import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTables, sources, draw, generate } from '../src/lib/tools/rollTables.ts';
import { roll } from '../src/lib/tools/dice.ts';
import { BUILTIN_TEMPLATES, splitSections, templateProps, matchesTemplate } from '../src/lib/templates.ts';
import { STARTER_TYPES } from '../src/lib/seed.ts';
import { extractLinks } from '../src/lib/links.ts';
import { allFields } from '../src/lib/props/fields.ts';
import { cues, calloutBlocks } from '../src/lib/callouts.ts';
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
test('the new Home widget never overlaps another default widget', () => {
  const board = defaultBoard();
  const s = board.find(w=>w.kind==='sidekick');
  assert.ok(CATALOG[s.kind]);
  for(const w of board) if(w!==s) assert.ok(w.x+w.w<=s.x || s.x+s.w<=w.x || w.y+w.h<=s.y || s.y+s.h<=w.y);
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
