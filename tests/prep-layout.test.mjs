import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutRows,layoutError,makeLayout,changeLayout,layoutFor,startAt} from '../src/lib/prepLayout.ts';
import {readSection,writeSection} from '../src/lib/sessionPrep.ts';

const outline='## Opening Scene\nRain.\n\n## Scenes\n### Dock\nWaiting.\n\n## Log\nThe party arrived.';
const custom={key:'new:1',label:'Aftermath',hint:'What changed?',index:-1};

test('Reordering, display names and prompts preserve the underlying scene and note',()=>{
  const rows=layoutRows(outline);
  const scenes=rows.splice(2,1)[0];
  scenes.label='Set pieces';
  scenes.hint='Who is here?';
  rows.unshift(scenes);
  rows.find(s=>s.key==='opening').hidden=true;
  const layout=makeLayout(outline,rows,'scenes');
  const [first,...rest]=layoutRows(outline,layout);
  assert.equal(startAt(outline,layout),'scenes');
  assert.equal(first.label,'Set pieces');
  assert.equal(first.hint,'Who is here?');
  const opening=rest.find(s=>s.key==='opening');
  assert.equal(opening.hidden,true);
  assert.equal(readSection(outline,opening),'Rain.');
  const edited=writeSection(outline,first,'A storm.');
  assert.match(edited,/## Scenes\nA storm\.\n\n### Dock\nWaiting\./);
  assert.equal(readSection(edited,layoutRows(edited,layout)[0]),'A storm.');
});

test('Adding and renaming a custom step creates exactly one heading on first use',()=>{
  const rows=layoutRows(outline);
  rows.unshift({...custom});
  const layout=makeLayout(outline,rows,custom.key);
  const [first]=layoutRows(outline,layout);
  assert.equal(startAt(outline,layout),first.key);
  assert.equal(writeSection(outline,first,''),outline);
  const edited=writeSection(outline,first,'New allies.');
  const next=layoutRows(edited,layout);
  assert.equal(next.length,rows.length);
  assert.equal(next[0].hint,custom.hint);
  next[0].label='Consequences';
  const renamed=makeLayout(edited,next,first.key);
  const [alias]=layoutRows(edited,renamed);
  assert.equal(alias.label,'Consequences');
  assert.equal(readSection(edited,alias),'New allies.');
  assert.equal(writeSection(edited,alias,'Friends.'),edited.replace('New allies.','Friends.'));
  assert.equal(layoutRows(edited).at(-1).label,custom.label);
});

test('Renaming a virtual built-in retains its role after writing',()=>{
  const rows=layoutRows('');
  rows[0].label='Heroes';
  const layout=makeLayout('',rows,'party');
  const edited=writeSection('',layoutRows('',layout)[0],'Reunited');
  assert.equal(edited,'## Party Review\nReunited\n');
  assert.equal(layoutRows(edited,layout)[0].label,'Heroes');
});

test('Book defaults, individual layouts and resets remain independent',()=>{
  const personal=makeLayout(outline,layoutRows(outline),'party');
  const shared=makeLayout(outline,[...layoutRows(outline),custom],custom.key);
  let saved=changeLayout({},'a',personal,false);
  saved=changeLayout(saved,'b',shared,true);
  assert.deepEqual(layoutFor(saved,'a'),personal);
  assert.deepEqual(layoutFor(saved,'c'),shared);
  saved=changeLayout(saved,'a',undefined,false);
  assert.deepEqual(layoutFor(saved,'a'),shared);
  saved=changeLayout(saved,'c',personal,false);
  saved=changeLayout(saved,'a',undefined,true);
  assert.equal(layoutFor(saved,'a'),undefined);
  assert.deepEqual(layoutFor(saved,'c'),personal);
});

test('Editing a shared layout preserves preferences for headings only in the other template',()=>{
  const other='## Premise\nTonight.';
  const rows=layoutRows(other);
  rows.at(-1).hidden=true;
  const initial=changeLayout({},'a',makeLayout(other,rows,'opening'),true);
  const campaign=layoutRows(outline,initial.book);
  assert.ok(!campaign.some(s=>s.label==='Premise'));
  const saved=changeLayout(initial,'b',makeLayout(outline,campaign,'party'),true);
  assert.equal(layoutRows(other,saved.book).find(s=>s.label==='Premise').hidden,true);
});

test('Reject empty or ambiguous new names and allow a full-note-only layout',()=>{
  const rows=layoutRows(outline);
  for(const label of ['','  ','scenes','Party review','Log','Full note']){
    assert.ok(layoutError([...rows,{...custom,label}]));
  }
  assert.equal(layoutError([...rows,custom]),'');
  rows.forEach(row=>row.hidden=true);
  assert.equal(startAt(outline,makeLayout(outline,rows,'opening')),'all');
});
