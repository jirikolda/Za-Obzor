import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loveDue, partnerOf } from '../js/love.js';
import { applyEffect, findEvent, renderText, validateDeck, eligible } from '../js/events.js';
import { EVENTS } from '../js/data/events.js';
import { EVENTS_LOVE, LOVE } from '../js/data/events-love.js';
import { STEPS_PER_DAY } from '../js/state.js';

const member = (id, g) => ({ id, g, name: `N${id}`, role: 'cook', traits: [], morale: 60, rel: {} });
function journey() {
  const crew = [member(0, 'm'), member(1, 'f'), member(2, 'm'), member(3, 'f')];
  for (const a of crew) for (const b of crew) if (a !== b) a.rel[b.id] = 0;
  crew[0].rel[1] = crew[1].rel[0] = 2;
  return { step: 0, crew, flags: {}, res: { food: 50, water: 50, morale: 50, cart: 50, coin: 0 }, items: [] };
}
// Plays beats until none is left, taking choice `pick`; returns their ids.
function play(s, pick, rPick = 0, until = null) {
  const ids = [];
  for (let n = 0; n < 40; n++) {
    s.step += Math.ceil(LOVE.GAP_DAYS * STEPS_PER_DAY);
    const d = loveDue(s, 0.5, 0, rPick);
    if (!d) break;
    const ev = findEvent(EVENTS, d.id);
    ids.push(d.id);
    assert.ok(!/[{}]/.test(renderText(ev.cs, s.crew, d)), d.id);
    applyEffect(s, ev.choices ? ev.choices[pick].effect : ev.effect, d);
    if (d.id === until) break;
  }
  return ids;
}

test('the romance is a sound deck that is never drawn at random', () => {
  assert.deepEqual(validateDeck(EVENTS_LOVE), []);
  assert.deepEqual(eligible(EVENTS_LOVE, { step: 0, crew: journey().crew, res: {}, items: [], flags: {} }, {}), []);
});

test('a man and a woman who are close go through every beat in order', () => {
  const s = journey();
  assert.deepEqual(play(s, 0), ['love-spark', 'love-share', 'love-watch', 'love-yes', 'love-flowers', 'love-quarrel', 'love-makeup', 'love-song', 'love-plans']);
  assert.equal(partnerOf(s, 0).id, 1);
  assert.equal(partnerOf(s, 1).id, 0);
});

test('kept apart by work they may not find each other, and make peace', () => {
  const s = journey();
  assert.deepEqual(play(s, 1, 0.9), ['love-spark', 'love-share', 'love-watch', 'love-no', 'love-thaw']);
  assert.equal(partnerOf(s, 0), null);
});

test('no romance without a close man and woman, too early, or on a journey without one', () => {
  const s = journey();
  assert.equal(loveDue(s, 0, 0, 0), null);
  assert.equal(loveDue(s, 0.5, 0.99, 0), null);
  s.crew[0].rel[1] = s.crew[1].rel[0] = 1;
  s.crew[0].rel[2] = s.crew[2].rel[0] = 2; // two men
  assert.equal(loveDue(s, 0.5, 0, 0), null);
});

test('when one of a couple leaves, the other may follow', () => {
  const s = journey();
  play(s, 0, 0, 'love-yes');
  s.crew[1].gone = s.step;
  const d = loveDue(s, 0.5, 0, 0);
  assert.deepEqual(d, { id: 'love-parting-stay', who: 0, who2: 1 }); // three left: nobody else may go
  s.crew.push(member(4, 'm'));
  assert.equal(loveDue(s, 0.5, 0, 0).id, 'love-parting');
  applyEffect(s, findEvent(EVENTS, 'love-parting').choices[1].effect, d);
  assert.ok(s.crew[0].gone !== undefined);
  assert.equal(loveDue(s, 0.5, 0, 0), null);
});
