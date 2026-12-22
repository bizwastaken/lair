import test from 'node:test';
import assert from 'node:assert/strict';
import {besideOthers,coverOf,joinPath,kindOf,leatherOf,listsGroup,modulesWithout,safeFolder,titleOf} from '../src/lib/books.ts';
import {COVER_FONTS,coverDesign,fontOf,LOOKS,PLAIN_COVER,wear,spineShare,titleShare} from '../src/lib/coverDesign.ts';
import {CORE_MODULES,readOff} from '../src/lib/modules/core.ts';
import {written} from '../src/lib/sessionPlan.ts';

test('A world from before books is a campaign with everything on',()=>{
  assert.equal(kindOf({name:'Old',purpose:'A game or one-shot'}),'campaign');
  assert.equal(kindOf({kind:'nonsense'}),'campaign');
  assert.deepEqual(readOff(undefined,'campaign'),[]);
  assert.ok(listsGroup('campaign','lore',0));
});
test('Shorter books start with less, and the DM has the last word',()=>{
  assert.ok(readOff(undefined,'oneshot').includes('timeline'));
  assert.deepEqual(readOff([],'oneshot'),[]);
  assert.deepEqual(readOff(['dice'],'oneshot'),['dice']);
  for(const kind of ['adventure','oneshot'])for(const id of modulesWithout(kind))assert.ok(CORE_MODULES.some(m=>m.id===id),id);
  assert.ok(!listsGroup('oneshot','lore',0));
  assert.ok(listsGroup('oneshot','lore',1));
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
});
test('A name on the spine shrinks to fit, but stays readable',()=>{
  assert.ok(spineShare('Dune','campaign')>spineShare('Dune','oneshot'));
  assert.ok(spineShare('The Long Road Home Again','campaign')<spineShare('Dune','campaign'));
  assert.ok(spineShare('x'.repeat(60),'oneshot')*146*1.2>=10);
  assert.ok(spineShare('The Long Road','campaign',{...PLAIN_COVER,font:'future',caps:true})<=spineShare('The Long Road','campaign'));
});
test('A ready-made look keeps the words, the picture and the spine',()=>{
  const mine={...PLAIN_COVER,text:'Mine',small:'By me',zoom:180,px:20,py:70,spineColor:'#c9a227',font:'hand',size:200};
  for(const l of LOOKS){
    const d=wear(l.design,mine);
    assert.deepEqual([d.text,d.small,d.zoom,d.px,d.py,d.spineColor],['Mine','By me',180,20,70,'#c9a227']);
    assert.deepEqual(coverDesign(d),d,l.id+' is within the limits');
  }
  assert.equal(wear(LOOKS[0].design,mine).size,100);
});
