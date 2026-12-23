import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){try{return next(s,c)}catch(e){if(s.startsWith('.'))return next(s+'.ts',c);throw e}}});
const {withoutPrep,sections,partsOf,sharedBody,withoutEmbeds,readGuides,namesGivenAway,plain}=await import('../src/lib/guides/guide.ts');

// Every line that says HIDDEN must stay with the DM.
const leaks=[
  'Open.\n\n> [!secret] HIDDEN\n> HIDDEN',
  'Open.\n> [!secret] x\n> HIDDEN',
  'Open.\n> quote\n> [!secret] x\n> HIDDEN',
  '   > [!secret] x\n   > HIDDEN',
  '> [!DM]- HIDDEN\n> HIDDEN',
  '> [!secret] x\nHIDDEN lazy line',
  '> [!lore] Known\n> fine\n> > [!secret] x\n> > HIDDEN\n> HIDDEN lazy',
  '- item\n  > [!secret] x\n  > HIDDEN',
  '- > [!secret] x\n  > HIDDEN',
  '1. > [!gm] HIDDEN',
  '>[!secret]\n>HIDDEN\n>\n>HIDDEN',
  '> [!secret] x\n> ```\n> HIDDEN\n> ```',
  '%% HIDDEN %% fine',
  '%%\n## HIDDEN\nHIDDEN\n%%',
  'fine %% HIDDEN never closed\n\nHIDDEN',
  '<!-- HIDDEN\nHIDDEN -->',
  '> [!encounter] x\n> HIDDEN',
  '> [!clue] HIDDEN',
  '> [!room] HIDDEN',
  '> [!made-up-kind] HIDDEN',
  '> [!secret] x\r\n> HIDDEN\r\n',
];
test('nothing written for the DM gets through',()=>{
  for(const md of leaks)assert.doesNotMatch(withoutPrep(md),/HIDDEN/,JSON.stringify(md));
});
test('what is around a secret stays',()=>{
  assert.match(withoutPrep('> [!secret] x\n> no\n\nAfter'),/After/);
  assert.match(withoutPrep('> [!secret] x\n> no\n> [!lore] Told\n> yes'),/yes/);
  assert.match(withoutPrep('> [!lore] A\n> one\n> > [!secret] x\n> > no\n>\n> two'),/one\n>\n> two/);
  assert.match(withoutPrep('> [!secret] x\n> no\n## Next\nyes'),/## Next\nyes/);
  assert.match(withoutPrep('> [!read-aloud] A\n> The door opens.'),/The door opens/);
});
const page={subtype:'Villain',banner:'assets/a.webp',summary:'Runs the mill.',props:{role:'Miller',faction:'[[The Hand|a guild]]',hp:null,tags:['[[A]]','b']},
  body:'Before.\n\n## Look\nTall.\n\n### Voice\nLow.\n\n## Goals\nWorld domination.\n\n```\n# not a heading\n```\n## Look\nAgain.'};
const fields=[{key:'role',label:'Role'},{key:'faction',label:'Faction'},{key:'hp',label:'HP'},{key:'tags',label:'Tags'}];
test('a note is split at its headings',()=>{
  const s=sections(page.body);
  assert.deepEqual(s.map(x=>x.name),['Opening','Look','Voice','Goals']);
  assert.match(s[3].body,/# not a heading/);
  assert.match(s[1].body,/Tall[\s\S]*Again/);
  assert.equal(sections('## Voice\nA')[0].id===s[2].id,false,'the same name elsewhere is another section');
});
test('only ticked parts are shared, and a parent does not bring its children',()=>{
  const parts=partsOf(page,fields),look=parts.find(p=>p.name==='Look').id;
  assert.deepEqual(parts.filter(p=>p.kind==='fact').map(p=>p.name+':'+p.text),['Role:Miller','Faction:a guild']);
  const shared=sharedBody(parts,[look]);
  assert.match(shared,/## Look[\s\S]*Tall/);
  assert.doesNotMatch(shared,/Low|domination|Before/);
  assert.equal(sharedBody(parts,[]),'');
  assert.equal(sharedBody(partsOf({...page,body:'## Appearance\nTall.'},fields),[look]),'','a renamed section is not shared until it is ticked');
});
test('embedded notes turn into links, pictures stay',()=>{
  assert.equal(withoutEmbeds('![[Plan#Trap|x]]![[Hidden one]] ![[map.png|300]]',t=>t==='Plan'),'[[Plan]] ![[map.png|300]]');
  assert.equal(plain('**The** [[Mill#Cellar|old mill]]'),'The old mill');
});
test('a real name that slips into the text is reported',()=>{
  const e=[{real:'Mira Vane',shown:'The Stranger'},{real:'Ash',shown:'Old Man'},{real:'Same',shown:'Same'}];
  assert.deepEqual(namesGivenAway(e,'They met mira vane near the ashes. Same.'),['Mira Vane']);
});
test('damaged settings never break the list',()=>{
  assert.deepEqual(readGuides('x'),[]);
  const [g]=readGuides([null,{id:'a',look:'neon',entries:[{id:'e',parts:'all'},null],maps:3}]);
  assert.equal(g.look,'sourcebook');assert.deepEqual(g.entries,[{id:'e',parts:[]}]);assert.deepEqual(g.maps,[]);
});

const {ofTheWorld,typeKeys,describes,inOrder,chapterAt,chapterKey}=await import('../src/lib/guides/world.ts');
const {STARTER_TYPES}=await import('../src/lib/seed.ts');
test('only notes about the world are offered',()=>{
  const keys=typeKeys(STARTER_TYPES),note=(id,type_id,subtype='',parent_id=null)=>({id,type_id,subtype,parent_id});
  const all=[note('city','location','City'),note('inn','location','Tavern','city'),note('cellar','location','','inn'),note('shelf','location','Landmark','cellar'),note('crypt','location','Crypt'),
    note('q','quest'),note('s','session'),note('n','notepad'),note('hero','character','Party member'),note('god','character','Deity'),note('l','lore'),note('own','my-type'),note('a','location','','b'),note('b','location','','a')];
  const by=new Map(all.map(n=>[n.id,n]));
  assert.deepEqual(all.filter(n=>ofTheWorld(n,keys,by)).map(n=>n.id),['city','inn','god','l','own','a','b']);
});
test('details that track the game are never offered',()=>{
  for(const [key,label] of [['status','Status'],['state','Status'],['attitude','Attitude'],['hp_max','Max HP'],['owner','Owner'],['tags','Tags']])assert.equal(describes({key,label}),false,key);
  for(const [key,label] of [['region','Region'],['deity','Deity'],['fc-date','In-world date'],['population','Population']])assert.equal(describes({key,label}),true,key);
});
test('headings for prep stay out with everything under them',()=>{
  assert.deepEqual(sections('## History\nOld.\n\n## Rooms\nx\n### Cellar\ny\n## Hooks\nz\n## Roads\nr').map(s=>s.name),['History','Roads']);
});
test('a callout can be shared without the section around it',()=>{
  const body='## Past\nMINE\n\n> [!lore] The Flood\n> Water rose.\n> > [!secret] x\n> > HIDDEN\n\n> [!quote]\n> It was cold.\n\n> [!secret] x\n> HIDDEN';
  const parts=partsOf({...page,body},[]),boxes=parts.filter(p=>p.kind==='callout');
  assert.deepEqual(boxes.map(p=>p.name),['The Flood','Quote']);
  const one=sharedBody(parts,[boxes[0].id]);
  assert.match(one,/Water rose/);assert.doesNotMatch(one,/HIDDEN|MINE|cold|## Past/);
  assert.equal(sharedBody(parts,['s:/past',boxes[0].id]).split('Water rose').length,2,'not twice when its section is ticked too');
  const more=partsOf({...page,body:body.replace('It was cold','They lied')},[]);
  assert.equal(sharedBody(more,[boxes[1].id]),'','an untitled callout that now says something else is not shared');
});
test('chapters and pages follow the world',()=>{
  const sort=(key,list)=>list.sort((a,b)=>inOrder(key,a,b)).map(x=>x.title);
  assert.deepEqual(sort('location',[{title:'Mill',subtype:'Landmark'},{title:'Zed',subtype:'Kingdom'},{title:'Ash',subtype:'City'}]),['Zed','Ash','Mill']);
  assert.deepEqual(sort('event',[{title:'A',subtype:''},{title:'B',subtype:'',date:'900-1-1'},{title:'C',subtype:'',date:'-20-3-4'},{title:'D',subtype:'',date:'1000-01-01'},{title:'0',subtype:''}]),['C','B','D','0','A']);
  assert.equal(chapterKey('character','Deity'),'gods');assert.ok(chapterAt('location')<chapterAt('gods')&&chapterAt('gods')<chapterAt('character'));
});
test('an old name for the wiki is updated',()=>assert.equal(readGuides([{id:'a',title:'Test world: Player Guide'}])[0].title,'Test world Wiki'));
