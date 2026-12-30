import test from 'node:test';
import assert from 'node:assert/strict';
import {showsTerritory,showsRoute} from '../src/lib/maps/overlays.ts';
import {forPlayers} from '../src/lib/maps/playerMap.ts';
import {landAt} from '../src/lib/maps/journey.ts';

test('existing map features have sensible defaults without changing the data',()=>{
  const t={owner:'guild',danger:'deadly'};
  for(const view of ['standard','political','danger','faction'])assert.ok(showsTerritory(t,view));
  assert.ok(!showsTerritory(t,'trade'));
  assert.ok(!showsTerritory({...t,overlay:'political'},'danger'));
  assert.ok(showsRoute({}));
  assert.ok(!showsRoute({},'trade'));
  assert.deepEqual(t,{owner:'guild',danger:'deadly'});
});

test('overlays respect player visibility and historical boundaries do not affect travel',()=>{
  const old={overlay:'history',points:[{x:0,y:0},{x:0,y:1},{x:1,y:0}]};
  const data={pins:[],territories:[old,{...old,secret:true},{...old,hidden:true}],routes:[{trade:true},{trade:true,secret:true},{trade:true,hidden:true},{}]};
  assert.deepEqual(forPlayers(data).territories,[]);
  assert.deepEqual(forPlayers({...data,overlay:'history'}).territories,[old]);
  assert.deepEqual(forPlayers({...data,overlay:'history',hideBorders:true}).territories,[]);
  assert.deepEqual(forPlayers({...data,overlay:'trade'}).routes,[{trade:true}]);
  assert.deepEqual(forPlayers({...data,overlay:'faction'}).routes,[]);
  assert.equal(landAt([old],{x:.25,y:.25}),undefined);
  assert.ok(landAt([{...old,overlay:'danger'}],{x:.25,y:.25}));
});
