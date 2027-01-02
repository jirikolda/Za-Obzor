// Lazy deterministic simulation. Pure functions: no clock, no Math.random, no globals.
// The caravan's state after step N depends only on the seed, the player's choices and N.
// All randomness is hash(seed, step); catch-up just runs the missing steps.

import { hash2 } from './rng.js';
import { legTile } from './roadgraph.js';
import { blankState, STEPS_PER_DAY, CHRON_TYPES } from './state.js';
import { generateCrew, crewChoice, addVeteran, CREW_SIZE } from './crew.js';
import { drawEvent, findEvent, applyEffect, crewEventChoice } from './events.js';
import { EVENTS } from './data/events.js';
import { VISIT } from './data/visit-data.js';
import { MOMENTS } from './data/moments-data.js';
import { weatherAt } from './weather.js';
import { supplyStep, resDelta } from './supplies.js';
import { applyTown, crewPlan } from './town.js';
import { TOWN } from './data/town-data.js';
import { landStep, MILESTONE_BY_ID } from './land.js';
import { seenFrom } from './fog.js';
import { RAID } from './data/raid-data.js';
import { ITEMS, BOON } from './data/items-data.js';
import { raidAt, raidMap, judge } from './raid.js';
import { loveDue } from './love.js';
import { CAVE } from './data/cave-data.js';
import { caveMap, tryMove, payout } from './cave.js';
import { active, fit, MIN_CREW } from './crew.js';

export const TUNING = {
  STEP_MS: 10 * 60 * 1000,        // one step = 10 real minutes
  CATCHUP_CAP_STEPS: 3 * STEPS_PER_DAY, // at most 3 days are simulated on one open; the rest is dropped
  CREW_DELAY_STEPS: STEPS_PER_DAY / 4, // the crew picks a road after 6 h of waiting
  TOWN_DELAY_STEPS: TOWN.DELAY_STEPS, // in a town the crew does its own errands and moves on after this long (6 h)
  BASE_SPEED: 1,                  // tiles per step on open plains (6 km per real hour); above 1 the trail would skip tiles (tools/tune-journey.mjs)
  // Speed multiplier by biome tile: DEEP, WATER (ford), SAND, PLAINS, FOREST, DESERT, HILLS, MARSH, MOUNTAIN, SNOW.
  BIOME_SPEED: [0, 0.45, 0.9, 1, 0.75, 0.7, 0.6, 0.5, 0.35, 0.3],
  EVENT_EVERY: 6,                 // an event may happen every 6 steps (1 h) while the caravan is on the road
  EVENT_OFFSET: 3,                // ...at this step within each window
  EVENT_CHANCE: 0.7,              // chance that a slot actually brings one (pacing: see tools/tune-journey.mjs)
  CHOICE_WEIGHT: 0.3,             // weight multiplier for events with choices (they halt the caravan) against those without
  COOLDOWN_SCALE: 1 / 6,          // multiplier on event cooldowns and `after` delays: slots come six times as often as the deck was written for
  LOCAL_WEIGHT: 3,                // weight multiplier for events tied to the biome underfoot, so each land feels like itself
  CREW_SENSE: 10,                 // how strongly the crew favours the road that looks shortest to the goal (crew.js)
  MOOD_PER_DAY_SCALE: 6.5,          // multiplier on each weather's daily morale drift (data/weather-data.js); 0 turns it off
  JOURNAL_MAX: 300,
};

// Stateless roll in [0,1) for a given step and salt.
export const roll = (seedInt, step, salt = 0) => hash2(step, salt, seedInt);

// Salts for event rolls; fork rolls use node ids (and node ids + 100000), so these never collide.
const SALT = { chance: 200001, pick: 200002, bind: 200003, voice: 200004, choice: 200005, town: 200006, bye: 200007, love: 200008, lovePick: 200009, cave: 200010 };

// The event deck in play. Tests may put their own on the road graph as `g.deck`.
export const deckOf = (g) => g.deck || EVENTS;

// An event by id, for showing it: from the deck, or one of the texts logged when the game is opened (moments.js).
export const shownEvent = (g, id) => findEvent(deckOf(g), id) || findEvent(MOMENTS, id);

// The weather the caravan is in at step s.step, from its seed, the step block and the biome under it (not stored in saves).
export function weatherNow(g, s) {
  const tile = s.pos.k === 'node' ? g.nodes[s.pos.node].tile : legTile(g.edges[s.pos.edge], s.pos.dir, s.pos.t);
  return weatherAt(g.seedInt, s.step, g.biome[tile]);
}

const same = (a, b) => a && b && a.edge === b.edge && a.dir === b.dir;

function log(s, k, t, n, extra) {
  s.journal.push({ s: k, t, n, ...extra });
  if (CHRON_TYPES.includes(t)) s.chron.push([k, t, n]);
  if (s.journal.length > TUNING.JOURNAL_MAX) s.journal.splice(0, s.journal.length - TUNING.JOURNAL_MAX);
  return s.journal[s.journal.length - 1];
}

// Runs `change` and notes on the journal record what it really did to the stores (`fx`, whole units, after clamping).
function noteFx(s, rec, change) {
  const before = { ...s.res }, out = change();
  const fx = resDelta(before, s.res);
  if (Object.keys(fx).length) rec.fx = fx;
  return out;
}

// `heir` (ending.js `heirOptions`) is the one thing brought from the last journey; it is stored so replays agree.
// With `depart` the journey opens on departure day: the caravan stands in the home town while the player picks the crew
// (from `s.pool`) and loads the wagon. Without it (tests, tools) the default crew is already on the road.
export function newGame(g, nowMs, heir = null, depart = false) {
  const s = blankState(g.seed, nowMs);
  s.start = g.startNode;
  s.dest = g.destNode;
  const people = generateCrew(s.seed, depart ? TOWN.POOL : CREW_SIZE);
  s.crew = people;
  if (heir) {
    s.heir = structuredClone(heir);
    if (heir.type === 'crew') addVeteran(people, heir.member, s.seed);
    else if (heir.type === 'item') s.items.push(heir.id);
    else if (heir.type === 'coin') s.res.coin += heir.n;
  }
  if (!depart) {
    enterNode(g, s, g.startNode, null, 0);
    return s;
  }
  s.pool = people;
  s.crew = [];
  fillCrew(s);
  s.res.food = TOWN.START_FOOD;
  s.res.water = TOWN.START_WATER;
  s.pos = { k: 'node', node: g.startNode };
  mark(s, g.nodes[g.startNode].tile);
  s.town = { node: g.startNode, since: 0, back: null, done: [], rum: null, depart: true };
  return s;
}

// Fills the empty seats from the pool: a veteran first, then in pool order.
function fillCrew(s) {
  const free = s.pool.filter((m) => !s.crew.some((c) => c.id === m.id)).sort((a, b) => !!b.veteran - !!a.veteran);
  s.crew = [...s.crew, ...structuredClone(free.slice(0, CREW_SIZE - s.crew.length))].sort((a, b) => a.id - b.id);
}

// Roads the caravan may take from the fork it is waiting at (never straight back, unless it is a dead end).
export function forkOptions(g, s) {
  if (!s.wait) return [];
  const node = g.nodes[s.wait.node];
  let opts = node.out.filter((o) => !same(o, s.wait.back));
  if (!opts.length) opts = node.out.slice();
  return opts.map((o) => ({ ...o, length: g.edges[o.edge].length, mix: g.edges[o.edge].mix }));
}

function mark(s, tile) {
  if (s.trail[s.trail.length - 1] !== tile) s.trail.push(tile);
}

function startLeg(s, o) {
  s.pos = { k: 'edge', edge: o.edge, dir: o.dir, t: 0 };
  s.wait = null;
}

// The caravan arrives at a node. A town (other than the destination and the starting point) stops it: `s.town` holds it
// there until the player leaves, or the crew does its errands after TOWN_DELAY_STEPS. Junctions are passed at once.
function enterNode(g, s, nodeId, came, k) {
  const node = g.nodes[nodeId];
  s.pos = { k: 'node', node: nodeId };
  mark(s, node.tile);
  if (nodeId === s.dest) { s.arrived = true; s.wait = null; s.town = null; log(s, k, 'end', nodeId); return; }
  const back = came ? { edge: came.edge, dir: -came.dir } : null;
  if (node.kind === 'town' && k > 0) {
    log(s, k, 'town', nodeId);
    if (s.items.includes('messenger')) farewell(g, s, 'messenger', k);
    const seen = s.towns[nodeId] || (s.towns[nodeId] = { v: 0 });
    seen.v++;
    s.town = { node: nodeId, since: k, back, done: [], rum: null };
    spy(g, s, townExits(g, s), s.town);
    return;
  }
  departNode(g, s, nodeId, back, k);
}

// With a spyglass, the towns at the far end of the roads from a fork come out of the fog. `wait.glass` names those
// that only the glass shows, so the crossroads can say so.
function spy(g, s, opts, at = s.wait) {
  if (!s.items.includes('spyglass')) return;
  for (const o of opts) {
    const far = g.nodes[o.to];
    if (far.kind !== 'town' || o.to === s.dest || s.heard.includes(far.tile) || seenFrom(s.trail, far.tile, g.size)) continue;
    s.heard.push(far.tile);
    (at.glass || (at.glass = [])).push(o.to);
  }
}

// Leaves a node: straight on if there is one road, else wait at the fork (never straight back unless it is a dead end).
function departNode(g, s, nodeId, back, k) {
  const node = g.nodes[nodeId];
  let opts = node.out.filter((o) => !same(o, back));
  if (!opts.length) { opts = node.out.slice(); if (back) log(s, k, 'turn', nodeId); }
  if (opts.length === 1) startLeg(s, opts[0]);
  else if (opts.length > 1) { s.wait = { node: nodeId, since: k, back }; spy(g, s, opts); log(s, k, 'fork', nodeId, { o: opts.length }); }
  else s.wait = null; // isolated node: nowhere to go
}

// Logs a picked moment as an ordinary event record. It has no effect; `open` keeps catch-up notices from repeating it.
export function logMoment(s, pick) {
  const n = structuredClone(s);
  log(n, n.step, 'ev', pick.id, { w: pick.who, w2: pick.who2, open: true });
  return n;
}

// ---- Towns: the caravan stands until the player leaves or the crew has done its errands ----

// A town action as a compact record for the journal and the decision list (no undefined fields: saves go through JSON).
const actRec = (act, by) => ({ a: act.a, ...(act.i !== undefined ? { i: act.i } : {}), by });

// Every road out of the town the caravan stands in, the one it came by included (`back`); `i` is what a decision stores.
export function townExits(g, s) {
  if (!s.town) return [];
  return g.nodes[s.town.node].out.map((o, i) => ({ ...o, i, back: !!same(o, s.town.back), length: g.edges[o.edge].length, mix: g.edges[o.edge].mix }));
}

// With `road` (one of townExits) the caravan takes it; without, it goes on as it would past any node.
function leaveTown(g, s, k, by, road) {
  const t = s.town;
  s.town = null;
  if (t.depart) { // those left behind are forgotten
    s.crew.sort((a, b) => a.id - b.id);
    const ids = new Set(s.crew.map((c) => c.id));
    for (const c of s.crew) for (const id of Object.keys(c.rel)) if (!ids.has(Number(id))) delete c.rel[id];
    delete s.pool;
  }
  log(s, k, 'tgo', t.node, { by });
  if (road) startLeg(s, road);
  else departNode(g, s, t.node, t.back, k);
}

// The crew's visit: a speaker picks a shopping list from their traits (see town.js), the affordable part is done, the caravan moves on.
function crewTown(g, s, k) {
  if (s.town.depart) fillCrew(s);
  const { who, plan } = crewPlan(s.crew, roll(g.seedInt, s.town.since, SALT.town));
  const node = s.town.node;
  for (const act of plan) {
    const before = { ...s.res };
    if (!applyTown(g, s, act).ok) continue;
    const fx = resDelta(before, s.res);
    log(s, k, 'tact', node, { ...actRec(act, 'c'), ...(Object.keys(fx).length ? { fx } : {}) });
  }
  s.decisions.push({ s: k, tw: node, a: 'crew', by: 'c', w: who });
  leaveTown(g, s, k, 'c');
}

function applyChoice(g, s, o, k, by) {
  s.decisions.push(by === 'c' ? { s: k, n: s.wait.node, e: o.edge, d: o.dir, by, w: o.who } : { s: k, n: s.wait.node, e: o.edge, d: o.dir, by });
  startLeg(s, o);
}

// Crew choice: one member speaks up (weighted by voice) and picks by their traits (see crew.js).
// Uses only traits and hash(seed, step), never morale or resources, so replays always agree.
// The returned option carries `who`, the id of the member who decided (-1 if the crew is empty).
export function crewPick(g, s) {
  const opts = forkOptions(g, s);
  const score = opts.map((o) => o.length + g.distToDest[o.to]);
  let best = 0;
  for (let i = 1; i < opts.length; i++) if (score[i] < score[best]) best = i;
  const { index, who } = crewChoice(s.crew, opts, best, roll(g.seedInt, s.wait.since, s.wait.node + 100000), roll(g.seedInt, s.wait.since, s.wait.node), TUNING.CREW_SENSE);
  return { ...opts[index], who };
}

// An event's effect, with what it did to people written into the journal.
function affect(s, eff, bind, k, rec) {
  for (const [t, id] of noteFx(s, rec, () => applyEffect(s, eff, bind))) log(s, k, t, id);
}

// ---- Events: drawn on a slot step while moving; one with choices halts the caravan until someone chooses ----

function maybeEvent(g, s, k) {
  if (roll(g.seedInt, k, SALT.chance) >= TUNING.EVENT_CHANCE) return;
  const deck = deckOf(g);
  const tile = legTile(g.edges[s.pos.edge], s.pos.dir, s.pos.t);
  const ctx = { step: k, biome: g.biome[tile], progress: progress(g, s), res: s.res, weather: weatherAt(g.seedInt, k, g.biome[tile]).id, crew: s.crew, items: s.items, flags: s.flags, choiceWeight: TUNING.CHOICE_WEIGHT, localWeight: TUNING.LOCAL_WEIGHT, cooldownScale: TUNING.COOLDOWN_SCALE };
  const d = drawEvent(deck, ctx, s.evs, roll(g.seedInt, k, SALT.pick), roll(g.seedInt, k, SALT.bind));
  if (!d) return;
  startEvent(s, findEvent(deck, d.id), d, k);
}

// The event happens to the people in `d`: applied at once, or it halts the caravan until someone chooses.
function startEvent(s, ev, d, k) {
  const used = s.evs[ev.id];
  s.evs[ev.id] = [k, (used ? used[1] : 0) + 1];
  const rec = log(s, k, 'ev', ev.id, { w: d.who, w2: d.who2 });
  if (ev.choices && ev.choices.length) s.event = { id: ev.id, since: k, w: d.who, w2: d.who2 };
  else affect(s, ev.effect, { who: d.who, who2: d.who2 }, k, rec);
}

// The next beat of the romance (love.js), if one is due. It takes the slot of an ordinary event.
function maybeLove(g, s, k) {
  const d = loveDue(s, progress(g, s), roll(g.seedInt, 0, SALT.love), roll(g.seedInt, k, SALT.lovePick));
  const ev = d && findEvent(deckOf(g), d.id); // a test deck may not have the story
  if (!ev) return false;
  startEvent(s, ev, d, k);
  return true;
}

function resolveEvent(g, s, ev, i, k, by, speaker) {
  const b = s.event;
  const rec = log(s, k, 'evr', ev.id, { c: i, by, w: b.w, w2: b.w2 });
  affect(s, ev.choices[i].effect, { who: b.w, who2: b.w2 }, k, rec);
  s.decisions.push(by === 'c' ? { s: k, ev: ev.id, i, by, w: speaker } : { s: k, ev: ev.id, i, by });
  s.event = null;
}

// The player's pick at a pending event. Returns a new state, or null if there is nothing to choose right now.
export function chooseEvent(g, s, i) {
  const ev = s.event && findEvent(deckOf(g), s.event.id);
  if (!ev || !ev.choices || !ev.choices[i]) return null;
  const n = structuredClone(s);
  resolveEvent(g, n, ev, i, n.step, 'p');
  return n;
}

// ---- Night raids: at most three a journey; the caravan waits for the player, however long that takes ----

const isNight = (k) => { const h = (VISIT.START_HOUR + k / 6) % 24; return h >= 21 || h < 5; };

function maybeRaid(g, s, k) {
  if (g.raids === false || s.raids >= RAID.AT.length) return; // tests may switch raids off
  const p = progress(g, s);
  if (p < raidAt(g.seedInt, s.raids) || !isNight(k)) return;
  if (g.biome[legTile(g.edges[s.pos.edge], s.pos.dir, s.pos.t)] !== RAID.BIOME) return; // bandits keep to the forest; a due raid waits for one
  if (s.raidEnd && k - s.raidEnd < RAID.GAP_STEPS) return;
  s.raid = { n: s.raids, since: k };
  s.raids++;
  log(s, k, 'raid', s.raid.n);
}

// The player's defence of the camp (see raid.js). Returns a new state, or null if there is no raid or the plan is not allowed.
export function raidDo(g, s, plan) {
  if (!s.raid) return null;
  const n = structuredClone(s);
  const out = judge(g.seedInt, raidMap(g.seedInt, n.raid.n, n.raid.since), n.crew, plan, n.items);
  if (!out) return null;
  const rec = log(n, n.step, 'raidr', n.raid.n, { c: out.breaches });
  affect(n, out.effect, { who: out.who, who2: -1 }, n.step, rec);
  n.decisions.push({ s: n.step, raid: n.raid.n, w: structuredClone(plan.w), g: structuredClone(plan.g), by: 'p' });
  n.raidEnd = n.step;
  n.raid = null;
  return n;
}

// ---- The mountain cave: rare, at most CAVE.MAX a journey. The crew passes it by; once someone is inside, it waits ----

function maybeCave(g, s, k) {
  const seen = s.flags.cavern; // { s: step of the last cave, n: how many so far }
  if (g.caves === false || (seen && ((seen.n || 1) >= CAVE.MAX || k - seen.s < CAVE.GAP_STEPS))) return false; // tests may switch caves off
  if (g.biome[legTile(g.edges[s.pos.edge], s.pos.dir, s.pos.t)] !== CAVE.BIOME) return false;
  if (active(s.crew).length <= MIN_CREW || !fit(s.crew).length) return false; // a fall costs a member, never below MIN_CREW
  if (roll(g.seedInt, k, SALT.cave) >= CAVE.CHANCE) return false;
  s.cave = { since: k, who: -1, moves: [] };
  s.flags.cavern = { s: k, n: seen ? (seen.n || 1) + 1 : 1 };
  log(s, k, 'cave', 0);
  return true;
}

function passCave(s, k, by) {
  s.decisions.push({ s: k, cv: 'pass', by });
  log(s, k, 'caver', by === 'c' ? 'skip' : 'pass');
  s.cave = null;
}

function endCave(s, run) {
  const who = s.cave.who, win = run.end === 'chest', fall = run.end === 'fall';
  const rec = log(s, s.step, 'caver', run.end, { w: who, c: payout(run) });
  const morale = win ? CAVE.MORALE_WIN : fall ? CAVE.MORALE_FALL : 0;
  affect(s, { res: { coin: payout(run), morale }, ...(fall ? { leave: 'who' } : {}) }, { who, who2: -1 }, s.step, rec);
  s.cave = null;
}

// The player at the cave: { a: 'pass' }, { a: 'go', i: memberId }, then the moves of cave.js as { a: 'o'|'s'|'x', i }.
// Returns a new state, or null if it cannot be done now.
export function caveDo(g, s, act) {
  const c = s.cave;
  if (!c) return null;
  const n = structuredClone(s);
  const note = { s: n.step, cv: act.a, ...(act.i !== undefined ? { i: act.i } : {}), by: 'p' };
  if (c.who < 0) {
    if (act.a === 'pass') { passCave(n, n.step, 'p'); return n; }
    if (act.a !== 'go' || !fit(n.crew).some((m) => m.id === act.i)) return null;
    const has = (role) => active(n.crew).some((m) => m.role === role); // they help whoever goes in
    n.cave = { ...n.cave, who: act.i, scout: has('scout'), wright: has('wright') };
    n.decisions.push(note);
    return n;
  }
  const move = act.i !== undefined ? [act.a, act.i] : [act.a];
  const run = tryMove(caveMap(g.seedInt, c.since), c.moves, c, move);
  if (!run) return null;
  n.cave.moves.push(move);
  n.decisions.push(note);
  if (run.end) endCave(n, run);
  return n;
}

// ---- Companions and things that act by themselves (data/items-data.js) ----

function farewell(g, s, id, k) {
  const bye = ITEMS[id].bye, paid = !bye.chance || roll(g.seedInt, k, SALT.bye) < bye.chance;
  s.items = s.items.filter((x) => x !== id);
  const rec = log(s, k, 'bye', id, bye.chance && paid ? { c: 1 } : undefined);
  if (paid && bye.res) noteFx(s, rec, () => applyEffect(s, { res: bye.res }, { who: -1, who2: -1 }));
}

function stepItems(g, s, k) {
  for (const id of [...s.items]) {
    const days = ITEMS[id]?.days, since = s.flags[id]?.s;
    if (days && since !== undefined && k - since >= days * STEPS_PER_DAY) farewell(g, s, id, k);
  }
  const standing = s.town || s.wait || s.event || s.raid || s.cave;
  const lift = (s.items.includes('flute') && standing ? BOON.FLUTE : 0) + (s.items.includes('musician') ? BOON.MUSICIAN : 0);
  if (lift && s.res.morale < BOON.MOOD_CAP) s.res.morale = Math.min(BOON.MOOD_CAP, s.res.morale + lift / STEPS_PER_DAY);
}

// How much faster the things aboard make the caravan over this land.
const itemPace = (items, biome) => (biome === 9 && items.includes('snowshoes') ? BOON.SNOWSHOES : 1) * ((biome === 8 || biome === 9) && items.includes('guide') ? BOON.GUIDE : 1);

function stepOnce(g, s) {
  const k = s.step;
  stepItems(g, s, k);
  for (const m of s.crew) if (m.hurt && k >= m.hurt) { delete m.hurt; log(s, k, 'well', m.id); }
  if (s.town && k - s.town.since >= TUNING.TOWN_DELAY_STEPS) crewTown(g, s, k);
  if (s.wait && k - s.wait.since >= TUNING.CREW_DELAY_STEPS) applyChoice(g, s, crewPick(g, s), k, 'c');
  if (s.cave && s.cave.who < 0 && k - s.cave.since >= TUNING.CREW_DELAY_STEPS) passCave(s, k, 'c');
  if (s.event) {
    const ev = findEvent(deckOf(g), s.event.id);
    if (!ev || !ev.choices || !ev.choices.length) s.event = null; // the deck changed under an old save: let it go
    else if (k - s.event.since >= TUNING.CREW_DELAY_STEPS) {
      const p = crewEventChoice(s.crew, ev, roll(g.seedInt, s.event.since, SALT.voice), roll(g.seedInt, s.event.since, SALT.choice));
      resolveEvent(g, s, ev, p.index, k, 'c', p.who);
    }
  }
  if (!s.event && !s.raid && !s.cave && s.pos.k === 'edge') maybeRaid(g, s, k);
  if (!s.event && !s.raid && !s.cave && s.pos.k === 'edge' && k % TUNING.EVENT_EVERY === TUNING.EVENT_OFFSET && !maybeCave(g, s, k) && !maybeLove(g, s, k)) maybeEvent(g, s, k);
  if (s.pos.k === 'edge' && !s.event && !s.raid && !s.cave) {
    const e = g.edges[s.pos.edge];
    const tile = legTile(e, s.pos.dir, s.pos.t);
    const cart = 0.6 + 0.4 * (s.res.cart / 100);
    const wx = weatherAt(g.seedInt, k, g.biome[tile]);
    s.res.morale = Math.max(0, Math.min(100, s.res.morale + (wx.mood * (s.items.includes('furs') && ['snow', 'blizzard', 'frost'].includes(wx.id) && wx.mood < 0 ? BOON.FURS : 1) * TUNING.MOOD_PER_DAY_SCALE) / STEPS_PER_DAY));
    const sup = supplyStep(s, g.biome[tile], wx); // eating, drinking, foraging, cart wear and repair; slows but never stops
    for (const [kind, what] of sup.marks) log(s, k, kind, what);
    if (s.items.includes('wheel') && s.res.cart < BOON.WHEEL_AT) {
      s.items = s.items.filter((x) => x !== 'wheel');
      s.res.cart += BOON.WHEEL;
      log(s, k, 'used', 'wheel', { fx: { cart: BOON.WHEEL } });
    }
    if (s.dry) for (const i of ['food', 'water']) if (s.res[i] <= 0) s.dry[i]++;
    const before = progress(g, s);
    s.pos.t += TUNING.BASE_SPEED * TUNING.BIOME_SPEED[g.biome[tile]] * cart * wx.speed * sup.speed * itemPace(s.items, g.biome[tile]);
    if (s.pos.t >= e.length) enterNode(g, s, s.pos.dir === 1 ? e.b : e.a, { edge: s.pos.edge, dir: s.pos.dir }, k);
    else mark(s, legTile(e, s.pos.dir, s.pos.t));
    for (const id of landStep(s, g.biome[tile], before, progress(g, s))) {
      const mood = MILESTONE_BY_ID.get(id).morale;
      log(s, k, 'mark', id, mood ? { fx: { morale: mood } } : undefined);
    }
  }
  s.step = k + 1;
}

// Returns a new state advanced to targetStep. The input is never modified.
export function advanceTo(g, s, targetStep) {
  const n = structuredClone(s);
  while (n.step < targetStep) {
    if (n.arrived) { n.step = targetStep; break; }
    stepOnce(g, n);
  }
  return n;
}

// The player's action in the town the caravan stands in (see town.js for the actions). Returns a new state, or null if it cannot be done now.
export function townDo(g, s, act) {
  if (!s.town) return null;
  const n = structuredClone(s);
  if (!applyTown(g, n, act).ok) return null;
  const fx = resDelta(s.res, n.res);
  if (act.a !== 'pick') log(n, n.step, 'tact', n.town.node, { ...actRec(act, 'p'), ...(Object.keys(fx).length ? { fx } : {}) });
  n.decisions.push({ s: n.step, tw: n.town.node, ...actRec(act, 'p') });
  return n;
}

// The player moves the caravan on from a town, by road `i` of townExits if one is given (decisions from before the
// choice existed have none). Returns a new state, or null if the caravan is not in a town or there is no such road.
export function townLeave(g, s, i) {
  if (!s.town || (s.town.depart && s.crew.length < CREW_SIZE)) return null;
  const road = i === undefined ? null : townExits(g, s)[i];
  if (road === undefined) return null;
  const n = structuredClone(s);
  n.decisions.push({ s: n.step, tw: n.town.node, a: 'go', ...(road ? { i } : {}), by: 'p' });
  leaveTown(g, n, n.step, 'p', road);
  return n;
}

// The player's pick at the current fork. Returns a new state, or null if it is not a valid choice right now.
export function choose(g, s, edge, dir) {
  const o = forkOptions(g, s).find((x) => x.edge === edge && x.dir === dir);
  if (!o) return null;
  const n = structuredClone(s);
  applyChoice(g, n, o, n.step, 'p');
  return n;
}

// Catch up to the real time `nowMs`. A clock that went backwards adds no steps and just re-anchors;
// a long absence is capped, and the surplus is dropped rather than banked.
export function tick(g, s, nowMs) {
  let steps = 0, carry = s.clock.carryMs, capped = false;
  const elapsed = nowMs - s.clock.lastMs;
  if (Number.isFinite(nowMs) && Number.isFinite(elapsed) && elapsed > 0) {
    const total = elapsed + carry;
    steps = Math.floor(total / TUNING.STEP_MS);
    carry = total - steps * TUNING.STEP_MS;
    if (steps > TUNING.CATCHUP_CAP_STEPS) { steps = TUNING.CATCHUP_CAP_STEPS; carry = 0; capped = true; }
  } else if (!Number.isFinite(nowMs)) {
    return { state: s, steps: 0, capped: false };
  }
  const n = steps ? advanceTo(g, s, s.step + steps) : { ...s }; // most calls find no step due: skip the deep copy
  n.clock = { lastMs: nowMs, carryMs: carry };
  return { state: n, steps, capped };
}

// Rebuild a journey from nothing: only the player's decisions are needed (crew picks re-derive themselves).
export function replay(g, decisions, toStep, heir = null, depart = false) {
  let s = newGame(g, 0, heir, depart);
  for (const d of decisions) {
    if (d.by !== 'p') continue;
    s = advanceTo(g, s, d.s);
    let c;
    if (d.cv !== undefined) c = caveDo(g, s, { a: d.cv, i: d.i });
    else if (d.raid !== undefined) c = s.raid && s.raid.n === d.raid ? raidDo(g, s, d) : null;
    else if (d.tw !== undefined) c = s.town && s.town.node === d.tw ? (d.a === 'go' ? townLeave(g, s, d.i) : townDo(g, s, { a: d.a, i: d.i })) : null;
    else if (d.ev !== undefined) c = s.event && s.event.id === d.ev ? chooseEvent(g, s, d.i) : null;
    else c = choose(g, s, d.e, d.d);
    if (c) s = c;
  }
  return advanceTo(g, s, toStep);
}

// Where the caravan is, for the map marker.
export function caravanXY(g, s) {
  let tile;
  if (s.pos.k === 'node') tile = g.nodes[s.pos.node].tile;
  else tile = legTile(g.edges[s.pos.edge], s.pos.dir, s.pos.t);
  return { tile, x: tile % g.size, y: (tile / g.size) | 0 };
}

// Road tiles still to go by the shortest road, and 0..1 progress against the start's distance.
export function remaining(g, s) {
  if (s.pos.k === 'node') return g.distToDest[s.pos.node];
  const e = g.edges[s.pos.edge];
  const [ahead, behind] = s.pos.dir === 1 ? [e.b, e.a] : [e.a, e.b];
  return Math.min(e.length - s.pos.t + g.distToDest[ahead], s.pos.t + g.distToDest[behind]);
}
export const progress = (g, s) => Math.max(0, Math.min(1, 1 - remaining(g, s) / g.distToDest[s.start]));
