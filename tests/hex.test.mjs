import test from 'node:test';
import assert from 'node:assert/strict';
import {newScene,squareCenter,place,pathCells,distance,areaCells,slideArea} from '../src/modules/vtt/scene.ts';
import {startFrom,readStart} from '../src/modules/vtt/tablePrefs.ts';
import {squaresAlong} from '../src/modules/vtt/fog.ts';
import {hexVertex} from '../src/modules/vtt/hex.ts';

const scene={...newScene(),gridKind:'hex',diagonal:'alternating',dx:8,dy:-11};
const size=1200/scene.grid;
const a={x:(5.5+.08)*size,y:(1/Math.sqrt(3)+Math.sqrt(3)*3-.11)*size};
const close=(p,q)=>assert.ok(Math.hypot(p.x-q.x,p.y-q.y)<1e-6);

test('hex centres follow the tile offsets and all six neighbours cost one step',()=>{
  close(place(a,scene,800),a);
  for(let i=0;i<6;i++){
    const b={x:a.x+size*Math.cos(Math.PI*i/3),y:a.y+size*Math.sin(Math.PI*i/3)};
    close(squareCenter(b,scene,800),b);
    close(place({x:b.x+5,y:b.y-11},scene,800),b);
    assert.equal(distance(a,b,scene),5);
    close(pathCells(a,b,scene)[0],b);
  }
  const tip={x:a.x,y:a.y-size/Math.sqrt(3)};
  close(hexVertex({x:tip.x+2,y:tip.y},scene,800),tip);
});

test('hex ruler highlights a shortest connected path even with snapping off',()=>{
  const free={...scene,snap:false};
  const b={x:a.x,y:a.y+size*Math.sqrt(3)*3};
  const path=pathCells(a,b,free);
  assert.equal(path.length,6);
  assert.equal(distance(a,b,free),30);
  for(const [i,p] of path.entries()){
    close(squareCenter(p,free,800),p);
    assert.equal(distance(i?path[i-1]:a,p,free),5);
  }
  close(path.at(-1),b);
  const point={x:a.x+8,y:a.y+4};
  close(place(point,free,800),point);
});

test('hex fog paints six-sided cells and templates move by whole hexes',()=>{
  const b={x:a.x+size,y:a.y};
  const fog=squaresAlong(a,b,scene,800);
  assert.equal(fog.length,2);
  assert.ok(fog.every(path=>path.split('L').length===6));
  const area={kind:'circle',a,b};
  assert.equal(areaCells(area,scene,800).length,7);
  const moved=slideArea(area,{x:size*.49,y:size*.9},scene);
  assert.equal(distance(a,moved.a,scene),5);
  close(squareCenter(moved.a,scene,800),moved.a);
  assert.equal(areaCells(moved,scene,800).length,7);
});

test('hex token boundaries and grid preference leave existing square maps unchanged',()=>{
  for(const cells of [1,2,3])for(const x of [0,1200])for(const y of [0,800]){
    const p=place({x,y},scene,800,cells),margin=cells*size/2;
    assert.ok(p.x>=margin&&p.x<=1200-margin&&p.y>=margin&&p.y<=800-margin);
    close(squareCenter(p,scene,800),p);
  }
  assert.equal(readStart(startFrom(scene)).gridKind,'hex');
  assert.equal({...newScene(),...readStart({grid:32})}.gridKind,'square');
  close(squareCenter({x:12,y:12},newScene(),800),{x:25,y:25});
});
