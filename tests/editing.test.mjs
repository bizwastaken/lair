import test from 'node:test';
import assert from 'node:assert/strict';
import {Text} from '@codemirror/state';
import {format} from '../src/lib/editor/format.ts';
import {destinations} from '../src/lib/editor/find.ts';
import {headings} from '../src/lib/editor/sections.ts';

import {calloutBlocks,noteCallouts,calloutPaste} from '../src/lib/callouts.ts';

function paste(source,from,to,input){
  return source.slice(0,from)+calloutPaste(source,{from,to},input)+source.slice(to);
}

test('paragraphs and lists pasted over part of a secret stay inside it',()=>{
  const source='Before\n\n> [!secret] Motive\n> A red\n> \n> door opens.\n> [!note] Next\n> Safe.';
  const result=paste(source,source.indexOf('red'),source.indexOf(' opens'),'gate\r\n\r\nClues\r\n- Salt\r\n- Moss');
  assert.equal(result,'Before\n\n> [!secret] Motive\n> A gate\n> \n> Clues\n> - Salt\n> - Moss opens.\n> [!note] Next\n> Safe.');
  assert.deepEqual(noteCallouts(result).map(c=>c.kind),['secret','note']);
});

test('paste fills empty callouts, including old prompts and bare headers',()=>{
  const header='> [!read-aloud] Arrival';
  for(const suffix of ['','\n> ','\n> %%? Describe it. %%']){
    const note=header+suffix;
    assert.equal(paste(note,header.length+(suffix?3:0),note.length,'Fog.\n\nSilence.'),header+'\n> Fog.\n> \n> Silence.');
  }
});

test('a copied callout body reuses quote prefixes and pasted markers stay inside secrets',()=>{
  const note='> [!secret] Notes\n> ';
  const add=input=>paste(note,note.length,note.length,input);
  for(const body of ['> A\n>\n> B','A\n> \n> B','A\n\nB'])assert.equal(add(body),note+'A\n> \n> B');
  for(const body of ['[!note] A\nB','A\n\n[!note] B','> [!note] Title\n> Body','A\n[!unfinished']){
    const result=add(body);
    assert.deepEqual(noteCallouts(result).map(c=>c.body),[result]);
  }
});

test('paste outside the body, across the boundary or over the whole callout stays literal',()=>{
  const source='> [!secret] Title\n> Content';
  const input='One\n\nTwo';
  for(const [note,from,to] of [
    [source,0,source.length],[source,13,13],[source+'\nAfter',21,source.length+2],
    ['> Regular quote',5,5],['~~~\n'+source+'\n~~~',25,25],['Plain note',1,4]
  ])assert.equal(calloutPaste(note,{from,to},input),input);
});

test('optional prep callouts start at the first field and preserve selected text',()=>{
  for(const label of ['Scene','Puzzle','Treasure','Encounter']){
    const block=calloutBlocks.find(b=>b.label===label);
    const action={callout:block.text};
    const empty=format(Text.of(['']),{from:0,to:0},action);
    assert.equal(empty.anchor,block.cursor);
    assert.equal(empty.insert.slice(empty.anchor-4,empty.anchor),':** ');
    const filled=format(Text.of(['Key','Lock']),{from:0,to:8},action);
    assert.ok(filled.insert.includes(':** Key\n> Lock\n> - **'));
    assert.equal(noteCallouts(filled.insert).length,1);
  }
});

function edit(text,action,from=0,to=text.length){
  const doc=Text.of(text.split('\n'));
  const e=format(doc,{from,to},action);
  if(!e)return;
  const body=text.slice(0,e.from)+e.insert+text.slice(e.to);
  assert(e.anchor>=0&&e.head<=body.length);
  return {body,from:e.anchor,to:e.head};
}

test('highlighting a phrase in a callout preserves the marker, wording and surrounding spaces',()=>{
  const text='> A blue key is missing.';
  const gold=edit(text,'highlight',3,13);
  assert.equal(gold.body,'> A ==blue key== is missing.');
  const rose=edit(gold.body,{highlight:'rose'},gold.from,gold.to);
  assert.equal(rose.body,'> A ==rose: blue key== is missing.');
  assert.equal(rose.body.slice(rose.from,rose.to),'blue key');
  assert.equal(edit(rose.body,'highlight',rose.from,rose.from+4).body,text);
  assert.equal(edit(rose.body,{highlight:'rose'},rose.from,rose.to).body,text);
});

test('highlights preserve complete links and never wrap callout titles or break up existing markers',()=>{
  assert.equal(edit('> - [ ] Bell','highlight').body,'> - [ ] ==Bell==');
  assert.equal(edit('## The crossing','highlight').body,'## ==The crossing==');
  assert.equal(edit('[[The Inn]]',{highlight:'teal'}).body,'==teal: [[The Inn]]==');
  assert.equal(edit('[[The Inn]]','highlight',2,5),undefined);
  assert.equal(edit('> [!secret] Key','highlight',12,15),undefined);
  assert.equal(edit('==gold== coins','highlight',3,12),undefined);
  assert.equal(edit('A\nB','highlight'),undefined);
  assert.equal(edit('word','highlight',1,1),undefined);
});

test('inline toggles preserve spacing, emphasis and selection',()=>{
  const b=edit(' a word  ','bold');
  assert.equal(b.body,' **a word**  ');
  const i=edit(b.body,'italic',b.from,b.to);
  assert.equal(i.body,' ***a word***  ');
  assert.deepEqual(edit(i.body,'italic',i.from,i.to),b);
  assert.equal(edit(b.body,'bold',b.from,b.to).body,' a word  ');
  assert.equal(edit('two\nlines','italic'),undefined);
  assert.equal(edit('**word**','bold').body,'word');
});

test('link picker keeps the original words and rejects invalid targets and nested links',()=>{
  assert.equal(edit('the inn',{target:'Inn'}).body,'[[Inn|the inn]]');
  assert.equal(edit('Inn',{target:'Inn'}).body,'[[Inn]]');
  assert.equal(edit('the inn',{target:'bad]]'}),undefined);
  assert.equal(edit('[[Inn|the inn]]','link').body,'the inn');
  assert.equal(edit('[[Inn|the inn]]','link',6,13),undefined);
});

test('line commands exclude a trailing line start and retain checked tasks',()=>{
  assert.equal(edit('## Name','heading').body,'Name');
  assert.equal(edit('### Name','heading').body,'## Name');
  assert.equal(edit('First\n- [x] Next\nEnd','task',0,17).body,'- [ ] First\n- [x] Next\nEnd');
  assert.equal(edit('  - [ ] First\n- [x] Next','task').body,'  First\nNext');
});

test('secrets quote whole lines including blank lines and isolate adjacent quotes',()=>{
  const secret={callout:'> [!secret] Secret\n> '};
  assert.equal(edit('A\n\nB\n> C',secret,0,4).body,'> [!secret] Secret\n> A\n> \n> B\n\n> C');
  assert.equal(edit('X',secret).body,'> [!secret] Secret\n> X\n');
  assert.equal(edit('> [!secret] Secret','bold'),undefined);
  assert.equal(edit('> [!secret] Secret\n> Hidden',secret),undefined);
  assert.equal(edit('[!note] example',secret),undefined);
});

test('find uses literal text, preserves offsets and distinguishes repeated section titles',()=>{
  const body='## One\n%%? [a] %%\n\n## One\nLook for [A].\n> [!clue] Title\n> [a]';
  const outline=headings(body);
  assert.deepEqual(destinations(body,outline,'').map(r=>r.start),[0,body.lastIndexOf('##')]);
  const hits=destinations(body,outline,'[a]');
  assert.deepEqual(hits.map(r=>r.start),[body.indexOf('[A]'),body.lastIndexOf('[a]')]);
  assert.equal(hits[0].context,'One');
  assert.equal(destinations(body,outline,'[*').length,0);
});
