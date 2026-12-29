import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {calloutBlocks,noteCallouts} from '../src/lib/callouts.ts';

test('every kind of callout in the menu has its own icon',()=>{
  const css=fs.readFileSync(new URL('../src/lib/callouts.css',import.meta.url),'utf8');
  for(const {text} of calloutBlocks){
    const kind=/\[!([\w-]+)\]/.exec(text)[1];
    assert.match(css,new RegExp('\\.cm-callout-'+kind+'\\)\\{--ci:url\\('),kind);
  }
});

test('empty callouts are only listed when asked for',()=>{
  const md='> [!secret]- Background\n> \n\n> [!clue] Boots\n> Mud\n\n> [!tip] Later\n> %% Leave blank %%';
  assert.deepEqual(noteCallouts(md).map(c=>c.kind),['clue']);
  const all=noteCallouts(md,true);
  assert.deepEqual(all.map(c=>c.kind),['secret','clue']);
  for(const c of all)assert.equal(md.slice(c.start,c.start+c.body.length),c.body);
});
