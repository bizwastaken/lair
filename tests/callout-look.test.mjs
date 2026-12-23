import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {calloutBlocks} from '../src/lib/callouts.ts';

test('every kind of callout in the menu has its own icon',()=>{
  const css=fs.readFileSync(new URL('../src/lib/callouts.css',import.meta.url),'utf8');
  for(const {text} of calloutBlocks){
    const kind=/\[!([\w-]+)\]/.exec(text)[1];
    assert.match(css,new RegExp('\\.callout-'+kind+'\\{--ci:url\\('),kind);
  }
});
