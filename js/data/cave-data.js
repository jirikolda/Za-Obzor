// The mountain cave: numbers and Czech texts. Rules live in js/cave.js.

export const CAVE = {
  BIOME: 8,        // mountain
  CHANCE: 0.1,     // chance that an event slot on a mountain road finds the cave; at most one a journey, about 1 journey in 5 sees it
  SIZE: 6,         // the board is SIZE x SIZE
  START: 32,       // bottom row, third column
  PITS: 8,
  PURSES: 3,
  PURSE: 12,       // coin in one purse
  CHEST: 40,       // coin in the chest
  RESERVE: 3,      // torch steps above what the reference solver needs
  MIN_COST: 8,     // a cave whose chest is nearer than this is too easy
  MORALE_WIN: 6,
  MORALE_FALL: -12,
};

export const CAVE_TEXT = {
  title: 'Jeskyně ve skále',
  found: 'Mezi balvany zeje vchod do jeskyně. Zevnitř táhne chlad a někde vzadu se cosi leskne.',
  explore: 'Prozkoumat jeskyni',
  pass: 'Pokračovat v cestě',
  who: 'Kdo půjde dovnitř?',
  risk: 'Kdo spadne do propasti, dál s vámi nepojede.',
  go: 'Vyslat dovnitř',
  back: 'Zpět',
  scoutYes: 'Průzkumník: jednou ověří jedno pole.',
  scoutNo: 'Bez průzkumníka: žádné ověření pole.',
  wrightYes: 'Kovář: jednou zachrání před pádem.',
  wrightNo: 'Bez kováře: první pád je poslední.',
  torch: 'Pochodeň',
  loot: 'Lup',
  mark: 'Značit',
  scout: 'Ověřit',
  leave: 'Vrátit se',
  done: 'Pokračovat',
  help: 'Číslo = počet propastí okolo, i šikmo. Chodí se rovně. Na truhle ▣ a měšcích $ propast není.',
  intro: 'Uvnitř je {n} propastí. Naplánuj cestu k truhle.',
  ground: 'Pevná zem.',
  purse: 'Měšec!',
  plank: 'Propast! Kovář dal s sebou skobu s lanem a ta vydržela. Podruhé už nepomůže.',
  marking: 'Ťukni na pole a označ ho.',
  aiming: 'Vyber pole, které se má ověřit.',
  isPit: 'Tady je propast.',
  isSafe: 'Tady je pevná zem.',
  status: 'U jeskyně',
  // Outcomes; [masculine, feminine] for the one who went in. {name} stays in the nominative.
  end: {
    chest: ['{name} našel truhlu a vynesl ji na světlo.', '{name} našla truhlu a vynesla ji na světlo.'],
    out: ['{name} se vrátil na denní světlo.', '{name} se vrátila na denní světlo.'],
    dark: ['{name} bloudil potmě a cestou ven půlku lupu ztratil.', '{name} bloudila potmě a cestou ven půlku lupu ztratila.'],
    fall: ['{name} se zřítil do propasti. Přežil, ale zraněný se vrací domů a dál s vámi nepojede.', '{name} se zřítila do propasti. Přežila, ale zraněná se vrací domů a dál s vámi nepojede.'],
  },
  linePass: 'Jeskyni ve skále jste nechali být.',
  lineSkip: 'Posádka jeskyni ve skále minula a jela dál.',
};
