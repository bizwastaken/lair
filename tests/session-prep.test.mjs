import test from 'node:test';
import assert from 'node:assert/strict';
import {sections,firstSection,readSection,writeSection} from '../src/lib/sessionPrep.ts';
import {scenes,addScene} from '../src/lib/oneShot.ts';
import {sessionLayouts} from '../src/lib/templates.ts';

const step=(body,key)=>sections(body).prep.find(s=>s.key===key);

test('Both session templates use the same eight steps and begin at Strong Start',()=>{
  for(const {body,id} of sessionLayouts){
    const {prep,other}=sections(body);
    assert.equal(firstSection(body),'opening');
    assert.deepEqual(prep.map(s=>s.key),['party','opening','scenes','secrets','locations','people','monsters','rewards']);
    assert.ok(prep.every(s=>s.index>=0));
    assert.ok(other.some(s=>s.label==='Log'));
    assert.equal(scenes(body).length,id==='one-shot'?3:0);
  }
});

test('Old notes retain their prose and gain only sections that receive text',()=>{
  const body='A rough idea.\n\n## My custom heading\nKeep me.';
  assert.equal(firstSection(body),'lead');
  for(const s of sections(body).prep){
    assert.equal(readSection(body,s),'');
    assert.equal(writeSection(body,s,''),body);
  }
  const edited=writeSection(body,step(body,'rewards'),'A compass');
  assert.ok(edited.startsWith(body));
  assert.equal(readSection(edited,step(edited,'rewards')),'A compass');
  assert.equal(sections(edited).prep.filter(s=>s.index>=0).length,1);
  const blank=writeSection('',step('','party'),'Mira');
  assert.ok(blank.startsWith('## Party Review'));
});

test('Earlier one-shot headings are reused in place and never duplicated',()=>{
  const body='## Opening Scene\nRain\n## Scenes\n### Wharf\nShips\n## People\nAda';
  assert.equal(firstSection(body),'opening');
  assert.equal(readSection(body,step(body,'people')),'Ada');
  assert.equal(writeSection(body,step(body,'opening'),'Fog'),body.replace('Rain','Fog\n'));
  assert.equal(readSection(body,step(body,'scenes')),'');
});

test('An outline can be edited without changing its scenes, even with unfinished Markdown',()=>{
  const body=sessionLayouts.find(t=>t.id==='one-shot').body;
  const edited=writeSection(body,step(body,'scenes'),'### Loose ideas\n~~~\n## Not a heading');
  assert.deepEqual(scenes(edited),scenes(body));
  assert.equal(readSection(edited,step(edited,'scenes')),'#### Loose ideas\n~~~\n## Not a heading\n~~~');
  assert.deepEqual(sections(edited),sections(body));
  assert.ok(addScene('## Scenes\n- [ ]\n','Market').body.includes('- [ ]'));
});

test('Repeated headings and text before the first heading remain independently editable',()=>{
  const body='Intro\n## Log\nFirst\n## Log\nSecond\n## Log\nThird';
  const {other}=sections(body);
  assert.equal(firstSection(body),'lead');
  assert.equal(other[2].label,'Log (2)');
  assert.equal(writeSection(body,other[2],'Revised'),body.replace('Second','Revised\n'));
  const cleared=writeSection(body,other[0],'');
  assert.equal(sections(cleared,true).other[0].key,'lead');
  assert.equal(firstSection(cleared),other[1].key);
});
