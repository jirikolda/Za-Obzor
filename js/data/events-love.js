// The slow romance: one man and one woman, at most once a journey (js/love.js picks the next beat). Data only.
// These events are `story`: never drawn at random. In all but `love-parting*`, {who} is the man and {who2} the woman.
// `love-parting`: {who} is the one who stayed, {who2} the one who left. Czech; two people in one sentence use the present tense.

export const LOVE = {
  CHANCE: 0.75,     // share of journeys where a romance may begin at all
  FROM: 0.08,       // not before this much of the way
  GAP_DAYS: 1.5,    // at least this long between two beats
  BUSY_YES: 0.4,    // chance they still find each other when kept apart by work
};

const S = (id, cs, effect, extra) => ({ id, story: true, cs, effect, ...extra });

// "Give them room or keep them busy": the one time the player has a say.
const nearer = (id, cs) => ({
  id, story: true, cs,
  choices: [
    { cs: 'Dát jim prostor', out: 'Zbytek práce si rozdělili ostatní. Ti dva sedí ještě dlouho po setmění vedle sebe a mluví potichu.', effect: { flag: 'love-near', crew: { who: { morale: 5 }, who2: { morale: 5 } } }, pref: { compassionate: 3, cheerful: 2, calm: 2, thrifty: 0.5, ambitious: 0.5 } },
    { cs: 'Držet je při práci', out: 'Práce je dost pro všechny, jen ne na stejném konci tábora. Oba se po sobě občas ohlédnou.', effect: { flag: 'love-busy', res: { cart: 4, food: 3 } }, pref: { ambitious: 2, thrifty: 2, distrustful: 2, gloomy: 1.5 } },
  ],
});

export const EVENTS_LOVE = [
  S('love-spark', '{who} a {who2} jdou celé odpoledne za vozem a smějí se něčemu, co nikdo jiný neslyšel.', { flag: 'love-1' }),
  S('love-share', '{who} dává stranou lepší půlku svého jídla a beze slova ji nechává tam, kde sedává {who2}.', { flag: 'love-2', crew: { who2: { morale: 3 } } }),
  nearer('love-watch', '{who} a {who2} se hlásí na noční hlídku. Oba. Už potřetí za sebou.'),
  nearer('love-care-man', '{who2} nechce od raněného odejít. {who} tvrdí, že to nic není, ale o pomoc jinou ruku nežádá.'),
  nearer('love-care-woman', '{who} nechce od raněné odejít. {who2} tvrdí, že to nic není, ale o pomoc jinou ruku nežádá.'),
  S('love-yes', 'U posledního uhlíku {who} konečně říká, co má na srdci. {who2} chvíli mlčí, pak ho bere za ruku a nepouští.', { flag: 'love-pair', res: { morale: 5 }, crew: { who: { morale: 10 }, who2: { morale: 10 } }, rel: [['who', 'who2', 2]] }),
  S('love-no', 'U posledního uhlíku {who} říká, co má na srdci. {who2} vrtí hlavou. Ráno jdou každý na jiné straně vozu a všichni mluví o počasí.', { flag: 'love-no', res: { morale: -3 }, crew: { who: { morale: -10 }, who2: { morale: -4 } }, rel: [['who', 'who2', -1]] }),
  S('love-thaw', '{who2} podává přes oheň misku dřív, než si o ni {who} řekne. Dusno je pryč a zůstává tiché přátelství.', { flag: 'love-end', crew: { who: { morale: 6 }, who2: { morale: 3 } }, rel: [['who', 'who2', 1]] }),
  S('love-fade', '{who} a {who2} spolu poslední dobou mluví jen o tom, co je potřeba. Co mezi nimi začínalo, potichu vyprchalo.', { flag: 'love-end' }),
  S('love-flowers', 'Na kozlíku leží svazek polního kvítí. {who2} dělá, že neví, od koho je. {who} dělá, že se dívá na cestu.', { flag: 'love-c1', res: { morale: 2 }, crew: { who2: { morale: 5 } } }),
  {
    id: 'love-quarrel', story: true,
    cs: '{who} a {who2} se hádají kvůli tomu, kdo nechal přes noc venku mokré deky. O deky už dávno nejde.',
    choices: [
      { cs: 'Nechat je, ať si to vyříkají', out: 'Křik slyšela celá karavana. Potom bylo dlouho ticho, a to bylo horší.', effect: { flag: 'love-q', res: { morale: -2 } }, pref: { calm: 2, quiet: 2, lazy: 1.5 } },
      { cs: 'Poslat jednoho napřed na obhlídku', out: 'Pár hodin od sebe jim ubralo na hlase. Na to hlavní teprve dojde.', effect: { flag: 'love-q', crew: { who: { morale: -3 }, who2: { morale: -3 } } }, pref: { cautious: 2, distrustful: 1.5, ambitious: 1.5 } },
    ],
  },
  S('love-makeup', 'Večer {who2} mlčky přisedá a přikrývá oba jednou dekou. Suchou. {who} se neodvažuje ani pohnout, aby si to nerozmyslela.', { flag: 'love-m', res: { morale: 3 }, crew: { who: { morale: 8 }, who2: { morale: 8 } } }),
  S('love-song', '{who} si při chůzi brouká a {who2} se přidává o hlas výš. Zbytek karavany zpomaluje, aby to neskončilo.', { flag: 'love-c2', res: { morale: 4 } }),
  S('love-plans', '{who} a {who2} si u ohně kreslí klackem do popela dům s pecí a dvěma okny. Spor je jen o to, na kterou stranu půjdou dveře.', { flag: 'love-c3', res: { morale: 3 }, crew: { who: { morale: 5 }, who2: { morale: 5 } } }),
  {
    id: 'love-parting', story: true,
    cs: '{who} stojí s rancem na zádech a dívá se zpátky po cestě, kudy {who2} {who2|odešel|odešla}. „Bez {who2|něj|ní} dál nechci,“ říká potichu.',
    choices: [
      { cs: 'Poprosit, ať zůstane', out: 'Ranec se vrátil na vůz. {who} zůstává, ale u ohně teď sedá trochu stranou.', effect: { flag: 'love-stayed', crew: { who: { morale: -15 } } }, pref: { ambitious: 2, thrifty: 2, cautious: 1.5 } },
      { cs: 'Popřát šťastnou cestu', out: 'Dlouhé objetí, pár slov a {who} mizí za ohybem cesty. Snad se ti dva najdou.', effect: { flag: 'love-followed', leave: 'who', res: { morale: -2 } }, pref: { compassionate: 3, cheerful: 1.5, calm: 1.5 } },
    ],
  },
  S('love-parting-stay', '{who} dlouho stojí a dívá se zpátky po cestě, kudy {who2} {who2|odešel|odešla}. Karavaně ale chybějí ruce, a tak nakonec jde dál s vámi.', { flag: 'love-stayed', crew: { who: { morale: -15 } } }),
];
