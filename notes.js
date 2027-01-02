// Les notes de gradation du simulateur : quatre sociétés, leurs labels, les sous-notes et les défauts d'une carte notée. Sert au serveur comme à la page.
// Une note s'écrit « 9 » chez PSA, « PCA 9.5 », « CCC 10 Gold » ou « Collect Aura 10 Perfect » ailleurs : une ancienne version de ColleMon la garde telle quelle.

export const SOCIETES = ['PSA', 'PCA', 'CCC', 'Collect Aura'];
/** Les barèmes : les notes possibles, de la plus basse à la plus haute. Un 9,5 n'existe pas chez PSA, un 8,5 que chez CCC. */
const ECHELLES = { PSA: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], PCA: [1, 2, 3, 4, 5, 6, 7, 8, 9, 9.5, 10], CCC: [1, 2, 3, 4, 5, 6, 7, 8, 8.5, 9, 9.5, 10], 'Collect Aura': [1, 2, 3, 4, 5, 6, 7, 8, 9, 9.5, 10] };
/** Quatre fois 10 : le label noir de PCA (sa note 10+) et de CCC, le Perfect de Collect Aura. */
const SOMMETS = { PCA: '10+', CCC: '10 Black', 'Collect Aura': '10 Perfect' };

/** « CCC 10 Gold » → { societe, note: « 10 », label: « Gold », valeur: 10 } */
export function lireNote(grade) {
  const m = /^(?:(PSA|PCA|CCC|Collect Aura) )?(\d+(?:\.\d)?)(\+?)(?: (Gold|Black|Perfect))?$/.exec(grade ?? '');
  if (!m) return { societe: 'PSA', note: String(grade ?? ''), label: '', valeur: 0 };
  return { societe: m[1] ?? 'PSA', note: m[2] + m[3], label: m[4] ?? (m[3] ? 'Black' : ''), valeur: Number(m[2]) };
}
const virgule = (note) => note.replace('.', ',');
/** « PSA 9 », « PCA 10+ », « CCC 10 Gold Label », « Collect Aura 10 Perfect » */
export function nomNote(grade) {
  const { societe, note, label } = lireNote(grade);
  return `${societe} ${virgule(note)}${label === 'Gold' || (label === 'Black' && societe === 'CCC') ? ` ${label} Label` : label === 'Perfect' ? ' Perfect' : ''}`;
}
export const estDix = (grade) => lireNote(grade).valeur === 10;
/** Pour ranger les notes : un label passe devant un 10 simple. */
export const rangNote = (grade) => { const { valeur, label } = lireNote(grade); return valeur + ({ Gold: .1, Black: .2, Perfect: .2 }[label] ?? 0); };
/** La fête que mérite une note : 4 pour un label, 3 pour un 10, 2 pour un 9 ou un 9,5, 1 pour un 8. */
export const eclatDe = (grade) => { const { valeur, label } = lireNote(grade); return label ? 4 : valeur === 10 ? 3 : valeur >= 9 ? 2 : valeur >= 8 ? 1 : 0; };

// --- Le hasard, toujours le même pour une même carte ----------------------------

export function hasardDe(graine) {
  let x = 2166136261;
  for (const c of String(graine)) x = Math.imul(x ^ c.charCodeAt(0), 16777619);
  return () => { x = x + 0x6d2b79f5 | 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = t + Math.imul(t ^ (t >>> 7), 61 | t) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// --- Les sous-notes --------------------------------------------------------------

export const CRITERES = ['centrage', 'coins', 'bords', 'surface'];
/**
 * La note finale d'après les quatre sous-notes [centrage, coins, bords, surface]. Ce n'est pas une moyenne : elle part de la plus basse, et monte d'un cran si un seul critère est à ce niveau.
 * Règles de PCA, CCC et Collect Aura relevées en décembre 2026 (kolektcg.com et graalia.app). PSA ne publie pas de sous-notes : les siennes restent cachées, et son 10 pardonne un seul petit défaut, jamais deux.
 */
export function noteFinale(societe, sous) {
  const echelle = ECHELLES[societe];
  const prefixe = societe === 'PSA' ? '' : `${societe} `;
  const dix = sous.filter((n) => n === 10).length;
  const bas = Math.min(...sous);
  if (dix === 4) return prefixe + (SOMMETS[societe] ?? '10');
  if (societe === 'PSA' ? dix === 3 && bas === 9 : (dix === 3 && (bas === 9.5 || (sous[0] === 9 && societe !== 'Collect Aura'))) || (dix === 2 && societe !== 'PCA' && sous.filter((n) => n === 9.5).length === 2)) return `${prefixe}10${societe === 'CCC' && dix === 3 && bas === 9.5 ? ' Gold' : ''}`;
  const seul = sous.filter((n) => n === bas).length === 1;
  return prefixe + (seul ? Math.min(societe === 'PSA' ? 9 : 9.5, echelle[echelle.indexOf(bas) + 1]) : bas);
}
/** Quatre sous-notes qui donnent cette note. */
export function sousNotes(grade, hasard) {
  const { societe, valeur } = lireNote(grade);
  const echelle = ECHELLES[societe];
  const i = Math.max(0, echelle.indexOf(valeur));
  const choix = echelle.slice(Math.max(0, i - 2), i + 4);
  const poids = choix.map((n) => 1 / (1 + 1.4 * Math.abs(echelle.indexOf(n) - i)));
  const tirer = () => { let u = hasard() * poids.reduce((a, b) => a + b); return choix.find((_, k) => (u -= poids[k]) < 0) ?? choix.at(-1); };
  for (let essai = 0; essai < 4000; essai++) {
    const sous = CRITERES.map(tirer);
    if (societe === 'CCC') sous[0] = Math.max(8, sous[0]); // CCC ne descend jamais le centrage sous 8
    if (noteFinale(societe, sous) === grade) return sous;
  }
  return CRITERES.map(() => valeur);
}

// --- Les défauts -----------------------------------------------------------------

const GRAVITES = { 10: [], 9.5: [1], 9: [2], 8.5: [2, 1], 8: [2, 2], 7: [3, 2], 6: [3, 2, 2], 5: [3, 3, 2], 4: [3, 3, 3], 3: [3, 3, 3, 2], 2: [3, 3, 3, 3], 1: [3, 3, 3, 3] };
const ECARTS = { 10: [0, 4], 9.5: [5, 7], 9: [8, 11], 8.5: [12, 14], 8: [14, 17], 7: [18, 21], 6: [22, 25], 5: [26, 29], 4: [30, 33] }; // de combien le plus grand bord dépasse 50 %
const TYPES = {
  coins: { 1: ['micro-point'], 2: ['coin-blanchi'], 3: ['coin-emousse'] },
  bords: { 1: ['eclat'], 2: ['lisere'], 3: ['bord-ecaille'] },
  surface: { 1: ['ligne', 'micro-rayures', 'point'], 2: ['rayure', 'micro-rayures'], 3: ['pli', 'rayure-profonde'] },
};
export const NOMS = {
  'micro-point': 'Micro-point blanc', 'coin-blanchi': 'Coin blanchi', 'coin-emousse': 'Coin émoussé', eclat: 'Petit éclat', lisere: 'Bord blanchi', 'bord-ecaille': 'Bord écaillé',
  ligne: 'Ligne d’impression', 'micro-rayures': 'Micro-rayures', point: 'Point d’impression', rayure: 'Rayure', 'rayure-profonde': 'Rayure profonde', pli: 'Pli',
};

/** Où c'est, en mots. */
export function endroit({ critere, x, y }) {
  const [v, l] = [y < .5 ? 'haut' : 'bas', x < .5 ? 'à gauche' : 'à droite'];
  if (critere === 'coins') return `en ${v} ${l}`;
  if (critere === 'bords') return x < .03 || x > .97 ? `${l}, vers le ${y < .34 ? 'haut' : y > .66 ? 'bas' : 'milieu'}` : `en ${v}, ${x < .34 ? 'à gauche' : x > .66 ? 'à droite' : 'au milieu'}`;
  return `${y < .34 ? 'en haut' : y > .66 ? 'en bas' : 'au milieu'}${x < .34 ? ', à gauche' : x > .66 ? ', à droite' : ''}`;
}

/**
 * L'examen d'une carte notée : `sous`, ses sous-notes ; `centre`, son centrage [% à gauche, % en haut] ; `defauts` : [{ critere, type, face, x, y, angle, taille, gravite, graine }], x et y de 0 à 1 depuis le coin en haut à gauche.
 * `copie` distingue deux exemplaires de la même carte avec la même note.
 */
export function examenDe({ id, kind = '', grade, copie = 0, graine, fin }) {
  if (graine) return etatDe(graine, grade, fin);
  const hasard = hasardDe(`${id}|${kind}|${grade}|${copie}`);
  const sous = sousNotes(grade, hasard);
  const entre = (a, b) => a + (b - a) * hasard();
  const un = (liste) => liste[Math.floor(hasard() * liste.length)];
  const [mini, maxi] = ECARTS[sous[0]] ?? [34, 38];
  const fort = Math.round(entre(mini, maxi)) * (hasard() < .5 ? -1 : 1);
  const faible = Math.round(entre(0, Math.abs(fort) * .6)) * (hasard() < .5 ? -1 : 1);
  const centre = (hasard() < .6 ? [fort, faible] : [faible, fort]).map((n) => 50 + n);
  const defauts = [];
  const libre = (face, x, y) => defauts.every((d) => d.face !== face || Math.hypot(d.x - x, (d.y - y) * 1.38) > .2);
  CRITERES.slice(1).forEach((critere, i) => {
    for (const gravite of GRAVITES[sous[i + 1]] ?? []) {
      let d;
      for (let essai = 0; essai < 30; essai++) {
        const face = hasard() < (critere === 'surface' ? .78 : .3) ? 'recto' : 'verso';
        const [x, y] = critere === 'coins' ? [un([0, 1]), un([0, 1])] : critere === 'surface' ? [entre(.2, .8), entre(.16, .84)]
          : hasard() < .6 ? [un([0, 1]), entre(.2, .8)] : [entre(.22, .78), un([0, 1])];
        d = { critere, type: un(TYPES[critere][gravite]), face, x, y, angle: Math.round(entre(-70, 70)), taille: entre(.8, 1.2), gravite, graine: Math.floor(hasard() * 1e9) };
        if (libre(face, x, y)) break;
      }
      defauts.push(d);
    }
  });
  return { sous, centre, defauts };
}

/**
 * L'état d'une carte dont on connaît la `graine` : ses défauts sont les mêmes avant l'envoi et pendant l'examen, chez n'importe quelle société. Seule leur gravité suit la note.
 * Ses points faibles, l'endroit de chaque défaut et le côté du décentrage ne dépendent que de la graine. `fin` : de 0, la plus belle des cartes qui auraient cette note chez PSA, à 1, la plus marquée.
 */
function etatDe(graine, grade, fin = .5) {
  const { valeur } = lireNote(grade);
  const ampleur = valeur === 10 ? .62 + .4 * fin : valeur >= 9 ? .8 + .42 * fin : .95 + .3 * fin; // le défaut d'un 10 se voit à peine
  const de = (quoi) => hasardDe(`${graine}|${quoi}`);
  const tirees = sousNotes(grade, de('sous'));
  const fragiles = CRITERES.map((c, i) => [de(c)(), i]).sort(([a], [b]) => a - b).map(([, i]) => i); // du plus abîmé au plus sain
  let sous = [];
  tirees.toSorted((a, b) => a - b).forEach((n, k) => { sous[fragiles[k]] = n; });
  const { societe } = lireNote(grade);
  if (noteFinale(societe, sous) !== grade || (societe === 'CCC' && sous[0] < 8)) sous = tirees; // le centrage a ses propres règles
  const c = de('centre');
  const [mini, maxi] = ECARTS[sous[0]] ?? [34, 38];
  const fort = Math.round(mini + (maxi - mini) * c()) * (c() < .5 ? -1 : 1);
  const faible = Math.round(Math.abs(fort) * .6 * c()) * (c() < .5 ? -1 : 1);
  const centre = (c() < .6 ? [fort, faible] : [faible, fort]).map((n) => 50 + n);
  const defauts = CRITERES.slice(1).flatMap((critere, i) => (GRAVITES[sous[i + 1]] ?? []).map((gravite, j) => {
    const h = de(`${critere}${j}`);
    const entre = (a, b) => a + (b - a) * h();
    const cote = () => (h() < .5 ? 0 : 1);
    const face = h() < (critere === 'surface' ? .78 : .5) ? 'recto' : 'verso';
    const [x, y] = critere === 'coins' ? [cote(), cote()] : critere === 'surface' ? [entre(.2, .8), entre(.16, .84)] : h() < .6 ? [cote(), entre(.2, .8)] : [entre(.22, .78), cote()];
    const types = TYPES[critere][gravite];
    return { critere, type: types[Math.floor(h() * types.length)], face, x, y, angle: Math.round(entre(-70, 70)), taille: ampleur * entre(.94, 1.06), gravite, graine: Math.floor(h() * 1e9) };
  })).filter((d, i, l) => !l.slice(0, i).some((x) => x.critere === d.critere && x.face === d.face && Math.hypot(x.x - d.x, x.y - d.y) < .06)); // jamais deux fois au même endroit
  return { sous, centre, defauts };
}

/** Ce qu'on voit d'une carte à l'œil nu, en la tournant dans la lumière : les petits défauts échappent, la loupe du gradeur ne les manquera pas. */
export function aLOeil({ centre, defauts }) {
  const ecart = Math.max(...centre.map((n) => Math.abs(n - 50)));
  return { defauts: defauts.filter((d) => d.gravite > 2 || (d.gravite > 1 && d.taille >= .88)), decentree: ecart >= 12 ? (Math.abs(centre[0] - 50) === ecart ? (centre[0] > 50 ? 'vers la droite' : 'vers la gauche') : centre[1] > 50 ? 'vers le bas' : 'vers le haut') : null };
}

/** Combien une carte paraît abîmée, de 0 (rien à l'œil nu) à 4 (un gros défaut, comme un pli). */
export function usure(etat) {
  const { defauts, decentree } = aLOeil(etat);
  return defauts.some((d) => d.gravite > 2) ? 4 : Math.min(3, defauts.length + (decentree ? 1 : 0));
}
