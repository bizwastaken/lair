import test from 'node:test';
import assert from 'node:assert/strict';
import {gatedLoudness,levelGain,dbToGain,formatTime} from '../src/lib/tools/loudness.ts';

const RATE=16000;
const tone=(seconds,db)=>Float32Array.from({length:RATE*seconds},(_,i)=>dbToGain(db)*Math.sin(2*Math.PI*1000*i/RATE));
const join=(...parts)=>{const out=new Float32Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length}return out};

test('Songs recorded at different volumes end up equally loud',()=>{
  for(const db of [-30,-20,-8]){
    const lufs=gatedLoudness([tone(4,db)],RATE);
    const levelled=gatedLoudness([tone(4,db+levelGain(lufs,-18))],RATE);
    assert.ok(Math.abs(levelled+18)<0.1,`${db} dB came out at ${levelled}`);
  }
});
test('Silence and quiet stretches do not make a song seem quiet',()=>{
  const loud=gatedLoudness([tone(4,-12)],RATE);
  assert.ok(Math.abs(gatedLoudness([join(new Float32Array(RATE*4),tone(4,-12),tone(4,-45))],RATE)-loud)<0.8);
  assert.equal(gatedLoudness([new Float32Array(RATE*4)],RATE),null);
  assert.equal(gatedLoudness([tone(0.2,-12)],RATE),null);
});
test('Levelling has limits, and songs that cannot be measured are left alone',()=>{
  assert.equal(levelGain(-60,-18),18);
  assert.equal(levelGain(20,-18),-30);
  assert.equal(levelGain(null,-18),0);
  assert.equal(formatTime(3725),'1:02:05');
  assert.equal(formatTime(NaN),'0:00');
});
