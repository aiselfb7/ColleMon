// Ouverture de boosters et de coffrets pour de faux. Un endroit à part : rien ici ne touche à la collection, le total reste dans ce navigateur.
import { rarete } from './raretes.js';
import { booster, tirer } from './tirage.js';

const CLE = 'simulateur';
const VIDE = { boosters: 0, items: 0, chiffres: 0, depense: 0, valeur: 0, valeurChiffree: 0, belles: [] };
const QUANTITES = [1, 10, 36, 100];
const GARDEES = 24; // plus beaux tirages gardés
const MONTREES = 20; // au plus, cartes dévoilées une à une quand on ouvre beaucoup de boosters
const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const valeurDe = (tirages) => tirages.reduce((n, t) => n + (t.carte.price?.amount ?? 0), 0);

function lireTotal() {
  try { const t = JSON.parse(localStorage.getItem(CLE)); return Array.isArray(t?.belles) ? { ...VIDE, ...t } : { ...VIDE }; } catch { return { ...VIDE }; }
}
function garderTotal(t) { try { localStorage.setItem(CLE, JSON.stringify(t)); } catch { /* navigation privée */ } }

/** Ajoute au total des boosters ouverts, avec ce qu'ils ont coûté en tout (ou null) et, pour un coffret, ses cartes promo. */
export function ajouterAuTotal(total, boosters, cout, promos = null) {
  const tirages = [...boosters.flat(), ...(promos ?? [])];
  const valeur = valeurDe(tirages);
  const belles = [...total.belles, ...tirages.filter((t) => t.carte.price).map(({ carte: { id, name, number, image, setId, setName, official, rarity, price } }) => ({ id, name, number, image, setId, setName, official, rarity, price }))]
    .sort((a, b) => b.price.amount - a.price.amount);
  return {
    boosters: total.boosters + boosters.length, items: (total.items ?? 0) + (promos ? 1 : 0), valeur: total.valeur + valeur,
    chiffres: total.chiffres + (cout ? boosters.length : 0), depense: total.depense + (cout ?? 0), valeurChiffree: total.valeurChiffree + (cout ? valeur : 0),
    belles: belles.filter((c, i) => belles.findIndex((x) => x.id === c.id) === i).slice(0, GARDEES),
  };
}

/** Réunit les cartes identiques, les plus belles d'abord, puis les plus chères. */
export function regrouper(tirages) {
  const lots = new Map();
  for (const t of tirages) { const cle = `${t.carte.id ?? t.carte.name}|${t.reverse}`; const lot = lots.get(cle); if (lot) lot.n++; else lots.set(cle, { ...t, n: 1 }); }
  return [...lots.values()].sort((a, b) => b.eclat - a.eclat || (b.carte.price?.amount ?? 0) - (a.carte.price?.amount ?? 0));
}

/**
 * Les chances par rareté pour un lot de boosters `[[places, combien], …]`, la plus courante d'abord.
 * `attendu` : combien de cartes en moyenne ; `auMoins` : probabilité d'en avoir au moins une ; `p` : par booster ; `sources` : les tirages qui comptent.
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
    for (const [cle, l] of ici) {
      const ligne = lignes.get(cle) ?? { raretes: l.raretes, eclat: 0, attendu: 0, rate: 1, sources: [] };
      ligne.attendu += l.p * combien; ligne.rate *= l.rate ** combien; ligne.eclat = Math.max(ligne.eclat, l.eclat); ligne.sources.push(...l.sources);
      lignes.set(cle, ligne);
    }
  }
  return [...lignes.values()].map(({ rate, ...l }) => ({ ...l, p: l.attendu / total, auMoins: 1 - rate })).sort((a, b) => b.p - a.p);
}

/** Les cartes les plus chères du lot, avec la probabilité d'en tirer au moins une. */
export function visees(lot, combien) {
  const cartes = new Map();
  for (const [places, n] of lot) for (const { chances, n: fois } of places) for (const x of chances) for (const c of x.cartes) {
    if (!c.price) continue;
    const v = cartes.get(c.id) ?? { carte: c, rate: 1 };
    v.rate *= (1 - Math.min(1, fois / x.sur / x.cartes.length)) ** n; // pas deux fois la même dans un booster
    cartes.set(c.id, v);
  }
  return [...cartes.values()].sort((a, b) => b.carte.price.amount - a.carte.price.amount).slice(0, combien).map(({ carte, rate }) => ({ carte, auMoins: 1 - rate }));
}

/** La série de chaque booster d'un article. Les boosters dont on ne connaît pas la série sont partagés entre celles qui sont citées. */
export function repartir(sets, boosters, hasard = Math.random) {
  const liste = sets.flatMap(({ id, count }) => Array(count).fill(id)).slice(0, boosters);
  const depart = Math.floor(hasard() * sets.length);
  for (let i = 0; liste.length < boosters; i++) liste.push(sets[(depart + i) % sets.length].id);
  return liste;
}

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

export function creerSimulateur({ h, api, choix, euros, pluriel, logo, image, numero, agrandir, imageOu, imageArticle, detourer, adresse, sortie }) {
  const animer = (el, etapes, reglages) => (calme() ? Promise.resolve() : el.animate(etapes, { fill: 'both', easing: 'cubic-bezier(.2,.7,.2,1)', ...reglages }).finished.catch(() => {}));
  const symbole = (cle) => { const r = rarete(cle); return h('span', { class: 'symbole-carte', title: r.nom }, r.symbole()); };
  const lien = (...parties) => `#/simulateur/${parties.map(encodeURIComponent).join('/')}`;
  const connus = new Map(); // séries déjà lues : { serie, places }
  let combien = 1; // gardé d'un booster à l'autre
  let genre = 'etb';

  async function lire(id) {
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

  /** L'endroit : son propre haut de page, et la lumière de ce qu'on ouvre. */
  function lieu(ici, contenu, lumiere) {
    const onglet = (page, nom, href) => h('a', { href, 'aria-current': ici === page ? 'page' : null }, nom);
    return [h('div', { class: 'simu' },
      lumiere && h('div', { class: 's-ambiance', 'aria-hidden': 'true' }, imageOu([...lumiere], { loading: 'eager' }, (i) => i.remove())),
      h('header', { class: 's-tete' },
        h('a', { class: 's-sortir', href: sortie(), title: 'Quitter le simulateur' }, h('span', { 'aria-hidden': 'true' }, '‹'), h('span', { class: 's-long' }, 'Retour à ColleMon'), h('span', { class: 's-court' }, 'ColleMon')),
        h('a', { class: 's-mot', href: '#/simulateur', 'aria-label': 'Simulateur' }, 'Simu', h('b', {}, 'lateur')),
        h('nav', { class: 's-nav', 'aria-label': 'Simulateur' }, onglet('boosters', 'Boosters', '#/simulateur'), onglet('coffrets', 'Coffrets', lien('coffrets')), onglet('tirages', 'Mes tirages', lien('tirages')))),
      contenu)];
  }

  // --- Les rayons ----------------------------------------------------------------

  const tuile = (href, nom, precision, cherche, objet, dessous) => h('a', { class: 's-produit', href, 'data-nom': sansAccent(cherche) }, h('span', { class: 's-objet' }, objet), h('span', { class: 's-etiquette' }, h('span', { class: 's-nom' }, nom), precision && h('span', { class: 's-serie' }, precision), dessous));
  /** Un display ou un ETB se reconnaît à sa série ; un coffret, à son nom. */
  const nommer = (i, s) => (/^divers/.test(s.id) ? [i.name, null] : /coffret|tin/.test(i.group) ? [i.name, s.name] : [s.name, i.name.replace('Coffret Dresseur d’Élite', 'ETB').replace(/^ETB$/, '')]);
  const prixDe = (p) => p && h('span', { class: 's-prix nombre' }, euros(p.amount));

  /** Une page de rayons : un titre, des outils, et la recherche qui filtre ce qui est affiché. */
  function rayons(titre, invite, outils) {
    const zone = h('div', { class: 's-rayons' });
    const vide = h('p', { class: 's-rien', hidden: true }, 'Rien ne porte ce nom ici.');
    const filtrer = () => {
      const mots = sansAccent(champ.value.trim()).split(/\s+/);
      for (const r of zone.children) { for (const t of r.querySelectorAll('.s-produit')) t.hidden = !mots.every((m) => t.dataset.nom.includes(m)); r.hidden = !r.querySelector('.s-produit:not([hidden])'); }
      vide.hidden = [...zone.children].some((r) => !r.hidden);
    };
    const champ = h('input', { type: 'search', class: 's-chercher', placeholder: invite, 'aria-label': invite, autocomplete: 'off', oninput: filtrer });
    const hasard = h('button', { type: 'button', class: 'bouton', onclick: () => { const t = [...zone.querySelectorAll('.s-produit:not([hidden])')].filter((x) => !x.parentElement.parentElement.hidden); if (t.length) location.hash = t[Math.floor(Math.random() * t.length)].hash; } }, 'Au hasard');
    return { zone, filtrer, el: [h('div', { class: 's-accueil' }, h('h1', {}, titre), h('div', { class: 's-outils' }, champ, hasard), outils), vide, zone] };
  }
  const rayon = (nom, tuiles) => h('section', { class: 's-rayon' }, h('h2', {}, nom), h('div', { class: 's-planche' }, tuiles));
  const pasEncore = () => h('p', { class: 's-rien' }, 'La liste n’est pas encore là. Elle se télécharge à l’ouverture de ColleMon, avec une connexion à Internet.');

  async function pageBoosters() {
    const eres = await api('GET', '/api/simulateur');
    if (!eres.length) return lieu('boosters', pasEncore());
    const page = rayons('Quel booster on ouvre ?', 'Chercher une série');
    page.zone.append(...eres.map((e) => rayon(e.name, e.sets.map((s) => tuile(lien('booster', s.id), s.name, null, `${s.name} ${e.name}`, photo(s.art, s, 'photo'), prixDe(s.price))))));
    return lieu('boosters', page.el, eres[0].sets[0].art?.photo);
  }

  async function pageCoffrets() {
    const { groups, series } = await api('GET', '/api/simulateur/items');
    const genres = groups.filter(([g]) => series.some((e) => e.sets.some((s) => s.items.some((i) => i.group === g))));
    if (!genres.length) return lieu('coffrets', pasEncore());
    if (!genres.some(([g]) => g === genre)) [[genre]] = genres;
    const remplir = () => {
      page.zone.replaceChildren(...series.map((e) => [e.name, e.sets.flatMap((s) => s.items.filter((i) => i.group === genre).map((i) => tuile(lien('coffret', i.id), ...nommer(i, s), `${i.name} ${i.group} ${s.name} ${e.name}`,
        imageArticle(i, s), [h('span', { class: 's-serie' }, pluriel(i.count, 'booster')), prixDe(i.price)])))]).filter(([, t]) => t.length).map(([nom, t]) => rayon(nom, t)));
      page.zone.classList.toggle('s-larges', genre !== 'blister');
      page.filtrer();
    };
    const page = rayons('Quel coffret on ouvre ?', 'Chercher un coffret', h('div', { class: 's-genres' }, choix(genres.map(([g, nom]) => [g, nom.replace('Coffrets Dresseur d’Élite', 'ETB').replace(' et collections', '').replace(/^Blister$/, 'Blisters')]), genre, (g) => { genre = g; remplir(); })));
    remplir();
    return lieu('coffrets', page.el, series.flatMap((e) => e.sets).flatMap((s) => s.items).find((i) => i.group === 'etb' && i.photo.length)?.photo);
  }

  function pageTirages() {
    const zone = h('div', { class: 's-tirages' });
    const remplir = () => {
      const t = lireTotal();
      let sur = false;
      zone.replaceChildren(...(t.boosters ? [h('h1', {}, 'Mes tirages'),
        h('p', { class: 's-phrase nombre' }, `${pluriel(t.boosters, 'booster')} ouvert${t.boosters > 1 ? 's' : ''}${t.items ? `, dont ceux de ${pluriel(t.items, 'coffret')}` : ''}. Tu en as sorti `, h('strong', {}, `${euros(t.valeur)} de cartes`),
          t.chiffres > 0 && (t.chiffres === t.boosters ? `, pour ${euros(t.depense)} dépensés pour de faux` : `. Là où le prix est connu : ${euros(t.valeurChiffree)} de cartes pour ${euros(t.depense)}`), '.'),
        t.belles.length > 0 && h('h2', {}, 'Les plus belles'),
        t.belles.length > 0 && h('ul', { class: 's-grille' }, t.belles.map((c) => carteTiree({ carte: c, n: 1, eclat: 0 }))),
        h('button', { type: 'button', class: 'lien petit', onclick: (e) => { if (sur) { garderTotal(VIDE); remplir(); } else { sur = true; e.currentTarget.textContent = 'Appuie encore pour tout remettre à zéro'; } } }, 'Remettre à zéro')]
        : [h('h1', {}, 'Mes tirages'), h('p', {}, 'Rien pour l’instant. Ouvre un premier booster : tes plus belles cartes s’afficheront ici.'), h('a', { class: 'bouton fort', href: '#/simulateur' }, 'Choisir un booster')]).filter(Boolean));
    };
    remplir();
    return lieu('tirages', zone);
  }

  function carteTiree(t) {
    const c = t.carte;
    return h('li', { 'data-eclat': t.eclat }, h('button', { type: 'button', class: 's-carte', disabled: !c.id, 'aria-label': `Agrandir ${c.name}`, onclick: () => agrandir(c) }, image(c, 'high'), t.reverse && h('span', { class: 's-reflet s-fixe' }), t.n > 1 && h('span', { class: 's-fois nombre' }, `${t.n}`)),
      h('span', { class: 's-nom' }, c.name), h('span', { class: 's-prix nombre' }, c.price ? euros(c.price.amount) : 'Pas de prix'),
      h('span', { class: 's-serie' }, c.rarity && symbole(c.rarity), t.promo ? 'Carte promo' : c.number ? `${numero(c)}${t.reverse ? ' reverse' : ''}` : ''));
  }

  // --- L'ouverture ---------------------------------------------------------------

  /**
   * Un booster ou un article à ouvrir. `quoi` : { titre, serie, prix, boosters() → [{ serie, places, art }], lot() → [[places, combien]], article }.
   * Trois temps : l'emballage fermé, les cartes, le résultat. Un article passe par l'étal, où ses boosters attendent d'être ouverts.
   */
  function ouverture(quoi) {
    const { article } = quoi;
    const classique = quoi.serie.id === '30th-c';
    const zone = h('div', { class: 's-zone' });
    let tour = 0; // une ouverture abandonnée en route ne doit rien afficher
    let prets; // [{ serie, places, art, tirage, ouvert }]
    let promos;

    /** Tire d'avance, pour que les images soient là quand on déchire. */
    function preparer() {
      prets = quoi.boosters().map((b) => ({ ...b, tirage: tirer(b.places), ouvert: false }));
      promos = quoi.promos?.() ?? [];
      precharger(aMontrer(article ? prets.slice(0, 1) : prets));
    }
    const precharger = (tirages) => { for (const t of tirages) if (t.carte.image) new Image().src = adresse(t.carte.image, 'high'); };
    /** Un seul booster se découvre en entier ; à partir de dix, seulement les belles cartes ; au-delà, les plus belles. */
    function aMontrer(boosters) {
      if (boosters.length === 1) return boosters[0].tirage;
      const belles = boosters.flatMap((b) => b.tirage).filter((t) => t.eclat).sort((a, b) => a.eclat - b.eclat || (a.carte.price?.amount ?? 0) - (b.carte.price?.amount ?? 0));
      const rares = belles.filter((t) => t.eclat > 1);
      return (boosters.length >= 36 && rares.length ? rares : belles).slice(-MONTREES);
    }

    // 1. L'emballage fermé, et les chances
    function ferme(focus = true) {
      const moi = ++tour;
      preparer();
      const scene = h('div', { class: 's-scene' });
      const partir = () => {
        garderTotal(ajouterAuTotal(lireTotal(), prets.map((b) => b.tirage), quoi.cout(), article ? promos : null));
        panneau.inert = true;
        table.classList.add('s-partie');
      };
      const suite = () => { if (moi === tour) { if (article) etal(); else cartes(prets, resume); } };
      const objet = article ? boite(partir, suite) : paquet(prets, partir, suite);
      const poser = () => scene.replaceChildren(objet.el);
      poser();
      const bouton = h('button', { type: 'button', class: 'bouton fort s-ouvrir', onclick: () => objet.ouvrir() });
      const cout = h('p', { class: 's-cout nombre' });
      const chances = h('section', { class: 's-chances', 'aria-live': 'off' });
      const chiffrer = () => {
        const n = prets.length;
        const c = quoi.cout();
        bouton.textContent = article ? 'Ouvrir' : n > 1 ? `Ouvrir ${n} boosters` : 'Ouvrir le booster';
        cout.textContent = c ? euros(c) : '';
        montrerChances(chances, quoi.lot(), article ? `Tes chances avec ${prets.length > 1 ? `ces ${prets.length} boosters` : 'ce booster'}` : n > 1 ? `Tes chances avec ${n} boosters` : 'Tes chances avec un booster');
      };
      const quantites = !article && choix(QUANTITES.map((n) => [n, String(n)]), combien, (n) => { combien = n; preparer(); objet.eventail(prets); chiffrer(); });
      if (quantites) { quantites.classList.add('s-quantites'); quantites.setAttribute('aria-label', 'Combien de boosters'); }
      chiffrer();
      const { arts } = quoi.serie.booster ?? { arts: [] };
      const illustrations = !article && arts.length > 1 && h('div', { class: 's-illustrations', role: 'group', 'aria-label': 'Illustration du booster' }, arts.map((a, i) => h('button', { type: 'button', 'aria-label': `Illustration ${i + 1}`, 'aria-pressed': i === quoi.art, onclick: (e) => {
        quoi.art = i;
        for (const b of e.currentTarget.parentElement.children) b.setAttribute('aria-pressed', b === e.currentTarget);
        for (const [k, b] of prets.entries()) b.art = arts[(i + k) % arts.length];
        objet.eventail(prets);
      } }, photo(a, quoi.serie, 'photo'))));
      const panneau = h('div', { class: 's-panneau' }, h('h1', { class: `s-titre${article ? '' : ' s-logo'}` }, article ? article.name : logo(quoi.serie), (article ? !/^divers/.test(article.set.id) : classique) && h('span', { class: 's-sous-titre' }, article ? article.set.name : 'Collection Classique, trois réimpressions')),
        article && contenu(),
        h('div', { class: 's-action' }, quantites, h('div', { class: 's-lancer' }, bouton, cout)), chances);
      const table = h('div', { class: 's-table' }, h('div', { class: 's-gauche' }, scene, illustrations), panneau);
      zone.replaceChildren(table);
      if (focus) bouton.focus({ preventScroll: true });
    }

    /** Ce qu'il y a dans la boîte : les boosters de chaque série, et les cartes promo. */
    function contenu() {
      const series = Map.groupBy(prets, (b) => b.serie.id);
      const incertain = article.sets.length > 1 && article.sets.some((s) => !s.count);
      return h('section', { class: 's-dedans' },
        h('ul', { class: 's-lots' }, [...series.values()].map((l) => h('li', {}, h('span', { class: 's-mini' }, photo(l[0].art, l[0].serie, 'photo')), h('span', {}, h('strong', {}, pluriel(l.length, 'booster')), l[0].serie.name))),
          article.content.cards.length > 0 && h('li', {}, h('span', { class: 's-mini s-promos' }, article.content.cards.slice(0, 3).map((c) => image(c, 'low'))), h('span', {}, h('strong', {}, pluriel(article.promos, 'carte'), ' promo'), article.content.choice ? `parmi ${article.content.cards.length}` : article.content.cards.slice(0, 2).map((c) => c.name).join(', ')))),
        incertain && h('p', { class: 'petit discret' }, 'La répartition exacte entre les séries n’est pas connue : elle change à chaque ouverture.'));
    }

    function montrerChances(el, lot, titre) {
      const lignes = chancesDe(lot);
      const cartes = visees(lot, 5);
      const seule = lot.length === 1;
      const recente = quoi.recente();
      const anciennes = new Map([...el.querySelectorAll('.s-chance')].map((l) => [l.dataset.cle, l])); // les barres glissent d'une quantité à l'autre
      const rangs = lignes.map((l) => {
        const cle = l.raretes.join('|');
        const li = anciennes.get(cle) ?? h('li', { class: 's-chance', 'data-cle': cle, 'data-eclat': l.eclat }, h('span', { class: 's-symboles' }, l.raretes.slice(0, 2).map(symbole)), h('span', { class: 's-rarete' }, nomsRaretes(l.raretes)), h('strong', { class: 'nombre' }), h('span', { class: 's-barre' }, h('i', {})), h('span', { class: 's-taux nombre' }));
        li.querySelector('strong').textContent = pourcent(l.auMoins);
        li.querySelector('i').style.width = `${Math.max(l.auMoins * 100, .8)}%`;
        li.querySelector('.s-taux').textContent = [unSur(l.p), lot.reduce((n, [, x]) => n + x, 0) > 1 && l.attendu >= 1.5 && `environ ${Math.round(l.attendu)} en tout`].filter(Boolean).join(', ');
        return li;
      });
      el.replaceChildren(h('h2', {}, titre), h('ul', { class: 's-lignes' }, rangs),
        cartes.length > 0 && h('h3', {}, 'Les cartes à viser'),
        cartes.length > 0 && h('ul', { class: 's-visees' }, cartes.map(({ carte, auMoins }) => h('li', {}, h('button', { type: 'button', class: 's-carte', 'aria-label': `Agrandir ${carte.name}`, onclick: () => agrandir(carte) }, image(carte, 'low')), h('strong', { class: 'nombre' }, pourcent(auMoins)), h('span', { class: 'nombre' }, euros(carte.price.amount))))),
        h('p', { class: 's-note' }, classique ? 'Toujours trois réimpressions différentes. On suppose que les trente sortent aussi souvent les unes que les autres : Pokémon ne publie pas ses taux.' : `Pokémon ne publie pas ses taux. ${recente ? 'Ceux-ci viennent de collectionneurs qui ont compté des milliers de boosters anglais.' : seule ? 'Pour cette époque, ce sont des estimations de collectionneurs.' : 'Pour les séries d’avant Épée et Bouclier, ce sont des estimations.'} Une carte reverse compte au prix de la carte normale.`));
    }

    /** Le booster qu'on déchire, à la souris, au doigt ou d'un clic. */
    function paquet(boosters, partir, suite) {
      const el = h('button', { type: 'button', class: 's-paquet' });
      const eventail = (liste) => {
        boosters = liste;
        el.setAttribute('aria-label', liste.length > 1 ? `Ouvrir ${liste.length} boosters` : 'Ouvrir le booster');
        const [{ art, serie }] = liste;
        const derriere = Math.min(liste.length > 36 ? 6 : liste.length > 10 ? 4 : 2, liste.length - 1);
        el.replaceChildren(...Array.from({ length: derriere }, (_, i) => h('span', { class: 's-derriere', style: `--i:${(Math.floor(i / 2) + 1) * (i % 2 ? -1 : 1)}` }, photo(liste[i + 1].art, liste[i + 1].serie, 'photo'))).reverse(),
          ...['s-bas', 's-haut'].map((c) => h('span', { class: `s-moitie ${c}` }, photo(art, serie, 'large'))), h('span', { class: 's-lueur' }));
      };
      eventail(boosters);
      let depart = null;
      let glisse = 0;
      const ouvrir = async () => {
        if (el.disabled) return;
        el.disabled = true;
        partir();
        const [haut, bas, lueur] = ['.s-haut', '.s-bas', '.s-lueur'].map((x) => el.querySelector(x));
        await Promise.all([
          animer(haut, [{ transform: getComputedStyle(haut).transform }, { transform: 'translate(75%, -120%) rotate(38deg)', opacity: 0 }], { duration: 520 }),
          animer(lueur, [{ opacity: 0, transform: 'scaleX(.2)' }, { opacity: 1, transform: 'scaleX(1)', offset: .4 }, { opacity: 0, transform: 'scaleX(1.2)' }], { duration: 620 }),
          animer(bas, [{ transform: 'none' }, { transform: 'none', offset: .35 }, { transform: 'translateY(70%)', opacity: 0 }], { duration: 760 }),
        ]);
        suite();
      };
      const lacher = (e) => {
        if (depart === null) return;
        depart = null;
        const loin = glisse > .4;
        if (!loin) el.style.setProperty('--dechire', 0);
        if (loin && e.type === 'pointerup') ouvrir();
      };
      el.addEventListener('pointerdown', (e) => { depart = e.clientX; glisse = 0; });
      el.addEventListener('pointermove', (e) => {
        if (depart === null) return;
        glisse = Math.min(1, Math.abs(e.clientX - depart) / (el.clientWidth * .8));
        if (glisse > .04 && !el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId);
        el.style.setProperty('--dechire', glisse);
      });
      el.addEventListener('pointerup', lacher);
      el.addEventListener('pointercancel', lacher);
      el.addEventListener('click', () => { if (glisse < .04 || glisse > .4) ouvrir(); });
      return { el, ouvrir, eventail };
    }

    /** Le coffret fermé : il s'ouvre d'un clic, dans un éclat de lumière. */
    function boite(partir, suite) {
      const vue = imageArticle(article, article.set, 'zoom');
      const el = h('button', { type: 'button', class: 's-boite', 'aria-label': `Ouvrir ${article.name}` }, h('span', { class: 's-eclair' }), vue);
      const ouvrir = async () => {
        if (el.disabled) return;
        el.disabled = true;
        partir();
        await Promise.all([
          animer(vue, [{ transform: 'none' }, { transform: 'rotate(-1.5deg) scale(1.02)', offset: .2 }, { transform: 'rotate(1.5deg) scale(1.04)', offset: .4 }, { transform: 'scale(1.06)', opacity: 1, offset: .6 }, { transform: 'scale(1.35)', opacity: 0 }], { duration: 850, easing: 'ease-in-out' }),
          animer(el.querySelector('.s-eclair'), [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1)', offset: .7 }, { opacity: 0, transform: 'scale(1.5)' }], { duration: 950 }),
        ]);
        suite();
      };
      el.addEventListener('click', ouvrir);
      return { el, ouvrir };
    }

    // L'étal : le contenu du coffret, booster après booster
    function etal(vient) {
      const moi = ++tour;
      const fermes = prets.filter((b) => !b.ouvert);
      if (!fermes.length) { resume(); return; }
      const faits = prets.length - fermes.length;
      const un = (b) => {
        ++tour;
        const ici = tour;
        const p = paquet([b], () => {}, () => { if (ici === tour) { b.ouvert = true; cartes([b], () => etal(b)); } });
        precharger(b.tirage);
        zone.replaceChildren(h('div', { class: 's-scene' }, p.el), h('p', { class: 's-avance' }, h('button', { type: 'button', class: 'lien petit', onclick: () => etal() }, 'Revenir au coffret')));
        scrollTo(0, 0);
        p.el.focus({ preventScroll: true });
      };
      const nombreux = prets.length > 36;
      const gagne = valeurDe([...promos, ...prets.filter((b) => b.ouvert).flatMap((b) => b.tirage)]);
      const suivant = h('button', { type: 'button', class: 'bouton fort', onclick: () => un(fermes[0]) }, faits ? 'Ouvrir le suivant' : 'Ouvrir le premier');
      const tout = h('button', { type: 'button', class: nombreux ? 'bouton fort' : 'bouton', onclick: () => { for (const b of fermes) b.ouvert = true; cartes(fermes, resume); } }, fermes.length > 1 ? `Ouvrir les ${fermes.length} d’un coup` : 'Ouvrir le dernier');
      const casier = (b, i) => {
        if (!b.ouvert) return h('button', { type: 'button', class: 's-case', 'aria-label': `Ouvrir le booster ${i + 1}, ${b.serie.name}`, onclick: () => un(b) }, photo(b.art, b.serie, 'photo'));
        const [mieux] = regrouper(b.tirage);
        const el = h('button', { type: 'button', class: 's-case s-ouverte', 'data-eclat': mieux.eclat, 'aria-label': `Agrandir ${mieux.carte.name}`, onclick: () => agrandir(mieux.carte) }, h('span', { class: 's-face' }, image(mieux.carte, 'low')), h('span', { class: 's-prix nombre' }, euros(valeurDe(b.tirage))));
        if (b === vient) animer(el, [{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380 });
        return el;
      };
      zone.replaceChildren(h('div', { class: 's-etal' },
        h('div', { class: 's-barre-etal' }, h('div', {}, h('h1', {}, article.name), h('p', { class: 'nombre', role: 'status' }, faits ? `${faits} sur ${prets.length} ouverts, ${euros(gagne)} de cartes` : `${pluriel(prets.length, 'booster')}${promos.length ? ` et ${pluriel(promos.length, 'carte')} promo` : ''}`)),
          h('div', { class: 's-boutons' }, nombreux ? [tout, h('button', { type: 'button', class: 'bouton', onclick: () => un(fermes[0]) }, 'Un par un')] : [suivant, fermes.length > 1 && tout])),
        promos.length > 0 && h('ul', { class: 's-grille s-etal-promos' }, promos.map((t) => carteTiree({ ...t, n: 1, eclat: 0 }))),
        h('div', { class: 's-cases' }, prets.slice(0, 36).map(casier)),
        nombreux && h('p', { class: 'discret' }, `Et ${prets.length - 36} autres boosters.`)));
      if (!vient && !faits) for (const [i, el] of [...zone.querySelectorAll('.s-etal-promos > li, .s-case')].entries()) animer(el, [{ transform: 'translateY(-2rem) scale(1.1)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: Math.min(i * 45, 700) });
      scrollTo(0, 0);
      if (moi === tour) (nombreux ? tout : suivant).focus({ preventScroll: true });
    }

    // 2. Les cartes, une par une
    function cartes(boosters, fin) {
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
      const poser = (t) => {
        const cachee = t.eclat > 0 || rang < 0; // la première se présente de dos, puis se retourne seule
        const corps = h('span', { class: 's-corps' }, h('span', { class: 's-face' }, image(t.carte, 'high'), (t.eclat > 0 || t.reverse) && h('span', { class: 's-reflet' })), h('span', { class: 's-dos' }));
        const el = h('button', { type: 'button', class: `s-tirage${cachee ? ' s-cachee' : ''}`, 'data-eclat': t.eclat }, corps);
        let x0 = null;
        let dx = 0;
        el.addEventListener('pointerdown', (e) => { x0 = e.clientX; dx = 0; });
        el.addEventListener('pointermove', (e) => {
          if (x0 !== null) {
            dx = e.clientX - x0;
            if (Math.abs(dx) > 6 && !el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId);
            if (!el.classList.contains('s-cachee')) el.style.translate = `${dx}px`;
          } else if (e.pointerType === 'mouse') { // la carte s'incline sous la souris
            const r = el.getBoundingClientRect();
            const [x, y] = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
            for (const [k, v] of [['--ry', `${(x - .5) * 16}deg`], ['--rx', `${(.5 - y) * 16}deg`], ['--mx', `${x * 100}%`]]) el.style.setProperty(k, v);
          }
        });
        const fini = () => { x0 = null; if (Math.abs(dx) <= 70) el.style.translate = ''; };
        el.addEventListener('pointerup', fini);
        el.addEventListener('pointercancel', () => { dx = 0; fini(); });
        el.addEventListener('pointerleave', () => { if (x0 === null) for (const k of ['--rx', '--ry', '--mx']) el.style.removeProperty(k); });
        el.addEventListener('click', () => { if (Math.abs(dx) > 6 && Math.abs(dx) <= 70) return; toucher(dx < 0 ? -1 : 1); });
        return el;
      };
      const legender = () => {
        const t = suite[rang];
        const cachee = pile.lastElementChild.classList.contains('s-cachee');
        scene.dataset.eclat = t.eclat;
        scene.classList.toggle('s-devoilee', !cachee);
        nom.textContent = cachee ? (t.eclat ? 'Retourne-la…' : '') : t.carte.name;
        details.replaceChildren(...(cachee ? [] : [symbole(t.carte.rarity), `${t.carte.rarity === 'Sans Rareté' ? 'Réimpression' : rarete(t.carte.rarity).court}${t.reverse ? ' reverse' : ''}`, t.carte.price && h('span', { class: 's-prix nombre' }, euros(t.carte.price.amount)), t.eclat > 1 && t.sur > 1 && h('span', { class: 's-chanceux nombre' }, unSur(1 / t.sur))].filter(Boolean)));
        pile.lastElementChild.setAttribute('aria-label', cachee ? 'Retourner la carte' : `${t.carte.name}. ${rang + 1 < suite.length ? 'Carte suivante' : 'Voir le résultat'}`);
        compte.textContent = `${rang + 1} sur ${suite.length}`;
      };
      const avancer = (sens) => {
        const partie = pile.lastElementChild;
        if (rang + 1 >= suite.length) { tour++; fin(); return; }
        if (rang < 0) pile.append(poser(suite[0]));
        rang++;
        if (rang && partie) {
          partie.disabled = true;
          partie.classList.add('s-envolee');
          if (calme()) partie.remove(); else { // elle s'en va par-dessus la suivante
            const x = Number.parseFloat(partie.style.translate) || 0;
            partie.style.translate = '';
            scene.append(partie);
            animer(partie, [{ transform: `translateX(${x}px)` }, { transform: `translateX(${sens * 130}%) rotate(${sens * 14}deg)`, opacity: 0 }], { duration: 320 }).then(() => partie.remove());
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
        animer(corps, [{ transform: 'rotateY(-90deg) scale(1.06)' }, { transform: 'rotateY(0)' }], { duration: 420, easing: 'cubic-bezier(.2,1.2,.4,1)', fill: 'none' });
      };
      const toucher = (sens = 1) => {
        const el = pile.lastElementChild;
        if (!el.classList.contains('s-cachee')) { avancer(sens); return; }
        el.style.translate = '';
        retourner(el);
      };
      zone.replaceChildren(scene, h('div', { class: 's-sous-carte', role: 'status' }, nom, details),
        h('p', { class: 's-avance' }, compte, h('button', { type: 'button', class: 'lien petit', onclick: () => { tour++; fin(); } }, article && boosters.length === 1 ? 'Passer' : 'Voir le résultat')));
      scrollTo(0, 0);
      avancer(1);
      animer(pile, [{ transform: 'translateY(16%) scale(.86)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420 }).then(() => { if (moi === tour && rang === 0 && !suite[0].eclat) retourner(pile.lastElementChild); });
    }

    // 3. Le résultat
    function resume() {
      tour++;
      const n = prets.length;
      const tous = [...promos, ...prets.flatMap((b) => b.tirage)];
      const valeur = valeurDe(tous);
      const cout = quoi.cout();
      const lots = regrouper(tous);
      const entier = n === 1 && !article;
      const [belles, autres] = entier ? [lots, []] : [lots.filter((t) => t.eclat || t.promo), lots.filter((t) => !t.eclat && !t.promo)];
      const reste = autres.length > 0 && h('details', { class: 's-reste' }, h('summary', {}, `Voir les ${autres.reduce((x, t) => x + t.n, 0)} autres cartes`));
      if (reste) reste.addEventListener('toggle', () => { if (reste.children.length === 1) reste.append(h('ul', { class: 's-grille' }, autres.map(carteTiree))); });
      const encore = h('button', { type: 'button', class: 'bouton fort', onclick: () => { ferme(); scrollTo(0, 0); } }, article ? 'Rouvrir le même' : 'Rouvrir');
      const comparer = n >= 9 && chancesDe(quoi.lot()).map((l) => ({ ...l, eus: prets.flatMap((b) => b.tirage).filter((t) => l.sources.includes(t.source)).length })).filter((l) => l.eus || l.attendu >= .5);
      const combienDe = (x) => x.toLocaleString('fr-FR', { maximumFractionDigits: x < 10 ? 1 : 0 });
      zone.replaceChildren(h('div', { class: 's-resultat' },
        h('div', { class: 's-bilan' }, h('div', {}, h('p', { class: 's-valeur nombre', role: 'status' }, euros(valeur)),
          h('p', { class: 'nombre' }, `de cartes ${cout ? `pour ${article ? 'un coffret' : n > 1 ? `${n} boosters` : 'un booster'} à ${euros(cout)}` : n > 1 ? `dans ${n} boosters` : 'dans ce booster'}`)),
        h('div', { class: 's-boutons' }, encore, h('a', { class: 'bouton', href: article ? lien('coffrets') : '#/simulateur' }, article ? 'Un autre coffret' : 'Un autre booster'))),
        comparer && h('ul', { class: 's-bilan-raretes', 'aria-label': 'Ce que tu as eu, et ce qu’on a en moyenne' }, comparer.map((l) => h('li', { 'data-eclat': l.eclat }, h('strong', { class: 'nombre' }, l.eus), h('span', {}, nomsRaretes(l.raretes)), h('span', { class: 'petit discret nombre' }, `en moyenne ${combienDe(l.attendu)}`)))),
        belles.length ? h('ul', { class: 's-grille' }, belles.map(carteTiree)) : h('p', { class: 'discret' }, 'Aucune belle carte cette fois.'), reste));
      scrollTo(0, 0);
      encore.focus({ preventScroll: true });
    }

    ferme(false);
    return zone;
  }

  const recentes = (ids) => ids.every((id) => /^(swsh|cel25|sv|me|30th)/.test(id));

  async function pageBooster(id) {
    const { serie, places } = await lire(id);
    const { arts, price } = serie.booster;
    const quoi = { serie, art: Math.floor(Math.random() * Math.max(arts.length, 1)), recente: () => recentes([id]), cout: () => (price ? price.amount * combien : null), lot: () => [[places, combien]],
      boosters: () => Array.from({ length: combien }, (_, i) => ({ serie, places, art: arts[(quoi.art + i) % arts.length] })) };
    return lieu('boosters', ouverture(quoi), arts[quoi.art]?.photo);
  }

  async function pageCoffret(id) {
    const article = await api('GET', `/api/simulateur/items/${encodeURIComponent(id)}`);
    const series = new Map(await Promise.all(article.sets.map(async (s) => [s.id, await lire(s.id)])));
    let tirees; // séries des boosters de cette ouverture
    const quoi = { article, serie: article.set, recente: () => recentes([...series.keys()]), cout: () => article.price?.amount ?? null,
      lot: () => [...Map.groupBy(tirees, (x) => x)].map(([x, l]) => [series.get(x).places, l.length]),
      boosters: () => { tirees = repartir(article.sets, article.count); const rang = new Map(); return tirees.map((x) => { const { serie, places } = series.get(x); const n = rang.get(x) ?? 0; rang.set(x, n + 1); const { arts } = serie.booster; return { serie, places, art: arts[n % arts.length] }; }); },
      promos: () => { const cartes = [...article.content.cards]; while (article.content.choice && cartes.length > article.content.choice) cartes.splice(Math.floor(Math.random() * cartes.length), 1); return cartes.map((c) => ({ carte: c.reprint ? { ...c, price: null } : c, reverse: false, eclat: 0, sur: 1, promo: true })); } };
    return lieu('coffrets', ouverture(quoi), article.photo.length ? article.photo : series.values().next().value.serie.booster.arts[0]?.photo);
  }

  return () => {
    const [, , page = '', arg = ''] = location.hash.split('/').map(decodeURIComponent);
    return page === 'booster' && arg ? pageBooster(arg) : page === 'coffret' && arg ? pageCoffret(arg) : page === 'coffrets' ? pageCoffrets() : page === 'tirages' ? pageTirages() : pageBoosters();
  };
}
