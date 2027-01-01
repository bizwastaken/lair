import {test} from 'node:test';
import assert from 'node:assert/strict';
import {noteFile} from '../src/lib/noteFile.ts';
test('a note file holds the properties, title and text, but not the banner picture',()=>{
  const text=noteFile({title:'Yatamon',subtype:'Town',body:'A port.',props:{ruler:'Soren',_gmBanner:'data:image/png;base64,AAAA'}},'Location');
  const [,meta,body]=text.split('---\n');
  assert.deepEqual(JSON.parse(meta),{ruler:'Soren',title:'Yatamon',type:'Location',subtype:'Town'});
  assert.equal(body,'\n# Yatamon\n\nA port.\n');
});
