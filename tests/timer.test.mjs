import test from 'node:test';
import assert from 'node:assert/strict';
import {clock,readTime} from '../src/lib/timer.ts';

test('A typed time is read the way people write it',()=>{
  for(const [text,secs] of [['5',300],['1.5',90],['1,5',90],['2:30',150],[':45',45],['1:00:00',3600],['45s',45],['10 min',600],['1h 30m',5400],['2 hours',7200],['90 seconds',90]])
    assert.equal(readTime(text),secs,text);
  for(const text of ['','0','0:00','abc','1:75','-5','25h','5 apples','1:2:3:4'])assert.equal(readTime(text),null,text);
});

test('Times are shown as minutes and seconds, with hours when needed',()=>{
  assert.deepEqual([59,720,3900].map(clock),['0:59','12:00','1:05:00']);
  for(const s of [1,45,60,90,600,3600,5400,86400])assert.equal(readTime(clock(s)),s);
});
