import {test} from 'node:test';
import assert from 'node:assert/strict';
import {activeTab,destination,restoreTabs} from '../src/lib/dockLayout.ts';

const tab=(name,slot,pinned=true)=>({name,slot,pinned});
const tracker=tab('Initiative','top');
const creature=tab('Creatures','bottom');

test('new tools always join the upper tabs and an explicit move stays put',()=>{
  for(const name of ['Initiative','Creatures','Dice','Currency','Soundbar']){
    assert.equal(destination([],name),'top');
    assert.equal(destination([tracker],name),'top');
    assert.equal(destination([tracker,creature],name),name==='Creatures'?'bottom':'top');
  }
  assert.equal(destination([tab('Dice','bottom',false)],'Dice'),'bottom');
});
test('opening a tool respects a pinned pane, detaching reveals the previous tab',()=>{
  const tabs=[tracker,tab('Dice','top',false),creature];
  assert.equal(destination(tabs,'Currency'),'top');
  assert.equal(activeTab(tabs,'top',{}).name,'Dice');
  assert.equal(activeTab(tabs,'top',{Dice:true}).name,'Initiative');
  assert.equal(activeTab(tabs,'bottom',{Creatures:true}),undefined);
  assert.equal(destination(tabs,'Dice'),'top');
});
test('only valid, unique pins survive a restart, in their chosen pane',()=>{
  const saved=JSON.stringify([tracker,tab('Dice','top',false),creature,tab('Initiative','bottom'),tab('Missing','top'),tab('Rules','middle'),null]);
  assert.deepEqual(restoreTabs(saved,['Initiative','Dice','Creatures','Rules']),[tracker,creature]);
  assert.deepEqual(restoreTabs('broken',[]),[]);
});
