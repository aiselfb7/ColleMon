// Boîtiers de gradation dessinés d'après les vrais : PSA, CGC, BGS, SGC, PCA, CCC, Collect Aura et AFG.
// Unités : le boîtier fait 1000 de large. Le numéro de certificat est inventé, mais toujours le même pour une même carte.

import { svg } from './svg.js';
export { svg };

const NET = '"Segoe UI Variable Text", "Segoe UI", Arial, sans-serif';
const ARIAL = 'Arial, Helvetica, sans-serif';
const DIN = 'Bahnschrift, "Arial Narrow", Arial, sans-serif';
const LARGE = 'Copperplate, "Copperplate Gothic Bold", "Arial Black", Arial, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

const regle = document.createElement('canvas').getContext('2d');

/** Texte d'une ligne. Trop long pour `max`, il rapetisse un peu, puis se resserre, comme sur une vraie étiquette. */
function texte(x, y, contenu, { taille = 34, style = '500', police = NET, max, ancre = 'start', couleur = '#15171b', ...reste } = {}) {
  regle.font = `${style} 100px ${police}`;
  const large = regle.measureText(contenu).width / 100;
  const t = max && large * taille > max ? Math.max(taille * 0.72, max / large) : taille;
  return svg('text', { x, y, 'text-anchor': ancre, fill: couleur, style: `font: ${style} ${t}px ${police}`, ...(max && large * t > max + 1 && { textLength: max, lengthAdjust: 'spacingAndGlyphs' }), ...reste }, contenu);
}
const bloc = (x, y, l, h, fill, reste) => svg('rect', { x, y, width: l, height: h, fill, ...reste });

const sansAccent = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’]/g, "'").replace(/ᵉ/g, 'e').toUpperCase();

/** Suite de chiffres tirée de la carte : elle a l'air prise au hasard, mais ne change pas d'un affichage à l'autre. */
export function certificat(graine, longueur, debut = '') {
  let x = 2166136261;
  for (const c of String(graine)) x = Math.imul(x ^ c.charCodeAt(0), 16777619);
  let s = debut;
  while (s.length < longueur) {
    x = Math.imul(x ^ (x >>> 15), 2246822519) + 0x9e3779b9 | 0;
    const n = ((x ^ (x >>> 13)) >>> 0) % 10;
    s += s ? n : n || 1;
  }
  return s;
}

function codeBarres(x, y, l, h, chiffres, couleur = '#111') {
  const pas = [...`${chiffres}${chiffres}`].flatMap((c) => [1 + (c % 3), 1 + ((c >> 1) % 3)]);
  const k = l / pas.reduce((a, b) => a + b, 0);
  let d = '';
  let p = x;
  pas.forEach((n, i) => { if (i % 2 === 0) d += `M${p.toFixed(1)} ${y}h${(n * k).toFixed(1)}v${h}h${(-n * k).toFixed(1)}z`; p += n * k; });
  return svg('path', { d, fill: couleur });
}

// Dégradés communs à tous les boîtiers de la page.
const degrade = (id, couleurs, sens = { x1: 0, y1: 0, x2: 1, y2: 1 }) => svg('linearGradient', { id, ...sens }, couleurs.map(([o, c]) => svg('stop', { offset: o, 'stop-color': c })));
const vertical = { x1: 0, y1: 0, x2: 0, y2: 1 };
document.body.append(svg('svg', { width: 0, height: 0, style: 'position:absolute', 'aria-hidden': 'true' }, svg('defs', {},
  degrade('b-givre', [[0, '#a9b0b9'], [0.3, '#8b939d'], [0.55, '#9aa2ac'], [1, '#767e89']]),
  degrade('b-clair', [[0, '#eef1f5'], [0.35, '#c3cad3'], [0.6, '#dde2e8'], [1, '#aab3be']]),
  degrade('b-lilas', [[0, '#eceaf6'], [0.3, '#a9a8bd'], [0.6, '#d5d4e4'], [1, '#8d8ca3']]),
  degrade('b-fume', [[0, '#8e949c'], [0.4, '#666c75'], [0.6, '#777d86'], [1, '#575d66']]),
  degrade('b-nuit', [[0, '#1d1e22'], [0.5, '#0d0e10'], [1, '#18191c']]),
  degrade('b-argent', [[0, '#f0f2f5'], [0.45, '#aab0b9'], [0.6, '#dfe3e8'], [1, '#b8bec7']]),
  degrade('b-or', [[0, '#c79a58'], [0.45, '#dcb87f'], [0.7, '#c4955a'], [1, '#b2844a']]),
  degrade('b-lingot', [[0, '#b9893f'], [0.35, '#d8ab5e'], [0.55, '#e6c07a'], [1, '#b98a40']]),
  degrade('b-gris', [[0, '#c3c6ca'], [0.45, '#dfe1e4'], [1, '#aeb2b7']]),
  degrade('b-dore', [[0, '#d9c48a'], [0.5, '#8f7535'], [1, '#c9b071']]),
  degrade('b-ciel', [[0, '#5aa9d6'], [0.35, '#a9d3ea'], [0.6, '#cfe0ee'], [1, '#6fb2dc']]),
  degrade('b-marine', [[0, '#1d3a58'], [0.25, '#0f1c33'], [0.75, '#131c30'], [1, '#5d6b80']], vertical),
  degrade('b-tricolore', [[0, '#c9c3e6'], [0.3, '#ece9f7'], [0.6, '#fbf4f6'], [1, '#efc3cb']], { x1: 0, y1: 0, x2: 1, y2: 0 }),
  degrade('b-plume', [[0, '#26357f'], [0.35, '#8b7fae'], [0.55, '#eec3a8'], [0.75, '#dd6d72'], [1, '#c9213c']], vertical),
  degrade('b-voile', [[0, '#ffffff'], [1, '#e6eaee']], vertical))));

/** La coque de plastique : bord, arêtes, et le creux où tient la carte. */
function coque(H, haut, { plastique, creux = null, arete = '#fff', bord = 26, fente = true }) {
  const bas = haut + 1062;
  return [
    bloc(3, 3, 994, H - 6, `url(#${plastique})`, { rx: 36, stroke: '#4c545f', 'stroke-width': 3 }),
    bloc(bord, bord, 1000 - 2 * bord, H - 2 * bord, creux ?? 'none', { rx: 22, stroke: arete, 'stroke-opacity': 0.55, 'stroke-width': 4 }),
    bloc(bord + 9, bord + 9, 982 - 2 * bord, H - 18 - 2 * bord, 'none', { rx: 16, stroke: '#1c2129', 'stroke-opacity': 0.4, 'stroke-width': 3 }),
    bloc(97, haut - 17, 806, 1096, creux ? '#050506' : '#0b0d10', { rx: 12, 'fill-opacity': creux ? 1 : 0.82 }),
    fente && svg('path', { d: `M160 ${haut - 14}v-10q0-8 8-8h664q8 0 8 8v10M160 ${bas + 14}v10q0 8 8 8h664q8 0 8-8v-10`, fill: 'none', stroke: arete, 'stroke-opacity': 0.6, 'stroke-width': 4 }),
  ];
}

const hexagone = (x, y, r) => Array.from({ length: 6 }, (_, i) => `${(x + r * Math.sin((i * Math.PI) / 3)).toFixed(1)},${(y - r * Math.cos((i * Math.PI) / 3)).toFixed(1)}`).join(' ');
const etoile = (x, y, r) => Array.from({ length: 10 }, (_, i) => { const q = i % 2 ? r * 0.5 : r; return `${(x + q * Math.sin((i * Math.PI) / 5)).toFixed(1)},${(y - q * Math.cos((i * Math.PI) / 5)).toFixed(1)}`; }).join(' ');

/** Une couronne de laurier : deux branches de feuilles autour de (x, y). */
function laurier(x, y, r, couleur) {
  const feuilles = [];
  for (const cote of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const a = (200 - i * 19) * (Math.PI / 180); // du bas vers le haut
      const [fx, fy] = [x + cote * r * Math.sin(Math.PI - a), y - r * Math.cos(Math.PI - a)];
      feuilles.push(svg('ellipse', { cx: fx.toFixed(1), cy: fy.toFixed(1), rx: 6.5, ry: 14, fill: couleur, transform: `rotate(${(cote * (180 - (a * 180) / Math.PI) + cote * (i % 2 ? 48 : -22)).toFixed(0)} ${fx.toFixed(1)} ${fy.toFixed(1)})` }));
    }
  }
  return feuilles;
}

const demi = (table) => (n) => table[n] ?? (table[Math.floor(n)] ? `${table[Math.floor(n)]}+` : '');

// Chaque modèle : `haut` et `H` placent la carte et fixent la hauteur ; `etiquette` donne le cadre de l'étiquette ;
// `fond` dessine l'étiquette vide et `fin` ce qui est imprimé dessus.
const MODELES = {
  PSA: {
    H: 1667, haut: 450, coque: { plastique: 'b-givre' }, etiquette: [76, 67, 852, 251],
    mention: demi({ 10: 'GEM MT', 9: 'MINT', 8: 'NM-MT', 7: 'NM', 6: 'EX-MT', 5: 'EX', 4: 'VG-EX', 3: 'VG', 2: 'GOOD', 1.5: 'FAIR', 1: 'PR' }),
    fond: () => [bloc(76, 67, 852, 251, '#dc2a3c', { rx: 5 }), bloc(98, 95, 806, 196, '#f6fbf8'),
      texte(905, 1612, 'PSA', { taille: 38, style: 'italic 900', police: ARIAL, ancre: 'end', couleur: '#ffffff', 'fill-opacity': 0.4 })],
    fin: (c, m) => {
      const t = { taille: 41, style: '500' };
      const n = certificat(c.graine, 9, '1');
      return [
        texte(121, 153, `${c.annee} POKEMON FR`.trim(), { ...t, max: 560 }), texte(121, 195, sansAccent(c.nom), { ...t, max: 560 }), texte(121, 237, sansAccent(c.serie), { ...t, max: 640 }),
        texte(880, 153, `#${c.numero}`, { ...t, ancre: 'end' }), texte(880, 195, m, { ...t, ancre: 'end' }), texte(880, 237, c.note, { ...t, ancre: 'end' }), texte(880, 279, n, { ...t, ancre: 'end' }),
        codeBarres(121, 247, 214, 36, n),
        bloc(442, 246, 114, 72, 'url(#b-argent)'),
        texte(470, 290, 'P', { taille: 43, style: 'italic 900', police: ARIAL, ancre: 'middle', couleur: '#24408e' }), texte(526, 290, 'A', { taille: 43, style: 'italic 900', police: ARIAL, ancre: 'middle', couleur: '#24408e' }),
        texte(498, 292, 'S', { taille: 46, style: 'italic 900', police: ARIAL, ancre: 'middle', couleur: '#d3202f', stroke: '#eef1f4', 'stroke-width': 3, 'paint-order': 'stroke' }),
      ];
    },
  },
  CGC: {
    H: 1667, haut: 484, coque: { plastique: 'b-lilas', creux: 'url(#b-nuit)', arete: '#d9d6f5', bord: 40 }, etiquette: [118, 166, 764, 224],
    mention: (n) => ({ 10: 'GEM MINT', 9.5: 'MINT+', 9: 'MINT', 8.5: 'NM/MINT+', 8: 'NM/MINT', 7.5: 'NEAR MINT+', 7: 'NEAR MINT', 6.5: 'EX/NM+', 6: 'EX/NM', 5.5: 'EXCELLENT+', 5: 'EXCELLENT', 4.5: 'VG/EX+', 4: 'VG/EX', 3.5: 'VERY GOOD+', 3: 'VERY GOOD', 2.5: 'GOOD+', 2: 'GOOD', 1.5: 'FAIR', 1: 'POOR' })[n] ?? '',
    fond: () => [bloc(78, 78, 844, 336, '#08090b', { rx: 8, stroke: '#c9c5ea', 'stroke-opacity': 0.5, 'stroke-width': 3 }), bloc(94, 90, 232, 76, '#33363d'), bloc(118, 166, 764, 224, 'url(#b-voile)', { rx: 5 }),
      svg('path', { d: 'M132 112h40M152 106v38M140 144h24M132 112l-9 20h18zM172 112l-9 20h18z', fill: 'none', stroke: '#fff', 'stroke-width': 4 }),
      texte(190, 145, 'CGC', { taille: 45, style: '900', police: ARIAL, couleur: '#fff' }), texte(882, 141, 'CERTIFIED GUARANTY COMPANY', { taille: 31, style: '700', police: DIN, ancre: 'end', couleur: '#fff', max: 520 })],
    fin: (c, m) => {
      const t = { taille: 34, style: '700', police: ARIAL, couleur: '#26282e', max: 510 };
      const n = certificat(c.graine, 10, '6');
      return [texte(140, 208, c.nom, t), texte(140, 246, `Pokémon${c.annee ? ` (${c.annee})` : ''}`, t), texte(140, 284, `${c.serie} - ${c.numeroComplet}`, t), texte(140, 322, 'Français', t),
        codeBarres(140, 342, 240, 30, n), texte(560, 370, n, { taille: 27, style: '700', police: ARIAL, ancre: 'middle', couleur: '#26282e' }), svg('path', { d: 'M674 196v144', stroke: '#26282e', 'stroke-width': 3 }),
        texte(780, 212, m, { taille: 32, style: '700', police: DIN, ancre: 'middle', max: 186 }), texte(780, 332, c.note, { taille: 138, style: '600', police: DIN, ancre: 'middle' })];
    },
  },
  BGS: {
    H: 1470, haut: 336, coque: { plastique: 'b-fume', arete: '#eef0f3' }, etiquette: [240, 62, 680, 196],
    mention: (n) => ({ 10: 'PRISTINE', 9.5: 'GEM MINT', 9: 'MINT', 8.5: 'NM-MT+', 8: 'NM-MT', 7.5: 'NEAR MINT+', 7: 'NEAR MINT', 6.5: 'EX-MT+', 6: 'EX-MT', 5.5: 'EXCELLENT+', 5: 'EXCELLENT', 4.5: 'VG-EX+', 4: 'VG-EX', 3.5: 'VERY GOOD+', 3: 'VERY GOOD', 2.5: 'GOOD+', 2: 'GOOD', 1.5: 'FAIR', 1: 'POOR' })[n] ?? '',
    fond: (c) => [bloc(240, 62, 680, 196, c.valeur >= 9.5 ? 'url(#b-or)' : c.valeur >= 8.5 ? 'url(#b-gris)' : '#f1f0ea', { stroke: '#0005', 'stroke-width': 2 }),
      laurier(142, 135, 58, '#fff'), texte(142, 163, 'B', { taille: 84, style: '700', police: SERIF, ancre: 'middle', couleur: '#fff' }), texte(142, 250, 'BECKETT', { taille: 37, style: '700', police: SERIF, ancre: 'middle', couleur: '#fff', max: 174 })],
    fin: (c, m) => {
      const t = { taille: 36, style: '500 condensed', police: DIN, couleur: '#241c12', max: 420 };
      return [texte(262, 104, sansAccent(`${c.annee} Pokemon`).trim(), t), texte(262, 145, sansAccent(c.serie), t), texte(262, 186, sansAccent(`#${c.numero} ${c.nom}`), t), texte(262, 238, 'FRENCH', { ...t, taille: 30 }),
        texte(806, 176, c.note, { taille: 138, style: '600 condensed', police: DIN, ancre: 'middle', couleur: '#241c12' }), texte(806, 210, m, { ...t, taille: 32, ancre: 'middle', max: 190 }), texte(806, 243, certificat(c.graine, 10, '00'), { ...t, taille: 32, ancre: 'middle', max: 190 })];
    },
  },
  SGC: {
    H: 1667, haut: 440, coque: { plastique: 'b-clair', creux: 'url(#b-nuit)', bord: 44 }, etiquette: [160, 142, 680, 176],
    mention: (n) => ({ 10: 'GM', 9.5: 'MT+', 9: 'MT', 8.5: 'NM+', 8: 'NM', 7.5: 'NM+', 7: 'NM', 6.5: 'EX+', 6: 'EX', 5.5: 'EX+', 5: 'EX', 4.5: 'VG+', 4: 'VG', 3.5: 'VG+', 3: 'VG', 2.5: 'G+', 2: 'G', 1.5: 'FR', 1: 'PR' })[n] ?? '',
    fond: () => [bloc(146, 100, 708, 224, '#0a0a0b', { stroke: '#e9ebee', 'stroke-width': 3 }), texte(166, 133, 'SGC', { taille: 34, style: '900', police: ARIAL, couleur: '#fff' }), bloc(160, 142, 680, 176, '#f4f4f3'),
      svg('g', { fill: 'none', stroke: '#e2e2e0', 'stroke-width': 2 }, Array.from({ length: 24 }, (_, i) => svg('polygon', { points: hexagone(186 + (i % 12) * 56 + (i > 11 ? 14 : 0), i > 11 ? 268 : 192, 24) })))],
    fin: (c, m) => {
      const t = { taille: 40, style: '700 condensed', police: DIN, max: 420 };
      return [texte(176, 187, sansAccent(`${c.annee} Pokemon FR`).trim(), t), texte(176, 229, sansAccent(`#${c.numero} ${c.nom}`), t), texte(176, 271, sansAccent(c.serie), t),
        texte(752, 272, c.note, { taille: 146, style: '700 condensed', police: DIN, ancre: 'end' }), m && svg('polygon', { points: hexagone(796, 215, 34), fill: '#15171b' }), texte(796, 225, m, { taille: 27, style: '700', police: DIN, ancre: 'middle', couleur: '#fff', max: 50 }),
        texte(828, 306, certificat(c.graine, 7), { taille: 26, style: '700 condensed', police: DIN, ancre: 'end' })];
    },
  },
  PCA: {
    H: 1650, haut: 424, coque: { plastique: 'b-clair' }, etiquette: [84, 74, 832, 262],
    mention: (n) => ({ 10: 'Gem mint', 9.5: 'Neuf', 9: 'Near mint', 8: 'Exc. near mint', 7: 'Excellent' })[n] ?? '',
    fond: (c) => (c.label === 'Black' ? [bloc(84, 74, 832, 262, 'url(#b-nuit)', { rx: 12, stroke: 'url(#b-dore)', 'stroke-width': 4 }), svg('path', { d: Array.from({ length: 7 }, (_, i) => `M84 ${190 + i * 22}q208-44 416-12t416-18`).join(''), fill: 'none', stroke: '#24262b', 'stroke-width': 7 }),
      texte(500, 130, 'PCA', { taille: 54, style: 'italic 900', police: ARIAL, ancre: 'middle', couleur: 'url(#b-dore)', textLength: 140, lengthAdjust: 'spacingAndGlyphs' })]
      : [bloc(84, 74, 832, 262, '#edf1f2', { rx: 12 }), svg('path', { d: Array.from({ length: 7 }, (_, i) => `M84 ${190 + i * 22}q208-44 416-12t416-18`).join(''), fill: 'none', stroke: '#d5dddf', 'stroke-width': 7 }),
      svg('path', { d: 'M84 124V86q0-12 12-12h808q12 0 12 12v38z', fill: '#b4bfc3' }), svg('path', { d: 'M358 74h284l-20 58q-5 14-20 14H398q-15 0-20-14z', fill: '#14171c', stroke: 'url(#b-dore)', 'stroke-width': 5 }),
      texte(500, 126, 'PCA', { taille: 50, style: 'italic 900', police: ARIAL, ancre: 'middle', couleur: '#c6b27a', textLength: 128, lengthAdjust: 'spacingAndGlyphs' })]),
    fin: (c, m) => {
      const noir = c.label === 'Black';
      const t = { taille: 36, style: 'italic 700', police: ARIAL, couleur: noir ? '#f3ead2' : '#1b2433', max: 500 };
      return [!noir && bloc(122, 84, 160, 32, '#e8edef'), texte(202, 109, certificat(c.graine, 8), { taille: 27, style: '700', police: ARIAL, ancre: 'middle', couleur: noir ? '#a8987a' : '#1b2433' }),
        texte(112, 190, `${c.nom} FR`, { ...t, taille: 39, style: '700' }), texte(112, 246, `${c.numeroComplet} ${c.serie}`, t), texte(112, 300, c.annee, t),
        svg('polygon', { points: etoile(768, 214, 92), fill: noir ? 'url(#b-dore)' : 'none', stroke: 'url(#b-dore)', 'stroke-width': 9, 'stroke-linejoin': 'miter' }), texte(768, 230, c.note, noir ? { ...t, taille: 50, style: 'italic 900', couleur: '#0d0e10', ancre: 'middle', max: 92 } : { ...t, taille: 42, ancre: 'middle', max: 74 }), texte(768, 322, noir ? 'Collector' : m, { ...t, taille: 30, style: 'italic 500', ancre: 'middle', max: 240 })];
    },
  },
  CCC: {
    H: 1667, haut: 484, coque: { plastique: 'b-clair', creux: 'url(#b-nuit)', bord: 40 }, etiquette: [100, 104, 800, 246],
    mention: (n) => ({ 10: 'NEUF+', 9.5: 'NEUF+', 9: 'NEUF', 8.5: 'PROCHE DU NEUF', 8: 'EXC. - NM', 7: 'EXCELLENT' })[n] ?? '',
    // Le Gold Label : trois 10 et un 9,5. Le Black Label : quatre 10. Leur sigle et leur texte n'ont qu'une couleur.
    fond: (c) => [bloc(86, 90, 828, 274, 'none', { stroke: '#aeb5bd', 'stroke-width': 3 }), bloc(100, 104, 800, 246, { Gold: 'url(#b-lingot)', Black: '#08090a' }[c.label] ?? '#eff4f5')],
    fin: (c, m) => {
      const encre = c.label === 'Black' ? '#ffffff' : '#15171b';
      const t = { taille: 29, style: '500', police: DIN, max: 380, couleur: encre };
      const trait = { fill: 'none', 'stroke-width': 17, 'stroke-linejoin': 'miter' };
      const petit = { taille: 25, style: '700', police: DIN, couleur: encre };
      return [svg('path', { d: 'M284 104v246M714 104v246', stroke: c.label ? encre : '#8d959c', 'stroke-opacity': c.label ? .55 : 1, 'stroke-width': 2 }),
        svg('path', { d: 'M252 150h-66l-52 66 52 66h66', ...trait, stroke: encre }), svg('path', { d: 'M252 178h-52l-31 38 31 38h52', ...trait, stroke: c.label ? encre : '#2f7fc4', 'stroke-width': 13 }), svg('path', { d: 'M252 202h-38l-12 14 12 14h38', ...trait, stroke: c.label ? encre : '#d8362f', 'stroke-width': 11 }),
        texte(193, 328, 'CCC GRADING', { taille: 27, style: '700', police: DIN, ancre: 'middle', max: 164, couleur: encre }),
        c.sous && ['CENTRAGE', 'COINS', 'CÔTÉS', 'SURFACE'].flatMap((mot, i) => { const [x, y] = [i % 2 ? 516 : 302, i < 2 ? 306 : 338]; return [texte(x, y, mot, petit), texte(x + (i % 2 ? 182 : 186), y, String(c.sous[i]).replace('.', ','), { ...petit, ancre: 'end' })]; }),
        texte(302, 146, sansAccent(c.nom), t), texte(302, 182, sansAccent(`${c.serie} – ${c.numero}`), t), texte(302, 218, `${c.annee ? `${c.annee} – ` : ''}FR`, t), texte(302, 254, certificat(c.graine, 9), t),
        texte(807, 254, c.note, { taille: 112, style: c.label ? '700' : '500', police: DIN, ancre: 'middle', couleur: encre }), texte(807, 292, c.label ? 'PARFAIT' : m, { couleur: encre, taille: 29, style: '500', police: DIN, ancre: 'middle', max: 166 })];
    },
  },
  'Collect Aura': {
    H: 1667, haut: 484, coque: { plastique: 'b-aura', creux: '#2c2d30', arete: '#00000055', bord: 40, fente: false }, etiquette: [84, 78, 832, 286],
    mention: (n) => ({ 10: 'Gem Mint', 9.5: 'Mint+', 9: 'Mint', 8: 'Near Mint', 7: 'Excellent', 6: 'Very Good', 5: 'Good', 4: 'Average', 3: 'Fair', 2: 'Poor', 1: 'Very Poor' })[n] ?? '',
    fond: () => [bloc(70, 64, 860, 314, '#1c1d1f', { stroke: '#54565a', 'stroke-width': 3 }), bloc(84, 78, 832, 286, 'url(#b-ciel)'),
      svg('path', { d: 'M200 78h70L150 364H84v-20zM430 78h110L400 364H310zM700 78h48L640 364h-90zM916 120v150l-70 94h-90z', fill: '#fff', 'fill-opacity': 0.5 }), svg('path', { d: 'M330 78h50L250 364h-60zM610 78h40L520 364h-50z', fill: '#2f86c0', 'fill-opacity': 0.5 }),
      svg('g', {}, ['#f3a0b8', '#f7c873', '#f0e36a', '#e893c4', '#f4a36c', '#8fd3c8'].flatMap((f, i) => [0, 1, 2].map((k) => bloc(330 + ((i * 97 + k * 211) % 540), 96 + ((i * 61 + k * 89) % 240), 24, 13, f, { transform: `rotate(${(i * 47 + k * 70) % 180} ${342 + ((i * 97 + k * 211) % 540)} ${102 + ((i * 61 + k * 89) % 240)})` }))))],
    fin: (c, m) => {
      const ombre = { couleur: '#fff', stroke: '#22303d', 'stroke-width': 8, 'stroke-linejoin': 'round', 'paint-order': 'stroke' };
      const t = { taille: 40, style: '600', police: DIN, max: 520, ...ombre };
      return [texte(116, 138, c.nom, t), texte(116, 186, c.numeroComplet, t), texte(116, 234, c.serie, t), texte(116, 282, `${c.annee} FR`.trim(), t),
        texte(804, 158, c.note, { ...t, taille: 98, ancre: 'middle', ...(c.label && { couleur: '#ffd95a' }) }), texte(804, 200, c.label || m, { ...t, taille: 33, ancre: 'middle', max: 190, ...(c.label && { couleur: '#ffd95a' }) }),
        svg('g', { fill: 'none', stroke: '#22303d', 'stroke-width': 13 }, svg('ellipse', { cx: 800, cy: 268, rx: 40, ry: 19, transform: 'rotate(-18 800 268)' }), svg('path', { d: 'M774 298l28-58 26 58' })),
        svg('g', { fill: 'none', stroke: '#fff', 'stroke-width': 7 }, svg('ellipse', { cx: 800, cy: 268, rx: 40, ry: 19, transform: 'rotate(-18 800 268)' }), svg('path', { d: 'M774 298l28-58 26 58' })),
        texte(804, 340, 'COLLECT AURA', { ...t, taille: 29, ancre: 'middle', max: 200 })];
    },
  },
  AFG: {
    H: 1707, haut: 466, coque: { plastique: 'b-fume', creux: 'url(#b-nuit)', arete: '#eef0f3', bord: 44, fente: false }, etiquette: [130, 139, 740, 203],
    mention: (n) => ({ 10: 'Perfect', 9.5: 'Mint', 9: 'Near Mint +', 7: 'Excellent' })[n] ?? '',
    fond: () => [bloc(91, 98, 818, 288, 'none', { rx: 9, stroke: '#7d858f', 'stroke-width': 4 }), bloc(102, 109, 796, 266, 'url(#b-marine)', { rx: 5 }),
      bloc(130, 139, 740, 203, 'url(#b-tricolore)'),
      svg('svg', { x: 130, y: 139, width: 740, height: 203, viewBox: '130 139 740 203' }, svg('g', { fill: 'none', stroke: '#fff', 'stroke-width': 6, 'stroke-opacity': 0.75 },
        [[232, 214], [150, 352], [338, 356], [776, 208], [868, 350], [664, 366]].flatMap(([x, y], k) => [14, 27, 40, 53, 66].map((r) => svg('ellipse', { cx: x, cy: y, rx: r * 1.15, ry: r, transform: `rotate(${k * 37 - 30} ${x} ${y})`, 'stroke-dasharray': `${r * 5} ${r * 0.7}` }))))),
      bloc(332, 139, 330, 203, '#fdfcfe', { 'fill-opacity': 0.72 }),
      ...[['AUTHENTIC', 162, 230], ['FRENCH', 448, 152], ['GRADING', 657, 180]].map(([mot, x, l]) => texte(x, 133, mot, { taille: 23, style: '900', police: LARGE, couleur: '#fff', textLength: l, lengthAdjust: 'spacingAndGlyphs' })),
      // Le sigle : A sans barre, F, G traversé par une plume.
      svg('path', { d: 'M142 276l34-59h18l24 59h-20l-15-39-22 39zM219 276l8-59h45l-3 15h-27l-1 8h21l-3 13h-21l-3 23zM322 217l-3 15h-31l-5 29h15l2-9h-10l3-13h28l-6 37h-39l9-59z', fill: '#1f2a68' }),
      svg('path', { d: 'M255 303c-2-44 1-92 34-114 13-9 27-6 40-11-1 9 0 12-3 17-5 8-12 8-13 13-11 11-22 16-24 25-15 10-26 28-34 70z', fill: 'url(#b-plume)', stroke: '#fdfcfe', 'stroke-width': 3 }), svg('path', { d: 'M256 298c4-44 16-80 48-104', fill: 'none', stroke: '#fff', 'stroke-opacity': 0.7, 'stroke-width': 2 })],
    fin: (c, m) => {
      const t = { taille: 25, style: '500', police: ARIAL, couleur: '#1c1c20', max: 300 };
      return [texte(346, 176, c.nom, { ...t, taille: 27, style: '700 small-caps', police: LARGE, max: 340 }), texte(346, 211, c.serie, t), texte(346, 238, `FR ${c.annee}`.trim(), t), texte(346, 291, c.numeroComplet, t),
        texte(767, 230, c.note, { taille: 74, style: '400', police: ARIAL, ancre: 'middle', couleur: '#1c1c20' }), texte(767, 273, m, { ...t, taille: 27, style: '700', ancre: 'middle', max: 170 }),
        svg('path', { d: 'M332 305h532', stroke: '#1c1c20', 'stroke-width': 4 }), c.valeur && texte(600, 330, ['Centering', 'Corners', 'Surface', 'Edges'].map((x) => `${x} ${c.note}`).join('  '), { ...t, taille: 22, style: 'italic 700', ancre: 'middle', max: 522 })];
    },
  },
  Autre: {
    H: 1667, haut: 450, coque: { plastique: 'b-clair' }, etiquette: [76, 67, 852, 251],
    mention: () => '',
    fond: () => [bloc(76, 67, 852, 251, '#39424d', { rx: 8 }), bloc(94, 85, 816, 215, '#fbfcfd', { rx: 4 })],
    fin: (c) => {
      const t = { taille: 38, style: '600', max: 560 };
      return [texte(120, 140, `${c.annee} Pokémon`.trim(), t), texte(120, 190, c.nom, { ...t, taille: 46, style: '700' }), texte(120, 238, c.serie, t), texte(120, 280, 'CARTE GRADÉE', { ...t, taille: 27, couleur: '#5b6570' }),
        texte(884, 140, `#${c.numero}`, { ...t, ancre: 'end', max: 200 }), texte(884, 262, c.note, { taille: 120, style: '700', ancre: 'end' })];
    },
  },
};
document.querySelector('#b-givre').parentNode.append(degrade('b-aura', [[0, '#c6c7c9'], [0.5, '#a3a5a8'], [1, '#8d8f93']]));

/** Le boîtier dessiné d'une carte gradée. `c.label` (Gold, Black, Perfect) et `c.sous`, ses quatre sous-notes, ne sont connus que dans le simulateur. `carte` est son image ; `numeroComplet`, son numéro tel qu'il est imprimé. */
export function boitier(c, carte, numeroComplet) {
  const societe = MODELES[c.grader] ? c.grader : 'Autre';
  const m = MODELES[societe];
  const valeur = parseFloat(c.grade) || 0;
  const infos = {
    nom: c.name, serie: c.setName, numero: c.number, numeroComplet, annee: c.releaseDate?.slice(0, 4) ?? '', valeur, label: c.label, sous: c.sous,
    note: c.grade ? (/^(PCA|CCC|Collect Aura|Autre)$/.test(societe) ? c.grade.replace('.', ',') : c.grade) : '?', graine: `${c.itemId ?? ''}/${c.cardId ?? c.id}`,
  };
  const [x, y, l, h] = m.etiquette;
  const el = document.createElement('span');
  el.className = 'boitier';
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = `--forme: ${1000 / m.H}; --haut: ${m.haut / 10}cqw`;
  const logement = document.createElement('span');
  logement.className = 'logement';
  logement.append(carte);
  el.append(svg('svg', { viewBox: `0 0 1000 ${m.H}` }, coque(m.H, m.haut, m.coque), m.fond(infos), svg('g', { class: 'fin' }, m.fin(infos, m.mention(valeur))),
    svg('g', { class: 'gros' }, bloc(x, y, l, h, c.label === 'Gold' || (societe === 'BGS' && valeur >= 9.5) ? '#d2aa6c' : c.label === 'Black' ? '#0a0b0d' : '#f7f9fa'), texte(x + l / 2, y + h / 2 + 78, infos.note, { taille: 220, style: '800', ancre: 'middle', ...(c.label === 'Black' && { couleur: '#fff' }) }))), logement);
  return el;
}
