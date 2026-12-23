import test from 'node:test';
import assert from 'node:assert/strict';
import { groupName, groupRows, kindOf } from '../src/lib/tools/matching.ts';
import { turnOrder } from '../src/lib/tools/turnOrder.ts';

const foe = (id, over = {}) => ({ id, name: 'Goblin ' + id, side: 'foe', slug: 'goblin', init: null, bonus: 2, hp: 5, max: 7, temp: 0, ac: 15, conditions: [], ...over });

test('copies of a creature share one row, but players, summons and named foes never do', () => {
  const list = [foe('1'), { ...foe('p'), side: 'party' }, foe('2'), foe('w', { summon: { owner: 'a', key: 'w' } }), foe('x', { slug: undefined }), foe('a', { side: 'ally' })];
  assert.deepEqual(groupRows(list, true).map((g) => g.map((c) => c.id)), [['1', '2'], ['p'], ['w'], ['x'], ['a']]);
  assert.equal(groupRows(list, false).length, 6);
  assert.equal(kindOf(list[1]), 'p');
  assert.equal(groupName([foe('1'), foe('2')]), 'Goblin');
  assert.equal(groupName([foe('1')]), 'Goblin 1');
});

test('copies with different totals stay apart so no number is hidden', () => {
  assert.equal(groupRows([foe('1', { init: 5 }), foe('2', { init: 9 })], true).length, 2);
  assert.equal(groupRows([foe('1', { init: 5 }), foe('2', { init: 5 })], true).length, 1);
});

test('players see only what the DM chose to show', () => {
  const see = (over) => turnOrder({ started: true, list: [foe('1', { init: 12, ...over })], turn: 0, round: 1 }).rows[0];
  const base = { id: '1', kind: 'enemy', faction: 'hostile', enemyNumber: 1 };
  assert.deepEqual(see({}), base);
  assert.deepEqual(see({ reveal: 'name' }), { ...base, name: 'Goblin 1', revealName: true, revealDetails: false, revealHp: false, revealAc: false });
  assert.deepEqual(see({ reveal: 'stats' }), { ...base, name: 'Goblin 1', revealName: true, revealDetails: false, revealHp: true, revealAc: true, ac: 15, hp: 5, maxHp: 7 });
  assert.equal('hp' in see({ reveal: 'stats', max: 0 }), false);
  assert.equal(turnOrder({ started: true, list: [foe('1', { hidden: true, reveal: 'stats' })], turn: 0, round: 1 }).rows.length, 0);
});
