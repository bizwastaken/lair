import test from 'node:test';
import assert from 'node:assert/strict';
import {groupText,setGroup,sceneTabs,sceneText,setSceneText,addScene,placeOf} from '../src/lib/sessionTabs.ts';
import {removeScene,renameScene,moveStep} from '../src/lib/oneShot.ts';
import {SESSION_BODY} from '../src/lib/seed.ts';

const note=`Intro words

## Strong Start
Boat sinks.

## Scenes

### The dock
Fog.

#### Ways through
Talk.

### Scene 2: The mill
Dust.

## Secrets and Clues
- [ ] The key

## Odd heading
Mine.

## Log
They won.

## Gained
Gold.
`;
const groups=['plan','clues','people','log'];
test('every word is on exactly one tab',()=>{
  const all=[...groups.map(g=>groupText(note,g)),...sceneTabs(note).map(s=>s.name+'\n'+sceneText(note,s.at))].join('\n');
  for(const w of ['Intro words','Boat sinks.','Fog.','Talk.','Dust.','The key','Mine.','They won.','Gold.'])assert.equal(all.split(w).length,2,w);
  assert.deepEqual(sceneTabs(note).map(s=>s.name),['The dock','The mill']);
  assert.match(sceneText(note,0),/^## Ways through/m);
});
test('writing back what is shown changes nothing',()=>{
  for(const body of [note,SESSION_BODY,'Just text\n','# Big\n\ntext\n\n## Log\nx\n'])for(const g of groups){
    const once=setGroup(body,g,groupText(body,g));
    assert.equal(once.replace(/\s+/g,'\n').trim(),body.replace(/\s+/g,'\n').trim(),g);
    assert.equal(setGroup(once,g,groupText(once,g)),once);
  }
  for(const s of [0,1])assert.equal(setSceneText(note,s,sceneText(note,s)).replace(/\s+/g,' '),note.replace(/\s+/g,' '));
});
test('typing in one tab leaves the others alone, letter by letter',()=>{
  for(const g of groups){
    const typed=groupText(note,g)+'\n\n## Log\nabc\n\n## Scenes\n\n### Trap\n\n## Clues\nz\n```\nopen';
    let body=note;
    for(let i=0;i<=typed.length;i++)body=setGroup(body,g,typed.slice(0,i));
    for(const o of groups)if(o!==g)assert.equal(groupText(body,o),groupText(note,o),g+' '+o);
    assert.deepEqual(sceneTabs(body).map(s=>sceneText(body,s.at)),[0,1].map(i=>sceneText(note,i)));
    for(const w of ['abc','### Trap','open'])assert.equal(groupText(body,g).split(w).length,2,g+' '+w);
  }
});
test('clearing a tab and writing again works',()=>{
  for(const g of groups){
    const gone=setGroup(note,g,''),back=setGroup(gone,g,'New words');
    assert.equal(groupText(gone,g),'');
    assert.match(groupText(back,g),/New words/);
    assert.equal(sceneTabs(back).length,2);
  }
  assert.equal(groupText(setGroup('','plan','a'),'plan'),'a');
  assert.equal(groupText(setGroup('','log','a'),'log'),'## Log\na');
});
test('words above the scenes are on the plan',()=>{
  const body='## Scenes\n\nThree ways in.\n\n### Dock\nFog.\n';
  assert.match(groupText(body,'plan'),/Three ways in/);
  const next=setGroup(body,'plan','## Scenes\n\nFour ways in.\n\n### Not a tab');
  assert.deepEqual(sceneTabs(next).map(s=>s.name),['Dock']);
  assert.match(groupText(next,'plan'),/Four ways in[\s\S]*Not a tab/);
  assert.equal(sceneText(setGroup(body,'plan',''),0),'Fog.');
});
test('scenes are added, renamed, moved and removed inside the note',()=>{
  let {body,at}=addScene(SESSION_BODY,'Ambush');
  assert.equal(at,0);
  body=setSceneText(body,0,'Arrows!\n\n## Exits\nRun');
  assert.equal(sceneText(body,0),'Arrows!\n\n## Exits\nRun');
  assert.equal(groupText(body,'log'),groupText(SESSION_BODY,'log'));
  body=addScene(body,'Camp').body;
  assert.deepEqual(sceneTabs(moveStep(body,1,0)).map(s=>s.name),['Camp','Ambush']);
  assert.equal(sceneTabs(renameScene(body,0,'Trap'))[0].name,'Trap');
  assert.deepEqual(sceneTabs(removeScene(body,0)).map(s=>s.name),['Camp']);
});
test('finding text opens the right tab',()=>{
  assert.equal(placeOf(note,note.indexOf('They won')).tab,'log');
  assert.equal(placeOf(note,note.indexOf('Dust')).tab,1);
  const p=placeOf(note,note.indexOf('#### Ways'));
  assert.deepEqual([p.tab,sceneText(note,0).slice(p.offset,p.offset+7)],[0,'## Ways']);
  assert.equal(placeOf(note,0).tab,'plan');
});
