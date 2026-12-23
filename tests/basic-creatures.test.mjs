import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';

test('basic creatures match the free starter rules',()=>{
  const basics=JSON.parse(fs.readFileSync('src/lib/tools/basicCreatures.json','utf8'));
  const pack=JSON.parse(zlib.gunzipSync(fs.readFileSync('public/starter/srd.json.gz'))).entities;
  assert.equal(basics[0].name,'Commoner');
  for(const e of basics){
    const {raw,...data}=pack.find(x=>x.slug===e.slug).data;
    assert.deepEqual(e.data,data,e.name);
    assert.ok(e.data.hp.average>0&&e.data.ac>=10&&e.data.actions.length,e.name);
  }
});
