import test from 'node:test';
import assert from 'node:assert/strict';
import * as o from '../src/lib/oneShot.ts';
import {sessionLayouts} from '../src/lib/templates.ts';

const note=`Before.

## Premise
%%? What is the job? %%

Find it.

> [!secret]- Background
> - She did it.
> - At night.

## Opening scene

> [!read-aloud] Read aloud
> Rain.

## Scenes

### Escalation

- **Midnight:** She starts.

### Scene 1: Checking in

- **Location:** The common room
- **Duration:** 30 min
- **Summary:** An inn.
  Two lines.

  And a paragraph.
- **Hints:** She talks.
- **Flees when:** Hurt.

\`\`\`encounter
name: X
### not a heading
- **Not:** a line
\`\`\`

### Scene 2. The stable

Just prose.

## Key NPCs

- **Pavora** (innkeeper) – **You notice:** a stone.
- [[Shelton]] – afraid.
- **[[Olin Rove]]**: a merchant

## Secrets and clues

- [x] One
- [ ] Two
- [ ] 

## Puzzle

| A | B |
| --- | --- |
| Red | Door |

## Session log

- `;

test('Splitting and joining a note gives it back exactly',()=>{
  for(const body of [note,'','x','## A','## A\n','\n## A\n\n## B','```\n## no\n```\n## Yes\ntext',...sessionLayouts.map(t=>t.body)])
    for(const level of [2,3])assert.equal(o.glue(o.cut(body,level)),body);
});
test('Scenes are read under the names older outlines used',()=>{
  const list=o.scenes(note);
  assert.deepEqual(list.map(o.sceneName),['Escalation','Checking in','The stable']);
  assert.deepEqual(o.readScene(list[1].text).facts,[{label:'Location',text:'The common room'},{label:'Duration',text:'30 min'}]);
  assert.deepEqual(o.boxFacts(list[2].text),[{label:'Where',text:''},{label:'How long',text:''}]);
  // Its labelled lines read as headings, and code keeps its own text.
  const words=o.sceneWords(list[1].text);
  assert.match(words,/^## What happens\nAn inn\.\nTwo lines\.\n\nAnd a paragraph\.\n\n## If they’re stuck\nShe talks\.\n\n## Flees when\nHurt\./);
  assert.match(words,/```encounter\nname: X\n### not a heading\n- \*\*Not:\*\* a line\n```$/);
  assert.equal(o.sceneWords(list[2].text),'Just prose.');
  assert.equal(o.sceneWords(list[0].text),'- **Midnight:** She starts.','a line of the DM’s own stays a line');
});
test('Writing one scene leaves the rest of the note alone, and reads back the same',()=>{
  const words=o.sceneWords(o.scenes(note)[1].text),next=o.setSceneWords(note,1,words);
  assert.equal(o.sceneWords(o.scenes(next)[1].text),words);
  assert.equal(o.setSceneWords(next,1,words),next);
  assert.deepEqual(o.readScene(o.scenes(next)[1].text).facts,o.readScene(o.scenes(note)[1].text).facts);
  assert.equal(o.scenes(next)[2].text,o.scenes(note)[2].text);
  assert.equal(next.slice(0,next.indexOf('### Scene 1')),note.slice(0,note.indexOf('### Scene 1')));
  assert.equal(next.slice(next.indexOf('## Key NPCs')),note.slice(note.indexOf('## Key NPCs')));
  const moved=o.setFact(next,1,'Location','The cellar');
  assert.equal(moved,next.replace('- **Location:** The common room','- **Location:** The cellar'));
  assert.match(o.setFact(note,2,'How long','20 min'),/### Scene 2\. The stable\n- \*\*How long:\*\* 20 min\n\nJust prose\./);
  // A fact typed into the words takes its place in the box, once, however often it is saved.
  let typed=next;
  for(let i=0;i<3;i++)typed=o.setSceneWords(typed,1,'- **Where:** The roof\nWindy.');
  assert.deepEqual(o.readScene(o.scenes(typed)[1].text),{facts:[{label:'Duration',text:'30 min'},{label:'Where',text:'The roof'}],rest:'Windy.'});
});
test('Lists under a scene’s headings stay where they were written',()=>{
  let body=o.setSceneWords(o.addScene('','Hall').body,0,'## Guests\n- **Bo:** tall\n- **Tactics:** hides\n\n### Later\nx');
  const text=o.scenes(body)[0].text;
  assert.match(text,/#### Guests\n- \*\*Bo:\*\* tall/);
  body=o.renameScene(o.setLeads(o.addScene(body,'End').body,0,['End']),1,'Finish');
  assert.deepEqual(o.leadsTo(body,0),{chosen:true,stops:[o.steps(body)[1][0]]});
  assert.match(body,/#### Guests\n- \*\*Bo:\*\* tall\n- \*\*Tactics:\*\* hides\n\n##### Later\nx/);
});
test('The opening is written as one piece',()=>{
  const words=o.opening(note);
  assert.match(words,/^Before\.\n\n## Premise[\s\S]+## Opening scene[\s\S]+> Rain\.$/);
  assert.equal(o.setOpening(note,words),note);
  const more=o.setOpening(note,words+'\n\n## Hook\nA letter.\n\n## Secrets\nNone.\n```\nopen');
  assert.match(o.opening(more),/## Hook\nA letter\.\n\n### Secrets\nNone\.\n```\nopen\n```$/);
  assert.equal(more.slice(more.indexOf('## Scenes')),note.slice(note.indexOf('## Scenes')));
  assert.deepEqual(o.extras(more).map(p=>p.name),['Puzzle']);
  assert.equal(o.opening(o.setOpening('','Hi')),'Hi');
  assert.equal(o.opening('## People\n\n- **Bo**\n'),'');
  const apart='## People\n\n- **Bo**\n\n## Premise\n\nJob.\n\n## Scenes\n';
  assert.equal(o.setOpening(apart,o.opening(apart)),apart);
});
test('Scenes can be added, named, moved and removed',()=>{
  let {body,at}=o.addScene('## Scenes\n%%? Three to five. %%\n\n| Scene | Minutes |\n| --- | --- |\n| 1 | |\n\n## Climax\n\nBoom.\n','The mill');
  assert.equal(at,0);
  assert.ok(!body.includes('| Scene |'),'a blank table gives way to the first scene');
  assert.ok(body.includes('%%? Three to five. %%')&&body.includes('## Climax\n\nBoom.'));
  ({body}=o.addScene(body,'Final scene'));
  ({body,at}=o.addScene(body,'The tower'));
  assert.equal(at,1);
  assert.deepEqual(o.scenes(body).map(p=>p.name),['The mill','The tower','Final scene']);
  body=o.moveStep(body,1,0);
  body=o.renameScene(body,1,'The old mill');
  assert.deepEqual(o.scenes(body).map(p=>p.name),['The tower','The old mill','Final scene']);
  assert.equal(o.renameScene(body,1,'  '),body);
  assert.deepEqual(o.scenes(o.removeScene(body,0)).map(p=>p.name),['The old mill','Final scene']);
  assert.deepEqual(o.scenes(o.addScene('','First').body).map(p=>p.name),['First']);
  const kept=o.addScene('## Scenes\n\n| Scene | Minutes |\n| --- | --- |\n| Bridge | 20 |\n','New').body;
  assert.match(o.scenesLead(kept),/Bridge/);
});
test('Another way through a step keeps the story in line',()=>{
  let body=['Gate','Hall','Final scene'].reduce((b,n)=>o.addScene(b,n).body,'');
  const show=()=>o.steps(body).map(s=>s.map(v=>v.number+' '+v.name));
  assert.deepEqual(show(),[['1 Gate'],['2 Hall'],['3 Final scene']]);
  let at;({body,at}=o.addScene(body,'Sewers',1));
  assert.equal(at,2);
  assert.match(body,/### Or: Sewers/);
  assert.deepEqual(show(),[['1 Gate'],['2a Hall','2b Sewers'],['3 Final scene']]);
  assert.deepEqual(o.leadsTo(body,0),{chosen:false,stops:o.steps(body)[1]});
  assert.deepEqual(o.leadsTo(body,2).stops.map(v=>v.name),['Final scene']);
  assert.deepEqual([0,1,2,3].map(at=>o.comesFrom(body,at).map(v=>v.name)),[[],['Gate'],['Gate'],['Hall','Sewers']]);
  const skip=o.setLeads(o.setLeads(body,0,['Hall','Final scene']),2,[]);
  assert.deepEqual(o.comesFrom(skip,3).map(v=>v.name),['Gate','Hall','Sewers']);
  assert.deepEqual(o.comesFrom(skip,2).map(v=>v.name),['Gate'],'nothing leads here, so it follows the part before');
  // A new scene still goes before the ending.
  assert.deepEqual(o.steps(o.addScene(body,'Roof').body).map(s=>s[0].name),['Gate','Hall','Roof','Final scene']);
  body=o.setLeads(body,0,['Sewers']);
  assert.deepEqual([o.leadsTo(body,0).chosen,o.leadsTo(body,0).stops.map(v=>v.name)],[true,['Sewers']]);
  body=o.renameScene(body,2,'Old sewers');
  assert.deepEqual(o.leadsTo(body,0).stops.map(v=>v.name),['Old sewers']);
  assert.deepEqual(o.steps(body)[1].map(v=>v.name),['Hall','Old sewers']);
  body=o.moveStep(body,1,0);
  assert.deepEqual(show(),[['1a Hall','1b Old sewers'],['2 Gate'],['3 Final scene']]);
  body=o.removeScene(body,0);
  assert.deepEqual(show(),[['1 Old sewers'],['2 Gate'],['3 Final scene']]);
  body=o.setAlternative(body,1,true);
  assert.deepEqual(show(),[['1a Old sewers','1b Gate'],['2 Final scene']]);
  assert.deepEqual(o.steps(o.setAlternative(body,1,false)).map(s=>s.length),[1,1,1]);
  // Leading to a scene that has gone falls back to the next step.
  assert.equal(o.leadsTo(o.setLeads(body,0,['Nowhere']),0).chosen,false);
  assert.ok(!o.setLeads(body,1,[]).includes('Leads to'));
});
test('Sections are written in place, or added where they belong',()=>{
  const next=o.setPart(note,'premise','Changed.');
  assert.match(next,/## Premise\n%%\? What is the job\? %%\n\nChanged\.\n/);
  assert.equal(next.slice(next.indexOf('## Opening')),note.slice(note.indexOf('## Opening')));
  const made=o.setPart('## Premise\n\nA\n\n## Secrets and Clues\n\n- [ ] B','people','- **Bo**');
  assert.ok(made.indexOf('## Premise')<made.indexOf('## People')&&made.indexOf('## People')<made.indexOf('## Secrets'));
  assert.equal(o.setPart('x','people',''),'x');
  assert.deepEqual(o.extras(note).map(p=>p.name),['Puzzle']);
});
test('People and secrets',()=>{
  const {list}=o.people(o.partOf(note,'people').text);
  assert.deepEqual(list.map(p=>[p.name,p.linked]),[['Pavora',false],['Shelton',true],['Olin Rove',true]]);
  assert.equal(list[2].text,'a merchant');
  const s=o.secrets(o.partOf(note,'secrets').text).list;
  assert.deepEqual(s.map(v=>[v.text,v.done]),[['One',true],['Two',false]]);
  const ticked=o.tick(note,s[1].line);
  assert.equal(ticked,note.replace('- [ ] Two','- [x] Two'));
  assert.equal(o.tick(ticked,s[1].line),note);
});
test('A new one-shot starts with headings to write under',()=>{
  const body=sessionLayouts.find(t=>t.id==='one-shot').body;
  assert.deepEqual(o.scenes(body).map(p=>p.name),['Scene 1','Scene 2','Final scene']);
  assert.deepEqual(o.readScene(o.scenes(body)[0].text).facts.map(f=>f.label),['Where','How long']);
  assert.match(o.sceneWords(o.scenes(body)[0].text),/^## What happens\n%%\? .+ %%\n\n## If they’re stuck\n%%\? /);
  assert.equal(o.setSceneWords(body,0,o.sceneWords(o.scenes(body)[0].text)),body);
  assert.equal(o.setOpening(body,o.opening(body)),body);
  for(const role of ['premise','opening','clock','people','secrets'])assert.ok(o.partOf(body,role),role);
  assert.equal(o.isWritten(body),false);
});
test('Words typed in a box stay in their scene or section',()=>{
  let body=o.addScene(o.addScene('','One').body,'Two').body;
  body=o.setScene(body,0,'# Big\n### Three\n```\n# code');
  assert.deepEqual(o.scenes(body).map(p=>p.name),['One','Two']);
  assert.match(body,/#### Big\n#### Three\n```\n# code\n```/);
  const text=o.scenes(body)[0].text;
  assert.equal(o.scenes(o.setScene(body,0,text))[0].text,text);
  body=o.setPart(body,'premise','## Climax\nBoom');
  assert.deepEqual(o.extras(body),[]);
  assert.equal(o.question('%%? What is the job? %%\n\nx'),'What is the job?');
  assert.equal(o.readable('a\n```encounter\nname: The stall\ncreatures:\n  - 2: Swarm of Insects\n  - Night Hag\n```\nb'),
    'a\n> [!combat] The stall\n> 2 × Swarm of Insects\n>\n> 1 × Night Hag\nb');
});
