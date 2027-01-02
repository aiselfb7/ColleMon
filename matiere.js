// La matière d'une carte : son relief et ses reflets, qui changent quand on l'incline. Quoi et où : finitions.js.
// Tout est dessiné par la carte graphique, une seule fois pour le relief (gardé en mémoire), puis à chaque mouvement pour la lumière.
// Une image que son site ne laisse pas lire reçoit les mêmes reflets, posés par-dessus comme un voile.
import { fenetreDe, finition } from './finitions.js';

const [L, H] = [736, 1024]; // le relief
const GARDES = 10; // reliefs gardés en mémoire
const PAS = 5.8; // d'un sillon d'une alternative au suivant : environ cent trente sur la largeur d'une vraie carte

// --- Les motifs des reverses et des holos ------------------------------------------
// Un dessin dont la couleur dit comment le film est orienté à cet endroit : deux voisins orientés autrement ne s'allument pas ensemble.
// Rouge et vert : la direction (un angle doublé) ; bleu : la force du reflet, ou, pour une reverse, le ton de l'encre.

const teinte = (degres, force = 1) => { const a = degres * Math.PI / 90; return `rgb(${[Math.cos(a), Math.sin(a)].map((v) => Math.round(127.5 + 127.5 * v)).join()},${Math.round(255 * force)})`; };
const graine = (texte) => { let n = 2166136261; for (const c of texte) n = Math.imul(n ^ c.charCodeAt(), 16777619); return () => { n = Math.imul(n ^ (n >>> 15), 2246822507) + 0x6d2b79f5 | 0; return ((n ^ (n >>> 13)) >>> 0) / 4294967296; }; };

/** Les symboles d'énergie, à notre façon : des formes simples dans un carré de 100. */
const FORMES = {
  G: 'M50 3C80 12 96 38 91 64 86 84 68 93 55 90L53 100H47L45 90C32 93 14 84 9 64 4 38 20 12 50 3ZM48.5 20 47 88H53L51.5 20ZM47 44 27 29 25 33 47 51ZM53 44 73 29 75 33 53 51ZM47 64 19 48 18 53 47 71ZM53 64 81 48 82 53 53 71Z', // une feuille et ses nervures
  R: 'M52 6C58 26 84 38 82 64 80 84 66 94 50 94 32 94 18 82 18 64 18 50 28 42 32 30 38 38 42 42 42 50 52 40 56 24 52 6ZM50 84C60 84 66 77 65 68 64 60 56 56 54 48 46 54 35 60 35 70 35 78 41 84 50 84Z', // une flamme
  W: 'M50 6C64 30 82 46 82 64 82 82 68 94 50 94 32 94 18 82 18 64 18 46 36 30 50 6ZM34 64C34 76 42 83 52 84 44 78 41 72 41 62Z', // une goutte
  L: 'M62 4 22 54H46L34 96 80 40H54Z', // un éclair
  P: 'M6 50C22 24 78 24 94 50 78 76 22 76 6 50ZM50 32A18 18 0 1 0 50 68 18 18 0 1 0 50 32ZM50 42A8 8 0 1 1 50 58 8 8 0 1 1 50 42Z', // un œil
  F: 'M22 34H34V22H48V18H62V24H76V34H84V62C84 80 70 90 52 90 34 90 22 80 22 64ZM34 40V54H40V40ZM48 40V54H54V40ZM62 40V54H68V40Z', // un poing
  D: 'M66 8A44 44 0 1 0 92 66 34 34 0 1 1 66 8Z', // un croissant
  M: 'M50 6 88 28V72L50 94 12 72V28ZM50 26 30 38V62L50 74 70 62V38Z', // un écrou
  Y: 'M50 6C56 34 66 44 94 50 66 56 56 66 50 94 44 66 34 56 6 50 34 44 44 34 50 6Z', // un éclat
  N: 'M50 6 62 36 94 30 70 52 84 82 54 66 50 94 46 66 16 82 30 52 6 30 38 36Z', // une griffe
  C: 'M50 6 61 36 93 37 68 57 77 88 50 70 23 88 32 57 7 37 39 36Z', // une étoile
};
const BALLE = 'M50 6A44 44 0 0 1 93 44H66A16 16 0 0 0 34 44H7A44 44 0 0 1 50 6ZM7 56H34A16 16 0 0 0 66 56H93A44 44 0 0 1 7 56ZM50 40A10 10 0 1 0 50 60 10 10 0 1 0 50 40Z';
const ETOILE = FORMES.C;

/**
 * Le film d'une carte : [contexte, hasard, type, lettre du type] → le dessin.
 * Pour une reverse, le bleu n'est plus la force du reflet mais le ton de l'encre : .5 ne change rien, moins fonce, plus éclaircit. Tout est ton sur ton, comme sur les vraies.
 */
const MOTIFS = {
  uni: (g) => { const d = g.createLinearGradient(0, 0, L, H); d.addColorStop(0, teinte(20, .5)); d.addColorStop(1, teinte(34, .5)); g.fillStyle = d; g.fillRect(0, 0, L, H); },
  /** Legendary Collection : des feux d'artifice par dizaines, les uns sur les autres, aux traits fins comme des aiguilles. */
  feux(g, hasard) {
    fond(g, 40, .5); g.lineCap = 'round';
    for (let k = 0; k < 190; k++) {
      const [x, y, r] = [hasard() * L, hasard() * H, 46 + hasard() * 84];
      const n = Math.round(r * .62);
      for (let i = 0; i < n; i++) {
        const a = (i + hasard() * .7) / n * 2 * Math.PI;
        g.strokeStyle = teinte(a * 180 / Math.PI, hasard() < .42 ? .06 + hasard() * .2 : .66 + hasard() * .34); g.lineWidth = 1.5 + hasard() * 2;
        const [de, vers] = [r * (.05 + hasard() * .5), r * (.62 + hasard() * .38)];
        g.beginPath(); g.moveTo(x + Math.cos(a) * de, y + Math.sin(a) * de); g.lineTo(x + Math.cos(a) * vers, y + Math.sin(a) * vers); g.stroke();
      }
    }
  },
  /** Légendes Oubliées à Team Rocket Returns : de petits symboles et des étoiles semés derrière le Pokémon. */
  energies(g, hasard) { fond(g, 55, .26); parsemer(g, hasard, 300, 10, 34, (i) => (i % 4 ? Object.values(FORMES)[i % 9] : FORMES.Y)); },
  /** D'Espèces Delta à Gardiens du Pouvoir : un film lisse, dans l'illustration seulement. */
  glace(g) { const d = g.createLinearGradient(0, 0, L, H * .6); d.addColorStop(0, teinte(18)); d.addColorStop(1, teinte(46)); g.fillStyle = d; g.fillRect(0, 0, L, H); },
  /** EX Deoxys : des carreaux dont chaque quartier brille à son tour. */
  moulinets(g) {
    const c = L / 15;
    for (let j = 0; j * c < H; j++) for (let i = 0; i < 15; i++) for (let q = 0; q < 8; q++) {
      const [x, y, a] = [(i + .5) * c, (j + .5) * c, q * Math.PI / 4];
      g.fillStyle = teinte(q * 45 + (i + j) % 2 * 22, q % 2 ? .9 : .55);
      g.beginPath(); g.moveTo(x, y);
      for (const b of [a, a + Math.PI / 4]) { const k = c / 2 / Math.max(Math.abs(Math.cos(b)), Math.abs(Math.sin(b))); g.lineTo(x + Math.cos(b) * k, y + Math.sin(b) * k); }
      g.fill();
    }
  },
  'balles-etoiles'(g, hasard) { fond(g, 48, .28); parsemer(g, hasard, 210, 14, 40, (i) => (i % 2 ? ETOILE : BALLE)); },
  'balles-relief'(g, hasard) { fond(g, 48, .2); semer(g, hasard, 66, () => BALLE, 54, 0, true); },
  /** De Pouvoirs Émergents à Offensive Vapeur : des symboles du type de toutes les tailles, cernés, certains dans un halo. */
  type(g, hasard, forme, lettre) {
    fond(g, 28, .5);
    const ronds = /[PCMD-]/.test(lettre);
    for (const { x, y, r } of eparpiller(hasard, [[7, 104], [13, 70], [26, 44], [40, 27]], 5)) {
      const a = 18 + hasard() * 60;
      if (ronds) { disque(g, x, y, r, a, .4); disque(g, x, y, r * .93, a + 20, .6); disque(g, x, y, r * .74, a + 45, .47); }
      tracer(g, forme, x, y, r * (ronds ? 1.06 : 1.9), a + 30, false, (ronds ? 0 : hasard() * 70 - 35), .33);
    }
    if (lettre === 'G') { g.lineWidth = 3.5; for (let k = 0; k < 16; k++) { g.strokeStyle = teinte(30 + hasard() * 40, .3); let [x, y, a] = [hasard() * L, hasard() * H, hasard() * 6.3]; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 46; i++) { a += (i < 22 ? .05 : .05 + (i - 22) * .018) * (k % 2 ? 1 : -1); x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); } g.stroke(); } }
  },
  /** Soleil et Lune : un immense symbole à gauche ; à droite, des rangées de petits, qui s'effacent vers lui. Le combat a des briques. */
  'grand-type'(g, hasard, forme, lettre) {
    fond(g, 28, .5);
    const [cx, cy] = [L * .31, H * .69];
    const pas = L * .098;
    for (let j = -1; j * pas < H + pas; j++) for (let i = -1; i < 12; i++) {
      const [x, y] = [(i + (j % 2 ? .5 : 0)) * pas, j * pas * .92];
      const pres = Math.min(1, Math.max(0, (Math.hypot((x - cx) * 1.05, y - cy) - L * .26) / (L * .16)));
      if (!pres) continue;
      if (lettre === 'F') for (let b = 0; b < 4; b++) { if (hasard() < .25) continue; g.fillStyle = teinte(20 + hasard() * 50, .5 - .17 * pres * (.4 + hasard())); g.fillRect(x + (b % 2) * pas * .27 - pas / 2, y + (b >> 1) * pas * .46, pas * .2, pas * .36); } else tracer(g, forme, x, y, pas * .84, 62 + hasard() * 20, false, 0, .5 + .24 * pres);
    }
    tracer(g, forme, cx, cy, L * .64, 20, false, -8, .3); tracer(g, forme, cx, cy, L * .62, 74, false, -8, .56);
  },
  /** Épée et Bouclier : sept colonnes de chevrons, décalées une sur deux, un symbole foncé dans chacun. */
  chevrons(g, hasard, forme) {
    const [l, h, pointe] = [L * .125, H * .119, H * .024];
    for (let i = -1; i < 9; i++) {
      const x = L * .055 + i * l;
      const colonne = hasard();
      for (let j = -1; j < 10; j++) {
        const y = j * h + (i % 2 ? .4 : 0) * h;
        const ton = .36 + .34 * (colonne * .45 + hasard() * .55);
        const a = 8 + hasard() * 64;
        g.beginPath(); g.moveTo(x, y + pointe); g.lineTo(x + l / 2, y); g.lineTo(x + l, y + pointe); g.lineTo(x + l, y + h + pointe); g.lineTo(x + l / 2, y + h); g.lineTo(x, y + h + pointe); g.closePath();
        g.fillStyle = teinte(a, ton); g.fill(); g.strokeStyle = teinte(a, .18); g.lineWidth = 2.6; g.stroke();
        tracer(g, forme, x + l / 2, y + h * .57, l * .62, a + 12, false, 0, ton - .1 - hasard() * .16);
      }
    }
  },
  /** Écarlate et Violet : un dallage de galets irréguliers, le symbole gravé dans les plus grands, et un médaillon denté à droite du texte. */
  paves(g, hasard, forme) {
    fond(g, 30, .36);
    const [mx, my, mr] = [L * .7, H * .675, L * .165];
    const graines = [{ x: mx, y: my, r: mr * 1.2, vide: true }, ...eparpiller(hasard, [[13, 62], [34, 40], [120, 24], [90, 17]], -4, [{ x: mx, y: my, r: mr * 1.2 }])];
    for (const p of graines) {
      if (p.vide) continue;
      const galet = cellule(p, graines);
      if (galet.length < 3) continue;
      const a = 12 + hasard() * 50;
      g.fillStyle = teinte(a, hasard() < .16 ? .43 : .54 + hasard() * .1); arrondir(g, galet, p, 3.4); g.fill();
      if (p.r > 30) tracer(g, forme, p.x, p.y, p.r * 1.5, a + 16, false, hasard() * 60 - 30, .4);
    }
    // Le médaillon : seize dents, un anneau, dix rayons et le symbole au centre.
    const anneau = (r, a, ton) => disque(g, mx, my, r, a, ton);
    g.fillStyle = teinte(40, .6); g.beginPath();
    for (let i = 0; i < 32; i++) { const a = i / 32 * 2 * Math.PI; const r = i % 2 ? mr * 1.02 : mr * 1.2; g.lineTo(mx + Math.cos(a) * r, my + Math.sin(a) * r); }
    g.closePath(); g.fill(); g.strokeStyle = teinte(40, .36); g.lineWidth = 3; g.stroke();
    anneau(mr * .99, 52, .58); anneau(mr * .9, 24, .43);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * 2 * Math.PI + .16;
      g.fillStyle = teinte(18 + i * 7, .56); g.beginPath(); g.arc(mx, my, mr * .86, a + .1, a + .53); g.arc(mx, my, mr * .47, a + .5, a + .14, true); g.closePath(); g.fill();
      tracer(g, forme, mx + Math.cos(a + .314) * mr * .67, my + Math.sin(a + .314) * mr * .67, mr * .24, 60, false, 0, .46);
    }
    anneau(mr * .44, 30, .38); anneau(mr * .38, 56, .6); tracer(g, forme, mx, my, mr * .5, 20, false, 0, .42);
  },
  /** Héros Transcendants : un grand rond clair, le symbole du type en creux. */
  rond(g, hasard, forme) { fond(g, 28, .46); disque(g, L / 2, H * .68, L * .222, 52, .74); tracer(g, forme, L / 2, H * .68, L * .35, 24, false, 10, .46); },
  // Les fonds holographiques, une époque après l'autre.
  etoiles(g, hasard) { fond(g, 40, .3); for (let i = 0; i < 420; i++) { const [x, y, r] = [hasard() * L, hasard() * H, 3 + hasard() ** 3 * 20]; tracer(g, FORMES.Y, x, y, r * 2, hasard() * 180); } },
  /** « Cosmos », de Base Set 2 à L'Appel des Légendes : un ciel étoilé. Une poussière de points, quelques ronds, et de rares gros faits de petits carreaux. */
  cosmos(g, hasard) {
    fond(g, 0, 0);
    const point = (x, y, r, a = hasard() * 180, force = .55 + hasard() * .45) => disque(g, x, y, r, a, force);
    for (let i = 0; i < 2600; i++) point(hasard() * L, hasard() * H, 1.3 + hasard() ** 2 * 1.9);
    for (let i = 0; i < 300; i++) point(hasard() * L, hasard() * H, 3.4 + hasard() ** 2 * 4.2);
    for (let k = 0; k < 44; k++) {
      const [x, y, r, a] = [hasard() * L, hasard() * H, 7 + hasard() ** 3 * 11, hasard() * 180];
      for (let j = -r; j <= r; j += 4) for (let i = -r; i <= r; i += 4) if (Math.hypot(i, j) < r) { g.fillStyle = teinte(a + hasard() * 26, .5 + hasard() * .4); g.fillRect(x + i, y + j, 3.8, 3.8); }
    }
  },
  traits(g, hasard) { for (let y = 0; y < H;) { const e = 2 + hasard() * 7; for (let x = 0; x < L;) { const l = 60 + hasard() * 240; g.fillStyle = teinte(hasard() * 180, .4 + hasard() * .6); g.fillRect(x, y, l, e); x += l; } y += e; } },
  biais(g) { const d = g.createLinearGradient(0, H, L, 0); for (let i = 0; i <= 12; i++) d.addColorStop(i / 12, teinte(i * 30, .9)); g.fillStyle = d; g.fillRect(0, 0, L, H); },
  toile(g, hasard) { fond(g, 30, .5); g.lineWidth = 5; for (let k = 0; k < 60; k++) { g.strokeStyle = teinte(hasard() * 180, .9); g.beginPath(); const y = k * H / 56 - 20; const p = hasard() * 6; for (let x = 0; x <= L; x += 16) g.lineTo(x, y + Math.sin(x / 46 + p) * 13 + Math.sin(x / 19 + p * 3) * 5); g.stroke(); } },
  lignes(g, hasard) { for (let x = 0; x < L;) { const l = 1.5 + hasard() * 5; g.fillStyle = teinte(hasard() * 180, .5 + hasard() * .5); g.fillRect(x, 0, l, H); x += l; } },
  mirage(g) { fond(g, 0, 1); }, // tout se joue dans la lumière
};
const fond = (g, angle, force) => { g.fillStyle = teinte(angle, force); g.fillRect(0, 0, L, H); };
const disque = (g, x, y, r, angle, force) => { g.fillStyle = teinte(angle, force); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
function tracer(g, forme, x, y, taille, angle, relief, tourne = 0, ton = 1) {
  g.save(); g.translate(x, y); g.rotate(tourne * Math.PI / 180); g.translate(-taille / 2, -taille / 2); g.scale(taille / 100, taille / 100);
  if (relief) { const d = g.createRadialGradient(36, 32, 4, 50, 50, 48); d.addColorStop(0, teinte(angle + 60)); d.addColorStop(.5, teinte(angle + 20)); d.addColorStop(1, teinte(angle - 30, .8)); g.fillStyle = d; } else g.fillStyle = teinte(angle, ton);
  g.fill(new Path2D(forme), 'evenodd'); g.restore();
}
/** Un swirl : deux bras de points qui s'enroulent. Leur orientation tourne un peu le long des bras : la lumière les parcourt. */
function galaxie(g, hasard, x, y, r) {
  const [de, a0, sens] = [hasard() * 6.3, hasard() * 180, hasard() < .5 ? 1 : -1];
  for (let i = 0; i < 330; i++) {
    const t = Math.sqrt(hasard()); const bras = i % 2; const a = de + sens * (t * 5.4 + bras * Math.PI); const large = (2 + t * 9) * (hasard() + hasard() - 1);
    const d = r * (.1 + .9 * t) + large;
    disque(g, x + Math.cos(a) * d, y + Math.sin(a) * d, 1.4 + hasard() ** 2 * 2.6, a0 + t * 34 + hasard() * 14, .8 + hasard() * .2);
  }
}
/** Où le poser : là où le décor est le plus dégagé. `masque` : voir `fondDe`, ou rien. */
function placeLibre(hasard, [x0, y0, x1, y1], masque, r) {
  let mieux = [-1, 0, 0];
  const [u, v] = [r / L * .8, r / H * .8];
  for (let k = 0; k < 60; k++) {
    const [x, y] = [x0 + u + hasard() * (x1 - x0 - 2 * u), y0 + v + hasard() * (y1 - y0 - 2 * v)];
    let n = 0;
    if (masque) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) n += masque[(Math.round((y + j * v / 2) * 128) * 92 + Math.round((x + i * u / 2) * 92)) * 4 + 2] ?? 0;
    if (n > mieux[0]) mieux = [n, x * L, y * H];
  }
  return mieux.slice(1);
}
/** De petites formes au hasard, chacune avec son propre éclat. */
function parsemer(g, hasard, n, mini, maxi, forme) { for (let i = 0; i < n; i++) tracer(g, forme(i), hasard() * L, hasard() * H, mini + hasard() ** 2 * (maxi - mini), hasard() * 180, false, hasard() * 60 - 30, .6 + hasard() * .4); }
/** Des ronds qui ne se touchent pas, les plus grands d'abord : `tailles` = [[combien, rayon], …], `jeu` : l'espace entre eux, négatif s'ils se serrent. */
function eparpiller(hasard, tailles, jeu, deja = []) {
  const ici = [...deja];
  for (const [n, rayon] of tailles) for (let k = 0, essai = 0; k < n && essai < n * 14; essai++) {
    const p = { x: hasard() * L, y: hasard() * H, r: rayon * (.82 + hasard() * .36) };
    if (ici.every((q) => Math.hypot(p.x - q.x, p.y - q.y) > p.r + q.r + jeu)) { ici.push(p); k++; }
  }
  return ici.slice(deja.length);
}
/** La part du sol d'un galet, face à ses voisins : chacun repousse l'autre selon sa taille. */
function cellule(p, tous) {
  let forme = [[-9, -9], [L + 9, -9], [L + 9, H + 9], [-9, H + 9]];
  for (const q of tous) {
    const [dx, dy] = [q.x - p.x, q.y - p.y];
    const d = Math.hypot(dx, dy);
    if (q === p || d > 330) continue;
    const limite = (d * d + p.r * p.r - q.r * q.r) / (2 * d);
    const loin = ([x, y]) => ((x - p.x) * dx + (y - p.y) * dy) / d - limite;
    const suite = [];
    forme.forEach((a, i) => {
      const b = forme[(i + 1) % forme.length];
      const [u, v] = [loin(a), loin(b)];
      if (u <= 0) suite.push(a);
      if (u * v < 0) { const t = u / (u - v); suite.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    });
    forme = suite;
    if (forme.length < 3) return [];
  }
  return forme;
}
/** Le contour d'un galet, rentré de `joint` et poli : on passe au milieu de chaque côté, et on tourne aux sommets. */
function arrondir(g, forme, p, joint) {
  const [cx, cy] = [0, 1].map((k) => forme.reduce((n, a) => n + a[k], 0) / forme.length);
  const f = forme.map(([x, y]) => { const d = Math.hypot(x - cx, y - cy) || 1; const k = Math.max(0, 1 - joint * 1.3 / d); return [cx + (x - cx) * k, cy + (y - cy) * k]; });
  const vers = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  g.beginPath();
  f.forEach((b, i) => { const [a, c] = [f[(i + f.length - 1) % f.length], f[(i + 1) % f.length]]; const [u, v] = [vers(b, a, .32), vers(b, c, .32)]; if (i) g.lineTo(...u); else g.moveTo(...u); g.quadraticCurveTo(...b, ...v); });
  g.closePath();
}
/** Des formes en quinconce, tous les `pas`. */
function semer(g, hasard, pas, forme, taille, angle, relief) {
  let n = 0;
  for (let j = -1; j * pas * .8 < H + pas; j++) for (let i = -1; i * pas < L + pas; i++) tracer(g, forme(n++), (i + (j % 2 ? .5 : 0)) * pas, j * pas * .8, taille, angle + (angle ? 0 : 30 + hasard() * 120), relief);
}

// --- La carte graphique -------------------------------------------------------------

const SOMMETS = `#version 300 es
in vec2 p; out vec2 uv; uniform vec2 sens;
void main() { uv = vec2(p.x, p.y * sens.y + (1. - sens.y) * .5) * .5 + .5; uv.y = sens.y < 0. ? 1. - (p.y * .5 + .5) : p.y * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
const ENTETE = `#version 300 es
precision highp float; in vec2 uv; out vec4 sortie; const vec2 T = vec2(${L}., ${H}.);
float alea(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
float bruit(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(alea(i), alea(i + vec2(1, 0)), f.x), mix(alea(i + vec2(0, 1)), alea(i + vec2(1, 1)), f.x), f.y); }
vec2 sillon(sampler2D champ, vec2 q) { vec2 d = texture(champ, q).rg * 2. - 1.; float a = atan(d.y, d.x) * .5; return vec2(cos(a), sin(a)); }
`;
/** Les empreintes naissent du hasard : à chaque passage, chaque point s'accorde avec ses voisins le long du sillon, et s'oppose à ceux d'en face. */
const SEMENCE = `${ENTETE} void main() { sortie = vec4(vec3(bruit(uv * T / 3.1) * .8 + alea(floor(uv * T)) * .2), 1.); }`;
const PASSAGE = `${ENTETE} uniform sampler2D avant, champ; uniform float pas; uniform int travers;
void main() {
  vec2 d = sillon(champ, uv); float s = 0., n = 0.;
  if (travers == 1) { vec2 e = vec2(-d.y, d.x); for (int i = -6; i <= 6; i++) { float x = float(i), w = exp(-x * x / 18.) * cos(x * 6.2832 / pas); s += (texture(avant, uv + e * x / T).r - .5) * w; n += abs(w); } sortie = vec4(vec3(.5 + .5 * tanh(s / n * 7.)), 1.); }
  else { for (int i = -7; i <= 7; i++) { float x = float(i), w = exp(-x * x / 26.); s += texture(avant, uv + d * x / T).r * w; n += w; } sortie = vec4(vec3(s / n), 1.); }
}`;
/** La pente de la surface en chaque point, à partir de sa hauteur. Rouge et vert : la pente ; bleu : une teinte lente, propre à chaque région. */
const PENTE = `${ENTETE} uniform sampler2D avant, champ; uniform int genre; uniform float pas;
float hauteur(vec2 q) {
  if (genre == 0) return texture(avant, q).r;
  vec2 m = q * T;
  // De petites vagues, toutes dans le même sens, qui serpentent.
  float y = m.y + m.x * .36 + sin(m.x / 31. + bruit(m / 120.) * 5.) * 6.5 + sin(m.x / 83. + m.y / 140.) * 11.;
  return .5 + .5 * sin(y * 6.2832 / pas);
}
void main() {
  vec2 e = 1. / T;
  vec2 g = vec2(hauteur(uv + vec2(e.x, 0)) - hauteur(uv - vec2(e.x, 0)), hauteur(uv + vec2(0, e.y)) - hauteur(uv - vec2(0, e.y)));
  vec2 d = genre == 0 ? texture(champ, uv).rg : vec2(bruit(uv * vec2(3., 4.)), 0.);
  sortie = vec4(clamp(g * .9, -1., 1.) * .5 + .5, genre == 0 ? .5 + .5 * sin(atan(d.y - .5, d.x - .5)) : d.x, hauteur(uv));
}`;
/** La lumière. `penche` : comment on tient la carte ; `genre` : 0 alternative, 1 full art, 2 or, 3 film lisse, 4 film à motif, 5 reverse. Une réimpression est une alternative dont `dedans` vaut 3, avec sa bordure dorée, ou 4. Un film : 0 partout, 1 dans l'illustration, 2 autour d'elle et sur le Pokémon, 5 dans l'illustration et sur la bordure. `points` : 1, des points qui s'allument l'un après l'autre ; 2, une alternative de Méga-Évolution ; 3, un film « Mirage » ; 4, une reverse satinée. `irise` : la part d'arc-en-ciel du film ; `contraste` : celui de son motif. */
const LUMIERE = `${ENTETE} uniform sampler2D carte, relief; uniform vec2 penche, decale; uniform vec4 fenetre, corps; uniform vec2 rayon; uniform int genre, dedans, points; uniform float force, irise, contraste; uniform int voile;
vec3 arc(float t) { return .5 + .5 * cos(6.2832 * (t + vec3(0., .33, .67))); }
float bande(float x, float l) { return exp(-x * x / (l * l)); }
/** Dans un cadre, aux coins arrondis : « coin » = [rayon à gauche, rayon à droite]. */
float cadre(vec2 p, vec4 f, vec2 coin) {
  vec2 e = vec2(1., 1.376), milieu = (f.xy + f.zw) * .5 * e, demi = (f.zw - f.xy) * .5 * e, v = p * e - milieu;
  float r = v.x < 0. ? coin.x : coin.y; vec2 d = abs(v) - demi + r;
  return 1. - smoothstep(-.0035, .0035, min(max(d.x, d.y), 0.) + length(max(d, 0.)) - r);
}
/** Des grains de film, chacun tourné à sa façon : il s'allume d'un coup quand il renvoie la lampe (vers), puis s'éteint. maille : leur écart. Rend l'éclat, la forme du grain et une teinte à lui. */
vec3 grains(float maille, vec2 vers, float serre) {
  vec2 m = uv * T / maille, k = floor(m);
  vec2 tourne = vec2(alea(k + 3.7), alea(k + 19.3)) * 2. - 1., place = .5 + (vec2(alea(k + 41.1), alea(k + 7.9)) - .5) * .5;
  float rond = 1. - smoothstep(.2, .55, length(fract(m) - place)), ecart = length(tourne - vers);
  return vec3(rond * exp(-ecart * ecart / serre), rond, alea(k + 83.3));
}
void main() {
  vec3 encre = voile == 1 ? vec3(genre >= 5 ? 1. : .62) : texture(carte, clamp((uv - .5) * .992 + .5 - decale, .002, .998)).rgb;
  vec4 r = texture(relief, uv);
  vec2 q = (uv - .5) * vec2(1., 1.39);
  float gris = dot(encre, vec3(.3, .59, .11));
  // Le jour d'une grande fenêtre, en haut à gauche, et un peu de celui de la pièce, en face : aucune tache de lumière, c'est toute la carte qui s'éclaire ou s'éteint quand on la penche.
  vec2 lampe = vec2(-.24, -.36) - vec2(penche.x, -penche.y) * 1.9; // tournée vers la fenêtre, elle la renvoie ; à l'opposé, elle s'assombrit
  float loin = dot(q - lampe, vec2(.55, .835)); loin += .06 * sin(dot(q, vec2(.835, -.55)) * 2.6 + 1.); // le bord de la lueur n'est pas tiré à la règle
  float halo = min(1., .14 + .86 * bande(loin, .8) + .4 * bande(loin - 1.75, .6) + .4 * bande(loin + 1.75, .6));
  vec3 c = encre;
  if (genre <= 2) {
    vec2 n = (r.rg - .5) * 2.;
    vec2 l = lampe - q * .3; l /= length(l) + .16; // elle est loin : ses rayons arrivent presque parallèles
    float face = dot(n, l);
    float trait = genre == 1 ? bande(dot(q, normalize(vec2(.45, 1.))) - dot(lampe, normalize(vec2(.45, 1.))) * .8, .36) + .55 * bande(dot(q, normalize(vec2(.45, 1.))) - dot(lampe, normalize(vec2(.45, 1.))) * .8 - .8, .3) + .1 : halo;
    float trace = genre == 2 ? .38 : 1.; // l'or est satiné : ses traits se devinent à peine
    c *= 1. + (face * (genre == 1 ? .2 : .3) * trace - .03) * force;
    float teint = genre == 1 ? q.x * .55 + q.y * .9 + n.y * .1 + penche.x * 1.3 + penche.y : r.b * .55 + dot(n, vec2(.16, .22)) + loin * .7 + penche.x * .5;
    vec3 film = genre == 2 ? mix(vec3(1., .85, .5), arc(teint), .16) : genre == 1 ? mix(vec3(1.), arc(teint), .68) : mix(vec3(1.), arc(teint), .62);
    float eclat = pow(clamp(face * .5 + .5, 0., 1.), genre == 1 ? 2.2 : 3.) * 1.25;
    c += film * eclat * (.05 + trait * 1.05) * (.2 + .8 * gris) * .74 * trace * force;
    c += film * pow(max(face, 0.), 3.) * trait * .42 * trace * force;
    if (genre == 0) {
      // Le film brille à travers l'encre : des nappes de couleur, et une poudre de points qui scintillent dès que la carte bouge, même sur le noir.
      float fort = force * (dedans >= 3 ? 1.1 : 2.), nappe = bruit(q * 3.2 + 7.) + .35 * bruit(q * 8.);
      float large = halo * (.62 + .5 * bruit((q - lampe * .8) * 1.7 + 3.)); // la lueur passe par nappes, sur toute la carte
      vec3 couleur = arc(nappe * .9 + loin * .9 + penche.x * .5 + penche.y * .4);
      // Où est la poudre : partout un peu ; depuis Méga-Évolution, surtout sur les couleurs vives et la bordure, et les personnages n'ont que leurs sillons.
      vec3 autour = voile == 1 ? vec3(.5) : textureLod(carte, uv, 3.).rgb;
      float haut = max(autour.r, max(autour.g, autour.b)), vive = (haut - min(autour.r, min(autour.g, autour.b))) / (haut + .08);
      float bord = 1. - cadre(uv, vec4(.045, .033, .955, .967), vec2(.01));
      float ou = points == 2 ? max(bord * .8, voile == 1 ? .5 : .16 + .84 * smoothstep(.55, .85, vive) * smoothstep(.3, .6, haut)) : .55 + .3 * smoothstep(.45, .7, bruit(q * 5. + 31.));
      float taille = max(3.2, 1.6 * fwidth(uv.x * T.x)); // jamais plus fins qu'un point de l'écran
      vec2 vers = (lampe - q) * 1.05;
      vec3 fins = grains(taille, vers, .3), gros = grains(taille * 1.9, vers * 1.1 + .05, .13);
      c *= 1. - (1. - fins.y) * .22 * ou * fort * (.4 + .6 * large); // entre les grains, l'encre reste sombre
      c += (c * (couleur - .3) * .3 + couleur * .035 * (.25 + .75 * gris)) * large * fort * (1. - .55 * gris);
      float vif = min(1., (fins.x * .62 + gros.x * .9) * ou * (points == 2 ? .95 + .35 * large : .5 + .5 * large) * (.4 + .6 * sqrt(gris)) * fort);
      vec3 teinte = mix(vec3(1.), arc((gros.x > fins.x ? gros.z : fins.z) + nappe), .42);
      c = c * (1. - vif * .5) + teinte * vif * .95;
    }
    if (genre == 2) { float x = dot(q - lampe, vec2(.8, .6)); c += vec3(1., .84, .46) * (bande(x, .42) + .5 * bande(abs(x) - .95, .32)) * (.1 + .9 * gris) * .14 * force; } // un large reflet doré qui glisse
    if (dedans >= 3) { // une réimpression : gravée comme une alternative, mais sur un film qui brille partout, et que de larges arcs-en-ciel traversent
      float biais = dot(q, vec2(.82, .57)) - dot(lampe, vec2(.82, .57));
      float large = bande(biais, .17) + .6 * bande(abs(biais) - .58, .13);
      vec3 arcs = mix(vec3(1.), arc(biais * 1.5 + q.y * .3), .7);
      c += arcs * (large * (.35 + 1.1 * eclat) + halo * eclat * .5) * (.12 + .88 * gris) * .42 * force;
      if (dedans == 3) c += vec3(1., .78, .3) * (1. - cadre(uv, vec4(.043, .031, .957, .969), vec2(.01))) * (.05 + large * .34 + eclat * trait * .28) * force; // la bordure dorée
    }
  } else if (genre >= 5) {
    // Une reverse : la carte est imprimée sur du métal. La lumière traverse l'encre, rebondit, et en garde la couleur ; un texte noir reste noir.
    float ou = cadre(uv, corps, vec2(.012)) * (1. - cadre(uv, fenetre, rayon));
    vec2 d = r.rg * 2. - 1.; float a = atan(d.y, d.x) * .5, ecart = dot(vec2(cos(a), sin(a)), (q - lampe) * vec2(1., .8));
    bool satin = points == 4; // depuis Écarlate et Violet : ni grain ni éclat, un ton sur ton très doux qu'une large lueur traverse
    if (satin) a = .5 + (a - .5) * .12, ecart = dot(vec2(cos(a), sin(a)), (q - lampe) * vec2(1., .8));
    float grain = satin ? .5 : alea(floor(uv * T * 1.15)), fin = satin ? .5 : bruit(uv * T / 2.3);
    float lueur = bande(ecart, .24) + .55 * bande(abs(ecart) - .66, .2);
    // Les arcs-en-ciel du film : des raies étroites, en biais, qui filent quand on l'incline.
    float biais = dot(q, vec2(.8, .6)) * 2.1 + (penche.x + penche.y * .7) * 1.7 + a * .1;
    float raies = pow(.5 + .5 * sin(biais * 9.4 + sin(biais * 3.7) * 1.6), 5.);
    vec3 couleurs = arc(biais * 1.55 + q.y * .5);
    float ton = (r.b - .5) * 2.;
    float k = (.72 + lueur * .46 * (.78 + .44 * grain)) * (1. + ton * contraste) * (.93 + .14 * fin);
    if (satin) k = (.84 + .17 * bande(ecart, .42) + .07 * bande(abs(ecart) - .8, .3)) * (1. + ton * .5);
    vec3 metal = encre * (k < 1. ? k : 1. + .38 * (1. - exp((1. - k) * 1.6))); // un éclat trop fort mangerait le texte
    metal *= mix(vec3(1.), .55 + .95 * couleurs, irise * .78 * (.35 + .65 * max(raies, lueur * .5)));
    if (satin) metal += mix(vec3(1.), couleurs, .3) * bande(ecart, .3) * .035 * (.2 + .8 * gris);
    else metal += (mix(vec3(1.), couleurs, min(irise * 2., .85)) * irise * raies * (.45 + lueur) * .33 + lueur * .055 * (.7 + .6 * grain)) * (.1 + .9 * gris) * (1. + ton * contraste * 1.5);
    if (voile == 1) metal *= .9; // posée en produit sur l'image : elle fonce, elle teinte, et le texte reste noir
    c = mix(c, metal, ou * force);
  } else if (points == 1) {
    // Le cosmos : de face, presque rien ; quand on l'incline, chaque point s'allume à son tour, puis s'éteint.
    float ou = dedans == 0 ? 1. : cadre(uv, fenetre, rayon);
    if (dedans == 5) ou = max(ou, 1. - cadre(uv, vec4(.05, .037, .95, .963), vec2(.02)));
    vec2 d = r.rg * 2. - 1.; float a = atan(d.y, d.x) / 6.2832 + .5;
    float tour = dot(penche, vec2(1.15, .85)) + dot(q, vec2(.5, .35)), bouge = smoothstep(.04, .5, length(penche));
    float allume = pow(.5 + .5 * cos(6.2832 * (a * 3. + tour)), 4.);
    vec3 teint = mix(vec3(1.), arc(a * 2. + tour * .6), .62);
    float vif = min(1., r.b * ou * (.1 + allume * mix(.4, 1.7, bouge))) * force;
    if (voile == 1) { float x = dot(q - lampe, vec2(.8, .6)); sortie = vec4(teint * vif + mix(vec3(1.), arc(x * 1.3 + q.y * .3), .5) * bande(x, .22) * ou * .05 * force, 1.); return; } // posés en lumière sur l'image
    c = mix(c + (1. - c) * teint * vif, teint, vif * .7 * gris); // sur un décor clair, un point se voit à sa couleur, pas à son éclat
    float x = dot(q - lampe, vec2(.8, .6)); // le film lui-même : un voile très pâle
    c += mix(vec3(1.), arc(x * 1.3 + q.y * .3), .5) * bande(x, .22) * ou * (.15 + .85 * gris) * .07 * force;
  } else if (points == 3) {
    // « Mirage », depuis Écarlate et Violet : quelques filets de lumière, couchés et effilés, où l'arc-en-ciel se lit dans l'épaisseur. Ils montent et descendent quand on incline la carte, derrière le Pokémon et sur la bordure.
    bool penchee = dedans == 0; // une carte ex : des filets en biais sur toute la carte, et une fine poudre d'étoiles
    float bord = 1. - cadre(uv, vec4(.04, .029, .96, .971), vec2(.012));
    float ou = penchee ? .8 : max(cadre(uv, fenetre, rayon) * smoothstep(.1, .6, r.b), bord * .55);
    vec2 v = penchee ? mat2(.88, .47, -.47, .88) * q : q;
    float fibre = bruit(vec2(v.x * 9. + 3., v.y * 210.)) * .6 + bruit(vec2(v.x * 26., v.y * 90. + 9.)) * .4; // la lumière accroche le film par fibres
    vec3 somme = vec3(0.); float total = 0.;
    for (int i = 0; i < 8; i++) {
      vec2 g = vec2(float(i), contraste * 37.);
      float h = alea(g), m = alea(g + 5.3), n = alea(g + 11.7), s = alea(g + 23.1);
      float y = (fract((float(i) + h * .8) / 8. + penche.y * (.5 + .25 * m) + penche.x * (.16 + .2 * n)) - .5) * 1.7;
      float x = v.x - (m - .5) * .9 - penche.x * (s - .3) * .7, long_ = .16 + .2 * n;
      float taille = exp(-x * x / (long_ * long_)), epais = (.015 + .034 * h * h) * (.35 + .65 * taille);
      float d = v.y - y - x * (s - .5) * .07;
      float trait = exp(-d * d / (epais * epais)) * taille * (.35 + .9 * fibre) * (.55 + .45 * s);
      somme += mix(vec3(1.), arc(d / epais * .2 + n + x * .35), .82) * trait; total += trait;
    }
    vec3 lueur = mix(vec3(1.), arc(v.y * .8 + v.x * .35 + contraste + penche.y * .6 + penche.x * .4), .8); // entre les filets, une teinte à peine visible
    c *= mix(vec3(1.), .82 + .36 * lueur, ou * .8 * min(1., force * 1.5));
    c += somme * ou * (.25 + .75 * sqrt(gris)) * (penchee ? 1. : 1.15) * force * (1. - .4 * gris);
    if (penchee) {
      float taille = max(3.4, 1.7 * fwidth(uv.x * T.x));
      vec3 p = grains(taille * 1.5, (lampe - q) * 1.05, .09);
      c += mix(vec3(1.), arc(p.z), .4) * p.x * .42 * (.35 + .65 * gris) * force;
    }
  } else {
    // Un film : il ne renvoie la lumière que dans le sens où il est orienté.
    float ou = dedans == 1 ? cadre(uv, fenetre, rayon) : dedans == 2 ? cadre(uv, vec4(.037, .027, .963, .973), vec2(.012)) : 1.;
    vec2 d = r.rg * 2. - 1.; float a = atan(d.y, d.x) * .5;
    vec2 sens = vec2(cos(a), sin(a));
    float ecart = dot(sens, (q - lampe) * vec2(1., .8)) + .1 * sin(a * 2.);
    float allume = genre == 4 ? .16 + bande(ecart, .2) + .7 * bande(abs(ecart) - .62, .17) : .1 + .95 * halo + .5 * bande(dot(q, vec2(.7, .7)) - dot(lampe, vec2(.7, .7)) - .5, .2);
    vec3 film = mix(vec3(1.), arc(ecart * 1.5 + a * .32 + q.y * .25 + penche.x * .6), genre == 4 ? .72 : .6);
    float f = ou * r.b * force;
    c = mix(c, c * .86 + .03, f * .8);
    c += film * allume * f * (.12 + .88 * pow(gris, .8)) * .72;
  }
  c *= .94 + .1 * halo; c += vec3(1., .985, .96) * .035 * halo; // le vernis
  sortie = vec4(voile == 1 && genre < 5 ? max(c - encre, 0.) * (dedans >= 3 ? .85 : .55) : c, 1.);
}`;

/** Une carte imprimée en largeur est redressée, comme à l'écran. */
function redresser(i) {
  if (i.naturalWidth <= i.naturalHeight) return i;
  const t = document.createElement('canvas'); [t.width, t.height] = [i.naturalHeight, i.naturalWidth];
  const g = t.getContext('2d'); g.translate(0, t.height); g.rotate(-Math.PI / 2); g.drawImage(i, 0, 0);
  return t;
}
const lireImage = (url) => new Promise((ok, non) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.decoding = 'async'; i.onload = () => ok(redresser(i)); i.onerror = () => non(new Error('image illisible')); i.src = url; });

/** Dans quel sens vont les traits du dessin, en 92 × 128 points : chaque sillon les longe. Là où l'image est unie, il tourne lentement. Un angle doublé, en rouge et vert. */
export function orienter(pixels, l, h, hasard) {
  const n = l * h;
  const gris = Float32Array.from({ length: n }, (_, i) => (pixels[i * 4] * .3 + pixels[i * 4 + 1] * .59 + pixels[i * 4 + 2] * .11) / 255);
  const flou = (s, r) => { // une moyenne glissante, deux fois : presque une gaussienne
    for (let tour = 0; tour < 2; tour++) for (const [pas, long, autres, saut] of [[1, l, h, l], [l, h, l, 1]]) {
      const t = new Float32Array(long);
      for (let a = 0; a < autres; a++) { for (let i = 0; i < long; i++) { let v = 0; for (let k = -r; k <= r; k++) v += s[a * saut + Math.max(0, Math.min(long - 1, i + k)) * pas]; t[i] = v / (2 * r + 1); } for (let i = 0; i < long; i++) s[a * saut + i * pas] = t[i]; }
    }
    return s;
  };
  flou(gris, 1);
  const [xx, yy, xy] = [0, 1, 2].map(() => new Float32Array(n));
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    const v = (a, b) => gris[Math.max(0, Math.min(h - 1, b)) * l + Math.max(0, Math.min(l - 1, a))];
    const [gx, gy, i] = [v(x + 1, y) - v(x - 1, y), v(x, y + 1) - v(x, y - 1), y * l + x];
    xx[i] = gx * gx; yy[i] = gy * gy; xy[i] = gx * gy;
  }
  for (const s of [xx, yy, xy]) flou(s, 3);
  const [p1, p2, p3] = [hasard() * 6, hasard() * 6, hasard() * 6];
  const [cx, cy] = [xx, yy].map(() => new Float32Array(n));
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    const i = y * l + x;
    const e = xx[i] + yy[i];
    // Le long du trait : à angle droit de la pente, donc l'angle doublé change de signe.
    const [c, s] = [-(xx[i] - yy[i]), -2 * xy[i]];
    const sur = Math.hypot(c, s) / (e + 1e-4) * Math.min(1, e * 260);
    const u = Math.sin(x / l * 5 + p1) + Math.sin(y / h * 6 + p2) + Math.sin((x / l + y / h) * 4 + p3);
    const k = (1 - Math.min(1, sur)) * .42;
    const m = Math.hypot(c, s) || 1;
    cx[i] = c / m * sur + Math.cos(u * 1.7) * k; cy[i] = s / m * sur + Math.sin(u * 1.7) * k;
  }
  flou(cx, 2); flou(cy, 2);
  return Uint8Array.from({ length: n * 4 }, (_, j) => { const i = j >> 2; const m = Math.hypot(cx[i], cy[i]) || 1; return [cx[i] / m * 127.5 + 127.5, cy[i] / m * 127.5 + 127.5, 128, 255][j & 3]; });
}

/** Une carte dorée sur toute sa bordure : les secrètes d'Épée et Bouclier sont arc-en-ciel ou en or, sous la même rareté. */
function doree(pixels, l, h) {
  let [or, tout] = [0, 0];
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    if (x > 5 && x < l - 6 && y > 5 && y < h - 6) continue;
    const i = (y * l + x) * 4;
    const [r, v, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
    tout++; if (r > 130 && r - b > 45 && r >= v && v > b && v / r > .66) or++;
  }
  return or / tout > .6;
}

/**
 * Le décor derrière le Pokémon, en 92 × 128 points : 1 sur le fond, 0 sur lui. Un film dans l'illustration ne brille que là.
 * `envers` : l'inverse, pour un film posé sur le Pokémon lui-même. On part des bords de la fenêtre et on avance : chaque trait franchi éloigne. Ce qui reste loin, c'est le Pokémon.
 */
export function fondDe(pixels, l, h, [x0, y0, x1, y1], envers = false) {
  const [a, b, c, d] = [Math.ceil(x0 * l), Math.ceil(y0 * h), Math.floor(x1 * l) - 1, Math.floor(y1 * h) - 1];
  const loin = new Float32Array(l * h).fill(Infinity);
  const seaux = Array.from({ length: 400 }, () => []); // une file à godets : plus simple qu'un tas, et aussi vite
  const poser = (i, exact) => { const v = Math.fround(exact); /* arrondi comme dans `loin` : sinon la même distance paraît toujours plus courte, et on n'en finit pas */ if (v < loin[i]) { loin[i] = v; seaux[Math.min(399, Math.floor(v * 40))].push(i); } };
  for (let x = a; x <= c; x++) poser(b * l + x, 0);
  for (let y = b; y <= b + (d - b) * .6; y++) { poser(y * l + a, 0); poser(y * l + c, 0); }
  for (const seau of seaux) for (let k = 0; k < seau.length; k++) {
    const i = seau[k]; const [x, y] = [i % l, Math.floor(i / l)];
    for (const [u, v] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (u < a || u > c || v < b || v > d) continue;
      const j = v * l + u;
      const ecart = (Math.abs(pixels[i * 4] - pixels[j * 4]) + Math.abs(pixels[i * 4 + 1] - pixels[j * 4 + 1]) + Math.abs(pixels[i * 4 + 2] - pixels[j * 4 + 2])) / 765;
      poser(j, loin[i] + .012 + Math.max(0, ecart - .025) * 2.4);
    }
  }
  // Le seuil se règle sur chaque image : le fond, c'est à peu près la moitié la plus proche des bords.
  const tous = []; for (let y = b; y <= d; y++) for (let x = a; x <= c; x++) tous.push(loin[y * l + x]);
  const seuil = tous.sort((m, n) => m - n)[Math.floor(tous.length * .55)] || 1;
  return Uint8ClampedArray.from({ length: l * h * 4 }, (_, j) => { const k = j & 3; if (k < 2 || k === 3) return 255; const v = Math.max(0, Math.min(1, 2.1 - loin[j >> 2] / seuil * 1.4)); return 255 * (.04 + .96 * (envers ? 1 - v : v)); });
}

let DECORS = {}; // voir decors.js, lu seulement s'il en faut un
/** Le même masque que `fondDe`, mais calculé d'avance, pour une image qui ne se laisse pas lire. Rien si la carte n'y est pas. */
function decorGarde(id, l, h, [x0, y0, x1, y1], envers) {
  if (!DECORS[id]) return null;
  const bits = atob(DECORS[id]);
  return Uint8ClampedArray.from({ length: l * h * 4 }, (_, j) => {
    if ((j & 3) !== 2) return 255;
    const [x, y] = [(j >> 2) % l, Math.floor((j >> 2) / l)];
    const [a, b] = [Math.floor(((x + .5) / l - x0) / (x1 - x0) * 40), Math.floor(((y + .5) / h - y0) / (y1 - y0) * 22)];
    if (a < 0 || a > 39 || b < 0 || b > 21) return envers ? 255 : 10;
    const n = b * 40 + a; const fond = bits.charCodeAt(n >> 3) >> (7 - (n & 7)) & 1;
    return fond === (envers ? 0 : 1) ? 255 : 10;
  });
}

let moteur; // un seul pour toutes les cartes : un navigateur n'en accorde que quelques-uns
function allumer() {
  const toile = document.createElement('canvas');
  const gl = toile.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const programme = (fragment) => {
    const p = gl.createProgram();
    for (const [sorte, source] of [[gl.VERTEX_SHADER, SOMMETS], [gl.FRAGMENT_SHADER, fragment]]) { const s = gl.createShader(sorte); gl.shaderSource(s, source); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    const ou = new Map();
    return { p, u: (nom) => { if (!ou.has(nom)) ou.set(nom, gl.getUniformLocation(p, nom)); return ou.get(nom); } };
  };
  const [semence, passage, pente, lumiere] = [SEMENCE, PASSAGE, PENTE, LUMIERE].map(programme);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const texture = (l, h, source = null, fin = false) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    if (source instanceof Uint8Array || !source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, l, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, source); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, fin ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (fin) gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  };
  const cadre = gl.createFramebuffer();
  const vers = (t) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? cadre : null); if (t) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.viewport(0, 0, L, H); } };
  const dessiner = (prog, textures, valeurs, sens = 1) => {
    gl.useProgram(prog.p); gl.uniform2f(prog.u('sens'), 1, sens);
    textures.forEach(([nom, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(prog.u(nom), i); });
    for (const [nom, v, entier] of valeurs) if (entier) gl.uniform1i(prog.u(nom), v); else if (Array.isArray(v)) gl[`uniform${v.length}f`](prog.u(nom), ...v); else gl.uniform1f(prog.u(nom), v);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const petit = document.createElement('canvas'); [petit.width, petit.height] = [92, 128];
  const g = petit.getContext('2d', { willReadFrequently: true });

  /** Le relief d'une carte, et tout ce qu'il faut pour l'éclairer. */
  function preparer(image, c, kind) {
    let f = finition(c, kind);
    const hasard = graine(c.id ?? c.name);
    if (image) g.drawImage(image, 0, 0, 92, 128); else { g.fillStyle = '#888'; g.fillRect(0, 0, 92, 128); }
    const { data } = g.getImageData(0, 0, 92, 128);
    if (f.secrete && doree(data, 92, 128)) f = { genre: 'or' };
    const carte = image ? texture(0, 0, image, true) : texture(1, 1);
    const fenetre = fenetreDe(c) ?? [2, 2, 3, 3]; // une énergie de base n'en a pas : hors de la carte
    const rayon = /^ecard/.test(c.setId) && fenetre[1] > .1 ? [.15, .02] : [.004, .004]; // les cartes de l'e-Reader ont une fenêtre ronde à gauche
    const jeter = [carte];
    let relief;
    const genre = { alt: 0, full: 1, or: 2, ar: 3, brillante: f.motif ? 4 : 3, holo: 4, reverse: f.dedans ? 4 : 5, reimpression: 0 }[f.genre] ?? 3;
    if (genre <= 2) {
      relief = texture(L, H, null, true);
      if (genre !== 1) { // l'or est gravé comme une alternative
        const champ = texture(92, 128, orienter(data, 92, 128, hasard));
        let [a, b] = [texture(L, H), texture(L, H)];
        vers(a); dessiner(semence, [], []);
        for (let k = 0; k < 8; k++) for (const travers of [1, 0]) { vers(b); dessiner(passage, [['avant', a], ['champ', champ]], [['pas', PAS], ['travers', travers, true]]); [a, b] = [b, a]; }
        vers(relief); dessiner(pente, [['avant', a], ['champ', champ]], [['genre', 0, true], ['pas', PAS]]);
        vers(null);
        for (const t of [a, b, champ]) gl.deleteTexture(t);
      } else { vers(relief); dessiner(pente, [['avant', carte], ['champ', carte]], [['genre', genre, true], ['pas', 7.4]]); vers(null); }
      gl.bindTexture(gl.TEXTURE_2D, relief); gl.generateMipmap(gl.TEXTURE_2D);
    } else {
      const film = document.createElement('canvas'); [film.width, film.height] = [L, H];
      const dessin = film.getContext('2d');
      (MOTIFS[f.motif] ?? MOTIFS.uni)(dessin, hasard, f.type ? FORMES[f.type] : f.energie ? ETOILE : BALLE, f.type ?? '-');
      const masque = (f.dedans || f.contour || f.autour) && (image ? fondDe(data, 92, 128, fenetre, f.coeur || f.autour) : decorGarde(c.id, 92, 128, fenetre, f.coeur || f.autour));
      if (kind === 'swirl') { const r = 58 + hasard() * 20; galaxie(dessin, hasard, ...placeLibre(hasard, fenetre[0] < 1 ? fenetre : [.1, .1, .9, .5], masque, r), r); }
      if (masque) { // le film passe derrière le Pokémon
        const fondu = document.createElement('canvas'); [fondu.width, fondu.height] = [92, 128];
        if (f.contour) for (let i = 0; i < 92 * 128; i++) { const [x, y] = [i % 92, Math.floor(i / 92)]; if (x < 7 || x > 84 || y < 7 || y > 120) masque[i * 4 + 2] = 255; }
        fondu.getContext('2d').putImageData(new ImageData(masque, 92, 128), 0, 0);
        dessin.globalCompositeOperation = 'multiply'; dessin.imageSmoothingQuality = 'high'; dessin.drawImage(fondu, 0, 0, L, H);
      }
      relief = texture(0, 0, film, true);
    }
    jeter.push(relief);
    const dedans = f.dedans ? 1 : f.autour ? 2 : f.contour ? 5 : f.doree ? 3 : f.genre === 'reimpression' ? 4 : 0;
    const force = { alt: .5, full: .6, or: .7, ar: .5, brillante: f.motif === 'cosmos' ? .85 : .5, holo: f.autour ? .4 : 1, reverse: 1, reimpression: .62 }[f.genre] ?? 0;
    const corps = f.bord ? [-1, -1, 2, 2] : [.037, .027, .963, .973];
    const [irise, contraste] = [f.irise ?? .05, f.motif === 'mirage' ? hasard() : f.motif === 'feux' ? .62 : .8]; // pour un « Mirage », ce nombre place ses filets
    return { f, voile: image ? '' : genre >= 5 ? ' s-voile s-encre' : f.motif === 'cosmos' ? ' s-voile s-points' : ' s-voile', jeter: () => jeter.forEach((t) => gl.deleteTexture(t)),
      rendre(vue, penche, decale) {
        const { width: l, height: h } = vue.canvas;
        if (toile.width < l || toile.height < h) { toile.width = Math.max(toile.width, l); toile.height = Math.max(toile.height, h); }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, toile.height - h, l, h);
        dessiner(lumiere, [['carte', carte], ['relief', relief]], [['penche', penche], ['decale', decale], ['fenetre', fenetre], ['corps', corps], ['rayon', rayon], ['irise', irise], ['contraste', contraste], ['genre', genre, true], ['dedans', dedans, true], ['points', f.motif === 'cosmos' ? 1 : genre === 0 && /^me/.test(c.setId) ? 2 : f.motif === 'mirage' ? 3 : f.genre === 'reverse' && /^(sv|me|30th)/.test(c.setId) ? 4 : 0, true], ['force', force], ['voile', image ? 0 : 1, true]], -1);
        vue.drawImage(toile, 0, 0, l, h, 0, 0, l, h);
      } };
  }
  const gardes = new Map(); // carte → promesse de sa matière
  toile.addEventListener('webglcontextlost', () => { moteur = undefined; }); // la prochaine carte en allumera un autre
  return { perdu: () => gl.isContextLost(), chercher(c, kind, url) {
    const cle = `${url}|${kind}|${c.id}`;
    if (!gardes.has(cle)) {
      const p = (/^https:\/\/www\.pokepedia\.fr/.test(url) ? import('./decors.js').then((m) => { DECORS = m.DECORS; return null; }, () => null) : lireImage(url).catch(() => null)).then((i) => preparer(i, c, kind));
      p.catch(() => gardes.delete(cle));
      gardes.set(cle, p);
    }
    const p = gardes.get(cle); gardes.delete(cle); gardes.set(cle, p); // la plus récente à la fin
    return p;
  }, oublier(enVue) { for (const [cle, p] of gardes) { if (gardes.size <= GARDES) break; if (enVue.has(p)) continue; gardes.delete(cle); p.then((m) => m.jeter(), () => {}); } } };
}

const enVue = new Map(); // matière → combien de vues s'en servent

/** La matière d'une petite image, dans une liste : peinte une fois, sous une lumière fixe, puis laissée là. */
export function figer(boite, c, { kind, url, pose = [.34, .2] }) {
  const m = poserMatiere(boite, c, { kind, url, prete: (f) => { if (f?.genre !== 'mate') m.pencher(...pose); requestAnimationFrame(() => requestAnimationFrame(() => m.fermer())); } });
}
/**
 * Pose la matière d'une carte sur son image. `boite` : le « .visuel » qui contient l'image ; `url` : l'image à lire.
 * Rend { pencher(x, y), fermer() } : x et y de -1 à 1, comment on la tient. Tant qu'elle n'est pas prête, ou si l'image ne se laisse pas lire, l'image ordinaire reste.
 */
export function poserMatiere(boite, c, { kind = '', url, decale = [0, 0], prete = () => {} }) {
  let [matiere, promesse, vue, attend, ferme] = [null, null, null, 0, false];
  let ici = [0, 0];
  const dessiner = () => { attend = 0; if (!ferme && matiere && vue) matiere.rendre(vue, ici, decale); };
  const demander = () => { attend ||= requestAnimationFrame(dessiner); };
  (async () => {
    if (finition(c, kind).genre === 'mate' && !decale.some(Boolean)) { prete({ genre: 'mate' }); return; }
    if (moteur === undefined || moteur?.perdu()) { try { moteur = allumer(); } catch (e) { console.warn(e); moteur = null; } }
    if (!moteur) throw new Error('pas de carte graphique');
    promesse = moteur.chercher(c, kind, url);
    enVue.set(promesse, (enVue.get(promesse) ?? 0) + 1);
    moteur.oublier(enVue);
    const m = await promesse;
    if (ferme) return;
    const canvas = document.createElement('canvas');
    canvas.className = `s-matiere${m.voile}`; canvas.setAttribute('aria-hidden', 'true');
    boite.append(canvas);
    const mesurer = () => { const l = Math.round(Math.min(L * 1.35, (boite.offsetWidth || 240) * Math.min(3, devicePixelRatio || 1))); if (canvas.width !== l) { canvas.width = l; canvas.height = Math.round(l * 1.3755); demander(); } };
    mesurer();
    const taille = new ResizeObserver(mesurer); taille.observe(boite);
    fermetures.push(() => taille.disconnect());
    vue = canvas.getContext('2d', { alpha: false });
    matiere = m;
    if (m.voile && decale.some(Boolean)) boite.querySelector('img')?.style.setProperty('translate', decale.map((v) => `${(v * 100).toFixed(2)}%`).join(' '));
    dessiner();
    prete(m.f);
  })().catch(() => { if (!ferme) { boite.classList.add('s-sans-matiere'); prete(null); } });
  const fermetures = [];
  return {
    pencher(x, y) { ici = [x, y]; if (matiere) demander(); },
    fermer() { ferme = true; fermetures.forEach((f) => f()); if (promesse) { const n = enVue.get(promesse) - 1; if (n > 0) enVue.set(promesse, n); else enVue.delete(promesse); } },
  };
}
