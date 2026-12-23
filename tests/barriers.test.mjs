import test from 'node:test';
import assert from 'node:assert/strict';
import {become,matchAll,passable,seenPast,shutters} from '../src/modules/vtt/barriers.ts';
import {crosses,cutWalls,sightOutline} from '../src/modules/vtt/sight.ts';
import {openWall} from '../src/modules/vtt/walls.ts';

const p=(x,y)=>({x,y});
// 50 pixels is a 5 foot square. The barrier runs down the whole map at x = 600.
const scale={unit:10,half:25},line=more=>({a:p(600,0),b:p(600,800),...more});
const right=(from,...walls)=>Math.max(...sightOutline(from,walls,800,0,scale).map(q=>q.x));
const walks=w=>!crosses(p(575,400),p(625,400),[w]);

test('each kind of wall stops what it says',()=>{
  const kinds={solid:[600,false],low:[1200,false],curtain:[600,true]};
  for(const [style,[seen,walked]] of Object.entries(kinds)){
    assert.equal(right(p(575,400),line({style})),seen,style);assert.equal(walks(line({style})),walked,style);
  }
  assert.equal(right(p(575,400),line()),600);assert.equal(walks(line()),false);
});
test('cover is seen, but not past its far side',()=>{
  const near=line({style:'cover'}),far={a:p(700,0),b:p(700,800),style:'cover'};
  assert.equal(right(p(575,400),near),1200);assert.equal(right(p(575,400),near,far),700);assert.equal(walks(near),false);
  // Where two pieces of the same hedge meet they count once.
  const halves=[{a:p(600,0),b:p(600,400),style:'cover'},{a:p(600,400),b:p(600,800),style:'cover'}];
  assert.ok(sightOutline(p(575,400),halves,800,0,scale).some(q=>q.x===1200&&Math.abs(q.y-400)<=1));
});
test('doors: closed, open, locked, barred and secret',()=>{
  const door=more=>line({door:true,open:false,...more});
  assert.equal(right(p(575,400),door()),600);assert.equal(right(p(575,400),door({open:true})),1200);assert.ok(walks(door({open:true})));
  assert.equal(right(p(575,400),door({bars:true})),1200);assert.ok(!walks(door({bars:true})));
  assert.equal(right(p(575,400),door({locked:true,secret:true})),600);
});
test('a window up close only opens within its distance',()=>{
  const w=line({window:true,view:'near',near:10});
  assert.equal(right(p(575,400),w),1200,'beside it');
  assert.equal(right(p(475,400),w),1200,'10 feet off');
  assert.equal(right(p(425,400),w),600,'15 feet off');
  assert.equal(right(p(425,400),line({window:true})),1200,'clear glass has no limit');
  assert.equal(right(p(575,400),line({window:true,view:'shut'})),600);
  assert.ok(!walks(w));assert.ok(walks({...w,climb:true}));assert.ok(!walks({...w,climb:true,view:'shut'}));
});
test('bit by bit shows more with every step closer',()=>{
  const w=line({window:true,view:'fade',near:20});
  const seen=[325,425,475,525,575].map(x=>right(p(x,400),w));
  assert.equal(seen[0],600);assert.equal(seen.at(-1),1200);
  for(let i=1;i<seen.length;i++)assert.ok(seen[i]>seen[i-1],seen.join());
  assert.equal(seenPast({...w,near:0},p(575,400),scale),Infinity);
});
test('shutters open on the view the window had',()=>{
  const w=line({window:true,view:'fade'});shutters(w);assert.equal(w.view,'shut');shutters(w);assert.equal(w.view,'fade');
});
test('changing the kind clears what no longer applies',()=>{
  const w=line({bend:40,door:true,open:true,locked:false,secret:true});
  become(w,'window');assert.deepEqual(w,line({bend:40,window:true}));
  become(w,'door');assert.deepEqual(w,line({bend:40,door:true,open:false}));
  become(w,'wall');assert.deepEqual(w,line({bend:40}));
});
test('same for all copies settings, not whether a door is open',()=>{
  const from={...line({door:true,open:false,bars:true,locked:true})},other=line({door:true,open:true}),glass=line({window:true});
  assert.equal(matchAll([from,other,glass],from),1);
  assert.ok(other.bars&&other.open&&!other.locked);assert.ok(!('bars' in glass));
});
test('a wall keeps its kind when a door or window is cut into it',()=>{
  const wall=line({style:'low'});
  const cut=openWall([wall],wall,.4,.5,{window:true});
  assert.equal(cut[0].style,'low');assert.equal(cut[2].style,'low');assert.ok(!cut[1].style);
  assert.ok(cutWalls([wall],{a:p(600,100),b:p(600,200),door:true},10).every(w=>w.style==='low'));
  assert.ok(passable({...wall,style:'curtain'}));
});
