// Night raid rules. Pure: no DOM, no clock, no Math.random. A "plan" is what the player built:
//   { w: [[piece index, first cell, vertical 0|1]], g: [[member id, cell]] }   cell = row * SIZE + column

import { RAID, PIECES, MAPS } from './data/raid-data.js';
import { hash2 } from './rng.js';
import { fit } from './crew.js';

const N = RAID.SIZE;
const CAMP = 'FHSC';
const SALT = { map: 300001, turn: 300002, at: 300003, hurt: 300004, who: 300005 };

// Progress at which raid `n` of this journey becomes due.
export const raidAt = (seedInt, n) => RAID.AT[n] + hash2(n, SALT.at, seedInt) * RAID.JITTER;

// One of the 8 ways to turn and mirror the square.
function turn(cell, t) {
  let r = (cell / N) | 0, c = cell % N;
  if (t & 1) c = N - 1 - c;
  if (t & 2) r = N - 1 - r;
  if (t & 4) [r, c] = [c, r];
  return r * N + c;
}

// The map of raid `n`: terrain per cell, where the bandits lurk, the pieces handed out and the drawn solution.
export function raidMap(seedInt, n, variant = null, t = null) {
  const list = MAPS[n], v = variant ?? Math.floor(hash2(n, SALT.map, seedInt) * list.length);
  const way = t ?? Math.floor(hash2(n, SALT.turn, seedInt) * 8);
  const terrain = Array(N * N).fill('.'), bandits = [], groups = {}, spots = [];
  [...list[v].join('')].forEach((ch, i) => {
    const at = turn(i, way);
    if ('T^~'.includes(ch) || CAMP.includes(ch)) terrain[at] = ch;
    else if (ch === 'B') bandits.push(at);
    else if ('lmkjop'.includes(ch)) (groups[ch] || (groups[ch] = [])).push(at);
    else if (ch === 'g' || ch === 'h') spots.push(at);
  });
  const type = { l: 'log', m: 'log', k: 'crate', j: 'crate', o: 'barrel', p: 'barrel' };
  const keys = Object.keys(groups).sort((a, b) => groups[b].length - groups[a].length || (a < b ? -1 : 1));
  const pieces = keys.map((k) => type[k]);
  const solution = {
    w: keys.map((k, i) => { const c = groups[k].slice().sort((a, b) => a - b); return [i, c[0], c.length > 1 && c[1] - c[0] === N ? 1 : 0]; }),
    g: spots.sort((a, b) => a - b),
  };
  return { n, terrain, bandits, pieces, solution };
}

const has = (crew, role) => fit(crew).some((m) => m.role === role);

// What this crew brings to the map.
export const raidPieces = (map, crew) => (has(crew, 'wright') ? [...map.pieces, 'log'] : map.pieces);
export const scoutSees = (crew) => has(crew, 'scout');

// Cells a piece would take, or null if it leaves the map.
export function pieceCells(type, cell, vertical) {
  const len = PIECES[type].len, r = (cell / N) | 0, c = cell % N;
  if (cell < 0 || cell >= N * N || (vertical ? r : c) + len > N) return null;
  return Array.from({ length: len }, (_, i) => cell + i * (vertical ? N : 1));
}

// Whether every cell is bare grass with no piece or guard on it.
export const isFree = (map, taken, cells) => !!cells && cells.every((c) => map.terrain[c] === '.' && !taken.has(c));

const near = (cell) => {
  const r = (cell / N) | 0, c = cell % N, out = [];
  if (r > 0) out.push(cell - N);
  if (r < N - 1) out.push(cell + N);
  if (c > 0) out.push(cell - 1);
  if (c < N - 1) out.push(cell + 1);
  return out;
};

// The cells the plan occupies, or null if the plan is not allowed.
export function planCells(map, crew, plan) {
  const pieces = raidPieces(map, crew), here = fit(crew), taken = new Set(), used = new Set(), posted = new Set();
  if (!plan || !Array.isArray(plan.w) || !Array.isArray(plan.g) || plan.g.length > RAID.GUARDS) return null;
  for (const [p, cell, v] of plan.w) {
    if (!pieces[p] || used.has(p)) return null;
    const cells = pieceCells(pieces[p], cell, v);
    if (!isFree(map, taken, cells)) return null;
    used.add(p);
    cells.forEach((c) => taken.add(c));
  }
  for (const [id, cell] of plan.g) {
    if (!here.some((m) => m.id === id) || posted.has(id) || !isFree(map, taken, [cell])) return null;
    posted.add(id);
    taken.add(cell);
  }
  return taken;
}

// The way a bandit goes: to the camp if he can get there, else as close to it as he can.
function walk(map, blocked, from) {
  const prev = new Map([[from, -1]]), q = [from], camp = [];
  map.terrain.forEach((t, i) => { if (CAMP.includes(t)) camp.push(i); });
  const dist = (a) => Math.min(...camp.map((b) => Math.abs(((a / N) | 0) - ((b / N) | 0)) + Math.abs((a % N) - (b % N))));
  let end = from, inside = false;
  while (q.length && !inside) {
    const x = q.shift();
    for (const y of near(x)) {
      if (prev.has(y) || blocked.has(y) || map.terrain[y] === '^' || map.terrain[y] === '~') continue;
      prev.set(y, x);
      if (CAMP.includes(map.terrain[y])) { end = y; inside = true; break; }
      if (dist(y) < dist(end)) end = y;
      q.push(y);
    }
  }
  const path = [];
  for (let x = end; x >= 0; x = prev.get(x)) path.unshift(x);
  return { path, in: inside };
}

// Plays the night out. Null if the plan is not allowed. `effect` is an event effect with `who` bound to `who`.
export function judge(seedInt, map, crew, plan) {
  const blocked = planCells(map, crew, plan);
  if (!blocked) return null;
  const walls = new Set(blocked);
  plan.g.forEach(([, c]) => walls.delete(c));
  let lure = 0;
  for (const [id, cell] of plan.g) {
    const m = crew.find((x) => x.id === id);
    const backed = near(cell).some((c) => blocked.has(c) || map.terrain[c] === '^');
    if (m.traits.includes('timid') && !backed) { blocked.delete(cell); continue; } // runs off
    if (m.role === 'guard') near(cell).forEach((c) => blocked.add(c));
    if (m.role === 'cook') lure = 1;
  }
  const attackers = map.bandits.slice(lure).map((b) => walk(map, blocked, b));
  const breaches = attackers.filter((a) => a.in).length;
  const res = {};
  let who = -1, halved = false;
  if (breaches) {
    halved = has(crew, 'trader');
    for (const [k, v] of Object.entries(RAID.LOSS)) res[k] = Math.round((v * breaches) / (halved ? 2 : 1));
    if (plan.g.length && !has(crew, 'healer') && hash2(map.n, SALT.hurt, seedInt) < RAID.HURT_CHANCE) {
      who = plan.g[Math.floor(hash2(map.n, SALT.who, seedInt) * plan.g.length)][0];
    }
  } else {
    res.coin = RAID.WIN.coin + 4 * map.n;
    res.morale = RAID.WIN.morale;
  }
  return { attackers, breaches, lured: lure > 0, halved, who, effect: { res, ...(who >= 0 ? { hurt: { who: RAID.HURT_DAYS } } : {}) } };
}
