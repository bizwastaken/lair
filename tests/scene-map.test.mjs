import test from 'node:test';
import assert from 'node:assert/strict';
import {canConnect,cleanMap,linearPaths,neighbours,sceneMarks} from '../src/lib/sceneMap.ts';

const map={start:'last',finish:'recap',steps:[['inn'],['boat','tower'],['port']],routes:[]};

test('Scene steps automatically branch and rejoin between the two recaps',()=>{
  assert.deepEqual(linearPaths(map),[
    ['last','inn'],['inn','boat'],['inn','tower'],['boat','port'],['tower','port'],['port','recap']
  ]);
  assert.deepEqual(neighbours(map,'last'),{before:[],after:['inn']});
  assert.deepEqual(neighbours(map,'recap'),{before:['port'],after:[]});
});

test('Only new forward paths are accepted, with matching navigation in both directions',()=>{
  assert(canConnect(map,'inn','port'));
  const fork={...map,routes:[['inn','port']]};
  for(const [a,b] of [['inn','inn'],['boat','tower'],['inn','boat'],['port','inn'],['missing','port'],['inn','port']]){
    assert.equal(canConnect(fork,a,b),false);
  }
  assert.deepEqual(neighbours(fork,'inn').after,['boat','tower','port']);
  assert.deepEqual(neighbours(fork,'port').before,['boat','tower','inn']);
});

test('A missing step rejoins the line and removes redundant or broken shortcuts',()=>{
  const fork={...map,routes:[['inn','port'],['boat','recap'],['last','port'],['last','port']]};
  const clean=cleanMap(fork,id=>!['boat','tower'].includes(id));
  assert.deepEqual(clean.steps,[['inn'],['port']]);
  assert.deepEqual(clean.routes,[['last','port']]);
  assert.deepEqual(neighbours(clean,'port').before,['inn','last']);
  assert.equal(cleanMap(map,id=>id!=='recap').finish,'');
  assert.equal(map.steps.length,3);
});

test('Scene marks reflect notes, encounter blocks and cleared fields',()=>{
  assert.deepEqual(sceneMarks({body:'',props:{_sceneTreasure:'  ',_sceneEncounter:''}}),{encounter:false,treasure:false});
  assert.deepEqual(sceneMarks({body:'```encounter\ncreatures: []\n```',props:{_sceneTreasure:'Key'}}),{encounter:true,treasure:true});
  assert.equal(sceneMarks({body:'',props:{_sceneEncounter:'Ambush'}}).encounter,true);
});
