import test from 'node:test';
import assert from 'node:assert/strict';
import {changePart,freeSpan,fuse,kindAt,lasting,moveEnd,moveJoint,replacePart,slidePart,span,stops,trace} from '../src/modules/vtt/wallEdit.ts';
import {part,roundWall,wallLength} from '../src/modules/vtt/walls.ts';

const p=(x,y)=>({x,y}),grid={grid:24,dx:0,dy:0};
const wall=(...at)=>({a:p(at[0],at[1]),b:p(at[2],at[3])});
const near=(a,b,by=.01)=>assert.ok(Math.abs(a-b)<by,a+' is not '+b);
const lengths=walls=>walls.map(w=>Math.round(wallLength(w))).sort((a,b)=>a-b);
// Six squares of 50.
const six=()=>wall(100,100,400,100);

test('a click picks one square, a drag picks from corner to corner',()=>{
  const line=trace([six()],six()),at=stops(line,grid);
  assert.equal(at.length,7);
  const cells=(a,b)=>{const s=span(at,a/6,b/6);return [Math.round(s.from*6),Math.round(s.to*6)]};
  assert.deepEqual(cells(2.5,2.5),[2,3]);assert.deepEqual(cells(2.95,2.95),[2,3]);assert.deepEqual(cells(6,6),[5,6]);assert.deepEqual(cells(0,0),[0,1]);
  assert.deepEqual(cells(1.9,4.1),[2,4]);assert.deepEqual(cells(2.5,4.5),[2,5]);assert.deepEqual(cells(4.5,1.5),[1,5]);
});
test('corners follow a shifted grid, slanted walls and walls that end off the grid',()=>{
  const w=wall(110,100,310,100);
  assert.deepEqual(stops(trace([w],w),{grid:24,dx:0,dy:0}).map(t=>Math.round(110+t*200)),[110,150,200,250,300,310]);
  assert.deepEqual(stops(trace([w],w),{grid:24,dx:20,dy:0}).map(t=>Math.round(110+t*200)),[110,160,210,260,310]);
  const d=wall(300,300,100,100);
  assert.deepEqual(stops(trace([d],d),grid).map(t=>Math.round(t*4)),[0,1,2,3,4]);
});
test('part of a wall becomes a door or window and the rest stays wall',()=>{
  const w={...six(),style:'low'},other=wall(0,0,0,50);
  for(const kind of ['door','window']){
    const {walls,at}=changePart([other,w],trace([other,w],w),{from:2/6,to:4/6},kind);
    assert.equal(walls[0],other);assert.deepEqual(lengths(walls),[50,100,100,100]);
    assert.ok(walls[at][kind]);assert.equal(walls[at].style,undefined);near(walls[at].a.x,200);near(walls[at].b.x,300);
    assert.equal(walls.filter(v=>v.style==='low').length,2);
  }
});
test('changing it back leaves the one wall there was',()=>{
  const w={...six(),style:'low'};
  const cut=changePart([w],trace([w],w),{from:2/6,to:3/6},'door');
  const back=changePart(cut.walls,trace(cut.walls,cut.walls[cut.at]),{from:2/6,to:3/6},'wall');
  assert.equal(back.walls.length,1);assert.equal(back.walls[0].style,'low');assert.ok(!('door' in back.walls[0]));assert.deepEqual(lengths(back.walls),[300]);
});
test('a part can run over walls drawn one after another, and over doors',()=>{
  const walls=[wall(100,100,200,100),wall(400,100,300,100),{...wall(200,100,300,100),door:true,open:false,locked:true},wall(400,100,400,300)];
  const line=trace(walls,walls[0]);
  assert.equal(line.pieces.length,3);assert.equal(kindAt(line,{from:0,to:1}),undefined);assert.equal(kindAt(line,{from:.4,to:.6}),'door');
  const {walls:next,at}=changePart(walls,line,{from:1/6,to:5/6},'window');
  assert.deepEqual(lengths(next),[50,50,200,200]);assert.ok(next[at].window&&!next[at].locked&&!next[at].door);
  // A locked door turned into itself keeps its lock.
  const kept=changePart(walls,line,{from:2/6,to:4/6},'door');
  assert.ok(kept.walls[kept.at].locked);
});
test('removing a part leaves a gap, also in a wall drawn twice',()=>{
  const w=six(),twice=wall(400,100,100,100);
  assert.deepEqual(lengths(replacePart([w],trace([w],w),{from:0,to:2/6}).walls),[200]);
  assert.deepEqual(lengths(replacePart([w,twice],trace([w,twice],w),{from:2/6,to:4/6}).walls),[100,100,100,100]);
  assert.deepEqual(replacePart([w],trace([w],w),{from:0,to:1}).walls,[]);
});
test('curves: a part keeps the curve and can be changed back',()=>{
  const [top,bottom]=roundWall(p(600,400),150),walls=[top,bottom];
  const line=trace(walls,top);
  assert.equal(line.pieces.length,1);
  const at=stops(line,grid),where=span(at,.5,.5);
  const cut=changePart(walls,line,where,'door');
  assert.equal(cut.walls.length,4);
  for(const w of cut.walls)near(Math.hypot((w.a.x-600),(w.a.y-400)),150,.1);
  const again=trace(cut.walls,cut.walls[cut.at]);
  assert.equal(again.pieces.length,3);near(wallLength(again.run),wallLength(top),.1);
  const back=changePart(cut.walls,again,{from:again.pieces[1].from,to:again.pieces[1].to},'wall');
  assert.equal(back.walls.length,2);near(Math.abs(back.walls[back.at].bend),150,.1);
  // Curves that only touch are two walls.
  assert.equal(fuse({a:p(0,0),b:p(100,0),bend:50},{a:p(100,0),b:p(200,0),bend:50}),undefined);
});
test('a door slides along its wall, with its settings, and stops at the next door',()=>{
  const door={...wall(150,100,200,100),door:true,open:false,secret:true};
  const walls=[wall(100,100,150,100),door,wall(200,100,350,100),{...wall(350,100,400,100),window:true}];
  const line=trace(walls,door);
  const moved=slidePart(walls,line,door,3/6),d=moved.walls[moved.at];
  assert.ok(d.secret&&d.door);near(Math.min(d.a.x,d.b.x),250);assert.deepEqual(lengths(moved.walls),[50,50,50,150]);
  const end=slidePart(walls,line,door,1);
  near(Math.max(end.walls[end.at].a.x,end.walls[end.at].b.x),350);assert.deepEqual(lengths(end.walls),[50,50,200]);
  assert.equal(slidePart(walls,line,door,1/6).walls,walls);
});
test('dragging the side of a door makes it wider and the wall shorter',()=>{
  const walls=[wall(100,100,200,100),{...wall(200,100,250,100),door:true},wall(250,100,400,100)],line=trace(walls,walls[1]);
  assert.deepEqual(moveJoint(walls,line,1,5/6).map(w=>Math.round(wallLength(w))),[100,150,50]);
  // It can't be pushed past the wall beside it. What is left without length goes.
  assert.deepEqual(lengths(moveJoint(walls,line,0,0).filter(lasting)),[150,150]);
});
test('moving a corner takes every wall that meets there along',()=>{
  const walls=[wall(100,100,300,100),wall(300,300,300,100),wall(0,0,50,0),{...part(roundWall(p(400,100),100)[0],0,1)}];
  const next=moveEnd(walls,p(300,100),p(350,50));
  assert.deepEqual(next[0].b,p(350,50));assert.deepEqual(next[1].b,p(350,50));assert.equal(next[2],walls[2]);
  near(next[3].bend/Math.hypot(next[3].b.x-next[3].a.x,next[3].b.y-next[3].a.y),walls[3].bend/200);
});
test('without the grid a part is what was dragged over',()=>{
  const r=six();
  assert.deepEqual(freeSpan(r,.8,.33,50),{from:.33,to:.8});
  const one=freeSpan(r,.5,.5,50);near((one.to-one.from)*300,50);
});
