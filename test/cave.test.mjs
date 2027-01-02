import test from 'node:test';
import assert from 'node:assert/strict';
import { CAVE } from '../js/data/cave-data.js';
import { caveMap, solve, deduce, runCave, canWalk, payout } from '../js/cave.js';
import { generateWorld } from '../js/worldgen.js';
import { buildGraph } from '../js/roadgraph.js';
import { newGame, advanceTo, caveDo, replay } from '../js/sim.js';
import { serialize, parse } from '../js/state.js';
import { active, MIN_CREW } from '../js/crew.js';

const N = CAVE.SIZE;
// The moves of someone who never guesses.
function careful(map) {
  const goal = map.cells.indexOf('chest'), safe = new Set([CAVE.START, ...map.cells.flatMap((x, i) => (x && x !== 'pit' ? [i] : []))]), pit = new Set(), moves = [];
  const dist = (i) => Math.abs(((i / N) | 0) - ((goal / N) | 0)) + Math.abs((i % N) - (goal % N));
  for (;;) {
    const run = runCave(map, moves, {});
    if (run.end) return { moves, run };
    deduce(map.cells, new Set(run.open), safe, pit);
    moves.push(['o', [...safe].filter((i) => canWalk(map, run, i)).sort((a, b) => dist(a) - dist(b))[0]]);
  }
}

test('cave: every layout can be finished by logic alone, within its torch', () => {
  for (let k = 0; k < 200; k++) {
    const map = caveMap(1234, k);
    assert.equal(map.cells.filter((c) => c === 'pit').length, CAVE.PITS);
    assert.equal(map.torch, solve(map.cells) + CAVE.RESERVE);
    assert.equal(careful(map).run.end, 'chest');
  }
});

// A journey taken to its first cave.
function atCave() {
  const g = Object.assign(buildGraph(generateWorld('long-road')), { raids: false });
  const chance = CAVE.CHANCE;
  CAVE.CHANCE = 1;
  try {
    for (const seed of ['long-road', 'a', 'b', 'c', 'd', 'e']) {
      const h = Object.assign(buildGraph(generateWorld(seed)), { raids: false });
      let s = newGame(h, 0);
      for (let k = 1; k < 6000 && !s.cave && !s.arrived; k++) s = advanceTo(h, s, k);
      if (s.cave) return { g: h, s };
    }
  } finally { CAVE.CHANCE = chance; }
  assert.fail('no journey crossed a mountain road');
}

const pits = (g, s) => caveMap(g.seedInt, s.cave.since).cells.flatMap((x, i) => (x === 'pit' ? [i] : []));

// Walks into pits, going over safe cells to get there, until the expedition ends.
function jump(g, s) {
  for (let guard = 0; s.cave && guard < 60; guard++) {
    const map = caveMap(g.seedInt, s.cave.since), run = runCave(map, s.cave.moves, s.cave);
    const open = map.cells.map((_, i) => i).filter((i) => canWalk(map, run, i));
    const i = open.find((x) => map.cells[x] === 'pit') ?? open.find((x) => map.cells[x] !== 'chest') ?? open[0];
    s = caveDo(g, s, { a: 'o', i });
  }
  return s;
}

test('cave: the caravan waits, the crew passes it by after 6 h and loses nobody', () => {
  const { g, s } = atCave();
  const later = advanceTo(g, s, s.step + 36);
  assert.equal(later.cave, null);
  assert.equal(active(later.crew).length, active(s.crew).length);
  assert.ok(later.journal.some((j) => j.t === 'caver' && j.n === 'skip'));
});

test('cave: passing by, and a member sent in waits however long it takes', () => {
  const { g, s } = atCave();
  assert.equal(caveDo(g, s, { a: 'pass' }).cave, null);
  const who = active(s.crew)[0].id;
  const inside = caveDo(g, s, { a: 'go', i: who });
  assert.equal(inside.cave.who, who);
  assert.equal(advanceTo(g, inside, s.step + 500).cave.who, who);
  assert.equal(caveDo(g, inside, { a: 'pass' }), null);
  assert.equal(caveDo(g, inside, { a: 'go', i: who }), null);
});

test('cave: a fall takes the one who went in for good; the save and replay agree', () => {
  const { g, s } = atCave();
  const who = active(s.crew)[0].id;
  assert.ok(pits(g, s).length);
  const out = jump(g, caveDo(g, s, { a: 'go', i: who }));
  assert.equal(out.cave, null);
  assert.ok(out.crew.find((m) => m.id === who).gone !== undefined);
  assert.equal(out.res.coin, s.res.coin);
  assert.deepEqual(parse(serialize(out)).state, out);
  const chance = CAVE.CHANCE;
  CAVE.CHANCE = 1;
  try { assert.deepEqual(replay(g, out.decisions, out.step), out); } finally { CAVE.CHANCE = chance; }
});

test('cave: coming back out keeps the loot', () => {
  const { g, s } = atCave();
  const out = caveDo(g, caveDo(g, s, { a: 'go', i: active(s.crew)[0].id }), { a: 'x' });
  assert.equal(out.cave, null);
  assert.equal(active(out.crew).length, active(s.crew).length);
  assert.equal(payout({ end: 'dark', loot: 25 }), 12);
});

test('cave: not offered to a crew that cannot spare anyone', () => {
  const { g, s } = atCave();
  let t = newGame(g, 0);
  t.crew.slice(MIN_CREW).forEach((m) => { m.gone = 0; });
  const chance = CAVE.CHANCE;
  CAVE.CHANCE = 1;
  try { t = advanceTo(g, t, s.step + 200); } finally { CAVE.CHANCE = chance; }
  assert.ok(!t.flags.cavern);
});

test('cave: at most two a journey, a day apart', () => {
  const { g, s } = atCave();
  const chance = CAVE.CHANCE;
  CAVE.CHANCE = 1;
  try {
    let t = s;
    const found = [s.cave.since];
    for (let k = s.step + 1; k < 6000 && !t.arrived; k++) {
      t = advanceTo(g, t, k);
      if (t.cave && t.cave.since !== found.at(-1)) found.push(t.cave.since);
    }
    assert.ok(found.length <= CAVE.MAX);
    if (found.length > 1) assert.ok(found[1] - found[0] >= CAVE.GAP_STEPS);
  } finally { CAVE.CHANCE = chance; }
});
