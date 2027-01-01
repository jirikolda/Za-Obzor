// Finding and using the things and companions of items-data.js. Field reference: js/events.js. Czech text.

const take = (id, cs, out, res, pref) => ({ cs, out, effect: { item: id, ...(res ? { res } : {}) }, pref });
const join = (id, cs, out, res, pref) => ({ cs, out, effect: { item: id, flag: id, ...(res ? { res } : {}) }, pref });
const pass = (cs, out, pref, effect) => ({ cs, out, ...(effect ? { effect } : {}), pref });
const find = (id, cs, when, choices) => ({ id: `it-${id}-find`, cs, when: { lacks: id, ...when }, weight: 1, once: true, choices });

const YES = { curious: 2, generous: 1.5 }, NO = { thrifty: 2.5, distrustful: 2 };
const KIND = { compassionate: 3, generous: 2 }, COLD = { cautious: 3, distrustful: 2 };

export const EVENTS_ITEMS = [
  find('furs', 'Lovec u cesty suší kožešiny a je ochotný pár prodat.', { res: { coin: [12, 1e9] } }, [
    take('furs', 'Koupit kožešiny', 'Kožešiny leží na voze a čekají na mrazy.', { coin: -12 }, { cautious: 3 }), pass('Nekupovat', 'Lovec pokrčil rameny.', NO)]),
  find('snowshoes', 'Stará žena plete sněžnice a nabízí je za trochu jídla.', { biome: [4, 6, 8, 9] }, [
    take('snowshoes', 'Vyměnit za jídlo', 'Sněžnice visí na boku vozu.', { food: -8 }, { cautious: 3, highlander: 2 }), pass('Poděkovat', 'Žena plete dál.', NO)]),
  find('waterskin', 'Řemeslník nabízí velký kožený vak na vodu.', { res: { coin: [10, 1e9] } }, [
    take('waterskin', 'Koupit vak', 'Vak je plný a pevně zavázaný.', { coin: -10 }, { cautious: 3 }), pass('Nechat být', 'Sudy prý stačí.', NO)]),
  find('rod', '{who} {who|našel|našla} v rákosí opuštěnou udici, ještě celou.', { biome: [1, 2, 3, 7] }, [
    take('rod', 'Vzít udici', '{who} už plánuje, co chytí k večeři.', null, YES), pass('Nechat majiteli', 'Udice zůstala v rákosí.', { honest: 3 })]),
  find('wheel', 'Kolář prodává náhradní kolo, které pasuje na váš vůz.', { res: { coin: [14, 1e9] } }, [
    take('wheel', 'Koupit kolo', 'Kolo je přivázané pod vozem.', { coin: -14 }, { cautious: 3, handy: 2 }), pass('Obejít se bez něj', 'Snad to vydrží.', NO)]),
  find('spyglass', 'V opuštěné strážní věži leží mosazný dalekohled.', { biome: [6, 8] }, [
    take('spyglass', 'Vzít dalekohled', 'Skla jsou čistá a je vidět daleko.', null, YES), pass('Nesahat na cizí', 'Věž si svůj poklad nechala.', { superstitious: 3, honest: 2 })]),
  find('flute', 'Na pařezu u cesty někdo zapomněl dřevěnou flétnu.', { biome: [3, 4] }, [
    take('flute', 'Vzít flétnu', '{who} vyloudil první tón. Koně to přežili.', null, { cheerful: 3, curious: 2 }), pass('Nechat ležet', 'Flétna počká na jiného.', { quiet: 2, superstitious: 2 })]),
  find('map', 'Poutník za misku polévky nabízí útržek staré mapy s křížkem.', {}, [
    take('map', 'Dát polévku', 'Křížek na mapě neslibuje nic menšího než poklad.', { food: -6 }, YES), pass('Nevěřit křížkům', 'Poutník složil mapu zpátky.', NO)]),
  find('writ', 'Kupcova zlomená náprava potřebuje pomoc. Slibuje za ni doporučující list.', {}, [
    take('writ', 'Pomoct s nápravou', 'Kupec napsal pár vřelých řádek a přitiskl pečeť.', { cart: -6 }, { handy: 3, compassionate: 2 }), pass('Jet dál', 'Kupec zůstal u svého vozu.', { lazy: 2, ambitious: 2 })]),
  find('seeds', 'Sadař nabízí váček semínek. „Někde je budou potřebovat víc než já.“', { biome: [3, 4, 6] }, [
    take('seeds', 'Přijmout váček', 'Váček je uložený v suchu.', null, KIND), pass('Odmítnout', 'Sadař si semínka nechal.', { lazy: 2, distrustful: 2 })]),

  find('messenger', 'Udýchaný poslíček prosí o svezení do nejbližšího města. Za doručení prý zaplatí.', {}, [
    join('messenger', 'Vzít ho s sebou', 'Poslíček si sedl na kraj vozu a svírá brašnu.', null, { greedy: 2, compassionate: 2 }), pass('Odmítnout', 'Poslíček běžel dál.', COLD)]),
  find('musician', 'Potulný muzikant s loutnou se ptá, jestli se může přidat. Vypadá hladově.', {}, [
    join('musician', 'Přijmout ho', 'Večer zněla první píseň a po ní druhá porce.', null, { cheerful: 3, generous: 2 }), pass('Popřát šťastnou cestu', 'Loutna dozněla za zatáčkou.', NO)]),
  find('guide', 'Šlachovitý horal nabízí, že vás povede přes hory. Chce za to pár mincí.', { biome: [6, 8, 9], res: { coin: [10, 1e9] } }, [
    join('guide', 'Najmout průvodce', 'Horal jde vpředu a čte kameny jako knihu.', { coin: -10 }, { cautious: 3 }), pass('Najít cestu sami', 'Horal zůstal sedět na balvanu.', { bold: 3, thrifty: 2 })]),
  find('donkey', 'Sedlák vám půjčí oslíka. „Vrátí se sám, cestu domů zná.“', { biome: [3, 6] }, [
    join('donkey', 'Vzít oslíka', 'Oslík si vzal část nákladu a celou mrkev.', null, { handy: 2, lazy: 2 }), pass('Poděkovat', 'Oslík se tvářil, že se mu ulevilo.', { cautious: 2, thrifty: 2 })]),
  find('child', 'U cesty pláče ztracené dítě. Neví, kudy domů.', {}, [
    join('child', 'Vzít ho s sebou a hledat rodinu', 'Dítě usnulo mezi pytli.', null, KIND), pass('Poslat ho k nejbližšímu statku', 'Dítě šlo samo. Všichni se za ním dívali.', { distrustful: 3, lazy: 2 }, { res: { morale: -5 } })]),
  find('cat', 'Do vozu vlezla kočka a tváří se, že tu bydlí.', { biome: [3, 4, 6, 7] }, [
    join('cat', 'Nechat ji', 'Kočka obsadila nejlepší deku.', null, { compassionate: 3, superstitious: 1.5 }), pass('Vyprovodit ji', 'Kočka odešla s uraženým ocasem.', { superstitious: 2, thrifty: 2 })]),
  find('raven', 'Krkavec sedí na plachtě a zkoumá každého zvlášť.', { biome: [4, 6, 8, 9] }, [
    join('raven', 'Hodit mu kůrku', 'Krkavec kůrku přijal a zůstal.', { food: -2 }, { curious: 3 }), pass('Zahnat ho', 'Zakrákal něco neslušného a odletěl.', { superstitious: 3 })]),
  find('merchant', 'Kupec s příliš širokým úsměvem chce kus cesty jet s vámi a slibuje výhodné obchody.', {}, [
    join('merchant', 'Svézt ho', 'Kupec si rozložil zboží mezi vaše pytle.', null, { greedy: 3, bold: 2 }), pass('Odmítnout', 'Úsměv zmizel rychleji, než se objevil.', COLD)]),

  { id: 'it-map-cache', when: { has: 'map', progress: [0.3, 1] }, weight: 8,
    cs: 'Tenhle dub s rozštěpeným kmenem je na mapě! Pod kořeny leží skrýš.', effect: { drop: 'map', res: { coin: 40, morale: 5 } } },
  { id: 'it-seeds-give', when: { has: 'seeds', biome: [3] }, weight: 8,
    cs: 'Na políčku stojí rodina nad holou hlínou. Vaše semínka přišla právě včas.', effect: { drop: 'seeds', flag: 'seeds-sown', res: { morale: 5 } } },
  { id: 'it-seeds-return', when: { flag: 'seeds-sown', after: 7 }, weight: 6, once: true,
    cs: 'Dohonil vás povoz od té rodiny s políčkem. Vezou jídlo a pár mincí na oplátku.', effect: { res: { food: 25, coin: 15, morale: 4 } } },
  { id: 'it-cat-dog', when: { has: ['cat', 'dog'] }, weight: 5, cooldown: 864,
    cs: 'Pes a kočka se neshodli na tom, komu patří deka. Vyhrála kočka a hluk.', effect: { res: { morale: -3 } } },
  { id: 'it-raven-gift', when: { has: 'raven' }, weight: 6, cooldown: 864,
    cs: 'Krkavec pustil {who} do klína lesklou minci.', effect: { res: { coin: 8 } } },
  { id: 'it-raven-steal', when: { has: 'raven' }, weight: 4, cooldown: 864,
    cs: 'Krkavec odnesl z měšce minci a dělá, že o ničem neví.', effect: { res: { coin: -5 } } },
  { id: 'it-merchant-deal', when: { has: 'merchant', res: { coin: [8, 1e9] } }, weight: 10, cooldown: 864,
    cs: 'Kupec nabízí pytel zásob „skoro zadarmo“.', choices: [
      pass('Koupit', 'Zásoby byly překvapivě v pořádku.', { bold: 2, greedy: 2 }, { res: { coin: -8, food: 20, water: 15 } }),
      pass('Nekupovat', 'Kupec se urazil jen na chvilku.', NO)] },
  { id: 'it-guide-shortcut', when: { has: 'guide', biome: [8, 9] }, weight: 6, once: true,
    cs: 'Průvodce ukázal pramen, který zná jen on.', effect: { res: { water: 25, morale: 3 } } },
  { id: 'it-musician-song', when: { has: 'musician' }, weight: 5, once: true,
    cs: 'Muzikant složil píseň, ve které vystupuje {who}. Ne zrovna lichotivě, ale chytlavě.', effect: { res: { morale: 4 } } },
];
