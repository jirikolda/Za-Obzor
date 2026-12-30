// The night raid screen: the grid, the tray of pieces and guards, and the bandits' walk. Rules live in raid.js.

import { RAID, PIECES, RAID_TEXT as T } from './data/raid-data.js';
import { raidMap, raidPieces, scoutSees, pieceCells, isFree, judge } from './raid.js';
import { fit, roleName } from './crew.js';

const N = RAID.SIZE;

// 12x12 pixel sprites as text rows; one letter per colour.
const PAL = { k: '#1a1208', b: '#8e5a2c', B: '#c48a4a', d: '#5c3a1c', g: '#3f7a46', G: '#27502f', s: '#8a93a6', S: '#5d667a', w: '#4f93dc', W: '#9fcdf0', r: '#d9482b', y: '#ffc83d', o: '#f08a2c', c: '#d8c8a0', C: '#a8946a', m: '#20263c', f: '#e8b48c', p: '#5fd3c6', P: '#2f8a82' };
const ART = {
  log: ['............', '............', '............', 'kkkkkkkkkkkk', 'BBBBBBBBBBBB', 'bbbdbbbbbdbb', 'bbbbbbdbbbbb', 'bdbbbbbbbbbb', 'dddddddddddd', 'kkkkkkkkkkkk', '............', '............'],
  crate: ['............', '.kkkkkkkkkk.', '.kBBBBBBBBk.', '.kBdbbbbdBk.', '.kBbdbbdbBk.', '.kBbbddbbBk.', '.kBbbddbbBk.', '.kBbdbbdbBk.', '.kBdbbbbdBk.', '.kBBBBBBBBk.', '.kkkkkkkkkk.', '............'],
  barrel: ['............', '...kkkkkk...', '..kBBBBBBk..', '..SSSSSSSS..', '.kbBbbbbdbk.', '.kbBbbbbdbk.', '.kbBbbbbdbk.', '.kbBbbbbdbk.', '..SSSSSSSS..', '..kddddddk..', '...kkkkkk...', '............'],
  T: ['.....gg.....', '....gggg....', '...ggggGG...', '....gggG....', '...ggggGG...', '..ggggggGG..', '...gggGGG...', '..ggggggGG..', '.ggggggGGGG.', '.....dd.....', '.....dd.....', '............'],
  '^': ['............', '............', '.....ss.....', '....sssS....', '...ssssSS...', '...sssSSS...', '..sssssSSS..', '.ssssSSSSSS.', '.sssSSSSSSS.', 'kkkkkkkkkkkk', '............', '............'],
  '~': ['wwwwwwwwwwww', 'wwWWwwwwwwww', 'wwwwwwwwWWww', 'wwwwwwwwwwww', 'wwwwWWwwwwww', 'wwwwwwwwwwww', 'wWWwwwwwwWWw', 'wwwwwwwwwwww', 'wwwwwwWWwwww', 'wwwwwwwwwwww', 'wwWWwwwwwwww', 'wwwwwwwwwwww'],
  F: ['............', '.....r......', '.....rr.....', '....rror....', '...rrooor...', '...rooyor...', '...royyor...', '....ryyr....', '..dddddddd..', '.dd..dd..dd.', '............', '............'],
  H: ['............', '.......kk...', '......kbbk..', '......kbbbbk', '......kbbkk.', '.kkkkkkbbk..', 'kdbbbbbbbk..', 'kdbbbbbbbk..', '.kbkkkkbk...', '.kb....bk...', '.kk....kk...', '............'],
  S: ['............', '....C..C....', '.....CC.....', '....kddk....', '...kccccCk..', '..kccccccCk.', '.kcccccccCCk', '.kccccccCCCk', '.kccccCCCCCk', '..kkkkkkkkk.', '............', '............'],
  C: ['............', '.....kk.....', '....kcCk....', '....ccCC....', '...ccccCC...', '...cckkCC...', '..ccckkCCC..', '..cckkkkCC..', '.ccckkkkCCC.', 'kkkkkkkkkkkk', '............', '............'],
  bandit: ['............', '....kkkk....', '...kkkkkk...', '...kffffk...', '...kkykyk...', '...rrrrrr...', '..kmmmmmmk..', '.kmmmmmmmmks', '.f.mmmmmm.fs', '...mm..mm..s', '..kk....kk..', '............'],
  guard: ['..........s.', '....SSSS..s.', '...SssssS.s.', '...SffffS.d.', '....fkfk..d.', '....ffff..d.', '..PppppppPd.', '.PpppppppPf.', '.f.pppppp.d.', '...PP..PP.d.', '..kk....kk..', '............'],
};

function sprite(name) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 12;
  cv.setAttribute('aria-hidden', 'true');
  const ctx = cv.getContext('2d');
  if (ctx) ART[name].forEach((row, y) => [...row].forEach((ch, x) => {
    if (!PAL[ch]) return;
    ctx.fillStyle = PAL[ch];
    ctx.fillRect(x, y, 1, 1);
  }));
  return cv;
}

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

// `root` is the sheet's body. `onConfirm(plan)` settles the raid and returns false if it could not.
export function createRaidView(root, { onConfirm, onDone, still }) {
  let key = '', seedInt = 0, map = null, crew = [], pieces = [];
  let walls = new Map(), guards = new Map(), sel = { p: 0 }, vertical = 0, armed = false, played = false, timer = 0;

  const info = el('p', 'town-sub'), grid = el('div', 'raid-grid'), tray = el('div', 'raid-tray'), perks = el('p', 'raid-perks');
  const msg = el('p', 'town-note'), row = el('div', 'raid-row');
  const button = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const rotate = button('', T.rotate, () => { vertical ^= 1; say(`${T.rotate}: ${vertical ? T.vertical : T.horizontal}`); });
  const reset = button('', T.reset, () => { clear(); say(T.help); draw(); });
  const go = button('raid-go', T.confirm, confirm);
  const done = button('raid-go wide', T.done, () => onDone());
  msg.setAttribute('aria-live', 'polite');
  row.append(rotate, reset, go);
  root.replaceChildren(info, grid, tray, row, msg, done, perks);
  const cells = Array.from({ length: N * N }, (_, i) => { const b = button('', undefined, () => tap(i)); grid.append(b); return b; });

  const say = (text) => { msg.textContent = text; };
  function disarm() { armed = false; go.textContent = T.confirm; }
  function clear() { walls = new Map(); guards = new Map(); sel = { p: 0 }; disarm(); }

  const takenCells = () => {
    const taken = new Map();
    for (const [p, w] of walls) for (const c of pieceCells(pieces[p], w.c, w.v)) taken.set(c, { p });
    for (const [m, c] of guards) taken.set(c, { m });
    return taken;
  };
  const plan = () => ({ w: [...walls].map(([p, w]) => [p, w.c, w.v]), g: [...guards].map(([m, c]) => [m, c]) });
  const next = () => { const p = pieces.findIndex((_, i) => !walls.has(i)); return p >= 0 ? { p } : sel; };

  function tap(i) {
    if (played) return;
    disarm();
    const taken = takenCells(), on = taken.get(i);
    if (on) { // pick it up again
      if (on.p !== undefined) { vertical = walls.get(on.p).v; walls.delete(on.p); sel = { p: on.p }; }
      else { guards.delete(on.m); sel = { m: on.m }; }
    } else if (sel.m !== undefined) {
      if (!isFree(map, taken, [i]) || guards.size >= RAID.GUARDS) return say(T.noRoom);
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
    say(T.help);
    draw();
  }

  function draw(bandits = scoutSees(crew) || played ? map.bandits : [], trail = new Set()) {
    const taken = takenCells();
    cells.forEach((b, i) => {
      const t = map.terrain[i], on = taken.get(i), bandit = bandits.includes(i);
      let art = t !== '.' ? t : null, label = T.cell[t === '.' ? 'grass' : t];
      b.className = `rc ${'FHSC'.includes(t) ? 'camp' : t === 'T' ? 'wood' : ''}`;
      b.textContent = '';
      if (on && on.p !== undefined) { art = pieces[on.p]; label = PIECES[art].cs; b.classList.add('built'); }
      if (on && on.m !== undefined) { art = 'guard'; label = `${T.cell.guard} ${crew.find((m) => m.id === on.m).name}`; b.classList.add('built'); }
      if (trail.has(i)) b.classList.add('trail');
      if (bandit) { art = 'bandit'; label = T.cell.bandit; }
      if (art) {
        const cv = sprite(art);
        if (on && on.p !== undefined && walls.get(on.p).v && art === 'log') cv.style.transform = 'rotate(90deg)';
        b.append(cv);
      }
      if (on && on.m !== undefined && !bandit) b.append(el('small', '', crew.find((m) => m.id === on.m).name));
      b.setAttribute('aria-label', `${label}, ${((i / N) | 0) + 1}. řada, ${(i % N) + 1}. sloupec`);
    });
    drawTray();
  }

  function drawTray() {
    const items = [];
    for (const type of Object.keys(PIECES)) {
      const all = pieces.map((t, i) => [t, i]).filter(([t]) => t === type);
      if (!all.length) continue;
      const left = all.filter(([, i]) => !walls.has(i));
      const b = button('', undefined, () => { if (left.length) { sel = { p: left[0][1] }; disarm(); draw(); } });
      b.append(sprite(type), el('span', '', `${PIECES[type].cs} ${left.length}×`));
      b.setAttribute('aria-pressed', String(sel.m === undefined && pieces[sel.p] === type && left.length > 0));
      items.push(b);
    }
    for (const m of fit(crew)) {
      const b = button('', undefined, () => {
        if (guards.has(m.id)) guards.delete(m.id);
        else if (guards.size >= RAID.GUARDS) return say(T.noRoom);
        sel = { m: m.id };
        disarm();
        draw();
      });
      b.append(sprite('guard'), el('span', '', `${m.name} · ${roleName(m)}`));
      b.setAttribute('aria-pressed', String(sel.m === m.id));
      if (guards.has(m.id)) b.classList.add('posted');
      items.push(b);
    }
    tray.replaceChildren(...items);
    const lines = [...new Set(fit(crew).filter((m) => T.perks[m.role]).map((m) => `${roleName(m)}: ${T.perks[m.role]}.`))];
    for (const m of fit(crew)) if (m.traits.includes('timid')) lines.push(`${m.name}: ${T.timid}.`);
    perks.textContent = `Hlídky nejvýš ${RAID.GUARDS}. ${lines.join(' ')}`;
  }

  function confirm() {
    if (played) return;
    const out = judge(seedInt, map, crew, plan());
    if (!out) return;
    if (!armed) { armed = true; go.textContent = `${T.confirm} ✓`; return say(T.sure); }
    const names = new Map(crew.map((m) => [m.id, m.name]));
    if (!onConfirm(plan())) return;
    played = true;
    row.hidden = tray.hidden = perks.hidden = true;
    say(T.raiding);
    const longest = Math.max(0, ...out.attackers.map((a) => a.path.length));
    const finish = () => {
      const lines = [out.breaches ? T.broke : T.held];
      for (const [k, v] of Object.entries(out.effect.res)) lines.push(`${{ food: 'Jídlo', water: 'Voda', coin: 'Mince', morale: 'Nálada' }[k]} ${v > 0 ? '+' : '−'}${Math.abs(v)}`);
      if (out.lured) lines.push(T.lured);
      if (out.halved) lines.push(T.halved);
      if (out.who >= 0) lines.push(`${T.hurt} (${names.get(out.who)})`);
      say(lines.join(' · '));
      done.hidden = false;
    };
    let k = 0;
    const frame = () => {
      const at = out.attackers.map((a) => a.path[Math.min(k, a.path.length - 1)]);
      const trail = new Set(out.attackers.flatMap((a) => a.path.slice(0, k)));
      draw(at, trail);
      if (++k < longest) timer = setTimeout(frame, 450);
      else finish();
    };
    if (still()) { k = longest - 1; }
    frame();
  }

  // Shows the pending raid. What was built so far stays when the sheet is closed and opened again.
  function open(g, s) {
    const fresh = `${s.seed}:${s.createdAt}:${s.raid.n}`;
    seedInt = g.seedInt;
    map = raidMap(seedInt, s.raid.n);
    crew = structuredClone(s.crew);
    pieces = raidPieces(map, crew);
    if (fresh !== key) { key = fresh; clear(); vertical = 0; }
    else { // someone posted may have left or been hurt since
      const here = new Set(fit(crew).map((m) => m.id));
      for (const id of [...guards.keys()]) if (!here.has(id)) guards.delete(id);
    }
    clearTimeout(timer);
    played = false;
    disarm();
    row.hidden = tray.hidden = perks.hidden = false;
    done.hidden = true;
    info.textContent = scoutSees(crew) ? T.scout : T.noScout;
    say(T.help);
    draw();
  }

  return { open };
}
