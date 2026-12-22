import test from 'node:test';
import assert from 'node:assert/strict';
import {excerpt,normal,plain,rankRule,readRule,ruleBody,withoutRepeats} from '../src/lib/tools/ruleSearch.ts';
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
test('Each rule is listed once',()=>{
  const book='---\nsource: "Handbook (2024) p. 1"\n---\n';
  assert.deepEqual(readRule(book+'# A\n\nText'),{text:'Text',source:'Handbook (2024) p. 1',ruled:false});
  const notes={
    'Attunement':book+'The longer text',
    'Attunement (Core Rules)':book+'Short',
    'Effects (XGE)':'---\nsource: Old Guide p. 2\n---\nAn older text that is longer than the new one',
    'Effects':book+'Newer',
    'Explosive':book,'Explosives':'Old but written',
    'Vehicle (Air)':book+'Fly','Vehicle (Land)':book+'Drive',
    'Empty':'','Empty (Gear)':'',
  };
  const list=n=>withoutRepeats(Object.keys(n).map(name=>({name})),r=>readRule(n[r.name])).map(r=>r.name);
  assert.deepEqual(list(notes),['Attunement','Effects','Explosives','Vehicle (Air)','Vehicle (Land)','Empty']);
  assert.deepEqual(list({'Focus':book,'Focus (Core Rules)':book+'Text'}),['Focus']);
  assert.ok(list({...notes,'Effects (XGE)':'---\nsource: Old Guide p. 2\n---\nOld\n\n## House ruling\n\nOurs'}).includes('Effects (XGE)'));
});
