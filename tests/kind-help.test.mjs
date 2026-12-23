import test from 'node:test';
import assert from 'node:assert/strict';
import {KIND_HELP,kindHelp,PLACE_FOLDERS,placeFolder} from '../src/lib/kindHelp.ts';
import {STARTER_TYPES} from '../src/lib/seed.ts';
import {creationFolders,matchingKinds} from '../src/lib/noteFolders.ts';
import {BUILTIN_TEMPLATES} from '../src/lib/templates.ts';

test('every kind you can create is explained',()=>{
  for(const type of STARTER_TYPES)for(const {kind} of matchingKinds(creationFolders(type.id,type,[]),''))assert.ok(kindHelp(type.id,kind),type.id+' '+kind);
  for(const kind of ['Hero','Party member'])assert.ok(kindHelp('character',kind));
});
test('explanations are one short statement each, never a prompt or a repeat',()=>{
  const all=[...Object.values(KIND_HELP).flatMap(Object.values),...BUILTIN_TEMPLATES.map(t=>t.description)];
  for(const text of all){
    assert.ok(text.length>20&&text.length<=115,text);
    assert.match(text,/\.$/,text);
    assert.ok(!text.includes('?'),text);
  }
  const kinds=Object.values(KIND_HELP).flatMap(Object.values);
  assert.equal(new Set(kinds).size,kinds.length);
});
test('search reads explanations, with names first',()=>{
  const location=STARTER_TYPES.find(t=>t.id==='location'),folders=creationFolders('location',location,[]),help=k=>kindHelp('location',k);
  assert.equal(matchingKinds(folders,'rumours',help)[0].kind,'Tavern');
  assert.equal(matchingKinds(folders,'island',help)[0].kind,'Island');
  assert.deepEqual(matchingKinds(folders,'rumours'),[]);
  assert.equal(kindHelp('location','My own kind'),'');
});
test('every Atlas folder has its own icon and description',()=>{
  const location=STARTER_TYPES.find(t=>t.id==='location');
  const labels=creationFolders('location',location,[]).map(f=>f.label);
  for(const label of labels)assert.ok(PLACE_FOLDERS[label],label);
  assert.equal(new Set(labels.map(l=>PLACE_FOLDERS[l].icon)).size,labels.length);
  for(const {help} of Object.values(PLACE_FOLDERS)){assert.ok(help.length<=115,help);assert.match(help,/\.$/)}
  assert.ok(placeFolder('Moon base').help);
});
