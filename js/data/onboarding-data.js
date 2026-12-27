// Onboarding texts (item 16). No logic here, see js/onboarding.js. Czech, gender-neutral; names only in the nominative.

export const ONBOARDING = {
  DAYS: 3,        // nothing is taught after the third day of the journey
  STEPS_PER_DAY: 144,
};

// Cards on the visit screen, in teaching order, at most one per visit. Three, so that one visit a day sees them all. from: the first step at which a card may appear.
// {from} and {to} are the two ends of the journey.
export const TIPS = [
  { id: 'start', from: 0, title: 'Vítej na cestě',
    text: 'Karavana jede z města {from} do města {to}. Jede sama, i když hru zavřeš. Nahlédni klidně třikrát čtyřikrát denně.' },
  { id: 'supplies', from: 6, title: 'Zásoby',
    text: 'Jídlo, voda, nálada a vůz ubývají cestou. Ve městech je doplníš. I bez zásob karavana jede dál, jen pomaleji.' },
  { id: 'crew', from: 36, title: 'Posádka',
    text: 'Každý má svou povahu a podle ní rozhoduje. Poznáš je pod tlačítkem posádky nahoře. Zmeškaný den nevadí, poradí si.' },
];

// One line inside a decision panel, until the player has made that kind of decision for the first time.
export const HINTS = {
  fork: 'Vyber cestu a potvrď ji. Když se neozveš, posádka asi za šest hodin zvolí sama.',
  event: 'Vyber, jak se karavana zachová. Na tom, co zvolíš, záleží.',
  town: 'Ve městě karavana stojí. Nakup, odpočiň si, nebo rovnou vyraz dál.',
};

// Shown once over the map, the first time the player sees it.
export const MAP_HINT = 'Tažením prozkoumáš mapu · Klepni na město';

// The screen of the very first launch: a world is made before anything else starts.
export const WELCOME = {
  title: 'Nový svět',
  text: [
    'Celý svět se vytvoří z klíče, který zadáš: krajina, města, cesty i příběh na začátku.',
    'Stejný klíč vždy vytvoří stejnou krajinu. Jiný klíč znamená úplně jiný svět.',
  ],
  label: 'Klíč světa',
  dice: 'Jiný náhodný klíč',
  go: 'Vytvořit svět',
  howTitle: 'Jak se hraje',
  how: [
    'Karavana jede sama, i když hru zavřeš. Cesta trvá zhruba dva týdny.',
    'Na křižovatkách, při událostech a ve městech čeká na tvé rozhodnutí. Když se asi do šesti hodin neozveš, posádka rozhodne sama a jede dál.',
    'Stačí nahlédnout několikrát denně. Zmeškaný den nevadí a o karavanu nepřijdeš.',
  ],
};

export const TIP_OK = 'Rozumím';
