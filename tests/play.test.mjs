import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newScene,place} from '../src/modules/vtt/scene.ts';
import {availableBuild,includesOurs,shouldAsk} from '../src/lib/releases.ts';

test('grid snap respects map edges, offsets and free placement',()=>{
  const scene=newScene();
  assert.deepEqual(place({x:2,y:970},scene,800),{x:25,y:775});
  scene.dx=20;
  scene.dy=-20;
  assert.deepEqual(place({x:61,y:72},scene,800),{x:85,y:65});
  scene.snap=false;
  assert.deepEqual(place({x:72,y:45},scene,800),{x:72,y:45});
  scene.tokens.push({});
  assert.equal(newScene().tokens.length,0);
});
test('rolling preview requires a newer timestamp, different build and downloadable files',()=>{
  const latest={tag_name:'latest',prerelease:true,published_at:'2026-12-17T00:00:00Z',assets:[{}],target_commitish:'a'};
  const check=(r,sha='b')=>availableBuild([r],'0.2.0',Date.parse('2026-12-16'),sha)?.title??'';
  assert.match(check(latest),/build from/);
  assert.equal(check(latest,'a'),'');
  for(const change of [{assets:[]},{draft:true},{published_at:'2026-12-15'},{tag_name:'v2.0.0-beta'}])
    assert.equal(check({...latest,...change}),'');
});
test('stable updates compare numeric versions and reject invalid responses',()=>{
  const check=tag_name=>availableBuild([{tag_name,published_at:'2026-12-19',assets:[{}]}],'1.9.1',0,'')?.title??'';
  assert.equal(check('v1.10.0'),'Version 1.10.0');
  for(const tag of ['v1.9.1','v0.10.2','v1.8.5'])assert.equal(check(tag),'');
  assert.throws(()=>availableBuild({},'1.9.1',0,''));
});
test('only a download with a checksum can replace this copy',()=>{
  const ready=assets=>availableBuild([{tag_name:'latest',published_at:'2026-12-19',target_commitish:'a',assets}],'0.2.0',0,'').ready;
  assert.equal(ready([{name:'Lair-windows-portable.exe',digest:'sha256:ab'}]),true);
  assert.equal(ready([{name:'Lair-windows-portable.exe',digest:null}]),false);
  assert.equal(ready([{name:'Lair-mac.app.zip',digest:'sha256:ab'}]),false);
});
test('a later download holding older work is not an update',async()=>{
  const [ours,theirs]=['a'.repeat(40),'b'.repeat(40)];
  const ask=(status,sha=ours)=>includesOurs({sha:theirs},sha,async(from,to)=>{assert.deepEqual([from,to],[ours,theirs]);return status});
  assert.equal(await ask('ahead'),true);
  for(const status of ['behind','diverged','identical','unknown'])assert.equal(await ask(status),false);
  assert.equal(await ask('behind',''),true,'without a commit, the date decides');
});
test('Later lasts until tomorrow and only for that build',()=>{
  const build={tag:'latest',sha:'a'},at=new Date(2026,11,26,21).getTime();
  assert.equal(shouldAsk(undefined,undefined,0),false);
  assert.equal(shouldAsk(build,undefined,0),true);
  assert.equal(shouldAsk(build,{build:'latesta',at},new Date(2026,11,26,23).getTime()),false);
  assert.equal(shouldAsk(build,{build:'latesta',at},new Date(2026,11,27,9).getTime()),true);
  assert.equal(shouldAsk(build,{build:'latestb',at},at),true);
});
