// Le menu du simulateur : des objets posés sur une étagère de verre, un par endroit. Celui où l'on est s'avance sous la lumière et s'ouvre.
// Chaque objet est dessiné en plusieurs plans : il prend du volume quand il s'incline. Sur téléphone, l'étagère est en bas, sous le pouce.
import { svg } from './svg.js';

const p = (d, fill, reste) => svg('path', { d, fill, ...reste });
const trait = (d, stroke, large, reste) => svg('path', { d, fill: 'none', stroke, 'stroke-width': large, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...reste });
const ETOILE = 'M0-7 2-2.300 7-2 3.200 1.300 4.400 6.200 0 3.500-4.400 6.200-3.200 1.300-7-2-2-2.300Z';
/** Une petite carte, de face. */
const carte = (fond, art, reste) => svg('g', reste, p('M-9.500-13.500h19a2 2 0 0 1 2 2v23a2 2 0 0 1-2 2h-19a2 2 0 0 1-2-2v-23a2 2 0 0 1 2-2Z', fond), p('M-8.500-9.500h17v11h-17Z', art), p('M-8.500 4h17v1.600h-17ZM-8.500 7.500h11v1.600h-11Z', '#0003'));

/** Les plans de chaque objet, du fond vers l'avant, dans un carré de 64. Une classe « s-o-… » dit ce qui bouge quand il s'ouvre. */
const OBJETS = {
  boutique: () => [
    [svg('g', { class: 's-o-monte' }, carte('#ffd34d', '#fff3c4', { transform: 'translate(32 27)' }))],
    [p('M18 15q14-3 28 0l-1 8 1.500 30q-14.500 3-29 0L19 23Z', 'url(#m-sachet)'), p('M18 15q14-3 28 0l-.6 5q-13.400-2.600-26.800 0Z', '#e9edf6'), trait('M21 15.600v3.600M25 15v3.600M29 14.600v3.600M33 14.600v3.600M37 15v3.600M41 15.400v3.600', '#8f9bb3', 1), p('M17.300 49.500q14.700 3 29.400 0l.2 3.500q-14.900 3-29.800 0Z', '#e9edf6')],
    [p(ETOILE, '#ffc91f', { transform: 'translate(32 35) scale(1.35)' }), p('M22 23q2 13 0 24l3.500.4q1.500-12 0-25Z', '#fff5')],
  ],
  reserve: () => [
    [p('M12 26h40v8H12Z', '#5d3d1f'), svg('g', { class: 's-o-monte' }, p('M18 12h9l1 26H17Z', '#e5484d'), p('M18 12h9l.1 3h-9.200Z', '#f3f5f8'), p('M37 13h9l1 25H36Z', '#37a169'), p('M37 13h9l.1 3h-9.200Z', '#f3f5f8'), p('M27.500 9h9l1 29h-11Z', '#3f7bea'), p('M27.500 9h9l.1 3h-9.200Z', '#f3f5f8'))],
    [p('M10 28h44l-2.500 26h-39Z', 'url(#m-carton)'), p('M28 28h8l-.4 12h-7.200Z', '#f0dcb4')],
    [p('M10 28 5 21l9-1.500L18 28Z', '#c99656', { class: 's-o-rabat-g' }), p('M54 28l5-7-9-1.500L46 28Z', '#b98345', { class: 's-o-rabat-d' }), trait('M19 47h9M19 50.500h6', '#7a5228', 1.600)],
  ],
  cartes: () => [
    [svg('g', { class: 's-o-eventail-g' }, carte('#4c8df0', '#bcd9ff', { transform: 'translate(24 34) rotate(-14) scale(1.1)' }))],
    [svg('g', { class: 's-o-eventail-d' }, carte('#e5484d', '#ffd0c2', { transform: 'translate(40 34) rotate(14) scale(1.1)' }))],
    [carte('#ffc91f', 'url(#m-holo)', { transform: 'translate(32 32) scale(1.22)' }), p(ETOILE, '#fff', { transform: 'translate(32 27) scale(.7)' })],
  ],
  vitrine: () => [
    [p('M14 12h36v38H14Z', '#2a2140'), p('M32 12 20 50h24Z', '#ffe9a655', { class: 's-o-lumiere' })],
    [carte('#b07bff', 'url(#m-holo)', { transform: 'translate(32 33) scale(.92)', class: 's-o-carte' }), p('M23 46.500h18v3.500H23Z', '#d8a73c')],
    [p('M11 8h42v5H11ZM11 49h42v7H11Z', 'url(#m-laiton)'), p('M11 13h3v36h-3ZM50 13h3v36h-3Z', '#c8922c'), p('M17 15h7L17 33ZM44 47h3V36Z', '#ffffff40')],
  ],
  paliers: () => [
    [trait('M20 17q-10-1-8 8 2 8 12 9M44 17q10-1 8 8-2 8-12 9', '#c8860b', 4)],
    [p('M18 11h28q1 24-10 29v5h-8v-5Q17 35 18 11Z', 'url(#m-coupe)'), p('M24 45h16v4H24Z', '#a86f08'), p('M20 49h24v7H20Z', '#39414f'), p('M20 49h24v2H20Z', '#566075')],
    [p('M22 13q-.5 14 5 22-1.500-11-.7-22Z', '#fff9'), svg('g', { class: 's-o-etoile' }, p(ETOILE, '#fff4c9', { transform: 'translate(33 23)' }))],
  ],
  joueurs: () => [
    [svg('g', { class: 's-o-saute-d' }, p('M43 17a8 8 0 0 1 4.500 14.600Q50 42 54 52H32q4-10 6.500-20.400A8 8 0 0 1 43 17Z', 'url(#m-bleu)'), p('M31 52h24v4H31Z', '#1d4fae'))],
    [svg('g', { class: 's-o-saute-g' }, p('M23 12a8.500 8.500 0 0 1 4.700 15.500Q30.500 41 35 52H11q4.500-11 7.300-24.500A8.500 8.500 0 0 1 23 12Z', 'url(#m-rouge)'), p('M10 52h26v4.500H10Z', '#a31d2b'), p('M19 17q1.500-3 4.500-3-3 3-3 7Z', '#fff9'))],
  ],
};
const fondu = (id, couleurs, sens = { x1: 0, y1: 0, x2: 1, y2: 0 }) => svg('linearGradient', { id, ...sens }, couleurs.map((c, i) => svg('stop', { offset: i / (couleurs.length - 1), 'stop-color': c })));
let encres = null;

/** `endroits` : [{ cle, nom, href, pages: [adresses], pastille }]. Rend la barre ; `ici` : l'endroit ouvert. */
export function creerEtagere({ h }) {
  return function etagere(endroits, ici) {
    if (!encres) document.body.append(encres = svg('svg', { width: 0, height: 0, style: 'position:absolute', 'aria-hidden': 'true' }, svg('defs', {},
      fondu('m-sachet', ['#3a2aa8', '#7c5cff', '#4a35c9', '#2b1d86']), fondu('m-carton', ['#d9a866', '#c48f4d', '#a8763a']), fondu('m-holo', ['#8fe3ff', '#d6b5ff', '#ffd1e4', '#fff2a8'], { x1: 0, y1: 0, x2: 1, y2: 1 }),
      fondu('m-laiton', ['#8f6317', '#f2c65a', '#a97618', '#f6d27a', '#94681b']), fondu('m-coupe', ['#b87705', '#ffd446', '#fff0a6', '#f2ac0c', '#b47203']), fondu('m-bleu', ['#2b62cf', '#73a8ff', '#2455b8']), fondu('m-rouge', ['#c32a39', '#ff7c7c', '#b02030']))));
    return h('nav', { class: 's-dock', 'aria-label': 'Simulateur' }, endroits.map(({ cle, nom, href, pastille }) => h('a', { href, class: 's-endroit', 'data-objet': cle, 'aria-current': cle === ici ? 'page' : null },
      h('span', { class: 's-modele', 'aria-hidden': 'true' }, OBJETS[cle]().map((plan, i) => { const s = svg('svg', { viewBox: '0 0 64 64', class: 's-plan' }, plan); s.style.setProperty('--z', i); return s; })),
      h('span', { class: 's-legende-objet' }, nom), pastille)));
  };
}
/** La roue des paramètres. */
export const roue = () => svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, trait('M12 8.800a3.200 3.200 0 1 0 0 6.400 3.200 3.200 0 0 0 0-6.400ZM10.300 3h3.400l.6 2.700 2 .8 2.300-1.500 2.400 2.400-1.500 2.300.8 2 2.700.6v3.400l-2.700.6-.8 2 1.500 2.300-2.400 2.400-2.300-1.500-2 .8-.6 2.700h-3.400l-.6-2.700-2-.8-2.300 1.500L3 18.600l1.500-2.300-.8-2L1 13.700v-3.400l2.700-.6.8-2L3 5.400 5.400 3l2.300 1.500 2-.8Z', 'currentColor', 1.500, { transform: 'translate(1.600 .5) scale(.87)' }));
