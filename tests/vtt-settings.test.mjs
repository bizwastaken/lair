import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readStart,readTable,startFrom,tableDefaults} from '../src/modules/vtt/tablePrefs.ts';
import {changeUnit,freshSight,newScene,areaSize} from '../src/modules/vtt/scene.ts';
import {setLight,setWeather,weatherIcons,weathers} from '../src/modules/vtt/light.ts';
import {blow,landing,lightning,paint,place,push,scatter,viewScale} from '../src/modules/vtt/weather.ts';
import {existsSync} from 'node:fs';
import {sceneries,sceneryPicture,sceneryThumb} from '../src/modules/vtt/scenery.ts';
import {readSetup} from '../src/modules/vtt/tvView.ts';
test('saved VTT settings are read safely',()=>{
  assert.deepEqual(readTable(undefined),tableDefaults);
  assert.deepEqual(readTable({rail:'yes',zoomSpeed:9999,shade:NaN,junk:1}),{...tableDefaults,zoomSpeed:300});
  assert.equal(readTable({rail:false}).rail,false);
});
test('a new battlemap takes the style of another, never its contents',()=>{
  const from={...newScene(),weather:'snow',feet:10,grid:40,fog:true,walls:[{}],party:{x:1,y:1}};
  const start=readStart(startFrom(from));
  assert.equal(start.weather,'snow');assert.equal(start.feet,10);
  for(const key of ['grid','fog','walls','party','notes','tokens','strokes'])assert.ok(!(key in start),key);
  assert.deepEqual(readStart({feet:'ten',grid:3}),{});
});
test('scenery always has a picture, and a map keeps its own to itself',()=>{
  assert.equal(sceneryPicture('map'),'');
  assert.equal(sceneryPicture('own','data:x'),'data:x');
  for(const kind of ['own','gone','valley'])assert.equal(sceneryPicture(kind),'/art/empire-arcadia.jpg');
  for(const [,file] of Object.values(sceneries))assert.ok(existsSync(new URL('../public/art/'+file+'.jpg',import.meta.url)),file);
  assert.ok(!('scenery' in startFrom({...newScene(),scenery:'own'})));
  assert.equal(startFrom({...newScene(),scenery:'lake'}).scenery,'lake');
});
test('every background has a small copy to choose from',()=>{
  for(const kind of [...Object.keys(sceneries),'gone'])assert.ok(existsSync(new URL('../public'+sceneryThumb(kind),import.meta.url)),kind);
});
test('changing between feet and metres keeps every distance the same',()=>{
  const feet=newScene(),metres={...feet,...changeUnit(feet,'m')};
  assert.deepEqual([metres.unit,metres.feet,metres.sight],['m',1.5,18]);
  assert.deepEqual(changeUnit(metres,'ft'),{unit:'ft',feet:5,sight:60});
  assert.deepEqual(changeUnit(feet,'ft'),{});
  assert.equal(changeUnit({unit:'ft',feet:5,sight:0},'m').sight,0);
});
test('an older map keeps looking and playing the same',()=>{
  const old={...newScene(),...{grid:30,feet:5}};
  assert.equal(old.light,'day');assert.equal(old.weather,'none');assert.ok(old.clears&&old.blocks&&old.bars);
  const tv=readSetup({v:2,diagonal:65});
  assert.ok(tv.grid&&tv.diagonal===65);
});
test('distances use the unit of the map',()=>{
  const s={...newScene(),unit:'m',feet:1.5};
  assert.equal(areaSize({kind:'circle',a:{x:500,y:400},b:{x:700,y:400}},s),'6 m radius');
});
test('weather is the same every time and never leaves the view empty',()=>{
  const skies=Object.keys(weathers).filter(k=>k!=='none');
  for(const kind of skies){
    assert.ok(weatherIcons[kind]);
    assert.deepEqual(scatter(kind),scatter(kind));
    // After a whole evening everything is still within reach of the view, spread out.
    let to={x:0,y:0};for(let t=0;t<14400;t+=60)to=blow(kind,60,t,60,to);
    const at=scatter(kind).map(f=>place(f,1920,1080,1,to,40));
    assert.ok(at.every(p=>p.x>=-40&&p.x<=1960&&p.y>=-40&&p.y<=1120),kind);
    for(const half of [p=>p.x<960,p=>p.x>=960])assert.ok(at.filter(half).length>at.length*.15,kind+' is lopsided');
  }
});
test('wind blows the way it is set, and harsh wind always blows',()=>{
  assert.ok(blow('snow',50,0,1,{x:0,y:0}).x>0);assert.ok(blow('snow',-50,0,1,{x:0,y:0}).x<0);
  assert.equal(push('rain',0),0);assert.equal(push('wind',10),.6);assert.equal(push('wind',-10),-.6);assert.equal(push('wind',-90),-.9);
  assert.ok(blow('embers',0,0,1,{x:0,y:0}).y<0);
  assert.equal(viewScale(3840,2160)>viewScale(1280,720),true);
});
test('every weather can be painted, lightly or heavily',()=>{
  let marks=0;
  const ctx=new Proxy({},{get:(_,k)=>k==='createLinearGradient'?()=>({addColorStop(){}}):(...a)=>{for(const n of a)if(typeof n==='number')assert.ok(Number.isFinite(n),String(k));if(k==='moveTo'||k==='arc'||k==='drawImage')marks++},set:()=>true});
  for(const kind of Object.keys(weathers).filter(k=>k!=='none')){
    const count=amount=>{marks=0;paint(ctx,kind,scatter(kind),1920,1080,12,{x:300,y:900},-80,amount,{});return marks};
    assert.ok(count(.1)>0,kind);assert.ok(count(1)>count(.1),kind);
  }
});

test('rain and snow land all over the map, and lightning is rare and soft',()=>{
  for(const t of [0,3.3,900]){
    const spots=scatter('rain').map(f=>landing(f,1000,600,t,.9));
    assert.ok(spots.every(p=>p.x>=0&&p.x<=1000&&p.y>=0&&p.y<=600&&p.age>=0&&p.age<1));
    for(const part of [p=>p.x<500,p=>p.x>=500,p=>p.y<300,p=>p.y>=300])assert.ok(spots.filter(part).length>spots.length*.3);
  }
  let starts=0,most=0;
  for(let t=0;t<600;t+=1/60){const a=lightning(t),b=lightning(t+1/60);if(!a&&b)starts++;most=Math.max(most,Math.abs(b-a));assert.ok(a>=0&&a<=1)}
  assert.ok(starts>20&&starts<40,String(starts));assert.ok(most<.08,'it never snaps on or off');
});

test('choosing a light or weather again brings back its usual look',()=>{
  const s={...newScene(),light:'night',lightStrength:100,weather:'rain',wind:-80};
  setLight(s,'dusk');setWeather(s,'snow');
  assert.deepEqual([s.light,s.lightStrength,s.weather,s.wind],['dusk',70,'snow',20]);
});
test('the party sees 60 feet to begin with, unless the DM chose otherwise',()=>{
  assert.equal(newScene().sight,60);
  assert.equal(freshSight({...newScene(),rev:undefined,sight:0}).sight,60);assert.equal(freshSight({sight:0,unit:'m'}).sight,18);
  assert.equal(freshSight({sight:30}).sight,30);assert.equal(freshSight({...newScene(),sight:0}).sight,0);assert.equal(freshSight(undefined),undefined);
  assert.equal(readStart({sight:0}).sight,60);assert.equal(readStart(startFrom({...newScene(),sight:0})).sight,0);
});
