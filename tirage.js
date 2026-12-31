// Ce que contient un booster et les chances d'y trouver chaque rareté.
// Pokémon ne publie pas ces chances. Depuis Épée et Bouclier, elles viennent de comptages publics de milliers de boosters
// (TCGplayer, PokéBeach, Evol Vault, Card Shop Live, Pullnomics) ; avant, ce sont des estimations de collectionneurs.

const rare = (...noms) => (c) => noms.includes(c.rarity);
const et = (...tests) => (c) => tests.every((t) => t(c));
const rang = (c) => (/^\d+$/.test(c.number) ? Number(c.number) : null);
const secrete = (c) => rang(c) !== null && c.official > 0 && rang(c) > c.official;
const numero = (debut) => (c) => c.number.startsWith(debut);
const nomme = (re) => (c) => re.test(c.name);
const sauf = (t) => (c) => !t(c);
const de = (id) => (c) => c.setId === id;

const COMMUNE = rare('Commune');
const PEU = rare('Peu Commune');
const RARE = rare('Rare');
const HOLO = rare('Rare Holo');
const SECRETE = rare('Magnifique rare');
const ORDINAIRE = rare('Commune', 'Peu Commune', 'Rare', 'Rare Holo');

/** Une place du booster : `n` cartes, `chances` = [une sur combien, lesquelles, éclat de 1 à 3], `sinon` = la carte ordinaire de cette place. */
const place = (n, sinon, chances = [], reverse = false) => ({ n, sinon, chances: chances.filter(Boolean), reverse });
const base = (communes, peu) => [place(communes, COMMUNE), place(peu, PEU)];

// --- Avant Épée et Bouclier ------------------------------------------------

const brillante = nomme(/ brillant$/);
const wotc = () => [...base(7, 3), place(1, RARE, [[36, et(HOLO, brillante), 3], [72, et(HOLO, secrete, sauf(brillante)), 3], [3, et(HOLO, sauf(secrete)), 1]])];
const ecard = () => [...base(5, 2), place(1, ORDINAIRE, [], true), place(1, RARE, [[36, et(HOLO, secrete), 3], [36, et(HOLO, (c) => /^1[45]\d$/.test(c.number)), 3], [3, HOLO, 1]])];

const etoile = nomme(/☆|★/);
const exAncien = nomme(/ ex\b/);
const ex = () => [...base(5, 2), place(1, et(ORDINAIRE, (c) => c.setId !== 'exu' && !etoile(c) && !exAncien(c)), [[12, de('exu'), 1]], true),
  place(1, RARE, [[72, et(HOLO, etoile), 3], [36, et(HOLO, secrete, sauf(etoile)), 3], [6, et(HOLO, exAncien), 2], [4, et(HOLO, sauf(etoile), sauf(exAncien), sauf(secrete), sauf(de('exu'))), 1]])];

const chrom = (c) => /^(SH|SL|AR|RT)/.test(c.number);
const dp = () => [...base(5, 3), place(1, et(ORDINAIRE, sauf(chrom), sauf(secrete)), [], true),
  place(1, RARE, [[36, et(rare('Rare Holo', 'Rare Holo LV.X', 'Rare'), (c) => chrom(c) || (secrete(c) && c.rarity !== 'Rare Holo LV.X')), 3], [18, et(rare('Rare Holo LV.X'), sauf(chrom)), 2], [3, et(HOLO, sauf(chrom), sauf(secrete)), 1]])];
const hgss = () => [...base(5, 3), place(1, et(ORDINAIRE, sauf(chrom)), [], true),
  place(1, RARE, [[108, rare('Ultra Rare'), 3], [18, rare('LÉGENDE'), 2], [12, rare('Rare Prime'), 2], [18, et(HOLO, chrom), 2], [3, et(HOLO, sauf(chrom)), 1]])];

// Noir & Blanc : les EX ordinaires portent le symbole « rare holo ».
const exMajuscule = nomme(/[- ]EX$/);
const bw = () => [...base(5, 3), place(1, et(ORDINAIRE, sauf(exMajuscule)), [], true),
  place(1, RARE, [[72, SECRETE, 3], [18, rare('Ultra Rare'), 2], [9, et(HOLO, exMajuscule), 1], [4, et(HOLO, sauf(exMajuscule)), 1]])];

/** XY et Soleil et Lune : une même rareté pour les EX ou GX ordinaires et pour les cartes entièrement illustrées, rangées à la fin de la série. */
function finDeSerie(cartes) {
  const fin = Math.max(0, ...cartes.filter((c) => !rare('Ultra Rare', 'Magnifique rare')(c)).map((c) => rang(c) ?? 0));
  return (c) => (rang(c) ?? 0) > fin;
}
const mega = nomme(/^M[- ]/);
const radieuse = numero('RC'); // Générations : une carte de la Collection Radieuse par booster
function xy(cartes) {
  const pleine = finDeSerie(cartes);
  const ultra = rare('Ultra Rare');
  const collection = cartes.some(radieuse);
  return [...base(5, 3).map((p) => ({ ...p, sinon: et(p.sinon, sauf(radieuse)) })), collection ? place(1, et(ORDINAIRE, radieuse), [[8, et(ultra, radieuse), 2]]) : place(1, ORDINAIRE, [], true),
    place(1, et(RARE, sauf(radieuse)), [[72, SECRETE, 3], [18, et(ultra, pleine, sauf(radieuse)), 2], [18, et(ultra, mega, sauf(pleine), sauf(radieuse)), 2], [7, et(ultra, sauf(mega), sauf(pleine), sauf(radieuse)), 1], [5, HOLO, 1]])];
}
function sm(cartes) {
  const pleine = finDeSerie(cartes);
  const ultra = rare('Ultra Rare');
  const gx = nomme(/-GX$/);
  return [...base(5, 3), place(1, ORDINAIRE, [[58, et(de('sma'), SECRETE), 3], [9, et(de('sma'), rare('Shiny rare'), (c) => gx(c) || Number(c.number.slice(2)) > 80), 2], [5, et(de('sma'), rare('Shiny rare')), 1]], true),
    place(1, RARE, [[43, et(SECRETE, sauf(de('sma'))), 3], [21, et(ultra, pleine), 2], [9, et(ultra, sauf(pleine)), 1], [6, HOLO, 1]])];
}

// --- Épée et Bouclier --------------------------------------------------------

// v : V ; x : VMAX et VSTAR ; f : V et Dresseurs entièrement illustrés ; s : arc-en-ciel, dorées et illustrations alternatives ;
// a : Magnifiques ; k : Radieuses ; g : galerie [holo, V et Dresseurs, dorées].
const EB = { v: 8, x: 29, f: 27, s: 47 };
const PAR_SERIE_EB = {
  'swsh3.5': { v: 8, x: 25, f: 30, s: 50 },
  swsh4: { v: 8, x: 23.5, f: 25, s: 41, a: 18.5 },
  'swsh4.5': { v: 9, x: 19, f: 32, s: 91, a: 19 },
  swsh6: { v: 9, x: 30, f: 23, s: 51 },
  swsh7: { v: 9, x: 16.5, f: 26.5, s: 46 },
  swsh8: { v: 11, x: 26.5, f: 26, s: 52 },
  swsh9: { v: 7.5, x: 30, f: 19, s: 36, g: [13, 28, 111] },
  swsh10: { v: 7.5, x: 29, f: 37, s: 51, k: 19.5, g: [12, 24, 111] },
  'swsh10.5': { v: 8, x: 25, f: 30, s: 50, k: 12 },
  swsh11: { v: 8.5, x: 20, f: 41, s: 44, k: 22, g: [12, 29, 111] },
  swsh12: { v: 8.5, x: 24.5, f: 27, s: 46, k: 20, g: [12, 32, 111] },
  'swsh12.5': { v: 8, x: 18.5, f: 30, s: 100, k: 26, g: [4.5, 9, 145] },
};
const galerie = (c) => /(tg|gg)$/.test(c.setId);
const coffre = de('swsh4.5sv');
const annexe = (c) => galerie(c) || coffre(c);
function eb(cartes, id) {
  const t = PAR_SERIE_EB[id] ?? EB;
  const [h, u, or] = t.g ?? [];
  return [...base(5, 3), place(1, et(ORDINAIRE, sauf(annexe)), [
    [t.a, rare('Magnifique'), 2], [t.k, rare('Radieux Rare'), 1],
    [or, et(galerie, SECRETE), 3], [u, et(galerie, sauf(SECRETE), sauf(HOLO)), 2], [h, et(galerie, HOLO), 1],
    [156, et(coffre, SECRETE), 3], [39, rare('Shiny rare VMAX'), 2], [14, rare('Shiny rare V'), 2], [4, rare('Shiny rare'), 1],
  ].filter(([n]) => n), true),
  place(1, et(RARE, sauf(annexe)), [[t.s, et(SECRETE, sauf(annexe)), 3], [t.f, et(rare('Ultra Rare', 'Dresseur Full Art'), sauf(annexe)), 2], [t.x, et(rare('Holo Rare VMAX', 'Holo Rare VSTAR'), sauf(annexe)), 2], [t.v, et(rare('Holo Rare V'), sauf(annexe)), 1], [3, et(HOLO, sauf(annexe)), 0]])];
}
/** Célébrations : quatre cartes, toutes holo. */
const celebrations = () => [place(2, HOLO), place(1, HOLO, [[50, SECRETE, 3], [30, rare('Ultra Rare'), 2], [12, rare('Holo Rare VMAX'), 2], [5, rare('Holo Rare V'), 1]]), place(1, HOLO, [[3.5, rare('Collection Classique'), 2]])];

// --- Écarlate et Violet, Méga-Évolution --------------------------------------

// [double rare, ultra rare, AR, SAR, hyper rare, HIGH-TECH]
const EV = [6, 15, 13, 86, 139, 20];
const PAR_SERIE_EV = {
  sv01: [7, 15, 13, 32, 53], sv02: [7, 14, 12.5, 33, 50], sv03: [7, 15, 13, 30, 51], 'sv03.5': [8, 16, 12, 32, 51], sv04: [6.5, 14, 12.5, 49, 82],
  'sv04.5': [6, 14.5, 13, 62, 90], sv05: [6, 14, 12.5, 80, 139, 20], sv06: [6, 15, 13, 86, 146, 20], 'sv06.5': [6, 28, 12, 57, 118, 20], sv07: [6, 15, 13, 90, 131, 20],
  sv08: [6, 15, 13, 85, 189, 20], 'sv08.5': [6, 15, 13, 47, 170, 23], sv09: [5, 15, 11, 90, 131], sv10: [5, 15.6, 12, 94, 149],
  'sv10.5b': [5, 17, 6, 80, 496], 'sv10.5w': [5, 17, 6, 80, 496],
  me01: [4.8, 12.2, 9.2, 101, 1260], me02: [5, 12.4, 9.1, 80, 1260], 'me02.5': [5, 20.8, 8.9, 69, 540], me03: [5, 11.7, 9.1, 81, 1786],
  me04: [4.9, 12.1, 9.4, 83, 956], me05: [4.8, 12, 9.1, 80, 1081], me06: [5, 12.5, 10, 85, 1185],
};
const ME = [5, 12, 9.2, 83, 1185];
function ev(cartes, id) {
  const [dr, ur, ar, sar, hr, ht] = PAR_SERIE_EV[id] ?? (id.startsWith('sv') ? EV : ME);
  return [...base(4, 3), place(1, ORDINAIRE, [[12, rare('Chromatique ultra rare'), 2], [4, rare('Shiny rare'), 1], ht && [ht, rare('HIGH-TECH rare'), 1]], true),
    place(1, ORDINAIRE, [[hr, rare('Hyper rare', 'Méga Hyper Rare', 'Rare Noir Blanc'), 3], [sar, rare('Illustration spéciale rare'), 3], [ar, rare('Illustration rare'), 2]], true),
    place(1, rare('Rare', 'Rare Holo'), [[29, rare('Mega Attack Rare'), 3], [ur, rare('Ultra Rare'), 2], [dr, rare('Double rare'), 1]])];
}
/** Une belle carte du booster 30e anniversaire : une sur combien. Les coffrets bugués ont les leurs (creations.js). */
export const TRENTE = { rgb: 3200, futur: 117, sar: 20, reimpression: 10, ar: 5 };
/** 30e anniversaire : cinq cartes brillantes, toujours dans cet ordre : deux holo, une holo, une AR ou une réimpression, une holo, un ex ou une carte alternative, et un Pikachu pour finir. */
const trente = (_, id, t) => [place(2, COMMUNE), place(1, COMMUNE, [[t.reimpression, de('30th-c'), 2], [t.ar, rare('Illustration rare'), 2]]),
  place(1, RARE, [[t.rgb, rare('RGB Rare'), 3], [t.futur, rare('Futuristic Rare'), 3], [t.sar, rare('Illustration spéciale rare'), 3], [4, rare('Double rare'), 1]]), place(1, rare('Pikachu Rare'))];
/** Astres Éternels, la série de ColleMon : les chances de Héros Transcendants, plus une Gardevoir ☆ et une carte presque introuvable. */
function astres() {
  const [dr, ur, ar, sar, hr] = PAR_SERIE_EV['me02.5'];
  return [...base(4, 3), place(1, ORDINAIRE, [], true), place(1, ORDINAIRE, [[30000, rare('Éclipse RVB'), 3], [hr, rare('Méga Hyper Rare'), 3], [700, rare('Star'), 3], [sar, rare('Illustration spéciale rare'), 3], [ar, rare('Illustration rare'), 2]], true),
    place(1, rare('Rare', 'Rare Holo'), [[29, rare('Mega Attack Rare'), 3], [ur, rare('Ultra Rare'), 2], [dr, rare('Double rare'), 1]])];
}
const ORDONNES = new Set(['30th']); // boosters dont chaque carte garde sa place

// Petites séries à part.
const PARTICULIERES = {
  cel25: celebrations, '30th': trente,
  '30th-c': () => [place(3, () => true, [[1, () => true, 2]])], // booster des coffrets Ultra Premium : trois réimpressions, toujours
  dv1: () => [place(5, et(HOLO, sauf(secrete)), [[90, secrete, 3]])],
  dc1: () => [...base(4, 2), place(1, RARE, [[12, rare('Ultra Rare'), 2]])],
  ast1: astres,
  det1: () => [place(2, COMMUNE), place(1, RARE), place(1, RARE, [[5, rare('Ultra Rare'), 2]])],
};
const EPOQUES = [[/^(base|neo)/, wotc], [/^ecard/, ecard], [/^ex\d/, ex], [/^(dp|pl)\d/, dp], [/^(hgss|col)/, hgss], [/^bw/, bw], [/^(xy|g1)/, xy], [/^sm/, sm], [/^swsh/, eb], [/^(sv|me)\d/, ev]];

// --- God packs ---------------------------------------------------------------

// De très rares boosters sans aucune carte ordinaire, ou, pour un Demi-god pack, qui finissent par trois belles cartes. Pokémon ne les annonce pas.
// Trois guides de collectionneurs donnent les mêmes séries et les mêmes contenus (FreshPulls, The Trainer Court, Tabletop Meta).
// Les chances ont été comptées pour Héros Transcendants (`compte`) ; ailleurs, elles sont estimées : de 1 sur 3 000 à 1 sur 5 000 pour Évolutions Prismatiques.
const AR = rare('Illustration rare');
const SAR = rare('Illustration spéciale rare');
const MAR = rare('Mega Attack Rare');
const nommee = (nom) => (c) => c.name === nom;
const evoli = nomme(/^(Évoli|Aquali|Voltali|Pyroli|Mentali|Noctali|Phyllali|Givrali|Nymphali)-ex$/);
const promises = (n, test, eclat) => place(n, test, [[1, test, eclat]]);
const lignee = (petit, moyen, grand) => [...base(4, 3), promises(1, et(AR, nommee(petit)), 2), promises(1, et(AR, nommee(moyen)), 2), promises(1, et(SAR, nommee(grand)), 3)];
const NOIR_ET_BLANC = [{ nom: 'God pack', sur: 3000, quoi: 'neuf AR et une SAR', tirages: [[promises(9, AR, 2), promises(1, SAR, 3)]] }];
/** Du plus rare au plus courant. `tirages` : ses contenus possibles, aussi fréquents les uns que les autres. */
const DIEUX = new Map(Object.entries({
  'sv03.5': [{ nom: 'Demi-god pack', sur: 1500, quoi: 'un starter et ses deux évolutions, en AR et en SAR', tirages: [lignee('Bulbizarre', 'Herbizarre', 'Florizarre-ex'), lignee('Salamèche', 'Reptincel', 'Dracaufeu-ex'), lignee('Carapuce', 'Carabaffe', 'Tortank-ex')] }],
  'sv08.5': [
    { nom: 'God pack', sur: 4000, quoi: 'Évoli et ses huit évolutions en SAR', tirages: [[place(1, et(COMMUNE, nommee('Évoli')), [], true), promises(9, et(SAR, evoli), 3)]] },
    { nom: 'Demi-god pack', sur: 1500, quoi: 'trois SAR, dont une d’Évoli ou d’une de ses évolutions', tirages: [[...base(4, 3), promises(2, et(SAR, sauf(evoli)), 3), promises(1, et(SAR, evoli), 3)]] },
  ],
  'sv10.5b': NOIR_ET_BLANC, 'sv10.5w': NOIR_ET_BLANC,
  'me02.5': [{ nom: 'God pack', sur: 2400, compte: '8 trouvés en 19 214 boosters', quoi: 'trois MAR et sept SAR', tirages: [[promises(3, MAR, 3), promises(7, SAR, 3)]] }],
  ast1: [{ nom: 'God pack', sur: 2000, quoi: 'trois MAR et sept SAR', tirages: [[promises(3, MAR, 3), promises(7, SAR, 3)]] }],
}));
/** Le plus rare qu'on peut trouver dans cette série, ou null. */
export const dieuDe = (id) => DIEUX.get(id)?.[0].nom ?? null;

/** Les chances d'une place, multipliées selon leur éclat ; elles laissent toujours un peu de place à la carte ordinaire. */
function forcer(chances, { holos = 1, belles = 1, rares = 1 }) {
  const fois = (x) => [1, holos, belles, rares][x.eclat];
  const part = (l) => l.reduce((n, x) => n + 1 / x.sur, 0);
  const [autres, voulues] = [chances.filter((x) => fois(x) === 1), chances.filter((x) => fois(x) !== 1).map((x) => ({ ...x, sur: x.sur / fois(x) }))];
  const trop = part(voulues) / (.95 - part(autres));
  return voulues.length && part(chances) < .95 ? chances.map((x) => (fois(x) === 1 ? x : { ...x, sur: x.sur / fois(x) * Math.max(1, trop) })) : chances;
}

/**
 * Les places d'un booster de cette série, avec les cartes possibles pour chacune, ou null si on ne sait pas le remplir.
 * `taux` : ce qui le dérègle. `holos`, `belles` et `rares` : combien de fois plus de cartes d'éclat 1, 2 et 3 ; `dieu` : un God pack sur combien, s'il en a ; le reste remplace les chances des 30 ans (voir TRENTE).
 * `dieux` : ses God packs, [{ nom, quoi, compte, chance, sur, places }] ; `chance` d'en avoir un de ce nom, et un `sur` combien a justement ces places.
 */
export function booster(id, cartes, taux = {}) {
  const recette = PARTICULIERES[id] ?? EPOQUES.find(([re]) => re.test(id))?.[1];
  if (!recette) return null;
  const jouables = cartes.filter((c) => !/^(sve|mee)$/.test(c.setId)); // l'énergie de base n'est pas comptée
  const remplir = (places) => places.map((p) => ({ n: p.n, reverse: p.reverse, sinon: jouables.filter(p.sinon), chances: forcer(p.chances.map(([sur, test, eclat]) => ({ sur, eclat, cartes: jouables.filter(test) })).filter((x) => x.cartes.length), taux) }));
  const complet = (places) => places.every((p) => p.sinon.length);
  const places = remplir(recette(jouables, id, { ...TRENTE, ...taux }));
  for (const p of places) if (!p.sinon.length) p.sinon = jouables.filter(HOLO); // La Voie du Maître et Pokémon GO n'ont que des rares holo
  if (!complet(places)) return null;
  const connus = DIEUX.get(id) ?? [];
  const plus = taux.dieu ? 1 / taux.dieu / connus.reduce((n, d) => n + 1 / d.sur, 0) : 1; // entre eux, ils gardent leurs proportions
  const dieux = connus.flatMap(({ tirages, sur, ...d }) => tirages.map((t) => ({ ...d, chance: plus / sur, sur: sur * tirages.length / plus, places: remplir(t) })));
  return Object.assign(places, { ordonne: ORDONNES.has(id), dieux: dieux.filter((d) => complet(d.places)) });
}

/** Tout ce qu'un booster peut être, et à quelle fréquence : [[part, places], …], l'ordinaire puis ses God packs. */
export function sortes(places) {
  const rares = (places.dieux ?? []).map((d) => [1 / d.sur, d.places]);
  return [[1 - rares.reduce((n, [part]) => n + part, 0), places], ...rares];
}

/** Séries dont on sait remplir un booster. */
export const connue = (id) => Boolean(PARTICULIERES[id] ?? EPOQUES.some(([re]) => re.test(id)));

/** Le God pack que donne le nombre `u`, entre 0 et 1, ou rien. */
const miracle = (dieux, u) => dieux.find((d) => (u -= 1 / d.sur) < 0);

/** Tire un booster : [{ carte, reverse, eclat, sur, source, dieu }], les plus belles en dernier, sauf si l'ordre de ses places compte (`ordonne`). Dans un booster inventé, `parts` dit la part de chaque carte d'une chance ; ailleurs, elles se valent toutes. `dieu` : le God pack dont vient une belle carte, { nom, quoi, chance }. `hasard` rend un nombre entre 0 et 1. */
export function tirer(places, hasard = Math.random) {
  const sorte = places.dieux?.length ? miracle(places.dieux, hasard()) : null;
  const dieu = sorte && { nom: sorte.nom, quoi: sorte.quoi, chance: sorte.chance }; // un nouveau à chaque booster : on sait où il commence
  const sorties = new Set();
  const une = (liste, parts = []) => {
    const encore = liste.some((c) => !sorties.has(c.id));
    const poids = liste.map((c, i) => (encore && sorties.has(c.id) ? 0 : parts[i] ?? 1)); // pas deux fois la même carte dans un booster
    let u = hasard() * poids.reduce((n, x) => n + x, 0);
    const c = liste[poids.findIndex((x) => (u -= x) < 0)] ?? liste[poids.findLastIndex((x) => x > 0)]; // un reste d'arrondi : la dernière
    sorties.add(c.id);
    return c;
  };
  const tirages = (sorte?.places ?? places).flatMap((p) => {
    const ici = Array.from({ length: p.n }, () => {
      let u = hasard();
      for (const x of p.chances) {
        if (u < 1 / x.sur) return { carte: une(x.cartes, x.parts), reverse: false, eclat: x.eclat, sur: x.sur, source: x, ...(dieu && { dieu }) };
        u -= 1 / x.sur;
      }
      return { carte: une(p.sinon), reverse: p.reverse, eclat: 0, sur: 1 };
    });
    return dieu || p.chances[0]?.parts ? ici.sort((a, b) => (a.carte.price?.amount ?? 0) - (b.carte.price?.amount ?? 0)) : ici; // la plus chère se garde pour la fin
  });
  if (places.ordonne && !dieu) return tirages;
  return tirages.map((t, i) => ({ t, i })).sort((a, b) => a.t.eclat - b.t.eclat || a.i - b.i).map(({ t }) => t);
}

/**
 * Chance que `combien` boosters inventés rapportent au moins leur prix, une fois leurs cartes vendues telles quelles.
 * Toutes les possibilités s'additionnent sur une échelle : la case i dit la probabilité d'avoir sorti i crans d'argent. Au-delà du prix, on ne compte plus.
 */
export const rentable = (places, prix, combien = 1, crans) => rentables([[places, combien]], prix * combien, crans);

/** La même chose pour un lot de boosters différents, [[places, combien], …], face à son prix en tout. Les cartes ordinaires et les God packs y comptent aussi. */
export function rentables(lot, prix, crans = 700) {
  const cran = prix / crans;
  const ensemble = (a, b) => {
    const r = new Float64Array(crans);
    for (let i = 0; i < crans; i++) if (a[i]) for (let j = 0; i + j < crans; j++) r[i + j] += a[i] * b[j];
    return r;
  };
  const fois = (un, n) => (n === 1 ? un : n % 2 ? ensemble(un, fois(un, n - 1)) : fois(ensemble(un, un), n / 2));
  const ordinaire = (places) => places.map((p) => {
    const carte = new Float64Array(crans);
    const reste = 1 - p.chances.reduce((n, x) => n + 1 / x.sur, 0);
    for (const x of reste > 1e-9 ? [...p.chances, { sur: 1 / reste, cartes: p.sinon }] : p.chances) x.cartes.forEach((c, i) => {
      const ou = (c.price?.amount ?? 0) / cran; // entre deux crans, elle se partage : la moyenne reste juste
      const bas = Math.floor(ou);
      const part = (x.parts?.[i] ?? 1 / x.cartes.length) / x.sur;
      if (bas < crans) carte[bas] += part * (1 - ou + bas);
      if (bas + 1 < crans) carte[bas + 1] += part * (ou - bas);
    });
    return fois(carte, p.n);
  }).reduce(ensemble);
  const booster = (places) => sortes(places).reduce((r, [part, sorte]) => { ordinaire(sorte).forEach((x, i) => { r[i] += part * x; }); return r; }, new Float64Array(crans));
  return Math.max(0, 1 - lot.map(([places, combien]) => fois(booster(places), combien)).reduce(ensemble).reduce((n, x) => n + x, 0));
}
