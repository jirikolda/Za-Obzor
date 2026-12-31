import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWorld } from '../js/worldgen.js';
import { buildGraph } from '../js/roadgraph.js';
import { newGame, advanceTo, choose, forkOptions, raidDo, replay } from '../js/sim.js';
import { raidMap, judge, planCells } from '../js/raid.js';
import { MAPS } from '../js/data/raid-data.js';
import { serialize, parse } from '../js/state.js';

// Plain folk without perks or traits.
const crew = [0, 1].map((id) => ({ id, name: `n${id}`, role: 'x', traits: [], skills: {}, morale: 50, rel: {} }));
const solved = (map) => ({ w: map.solution.w, g: map.solution.g.map((c, i) => [i, c]) });

test('every map, however turned, is solvable with its pieces and two plain guards', () => {
  MAPS.forEach((list, n) => list.forEach((_, v) => {
    for (let t = 0; t < 8; t++) {
      const map = raidMap(1, n, v, t), plan = solved(map);
      assert.ok(map.solution.g.length <= 2, `${n}/${v}`);
      assert.ok(planCells(map, crew, plan), `${n}/${v}/${t} plan allowed`);
      assert.equal(judge(1, map, crew, plan).breaches, 0, `${n}/${v}/${t} holds`);
      assert.ok(judge(1, map, crew, { w: [], g: [] }).breaches > 0);
      if (n > 0) assert.ok(judge(1, map, crew, { w: plan.w, g: [] }).breaches > 0, `${n}/${v}/${t} needs guards`);
    }
  }));
});

test('a plan may not overlap, leave the map or use a piece twice', () => {
  const map = raidMap(1, 0, 0, 0), [p] = map.solution.w;
  assert.equal(planCells(map, crew, { w: [p, p], g: [] }), null);
  assert.equal(planCells(map, crew, { w: [[0, 6, 0]], g: [] }), null);
  assert.equal(planCells(map, crew, { w: [], g: [[0, 0]] }), null, 'no guard among the trees');
});

test('a journey gets at most three raids, waits for each of them and replays exactly', () => {
  for (const seed of ['long-road', 'a', 'b', 'c']) {
    const g = buildGraph(generateWorld(seed));
    let s = newGame(g, 0), seen = 0;
    for (let k = 0; k < 12000 && !s.arrived; k += 6) {
      s = advanceTo(g, s, k);
      if (s.wait) s = choose(g, s, forkOptions(g, s)[0].edge, forkOptions(g, s)[0].dir);
      if (s.raid) {
        seen++;
        const held = advanceTo(g, s, s.step + 1000);
        assert.deepEqual(held.raid, s.raid, 'still waiting after a week');
        assert.deepEqual(held.pos, s.pos);
        assert.deepEqual(held.res, s.res);
        const back = parse(serialize(s));
        assert.ok(back.ok);
        assert.deepEqual(back.state.raid, s.raid);
        s = raidDo(g, s, { w: [], g: [] });
        assert.ok(s);
      }
    }
    assert.ok(seen <= 3);
    if (s.arrived) assert.ok(seen >= 1, `${seed}: ${seen}`);
    const again = replay(g, s.decisions, s.step);
    assert.deepEqual(again.pos, s.pos);
    assert.deepEqual(again.res, s.res);
    assert.deepEqual(parse(serialize(s)).state.decisions, s.decisions);
  }
});
