// Which beat of the romance comes next (data/events-love.js). Pure: everything is read from s.flags and the crew,
// so nothing new is saved. The caller passes the rolls: `rSeed` is fixed for the journey, `rPick` for this step.

import { active, MIN_CREW } from './crew.js';
import { STEPS_PER_DAY } from './state.js';
import { LOVE } from './data/events-love.js';

// The two of the romance as crew ids [man, woman], once it has begun.
export function lovers(s) {
  const f = s.flags['love-1'];
  return f ? [f.w, f.w2] : null;
}

// The couple [man, woman] if they became one, else null.
export const couple = (s) => (s.flags['love-pair'] ? lovers(s) : null);

// The partner of member `id` who is still travelling beside them, or null.
export function partnerOf(s, id) {
  const pair = couple(s);
  if (!pair || !pair.includes(id)) return null;
  const here = active(s.crew), other = pair[0] === id ? pair[1] : pair[0];
  return here.some((m) => m.id === id) ? here.find((m) => m.id === other) || null : null;
}

// Returns { id, who, who2 } or null. `p` is the journey progress 0..1.
export function loveDue(s, p, rSeed, rPick) {
  const f = s.flags, here = active(s.crew), get = (id) => here.find((m) => m.id === id);
  const beat = (id, who, who2) => ({ id, who, who2 });
  const last = Math.max(-1, ...Object.keys(f).filter((k) => k.startsWith('love-')).map((k) => f[k].s));
  const rested = s.step - last >= LOVE.GAP_DAYS * STEPS_PER_DAY;

  if (!f['love-1']) {
    if (rSeed >= LOVE.CHANCE || p < LOVE.FROM) return null;
    const pairs = [];
    for (const a of here) for (const b of here) if (a.g === 'm' && b.g === 'f' && a.rel[b.id] >= 2) pairs.push([a.id, b.id]);
    if (!pairs.length) return null;
    return beat('love-spark', ...pairs[Math.min(pairs.length - 1, Math.floor(rPick * pairs.length))]);
  }
  if (f['love-end']) return null;
  const [man, woman] = lovers(s), a = get(man), b = get(woman);
  if (!a || !b) {
    // One of a couple left: the other thinks about going too, at once.
    if (!couple(s) || (!a && !b) || f['love-stayed'] || f['love-followed']) return null;
    const stayer = a ? man : woman, gone = a ? woman : man;
    return beat(here.length > MIN_CREW ? 'love-parting' : 'love-parting-stay', stayer, gone);
  }
  if (!rested) return null;
  const pair = (id) => beat(id, man, woman);
  if (couple(s)) {
    if (!f['love-c1']) return pair('love-flowers');
    if (!f['love-q']) return pair('love-quarrel');
    if (!f['love-m']) return pair('love-makeup');
    if (!f['love-c2']) return pair('love-song');
    return f['love-c3'] ? null : pair('love-plans');
  }
  if (f['love-no']) return pair('love-thaw');
  if (a.rel[woman] < 1) return pair('love-fade');
  if (!f['love-2']) return pair('love-share');
  if (f['love-near']) return pair('love-yes');
  if (f['love-busy']) return pair(rPick < LOVE.BUSY_YES ? 'love-yes' : 'love-no');
  return pair(a.hurt ? 'love-care-man' : b.hurt ? 'love-care-woman' : 'love-watch');
}
