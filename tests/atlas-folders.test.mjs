import test from 'node:test';
import assert from 'node:assert/strict';
import {atlasFolders,atlasPath,belongsIn} from '../src/lib/atlas.ts';

const place=(id,subtype,parent_id=null)=>({id,title:id,type_id:'location',subtype,parent_id});
const outline=list=>list.map(f=>[f.label,f.count,...f.pages.map(p=>p.id),...outline(f.folders)]);
const isle=[place('Isle','World'),place('Gift','Region','Isle'),place('Peak','Region','Gift'),place('Jade','River','Isle'),place('Yatamon','City','Gift'),
  place('Roost','Village','Yatamon'),place('Himi','Tavern','Yatamon'),place('Spine','Mountain','Peak'),place('Verity','Lake','Gift'),place('Train','Landmark','Isle'),
  place('Lost','Settlement'),place('Spirit','Plane'),place('Odd','','Yatamon'),place('Own','Sky dock','Yatamon')];

test('The Atlas files settlements by region and everything else by region and town',()=>{
  assert.deepEqual(outline(atlasFolders(isle)),[
    ['Geographic',3,'Gift','Jade','Peak'],
    ['Planes',1,'Spirit'],
    ['Points of Interest',7,['Gift',6,'Verity',['Peak',1,'Spine'],['Yatamon',4,'Himi','Odd','Own','Roost']],['Miscellaneous',1,'Train']],
    ['Settlements',2,['Gift',1,'Yatamon'],['Miscellaneous',1,'Lost']],
    ['Worlds',1,'Isle']]);
  assert.deepEqual(atlasPath(atlasFolders(isle),'Himi'),['Points of Interest','Points of Interest/Gift','Points of Interest/Gift/Yatamon']);
});
test('A campaign that never says where places are gets plain folders',()=>{
  assert.deepEqual(outline(atlasFolders([place('A','Town'),place('B','Cave'),place('C','Tavern')])),[['Points of Interest',2,'B','C'],['Settlements',1,'A']]);
});
test('Places inside each other do not hang the sidebar, and none goes missing',()=>{
  const loop=atlasFolders([place('A','Cave','B'),place('B','Cave','A')]);
  assert.equal(loop[0].count,2);
  assert.ok(atlasPath(loop,'A').length&&atlasPath(loop,'B').length);
});
test('A folder only offers kinds that will show up in it',()=>{
  assert.ok(belongsIn('Points of Interest','Waters',true)&&!belongsIn('Points of Interest','Waters',false));
  assert.ok(belongsIn('Points of Interest','Sky dock',true)&&!belongsIn('Points of Interest','Settlements',true));
  assert.ok(belongsIn('Settlements','Settlements',true)&&belongsIn('Geographic','Regions',false));
});
