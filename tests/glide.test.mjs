import test from 'node:test';
import assert from 'node:assert/strict';
import {newScene} from '../src/modules/vtt/scene.ts';
import {bounds,free,glide,settle,stopped} from '../src/modules/vtt/glide.ts';

const p=(x,y)=>({x,y}),size=50,scene=newScene();
const near=(a,b,by=.6)=>assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<by,JSON.stringify([a,b]));
const wall=(a,b,more)=>({a,b,...more});

test('nothing in the way: it follows the pointer exactly, or as far as it may',()=>{
  assert.deepEqual(glide(p(25,25),p(412.3,301.7),bounds([],size)),p(412.3,301.7));
  near(glide(p(0,0),p(100,0),free,30),p(30,0));
});
test('a wall holds it back and it slides along, also from a fast flick',()=>{
  const held=bounds([wall(p(600,0),p(600,800))],size);
  near(glide(p(575,400),p(1100,400),held),p(585,400));
  near(glide(p(575,400),p(1100,600),held),p(585,600),3);
  for(const reach of [1,7,40,400])assert.ok(glide(p(575,400),p(1100,700),held,reach).x<600);
});
test('it goes through an open door, not a shut one, and round the end of a wall',()=>{
  const sides=[wall(p(600,0),p(600,400)),wall(p(600,450),p(600,800))];
  const door=open=>bounds([...sides,wall(p(600,400),p(600,450),{door:true,open})],size);
  near(glide(p(575,425),p(700,425),door(true)),p(700,425));
  assert.ok(glide(p(575,425),p(700,425),door(false)).x<600);
  near(glide(p(575,390),p(700,425),door(true)),p(700,425));
  const narrow=bounds([wall(p(600,0),p(600,400)),wall(p(600,420),p(600,800)),wall(p(600,400),p(600,420),{door:true,open:true})],size);
  near(glide(p(575,410),p(700,410),narrow),p(700,410));
  near(glide(p(575,380),p(700,410),bounds([wall(p(600,0),p(600,400))],size)),p(700,410));
});
test('no wall is ever crossed, however it is dragged',()=>{
  let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  for(let round=0;round<150;round++){
    // A closed crooked room with a curved wall and clutter in it.
    const c=[p(300,200),p(700+rnd()*100,180),p(760,560),p(280+rnd()*60,600)];
    const walls=c.map((a,i)=>wall(a,c[(i+1)%4],i===1?{bend:40}:{}));
    for(let i=0;i<4;i++){const a=p(320+rnd()*350,220+rnd()*320);walls.push(wall(a,p(a.x+rnd()*90-45,a.y+rnd()*90-45)))}
    const held=bounds(walls,size);
    let at=p(500,400);
    for(let i=0;i<40;i++){
      const next=glide(at,p(rnd()*1200,rnd()*800),held,rnd()<.5?rnd()*80:Infinity);
      assert.ok(Number.isFinite(next.x+next.y));
      at=next;
      assert.ok(at.x>270&&at.x<850&&at.y>170&&at.y<610,'left the room at '+JSON.stringify(at));
    }
  }
});
test('one that begins close to a wall is not thrown off it, and one on a wall can leave',()=>{
  const held=bounds([wall(p(600,0),p(600,800))],size);
  const first=glide(p(598,400),p(598,430),held,2);
  assert.ok(first.x<=598.01&&first.x>594);
  near(glide(p(600,400),p(500,400),held),p(500,400));
});
test('let go, it takes the nearest square on its own side of the wall',()=>{
  // The wall runs off the grid, so the nearest square is past it.
  const held=bounds([wall(p(610,0),p(610,800))],size);
  near(settle(p(604,420),scene,800,1,held),p(575,425));near(settle(p(616,420),scene,800,1,held),p(625,425));
  near(settle(p(604,420),scene,800,1,free),p(625,425).x-604<=25?p(625,425):p(575,425));
  assert.deepEqual(settle(p(604,420),{...scene,snap:false},800,1,held),p(604,420));
  // Walled in on every side of its spot: it stays put sooner than land outside.
  const box=[p(601,401),p(611,401),p(611,411),p(601,411)];
  assert.deepEqual(settle(p(606,406),scene,800,1,bounds(box.map((a,i)=>wall(a,box[(i+1)%4])),size)),p(606,406));
  assert.ok(stopped(p(590,400),p(620,400),held));
});
