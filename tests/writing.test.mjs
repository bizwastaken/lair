import test from 'node:test';
import assert from 'node:assert/strict';
import { headings, reorder, readingText } from '../src/lib/editor/sections.ts';

function move(doc,i,j){
  const list=headings(doc);
  const change=reorder(doc,list[i],list[j]);
  assert.ok(change);
  assert.equal(change.insert.slice(change.anchor-change.from).split('\n')[0].trim(),doc.slice(list[i].start,list[i].body).trim());
  return doc.slice(0,change.from)+change.insert+doc.slice(change.to);
}
test('A section includes nested headings, prompts and code samples, leaving opening prose in place',()=>{
  const intro='Loose ends\n\n';
  const body='## Quay\n%%? Who is there? %%\n\n### The watch\n~~~\n## example\n~~~\n> ### Quote';
  const doc=intro+body+'\n\n## Market\nCrowds';
  assert.deepEqual(headings(doc).map(h=>h.text),['Quay','The watch','Market']);
  const next=move(doc,0,2);
  assert.equal(next,intro+'## Market\nCrowds\n\n'+body);
  assert.equal(move(next,1,0),doc);
});
test('Equal titles and a trailing newline preserve section identity',()=>{
  const doc='## Gate\nOne\n\n## Gate\nTwo\n\n## Gate\nThree\n';
  const next=move(doc,2,0);
  assert.equal(next,'## Gate\nThree\n\n## Gate\nOne\n\n## Gate\nTwo\n');
  assert.equal(move(next,0,2),doc);
});
test('Sections cannot be dropped into another parent, themselves or a descendant',()=>{
  const doc='## A\n### X\n\n## B\n### Y\n';
  const [a,x,,y]=headings(doc);
  assert.equal(reorder(doc,x,y),undefined);
  assert.equal(reorder(doc,a,x),undefined);
  assert.equal(reorder(doc,x,x),undefined);
});

test('Reading skips unwritten prompts and preserves the surrounding chapter',()=>{
  const draft='## Arrival\r\n%%? Where? %%\r\n\r\n## Goal\r\n%%? Why? %%\r\nFind a key.\r\n## Aftermath';
  assert.equal(readingText(draft),draft.slice(draft.indexOf('## Goal')));
  assert.equal(readingText('## Goal\n%%? Why? %%'),'');
});
test('Prompts in code and sections with secrets, comments or children do not erase content',()=>{
  const text='~~~\n## Sample\n%%? Who? %%\n~~~\n## Goal\n%%? Why? %%\n### First\n%%? What? %%\n> [!secret] Clue\n> A key\n%% notes %%';
  assert.equal(readingText(text),text);
});
