import test from 'node:test';
import assert from 'node:assert/strict';
import {DESK_WIDGETS,ZONES,defaultDesk,putWidget,readDesk,removeWidget,resizeWidget,zoneOf} from '../src/lib/deskLayout.ts';
import {CORE_MODULES} from '../src/lib/modules/core.ts';
const ids=(d,z)=>d[z].map(p=>p.id);

test('A Dashboard nobody changed looks as it did before widgets',()=>{
  assert.deepEqual(readDesk(undefined,'campaign'),defaultDesk('campaign'));
  assert.deepEqual(ids(readDesk(null,'campaign'),'left'),['session','today']);
  assert.deepEqual(ids(readDesk('x','oneshot'),'middle'),['story']);
  for(const kind of ['campaign','adventure','oneshot'])for(const z of ZONES)for(const {id} of defaultDesk(kind)[z])assert.ok(DESK_WIDGETS.some(w=>w.id===id));
  for(const w of DESK_WIDGETS)if(w.module)assert.ok(CORE_MODULES.some(m=>m.id===w.module),w.id);
});
test('A saved layout drops unknown and repeated widgets, and keeps added modules',()=>{
  const d=readDesk({top:[{id:'party',w:3},{id:'party'}],left:[{id:'dice',w:2},{id:'gone'},null,4],middle:'no',right:[{id:'dice'},{id:'module:loot-splitter'},{id:'story'}]},'campaign');
  assert.deepEqual(d,{top:[{id:'party',w:3}],left:[{id:'dice'}],middle:[],right:[{id:'module:loot-splitter'}]});
  assert.deepEqual(readDesk({},'campaign'),{top:[],left:[],middle:[],right:[]});
});
test('Widgets move, resize and come off without losing any other',()=>{
  let d=defaultDesk('campaign');
  d=putWidget(d,'ideas','left','today');
  assert.deepEqual(ids(d,'left'),['session','ideas','today']);
  assert.deepEqual(ids(d,'right'),['recent']);
  d=putWidget(d,'dice','middle');d=resizeWidget(d,'dice');
  assert.deepEqual(d.middle,[{id:'threads'},{id:'dice',w:2}]);
  d=putWidget(d,'dice','top','party');assert.deepEqual(d.top[0],{id:'dice',w:2});
  d=putWidget(d,'dice','left');assert.deepEqual(d.left.at(-1),{id:'dice'});
  assert.equal(putWidget(d,'dice','left','dice'),d);
  assert.deepEqual(resizeWidget(d,'dice'),d);
  d=removeWidget(d,'dice');assert.equal(zoneOf(d,'dice'),undefined);
  assert.equal(ZONES.flatMap(z=>d[z]).length,6);
});
