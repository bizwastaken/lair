import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){try{return next(s,c)}catch(e){if(s.startsWith('.'))return next(s+'.ts',c);throw e}}});
const {handoutOf}=await import('../src/lib/handout.ts');
const {noteCallouts}=await import('../src/lib/callouts.ts');

test('a handout keeps its title and text without quote marks',()=>{
  assert.deepEqual(handoutOf('> [!handout] The old road\n> First line\n>\n> - one'),{title:'The old road',body:'First line\n\n- one'});
});
test('the default label is not shown as a title',()=>{
  assert.equal(handoutOf('> [!handout] Handout\n> Text').title,'');
  assert.equal(handoutOf('> [!handout]- \n> Text').title,'');
});
test('other callouts are never handouts',()=>{
  for(const kind of ['secret','dm','note','read-aloud'])assert.equal(handoutOf('> [!'+kind+'] A\n> B'),undefined);
});
test('a nested secret stays marked as secret, and DM comments are gone',()=>{
  const [c]=noteCallouts('> [!handout] Letter %%forged%%\n> Meet me %%trap%% there\n> > [!secret] Truth\n> > He lies');
  const h=handoutOf(c.body);
  assert.equal(h.title,'Letter');
  assert.ok(!h.body.includes('trap'));
  assert.match(h.body,/^> \[!secret\] Truth$/m);
});
