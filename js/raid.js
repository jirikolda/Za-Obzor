// Night raid rules. Pure: no DOM, no clock, no Math.random. A "plan" is what the player built:
//   { w: [[piece index, first cell, vertical 0|1]], g: [[member id, cell]] }   cell = row * SIZE + column

import { RAID, PIECES, LEVELS } from './data/raid-data.js';
import { hash2, mulberry32 } from './rng.js';
import { fit } from './crew.js';

const N = RAID.SIZE;
const CAMP = 'FHSC';
const SALT = { map: 300001, at: 300003, hurt: 300004, who: 300005 };

// Progress at which raid `n` of this journey becomes due.
export const raidAt = (seedInt, n) => RAID.AT[n] + hash2(n, SALT.at, seedInt) * RAID.JITTER;

// Bandits lurk on the outer ring, where nothing can be built: the camp has to be ringed, they cannot be walled in.
export const onEdge = (cell) => cell < N || cell >= N * (N - 1) || cell % N === 0 || cell % N === N - 1;
const INNER = Array.from({ length: N * N }, (_, i) => i).filter((i) => !onEdge(i));
const CORE = INNER.filter((i) => { const r = (i / N) | 0, c = i % N; return r > 1 && r < N - 2 && c > 1 && c < N - 2; }); // the middle 3x3

// The cells to block so that nothing gets from outside into `region`.
function ringOf(terrain, region) {
  const ring = new Set();
  for (const x of region) for (const y of near(x)) if (!region.has(y) && terrain[y] !== '^' && terrain[y] !== '~') ring.add(y);
  return ring;
}

// Every ring that could close off the camp: round it, or round it together with some of the middle cells.
function rings(terrain, camp) {
  const rest = CORE.filter((c) => !camp.includes(c) && terrain[c] === '.');
  return Array.from({ length: 1 << rest.length }, (_, bits) => ringOf(terrain, new Set([...camp, ...rest.filter((_, i) => bits & (1 << i))])));
}

// Lays the pieces (longest first) exactly on the cells of `ring`, leaving one cell for each guard. Null if they do not fit.
function cover(ring, pieces, p = 0) {
  if (p === pieces.length) return ring.size <= RAID.GUARDS ? { w: [], g: [...ring].sort((a, b) => a - b) } : null;
  for (const from of ring) for (let v = 0; v < (PIECES[pieces[p]].len > 1 ? 2 : 1); v++) {
    const cells = pieceCells(pieces[p], from, v);
    if (!cells || !cells.every((c) => ring.has(c))) continue;
    const left = new Set(ring);
    cells.forEach((c) => left.delete(c));
    const out = cover(left, pieces, p + 1);
    if (out) { out.w.unshift([p, from, v]); return out; }
  }
  return null;
}

// Takes `n` random items out of a copy of `list`.
function draw(list, n, rnd) {
  const bag = list.slice(), out = [];
  while (out.length < n && bag.length) out.push(bag.splice(Math.floor(rnd() * bag.length), 1)[0]);
  return out;
}

function attempt(level, rnd) {
  const terrain = Array(N * N).fill('.');
  const camp = draw(CORE, level.camp, rnd);
  camp.forEach((c, i) => { terrain[c] = 'FHSC'[i]; });
  const [lo, hi] = level.rocks;
  const rocks = draw(INNER.filter((c) => !camp.includes(c)), lo + Math.floor(rnd() * (hi - lo + 1)), rnd);
  const water = rnd() < 0.5;
  for (const c of rocks) terrain[c] = water ? '~' : '^';
  const need = level.pieces.reduce((a, t) => a + PIECES[t].len, RAID.GUARDS);
  const all = rings(terrain, camp);
  if (Math.min(...all.map((r) => r.size)) !== need) return null; // a cheaper ring would leave pieces to spare
  for (const ring of all) {
    if (ring.size !== need || [...ring].some(onEdge)) continue;
    const solution = cover(ring, level.pieces);
    if (!solution) continue;
    // every guard spot touches a piece or a rock, so that even a timid guard stays there
    const solid = new Set([...ring].filter((c) => !solution.g.includes(c)));
    if (solution.g.every((c) => around(c).some((x) => solid.has(x) || terrain[x] === '^'))) return { terrain, solution };
  }
  return null;
}

// The map of raid `n`, drawn from the journey's seed and the step it began at: terrain per cell, where the bandits lurk,
// the pieces handed out and one solution.
export function raidMap(seedInt, n, since = 0) {
  const level = LEVELS[n], rnd = mulberry32(Math.floor(hash2(since * 4 + n, SALT.map, seedInt) * 4294967296));
  let made = null;
  while (!made) made = attempt(level, rnd);
  const edge = Array.from({ length: N * N }, (_, i) => i).filter(onEdge);
  const bandits = [];
  for (const c of draw(edge, edge.length, rnd)) {
    if (bandits.length < level.bandits && !bandits.some((b) => near(b).includes(c))) bandits.push(c);
  }
  for (const c of edge) if (!bandits.includes(c) && rnd() < 0.55) made.terrain[c] = 'T';
  return { n, terrain: made.terrain, bandits, pieces: level.pieces.slice(), solution: made.solution };
}

// The up to eight cells around one.
const around = (cell) => {
  const r = (cell / N) | 0, c = cell % N, out = [];
  for (let y = Math.max(0, r - 1); y <= Math.min(N - 1, r + 1); y++) {
    for (let x = Math.max(0, c - 1); x <= Math.min(N - 1, c + 1); x++) if (y !== r || x !== c) out.push(y * N + x);
  }
  return out;
};

const has = (crew, role) => fit(crew).some((m) => m.role === role);

// What this crew brings to the map.
// Each guard the crew cannot field is made up for with a barrel, so the camp can always be held.
// A dog travelling along is one blocker on top. It goes last, so that the indices of the other pieces never move.
export const raidPieces = (map, crew, items = []) => {
  const missing = Math.max(0, RAID.GUARDS - fit(crew).length);
  return [...map.pieces, ...Array(missing + (has(crew, 'wright') ? 1 : 0)).fill('barrel'), ...(items.includes('dog') ? ['dog'] : [])];
};

// The stored solution played with this crew: the drawn pieces, and a guard (or a stand-in barrel) on each guard spot.
export function solutionPlan(map, crew) {
  const here = fit(crew), pieces = raidPieces(map, crew);
  return {
    w: [...map.solution.w, ...map.solution.g.slice(here.length).map((c, i) => [map.pieces.length + i, c, 0])],
    g: map.solution.g.slice(0, here.length).map((c, i) => [here[i].id, c]),
  };
}
// A cell worth defending, if a scout is along; else -1.
export const scoutHint = (map, crew) => (has(crew, 'scout') ? map.solution.w[0][1] : -1);

// Cells a piece would take, or null if it leaves the map.
export function pieceCells(type, cell, vertical) {
  const len = PIECES[type].len, r = (cell / N) | 0, c = cell % N;
  if (cell < 0 || cell >= N * N || (vertical ? r : c) + len > N) return null;
  return Array.from({ length: len }, (_, i) => cell + i * (vertical ? N : 1));
}

// Whether every cell is bare grass with no piece or guard on it.
export const isFree = (map, taken, cells) => !!cells && cells.every((c) => !onEdge(c) && map.terrain[c] === '.' && !taken.has(c));

const near = (cell) => {
  const r = (cell / N) | 0, c = cell % N, out = [];
  if (r > 0) out.push(cell - N);
  if (r < N - 1) out.push(cell + N);
  if (c > 0) out.push(cell - 1);
  if (c < N - 1) out.push(cell + 1);
  return out;
};

// The cells the plan occupies, or null if the plan is not allowed.
export function planCells(map, crew, plan, items = []) {
  const pieces = raidPieces(map, crew, items), here = fit(crew), taken = new Set(), used = new Set(), posted = new Set();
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
export function judge(seedInt, map, crew, plan, items = []) {
  const blocked = planCells(map, crew, plan, items);
  if (!blocked) return null;
  const walls = new Set(blocked);
  plan.g.forEach(([, c]) => walls.delete(c));
  let lure = 0, caught = 0;
  for (const [id, cell] of plan.g) {
    const m = crew.find((x) => x.id === id);
    const backed = around(cell).some((c) => blocked.has(c) || map.terrain[c] === '^');
    if (m.traits.includes('timid') && !backed) { blocked.delete(cell); continue; } // runs off
    if (m.role === 'guard') caught = 1;
    if (m.role === 'cook') lure = 1;
  }
  const attackers = map.bandits.slice(lure + caught).map((b) => walk(map, blocked, b));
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
  return { attackers, breaches, caught: caught > 0, lured: lure > 0, halved, who, effect: { res, ...(who >= 0 ? { hurt: { who: RAID.HURT_DAYS } } : {}) } };
}
