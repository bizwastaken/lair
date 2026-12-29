import test from 'node:test';
import assert from 'node:assert/strict';
import {centred,kept,outside,pulled,readBox} from '../src/lib/floatPlace.ts';
const view={w:1200,h:800},least={w:380,h:300};

test('A floating window opens in the middle and fits a small screen',()=>{
  assert.deepEqual(centred({w:1000,h:600},view),{x:100,y:100,w:1000,h:600});
  assert.deepEqual(centred({w:1120,h:820},{w:800,h:500}),{x:24,y:28,w:752,h:444});
});
test('It always stays wholly inside the app',()=>{
  const box={x:0,y:0,w:600,h:400};
  assert.deepEqual(kept({...box,x:-2000,y:-50},view,least),{...box,x:0,y:0});
  assert.deepEqual(kept({...box,x:5000,y:5000},view,least),{...box,x:600,y:400});
  assert.deepEqual(kept({x:0,y:0,w:2000,h:10},{w:300,h:200},least),{x:0,y:0,w:300,h:200});
  // Left low and to the right in a bigger window, then opened in a smaller one.
  assert.deepEqual(kept({x:373,y:272,w:1120,h:820},{w:1440,h:930},least),{x:320,y:110,w:1120,h:820});
});
test('Pulling an edge leaves the opposite side in place',()=>{
  const box={x:200,y:100,w:600,h:400};
  assert.deepEqual(pulled(box,'se',50,20,view,least),{x:200,y:100,w:650,h:420});
  assert.deepEqual(pulled(box,'nw',50,20,view,least),{x:250,y:120,w:550,h:380});
  assert.deepEqual(pulled(box,'w',900,0,view,least),{x:420,y:100,w:380,h:400});
  assert.deepEqual(pulled(box,'n',0,-900,view,least),{x:200,y:0,w:600,h:500});
  assert.deepEqual(pulled(box,'e',9000,0,view,least),{x:200,y:100,w:1000,h:400});
});
test('Leaving the app is noticed, and a damaged saved place is ignored',()=>{
  assert.ok(outside(-1,5,view)&&outside(1200,5,view)&&!outside(0,0,view));
  for(const bad of [null,'','{}','[1]','{"x":1,"y":2,"w":null,"h":4}'])assert.equal(readBox(bad),null);
  assert.deepEqual(readBox('{"x":1,"y":2,"w":3,"h":4}'),{x:1,y:2,w:3,h:4});
});
