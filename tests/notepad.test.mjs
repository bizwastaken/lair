import test from 'node:test';
import assert from 'node:assert/strict';
import {addLine,defaultLayout,putSection,readLayout,removeSection,renameSection,resizeSection,section,spareSections} from '../src/lib/notepad.ts';
const ids=l=>l.items.map(p=>p.id);

test('A fresh pad is quick rolls above a page, and keeps showing what it already holds',()=>{
  assert.deepEqual(ids(readLayout(undefined)),['rolls','main']);
  assert.deepEqual(ids(readLayout({items:[{id:'main'}]})),['rolls','main']);
  assert.deepEqual(ids(defaultLayout({tasks:[{text:'x'}],time:'Dawn',texts:{'text:a':'The key','text:b':' '}})),['rolls','main','todo','time','text:a']);
});
test('A saved layout drops unknown and repeated sections',()=>{
  const l=readLayout({items:[{id:'rolls',w:2},{id:'todo',w:2},{id:'todo'},{id:'gone'},null,{id:'text:'},{id:'text:a',w:9}],names:{todo:'Jobs',gone:'x',time:' '}});
  assert.deepEqual(l,{items:[{id:'rolls'},{id:'todo',w:2},{id:'text:a'}],names:{todo:'Jobs'}});
  assert.deepEqual(ids(readLayout({items:[]})),['rolls']);
});
test('Quick rolls stay first, full width and cannot be removed',()=>{
  const l=readLayout({items:[{id:'main'},{id:'rolls',w:2},{id:'time'}]});
  assert.deepEqual(ids(l),['rolls','main','time']);
  assert.equal(removeSection(l,'rolls'),l);
  assert.equal(putSection(l,'rolls'),l);
  assert.deepEqual(ids(putSection(l,'time','rolls')),['rolls','time','main']);
});
test('Sections move, resize, rename and come off without losing any other',()=>{
  let l=readLayout({items:[{id:'main'},{id:'todo',w:2},{id:'time'},{id:'goals'},{id:'events',w:2}]});
  l=putSection(l,'events','main');
  assert.deepEqual(ids(l),['rolls','events','main','todo','time','goals']);
  assert.deepEqual(l.items[1],{id:'events',w:2});
  assert.equal(putSection(l,'main','main'),l);
  assert.equal(resizeSection(l,'rolls'),l);
  l=resizeSection(resizeSection(l,'main'),'todo');
  assert.deepEqual([l.items[2],l.items[3]],[{id:'main',w:2},{id:'todo'}]);
  l=renameSection(l,'todo',' Jobs ');assert.equal(l.names.todo,'Jobs');
  l=removeSection(l,'todo');assert.equal(ids(l).length,5);
  assert.equal(spareSections(l).find(s=>s.id==='todo').name,'Jobs');
  assert.equal(renameSection(l,'todo','').names.todo,undefined);
});
test('Extra writing taken off the page is offered again while it holds text',()=>{
  const l=renameSection(defaultLayout(),'text:a','Clues');
  const spare=spareSections(l,{'text:a':'The key','text:b':' '});
  assert.deepEqual(spare.filter(s=>s.id.startsWith('text:')).map(s=>s.name),['Clues']);
  assert.equal(section('text:a').name,'Extra writing');
});
test('A roll is added as its own paragraph',()=>{
  assert.equal(addLine('','NPC names: Arlo'),'NPC names: Arlo');
  assert.equal(addLine('- [ ] one\n','a'),'- [ ] one\n\na');
});
