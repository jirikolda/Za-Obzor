// The night raid screen: the grid, the tray of pieces and guards, and the bandits' walk. Rules live in raid.js.

import { RAID, PIECES, RAID_TEXT as T } from './data/raid-data.js';
import { raidMap, raidPieces, scoutHint, pieceCells, isFree, onEdge, judge, solutionPlan } from './raid.js';
import { fit, roleName } from './crew.js';
import { ART, ART_CELL } from './data/raid-art.js';

const N = RAID.SIZE;

const atlas = new Image();
atlas.src = 'assets/scene/raid.png';

const canvas = (w, h) => { const cv = document.createElement('canvas'); cv.width = w * ART_CELL; cv.height = h * ART_CELL; cv.setAttribute('aria-hidden', 'true'); return cv; };
// Draws a picture from the atlas; `part` picks one cell of a piece that covers several.
function paint(ctx, name, part = null) {
  const [x, y, w, h] = ART[name], C = ART_CELL;
  const dx = part === null || w === 1 ? 0 : part, dy = part === null || h === 1 ? 0 : part;
  const sw = part === null ? w : 1, sh = part === null ? h : 1;
  ctx.drawImage(atlas, (x + dx) * C, (y + dy) * C, sw * C, sh * C, 0, 0, sw * C, sh * C);
}
function icon(name) {
  const [, , w, h] = ART[name], cv = canvas(w, h), ctx = cv.getContext('2d');
  if (ctx && atlas.complete) paint(ctx, name);
  return cv;
}
const person = (m) => `${ART[`${m.role}_m`] ? m.role : 'guard'}_${m.g === 'f' ? 'f' : 'm'}`;

// What lies under and stands on a terrain cell; `i` varies the look from cell to cell.
function scenery(t, i, frame) {
  const v = (i * 7 + ((i / 7) | 0) * 3) % 12;
  if (t === 'T') return [`forest${v % 2}`, `tree${v % 3}`];
  if (t === '^') return [`rock${v % 2}`];
  if (t === '~') return ['water'];
  if (t === 'F') return [`earth${v % 2}`, `fire${frame % 3}`];
  if ('HSC'.includes(t)) return [`earth${v % 2}`, t];
  return [`grass${v % 4}`];
}

const STEP_MS = 600; // one cell of a bandit's walk

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

// `root` is the sheet's body. `onConfirm(plan)` settles the raid and returns false if it could not.
export function createRaidView(root, { onConfirm, onDone, still }) {
  let key = '', seedInt = 0, map = null, crew = [], pieces = [], bag = [];
  let walls = new Map(), guards = new Map(), sel = { p: 0 }, vertical = 0, armed = false, played = false, walk = 0, walkers = [], reveal = 0, showing = false, ended = [], result = '', frame = 0, flicker = 0, last = [];

  const grid = el('div', 'raid-grid'), tray = el('div', 'raid-tray'), crewRow = el('div', 'raid-tray');
  const msg = el('p', 'raid-caption'), row = el('div', 'raid-row');
  const button = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const symbol = (b, path, label) => {
    b.innerHTML = `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="square" aria-hidden="true"><path d="${path}"/></svg>`;
    b.setAttribute('aria-label', label);
    b.title = label;
    return b;
  };
  const rotate = symbol(button('', undefined, () => { vertical ^= 1; disarm(); drawTray(); say(`${T.rotate}: ${vertical ? T.vertical : T.horizontal}`); }), 'M19 12a7 7 0 1 1-2.5-5.4M18 2v5h-5', T.rotate);
  const reset = symbol(button('', undefined, () => { clear(); draw(); say(T.help); }), 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5', T.reset);
  const go = symbol(button('raid-go', undefined, confirm), 'M4 13l5 5L20 6', T.confirm);
  const done = button('raid-go wide', T.done, () => onDone());
  // After a lost night the board can show how the camp could have been held, and back.
  const flip = button('wide', '', () => answer(!showing));
  msg.setAttribute('aria-live', 'polite');
  row.append(rotate, reset, go);
  root.replaceChildren(el('p', 'raid-goal', T.goal), grid, tray, crewRow, msg, row, flip, done);
  const cells = Array.from({ length: N * N }, (_, i) => { const b = button('', undefined, () => tap(i)); grid.append(b); return b; });

  const say = (text) => { msg.textContent = text; };
  function disarm() { armed = false; go.classList.remove('armed'); }
  function clear() { walls = new Map(); guards = new Map(); sel = { p: 0 }; disarm(); }

  const takenCells = () => {
    const taken = new Map();
    for (const [p, w] of walls) for (const c of pieceCells(pieces[p], w.c, w.v)) taken.set(c, { p });
    for (const [m, c] of guards) taken.set(c, { m });
    return taken;
  };
  const plan = () => ({ w: [...walls].map(([p, w]) => [p, w.c, w.v]), g: [...guards].map(([m, c]) => [m, c]) });
  const next = () => { const p = pieces.findIndex((_, i) => !walls.has(i)); return p >= 0 ? { p } : sel; };

  function describe() {
    if (sel.m !== undefined) {
      const m = crew.find((x) => x.id === sel.m);
      const notes = [T.perks[m.role], m.traits.includes('timid') ? T.timid : ''].filter(Boolean).join('; ');
      return `${m.name} · ${roleName(m)}${notes ? ': ' + notes : ''}`;
    }
    const type = pieces[sel.p];
    if (type === 'dog') return `${PIECES.dog.cs}: ${T.dog}`;
    const left = pieces.filter((t, i) => t === type && !walls.has(i)).length;
    return `${PIECES[type].cs} · zbývá ${left}`;
  }

  function tap(i) {
    if (played) return;
    disarm();
    const taken = takenCells(), on = taken.get(i);
    if (on) { // pick it up again
      if (on.p !== undefined) { vertical = walls.get(on.p).v; walls.delete(on.p); sel = { p: on.p }; }
      else { guards.delete(on.m); sel = { m: on.m }; }
    } else if (onEdge(i)) {
      return say(T.edge);
    } else if (sel.m !== undefined) {
      if (!isFree(map, taken, [i])) return say(T.noRoom);
      if (!guards.has(sel.m) && guards.size >= RAID.GUARDS) return say(T.full);
      guards.set(sel.m, i);
      sel = next();
    } else {
      walls.delete(sel.p);
      const free = takenCells(), step = vertical ? N : 1;
      let placed = null; // the tapped cell is the start of the piece, or else any other part of it
      for (let k = 0; k < PIECES[pieces[sel.p]].len && placed === null; k++) {
        const from = i - k * step, list = from >= 0 ? pieceCells(pieces[sel.p], from, vertical) : null;
        if (list && list.includes(i) && isFree(map, free, list)) placed = from;
      }
      if (placed === null) { draw(); return say(T.noRoom); }
      walls.set(sel.p, { c: placed, v: vertical });
      sel = next();
    }
    draw();
    say(describe());
  }

  function draw(bandits = map.bandits, trail = new Set()) {
    last = [bandits, trail];
    if (!showing) ended = last;
    const taken = takenCells();
    cells.forEach((b, i) => {
      const t = map.terrain[i], on = taken.get(i), bandit = bandits.includes(i);
      let label = T.cell[t === '.' ? 'grass' : t];
      b.className = `rc${onEdge(i) ? ' edge' : ''}${!played && !on && i === scoutHint(map, crew) ? ' advice' : ''}`;
      b.textContent = '';
      const cv = canvas(1, 1), ctx = cv.getContext('2d'), layers = scenery(t, i, frame).map((name) => [name]);
      if (trail.has(i)) layers.push(['trail']);
      if (on && on.p !== undefined) {
        const type = pieces[on.p], w = walls.get(on.p);
        label = PIECES[type].cs;
        b.classList.add('built');
        layers.push(PIECES[type].len === 1 ? [type] : [`${type}_${w.v ? 'v' : 'h'}`, pieceCells(type, w.c, w.v).indexOf(i)]);
      }
      if (on && on.m !== undefined) {
        const m = crew.find((x) => x.id === on.m);
        label = `${T.cell.guard} ${m.name}`;
        b.classList.add('built');
        layers.push([person(m)]);
      }
      if (bandit) { label = T.cell.bandit; layers.push([`bandit_${map.bandits.length && bandits.indexOf(i) % 2 ? 'f' : 'm'}`]); }
      if (ctx && atlas.complete) for (const [name, part] of layers) paint(ctx, name, part ?? null);
      b.append(cv);
      if (on && on.m !== undefined && !bandit) b.append(el('small', '', crew.find((m) => m.id === on.m).name));
      b.setAttribute('aria-label', `${label}, ${((i / N) | 0) + 1}. řada, ${(i % N) + 1}. sloupec`);
    });
    drawTray();
  }

  function drawTray() {
    const items = [], folk = [];
    const choice = (name, label, pressed, fn) => {
      const b = button('', undefined, fn);
      b.append(icon(name));
      b.setAttribute('aria-label', label);
      b.setAttribute('aria-pressed', String(pressed));
      return b;
    };
    for (const type of Object.keys(PIECES)) {
      const all = pieces.map((t, i) => [t, i]).filter(([t]) => t === type);
      if (!all.length) continue;
      const left = all.filter(([, i]) => !walls.has(i));
      const b = choice(PIECES[type].len === 1 ? type : `${type}_${vertical ? 'v' : 'h'}`, `${PIECES[type].cs}, zbývá ${left.length}`,
        sel.m === undefined && pieces[sel.p] === type && left.length > 0,
        () => { if (left.length) { sel = { p: left[0][1] }; disarm(); draw(); say(describe()); } });
      b.append(el('b', '', String(left.length)));
      if (!left.length) b.classList.add('empty');
      items.push(b);
    }
    for (const m of fit(crew)) {
      const b = choice(person(m), `${m.name}, ${roleName(m)}`, sel.m === m.id, () => {
        sel = { m: m.id };
        disarm();
        draw();
        say(describe());
      });
      if (guards.has(m.id)) b.classList.add('posted');
      folk.push(b);
    }
    tray.replaceChildren(...items);
    crewRow.replaceChildren(...folk);
  }

  function confirm() {
    if (played) return;
    const out = judge(seedInt, map, crew, plan(), bag);
    if (!out) return;
    if (!armed) { armed = true; go.classList.add('armed'); return say(T.sure); }
    const names = new Map(crew.map((m) => [m.id, m.name]));
    if (!onConfirm(plan())) return;
    played = true;
    row.hidden = tray.hidden = crewRow.hidden = true;
    say(T.raiding);
    const finish = () => {
      const lines = [out.breaches ? T.broke : T.held];
      for (const [k, v] of Object.entries(out.effect.res)) lines.push(`${{ food: 'Jídlo', water: 'Voda', coin: 'Mince', morale: 'Nálada' }[k]} ${v > 0 ? '+' : '−'}${Math.abs(v)}`);
      if (out.caught && out.breaches) lines.push(T.caught);
      if (out.lured && out.breaches) lines.push(T.lured);
      if (out.halved) lines.push(T.halved);
      if (out.who >= 0) lines.push(`${T.hurt} (${names.get(out.who)})`);
      result = lines.join(' · ');
      say(result);
      done.hidden = false;
      if (out.breaches) {
        flip.hidden = false;
        flip.textContent = T.showAnswer;
        reveal = setTimeout(() => answer(true), still() ? 0 : 1800);
      }
    };
    march(out.attackers.map((a) => a.path), finish);
  }

  function answer(on) {
    clearTimeout(reveal);
    showing = on;
    flip.textContent = on ? T.showMine : T.showAnswer;
    for (const w of walkers) w.style.visibility = on ? 'hidden' : '';
    if (!on) {
      say(result);
      return draw(...ended);
    }
    const mine = [walls, guards], left = takenCells();
    const right = solutionPlan(map, crew);
    walls = new Map(right.w.map(([p, c, v]) => [p, { c, v }]));
    guards = new Map(right.g);
    const missed = [...takenCells().keys()].filter((c) => !left.has(c));
    const keep = ended;
    draw(map.bandits, new Set()); // draws from walls and guards, so it has to happen before they are put back
    ended = keep;
    for (const c of missed) cells[c].classList.add('advice');
    [walls, guards] = mine;
    say(T.answer);
  }

  // The bandits walk their paths as sprites over the grid, gliding from cell to cell and leaving a trail behind.
  function march(paths, finish) {
    const longest = Math.max(1, ...paths.map((p) => p.length)) - 1; // in steps
    walkers = paths.map((_, i) => {
      const cv = canvas(1, 1), ctx = cv.getContext('2d');
      if (ctx && atlas.complete) paint(ctx, `bandit_${i % 2 ? 'f' : 'm'}`);
      cv.className = 'raid-walker';
      grid.append(cv);
      return cv;
    });
    const from = performance.now();
    let drawn = -1;
    const tick = (now) => {
      const t = still() ? longest : Math.min(longest, Math.max(0, now - from) / STEP_MS), k = Math.floor(t);
      if (k !== drawn) { drawn = k; draw([], new Set(paths.flatMap((p) => p.slice(0, k)))); }
      paths.forEach((p, i) => {
        const at = Math.min(t, p.length - 1), j = Math.floor(at), f = at - j;
        const a = cells[p[j]], b = cells[p[Math.min(j + 1, p.length - 1)]], w = walkers[i];
        const hop = Math.sin(f * Math.PI) * a.offsetHeight * 0.1;
        w.style.width = `${a.offsetWidth}px`;
        w.style.transform = `translate(${a.offsetLeft + (b.offsetLeft - a.offsetLeft) * f}px, ${a.offsetTop + (b.offsetTop - a.offsetTop) * f - hop}px)`;
      });
      if (t < longest) walk = requestAnimationFrame(tick);
      else finish();
    };
    tick(from);
  }

  function halt() {
    cancelAnimationFrame(walk);
    clearTimeout(reveal);
    showing = false;
    flip.hidden = true;
    for (const w of walkers) w.remove();
    walkers = [];
  }

  // Shows the pending raid. What was built so far stays when the sheet is closed and opened again.
  function open(g, s) {
    const fresh = `${s.seed}:${s.createdAt}:${s.raid.n}:${s.raid.since}`;
    seedInt = g.seedInt;
    map = raidMap(seedInt, s.raid.n, s.raid.since);
    crew = structuredClone(s.crew);
    bag = s.items.slice();
    pieces = raidPieces(map, crew, bag);
    if (fresh !== key) { key = fresh; clear(); vertical = 0; }
    else { // someone posted may have left or been hurt since
      const here = new Set(fit(crew).map((m) => m.id));
      for (const id of [...guards.keys()]) if (!here.has(id)) guards.delete(id);
    }
    halt();
    played = false;
    disarm();
    row.hidden = tray.hidden = crewRow.hidden = false;
    done.hidden = true;
    draw();
    say(scoutHint(map, crew) >= 0 ? T.hint : T.help);
    clearInterval(flicker);
    if (!still()) flicker = setInterval(() => { // only the fire moves while the board is on screen
      if (!root.offsetParent) return clearInterval(flicker);
      frame++;
      const i = map.terrain.indexOf('F');
      if (i >= 0 && !last[1].has(i) && !last[0].includes(i) && !takenCells().has(i) && atlas.complete) {
        const ctx = cells[i].querySelector('canvas').getContext('2d');
        if (ctx) for (const name of scenery('F', i, frame)) paint(ctx, name);
      }
    }, 300);
  }

  atlas.addEventListener('load', () => { if (map) draw(...last); });

  return { open };
}
