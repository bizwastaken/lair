import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {newScene} from '../src/modules/vtt/scene.ts';
import {defaultSetup,squaresShown,tvBox} from '../src/modules/vtt/tvView.ts';
import {defaultGround,groundImage,isWide,tvSquares,groundOf,groundPath,grounds,mapName,offered,squaresIn} from '../src/modules/vtt/grounds.ts';

test('every ground has a picture in the app',()=>{
  for(const kind of Object.keys(grounds))for(const wide of [true,false]){
    const image=groundImage(kind,wide),file=kind+(wide?'-tv':'')+'.webp';
    assert.equal(groundOf(image),kind);assert.equal(isWide(image),wide);
    assert.equal(groundPath(image,'http://tauri.localhost/index.html?x'),'http://tauri.localhost/ground/'+file);
    assert.ok(fs.statSync('public/ground/'+file).size>50000);
  }
  for(const image of [undefined,'','data:image/webp;base64,AA','ground:lava','ground:toString'])assert.equal(groundOf(image),undefined);
});
test('a battlemap is named after its file',()=>{
  assert.equal(mapName('old_crypt-30x20.png',[]),'Old crypt');assert.equal(mapName('Crypt [30x20].webp',['Crypt']),'Crypt 2');
  for(const file of ['image.png','IMG_2041.jpg','123.png','.png','image (3).png'])assert.equal(mapName(file,['Battlemap 1']),'Battlemap 2');
  assert.equal(mapName('Grass',['Grass','Grass 2']),'Grass 3');
});
test('squares in the file name count only when they fit the picture',()=>{
  assert.equal(squaresIn('Crypt 30x20.png',3000,2000),30);assert.equal(squaresIn('crypt_22×17_grid.jpg',2200,1700),22);
  assert.equal(squaresIn('Crypt 1920x1080.png',1920,1080),undefined);assert.equal(squaresIn('Crypt 30x20.png',2000,2000),undefined);assert.equal(squaresIn('Crypt.png',2000,2000),undefined);
});
test('a new ground fills a 55-inch TV with one-inch squares',()=>{
  const tv={width:3840,height:2160},height=1200*tvSquares.down/tvSquares.across;
  assert.deepEqual(squaresShown(defaultSetup(),tv,tv),tvSquares);
  for(const mode of ['full','real']){
    const box=tvBox({...defaultSetup(),mode},tv,tv,tvSquares.across,height);
    // Nothing cut off or left black beyond a twentieth of an inch at each side.
    assert.ok(Math.abs(box.width-1200)/1200*48<.1&&Math.abs(box.height-height)/height*27<.1);
  }
});
test('rock is not offered, but maps on it keep their picture',()=>{
  assert.deepEqual(offered,['grass','snow']);assert.equal(groundOf('ground:rock-tv'),'rock');assert.equal(groundOf('ground:rock'),'rock');
});
test('with no battlemap open there is a plain mat, which keeps its shape once something is on it',()=>{
  assert.equal(defaultGround(),'');assert.equal(defaultGround(newScene()),'');
  assert.equal(defaultGround({...newScene(),walls:[{a:{x:0,y:0},b:{x:9,y:0}}]}),undefined);
  // An empty mat gets the TV's shape even if its squares were changed or the fog brush was once tried on it.
  const marks=[{path:'M0 0',radius:6,reveal:true}];
  assert.equal(defaultGround({...newScene(),grid:32,dx:-.7,strokes:marks}),'');
  assert.equal(defaultGround({...newScene(),fog:true,strokes:marks}),undefined);
  assert.equal(defaultGround({...newScene(),ground:''}),'');
  for(const kind of Object.keys(grounds)){
    assert.equal(defaultGround({...newScene(),ground:'ground:'+kind+'-tv',grid:48}),'');
    assert.equal(defaultGround({...newScene(),ground:'ground:'+kind}),undefined);
  }
});
