import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CHARACTER_KINDS,missingCharacterKinds,missingAtlasKinds,SESSION_BODY,starterBody,STARTER_TYPES,QUICK_TYPES,cardTypeAdditions} from '../src/lib/seed.ts';
import {BUILTIN_TEMPLATES} from '../src/lib/templates.ts';
import {characterFolder,foldersFor,noteKinds,creationFolders,matchingKinds} from '../src/lib/noteFolders.ts';
import {connections, relationTree} from '../src/lib/webs/relations.ts';

test('note creation offers actual folders, including campaign kinds, without unfiled or legacy options',()=>{
  const folders=id=>creationFolders(id,STARTER_TYPES.find(t=>t.id===id),[
    {type_id:id,subtype:'',id:'old'}, {type_id:'location',subtype:'Sanctuary',id:'custom'}
  ]);
  assert.deepEqual(matchingKinds(folders('location'),'settlements city'),[{label:'Settlements',kind:'City'}]);
  assert.deepEqual(matchingKinds(folders('faction'),'guilds'),[{label:'Guilds',kind:'Guild'}]);
  assert.deepEqual(matchingKinds(folders('location'),'sanctuary'),[{label:'Sanctuary',kind:'Sanctuary'}]);
  assert.deepEqual(matchingKinds(folders('faction'),'sanctuary'),[]);
  assert.deepEqual(matchingKinds(folders('character'),'').map(c=>c.kind).sort(),[...CHARACTER_KINDS].sort());
  assert.deepEqual(folders('session'),[]);
  for(const type of STARTER_TYPES.filter(t=>t.id!=='session')){
    const choices=matchingKinds(folders(type.id),'');
    assert.ok(choices.length>0,type.id);
    assert.ok(choices.every(c=>c.kind&&c.label!=='Unsorted'));
  }
});

test('all eight card groups and 27 quick subtypes are ready for new worlds',()=>{
  assert.deepEqual(Object.keys(QUICK_TYPES),['character','ecology','event','faction','item','location','lore','species']);
  assert.equal(Object.values(QUICK_TYPES).flat().length,27);
  for(const [id,names] of Object.entries(QUICK_TYPES)){
    const type=STARTER_TYPES.find(t=>t.id===id);
    assert.ok(type);
    for(const name of names){
      assert.ok(type.subtypes.includes(name));
      assert.equal(BUILTIN_TEMPLATES.filter(t=>t.typeId===id&&t.subtype===name).length,1,name);
    }
  }
  assert.deepEqual(cardTypeAdditions(STARTER_TYPES),[]);
});
test('existing campaigns keep user fields, names, types, ordering and case',()=>{
  const custom={...STARTER_TYPES[0],name:'People',subtypes:['mage','Scout'],body_template:'Custom',sort:22};
  const existing=[custom,{...custom,id:'eco-123',name:'Ecology',subtypes:['Mushrooms']}];
  const update=cardTypeAdditions(existing);
  assert.deepEqual(update.find(t=>t.id==='character'),{...custom,subtypes:['mage','Scout','NPC','Merchant','Patron']});
  assert.deepEqual(update.find(t=>t.id==='eco-123').subtypes,['Mushrooms','Flora','Fauna']);
  assert.ok(!update.find(t=>t.id==='ecology'));
  assert.ok(update.find(t=>t.id==='species').sort>22);
  assert.deepEqual(custom.subtypes,['mage','Scout']);
  assert.deepEqual(cardTypeAdditions(update),[]);
});
test('tree follows relationships in either direction, nests pages, and stops at cycles',()=>{
  const pages=[{id:'a'},{id:'b'},{id:'c',parent_id:'b'},{id:'d'}];
  const graph=connections(pages,[{a:'a',b:'b',label:'Leads'}],[['b','a'],['c','d'],['d','b'],['b','gone']]);
  assert.equal(graph.get('b').get('a'),'← Leads');
  assert.equal(graph.get('b').get('c'),'Contains');
  assert.equal(relationTree(graph,'a',1).nodes.length,2);
  const tree=relationTree(graph,'a',3);
  assert.equal(tree.nodes.length,4);
  assert.equal(new Set(tree.nodes.map(n=>n.id)).size,4);
  assert.equal(tree.paths.length,3);
});

test('starter folders use single words and sessions have no subfolders',()=>{
  for(const t of STARTER_TYPES){
    const folders=foldersFor(t.id,t,[]);
    if(t.id==='session'){assert.deepEqual(folders,[]);continue}
    assert.ok(folders.length,t.name);
    for(const f of folders)assert.doesNotMatch(f.label,/[&\s]/);
    const kinds=folders.flatMap(f=>f.kinds);
    for(const kind of noteKinds(t)){
      if(t.id==='character'&&kind==='Party member')continue;
      assert.equal(kinds.filter(s=>s===kind).length,1,kind);
    }
  }
  const character=STARTER_TYPES.find(t=>t.id==='character');
  assert.deepEqual(foldersFor('character',character,[],true)[0].kinds,['Party member']);
  assert.deepEqual(foldersFor('notepad',{subtypes:['Idea','Clue','Rumour','Reminder']},[]).map(f=>f.label),
    ['Ideas','Clues','Rumours','Reminders']);
});

test('atlas folders list every page by kind, with custom kinds and untyped notes accessible',()=>{
  const location=STARTER_TYPES.find(t=>t.id==='location');
  const pages=[
    {id:'a',subtype:'Town'},
    {id:'b',subtype:'Tavern',parent_id:'a'},
    {id:'c',subtype:'city'},
    {id:'d',subtype:'Fort'},
    {id:'e',subtype:''}
  ];
  const folders=foldersFor('location',location,pages);
  const ids=label=>folders.find(f=>f.label===label).pages.map(p=>p.id);
  assert.deepEqual(ids('Settlements'),['a','c']);
  assert.deepEqual(ids('Buildings'),['b']);
  assert.deepEqual(ids('Fort'),['d']);
  assert.deepEqual(ids('Unsorted'),['e']);
  assert.deepEqual(foldersFor('location',location,[pages[1]]).find(f=>f.label==='Buildings').pages,[pages[1]]);
});

test('Hero files under NPCs, other archetypes have folders, while Party and custom groups stay separate',()=>{
  const type={...STARTER_TYPES[0],subtypes:['NPC','Hero','Villain','Mage','Merchant','Patron','Party member','Scout']};
  const pages=type.subtypes.concat('').map((subtype,i)=>({id:String(i),subtype}));
  const folders=foldersFor('character',type,pages);
  assert.deepEqual(noteKinds(type),['NPC','Villain','Mage','Merchant','Patron','Party member','Scout']);
  assert.deepEqual(folders.map(f=>f.label),['NPCs','Villains','Patrons','Merchants','Scholars','Scout']);
  assert.deepEqual(folders[0].pages.map(p=>p.subtype),['NPC','Hero','']);
  assert.deepEqual(foldersFor('character',type,pages,true)[0].pages.map(p=>p.subtype),['Party member']);
  assert.equal(folders.flatMap(f=>f.pages).length,pages.length-1);
});

test('atlas additions respect older removals and case, session defaults leave custom notes alone',()=>{
  const extra=missingAtlasKinds(['empire','TOWER','Shrine'],true);
  assert.equal(extra.length,14);assert.ok(!extra.includes('Forest'));assert.ok(extra.includes('World'));
  assert.equal(starterBody({body_template:'## Custom'},true),'## Custom');
  assert.deepEqual([...SESSION_BODY.matchAll(/^## (.+)$/gm)].map(m=>m[1]),['Log','Learned','Gained','Next Time']);
  assert.deepEqual(noteKinds({id:'session',subtypes:['Recap','Interlude','Preparation','Scene']}),['Scene']);
});

test('every character archetype has a folder and one starter card, and older campaigns gain only what is missing',()=>{
  for(const kind of CHARACTER_KINDS){
    assert.notEqual(characterFolder(kind),kind,kind);
    if(kind!=='NPC')assert.equal(BUILTIN_TEMPLATES.filter(t=>t.typeId==='character'&&t.subtype===kind).length,1,kind);
  }
  assert.equal(characterFolder('Scout'),'Scout');
  const missing=missingCharacterKinds(['npc','Merchant','Patron','Party member','Scout']);
  assert.equal(missing.length,CHARACTER_KINDS.length-3);
  assert.ok(!missing.includes('NPC')&&missing.includes('Villain'));
});
