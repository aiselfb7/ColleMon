// L'examen d'une carte notée : le gradeur l'inspecte à la loupe, montre ses défauts un par un, puis donne ses sous-notes.
// Ce qu'il trouve vient d'examenDe (notes.js), toujours pareil pour une même carte. La scène se dessine dans un repère de 900 sur 1000, mis à l'échelle de l'écran.
import { svg } from './svg.js';
import { CRITERES, eclatDe, endroit, examenDe, hasardDe, lireNote, nomNote, NOMS } from './notes.js';

const CARTE = { x: 268, y: 412, l: 364, h: 501 }; // dans la scène
const L = 1000; // le repère des défauts : la carte fait 1000 de large…
const H = 1376; // … et 1376 de haut
const COIN = 46; // rayon de ses coins
const LOUPE = 118; // rayon du verre, dans la scène
const ZOOM = 3.5;
const REPOS = { x: 742, y: 860 }; // où attend la loupe
const EPAULE = { x: 668, y: 408 };

const nombre = (n) => String(n).replace('.', ',');
const borne = (n, a, b) => Math.max(a, Math.min(b, n));
export const NOMS_CRITERES = { centrage: 'Centrage', coins: 'Coins', bords: 'Bords', surface: 'Surface' };

// --- Les défauts dessinés sur la carte --------------------------------------------

/**
 * Une carte qui blanchit : l'encre saute par minuscules éclats, le papier apparaît. Serrés sur l'arête, ils s'espacent vers l'intérieur.
 * `points` [[x, y, nx, ny]…] : l'arête, et le côté de la carte ; `fond` : jusqu'où ils vont ; 1 000 = la largeur de la carte, donc 16 pour un millimètre.
 */
function blanchir(points, combien, fond, gros, hasard) {
  const tons = [['#fbfaf7', .96], ['#efece5', .74], ['#e2ddd2', .5]].map(([fill, opacite]) => ({ fill, opacite, d: '' }));
  const foyers = Array.from({ length: 2 + Math.floor(hasard() * 3) }, () => .12 + hasard() * .76); // l'usure n'est jamais régulière : elle a ses foyers
  for (let k = 0; k < combien; k++) {
    const u = hasard() < .62 ? foyers[Math.floor(hasard() * foyers.length)] + (hasard() + hasard() - 1) * .2 : hasard();
    if (u <= 0 || u >= 1) continue;
    const i = Math.min(points.length - 2, Math.floor(u * (points.length - 1)));
    const t = u * (points.length - 1) - i;
    const [a, b] = [points[i], points[i + 1]];
    const mi = (n) => a[n] + (b[n] - a[n]) * t;
    const bout = Math.min(1, u * 6, (1 - u) * 6);
    const loin = fond * hasard() ** 2.7 * bout;
    const r = (.7 + gros * hasard() ** 3.2) * (1 - .5 * loin / fond);
    const [x, y] = [mi(0) + mi(2) * loin, mi(1) + mi(3) * loin];
    const [long, biais] = [1 + hasard() * 1.3, Math.atan2(b[1] - a[1], b[0] - a[0]) + (hasard() - .5) * .9]; // un peu étirés le long de l'arête
    tons[loin < fond * .1 ? 0 : Math.floor(hasard() * 3)].d += `M${Array.from({ length: 6 }, (_, n) => { const g = n / 6 * Math.PI * 2; const q = r * (.6 + hasard() * .7); const [p, v] = [Math.cos(g) * q * long, Math.sin(g) * q]; return `${(x + p * Math.cos(biais) - v * Math.sin(biais)).toFixed(1)} ${(y + p * Math.sin(biais) + v * Math.cos(biais)).toFixed(1)}`; }).join('L')}Z`;
  }
  return tons.filter((t) => t.d).map((t) => svg('path', { d: t.d, fill: t.fill, 'fill-opacity': t.opacite }));
}
/** Le mince filet de papier à nu, sur la tranche, coupé par endroits. */
function filet(points, large, hasard) {
  const d = points.slice(1).map((p, i) => (hasard() < .28 ? '' : `M${points[i][0].toFixed(1)} ${points[i][1].toFixed(1)}L${p[0].toFixed(1)} ${p[1].toFixed(1)}`)).join('');
  return svg('path', { d, fill: 'none', stroke: '#f3f0ea', 'stroke-width': large, 'stroke-opacity': .8 });
}
/** Les points le long d'un coin arrondi, avec un bout droit de chaque côté. */
function autourDuCoin(x, y, bout) {
  const [cx, cy, sx, sy] = [x ? L - COIN : COIN, y ? H - COIN : COIN, x ? 1 : -1, y ? 1 : -1];
  const p = [];
  for (let k = 4; k > 0; k--) p.push([cx - sx * bout * k / 4, y ? H : 0, 0, -sy]);
  for (let k = 0; k <= 10; k++) { const a = Math.PI / 2 * k / 10; p.push([cx + sx * Math.sin(a) * COIN, cy + sy * Math.cos(a) * COIN, -sx * Math.sin(a), -sy * Math.cos(a)]); }
  for (let k = 1; k <= 4; k++) p.push([x ? L : 0, cy - sy * bout * k / 4, -sx, 0]);
  return p;
}
function leLongDuBord(x, y, longueur) {
  const n = 16;
  const debout = x === 0 || x === 1;
  return Array.from({ length: n + 1 }, (_, i) => { const d = (i / n - .5) * longueur; return debout ? [x * L, y * H + d, x ? -1 : 1, 0] : [x * L + d, y * H, 0, y ? -1 : 1]; });
}
/** Une rayure : un trait fin, qui pâlit et se coupe. */
function griffe(l, courbe, large, opacite, hasard) {
  const n = 9; const plis = hasard() * 6;
  const p = Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [(u - .5) * l, Math.sin(u * Math.PI) * courbe + Math.sin(u * 7 + plis) * l * .006]; });
  return p.slice(1).map((b, i) => { const a = p[i]; const fin = Math.sin((i + .7) / (n + .4) * Math.PI); return hasard() < .1 ? null : svg('path', { d: `M${a.map((v) => v.toFixed(1)).join(' ')}L${b.map((v) => v.toFixed(1)).join(' ')}`, fill: 'none', stroke: '#fff', 'stroke-width': (large * (.5 + fin * .5)).toFixed(2), 'stroke-linecap': 'round', 'stroke-opacity': (opacite * (.35 + fin * .65)).toFixed(2) }); }).filter(Boolean);
}

/** Un défaut, dessiné à sa place et à sa taille : un coin blanchi ne fait pas un millimètre. */
export function dessinDefaut(d) {
  const hasard = hasardDe(d.graine);
  const [x, y, t] = [d.x * L, d.y * H, d.taille];
  const tourne = { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${d.angle})` };
  const coin = (bout) => autourDuCoin(d.x, d.y, bout);
  const bord = (longueur) => leLongDuBord(d.x, d.y, longueur);
  const g = {
    'micro-point': () => blanchir(coin(10).slice(5, 14), 9, 6 * t, 2.6, hasard),
    'coin-blanchi': () => [filet(coin(26 * t).slice(3, 16), 1.8, hasard), ...blanchir(coin(34 * t), 95, 13 * t, 3.4, hasard)],
    'coin-emousse': () => [filet(coin(52 * t), 3.4, hasard), ...blanchir(coin(74 * t), 260, 30 * t, 4.6, hasard), ...blanchir(coin(20).slice(4, 15), 90, 11 * t, 4.2, hasard)],
    eclat: () => blanchir(bord(40 * t), 16, 5 * t, 3, hasard),
    lisere: () => [filet(bord(150 * t), 1.5, hasard), ...blanchir(bord(230 * t), 110, 7.5 * t, 2.9, hasard)],
    'bord-ecaille': () => [filet(bord(300 * t), 2.6, hasard), ...blanchir(bord(400 * t), 260, 14 * t, 4.4, hasard), ...blanchir(bord(90 * t), 60, 17 * t, 5.4, hasard)],
    ligne: () => [svg('path', { d: `M${x - 260 * t} ${y}H${x + 260 * t}`, fill: 'none', stroke: '#fff', 'stroke-width': 1.1, 'stroke-opacity': .5 }), svg('path', { d: `M${x - 260 * t} ${y + 1.3}H${x + 260 * t}`, fill: 'none', stroke: '#000', 'stroke-width': .8, 'stroke-opacity': .2 })],
    point: () => [svg('circle', { cx: x, cy: y, r: 2.6 * t, fill: '#f7f5f0', 'fill-opacity': .9 }), svg('circle', { cx: x, cy: y, r: 5.2 * t, fill: 'none', stroke: '#000', 'stroke-opacity': .16, 'stroke-width': .9 })],
    'micro-rayures': () => [svg('g', tourne, Array.from({ length: 6 + d.gravite * 4 }, () => svg('g', { transform: `translate(${((hasard() - .5) * 190 * t).toFixed(0)} ${((hasard() - .5) * 110 * t).toFixed(0)}) rotate(${((hasard() - .5) * 26).toFixed(0)})` }, griffe((30 + hasard() * 110) * t, (hasard() - .5) * 8, .9, .3 + hasard() * .3, hasard))))],
    rayure: () => [svg('g', tourne, griffe(250 * t, -9, 1.7, .85, hasard), svg('g', { transform: 'translate(9 7)' }, griffe(120 * t, -5, 1, .4, hasard)))],
    'rayure-profonde': () => { const p = Array.from({ length: 13 }, (_, i) => [(i / 12 - .5) * 330 * t, Math.sin(i / 12 * Math.PI) * -12, 0, i % 2 ? 1 : -1]); return [svg('g', tourne, griffe(360 * t, -12, 2.8, .95, hasard), blanchir(p, 46, 5, 2.4, hasard), svg('g', { transform: 'translate(4 10)' }, griffe(190 * t, -7, 1.1, .45, hasard)))]; },
    // Un pli : la surface casse en ligne brisée, l'encre saute tout du long, et un côté prend l'ombre.
    pli: () => { const p = Array.from({ length: 15 }, (_, i) => [(i / 14 - .5) * 430 * t, (hasard() - .5) * 9, 0, i % 2 ? 1 : -1]); const trace = p.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join('L'); return [svg('g', tourne, svg('path', { d: `M${trace}L${215 * t} 26L${-215 * t} 26Z`, fill: 'url(#x-pli)' }), svg('path', { d: `M${trace}`, fill: 'none', stroke: '#000', 'stroke-width': 2.6, 'stroke-opacity': .25, transform: 'translate(0 1.6)' }), filet(p, 2, hasard), blanchir(p, 120, 5.5, 3, hasard))]; },
  }[d.type]();
  return svg('g', { class: `s-defaut${/^(ligne|point|micro-rayures|rayure)$/.test(d.type) ? ' s-au-jour' : ''}` }, g);
}

/** Les défauts d'une face, posés sur elle. */
export const calque = (defauts) => svg('svg', { class: 's-calque', viewBox: `0 0 ${L} ${H}`, 'aria-hidden': 'true' },
  svg('defs', {}, svg('linearGradient', { id: 'x-pli', x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: 0, 'stop-color': '#000', 'stop-opacity': .2 }), svg('stop', { offset: 1, 'stop-color': '#000', 'stop-opacity': 0 }))), defauts.map(dessinDefaut));

/** De combien décaler l'image pour que le cadre ait vraiment ce centrage. */
const decale = ([g, h]) => `${((g - 50) / 50 * 4.2).toFixed(2)}% ${((h - 50) / 50 * 3.1).toFixed(2)}%`;

// --- Le gradeur ---------------------------------------------------------------------

/** Un gradeur par société : personne de réel, juste une tête à chacun. */
const GENS = {
  PSA: { peau: ['#e9b894', '#c98f6a'], poil: ['#c9ccd1', '#9a9fa7'], coiffe: 'degarni', barbe: 'moustache', habit: ['#2c4a8f', '#1c3068'], chemise: '#f0f2f6', badge: '#d3202f' },
  PCA: { peau: ['#f1c9a8', '#d39c78'], poil: ['#6d3b23', '#432012'], coiffe: 'chignon', habit: ['#24262c', '#131418'], chemise: '#d8c38c', badge: '#c6a95a' },
  CCC: { peau: ['#b97f56', '#8d5b38'], poil: ['#221a17', '#0f0b0a'], coiffe: 'court', barbe: 'barbe', habit: ['#3a3f46', '#23272d'], chemise: '#e8ebee', badge: '#2f7fc4' },
  'Collect Aura': { peau: ['#8d5a3b', '#663e27'], poil: ['#33211c', '#1a0f0c'], coiffe: 'boucles', habit: ['#3c8fc0', '#24678f'], chemise: '#f6e7c8', badge: '#f3a0b8' },
};

function decor(p) {
  const etageres = [150, 268].flatMap((y, k) => [svg('rect', { x: -500, y: y + 74, width: 1900, height: 9, fill: '#2b2520' }), ...Array.from({ length: 30 }, (_, i) => svg('rect', { x: -490 + i * 64 + (k ? 20 : 0), y: y + (i * 37 + k * 11) % 9, width: 44, height: 74 - (i * 37 + k * 11) % 9, rx: 3, fill: ['#39424e', '#4a4038', '#33404a', '#443a48'][(i * 7 + k) % 4] })),
    ...Array.from({ length: 30 }, (_, i) => svg('rect', { x: -485 + i * 64 + (k ? 20 : 0), y: y + 6 + (i * 37 + k * 11) % 9, width: 34, height: 11, fill: ['#b4483f', '#cfc9b8', '#3f79a8', '#b89a55'][(i * 5 + k) % 4], 'fill-opacity': .55 }))]);
  return svg('svg', { class: 's-decor', viewBox: '0 0 900 1000', 'aria-hidden': 'true' },
    svg('defs', {},
      svg('radialGradient', { id: 'x-lampe', cx: .5, cy: .5, r: .5 }, svg('stop', { offset: 0, 'stop-color': '#ffe9bd', 'stop-opacity': .62 }), svg('stop', { offset: .55, 'stop-color': '#ffcf86', 'stop-opacity': .17 }), svg('stop', { offset: 1, 'stop-color': '#ffcf86', 'stop-opacity': 0 })),
      svg('linearGradient', { id: 'x-table', x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: 0, 'stop-color': '#6a4a32' }), svg('stop', { offset: 1, 'stop-color': '#2e1f15' })),
      svg('linearGradient', { id: 'x-tapis', x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: 0, 'stop-color': '#3c4a50' }), svg('stop', { offset: 1, 'stop-color': '#232c31' })),
      svg('linearGradient', { id: 'x-peau', x1: .3, y1: 0, x2: .7, y2: 1 }, svg('stop', { offset: 0, 'stop-color': p.peau[0] }), svg('stop', { offset: 1, 'stop-color': p.peau[1] })),
      svg('linearGradient', { id: 'x-poil', x1: .2, y1: 0, x2: .8, y2: 1 }, svg('stop', { offset: 0, 'stop-color': p.poil[0] }), svg('stop', { offset: 1, 'stop-color': p.poil[1] })),
      svg('linearGradient', { id: 'x-habit', x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: 0, 'stop-color': p.habit[0] }), svg('stop', { offset: 1, 'stop-color': p.habit[1] }))),
    svg('rect', { x: -500, y: -600, width: 1900, height: 1900, fill: '#1a1613' }), etageres, svg('rect', { x: -500, y: -600, width: 1900, height: 1250, fill: '#120e0c', 'fill-opacity': .5 }),
    svg('ellipse', { cx: 450, cy: 250, rx: 620, ry: 520, fill: 'url(#x-lampe)' }));
}

const CHEVEUX = {
  degarni: { devant: 'M352 176c-8 26-7 52-2 70 8-4 11-18 12-34 1-20 8-34 16-44-12-6-22-2-26 8zM548 176c8 26 7 52 2 70-8-4-11-18-12-34-1-20-8-34-16-44 12-6 22-2 26 8z' },
  chignon: { derriere: 'M450 20c30 0 48 20 46 44-2 20-18 32-46 32s-44-12-46-32c-2-24 16-44 46-44zM342 190c-6-84 46-122 108-122s114 38 108 122c-1 24-4 46-10 62H352c-6-16-9-38-10-62z', devant: 'M350 196c0-66 40-100 100-100s100 34 100 100c-14-34-34-54-58-62-24 18-70 24-104 12-18 10-32 28-38 50z' },
  court: { devant: 'M348 186c-10-74 42-112 104-112s112 36 100 112c-6-20-14-38-26-48-22 8-48 6-74 4s-54-2-78 0c-14 10-22 26-26 44z' },
  boucles: { derriere: 'M450 44c46-14 92 6 110 42 34 20 42 66 24 100 10 40-10 78-44 88H360c-34-10-54-48-44-88-18-34-10-80 24-100 18-36 64-56 110-42z', devant: 'M350 200c-12-24-6-46 8-58 2-24 26-40 48-36 18-16 48-18 66-4 24-8 50 4 58 28 20 10 28 40 18 70-6-18-16-32-28-38-14 8-34 6-46-4-14 10-36 10-48 0-14 10-34 12-46 4-14 8-24 20-30 38z' },
};

/** Le buste, face à nous. Rend aussi ce qui bouge : tête, pupilles, paupières, sourcils et bouche. */
function buste(p) {
  const pupilles = [410, 490].map((x) => svg('g', {}, svg('circle', { cx: x, cy: 222, r: 9.5, fill: '#2b1c14' }), svg('circle', { cx: x + 3, cy: 218, r: 3, fill: '#fff' })));
  const paupieres = [410, 490].map((x) => svg('path', { d: `M${x - 23} 222a23 18 0 0 1 46 0a23 6 0 0 0-46 0z`, fill: p.peau[1] }));
  const sourcils = [svg('path', { d: 'M384 190q24-14 48-3', fill: 'none', stroke: 'url(#x-poil)', 'stroke-width': 10, 'stroke-linecap': 'round' }), svg('path', { d: 'M516 190q-24-14-48-3', fill: 'none', stroke: 'url(#x-poil)', 'stroke-width': 10, 'stroke-linecap': 'round' })];
  const bouche = svg('path', { d: 'M424 300q26 8 52 0', fill: 'none', stroke: '#7a3b2c', 'stroke-width': 6, 'stroke-linecap': 'round' });
  const c = CHEVEUX[p.coiffe];
  const tete = svg('g', { class: 's-tete-gradeur' },
    c.derriere && svg('path', { d: c.derriere, fill: 'url(#x-poil)' }),
    svg('path', { d: 'M344 216c-16-4-22 12-18 30 3 16 14 26 26 22zM556 216c16-4 22 12 18 30-3 16-14 26-26 22z', fill: p.peau[1] }),
    svg('path', { d: 'M450 84c64 0 102 42 102 108 0 40-6 78-24 106-18 30-46 50-78 50s-60-20-78-50c-18-28-24-66-24-106 0-66 38-108 102-108z', fill: 'url(#x-peau)' }),
    p.barbe === 'barbe' && svg('path', { d: 'M350 236c4 28 8 50 22 72 18 30 46 48 78 48s60-18 78-48c14-22 18-44 22-72-10 20-18 34-32 40-22-10-46-14-68-14s-46 4-68 14c-14-6-22-20-32-40z', fill: 'url(#x-poil)' }),
    svg('path', { d: 'M450 214c-4 18-14 34-12 44 2 8 22 8 26 0', fill: 'none', stroke: p.peau[1], 'stroke-width': 7, 'stroke-linecap': 'round' }),
    [410, 490].map((x) => svg('ellipse', { cx: x, cy: 222, rx: 22, ry: 15, fill: '#fbf7f0' })), pupilles, paupieres, sourcils,
    p.barbe === 'moustache' && svg('path', { d: 'M450 270c-14-8-40-4-56 20 18 6 40 6 56-6 16 12 38 12 56 6-16-24-42-28-56-20z', fill: 'url(#x-poil)' }), bouche,
    c.devant && svg('path', { d: c.devant, fill: 'url(#x-poil)' }),
    // Le serre-tête à loupe des gradeurs, relevé sur le front.
    svg('path', { d: 'M346 172q104-56 208 0l-2 26q-102-52-204 0z', fill: '#22262c' }), svg('path', { d: 'M382 120q68-26 136 0l10 46q-78-34-156 0z', fill: '#9ec4d6', 'fill-opacity': .5, stroke: '#2d333b', 'stroke-width': 7, 'stroke-linejoin': 'round' }), svg('path', { d: 'M396 128q26-10 48-12l-14 32q-20 2-42 10z', fill: '#fff', 'fill-opacity': .4 }));
  const dessin = svg('svg', { class: 's-buste', viewBox: '0 0 900 1000', 'aria-hidden': 'true' },
    svg('path', { d: 'M404 310h92v64q-46 40-92 0z', fill: p.peau[1] }),
    svg('path', { d: 'M196 700c-6-150 6-248 60-286 40-26 96-40 148-56 26 30 66 30 92 0 52 16 108 30 148 56 54 38 66 136 60 286z', fill: 'url(#x-habit)' }),
    svg('path', { d: 'M404 356c26 32 66 32 92 0l26 12-72 98-72-98z', fill: p.chemise }), svg('path', { d: 'M378 368l72 98 72-98 24 8-78 150h-36l-78-150z', fill: p.habit[1] }),
    svg('circle', { cx: 566, cy: 470, r: 17, fill: p.badge }), svg('circle', { cx: 566, cy: 470, r: 9, fill: '#fff', 'fill-opacity': .75 }), tete);
  return { dessin, tete, pupilles, paupieres, sourcils, bouche };
}

/** La table, avec son tapis quadrillé. */
const table = () => svg('svg', { class: 's-table', viewBox: '0 0 900 1000', 'aria-hidden': 'true' },
  svg('path', { d: 'M-500 640H1400V1700H-500z', fill: 'url(#x-table)' }), svg('path', { d: 'M-500 640H1400v9H-500z', fill: '#c08a58', 'fill-opacity': .5 }),
  svg('path', { d: 'M92 676H808L930 1100H-30z', fill: 'url(#x-tapis)', stroke: '#5c7078', 'stroke-width': 4 }),
  svg('g', { stroke: '#8fb0ba', 'stroke-opacity': .2, 'stroke-width': 2 }, Array.from({ length: 11 }, (_, i) => svg('path', { d: `M${140 + i * 62} 676L${42 + i * 81} 1100` })), [712, 756, 810, 874, 950, 1040].map((y) => svg('path', { d: `M${92 - (y - 676) * .288} ${y}H${808 + (y - 676) * .288}` }))),
  svg('ellipse', { cx: 450, cy: 924, rx: 236, ry: 26, fill: '#000', 'fill-opacity': .42 }));

const GANT = { fill: '#f3f4f6', stroke: '#b9bfc8', 'stroke-width': 3, 'stroke-linejoin': 'round' };

/** Son bras gauche tient la carte : la paume passe derrière, le pouce devant. */
const mainDerriere = () => svg('svg', { class: 's-main-tenue', viewBox: '0 0 900 1000', 'aria-hidden': 'true' },
  svg('path', { d: 'M232 408C150 470 122 596 176 704', fill: 'none', stroke: 'url(#x-habit)', 'stroke-width': 86, 'stroke-linecap': 'round' }), svg('path', { d: 'M150 690l64-22 18 44-62 26z', fill: '#e4e7ec' }),
  svg('path', { d: 'M160 712c14-34 58-52 100-46 18-6 44-2 52 6v112c-16 12-46 12-60 4-46 4-84-24-92-76z', ...GANT }), svg('path', { d: 'M196 690q20 20 18 48M226 676q22 26 18 60', fill: 'none', stroke: '#b9bfc8', 'stroke-width': 3, 'stroke-linecap': 'round' }));
const pouce = () => svg('svg', { class: 's-pouce', viewBox: '0 0 900 1000', 'aria-hidden': 'true' }, svg('path', { d: 'M206 706c20-20 48-26 74-18 20 4 38 14 42 26 4 14-8 22-22 20-26-2-52 6-70 24-18 0-30-26-24-52z', ...GANT }), svg('path', { d: 'M298 706q10 6 6 18', fill: 'none', stroke: '#b9bfc8', 'stroke-width': 3 }));

// --- Ce qu'il dit --------------------------------------------------------------------

const PHRASES = {
  'micro-point': ['Un minuscule point blanc {ou}. Il faut vraiment le chercher.', 'Là, {ou} : un micro-point blanc.'],
  'coin-blanchi': ['Le coin {ou} a blanchi.', 'Regarde le coin {ou} : le blanc du carton ressort.'],
  'coin-emousse': ['Aïe. Le coin {ou} est tout émoussé.', 'Le coin {ou} a pris un choc.'],
  eclat: ['Un petit éclat sur le bord, {ou}.', 'Le bord a un minuscule éclat, {ou}.'],
  lisere: ['Le bord a blanchi, {ou}.', 'Tu vois ce liseré blanc, {ou} ?'],
  'bord-ecaille': ['Le bord est écaillé, {ou}.', 'Là, {ou}, le bord s’est abîmé.'],
  ligne: ['Une ligne d’impression, {ou}. Elle vient de l’usine.', 'Une fine ligne d’impression, {ou}.'],
  'micro-rayures': ['En penchant la carte, on voit des micro-rayures {ou}.', 'Quelques micro-rayures, {ou}.'],
  point: ['Un point d’impression, {ou}.', 'Un petit raté d’impression, {ou}.'],
  rayure: ['Une rayure, {ou}.', 'Celle-ci se voit : une rayure, {ou}.'],
  'rayure-profonde': ['Une rayure profonde, {ou}. Ça coûte cher.', 'Oh là. Une vraie rayure, {ou}.'],
  pli: ['Un pli, {ou}. C’est ce qui fait le plus mal.', 'La carte a été pliée, {ou}.'],
};
const NETS = { coins: ['Les quatre coins sont nets.', 'Rien sur les coins.'], bords: ['Les bords sont impeccables.', 'Aucun blanc sur les bords.'], surface: ['Pas une rayure sur la surface.', 'La surface est propre.'] };
function surLeCentrage([g, haut], hasard) {
  const [a, b] = [g, haut].map((n) => Math.max(n, 100 - n));
  const pire = a >= b ? `${a}/${100 - a} de gauche à droite` : `${b}/${100 - b} de haut en bas`;
  const n = Math.max(a, b);
  return n <= 54 ? `Centrage quasi parfait, ${pire}.` : n <= 57 ? `Bien centrée : ${pire}.` : n <= 62 ? `Un peu décentrée : ${pire}.` : n <= 67 ? `Décentrée, ça se voit : ${pire}.` : `Très décentrée : ${pire}.${hasard() < .5 ? ' Dommage.' : ''}`;
}
/** Son mot de la fin, selon la note. */
export function verdictDe(grade) {
  const { valeur, label } = lireNote(grade);
  if (label === 'Gold') return 'Trois 10 et un 9,5. À un cheveu de la perfection : ce sera le Gold Label.';
  if (label) return 'Quatre fois 10. Je n’en vois presque jamais passer.';
  return valeur === 10 ? 'Une carte superbe. Rien à redire.' : valeur >= 9 ? 'Très belle carte. Il ne manquait pas grand-chose.' : valeur >= 8 ? 'Une belle carte, avec quelques petits défauts.' : valeur >= 6 ? 'Elle a vécu, ça se voit.' : 'Elle a beaucoup vécu. Mais elle a du charme.';
}

/** `h`, `image`, `animer` et `calme` viennent du simulateur. */
export function creerExamen({ h, image, animer, calme }) {
  /**
   * Ouvre l'examen de `c` ({ id, name, kind, grade, copie }). `secret` : la note n'est pas encore connue, elle tombe à la fin.
   * Rend une promesse, tenue quand la fenêtre se ferme : true si la note a été vue.
   */
  return function examiner(c, { secret = false } = {}) {
    const { sous, centre, defauts } = examenDe(c);
    const { societe } = lireNote(c.grade);
    const montrerNotes = societe !== 'PSA'; // PSA ne publie pas ses sous-notes
    const hasard = hasardDe(`${c.id}${c.grade}mots`);
    const un = (liste) => liste[Math.floor(hasard() * liste.length)];
    const gens = GENS[societe];

    // La carte et ses deux faces, une fois en vrai et une fois dans la loupe.
    const face = (cote, taille) => h('span', { class: `s-cote s-${cote}` }, cote === 'recto' ? h('span', { class: 's-image', style: `translate: ${decale(centre)}` }, image(c, taille)) : h('span', { class: 's-dos' }), calque(defauts.filter((d) => d.face === cote)));
    const cadre = h('span', { class: 's-gabarit', 'aria-hidden': 'true' });
    const reperes = h('span', { class: 's-reperes' });
    const corps = h('span', { class: 's-inspectee' }, face('recto', 'zoom'), face('verso'));
    const carte = h('span', { class: 's-porte', style: `left:${CARTE.x}px;top:${CARTE.y}px;width:${CARTE.l}px;height:${CARTE.h}px` }, corps, cadre, reperes);
    const dedans = h('span', { class: 's-agrandie', style: `width:${CARTE.l * ZOOM}px;height:${CARTE.h * ZOOM}px` }, face('recto', 'zoom'), face('verso'));
    const verre = h('span', { class: 's-verre-loupe', style: `width:${LOUPE * 2}px;height:${LOUPE * 2}px` }, dedans);

    const bras = svg('path', { fill: 'none', stroke: 'url(#x-habit)', 'stroke-width': 84, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    const reflet = svg('path', { fill: 'none', stroke: '#fff', 'stroke-opacity': .09, 'stroke-width': 26, 'stroke-linecap': 'round', transform: 'translate(-14 -6)' });
    const poignet = svg('path', { fill: 'none', stroke: '#e4e7ec', 'stroke-width': 66, 'stroke-linecap': 'butt' });
    const outil = svg('g', {}, svg('path', { d: `M${LOUPE * .72} ${LOUPE * .72}l62 62`, stroke: '#14161a', 'stroke-width': 30, 'stroke-linecap': 'round' }), svg('path', { d: `M${LOUPE * .72} ${LOUPE * .72}l62 62`, stroke: '#3b414a', 'stroke-width': 14, 'stroke-linecap': 'round' }),
      svg('path', { d: 'M104 118c-14 4-18 22-8 32l44 52c20 16 52 8 62-14l14-44c4-20-10-34-28-34l-36-6c-14-4-34 6-48 14z', ...GANT }), svg('path', { d: 'M112 132q22 2 34 18M124 118q24 2 36 18M142 108q22 4 30 18', fill: 'none', stroke: '#b9bfc8', 'stroke-width': 3, 'stroke-linecap': 'round' }));
    const devant = svg('svg', { class: 's-bras', viewBox: '0 0 900 1000', 'aria-hidden': 'true' }, bras, reflet, poignet, outil);
    const cercle = h('span', { class: 's-cercle', style: `width:${LOUPE * 2}px;height:${LOUPE * 2}px` }, verre);
    const perso = buste(gens);
    const scene = h('div', { class: 's-plateau', 'aria-hidden': 'true' }, decor(gens), perso.dessin, table(), mainDerriere(), carte, pouce(), h('span', { class: 's-eclairage' }), devant, cercle);
    const vue = h('div', { class: 's-atelier' }, scene);

    // Les textes.
    const dit = h('p', { class: 's-parole', role: 'status' });
    const cases = Object.fromEntries(CRITERES.map((k) => [k, h('li', {}, h('span', {}, NOMS_CRITERES[k]), h('b', { class: 'nombre' }, '–'))]));
    const notes = h('ul', { class: 's-sous-notes', 'data-mots': !montrerNotes }, CRITERES.map((k) => cases[k]));
    const suite = h('div', { class: 's-suite' });
    const passer = h('button', { type: 'button', class: 'lien', onclick: () => { saute = true; reveiller(); } }, 'Passer');
    const fermer = h('button', { type: 'button', class: 's-fermer', 'aria-label': 'Fermer', onclick: () => fenetre.close() }, '×');
    const panneau = h('div', { class: 's-compte-rendu' }, dit, notes, suite);
    const fenetre = h('dialog', { class: 's-examen', tabindex: -1, 'aria-label': `L’examen de ${c.name}` }, h('div', { class: 's-entete' }, h('strong', {}, `Dans l’atelier de ${societe}`), passer, fermer), vue, panneau);

    // --- Le mouvement -----------------------------------------------------------
    let saute = calme(); // tout de suite au résultat
    let vivant = true;
    let reveil = null;
    let fini = false;
    let cote = 'verso'; // au début, il la regarde : nous en voyons le dos
    const reveiller = () => { const r = reveil; reveil = null; r?.(); };
    /** Attend, ou moins si on touche l'écran. */
    const attendre = (ms) => (saute || !vivant ? Promise.resolve() : new Promise((r) => { const t = setTimeout(reveiller, ms); reveil = () => { clearTimeout(t); reveil = null; r(); }; }));
    const loupe = { ...REPOS, vx: 0, vy: 0, but: { ...REPOS }, taille: 0, grande: 0 };
    let humeur = 0; // de -1, navré, à 1, ravi
    let mine = 0;
    let clin = 1800;

    function poser(x, y) {
      cercle.style.transform = `translate(${x - LOUPE}px, ${y - LOUPE}px) scale(${.6 + loupe.taille * .4})`;
      dedans.style.transform = `translate(${LOUPE - (x - CARTE.x) * ZOOM}px, ${LOUPE - (y - CARTE.y) * ZOOM}px)`;
      const e = .6 + loupe.taille * .4;
      outil.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${e.toFixed(3)})`);
      const main = { x: x + 158 * e, y: y + 160 * e };
      // Le coude s'écarte vers l'extérieur : la longueur du bras reste à peu près la même.
      const d = Math.hypot(main.x - EPAULE.x, main.y - EPAULE.y);
      const pli = Math.sqrt(Math.max(0, 300 ** 2 - (d / 2) ** 2));
      const [mx, my] = [(main.x + EPAULE.x) / 2, (main.y + EPAULE.y) / 2];
      const coude = { x: mx + (main.y - EPAULE.y) / (d || 1) * pli, y: my - (main.x - EPAULE.x) / (d || 1) * pli };
      if (coude.x < Math.max(main.x, EPAULE.x)) coude.x = Math.max(main.x, EPAULE.x) + 40;
      for (const trace of [bras, reflet]) trace.setAttribute('d', `M${EPAULE.x} ${EPAULE.y}Q${coude.x.toFixed(1)} ${coude.y.toFixed(1)} ${main.x.toFixed(1)} ${main.y.toFixed(1)}`);
      const [ux, uy] = [coude.x - main.x, coude.y - main.y];
      const n = Math.hypot(ux, uy) || 1;
      poignet.setAttribute('d', `M${main.x + ux / n * 22} ${main.y + uy / n * 22}L${main.x + ux / n * 50} ${main.y + uy / n * 50}`);
    }
    /** Ses yeux suivent la loupe, sa tête aussi, un peu. */
    function regarder(x, y, t) {
      const [dx, dy] = [borne((x - 450) / 260, -1, 1), borne((y - 222) / 560, -.4, 1)];
      perso.pupilles.forEach((p) => p.setAttribute('transform', `translate(${(dx * 10).toFixed(1)} ${(dy * 7).toFixed(1)})`));
      const souffle = calme() ? 0 : Math.sin(t / 900) * 2.4;
      perso.tete.setAttribute('transform', `translate(${(dx * 11).toFixed(1)} ${(6 + dy * 9 + souffle).toFixed(1)}) rotate(${(dx * 3.4).toFixed(2)} 450 340)`);
      const ferme = calme() ? 0 : t > clin && t < clin + 130 ? 1 : 0;
      if (t > clin + 130) clin = t + 1800 + Math.random() * 2600;
      const baisse = .2 + dy * .35;
      perso.paupieres.forEach((p, i) => { const cx = i ? 490 : 410; const bas = 207 + (ferme ? 30 : baisse * 16); p.setAttribute('d', `M${cx - 24} 224C${cx - 22} 198 ${cx + 22} 198 ${cx + 24} 224Q${cx} ${2 * bas - 216} ${cx - 24} 224z`); });
      mine += (humeur - mine) * .08;
      const [m, triste] = [mine, Math.max(0, -mine)];
      perso.bouche.setAttribute('d', `M${424 - Math.max(0, m) * 5} ${300 + triste * 5}q${26 + Math.max(0, m) * 5} ${6 + m * 17} ${52 + Math.max(0, m) * 10} 0`);
      perso.sourcils[0].setAttribute('transform', `translate(0 ${(-m * 8).toFixed(1)}) rotate(${(-triste * 9).toFixed(1)} 408 186)`);
      perso.sourcils[1].setAttribute('transform', `translate(0 ${(-m * 8).toFixed(1)}) rotate(${(triste * 9).toFixed(1)} 492 186)`);
    }
    let avant = 0;
    function battre(t) {
      if (!vivant) return;
      const dt = Math.min(.034, (t - avant) / 1000 || .016);
      avant = t;
      // Un ressort un peu mou : la main arrive, se pose, ne dépasse presque pas.
      for (let k = 0; k < 2; k++) for (const a of ['x', 'y']) { const v = `v${a}`; loupe[v] += ((loupe.but[a] - loupe[a]) * 74 - loupe[v] * 15.6) * dt / 2; loupe[a] += loupe[v] * dt / 2; }
      loupe.taille += (loupe.grande - loupe.taille) * Math.min(1, dt * 7);
      poser(loupe.x, loupe.y);
      regarder(...(scene.dataset.regard === 'nous' ? [450, 260] : scene.dataset.regard === 'carte' ? [450 + Math.sin(t / 420) * 120, 620 + Math.cos(t / 610) * 90] : [loupe.x, loupe.y]), t);
      requestAnimationFrame(battre);
    }
    const surCarte = (x, y) => ({ x: CARTE.x + x * CARTE.l, y: CARTE.y + y * CARTE.h });
    const viser = (x, y) => { loupe.but = surCarte(x, y); loupe.grande = 1; if (saute) Object.assign(loupe, loupe.but, { vx: 0, vy: 0, taille: 1 }); };
    const ranger = () => { loupe.but = { ...REPOS }; loupe.grande = 0; if (saute) Object.assign(loupe, REPOS, { vx: 0, vy: 0, taille: 0 }); };
    /** Retourne la carte ; la loupe change de face en même temps. */
    async function tourner(vers) {
      if (cote === vers) return;
      cote = vers;
      const change = () => { corps.dataset.cote = vers; dedans.dataset.cote = vers; };
      if (saute || calme()) { change(); return; }
      await animer(corps, [{ transform: 'none' }, { transform: 'rotateY(90deg) scale(.97)' }], { duration: 190, easing: 'ease-in' });
      change();
      await animer(corps, [{ transform: 'rotateY(-90deg) scale(.97)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.3,1)' });
    }
    const parler = (texte) => { dit.textContent = `«\u00a0${texte.replace(/ (?=[:;!?])/g, '\u00a0')}\u00a0»`; if (!saute) animer(dit, [{ opacity: 0, transform: 'translateY(.35rem)' }, { opacity: 1, transform: 'none' }], { duration: 200 }); };
    /** Une sous-note tombe. PSA n'en publie pas : on dit seulement ce qu'il a vu. */
    function noter(k) {
      const li = cases[k];
      if (li.classList.contains('s-faite')) return;
      const n = sous[CRITERES.indexOf(k)];
      const combien = defauts.filter((d) => d.critere === k).length;
      li.querySelector('b').textContent = montrerNotes ? nombre(n) : k === 'centrage' ? `${Math.max(...centre.map((x) => Math.max(x, 100 - x)))}/${100 - Math.max(...centre.map((x) => Math.max(x, 100 - x)))}` : combien ? `${combien} défaut${combien > 1 ? 's' : ''}` : 'Net';
      li.classList.add('s-faite');
      li.dataset.eclat = n === 10 ? 3 : n >= 9 ? 2 : n >= 8 ? 1 : 0;
      if (!saute) animer(li.querySelector('b'), [{ transform: 'scale(1.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,1.4,.4,1)' });
    }
    function mesurer(oui) {
      cadre.classList.toggle('s-visible', oui);
      const [g, haut] = centre;
      if (oui && !cadre.childElementCount) cadre.append(...[['gauche', g], ['droite', 100 - g], ['haut', haut], ['bas', 100 - haut]].map(([ou, n]) => h('i', { class: `s-${ou}`, style: `--large:${(4.2 + (n - 50) / 50 * 4.2).toFixed(2)}%;--long:${(3.1 + (n - 50) / 50 * 3.1).toFixed(2)}%` }, h('b', { class: 'nombre' }, String(n)))));
    }

    // --- Le déroulé ----------------------------------------------------------------
    const ordre = ['recto', 'verso'].flatMap((f) => ['coins', 'bords', 'surface'].flatMap((k) => defauts.filter((d) => d.face === f && d.critere === k)));
    async function visite() {
      scene.dataset.regard = 'carte';
      if (!saute) { parler(un(['Voyons ça de plus près.', 'Alors, qu’est-ce qu’on a là…', 'Je la sors de sa pochette. Voyons.'])); animer(corps, [{ transform: 'none' }, { transform: 'rotate(-2deg) translateY(-6px)' }, { transform: 'rotateY(16deg) translateY(-10px)' }, { transform: 'rotateY(-14deg) translateY(-6px)' }, { transform: 'none' }], { duration: 1900, easing: 'ease-in-out' }); }
      await attendre(2000);
      await tourner('recto');
      scene.dataset.regard = 'carte';
      mesurer(true);
      parler(surLeCentrage(centre, hasard));
      await attendre(700);
      noter('centrage');
      humeur = sous[0] === 10 ? .5 : sous[0] < 9 ? -.4 : 0;
      await attendre(2000);
      mesurer(false);
      scene.dataset.regard = 'loupe';
      // Ce qui est net, vite : la loupe fait le tour.
      for (const k of ['coins', 'bords', 'surface']) {
        if (defauts.some((d) => d.critere === k) || saute || !vivant) continue;
        humeur = .55;
        parler(un(NETS[k]));
        for (const [x, y] of k === 'surface' ? [[.3, .28], [.68, .5], [.34, .74]] : [[0, 0], [1, 0], [1, 1], [0, 1]]) { viser(x, y); await attendre(k === 'surface' ? 520 : 430); }
        noter(k);
        await attendre(350);
      }
      for (const [i, d] of ordre.entries()) {
        if (saute || !vivant) break;
        if (d.face !== cote) { ranger(); parler('Voyons le dos.'); await attendre(450); await tourner(d.face); }
        viser(d.x, d.y);
        humeur = -.25 * d.gravite;
        await attendre(480);
        parler(un(PHRASES[d.type]).replace('{ou}', endroit(d)));
        await attendre(2300);
        if (!ordre.slice(i + 1).some((x) => x.critere === d.critere)) noter(d.critere);
      }
      if (!defauts.length && !saute && vivant) { ranger(); parler('Et le dos ?'); await attendre(450); await tourner('verso'); for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { viser(x, y); await attendre(400); } parler('Rien. Absolument rien.'); humeur = 1; await attendre(1100); }
      if (vivant) conclure();
    }

    /** Le bilan : la note, et la liste des défauts, qu'on peut revoir un par un. */
    async function conclure() {
      if (fini) return;
      fini = true;
      reveiller();
      mesurer(false);
      ranger();
      passer.remove();
      if (saute) { corps.dataset.cote = dedans.dataset.cote = cote = 'recto'; } else await tourner('recto');
      CRITERES.forEach(noter);
      saute = calme();
      scene.dataset.regard = 'nous';
      const eclat = eclatDe(c.grade);
      humeur = eclat >= 3 ? 1 : eclat === 2 ? .7 : eclat ? .25 : -.5;
      parler(verdictDe(c.grade));
      const plaque = h('strong', { class: 's-note-psa', 'data-eclat': eclat, 'data-label': lireNote(c.grade).label }, nomNote(c.grade));
      const pastilles = new Map();
      const choisir = async (d) => {
        for (const [x, b] of pastilles) b.setAttribute('aria-pressed', String(x === d));
        mesurer(d === 'centrage');
        if (d === 'centrage') { ranger(); await tourner('recto'); scene.dataset.regard = 'carte'; parler(surLeCentrage(centre, () => 1)); return; }
        scene.dataset.regard = 'loupe';
        if (d.face !== cote) { ranger(); await tourner(d.face); }
        if (!vivant) return;
        viser(d.x, d.y);
        if (calme()) poser(loupe.x, loupe.y);
        parler(PHRASES[d.type][0].replace('{ou}', endroit(d)));
      };
      const ligne = (d, nom, detail) => { const b = h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => choisir(d) }, h('b', {}, nom), h('span', {}, detail)); pastilles.set(d, b); return h('li', {}, b); };
      const liste = h('ul', { class: 's-liste-defauts' }, ligne('centrage', 'Centrage', `${centre[0]}/${100 - centre[0]} et ${centre[1]}/${100 - centre[1]}`), ordre.map((d) => ligne(d, NOMS[d.type], `${d.face === 'recto' ? 'Devant' : 'Au dos'}, ${endroit(d)}`)));
      const ok = h('button', { type: 'button', class: 'bouton fort', onclick: () => fenetre.close() }, secret ? 'Récupérer ma carte' : 'Fermer');
      suite.replaceChildren(plaque, h('p', { class: 's-serie' }, defauts.length ? 'Touche un défaut pour le revoir à la loupe.' : 'Aucun défaut trouvé, devant comme au dos.'), liste, ok);
      fenetre.classList.add('s-rendu');
      if (!calme()) animer(plaque, eclat >= 3 ? [{ transform: 'scale(2.4) rotate(-7deg)', opacity: 0 }, { transform: 'scale(.92)', opacity: 1, offset: .55 }, { transform: 'none' }] : [{ transform: 'translateY(.7rem)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: eclat >= 3 ? 520 : 320 });
      ok.focus({ preventScroll: true });
    }

    return new Promise((rendre) => {
      const mesure = new ResizeObserver(() => { const { width: l, height: v } = vue.getBoundingClientRect(); const k = Math.min(l / 640, v / 1012); scene.style.transform = `translate(${l / 2 - 450 * k}px, ${v - 1028 * k}px) scale(${k})`; });
      vue.addEventListener('click', () => { if (!fini) reveiller(); });
      fenetre.addEventListener('close', () => { vivant = false; reveiller(); mesure.disconnect(); fenetre.remove(); rendre(fini); });
      corps.dataset.cote = dedans.dataset.cote = cote;
      document.querySelector('.simu').append(fenetre);
      fenetre.showModal();
      fenetre.focus();
      mesure.observe(vue);
      poser(loupe.x, loupe.y);
      regarder(450, 260, 0);
      requestAnimationFrame(battre);
      visite();
    });
  };
}
