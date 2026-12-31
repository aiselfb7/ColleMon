// Les pochettes des boosters inventés, dessinées ici : une page de manga penchée, une case par carte, et le titre en bas.
// Les illustrations sont celles des cartes, lues sur TCGdex, qui accepte qu'on s'en serve dans un dessin. Le résultat est une image ordinaire :
// en rayon comme en volume, la pochette se traite comme la photo d'un vrai booster.
import { SILHOUETTE } from './paquet.js';

const [L, H] = [546, 1000]; // l'échelle du dessin, aux proportions d'un booster
const [HAUT, BAS] = [80, 930]; // entre les deux sertis
const ANGLE = -4 * Math.PI / 180; // celui de l'étiquette du logo
const PENTE = Math.tan(ANGLE);
const TITRE = 'Pochette'; // Lilita One, dans titres.woff2
const TEXTE = '"Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif';
const entieres = (...cartes) => cartes.map((c) => [c]);

/**
 * `teintes` : la nuit derrière le titre, la couleur du film, et sa lumière, qui est aussi celle des lettres. `sur` : une petite ligne avant le titre.
 * `cases` : [illustration, le point à mettre au milieu (en parts de la carte), sa largeur (en parts de la pochette), son année] ; une carte montrée en entier n'a que son illustration. `scene` : ce qui remplace la page de manga.
 */
const POCHETTES = {
  ar: { titre: ['Cinq AR'], teintes: ['#05333d', '#17a3a8', '#c9fff2'], cases: [['sv/sv02/203', .5, .36, 1.2], ['sv/sv03.5/170', .44, .39, 1.25], ['sv/sv06/188', .5, .27, 1.12], ['sv/sv05/177', .47, .33, 1.15], ['me/me02.5/226', .455, .41, 1.2]] },
  or: { titre: ['Tout', 'en or'], teintes: ['#4a2c00', '#e3a006', '#fff1a8'], cases: [['sv/sv03/228', .5, .32, 1.15], ['sv/sv10/240', .54, .24, 1.2], ['sv/sv08/247', .575, .43, 1.3]] },
  dresseurs: { titre: ['Dresseurs'], teintes: ['#33104f', '#9b4be0', '#ffd6f3'], cases: [['sm/sm12/234', .5, .29, 1.12], ['swsh/swsh1/200', .5, .27, 1.15], ['me/me01/184', .49, .33, 1.22]] },
  'alt-ev': { sur: 'Alternatives', titre: ['Écarlate', 'et Violet'], teintes: ['#2c0533', '#c3203f', '#ffc7ee'], cases: [['sv/sv10/231', .49, .25, 1.15], ['sv/sv09/184', .47, .285, 1.14], ['sv/sv08.5/161', .5, .3, 1.25]] },
  'alt-eb': { sur: 'Alternatives', titre: ['Épée', 'et Bouclier'], teintes: ['#06163f', '#2a6fe0', '#bfe9ff'], cases: [['swsh/swsh7/215', .66, .26, 1.5], ['swsh/swsh7/218', .59, .45, 1.35], ['swsh/swsh8/271', .5, .31, 1.12]] },
  'alt-me': { sur: 'Alternatives', titre: ['Méga-', 'Évolution'], teintes: ['#14062e', '#ff5a1f', '#fff07a'], cases: [['me/me02/125', .5, .33, 1.12], ['me/me02.5/284', .485, .3, 1.14], ['me/me01/179', .5, .4, 1.12]] },
  pikachu: { titre: ['Pikachu'], teintes: ['#4a2300', '#ffc400', '#fff59b'], cases: [['me/me02.5/276', .52, .29, 1.25], ['sv/sv08/238', .55, .34, 1.2], ['swsh/swsh4/170', .485, .38, 1.14]] },
  evoli: { titre: ['Évoli'], teintes: ['#3b1d0a', '#c9874a', '#ffe9c4'], scene: 'famille', cases: [['sv/sv06/188', .5, .3, 1.12], ['sv/sv08.5/149', .37, .39, .8], ['sv/sv08.5/153', .5, .34, .85], ['xy/g1/RC28', .5, .33, .5], ['swsh/swsh7/180', .56, .3, .62], ['swsh/swsh7/189', .45, .24, .95], ['swsh/swsh7/205', .37, .33, .62], ['swsh/swsh7/209', .67, .25, .7], ['swsh/swsh7/212', .48, .28, .85]] },
  dracaufeu: { titre: ['Dracaufeu'], teintes: ['#3a0700', '#f0561d', '#ffe08a'], cases: [['base/base1/4', .5, .325, 1.4], ['swsh/swsh9/154', .55, .34, 1.25]] },
  kanto: { titre: ['Kanto'], teintes: ['#3f0308', '#dd1f26', '#ffd94d'], cases: [['sv/sv03.5/200', .48, .31, 1.15], ['sv/sv03.5/199', .6, .28, 1.35], ['sv/sv03.5/198', .48, .4, 1.15]] },
  johto: { titre: ['Johto'], teintes: ['#0b2a45', '#c79a2b', '#f3f7ff'], cases: [['sv/sv10/230', .45, .27, 1.2], ['swsh/swsh12/186', .44, .45, 1.25], ['swsh/swsh8/245', .55, .28, 1.22]] },
  hoenn: { titre: ['Hoenn'], teintes: ['#02331f', '#0ea35a', '#d2ffb0'], cases: [['xy/xy6/104', .43, .21, 1.3], ['sv/sv04/199', .485, .24, 1.14], ['xy/xy5/148', .545, .435, 1.2]] },
  sinnoh: { titre: ['Sinnoh'], teintes: ['#101447', '#5a6de8', '#ffd3ec'], cases: [['swsh/swsh9/166', .5, .24, 1.12], ['sv/sv10/232', .5, .245, 1.14], ['swsh/swsh11/186', .59, .47, 1.35]] },
  unys: { titre: ['Unys'], teintes: ['#0c0c10', '#8d95a3', '#ffffff'], cases: [['sv/sv10.5b/166', .52, .25, 1.16], ['sv/sv10.5w/166', .52, .28, 1.16], ['sv/sv10.5w/143', .5, .28, 1.12]] },
  kalos: { titre: ['Kalos'], teintes: ['#071a5c', '#e5357a', '#d5e6ff'], cases: [['xy/xy1/146', .48, .3, 1.2], ['xy/xy1/144', .49, .34, 1.16], ['sv/sv06/214', .5, .33, 1.14]] },
  alola: { titre: ['Alola'], teintes: ['#3b0a4d', '#ff7a1a', '#ffe66b'], cases: [['sm/sm12/216', .5, .3, 1.12], ['sv/sv04/247', .5, .34, 1.12], ['swsh/swsh9/TG17', .5, .36, 1.12]] },
  galar: { titre: ['Galar'], teintes: ['#08203f', '#11a9cf', '#ffc7ee'], cases: [['sv/sv09/186', .5, .36, 1.12], ['swsh/swsh12.5/GG54', .5, .33, 1.12], ['me/me02.5/287', .5, .26, 1.12]] },
  paldea: { titre: ['Paldea'], teintes: ['#2e0638', '#d8263c', '#e6ccff'], cases: [['sv/sv01/247', .47, .3, 1.18], ['sv/sv01/244', .5, .31, 1.12], ['sv/sv02/262', .5, .45, 1.14]] },
  grenier: { titre: ['Vide-', 'grenier'], teintes: ['#4b2c12', '#b98348', '#fff2d8'], scene: 'carton', cases: entieres('base/base1/58', 'base/base1/46', 'neo/neo1/70', 'base/base1/63', 'ex/ex6/74', 'base/base1/44', 'pl/pl2/112', 'base/base1/4', 'ecard/ecard1/124', 'base/base1/35') },
  magicarpe: { titre: ['Magicarpe', 'ou Léviator'], teintes: ['#04204f', '#1b8fe0', '#ffd0a8'], cases: [['ex/ex13/69', .47, .29, 1.35], ['xy/xy9/114', .5, .32, 1.15]] },
  voyage: { titre: ['Voyage dans', 'le temps'], teintes: ['#231046', '#7a5cff', '#ffe9b0'], cases: [['base/base1/58', .5, .285, 1.35, 1999], ['neo/neo1/70', .53, .335, 1.5, 2000], ['ex/ex6/74', .52, .25, 1.35, 2004], ['pl/pl2/112', .47, .27, 1.4, 2009], ['hgss/hgss1/78', .47, .345, 1.4, 2010], ['bw/bw1/115', .41, .235, 1.7, 2011], ['xy/xy3/27', .4, .24, 1.7, 2014], ['sm/sm3/40', .41, .36, 1.7, 2017], ['swsh/swsh4/170', .48, .37, 1.12, 2020], ['me/me02.5/276', .52, .32, 1.35, 2026]] },
  recre: { titre: ['Cour de', 'récré'], teintes: ['#1c2b33', '#4f7480', '#fff7dd'], scene: 'marelle', cases: entieres('base/base1/2', 'base/base1/4') },
  dieu: { titre: ['God pack'], teintes: ['#3a2100', '#ffb800', '#fff6c2'], scene: 'rayons', cases: entieres('sv/sv02/203', 'sv/sv03.5/173', 'sv/sv03.5/168', 'sv/sv03.5/170', 'sv/sv03.5/166', 'sv/sv06/188', 'sv/sv04/199', 'sv/sv08.5/161', 'sv/sv03.5/199', 'me/me02.5/276') },
  coffre: { titre: ['Coffre-', 'fort'], teintes: ['#14181d', '#7d8895', '#ffe07a'], scene: 'acier', cases: [] },
  megas: { titre: ['Méga'], teintes: ['#0c1f4f', '#ff3d6e', '#bff6ff'], cases: [['me/me02.5/290', .5, .33, 1.12], ['me/me02/125', .5, .33, 1.12], ['me/me02.5/269', .5, .33, 1.12]] },
  duos: { titre: ['Duos'], teintes: ['#3b0a3f', '#ff6a3d', '#ffe1f0'], cases: [['sm/sm12/216', .5, .3, 1.12], ['sm/sm9/170', .5, .33, 1.12], ['sm/sm12/214', .5, .32, 1.12]] },
  chromatiques: { titre: ['Chroma-', 'tiques'], teintes: ['#0b3a4a', '#4fd6c8', '#fff3fb'], cases: [['sv/sv04.5/232', .5, .32, 1.12], ['sv/sv04.5/233', .5, .32, 1.12], ['sv/sv04.5/174', .5, .32, 1.12]] },
  'arc-en-ciel': { titre: ['Arc-', 'en-ciel'], teintes: ['#2a0f4d', '#ff8fb8', '#d6fff4'], cases: [['swsh/swsh12.5/GG44', .5, .32, 1.12], ['swsh/swsh4/188', .5, .33, 1.12], ['sm/sm10/224', .5, .33, 1.12]] },
  gx: { titre: ['EX et GX'], teintes: ['#0a1d4a', '#e5357a', '#cfe4ff'], cases: [['xy/xy1/146', .48, .3, 1.2], ['sm/sm12/214', .5, .32, 1.12], ['xy/xy6/104', .43, .21, 1.3]] },
  etoiles: { titre: ['Pokémon ☆'], teintes: ['#0a0f2e', '#3f4fb5', '#ffe58a'], cases: [['ex/ex8/107', .5, .26, 1.3], ['ex/ex13/103', .5, .34, 1.3], ['ex/ex15/101', .5, .34, 1.3]] },
  starters: { titre: ['Premiers', 'partenaires'], teintes: ['#0b3a1f', '#3fae4f', '#ffe9a0'], cases: [['sv/sv03.5/166', .5, .33, 1.12], ['base/base1/46', .5, .3, 1.35], ['sv/sv03.5/170', .44, .39, 1.25]] },
  mew: { titre: ['Mew et', 'Mewtwo'], teintes: ['#2b0f4a', '#e27bd0', '#ffe3fb'], cases: [['sv/sv03.5/205', .5, .33, 1.12], ['sv/sv10/231', .49, .27, 1.15], ['sv/sv04.5/232', .5, .32, 1.12]] },
  ectoplasma: { titre: ['Ectoplasma'], teintes: ['#1a0633', '#7a3be0', '#e3c7ff'], cases: [['swsh/swsh8/271', .5, .31, 1.12], ['me/me02.5/284', .485, .3, 1.14], ['sm/sm9/165', .5, .33, 1.12]] },
  rayquaza: { titre: ['Rayquaza'], teintes: ['#02331f', '#12a05a', '#ffe58a'], cases: [['swsh/swsh7/218', .59, .45, 1.35], ['ex/ex8/107', .5, .26, 1.3], ['swsh/swsh4/138', .5, .3, 1.2]] },
  lugia: { titre: ['Lugia', 'et Ho-Oh'], teintes: ['#0b1f4d', '#6f86c9', '#ffe2b0'], cases: [['sv/sv10/230', .5, .3, 1.12], ['swsh/swsh12/186', .44, .4, 1.15]] },
  gardevoir: { titre: ['Gardevoir'], teintes: ['#0b3a33', '#3fbf95', '#ffe0ef'], cases: [['sv/sv01/245', .5, .33, 1.12], ['me/me01/178', .5, .33, 1.12], ['sv/sv04.5/233', .5, .32, 1.12]] },
  lucario: { titre: ['Lucario'], teintes: ['#06183f', '#2f7de0', '#ffe9a0'], cases: [['me/me01/179', .5, .4, 1.12], ['sm/sm10/224', .5, .33, 1.12], ['sv/sv04.5/174', .5, .32, 1.12]] },
  oiseaux: { titre: ['Oiseaux', 'légendaires'], teintes: ['#3a1200', '#f0a51d', '#c9f0ff'], cases: [['swsh/swsh6/170', .5, .33, 1.12], ['swsh/swsh6/172', .5, .33, 1.12], ['swsh/swsh6/174', .5, .33, 1.12]] },
  dragons: { titre: ['Dragons'], teintes: ['#24104d', '#e0762a', '#ffe3b0'], cases: [['me/me02.5/290', .5, .33, 1.12], ['sv/sv10/232', .5, .245, 1.14], ['me/me02.5/271', .5, .33, 1.12]] },
  quitte: { titre: ['Quitte', 'ou double'], teintes: ['#3a0010', '#d8263c', '#ffffff'], cases: [['base/base1/46', .5, .3, 1.3], ['swsh/swsh7/215', .66, .26, 1.5]] },
  ticket: { titre: ['Ticket à', 'gratter'], teintes: ['#05333d', '#2fbf6b', '#fff59b'], scene: 'rayons', cases: entieres('base/base1/46', 'base/base1/58', 'neo/neo1/70', 'base/base1/63', 'base/base1/4', 'base/base1/44', 'ex/ex6/74', 'base/base1/35', 'pl/pl2/112', 'hgss/hgss1/78') },
  'gros-lot': { titre: ['Le gros', 'lot'], teintes: ['#0f0a24', '#8d6bff', '#ffe07a'], scene: 'rayons', cases: entieres('sv/sv10/231', 'ex/ex8/107', 'swsh/swsh8/271', 'me/me02/125', 'base/base1/2', 'swsh/swsh7/218', 'me/me02.5/276', 'sv/sv03.5/199', 'swsh/swsh7/215', 'base/base1/4') },
};

/** Les boîtes des coffrets mélangés : même principe, avec une seule illustration derrière le titre. */
const CAISSES = {
  'mix-petit': { titre: ['Le petit', 'mélange'], teintes: ['#06303a', '#17a3a8', '#c9fff2'], cases: [['sv/sv07/143', .5, .5, 1.1]] },
  'mix-chacun': { titre: ['Un de', 'chaque'], teintes: ['#1b1147', '#6a4dff', '#d9f3ff'], cases: [['sv/sv08/238', .5, .4, 1.1]] },
  'mix-dieux': { titre: ['Caisse des', 'God packs'], teintes: ['#3a2100', '#ffb800', '#fff6c2'], cases: [['sv/sv08.5/161', .5, .34, 1.1]] },
  'mix-dracaufeu': { titre: ['Chasse au', 'Dracaufeu'], teintes: ['#3a0700', '#f0561d', '#ffe08a'], cases: [['sv/sv03.5/199', .55, .34, 1.15]] },
  'mix-evoli': { titre: ['La caisse', 'd’Évoli'], teintes: ['#3b1d0a', '#c9874a', '#ffe9c4'], cases: [['sv/sv06/188', .5, .34, 1.1]] },
  'mix-anniversaires': { titre: ['Joyeux', 'anniversaire'], teintes: ['#3d0a2c', '#e5357a', '#ffe58a'], cases: [['swsh/cel25/5', .5, .3, 1.3]] },
  'mix-ecart': { titre: ['Le grand', 'écart'], teintes: ['#231046', '#7a5cff', '#ffe9b0'], cases: [['swsh/swsh4/170', .48, .37, 1.1]] },
  'mix-retro': { titre: ['La caisse', 'de 1999'], teintes: ['#0b2355', '#2a6fe0', '#ffe07a'], cases: [['base/base1/4', .5, .325, 1.3]] },
  'mix-etoiles': { titre: ['La caisse', 'aux étoiles'], teintes: ['#0a0f2e', '#33408f', '#ffe58a'], cases: [['ex/ex8/107', .5, .34, 1.2]] },
};

// --- Les outils ----------------------------------------------------------------------

const degrade = (c, points, arrets) => { const g = points.length === 4 ? c.createLinearGradient(...points) : c.createRadialGradient(...points); for (const [ou, teinte] of arrets) g.addColorStop(ou, teinte); return g; };
const chemin = (c, contour) => { c.beginPath(); for (const p of contour) c.lineTo(...p); c.closePath(); };
const remplir = (c, y0, y1, teinte) => { c.fillStyle = teinte; c.fillRect(0, y0, L, y1 - y0); };
const cercle = (c, x, y, r, teinte) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = teinte; c.fill(); };
/** Une case penchée, d'une hauteur à une autre et d'un côté à l'autre. */
const bande = (y0, y1, x0 = 0, x1 = L) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => [x, y + PENTE * (x - L / 2)]);
/** Des nombres au hasard, toujours les mêmes : une pochette ne change pas d'une fois à l'autre. */
const semer = (graine) => () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };

/** Une illustration dans une case, le point choisi en (u, v). Sans image, le film reste nu. */
function illustrer(c, image, contour, [, x, y, zoom], u, v) {
  if (!image) return;
  const [l, h] = [L * zoom, L * zoom * image.naturalHeight / image.naturalWidth];
  c.save();
  chemin(c, contour);
  c.clip();
  c.drawImage(image, u - x * l, v - y * h, l, h);
  c.restore();
}

/** Une carte entière, posée de travers. */
function poser(c, image, x, y, l, degres) {
  const h = l * 1.376;
  c.save();
  c.translate(x, y);
  c.rotate(degres * Math.PI / 180);
  c.beginPath();
  c.roundRect(-l / 2, -h / 2, l, h, l * .046);
  Object.assign(c, { shadowColor: '#0009', shadowBlur: 24, shadowOffsetY: 8, fillStyle: '#d9c078' });
  c.fill();
  c.shadowColor = 'transparent';
  c.clip();
  if (image) c.drawImage(image, -l / 2, -h / 2, l, h);
  c.restore();
}

// --- Ce qu'il y a au-dessus du titre ----------------------------------------------------

/** `fin` : là où commence le titre. */
const SCENES = {
  /** Une case par carte, du haut jusqu'au titre ; datée si elle a une année. */
  manga(c, { cases, images, fin }) {
    const datees = cases[0].length > 4;
    const debut = datees ? 124 : 104; // la première case monte sous le logo
    const pas = (fin + (datees ? 6 : 40) - debut) / cases.length;
    cases.forEach((x, i) => {
      const y = debut + pas * i;
      illustrer(c, images[i], bande(i ? y + 4 : 0, y + pas - 4), x, L / 2, y + pas / 2);
      if (!datees) return;
      c.save();
      c.translate(L - 26, y + pas / 2 + PENTE * (L / 2 - 26));
      c.rotate(ANGLE);
      Object.assign(c, { font: `31px ${TITRE}`, textAlign: 'right', lineJoin: 'round', lineWidth: 9, strokeStyle: '#000b', fillStyle: '#fff' });
      c.strokeText(x[4], 0, 11);
      c.fillText(x[4], 0, 11);
      c.restore();
    });
  },
  /** Évoli en grand, et ses huit évolutions dessous. */
  famille(c, { cases, images }) {
    illustrer(c, images[0], bande(0, 322), cases[0], L / 2, 218);
    for (let i = 0; i < 8; i++) {
      const [x, y, l] = [i % 4 * L / 4, 330 + Math.floor(i / 4) * 172, L / 4];
      illustrer(c, images[i + 1], bande(y, y + 164, x + (i % 4 ? 4 : 0), x + l - (i % 4 < 3 ? 4 : 0)), cases[i + 1], x + l / 2, y + 82 + PENTE * (x + l / 2 - L / 2));
    }
  },
  /** Un carton trop plein. */
  carton(c, { images }) {
    remplir(c, HAUT, BAS, degrade(c, [0, HAUT, 0, 640], [[0, '#8a6238'], [1, '#2c1a0b']]));
    [[96, 300, -21], [452, 285, 19], [270, 235, -4], [180, 385, -13], [372, 372, 9], [70, 480, -28], [480, 470, 26], [262, 470, 3], [150, 565, -12], [395, 560, 14]].forEach(([x, y, a], i) => poser(c, images[i], x, y, 208, a));
    const devant = [[-20, 632], [L + 20, 594], [L + 20, H], [-20, H]];
    c.save();
    Object.assign(c, { shadowColor: '#000c', shadowBlur: 34, shadowOffsetY: -8, fillStyle: degrade(c, [0, 600, 0, BAS], [[0, '#cf9b60'], [1, '#93602c']]) });
    chemin(c, devant);
    c.fill();
    c.shadowColor = 'transparent';
    c.clip();
    c.fillStyle = '#5b371416';
    for (let x = 0; x < L; x += 9) c.fillRect(x, 580, 4, 360); // ses cannelures
    Object.assign(c, { lineWidth: 12, strokeStyle: '#ecc592' });
    c.stroke();
    c.restore();
  },
  /** Deux cartes jetées sur la marelle. */
  marelle(c, { images }) {
    remplir(c, HAUT, BAS, degrade(c, [0, HAUT, 0, BAS], [[0, '#4d5c63'], [1, '#2a353b']]));
    const hasard = semer(7);
    for (let i = 0; i < 1500; i++) { c.fillStyle = hasard() > .5 ? '#ffffff14' : '#0000002b'; c.fillRect(hasard() * L, HAUT + hasard() * (BAS - HAUT), 3, 3); }
    c.save();
    c.translate(350, 520);
    c.rotate(.12);
    Object.assign(c, { lineWidth: 7, textAlign: 'center', font: `74px ${TITRE}` });
    for (const [d, teinte] of [[0, '#ffffffb8'], [2.5, '#ffffff4d'], [-2, '#ffffff40']]) { // la craie bave
      Object.assign(c, { strokeStyle: teinte, fillStyle: teinte });
      [[-60, 110], [-60, -10], [-120, -130], [0, -130], [-60, -250], [-120, -370], [0, -370]].forEach(([x, y], i) => { c.strokeRect(x + d, y + d / 2, 120, 120); c.fillText(i + 1, x + 60 + d, y + 86 + d / 2); });
    }
    c.restore();
    poser(c, images[0], 142, 330, 226, -12);
    poser(c, images[1], 352, 512, 246, 9);
  },
  /** Dix cartes en éventail, dans l'or. */
  rayons(c, { images }) {
    const [x, y] = [L / 2, 430];
    remplir(c, HAUT, BAS, '#ffc21a');
    for (let i = 0; i < 28; i += 2) { c.beginPath(); c.moveTo(x, y); c.arc(x, y, 900, i * Math.PI / 14, (i + 1) * Math.PI / 14); c.fillStyle = '#fff3b0'; c.fill(); }
    remplir(c, HAUT, BAS, degrade(c, [x, y - 60, 40, x, y - 60, 420], [[0, '#fffdf0'], [1, '#fff4b800']]));
    images.forEach((image, i) => { const a = (i - 4.5) * 7.2; const r = a * Math.PI / 180; poser(c, image, x + Math.sin(r) * 400, 830 - Math.cos(r) * 400, 212, a); });
  },
  /** La porte d'un coffre, et l'or qui brille derrière. */
  acier(c) {
    const [x, y] = [L / 2, 385];
    remplir(c, HAUT, BAS, degrade(c, [0, HAUT, L, BAS], [[0, '#8f9aa6'], [.3, '#c9d1d9'], [.55, '#7c8793'], [1, '#4c5661']]));
    for (let i = HAUT; i < BAS; i += 5) remplir(c, i, i + 2, '#ffffff10'); // l'acier brossé
    const disque = (r, clair, fonce) => cercle(c, x, y, r, degrade(c, [x - r, y - r, x + r, y + r], [[0, clair], [1, fonce]]));
    const autour = (n, r, faire) => { for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n - Math.PI / 2; faire(x + Math.cos(a) * r, y + Math.sin(a) * r); } };
    cercle(c, x, y, 310, degrade(c, [x, y, 205, x, y, 310], [[0, '#fffbe0'], [.3, '#ffcf3c'], [1, '#ffb80000']]));
    disque(226, '#5b6570', '#2c333a');
    disque(214, '#eef2f5', '#7b8792');
    disque(182, '#8b96a1', '#dfe5ea');
    disque(172, '#d5dce2', '#87929d');
    autour(12, 198, (u, v) => { cercle(c, u, v, 9, '#4c565f'); cercle(c, u - 2, v - 2, 6, '#c3cbd3'); });
    c.save();
    Object.assign(c, { shadowColor: '#0008', shadowBlur: 16, shadowOffsetY: 9 });
    for (const [large, teinte] of [[30, '#39424a'], [18, '#aab4be']]) { autour(5, 128, (u, v) => { c.beginPath(); c.moveTo(x, y); c.lineTo(u, v); c.lineWidth = large; c.strokeStyle = teinte; c.stroke(); }); c.shadowColor = 'transparent'; }
    autour(5, 138, (u, v) => { cercle(c, u, v, 25, '#39424a'); cercle(c, u - 3, v - 4, 18, '#d5dce3'); });
    c.restore();
    disque(56, '#4a545d', '#252b31');
    disque(46, '#ffe99a', '#c98a00');
    disque(22, '#8a5d00', '#ffe07a');
  },
};

// --- Les textes -------------------------------------------------------------------------

/** Les lignes du titre, chacune aussi large que la pochette le permet. */
function composer(c, { titre, sur }) {
  c.font = `100px ${TITRE}`;
  return [...(sur ? [[sur, 62]] : []), ...titre.map((t) => [t, titre.length > 1 ? 132 : 178])].map(([t, max]) => ({ t, taille: Math.min(max, 47_000 / c.measureText(t).width) }));
}
const hauteurDe = (lignes) => lignes.reduce((n, l) => n + l.taille * .87, 0);

/** De combien la dernière ligne descend sous sa base : le g de « grenier ». */
const jambage = (c, { t, taille }) => { c.font = `${taille}px ${TITRE}`; return c.measureText(t).actualBoundingBoxDescent; };

function titrer(c, lignes, [nuit, , claire], bas) {
  c.save();
  c.translate(L / 2, bas - hauteurDe(lignes));
  c.rotate(ANGLE);
  Object.assign(c, { textAlign: 'center', lineJoin: 'round' });
  for (const [large, teinte, d] of [[36, nuit, 5], [13, '#fff', 0], [5, nuit, 0], [0]]) { // du contour le plus large aux lettres
    let y = 0;
    for (const { t, taille } of lignes) {
      y += taille * .87;
      c.font = `${taille}px ${TITRE}`;
      if (large) { Object.assign(c, { lineWidth: large, strokeStyle: teinte }); c.strokeText(t, 0, y + d); } else { c.fillStyle = degrade(c, [0, y - taille * .72, 0, y], [[0, '#fff'], [.5, claire], [1, claire]]); c.fillText(t, 0, y); }
    }
  }
  c.restore();
}

/** Ce que contient le booster, en aussi peu de lignes que possible, à peu près égales. */
function plier(c, texte) {
  c.font = `650 25px ${TEXTE}`;
  const couper = (large) => texte.split(' ').reduce((l, mot) => { const essai = `${l.at(-1)} ${mot}`.trim(); return c.measureText(essai).width > large ? [...l, mot] : [...l.slice(0, -1), essai]; }, ['']);
  let large = 460;
  const { length } = couper(large);
  while (length > 1 && couper(large - 10).length === length) large -= 10;
  return couper(large);
}

/** Le logo, comme en haut de ColleMon. */
function signer(c) {
  c.save();
  c.translate(30, 131);
  Object.assign(c, { font: `800 37px ${TEXTE}`, textAlign: 'left', letterSpacing: '-1.2px', shadowColor: '#000a', shadowBlur: 9, fillStyle: '#fff' });
  c.fillText('Colle', 0, 0);
  c.translate(c.measureText('Colle').width + 5, 0);
  c.rotate(ANGLE);
  c.font = `900 37px ${TEXTE}`;
  c.fillStyle = '#ffc91f';
  c.beginPath();
  c.roundRect(0, -33, c.measureText('Mon').width + 19, 45, 8);
  c.fill();
  Object.assign(c, { shadowColor: 'transparent', fillStyle: '#1d1500' });
  c.fillText('Mon', 9, 0);
  c.restore();
}

// --- La pochette ------------------------------------------------------------------------

function dessiner(c, { scene = 'manga', ...p }, images, promesse, plat) {
  const [nuit, vive, claire] = p.teintes;
  if (plat) { chemin(c, SILHOUETTE.map(([x, y]) => [x * L, y * H])); c.clip(); }
  remplir(c, 0, H, degrade(c, [0, 0, L, H], [[0, claire], [.12, vive], [.3, claire], [.42, vive], [.6, claire], [.75, vive], [1, claire]]));
  const lignes = composer(c, p);
  const promesses = plier(c, promesse);
  const bas = 846 - 29 * (promesses.length - 1) - .6 * jambage(c, lignes.at(-1));
  const fin = bas - hauteurDe(lignes);
  SCENES[scene](c, { ...p, images, fin });
  if (scene !== 'carton') remplir(c, fin - 90, BAS, degrade(c, [0, fin - 90, 0, fin + 90], [[0, `${nuit}00`], [.6, `${nuit}c0`], [1, nuit]]));
  remplir(c, HAUT, 190, degrade(c, [0, HAUT, 0, 190], [[0, '#0008'], [1, '#0000']]));
  titrer(c, lignes, p.teintes, bas);
  Object.assign(c, { font: `650 25px ${TEXTE}`, textAlign: 'center', fillStyle: '#fff' });
  promesses.forEach((l, i) => c.fillText(l, L / 2, 901 - 29 * (promesses.length - 1 - i)));
  signer(c);
  for (const [y0, y1] of [[0, HAUT], [BAS, H]]) {
    remplir(c, y0, y1, degrade(c, [0, 0, L, 0], [[0, vive], [.25, claire], [.5, vive], [.75, claire], [1, vive]]));
    for (let x = 0; x < L; x += 7) { c.fillStyle = '#fff5'; c.fillRect(x, y0, 2, y1 - y0); c.fillStyle = '#0003'; c.fillRect(x + 3, y0, 2.5, y1 - y0); }
  }
  remplir(c, HAUT, HAUT + 16, degrade(c, [0, HAUT, 0, HAUT + 16], [[0, '#0008'], [1, '#0000']]));
  remplir(c, BAS - 16, BAS, degrade(c, [0, BAS - 16, 0, BAS], [[0, '#0000'], [1, '#0008']]));
  if (plat) remplir(c, 0, H, degrade(c, [0, 0, L, 0], [[0, '#0006'], [.04, '#fff5'], [.075, '#fff0'], [.2, '#fff0'], [.245, '#fff3'], [.29, '#fff0'], [.74, '#fff0'], [.8, '#fff2'], [.85, '#0000'], [.95, '#0004'], [.975, '#fff4'], [1, '#0006']])); // les lumières d'un sachet à plat ; en volume, paquet.js s'en charge
}

let police;
const lirePolice = () => (police ??= new FontFace(TITRE, 'url(titres.woff2)').load().then((f) => document.fonts.add(f)).catch(() => { police = null; }));
async function charger(carte, taille) {
  const i = new Image();
  i.crossOrigin = 'anonymous';
  i.src = `https://assets.tcgdex.net/fr/${carte}/${taille}.webp`;
  try { await i.decode(); return i; } catch { return null; }
}

const faites = new Map();
/** L'adresse de la pochette d'un booster inventé, dessinée à cette hauteur en pixels. À plat, elle a sa silhouette et ses reflets. */
export function pochette({ id, line }, hauteur, plat = false) {
  const cle = `${id} ${hauteur} ${plat}`;
  if (!faites.has(cle)) faites.set(cle, (async () => {
    const p = POCHETTES[id];
    const [images] = await Promise.all([Promise.all(p.cases.map(([carte]) => charger(carte, hauteur > 560 ? 'high' : 'low'))), lirePolice()]);
    if (images.includes(null)) faites.delete(cle); // sans Internet, elle sort sans ses illustrations : on réessaiera
    const toile = Object.assign(document.createElement('canvas'), { width: Math.round(hauteur * L / H), height: hauteur });
    const c = toile.getContext('2d');
    c.scale(hauteur / H, hauteur / H);
    dessiner(c, p, images, line, plat);
    return URL.createObjectURL(await new Promise((ok) => { toile.toBlob(ok, 'image/webp', .92); }));
  })());
  return faites.get(cle);
}
export const connues = Object.keys(POCHETTES);
export const caisses = Object.keys(CAISSES);

/** Le devant de la boîte d'un coffret mélangé : `largeur` en pixels. */
export function devanture(id, largeur) {
  const cle = `${id} ${largeur}`;
  if (!faites.has(cle)) faites.set(cle, (async () => {
    const { teintes, titre, cases } = CAISSES[id];
    const [images] = await Promise.all([Promise.all(cases.map(([carte]) => charger(carte, 'high'))), lirePolice()]);
    if (images.includes(null)) faites.delete(cle);
    const h = 290;
    const toile = Object.assign(document.createElement('canvas'), { width: largeur, height: Math.round(largeur * h / L) });
    const c = toile.getContext('2d');
    c.scale(largeur / L, largeur / L);
    const [nuit, vive, claire] = teintes;
    remplir(c, 0, h, degrade(c, [0, 0, L, h], [[0, vive], [.5, claire], [1, vive]]));
    illustrer(c, images[0], [[0, 0], [L, 0], [L, h], [0, h]], cases[0], L / 2, h / 2);
    remplir(c, 0, h, degrade(c, [0, 0, 0, h], [[0, `${nuit}22`], [.35, `${nuit}88`], [1, nuit]]));
    c.font = `100px ${TITRE}`;
    const lignes = titre.map((t) => ({ t, taille: Math.min(112, 43_000 / c.measureText(t).width) }));
    titrer(c, lignes, teintes, h - 30);
    c.translate(-8, -84);
    signer(c);
    return URL.createObjectURL(await new Promise((ok) => { toile.toBlob(ok, 'image/webp', .92); }));
  })());
  return faites.get(cle);
}
