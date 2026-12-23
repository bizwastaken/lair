import test from 'node:test';
import assert from 'node:assert/strict';
import {readChoice,sizeFor,step} from '../src/lib/screenFit.ts';

test('Large screens stay as designed and laptops get a smaller size',()=>{
  assert.equal(sizeFor(2560,1440,1),100);   // 27-inch
  assert.equal(sizeFor(1440,2560,1),100);   // the same, on its side
  assert.equal(sizeFor(1920,1080,1),100);
  assert.equal(sizeFor(1536,864,1.25),90);  // 1080p laptop at 125%
  assert.equal(sizeFor(1280,720,1.5),80);   // 1080p laptop at 150%
  assert.equal(sizeFor(1366,768,1),90);     // few real pixels, so text stays larger
  assert.equal(sizeFor(3840,2160,1),100);
  assert.equal(sizeFor(0,0,1),100);
});
test('A size chosen by hand is kept, and anything odd is automatic',()=>{
  assert.equal(readChoice('85'),85);
  assert.equal(readChoice('83'),'auto');
  assert.equal(readChoice(null),'auto');
  assert.equal(step(80,1),85);
  assert.equal(step(80,-1),75);
  assert.equal(step(150,1),150);
  assert.equal(step(70,-1),70);
});
