import test from 'node:test';
import assert from 'node:assert/strict';
import {collectThreads,noteThreads,planLine,highlights} from '../src/lib/threads.ts';
import {DEFAULT_CALENDAR,parseDate} from '../src/lib/calendar.ts';

test('Promises and loose ends can be captured inline or in a section',()=>{
  assert.deepEqual(noteThreads([
    '## Promises','- Return the compass','### To the guild','1. [ ] Deliver the ledger',
    '## Loose ends','- The second key','## Recap','* Ordinary text',
    'Promise: Write home','- #thread The other ferry','The missing seal #promise'
  ].join('\n')).map(t=>[t.kind,t.text]),[
    ['Promise','Return the compass'],['Promise','Deliver the ledger'],['Loose end','The second key'],
    ['Promise','Write home'],['Loose end','The other ferry'],['Promise','The missing seal']
  ]);
});

test('Examples, checked items, comments, blank prompts and cancelled work stay out',()=>{
  const md=['%%? #thread Write here %%','~~~md','- [ ] Code','~~~','```','- #promise Example','```',
    '- [x] Completed #thread','- [X] #promise Finished','- [-] Cancelled #thread','- [ ]   ',
    '## Loose ends','- ~~Resolved~~','## Next','- [ ] Keep [[The letter]]'].join('\r\n');
  assert.deepEqual(noteThreads(md),[{kind:'Task',text:'Keep [[The letter]]'}]);
});

function collect(notes,party,day='1492-01-30'){
  const pages=new Map(notes.map(p=>[p.id,{title:p.id,updated:0,subtype:'',...p}]));
  const data=notes.map(p=>[p.id,p.status??'',p.body??'']);
  return collectThreads(data,pages,new Map([['quest','custom']]),new Set(['A']),party,DEFAULT_CALENDAR,parseDate(day));
}
test('Open quests include unclassified and paused quests without stale tasks from closed quests',()=>{
  const result=collect(['','On hold','Failed',' Done ','completed'].map((status,i)=>({id:String(i),type_id:'custom',status,body:'- [ ] Task'})));
  assert.deepEqual(result.map(t=>t.kind),['Quest','Task','Quest','Task']);
  assert.equal(planLine(result[0]),'- [[0]]');
  assert.equal(planLine(result[1]),'- Task — [[0]]');
});
test('Current and future events follow the campaign calendar across Midwinter',()=>{
  const notes=[['Tomorrow','1492-01-31'],['Ended','1492-01-25'],['Invalid','1492-01-32'],['Later','1492-02-01'],['Ongoing','1492-01-14','1492-02-01']];
  const rows=collect(notes.map(([id,date,end])=>({id,date,end,type_id:'event'})));
  assert.deepEqual(rows.map(t=>[t.text,t.days]),[['Ongoing',0],['Tomorrow',1],['Later',2]]);
});
test('Only current party members and unresolved goals contribute, without duplicate personal quests',()=>{
  const party={objectives:{A:[{name:'Old',done:true},{name:'Keep',done:false},{name:'Link',note:'Q',done:false}],B:[{name:'Other',done:false}]}};
  const result=collect([{id:'A'},{id:'B'},{id:'Q',type_id:'custom'}],party);
  assert.deepEqual(result.map(t=>t.text),['Keep','Q']);
});
test('Identical task text from separate sources remains distinct and keys survive a note rename',()=>{
  const body='- [ ] Return\n- [ ] Return';
  const threads=collect([{id:'A',body},{id:'B',body}]);
  assert.equal(threads.length,2);
  assert.notEqual(threads[0].key,threads[1].key);
  assert.equal(threads[0].key,collect([{id:'A',title:'New',body}])[0].key);
});
test('Highlights bound the preview and vary the kinds shown on busy campaigns',()=>{
  const events=Array.from({length:140},(_,i)=>({id:'E'+i,date:'1492-02-01',type_id:'event'}));
  const rows=highlights(collect([...events,{id:'Q',type_id:'custom',body:'- [ ] Prepare\n- #thread Bell'}]));
  assert.deepEqual(rows.map(t=>t.kind),['Event','Quest','Task','Loose end']);
});
