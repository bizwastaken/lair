import test from 'node:test';
import assert from 'node:assert/strict';
import {difficultyChecks} from '../src/lib/difficulty.ts';

const badges = text => [...difficultyChecks(text)].map(m => m[0]);

test('DC badges include the full skill, preserving the original typography',()=>{
  assert.deepEqual(badges('DC - 15 Athletics, or DC20 Sleight of Hand to take the key.'),['DC - 15 Athletics','DC20 Sleight of Hand']);
  assert.deepEqual(badges('DC 10, dc:12 Insight and DC–16 Animal Handling.'),['DC 10','dc:12 Insight','DC–16 Animal Handling']);
  assert.deepEqual(badges('DC 15 Dexterity (Stealth) check'),['DC 15 Dexterity (Stealth)']);
});
test('DC badges stay on their own line and stop at the end of the check',()=>{
  assert.deepEqual(badges('DC 20 to win. DC 12\nHistory\nDC\n15 Athletics'),['DC 20','DC 12']);
  assert.deepEqual(badges('ADc15 DC 2020 DC15th DC 5 AthleticsClub'),['DC 5']);
});
