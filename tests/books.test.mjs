import test from 'node:test';
import assert from 'node:assert/strict';
import {NEW_KINDS,besideOthers,coverOf,joinPath,kindOf,leatherOf,listsGroup,modulesWithout,safeFolder,titleOf} from '../src/lib/books.ts';
import {COVER_FONTS,coverDesign,fontOf,LOOKS,PLAIN_COVER,wear,titleShare} from '../src/lib/coverDesign.ts';
import {CORE_MODULES,readOff} from '../src/lib/modules/core.ts';
import {written} from '../src/lib/sessions.ts';

test('Only Campaign and One-shot can be created, but existing mini adventures keep their kind',()=>{
  assert.deepEqual(NEW_KINDS.map(k=>k.id),['campaign','oneshot']);
  assert.equal(kindOf({kind:'adventure'}),'adventure');
  assert.notEqual(safeFolder('Deleted campaigns'),'Deleted campaigns');
  assert.equal(safeFolder('CON.txt'),'_CON.txt');
});

test('A world from before books is a campaign with everything standard on',()=>{
  assert.equal(kindOf({name:'Old',purpose:'A game or one-shot'}),'campaign');
  assert.equal(kindOf({kind:'nonsense'}),'campaign');
  assert.deepEqual(readOff(undefined,'campaign'),['wayfarer']);
  assert.ok(listsGroup('campaign','lore',0));
});
test('Shorter books start with less, and the DM has the last word',()=>{
  assert.ok(readOff(undefined,'oneshot').includes('timeline'));
  assert.deepEqual(readOff([],'oneshot').sort(),['cartography','wayfarer']);
  assert.deepEqual(readOff(['dice'],'oneshot').sort(),['cartography','dice','wayfarer']);
  assert.equal(readOff(undefined,'oneshot').includes('vtt'),false);
  assert.equal(readOff(undefined,'adventure').includes('cartography'),false);
  for(const kind of ['adventure','oneshot'])for(const id of modulesWithout(kind))assert.ok(CORE_MODULES.some(m=>m.id===id),id);
  assert.ok(!listsGroup('oneshot','lore',0));
  for(const key of ['location','character','item','creature','lore'])assert.ok(!listsGroup('oneshot',key,3),key+' stays out of a one-shot');
  assert.ok(listsGroup('oneshot','session',0));
  assert.ok(listsGroup('oneshot','quest',1));
  assert.ok(listsGroup('adventure','lore',1)&&listsGroup('adventure','location',0));
});
test('Covers fall back to a painting that stays the same',()=>{
  const asset=p=>'asset://'+p;
  assert.equal(coverOf({cover:'a.webp',banner:'b.webp'},'X',asset),'asset://a.webp');
  assert.equal(coverOf({banner:'data:image/webp;base64,x'},'X',asset),'data:image/webp;base64,x');
  assert.match(coverOf({},'X',asset),/^\/art\/[a-z-]+\.jpg$/);
  assert.equal(coverOf({},'X',asset),coverOf({},'X',asset));
  assert.equal(leatherOf({leather:'navy'},'X'),'navy');
  assert.equal(leatherOf({leather:'pink'},'X'),leatherOf({},'X'));
});
test('A new book gets its own folder beside the last one',()=>{
  assert.equal(besideOthers(['F:\\Games\\Worlds\\First','D:\\Else']),'F:\\Games\\Worlds');
  assert.equal(besideOthers(['/home/dm/worlds/first/']),'/home/dm/worlds');
  assert.equal(besideOthers(['F:\\First']),null);
  assert.equal(besideOthers([]),null);
  assert.equal(safeFolder(' The Well: part 1/2? '),'The Well part 1 2');
  assert.equal(safeFolder('...'),'New book');
  assert.equal(safeFolder('CON'),'CON book');
  assert.equal(joinPath('F:\\Worlds','A'),'F:\\Worlds\\A');
  assert.equal(joinPath('/w/','A'),'/w/A');
  assert.equal(titleOf({folder:'F:\\Worlds\\A',found:false,settings:{}}),'A');
});
test('Only sections with writing in them are read from a one-shot',()=>{
  const body='## Premise\n\n%% What is the job? %%\n\nFind the key.\n\n## Puzzle\n\n%% two ways %%\n\n> [!read-aloud] Opening\n> \n\n## Scenes\n\n| Scene | Minutes |\n| --- | --- |\n| 1 | |\n\n### Bridge\n\nIt sways.\n\n## Climax\n';
  assert.equal(written(body),'## Premise\n\nFind the key.\n\n## Scenes\n\n### Bridge\n\nIt sways.');
  assert.equal(written('Just text'),'Just text');
  assert.equal(written('## A\n\n%% x %%'),'');
  assert.equal(written('## Loot\n\n| Item | Cost |\n| --- | --- |\n| Rope | 1 |'),'## Loot\n\n| Item | Cost |\n| --- | --- |\n| Rope | 1 |');
});
test('Cover lettering has defaults, limits and no way to break the page',()=>{
  assert.deepEqual(coverDesign(undefined),PLAIN_COVER);
  assert.deepEqual(coverDesign('nonsense'),PLAIN_COVER);
  const d=coverDesign({font:'carved',size:9999,y:-4,dim:NaN,color:'red;x',behindColor:'#123456',align:'up',bold:'yes',text:'A\nB'});
  assert.deepEqual([d.font,d.size,d.y,d.dim,d.color,d.behindColor,d.align,d.bold,d.text],['carved',260,0,PLAIN_COVER.dim,PLAIN_COVER.color,'#123456','center',true,'A\nB']);
  assert.deepEqual(coverDesign(JSON.parse(JSON.stringify(d))),d);
  assert.equal(coverDesign({font:'gone'}).font,'book');
  assert.match(fontOf(coverDesign({font:'own',ownFont:'Pap"yrus;}'})),/^"Papyrus",/);
  assert.equal(fontOf(coverDesign({font:'own'})),COVER_FONTS[0].css);
  assert.ok(titleShare('Dune')>titleShare('The Long Road Home Again and Back'));
  assert.ok(titleShare('Unquestionableness')<titleShare('Two short words ok'));
  // A larger size never breaks a word in half, but still enlarges short words.
  assert.ok(titleShare('Unquestionableness',{...PLAIN_COVER,size:260})<.09);
  assert.ok(titleShare('Ash',{...PLAIN_COVER,size:150})>titleShare('Ash'));
});
test('A ready-made look keeps the words, and how the picture sits',()=>{
  const mine={...PLAIN_COVER,text:'Mine',small:'By me',zoom:180,px:20,py:70,font:'hand',size:200};
  for(const l of LOOKS){
    const d=wear(l.design,mine);
    assert.deepEqual([d.text,d.small,d.zoom,d.px,d.py],['Mine','By me',180,20,70]);
    assert.deepEqual(coverDesign(d),d,l.id+' is within the limits');
  }
  assert.equal(wear(LOOKS[0].design,mine).size,100);
});

test('A cover is recognised by its style, and one made by hand is left alone',async()=>{
  const {sameLook}=await import('../src/lib/coverDesign.ts');
  for(const l of LOOKS)for(const o of LOOKS)assert.equal(sameLook(wear(l.design,PLAIN_COVER),wear(o.design,PLAIN_COVER)),l===o,l.id+' '+o.id);
  assert.ok(sameLook({...wear(LOOKS[1].design,PLAIN_COVER),x:3,y:4,size:200,text:'Mine'},wear(LOOKS[1].design,PLAIN_COVER)));
  const own=coverDesign({font:'script',align:'right',size:77,line:99});
  assert.ok(!LOOKS.some(l=>sameLook(wear(l.design,own),own)));
  assert.deepEqual(coverDesign(own),own);assert.deepEqual(wear(own,own),own);
});
