import test from 'node:test';
import assert from 'node:assert/strict';
import {summaryOf,withPage} from '../src/lib/pageList.ts';

const page=(id,title,props={})=>({id,type_id:'lore',title,subtype:'',parent_id:null,icon:'',banner:'',summary:'',pinned:false,created:1,updated:2,body:'text',props});
const list=['apple','Banana','cherry'].map((t,i)=>summaryOf(page('p'+i,t)));

test('a summary leaves out the text and keeps the dates',()=>{
  const s=summaryOf(page('a','A',{'fc-date':'1492-01-02',obsidian_path:null}));
  assert.equal(s.date,'1492-01-02');
  assert.equal(s.end,'');
  assert.equal(s.obsidian_path,'');
  assert.ok(!('body' in s)&&!('props' in s));
});
test('an edited note is replaced where it stands',()=>{
  const next=withPage(list,{...page('p1','Banana'),summary:'new'});
  assert.deepEqual(next.map(p=>p.title),['apple','Banana','cherry']);
  assert.equal(next[1].summary,'new');
  assert.equal(next[0],list[0]);
  assert.equal(list[1].summary,'');
});
test('new and renamed notes land in title order, whatever their capitals',()=>{
  assert.deepEqual(withPage(list,page('n','BLUE')).map(p=>p.title),['apple','Banana','BLUE','cherry']);
  assert.deepEqual(withPage(list,page('p0','Zed')).map(p=>p.title),['Banana','cherry','Zed']);
  assert.deepEqual(withPage([],page('n','Only')).map(p=>p.title),['Only']);
});
