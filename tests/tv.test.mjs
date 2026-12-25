import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sightOutline,crosses,cutWalls} from '../src/modules/vtt/sight.ts';
import {camera,defaultSetup,pixelsPerInch,readSetup,slideView,squaresShown,tvBox,zoomRange} from '../src/modules/vtt/tvView.ts';

const p=(x,y)=>({x,y});
function sees(from,to,walls,radius=0){
  const o=sightOutline(from,walls,800,radius);
  let inside=false;
  for(let i=0,j=o.length-1;i<o.length;j=i++)
    if((o[i].y>to.y)!==(o[j].y>to.y)&&to.x<(o[j].x-o[i].x)*(to.y-o[i].y)/(o[j].y-o[i].y)+o[i].x)inside=!inside;
  return inside;
}
test('sight without walls covers the whole map',()=>{
  for(const spot of [p(3,3),p(1197,3),p(1197,797),p(3,797)])assert.ok(sees(p(600,400),spot,[]));
});
test('walls and closed doors block sight, open doors let it through',()=>{
  const door={a:p(600,300),b:p(600,400),door:true};
  const walls=[{a:p(600,0),b:p(600,300)},door,{a:p(600,400),b:p(600,800)}];
  assert.ok(sees(p(325,350),p(500,700),walls));
  for(const y of [10,299,350,401,790])assert.ok(!sees(p(325,350),p(700,y),walls));
  door.open=true;
  assert.ok(sees(p(325,350),p(900,350),walls));
  assert.ok(!sees(p(325,350),p(700,100),walls));
  assert.ok(!crosses(p(575,350),p(625,350),walls));
  assert.ok(crosses(p(575,200),p(625,200),walls));
});
test('a sealed room never leaks, wherever the party stands in it',()=>{
  const c=[p(300,200),p(700,200),p(700,600),p(300,600)];
  const walls=c.map((a,i)=>({a,b:c[(i+1)%4]}));
  for(let x=325;x<700;x+=50)for(let y=225;y<600;y+=50)
    for(const q of sightOutline(p(x,y),walls,800))
      assert.ok(q.x>=299&&q.x<=701&&q.y>=199&&q.y<=601,`${x},${y} sees ${q.x},${q.y}`);
});
test('walls that cross without sharing a corner still block',()=>{
  const walls=[{a:p(400,100),b:p(400,700)},{a:p(100,500),b:p(800,500)}];
  assert.ok(!sees(p(300,300),p(500,600),walls));
  assert.ok(!sees(p(300,300),p(410,300),walls));
});
test('limited sight stops at its range',()=>{
  assert.ok(sees(p(600,400),p(690,400),[],100));
  assert.ok(!sees(p(600,400),p(710,400),[],100));
});
test('a door makes its own gap in the wall it is drawn on',()=>{
  const wall={a:p(100,200),b:p(500,200)},side={a:p(100,200),b:p(100,600)};
  const door={a:p(300,200),b:p(250,200),door:true};
  assert.deepEqual(cutWalls([wall,side],door,10),[
    {a:p(100,200),b:p(250,200)},{a:p(300,200),b:p(500,200)},side]);
});
test('mini scale makes one square one inch on the TV',()=>{
  const setup={...defaultSetup(),mode:'real',diagonal:Math.hypot(1920,1080)/50};
  const screen={width:1920,height:1080};
  assert.equal(Math.round(pixelsPerInch(screen,setup)),50);
  const box=tvBox(setup,screen,screen,24,800);
  // 1920 px at 50 px an inch is 38.4 squares of 50 map units.
  assert.ok(Math.abs(box.width-38.4*50)<.01);
  setup.calibration=2;
  assert.ok(Math.abs(tvBox(setup,screen,screen,24,800).width-19.2*50)<.01);
});
test('a turned full map swaps its sides',()=>{
  const box=tvBox({...defaultSetup(),rotation:90},{width:1,height:1},{width:1,height:1},24,800);
  assert.deepEqual([box.width,box.height],[800,1200]);
});
test('the screen is 55 inches until someone says otherwise',()=>{
  assert.equal(defaultSetup().diagonal,55);
  assert.equal(readSetup({}).diagonal,55);
  assert.equal(readSetup({diagonal:43,calibration:1,mode:'real'}).diagonal,55);
  assert.equal(readSetup({diagonal:43,calibration:1,mode:'real'}).mode,'real');
  // Measured with the test bar, picked since, or never the default: all are choices.
  assert.equal(readSetup({diagonal:43,calibration:1.03}).diagonal,43);
  assert.equal(readSetup({diagonal:43,calibration:1,v:2}).diagonal,43);
  assert.equal(readSetup({diagonal:65,calibration:1}).diagonal,65);
});
test('a 55 inch screen holds 48 by 27 one inch squares',()=>{
  const tv={width:1920,height:1080};
  assert.deepEqual(squaresShown(defaultSetup(),tv,tv),{across:48,down:27});
  assert.deepEqual(squaresShown({...defaultSetup(),rotation:90},tv,tv),{across:27,down:48});
});
test('the map can be far smaller than the view, but never lost',()=>{
  assert.ok(zoomRange.min<=.2);
  assert.deepEqual(camera(.25,{x:-1800,y:-1200},800),{x:-1800,y:-1200});
  const far=camera(.25,{x:9999,y:-9999},800);
  assert.deepEqual([far.x+600/.25,far.y+400/.25],[1200,0]);
});
test('the TV moves by whole squares and never leaves the map',()=>{
  const size=1200/24,from=p(610,407);
  for(const to of [p(300,120),p(-500,-500),p(5000,5000),p(612,405)]){
    const at=slideView(from,to,size,800);
    for(const [a,b,limit] of [[at.x,from.x,1200],[at.y,from.y,800]]){
      const moved=(a-b)/size;
      assert.ok(Math.abs(moved-Math.round(moved))<1e-6);
      assert.ok(a>=-1e-6&&a<=limit+1e-6);
    }
  }
  assert.deepEqual(slideView(from,p(612,405),size,800),from);
});
