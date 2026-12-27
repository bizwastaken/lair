import test from 'node:test';
import assert from 'node:assert/strict';
import {soundPage} from '../src/lib/tools/soundPage.ts';

const folder=(name,n)=>({name,key:name,playlists:[],tracks:Array.from({length:n},(_,i)=>({name:name+' '+i,rel:name+'/'+i}))});
const groups=[folder('Storm',49),folder('Forest',52)];

test('Soundbar pages keep their folders, including a folder crossing a page boundary',()=>{
  const pages=[0,1,2].map(i=>soundPage(groups,'',i));
  assert.deepEqual(pages.map(p=>[p.start,p.end,p.count]),[[0,48,101],[48,96,101],[96,101,101]]);
  assert.deepEqual(pages[1].sections.map(s=>[s.group.name,s.total,s.rows.length]),[['Storm',49,1],['Forest',52,47]]);
  assert.deepEqual(pages.flatMap(p=>p.sections.flatMap(s=>s.rows.map(r=>r.key))),groups.flatMap(g=>g.tracks.map(t=>t.rel)));
});

test('Filtering a channel ignores case and clamps empty or shortened pages',()=>{
  const hits=soundPage(groups,'  fOREst 50 ',2);
  assert.equal(hits.page,0);
  assert.equal(hits.sections[0].rows[0].key,'Forest/50');
  assert.deepEqual(soundPage(groups,'missing',2).sections,[]);
  assert.equal(soundPage([], '',-1).page,0);
});

test('A subfolder can play in order or show only the matching song',()=>{
  const group={...folder('Library',0),playlists:[{name:'Calm',key:'queue',tracks:folder('Theme',2).tracks}]};
  const keys=q=>soundPage([group],q,0).sections.flatMap(s=>s.rows.map(r=>r.key));
  assert.deepEqual(keys('calm'),['queue','Theme/0','Theme/1']);
  assert.deepEqual(keys('theme 1'),['Theme/1']);
});
