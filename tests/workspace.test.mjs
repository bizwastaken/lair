import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reorder, takeTab, emptyTabs, selectTab, mergeTabs, restoreTabs, closeTab } from '../src/lib/noteTabs.ts';
import { collectLinks, rolesFor, describeRelation, suggestedRole, directoryCounts, needsDirectory, matchesDirectory } from '../src/lib/connections.ts';
import { readDraft, sessionTitle, planNote, openTasks, outline, glance, sessionDesk } from '../src/lib/sessionPlan.ts';
import { cues } from '../src/lib/callouts.ts';

test('reorder, move across panes and merge without duplicate editors',()=>{
  const t=emptyTabs();
  for(const id of ['a','b','c'])selectTab(t,id,'main');
  selectTab(t,'c','main','a');
  assert.deepEqual(t.main,['c','a','b']);
  selectTab(t,'c','side');
  assert.equal(t.active,'a');
  selectTab(t,'a','side','c');
  assert.equal(t.active,'b');
  assert.deepEqual(t.side,['a','c']);
  mergeTabs(t);
  assert.deepEqual(t.main,['b','a','c']);
  assert.equal(t.active,'b');
  assert.equal(t.beside,null);
});

test('reopen on the correct side and never resurrect deleted or locked notes',()=>{
  const t=emptyTabs();
  selectTab(t,'a','main');
  selectTab(t,'b','side');
  t.locked=['a'];
  closeTab(t,'a');
  assert.equal(t.active,'a');
  closeTab(t,'b');
  const last=t.closed.at(-1);
  selectTab(t,last.id,last.pane);
  assert.equal(t.beside,'b');
  assert.equal(t.closed.length,0);
  closeTab(t,'a',true);
  assert.deepEqual(t.locked,[]);
  assert.equal(t.closed.length,0);
});

test('restoring a workspace discards missing pages and duplicate IDs',()=>{
  const pages=new Map([['a',{}],['b',{}]]);
  assert.deepEqual(restoreTabs('{',pages),emptyTabs());
  const t=restoreTabs(JSON.stringify({main:['b','b','x'],side:['b','a'],beside:'x',active:'b',locked:['a','x']}),pages);
  assert.deepEqual(t,{main:['b'],side:['a'],beside:'a',active:'b',closed:[],locked:['a']});
});

test('the simple planner saves only what was written and suggests an unused title',()=>{
  const pages=new Map([['session 3',{id:'3'}]]);
  const draft=readDraft(null,pages,'1492-01-02');
  assert.equal(draft.body,'');
  draft.body='Next session\n\n- [[A]]';
  const note=planNote(draft,sessionTitle(2,pages),[]);
  assert.equal(note.title,'Session 4');
  assert.equal(note.subtype,'');
  assert.equal(note.body,draft.body);
  assert.deepEqual(readDraft(draft,pages,'1492-01-03'),draft);
});

test('older planner drafts retain dates, ordered scenes, GM cues, tasks and quest links',()=>{
  const plan={day:'1492-01-01',opening:'Recap'};
  Object.assign(plan,{title:'  A  ',refs:['x','b','c'],scenes:[{text:'First'},{text:''},{text:'Second'}],
    tasks:[{text:'Done',done:true},{text:'Next',done:false}],secrets:'Clue 1\n\nClue 2'});
  const pages=new Map([['b',{title:'B',type_id:'quest'}],['c',{title:'C',type_id:'item'}]]);
  const draft=readDraft(plan,pages,'1492-01-02');
  assert.match(draft.body,/Recap/);
  const note=planNote(draft,'Session 1',[pages.get('b')]);
  assert.deepEqual(note.props,{status:'Planned','fc-date':'1492-01-01',quests:['[[B]]']});
  assert.equal(note.title,'A');
  assert.match(note.body,/1\. First\n2\. Second/);
  assert.match(note.body,/- \[x\] Done\n- \[ \] Next/);
  assert.equal(cues(note.body).length,2);
  assert.ok(note.body.includes('[[C]]'));
});

test('a passing mention does not make someone a resident and a link is counted once',()=>{
  const p={id:'p',type_id:'location',title:'P'};
  const notes=[p,{id:'x',title:'X',type_id:'people',via:['location']},
    {id:'y',title:'Y',type_id:'people'},{id:'z',title:'Z',type_id:'faction',via:['base']},
    {id:'s',title:'S',type_id:'location',subtype:'Shop',parent_id:'p'}];
  const result=collectLinks(p,new Map(notes.map(row=>[row.id,row])),new Map([['people','character']]),
    notes.slice(1,4),[{a:'p',b:'x',label:'Contact'}],new Map([['p',[]],['x',[]]]));
  assert.equal(result.length,4);
  const byId=id=>result.find(row=>row.page.id===id);
  assert.equal(byId('x').group,'Residents');
  assert.equal(byId('y').mention,true);
  assert.equal(byId('z').group,'Local factions');
  assert.equal(byId('s').group,'Establishments');
});

test('planning only suggests unfinished tasks missing from this draft',()=>{
  const source=['- [ ] Check [[Map]]','- [x] Done','- [ ] Check [[Map]]','* [ ] Key','  1. [ ] Door',
    '~~~md','- [ ] Example','~~~','%%','- [ ] Prompt','%%','+ [ ] Rumour','- [ ]   '].join('\r\n');
  assert.deepEqual(openTasks(source,'- [X] Key\n- [ ] Rumour'),['Check [[Map]]','Door']);
  assert.deepEqual(openTasks(source,''),['Check [[Map]]','Key','Door','Rumour']);
});

test('relationship choices show the inverse role on the other note',()=>{
  for(const [from,to,label,other] of [
    ['character','location','Rules over','Ruled by'],
    ['character','faction','Belongs to','Has member'],
    ['character','item','Owns','Owned by'],
    ['character','character','Rivals','Rivals'],
    ['location','location','Located in','Contains'],
    ['character','location','Lives in','Has resident'],
    ['character','session','Appears in','Features'],
  ]){
    assert.equal(rolesFor(to,from).find(o=>o.text===other).label,label);
    assert.equal(describeRelation({label},to,from,true).text,other);
    assert.equal(describeRelation({label},from,to,false).text,label);
  }
  assert.equal(describeRelation({label:'Owes a favour'},'character','character',true).text,'Owes a favour');
  assert.equal(suggestedRole({subtype:'Town'},{subtype:'Shop'},rolesFor('location','location')),'Contains');
  assert.equal(suggestedRole({},{},rolesFor('character','character')),'');
});

test('settlement properties and named relationships populate both ends without guessing from mentions',()=>{
  const town={id:'a',title:'Town',type_id:'location',subtype:'Town'};
  const npc={id:'b',title:'Resident',type_id:'character'};
  const shop={id:'c',title:'Market',type_id:'location',subtype:'Shop'};
  const guild={id:'d',title:'Guild',type_id:'faction'};
  const pages=new Map([town,npc,shop,guild].map(p=>[p.id,p]));
  const edges=[{a:'b',b:'a',label:'Lives in'},{a:'c',b:'a',label:'Located in'},{a:'d',b:'a',label:'Based in'}];
  const groups=(page,back,edges,props=[])=>collectLinks(page,pages,new Map(),back,edges,new Map(props)).map(l=>l.group);
  assert.deepEqual(groups(town,[npc],edges),['Establishments','Local factions','Residents']);
  assert.deepEqual(groups(town,[],[],[['b',['residents']],['c',['services']],['d',['factions']]]),['Establishments','Local factions','Residents']);
  assert.deepEqual(groups(npc,[],edges),['Residence']);
  assert.deepEqual(groups(shop,[{...town,via:['services']}],[]),['Part of']);
  assert.deepEqual(groups(guild,[],edges),['Headquarters']);
  assert.deepEqual(groups(town,[npc],[]),['Mentioned in']);
});

test('scenes are separate from sessions and duplicate references collapse',()=>{
  const npc={id:'a',title:'Person',type_id:'character'};
  const session={id:'b',type_id:'session',title:'Day one'};
  const scene={id:'c',type_id:'session',title:'Prologue',subtype:'Scene'};
  const pages=new Map([npc,session,scene].map(p=>[p.id,p]));
  const linked=collectLinks(npc,pages,new Map(),[session,scene],[{a:'a',b:'b',label:'Appears in'}],new Map([['b',[]]]));
  assert.deepEqual(linked.map(l=>l.group),['Scenes','Session appearances']);
});

test('small locations fit inline and dense locations use a fixed number of directory sections',()=>{
  const links=['Residents','Residents','Residents','Local factions','Establishments','Establishments'].map(group=>({group}));
  assert.equal(needsDirectory(links),false);
  assert.equal(needsDirectory([...links,{group:'Establishments'}]),true);
  assert.equal(needsDirectory(Array(4).fill(links[0])),true);
  assert.equal(needsDirectory(['Residents','Local factions','Places within','Settlements'].map(group=>({group}))),true);
  const city=[...Array(480).fill(links[0]),...links,{group:'Places within'},{group:'Settlements'},
    {group:'Local quests'},{group:'Mentioned in',mention:true}];
  assert.deepEqual(directoryCounts(city),[
    {key:'Residents',count:483},{key:'Factions',count:1},{key:'Places',count:4},{key:'Other',count:1},{key:'Mentions',count:1}
  ]);
});

test('directory search combines title, subtype, summary and relationship terms',()=>{
  const link={page:{title:'Old Crow',subtype:'Tavern',summary:'Ask for the map.'},group:'Establishments',reason:'Located in'};
  assert.ok(matchesDirectory(link,'  map  CROW tavern  '));
  assert.ok(matchesDirectory(link,'located'));
  assert.ok(!matchesDirectory(link,'map tower'));
});

test('deleting a note clears both panes, stale selections, pins and reopen history',()=>{
  const t={...emptyTabs(),main:['a','gone','b'],side:['gone','c'],active:'gone',beside:'gone',locked:['gone','c'],closed:[{id:'gone',pane:'side'}]};
  closeTab(t,'gone',true);
  assert.deepEqual(t,{main:['a','b'],side:['c'],active:'b',beside:'c',locked:['c'],closed:[]});
  t.main=[];
  closeTab(t,'b',true);
  assert.equal(t.active,null);
});

import { personalGoal } from '../src/lib/partyGoals.ts';
test('party goals surface active lines and aliases from a character note',()=>{
  const body='## Goals\n- [x] Done\n- [ ] Find [[Aster|the guide]]\n## Notes\nStay here';
  assert.equal(personalGoal({props:{},body}),'Find the guide');
  assert.equal(personalGoal({props:{objective:'Keep watch'},body}),'Keep watch');
});

import {BUILTIN_TEMPLATES} from '../src/lib/templates.ts';
import {noteThreads} from '../src/lib/threads.ts';
test('an untouched party member note adds no goals or threads, and hooks stay out of player view',()=>{
  const {body}=BUILTIN_TEMPLATES.find(t=>t.subtype==='Party member');
  const goal=b=>personalGoal({props:{},body:b});
  assert.equal(goal(body),'');
  assert.deepEqual(noteThreads(body),[]);
  assert.equal(goal(body.replace('**Long-term**\n\n- [ ] ','**Long-term**\n\n- [ ] Rebuild the inn')),'Rebuild the inn');
  assert.equal(goal(body.replace('haunt them? %%','haunt them? %%\nA broken oath')),'A broken oath');
  const hooks=body.split('## Hooks for the DM')[1].split('\n## ')[0];
  assert.ok(hooks.includes('Loves:'));
  assert.ok(hooks.trim().split('\n').slice(1).filter(Boolean).every(line=>line.startsWith('>')));
});
test('A session outline lists only headings with writing under them',()=>{
  const body='Opening\n## Quest Board\n%%? Which quest? %%\n\n## Strong Start\n%%? What interrupts? %%\nA knock\n\n> [!read-aloud] Opening\n> \n\n## Scenes\n| | |\n| --- | --- |\n\n### The gate\n- Guards\n```\n## Code\n```\n## NPCs\n> [!secret] Truth\n> Hidden';
  assert.deepEqual(outline(body),['Strong Start','The gate','NPCs']);
  assert.deepEqual(outline(''),[]);
  assert.deepEqual(glance('- [[The gate|Gate]]\n\n- [ ] Print the map\n%%? Prompt %%'),['Gate','Print the map']);
  assert.deepEqual(glance('Loose line\n## Scene\nText'),['Scene']);
});
test('The next session is the planned one, and the last is the latest already played',()=>{
  const pages=['C','B','A'].map(id=>({id,title:id}));
  const desk=sessionDesk(pages,[['A','Done',''],['B','',''],['C',' Planned ','## X']]);
  assert.equal(desk.next.page.id,'C');
  assert.equal(desk.last.page.id,'B');
  assert.deepEqual(sessionDesk(pages,[]),{next:undefined,last:undefined});
});

test('a dragged tab lands where it is dropped, and a popped one leaves the tabs',()=>{
  assert.deepEqual(reorder(['a','b','c'],'c','a'),['c','a','b']);
  assert.deepEqual(reorder(['a','b','c'],'a',null),['b','c','a']);
  assert.deepEqual(reorder(['a','b','c'],'b','b'),['a','b','c']);
  assert.deepEqual(reorder(['a'],'new','gone'),['a','new']);
  const t=emptyTabs();
  for(const id of ['a','b'])selectTab(t,id,'main');
  selectTab(t,'s','side');
  assert.equal(takeTab(t,'b'),'main');
  assert.deepEqual([t.main,t.active,t.closed],[['a'],'a',[]]);
  assert.equal(takeTab(t,'s'),'side');
  assert.equal(t.beside,null);
});
