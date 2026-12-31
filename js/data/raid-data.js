// Night raid minigame data. No logic here, see js/raid.js. Czech text; names appear only in the nominative.
//
// A map is 7x7, drawn already solved:
//   .  grass      T  trees (bandits walk through, nothing can be built)     ^  rock, ~  stream (nobody passes)
//   F H S C       the camp: fire, horses, supplies, tent
//   B             a bandit
//   l m  a log (3 cells), k j  crates (2), o p  a barrel (1), g h  a spot a guard can plug: all of these are grass at the start.
// The pieces the player gets are the ones drawn, so every map has a solution (test/raid.test.mjs checks it).

export const RAID = {
  SIZE: 7,
  AT: [0.2, 0.48, 0.74],  // journey progress at which each of the (at most 3) raids becomes due; it strikes at the next night
  JITTER: 0.08,           // ...plus a seeded offset up to this
  LATE: 0.15,             // a raid this far overdue (a save from before raids) is skipped
  GAP_STEPS: 144,         // at least a day between raids
  GUARDS: 2,              // crew members that can be posted
  HURT_CHANCE: 0.35,      // a posted guard gets hurt when bandits break in (no healer)
  HURT_DAYS: 2,
  LOSS: { food: -6, water: -4, coin: -5, morale: -3 },  // per bandit that reaches the camp
  WIN: { coin: 8, morale: 4 },                          // coin grows by 4 with each raid
};

export const PIECES = {
  log: { cs: 'Kláda', len: 3 },
  crate: { cs: 'Bedny', len: 2 },
  barrel: { cs: 'Sud', len: 1 },
};

// MAPS[raid index] = variants; the seed picks one and turns or mirrors it.
export const MAPS = [
  [
    ['TT.B.TT', 'T..o..T', '..gSl..', '.^HFl..', '..kkl..', 'T.....T', 'TTB..TT'],
    ['TT...TT', 'T.....T', 'B.lll..', '.~HFSg.', '..kko..', 'T.....T', 'TT.B.TT'],
  ],
  [
    ['TT.B.TT', 'T.o...T', '.^Skk..', '.hHFg.B', '.lll...', 'T.....T', 'TTB..TT'],
    ['TT..BTT', 'T.....T', '..lll..', 'B.gFHk.', '..~S^k.', 'T..o..T', 'TTB..TT'],
  ],
  [
    ['TTB..TT', 'Tlll..T', '.kFHg.B', '.kSCh..', 'B.jj...', 'T.....T', 'TT.B.TT'],
    ['TT.B.TT', 'T..o..T', 'B.lSk..', '..lFk.B', '..lHg..', 'T..h..T', 'TTB..TT'],
  ],
];

export const RAID_TEXT = {
  title: 'Noční přepadení',
  intro: 'Z lesa se ozývá praskání větví. Bandité obcházejí tábor. Je potřeba postavit obranu.',
  open: 'Postavit obranu',
  goal: 'Bandité jdou na tábor! Rozestav obranu, aby se k němu nedostali.',
  waiting: 'Karavana stojí, dokud nerozhodnete. Zásoby se zatím neztrácejí.',
  help: 'Vyber obrázek a ťukni do mřížky.',
  scout: 'Průzkum ukázal, odkud bandité přijdou.',
  noScout: 'Bez průzkumu není vidět, odkud bandité přijdou.',
  noRoom: 'Sem se to nevejde.',
  full: 'Hlídky mohou být nejvýš dvě. Jednu nejdřív zvedni z mřížky.',
  rotate: 'Otočit',
  horizontal: 'vodorovně',
  vertical: 'svisle',
  reset: 'Znovu',
  confirm: 'Potvrdit obranu',
  sure: 'Obrana je konečná. Potvrď ještě jednou.',
  raiding: 'Bandité se plíží k táboru…',
  held: 'Obrana vydržela. Bandité za svítání odtáhli a nechali po sobě mince.',
  broke: 'Bandité se dostali do tábora a něco odnesli.',
  lured: 'Vůně z kotlíku jednoho banditu zdržela až do rána.',
  halved: 'Smlouvání ztrátu zmenšilo na polovinu.',
  hurt: 'Při potyčce přišla hlídka k úrazu.',
  done: 'Pokračovat v cestě',
  status: 'Přepadení',
  lineStart: 'V noci se k táboru přikradli bandité.',
  lineHeld: 'Noční hlídka bandity odrazila.',
  lineBroke: 'Bandité pronikli do tábora a odnesli část zásob.',
  cell: { grass: 'tráva', T: 'les', '^': 'skála', '~': 'potok', F: 'oheň', H: 'koně', S: 'zásoby', C: 'stan', bandit: 'bandita', guard: 'hlídka' },
  perks: {
    guard: 'na stráži hlídá i sousední pole',
    cook: 'na stráži zdrží jednoho banditu',
    wright: 'přidá jednu kládu',
    scout: 'ukáže, kde bandité číhají',
    trader: 'usmlouvá poloviční ztrátu',
    healer: 'nikdo nezůstane zraněný',
  },
  timid: 'vydrží jen vedle hradby, skály nebo parťáka',
};
