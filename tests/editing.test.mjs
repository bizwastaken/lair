import test from 'node:test';
import assert from 'node:assert/strict';
import {Text} from '@codemirror/state';
import {format} from '../src/lib/editor/format.ts';
import {destinations} from '../src/lib/editor/find.ts';
import {headings} from '../src/lib/editor/sections.ts';

import {calloutBlocks,noteCallouts} from '../src/lib/callouts.ts';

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
