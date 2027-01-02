// The cave puzzle. Pure: no DOM, no clock, no Math.random. The layout comes from (seed, step the cave was found),
// everything else from the list of moves, so a reload can never take a move back.
//   moves: ['o', cell] walk into a cell · ['s', cell] have a cell checked (scout) · ['x'] come back out

import { CAVE } from './data/cave-data.js';
import { hash2, mulberry32 } from './rng.js';

const N = CAVE.SIZE;
const SALT = 400001;

const around = (i, diag) => {
  const out = [], r = (i / N) | 0, c = i % N;
  for (let dr = -1; dr < 2; dr++) for (let dc = -1; dc < 2; dc++) {
    if ((!dr && !dc) || (!diag && dr && dc)) continue;
    const y = r + dr, x = c + dc;
    if (y >= 0 && y < N && x >= 0 && x < N) out.push(y * N + x);
  }
  return out;
};
export const near = (i) => around(i, false); // where one can walk
export const adj = (i) => around(i, true);   // what a number counts
export const pitsAround = (cells, i) => adj(i).filter((j) => cells[j] === 'pit').length;

// Logic only: derives safe cells and pits from the opened numbers (single rule and subset rule).
export function deduce(cells, open, safe, pit) {
  for (let changed = true; changed;) {
    changed = false;
    const cons = [...open].map((i) => ({
      u: adj(i).filter((j) => !safe.has(j) && !pit.has(j)),
      n: pitsAround(cells, i) - adj(i).filter((j) => pit.has(j)).length,
    })).filter((k) => k.u.length);
    const mark = (list, set) => { for (const j of list) if (!safe.has(j) && !pit.has(j)) { set.add(j); changed = true; } };
    for (const a of cons) {
      if (a.n === 0) mark(a.u, safe); else if (a.n === a.u.length) mark(a.u, pit);
      for (const b of cons) if (a !== b && a.u.every((j) => b.u.includes(j))) {
        const rest = b.u.filter((j) => !a.u.includes(j)), n = b.n - a.n;
        if (n === 0) mark(rest, safe); else if (n === rest.length) mark(rest, pit);
      }
    }
  }
}

// Walks to the chest without ever guessing. Returns how many cells it opened, or null if it would have to guess.
export function solve(cells) {
  const goal = cells.indexOf('chest'), open = new Set([CAVE.START]), pit = new Set();
  const safe = new Set([CAVE.START, ...cells.flatMap((x, i) => (x && x !== 'pit' ? [i] : []))]); // loot is never on a pit
  const dist = (i) => Math.abs(((i / N) | 0) - ((goal / N) | 0)) + Math.abs((i % N) - (goal % N));
  while (!open.has(goal)) {
    deduce(cells, open, safe, pit);
    const next = [...safe].filter((i) => !open.has(i) && near(i).some((j) => open.has(j))).sort((a, b) => dist(a) - dist(b));
    if (!next.length) return null;
    open.add(next[0]);
  }
  return open.size - 1;
}

// { cells: ['', 'pit', 'coin', 'chest'], torch }. Only caves that logic alone can finish are handed out.
export function caveMap(seedInt, since) {
  const rnd = mulberry32(Math.floor(hash2(since, SALT, seedInt) * 2 ** 32));
  for (;;) {
    const cells = Array(N * N).fill('');
    const free = [...cells.keys()].filter((i) => i !== CAVE.START && !adj(CAVE.START).includes(i));
    const take = (from = free) => { const i = from[Math.floor(rnd() * from.length)]; free.splice(free.indexOf(i), 1); return i; };
    cells[take(free.filter((i) => i < N))] = 'chest';
    for (let k = 0; k < CAVE.PURSES; k++) cells[take()] = 'coin';
    for (let k = 0; k < CAVE.PITS; k++) cells[take()] = 'pit';
    const cost = solve(cells);
    if (cost !== null && cost >= CAVE.MIN_COST) return { cells, torch: cost + CAVE.RESERVE };
  }
}

const blank = (map, perks) => ({ open: [CAVE.START], seen: [], me: CAVE.START, torch: map.torch, loot: 0, plank: !!perks.wright, scout: !!perks.scout, end: null, last: null });

export const canWalk = (map, run, i) => !run.end && !run.open.includes(i) && !(run.seen.includes(i) && map.cells[i] === 'pit') &&
  near(i).some((j) => run.open.includes(j) && map.cells[j] !== 'pit');

// One move applied to `run` in place; false if it is not allowed.
function step(map, run, [a, i]) {
  if (run.end) return false;
  if (a === 'x') { run.end = 'out'; return true; }
  if (a === 's') {
    if (!run.scout || !(i >= 0 && i < N * N) || run.open.includes(i)) return false;
    run.scout = false;
    run.seen.push(i);
    run.last = map.cells[i] === 'pit' ? 'isPit' : 'isSafe';
    return true;
  }
  if (a !== 'o' || !canWalk(map, run, i)) return false;
  run.torch--;
  run.open.push(i);
  run.me = i;
  const x = map.cells[i];
  run.last = 'ground';
  if (x === 'pit') {
    if (!run.plank) { run.end = 'fall'; return true; }
    run.plank = false;
    run.last = 'plank';
  } else if (x === 'coin') { run.loot += CAVE.PURSE; run.last = 'purse'; }
  else if (x === 'chest') { run.loot += CAVE.CHEST; run.end = 'chest'; return true; }
  if (!run.torch) run.end = 'dark';
  return true;
}

// The expedition after `moves`. `perks`: { scout, wright }, who is in the crew.
export function runCave(map, moves, perks) {
  const run = blank(map, perks);
  for (const m of moves) step(map, run, m);
  return run;
}

// Whether `move` may follow `moves`: the run after it, or null.
export function tryMove(map, moves, perks, move) {
  const run = runCave(map, moves, perks);
  return step(map, run, move) ? run : null;
}

// Coin brought out at the end.
export const payout = (run) => (run.end === 'fall' ? 0 : run.end === 'dark' ? Math.floor(run.loot / 2) : run.loot);
