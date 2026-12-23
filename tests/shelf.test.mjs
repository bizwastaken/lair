import test from 'node:test';
import assert from 'node:assert/strict';
import {addFolder,arrange,change,dropFolder,forget,paths,pin,putFolder,putMap,readShelf} from '../src/modules/vtt/shelf.ts';
const maps=['Barn','Cave','Dock','Tower'].map(name=>({id:name[0].toLowerCase(),name,image:''}));
const folder=(id,name,parent='')=>({id,name,parent,colour:'',closed:false});
const show=({folders,maps})=>[...folders.map(b=>b.folder.name+'('+show(b)+')'),...maps.map(m=>m.name)].join(' ');
const list=(shelf,find)=>show(arrange(maps,shelf,find));
const made=()=>{
  let s=addFolder(readShelf(undefined),folder('d','Dungeons'));s=addFolder(s,folder('x','Crypts','d'));s=addFolder(s,folder('a','Coast'));
  s=putMap(s,'c','x');s=putMap(s,'t','d');return putMap(s,'d','a');
};

test('folders hold maps and other folders, and no map is lost',()=>{
  const s=made();
  assert.equal(list(s),'Coast(Dock) Dungeons(Crypts(Cave) Tower) Barn');
  assert.equal(arrange(maps,s).folders[1].count,2);
  assert.deepEqual(paths(s).map(p=>p.name),['Coast','Dungeons','Dungeons / Crypts']);
  assert.equal(list(putMap(s,'c','')),'Coast(Dock) Dungeons(Crypts() Tower) Barn Cave');
  assert.equal(list(pin(putMap(s,'t',''),'t')),'Coast(Dock) Dungeons(Crypts(Cave)) Tower Barn');
  assert.equal(putMap(s,'c','gone').where.c,undefined);
});
test('searching shows matches with their folders, and all of a folder that matches',()=>{
  const s=made();
  assert.equal(list(s,'cav'),'Dungeons(Crypts(Cave))');assert.equal(list(s,'dungeon'),'Dungeons(Crypts(Cave) Tower)');assert.equal(list(s,'zzz'),'');
});
test('a folder cannot go inside itself, and removing one keeps what was in it',()=>{
  const s=made();
  assert.equal(putFolder(s,'d','x'),s);assert.equal(putFolder(s,'d','d'),s);
  assert.equal(list(putFolder(s,'x','')),'Coast(Dock) Crypts(Cave) Dungeons(Tower) Barn');
  assert.equal(list(dropFolder(s,'x')),'Coast(Dock) Dungeons(Cave Tower) Barn');
  assert.equal(list(dropFolder(s,'d')),'Coast(Dock) Crypts(Cave) Barn Tower');
  assert.equal(addFolder(change(s,'d',{closed:true}),folder('n','New','d')).folders[0].closed,false);
  const gone=forget(pin(s,'c'),'c');assert.deepEqual([gone.pins,gone.where.c],[[],undefined]);
});
test('groups from the first library become folders',()=>{
  const s=readShelf({pins:['t'],groups:{c:'Ruins',t:'Ruins',b:' Farm '}});
  assert.equal(list(s),'Farm(Barn) Ruins(Tower Cave) Dock');
  assert.deepEqual(readShelf(JSON.parse(JSON.stringify(s))),s);
});
test('a damaged setting still shows every map',()=>{
  for(const bad of [null,'x',[],{pins:'a',folders:7,where:3},{folders:[null,{id:1},{id:'q'}],where:{c:'q',b:4}}])assert.equal(list(readShelf(bad)),'Barn Cave Dock Tower');
  const loop=readShelf({folders:[folder('p','P','q'),folder('q','Q','p'),folder('r','R','r'),folder('s','S','nowhere')],where:{c:'p',b:'q',d:'r',t:'s'}});
  assert.equal(list(loop).replace(/[^A-Z][a-z]*\(|[()]/g,' ').match(/Barn|Cave|Dock|Tower/g).length,4);
});
