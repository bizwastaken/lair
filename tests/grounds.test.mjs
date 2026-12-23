import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {groundImage,groundOf,groundPath,grounds,mapName,squaresIn} from '../src/modules/vtt/grounds.ts';

test('every ground has a picture in the app',()=>{
  for(const kind of Object.keys(grounds)){
    assert.equal(groundOf(groundImage(kind)),kind);
    assert.equal(groundPath(kind,'http://tauri.localhost/index.html?x'),'http://tauri.localhost/ground/'+kind+'.webp');
    assert.ok(fs.statSync('public/ground/'+kind+'.webp').size>50000);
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
