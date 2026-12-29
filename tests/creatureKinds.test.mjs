import test from 'node:test';
import assert from 'node:assert/strict';
import {STARTER_TYPES,missingCreatureKinds} from '../src/lib/seed.ts';
import {creationFolders} from '../src/lib/noteFolders.ts';
import {kindHelp} from '../src/lib/kindHelp.ts';

test('Bestiary offers all fourteen creature types and preserves Spirit',()=>{
  const type=STARTER_TYPES.find(t=>t.id==='creature');
  const kinds=creationFolders(type.id,type,[]).flatMap(f=>f.kinds);
  assert.deepEqual(kinds,['Aberration','Beast','Celestial','Construct','Dragon','Elemental','Fey','Fiend','Giant','Humanoid','Monstrosity','Ooze','Plant','Spirit','Undead']);
  for(const kind of kinds)assert.ok(kindHelp(type.id,kind),kind);
});

test('Bestiary upgrade only adds new types and respects existing spelling',()=>{
  const existing=['dragon','Beast','Spirit','Clockwork'];
  const missing=missingCreatureKinds(existing);
  assert.equal(missing.length,9);
  assert.ok(!missing.includes('Dragon')&&!missing.includes('Undead'));
  assert.deepEqual(missingCreatureKinds([...existing,...missing]),[]);
});
