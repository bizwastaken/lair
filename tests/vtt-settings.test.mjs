import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readStart,readTable,startFrom,tableDefaults} from '../src/modules/vtt/tablePrefs.ts';
import {newScene,areaSize} from '../src/modules/vtt/scene.ts';
import {weatherTile} from '../src/modules/vtt/light.ts';
import {existsSync} from 'node:fs';
import {sceneries,sceneryPicture} from '../src/modules/vtt/scenery.ts';
import {readSetup} from '../src/modules/vtt/tvView.ts';
test('saved VTT settings are read safely',()=>{
  assert.deepEqual(readTable(undefined),tableDefaults);
  assert.deepEqual(readTable({rail:'yes',zoomSpeed:9999,shade:NaN,ruler:'miles',junk:1}),{...tableDefaults,zoomSpeed:300});
  assert.equal(readTable({rail:false,ruler:'distance'}).ruler,'distance');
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
test('an older map keeps looking and playing the same',()=>{
  const old={...newScene(),...{grid:30,feet:5}};
  assert.equal(old.light,'day');assert.equal(old.weather,'none');assert.ok(old.clears&&old.blocks&&old.bars);
  const tv=readSetup({v:2,diagonal:65});
  assert.ok(tv.grid&&tv.areas&&tv.measure&&tv.mood&&tv.diagonal===65);
});
test('distances use the unit of the map',()=>{
  const s={...newScene(),unit:'m',feet:1.5};
  assert.equal(areaSize({kind:'circle',a:{x:500,y:400},b:{x:700,y:400}},s),'6 m radius');
});
test('weather is the same every time, and mist stays inside its tile',()=>{
  for(const kind of ['rain','snow','mist','embers']){
    const tile=weatherTile(kind);
    assert.equal(tile.url,weatherTile(kind).url);assert.ok(!tile.url.includes('"'));
  }
  const {side,url}=weatherTile('mist');
  for(const [,x,y,r] of decodeURIComponent(url).matchAll(/cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g))
    assert.ok(+x>=+r&&+y>=+r&&+x+ +r<=side&&+y+ +r<=side);
});
