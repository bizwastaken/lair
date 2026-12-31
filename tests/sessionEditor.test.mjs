import test from 'node:test';
import assert from 'node:assert/strict';
import {Text} from '@codemirror/state';
import {sessionLayouts} from '../src/lib/templates.ts';
import {sessionBlock} from '../src/lib/editor/sessionBlock.ts';
import {addReviewMembers,reviewEntries,initials} from '../src/lib/editor/partyReview.ts';
import {headings} from '../src/lib/editor/sections.ts';
import {noteCallouts,calloutHint} from '../src/lib/callouts.ts';

function review(body){
  const doc=Text.of(body.split('\n'));
  const h=headings(body).find(h=>h.text==='Party Review');
  const entries=reviewEntries(doc,h);
  return {entries,add:(...names)=>addReviewMembers(doc,h,entries,names)};
}

test('Party Review replaces just the blank row, preserving headings and links',()=>{
  const body=sessionLayouts[0].body;
  const {from,to,insert,anchor}=review(body).add('Aria','Brook','aria');
  const updated=body.slice(0,from)+insert+body.slice(to);
  assert.equal(updated,body.replace('- [[]] – ','- [[Aria]] – \n- [[Brook]] – '));
  assert.equal(updated[anchor],'\n');
  assert.equal(review(updated).add('Brook','Aria'),undefined);
  assert.equal(initials('Aria of the Vale'),'AV');
});

test('Party Review keeps multi-line character notes and does not treat mentions as new members',()=>{
  const body='## Party Review\n- [[Aria|Ari]]\n  Will want: Find [[Brook]]\n\n## Scenes\n- [[Robin]]';
  const {entries,add}=review(body);
  assert.equal(entries.length,1);
  assert.equal(entries[0].label,'Ari');
  assert.equal(entries[0].details[0].label,10);
  const {from,to,insert}=add('Aria','Brook');
  assert.equal(body.slice(0,from)+insert+body.slice(to),body.replace('\n\n## Scenes','\n- [[Brook]] – \n\n## Scenes'));
});

test('Session callouts display prompts without writing them into the note',()=>{
  const stock=sessionLayouts[1].body;
  assert.doesNotMatch(stock,/^> %%\?/m);
  assert.deepEqual(noteCallouts(stock,true).map(c=>calloutHint(c.kind,c.body)),[
    'The essentials','What really happened before the party arrived.','Two or three sentences.'
  ]);
  const legacy='> [!secret]- Background\n> %%? Older hint %%';
  assert.equal(noteCallouts(legacy,true)[0].body,legacy);
  assert.deepEqual(noteCallouts(legacy),[]);
});

test('Stock blocks have a quest list and two editable encounters',()=>{
  const blocks=t=>[...t.body.matchAll(/```[\s\S]*?```/g)].map(m=>sessionBlock(m[0]));
  assert.deepEqual(blocks(sessionLayouts[0]),['quests']);
  assert.deepEqual(blocks(sessionLayouts[1]).map(b=>b.name),['Scene 1','Final fight']);
  assert.equal(noteCallouts(sessionLayouts[1].body,true).length,3);
  assert.equal(noteCallouts(sessionLayouts[1].body).length,0);
});

test('Encounter preview recognises names and counts, leaves unsupported or incomplete blocks alone',()=>{
  const body='```encounter\nname: Stable\ncreatures:\n  - 1: "Swarm of Insects"\n  - 2: [[Quasit]]\n```';
  assert.deepEqual(sessionBlock(body),{name:'Stable',creatures:[{count:1,name:'Swarm of Insects'},{count:2,name:'Quasit'}]});
  for(const invalid of [body.slice(0,-3),body.replace('- 2:', '- 0:'),body.replace('  - 2:', '  unknown:')])assert.equal(sessionBlock(invalid),undefined);
});
