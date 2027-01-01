import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWorld } from '../js/worldgen.js';
import { buildGraph } from '../js/roadgraph.js';
import { newGame, advanceTo, choose, forkOptions, townLeave } from '../js/sim.js';
import { dailyRates } from '../js/supplies.js';
import { ITEMS } from '../js/data/items-data.js';
import { ITEM_EPILOGUE } from '../js/data/ending-data.js';
import { KEEPSAKE } from '../js/scene.js';
import { EVENTS } from '../js/data/events.js';
import { journalLines } from '../js/visit.js';
import { serialize, parse } from '../js/state.js';

const g = Object.assign(buildGraph(generateWorld('long-road')), { raids: false, deck: [] });

test('everything carried can be found, has a picture and an epilogue', () => {
  for (const id of Object.keys(ITEMS)) {
    assert.ok(KEEPSAKE[id] && ITEM_EPILOGUE[id], id);
    assert.ok(EVENTS.some((e) => JSON.stringify(e).includes(`"item":"${id}"`)), id);
  }
});

test('a companion leaves after their days, with a journal line, and the save still loads', () => {
  const s = newGame(g, 0);
  s.items = ['child'];
  s.flags.child = { s: 0, w: -1, w2: -1 };
  assert.deepEqual(advanceTo(g, s, 200).items, ['child']);
  const n = advanceTo(g, s, 300);
  assert.deepEqual(n.items, []);
  assert.ok(journalLines(g, n, (i) => `t${i}`).some((l) => l.text === ITEMS.child.bye.text));
  assert.ok(parse(serialize(n)).ok);
});

test('things change what the caravan uses up', () => {
  const crew = newGame(g, 0).crew;
  assert.ok(dailyRates(crew, 5, {}, ['waterskin']).drink < dailyRates(crew, 5).drink);
  for (const biome of [8, 9]) for (const k of ['eat', 'drink']) assert.ok(dailyRates(crew, biome, {}, ['snowshoes'])[k] < dailyRates(crew, biome)[k]);
  assert.equal(dailyRates(crew, 3, {}, ['snowshoes']).eat, dailyRates(crew, 3).eat);
  assert.ok(dailyRates(crew, 7, {}, ['rod']).forage > dailyRates(crew, 7).forage);
  assert.ok(dailyRates(crew, 3, {}, ['musician']).eat > dailyRates(crew, 3).eat);
});

test('the spyglass lifts the fog from towns at the end of a fork, and says which', () => {
  let s = newGame(g, 0);
  s.items = ['spyglass'];
  for (let t = 1; t < 6000 && !s.wait?.glass; t++) {
    s = advanceTo(g, s, t);
    if (s.town) s = townLeave(g, s) || s;
    if (s.wait && !s.wait.glass) s = choose(g, s, forkOptions(g, s)[0].edge, forkOptions(g, s)[0].dir);
  }
  assert.ok(s.wait?.glass?.length);
  for (const id of s.wait.glass) assert.ok(s.heard.includes(g.nodes[id].tile));
  assert.deepEqual(parse(serialize(s)).state.wait, s.wait);
});
