import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newScene,place} from '../src/modules/vtt/scene.ts';
import {availableBuild} from '../src/lib/releases.ts';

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
  const check=(r,sha='b')=>availableBuild([r],'0.2.0',Date.parse('2026-12-16'),sha);
  assert.match(check(latest),/Preview/);
  assert.equal(check(latest,'a'),'');
  for(const change of [{assets:[]},{draft:true},{published_at:'2026-12-15'},{tag_name:'v2.0.0-beta'}])
    assert.equal(check({...latest,...change}),'');
});
test('stable updates compare numeric versions and reject invalid responses',()=>{
  const check=tag_name=>availableBuild([{tag_name,published_at:'2026-12-19',assets:[{}]}],'1.9.1',0,'');
  assert.equal(check('v1.10.0'),'Version 1.10.0');
  for(const tag of ['v1.9.1','v0.10.2','v1.8.5'])assert.equal(check(tag),'');
  assert.throws(()=>availableBuild({},'1.9.1',0,''));
});
