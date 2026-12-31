// Raretés : les symboles imprimés sur les cartes, redessinés ici. Pour les raretés sans symbole propre, une étiquette.
const NOIR = 'var(--symbole)'; // clair sur fond sombre, et inversement
const OR = '#e2a100';
const ARGENT = '#8b999b';
const ROSE = '#d63384';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs, ...enfants) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); e.append(...enfants); return e; };
const dessin = (largeur, ...formes) => el('svg', { viewBox: `0 0 ${largeur} 24`, width: largeur, height: 24, 'aria-hidden': 'true' }, ...formes);

const pointes = (cx, cy, r) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5; const d = i % 2 ? r * 0.42 : r; return `${(cx + d * Math.cos(a)).toFixed(2)},${(cy + d * Math.sin(a)).toFixed(2)}`; }).join(' ');
const etoile = (cx, cy, r, couleur, vide) => el('polygon', { points: pointes(cx, cy, r), fill: vide ? 'none' : couleur, stroke: couleur, 'stroke-width': vide ? 1.6 : 0.8, 'stroke-linejoin': 'round' });

const une = (couleur, vide) => () => dessin(24, etoile(12, 12.6, 9.5, couleur, vide));
const deux = (couleur, vide) => () => dessin(28, etoile(8.5, 9.5, 6.5, couleur, vide), etoile(19.5, 14.5, 6.5, couleur, vide));
const trois = (couleur) => () => dessin(28, etoile(14, 7, 6, couleur), etoile(7, 17, 6, couleur), etoile(21, 17, 6, couleur));
const etiquette = (texte, couleur = NOIR) => () => {
  const largeur = 12 + texte.length * 8.2;
  const t = el('text', { x: largeur / 2, y: 16.6, 'text-anchor': 'middle', 'font-size': 12.5, 'font-weight': 700, fill: couleur === NOIR ? 'var(--symbole-texte)' : couleur === ROSE ? '#fff' : '#14181d', 'font-family': '"Segoe UI", sans-serif' });
  t.textContent = texte;
  return dessin(largeur, el('rect', { x: 0.5, y: 3, width: largeur - 1, height: 18, rx: 4, fill: couleur }), t);
};
const noirBlanc = () => dessin(24, etoile(12, 12.6, 9.5, NOIR, true), el('polygon', { points: `12,3.1 ${pointes(12, 12.6, 9.5).split(' ').slice(5).join(' ')}`, fill: NOIR }));

// Nom donné par la source → nom affiché, nom court, symbole. L'ordre est celui des filtres.
const TABLE = [
  ['Commune', 'Commune', 'Commune', () => dessin(24, el('circle', { cx: 12, cy: 12, r: 7.5, fill: NOIR }))],
  ['Peu Commune', 'Peu commune', 'Peu commune', () => dessin(24, el('path', { d: 'M12 3l8 9-8 9-8-9z', fill: NOIR }))],
  ['Rare', 'Rare', 'Rare', une(NOIR)],
  ['Rare Holo', 'Rare holo', 'Holo', une(NOIR, true)],
  ['Double rare', 'Double rare', 'Double rare', deux(NOIR)],
  ['Holo Rare V', 'Rare V', 'V', etiquette('V')],
  ['Holo Rare VMAX', 'Rare VMAX', 'VMAX', etiquette('VMAX')],
  ['Holo Rare VSTAR', 'Rare VSTAR', 'VSTAR', etiquette('VSTAR')],
  ['Rare Prime', 'Rare Prime', 'Prime', etiquette('PRIME')],
  ['Rare Holo LV.X', 'Rare Niv. X', 'Niv. X', etiquette('NIV.X')],
  ['LÉGENDE', 'LÉGENDE', 'LÉGENDE', etiquette('LÉG', OR)],
  ['Radieux Rare', 'Rare radieuse', 'Radieuse', etiquette('K', ROSE)],
  ['Magnifique', 'Magnifique', 'Magnifique', etiquette('A', ROSE)],
  ['HIGH-TECH rare', 'HIGH-TECH', 'HIGH-TECH', une(ROSE)],
  ['Illustration rare', 'Illustration rare (AR)', 'AR', une(OR)],
  ['Ultra Rare', 'Ultra rare', 'Ultra rare', deux(ARGENT)],
  ['Dresseur Full Art', 'Dresseur full art', 'Full art', etiquette('FA', ARGENT)],
  ['Illustration spéciale rare', 'Illustration spéciale rare (SAR)', 'SAR', deux(OR)],
  ['Magnifique rare', 'Rare secrète', 'Secrète', une(OR, true)],
  ['Mega Attack Rare', 'Méga-attaque rare (MAR)', 'MAR', etiquette('MAR', ROSE)],
  ['Hyper rare', 'Hyper rare', 'Hyper rare', trois(OR)],
  ['Méga Hyper Rare', 'Méga hyper rare', 'Méga hyper', etiquette('MHR', OR)],
  ['Rare Noir Blanc', 'Rare noir et blanc', 'Noir et blanc', noirBlanc],
  ['Shiny rare', 'Chromatique rare', 'Chromatique', une(ROSE, true)],
  ['Shiny rare V', 'Chromatique V', 'Chrom. V', etiquette('V', ROSE)],
  ['Shiny rare VMAX', 'Chromatique VMAX', 'Chrom. VMAX', etiquette('VMAX', ROSE)],
  ['Chromatique ultra rare', 'Chromatique ultra rare', 'Chrom. ultra', deux(ROSE, true)],
  ['Pikachu Rare', 'Pikachu rare', 'Pikachu', etiquette('PIKA', OR)],
  ['Futuristic Rare', 'Futuriste rare', 'Futuriste', etiquette('FUT', ROSE)],
  ['RGB Rare', 'RVB rare', 'RVB', etiquette('RVB', ROSE)],
  ['Star', 'Rare Star (☆)', 'Star', une(OR, true)],
  ['Éclipse RVB', 'Éclipse RVB', 'Éclipse', etiquette('ÉCLIPSE', ROSE)],
  ['Collection Classique', 'Collection classique', 'Classique', etiquette('CC', ARGENT)],
  ['Promo', 'Promo', 'Promo', etiquette('PROMO')],
  ['Sans Rareté', 'Sans symbole de rareté', 'Sans symbole', etiquette('–', ARGENT)],
];
const CONNUES = new Map(TABLE.map(([cle, nom, court, symbole], ordre) => [cle, { cle, nom, court, symbole, ordre }]));

export function rarete(cle) {
  if (!cle) return { cle: '', nom: 'Rareté inconnue', court: 'Inconnue', symbole: etiquette('?', ARGENT), ordre: 99 };
  return CONNUES.get(cle) ?? { cle, nom: cle, court: cle, symbole: etiquette(cle.slice(0, 3).toUpperCase(), ARGENT), ordre: 98 };
}
