import test from 'node:test';
import assert from 'node:assert/strict';
import {animated,canBeMap,fussy,isFilm,isMoving} from '../src/lib/moving.ts';

const bytes=(...parts)=>Uint8Array.from(parts.flatMap(p=>typeof p==='string'?[...p].map(c=>c.charCodeAt(0)):p));
test('only files in the moving maps folder move',()=>{
  for(const image of ['moving-maps/River.mp4','blob:http://x/1#River.mp4'])assert.ok(isMoving(image));
  for(const image of [undefined,null,'','data:image/webp;base64,AA','ground:grass','assets/map.png'])assert.ok(!isMoving(image));
  assert.ok(isFilm('blob:http://x/1#River.WEBM')&&isFilm('a.mov')&&!isFilm('a.gif')&&!isFilm('mp4'));
  assert.ok(canBeMap({type:'',name:'River.mov'})&&canBeMap({type:'image/gif',name:'x.gif'})&&!canBeMap({type:'text/plain',name:'a.txt'}));
});
test('a picture with one frame is only a picture',()=>{
  const frame=[0,0x21,0xf9,4,0,10,0,0,0,0x2c,1,2];
  assert.ok(!animated(bytes('GIF89a',frame)));
  assert.ok(animated(bytes('GIF89a',frame,frame)));
  const webp=flag=>bytes('RIFF',[0,0,0,0],'WEBPVP8X',[10,0,0,0,flag,0,0,0]);
  assert.ok(animated(webp(2))&&!animated(webp(16)));
  assert.ok(animated(bytes([0x89],'PNG..acTL..IDAT'))&&!animated(bytes([0x89],'PNG..IDAT..acTL')));
  assert.ok(animated(bytes([0,0,0,28],'ftypavis'))&&!animated(bytes([0,0,0,28],'ftypavif')));
});
test('video that only some computers play is noticed',()=>{
  const entry=name=>bytes('moov',[0,0,1,2],name,[0,0,0,0,0,0,0,1]);
  assert.ok(fussy(entry('hvc1'))&&fussy(entry('av01'))&&!fussy(entry('avc1')));
  assert.ok(!fussy(bytes([9,9,9,9],'hvc1',[1,2,3,4,5,6])));
  const webm=codec=>bytes([0x1a,0x45,0xdf,0xa3],'webm',codec);
  assert.ok(fussy(webm('V_AV1'))&&!fussy(webm('V_VP9')));
});
