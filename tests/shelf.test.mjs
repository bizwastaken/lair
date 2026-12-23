import test from 'node:test';
import assert from 'node:assert/strict';
import {forget,group,groupNames,pin,readShelf,renameGroup,sections} from '../src/modules/vtt/shelf.ts';
const maps=['Barn','Cave','Dock','Tower'].map(name=>({id:name[0].toLowerCase(),name,image:''}));
const list=(shelf,find)=>sections(maps,shelf,find).map(s=>s.title+': '+s.maps.map(m=>m.name).join(','));

test('pins come first, then groups, then the rest, and nothing twice',()=>{
  let s=readShelf(undefined);
  assert.deepEqual(list(s),['Your battlemaps: Barn,Cave,Dock,Tower']);
  s=group(s,maps,'c','Dungeons');s=group(s,maps,'t',' dungeons ');s=group(s,maps,'d','Coast');s=pin(s,'t');
  assert.deepEqual(list(s),['Pinned: Tower','Coast: Dock','Dungeons: Cave','Not in a group: Barn']);
  assert.deepEqual(list(s,'dung'),['Pinned: Tower','Dungeons: Cave']);assert.deepEqual(list(s,'zzz'),[]);
  s=renameGroup(s,'Dungeons','Ruins');assert.deepEqual(groupNames(s,maps),['Coast','Ruins']);assert.equal(renameGroup(s,'Ruins','  '),s);
  s=forget(s,'t');assert.deepEqual(s,{pins:[],groups:{c:'Ruins',d:'Coast'}});
  assert.deepEqual(list(group(s,maps,'d','')),['Ruins: Cave','Not in a group: Barn,Dock,Tower']);
});
test('a damaged setting still opens the library',()=>{
  for(const bad of [null,'x',[],{pins:'a',groups:7},{pins:[1,null],groups:{a:3,b:' '}}])assert.deepEqual(readShelf(bad),{pins:[],groups:{}});
});
