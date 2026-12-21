import test from 'node:test';
import assert from 'node:assert/strict';

async function open(snapshot) {
  let content=JSON.stringify(snapshot);
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:()=>content,setItem:(_,value)=>{content=value}
  }});
  const {localApi}=await import('../src/lib/api/local.ts?'+crypto.randomUUID());
  await localApi.openWorld();
  return {api:localApi,read:()=>JSON.parse(content)};
}

test('Legacy battle uploads move once. Linked settlements and annotated maps stay in the atlas',async()=>{
  const {api,read}=await open({
    settings:{tableMap:'town','battle.town':{tokens:[{name:'Guard'}]},'battle.mat':{grid:18}},
    maps:[
      {id:'realm',name:'Battle map 1',data:{pins:[{map:'town'}]}},
      {id:'town',name:'Battle map 2',image:'town.png',data:{pins:[]}},
      {id:'mat',name:'Battle map 3',image:'mat.png',data:{pins:[]}},
      {id:'coast',name:'Battle map 4',data:{pins:[],scale:22}}
    ]
  });
  await api.openWorld();
  assert.deepEqual((await api.listMaps()).map(m=>m.id),['realm','town','coast']);
  const battles=await api.listBattlemaps();
  assert.equal(battles.length,2);
  const recovered=battles.find(m=>m.id!=='mat');
  assert.equal(recovered.image,'');
  assert.equal(read().settings['battle.'+recovered.id].tokens[0].name,'Guard');
  assert.equal(read().settings.tableMap,undefined);
  assert.equal(read().settings['battle.mat'].grid,18);
  await api.deleteBattlemap(recovered.id);
  assert.equal((await api.getMap('town')).image,'town.png');
  assert.equal(read().settings['battle.'+recovered.id],undefined);
});

test('Identical names in new campaigns never link or reclassify maps',async()=>{
  const {api,read}=await open({settings:{}});
  const atlas=await api.saveMap({name:'Battle map 1',image:'city.png'});
  const mat=await api.saveBattlemap({id:'',name:atlas.name,image:'alley.png'});
  await api.openWorld();
  assert.equal((await api.listBattlemaps()).length,1);
  assert.equal((await api.listMaps()).length,1);
  assert.equal(await api.getMap(mat.id),null);
  await api.deleteMap(mat.id);
  await api.deleteBattlemap(atlas.id);
  assert.equal((await api.listBattlemaps())[0].image,'alley.png');
  assert.equal((await api.getMap(atlas.id)).image,'city.png');
  await api.setSetting('tableMap',mat.id);
  await api.deleteBattlemap(mat.id);
  assert.equal(read().settings.tableMap,undefined);
});
