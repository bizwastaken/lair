import test from 'node:test';
import assert from 'node:assert/strict';
import {labelBox,labelLayout} from '../src/lib/maps/cartography.ts';
import {relink,relinkCards,relinkPins,relinkText,unlinkable} from '../src/lib/links.ts';
import {pictureLines,pictureName,pastedPictures} from '../src/lib/editor/pastePicture.ts';

const sides=['below','right','left','above'];
const meet=(a,b)=>a.l<b.r&&a.r>b.l&&a.t<b.b&&a.b>b.t;

test('a name with no room below its marker goes to another side, and no two names meet',()=>{
  const dots=Array.from({length:30},(_,i)=>({id:'p'+i,title:'Place number '+i,x:100+(i%6)*120,y:100+Math.floor(i/6)*34,size:10,dot:true,text:11,priority:i%7?0:1}));
  const below=labelLayout(dots,13),around=labelLayout(dots,13,false,sides);
  assert.ok(around.size>below.size,around.size+' names, up from '+below.size);
  const boxes=dots.filter(d=>around.has(d.id)).map(d=>labelBox(d,13,false,around.get(d.id)));
  boxes.forEach((a,i)=>boxes.slice(i+1).forEach(b=>assert.ok(!meet(a,b))));
  for(const box of boxes)for(const d of dots)assert.ok(!meet(box,{l:d.x-5,r:d.x+5,t:d.y-5,b:d.y+5}));
});

test('moving the map does not move names to other sides',()=>{
  const dots=Array.from({length:20},(_,i)=>({id:'p'+i,title:'Town '+i,x:(i*73)%500,y:(i*41)%300,size:10,dot:true,priority:0}));
  const moved=dots.map(d=>({...d,x:d.x+1234,y:d.y-777}));
  assert.deepEqual([...labelLayout(dots,13,false,sides)],[...labelLayout(moved,13,false,sides)]);
});

test('links follow a renamed note and keep their heading and wording',()=>{
  const text='[[Jenny]], [[jenny |She]], [[Jenny#Past|then]], ![[Jenny]], [[Jenny Wren]] and Jenny';
  assert.equal(relinkText(text,'Jenny','Jenny Vale'),'[[Jenny Vale]], [[Jenny Vale|She]], [[Jenny Vale#Past|then]], ![[Jenny Vale]], [[Jenny Wren]] and Jenny');
  // A dollar sign in a name is only a dollar sign.
  assert.equal(relinkText('[[A]]','a','$& Co'),'[[$& Co]]');
  for(const bad of ['A|B','A#B','[A','A]'])assert.ok(unlinkable(bad));
  assert.ok(!unlinkable("Old Marlow's (inn)"));
});

test('saved values are left untouched when nothing in them links to the note',()=>{
  const value={a:['[[Bo]]',1,null],b:{c:'Jenny'}};
  assert.equal(relink(value,'Jenny','Jenny Vale'),value);
  assert.deepEqual(relink({a:['[[Jenny]]',1]},'Jenny','Jenny Vale'),{a:['[[Jenny Vale]]',1]});
});

test('replies stay with a thread whose line names the renamed note',()=>{
  const key=text=>JSON.stringify(['n1','Task',text]);
  const next=relink({[key('Ask [[Jenny]]')]:{title:'Ask [[Jenny]]',posts:[{id:'1',text:'done'}]}},'Jenny','Jenny "Jen" Vale');
  assert.deepEqual(next,{[key('Ask [[Jenny "Jen" Vale]]')]:{title:'Ask [[Jenny "Jen" Vale]]',posts:[{id:'1',text:'done'}]}});
});

test('board cards and older map places follow too, but places that know their note do not change',()=>{
  assert.deepEqual(relinkCards([{type:'file',file:'Jenny'},{type:'text',text:'[[Jenny]]'},{type:'file',file:'Bo'}],'Jenny','Vale'),
    [{type:'file',file:'Vale'},{type:'text',text:'[[Vale]]'},{type:'file',file:'Bo'}]);
  const pins=[{title:'[[jenny]]'},{title:'Jenny'},{title:'Jenny',pageId:'x'},{}];
  assert.ok(relinkPins(pins,'Jenny','Vale'));
  assert.deepEqual(pins,[{title:'[[Vale]]'},{title:'Vale'},{title:'Jenny',pageId:'x'},{}]);
  assert.ok(!relinkPins(pins,'Jenny','Vale'));
});

test('a pasted picture gets a line to itself, inside the list or quote it was pasted in',()=>{
  assert.equal(pictureLines(['pictures/a.webp'],'',''),'![[pictures/a.webp]]\n');
  assert.equal(pictureLines(['pictures/a.webp'],'She said ','goodbye'),'\n\n![[pictures/a.webp]]\n\n');
  assert.equal(pictureLines(['a.png','b.png'],'',''),'![[a.png]]\n\n![[b.png]]\n');
  assert.equal(pictureLines(['a.png'],'- ',''),'![[a.png]]\n');
  assert.equal(pictureLines(['a.png'],'> Hello',''),'\n> \n> ![[a.png]]\n> ');
});

test('copied text wins over the picture that comes with it, and pictures get useful names',()=>{
  const file=type=>({type,name:'x'});
  const data=(text,...types)=>({getData:()=>text,files:types.map(file)});
  assert.equal(pastedPictures(data('Words','image/png')).length,0);
  assert.equal(pastedPictures(data('','image/png','text/html')).length,1);
  assert.equal(pastedPictures(null).length,0);
  const day=new Date(2026,11,7);
  assert.equal(pictureName('image.png',day),'Picture 2026-12-07');
  assert.equal(pictureName('',day),'Picture 2026-12-07');
  assert.equal(pictureName('Jenny at the inn.jpg',day),'Jenny at the inn');
});
