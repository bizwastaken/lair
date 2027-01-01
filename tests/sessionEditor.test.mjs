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
    'The essentials','What really happened before the party arrived.',...Array(3).fill('What does it look like? What can the party hear or smell?')
  ]);
  const legacy='> [!secret]- Background\n> %%? Older hint %%';
  assert.equal(noteCallouts(legacy,true)[0].body,legacy);
  assert.deepEqual(noteCallouts(legacy),[]);
});

test('Stock sessions keep the quest list and add encounters only on request',()=>{
  const blocks=t=>[...t.body.matchAll(/```[\s\S]*?```/g)].map(m=>sessionBlock(m[0]));
  assert.deepEqual(blocks(sessionLayouts[0]),['quests']);
  assert.deepEqual(blocks(sessionLayouts[1]),[]);
  assert.equal(noteCallouts(sessionLayouts[1].body,true).length,5);
  assert.equal(noteCallouts(sessionLayouts[1].body).length,0);
});

test('Encounter preview recognises names and counts, leaves unsupported or incomplete blocks alone',()=>{
  const body='```encounter\nname: Stable\ncreatures:\n  - 1: "Swarm of Insects"\n  - 2: [[Quasit]]\n```';
  assert.deepEqual(sessionBlock(body),{name:'Stable',creatures:[{count:1,name:'Swarm of Insects'},{count:2,name:'Quasit'}]});
  for(const invalid of [body.slice(0,-3),body.replace('- 2:', '- 0:'),body.replace('  - 2:', '  unknown:')])assert.equal(sessionBlock(invalid),undefined);
});

import {sceneBasics,insertSessionSection,routeTarget,sessionLayout,sessionSections,completedSession} from '../src/lib/editor/sessionLayout.ts';

test('session layouts keep the opening scene and all scene children navigable',()=>{
  const doc='## Intro\n\n## Scenes\n\n### Manor\n#### Routes\n\n### Stair\n\n## Log';
  const list=sessionSections(doc);
  assert.deepEqual(list.map(s=>s.title),['Intro','Manor','Stair','Log']);
  assert.equal(list[1].groupLabel,'Scenes');
  assert.equal(sessionLayout('fold'),'fold');
  assert.equal(sessionLayout('unknown'),'page');
  assert.ok(completedSession('Session','Played'));
});

test('route tables prefer an explicit next scene and reject ambiguous destinations',()=>{
  const titles=['Manor','Chimney Stair','Grumpit Peak'];
  assert.equal(routeTarget(['Take the Chimney Stair','Next: onto Grumpit Peak'],titles),1);
  assert.equal(routeTarget(['Next: Follow the lanterns to the peak.'],titles),2);
  assert.equal(routeTarget(['Take the Chimney Stair','Next: Grumpit Peak'],titles),2);
  assert.equal(routeTarget(['Next: to the peak.'],[...titles,'Second Peak']),-1);
  assert.equal(routeTarget(['Next: Manor'],[...titles,'Manor']),-1);
  assert.equal(routeTarget(['Unknown'],titles),-1);
});

test('new scenes use the stock description and two prompts without changing surrounding text',()=>{
  for(const template of sessionLayouts)assert.equal(template.body.split(sceneBasics).length,4);
  const source='## Scenes\n\n### Gate\nKeep this.\n\n## Log\nNotes';
  const edit=insertSessionSection(source,source.indexOf('### Gate'),'Inn',true);
  assert.equal(edit.body,source.replace('## Log','### Inn\n\n'+sceneBasics+'\n\n## Log'));
  assert.ok(edit.body.slice(edit.from,edit.from+edit.caret).endsWith('\n> '));
  assert.ok(!insertSessionSection(source,0,'Extra',false).body.includes(sceneBasics));
});
