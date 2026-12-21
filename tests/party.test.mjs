import test from 'node:test';
import assert from 'node:assert/strict';
import { addAsset, emptyParty } from '../src/lib/party.ts';

test('party defaults only track inventory and objectives', () => {
  assert.deepEqual(emptyParty(),{inventory:[],objectives:{}});
});

test('inventory follows linked IDs through renames and keeps namesakes separate', () => {
  const stock = addAsset([], { name: 'Key', note: 'k1' }, 2);
  let next = addAsset(stock, { name: 'Brass Key', note: 'k1' }, 3);
  next = addAsset(next, { name: 'Key', note: 'k2' }, 1);
  next = addAsset(next, { name: 'Key' }, 4);
  next = addAsset(next, { name: ' key ' }, 2);
  assert.deepEqual(next.map(i => i.quantity), [5,1,6]);
  assert.equal(stock[0].quantity, 2);
});

test('invalid quantities and overflow leave the inventory intact', () => {
  const stock = addAsset([], { name: 'Coin' }, 1);
  for (const n of [0, -1, NaN, Infinity, 1.25, Number.MAX_SAFE_INTEGER]) {
    assert.equal(addAsset(stock, { name: 'Coin' }, n), stock);
  }
  assert.equal(addAsset(stock, { name: ' ' }, 2), stock);
});
