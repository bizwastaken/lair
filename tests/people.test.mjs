import {test} from 'node:test';
import assert from 'node:assert/strict';
import {collectPeople,peopleIn,findPeople,groupPeople,describePerson,placeFolders,pathTo} from '../src/lib/people.ts';

const page=(id,type_id,title,extra={})=>({id,type_id,title,subtype:'',parent_id:null,icon:'',banner:'',summary:'',pinned:false,updated:0,...extra});
const pages=[
  page('r','location','Region'),page('t','location','Town',{parent_id:'r'}),page('i','location','Inn'),
  page('a','character','Ann',{subtype:'Innkeeper'}),page('b','character','Bo',{subtype:'Villain',parent_id:'t'}),
  page('c','character','Cy'),page('p','character','Player',{subtype:'Party member'}),page('m','character','Townsend'),
];
const rows=[['a','location','[[inn]]'],['a','role','Cook'],['i','settlement','[[Town]]'],['c','faction',['[[Guild]]','Watch']],['c','status','Dead'],['m','location','Nowhere on a map']];
const people=collectPeople(pages,rows,'character','location');
const names=list=>list.map(p=>p.page.title);

test('people know their place through fields, parents and the places above',()=>{
  assert.deepEqual(names(people),['Ann','Bo','Cy','Townsend']);
  assert.deepEqual(people[0].places,['Inn','Town','Region']);
  assert.deepEqual(names(peopleIn(people,'town')),['Ann','Bo']);
  assert.equal(people[2].gone,'Dead');
  assert.equal(describePerson(people[0]),'Cook · Inn');
});
test('a place that names someone counts only when their own note says nothing',()=>{
  const more=collectPeople(pages,[...rows,['t','owner','[[Cy]]'],['i','residents',['[[Cy]]','[[Bo]]']]],'character','location');
  assert.equal(more[2].place,'Inn');
  assert.equal(more[1].place,'Town');
});
test('places that point at each other do not loop',()=>{
  const loop=[page('x','location','X',{parent_id:'y'}),page('y','location','Y',{parent_id:'x'}),page('z','character','Z',{parent_id:'x'})];
  assert.deepEqual(collectPeople(loop,[],'character','location')[0].places,['X','Y']);
});
test('search matches every word anywhere, names first',()=>{
  assert.deepEqual(names(findPeople(people,'town')),['Townsend','Ann','Bo']);
  assert.deepEqual(names(findPeople(people,'cook region')),['Ann']);
  assert.deepEqual(names(findPeople(people,'guild')),['Cy']);
  assert.equal(findPeople(people,'  ').length,4);
});
test('grouping lists everyone, with the unplaced last',()=>{
  assert.deepEqual(groupPeople(people,'place').map(g=>g.label),['Inn','Nowhere on a map','Town','No place yet']);
  assert.deepEqual(groupPeople(people,'faction').map(g=>[g.label,g.people.length]),[['Guild',1],['Watch',1],['No faction',3]]);
  assert.deepEqual(groupPeople(people,'kind').map(g=>g.label),['Merchants','NPCs','Villains']);
  assert.deepEqual(groupPeople(people,'name').map(g=>g.label),['A','B','C','T']);
});

const kinds={r:'Region',t:'Settlement',i:'Shop',w:'World'};
const world=[page('w','location','Isle'),page('r','location','Region',{parent_id:'w'}),page('t','location','Town',{parent_id:'r'}),page('i','location','Inn',{parent_id:'t'})]
  .map(p=>({...p,subtype:kinds[p.id]}));
const npc=(id,title)=>page(id,'character',title,{subtype:'NPC'});
const outline=list=>list.map(f=>[f.label,f.count,...names(f.people),...outline(f.folders)]);
const folders=(cast,rows)=>placeFolders(collectPeople([...world,...cast],rows,'character','location'),world);

test('NPCs are filed by region, town and shop, without a folder for the world',()=>{
  const cast=[npc('a','Ann'),npc('b','Bo'),npc('c','Cy'),npc('d','Di')];
  const rows=[['a','location','[[Inn]]'],['b','location','[[Town]]'],['c','location','Unknown'],['d','location','[[Isle]]']];
  const tree=folders(cast,rows);
  assert.deepEqual(outline(tree),[['Isle',1,'Di'],['Region',2,['Town',2,'Bo',['Inn',1,'Ann']]],['No place yet',1,'Cy']]);
  assert.equal(tree[2].people[0].written,'Unknown');
  assert.deepEqual(pathTo(tree,'a'),['Region','Region/Town','Region/Town/Inn']);
  // Changing the place on the note is all it takes to move someone.
  assert.deepEqual(outline(folders([npc('a','Ann')],[['a','location','[[Region]]']])),[['Region',1,'Ann']]);
});
test('someone in a town who belongs to a shop there is filed in the shop, and only there',()=>{
  const at=(location,faction)=>pathTo(folders([npc('a','Ann')],[['a','location',location],['a','faction',faction]].filter(r=>r[2])),'a').at(-1);
  assert.equal(at('[[Town]]','[[Inn]]'),'Region/Town/Inn');
  assert.equal(at('[[Inn]]','[[Town]]'),'Region/Town/Inn');
  assert.equal(at('[[Town]]','[[Guild]]'),'Region/Town');
  assert.equal(at('','[[Inn]]'),'No place yet');
});
test('a place wins over another note with the same name',()=>{
  assert.equal(pathTo(folders([npc('a','Ann'),page('f','faction','Inn')],[['a','location','[[Inn]]']]),'a').at(-1),'Region/Town/Inn');
});

test('all character kinds follow nested places and search finds the full path',()=>{
  const room=page('room','location','Attic',{subtype:'Landmark',parent_id:'i'});
  const cast=[page('v','character','Vic',{subtype:'Villain'}),npc('c','Cal')];
  const people=collectPeople([...world,room,...cast],[['v','location','[[Attic]]'],['c','region','Region']],'character','location');
  const tree=placeFolders(people,[...world,room]);
  assert.deepEqual(pathTo(tree,'v'),['Region','Region/Town','Region/Town/Inn','Region/Town/Inn/Attic']);
  assert.deepEqual(pathTo(tree,'c'),['Region']);
  assert.deepEqual(names(findPeople(people,'region attic villain')),['Vic']);
});
test('a matching local workplace refines a settlement but a visit or a distant job does not',()=>{
  const cast=[npc('a','Ann'),npc('b','Bo'),npc('c','Cy')];
  const people=collectPeople([...world,...cast],[
    ['a','location','Town'],['a','role','Keeper of Inn'],
    ['b','location','Town'],['b','role','Visitor to Inn'],
    ['c','location','Region'],['c','role','Owner of Inn']
  ],'character','location');
  assert.deepEqual(people.map(p=>p.spot[0]),['Inn','Town','Region']);
  assert.deepEqual(names(findPeople(people,'inn ann')),['Ann']);
  assert.equal(people[0].place,'Town');
});
