// Hundreds of random battles, with random crews: there must always be a way to hold the camp.
import test from 'node:test';
import assert from 'node:assert/strict';
import { raidMap, judge, solutionPlan, planCells, onEdge } from '../js/raid.js';
import { LEVELS, RAID } from '../js/data/raid-data.js';
import { mulberry32 } from '../js/rng.js';

const ROLES = ['guard', 'cook', 'wright', 'scout', 'trader', 'healer'];
const N = RAID.SIZE;

// 0 to 6 people, any roles, many of them timid, some hurt or gone: worse than the game ever gets.
const crewOf = (rnd) => Array.from({ length: Math.floor(rnd() * 7) }, (_, id) => ({
  id, name: `n${id}`, role: ROLES[Math.floor(rnd() * ROLES.length)], traits: rnd() < 0.6 ? ['timid'] : [],
  skills: {}, morale: 50, rel: {}, ...(rnd() < 0.2 ? { hurt: 999 } : {}), ...(rnd() < 0.1 ? { gone: 1 } : {}),
}));

// Checked apart from the game's own judge: can anyone walk from a bandit to the camp?
function reachesCamp(map, blocked) {
  const seen = new Set(map.bandits), q = [...map.bandits];
  while (q.length) {
    const x = q.shift(), r = Math.floor(x / N), c = x % N;
    for (const [y, z] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
      const i = y * N + z;
      if (y < 0 || z < 0 || y >= N || z >= N || seen.has(i) || blocked.has(i) || '^~'.includes(map.terrain[i])) continue;
      if ('FHSC'.includes(map.terrain[i])) return true;
      seen.add(i);
      q.push(i);
    }
  }
  return false;
}

test('900 random battles, each with a random crew, all have a correct solution', () => {
  let timid = 0, short = 0;
  for (let i = 0; i < 900; i++) {
    const rnd = mulberry32(1000 + i), n = i % LEVELS.length, seed = Math.floor(rnd() * 1e9);
    const map = raidMap(seed, n, Math.floor(rnd() * 1e6)), crew = crewOf(rnd);
    const plan = solutionPlan(map, crew), blocked = planCells(map, crew, plan), where = `battle ${i}`;
    assert.ok(blocked, `${where}: the plan is allowed`);
    assert.ok([...blocked].every((c) => !onEdge(c)), where);
    const out = judge(seed, map, crew, plan);
    assert.equal(out.breaches, 0, `${where}: the camp holds`);
    assert.equal(reachesCamp(map, blocked), false, `${where}: no way in`);
    if (plan.g.some(([id]) => crew[id].traits.includes('timid'))) timid++;
    if (plan.g.length < RAID.GUARDS) short++;
  }
  assert.ok(timid > 100 && short > 50, `hard cases are covered: ${timid}, ${short}`);
});
