import test from 'node:test';
import assert from 'node:assert/strict';
import { fxParts } from '../js/visit.js';
import { pack, unpack } from '../js/pack.js';

test('journal effects: readable parts in store order', () => {
  assert.deepEqual(fxParts({ morale: 3, food: -5 }), [{ text: 'jídlo −5', up: false }, { text: 'nálada +3', up: true }]);
  assert.deepEqual(fxParts(undefined), []);
});

test('journal effects survive packing', () => {
  const journal = [{ s: 1, t: 'ev', n: 'a', w: 0, w2: -1, fx: { food: -1 } }, { s: 2, t: 'used', n: 'wheel', fx: { cart: 5 } }, { s: 3, t: 'tact', n: 4, a: 'camp', by: 'p', fx: { morale: 2 } }];
  assert.deepEqual(unpack(pack({ trail: [], journal, decisions: [] })).journal, journal);
});
