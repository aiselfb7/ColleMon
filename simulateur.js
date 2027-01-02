// Ouverture de boosters et de coffrets pour de faux, payés en euros pour de faux. Un endroit à part : rien ici ne touche à la collection.
// Le portefeuille et les cartes gardées sont tenus par serveur/jeu.js ; le palmarès des tirages reste dans ce navigateur.
import { creerPaquet, manier } from './paquet.js';
import { rarete } from './raretes.js';
import { booster, dieuDe, rentable, sortes, tirer } from './tirage.js';
import { SIGNE, dollars, montant } from './monnaie.js';
import { creerPaliers, nomPalier } from './paliers.js';
import { devanture, pochette } from './pochettes.js';
import { eclatDe, examenDe, lireNote, nomNote } from './notes.js';
import { creerRetours } from './retours.js';
import { creerAmis } from './amis.js';
import { creerJoueurs } from './joueurs.js';
import { creerMarche } from './marche.js';
import { creerBoutique } from './boutique.js';
import { creerEtagere, roue } from './etagere.js';
import { creerTenue, lireEtat } from './carte3d.js';
import { creerPodium } from './podium.js';
import { creerAlbum } from './album.js';
import { figer, poserMatiere } from './matiere.js';
import { BONUS_SWIRL, finition, nomFinition, nomGenre } from './finitions.js';
import { CONFIG } from './joueurs-config.js';

const CLE = 'simulateur';
const VIDE = { boosters: 0, items: 0, chiffres: 0, depense: 0, valeur: 0, valeurChiffree: 0, dieux: {}, belles: [] };
const QUANTITES = [1, 10, 36, 100];
const MAXIMUM = 1000; // boosters d'un coup, écrits à la main ; le même dans serveur/jeu.js
/** Ce qu'on a tapé, ramené à un nombre de boosters ; rien si ce n'est pas un nombre. */
export const quantiteDe = (texte) => { const n = Math.round(Number(String(texte).replace(/\s/g, '').replace(',', '.') || NaN)); return Number.isFinite(n) ? Math.min(MAXIMUM, Math.max(1, n)) : null; };
const GARDEES = 24; // plus beaux tirages gardés
const MONTREES = 20; // au plus, cartes dévoilées une à une quand on ouvre beaucoup de boosters
const HEURE = 3_600_000;
const MODES = [['un', 'Un par un'], ['hits', 'Que les gros hits']]; // comment s'ouvrent plusieurs boosters
const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const valeurDe = (tirages) => tirages.reduce((n, t) => n + (t.carte.price?.amount ?? 0), 0);

function lireTotal() {
  try { const t = JSON.parse(localStorage.getItem(CLE)); return Array.isArray(t?.belles) ? { ...VIDE, ...t } : { ...VIDE }; } catch { return { ...VIDE }; }
}
function garderTotal(t) { try { localStorage.setItem(CLE, JSON.stringify(t)); } catch { /* navigation privée */ } }

/** `combien` illustrations au hasard, sans en revoir une avant d'avoir vu toutes les autres. `premiere` : celle qu'on a choisie pour commencer. */
export function auHasard(arts, combien, premiere, hasard = Math.random) {
  const suite = [];
  while (suite.length < combien) {
    const tour = [...arts];
    for (let i = tour.length - 1; i > 0; i--) { const j = Math.floor(hasard() * (i + 1)); [tour[i], tour[j]] = [tour[j], tour[i]]; }
    if (premiere && !suite.length) { tour.splice(tour.indexOf(premiere), 1); tour.unshift(premiere); }
    if (!tour.length) tour.push(undefined);
    suite.push(...tour);
  }
  return suite.slice(0, combien);
}

/** Le God pack ou le Demi-god pack de ce tirage, { nom, quoi, chance }, s'il en est un. */
const dieuDu = (tirage) => tirage.find((t) => t.dieu)?.dieu;

/** Ajoute au total des boosters ouverts, avec ce qu'ils ont coûté en tout (ou null) et, pour un coffret, ses cartes promo. */
export function ajouterAuTotal(total, boosters, cout, promos = null, reserve = null) {
  const tirages = [...boosters.flat(), ...(promos ?? [])];
  const valeur = valeurDe(tirages);
  const belles = [...total.belles, ...tirages.filter((t) => t.carte.price).map(({ carte: { id, name, number, image, setId, setName, official, rarity, price } }) => ({ id, name, number, image, setId, setName, official, rarity, price }))]
    .sort((a, b) => b.price.amount - a.price.amount);
  const dieux = { ...total.dieux };
  for (const b of boosters) { const d = dieuDu(b); if (d) dieux[d.nom] = (dieux[d.nom] ?? 0) + 1; }
  return {
    boosters: total.boosters + boosters.length, items: (total.items ?? 0) + (reserve ? reserve.boites : promos ? 1 : 0), valeur: total.valeur + valeur,
    chiffres: total.chiffres + (cout === null ? 0 : boosters.length), depense: total.depense + (cout ?? 0), valeurChiffree: total.valeurChiffree + (cout === null ? 0 : valeur), dieux,
    belles: belles.filter((c, i) => belles.findIndex((x) => x.id === c.id) === i).slice(0, GARDEES),
  };
}

/** Réunit les cartes identiques, les plus belles d'abord, puis les plus chères. */
export function regrouper(tirages) {
  const lots = new Map();
  for (const t of tirages) { const cle = `${t.carte.id ?? t.carte.name}|${t.reverse}|${Boolean(t.swirl)}`; const lot = lots.get(cle); if (lot) lot.n++; else lots.set(cle, { ...t, n: 1 }); }
  return [...lots.values()].sort((a, b) => b.eclat - a.eclat || (b.carte.price?.amount ?? 0) - (a.carte.price?.amount ?? 0));
}

/**
 * Les chances par rareté pour un lot de boosters `[[places, combien], …]`, la plus courante d'abord.
 * `attendu` : combien de cartes en moyenne ; `auMoins` : probabilité d'en avoir au moins une ; `p` : par booster ; `sources` : les tirages qui comptent.
 * Les God packs ont leur ligne, avec `dieu` : { nom, quoi, compte }.
 */
export function chancesDe(lot) {
  const lignes = new Map();
  const total = lot.reduce((n, [, combien]) => n + combien, 0);
  for (const [places, combien] of lot) {
    const ici = new Map();
    for (const place of places) for (const x of place.chances) {
      const raretes = [...new Set(x.cartes.map((c) => c.rarity ?? ''))].sort((a, b) => rarete(a).ordre - rarete(b).ordre);
      const cle = raretes.join('|');
      const l = ici.get(cle) ?? { raretes, p: 0, rate: 1, eclat: 0, sources: [] };
      l.p += place.n / x.sur; l.rate *= (1 - 1 / x.sur) ** place.n; l.eclat = Math.max(l.eclat, x.eclat); l.sources.push(x);
      ici.set(cle, l);
    }
    for (const d of places.dieux ?? []) ici.set(`${d.nom} : ${d.quoi}`, { raretes: [], p: d.chance, rate: 1 - d.chance, eclat: 3, sources: [], dieu: d });
    for (const [cle, l] of ici) {
      const ligne = lignes.get(cle) ?? { cle, raretes: l.raretes, dieu: l.dieu, eclat: 0, attendu: 0, rate: 1, sources: [] };
      ligne.attendu += l.p * combien; ligne.rate *= l.rate ** combien; ligne.eclat = Math.max(ligne.eclat, l.eclat); ligne.sources.push(...l.sources);
      lignes.set(cle, ligne);
    }
  }
  return [...lignes.values()].map(({ rate, ...l }) => ({ ...l, p: l.attendu / total, auMoins: 1 - rate })).sort((a, b) => b.p - a.p);
}

/** Les cartes les plus chères du lot, avec la probabilité d'en tirer au moins une. */
export function visees(lot, combien) {
  const cartes = new Map();
  for (const [places, n] of lot) {
    const ici = new Map(); // carte → la probabilité qu'un booster la contienne ; pas deux fois la même dans un booster
    for (const [part, sorte] of sortes(places)) for (const { chances, n: fois } of sorte) for (const x of chances) for (const c of x.cartes) if (c.price) ici.set(c, (ici.get(c) ?? 0) + part * Math.min(1, fois / x.sur / x.cartes.length));
    for (const [c, p] of ici) {
      const v = cartes.get(c.id) ?? { carte: c, rate: 1 };
      v.rate *= (1 - Math.min(1, p)) ** n;
      cartes.set(c.id, v);
    }
  }
  return [...cartes.values()].sort((a, b) => b.carte.price.amount - a.carte.price.amount).slice(0, combien).map(({ carte, rate }) => ({ carte, auMoins: 1 - rate }));
}

/**
 * Les chances d'un booster inventé, un palier de prix après l'autre, du plus bas au plus haut : `p`, d'y trouver au moins une carte à `from` euros ou plus ;
 * `auMoins`, d'en trouver une dans `combien` boosters ; `attendu`, combien de cartes de ce prix en moyenne.
 */
export function chancesParPrix(places, combien = 1) {
  const paliers = new Map(places.flatMap((x) => x.chances).filter((c) => c.from).map((c) => [c.from, c.eclat]));
  return [...paliers].sort(([a], [b]) => a - b).map(([from, eclat]) => {
    let [rate, attendu] = [1, 0];
    for (const { n, chances } of places) {
      const une = chances.reduce((s, c) => s + (c.from >= from ? 1 / c.sur : 0), 0);
      rate *= (1 - une) ** n;
      attendu += n * une * combien;
    }
    return { from, eclat, p: 1 - rate, auMoins: 1 - rate ** combien, attendu };
  });
}

/** Ce que valent en moyenne les cartes d'un booster inventé. */
export const valeurMoyenne = (places) => places.reduce((n, x) => n + x.n * x.chances.reduce((m, c) => m + c.cartes.reduce((s, carte, i) => s + carte.price.amount * c.parts[i], 0) / c.sur, 0), 0);

/** Des cartes qui montrent tout ce qu'un booster inventé peut contenir, de la plus chère à la moins chère : la plus chère de toutes, une au milieu de chaque palier suivant, et d'autres parmi les plus chères s'il en manque. */
export function exemples(places, combien) {
  const cher = (a, b) => b.carte.price.amount - a.carte.price.amount;
  const cartes = [...new Map(places.flatMap((x) => x.chances).flatMap((c) => c.cartes.map((carte) => [carte.id, { carte, from: c.from }]))).values()].filter((x) => x.carte.image).sort(cher);
  const milieux = [...Map.groupBy(cartes, (x) => x.from).values()].map((l) => l[l.length >> 1]);
  return [...new Set([cartes[0], ...milieux.slice(1), ...cartes])].slice(0, combien).sort(cher).map((x) => x.carte);
}

/** La série de chaque booster d'un article. Les boosters dont on ne connaît pas la série sont partagés entre celles qui sont citées. */
export function repartir(sets, boosters, hasard = Math.random) {
  const liste = sets.flatMap(({ id, count }) => Array(count).fill(id)).slice(0, boosters);
  const depart = Math.floor(hasard() * sets.length);
  for (let i = 0; liste.length < boosters; i++) liste.push(sets[(depart + i) % sets.length].id);
  return liste;
}

/** Ce qu'il y a dans le portefeuille, en euros : les mouvements, et les 5 de chaque heure écoulée. Sous zéro quand on a dépensé plus qu'on n'avait. */
export const soldeDe = (c, maintenant) => (c.cents + c.hourly * Math.max(0, Math.floor((maintenant - c.since) / HEURE))) / 100;

/** Le solde écrit, sans ses centimes à partir de 10 000 : il doit tenir en haut d'un téléphone. */
export function ecrireSolde(n) {
  return `${n < 0 ? '−' : ''}${dollars(Math.abs(n), Math.abs(n) < 10_000 ? 2 : 0)}`;
}

/** Dans combien de temps arrivent les euros de l'heure suivante. */
export function attente(c, maintenant) {
  const minutes = Math.ceil((HEURE - Math.max(0, maintenant - c.since) % HEURE) / 60_000);
  return minutes === 60 ? '1 h' : `${minutes} min`;
}

const REIMPRESSION = .5;
/** Ce qu'une carte sortie d'un booster rapporte si on la vend : comme serveur/jeu.js. */
export const reprise = (t) => (t.kind === 'promo' ? REIMPRESSION : Math.max(.02, (t.carte.price?.amount ?? 0) * (t.swirl ? BONUS_SWIRL : 1)));
/** Les cartes d'un tirage, réunies pour l'envoi : [[carte, genre, combien], …]. */
export function aRanger(tirages) {
  const lots = new Map();
  for (const t of tirages) {
    if (!t.carte.id) continue; // une promo que le catalogue ne connaît pas
    const kind = genreDe(t);
    const cle = `${t.carte.id}|${kind}`;
    const lot = lots.get(cle);
    if (lot) lot[2]++; else lots.set(cle, [t.carte.id, kind, 1]);
  }
  return [...lots.values()];
}
const genreDe = (t) => (t.promo && t.carte.reprint ? 'promo' : t.reverse ? 'reverse' : t.swirl ? 'swirl' : '');

/** Où part une carte qu'on lâche : vers le haut dès un cinquième de sa hauteur ou d'un petit coup sec (`v` en pixels par milliseconde), sur le côté, ou nulle part. */
export function versOu(dx, dy, v, hauteur) {
  if (-dy > Math.abs(dx) && (-dy > hauteur * .2 || (v < -.5 && -dy > 24))) return 'haut';
  return Math.abs(dx) > 70 ? (dx < 0 ? 'gauche' : 'droite') : null;
}

const sur = (p) => (1 / p).toLocaleString('fr-FR', { maximumFractionDigits: p > .4 ? 1 : 0 });
/** « 1 chance sur 3 » */
export const chanceSur = (p) => `1 chance sur ${sur(p)}`;
const foisSur = (p) => `1 fois sur ${sur(p)}`;

export function pourcent(p) {
  if (p > .995) return p > .99999 ? '100 %' : '> 99 %';
  if (p < .0005) return '< 0,1 %';
  return `${(p * 100).toLocaleString('fr-FR', { maximumFractionDigits: p < .1 ? 1 : 0 })} %`;
}
export const unSur = (p) => (p >= .95 ? (p < 1.5 ? 'une par booster' : `${Math.round(p)} par booster`) : `1 booster sur ${(1 / p).toLocaleString('fr-FR', { maximumFractionDigits: p > .3 ? 1 : 0 })}`);

/** Nom d'une rareté ; une réimpression n'a pas de symbole, mais on sait ce que c'est. */
const nomRarete = (cle) => (cle === 'Sans Rareté' ? 'Réimpression' : rarete(cle).nom);
const nomsRaretes = (raretes) => raretes.slice(0, 2).map(nomRarete).join(' ou ');
const sansAccent = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function creerSimulateur({ h, api, choix, euros: enVrai, pluriel, logo, image, numero, agrandir, imageOu, imageArticle, detourer, adresse, sortie, annoncer, visuel, profil }) {
  const animer = (el, etapes, reglages) => (calme() ? Promise.resolve() : el.animate(etapes, { fill: 'both', easing: 'cubic-bezier(.2,.7,.2,1)', ...reglages }).finished.catch(() => {}));
  const boutique = creerBoutique({ h, animer, calme });
  const etagere = creerEtagere({ h });
  const reglages = { ouverture: 'vraie', relief: 'oui' }; // propres à cet appareil
  try { const r = JSON.parse(localStorage.getItem('simulateur-reglages')); for (const k of Object.keys(reglages)) if (typeof r?.[k] === 'string') reglages[k] = r[k]; } catch { /* navigation privée */ }
  const regler = (k, v) => { reglages[k] = v; try { localStorage.setItem('simulateur-reglages', JSON.stringify(reglages)); } catch { /* navigation privée */ } };
  const paquet = creerPaquet({ h, photo, logo, animer, calme, facon: () => reglages.ouverture });
  const symbole = (cle) => { const r = rarete(cle); return h('span', { class: 'symbole-carte', title: r.nom }, r.symbole()); };
  /** L'étiquette dorée d'un God pack, la même partout. */
  const etiquette = (nom, reste) => nom && h('b', { class: 's-dieu', ...reste }, nom);
  const lien = (...parties) => `#/simulateur/${parties.map(encodeURIComponent).join('/')}`;
  const connus = new Map(); // séries déjà lues : { serie, places }
  let lues = ''; // le jour où elles l'ont été : leur prix change avec les promos
  let combien = 1; // gardé d'un booster à l'autre
  let mode = 'un';
  try { if (localStorage.getItem('simulateur-mode') === 'hits') mode = 'hits'; } catch { /* navigation privée */ }
  let genre = 'etb';

  // --- Le portefeuille -----------------------------------------------------------

  let compte = null;
  const solde = () => soldeDe(compte, Date.now());
  const bourse = h('a', { class: 's-bourse', href: lien('cartes') }, h('strong', { class: 'nombre' }), h('span', { class: 'nombre' }));
  const pastille = h('b', { class: 's-pastille nombre', hidden: true }); // paliers à récupérer
  const pastillePsa = h('b', { class: 's-pastille nombre', hidden: true }); // cartes revenues, à découvrir
  const pastilleReserve = h('b', { class: 's-pastille s-douce nombre', hidden: true }); // boosters mis de côté
  let affiche = null; // dernier solde montré : il monte ou descend sous les yeux
  function montrerBourse() {
    if (!compte) return;
    const s = solde();
    if (affiche !== null && Math.abs(s - affiche) > .005) boutique.compter(bourse.firstChild, affiche, s, ecrireSolde); else if (affiche === null) bourse.firstChild.textContent = ecrireSolde(s);
    bourse.firstChild.classList.toggle('s-moins', s < 0);
    bourse.lastChild.textContent = `+${montant(compte.hourly / 100)} dans ${attente(compte, Date.now())}`;
    bourse.setAttribute('aria-label', `${ecrireSolde(s)} dans ton portefeuille. Mes cartes`);
    if (affiche !== null && Math.abs(s - affiche) > .005) animer(bourse.firstChild, [{ transform: 'none', color: s > affiche ? 'var(--hausse)' : 'var(--baisse)' }, { transform: 'scale(1.12)', offset: .25 }, { transform: 'none' }], { duration: 700, fill: 'none' });
    affiche = s;
  }
  function noter(c) {
    const avant = compte?.ready;
    if (c && !(c.now < compte?.now)) compte = c; // une réponse arrivée après une plus récente ne compte plus
    montrerBourse();
    joueurs?.bouger();
    pastille.textContent = compte.ready > 99 ? '99+' : compte.ready;
    pastille.hidden = !compte.ready;
    pastille.setAttribute('aria-label', `${compte.ready} à récupérer`);
    const revenues = compte.psa?.ready ?? 0;
    pastillePsa.textContent = revenues;
    pastillePsa.hidden = !revenues;
    pastillePsa.setAttribute('aria-label', `${revenues} de retour de gradation`);
    pastilleReserve.textContent = compte.reserve > 999 ? '999+' : compte.reserve ?? 0;
    pastilleReserve.hidden = !compte.reserve;
    pastilleReserve.setAttribute('aria-label', pluriel(compte.reserve ?? 0, 'booster'));
    if (compte.ready > avant) animer(pastille, [{ transform: 'none' }, { transform: 'scale(1.5)', offset: .3 }, { transform: 'none' }], { duration: 500, fill: 'none' });
  }
  /** Une carte vient de revenir de gradation pendant qu'on joue. */
  async function guetterPsa() {
    if (!compte?.psa?.next || Date.now() < compte.psa.next) return;
    const avant = compte.psa.ready;
    noter(await api('GET', '/api/simulateur/compte'));
    const n = compte.psa.ready - avant;
    if (n > 0 && !/^#\/simulateur\/(cartes|retours)/.test(location.hash)) annoncer(n > 1 ? `${n} cartes notées sont revenues.` : 'Une carte notée est revenue.', { nom: 'Voir', faire: () => { location.hash = lien('retours'); } });
  }
  setInterval(() => { if (bourse.isConnected) { montrerBourse(); guetterPsa().catch(() => {}); } }, 15_000);
  /** Relit le compte. En revenant après une absence, dit ce qui a été gagné entre-temps. */
  async function ouvrirCompte() {
    const premier = !compte;
    noter(await api('GET', '/api/simulateur/compte'));
    const heures = Math.max(0, Math.floor((Date.now() - compte.since) / HEURE));
    if (premier) {
      try {
        const [depuis, vues] = (localStorage.getItem('simulateur-heures') ?? '').split(' ').map(Number);
        if (depuis === compte.since && heures > vues) annoncer(`+${montant((heures - vues) * compte.hourly / 100)} depuis ta dernière visite.`);
      } catch { /* navigation privée */ }
    }
    try { localStorage.setItem('simulateur-heures', `${compte.since} ${heures}`); } catch { /* navigation privée */ }
  }
  /** Un bouton qui engage : il demande d'appuyer une seconde fois. */
  function deuxFois(classe, texte, confirmer, faire) {
    let sur = false;
    const b = h('button', { type: 'button', class: classe, onclick: async () => {
      if (!sur) { sur = true; b.textContent = confirmer; setTimeout(() => { if (b.isConnected && sur) { sur = false; b.textContent = texte; } }, 5000); return; }
      b.disabled = true;
      try { await faire(); } catch (e) { annoncer(e.message); sur = false; b.disabled = false; b.textContent = texte; }
    } }, texte);
    return b;
  }
  async function vendre(demande) {
    const r = await api('POST', '/api/simulateur/vendre', demande);
    noter(r.account);
    return r;
  }

  /**
   * Cocher plusieurs cartes, puis les vendre ensemble. `lot(clé)` : { n, valeur }, ce qu'on vendrait ; `toutes()` : les clés qu'on peut cocher ; `ceder(clés)` les vend ; `changer()` : on entre ou on sort, la page se redessine.
   * `toucher(clé, tuile)` coche ou décoche ; `habiller(clé, tuile)` montre si elle l'est.
   */
  function cocher({ lot, toutes, ceder, changer }) {
    const cles = new Set();
    const barre = h('div', { class: 's-choisies', role: 'region', 'aria-label': 'Cartes choisies', hidden: true });
    const habiller = (cle, li) => { li.classList.toggle('s-cochee', cles.has(cle)); li.querySelector('.s-carte').setAttribute('aria-pressed', String(cles.has(cle))); return li; };
    const maj = () => {
      const l = [...cles].map(lot);
      const n = l.reduce((x, c) => x + c.n, 0);
      const somme = l.reduce((x, c) => x + Math.round(c.valeur * 100) * c.n, 0) / 100;
      const plein = cles.size > 0 && cles.size === toutes().length;
      barre.replaceChildren(h('p', { class: 'nombre', 'aria-live': 'polite' }, n ? h('strong', {}, pluriel(n, 'carte')) : 'Touche les cartes à vendre.'),
        h('button', { type: 'button', class: 'lien petit', onclick: () => { cles.clear(); if (!plein) for (const k of toutes()) cles.add(k); changer(); maj(); } }, plein ? 'Tout décocher' : 'Tout cocher'),
        h('button', { type: 'button', class: 'lien petit', onclick: () => choix.finir() }, 'Annuler'),
        n > 0 && deuxFois('bouton fort', `Vendre, +${dollars(somme)}`, 'Appuie encore pour vendre', async () => { await ceder([...cles]); choix.finir(); }));
    };
    const choix = {
      barre, habiller, actif: false,
      commencer() { choix.actif = true; cles.clear(); barre.hidden = false; maj(); changer(); },
      finir() { choix.actif = false; cles.clear(); barre.hidden = true; changer(); },
      toucher(cle, li) { if (!cles.delete(cle)) cles.add(cle); habiller(cle, li); maj(); },
    };
    return choix;
  }
  /** Vend une liste de cartes, [[carte, genre, note, combien], …], par paquets si elle est longue. */
  async function vendreListe(liste) {
    let [count, gained] = [0, 0];
    for (let i = 0; i < liste.length; i += 1500) { const r = await vendre({ cards: liste.slice(i, i + 1500) }); count += r.count; gained += Math.round(r.gained * 100); }
    annoncer(`${pluriel(count, 'carte')} vendue${count > 1 ? 's' : ''} : +${dollars(gained / 100)}.`);
  }

  async function lire(id) {
    const jour = new Date().toDateString();
    if (lues !== jour) { connus.clear(); lues = jour; }
    if (!connus.has(id)) { const s = await api('GET', `/api/simulateur/boosters/${encodeURIComponent(id)}`); connus.set(id, { serie: s, places: booster(s.id, s.cards) }); }
    return connus.get(id);
  }

  /** La photo du booster, détourée ; à défaut, un sachet uni avec le logo de la série. */
  function photo(art, serie, taille) {
    const uni = () => h('span', { class: 's-uni' }, logo(serie));
    if (!art?.photo.length) return uni();
    const img = imageOu([...art[taille]], { draggable: 'false', class: 's-attente', onload: (e) => e.target.classList.remove('s-attente'), ...(taille === 'large' && { loading: 'eager', style: `--petite:url("${art.photo[0]}")` }) }, (i) => i.replaceWith(uni())); // la petite photo patiente dessous
    if (art.outline) detourer(img, art.outline);
    return img;
  }

  /** Sur un petit écran, la rangée défile : elle s'ouvre sur ce qui est choisi. */
  const centrer = (rangee, choisi) => new ResizeObserver((_, vue) => { vue.disconnect(); const b = rangee.querySelector(choisi); if (b) rangee.scrollLeft = b.offsetLeft - rangee.offsetLeft + b.offsetWidth / 2 - rangee.clientWidth / 2; }).observe(rangee);
  /** L'endroit : son propre haut de page avec le portefeuille, et la lumière de ce qu'on ouvre. */
  const ambiance = h('div', { class: 's-ambiance', 'aria-hidden': 'true' });
  /** La lumière de la page prend les couleurs d'un objet ; la précédente s'efface dessous. */
  function eclairer(photos) {
    const avant = [...ambiance.children];
    if (!photos?.length) return;
    const img = imageOu([...photos], { loading: 'eager' }, (i) => i.remove());
    ambiance.append(img);
    const ote = () => { for (const i of avant) i.remove(); };
    if (avant.length && ambiance.isConnected) animer(img, [{ opacity: 0 }, {}], { duration: 700, fill: 'none' }).then(ote); else ote();
  }
  function lieu(ici, contenu, lumiere) {
    for (const x of [ambiance, bourse, pastille, pastillePsa, pastilleReserve, ...(amis ? [amis.pastille] : [])]) if (x.isConnected) x.replaceWith(x.cloneNode(true)); // la page qu'on quitte les garde le temps du passage
    affiche = null;
    montrerBourse();
    const endroits = [
      { cle: 'boutique', nom: 'Boutique', href: '#/simulateur', pages: { classiques: ['Boosters', '#/simulateur'], coffrets: ['Coffrets', lien('coffrets')], creations: ['Créations', lien('creations')], promos: ['Promos', lien('promos')] } },
      { cle: 'reserve', nom: 'Réserve', href: lien('reserve'), pastille: pastilleReserve },
      { cle: 'cartes', nom: 'Cartes', href: lien('cartes'), pastille: pastillePsa, pages: { cartes: ['Mes cartes', lien('cartes')], collection: ['Ma collection', lien('collection')], tirages: ['Plus beaux tirages', lien('tirages')] } },
      { cle: 'vitrine', nom: 'Vitrine', href: lien('vitrine') },
      { cle: 'paliers', nom: 'Paliers', href: lien('paliers'), pastille },
      joueurs && { cle: 'joueurs', nom: 'Joueurs', href: lien('marche'), pastille: amis.pastille, pages: { marche: ['Marché', lien('marche')], amis: ['Amis', lien('amis')], classement: ['Classement', lien('classement')] } },
    ].filter(Boolean);
    const endroit = endroits.find((e) => e.cle === ici || e.pages?.[ici]);
    const adresseIci = decodeURIComponent(location.hash || '#/simulateur');
    const pages = Object.entries(endroit?.pages ?? {});
    // Les pages d'un même endroit, seulement quand on est sur l'une d'elles : pas pendant qu'on ouvre un booster.
    const volets = pages.some(([, [, href]]) => decodeURIComponent(href) === adresseIci) && h('nav', { class: 's-volets', 'aria-label': endroit.nom }, pages.map(([cle, [nom, href]]) => h('a', { href, 'aria-current': cle === ici ? 'page' : null }, nom)));
    if (volets) centrer(volets, '[aria-current]');
    const nav = etagere(endroits, endroit?.cle);
    eclairer(lumiere);
    return [boutique.incliner(h('div', { class: 'simu' }, ambiance,
      h('header', { class: 's-tete' },
        h('a', { class: 's-sortir', href: sortie(), title: 'Quitter le simulateur' }, h('span', { 'aria-hidden': 'true' }, '‹'), h('span', { class: 's-long' }, 'Retour à ColleMon'), h('span', { class: 's-court' }, 'ColleMon')),
        h('a', { class: 's-mot', href: '#/simulateur', 'aria-label': 'Simulateur' }, 'Simu', h('b', {}, 'lateur')),
        nav, bourse,
        h('a', { class: 's-roue', href: lien('reglages'), 'aria-label': 'Paramètres', title: 'Paramètres', 'aria-current': ici === 'reglages' ? 'page' : null }, roue())),
      volets, contenu))];
  }

  const paliers = creerPaliers({ h, api, choix, image, imageArticle, annoncer, photo, animer, lien, noter, bourse });
  const pagePaliers = async () => lieu('paliers', ...await paliers.page());

  // --- Les rayons ----------------------------------------------------------------

  const tuile = (href, nom, precision, cherche, objet, dessous) => h('a', { class: 's-produit', href, 'data-nom': sansAccent(cherche) }, h('span', { class: 's-objet' }, objet), h('span', { class: 's-etiquette' }, h('span', { class: 's-nom' }, nom), precision && h('span', { class: 's-serie' }, precision), dessous));
  /** Un display ou un ETB se reconnaît à sa série ; un coffret, à son nom. */
  const nommer = (i, s) => (/^divers/.test(s.id) ? [i.name, null] : /coffret|tin/.test(i.group) ? [i.name, s.name] : [s.name, i.name.replace('Coffret Dresseur d’Élite', 'ETB').replace(/^ETB$/, '')]);
  /** La photo d'un coffret bugué : l'image se dédouble en rouge et en bleu, et des tranches se décalent. */
  const SAUTS = [[[.88, 8, 80, -1], [.91, 38, 40, 1.3], [.94, 24, 70, -.5]], [[.87, 72, 8, 1.1], [.92, 52, 42, -1.4], [.95, 85, 4, .6]]]; // [quand, haut et bas de la tranche en %, décalage]
  function buguee(box, taille) {
    if (box.mix) return caisse(box, taille);
    const vue = () => imageArticle(box, {}, taille);
    const debut = -Math.random() * 4600; // deux coffrets ne sautent pas ensemble
    return h('span', { class: 's-bug' }, vue(), SAUTS.map((sauts) => {
      const tranche = h('span', { class: 's-saut', 'aria-hidden': 'true' }, vue());
      if (!calme()) tranche.animate([{}, ...sauts.map(([offset, haut, bas, x]) => ({ offset, clipPath: `inset(${haut}% -10% ${bas}% -10%)`, transform: `translateX(${x}rem)` })), { offset: .97 }, {}].map((k) => ({ ...k, easing: 'steps(1)' })), { duration: 4600, iterations: Infinity, delay: debut });
      return tranche;
    }));
  }
  /** Un coffret mélangé : des boosters de plusieurs séries qui dépassent d'une boîte à son nom. */
  function caisse(box, taille) {
    const vue = imageArticle(box, {}, taille);
    const devant = vue.querySelector('.devant');
    devant.classList.add('s-caisse');
    devanture(box.id, taille === 'zoom' ? 1100 : 640).then((url) => devant.replaceChildren(h('img', { src: url, alt: '', draggable: 'false' })));
    return vue;
  }
  /** Un prix. En promo, l'ancien est barré à côté, et la remise collée dessus. */
  const remise = (p) => p?.off && h('b', { class: 's-remise nombre' }, `−${p.off}\u00a0%`);
  const prixDe = (p) => p && h('span', { class: 's-prix nombre' }, dollars(p.amount), p.off && [' ', h('s', { 'aria-label': `au lieu de ${dollars(p.was)}` }, dollars(p.was)), ' ', remise(p)]);
  /** Une promo finie pendant que la page restait ouverte : elle se relit, au lieu de faire payer autre chose que ce qu'elle montre. */
  function finie(p) {
    if (!p?.until || Date.now() < p.until) return false;
    annoncer('Cette promo vient de finir. Voilà le prix d’aujourd’hui.');
    connus.clear();
    dispatchEvent(new Event('hashchange'));
    return true;
  }

  /** Une page de rayons : un titre, des outils, et la recherche qui filtre ce qui est affiché. */
  function rayons(titre, invite, outils, vedette = null) {
    const zone = h('div', { class: 's-rayons' });
    const vide = h('p', { class: 's-rien', hidden: true }, 'Rien ne porte ce nom ici.');
    const filtrer = () => {
      const mots = sansAccent(champ.value.trim()).split(/\s+/);
      for (const r of zone.children) { for (const t of r.querySelectorAll('.s-produit')) t.hidden = !mots.every((m) => t.dataset.nom.includes(m)); r.hidden = !r.querySelector('.s-produit:not([hidden])'); }
      vide.hidden = [...zone.children].some((r) => !r.hidden);
      if (vedette) vedette.hidden = Boolean(champ.value.trim());
    };
    const champ = h('input', { type: 'search', class: 's-chercher', placeholder: invite, 'aria-label': invite, autocomplete: 'off', oninput: filtrer });
    const hasard = h('button', { type: 'button', class: 'bouton', onclick: () => { const t = [...zone.querySelectorAll('.s-produit:not([hidden])')].filter((x) => !x.parentElement.parentElement.hidden); if (t.length) location.hash = t[Math.floor(Math.random() * t.length)].hash; } }, 'Au hasard');
    return { zone, filtrer, el: [h('div', { class: 's-accueil' }, h('h1', {}, titre), vedette, !compte.boosters && h('p', { class: 's-bienvenue' }, `Tu démarres avec ${compte.start / 100} €, et tu en gagnes ${compte.hourly / 100} toutes les heures, même quand ColleMon est fermé. Tu peux dépenser plus : ton solde passe alors sous zéro.`), h('div', { class: 's-outils' }, champ, hasard), outils), vide, zone] };
  }
  const rayon = (nom, tuiles) => h('section', { class: 's-rayon' }, h('h2', {}, nom), h('div', { class: 's-planche' }, tuiles));
  /** Les classiques : les vrais boosters, puis chaque sorte de coffret. */
  const GENRES = [['display', 'Displays'], ['etb', 'ETB'], ['coffret', 'Coffrets'], ['tin', 'Boîtes en métal'], ['blister', 'Blisters'], ['case', 'Cases']];
  function genres(actif, remplir) {
    const rangee = h('div', { class: 's-genres' }, choix(GENRES, actif, (g) => { genre = g; remplir(); }));
    centrer(rangee, '[aria-pressed=true]');
    return rangee;
  }
  const pasEncore = () => h('p', { class: 's-rien' }, 'La liste n’est pas encore là. Elle se télécharge à l’ouverture de ColleMon, avec une connexion à Internet.');

  let epoques; // les boosters du présentoir, tirés au sort une fois par visite
  const vues = new Map(); // série → l'illustration montrée en rayon : c'est celle qu'on retrouve sur la table
  async function pageBoosters() {
    const eres = await api('GET', '/api/simulateur');
    if (!eres.length) return lieu('classiques', pasEncore());
    // Un booster par époque, du dernier sorti au tout premier : on remonte le temps en tournant le présentoir.
    epoques ??= eres.map((e, i) => (i ? e.sets[Math.floor(Math.random() * e.sets.length)] : e.sets[0])).filter((s) => s.art?.photo.length);
    for (const s of [...epoques, ...eres.flatMap((e) => e.sets)]) vues.set(s.id, s.art?.photo[0]);
    const prix = new Map(eres.flatMap((e) => e.sets).map((s) => [s.id, s.cost]));
    const devant = new Map(epoques.map((s) => [lien('booster', s.id), s.art?.photo[0]]));
    const vedette = epoques.length > 4 && epoques.every((s) => prix.has(s.id)) && boutique.presentoir(epoques.map((s) => ({ href: lien('booster', s.id), nom: s.name, photos: s.art.photo, objet: photo(s.art, s, 'photo'), legende: () => [h('span', {}, s.date.slice(0, 4)), prixDe(prix.get(s.id))] })), (a) => eclairer(a.photos));
    if (vedette) vedette.addEventListener('click', (e) => { const a = e.target.closest('a'); if (a) vues.set(epoques.find((s) => a.hash === lien('booster', s.id))?.id, devant.get(a.hash)); });
    const page = rayons('Quel booster on ouvre ?', 'Chercher une série', null, vedette);
    page.zone.append(...eres.map((e) => rayon(e.name, e.sets.map((s) => tuile(lien('booster', s.id), s.name, null, `${s.name} ${e.name} ${dieuDe(s.id) ?? ''}`, [photo(s.art, s, 'photo'), etiquette(dieuDe(s.id), { title: 'On peut en trouver un dans cette série' })], prixDe(s.cost))))));
    return lieu('classiques', page.el, vedette ? epoques.find((s) => lien('booster', s.id) === vedette.querySelector('.s-devant').hash).art.photo : eres[0].sets[0].art?.photo);
  }

  async function pageCoffrets() {
    const { series } = await api('GET', '/api/simulateur/items');
    if (!series.length) return lieu('coffrets', pasEncore());
    const remplir = () => {
      page.zone.replaceChildren(...series.map((e) => [e.name, e.sets.flatMap((s) => s.items.filter((i) => i.group === genre).map((i) => tuile(lien('coffret', i.id), ...nommer(i, s), `${i.name} ${i.group} ${s.name} ${e.name}`,
        imageArticle(i, s), [h('span', { class: 's-serie' }, pluriel(i.count, 'booster')), prixDe(i.cost)])))]).filter(([, t]) => t.length).map(([nom, t]) => rayon(nom, t)));
      page.zone.classList.toggle('s-larges', genre !== 'blister');
      page.filtrer();
    };
    const page = rayons('Quel coffret on ouvre ?', 'Chercher un coffret', genres(genre, () => remplir()));
    remplir();
    return lieu('coffrets', page.el, series.flatMap((e) => e.sets).flatMap((s) => s.items).find((i) => i.group === 'etb' && i.photo.length)?.photo);
  }

  /** Les promotions : celles du jour avec leur compte à rebours, celles de la semaine, et la société de gradation du moment s'il y en a une. */
  async function pagePromos() {
    const { offers, grading, until } = await api('GET', '/api/simulateur/promos');
    if (!offers.length) return lieu('promos', pasEncore());
    const LIENS = { booster: 'booster', item: 'coffret', creation: 'creation' };
    const une = (o) => {
      const [nom, precision] = o.what === 'item' ? nommer(o.box, o.set) : [o.name, o.box ? null : o.pack?.line];
      const objet = o.box ? (o.what === 'creation' ? buguee(o.box, 'photo') : imageArticle(o.box, o.set)) : o.pack ? sachet(o.pack) : photo(o.art, o.set, 'photo');
      return tuile(lien(LIENS[o.what], o.ref), nom, precision, nom, objet, [o.box && h('span', { class: 's-serie' }, pluriel(o.count, 'booster')), prixDe(o.cost)]);
    };
    const reste = h('span', { class: 's-reste nombre' });
    const tic = () => {
      const m = Math.max(0, Math.ceil((until.day - Date.now()) / 60_000));
      reste.textContent = m >= 60 ? `Encore ${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `Encore ${m} min`;
      if (!m && reste.isConnected) dispatchEvent(new Event('hashchange')); // minuit : les suivantes arrivent
    };
    tic();
    const horloge = setInterval(() => { if (reste.isConnected) tic(); else clearInterval(horloge); }, 20_000);
    const section = (titre, fin, span) => h('section', { class: 's-rayon' }, h('h2', {}, titre, ' ', fin), h('div', { class: 's-planche' }, offers.filter((o) => o.span === span).map(une)));
    return lieu('promos', [
      h('div', { class: 's-accueil' }, h('h1', {}, 'Les promos du moment')),
      grading.length > 0 && h('div', { class: 's-soldes-psa' }, grading.map((g) => h('a', { href: lien('cartes'), 'data-house': g.house }, h('strong', {}, `Faire noter chez ${g.house}`), remise(g), h('span', {}, g.span === 'day' ? 'Aujourd’hui seulement' : `Toute la semaine, ${jusqua(g.until)}`)))),
      h('div', { class: 's-rayons s-promos-du-jour' }, section('Aujourd’hui', reste, 'day'), section('Cette semaine', h('span', { class: 's-reste' }, majuscule(jusqua(until.week))), 'week')),
    ], lueur(offers));
  }
  const jusqua = (fin) => (fin - Date.now() < 86_400_000 ? 'jusqu’à ce soir' : 'jusqu’à dimanche soir');
  const majuscule = (t) => t[0].toUpperCase() + t.slice(1);

  /** Les boosters inventés : chaque pochette se dessine un peu avant d'arriver à l'écran. */
  async function pageCreations() {
    const etageres = await api('GET', '/api/simulateur/creations');
    if (!etageres.length) return lieu('creations', pasEncore());
    const places = new Map(); // la place d'une pochette → son booster
    const guet = new IntersectionObserver((vues) => {
      for (const { target, isIntersecting } of vues) if (isIntersecting) { guet.unobserve(target); pochette(places.get(target), 480, true).then((url) => target.replaceWith(h('img', { src: url, alt: '', draggable: 'false', decoding: 'sync' }))); }
    }, { rootMargin: '1000px' });
    const objet = (p) => { const place = h('span', { class: 's-place s-attente' }); places.set(place, p); guet.observe(place); return place; };
    return lieu('creations', [
      h('div', { class: 's-accueil' }, h('h1', {}, 'Quelle création on ouvre ?'), h('p', { class: 's-bienvenue' }, 'Des boosters et des coffrets inventés pour ColleMon, remplis de vraies cartes à leur prix du jour. Parfois rentables, souvent non.')),
      h('div', { class: 's-rayons s-creations' }, etageres.map((e) => rayon(e.name, e.packs.map((p) => tuile(lien('creation', p.id), p.name, p.box ? p.line : null, p.name, p.box ? buguee(p.box, 'photo') : objet(p), [prixDe(p.cost), h('span', { class: 's-serie nombre' }, `Rentable ${foisSur(p.chance)}`)]))))),
    ], ['https://assets.tcgdex.net/fr/sv/sv03.5/199/low.webp']);
  }

  function pageTirages() {
    const zone = h('div', { class: 's-tirages' });
    const remplir = () => {
      const t = lireTotal();
      let sur = false;
      zone.replaceChildren(...(t.boosters ? [h('h1', {}, 'Mes tirages'),
        h('p', { class: 's-phrase nombre' }, `${pluriel(t.boosters, 'booster')} ouvert${t.boosters > 1 ? 's' : ''}${t.items ? `, dont ceux de ${pluriel(t.items, 'coffret')}` : ''}. Tu en as sorti `, h('strong', {}, `${dollars(t.valeur)} de cartes`),
          t.chiffres > 0 && (t.chiffres === t.boosters ? (t.depense ? `, pour ${dollars(t.depense)} dépensés` : ', sans rien dépenser') : `. Là où le prix est connu : ${dollars(t.valeurChiffree)} de cartes pour ${dollars(t.depense)}`), '.',
          Object.keys(t.dieux).length > 0 && ` Tu as trouvé ${Object.entries(t.dieux).map(([nom, n]) => pluriel(n, nom)).join(' et ')} !`),
        t.belles.length > 0 && h('h2', {}, 'Les plus belles'),
        t.belles.length > 0 && h('ul', { class: 's-grille' }, t.belles.map((c) => carteTiree({ carte: c, n: 1, eclat: 0 }))),
        h('button', { type: 'button', class: 'lien petit', onclick: (e) => { if (sur) { garderTotal(VIDE); remplir(); } else { sur = true; e.currentTarget.textContent = 'Appuie encore pour tout remettre à zéro'; } } }, 'Remettre à zéro')]
        : [h('h1', {}, 'Mes tirages'), h('p', {}, 'Rien pour l’instant. Ouvre un premier booster : tes plus belles cartes s’afficheront ici.'), h('a', { class: 'bouton fort', href: '#/simulateur' }, 'Choisir un booster')]).filter(Boolean));
    };
    remplir();
    return lieu('tirages', zone);
  }

  /** Dans une liste, une reverse montre le motif de sa série, et un swirl se voit. Il se peint quand elle arrive à l'écran. */
  const aPeindre = new Map();
  const peintre = new IntersectionObserver((vues) => {
    for (const { target, isIntersecting } of vues) if (isIntersecting) { peintre.unobserve(target); const c = aPeindre.get(target); aPeindre.delete(target); if (c && target.isConnected) figer(target, c, { kind: c.kind, url: adresse(c.image, 'high') }); }
  }, { rootMargin: '300px' });
  function motif(boite, c, kind) {
    if ((kind === 'reverse' || kind === 'swirl') && c.image) { if (kind === 'reverse') boite.append(h('span', { class: 's-reflet s-fixe' })); if (reglages.relief === 'oui') { aPeindre.set(boite, { ...c, kind }); peintre.observe(boite); } }
    return boite;
  }
  function carteTiree(t, toucher = (c) => enGrand({ ...c, kind: genreDe(t) })) {
    const c = t.carte;
    return h('li', { 'data-eclat': t.eclat }, h('button', { type: 'button', class: 's-carte', disabled: !c.id, 'aria-label': `Agrandir ${c.name}`, onclick: () => toucher(c) }, motif(image(c, 'high'), c, genreDe(t)), t.n > 1 && h('span', { class: 's-fois nombre' }, `${t.n}`)),
      h('span', { class: 's-nom' }, c.name), h('span', { class: 's-prix nombre' }, c.price ? dollars(c.price.amount) : 'Pas de prix'),
      h('span', { class: 's-serie' }, c.rarity && symbole(c.rarity), t.promo ? 'Carte promo' : c.number ? `${numero(c)}${nomGenre(genreDe(t))}` : ''));
  }

  // --- Mes cartes : le marché et la gradation --------------------------------------

  let seuil = 1;
  let vue = 'toutes';
  async function pageCartes() {
    let cards;
    let chez; // ce qui est chez les gradeurs
    let parCle;
    const cle = (c) => `${c.id}|${c.kind}|${c.grade}`;
    const lireTout = async () => { [{ cards }, chez] = await Promise.all([api('GET', '/api/simulateur/cartes'), api('GET', '/api/simulateur/gradation')]); noter(chez.account); parCle = new Map(cards.map((c) => [cle(c), c])); };
    let montrees = 60;
    const zone = h('div', { class: 's-tirages' });
    const relire = async () => { await lireTout(); remplir(); };
    const total = (l, f = (c) => c.qty) => l.reduce((n, c) => n + Math.round(c.value * 100) * f(c), 0) / 100;
    const enLot = (demande) => async () => { const r = await vendre(demande); annoncer(`${pluriel(r.count, 'carte')} vendue${r.count > 1 ? 's' : ''} : +${dollars(r.gained)}.`); await relire(); };
    const affichees = () => (vue === 'gradees' ? cards.filter((c) => c.grade) : cards);
    const cessibles = () => affichees().filter((c) => c.spare > 0); // ni la carte faite pour lui, ni celles de la vitrine
    const choisies = cocher({ lot: (k) => { const c = parCle.get(k); return { n: c.spare, valeur: c.value }; }, toutes: () => cessibles().map(cle), changer: () => remplir(), ceder: async (cles) => { await vendreListe(cles.map((k) => parCle.get(k)).map((c) => [c.id, c.kind, c.grade, c.spare])); await lireTout(); } });
    const tuile = (c) => { const li = possedee(c, () => (choisies.actif ? (c.spare > 0 ? choisies.toucher(cle(c), li) : annoncer(c.shown ? 'Elle est dans ta vitrine.' : 'Elle se vend seule, depuis sa fiche.')) : fiche(c, () => relire().catch((e) => annoncer(e.message))))); return choisies.actif ? choisies.habiller(cle(c), li) : li; };
    await lireTout();
    function remplir() {
      const n = cards.reduce((x, c) => x + c.qty, 0);
      const psa = retours.bandeau(chez, () => relire().catch((e) => annoncer(e.message)));
      if (!n) {
        zone.replaceChildren(h('h1', {}, 'Mes cartes'), psa ?? '', h('p', {}, 'Les cartes de tes boosters arrivent ici. Tu peux les vendre pour en ouvrir d’autres, ou les faire noter.'), h('a', { class: 'bouton fort', href: '#/simulateur' }, 'Choisir un booster'));
        return;
      }
      const gradees = cards.filter((c) => c.grade);
      if (!gradees.length) vue = 'toutes';
      const liste = affichees();
      const ventes = cessibles();
      const enTout = ventes.reduce((x, c) => x + c.spare, 0);
      const doubles = cards.filter((c) => !c.grade && c.qty > 1);
      const petites = cards.filter((c) => !c.grade && c.value < seuil && c.spare > 0);
      zone.replaceChildren(...[h('h1', {}, 'Mes cartes'),
        h('p', { class: 's-phrase nombre' }, `${pluriel(n, 'carte')}, `, h('strong', {}, dollars(total(cards))), ' au prix du jour. Les prix suivent ceux du vrai marché.'), psa,
        !choisies.actif && ventes.length > 0 && h('div', { class: 's-ventes' }, h('div', { class: 's-boutons' },
          h('button', { type: 'button', class: 'bouton', onclick: () => choisies.commencer() }, 'Choisir des cartes à vendre'),
          deuxFois('bouton', `${vue === 'gradees' ? 'Vendre les gradées' : 'Tout vendre'}, +${dollars(total(ventes, (c) => c.spare))}`, `Appuie encore : ${pluriel(enTout, 'carte')}${vue !== 'gradees' && gradees.length ? ', gradées comprises' : ''}`, enLot({ lot: vue === 'gradees' ? 'gradees' : 'tout' })),
          doubles.length > 0 && deuxFois('bouton', `Vendre les doubles, +${dollars(total(doubles, (c) => c.qty - 1))}`, 'Appuie encore pour vendre les doubles', enLot({ lot: 'doubles' })),
          petites.length > 0 && deuxFois('bouton', `Vendre les moins de ${montant(seuil)}, +${dollars(total(petites, (c) => c.spare))}`, 'Appuie encore pour les vendre', enLot({ lot: 'petites', under: seuil })),
          h('label', { class: 's-seuil' }, 'Petites cartes : moins de ', h('select', { onchange: (e) => { seuil = Number(e.target.value); remplir(); } }, [1, 2, 5, 10].map((x) => h('option', { value: x, selected: x === seuil }, montant(x))))))),
        !choisies.actif && gradees.length > 0 && h('div', { class: 's-genres' }, choix([['toutes', 'Toutes'], ['gradees', `Gradées (${gradees.reduce((x, c) => x + c.qty, 0)})`]], vue, (v) => { vue = v; montrees = 60; remplir(); })),
        h('ul', { class: 's-grille' }, liste.slice(0, montrees).map(tuile)),
        liste.length > montrees && h('button', { type: 'button', class: 'bouton', onclick: () => { montrees += 120; remplir(); } }, `Voir plus (${liste.length - montrees})`),
        choisies.actif && choisies.barre].filter(Boolean));
    }
    remplir();
    return lieu('cartes', zone, cards[0]?.image ? [adresse(cards[0].image, 'low')] : null);
  }
  /** Une de mes cartes, avec sa note et son prix. */
  function possedee(c, toucher) {
    return h('li', { 'data-eclat': c.grade && eclatDe(c.grade) >= 3 ? eclatDe(c.grade) : 0 },
      h('button', { type: 'button', class: `s-carte${c.grade ? ' s-gradee' : ''}`, 'aria-label': `${c.name}${c.grade ? `, ${nomNote(c.grade)}` : ''}, ${dollars(c.value)}`, onclick: toucher }, c.grade ? enBoitier(c) : motif(image(c, 'high'), c, c.kind), c.qty > 1 && h('span', { class: 's-fois nombre' }, String(c.qty))),
      h('span', { class: 's-nom' }, c.name), h('span', { class: 's-prix nombre' }, dollars(c.value)),
      h('span', { class: 's-serie' }, c.rarity && symbole(c.rarity), `${c.grade ? nomNote(c.grade) : numero(c)}${nomGenre(c.kind)}`));
  }
  /** Dans le boîtier de sa société. L'étiquette de CCC porte ses sous-notes, les mêmes que dans son examen. */
  const enBoitier = (c, taille = 'high') => { const { societe, note, label } = lireNote(c.grade); return visuel({ ...c, graded: true, grader: societe, grade: note, label, sous: societe === 'CCC' ? examenDe({ ...c, copie: copieDe(c) }).sous : null, itemId: `jeu-${c.kind}`, cardId: c.id }, taille); };
  const copieDe = (c) => c.copy ?? Math.max(0, (c.qty ?? 1) - 1); // de plusieurs exemplaires avec la même note, le dernier arrivé

  const retours = creerRetours({ h, api, image, pluriel, pourcent, lien, noter, vendre, annoncer, animer, calme, enBoitier, possedee, franchis: paliers.franchis });
  const joueurs = CONFIG && creerJoueurs({ h, api, choix, image, agrandir: (c) => enGrand(c), possedee, annoncer, lien, pluriel, profil, deuxFois });
  /** L'image d'un booster, d'un article ou d'une création, tels que la réserve les décrit. */
  const objetDe = (p) => (p.gone ? h('span', { class: 's-uni' }) : p.box ? (p.what === 'bug' ? buguee(p.box, 'photo') : imageArticle(p.box, p.set)) : p.pack ? sachet(p.pack) : photo(p.art, p.set, 'photo'));
  const marche = joueurs && joueurs.brancher(creerMarche({ h, api, choix, image, enBoitier, objetDe, annoncer, lien, pluriel, deuxFois, noter, numero }, joueurs));
  const amis = joueurs && joueurs.brancher(creerAmis({ h, api, choix, image, agrandir: (c) => enGrand(c), possedee, annoncer, lien, pluriel, deuxFois }, joueurs));
  /** Les cartes notées revenues, à découvrir. */
  async function pageRetours() {
    const { ready, account } = await api('GET', '/api/simulateur/gradation');
    noter(account);
    if (!ready.length) { location.replace(lien('cartes')); return lieu('cartes', ''); }
    return lieu('cartes', retours.deballer(ready, fiche), ready[0].image ? [adresse(ready[0].image, 'low')] : null);
  }

  const tenir = creerTenue({ h, image, adresse, enBoitier, calme, reliefs: () => reglages.relief === 'oui' });
  /** Une carte en grand, qu'on prend en main et qu'on retourne. */
  function enGrand(c) {
    if (!c.id) return;
    const tenue = tenir(c, { taille: 'high' });
    const fini = nomFinition(finition(c, c.kind ?? ''), c.kind);
    const fenetre = h('dialog', { class: 's-grand', tabindex: -1, 'aria-label': c.name }, tenue.el,
      h('div', { class: 's-sous-grande' }, h('strong', {}, c.name), h('span', {}, [c.setName, fini].filter(Boolean).join('. ')),
        h('div', { class: 's-boutons' }, h('button', { type: 'button', class: 'bouton fort', onclick: () => tenue.retourner() }, 'Retourner'), h('button', { type: 'button', class: 'bouton', onclick: () => { fenetre.close(); agrandir(c); } }, 'Ses prix et ses infos'))),
      h('button', { type: 'button', class: 's-fermer', 'aria-label': 'Fermer', onclick: () => fenetre.close() }, '×'));
    fenetre.addEventListener('click', (e) => { if (e.target === fenetre) fenetre.close(); });
    fenetre.addEventListener('close', () => { tenue.fermer(); fenetre.remove(); });
    document.querySelector('.simu').append(fenetre);
    fenetre.showModal();
    fenetre.focus();
  }

  const podium = creerPodium({ h, api, annoncer, noter, dollars, pluriel, tenir, possedee, fiche: (c, change) => fiche(c, change), lien, sansAccent });
  async function pageVitrine() {
    const { el, lumiere } = await podium.page();
    return lieu('vitrine', el, lumiere ? [adresse(lumiere, 'low')] : null);
  }

  const album = creerAlbum({ h, api, choix, logo, image, numero, symbole, dollars, pluriel, enGrand, lien });
  async function pageCollection(id) {
    if (!id) { const { el } = await album.etagere(); return lieu('collection', el); }
    try { return lieu('collection', (await album.ouvert(id)).el); } catch (e) { return lieu('collection', h('div', { class: 's-tirages' }, h('h1', {}, 'Album introuvable'), h('p', {}, e.message), h('a', { class: 'bouton fort', href: lien('collection') }, 'Voir ma collection'))); }
  }

  /** Les paramètres du simulateur, propres à cet appareil, sauf « Recommencer à zéro ». */
  function pageReglages() {
    const ligne = (titre, dit, outil) => h('section', {}, h('div', {}, h('h2', {}, titre), h('p', {}, dit)), outil);
    return lieu('reglages', h('div', { class: 's-reglages' }, h('h1', {}, 'Paramètres'),
      ligne('Ouverture du booster', 'Comme en vrai : on pince le haut et on tire, la soudure cède. Ou d’un trait, en déchirant le bord.', choix([['vraie', 'Tirer le haut'], ['dechirer', 'Déchirer']], reglages.ouverture, (v) => regler('ouverture', v))),
      ligne('Plusieurs boosters', 'Tous à la main, ou d’un coup, en ne montrant que les belles cartes.', choix(MODES, mode, (v) => { mode = v; try { localStorage.setItem('simulateur-mode', v); } catch { /* navigation privée */ } })),
      ligne('Textures des cartes', 'Les empreintes des alternatives, les vagues des full arts, le motif des reverses. À couper si l’appareil rame.', choix([['oui', 'Oui'], ['non', 'Non']], reglages.relief, (v) => regler('relief', v))),
      ligne('Recommencer à zéro', `Ton solde revient à ${montant(compte.start / 100)}. Tes cartes, ta réserve, tes paliers et ta vitrine du simulateur disparaissent. Ta vraie collection ne bouge pas.`, deuxFois('bouton', 'Recommencer', 'Appuie encore pour tout effacer', async () => { noter(await api('DELETE', '/api/simulateur/compte')); connus.clear(); annoncer('C’est reparti de zéro.'); location.hash = '#/simulateur'; }))));
  }

  /** Une de mes cartes du jeu : la vendre, la faire noter, ou revoir son examen. `change` reçoit { vendues } ou { envoyee }. */
  async function fiche(c, change) {
    let d;
    try { d = await api('GET', `/api/simulateur/cartes/${encodeURIComponent(c.id)}`); } catch (e) { annoncer(e.message); return; }
    const fenetre = h('dialog', { class: 's-fiche', tabindex: -1, 'aria-label': c.name });
    fenetre.addEventListener('click', (e) => { if (e.target === fenetre) fenetre.close(); });
    let tenue = null;
    fenetre.addEventListener('close', () => { tenue?.fermer(); fenetre.remove(); });
    const fermer = h('button', { type: 'button', class: 's-fermer', 'aria-label': 'Fermer', onclick: () => fenetre.close() }, '×');
    const r = d.stock.find((x) => x.kind === c.kind && x.grade === c.grade);
    if (!r) { annoncer('Tu n’as plus cette carte.'); return; }

    const bouton = (texte, fort, faire) => { const b = h('button', { type: 'button', class: `bouton${fort ? ' fort' : ''}`, onclick: async () => { b.disabled = true; try { await faire(); } catch (e) { annoncer(e.message); b.disabled = false; } } }, texte); return b; };
    const ceder = (qui, n) => async () => { const v = await vendre({ cards: [[qui.id, qui.kind, qui.grade, n]] }); fenetre.close(); annoncer(`${qui.name} : +${dollars(v.gained)}.`); return change({ vendues: n }); };
    const infos = (qui) => [h('h2', {}, qui.name), h('p', { class: 's-serie' }, `${qui.setName}, ${numero(qui)}${nomGenre(qui.kind)}`)];

    /** Elle part se faire noter : la fenêtre montre son départ. */
    const envoyer = async (house) => {
      const v = await api('POST', '/api/simulateur/gradation', { id: c.id, kind: c.kind, house });
      noter(v.account);
      change({ envoyee: true });
      tenue.fermer();
      fenetre.append(fermer);
      await retours.partir(fenetre, image(r, 'high'), v.due, house, () => fenetre.close());
      if (fenetre.isConnected) fenetre.append(fermer);
    };

    const retourner = h('button', { type: 'button', class: 'bouton', onclick: () => tenue.retourner() }, 'Retourner');
    tenue = tenir({ ...d, ...r });
    const fini = nomFinition(finition(r, r.kind), r.kind);
    const exposer = h('button', { type: 'button', class: 'bouton', onclick: async () => { exposer.disabled = true; try { exposer.textContent = (await podium.basculer(r)) ? 'Retirer de la vitrine' : 'Mettre en vitrine'; change({ vendues: 0 }); } catch (e) { annoncer(e.message); } exposer.disabled = false; } }, r.shown ? 'Retirer de la vitrine' : 'Mettre en vitrine');
    fenetre.replaceChildren(h('div', { class: 's-carnet' },
      h('div', { class: 's-en-main' }, tenue.el, h('div', { class: 's-boutons' }, retourner, h('button', { type: 'button', class: 'bouton', onclick: () => enGrand({ ...d, ...r }) }, 'En grand')), fini && h('p', { class: 'petit discret' }, `${fini}.`)),
      h('div', { class: 's-volet' }, infos(r), h('p', { class: 's-valeur nombre' }, dollars(r.value)), h('p', { class: 's-serie' }, [r.grade && nomNote(r.grade), r.qty > 1 && `Tu en as ${r.qty}`, r.kind === 'promo' && 'Réimpression, sans vrai prix connu'].filter(Boolean).join('. ')),
        h('div', { class: 's-boutons' }, bouton(`Vendre, +${dollars(r.value)}`, true, ceder(r, 1)), r.qty > 1 && bouton(`Vendre les ${r.qty}, +${dollars(Math.round(r.value * 100) * r.qty / 100)}`, false, ceder(r, r.qty)), r.grade && h('button', { type: 'button', class: 'bouton', onclick: () => retours.examiner({ ...r, copie: copieDe(r) }) }, 'Voir l’examen'), exposer),
        lireEtat({ h, pluriel }, r, tenue),
        marche?.volet(r, () => { fenetre.close(); change({ vendues: 1 }); }),
        !r.grade && r.kind !== 'promo' && retours.volet(r.chances ? { ...d, houses: d.houses.map((x) => ({ ...x, odds: x.odds.map((o) => ({ ...o, p: r.chances[x.house][o.grade] })) })) } : d, r.value, envoyer))), fermer);
    document.querySelector('.simu').append(fenetre);
    fenetre.showModal();
    fenetre.focus();
  }

  // --- L'ouverture ---------------------------------------------------------------

  /**
   * Un article `bug` est un coffret bugué ou mélangé (`mix`) : { line, rates, chance, real }, avec `normal()`, ce que contient le vrai, pour comparer.
   * Un booster ou un article à ouvrir. `quoi` : { titre, serie, cout(), prix, demande(), boosters() → [{ serie, places, art }], lot() → [[places, combien]], article, cadeau, creation }.
   * `reserve` : tout un lot mis de côté, déjà payé, { titre, boites, detail } ; ses boosters viennent de plusieurs séries, et ceux d'une création portent `apart` si leurs cartes ne comptent pas pour les paliers.
   * `cadeau` : le palier qui l'offre ; il n'y a alors ni prix ni quantité. `creation` : un booster inventé, { name, line, apart, places }, dont les chances se disent en euros.
   * Trois temps : l'emballage fermé, les cartes, le résultat. Un article passe par l'étal, où ses boosters attendent d'être ouverts.
   */
  function ouverture(quoi) {
    const { article, cadeau, creation, reserve } = quoi;
    const bug = article?.bug;
    const classique = quoi.serie.id === '30th-c';
    const zone = h('div', { class: 's-zone' });
    let tour = 0; // une ouverture abandonnée en route ne doit rien afficher
    let prets; // [{ serie, places, art, tirage, ouvert }]
    let promos;
    let attente;
    let atteints; // paliers franchis par cette ouverture

    /** Tire d'avance, pour que les images soient là quand on déchire. */
    function preparer() {
      prets = quoi.boosters().map((b) => ({ ...b, tirage: tirer(b.places), ouvert: false }));
      promos = quoi.promos?.() ?? [];
      clearTimeout(attente); // tant qu'on fait glisser le curseur, on ne charge rien
      attente = setTimeout(() => precharger(aMontrer(article ? prets.slice(0, 1) : prets)), 200);
    }
    const precharger = (tirages) => { for (const t of tirages) if (t.carte.image) new Image().src = adresse(t.carte.image, 'high'); };
    /** Un seul booster se découvre en entier ; à partir de dix, seulement les belles cartes ; au-delà, les plus belles. Un God pack n'est jamais dans le lot : il arrête l'ouverture (voir `arret`). */
    function aMontrer(boosters) {
      if (boosters.length === 1) return boosters[0].tirage;
      const belles = boosters.filter((b) => !dieuDu(b.tirage)).flatMap((b) => b.tirage).filter((t) => t.eclat).sort((a, b) => a.eclat - b.eclat || (a.carte.price?.amount ?? 0) - (b.carte.price?.amount ?? 0));
      const rares = belles.filter((t) => t.eclat > 1);
      return (boosters.length >= 36 && rares.length ? rares : belles).slice(-MONTREES);
    }
    /** L'un après l'autre : ses cartes, puis le suivant arrive, à déchirer. On peut toujours ouvrir le reste d'un coup. */
    function unParUn(b, sorties) {
      b.ouvert = true;
      cartes([b], () => {
        const fermes = prets.filter((x) => !x.ouvert);
        if (!fermes.length) { resume(); return; }
        if (!zone.isConnected) return;
        const ici = ++tour;
        const rang = prets.length - fermes.length;
        const p = paquet(fermes, () => true, (d) => { if (ici === tour) unParUn(fermes[0], d); });
        p.el.setAttribute('aria-label', `Ouvrir le booster ${rang + 1} sur ${prets.length}`);
        precharger(fermes[0].tirage);
        const seuls = reserve ? aPart(fermes) : [];
        const lot = fermes.filter((x) => !seuls.includes(x));
        zone.replaceChildren(h('div', { class: 's-scene' }, p.el),
          h('div', { class: 's-sous-carte', role: 'status' }, h('strong', { class: 'nombre' }, `Booster ${rang + 1} sur ${prets.length}`), h('span', { class: 'nombre' }, `${dollars(valeurDe(prets.filter((x) => x.ouvert).flatMap((x) => x.tirage)))} de cartes jusqu’ici`)),
          h('p', { class: 's-avance' }, lot.length > 1 && h('button', { type: 'button', class: 'lien petit', onclick: () => dUnCoup(lot, seuls) }, `Ouvrir les ${lot.length} d’un coup`)));
        scrollTo(0, 0);
        animer(p.el, [{ opacity: 0, transform: 'translateY(12%) scale(.86)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'ease-out' });
        p.el.focus({ preventScroll: true });
      }, sorties, aLaMain(b));
    }
    /** Ouvre tout un lot d'un coup, sauf ce qui mérite d'être ouvert à la main : ses God packs, puis `apres`. */
    function dUnCoup(lot, apres = [], sorties) {
      const dieux = lot.filter((b) => dieuDu(b.tirage)).sort((a, b) => dieuDu(b.tirage).chance - dieuDu(a.tirage).chance);
      for (const b of lot) b.ouvert = !dieux.includes(b);
      cartes(lot.filter((b) => b.ouvert), () => arret([...dieux, ...apres], true), sorties);
    }
    /**
     * L'ouverture rapide s'arrête sur un booster : les autres défilent, freinent, et celui-là reste seul au milieu, à déchirer. Les suivants arrivent sans défilé (`defile`).
     * Après le dernier, le résultat.
     */
    function arret([b, ...reste], defile) {
      if (!b) { resume(); return; }
      if (!zone.isConnected) return;
      const ici = ++tour;
      const divin = dieuDu(b.tirage);
      const p = paquet([b], () => true, (sorties) => { if (ici === tour) { b.ouvert = true; cartes([b], () => arret(reste), sorties, true); } });
      precharger(b.tirage);
      const rang = prets.indexOf(b);
      const voisins = defile && !calme() ? [-9, -8, -7, -6, -5, -4, -3, -2, -1, 1, 2].map((i) => { const v = prets.at((rang + i) % prets.length); return h('span', { style: `--i:${i}` }, photo(v.art, v.serie, 'photo')); }) : [];
      const [halo, onde, file, lui] = [h('span', { class: 's-halo' }), h('span', { class: 's-onde' }), h('div', { class: 's-defile', 'aria-hidden': 'true' }, voisins), h('div', { class: 's-arrive', inert: true }, p.el)];
      const mot = h('div', { class: 's-sous-carte', role: 'status' }, h('strong', {}, divin ? 'Attends…' : 'Stop !'), h('span', {}, divin ? 'Ce booster n’est pas comme les autres. Déchire-le.' : reste.length ? `Il reste ${reste.length + 1} boosters de réimpressions : déchire-les un par un.` : 'Il reste le booster de réimpressions : déchire-le.'));
      zone.replaceChildren(h('div', { class: 's-scene s-arret', 'data-eclat': divin ? 3 : 2 }, halo, onde, file, lui), mot);
      scrollTo(0, 0);
      const pas = p.el.offsetWidth * 1.14; // d'un booster au suivant, comme dans la feuille de style
      const frein = voisins.length ? 1500 : 0;
      const [apparait, glisse] = [[{ opacity: 0 }, { opacity: 1 }], [{ transform: `translateX(${pas * 9.4}px)`, easing: 'cubic-bezier(.12,.62,.2,1)' }, { transform: `translateX(${pas * -.09}px)`, offset: .9, easing: 'ease-in-out' }, { transform: 'none' }]];
      if (frein) { animer(file, glisse, { duration: frein }); animer(lui, glisse, { duration: frein }); }
      for (const v of voisins) animer(v, [{ opacity: 1 }, { opacity: 0, scale: .8 }], { duration: 420, delay: frein, easing: 'ease-out' });
      animer(halo, [{ opacity: 0, transform: 'scale(.3)' }, { transform: 'scale(1.2)', offset: .5 }, { transform: 'none' }], { duration: 900, delay: frein });
      animer(onde, [{ opacity: 0, transform: 'scale(.35)' }, { opacity: .9, offset: .15 }, { opacity: 0, transform: 'scale(1.7)' }], { duration: 800, delay: frein + 60 });
      animer(mot, apparait, { duration: 350, delay: frein + 250 });
      animer(p.el, frein ? [{ transform: 'none' }, { transform: 'scale(1.13) rotate(-3deg)', offset: .22 }, { transform: 'scale(1.13) rotate(3deg)', offset: .42 }, { transform: 'scale(1.1) rotate(-2deg)', offset: .6 }, { transform: 'scale(1.05) rotate(1deg)', offset: .78 }, { transform: 'none' }]
        : [{ opacity: 0, transform: 'translateY(22%) scale(.7)' }, { opacity: 1, transform: 'translateY(-3%) scale(1.06)', offset: .6 }, { transform: 'none' }], { duration: frein ? 760 : 520, delay: frein, fill: 'backwards' })
        .then(() => { if (ici !== tour) return; lui.inert = false; p.el.focus({ preventScroll: true }); });
    }

    // 1. L'emballage fermé, et les chances
    function ferme(focus = true) {
      const moi = ++tour;
      preparer();
      const scene = h('div', { class: 's-scene' });
      /** Paie, puis range les cartes : elles sont à moi même si je quitte avant la fin. */
      const partir = async () => {
        if (finie(quoi.prix)) return false;
        try {
          const { reached, ...c } = await api('POST', '/api/simulateur/ouvrir', { ...quoi.demande(), cards: aRanger([...promos, ...prets.filter((b) => !b.apart).flatMap((b) => b.tirage)]), apart: aRanger(prets.filter((b) => b.apart).flatMap((b) => b.tirage)) });
          atteints = reached ?? [];
          noter({ ...c, ready: c.ready - atteints.length }); // ils s'annoncent avec le résultat
          connus.clear(); // la progression des séries a changé
        } catch (e) {
          annoncer(e.message);
          if (cadeau || reserve) dispatchEvent(new Event('hashchange')); // il a changé depuis, ou il est déjà pris : la page se relit
          return false;
        }
        garderTotal(ajouterAuTotal(lireTotal(), prets.map((b) => b.tirage), quoi.cout(), article ? promos : null, reserve));
        panneau.inert = true;
        table.classList.add('s-partie');
        return true;
      };
      const suite = (sorties) => { if (moi !== tour) return; if (article) etal(); else if (prets.length > 1 && mode === 'un') unParUn(prets[0], sorties); else if (prets.length > 1) { const seuls = reserve ? aPart(prets) : []; dUnCoup(prets.filter((b) => !seuls.includes(b)), seuls, sorties); } else cartes(prets, resume, sorties); };
      const objet = article ? boite(partir, suite) : paquet(prets, partir, suite);
      const poser = () => scene.replaceChildren(objet.el);
      poser();
      const bouton = h('button', { type: 'button', class: 'bouton fort s-ouvrir', onclick: () => objet.ouvrir() });
      const cout = h('p', { class: 's-cout nombre' });
      const aide = h('p', { class: 's-aide' });
      const chances = h('section', { class: 's-chances', 'aria-live': 'off' });
      /** Paie sans ouvrir : le paquet file dans l'onglet « Réserve ». */
      const cote = h('button', { type: 'button', class: 'bouton s-garde', onclick: async () => {
        if (finie(quoi.prix)) return;
        cote.disabled = bouton.disabled = true;
        try {
          const { cards, ...demande } = quoi.demande();
          const r = await api('POST', '/api/simulateur/reserve', cadeau ? { gifts: [cadeau.id] } : demande);
          const [de, a] = [objet.el, pastilleReserve.parentElement].map((el) => el.getBoundingClientRect());
          await animer(objet.el, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-6%) scale(1.04)', offset: .25 }, { transform: `translate(${a.left + a.width / 2 - de.left - de.width / 2}px, ${a.top + a.height / 2 - de.top - de.height / 2}px) scale(.08)`, opacity: .4 }], { duration: 620, easing: 'cubic-bezier(.5,0,.7,1)', fill: 'none' });
          noter(r.account);
          animer(pastilleReserve, [{ transform: 'none' }, { transform: 'scale(1.6)', offset: .3 }, { transform: 'none' }], { duration: 450, fill: 'none' });
          annoncer(`${pluriel(r.boosters, 'booster')} de côté. ${r.account.reserve > r.boosters ? `Ta réserve en compte ${r.account.reserve}.` : 'À ouvrir quand tu veux.'}`, { nom: 'Voir', faire: () => { location.hash = lien('reserve'); } });
          if (!table.isConnected) return;
          if (cadeau) { location.hash = lien('paliers'); return; }
          chiffrer();
          animer(objet.el, [{ opacity: 0, transform: 'translateY(8%)' }, { opacity: 1, transform: 'none' }], { duration: 320, fill: 'none' });
        } catch (e) { annoncer(e.message); }
        cote.disabled = bouton.disabled = false;
      } }, 'Mettre de côté');
      const chiffrer = () => {
        const n = prets.length;
        const c = quoi.cout();
        const [avant, apres] = [solde(), solde() - c];
        bouton.textContent = article ? 'Ouvrir' : n > 1 ? `Ouvrir ${n} boosters` : 'Ouvrir le booster';
        cout.textContent = cadeau || (reserve && !c) ? 'Offert' : reserve ? 'Déjà payé' : dollars(c);
        if (quoi.prix.off) cout.append(' ', h('span', {}, h('s', {}, dollars(quoi.prix.was * (article ? 1 : n))), ' ', remise(quoi.prix)));
        aide.textContent = reserve ? '' : cadeau ? `Ton cadeau pour ${nomPalier(cadeau)}.` : [avant >= 0 && apres < 0 && `Ton solde passera sous zéro : ${ecrireSolde(apres)}.`,
          quoi.prix.off && (quoi.prix.span === 'day' ? 'Promo du jour, jusqu’à minuit.' : `Promo de la semaine, ${jusqua(quoi.prix.until)}.`),
          quoi.prix.kind === 'marche' && 'Prix du marché européen, toutes langues confondues : en français, il s’en vend trop peu pour une cote sûre.',
          quoi.prix.kind === 'estime' && 'Prix du jeu, estimé d’après son contenu : ColleMon n’a pas de prix fiable pour lui.',
          quoi.prix.kind === 'ajuste' && !quoi.prix.off && `En vrai, il coûte ${enVrai(quoi.prix.real)}. Ici c’est plus cher, sinon on y gagnerait à tous les coups.`].filter(Boolean).join(' ');
        if (reserve && !quoi.lot().length) return; // que des créations : leurs chances ne se disent pas en raretés
        (creation ? montrerValeurs : montrerChances)(chances, quoi.lot(), article ? `Tes chances avec ${prets.length > 1 ? `ces ${prets.length} boosters` : 'ce booster'}` : n > 1 ? `Tes chances avec ${n} boosters` : 'Tes chances avec un booster');
      };
      const quantites = !article && !cadeau && !reserve && quantite((n) => { combien = n; preparer(); objet.eventail(prets); chiffrer(); facon.hidden = n < 2; });
      const facon = h('div', { class: 's-facon', hidden: prets.length < 2 }, choix(MODES, mode, (m) => { mode = m; try { localStorage.setItem('simulateur-mode', m); } catch { /* navigation privée */ } }));
      facon.firstChild.setAttribute('aria-label', 'Comment les ouvrir');
      chiffrer();
      const suivi = h('p', { class: 's-suivi nombre' });
      if (!article && !creation && !reserve) lire(quoi.serie.id).then(({ serie }) => suivi.replaceChildren(...paliers.ligne(serie.track)), () => {});
      const { arts } = quoi.serie.booster ?? { arts: [] };
      const illustrations = !article && arts.length > 1 && h('div', { class: 's-illustrations', role: 'group', 'aria-label': 'Illustration du booster' }, arts.map((a, i) => h('button', { type: 'button', 'aria-label': `Illustration ${i + 1}`, 'aria-pressed': i === quoi.art, onclick: (e) => {
        quoi.art = i;
        for (const b of e.currentTarget.parentElement.children) b.setAttribute('aria-pressed', b === e.currentTarget);
        const suite = auHasard(arts, prets.length, a);
        for (const [k, b] of prets.entries()) b.art = suite[k];
        objet.eventail(prets);
      } }, photo(a, quoi.serie, 'photo'))));
      const panneau = h('div', { class: 's-panneau' }, h('h1', { class: `s-titre${article || creation || reserve ? '' : ' s-logo'}` }, reserve ? reserve.titre : article ? article.name : creation ? h('span', { class: 's-logo' }, creation.name) : logo(quoi.serie), (creation || bug || (article ? !/^divers/.test(article.set.id) : classique)) && h('span', { class: 's-sous-titre' }, creation ? creation.line : bug ? bug.line : article ? article.set.name : 'Collection Classique, trois réimpressions')),
        (article || reserve) && contenu(),
        h('div', { class: 's-action' }, quantites, !article && facon, h('div', { class: 's-lancer' }, bouton, cout), !reserve && cote, aide), !article && !creation && !reserve && suivi, chances);
      const table = h('div', { class: 's-table' }, h('div', { class: 's-gauche' }, scene, illustrations), panneau);
      zone.replaceChildren(table);
      if (focus) bouton.focus({ preventScroll: true });
    }

    /** Combien de boosters : quatre nombres tout prêts, un curseur de 1 à 100, et un champ où écrire le sien. */
    function quantite(changer) {
      let prevu = 0;
      const regler = (n, source) => {
        if (source !== champ) champ.value = n;
        if (source !== curseur) curseur.value = Math.min(n, 100);
        curseur.style.setProperty('--part', `${(Math.min(n, 100) - 1) / .99}%`);
        for (const [i, b] of [...boutons.children].entries()) b.setAttribute('aria-pressed', QUANTITES[i] === n);
        if (n === combien) return;
        cancelAnimationFrame(prevu); prevu = requestAnimationFrame(() => changer(n));
      };
      const boutons = choix(QUANTITES.map((n) => [n, String(n)]), combien, (n) => regler(n));
      boutons.classList.add('s-quantites'); boutons.setAttribute('aria-label', 'Combien de boosters');
      const curseur = h('input', { type: 'range', class: 's-curseur', min: 1, max: 100, 'aria-label': 'Combien de boosters, de 1 à 100', oninput: () => regler(Number(curseur.value), curseur) });
      const champ = h('input', { type: 'text', class: 's-ecrire nombre', inputmode: 'numeric', maxlength: 5, autocomplete: 'off', 'aria-label': `Écris combien de boosters, jusqu’à ${MAXIMUM}`, onfocus: () => champ.select(),
        oninput: () => { const n = quantiteDe(champ.value); if (n) regler(n, champ); }, onchange: () => { champ.value = quantiteDe(champ.value) ?? combien; }, onkeydown: (e) => { if (e.key === 'Enter') champ.blur(); } });
      regler(combien);
      return h('div', { class: 's-nombre' }, boutons, h('div', { class: 's-doser' }, curseur, champ));
    }

    /** Ce qu'il y a dans la boîte : les boosters de chaque série, et les cartes promo. */
    function contenu() {
      const series = Map.groupBy(prets, (b) => b.serie.id);
      const incertain = article?.sets.length > 1 && article.sets.some((s) => !s.count);
      return h('section', { class: 's-dedans' },
        h('ul', { class: 's-lots' }, series.size > 10 ? h('li', { class: 's-foule' }, h('span', {}, h('strong', {}, pluriel(prets.length, 'booster')), `de ${series.size} séries`), h('span', { class: 's-minis' }, [...series.values()].map((l) => h('span', { title: l[0].serie.name }, photo(l[0].art, l[0].serie, 'photo'))))) : [...series.values()].map((l) => h('li', {}, h('span', { class: 's-mini' }, photo(l[0].art, l[0].serie, 'photo')), h('span', {}, h('strong', {}, pluriel(l.length, 'booster')), l[0].serie.name))),
          reserve?.detail,
          article?.content.cards.length > 0 && h('li', {}, h('span', { class: 's-mini s-promos' }, article.content.cards.slice(0, 3).map((c) => image(c, 'low'))), h('span', {}, h('strong', {}, pluriel(article.promos, 'carte'), ' promo'), article.content.choice ? `parmi ${article.content.cards.length}` : article.content.cards.slice(0, 2).map((c) => c.name).join(', ')))),
        incertain && h('p', { class: 'petit discret' }, 'La répartition exacte entre les séries n’est pas connue : elle change à chaque ouverture.'));
    }

    /** Une ligne par chance : son nom, sa probabilité, sa barre. D'une quantité à l'autre, les barres glissent. */
    function barres(el, lignes) {
      const anciennes = new Map([...el.querySelectorAll('.s-chance')].map((l) => [l.dataset.cle, l]));
      return h('ul', { class: 's-lignes' }, lignes.map(({ cle, eclat, raretes = [], nom, auMoins, taux }) => {
        const li = anciennes.get(cle) ?? h('li', { class: 's-chance', 'data-cle': cle, 'data-eclat': eclat }, h('span', { class: 's-symboles' }, raretes.slice(0, 2).map(symbole)), h('span', { class: 's-rarete' }, nom), h('strong', { class: 'nombre' }), h('span', { class: 's-barre' }, h('i', {})), h('span', { class: 's-taux nombre' }));
        li.querySelector('strong').textContent = pourcent(auMoins);
        li.querySelector('i').style.width = `${Math.max(auMoins * 100, .8)}%`;
        li.querySelector('.s-taux').textContent = taux;
        return li;
      }));
    }
    const frequence = (l) => [unSur(l.p), prets.length > 1 && l.attendu >= 1.5 && `environ ${Math.round(l.attendu)} en tout`].filter(Boolean).join(', ');
    const vitrine = (cartes, dessous) => h('ul', { class: 's-visees' }, cartes.map((c) => h('li', {}, h('button', { type: 'button', class: 's-carte', 'aria-label': `Agrandir ${c.name}`, onclick: () => agrandir(c) }, image(c, 'low')), dessous(c))));

    /** Un booster inventé : une chance de s'y retrouver, et des cartes de tous les prix. */
    const montrees = creation && vitrine(exemples(creation.places, 5), ({ price: { amount } }) => h('strong', { class: 'nombre' }, amount < 1000 ? dollars(amount) : montant(Math.round(amount))));
    function montrerValeurs(el, [[places, n]], titre) {
      el.replaceChildren(h('h2', {}, titre), barres(el, [
        { cle: 'rentable', eclat: 'gain', nom: 'Rentable', auMoins: rentable(places, quoi.prix.amount, n), taux: `Les cartes valent ${n > 1 ? 'en tout ' : ''}au moins ${dollars(quoi.cout())}` },
        ...chancesParPrix(places, n).map((l) => ({ ...l, cle: String(l.from), nom: `Une carte à ${montant(l.from)} ou plus`, taux: frequence(l) })),
      ]), h('h3', {}, 'Ce qu’on peut y trouver'), montrees,
      h('p', { class: 's-note' }, `Booster inventé pour ColleMon, avec de vraies cartes à leur prix du jour. En moyenne, il en contient pour ${dollars(valeurMoyenne(places))}. Une carte dix fois plus chère est cent fois plus rare.${creation.apart ? ' Celles-ci ne comptent pas pour les paliers : à ce prix-là, ce serait trop facile.' : ''}`));
    }

    /** Ce qui distingue ce coffret du vrai : ses chances, et parfois ses boosters. */
    function noteBug() {
      const contenu = (sets) => sets.map((s) => `${s.count} ${quoi.nomDe(s.id)}`).join(', ').replace(/, ([^,]*)$/, ' et $1');
      const autre = !article.mix && contenu(bug.real) !== contenu(article.sets);
      return `${article.mix ? 'Coffret inventé' : 'Coffret déréglé exprès'} pour ColleMon, avec de vraies cartes à leur prix du jour.${autre ? ` Le vrai contient ${pluriel(bug.real.reduce((n, s) => n + s.count, 0), 'booster')} : ${contenu(bug.real)}.` : ''}`;
    }
    function montrerChances(el, lot, titre) {
      const lignes = chancesDe(lot);
      const avant = new Map(bug ? chancesDe(quoi.normal()).map((l) => [l.cle, l]) : []);
      const fois = (l) => { const x = l.p / avant.get(l.cle)?.p; return x > 1.5 ? `${Math.round(x)} fois plus qu’en vrai` : ''; };
      const cartes = visees(lot, 5);
      const seule = lot.length === 1;
      const recente = quoi.recente();
      const dieux = lignes.filter((l) => l.dieu);
      const tauxDe = new Map(cartes.map((v) => [v.carte, v.auMoins]));
      el.replaceChildren(h('h2', {}, titre), barres(el, [...(bug ? [{ cle: 'rentable', eclat: 'gain', nom: 'Rentable', auMoins: bug.chance, taux: `Les cartes valent en tout au moins ${dollars(quoi.cout())}` }] : []), ...lignes.map((l) => ({ ...l, nom: l.dieu ? etiquette(l.dieu.nom) : nomsRaretes(l.raretes), taux: l.dieu ? `${unSur(l.p)} : ${l.dieu.quoi}` : [frequence(l), fois(l)].filter(Boolean).join(', ') }))]),
        cartes.length > 0 && h('h3', {}, 'Les cartes à viser'),
        cartes.length > 0 && vitrine([...tauxDe.keys()], (c) => [h('strong', { class: 'nombre' }, pourcent(tauxDe.get(c))), h('span', { class: 'nombre' }, dollars(c.price.amount))]),
        h('p', { class: 's-note' }, bug ? noteBug() : classique ? 'Toujours trois réimpressions différentes. On suppose que les trente sortent aussi souvent les unes que les autres : Pokémon ne publie pas ses taux.' : `Pokémon ne publie pas ses taux. ${recente ? 'Ceux-ci viennent de collectionneurs qui ont compté des milliers de boosters anglais.' : seule ? 'Pour cette époque, ce sont des estimations de collectionneurs.' : 'Pour les séries d’avant Épée et Bouclier, ce sont des estimations.'}${dieux.length ? dieux.every((l) => l.dieu.compte) ? ` Pour le ${dieux[0].dieu.nom}, le compte est de ${dieux[0].dieu.compte}.` : ` Ceux des ${dieux.at(-1).dieu.nom}s sont estimés : ils sont trop rares pour être bien comptés.` : ''} Une carte reverse compte au prix de la carte normale.`));
    }

    /** Le coffret fermé : il s'incline un peu dans la main, et s'ouvre d'un clic, dans un éclat de lumière. */
    function boite(partir, suite) {
      const vue = bug ? buguee(article, 'zoom') : imageArticle(article, article.set, 'zoom');
      const el = h('button', { type: 'button', class: 's-boite', 'aria-label': `Ouvrir ${article.name}` }, h('span', { class: 's-eclair' }), vue);
      const main = manier(el, { calme, max: [9, 15], poser: (bascule, pivot) => { vue.style.transform = `perspective(70rem) rotateX(${bascule}deg) rotateY(${pivot}deg)`; } });
      const ouvrir = async () => {
        if (el.disabled) return;
        el.disabled = true;
        main.viser(0, 0);
        if (!(await partir())) { el.disabled = false; return; }
        await Promise.all([
          animer(vue, [{ transform: 'rotate(-1.5deg) scale(1.02)', offset: .2 }, { transform: 'rotate(1.5deg) scale(1.04)', offset: .4 }, { transform: 'scale(1.06)', opacity: 1, offset: .6 }, { transform: 'scale(1.35)', opacity: 0 }], { duration: 850, easing: 'ease-in-out' }),
          animer(el.querySelector('.s-eclair'), [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1)', offset: .7 }, { opacity: 0, transform: 'scale(1.5)' }], { duration: 950 }),
        ]);
        suite();
      };
      el.addEventListener('click', (e) => { if (!main.glisse(e)) ouvrir(); });
      return { el, ouvrir };
    }

    // L'étal : le contenu du coffret, booster après booster
    function etal(vient) {
      const moi = ++tour;
      const fermes = prets.filter((b) => !b.ouvert);
      if (!fermes.length) { resume(); return; }
      const faits = prets.length - fermes.length;
      const parLot = fermes.filter((b) => !aLaMain(b)); // les autres attendent leur tour, même quand on ouvre tout d'un coup
      const un = (b) => {
        ++tour;
        const ici = tour;
        const p = paquet([b], () => true, (sorties) => { if (ici === tour) { b.ouvert = true; cartes([b], () => etal(b), sorties); } });
        precharger(b.tirage);
        zone.replaceChildren(h('div', { class: 's-scene' }, p.el), h('p', { class: 's-avance' }, h('button', { type: 'button', class: 'lien petit', onclick: () => etal() }, 'Revenir au coffret')));
        scrollTo(0, 0);
        p.el.focus({ preventScroll: true });
      };
      const nombreux = prets.length > 36;
      const gagne = valeurDe([...promos, ...prets.filter((b) => b.ouvert).flatMap((b) => b.tirage)]);
      const suivant = h('button', { type: 'button', class: 'bouton fort', onclick: () => un(fermes[0]) }, faits ? 'Ouvrir le suivant' : 'Ouvrir le premier');
      const tout = h('button', { type: 'button', class: 'bouton', onclick: () => dUnCoup(parLot, fermes.filter(aLaMain)) }, parLot.length > 1 ? `Ouvrir les ${parLot.length} d’un coup` : 'Ouvrir le dernier');
      const casier = (b, i) => {
        if (!b.ouvert) return h('button', { type: 'button', class: 's-case', 'aria-label': `Ouvrir le booster ${i + 1}, ${b.serie.name}`, onclick: () => un(b) }, photo(b.art, b.serie, 'photo'));
        const [mieux] = regrouper(b.tirage);
        const el = h('button', { type: 'button', class: 's-case s-ouverte', 'data-eclat': mieux.eclat, 'aria-label': `Agrandir ${mieux.carte.name}`, onclick: () => enGrand({ ...mieux.carte, kind: genreDe(mieux) }) }, h('span', { class: 's-face' }, image(mieux.carte, 'low')), etiquette(dieuDu(b.tirage)?.nom), h('span', { class: 's-prix nombre' }, dollars(valeurDe(b.tirage))));
        if (b === vient) animer(el, [{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380 });
        return el;
      };
      zone.replaceChildren(h('div', { class: 's-etal' },
        h('div', { class: 's-barre-etal' }, h('div', {}, h('h1', {}, article.name), h('p', { class: 'nombre', role: 'status' }, faits ? `${faits} sur ${prets.length} ouverts, ${dollars(gagne)} de cartes` : `${pluriel(prets.length, 'booster')}${promos.length ? ` et ${pluriel(promos.length, 'carte')} promo` : ''}`)),
          h('div', { class: 's-boutons' }, suivant, parLot.length > 1 && tout)),
        promos.length > 0 && h('ul', { class: 's-grille s-etal-promos' }, promos.map((t) => carteTiree({ ...t, n: 1, eclat: 0 }))),
        h('div', { class: 's-cases' }, prets.slice(0, 36).map(casier)),
        nombreux && h('p', { class: 'discret' }, `Et ${prets.length - 36} autres boosters.`)));
      if (!vient && !faits) for (const [i, el] of [...zone.querySelectorAll('.s-etal-promos > li, .s-case')].entries()) animer(el, [{ transform: 'translateY(-2rem) scale(1.1)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: Math.min(i * 45, 700) });
      scrollTo(0, 0);
      if (moi === tour) suivant.focus({ preventScroll: true });
    }

    // 2. Les cartes, une par une. `sorties` : l'endroit de l'écran où elles viennent de quitter le booster. `impose` : on ne peut pas les passer.
    function cartes(boosters, fin, sorties, impose = article && boosters.some(aLaMain)) {
      const moi = ++tour;
      const suite = aMontrer(boosters);
      if (!suite.length) { fin(); return; }
      precharger(suite);
      let rang = -1;
      const pile = h('div', { class: 's-pile' });
      const nom = h('strong', {});
      const details = h('span', { class: 's-details' });
      const compte = h('span', { class: 'petit discret nombre' });
      const scene = h('div', { class: 's-scene s-cartes' }, h('span', { class: 's-halo' }), pile);
      const indice = h('p', { class: 's-aide s-indice' }, 'Soulève la carte pour voir le bord de la suivante.');
      let dejaFait = suite.length < 2;
      try { dejaFait ||= Boolean(localStorage.getItem('simulateur-souleve')); } catch { /* navigation privée */ }
      const poser = (t) => {
        const cachee = t.eclat > 0 || rang < 0; // la première se présente de dos, puis se retourne seule
        const corps = h('span', { class: 's-corps' }, h('span', { class: 's-face' }, image(t.carte, 'high'), (t.eclat > 0 || t.reverse) && h('span', { class: 's-reflet' })), h('span', { class: 's-dos' }));
        const el = h('button', { type: 'button', class: `s-tirage${cachee ? ' s-cachee' : ''}`, 'data-eclat': t.eclat }, corps);
        el.tiree = t;
        let prise = null; // la carte tenue du doigt ou de la souris
        let bouge = false;
        el.addEventListener('pointerdown', (e) => { if (e.button || prise) return; prise = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, v: 0, t: e.timeStamp }; bouge = false; el.setPointerCapture(e.pointerId); }); // un coup sec sort de la fenêtre avant d'être reconnu
        el.addEventListener('pointermove', (e) => {
          if (prise) {
            if (e.pointerId !== prise.id) return; // un second doigt ne compte pas
            const [dx, dy, dt] = [e.clientX - prise.x, e.clientY - prise.y, e.timeStamp - prise.t];
            if (dt > 0) prise.v = prise.v * .4 + (dy - prise.dy) / dt * .6;
            Object.assign(prise, { dx, dy, t: e.timeStamp });
            if (!bouge && Math.hypot(dx, dy) > 6) { bouge = true; el.classList.add('s-tenue'); if (!el.classList.contains('s-cachee')) decouvrir(); }
            if (bouge) soulever(el, dx, dy);
          } else if (e.pointerType === 'mouse') { // la carte s'incline sous la souris
            const r = el.getBoundingClientRect();
            const [x, y] = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
            for (const [k, v] of [['--ry', `${(x - .5) * 16}deg`], ['--rx', `${(.5 - y) * 16}deg`], ['--mx', `${x * 100}%`]]) el.style.setProperty(k, v);
            el.sursis = 0; el.matiere?.pencher((x - .5) * 1.1, (.5 - y) * 1.1);
          }
        });
        const fini = (e) => {
          if (prise?.id !== e.pointerId) return;
          const { dx, dy, v, t } = prise;
          prise = null;
          if (!bouge) return; // un simple appui : le clic s'en charge
          el.classList.remove('s-tenue');
          const vers = e.type === 'pointerup' && versOu(dx, dy, e.timeStamp - t > 80 ? 0 : v, el.offsetHeight); // tenue immobile, elle n'a plus d'élan
          const cachee = el.classList.contains('s-cachee');
          if (vers && !cachee) { avancer(vers, [dx, dy]); return; }
          reposer(el);
          if (vers) retourner(el);
        };
        for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, fini);
        el.addEventListener('pointerleave', () => { if (!prise) for (const k of ['--rx', '--ry', '--mx']) el.style.removeProperty(k); });
        el.addEventListener('click', (e) => { if (!bouge || !e.detail) toucher(); }); // pas après un glissé ; au clavier, toujours
        return el;
      };
      /** La carte suit le doigt vers le haut et les côtés, et penche comme si on la prenait par le bas. Encore de dos, elle résiste. */
      const soulever = (el, dx, dy) => {
        const cachee = el.classList.contains('s-cachee');
        const [x, y] = [dx, dy < 0 ? dy : dy * .15].map((v) => v * (cachee ? .25 : 1));
        const part = (v) => Math.max(0, Math.min(1, v / (el.offsetHeight * .2)));
        el.style.translate = `${x}px ${y}px`;
        el.style.rotate = `${x * .03}deg`;
        el.style.setProperty('--rx', `${part(-y) * 9}deg`);
        if (!cachee) pile.style.setProperty('--leve', part(Math.max(-y, Math.abs(x))));
      };
      let remettre = null;
      /** Dessous, la suivante montre son vrai bord, même si c'est une belle carte. */
      const decouvrir = () => {
        clearTimeout(remettre);
        if (pile.children.length > 1) pile.firstElementChild.classList.remove('s-cachee');
        if (indice.isConnected) { indice.remove(); try { localStorage.setItem('simulateur-souleve', '1'); } catch { /* navigation privée */ } }
      };
      /** Elle retombe à sa place ; une belle carte aperçue dessous se remet de dos, à retourner. */
      const reposer = (el) => {
        for (const k of ['translate', 'rotate', '--rx', '--ry']) el.style.removeProperty(k);
        pile.style.removeProperty('--leve');
        const dessous = pile.children.length > 1 && pile.firstElementChild;
        if (dessous && suite[rang + 1].eclat) remettre = setTimeout(() => dessous.classList.add('s-cachee'), calme() ? 0 : 400);
      };
      let annonce; // le God pack déjà annoncé
      /** L'étiquette dorée claque sur la carte, puis se range au-dessus de la pile jusqu'à la fin du booster. */
      const annoncerDieu = (dieu) => {
        annonce = dieu;
        passer.remove(); // un God pack se regarde jusqu'au bout
        const el = etiquette(dieu.nom, { style: `--n:${dieu.nom.length}` });
        scene.append(el);
        const rangee = getComputedStyle(el).transform;
        animer(el, [{ transform: 'scale(2.6) rotate(12deg)', opacity: 0 }, { transform: 'scale(.92) rotate(-3deg)', opacity: 1, offset: .12 }, { transform: 'none', offset: .19 }, { transform: 'scale(1.04)', offset: .72, easing: 'cubic-bezier(.6,0,.2,1)' }, { transform: rangee }], { duration: 2500, easing: 'ease-out' });
        animer(pile, [{ transform: 'none' }, { transform: 'scale(.95)', offset: .3 }, { transform: 'none' }], { duration: 420, delay: 260, fill: 'none' });
        animer(scene.querySelector('.s-halo'), [{ transform: 'scale(.55)' }, { transform: 'scale(1.35)', offset: .4 }, { transform: 'none' }], { duration: 1300, delay: 240, fill: 'none' });
      };
      /** La carte du dessus prend sa vraie matière, et un rayon de lumière la traverse. */
      const habiller = (el) => {
        const t = el.tiree;
        if (el.matiere || reglages.relief !== 'oui' || !t.carte.image) return;
        const kind = genreDe(t);
        if (finition(t.carte, kind).genre === 'mate') return;
        el.sursis = 1;
        el.matiere = poserMatiere(el.querySelector('.visuel'), t.carte, { kind, url: adresse(t.carte.image, 'high'), prete: (f) => {
          if (!f) return;
          el.querySelector('.s-reflet')?.remove();
          if (calme()) { el.matiere.pencher(.3, .15); return; }
          const debut = performance.now();
          const balayer = (now) => {
            const k = (now - debut) / 1700;
            if (!el.sursis || !el.isConnected) return;
            el.matiere.pencher(.9 * Math.cos(Math.min(1, k) * Math.PI) * (1 - Math.min(1, k) * .55), .35 * Math.sin(Math.min(1, k) * Math.PI));
            if (k < 1) requestAnimationFrame(balayer);
          };
          requestAnimationFrame(balayer);
        } });
      };
      const legender = () => {
        const t = suite[rang];
        const cachee = pile.lastElementChild.classList.contains('s-cachee');
        if (!cachee) habiller(pile.lastElementChild);
        if (t.dieu !== annonce) { scene.querySelector('.s-dieu')?.remove(); if (!cachee) annoncerDieu(t.dieu); } // il ne reste que des cartes de God pack après la première
        scene.classList.toggle('s-divin', Boolean(annonce) && t.dieu === annonce);
        scene.dataset.eclat = t.eclat;
        scene.classList.toggle('s-devoilee', !cachee);
        nom.textContent = cachee ? (t.eclat ? 'Retourne-la…' : '') : t.carte.name;
        details.replaceChildren(...(cachee ? [] : [symbole(t.carte.rarity), `${t.carte.rarity === 'Sans Rareté' ? 'Réimpression' : rarete(t.carte.rarity).court}${t.reverse ? ' reverse' : ''}`, t.carte.price && h('span', { class: 's-prix nombre' }, dollars(t.carte.price.amount)), t.dieu && h('span', { class: 'lecteur' }, t.dieu.nom), t.swirl && h('strong', { class: 's-swirl' }, 'Avec un swirl !'), t.eclat > 1 && (t.dieu || t.sur > 1) && h('span', { class: 's-chanceux nombre' }, unSur(t.dieu?.chance ?? t.source.p ?? 1 / t.sur))].filter(Boolean)));
        pile.lastElementChild.setAttribute('aria-label', cachee ? 'Retourner la carte' : `${t.carte.name}. ${rang + 1 < suite.length ? 'Carte suivante' : 'Voir le résultat'}`);
        compte.textContent = `${rang + 1} sur ${suite.length}`;
      };
      const avancer = (vers = 'droite', [x, y] = [0, 0]) => {
        clearTimeout(remettre);
        pile.style.removeProperty('--leve');
        const partie = pile.lastElementChild;
        if (rang + 1 >= suite.length) { tour++; fin(); return; }
        if (rang < 0) pile.append(poser(suite[0]));
        rang++;
        if (rang && partie) {
          partie.disabled = true;
          partie.matiere?.fermer();
          partie.classList.add('s-envolee');
          if (calme()) partie.remove(); else { // elle s'en va par-dessus la suivante, d'où on l'a lâchée
            const loin = { haut: `translate(${x * 2}px, calc(${y}px - 90%)) rotate(${x * .08}deg)`, gauche: 'translateX(-130%) rotate(-14deg)', droite: 'translateX(130%) rotate(14deg)' }[vers];
            for (const k of ['translate', 'rotate']) partie.style.removeProperty(k);
            scene.append(partie);
            animer(partie, [{ transform: `translate(${x}px, ${y}px) rotate(${x * .03}deg)` }, { transform: loin, opacity: 0 }], { duration: 320 }).then(() => partie.remove());
          }
        }
        if (suite[rang + 1]) pile.prepend(poser(suite[rang + 1]));
        for (const c of pile.children) c.tabIndex = c === pile.lastElementChild ? 0 : -1;
        legender();
        pile.lastElementChild.focus({ preventScroll: true });
      };
      const retourner = async (el) => {
        if (el.disabled) return;
        el.disabled = true; // le temps de la retourner
        const corps = el.querySelector('.s-corps');
        await animer(corps, [{ transform: 'rotateY(0)' }, { transform: 'rotateY(90deg) scale(1.06)' }], { duration: 190, easing: 'ease-in', fill: 'none' });
        if (!el.isConnected || moi !== tour) return;
        el.classList.remove('s-cachee');
        el.disabled = false;
        legender();
        el.focus({ preventScroll: true });
        boutique.eclats(scene, suite[rang].eclat);
        animer(corps, [{ transform: 'rotateY(-90deg) scale(1.06)' }, { transform: 'rotateY(0)' }], { duration: 420, easing: 'cubic-bezier(.2,1.2,.4,1)', fill: 'none' });
      };
      /** Passe la suite, mais s'arrête devant un God pack qu'on n'a pas encore vu. */
      const sauter = () => {
        const dieu = suite.findIndex((t) => t.dieu);
        if (dieu < 0 || annonce) { tour++; fin(); return; }
        if (dieu > rang) { pile.firstElementChild.replaceWith(poser(suite[dieu])); rang = dieu - 1; avancer(); } else retourner(pile.lastElementChild);
      };
      const passer = h('button', { type: 'button', class: 'lien petit', onclick: sauter }, boosters.length === 1 && prets.length > 1 ? 'Passer' : 'Voir le résultat');
      const toucher = () => { const el = pile.lastElementChild; if (el.classList.contains('s-cachee')) retourner(el); else avancer(); };
      zone.replaceChildren(scene, h('div', { class: 's-sous-carte', role: 'status' }, nom, details),
        h('p', { class: 's-avance' }, compte, !impose && passer), ...(dejaFait ? [] : [indice]));
      scrollTo(0, 0);
      avancer();
      const ici = pile.getBoundingClientRect();
      const venir = sorties?.width ? { transform: `translate(${sorties.left + sorties.width / 2 - ici.left - ici.width / 2}px, ${sorties.top + sorties.height / 2 - ici.top - ici.height / 2}px) scale(${sorties.width / ici.width})` } : { transform: 'translateY(16%) scale(.86)', opacity: 0 };
      animer(pile, [venir, { transform: 'none', opacity: 1 }], { duration: 420 }).then(() => { if (moi === tour && rang === 0 && !suite[0].eclat) retourner(pile.lastElementChild); });
    }

    // 3. Le résultat
    function resume() {
      if (!zone.isConnected) return; // la page a été quittée pendant l'ouverture
      tour++;
      noter({ ...compte, ready: compte.ready + atteints.length });
      const n = prets.length;
      const tous = [...promos, ...prets.flatMap((b) => b.tirage)];
      const valeur = valeurDe(tous);
      const cout = quoi.cout();
      const lots = regrouper(tous);
      const dieux = prets.map((b) => dieuDu(b.tirage)).filter(Boolean).sort((a, b) => a.chance - b.chance);
      const entier = n === 1 && !article;
      const gain = valeur - cout;
      const rentables = creation ? prets.filter((b) => valeurDe(b.tirage) >= quoi.prix.amount).length : 0;
      // Ce qu'il me reste de cette ouverture : une carte vendue ou notée depuis sa fiche en sort.
      const restantes = new Map(aRanger(tous).map(([id, kind, q]) => [`${id}|${kind}`, q]));
      const prixPar = new Map(tous.map((t) => [`${t.carte.id}|${genreDe(t)}`, reprise({ ...t, kind: genreDe(t) })]));
      const aVendre = (sous = Infinity) => [...restantes].filter(([k, q]) => q > 0 && prixPar.get(k) < sous);
      const vaut = (l) => l.reduce((x, [k, q]) => x + Math.round(prixPar.get(k) * 100) * q, 0) / 100;
      const ventes = h('div', { class: 's-ventes' });
      const choisies = cocher({ lot: (k) => ({ n: restantes.get(k), valeur: prixPar.get(k) }), toutes: () => aVendre().map(([k]) => k), changer: () => {
        ventes.hidden = choisies.actif;
        for (const [k, li] of tuiles) if (!choisies.actif || restantes.get(k) > 0) choisies.habiller(k, li);
      }, ceder: async (cles) => {
        await vendreListe(cles.map((k) => [...k.split('|'), '', restantes.get(k)]));
        for (const k of cles) { restantes.set(k, 0); marquer(k, 'Vendue'); }
        majVentes();
      } });
      const tuiles = new Map(); // clé → les tuiles à remettre à jour
      const majVentes = () => {
        const [toutes, petites] = [aVendre(), aVendre(1)];
        const lancer = (l) => async () => {
          const r = await vendre({ cards: l.map(([k, q]) => { const [id, kind] = k.split('|'); return [id, kind, '', q]; }) });
          for (const [k] of l) { restantes.set(k, 0); marquer(k, 'Vendue'); }
          annoncer(`${pluriel(r.count, 'carte')} vendue${r.count > 1 ? 's' : ''} : +${dollars(r.gained)}.`);
          majVentes();
        };
        ventes.replaceChildren(...(toutes.length ? [h('p', {}, 'Tes cartes sont rangées dans ', h('a', { href: lien('cartes') }, 'Mes cartes'), '. Touche une carte pour la vendre ou la faire noter.'),
          h('div', { class: 's-boutons' }, toutes.length > 1 && h('button', { type: 'button', class: 'bouton', onclick: () => { if (reste) reste.open = true; choisies.commencer(); } }, 'Choisir des cartes à vendre'), petites.length > 0 && petites.length < toutes.length && deuxFois('bouton', `Vendre les moins de ${montant(1)}, +${dollars(vaut(petites))}`, 'Appuie encore pour vendre', lancer(petites)),
            deuxFois('bouton', `Tout vendre, +${dollars(vaut(toutes))}`, 'Appuie encore pour tout vendre', lancer(toutes)))]
          : [h('p', {}, 'Tu n’as plus aucune carte de cette ouverture à vendre.')]).filter(Boolean));
      };
      const marquer = (k, mot) => { const li = tuiles.get(k); if (li) { li.classList.add('s-sortie'); li.querySelector('.s-prix').textContent = mot; } };
      const carteDuLot = (t) => {
        const k = `${t.carte.id}|${genreDe(t)}`;
        const li = carteTiree(t, () => (choisies.actif ? restantes.get(k) > 0 && choisies.toucher(k, li) : restantes.get(k) > 0 ? fiche({ ...t.carte, kind: genreDe(t), grade: '' }, ({ vendues, envoyee }) => {
          restantes.set(k, Math.max(0, restantes.get(k) - (envoyee ? 1 : vendues)));
          if (!restantes.get(k)) marquer(k, envoyee ? 'À noter' : 'Vendue');
          majVentes();
        }) : enGrand({ ...t.carte, kind: genreDe(t) })));
        tuiles.set(k, li);
        if (restantes.get(k) === 0) marquer(k, 'Vendue');
        return li;
      };
      majVentes();
      const belle = (t) => t.promo || t.eclat > (creation ? 1 : 0); // dans un booster inventé, même les petites se retournent une à une
      const [belles, autres] = entier ? [lots, []] : [lots.filter(belle), lots.filter((t) => !belle(t))];
      const reste = autres.length > 0 && h('details', { class: 's-reste' }, h('summary', {}, `Voir les ${autres.reduce((x, t) => x + t.n, 0)} autres cartes`));
      if (reste) reste.addEventListener('toggle', () => { if (reste.children.length === 1) reste.append(h('ul', { class: 's-grille' }, autres.map(carteDuLot))); });
      const encore = reserve ? h('a', { class: 'bouton fort', href: lien('reserve') }, compte.reserve ? `Retour à la réserve, ${pluriel(compte.reserve, 'booster')}` : 'Retour à la réserve') : cadeau ? h('a', { class: 'bouton fort', href: lien('paliers') }, 'Retour aux paliers')
        : h('button', { type: 'button', class: 'bouton fort', onclick: () => { ferme(); scrollTo(0, 0); } }, `${article ? 'Rouvrir le même' : 'Rouvrir'}, ${dollars(cout)}`);
      const eus = (l) => (l.dieu ? dieux.filter((d) => d.nom === l.dieu.nom && d.quoi === l.dieu.quoi) : tous.filter((t) => l.sources.includes(t.source) || (t.dieu && l.raretes.includes(t.carte.rarity)))).length;
      const comparer = n >= 9 && (creation ? chancesParPrix(creation.places, n).map((l) => ({ ...l, nom: `à ${montant(l.from)} ou plus`, eus: tous.filter((t) => t.source?.from >= l.from).length }))
        : chancesDe(quoi.lot()).map((l) => ({ ...l, nom: l.dieu ? l.dieu.nom : nomsRaretes(l.raretes), eus: eus(l) }))).filter((l) => l.eus || l.attendu >= .5);
      const combienDe = (x) => x.toLocaleString('fr-FR', { maximumFractionDigits: x < 10 ? 1 : 0 });
      const total = h('span', {}, dollars(valeur));
      zone.replaceChildren(h('div', { class: 's-resultat' },
        h('div', { class: 's-bilan' }, h('div', {}, h('p', { class: 's-valeur nombre', role: 'status' }, total, (creation || bug) && h('span', { class: `s-ecart ${gain < 0 ? 's-moins' : 's-plus'}` }, `${gain < 0 ? '−' : '+'}${dollars(Math.abs(gain))}`), [...new Set(dieux.map((d) => d.nom))].map((nom) => etiquette(nom))),
          h('p', { class: 'nombre' }, `de cartes pour ${article ? 'un coffret' : n > 1 ? `${n} boosters` : 'un booster'} ${reserve ? (cout ? `payés ${dollars(cout)}` : `offert${n > 1 ? 's' : ''}`) : cadeau ? `offert${article || n === 1 ? '' : 's'}` : `à ${dollars(cout)}`}${(creation || bug) && gain >= 0 ? ' : rentable !' : ''}`),
          creation && n > 1 && h('p', { class: 'nombre' }, rentables ? `${pluriel(rentables, 'booster')} rentable${rentables > 1 ? 's' : ''} sur ${n}.` : `Aucun des ${n} n’était rentable.`),
          dieux.length > 0 && h('p', { class: 'nombre' }, `Un ${dieux[0].nom}, c’est ${unSur(dieux[0].chance)}.`)),
        h('div', { class: 's-boutons' }, encore, !cadeau && !reserve && h('a', { class: 'bouton', href: creation || bug ? lien('creations') : article ? lien('coffrets') : '#/simulateur' }, article && !bug ? 'Un autre coffret' : creation || bug ? 'Une autre création' : 'Un autre booster'))),
        paliers.franchis(atteints),
        ventes,
        comparer && h('ul', { class: 's-bilan-raretes', 'aria-label': 'Ce que tu as eu, et ce qu’on a en moyenne' }, comparer.map((l) => h('li', { 'data-eclat': l.eclat }, h('strong', { class: 'nombre' }, l.eus), h('span', {}, l.nom), h('span', { class: 'petit discret nombre' }, l.dieu ? unSur(l.p) : `en moyenne ${combienDe(l.attendu)}`)))),
        belles.length ? h('ul', { class: 's-grille' }, belles.map(carteDuLot)) : h('p', { class: 'discret' }, 'Aucune belle carte cette fois.'), reste, choisies.barre));
      scrollTo(0, 0);
      encore.focus({ preventScroll: true });
      boutique.compter(total, 0, valeur, dollars, 900);
      const etalees = zone.querySelector('.s-resultat > .s-grille');
      if (etalees) boutique.distribuer(etalees);
    }

    ferme(false);
    return zone;
  }

  /** Le booster de réimpressions des coffrets Ultra Premium 30 ans : il s'ouvre toujours à la main, carte par carte. */
  const aLaMain = (b) => b.serie.id === '30th-c';
  /** Dans une grosse ouverture, ceux de réimpressions s'ouvrent un par un, tant qu'ils restent une surprise. */
  const aPart = (prets) => { const l = prets.filter(aLaMain); return l.length <= 10 ? l : []; };
  const recentes = (ids) => ids.every((id) => /^(swsh|cel25|sv|me|30th)/.test(id));

  /** `cadeau` : le palier qui l'offre, ou rien quand on le paie. */
  async function pageBooster(id, cadeau) {
    const { serie, places } = await lire(id);
    const { arts } = serie.booster;
    const nombre = () => cadeau?.reward.count ?? combien;
    const quoi = { serie, cadeau, art: Math.max(0, vues.has(id) ? arts.findIndex((a) => a.photo[0] === vues.get(id)) : Math.floor(Math.random() * arts.length)), recente: () => recentes([id]), prix: cadeau ? { kind: 'cadeau' } : serie.cost, cout: () => (cadeau ? 0 : Math.round(serie.cost.amount * combien * 100) / 100), demande: () => (cadeau ? { gift: cadeau.id } : { booster: id, count: combien }), lot: () => [[places, nombre()]],
      boosters: () => auHasard(arts, nombre(), arts[quoi.art]).map((art) => ({ serie, places, art })) };
    return lieu(cadeau ? 'paliers' : 'classiques', ouverture(quoi), arts[quoi.art]?.photo);
  }

  /** Un booster inventé : ses places viennent du serveur (creations.js), sa pochette se dessine ici. */
  async function pageCreation(id) {
    const creation = await api('GET', `/api/simulateur/creations/${encodeURIComponent(id)}`);
    if (creation.bug) return coffret(creation);
    const { serie, places, art } = await inventer(creation);
    const { cost } = creation;
    return lieu('creations', ouverture({ serie, creation, prix: cost, cout: () => Math.round(cost.amount * combien * 100) / 100, demande: () => ({ creation: id, count: combien }), lot: () => [[places, combien]],
      boosters: () => Array.from({ length: combien }, () => ({ serie, places, art })) }), art.photo);
  }
  async function inventer(creation) {
    const { id, places } = creation;
    const parPrix = new Map(chancesParPrix(places).map((l) => [l.from, l.p]));
    for (const x of places) { x.sinon = x.chances.at(-1).cartes; for (const c of x.chances) c.p = parPrix.get(c.from); } // `p` : par booster, pour le dire quand la carte sort
    const art = { photo: [await pochette(creation, 480, true)], large: [pochette(creation, 1000)] };
    const serie = { id, name: creation.name, booster: { arts: [art], invente: true } };
    return { serie, places, art };
  }

  // --- La réserve ------------------------------------------------------------------

  /** Les lots pareils, réunis : [{ cle, lots, nom, serie, boosters, paye, … }], les plus gros d'abord. */
  const parPile = (lots) => [...Map.groupBy(lots, (l) => `${l.what}:${l.ref}`)].map(([cle, l]) => ({ ...l[0], cle, ids: l.map((x) => x.id), qty: l.reduce((n, x) => n + x.qty, 0), boosters: l.reduce((n, x) => n + x.boosters, 0), paid: l.reduce((n, x) => n + Math.round(x.paid * 100), 0) / 100, aRendre: l.filter((x) => !x.bought) }))
    .sort((a, b) => b.boosters - a.boosters || b.paid - a.paid);

  /** Ce qui attend sur l'étagère, et le bouton qui ouvre tout. */
  async function pageReserve() {
    const zone = h('div', { class: 's-reserve' });
    const relire = async () => {
      const { lots, account } = await api('GET', '/api/simulateur/reserve');
      noter(account);
      const piles = parPile(lots);
      const ouvrables = piles.filter((p) => !p.gone);
      const n = ouvrables.reduce((x, p) => x + p.boosters, 0);
      const rendre = ({ aRendre, ...p }) => { const ids = aRendre.map((x) => x.id); const paid = aRendre.reduce((x, l) => x + Math.round(l.paid * 100), 0) / 100; return deuxFois('lien petit', paid ? `Rendre${ids.length < p.ids.length ? ` ${aRendre.reduce((x, l) => x + l.qty, 0)}` : ''}, +${dollars(paid)}` : 'Retirer', paid ? 'Appuie encore pour rendre' : 'Appuie encore pour retirer', async () => { const r = await api('POST', '/api/simulateur/reserve/rendre', { ids }); noter(r.account); annoncer(paid ? `+${dollars(r.gained)} dans ton portefeuille.` : 'C’est retiré.'); await relire(); }); };
      const objet = objetDe;
      const etale = (p) => h('li', { class: 's-attente-la' }, h(p.gone ? 'div' : 'a', { class: 's-produit', href: p.gone ? null : lien('reserve', p.cle), 'aria-label': p.gone ? null : `Ouvrir ${p.name}, ${pluriel(p.boosters, 'booster')}` },
        h('span', { class: 's-objet' }, !p.box && p.qty > 1 ? h('span', { class: 's-eventail' }, [1, -1, 0].slice(p.qty > 2 ? 0 : 1).map((i) => h('span', { style: `--i:${i}` }, objet(p)))) : objet(p), p.qty > 1 && h('b', { class: 's-combien nombre' }, String(p.qty))),
        h('span', { class: 's-etiquette' }, h('span', { class: 's-nom' }, p.name), h('span', { class: 's-serie' }, p.gone ? 'Il ne s’ouvre plus.' : p.box ? [p.set?.id && !/^divers/.test(p.set.id) && p.set.name !== p.name && p.set.name, pluriel(p.boosters, 'booster')].filter(Boolean).join(', ') : pluriel(p.boosters, 'booster')))),
      p.aRendre.some((l) => l.paid) || (p.gone && p.aRendre.length) ? rendre(p) : h('span', { class: 'petit discret' }, p.aRendre.length ? 'Cadeau d’un palier' : 'Acheté à un joueur'),
      marche && !p.gone && h('button', { type: 'button', class: 'lien petit', onclick: () => marche.vendreLot(p, () => relire().catch((e) => annoncer(e.message))).catch((e) => annoncer(e.message)) }, 'Vendre à un joueur'));
      zone.replaceChildren(...(piles.length ? [
        h('div', { class: 's-accueil' }, h('h1', {}, n ? `${pluriel(n, 'booster')} en réserve` : 'Ta réserve'), n > 0 && h('p', { class: 's-bienvenue' }, ouvrables.length > 1 ? 'Ouvre tout d’un coup, ou touche une pile pour n’ouvrir qu’elle.' : 'Ouvre-les maintenant, ou empiles-en d’autres.'),
          h('div', { class: 's-outils' }, n > 0 && h('a', { class: 'bouton fort s-tout', href: lien('reserve', 'tout') }, 'Tout ouvrir'))),
        h('ul', { class: 's-planche s-reserves' }, piles.map(etale))]
        : [h('div', { class: 's-accueil' }, h('h1', {}, 'Ta réserve est vide'), h('p', { class: 's-bienvenue' }, 'Mets des boosters et des coffrets de côté au lieu de les ouvrir, puis ouvre tout d’un coup, toutes séries mélangées. Les cadeaux de tes paliers aussi.'), h('div', { class: 's-outils' }, h('a', { class: 'bouton fort s-tout', href: '#/simulateur' }, 'Choisir un booster')))]));
      return piles;
    };
    const piles = await relire();
    return lieu('reserve', zone, lueur(piles));
  }
  /** L'image qui éclaire la page : un booster plutôt qu'une boîte, souvent sur fond clair. */
  const lueur = (piles) => [...piles.map((p) => p.art?.photo), ...piles.map((p) => p.box?.photo)].find((x) => x?.length);
  /** La pochette d'une création, dessinée quand elle est prête. */
  function sachet(p) {
    const place = h('span', { class: 's-place s-attente' });
    pochette(p, 480, true).then((url) => place.replaceWith(h('img', { src: url, alt: '', draggable: 'false' })));
    return place;
  }

  /** Ouvre toute la réserve, ou une seule pile (`cle`). */
  async function pageOuvrirReserve(cle) {
    const { lots, account } = await api('GET', '/api/simulateur/reserve');
    noter(account);
    const piles = parPile(lots.filter((l) => !l.gone && (cle === 'tout' || `${l.what}:${l.ref}` === cle)));
    if (!piles.length) { location.replace(lien('reserve')); return lieu('reserve', h('div', {})); }
    const dessous = await Promise.all(piles.map(async (p) => { // chaque pile : comment tirer un de ses paquets
      if (p.what === 'booster') { const { serie, places } = await lire(p.ref); return { p, vrais: [[places, p.qty]], boosters: () => auHasard(serie.booster.arts, p.qty).map((art) => ({ serie, places, art })) }; }
      if (p.what === 'creation') { const creation = await api('GET', `/api/simulateur/creations/${encodeURIComponent(p.ref)}`); const { serie, places, art } = await inventer(creation); return { p, vrais: [], boosters: () => Array.from({ length: p.qty }, () => ({ serie, places, art, apart: creation.apart })) }; }
      const { quoi } = await dedans(await api('GET', `/api/simulateur/${p.what === 'bug' ? 'creations' : 'items'}/${encodeURIComponent(p.ref)}`));
      const chaque = (f) => Array.from({ length: p.qty }, f).flat();
      return { p, boosters: () => chaque(() => quoi.boosters()), promos: () => chaque(() => quoi.promos()) };
    }));
    let tires;
    const tout = cle === 'tout' && piles.length > 1;
    const boites = piles.filter((p) => p.box).reduce((n, p) => n + p.qty, 0);
    const quoi = { reserve: { titre: tout ? 'Toute ta réserve' : piles[0].name, boites, detail: boites > 0 && tout && h('li', {}, h('span', { class: 's-mini' }, piles.find((p) => p.box).box.mix ? caisse(piles.find((p) => p.box).box, 'photo') : imageArticle(piles.find((p) => p.box).box, {})), h('span', {}, h('strong', {}, pluriel(boites, 'coffret')), 'dont les boosters sont comptés ici')) },
      serie: { id: 'reserve', booster: { arts: [] } }, prix: { kind: 'reserve' }, cout: () => piles.reduce((n, p) => n + Math.round(p.paid * 100), 0) / 100, demande: () => ({ reserve: piles.flatMap((p) => p.ids) }),
      recente: () => recentes([...new Set(tires.filter((b) => !b.serie.booster.invente).map((b) => b.serie.id))]),
      lot: () => [...Map.groupBy(tires.filter((b) => !b.serie.booster.invente), (b) => b.places)].map(([places, l]) => [places, l.length]),
      boosters: () => { tires = melanger(dessous.flatMap((d) => d.boosters())); return tires; }, promos: () => dessous.flatMap((d) => d.promos?.() ?? []) };
    return lieu('reserve', ouverture(quoi), lueur(piles));
  }
  const melanger = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

  const pageCoffret = async (id, cadeau) => coffret(await api('GET', `/api/simulateur/items/${encodeURIComponent(id)}`), cadeau);
  async function coffret(article, cadeau) {
    const { quoi, series } = await dedans(article, cadeau);
    return lieu(cadeau ? 'paliers' : article.bug ? 'creations' : 'coffrets', ouverture(quoi), article.photo.length ? article.photo : series.values().next().value.serie.booster.arts[0]?.photo);
  }
  async function dedans(article, cadeau) {
    const { bug } = article;
    const vraies = new Map(await Promise.all([...new Set([...article.sets, ...(bug?.real ?? [])].map((s) => s.id))].map(async (id) => [id, await lire(id)])));
    const series = bug ? new Map(article.sets.map(({ id }) => [id, vraies.get(id).serie]).map(([id, serie]) => [id, { serie, places: booster(id, serie.cards, bug.rates) }])) : vraies;
    let tirees; // séries des boosters de cette ouverture
    const quoi = { article, cadeau, serie: article.set, recente: () => recentes([...series.keys()]), prix: cadeau ? { kind: 'cadeau' } : article.cost, cout: () => (cadeau ? 0 : article.cost.amount), demande: () => (cadeau ? { gift: cadeau.id } : bug ? { creation: bug.id } : { item: article.id }),
      normal: () => bug.real.map((s) => [vraies.get(s.id).places, s.count]), nomDe: (id) => vraies.get(id).serie.name,
      lot: () => [...Map.groupBy(tirees, (x) => x)].map(([x, l]) => [series.get(x).places, l.length]),
      boosters: () => { tirees = repartir(article.sets, article.count); const vues = new Map([...series].map(([x, { serie }]) => [x, auHasard(serie.booster.arts, tirees.filter((y) => y === x).length)])); return tirees.map((x) => { const { serie, places } = series.get(x); return { serie, places, art: vues.get(x).pop() }; }); },
      promos: () => { const cartes = [...article.content.cards]; while (article.content.choice && cartes.length > article.content.choice) cartes.splice(Math.floor(Math.random() * cartes.length), 1); return cartes.map((c) => ({ carte: c.reprint ? { ...c, price: null } : c, reverse: false, eclat: 0, sur: 1, promo: true })); } };
    return { quoi, series };
  }

  /** Un booster ou un article gagné à un palier. */
  async function pageCadeau(id) {
    let cadeau;
    try { cadeau = await api('GET', `/api/simulateur/paliers/${encodeURIComponent(id)}`); } catch (e) { return lieu('paliers', h('div', { class: 's-tirages' }, h('h1', {}, 'Ce cadeau n’est plus là'), h('p', {}, e.message), h('a', { class: 'bouton fort', href: lien('paliers') }, 'Voir mes paliers'))); }
    const { product, set } = cadeau.reward;
    return product ? pageCoffret(product.id, cadeau) : pageBooster(set.id, cadeau);
  }

  return async () => {
    await ouvrirCompte();
    const [, , page = '', arg = ''] = location.hash.split('/').map(decodeURIComponent);
    return page === 'booster' && arg ? pageBooster(arg) : page === 'coffret' && arg ? pageCoffret(arg) : page === 'cadeau' && arg ? pageCadeau(arg) : page === 'reserve' ? (arg ? pageOuvrirReserve(arg) : pageReserve()) : page === 'coffrets' ? pageCoffrets() : page === 'creations' ? pageCreations() : page === 'promos' ? pagePromos() : page === 'creation' && arg ? pageCreation(arg) : page === 'cartes' ? pageCartes() : page === 'retours' ? pageRetours() : page === 'tirages' ? pageTirages() : page === 'vitrine' ? pageVitrine() : page === 'collection' ? pageCollection(arg) : page === 'reglages' ? pageReglages() : page === 'paliers' ? pagePaliers() : marche && page === 'marche' ? lieu('marche', await marche.page(arg)) : amis && page === 'amis' ? lieu('amis', await amis.page()) : joueurs && page === 'classement' ? lieu('classement', await joueurs.page()) : joueurs && page === 'joueur' && arg ? lieu('classement', await joueurs.pageJoueur(arg)) : pageBoosters();
  };
}
