// The cave screen. Rules live in cave.js; this only draws a run and passes taps on. Flags are the player's own notes
// and live here only.

import { CAVE, CAVE_TEXT as T } from './data/cave-data.js';
import { caveMap, runCave, canWalk, pitsAround, payout } from './cave.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

// `root` is the sheet's body. `onMove(move)` applies it and returns false if it could not. `onDone` closes the result.
export function createCaveView(root, { onMove, onDone }) {
  let map = null, perks = {}, who = null, moves = [], key = '', mode = '', flags = new Set();

  const info = el('div', 'cave-bar'), torchText = el('span'), lootText = el('span'), torch = el('div', 'cave-torch'), flame = el('i');
  const grid = el('div', 'cave-grid'), msg = el('p', 'cave-msg'), row = el('div', 'cave-row');
  const button = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const toggle = (m, say) => () => { mode = mode === m ? '' : m; draw(mode ? say : undefined); };
  const markBtn = button('', T.mark, toggle('flag', T.marking));
  const scoutBtn = button('', T.scout, toggle('scout', T.aiming));
  const leaveBtn = button('', T.leave, () => move(['x']));
  const done = button('cave-done wide', T.done, () => onDone());
  info.append(torchText, lootText);
  torch.append(flame);
  row.append(markBtn, scoutBtn, leaveBtn);
  msg.setAttribute('aria-live', 'polite');
  root.replaceChildren(info, torch, grid, msg, row, done, el('p', 'cave-help', T.help));

  function move(m) {
    if (!onMove(m)) return;
    moves.push(m);
    mode = '';
    draw();
  }

  function tap(i) {
    if (mode === 'flag') { if (!flags.delete(i)) flags.add(i); return draw(); }
    if (mode === 'scout') return move(['s', i]);
    if (!flags.has(i) && canWalk(map, runCave(map, moves, perks), i)) move(['o', i]);
  }

  function draw(say) {
    const run = runCave(map, moves, perks);
    grid.replaceChildren(...map.cells.map((x, i) => {
      const open = run.open.includes(i), seen = run.seen.includes(i), goal = x === 'coin' || x === 'chest';
      const cls = [];
      let text = '';
      if (open) { cls.push('open'); text = x === 'pit' ? '●' : String(pitsAround(map.cells, i)); }
      else {
        if (goal) { cls.push('goal'); text = x === 'chest' ? '▣' : '$'; }
        if (flags.has(i)) { cls.push('flag'); text = '⚑'; }
        if (seen) { cls.push('seen'); if (!goal) text = x === 'pit' ? '●' : '✓'; }
        if (run.end && x === 'pit') text = '●';
        if (canWalk(map, run, i)) cls.push('near');
      }
      if (i === run.me) cls.push('me');
      const b = button(cls.join(' '), text, () => tap(i));
      b.disabled = !!run.end || open;
      b.setAttribute('aria-label', `pole ${i + 1} ${text}`);
      return b;
    }));
    torchText.textContent = `${who.name} · ${T.torch}: ${run.torch}`;
    lootText.textContent = `${T.loot}: ${run.loot}`;
    flame.style.width = `${(100 * run.torch) / map.torch}%`;
    const ended = run.end && `${T.end[run.end][who.g === 'f' ? 1 : 0].replace('{name}', who.name)} +${payout(run)} mincí.`;
    msg.textContent = ended || say || (run.last ? T[run.last] : T.intro.replace('{n}', CAVE.PITS));
    row.hidden = !!run.end;
    done.hidden = !run.end;
    markBtn.setAttribute('aria-pressed', String(mode === 'flag'));
    scoutBtn.setAttribute('aria-pressed', String(mode === 'scout'));
    scoutBtn.disabled = !run.scout;
  }

  // `cave`: { seedInt, since, moves, perks, who: { name, g } }. Flags survive closing and opening the same cave.
  function open(cave) {
    const fresh = `${cave.seedInt}:${cave.since}`;
    if (fresh !== key) { key = fresh; flags = new Set(); }
    map = caveMap(cave.seedInt, cave.since);
    ({ perks, who } = cave);
    moves = cave.moves.slice();
    mode = '';
    draw();
  }

  return { open };
}
