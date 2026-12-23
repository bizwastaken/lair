import test from 'node:test';
import assert from 'node:assert/strict';
import {addObjectives,addSecret,finish,groupQuests,playerPage,readJournal,readQuest,reopen,tell,which} from '../src/lib/quests.ts';

const body=['## Goal','','Find the [[Bell]].','','## Objectives','','- [x] Ask around — [[Session 5]]','  - Three boats gone.','  - All at night.',
  '- [ ] Borrow a boat','- [ ] Dive','','## Leads','','- The chart','- ','','## Reward','400 gp','','> [!secret]','> - [ ] She rang it'].join('\n');
const pick=(md,i)=>{const list=readQuest(md).objectives;return which(list,list[i])};

test('a quest note reads as a journal',()=>{
  const q=readQuest(body);
  assert.deepEqual(q.objectives.map(o=>[o.text,o.done,o.session,o.note]),[
    ['Ask around',true,'Session 5','Three boats gone.\nAll at night.'],['Borrow a boat',false,'',''],['Dive',false,'','']]);
  assert.equal(q.goal,'Find the [[Bell]].');
  assert.equal(q.reward,'400 gp');
  assert.deepEqual(q.leads,['The chart']);
});
test('comments, code, secrets and cancelled lines are not objectives',()=>{
  const md='%%? - [ ] Prompt\n- [ ] Two %%\n```\n- [ ] Code\n```\n> - [ ] Hidden\n- [-] Dropped\n- [ ] \n1. [ ] Real';
  assert.deepEqual(readQuest(md).objectives.map(o=>o.text),['Real']);
});
test('older notes use a checklist wherever it is, until they have an Objectives heading',()=>{
  assert.deepEqual(readQuest('## Next\n- [ ] A\n## Prep\n- [ ] B').objectives.map(o=>o.text),['A','B']);
  assert.deepEqual(readQuest('## Prep\n- [ ] B\n## Objectives\n- [ ] A').objectives.map(o=>o.text),['A']);
});
test('ticking and unticking puts the note back exactly',()=>{
  const done=finish(body,pick(body,1),'Session 7');
  assert.match(done,/^- \[x\] Borrow a boat — \[\[Session 7\]\]$/m);
  assert.equal(reopen(done,pick(done,1),'Session 7'),body);
});
test('a link the DM wrote stays when an objective is reopened',()=>{
  const md='- [x] Visit — [[Saltmere]]';
  assert.equal(readQuest(md,()=>false).objectives[0].text,'Visit — [[Saltmere]]');
  assert.equal(reopen(md,pick(md,0)),'- [ ] Visit — [[Saltmere]]');
});
test('what happened replaces only its own lines, and can be cleared',()=>{
  const told=tell(body,pick(body,0),'One line\n\nAnother');
  assert.equal(readQuest(told).objectives[0].note,'One line\nAnother');
  assert.equal(told.split('\n').length,body.split('\n').length);
  assert.equal(readQuest(tell(told,pick(told,0),'')).objectives[0].note,'');
  assert.equal(tell(told,pick(told,0),'').replace('Ask around — [[Session 5]]','X').includes('- [ ] Borrow a boat'),true);
});
test('the same words twice are told apart, and a line that has gone changes nothing',()=>{
  const md='- [ ] Wait\n- [ ] Wait';
  assert.equal(finish(md,pick(md,1)),'- [ ] Wait\n- [x] Wait');
  assert.equal(finish('- [ ] Other',pick(md,0)),undefined);
});
test('Windows line endings survive an edit',()=>{
  const md=body.replaceAll('\n','\r\n'),out=finish(md,pick(md,1));
  assert.equal(out.replaceAll('\r\n','').includes('\n'),false);
  assert.equal(out.replaceAll('\r\n','\n'),finish(body,pick(body,1)));
});
test('new objectives follow the last one, or start a heading after the goal',()=>{
  assert.deepEqual(readQuest(addObjectives(body,['Surface'])).objectives.map(o=>o.text),['Ask around','Borrow a boat','Dive','Surface']);
  assert.equal(addObjectives('## Goal\n\nWin\n\n## Leads\n\n- A\n',['B']),'## Goal\n\nWin\n\n## Objectives\n\n- [ ] B\n\n## Leads\n\n- A\n');
  assert.equal(addObjectives('',['B']),'## Objectives\n\n- [ ] B');
  assert.equal(readQuest(addObjectives('## Objectives\n%%? What first? %%\n',['B'])).objectives[0].text,'B');
  assert.equal(addObjectives(body,['  ']),body);
});
test('players see the current objective and the story, never what is to come or private',()=>{
  const page=playerPage(readQuest(addSecret(body,'Odile did it')));
  assert.match(page,/Borrow a boat/);
  assert.match(page,/Three boats gone/);
  for(const hidden of ['Dive','Odile','rang','Leads','chart','Session 5'])assert.ok(!page.includes(hidden),hidden);
  assert.ok(!playerPage(readQuest(body),true).includes('Borrow a boat'));
});
test('quests group with their children, finished ones last, even in a loop',()=>{
  const row=(id,subtype,status='',parent_id=null)=>({page:{id,title:id,subtype,parent_id},status,place:'',giver:'',next:''});
  const rows=[row('Z','Side','Done'),row('B','Side'),row('A','Main'),row('A2','Main','Active','A'),row('L1','Main','','L2'),row('L2','Main','','L1'),row('N','')];
  const groups=groupQuests(rows,'kind',['Main','Side']);
  assert.deepEqual(groups.map(g=>g.label),['Main quests','Side quests','Other quests','Finished']);
  assert.deepEqual(groups[0].rows.map(r=>[r.row.page.id,r.depth]),[['A',0],['A2',1],['L1',0],['L2',1]]);
  assert.deepEqual(groupQuests(rows,'status').map(g=>g.label),['Active','No status','Done']);
});
test('saved settings ignore anything unknown',()=>{
  assert.deepEqual(readJournal({by:'moon',hide:['reward','x'],hideDone:'yes'}),{by:'kind',hide:['reward'],hideDone:false});
  assert.deepEqual(readJournal(undefined),{by:'kind',hide:[],hideDone:false});
});
