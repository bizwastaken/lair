import {test} from 'node:test';
import assert from 'node:assert/strict';
import {boardLines,byTitle,neighbours,placesNear,tickLine} from '../src/lib/maps/nearby.ts';
import {collectPeople} from '../src/lib/people.ts';

const pin=(id,x,y,extra={})=>({id,x,y,label:id,...extra});
const name=p=>p.label;
const pins=[pin('Town',.5,.5,{map:'town'}),pin('Mill',.6,.5),pin('Keep',.95,.5)];
const index=[{id:'region',name:'Region',pins},{id:'town',name:'Town map',pins:[pin('Inn',.3,.3)]}];
const titles=list=>list.map(n=>n.title);

test('places in reach follow the map, with nested maps counted at their pin',()=>{
  const at={x:.5,y:.5,pin:pins[0]};
  assert.deepEqual(titles(placesNear(at,pins,index,name)),['Town','Inn','Mill']);
  assert.deepEqual(titles(placesNear(at,pins,index,name,{reach:'here'})),['Town','Inn']);
  assert.deepEqual(titles(placesNear(at,pins,index,name,{reach:'map'})),['Town','Inn','Mill','Keep']);
  const far=placesNear(at,pins,index,name,{scale:{perWidth:500,unit:'mi'}});
  assert.deepEqual(titles(far),['Town','Inn']);
  assert.equal(placesNear(at,pins,index,name,{scale:{perWidth:100,unit:'mi'}})[2].far,'10 mi');
  // On the open road nothing is "here", but the mill is still close.
  assert.deepEqual(placesNear({x:.62,y:.5},pins,index,name).map(n=>[n.title,n.here]),[['Mill',false],['Town',false],['Inn',false]]);
});

test('people come from where their notes put them, nearest first and the dead last',()=>{
  const page=(id,type_id,extra={})=>({id,type_id,title:id,subtype:'',parent_id:null,summary:'',...extra});
  const pages=[page('Town','location'),page('Inn','location',{parent_id:'Town'}),page('Mill','location'),page('Keep','location'),
    page('Miller','character'),page('Keeper','character',{parent_id:'Inn'}),page('Ghost','character'),page('Lord','character'),
    page('Hero','character',{subtype:'Party member'})];
  const rows=[['Miller','location','[[Mill]]'],['Ghost','location','[[Town]]'],['Ghost','status','Dead'],['Lord','location','[[Keep]]'],['Hero','location','[[Town]]']];
  const people=collectPeople(pages,rows,'character','location');
  const near=byTitle(placesNear({x:.5,y:.5,pin:pins[0]},pins,index,name));
  assert.deepEqual(neighbours(people,near).map(n=>[n.person.page.id,n.near.title,n.near.here]),
    [['Keeper','Inn',true],['Miller','Mill',false],['Ghost','Town',true]]);
});

test('plots, clues and rumours are read by tag, callout or heading',()=>{
  const md='# Notes\n- [ ] #Plot The mill burns\n- [x] #clue Ash on [[Boots]]\nA line about #rumour the well\n- [ ] Buy rope\n## Secrets and Clues\n- [ ] Under a heading\n### Upstairs\n- Still a clue\n## Log\n- Not one\n> [!rumour] Heard\n> The well sings\n> at night\n\n> [!note] No\n> nothing\n```\n- #plot code\n```\n%% - #plot hidden %%';
  assert.deepEqual(boardLines(md).map(l=>[l.kind,l.text,l.done]),[
    ['Plot','The mill burns',false],['Clue','Ash on [[Boots]]',true],['Rumour','A line about the well',undefined],
    ['Clue','Under a heading',false],['Clue','Still a clue',undefined],['Rumour','The well sings at night',undefined]]);
  const first=boardLines(md)[0];
  assert.match(tickLine(md,first,true),/- \[x\] #Plot The mill burns/);
  // The note grew above it since the sheet was drawn.
  assert.match(tickLine('New\n'+md,first,true),/- \[x\] #Plot The mill burns/);
  assert.equal(tickLine('gone',first,true),undefined);
});
