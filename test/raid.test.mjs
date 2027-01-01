import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWorld } from '../js/worldgen.js';
import { buildGraph } from '../js/roadgraph.js';
import { newGame, advanceTo, choose, forkOptions, raidDo, replay } from '../js/sim.js';
import { raidMap, raidPieces, judge, planCells } from '../js/raid.js';
import { LEVELS } from '../js/data/raid-data.js';
import { journalLines } from '../js/visit.js';
import { serialize, parse } from '../js/state.js';

// Plain folk without perks or traits.
const crew = [0, 1].map((id) => ({ id, name: `n${id}`, role: 'x', traits: [], skills: {}, morale: 50, rel: {} }));
const solved = (map) => ({ w: map.solution.w, g: map.solution.g.map((c, i) => [i, c]) });

test('random maps are solvable, need every piece and both guards, and differ', () => {
  for (let n = 0; n < LEVELS.length; n++) {
    const looks = new Set();
    for (let since = 0; since < 300; since++) {
      const map = raidMap(7, n, since), plan = solved(map);
      looks.add(map.terrain.join(''));
      assert.equal(map.solution.g.length, 2, `${n}/${since}`);
      assert.ok(planCells(map, crew, plan), `${n}/${since} plan allowed`);
      assert.equal(judge(1, map, crew, plan).breaches, 0, `${n}/${since} holds`);
      assert.ok(judge(1, map, crew, { w: plan.w, g: plan.g.slice(1) }).breaches > 0, `${n}/${since} no spare`);
    }
    assert.ok(looks.size > 280);
  }
});

test('a plan may not overlap, use a piece twice or build at the edge of the forest', () => {
  const map = raidMap(1, 0), [p] = map.solution.w;
  assert.equal(planCells(map, crew, { w: [p, p], g: [] }), null);
  assert.equal(planCells(map, crew, { w: [[0, 0, 0]], g: [] }), null);
  assert.equal(planCells(map, crew, { w: [], g: [[0, 3]] }), null);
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
        const lines = journalLines(g, s, () => 'x', held.raid.since).filter((l) => l.icon === 'raid');
        assert.equal(lines.length, 2, 'the attack and how it ended');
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

test('a dog is one extra blocker, only for a caravan that has it', () => {
  const map = raidMap(7, 0), plan = solved(map);
  const pieces = raidPieces(map, crew, ['dog']);
  assert.deepEqual(pieces, [...raidPieces(map, crew), 'dog']);
  // the dog stands in for the second guard
  const withDog = { w: [...plan.w, [pieces.length - 1, map.solution.g[1], 0]], g: plan.g.slice(0, 1) };
  assert.equal(planCells(map, crew, withDog), null);
  assert.equal(judge(1, map, crew, withDog, ['dog']).breaches, 0);
});
