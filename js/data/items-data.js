// Things and passing companions the caravan carries (s.items). Events gain and use them (events-fate.js, events-items.js).
// `who`: a companion, not a thing (cannot be taken into the next journey). A companion joins with a flag of the same id;
// `days` after that they say goodbye (`bye` line, effect `res`; `chance` is how often the effect happens). Czech.
export const ITEMS = {
  letter: { cs: 'Zapečetěný dopis', desc: 'Někdo na něj čeká.' },
  rope:   { cs: 'Pevné lano', desc: 'Do hor se hodí víc než odvaha.' },
  herbs:  { cs: 'Sušené byliny', desc: 'Na rány a horečku.' },
  key:    { cs: 'Starý klíč', desc: 'Někde k němu patří zámek.' },
  dog:    { cs: 'Toulavý pes', desc: 'Jde s vámi a hlídá.' },
  furs:      { cs: 'Kožešiny', desc: 'Zima, mráz a vánice berou méně nálady.' },
  snowshoes: { cs: 'Sněžnice', desc: 'Po sněhu se jde rychleji, v horách a na sněhu ubývá méně jídla i vody.' },
  waterskin: { cs: 'Vak na vodu', desc: 'V poušti ubývá mnohem méně vody.' },
  rod:       { cs: 'Udice', desc: 'U vody přibývá jídlo.' },
  wheel:     { cs: 'Náhradní kolo', desc: 'Jednou zachrání rozpadající se vůz.' },
  spyglass:  { cs: 'Dalekohled', desc: 'Na křižovatce ukáže, co čeká na cestách.' },
  flute:     { cs: 'Flétna', desc: 'Při čekání zvedá náladu.' },
  map:       { cs: 'Útržek staré mapy', desc: 'Někde je zakreslená skrýš.' },
  writ:      { cs: 'Doporučující list', desc: 'Ve městech levnější nákup.' },
  seeds:     { cs: 'Semínka', desc: 'Darujte je někomu na pláních.' },
  messenger: { cs: 'Poslíček', desc: 'Jde s vámi do nejbližšího města, tam zaplatí.', who: true, bye: { text: 'Poslíček doručil zprávu, zaplatil a rozloučil se.', res: { coin: 30 } } },
  musician:  { cs: 'Potulný muzikant', desc: 'Zvedá náladu, ale má velký hlad.', who: true, days: 3, bye: { text: 'Muzikant se vydal vlastní cestou. Chvíli bude ticho.' } },
  guide:     { cs: 'Horský průvodce', desc: 'V horách a na sněhu vede rychleji.', who: true, days: 3, bye: { text: 'Horský průvodce mávl na rozloučenou a zmizel mezi skalami.' } },
  donkey:    { cs: 'Oslík', desc: 'Šetří vůz, ale pije.', who: true, days: 5, bye: { text: 'Oslík se vrátil ke svému pánovi.' } },
  child:     { cs: 'Ztracené dítě', desc: 'Hledá svou rodinu.', who: true, days: 2, bye: { text: 'Dítě našlo rodinu. Dostali jste dárek a dlouhé objetí.', res: { morale: 8, coin: 15 } } },
  cat:       { cs: 'Kočka', desc: 'Chrání zásoby před myšmi.', who: true, days: 6, bye: { text: 'Kočka si vybrala teplou pec u cesty a zůstala tam.' } },
  raven:     { cs: 'Krkavec', desc: 'Nosí drobnosti, občas něco sebere.', who: true, days: 5, bye: { text: 'Krkavec odletěl a neohlédl se.' } },
  merchant:  { cs: 'Podezřelý kupec', desc: 'Dobré obchody, pochybná pověst.', who: true, days: 2, bye: { text: 'Kupec v noci zmizel.', res: { coin: -15 }, chance: 0.5, lost: 'Kupec v noci zmizel a s ním i část mincí.' } },
};

// What carrying them does (sim.js, supplies.js, town.js).
export const BOON = {
  FURS: 0.5,                 // share of the mood lost to snow, blizzard and frost that remains
  SNOWSHOES: 1.6,            // pace on snow
  GUIDE: 1.4,                // pace in mountains and on snow
  SNOWSHOES_SUPPLY: 0.65,    // eating and drinking in mountains and on snow
  WATERSKIN: 0.6,            // drinking in the desert
  ROD_FOOD: 1.5,             // food per day at fords, beaches and marshes
  WHEEL_AT: 25, WHEEL: 45,   // cart condition that calls for the spare wheel, and what it mends
  FLUTE: 3, MUSICIAN: 4,     // morale per day (flute only while standing), up to MOOD_CAP
  MOOD_CAP: 75,
  CAT: 0.9,                  // share of food eaten
  CHILD_HEADS: 0.5,
  DONKEY_WATER: 2, DONKEY_WEAR: 0.6,
  WRIT: 0.85,                // town prices
};
