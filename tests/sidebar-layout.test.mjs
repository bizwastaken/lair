import test from 'node:test';
import assert from 'node:assert/strict';
import {sidebarLayout} from '../src/lib/sidebarLayout.ts';

test('The campaign workspace retains room when both sidebars are expanded',()=>{
  for(const width of [1000,1100,1280,1440,1920,2560]){
    for(const index of [true,false])for(const combat of [true,false]){
      const layout=sidebarLayout(width,index,combat,900,900);
      assert.equal(layout.left+layout.right+layout.centre,width);
      assert.ok(layout.centre>=Math.min(480,width-594));
      assert.ok(layout.right<=layout.maxRight);
      assert.ok(layout.left<=layout.maxLeft);
      assert.equal(layout.left===0,!index);
      assert.equal(layout.right===0,!combat);
    }
  }
});
test('A small window temporarily limits sidebars without replacing preferred widths',()=>{
  const get=(width,combat=true)=>sidebarLayout(width,true,combat,340,570);
  assert.equal(get(930).left,0);
  assert.equal(get(930).centre,480);
  assert.equal(get(930,false).left,340);
  assert.equal(get(1920).right,570);
  assert.equal(get(1920).left,340);
  assert.equal(get(1920,false).right,0);
});
