import test from 'node:test';
import assert from 'node:assert/strict';
import {clock,longTime,readButtons,readTime,shortTime} from '../src/lib/timer.ts';
import {prefDefaults,readPrefs} from '../src/lib/prefs.ts';

test('A typed time is read the way people write it',()=>{
  for(const [text,secs] of [['5',300],['1.5',90],['1,5',90],['2:30',150],[':45',45],['1:00:00',3600],['45s',45],['10 min',600],['1h 30m',5400],['2 hours',7200],['90 seconds',90]])
    assert.equal(readTime(text),secs,text);
  for(const text of ['','0','0:00','abc','1:75','-5','25h','5 apples','1:2:3:4'])assert.equal(readTime(text),null,text);
});

test('Times are shown short, long and past zero',()=>{
  assert.deepEqual([59,720,3900,-15].map(clock),['0:59','12:00','1:05:00','−0:15']);
  assert.deepEqual([30,60,90,3600,5400].map(shortTime),['30s','1m','1:30','1h','1:30:00']);
  assert.equal(longTime(90),'1 minute 30 seconds');
  for(const s of [1,45,60,90,600,3600,5400,86400])assert.equal(readTime(shortTime(s)),s);
});

test('Saved buttons keep what works, may be empty, and start as they were',()=>{
  assert.deepEqual(readPrefs({}).timerButtons,prefDefaults.timerButtons);
  assert.deepEqual(prefDefaults.timerButtons.map(b=>shortTime(b.secs)),['1m','3m','5m','10m']);
  assert.deepEqual(readPrefs({prefsV1:{timerButtons:[]}}).timerButtons,[]);
  assert.deepEqual(readButtons([{name:' Turn ',secs:60},{secs:30},{name:'x',secs:-1},null,{secs:'5'}]),[{name:'Turn',secs:60},{name:'',secs:30}]);
  assert.equal(readButtons(Array(20).fill({name:'',secs:60})).length,8);
});
