import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogFor} from '../src/lib/tools/tableLibrary.ts';
import {parseTables} from '../src/lib/tools/rollTables.ts';
import {addTable,newRow,openTable,pastedRows,ranges,removeTable,writeTable} from '../src/lib/tools/tableRows.ts';

const row=text=>({...newRow(),cells:[text]});
test('every bundled table opens as rows and is written back with the same results',()=>{
  for(const s of catalogFor([],{})){
    const doc=openTable(s.body);
    assert.ok(doc,s.folder+'/'+s.name);
    assert.equal(JSON.stringify(parseTables(writeTable(doc))),JSON.stringify(parseTables(s.body)),s.name);
  }
});
test('a new table starts with one empty row, and empty rows are never saved',()=>{
  const doc=openTable('- ');
  assert.equal(doc.tables[0].rows.length,1);
  doc.tables[0].rows=[row('A bell'),row('  '),row('A key\nof bone')];
  assert.equal(writeTable(doc),'- A bell\n- A key of bone');
});
test('notes, headings and properties around the rows are kept',()=>{
  const text='---\ntype: roll-table\n---\nA note.\n\n## Day\n\n- Sun\n\n> [!info] Aside\n\n## Night\n\n1. Moon\n2. Owl';
  const doc=openTable(text);
  assert.equal(writeTable(doc),text);
  assert.deepEqual(doc.tables.map(t=>t.name),['Day','Night']);
  doc.tables[1].name='Dusk';doc.tables[1].rows.push(row('Bat'));
  assert.equal(writeTable(doc),text.replace('Night','Dusk')+'\n3. Bat');
});
test('chances become dice ranges without anyone counting',()=>{
  const doc=openTable('- Common\n- Rare'),[t]=doc.tables;
  t.ranged=true;t.rows[0].weight=3;
  assert.deepEqual([...ranges(t).values()],['1–3','4']);
  const [read]=parseTables(writeTable(doc));
  assert.equal(read.die,'d4');
  assert.deepEqual(read.rows.map(r=>[r.low,r.high,r.text]),[[1,3,'Common'],[4,4,'Rare']]);
  const d100=openTable('| d% | Result |\n| --- | --- |\n| 1-99 | A |\n| 00 | B |');
  assert.deepEqual(d100.tables[0].rows.map(r=>r.weight),[99,1]);
  assert.match(writeTable(d100),/^\| d% \|/);
  d100.tables[0].rows.push(row('C'));
  assert.equal(parseTables(writeTable(d100))[0].die,'d101');
});
test('tables rolled with several dice keep the ranges as typed',()=>{
  const text='| 2d4 | Result |\n| --- | --- |\n| 2-4 | Low |\n| 5-8 | High |';
  const doc=openTable(text);
  assert.ok(doc.tables[0].several);
  assert.equal(writeTable(doc),text);
});
test('links to other tables read as {Name}, unless the text already uses braces',()=>{
  const doc=openTable('- The `table: Beasts` of `table: Names/Towns#Old`');
  assert.equal(doc.tables[0].rows[0].cells[0],'The {Beasts} of {Names/Towns#Old}');
  assert.equal(writeTable(doc),'- The `table: Beasts` of `table: Names/Towns#Old`');
  const braces=openTable('- {odd} `table: Beasts`');
  assert.equal(writeTable(braces),'- {odd} `table: Beasts`');
});
test('columns, pipes and number results survive editing',()=>{
  const doc=openTable('| d2 | Name | Look |\n| --- | --- | --- |\n| 1 | Ann | [[Elf|elven]] |\n| 2 | Bo | |');
  assert.deepEqual(doc.tables[0].rows[1].cells,['Bo','']);
  doc.tables[0].rows[1].cells[1]='tall | thin';
  assert.deepEqual(parseTables(writeTable(doc))[0].rows.map(r=>r.text),['Name: Ann · Look: [[Elf|elven]]','Name: Bo · Look: tall | thin']);
  const plain=openTable('| Omen |\n| --- |\n| crow |');
  plain.tables[0].rows[0].cells[0]='13';
  assert.deepEqual(parseTables(writeTable(plain))[0].rows.map(r=>r.text),['13']);
});
test('lists can be added and removed, and pasted text becomes rows',()=>{
  const doc=openTable('## One\n\n- A');
  const at=addTable(doc,'Two');
  doc.tables[at].rows=pastedRows('- x\r\n\n2. y\n• z',1);
  assert.deepEqual(parseTables(writeTable(doc)).map(t=>[t.name,t.rows.map(r=>r.text)]),[['One',['A']],['Two',['x','y','z']]]);
  removeTable(doc,0);
  assert.deepEqual(parseTables(writeTable(doc)).map(t=>t.name),['Two']);
  assert.equal(doc.tables[0].name,'Two');
  assert.deepEqual(pastedRows('a\tb',2)[0].cells,['a','b']);
});
test('a table with a gap in its ranges stays as text, so nothing is guessed',()=>{
  assert.equal(openTable('| d6 | Result |\n| --- | --- |\n| 1-2 | A |\n| 4-6 | B |'),null);
  assert.equal(openTable('Only a note.'),null);
});
