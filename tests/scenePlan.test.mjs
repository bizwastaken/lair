import test from 'node:test';
import assert from 'node:assert/strict';
import {configured,newPlan,resolvePlan,sceneSummary} from '../src/lib/tools/scenePlan.ts';
import {readOff} from '../src/lib/modules/core.ts';

const encounter={id:'enc',name:'Encounter',foes:[{slug:'creature',count:2}]};
const mix={name:'Evening'};
const plan={...newPlan(),battle:'battle',weather:'rain',encounter:'enc',mix:'Evening',art:'pictures/dusk.webp'};
const resolve=(p,off='')=>resolvePlan(p,[{id:'battle'}],[encounter],[mix],id=>id!==off);

test('session scenes are independently switchable and support a single tool',()=>{
  assert.equal(readOff([], 'campaign').includes('scenes'),false);
  assert.ok(readOff(['scenes'],'campaign').includes('scenes'));
  assert.equal(configured(newPlan()),false);
  assert.throws(()=>resolve(newPlan()),/Choose/);
  assert.equal(resolve({...newPlan(),mix:'Evening'},'vtt').mix,mix);
  assert.ok(configured({...newPlan(),weather:'none'}));
  assert.equal(sceneSummary({...newPlan(),weather:'none'},[]),'Clear');
});
test('a full scene resolves the saved encounter and set list without modifying them',()=>{
  assert.deepEqual(resolve(plan),{encounter,mix});
  assert.match(sceneSummary(plan,[encounter]),/Rain.*Encounter.*Evening.*Artwork/);
  for(const off of ['soundbar','vtt','initiative','encounters'])assert.throws(()=>resolve(plan,off),/Enable/);
});
test('deleted assets and world maps cannot silently redirect a scene',()=>{
  for(const key of ['battle','mix','encounter','weather'])assert.throws(()=>resolve({...plan,[key]:'missing'}));
  assert.throws(()=>resolvePlan(plan,[{id:'world-map'}],[encounter],[mix],()=>true),/Battlemap missing/);
  assert.throws(()=>resolvePlan(plan,[{id:'battle'}],[{...encounter,foes:[]}],[mix],()=>true),/empty/);
});
