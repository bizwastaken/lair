import test from 'node:test';
import assert from 'node:assert/strict';
import {covered,markerSize,noteKinds,noteName,noteSpot,setKind,untouched} from '../src/modules/vtt/notes.ts';
import {along,bendTo,nearest,openWall,opening,part,pieces,roundWall,wallAt,wallLength,wallPath} from '../src/modules/vtt/walls.ts';
import {crosses,sightOutline} from '../src/modules/vtt/sight.ts';

const scene={grid:12,dx:0,dy:0,snap:true},p=(x,y)=>({x,y});
const near=(a,b,by=.01)=>assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<by,JSON.stringify(a)+' is not '+JSON.stringify(b));

test('a note lands on the nearest middle, corner or side of a square',()=>{
  near(noteSpot(p(147,152),scene,900),p(150,150));
  near(noteSpot(p(108,95),scene,900),p(100,100));
  near(noteSpot(p(103,148),scene,900),p(100,150));
  near(noteSpot(p(108,95),scene,900,true),p(108,95));
  near(noteSpot(p(108,95),{...scene,snap:false},900),p(108,95));
  near(noteSpot(p(-40,2000),scene,900),p(0,900));
});
test('markers stay readable on any grid',()=>{
  assert.equal(markerSize({grid:100}),24);assert.equal(markerSize({grid:4}),42);
});
test('changing the kind only swaps headings nobody has written under',()=>{
  const n={id:'a',x:0,y:0,text:''};
  setKind(n,'trap');assert.equal(n.text,noteKinds.trap.start);assert.ok(untouched(n));
  setKind(n,'loot');assert.equal(n.text,noteKinds.loot.start);
  n.text+='Silver ring';setKind(n,'trap');assert.match(n.text,/Silver ring/);assert.equal(n.kind,'trap');
});
test('loot left empty before it had an Items heading still counts as empty',()=>{
  const n={id:'a',x:0,y:0,kind:'loot',text:'**Coins:** \n- [ ] '};
  assert.ok(untouched(n));assert.equal(noteName(n),'Loot');
  setKind(n,'lock');assert.equal(n.text,noteKinds.lock.start);
});
test('notes are named by their title, then their first line',()=>{
  assert.equal(noteName({text:'x',title:' Vault '}),'Vault');
  assert.equal(noteName({text:'\n## **Guard** [[Bo|the guard]]\nmore'}),'Guard the guard');
  assert.equal(noteName({text:'- [ ] 40 gold'}),'40 gold');
  assert.equal(noteName({kind:'trap',text:noteKinds.trap.start}),'Trap');
  assert.equal(noteName({text:'Old note from before'}),'Old note from before');
});
test('fog counts as put down when any part of the map is hidden',()=>{
  assert.equal(covered({fog:false,strokes:[]}),false);
  assert.equal(covered({fog:false,strokes:[{reveal:true}]}),false);
  assert.equal(covered({fog:false,strokes:[{reveal:false}]}),true);
  assert.equal(covered({fog:true,strokes:[]}),true);
});

const half={a:p(100,300),b:p(300,300),bend:-100};
test('a curved wall is an arc through its ends and its middle',()=>{
  near(along(half,.5),p(200,200));near(along(half,0),half.a);near(along(half,1),half.b);
  assert.ok(Math.abs(wallLength(half)-Math.PI*100)<.01);
  near(along({...half,bend:100},.5),p(200,400));
  near(along({...half,bend:-250},.5),p(200,50));
  near(along({...half,bend:30},.5),p(200,330));
  assert.match(wallPath(half),/^M100 300A100 100 0 [01] 1 300 300$/);
  assert.equal(wallPath({a:p(0,0),b:p(10,0)}),'M0 0L10 0');
});
test('the pointer decides how far a wall bends',()=>{
  assert.equal(bendTo(half.a,half.b,p(200,200)),-100);
  assert.equal(bendTo(half.a,half.b,p(230,222),25),-75);
  assert.equal(bendTo(half.a,half.b,p(200,302),25),0);
  assert.equal(bendTo(half.a,half.b,p(200,5000)),300);
});
test('part of a curve keeps lying on it',()=>{
  for(const wall of [half,{...half,bend:250},{...half,bend:-40}]){
    const cut=part(wall,.2,.7);
    near(along(cut,.5),along(wall,.45));near(cut.b,along(wall,.7));
    assert.ok(Math.abs(wallLength(cut)-wallLength(wall)/2)<.01);
  }
});
test('the nearest point is found on straight and curved walls',()=>{
  assert.ok(Math.abs(nearest(half,p(200,150)).t-.5)<1e-6);assert.ok(Math.abs(nearest(half,p(200,150)).away-50)<1e-6);
  assert.equal(nearest(half,p(90,340)).t,0);assert.equal(nearest(half,p(310,340)).t,1);
  const straight={a:p(0,0),b:p(100,0)};
  assert.equal(wallAt([{...straight,window:true},half,straight],p(50,5),20).wall,straight);
  assert.equal(wallAt([straight],p(50,50),20),undefined);
});
test('a window or door takes one square and the wall stays either side',()=>{
  const wall={a:p(0,0),b:p(400,0)};
  assert.deepEqual(opening(wall,.4,100,true),[.25,.5]);
  const cut=openWall([wall],wall,.25,.5,{window:true});
  assert.equal(cut.length,3);near(cut[1].a,p(100,0));near(cut[1].b,p(200,0));assert.ok(cut[1].window&&!cut[0].window&&!cut[2].window);
  const [from,to]=opening(half,.5,100,true),bent=openWall([half],half,from,to,{door:true,open:false});
  assert.equal(bent.length,3);near(along(bent[1],.5),p(200,200));
  assert.ok(Math.abs(bent.reduce((n,w)=>n+wallLength(w),0)-wallLength(half))<.01);
  assert.equal(openWall([half],half,.3,.3,{door:true}).length,1);
});
test('curves stop sight and movement, windows only movement',()=>{
  const round=roundWall(p(600,400),100);
  assert.ok(crosses(p(600,400),p(600,250),round));assert.ok(crosses(p(600,400),p(600,550),round));assert.ok(!crosses(p(600,400),p(600,350),round));
  const inside=sightOutline(p(600,400),round,800);
  assert.ok(inside.every(q=>Math.hypot(q.x-600,q.y-400)<=102));
  const [from,to]=opening(round[0],.5,80,true),glazed=openWall(round,round[0],from,to,{window:true});
  assert.ok(sightOutline(p(600,400),glazed,800).some(q=>q.y===0),'seen out of the window');
  assert.ok(crosses(p(600,400),p(600,250),glazed),'nobody walks through it');
  assert.ok(pieces(round[0]).length<=20);
});
