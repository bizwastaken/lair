import test from 'node:test';
import assert from 'node:assert/strict';
import {excerpt,normal,plain,rankRule,ruleBody} from '../src/lib/tools/ruleSearch.ts';
const note='---\r\ntype: rule\r\n---\r\n# Falling\r\n\r\n> [!rules|tiny] x\r\n> [[Rules Glossary]] › more\r\n\r\nA creature takes *1d6* [[Damage Types|Bludgeoning]] damage.\r\n\r\n## House ruling\r\n\r\n*None yet. Write any table ruling for Falling here.*\r\n';
test('A rule opens on its text, and keeps a house ruling once written',()=>{
  assert.equal(ruleBody(note),'A creature takes *1d6* [[Damage Types|Bludgeoning]] damage.');
  assert.match(ruleBody(note.replace(/\*None yet.*\*/,'Max 10d6.')),/## House ruling\n\nMax 10d6\.$/);
  assert.equal(ruleBody('Plain'),'Plain');
});
test('Markdown is read as plain words',()=>{
  assert.equal(plain(ruleBody(note)),'A creature takes 1d6 Bludgeoning damage.');
  assert.equal(plain('## Cover\n| A | B |\n|---|:--|\n| Half | +2 |\n- [link](http://x) **bold**'),'Cover. A B Half +2 link bold');
  assert.equal(plain('snake_case stays'),'snake_case stays');
});
test('Names come before mentions',()=>{
  const rank=(name,text,q,meta='')=>rankRule(name,meta,normal(text),q);
  assert.equal(rank('Cover','','cover'),0);
  assert.equal(rank('Falling','takes bludgeoning damage','falling damage'),3);
  assert.equal(rank('Damage','a falling creature','falling damage'),4);
  assert.equal(rank('Hover','stops you falling and taking damage','falling damage'),5);
  assert.equal(rank('Carousing','discover and recover','cover'),-1);
  assert.equal(rank('Hover','stops you','falling damage'),-1);
  assert.equal(rank('Hunter’s Mark','','hunters mark'),0);
  assert.equal(rank('Fireball','','evocation','Level 3 evocation'),3);
});
test('The excerpt shows the words that were searched for',()=>{
  const text='Start '.repeat(60)+'then takes bludgeoning damage at the end of the fall '+'after '.repeat(60);
  const pieces=excerpt(text,'fall bludgeoning','Fall');
  const joined=pieces.map(p=>p.text).join('');
  assert.ok(joined.startsWith('… ')&&joined.endsWith(' …')&&joined.length<140,joined);
  assert.deepEqual(pieces.filter(p=>p.hit).map(p=>p.text),['bludgeoning','fall']);
  assert.deepEqual(excerpt('Short (a+b).','(a+b'),[{text:'Short ',hit:false},{text:'(a+b',hit:true},{text:').',hit:false}]);
  assert.deepEqual(excerpt('Short.',''),[{text:'Short.',hit:false}]);
});
