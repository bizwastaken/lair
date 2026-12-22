import {test} from 'node:test';
import assert from 'node:assert/strict';
import {activeTab,destination,restoreTabs} from '../src/lib/dockLayout.ts';

const tab=(name,slot,pinned=true)=>({name,slot,pinned});
const tracker=tab('Initiative','top');
const creature=tab('Creatures','bottom');

test('the tracker and creature pane open independently in either order',()=>{
  assert.equal(destination([],'Initiative',{}),'top');
  assert.equal(destination([],'Creatures',{}),'bottom');
  assert.equal(destination([tracker],'Creatures',{}),'bottom');
  assert.equal(destination([creature],'Initiative',{}),'top');
  assert.equal(destination([tab('Initiative','bottom')],'Creatures',{}),'top');
});
test('opening a tool respects a pinned pane, detaching reveals the previous tab',()=>{
  const tabs=[tracker,tab('Dice','top',false),creature];
  assert.equal(destination(tabs,'Currency',{}),'top');
  assert.equal(activeTab(tabs,'top',{}).name,'Dice');
  assert.equal(activeTab(tabs,'top',{Dice:true}).name,'Initiative');
  assert.equal(activeTab(tabs,'bottom',{Creatures:true}),undefined);
  assert.equal(destination(tabs,'Dice',{}),'top');
});
test('only valid, unique pins survive a restart, in their chosen pane',()=>{
  const saved=JSON.stringify([tracker,tab('Dice','top',false),creature,tab('Initiative','bottom'),tab('Missing','top'),tab('Rules','middle'),null]);
  assert.deepEqual(restoreTabs(saved,['Initiative','Dice','Creatures','Rules']),[tracker,creature]);
  assert.deepEqual(restoreTabs('broken',[]),[]);
});
