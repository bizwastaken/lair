import test from 'node:test';
import assert from 'node:assert/strict';
import {battleFor,calmFor,moodName,sideOf} from '../src/lib/tools/moods.ts';
const g=(name,channel='background')=>({key:channel+'/'+name,name,channel});
const all=['Pirate - Background','Pirate - Combat','Tavern & Festival - Background','Boss - Combat','Skirmish - Combat','Obojima - Backgrounds','Loose songs'].map(n=>g(n)).concat(g('Combat Camp','ambience'));

test('Folder names say which mood and side they are',()=>{
  assert.deepEqual(all.map(moodName),['Pirate','Pirate','Tavern & Festival','Boss','Skirmish','Obojima','Loose songs','Combat Camp']);
  assert.deepEqual(all.map(sideOf),['calm','combat','calm','combat','combat','calm','calm','ambience']);
});
test('A mood finds its own other side, and never settles for a different one',()=>{
  assert.equal(battleFor(all[0],all).name,'Pirate - Combat');
  assert.equal(battleFor(all[2],all),undefined);
  assert.equal(battleFor(undefined,all),undefined);
  assert.equal(battleFor(all[0],[all[0]]),undefined);
  assert.equal(calmFor(all[1],all).name,'Pirate - Background');
  assert.equal(calmFor(all[3],all),undefined);
});
