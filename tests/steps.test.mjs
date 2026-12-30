import test from 'node:test';
import assert from 'node:assert/strict';
import {addSteps,playerPage,readReward,readSteps,setReward,setSteps,tick} from '../src/lib/steps.ts';
import {collectThreads,noteKey} from '../src/lib/threads.ts';
import {buildTopics,moveToNote,setDetails,startThread} from '../src/lib/threadLog.ts';
import {questsToThreads,cardTypeIds,STARTER_TYPES} from '../src/lib/seed.ts';
import {DEFAULT_CALENDAR,parseDate} from '../src/lib/calendar.ts';

const body=['## Goal','','Find the [[Bell]].','','## Objectives','','- [x] Ask around — [[Session 5]]','  - Three boats gone.','  - All at night.',
  '- [ ] Borrow a boat','- [ ] Dive','','## Reward','%%? What do they get? %%','','400 gp','','### Outcome','Later','','> [!secret]','> - [ ] She rang it'].join('\n');
const rows=md=>readSteps(md).map((s,at)=>({at,text:s.raw}));

test('steps come from the note, older Objectives lists included',()=>{
  assert.deepEqual(readSteps(body).map(o=>[o.text,o.done,o.note]),[['Ask around',true,'Three boats gone.\nAll at night.'],['Borrow a boat',false,''],['Dive',false,'']]);
  assert.deepEqual(readSteps('## Prep\n- [ ] B\n## Steps\n- [ ] A').map(o=>o.text),['A']);
  assert.deepEqual(readSteps('%%? - [ ] Prompt\n- [ ] Two %%\n```\n- [ ] Code\n```\n> - [ ] Hidden\n- [-] Dropped\n1. [ ] Real').map(o=>o.text),['Real']);
});
test('ticking and unticking puts the note back exactly, unless it changed meanwhile',()=>{
  for(const md of [body,body.replaceAll('\n','\r\n')]){
    const done=tick(md,readSteps(md),1);
    assert.match(done,/^- \[x\] Borrow a boat\r?$/m);
    assert.equal(tick(done,readSteps(done),1),md);
    assert.equal(tick(done,readSteps(md),2),undefined);
  }
});
test('steps can be reworded, removed and added without touching the rest',()=>{
  assert.equal(setSteps(body,readSteps(body),rows(body)),body);
  const [a,b]=rows(body);
  const out=setSteps(body,readSteps(body),[a,{...b,text:'Steal a boat'},{text:'Swim'}]);
  assert.equal(out,body.replace('Borrow','Steal').replace('Dive','Swim'));
  assert.equal(setSteps(body,readSteps(body),rows(body).slice(1)),body.replace(/- \[x\].*\n.*\n.*\n/,''));
  assert.equal(addSteps('',['A']),'## Steps\n\n- [ ] A');
});
test('the reward is read and written under its heading only',()=>{
  assert.equal(readReward(body),'400 gp');
  assert.equal(setReward(body,'400 gp'),body);
  const out=setReward(body,'A boat');
  assert.equal(readReward(out),'A boat');
  for(const kept of ['%%? What do they get? %%','### Outcome\nLater','She rang it'])assert.ok(out.includes(kept));
  assert.equal(readReward(setReward('Text','Gold')),'Gold');
});
test('players see the current step and what is done, never what is to come',()=>{
  const page=playerPage(readSteps(body));
  assert.ok(page.includes('Borrow a boat')&&page.includes('Three boats gone'));
  assert.ok(!page.includes('Dive')&&!page.includes('She rang it'));
});
const collect=(id,extra=[])=>{
  const note={id,type_id:'quest',title:'Bell',subtype:'',updated:1};
  return [collectThreads([[id,'Active',body,...extra]],new Map([[id,note]]),new Map(),new Set(),undefined,DEFAULT_CALENDAR,parseDate('1492-01-01')),new Map([[id,note]])];
};
test('an old quest is one thread, keeps its key, and its steps are not listed as tasks',()=>{
  const [threads]=collect('Q',[true,'[[Mira]]']);
  assert.deepEqual(threads.map(t=>[t.kind,t.text,t.own?.known]),[['Thread','Bell',true],['Task','She rang it',undefined]]);
  assert.equal(threads[0].key,'["Q","Quest",""]');
});
test('a quick thread holds details, drops empty ones, and can move to a note with its replies',()=>{
  let logs=startThread({},'Bell','1',5);
  logs=setDetails(logs,'own:1',{giver:'[[Mira]]',reward:'Gold',known:true,steps:[{text:'A',done:false}]});
  assert.equal(buildTopics([],logs,new Map(),true)[0].known,true);
  logs['own:1'].posts=[{id:'p',at:9,day:'1492-01-01',text:'Hi'}];
  const [threads,pages]=collect('N');
  const topic=buildTopics(threads,moveToNote(logs,'own:1','N'),pages,true).find(t=>t.key===noteKey('N'));
  assert.deepEqual([topic.posts.length,topic.own,topic.gone],[1,false,false]);
  logs=setDetails(logs,'own:1',{giver:'',reward:'',known:false,steps:[]});
  assert.deepEqual(Object.keys(logs['own:1']).sort(),['at','kind','posts','title']);
});
test('replies to a quest from before are still a readable thread',()=>{
  const logs={'["Z","Quest",""]':{title:'Old',kind:'Quest',at:1,posts:[{id:'p',at:2,day:'',text:'x'}]}};
  const [t]=buildTopics([],logs,new Map(),true);
  assert.deepEqual([t.kind,t.own,t.gone],['Thread',false,true]);
});
test('an older campaign gets the new names once, and keeps its own',()=>{
  const old=STARTER_TYPES.map(t=>t.id==='quest'?{...t,name:'Quest',plural:'Quests',icon:'scroll-text',fields:t.fields.filter(f=>f.key!=='known')}:
    t.id==='session'?{...t,fields:t.fields.map(f=>f.key==='quests'?{...f,label:'Quests'}:f)}:t.id==='event'?{...t,subtypes:['Quest','Battle']}:t);
  const next=questsToThreads(old,['Battle']);
  assert.deepEqual(next.map(t=>t.id).sort(),['event','quest','session']);
  const quest=next.find(t=>t.id==='quest');
  assert.deepEqual([quest.name,quest.plural,quest.fields.at(-1).key],['Thread','Threads','known']);
  assert.deepEqual(next.find(t=>t.id==='event').subtypes,['Milestone','Battle']);
  assert.equal(next.find(t=>t.id==='session').fields.find(f=>f.label==='Threads').key,'quests');
  assert.deepEqual(questsToThreads(old.map(t=>next.find(n=>n.id===t.id)??t),[]),[]);
  assert.ok(!questsToThreads(old,['Quest']).some(t=>t.id==='event'));
  const own=questsToThreads(old.map(t=>t.id==='quest'?{...t,name:'Mission',plural:'Missions',icon:'flag'}:t),[]).find(t=>t.id==='quest');
  assert.deepEqual([own.name,own.plural,own.icon],['Mission','Missions','flag']);
  assert.equal(cardTypeIds([{...old[3],id:'x9',name:'Quest'}]).get('quest'),'x9');
});
