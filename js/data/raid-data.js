// Night raid minigame data. No logic here, see js/raid.js (it also makes the maps). Czech text; names appear only in the nominative.
// Terrain letters: . grass · T tree · ^ rock · ~ stream · F H S C the camp (fire, donkey, supplies, tent).

export const RAID = {
  SIZE: 7,
  AT: [0.2, 0.48, 0.74],  // journey progress at which each of the (at most 3) raids becomes due; it strikes on the next night spent in a forest
  JITTER: 0.08,           // ...plus a seeded offset up to this
  BIOME: 4,               // raids happen only in the forest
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
  dog: { cs: 'Pes', len: 1 }, // one extra, only when the caravan carries the dog
};

// One per raid: how many things make the camp, the pieces handed out and how many bandits come. The generator only keeps
// maps where the cheapest ring round the camp needs every piece and both guards, so there is nothing to spare.
export const LEVELS = [
  { camp: 3, pieces: ['log', 'crate', 'barrel'], rocks: [0, 2], bandits: 2 },
  { camp: 3, pieces: ['log', 'crate', 'crate'], rocks: [1, 2], bandits: 3 },
  { camp: 4, pieces: ['log', 'log', 'crate'], rocks: [1, 3], bandits: 4 },
];

export const RAID_TEXT = {
  title: 'Noční přepadení',
  goal: 'Bandité jdou na tábor! Rozestav obranu, aby se k němu nedostali.',
  help: 'Vyber obrázek a ťukni do mřížky.',
  noRoom: 'Sem se to nevejde.',
  edge: 'Na kraji lesa se stavět nedá.',
  hint: 'Průzkum radí: zelený rámeček ukazuje dobré místo pro obranu.',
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
  caught: 'Strážce jednoho banditu chytil.',
  lured: 'Vůně z kotlíku jednoho banditu zdržela až do rána.',
  halved: 'Smlouvání ztrátu zmenšilo na polovinu.',
  hurt: 'Při potyčce přišla hlídka k úrazu.',
  done: 'Pokračovat v cestě',
  answer: 'Takhle šlo tábor ubránit. Zelené rámečky ukazují, co zůstalo nekryté.',
  showAnswer: 'Ukázat správné řešení',
  showMine: 'Ukázat moji obranu',
  status: 'Přepadení',
  lineStart: 'Karavanu v noci napadli bandité!',
  lineHeld: 'Obrana vydržela a bandité odtáhli s prázdnou.',
  lineBroke: 'Bandité pronikli do tábora a odnesli část zásob.',
  cell: { grass: 'tráva', T: 'les', '^': 'skála', '~': 'potok', F: 'oheň', H: 'osel', S: 'zásoby', C: 'stan', bandit: 'bandita', guard: 'hlídka' },
  perks: {
    guard: 'na stráži jednoho banditu chytí',
    cook: 'na stráži zdrží jednoho banditu',
    wright: 'přidá jeden sud',
    scout: 'poradí jedno dobré místo',
    trader: 'usmlouvá poloviční ztrátu',
    healer: 'nikdo nezůstane zraněný',
  },
  dog: 'hlídá jedno pole navíc',
  timid: 'vydrží jen vedle hradby, skály nebo parťáka (stačí i rohem)',
};
