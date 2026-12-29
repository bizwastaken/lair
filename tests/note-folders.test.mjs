import test from 'node:test';
import assert from 'node:assert/strict';
import {foldersFor} from '../src/lib/noteFolders.ts';

const type={id:'location',subtypes:['World','Region','Settlement','Tavern','Pass']};
const place=(id,subtype,parent_id=null)=>({id,title:id,type_id:'location',subtype,parent_id});

test('A place sits in the folder for its kind, however deep it is in the world',()=>{
  const pages=[place('Obojima','World'),place('Arbora','Region','Obojima'),place('Toggle','Settlement','Arbora'),
    place('Iron Ore','Tavern','Toggle'),place('Way Gate','Pass','Toggle'),place('Nameless','','Toggle')];
  const filed=Object.fromEntries(foldersFor('location',type,pages).filter(f=>f.pages.length).map(f=>[f.label,f.pages.map(p=>p.id)]));
  assert.deepEqual(filed,{Worlds:['Obojima'],Regions:['Arbora'],Settlements:['Toggle'],Buildings:['Iron Ore'],Routes:['Way Gate'],Unsorted:['Nameless']});
});
