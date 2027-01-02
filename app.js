import { AVATARS, borner, cadrer, dessinAvatar, fabriquerPhoto, glisser } from './avatars.js';
import { boitier, svg } from './boitiers.js';
import { adresseLogo, COULEURS, dessinLogo, fabriquerIco, fabriquerIcone, fabriquerImage, LOGO_MOBILE, logoValable, LOGOS } from './logos.js';
import { bilanEnvoi, ligneEnvoi } from './envoi.js';
import { infosDuJour } from './jour.js';
import { composerImage, composerPage, enImage, oublier, parHuit } from './partage.js';
import { JEUX, POKEMON, STARTERS, TYPES } from './pokemon.js';
import { rarete } from './raretes.js';
import { cadreCentre, RATIOS, redresser, trouverCoins } from './photo.js';
import { creerSimulateur } from './simulateur.js';
import { passer } from './boutique.js';

const $ = (s) => document.querySelector(s);
const page = $('#page');
const dialog = $('#fiche');
let etat = null;
const MOBILE = 'telephone' in document.documentElement.dataset; // l'application installée sur le téléphone

// --- Outils ----------------------------------------------------------------

/** Crée un élément. Les textes sont toujours insérés comme texte, jamais comme HTML. */
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined) continue;
    if (k.startsWith('aria-')) { el.setAttribute(k, String(v)); continue; }
    if (v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat(3).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

/** Réunit les demandes d'un même geste : « Annuler » les défait ensemble. */
let geste = null;
async function ensemble(fn) {
  geste = crypto.randomUUID();
  try { return await fn(); } finally { geste = null; }
}

async function api(method, path, body) {
  let r;
  try {
    r = await fetch(path, method === 'GET' ? {} : { method, headers: { 'Content-Type': 'application/json', ...(geste && { 'X-Geste': geste }) }, body: JSON.stringify(body ?? {}) });
  } catch {
    throw new Error(MOBILE ? 'ColleMon n’a pas répondu. Ferme-le et rouvre-le.' : 'L’application est arrêtée. Relance-la avec le raccourci « ColleMon ».');
  }
  const data = await r.json();
  if (!r.ok) throw new Error(data.error);
  if (data.panier && etat) { etat.panier = data.panier; montrerPanier(); }
  if (data.envoi && etat) { etat.envoi = data.envoi; montrerEnvoi(); }
  montrerRetour(data.history ?? (r.headers.has('X-Historique') && JSON.parse(decodeURIComponent(r.headers.get('X-Historique')))));
  return data;
}

// --- Annuler et rétablir -----------------------------------------------------

const [annuler, retablir] = [$('#annuler'), $('#retablir')];
function montrerRetour(etats) {
  if (!etats) return;
  for (const [b, nom, touche, quoi] of [[annuler, 'Annuler', 'Ctrl+Z', etats.undo], [retablir, 'Rétablir', 'Ctrl+Y', etats.redo]]) {
    b.disabled = !quoi;
    b.title = quoi ? `${nom} : ${quoi} (${touche})` : `Rien à ${nom.toLowerCase()}`;
    b.setAttribute('aria-label', b.title);
  }
}
let retourEnCours = false;
const revenir = (chemin, dit) => essayer(async () => {
  if (retourEnCours) return;
  retourEnCours = true;
  try {
    const { label } = await api('POST', chemin);
    annoncer(`${dit} : ${label}.`);
    await afficher(true);
  } finally { retourEnCours = false; }
});
annuler.addEventListener('click', (e) => revenir('/api/annuler', 'Annulé')(e));
retablir.addEventListener('click', (e) => revenir('/api/retablir', 'Rétabli')(e));
addEventListener('keydown', (e) => {
  if (!e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || e.target.closest('input, textarea')) return; // dans un champ, Ctrl+Z défait la saisie
  const b = e.key.toLowerCase() === 'z' ? (e.shiftKey ? retablir : annuler) : e.key.toLowerCase() === 'y' ? retablir : null;
  if (!b) return;
  e.preventDefault();
  if (!b.disabled) b.click();
});

// --- Panier de course : ce qu'il contient, connu partout ----------------------

const dansPanier = (cle) => etat?.panier?.[cle] ?? 0;
const titrePanier = () => { const n = Object.values(etat?.panier ?? {}).reduce((t, x) => t + x, 0); return `Panier de course${n ? ` (${n})` : ''}`; };
function montrerPanier() {
  for (const a of document.querySelectorAll('.volets a[href="#/panier"]')) a.textContent = titrePanier();
  for (const b of document.querySelectorAll('[data-panier]')) b.montrer();
}
const CADDIE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2.2l2.3 11h10.4l2-8H6"/><circle cx="9" cy="19.2" r="1.5"/><circle cx="16.5" cy="19.2" r="1.5"/></svg>';

/** Met une carte ou un article au panier. `demande()` : ce qui est voulu. `coin` : petite icône posée sur l'image. */
function boutonPanier(cle, nom, demande, coin = false) {
  const texte = h('span', {});
  const b = h('button', { type: 'button', class: coin ? 'caddie' : 'bouton au-panier', 'data-panier': cle, onclick: essayer(async () => {
    await api('POST', '/api/panier', demande());
    if (location.hash === '#/panier') zoomModifie = 'panier';
    annoncer(`${nom} est dans ton panier.`, location.hash === '#/panier' ? null : { nom: 'Voir le panier', faire: () => { location.hash = '#/panier'; } });
  }) });
  b.innerHTML = CADDIE;
  b.append(texte);
  b.montrer = () => {
    const n = dansPanier(cle);
    b.classList.toggle('dedans', n > 0);
    texte.textContent = coin ? n || '' : `Ajouter au panier${n ? ` (${n} dedans)` : ''}`;
    if (coin) { b.title = n ? `${n} dans ton panier. Cliquer pour en ajouter un.` : 'Ajouter au panier'; b.setAttribute('aria-label', `Ajouter ${nom} au panier${n ? `, ${n} dedans` : ''}`); }
  };
  b.montrer();
  return b;
}

// --- Panier pour PSA : les cartes de ma collection à faire noter ---------------

const titreEnvoi = () => { const n = Object.values(etat?.envoi ?? {}).reduce((t, x) => t + x, 0); return `Panier PSA${n ? ` (${n})` : ''}`; };
function montrerEnvoi() { for (const b of document.querySelectorAll('[data-envoi]')) b.montrer(); }
const ongletEnvoi = () => { const el = h('span', { 'data-envoi': '' }); el.montrer = () => { el.textContent = titreEnvoi(); }; el.montrer(); return el; };

/** Met un exemplaire dans l'envoi PSA, ou l'en retire. */
function boutonEnvoi(r, classe = 'bouton') {
  const dedans = () => r.itemId in (etat?.envoi ?? {});
  const b = h('button', { type: 'button', class: classe, 'data-envoi': '', onclick: essayer(async () => {
    const retirer = dedans();
    await api('POST', '/api/envoi', { [retirer ? 'remove' : 'add']: [r.itemId] });
    const ici = location.hash === '#/gradation/envoi';
    if (ici) zoomModifie = 'envoi';
    annoncer(retirer ? `${r.name} n’est plus dans ton panier PSA.` : `${r.name} est dans ton panier PSA.`, ici || retirer ? null : { nom: 'Voir le panier', faire: () => { zoom.close(); location.hash = '#/gradation/envoi'; } });
  }) });
  b.montrer = () => { b.textContent = dedans() ? 'Retirer du panier PSA' : 'Ajouter au panier PSA'; b.setAttribute('aria-label', `${b.textContent} : ${r.name}`); };
  b.montrer();
  return b;
}

const euros = (n) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
const signer = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${euros(Math.abs(n))}`;
const jour = (d, o = { day: 'numeric', month: 'long', year: 'numeric' }) => (d ? new Date(`${d.slice(0, 10)}T12:00`).toLocaleDateString('fr-FR', o) : '');
const pluriel = (n, mot) => `${n.toLocaleString('fr-FR')} ${mot}${n > 1 ? 's' : ''}`;
const numero = (c) => (c.official && /^\d+$/.test(c.number) ? `${c.number}/${String(c.official).padStart(3, '0')}` : c.number);

function tendance(e) {
  if (!e) return h('span', { class: 'discret' }, 'Pas encore d’évolution');
  const v = Math.abs(e.pct).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  const plat = v === '0';
  return h('span', { class: plat ? '' : e.pct > 0 ? 'hausse' : 'baisse' },
    `${plat ? 'Stable' : `${e.pct > 0 ? '▲ +' : '▼ −'}${v} %`}${e.estimated ? ' (estimé)' : ''}`);
}

/** La même, en deux mots, pour tenir sous une carte. */
function evolutionCourte(e) {
  const v = e && Math.abs(e.pct).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  if (!e || v === '0') return null;
  return h('span', { class: `evolution ${e.pct > 0 ? 'hausse' : 'baisse'}`, title: `Sur 1 mois${e.estimated ? ', estimé' : ''}` }, `${e.pct > 0 ? '▲' : '▼'} ${v} %`);
}

const note = (label) => label.replace('.', ',');

function source(p) {
  if (!p) return 'Pas de prix';
  if (p.source === 'gradee') return `Ventes françaises en ${note(p.label)} (${pluriel(p.sales, 'vente')}, la dernière le ${jour(p.asOf)})`;
  if (p.source === 'offre') return 'Offre française la moins chère sur Cardmarket';
  if (p.source === 'ebay') return `Ventes eBay (${pluriel(p.sales ?? 0, 'vente')} en ${p.window} jours)`;
  if (p.average) return 'Moyenne récente des ventes Cardmarket';
  return `Cote Cardmarket${p.mixed ? ', mélangée avec la 1re édition' : ''}`;
}

let effacer;
function annoncer(texte, action) {
  clearTimeout(effacer);
  const boite = $('#annonce');
  boite.replaceChildren(h('span', {}, texte), action ? h('button', { class: 'lien', onclick: () => { boite.hidePopover(); action.faire(); } }, action.nom) : '');
  if (boite.matches(':popover-open')) boite.hidePopover();
  boite.showPopover(); // rouverte à chaque fois, elle passe devant les fenêtres déjà affichées
  effacer = setTimeout(() => boite.hidePopover(), action ? 8000 : 5000);
}
const essayer = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { annoncer(e.message); } };

/** Tailles : « low » (vignette), « high » (dans une page), « zoom » (en grand). Poképédia ne sert que certaines largeurs. */
function adresse(image, taille) {
  if (image.startsWith('https://limitlesstcg.')) return `${image}${{ low: '_SM', high: '_LG', zoom: '' }[taille]}.png`;
  if (image.startsWith('https://www.pokepedia.fr/')) return taille === 'zoom' ? image : `${image.replace('/images/', '/images/thumb/')}/${taille === 'low' ? 245 : devicePixelRatio > 1.1 ? 600 : 300}px-${image.split('/').at(-1)}`;
  return `${image}/${taille === 'low' ? 'low' : 'high'}.webp`;
}

/** Le visuel d'une carte : ma photo si j'en ai mis une, sinon celui du site ; dans son boîtier si elle est gradée. */
function visuel(c, taille = 'low') {
  if (c.scan?.kind === 'boitier') return h('span', { class: 'visuel en-boitier' }, h('img', { class: 'photo-boitier', src: `/api/scans/${c.scan.id}`, alt: '', loading: 'lazy', decoding: 'async' }));
  return c.graded === true ? h('span', { class: 'visuel en-boitier' }, boitier(c, image(c, taille), numero(c))) : image(c, taille);
}

function image(c, taille) {
  if (c.scan) return h('span', { class: 'visuel' }, h('img', { src: `/api/scans/${c.scan.id}`, alt: '', loading: 'lazy', decoding: 'async' }));
  const vignette = () => h('span', { class: 'vignette' }, h('span', {}, c.name), h('span', {}, c.number));
  const boite = h('span', { class: 'visuel' });
  if (!c.image) boite.append(vignette());
  else boite.append(h('img', {
    src: adresse(c.image, taille), alt: '', loading: 'lazy', decoding: 'async',
    style: taille === 'zoom' && `background:center/contain no-repeat url("${adresse(c.image, 'high')}")`, // l'image de la page, déjà chargée, patiente dessous
    onload: (e) => { e.target.style.background = ''; e.target.classList.toggle('couchee', e.target.naturalWidth > e.target.naturalHeight); },
    onerror: (e) => {
      const petite = adresse(c.image, 'low'); // la grande image manque parfois
      if (e.target.getAttribute('src') === petite) boite.replaceChildren(vignette()); // l'adresse telle qu'écrite : celles de la série inventée sont relatives
      else e.target.src = petite;
    },
  }));
  return boite;
}

// --- Carte agrandie ----------------------------------------------------------

const zoom = $('#zoom');

const prixCarte = (p) => (p ? [euros(p.amount), p.reverse && h('span', { class: 'petit' }, ' (reverse)')] : 'Pas de prix');

const lienAchat = (s, props, ...contenu) => h('a', { href: s.url, target: '_blank', rel: 'noopener', ...props }, ...contenu);
const ordreAnnonces = (s) => (s.sorted ? 'La moins chère en premier' : s.range ? `Annonces de ${s.range.from} à ${s.range.to} €` : 'La plus proche en premier');
const boutonsSites = (sites) => h('ul', { class: 'sites' }, sites.map((s) => h('li', {}, lienAchat(s, { class: 'bouton' }, h('span', {}, `Acheter sur ${s.site}`), h('span', { class: 'petit' }, s.seen ? `Dès ${euros(s.seen.amount)} le ${jour(s.seen.date, { day: 'numeric', month: 'long' })}` : ordreAnnonces(s))))));

/** Où acheter la carte : eBay, Vinted et Graded Card Center, avec l'offre la moins chère quand elle est connue. */
function acheter(c) {
  const voulu = { gradee: false, societe: 'PSA', note: '10' };
  const zone = h('div', { class: 'offres', 'aria-live': 'polite' });
  const reglage = h('div', { class: 'gradation' });
  const liste = (nom, valeurs, cle) => h('select', { 'aria-label': nom, onchange: (e) => { voulu[cle] = e.target.value; chercher(); } }, valeurs.map((v) => h('option', { value: v, selected: v === voulu[cle] }, v.replace('.', ','))));
  const regler = () => reglage.replaceChildren(...[choix([[false, 'Loose'], [true, 'Gradée']], voulu.gradee, (g) => { voulu.gradee = g; regler(); chercher(); }),
    voulu.gradee && h('div', { class: 'note-gradee' }, liste('Société', etat.graders.filter((g) => g !== 'Autre'), 'societe'), liste('Note', etat.grades, 'note'))].filter(Boolean));
  let tour = 0;
  async function chercher() {
    const moi = ++tour;
    let r;
    try { r = await api('GET', `/api/cartes/${encodeURIComponent(c.id)}/offres${voulu.gradee ? `?${new URLSearchParams({ societe: voulu.societe, note: voulu.note })}` : ''}`); } catch (e) { if (moi === tour) zone.replaceChildren(h('p', { class: 'aucune' }, e.message)); return; }
    if (moi !== tour) return;
    const mieux = r.sites.filter((s) => s.seen).sort((x, y) => x.seen.amount - y.seen.amount)[0];
    zone.replaceChildren(...[
      mieux && h('div', { class: 'meilleure' }, h('span', { class: 'petit' }, 'Offre la moins chère connue'), h('strong', { class: 'nombre' }, euros(mieux.seen.amount)),
        h('span', { class: 'petit discret' }, `Sur ${mieux.site}, relevée le ${jour(mieux.seen.date, { day: 'numeric', month: 'long' })}, hors port`),
        lienAchat(mieux, { class: 'bouton fort' }, `Acheter sur ${mieux.site}`)),
      r.reference && h('p', { class: 'petit discret' }, `Prix habituel${voulu.gradee ? ` en ${note(`${voulu.societe} ${voulu.note}`)}` : ''} : `, h('strong', { class: 'nombre' }, euros(r.reference))),
      boutonsSites(r.sites.filter((s) => s !== mieux)),
      !voulu.gradee && h('p', { class: 'petit discret' }, 'Graded Card Center ne vend que des cartes gradées.'),
    ].filter(Boolean));
  }
  regler();
  return { el: h('section', { class: 'achat' }, h('h3', {}, 'Acheter cette carte'), reglage,
    boutonPanier(`carte:${c.id}`, c.name, () => ({ cardId: c.id, ...(voulu.gradee && { grader: voulu.societe, grade: voulu.note }) })), zone), chercher };
}

/** Montre la carte en grand, son prix dessous et ses informations à côté. Un clic en dehors des réglages de l'exemplaire, ou Échap, la referme. */
function agrandir(c, retour = null) {
  const id = c.id;
  const prix = h('div', { class: 'etiquette nombre' }, h('strong', {}, c.price === undefined ? '…' : prixCarte(c.price)));
  const infos = h('div', { class: 'infos', tabindex: 0, role: 'region', 'aria-label': 'Informations de la carte' }, h('h2', {}, c.name), h('p', { class: 'discret' }, 'Chargement des informations…'));
  const recto = h('button', { type: 'button', class: 'agrandie', 'aria-label': `${c.name}, ${numero(c)}, ${c.setName}. Fermer` });
  const apercu = h('div', {}, h('div', { class: 'recto' }, recto, prix), infos);
  const dessiner = () => {
    apercu.className = `apercu${c.graded === true || c.scan?.kind === 'boitier' ? ' haut' : ''}`;
    recto.replaceChildren(visuel(c, 'zoom'));
  };
  const fiche = h('button', { type: 'button', class: 'lien vers-fiche', onclick: (e) => {
    e.stopPropagation();
    zoomRetour = null;
    zoom.close();
    if (!dialog.open) ouvrir(id, c.itemId ?? null);
  } }, 'Voir la fiche complète');
  const coeur = (aimee) => {
    const el = h('button', { type: 'button', class: 'lien coeur', onclick: essayer(async (e) => {
      e.stopPropagation();
      ({ favorite: aimee } = await api('PATCH', `/api/cartes/${encodeURIComponent(id)}/preferee`, { favorite: !aimee }));
      zoomModifie = id;
      montrer();
    }) });
    const montrer = () => { el.setAttribute('aria-pressed', aimee); el.replaceChildren(trace('M12 20S4 15 4 9a4 4 0 0 1 8-1.500A4 4 0 0 1 20 9c0 6-8 11-8 11z'), aimee ? 'Dans mes préférées' : 'Ajouter à mes préférées'); };
    montrer();
    return el;
  };
  const achat = c.itemId ? null : acheter(c); // depuis une série ou la recherche ; pas depuis ma collection
  let tour = 0;
  const charger = async () => {
    const moi = ++tour;
    const f = await api('GET', `/api/cartes/${encodeURIComponent(id)}`);
    if (!infos.isConnected || moi !== tour) return; // refermée, ou une demande plus récente est partie
    const mienne = c.version ?? (f.items.find((i) => !i.graded) ?? f.items[0])?.version;
    const vue = f.versions.find((v) => (c.versionLabel ? v.label === c.versionLabel : v.key === mienne)) ?? f.versions.find((v) => v.key === f.defaultVersion);
    if (c.graded && c.price?.source === 'gradee') {
      prix.replaceChildren(h('strong', {}, euros(c.price.amount)), h('span', {}, tendance(c.evolution), c.evolution && ' sur 1 mois'), h('span', { class: 'petit discret' }, `${source(c.price)}.`));
    } else if (vue?.price) {
      prix.replaceChildren(h('strong', {}, euros(vue.price.amount)), h('span', {}, tendance(vue.evolution), vue.evolution && ' sur 1 mois'),
        h('span', { class: 'petit discret' }, `${vue.label}. ${source(vue.price)}${c.graded ? ', carte loose' : ''}`));
    } else if (!c.price) prix.replaceChildren(h('strong', {}, 'Pas de prix'));
    const reglages = () => [...infos.querySelectorAll('.mes-exemplaires :is(button, select)')];
    const [place, haut] = [reglages().indexOf(document.activeElement), infos.scrollTop];
    infos.replaceChildren(...details(f, vue, mesExemplaires(c.itemId ? f.items.filter((i) => i.itemId === c.itemId) : f.items, changer, f.binders, ranger), achat?.el));
    infos.querySelector('p').after(h('div', { class: 'liens-zoom' }, fiche, coeur(f.favorite)));
    if (achat && moi === 1) achat.chercher();
    if (c.reprint) infos.querySelector('h2')?.after(h('p', { class: 'petit discret' }, 'Dans cet article, c’est une réimpression avec des reflets ou un logo différents. Le prix affiché ici est celui de la carte d’origine.'));
    if (place >= 0) (reglages()[place] ?? infos).focus();
    infos.scrollTop = haut;
  };
  const changer = essayer(async (item, champs) => {
    try {
      const { itemId } = await enregistrerGradation(item, champs);
      zoomModifie = id;
      if (c.itemId) { // une carte passée en gradée, ou redevenue loose, peut changer de ligne
        const f = await api('GET', `/api/cartes/${encodeURIComponent(id)}`);
        c = f.items.find((i) => i.itemId === itemId) ?? c;
        dessiner();
      }
    } finally { await charger(); } // en cas de refus, les listes reprennent la vraie valeur
  });
  const ranger = essayer(async (item, classeurs, dedans) => {
    try {
      if (classeurs) await api('POST', `/api/classeurs/${classeurs}/cartes`, { [dedans ? 'add' : 'remove']: [item.itemId] });
      zoomModifie = id;
    } finally { await charger(); }
  });
  dessiner();
  zoom.replaceChildren(apercu);
  zoomRetour = retour;
  zoom.showModal();
  charger().catch((e) => {
    if (!infos.isConnected) return;
    if (c.price === undefined) prix.replaceChildren(h('strong', {}, 'Prix indisponible'));
    infos.lastChild.textContent = e.message;
  });
}

/** État, société et note de mes exemplaires, modifiables sans quitter la carte agrandie. */
function mesExemplaires(items, changer, classeurs, ranger) {
  if (!items.length) return null;
  return h('section', { class: 'mes-exemplaires' }, h('h3', {}, items.length > 1 ? 'Mes cartes' : 'Ma carte'),
    items.map((i) => h('div', {},
      (items.length > 1 || i.qty > 1) && h('p', { class: 'petit discret' }, [pluriel(i.qty, 'exemplaire'), i.versionLabel].filter(Boolean).join(', ')),
      gradation(i, (champs) => changer(i, champs)),
      !i.graded && h('label', {}, 'État', h('select', { onchange: (e) => changer(i, { condition: e.target.value }) }, etat.conditions.map((x) => h('option', { value: x, selected: x === i.condition }, x)))),
      h('div', { class: 'mes-classeurs', role: 'group', 'aria-label': 'Classeurs' }, classeurs.map((b) => { const dedans = i.binders.includes(b.id); return h('button', { type: 'button', 'aria-pressed': dedans, title: dedans ? 'Retirer de ce classeur' : 'Ranger dans ce classeur', style: `--classeur:${b.color}`, onclick: () => ranger(i, b.id, !dedans) }, logoClasseur(b) ?? h('i'), b.name); }),
        h('button', { type: 'button', class: 'lien petit', onclick: () => reglerClasseur({ items: [i.itemId], apres: () => ranger(i) }) }, 'Nouveau classeur')),
      h('div', { class: 'outils' }, boutonVendre(i), !i.graded && boutonEnvoi(i)))));
}

/** Les trois sources côte à côte : ventes réussies eBay, prix demandés Vinted, cote Cardmarket. */
function sources(f, vue) {
  const cle = MOBILE || etat?.valo.hasKey;
  const absent = (rien) => h('span', { class: 'discret' }, !cle ? 'Pas activé' : !f.owned ? 'Seulement pour mes cartes' : f.match === 'review' ? 'À vérifier dans les Réglages' : !f.match ? 'Bientôt' : rien);
  const { ebay, offer, cardmarket } = vue?.quotes ?? {};
  const vinted = f.listings?.list.find((l) => l.source === 'vinted' && l.status === 'available' && l.median_amount);
  const ligne = (nom, precision, valeur) => h('div', {}, h('dt', {}, nom, h('span', { class: 'petit' }, precision)), h('dd', { class: 'nombre' }, valeur));
  return h('section', { class: 'sources' }, h('h3', {}, 'Prix par site'), h('dl', {},
    ligne('eBay', ebay ? `${ebay.sales > 1 ? `${ebay.sales} ventes réussies` : 'vente réussie'} en ${ebay.window} jours` : 'ventes réussies', ebay ? euros(ebay.amount) : absent('Pas assez de ventes')),
    ligne('Vinted', vinted ? `prix demandé, ${pluriel(vinted.listing_count ?? 0, 'annonce')}` : 'prix demandés', vinted ? euros(vinted.median_amount) : absent('Pas d’annonce')),
    offer && ligne('Cardmarket', `carte en français la moins chère, le ${jour(offer.asOf)}`, euros(offer.amount)),
    ligne('Cardmarket', cardmarket?.average ? 'moyenne récente, toutes langues' : 'cote du jour, toutes langues', cardmarket ? euros(cardmarket.amount) : h('span', { class: 'discret' }, 'Pas de cote'))),
  h('p', { class: 'petit' }, 'Voir les cartes ', h('a', { href: f.links.ebay, target: '_blank', rel: 'noopener' }, 'vendues sur eBay'), ' ou ', h('a', { href: f.links.vinted, target: '_blank', rel: 'noopener' }, 'en vente sur Vinted'), '.'));
}

/** Prix par note, d'après les ventes de cartes françaises notées dans la fiche. */
function gradees(f) {
  const rows = Object.entries(f.graded).sort(([a], [b]) => b.startsWith('PSA ') - a.startsWith('PSA ') || parseFloat(b.split(' ').at(-1)) - parseFloat(a.split(' ').at(-1)));
  return h('section', { class: 'sources' }, h('h3', {}, 'Cartes gradées'),
    rows.length ? [h('dl', {}, rows.map(([label, r]) => h('div', {}, h('dt', {}, note(label), h('span', { class: 'petit' }, r.guide ? `cote ${r.guide} du ${jour(r.asOf)}` : `${pluriel(r.sales, 'vente')}, la dernière le ${jour(r.asOf)}`)), h('dd', { class: 'nombre' }, euros(r.amount), f.population[label.split(' ').slice(0, -1).join(' ')]?.grades[label.split(' ').at(-1)] !== undefined && h('span', { class: 'petit discret' }, ` pop ${nombre(f.population[label.split(' ').slice(0, -1).join(' ')].grades[label.split(' ').at(-1)])}`))))),
      h('p', { class: 'petit discret' }, 'Prix de cartes françaises uniquement.')]
      : h('p', { class: 'petit' }, 'Pas de prix fiable : aucune vente récente de cette carte en français.'),
    h('p', { class: 'petit' }, 'Ventes PSA réussies sur ', h('a', { href: f.links.gcc, target: '_blank', rel: 'noopener' }, 'Graded Card Center'), ' et ', h('a', { href: f.links.ebayPsa, target: '_blank', rel: 'noopener' }, 'eBay'), '.'));
}

// --- Population : exemplaires notés par une société de gradation ---------------

const population = $('#population');
population.addEventListener('click', (e) => { if (e.target === population) population.close(); });
const nombre = (n) => n.toLocaleString('fr-FR');
const notesDe = (pop) => Object.entries(pop.grades).sort(([a], [b]) => b - a);

/** « Pop 323 » pour une note, ou le bouton qui permet de l'ajouter. */
function pop(c, grader, g, connue, apres) {
  const n = connue?.grades[g];
  const id = c.cardId ?? c.id;
  return h('button', { type: 'button', class: `lien petit pop${n === undefined ? ' discret' : ''}`, onclick: () => ouvrirPopulation({ ...c, id }, grader, g, connue, apres),
    title: n === undefined ? `Population ${grader} ${note(g)} pas encore connue` : `${grader} ${note(g)} : ${pluriel(n, 'exemplaire')} en français au ${jour(connue.date)}` }, n === undefined ? 'Ajouter la pop' : `Pop ${nombre(n)}`);
}

function ouvrirPopulation(c, grader, voulue, connue, apres) {
  const chemin = `/api/cartes/${encodeURIComponent(c.id)}`;
  const fini = (texte) => { population.close(); annoncer(texte); apres(); };
  const psa = grader === 'PSA';
  const certificat = h('input', { name: 'cert', inputmode: 'numeric', required: true, placeholder: '123456789' });
  const retour = h('div', { role: 'status' });
  const relier = async (sure) => {
    retour.replaceChildren(h('p', { class: 'petit discret' }, 'PSA cherche la carte…'));
    try {
      const r = await api('POST', `${chemin}/certificat`, { cert: certificat.value, sure });
      if (r.confirm) return retour.replaceChildren(h('p', {}, `PSA appelle cette carte « ${r.confirm} ». Est-ce bien ${c.name}, ${c.setName} ?`), h('button', { type: 'button', class: 'bouton', onclick: () => relier(true) }, 'Oui, c’est elle'));
      fini('Population PSA ajoutée.');
    } catch (e) { retour.replaceChildren(h('p', { class: 'note' }, e.message)); }
  };
  const cases = [...new Set([voulue, '10', '9'])].map((g) => h('label', {}, `${grader} ${note(g)}`, h('input', { type: 'number', name: g, min: 0, max: 9999999, step: 1, value: connue?.grades[g] ?? '' })));
  population.replaceChildren(h('div', { class: 'corps' },
    h('div', { class: 'titre-fiche' }, h('h2', {}, `Population ${grader}`), h('p', { class: 'discret' }, `${c.name}, ${numero(c)}, ${c.setName}`)),
    connue && h('dl', { class: 'notes-pop nombre' }, notesDe(connue).filter(([, n]) => n > 0).map(([g, n]) => h('div', {}, h('dt', {}, note(g)), h('dd', {}, nombre(n)))), connue.total !== null && h('div', {}, h('dt', {}, 'Total'), h('dd', {}, nombre(connue.total)))),
    connue && h('p', { class: 'petit discret' }, `${connue.source === 'PSA' ? 'Chiffres de PSA' : 'Notés par toi'}, le ${jour(connue.date)}.`),
    psa && !MOBILE && h('section', {}, h('h3', {}, 'Demander à PSA'), etat.psa.hasToken
      ? [h('p', {}, 'Donne le numéro de certificat d’un exemplaire français de cette carte, le tien ou celui d’une annonce : il est sur l’étiquette de la boîte. Une seule fois suffit, la population se met ensuite à jour chaque mois.'),
        h('form', { class: 'formulaire', onsubmit: (e) => { e.preventDefault(); relier(false); } }, h('label', {}, 'Numéro de certificat', certificat), h('button', { class: 'bouton fort' }, 'Chercher')), retour]
      : h('p', {}, 'Avec un compte PSA gratuit, ColleMon lit les chiffres officiels tout seul. ', h('a', { href: '#/reglages/psa', onclick: () => population.close() }, 'Connecter PSA'))),
    h('section', {}, h('h3', {}, 'Noter à la main'),
      h('p', {}, ...(grader === 'CCC' ? ['Regarde le ', h('a', { href: 'https://cccgrading.com/en/population-report', target: '_blank', rel: 'noopener' }, 'rapport de population de CCC'), '.']
        : ['PSA', 'CGC', 'BGS', 'SGC'].includes(grader) ? ['Cherche la carte sur ', h('a', { href: 'https://www.gemrate.com/universal-search', target: '_blank', rel: 'noopener' }, 'GemRate'), ', qui réunit les chiffres de PSA, CGC, BGS et SGC. Prends bien la ligne « French ».']
          : [`${grader || 'Cette société'} ne publie pas ses chiffres en accès libre. S’ils te sont donnés, note-les ici.`])),
      h('form', { class: 'formulaire', onsubmit: essayer(async (e) => {
        e.preventDefault();
        const grades = Object.fromEntries([...new FormData(e.target)].map(([g, v]) => [g, v === '' ? null : Number(v)]).filter(([g, v]) => v !== (connue?.grades[g] ?? null)));
        if (Object.keys(grades).length) await api('POST', `${chemin}/population`, { grader, grades });
        fini('Population enregistrée.');
      }) }, cases, h('button', { class: 'bouton' }, 'Enregistrer'))),
    h('div', { class: 'outils' }, h('button', { type: 'button', class: 'bouton', onclick: () => population.close() }, 'Fermer'))));
  population.showModal();
}

const lignes = (paires) => h('dl', {}, paires.filter(([, v]) => v || v === 0).map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))));
const titreInfos = (nom, i, absent) => [h('div', { class: 'titre-infos' }, h('h2', {}, nom), i?.hp && h('strong', { class: 'nombre' }, `${i.hp} PV`)),
  h('p', { class: 'discret' }, i ? [i.types.join(', ') || i.category, i.kind, i.stage, i.evolveFrom && `évolution de ${i.evolveFrom}`].filter(Boolean).join(', ') : absent)];

function details(f, vue, exemplaires, achat) {
  const autres = f.versions.filter((v) => v !== vue && v.price);
  return [
    ...titreInfos(f.name, f.info, 'Le détail de cette carte n’est pas disponible sans connexion internet.'),
    achat,
    exemplaires,
    sources(f, vue),
    gradees(f),
    lignes([['Série', f.setName], ['Numéro', numero(f)], ['Rareté', f.rarity && rarete(f.rarity).nom], ['Sortie', jour(f.releaseDate)], ['Illustration', f.illustrator],
      ['Ma collection', f.owned ? pluriel(f.owned, 'exemplaire') : 'Aucun exemplaire'],
      ...autres.map((v) => [`Prix ${v.label.charAt(0).toLowerCase()}${v.label.slice(1)}`, euros(v.price.amount)])]),
  ].filter(Boolean);
}
let zoomModifie = null;
let zoomRetour = null; // l'article scellé à réafficher en quittant une de ses cartes promo
zoom.addEventListener('click', (e) => { if (!e.composedPath().some((x) => x.matches?.('.mes-exemplaires, .achat'))) zoom.close(); });
zoom.addEventListener('close', () => {
  const retour = zoomRetour;
  zoomRetour = null;
  if (retour) retour();
  const id = zoomModifie;
  zoomModifie = null;
  if (!id) return;
  if (id === 'article') { if (PAGES_ARTICLES.test(location.hash)) afficher(true); } else if (dialog.open) { modifiee = true; essayer(remplirFiche)(id); } else afficher(true);
});

// --- Compteur d'exemplaires : − 2 + ------------------------------------------

/** Affiche tout de suite, enregistre dans l'ordre ; des clics rapides ne sont jamais perdus. */
function compteur({ n, nom, enregistrer, montrer = () => {} }) {
  let enregistre = n;
  let file = Promise.resolve();
  const nombre = h('output', { class: 'nombre' });
  const el = h('div', { class: 'compteur', role: 'group', 'aria-label': `Exemplaires de ${nom}` },
    h('button', { type: 'button', 'aria-label': 'Un exemplaire de moins', onclick: () => vouloir(n - 1) }, '−'), nombre,
    h('button', { type: 'button', 'aria-label': 'Un exemplaire de plus', onclick: () => vouloir(n + 1) }, '+'));
  const poser = (x) => { n = x; nombre.textContent = n; montrer(n); };
  function vouloir(x) {
    poser(Math.min(999, Math.max(0, x)));
    file = file.then(async () => {
      if (n === enregistre) return;
      const cible = n;
      try {
        enregistre = (await enregistrer(cible)) ?? cible;
        if (n === cible) poser(enregistre);
      } catch (e) { poser(enregistre); annoncer(e.message); }
    });
  }
  const forcer = (x) => { enregistre = x; poser(x); };
  poser(n);
  return { el, vouloir, forcer, varier: (d) => vouloir(n + d) };
}

let dernierRetrait = { el: null, quand: 0 };

/** Sur une carte : clic droit = un exemplaire de plus, clic molette = un de moins. */
function gestes(el, compte) {
  el.addEventListener('contextmenu', (e) => {
    if (e.button !== 2) return; // touche Menu ou appui long : menu habituel
    e.preventDefault();
    compte.varier(1);
  });
  el.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); }); // pas de défilement automatique
  el.addEventListener('auxclick', (e) => {
    if (e.button !== 1) return;
    e.preventDefault();
    // La carte vient de disparaître et sa voisine a glissé sous la souris : ce clic ne la visait pas.
    if (dernierRetrait.el && !dernierRetrait.el.isConnected && Date.now() - dernierRetrait.quand < 700) return;
    dernierRetrait = { el, quand: Date.now() };
    compte.varier(-1);
  });
  return el;
}

const croix = (nom, retirer, dou = 'de ma collection') => h('button', { class: 'croix', type: 'button', title: `Retirer ${dou}`, 'aria-label': `Retirer ${nom} ${dou}`, onclick: retirer }, '×');

/** `retires` : les exemplaires supprimés, remis tels quels par « Annuler ». */
const annoncerRetrait = (nom, retires, apres) => annoncer(`${nom} retirée de ta collection.`, {
  nom: 'Annuler', faire: essayer(async () => {
    await ensemble(async () => { for (const r of retires) await api('POST', '/api/exemplaires', r); });
    apres(retires.reduce((t, r) => t + r.qty, 0));
  }),
});

// --- Pochette : une carte, son bouton « Ajouter » ou son compteur ------------

function pochette(c, { serie, changer = () => {} } = {}) {
  const badge = h('span', { class: 'badge', 'aria-hidden': 'true' });
  const bouton = h('button', { class: 'carte', type: 'button', onclick: () => agrandir(c) }, visuel(c, 'high'), badge);
  const compte = compteur({
    n: c.owned,
    nom: c.name,
    async enregistrer(n) {
      const liste = await api('GET', `/api/cartes/${encodeURIComponent(c.id)}/exemplaires`);
      const total = liste.reduce((t, i) => t + i.qty, 0);
      const loose = liste.filter((i) => !i.graded);
      const reste = (loose[0]?.qty ?? 0) + n - total; // on ajoute et on retire parmi les cartes loose
      const retirer = async (items) => {
        const retires = [];
        await ensemble(async () => { for (const i of items) retires.push((await api('DELETE', `/api/exemplaires/${i.itemId}`)).removed); });
        if (retires.length) annoncerRetrait(c.name, retires, (q) => compte.forcer(n + q));
      };
      if (!n) await retirer(liste);
      else if (n > total && !loose.length) await api('POST', '/api/exemplaires', { cardId: c.id, qty: n - total });
      else if (n > total || (loose.length === 1 && reste > 0)) await api('PATCH', `/api/exemplaires/${loose[0].itemId}`, { qty: reste });
      else if (n < total && loose.length === 1 && reste === 0) await retirer(loose);
      else if (n < total) { // plusieurs versions, ou carte gradée : on choisit laquelle retirer dans la fiche
        ouvrir(c.id);
        return total;
      }
    },
    montrer(n) {
      c.owned = n;
      bouton.classList.toggle('possedee', n > 0);
      bouton.setAttribute('aria-label', `Agrandir ${c.name}, numéro ${c.number}, ${n ? `${pluriel(n, 'exemplaire')} dans ma collection` : 'pas dans ma collection'}`);
      badge.textContent = n > 1 ? n : '✓';
      changer();
    },
  });
  const ajouter = h('button', { class: 'bouton ajouter', type: 'button', 'aria-label': `Ajouter ${c.name} à ma collection`, onclick: () => { compte.vouloir(1); compte.el.lastChild.focus(); } }, 'Ajouter');
  return h('li', { class: 'pochette' }, gestes(h('div', { class: 'boite' }, bouton, croix(c.name, () => compte.vouloir(0)), h('div', { class: 'barre' }, ajouter, compte.el, boutonPanier(`carte:${c.id}`, c.name, () => ({ cardId: c.id }), true))), compte), h('div', { class: 'legende' },
    h('span', { class: 'nom' }, c.name), h('span', { class: `nombre${c.price ? '' : ' sans-prix'}` }, prixCarte(c.price)),
    h('span', { class: 'suite' }, `${numero(c)}${c.imageLang === 'en' ? ' (image anglaise)' : ''}`), serie && h('span', { class: 'suite de-quelle-serie', title: serie }, serie)));
}

const choix = (options, actif, onchange) => {
  const boite = h('div', { class: 'choix', role: 'group' });
  for (const [id, nom] of options) {
    boite.append(h('button', { type: 'button', 'aria-pressed': id === actif, onclick: (e) => {
      for (const b of boite.children) b.setAttribute('aria-pressed', b === e.currentTarget);
      onchange(id);
    } }, nom));
  }
  return boite;
};

/** Bouton qui ouvre un petit panneau de réglages. `compter()` : combien sont actifs, écrit sur le bouton. */
function menuReglages(nom, contenu, compter = () => 0) {
  const titre = h('summary', {});
  const panneau = h('div', { class: 'panneau' });
  const el = h('details', { class: 'menu reglage' }, titre, panneau);
  const montrer = () => { const n = compter(); titre.textContent = `${nom}${n ? ` (${n})` : ''}`; el.classList.toggle('actif', n > 0); };
  const remplir = () => { panneau.replaceChildren(...contenu().filter(Boolean)); montrer(); };
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && el.open) { el.open = false; titre.focus(); } });
  el.addEventListener('toggle', () => { if (el.open) panneau.scrollIntoView({ block: 'nearest' }); });
  remplir();
  return { el, montrer, remplir };
}
const reglage = (nom, el) => h('div', { class: 'ligne-reglage' }, h('span', { class: 'petit discret' }, nom), el);
const trierPar = (options, actif, changer) => h('label', { class: 'ranger' }, h('span', { class: 'petit discret' }, 'Trier par'), h('select', { onchange: (e) => changer(e.target.value) }, Object.entries(options).map(([cle, [nom]]) => h('option', { value: cle, selected: cle === actif }, nom))));
const chercher = (texte, valeur, changer) => h('input', { type: 'text', class: 'filtre', placeholder: texte, 'aria-label': texte, value: valeur, oninput: (e) => changer(e.target.value) });

// Taille des cartes, la même partout et gardée sur ce PC.
const TAILLES = [['petites', 'Petites'], ['moyennes', 'Moyennes'], ['grandes', 'Grandes']];
const tailleCartes = () => document.documentElement.dataset.cartes ?? 'moyennes';
const poserTaille = (t) => { document.documentElement.dataset.cartes = t; localStorage.setItem('taille-cartes', t); };
if (TAILLES.some(([t]) => t === localStorage.getItem('taille-cartes'))) document.documentElement.dataset.cartes = localStorage.getItem('taille-cartes');
const reglageTaille = () => reglage('Taille des images', choix(TAILLES, tailleCartes(), poserTaille));

/** Une explication qu'on peut faire disparaître pour de bon. */
function astuce(cle, ...texte) {
  if (MOBILE || localStorage.getItem(`astuce-${cle}`)) return null; // elles parlent de la souris
  const el = h('div', { class: 'astuce' }, h('p', {}, texte), h('button', { type: 'button', class: 'bouton', onclick: () => { localStorage.setItem(`astuce-${cle}`, 'vue'); el.remove(); } }, 'Compris'));
  return el;
}

/** Logo français de la série. Son nom s'affiche seulement s'il n'y a pas de logo, ou si le logo ne suffit pas à la reconnaître. */
function logo(s) {
  const nom = () => h('span', { class: 'nom-serie' }, s.name);
  if (!s.logo) return nom();
  const img = h('img', { class: 'logo', src: s.logo, alt: s.name, title: s.name, loading: 'lazy', decoding: 'async', onerror: () => {
    if (img.src.endsWith('.webp')) img.src = s.logo.replace(/webp$/, 'png'); else img.replaceWith(s.logoNamed ? '' : nom());
  } });
  return [img, s.logoNamed && h('span', { class: 'nom-serie petit' }, s.name)];
}

const parRarete = (cartes) => [...Map.groupBy(cartes, (c) => c.rarity ?? '')].map(([cle, l]) => ({ ...rarete(cle), cle, n: l.length })).sort((a, b) => a.ordre - b.ordre);

/** Liste déroulante des raretés de la collection : on coche celles à afficher. */
function listeRaretes(lire, cachees, changer) {
  const titre = h('summary', {});
  const panneau = h('div', { class: 'panneau' });
  const el = h('details', { class: 'menu' }, titre, panneau);
  const agir = (fn) => () => { fn(); resumer(); changer(); };
  const resumer = () => {
    const groupes = parRarete(lire());
    const vues = groupes.filter((g) => !cachees.has(g.cle));
    titre.textContent = vues.length === groupes.length ? 'Toutes les raretés' : !vues.length ? 'Aucune rareté' : vues.length === 1 ? vues[0].nom : `${vues.length} raretés sur ${groupes.length}`;
    for (const c of panneau.querySelectorAll('input')) c.checked = !cachees.has(c.value);
    const tout = panneau.querySelector('.tout');
    if (tout) tout.textContent = vues.length < groupes.length ? 'Tout afficher' : 'Tout masquer';
  };
  const remplir = () => {
    const groupes = parRarete(lire());
    panneau.replaceChildren(
      h('button', { type: 'button', class: 'bouton tout', onclick: agir(() => {
        const complet = groupes.every((g) => !cachees.has(g.cle));
        cachees.clear();
        if (complet) for (const g of groupes) cachees.add(g.cle);
      }) }),
      ...groupes.map((g) => h('div', { class: 'ligne' },
        h('label', {}, h('input', { type: 'checkbox', value: g.cle, onchange: agir(() => { if (!cachees.delete(g.cle)) cachees.add(g.cle); }) }),
          h('span', { class: 'symbole' }, g.symbole()), h('span', {}, g.nom, ' ', h('span', { class: 'discret nombre' }, `(${g.n})`))),
        h('button', { type: 'button', class: 'lien petit', 'aria-label': `Afficher uniquement : ${g.nom}`, onclick: agir(() => {
          cachees.clear();
          for (const x of groupes) if (x !== g) cachees.add(x.cle);
        }) }, 'Uniquement'))));
    resumer();
  };
  el.addEventListener('toggle', () => { if (el.open) { remplir(); panneau.scrollIntoView({ block: 'nearest' }); } });
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && el.open) { e.stopPropagation(); el.open = false; titre.focus(); } });
  resumer();
  return { el, resumer };
}
document.addEventListener('click', (e) => { for (const m of document.querySelectorAll('.menu[open]')) if (!m.contains(e.target)) m.open = false; });

/** Un bouton par rareté présente : un clic la fait disparaître, un autre la ramène. */
function filtreRaretes(cartes, cachees, changer) {
  const groupes = parRarete(cartes);
  if (groupes.length < 2) return null;
  const tout = h('button', { type: 'button', class: 'rarete', onclick: () => {
    if (cachees.size) cachees.clear(); else for (const g of groupes) cachees.add(g.cle);
    montrer();
  } }, h('span', { class: 'symbole' }, '✓'), h('span', { class: 'court' }));
  const boutons = groupes.map((g) => h('button', { type: 'button', class: 'rarete', title: `${g.nom} : ${pluriel(g.n, 'carte')}`, 'aria-label': `${g.nom}, ${pluriel(g.n, 'carte')}`, onclick: () => {
    if (!cachees.delete(g.cle)) cachees.add(g.cle);
    montrer();
  } }, h('span', { class: 'symbole' }, g.symbole()), h('span', { class: 'court' }, g.court)));
  const dessiner = () => {
    tout.lastChild.textContent = cachees.size ? 'Tout afficher' : 'Tout masquer';
    boutons.forEach((b, i) => b.setAttribute('aria-pressed', !cachees.has(groupes[i].cle)));
  };
  const montrer = () => { dessiner(); changer(); };
  dessiner();
  return h('div', { class: 'raretes', role: 'group', 'aria-label': 'Types de cartes affichés' }, tout, boutons);
}

// --- Loose ou gradée -------------------------------------------------------

const sansAccent = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const enregistrerGradation = (r, champs) => api('PATCH', `/api/exemplaires/${r.itemId}`, champs);

/** `changer(champs)` enregistre puis redessine. */
function gradation(r, changer) {
  const liste = (nom, valeurs, actif, vide) => h('select', { 'aria-label': `${nom} de ${r.name}`, onchange: (e) => changer({ [nom === 'Société' ? 'grader' : 'grade']: e.target.value }) },
    h('option', { value: '', selected: !actif }, vide), valeurs.map((v) => h('option', { value: v, selected: v === actif }, v.replace('.', ','))));
  return h('div', { class: 'gradation' },
    choix([[false, 'Loose'], [true, 'Gradée']], r.graded, (graded) => { if (graded !== r.graded) changer({ graded }); }),
    r.graded && h('div', { class: 'note-gradee' }, liste('Société', etat.graders, r.grader, 'Société'), liste('Note', etat.grades, r.grade, 'Note')));
}

// --- Pages -----------------------------------------------------------------

/** Au-dessus d'une longue liste de séries : retrouver une série par son nom, ou sauter à un bloc. */
function outilsSeries(sections) {
  const rien = h('p', { class: 'vide', hidden: true }, 'Aucune série ne porte ce nom.');
  const filtrer = (texte) => {
    const cherche = sansAccent(texte.trim());
    for (const s of sections) {
      for (const a of s.querySelectorAll('.intercalaire')) a.hidden = !sansAccent(a.dataset.nom).includes(cherche);
      for (const g of s.querySelectorAll('.intercalaires')) { g.hidden = !g.querySelector('.intercalaire:not([hidden])'); if (g.previousElementSibling?.matches('.rubrique')) g.previousElementSibling.hidden = g.hidden; }
      s.hidden = !s.querySelector('.intercalaires:not([hidden])');
    }
    rien.hidden = sections.some((s) => !s.hidden);
  };
  const saut = h('select', { 'aria-label': 'Aller à un bloc', onchange: () => { const s = sections[saut.value]; saut.value = ''; if (s?.hidden) { champ.value = ''; filtrer(''); } s?.scrollIntoView({ block: 'start' }); } },
    h('option', { value: '' }, 'Aller à un bloc…'), sections.map((s, i) => h('option', { value: i }, s.querySelector('h2').textContent)));
  const champ = chercher('Chercher une série', '', filtrer);
  return [h('div', { class: 'barre-outils' }, champ, saut), rien];
}

async function pageSeries() {
  const eres = await api('GET', '/api/series');
  if (!eres.length) {
    return [h('h1', {}, 'Séries'), h('div', { class: 'vide' }, h('p', {}, etat?.catalogJob
      ? 'Le catalogue se télécharge. Les séries s’afficheront ici dans un instant.'
      : 'Le catalogue n’est pas encore téléchargé.'),
    !etat?.catalogJob && h('button', { class: 'bouton fort', onclick: essayer(async () => { await api('POST', '/api/catalogue'); await suivre(); afficher(); }) }, 'Télécharger le catalogue'))];
  }
  const sections = eres.map((e) => h('section', { class: 'ere' }, h('div', { class: 'titre-ere' }, h('h2', {}, e.name), h('span', { class: 'petit discret nombre' }, `${e.sets.length} série${e.sets.length > 1 ? 's' : ''}`)),
      [...Map.groupBy(e.sets, (s) => s.kind)].map(([rubrique, sets]) => [rubrique && h('h3', { class: 'rubrique' }, rubrique), h('div', { class: 'intercalaires' }, sets.map((s) => h('a', { class: `intercalaire${s.owned === s.total ? ' complet' : ''}`, href: `#/serie/${encodeURIComponent(s.id)}`, 'data-nom': `${s.name} ${e.name}` },
        h('h3', {}, logo(s)),
        h('div', {}, h('div', { class: 'compte nombre' }, h('span', {}, jour(s.date, { month: 'long', year: 'numeric' }) || 'Date inconnue'), s.owned ? h('strong', {}, s.owned === s.total ? `Complète, ${s.total}` : `${s.owned} sur ${s.total}`) : h('span', {}, pluriel(s.total, 'carte'))),
          s.owned > 0 && h('div', { class: 'jauge' }, h('i', { style: `width:${(s.owned / s.total) * 100}%` }))))))])));
  return [h('h1', { class: 'lecteur' }, 'Séries'), outilsSeries(sections), sections];
}

// --- Articles scellés --------------------------------------------------------

// Emballage dessiné pour les articles sans photo : [largeur, hauteur, tracé], le logo de la série se pose dessus.
const EMBALLAGES = {
  booster: '<path d="M26 8h68v124H26z"/><path class="pli" d="M26 18h68M26 122h68M32 8v10M40 8v10M48 8v10M56 8v10M64 8v10M72 8v10M80 8v10M88 8v10M32 122v10M40 122v10M48 122v10M56 122v10M64 122v10M72 122v10M80 122v10M88 122v10"/>',
  display: '<path class="fond" d="M20 34 32 8h56l12 26z"/><path d="M12 34h96v90H12z"/><path class="pli" d="M12 48h96M32 8l-6 26M88 8l6 26"/>',
  etb: '<path class="fond" d="M14 26 26 12h84l-10 14z"/><path class="fond" d="m100 26 10-14v104l-10 12z"/><path d="M14 26h86v102H14z"/><path class="pli" d="M14 40h86"/>',
  coffret: '<path d="M8 22h104v100H8z"/><path class="fond" d="M18 78h84v34H18z"/><path class="pli" d="M46 78v34M74 78v34"/>',
  tin: '<rect x="14" y="14" width="92" height="116" rx="12"/><rect class="pli" x="20" y="20" width="80" height="104" rx="8"/>',
  blister: '<path d="M18 6h84v128H18z"/><path class="trou" d="M50 14h20v6H50z"/><path class="fond" d="M28 76h64v48H28z"/><path class="pli" d="M49 76v48M71 76v48"/>',
  deck: '<path class="fond" d="M26 20 36 10h64l-8 10z"/><path class="fond" d="m92 20 8-10v106l-8 12z"/><path d="M26 20h66v108H26z"/><path class="pli" d="M26 100h66"/>',
  case: '<path class="fond" d="M8 40 24 20h88l-14 20z"/><path class="fond" d="m98 40 14-20v78l-14 22z"/><path d="M8 40h90v80H8z"/><path class="pli" d="M46 40v80M60 40v80"/>',
};

/** Image qui passe à l'adresse suivante quand l'une manque. */
function imageOu([adresse, ...suite], attributs, sinon) {
  return h('img', { src: adresse, alt: '', loading: 'lazy', decoding: 'async', ...attributs, onerror: (e) => { if (suite.length) e.target.src = suite.shift(); else sinon(e.target); } });
}

const logoArticle = (serie) => serie.logo && h('img', { class: 'logo-article', src: serie.logo, alt: '', loading: 'lazy', decoding: 'async', onerror: (e) => { const i = e.target; if (i.src.endsWith('.webp')) i.src = serie.logo.replace(/webp$/, 'png'); else i.remove(); } });

/** Display, coffret ou blister sans photo française : dessiné avec les boosters français de la série. */
function articleCompose(a, serie) {
  const [face] = a.boosters;
  const combien = { display: 4, demi: 3, blister: 3 }[a.shape] ?? 0;
  const rangee = Array.from({ length: combien }, (_, i) => a.boosters[i % a.boosters.length]);
  if (a.shape === 'etui') return h('span', { class: 'compose etui' }, h('span', { class: 'devant' }, imageOu(face, { class: 'motif' }, (i) => i.remove())));
  return h('span', { class: `compose ${a.shape}` },
    a.shape === 'demi' && h('span', { class: 'fronton' }, imageOu(face, { class: 'motif' }, (i) => i.remove())),
    h('span', { class: 'rangee-boosters' }, rangee.map((b) => imageOu(b, {}, (i) => i.remove()))),
    h('span', { class: serie.id === 'base1' ? 'devant nu' : 'devant' }, imageOu(face, { class: 'motif' }, (i) => i.remove()), serie.id !== 'base1' && logoArticle(serie)));
}

/** Photo de l'article, ou emballage dessiné. */
function imageArticle(a, serie, taille) {
  const boite = h('span', { class: 'visuel article' });
  const dessiner = () => {
    const el = h('span', { class: 'emballage' });
    el.innerHTML = `<svg viewBox="0 0 120 140" aria-hidden="true">${EMBALLAGES[a.kind] ?? EMBALLAGES.coffret}</svg>`;
    if (serie.logo) el.append(logoArticle(serie));
    boite.replaceChildren(el);
  };
  if (a.boosters?.length) boite.append(articleCompose(a, serie));
  else if (!a.photo.length) dessiner();
  else {
    const img = imageOu(taille === 'zoom' ? a.large : a.photo, {}, dessiner);
    if (a.outline) detourer(img, a.outline);
    boite.append(img);
  }
  return boite;
}

/** Découpe la photo suivant le contour de l'objet, et l'agrandit de `zoom`. Plusieurs morceaux : reliés par des allers-retours, invisibles. */
function detourer(img, [ratio, trace, zoom]) {
  const morceaux = trace.split(';').map((m) => m.split(',').map((p) => p.replace(' ', '% ') + '%'));
  const [depart] = morceaux[0];
  img.classList.add('detouree');
  img.style.setProperty('--ratio', ratio);
  if (zoom) img.style.transform = `scale(${zoom})`; // l'objet n'occupe qu'une partie de la photo
  img.style.clipPath = `polygon(evenodd, ${morceaux.map((m, i) => [...m, m[0], ...(i ? [depart] : [])].join(', ')).join(', ')})`;
}

const nomSerieBooster = (s) => `${s.count ? `${s.count} ` : ''}${s.name}`;

/** « 4 boosters, 2 cartes promo » */
const resumeContenu = (c) => c && [c.boosters && pluriel(c.boosters, 'booster'), c.cards.length > 0 && (c.choice ?? c.cards.length) + ((c.choice ?? c.cards.length) > 1 ? ' cartes promo' : ' carte promo')].filter(Boolean).join(', ');

/** Boosters et cartes promo de l'article ; une carte promo s'agrandit comme partout ailleurs. `ami` : pour la page partagée, où rien ne se clique. */
function contenuArticle(a, serie, ami) {
  const c = a.content;
  if (!c || !(c.boosters || c.cards.length)) return null;
  const carte = (x) => h('li', {}, x.id && ami
    ? h('span', { class: 'carte rangee possedee' }, x.image ? h('span', { class: 'visuel' }, h('img', { src: `/api/cartes/${encodeURIComponent(x.id)}/image`, alt: '', loading: 'lazy', 'data-grand': 240 })) : visuel(x))
    : x.id ? h('button', { type: 'button', class: 'carte rangee possedee', 'aria-label': `Agrandir ${x.name}`, onclick: (e) => { e.stopPropagation(); agrandir(x, () => agrandirArticle(a, serie)); } }, visuel(x))
    : h('span', { class: 'carte rangee' }, h('span', { class: 'visuel' }, h('span', { class: 'vignette' }, h('span', {}, x.name)))),
  h('span', { class: 'petit' }, x.name), x.id && (!ami || ami.prix) && h('span', { class: 'petit discret' }, x.reprint ? 'Réimpression' : prixCarte(x.price)));
  return h('section', { class: 'contenu' }, h('h3', {}, 'Contenu'),
    c.boosters && h('p', {}, h('strong', {}, pluriel(c.boosters, 'booster')), c.units ? ` en tout, soit ${c.units} × ${c.boosters / c.units}` : '',
      c.sets.length > 0 && h('span', { class: 'petit discret' }, `${c.sets.length > 1 && !c.sets[0].count ? 'Parmi ' : ''}${c.sets.map(nomSerieBooster).join(', ')}`)),
    c.cards.length > 0 && h('p', {}, h('strong', {}, c.choice ? `${pluriel(c.choice, 'carte')} promo parmi ${c.cards.length}` : `${pluriel(c.cards.length, 'carte')} promo`)),
    c.cards.length > 0 && h('ul', { class: 'cartes-promo' }, c.cards.map(carte)),
    c.jumbo.length > 0 && h('p', { class: 'petit' }, `Avec ${c.jumbo.length > 1 ? 'les cartes géantes' : 'la carte géante'} ${c.jumbo.join(', ')}.`),
    c.american && h('p', { class: 'petit discret' }, 'D’après la version américaine : la version française peut avoir un booster de plus ou de moins.'));
}

// Ce que vaut le prix d'un article : français, ou cote de Cardmarket où l'anglais domine.
const SANS_PRIX = {
  aucune: ['Pas d’offre française', 'Personne ne le vend en français sur Cardmarket en ce moment.'],
  isolee: ['Pas de prix fiable', 'La seule offre française est très loin des prix habituels.'],
  anglais: ['Pas de prix français', 'Cardmarket n’a qu’une cote où les ventes anglaises dominent. Pour une série aussi ancienne, elle ne vaut rien en français.'],
  rare: ['Pas de prix fiable', 'Trop peu de ventes, ou des prix trop différents.'],
};
const prixArticle = (a) => (a.price ? `${a.price.french ? '' : '≈ '}${euros(a.price.amount)}` : SANS_PRIX[a.why][0]);
const origineArticle = (a, date) => (!a.price ? SANS_PRIX[a.why][1]
  : a.price.french ? `Offre française la moins chère sur Cardmarket, le ${jour(a.price.date)}.`
    : `Cote Cardmarket du ${jour(date)}, toutes langues : l’anglais y pèse beaucoup. Le prix français peut être différent.`);

/** Un article a deux comptes : ceux que j'ai encore scellés, et ceux que j'ai ouverts. */
const SCELLES = { champ: 'owned', chemin: 'exemplaires', ou: 'dans ma collection', retire: 'dans ta collection' };
const OUVERTS = { champ: 'opened', chemin: 'ouverts', ou: 'dans mon opening', retire: 'dans ton opening' };
const PAGES_ARTICLES = /^#\/(scelle\/|collection-scelles|ouvrir\/|ouverts|profil)/; // celles où un changement se voit

/** Compteur d'un article scellé : le même dans le catalogue, dans ma collection et sur l'article agrandi. */
const compteurArticle = (a, { compte = SCELLES, montrer = () => {}, apres = () => {} } = {}) => compteur({
  n: a[compte.champ],
  nom: a.name,
  montrer(n) { a[compte.champ] = n; montrer(n); },
  async enregistrer(n) {
    const chemin = `/api/scelles/${a.ids[0]}/${compte.chemin}`;
    const { before } = await api('PATCH', chemin, { qty: n });
    if (!n && before) annoncer(`« ${a.name} » n’est plus ${compte.retire}.`, { nom: 'Annuler', faire: essayer(async () => { await api('PATCH', chemin, before); if (PAGES_ARTICLES.test(location.hash)) afficher(true); }) });
    await apres(n);
  },
});

/** Ce qui est écrit sous un article : son nom, son prix et ce qu'il contient. */
const legendeArticle = (a, prix = true) => h('div', { class: 'legende d-article' }, h('span', { class: 'nom' }, a.name),
  prix && h('span', { class: `nombre${a.price ? '' : ' sans-prix'}`, title: a.price && (a.price.french ? 'Prix français' : 'Cote toutes langues') }, a.price ? prixArticle(a) : 'Pas de prix'),
  prix && evolutionCourte(a.evolution), a.content && h('span', { class: 'suite' }, resumeContenu(a.content)));

/** Un article dans sa pochette, avec les mêmes gestes que les cartes. `mienne` : on est dans ma collection. `compte` : scellés ou ouverts. */
function pochetteArticle(a, serie, { mienne = false, apres, compte: sorte = SCELLES } = {}) {
  const badge = h('span', { class: 'badge', 'aria-hidden': 'true' });
  const bouton = h('button', { class: `carte${mienne ? ' rangee' : ''}`, type: 'button', onclick: () => agrandirArticle(a, serie) }, imageArticle(a, serie), badge);
  const compte = compteurArticle(a, { compte: sorte, apres, montrer(n) {
    bouton.classList.toggle('possedee', mienne || n > 0);
    bouton.setAttribute('aria-label', `Agrandir ${a.name}, ${n ? pluriel(n, 'exemplaire') : 'pas'} ${sorte.ou}`);
    badge.textContent = n > 1 ? n : '✓';
    badge.hidden = mienne && n < 2;
  } });
  const ajouter = h('button', { class: 'bouton ajouter', type: 'button', 'aria-label': `Ajouter ${a.name} ${sorte === OUVERTS ? 'à mon opening' : 'à ma collection'}`, onclick: () => { compte.vouloir(1); compte.el.lastChild.focus(); } }, 'Ajouter');
  return h('li', { class: 'pochette' }, gestes(h('div', { class: 'boite' }, bouton, croix(a.name, () => compte.vouloir(0)), h('div', { class: 'barre' }, ajouter, compte.el, !mienne && sorte === SCELLES && boutonPanier(`scelle:${a.ids[0]}`, a.name, () => ({ product: a.ids[0] }), true))), compte), legendeArticle(a));
}

/** Sur l'article agrandi : combien j'en ai. La page derrière se met à jour à la fermeture. */
function mesArticles(a) {
  const etiquette = h('p', { class: 'petit discret' });
  const ajouter = h('button', { class: 'bouton fort', type: 'button', onclick: () => compte.vouloir(1) }, 'Ajouter à ma collection');
  const ligne = h('div');
  const compte = compteurArticle(a, { apres: () => { zoomModifie = 'article'; }, montrer(n) {
    ajouter.hidden = n > 0;
    ligne.hidden = !n;
    etiquette.textContent = !n ? 'Tu n’en as pas de scellé.' : a.price && n > 1 ? `${n} × ${euros(a.price.amount)}, soit ${euros(n * a.price.amount)}` : 'Dans ta collection.';
  } });
  const dejaOuverts = h('p', { class: 'petit discret' });
  const ouverts = compteurArticle(a, { compte: OUVERTS, apres: () => { zoomModifie = 'article'; }, montrer(n) { dejaOuverts.textContent = n ? `Tu en as ouvert ${n}.` : 'Tu n’en as pas encore ouvert.'; } });
  const ouvrirUn = h('button', { class: 'bouton', type: 'button', title: 'Un scellé de moins, un ouvert de plus', onclick: essayer(async () => {
    const r = await api('POST', `/api/scelles/${a.ids[0]}/ouvrir`);
    compte.forcer(r.owned);
    ouverts.forcer(r.opened);
    zoomModifie = 'article';
    annoncer(`« ${a.name} » passe dans ton opening.`);
  }) }, 'J’en ai ouvert un');
  ligne.className = 'outils';
  ligne.append(compte.el, ouvrirUn);
  return h('section', { class: 'mes-exemplaires' }, h('div', {}, h('h3', {}, 'Ma collection'), etiquette, h('div', { class: 'outils' }, ajouter, ligne)),
    h('div', {}, h('h3', {}, 'Opening'), dejaOuverts, ouverts.el));
}

/** Montre l'article en grand, avec son contenu, son prix et où l'acheter. */
function agrandirArticle(a, serie) {
  const infos = h('div', { class: 'infos', tabindex: 0, role: 'region', 'aria-label': 'Informations de l’article' },
    h('h2', {}, a.name), h('p', { class: 'discret' }, [serie.name, serie.serie !== serie.name && serie.serie].filter(Boolean).join(', ')),
    mesArticles(a),
    contenuArticle(a, serie),
    a.sites.length > 0 && h('section', { class: 'achat' }, h('h3', {}, 'Acheter cet article'), h('div', { class: 'offres' }, boutonPanier(`scelle:${a.ids[0]}`, a.name, () => ({ product: a.ids[0] })), boutonsSites(a.sites),
      h('p', { class: 'petit discret' }, 'Vérifie la langue et l’état du scellé dans l’annonce avant d’acheter.'),
      a.foreign && h('p', { class: 'petit discret' }, 'Pas de photo française trouvée : celle-ci montre l’édition anglaise.'),
      a.boosters && h('p', { class: 'petit discret' }, 'Pas de photo française trouvée : illustration faite avec les boosters français de la série.'))));
  zoom.replaceChildren(h('div', { class: 'apercu' }, h('div', { class: 'recto' },
    h('button', { type: 'button', class: 'agrandie', 'aria-label': `${a.name}, ${serie.name}. Fermer` }, imageArticle(a, serie, 'zoom')),
    h('div', { class: 'etiquette nombre' }, h('strong', {}, prixArticle(a)), a.evolution && h('span', {}, tendance(a.evolution), ` sur ${PERIODES[serie.jours ?? 30]}${a.price.french ? ', toutes langues' : ''}`),
      h('span', { class: 'petit discret' }, origineArticle(a, serie.priceDate)))), infos));
  zoom.showModal();
}

async function pageScelles(_, __, ouverts = false) {
  const [{ ready, series }, mien] = await Promise.all([api('GET', '/api/scelles'), ouverts && api('GET', '/api/ouverts')]);
  const boosters = new Map(mien ? mien.totals.bySet.map((x) => [x.id, x.boosters]) : []);
  if (!series.length) return [h('h1', {}, 'Items scellés'), h('div', { class: 'vide' }, h('p', {}, ready || !etat?.marketJob ? 'La liste des articles scellés n’est pas encore là. Elle se télécharge à l’ouverture de ColleMon, avec une connexion à Internet.' : 'La liste des articles scellés se télécharge. Reviens dans un instant.'))];
  const sections = series.map((e) => h('section', { class: 'ere' }, h('div', { class: 'titre-ere' }, h('h2', {}, e.name), h('span', { class: 'petit discret nombre' }, pluriel(e.sets.reduce((n, s) => n + s.items, 0), 'article'))),
      [...Map.groupBy(e.sets, (s) => s.kind)].map(([rubrique, sets]) => [rubrique && h('h3', { class: 'rubrique' }, rubrique), h('div', { class: 'intercalaires' }, sets.map((s) => h('a', { class: 'intercalaire', href: `#/${ouverts ? 'ouvrir' : 'scelle'}/${encodeURIComponent(s.id)}`, 'data-nom': `${s.name} ${e.name}` },
        h('h3', {}, logo(s)),
        h('div', { class: 'compte nombre' }, h('span', {}, jour(s.date, { month: 'long', year: 'numeric' })), boosters.has(s.id) ? h('strong', {}, boostersOuverts(boosters.get(s.id))) : h('span', {}, pluriel(s.items, 'article'))))))])));
  return [ouverts ? h('div', { class: 'entete' }, h('div', {}, h('a', { href: '#/ouverts', class: 'petit' }, 'Retour à mon opening'), h('h1', {}, 'Qu’as-tu ouvert ?'), h('p', { class: 'discret' }, 'Choisis la série de l’item.'))) : h('h1', { class: 'lecteur' }, 'Items scellés'), outilsSeries(sections), sections];
}

const TRIS_SCELLE = {
  type: ['Type d’article', () => 0],
  cher: ['Prix le plus élevé', (a, b) => (b.price?.amount ?? -1) - (a.price?.amount ?? -1)],
  moinsCher: ['Prix le plus bas', (a, b) => (a.price?.amount ?? Infinity) - (b.price?.amount ?? Infinity) || 0],
};
let triScelle = 'type';

/** Le haut d'une série : son logo, puis sa date et où j'en suis. */
const enteteSerie = (s, retour, ...suite) => h('div', { class: 'entete de-serie' }, h('div', {}, retour, h('h1', { class: 'titre-serie' }, logo(s))),
  h('div', { class: 'avancee' }, suite, h('p', { class: 'petit discret' }, [s.serie, s.date && `sortie le ${jour(s.date)}`].filter(Boolean).join(', '))));

const pageOuvrir = (id) => (id ? pageScelle(id, () => {}, true) : pageScelles('', null, true));

async function pageScelle(id, relier, ouverts = false) {
  const sorte = ouverts ? OUVERTS : SCELLES;
  const s = await api('GET', `/api/scelles/${encodeURIComponent(id)}`);
  if (s.cards) relier({ series: `#/serie/${encodeURIComponent(s.id)}` });
  let genre = '';
  const groupes = s.groups.map(([cle, nom]) => ({ cle, nom, items: s.items.filter((a) => a.group === cle) })).filter((g) => g.items.length);
  const compte = h('p', { class: 'nombre' });
  const compter = () => { const n = s.items.filter((a) => a[sorte.champ]).length; compte.textContent = ouverts ? `${pluriel(s.items.reduce((t, a) => t + a.opened, 0), 'item')} ouvert${s.items.reduce((t, a) => t + a.opened, 0) > 1 ? 's' : ''} dans cette série` : `${pluriel(s.items.length, 'article')}${n ? `, dont ${n} dans ma collection` : ''}`; };
  compter();
  const article = (a) => pochetteArticle(a, s, { apres: compter, compte: sorte });
  const zone = h('div', { class: 'articles' });
  const remplir = () => {
    const visibles = groupes.filter((g) => !genre || g.cle === genre);
    const grille = (items) => h('ul', { class: 'pochettes' }, items.map(article));
    zone.replaceChildren(...(ouverts || triScelle === 'type'
      ? visibles.map((g) => h('section', {}, h('div', { class: 'titre-ere' }, h('h2', {}, g.nom), h('span', { class: 'petit discret nombre' }, pluriel(g.items.length, 'article'))), grille(g.items)))
      : [grille(visibles.flatMap((g) => g.items).sort(TRIS_SCELLE[triScelle][1]))]));
  };
  remplir();
  return [enteteSerie(s, ouverts ? h('a', { href: '#/ouvrir', class: 'petit' }, 'Choisir une autre série') : h('a', { href: '#/scelles', class: 'petit' }, 'Tous les items scellés'), compte),
  h('div', { class: 'barre-outils' },
    h('select', { 'aria-label': 'Type d’article', onchange: (e) => { genre = e.target.value; remplir(); } }, h('option', { value: '' }, 'Tous les articles'), groupes.map((g) => h('option', { value: g.cle }, g.nom))),
    h('div', { class: 'fin' }, ouverts && h('a', { class: 'bouton fort', href: '#/ouverts' }, 'Voir mes items ouverts'), !ouverts && trierPar(TRIS_SCELLE, triScelle, (t) => { triScelle = t; remplir(); }), menuReglages('Affichage', () => [reglageTaille()]).el)),
  ouverts ? astuce('ouvrir', 'Passe la souris sur un item et clique sur « Ajouter » pour dire que tu l’as ouvert. Clic droit : un de plus. Clic molette : un de moins.') : astuce('scelles', 'Clique sur un article pour l’agrandir. Clic droit : l’ajouter à ta collection. Clic molette : en retirer un. ', etat.french.hasKey
    ? '« ≈ » devant un prix : cote où l’anglais pèse beaucoup, en attendant le prix français.'
    : [s.items.some((a) => a.price) ? '« ≈ » devant un prix : cote toutes langues, où l’anglais pèse beaucoup. ' : 'Pas de prix pour cette série : les cotes connues sont surtout anglaises. ', h('a', { href: '#/reglages/scelle' }, 'Ajoute les prix français dans les Réglages'), '.']),
  zone];
}

// --- Mes items scellés -------------------------------------------------------

const memoScelle = { groupe: 'serie', tri: 'ajout', texte: '' };
const TRIS_MES_ARTICLES = {
  ajout: ['Ajout récent', (a, b) => b.addedAt.localeCompare(a.addedAt)],
  valeur: TRIS_SCELLE.cher,
  hausse: ['Plus forte hausse', (a, b) => (b.evolution?.pct ?? -Infinity) - (a.evolution?.pct ?? -Infinity) || 0],
  baisse: ['Plus forte baisse', (a, b) => (a.evolution?.pct ?? Infinity) - (b.evolution?.pct ?? Infinity) || 0],
  nom: ['Nom', (a, b) => a.name.localeCompare(b.name, 'fr')],
};

/** L'ordre et le titre des groupes de mes articles : par série ou par type. */
const rangementsScelles = (groups) => {
  const rang = new Map(groups.map(([id], i) => [id, i]));
  return {
    serie: { cle: (a) => a.set.id, ordre: (a, b) => (b.set.date ?? '').localeCompare(a.set.date ?? '') || a.set.name.localeCompare(b.set.name, 'fr'), nom: (a) => (a.set.cards ? a.set.name : [a.set.name, a.set.serie].filter(Boolean).join(', ')) },
    type: { cle: (a) => a.group, ordre: (a, b) => rang.get(a.group) - rang.get(b.group), nom: (a) => groups[rang.get(a.group)][1] },
  };
};
/** Les précisions d'un total, repliées : on ne les ouvre que si on se pose la question. */
const aPropos = (...phrases) => { const l = phrases.filter(Boolean); return l.length > 0 && h('details', { class: 'a-propos petit' }, h('summary', {}, 'À propos de ce total'), l.map((x) => h('p', { class: 'discret' }, x))); };
/** Remplace un bilan sans refermer ses précisions. */
function redireBilan(el, contenu) {
  const ouvert = el.querySelector('.a-propos')?.open;
  el.replaceChildren(...contenu);
  if (ouvert) el.querySelector('.a-propos')?.setAttribute('open', '');
}
const lignesBilanScelles = (t, priceDate, prix = true, pourAmi = false) => [
  prix && h('div', { class: 'bilan nombre' }, h('strong', {}, euros(t.value)), t.pct !== null && h('span', {}, tendance({ pct: t.pct }), ' sur 1 mois')),
  h('p', { class: 'discret' }, `${pluriel(t.items, 'article')} différent${t.items > 1 ? 's' : ''}, ${pluriel(t.copies, 'exemplaire')}`),
  prix && aPropos(
    t.pct !== null && `L’évolution est calculée sur ${pluriel(t.compared, 'exemplaire')}.`,
    t.priced < t.copies && `${t.priced} sur ${pluriel(t.copies, 'exemplaire')} ${t.priced > 1 ? 'ont' : 'a'} un prix.`,
    t.mixed > 0 && [`« ≈ » : cote Cardmarket du ${jour(priceDate)}, toutes langues. `, !pourAmi && !MOBILE && !etat.french.hasKey && h('a', { href: '#/reglages/scelle' }, 'Ajouter les prix français')]),
].filter(Boolean);
const chercheArticle = (a) => `${a.name} ${a.set.name} ${a.set.serie ?? ''}`;

async function pageCollectionScelles() {
  let { rows, totals: t, groups, priceDate } = await api('GET', '/api/collection-scelles');
  const ajouter = (classe = 'bouton fort') => h('a', { class: classe, href: '#/scelles' }, 'Ajouter des items');
  if (!rows.length) {
    return [h('h1', {}, 'Mes items scellés'), h('div', { class: 'vide' }, h('p', {}, 'Tu n’as pas encore d’item scellé. Ouvre une série, puis choisis « Ajouter » sur un article : il apparaîtra ici avec son prix.'), h('div', { class: 'outils' }, ajouter()))];
  }
  const RANGEMENTS = rangementsScelles(groups);
  const TITRES = {
    serie: (a) => [h('span', { class: 'embleme' }, a.set.logo && h('img', { src: a.set.logo, alt: '', loading: 'lazy', decoding: 'async', onerror: (e) => e.target.parentNode.remove() })), h('a', { href: `#/scelle/${encodeURIComponent(a.set.id)}` }, RANGEMENTS.serie.nom(a))],
    type: RANGEMENTS.type.nom,
  };
  const bilan = h('div');
  const zone = h('div');
  const dessinerBilan = () => redireBilan(bilan, lignesBilanScelles(t, priceDate));
  const sousTotaux = [];
  const apres = async (n) => {
    ({ rows, totals: t } = n ? { rows, totals: (await api('GET', '/api/collection-scelles')).totals } : await api('GET', '/api/collection-scelles'));
    if (!rows.length) return void afficher();
    dessinerBilan();
    if (n) for (const f of sousTotaux) f(); else dessiner();
  };
  const resume = (articles) => {
    const el = h('span', { class: 'petit discret nombre' });
    const calculer = () => { const valeur = articles.reduce((s, a) => s + (a.price?.amount ?? 0) * a.owned, 0); el.textContent = `${pluriel(articles.reduce((s, a) => s + a.owned, 0), 'item')}${valeur ? `, ${euros(valeur)}` : ''}`; };
    sousTotaux.push(calculer);
    calculer();
    return el;
  };
  function dessiner() {
    sousTotaux.length = 0;
    const liste = rows.filter((a) => sansAccent(chercheArticle(a)).includes(sansAccent(memoScelle.texte))).sort(TRIS_MES_ARTICLES[memoScelle.tri][1]);
    if (!liste.length) return zone.replaceChildren(h('p', { class: 'vide' }, 'Aucun item de ta collection ne correspond à ce filtre.'));
    const par = RANGEMENTS[memoScelle.groupe];
    const grille = (l) => h('ul', { class: 'pochettes' }, l.map((a) => pochetteArticle(a, { ...a.set, priceDate }, { mienne: true, apres })));
    zone.replaceChildren(...(par ? [...Map.groupBy(liste, par.cle).values()].sort((a, b) => par.ordre(a[0], b[0])).map((l) => h('section', { class: 'rangee-groupe' }, h('div', { class: 'titre-ere' }, h('h2', {}, TITRES[memoScelle.groupe](l[0])), resume(l)), grille(l))) : [grille(liste)]));
  }
  dessiner();
  dessinerBilan();
  return [h('div', { class: 'entete' }, h('div', {}, h('h1', { class: 'lecteur' }, 'Mes items scellés'), bilan), h('div', { class: 'outils' }, h('a', { href: '#/statistiques/mes-scelles' }, 'Hausses et baisses'),
    boutonPartager(async () => { const { rows: cartes, totals, binders } = await api('GET', '/api/collection'); return { rows: cartes, totals, binders, scelles: t.copies, surScelles: true }; }, 'Ma collection'), ajouter())),
    h('div', { class: 'barre-outils' }, chercher('Chercher dans mes items', memoScelle.texte, (v) => { memoScelle.texte = v; dessiner(); }),
      h('div', { class: 'fin' }, trierPar(TRIS_MES_ARTICLES, memoScelle.tri, (v) => { memoScelle.tri = v; dessiner(); }),
        menuReglages('Affichage', () => [reglage('Ranger par', choix([['serie', 'Série'], ['type', 'Type'], ['aucun', 'Sans groupe']], memoScelle.groupe, (v) => { memoScelle.groupe = v; dessiner(); })), reglageTaille()]).el)),
    zone];
}

// --- Mes items ouverts -------------------------------------------------------

const memoOuvert = { groupe: 'serie', tri: 'ajout', texte: '' };
const TRIS_OUVERTS = {
  ajout: TRIS_MES_ARTICLES.ajout,
  nombre: ['Les plus ouverts', (a, b) => b.opened - a.opened],
  cher: TRIS_SCELLE.cher,
  nom: TRIS_MES_ARTICLES.nom,
};

async function pageOuverts() {
  let { rows, totals: t, groups, priceDate } = await api('GET', '/api/ouverts');
  const ajouter = () => h('a', { class: 'bouton fort', href: '#/ouvrir' }, 'Ajouter des items ouverts');
  if (!rows.length) return [h('h1', { class: 'lecteur' }, 'Opening'), h('div', { class: 'vide' }, h('p', {}, 'Note ici tous les items Pokémon que tu as ouverts : boosters, coffrets, displays… Choisis la série, puis l’item. Ton profil s’en sert pour ton récapitulatif.'), ajouter())];
  const RANGEMENTS = rangementsScelles(groups);
  const TITRES = {
    serie: (a) => [h('span', { class: 'embleme' }, a.set.logo && h('img', { src: a.set.logo, alt: '', loading: 'lazy', decoding: 'async', onerror: (e) => e.target.parentNode.remove() })), h('a', { href: `#/ouvrir/${encodeURIComponent(a.set.id)}` }, RANGEMENTS.serie.nom(a))],
    type: RANGEMENTS.type.nom,
  };
  const bilan = h('div');
  const zone = h('div');
  const nombre = (l) => l.reduce((n, a) => n + a.opened, 0);
  const deSerie = (id) => t.bySet.find((x) => x.id === id)?.boosters ?? 0;
  // Séries dont je n'ai ouvert des boosters que dans les coffrets d'une autre : elles n'ont pas de rangée à elles.
  const ailleurs = () => t.bySet.filter((x) => !rows.some((a) => a.set.id === x.id));
  const dessinerBilan = () => redireBilan(bilan, [
    h('div', { class: 'bilan nombre' }, h('strong', {}, ouvertsEnTout(t.copies))),
    h('p', { class: 'discret' }, `${pluriel(t.items, 'article')} différent${t.items > 1 ? 's' : ''}${t.boosters ? `, ${pluriel(t.boosters, 'booster')} en tout` : ''}`),
    t.value > 0 && aPropos(`S’ils étaient restés scellés, ils vaudraient environ ${euros(t.value)} aujourd’hui.`, 'Les boosters sont comptés d’après le contenu connu de chaque item. Ceux d’un coffret comptent pour leur vraie série.',
      ailleurs().length > 0 && `Sortis des coffrets d’une autre série : ${ailleurs().map((x) => `${x.name}, ${pluriel(x.boosters, 'booster')}`).join(' ; ')}.`)].filter(Boolean));
  const sousTotaux = [];
  const apres = async (n) => {
    const r = await api('GET', '/api/ouverts');
    t = r.totals;
    if (!n) rows = r.rows;
    if (!rows.length) return void afficher();
    dessinerBilan();
    if (n) for (const f of sousTotaux) f(); else dessiner();
  };
  const resume = (articles) => {
    const el = h('span', { class: 'bilan-serie nombre' });
    const calculer = () => {
      const { set } = articles[0];
      const n = memoOuvert.groupe !== 'serie' ? 0 : set.cards ? deSerie(set.id) : articles.reduce((s, a) => s + (a.group === 'booster' ? 1 : a.content?.boosters ?? 0) * a.opened, 0);
      const valeur = articles.reduce((s, a) => s + (a.price?.amount ?? 0) * a.opened, 0);
      el.replaceChildren(...[n > 0 && h('strong', {}, boostersOuverts(n)), h('span', { class: 'petit discret' }, `${pluriel(nombre(articles), 'item')}${valeur ? `, ${euros(valeur)}` : ''}`)].filter(Boolean));
    };
    sousTotaux.push(calculer);
    calculer();
    return el;
  };
  function dessiner() {
    sousTotaux.length = 0;
    const liste = rows.filter((a) => sansAccent(chercheArticle(a)).includes(sansAccent(memoOuvert.texte))).sort(TRIS_OUVERTS[memoOuvert.tri][1]);
    if (!liste.length) return zone.replaceChildren(h('p', { class: 'vide' }, 'Aucun item ouvert ne correspond à ce filtre.'));
    const par = RANGEMENTS[memoOuvert.groupe];
    const grille = (l) => h('ul', { class: 'pochettes' }, l.map((a) => pochetteArticle(a, { ...a.set, priceDate }, { mienne: true, apres, compte: OUVERTS })));
    zone.replaceChildren(...(par ? [...Map.groupBy(liste, par.cle).values()].sort((a, b) => par.ordre(a[0], b[0])).map((l) => h('section', { class: 'rangee-groupe' }, h('div', { class: 'titre-ere' }, h('h2', {}, TITRES[memoOuvert.groupe](l[0])), resume(l)), grille(l))) : [grille(liste)]));
  }
  dessiner();
  dessinerBilan();
  return [h('div', { class: 'entete' }, h('div', {}, h('h1', { class: 'lecteur' }, 'Opening'), bilan), h('div', { class: 'outils' }, h('a', { href: '#/profil' }, 'Mon récapitulatif'), ajouter())),
    h('div', { class: 'barre-outils' }, chercher('Chercher dans mon opening', memoOuvert.texte, (v) => { memoOuvert.texte = v; dessiner(); }),
      h('div', { class: 'fin' }, trierPar(TRIS_OUVERTS, memoOuvert.tri, (v) => { memoOuvert.tri = v; dessiner(); }),
        menuReglages('Affichage', () => [reglage('Ranger par', choix([['serie', 'Série'], ['type', 'Type'], ['aucun', 'Sans groupe']], memoOuvert.groupe, (v) => { memoOuvert.groupe = v; dessiner(); })), reglageTaille()]).el)),
    zone];
}
const boostersOuverts = (n) => `${pluriel(n, 'booster')} ouvert${n > 1 ? 's' : ''}`;
const ouvertsEnTout = (n) => `${pluriel(n, 'item')} ouvert${n > 1 ? 's' : ''}`;

// --- Mon profil ----------------------------------------------------------------

/** Photo de profil ronde. `adresse` : image pas encore enregistrée. */
function avatar(p, classe = '', adresse = `/api/profil/photo?v=${p.image}`) {
  const el = h('span', { class: `avatar ${classe}`, style: `--avatar:${p.color}` });
  if (p.icon === 'image' && p.frame) {
    const img = h('img', { src: adresse, alt: '', draggable: 'false' });
    cadrer(img, p.frame);
    el.append(img);
  } else el.innerHTML = dessinAvatar(p.icon, p.color);
  return el;
}

/** La petite photo dans la barre du haut. */
let profilMontre = '';
function montrerProfil() {
  const cle = JSON.stringify(etat.profil);
  if (cle === profilMontre) return;
  profilMontre = cle;
  const place = $('#mon-avatar');
  place.hidden = false;
  place.replaceChildren(avatar(etat.profil));
}

const nomProfil = (p) => p.name || 'Mon profil';

/** Des cartes à choisir d'un clic : les miennes, et tout le catalogue si `catalogue`. `absentes` : seulement celles que je n'ai pas. `prise(c)` : déjà choisie, quand on peut en choisir plusieurs. */
async function grilleCartes({ titre, aide, catalogue = false, absentes = false, prise, clic, retour, fin = 'Retour' }) {
  const [{ rows }, reves] = await Promise.all([absentes ? { rows: [] } : api('GET', '/api/collection'), absentes ? api('GET', '/api/reves') : []]);
  const miennes = [...new Map(rows.filter((r) => r.image).sort((a, b) => (a.price?.amount ?? 0) - (b.price?.amount ?? 0)).map((r) => [r.cardId, r])).values()].reverse();
  if (!miennes.length && !catalogue) throw new Error('Ajoute d’abord des cartes à ta collection.');
  const bouton = (c) => {
    const el = h('button', { type: 'button', 'aria-pressed': prise ? prise(c) : null, onclick: essayer(async () => {
      el.disabled = true;
      try { await clic(c); if (prise) el.setAttribute('aria-pressed', prise(c)); } finally { el.disabled = false; }
    }) }, visuel({ ...c, graded: false, scan: null }), h('span', { class: 'nom' }, c.name), h('span', { class: 'petit discret' }, `${numero(c)}, ${c.setName}`));
    return el;
  };
  const envies = reves.map(bouton);
  const siens = miennes.map((c) => ({ c, el: bouton(c), mots: sansAccent(`${c.name} ${c.setName} ${numero(c)}`) }));
  const planche = h('div', { class: 'planche' });
  let essai = 0;
  const chercher = async () => {
    const moi = ++essai;
    const mots = sansAccent(filtre.value).split(' ').filter(Boolean);
    const vus = siens.filter((x) => mots.every((m) => x.mots.includes(m)));
    const titreDe = (texte) => h('h3', {}, texte);
    const debut = vus.length ? [catalogue && titreDe('Dans ma collection'), ...vus.map((x) => x.el)].filter(Boolean) : [];
    if (absentes && filtre.value.trim().length < 2) { planche.replaceChildren(...envies); return; }
    planche.replaceChildren(...debut);
    if (!catalogue || filtre.value.trim().length < 2) { if (!debut.length) planche.append(h('p', { class: 'discret' }, mots.length ? 'Aucune de tes cartes ne correspond.' : 'Écris le nom d’une carte pour la chercher dans le catalogue.')); return; }
    await new Promise((r) => { setTimeout(r, 250); });
    if (moi !== essai) return;
    const trouvees = (await api('GET', `/api/recherche?q=${encodeURIComponent(filtre.value.trim())}`)).filter((c) => c.image && !vus.some((x) => x.c.cardId === c.id));
    const ailleurs = absentes ? trouvees.filter((c) => !c.owned) : trouvees;
    if (moi !== essai) return;
    planche.append(...(ailleurs.length ? [!absentes && titreDe('Dans le catalogue'), ...ailleurs.map(bouton)].filter(Boolean) : debut.length ? [] : [h('p', { class: 'discret' }, trouvees.length ? 'Tu as déjà toutes les cartes trouvées.' : 'Aucune carte trouvée. Essaie avec le nom seul.')]));
  };
  const filtre = h('input', { type: 'text', placeholder: 'Nom, série…', 'aria-label': 'Chercher une carte', oninput: essayer(chercher) });
  classeur.className = 'remplir';
  classeur.replaceChildren(fermerClasseur(), h('div', { class: 'tete' }, h('h2', {}, titre), aide && h('p', { class: 'discret' }, aide), h('div', { class: 'outils' }, filtre, h('button', { type: 'button', class: 'bouton', onclick: retour }, fin))), planche);
  chercher();
  if (!classeur.open) classeur.showModal();
  filtre.focus();
}

/** Ce que je dis de moi. `lire()` donne les réponses. */
function champsGouts(dit, apropos, series, revenirIci) {
  const liste = (id, noms) => h('datalist', { id }, noms.map((n) => h('option', { value: n })));
  const champ = (nom, el, ...suite) => h('label', { class: 'champ' }, nom, el, ...suite);
  const texte = (cle, max, suggestions, exemple) => h('input', { type: 'text', maxlength: max, value: dit[cle] ?? '', list: suggestions, placeholder: exemple, autocomplete: 'off' });
  const option = (valeur, nom, choisi) => h('option', { value: valeur, selected: valeur === choisi }, nom);
  const el = {
    pokemon: texte('pokemon', 40, 'noms-pokemon', 'Dracaufeu'),
    starter: h('select', {}, option('', 'Aucun', dit.starter ?? ''), STARTERS.map(([region, noms]) => h('optgroup', { label: region }, noms.map((n) => option(n, n, dit.starter))))),
    type: h('select', {}, option('', 'Aucun', dit.type ?? ''), TYPES.map((t) => option(t, t, dit.type))),
    set: h('select', {}, option('', 'Aucune', dit.set ?? ''), series.map((g) => h('optgroup', { label: g.name }, g.sets.map((x) => option(x.id, x.name, dit.set))))),
    game: texte('game', 60, 'noms-jeux', 'Version Émeraude'),
    since: h('input', { type: 'number', min: 1996, max: new Date().getFullYear(), step: 1, value: dit.since ?? '', placeholder: '2016' }),
    memory: h('textarea', { rows: 3, maxlength: 240, placeholder: 'Mon premier booster, ouvert avec…' }, dit.memory ?? ''),
  };
  const cartes = { dream: apropos.dream ?? null, pull: apropos.pull ?? null };
  const choixCarte = (cle, nom, titre, aide) => {
    const zone = h('div', { class: 'champ-carte' });
    const montrer = () => {
      const c = cartes[cle];
      const ouvrirGrille = essayer(() => grilleCartes({ titre, aide, catalogue: true, absentes: cle === 'dream', retour: revenirIci, clic: (x) => { cartes[cle] = x; montrer(); revenirIci(); } }));
      zone.replaceChildren(...[c && h('span', { class: 'mini' }, visuel({ ...c, graded: false, scan: null })),
        h('div', {}, h('span', { class: 'nom-champ' }, nom), c && h('span', { class: 'petit discret' }, `${c.name}, ${c.setName}`),
          h('div', { class: 'outils' }, h('button', { type: 'button', class: 'bouton', onclick: ouvrirGrille }, c ? 'Changer' : 'Choisir une carte'), c && h('button', { type: 'button', class: 'lien petit', onclick: () => { cartes[cle] = null; montrer(); } }, 'Retirer')))].filter(Boolean));
    };
    montrer();
    return zone;
  };
  return {
    el: h('div', { class: 'gouts' }, champ('Mon Pokémon préféré', el.pokemon), champ('Mon starter de cœur', el.starter), champ('Mon type préféré', el.type), champ('Ma série préférée', el.set),
      champ('Mon jeu préféré', el.game), champ('Je collectionne depuis', el.since),
      choixCarte('dream', 'La carte de mes rêves', 'La carte de tes rêves', 'Celle que tu aimerais avoir un jour. Écris un nom pour chercher parmi toutes celles que tu n’as pas.'), choixCarte('pull', 'Mon plus beau tirage', 'Ton plus beau tirage', 'La plus belle carte que tu as sortie d’un booster.'),
      h('div', { class: 'large' }, champ('Mon meilleur souvenir Pokémon', el.memory)), liste('noms-pokemon', POKEMON), liste('noms-jeux', JEUX)),
    lire: () => ({ ...Object.fromEntries(['pokemon', 'starter', 'type', 'set', 'game', 'memory'].map((k) => [k, el[k].value])), since: el.since.value ? Number(el.since.value) : null, dream: cartes.dream?.id ?? null, pull: cartes.pull?.id ?? null }),
  };
}

/** Nom et photo de profil : un dessin, une image de mon PC ou l'une de mes cartes, à cadrer à la souris. À côté, mes goûts. */
const modifierProfil = essayer(async (depart, apropos, volet = 'photo') => {
  const series = await api('GET', '/api/series');
  let p = { ...depart };
  let photo = null; // image choisie, pas encore enregistrée
  let adresse;
  const nom = h('input', { type: 'text', maxlength: 30, value: p.name, placeholder: 'Ton nom ou ton pseudo', autocomplete: 'off' });
  const apercu = h('div', { class: 'apercu-avatar' });
  const zoomer = h('input', { type: 'range', min: 1, max: 5, step: 0.01, 'aria-label': 'Agrandir la photo', oninput: () => { p.frame = borner({ ...p.frame, z: Number(zoomer.value) }); recadrer(); } });
  const aide = h('div', { class: 'reglage-photo' }, h('label', {}, h('span', { class: 'petit discret' }, 'Taille'), zoomer), h('p', { class: 'petit discret' }, 'Fais glisser la photo pour la placer dans le rond.'));
  const recadrer = () => cadrer(apercu.querySelector('img'), p.frame);
  const dessins = h('div', { class: 'nuancier avatars', role: 'group', 'aria-label': 'Dessins proposés' });
  const montrer = () => {
    const image = p.icon === 'image';
    apercu.replaceChildren(avatar(p, 'grand', adresse));
    apercu.classList.toggle('mobile', image);
    aide.hidden = !image;
    if (image) zoomer.value = p.frame.z;
    dessins.replaceChildren(...AVATARS.map(([id, titre]) => h('button', { type: 'button', 'aria-pressed': p.icon === id, onclick: () => { p.icon = id; montrer(); } }, avatar({ icon: id, color: p.color }), titre)));
  };
  const prendre = async (blob, cadre) => {
    const { blob: reduite, r } = await fabriquerPhoto(blob);
    if (adresse) URL.revokeObjectURL(adresse);
    photo = reduite;
    adresse = URL.createObjectURL(reduite);
    p.icon = 'image';
    p.frame = borner({ x: 0.5, y: 0.5, z: 1, ...cadre, r });
    montrer();
  };
  let prise = null;
  apercu.addEventListener('pointerdown', (e) => { if (p.icon !== 'image') return; e.preventDefault(); prise = [e.clientX, e.clientY]; apercu.setPointerCapture(e.pointerId); });
  apercu.addEventListener('pointermove', (e) => {
    if (!prise) return;
    const cote = apercu.firstChild.clientWidth;
    p.frame = glisser(p.frame, (e.clientX - prise[0]) / cote, (e.clientY - prise[1]) / cote);
    prise = [e.clientX, e.clientY];
    recadrer();
  });
  for (const fin of ['pointerup', 'pointercancel']) apercu.addEventListener(fin, () => { prise = null; });
  apercu.addEventListener('wheel', (e) => {
    if (p.icon !== 'image') return;
    e.preventDefault();
    p.frame = borner({ ...p.frame, z: Math.min(5, Math.max(1, p.frame.z * (e.deltaY < 0 ? 1.08 : 1 / 1.08))) });
    zoomer.value = p.frame.z;
    recadrer();
  }, { passive: false });
  apercu.tabIndex = 0;
  apercu.setAttribute('role', 'group');
  apercu.setAttribute('aria-label', 'Photo de profil. Flèches du clavier pour la déplacer.');
  apercu.addEventListener('keydown', (e) => {
    const pas = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!pas || p.icon !== 'image') return;
    e.preventDefault();
    p.frame = glisser(p.frame, pas[0] * 0.03, pas[1] * 0.03);
    recadrer();
  });
  const fichier = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: essayer(async () => { const [f] = fichier.files; fichier.value = ''; if (f) await prendre(f); }) });
  const depuisCarte = essayer(() => grilleCartes({ titre: 'Choisis une de tes cartes', retour: () => editer(), clic: async (c) => {
    const rep = await fetch(`/api/cartes/${encodeURIComponent(c.id)}/image`).catch(() => null);
    if (!rep?.ok) throw new Error('L’image de cette carte n’a pas pu être chargée.');
    await prendre(await rep.blob(), { y: 0.31, z: 1.25 }); // l'illustration est dans le haut de la carte
    editer();
  } }));
  const gouts = champsGouts(p.about, apropos, series, () => editer());
  const enregistrer = essayer(async (e) => {
    e.preventDefault();
    const image = p.icon === 'image';
    if (image && photo) {
      const r = await fetch(`/api/profil/photo?${new URLSearchParams(p.frame)}`, { method: 'POST', headers: { 'Content-Type': photo.type }, body: photo }).catch(() => { throw new Error('L’application est arrêtée. Relance-la avec le raccourci « ColleMon ».'); });
      if (!r.ok) throw new Error((await r.json()).error);
    }
    await api('PATCH', '/api/profil', { name: nom.value, color: p.color, icon: p.icon, about: gouts.lire(), ...(image && { frame: p.frame }) });
    classeur.close();
    await suivre();
    await afficher(true);
  });
  const editer = () => {
    const photoEtNom = h('div', { class: 'partie' }, h('div', { class: 'photo-et-nom' }, apercu, h('div', {}, h('label', { class: 'champ' }, 'Nom', nom), aide,
      h('div', { class: 'outils' }, h('button', { type: 'button', class: 'bouton', onclick: () => fichier.click() }, 'Image de mon PC…'), h('button', { type: 'button', class: 'bouton', onclick: depuisCarte }, 'Une de mes cartes')))),
    h('h3', {}, 'Dessins'), dessins, h('h3', {}, 'Couleur'), nuancierCouleurs(p.color, (c) => { p.color = c; montrer(); }), fichier);
    const mesGouts = h('div', { class: 'partie' }, h('p', { class: 'petit discret' }, 'Réponds à ce que tu veux : le reste ne s’affiche pas.'), gouts.el);
    const voir = (v) => { volet = v; photoEtNom.hidden = v !== 'photo'; mesGouts.hidden = v !== 'gouts'; };
    voir(volet);
    classeur.className = 'regler profil';
    classeur.replaceChildren(fermerClasseur(), h('form', { onsubmit: enregistrer }, h('h2', {}, 'Modifier mon profil'), choix([['photo', 'Nom et photo'], ['gouts', 'Mes goûts']], volet, voir),
      photoEtNom, mesGouts, h('button', { class: 'bouton fort' }, 'Enregistrer')));
  };
  montrer();
  editer();
  if (!classeur.open) classeur.showModal();
});

/** Mes cartes préférées : un clic en ajoute une ou la retire. */
const choisirPreferees = essayer(async (preferees) => {
  const choisies = new Set(preferees.map((c) => c.id));
  await grilleCartes({ titre: 'Mes cartes préférées', aide: 'Clique sur tes préférées. Écris un nom pour chercher aussi dans tout le catalogue.', catalogue: true, prise: (c) => choisies.has(c.id), fin: 'Terminé', retour: () => classeur.close(),
    clic: async (c) => { const favorite = !choisies.has(c.id); await api('PATCH', `/api/cartes/${encodeURIComponent(c.id)}/preferee`, { favorite }); if (favorite) choisies.add(c.id); else choisies.delete(c.id); } });
  classeur.addEventListener('close', () => afficher(true), { once: true });
});

const MEMOIRE_INFOS = 'infos-du-jour';
const dateDuJour = () => new Date().toLocaleDateString('sv');
let infosProfil = 'jour'; // ou 'toutes'
let jourAffiche = null;
// Page laissée ouverte jusqu'au lendemain : les nouvelles infos arrivent quand on y revient.
for (const signal of ['focus', 'visibilitychange']) window.addEventListener(signal, () => { if (!document.hidden && location.hash === '#/profil' && jourAffiche && jourAffiche !== dateDuJour() && !document.querySelector('dialog[open]')) afficher(true); });

/** Les trois infos du jour, retenues sur ce PC pour ne pas revoir celles de la veille. */
function choisirInfos(vues) {
  let memoire = null;
  try { memoire = JSON.parse(localStorage.getItem(MEMOIRE_INFOS)); } catch { /* illisible : on repart de zéro */ }
  const infos = vues.filter((v) => !v.invitation);
  jourAffiche = dateDuJour();
  const tirage = infosDuJour(infos.map((v) => v.titre), memoire, jourAffiche);
  localStorage.setItem(MEMOIRE_INFOS, JSON.stringify(tirage));
  return tirage.jour.map((t) => infos.find((v) => v.titre === t));
}

/** Les infos du profil : trois par jour, ou toutes d'un coup. */
function infosDuProfil(vues) {
  const duJour = choisirInfos(vues);
  const zone = h('div');
  const montrer = () => zone.replaceChildren(infosProfil === 'jour' && duJour.length ? defile(duJour) : h('div', { class: 'toutes-infos' }, vues.toSorted((a, b) => Boolean(b.illustree) - Boolean(a.illustree)).map((v) => v.faire())));
  montrer();
  return h('div', { class: 'infos-profil' }, choix([['jour', 'Infos du jour'], ['toutes', 'Toutes les infos']], infosProfil, (v) => { infosProfil = v; montrer(); }), zone);
}

let rangDefile = 0; // gardé quand la page se redessine
let defileArrete = false;

/** Des informations montrées une par une. Chacune : { titre, faire() }. Le trait en cours se remplit, puis on passe à la suivante ; la souris posée dessus fait une pause. */
function defile(vues) {
  const scene = h('div', { class: 'scene-defile' });
  const pretes = new Map(); // la suivante est préparée d'avance : son image est déjà là
  const preparer = (i) => {
    if (!pretes.has(i)) { const el = vues[i].faire(); for (const img of el.querySelectorAll('img')) img.loading = 'eager'; pretes.set(i, el); }
    return pretes.get(i);
  };
  const traits = vues.map((v, i) => h('button', { type: 'button', 'aria-label': `${v.titre}, ${i + 1} sur ${vues.length}`, title: v.titre, onclick: () => aller(i) }, h('i', { onanimationend: () => aller(rangDefile + 1) })));
  const aller = (vers, sens = vers < rangDefile ? 'recule' : 'avance') => {
    rangDefile = (vers + vues.length) % vues.length;
    const el = preparer(rangDefile);
    el.classList.remove('avance', 'recule');
    if (sens) el.classList.add(sens);
    scene.replaceChildren(el);
    traits.forEach((t, i) => { t.classList.toggle('vu', i < rangDefile); t.toggleAttribute('aria-current', i === rangDefile); });
    if (vues.length > 1) preparer((rangDefile + 1) % vues.length);
  };
  const fleche = (nom, trait, pas) => h('button', { type: 'button', class: 'fleche', 'aria-label': nom, title: nom, onclick: () => aller(rangDefile + pas, pas < 0 ? 'recule' : 'avance') }, trace(trait));
  const pause = h('button', { type: 'button', class: 'pause', onclick: () => { defileArrete = !defileArrete; regler(); } });
  const el = h('section', { class: 'defile', 'aria-roledescription': 'défilé', 'aria-label': 'Mes infos Pokémon, une par une', onkeydown: (e) => {
    const pas = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (pas) { e.preventDefault(); aller(rangDefile + pas, pas < 0 ? 'recule' : 'avance'); }
  } }, fleche('Information précédente', 'm15 5-7 7 7 7', -1), scene, fleche('Information suivante', 'm9 5 7 7-7 7', 1), h('div', { class: 'traits' }, pause, traits));
  const regler = () => {
    const nom = defileArrete ? 'Reprendre le défilé' : 'Mettre en pause';
    el.classList.toggle('arrete', defileArrete);
    scene.setAttribute('aria-live', defileArrete ? 'polite' : 'off');
    pause.title = nom;
    pause.setAttribute('aria-label', nom);
    pause.replaceChildren(trace(defileArrete ? 'M8 5v14l11-7z' : 'M8 5v14M16 5v14'));
  };
  let doigt = null;
  scene.addEventListener('touchstart', (e) => { doigt = e.touches[0].clientX; }, { passive: true });
  scene.addEventListener('touchend', (e) => { const d = e.changedTouches[0].clientX - doigt; if (Math.abs(d) > 45) aller(rangDefile + (d < 0 ? 1 : -1), d < 0 ? 'avance' : 'recule'); }, { passive: true });
  regler();
  aller(Math.min(rangDefile, vues.length - 1), '');
  return el;
}
const trace = (d) => svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d }));

/** Mon profil : qui je suis, et ce que ma collection raconte. */
async function pageProfil() {
  const { profil: p, about: g, favorites, recap: r, priceDate } = await api('GET', '/api/profil');
  const o = r.opened;
  const chiffre = (nom, valeur) => h('div', {}, h('dt', {}, nom), h('dd', { class: 'nombre' }, valeur));
  const total = r.value + r.sealed.value;
  const carte = h('section', { class: 'carte-dresseur', style: `--avatar:${p.color}` },
    h('button', { type: 'button', class: 'photo-profil', 'aria-label': 'Modifier ma photo de profil', title: 'Modifier', onclick: () => modifierProfil(p, g) }, avatar(p, 'grand')),
    h('div', { class: 'identite' }, h('h1', {}, nomProfil(p)), r.since && h('p', {}, `Collection suivie depuis le ${jour(r.since)}`),
      h('button', { type: 'button', class: 'bouton', onclick: () => modifierProfil(p, g) }, 'Modifier mon profil')),
    h('dl', {}, chiffre(r.copies > 1 ? 'Cartes' : 'Carte', nombre(r.copies)), chiffre('Valeur de la collection', euros(total)), chiffre('Items ouverts', nombre(o.items)), chiffre('Boosters ouverts', nombre(o.boosters))));

  // Chaque information du défilé : un titre, une image s'il y en a une, un nom en grand, et une précision ou un classement.
  const vues = [];
  const montrer = (titre, { image, nom, detail, liste, large, invitation }) => vues.push({ titre, invitation, illustree: Boolean(image), faire: () => {
    const visuelVue = image?.();
    return h('div', { class: `vue${visuelVue ? '' : ' sans-image'}` }, visuelVue && h('div', { class: 'image-vue' }, visuelVue),
      h('div', { class: 'texte-vue' }, h('h2', {}, titre), nom && h('p', { class: `en-grand${large ? ' phrase' : ''}` }, nom), detail && h('p', { class: 'nombre' }, detail),
        liste?.length > 1 && h('ol', { class: 'classement nombre' }, liste.map(([qui, combien]) => h('li', {}, h('span', {}, qui), h('span', { class: 'discret' }, combien))))));
  } });
  const imageCarte = (c) => c && (() => h('button', { type: 'button', class: 'carte rangee possedee', 'aria-label': `Agrandir ${c.name}`, onclick: () => agrandir(c) }, visuel(c, 'high')));
  const imageItem = (a) => () => h('button', { type: 'button', class: 'vue-article', 'aria-label': `Agrandir ${a.name}`, onclick: () => agrandirArticle(a, { ...a.set, priceDate }) }, imageArticle(a, a.set, 'zoom'));
  const imageSerie = (x, page) => () => h('a', { class: 'logo-vedette', href: `#/${page}/${encodeURIComponent(x.id)}`, 'aria-label': x.name }, logo(x));
  const nomSerie = (x) => (x.logo && !x.logoNamed ? x.name : null);
  const cartesDe = (n) => pluriel(n, 'carte');
  const deCarte = (titre, c, detail, nom = c?.name) => c && montrer(titre, { image: imageCarte(c), nom, detail });
  const deCompte = (titre, t, nom = t?.name) => t && montrer(titre, { image: imageCarte(t.card), nom, detail: `${cartesDe(t.count)} dans ma collection` });
  const ouvertsDe = (x) => (x.boosters ? pluriel(x.boosters, 'booster') : pluriel(x.items, 'item'));
  const [top, serie, maSerie] = [o.tops[0], o.sets[0], r.sets[0]];

  deCarte('Ma meilleure carte', r.best, r.best && euros(r.best.price.amount));
  if (g.pokemon) montrer('Mon Pokémon préféré', { image: imageCarte(g.pokemonCard), nom: g.pokemon });
  if (top) montrer('L’item que j’ai le plus ouvert', { image: imageItem(top), nom: top.name, detail: `${top.set.name}, ouvert ${nombre(top.opened)} fois`, liste: o.tops.map((a) => [`${a.name}, ${a.set.name}`, nombre(a.opened)]) });
  if (serie) montrer('La série que j’ai le plus ouverte', { image: imageSerie(serie, 'ouvrir'), nom: nomSerie(serie), detail: `${ouvertsDe(serie)} ouvert${(serie.boosters || serie.items) > 1 ? 's' : ''}`, liste: o.sets.map((x) => [x.name, ouvertsDe(x)]) });
  deCarte('La carte qui monte le plus', r.rising, r.rising && [tendance(r.rising.evolution), ' sur 1 mois']);
  if (g.starter) montrer('Mon starter de cœur', { image: imageCarte(g.starterCard), nom: g.starter });
  if (g.set) montrer('Ma série préférée', { image: imageSerie(g.set, 'serie'), nom: nomSerie(g.set) });
  deCarte('La carte de mes rêves', g.dream, g.dream && [g.dream.setName, g.dream.itemId && ' (et je l’ai !)']);
  deCarte('Mon plus beau tirage', g.pull, g.pull?.setName);
  if (r.pokemon) montrer('Le Pokémon que j’ai le plus', { image: imageCarte(r.pokemon.card), nom: r.pokemon.list[0].name, detail: cartesDe(r.pokemon.list[0].count), liste: r.pokemon.list.map((x) => [x.name, cartesDe(x.count)]) });
  if (maSerie) montrer('La série dont j’ai le plus de cartes', { image: imageSerie(maSerie, 'serie'), nom: nomSerie(maSerie), detail: cartesDe(maSerie.count), liste: r.sets.map((x) => [x.name, cartesDe(x.count)]) });
  if (g.memory) montrer('Mon meilleur souvenir', { nom: `« ${g.memory} »`, large: true });
  if (r.closest) montrer('La série que j’ai le plus avancée', { nom: h('a', { href: `#/serie/${encodeURIComponent(r.closest.id)}` }, r.closest.name), detail: `${r.closest.owned} cartes sur ${r.closest.total}, sur ${pluriel(r.started, 'série')} commencée${r.started > 1 ? 's' : ''}` });
  if (g.type) montrer('Mon type préféré', { nom: g.type });
  deCompte('Le type que j’ai le plus', r.type);
  deCompte('Ma région la plus présente', r.region);
  if (g.game) montrer('Mon jeu préféré', { nom: g.game });
  deCompte('Mon époque la plus présente', r.block);
  deCompte('La rareté que j’ai le plus', r.rarity, r.rarity && rarete(r.rarity.name).nom);
  deCompte('L’illustrateur que j’ai le plus', r.artist);
  if (g.since) { const ans = new Date().getFullYear() - g.since; montrer('Je collectionne depuis', { nom: String(g.since), detail: ans > 0 && `${ans} an${ans > 1 ? 's' : ''} de Pokémon` }); }
  deCarte('Ma carte la plus ancienne', r.oldest, r.oldest && `${r.oldest.setName}, ${r.oldest.releaseDate.slice(0, 4)}`);
  deCarte('Ma dernière carte ajoutée', r.latest, r.latest && `Le ${jour(r.latest.addedAt)}`);
  deCarte('Ma meilleure note', r.slab, r.slab && `${note(`${r.slab.grader} ${r.slab.grade}`.trim())}${r.slabs > 1 ? `, sur ${r.slabs} cartes gradées` : ''}`);
  deCarte('La carte que j’ai le plus en double', r.double?.card, r.double && `${r.double.count} exemplaires`);
  if (o.dearest && o.dearest.id !== top?.id) montrer('Le plus gros item que j’ai ouvert', { image: imageItem(o.dearest), nom: o.dearest.name, detail: `${o.dearest.set.name}, ≈ ${euros(o.dearest.price.amount)} aujourd’hui` });
  if (o.value > 0) montrer('Si mes items ouverts étaient restés scellés', { nom: `≈ ${euros(o.value)}`, detail: 'C’est ce qu’ils vaudraient aujourd’hui.' });
  if (r.sealed.copies) montrer('Ce que je n’ai pas encore ouvert', { nom: pluriel(r.sealed.copies, 'item'), detail: r.sealed.value > 0 && `≈ ${euros(r.sealed.value)}` });
  if (!top) montrer('L’item que j’ai le plus ouvert', { nom: h('a', { href: '#/ouvrir' }, 'Note les items que tu as ouverts pour le savoir'), large: true, invitation: true });
  if (!Object.keys(p.about).length) vues.push({ titre: 'Parle un peu de toi', invitation: true, faire: () => h('div', { class: 'vue sans-image' }, h('div', { class: 'texte-vue' }, h('h2', {}, 'Parle un peu de toi'), h('p', { class: 'en-grand phrase' }, 'Ton Pokémon préféré, ton starter, la carte de tes rêves…'), h('button', { type: 'button', class: 'bouton fort', onclick: () => modifierProfil(p, g, 'gouts') }, 'Ajouter mes goûts'))) });

  const choisir = (texte, classe = 'bouton') => h('button', { type: 'button', class: classe, onclick: () => choisirPreferees(favorites) }, texte);
  const preferees = h('section', { class: 'preferees' }, h('div', { class: 'titre-preferees' }, h('h2', {}, 'Mes cartes préférées'), favorites.length > 0 && choisir('Choisir')),
    favorites.length ? h('ul', {}, favorites.map((c) => h('li', {}, imageCarte(c)(), h('span', { class: 'nom' }, c.name))))
      : h('div', { class: 'aucune-preferee' }, h('p', { class: 'discret' }, 'Choisis les cartes que tu aimes le plus, même si tu ne les as pas. Tu peux aussi cliquer sur le cœur d’une carte agrandie.'), choisir('Choisir mes cartes préférées')));
  return [carte, infosDuProfil(vues), preferees,
    o.unknown > 0 && h('p', { class: 'petit discret pied' }, `${pluriel(o.unknown, 'item')} ouvert${o.unknown > 1 ? 's' : ''} sans contenu connu : ${o.unknown > 1 ? 'leurs' : 'ses'} boosters ne sont pas comptés.`)].filter(Boolean);
}

// --- Panier de course --------------------------------------------------------

async function pagePanier() {
  const { rows, priceDate } = await api('GET', '/api/panier');
  const vers = (classe) => [h('a', { class: classe, href: '#/series' }, 'Ajouter des cartes'), h('a', { class: 'bouton', href: '#/scelles' }, 'Ajouter des items')];
  if (!rows.length) return [h('h1', { class: 'lecteur' }, 'Panier de course'), h('div', { class: 'vide' }, h('p', {}, 'Ton panier est vide. Mets-y les cartes et les items que tu veux acheter plus tard : passe la souris sur une image du catalogue et clique sur le caddie. Tu verras ici combien tout coûterait.'), h('div', { class: 'outils' }, vers('bouton fort')))];
  // Les totaux suivent chaque changement sans redessiner la page : des clics rapides tombent toujours sur le bon bouton.
  const totaux = [];
  const recalculer = () => { for (const f of totaux) f(); };
  const suivi = (el, texte) => { const f = () => { el.textContent = texte(); }; totaux.push(f); f(); return el; };
  const prixDe = (r) => r.amount ?? r.usual ?? 0;
  const somme = (l, f) => l.reduce((n, r) => n + f(r) * r.qty, 0);
  const annulable = { nom: 'Annuler', faire: () => revenir('/api/annuler', 'Annulé')() };
  const ligne = (r) => {
    const { card: c, article: a } = r;
    const gradee = Boolean(r.grader);
    const image = c ? visuel({ ...c, graded: gradee, grader: r.grader, grade: r.grade }, 'high') : imageArticle(a, a.set);
    const saisie = h('input', { type: 'number', min: 0.01, step: 0.01, value: r.amount ?? '', placeholder: r.usual ? r.usual.toFixed(2).replace('.', ',') : 'Ton prix', 'aria-label': `Prix prévu pour ${r.name}, en euros`, onchange: essayer(async () => {
      const amount = saisie.value ? Number(saisie.value) : null;
      try { await api('PATCH', `/api/panier/${r.id}`, { amount }); r.amount = amount; } catch (e) { saisie.value = r.amount ?? ''; throw e; }
      recalculer();
    }) });
    const compte = compteur({ n: r.qty, nom: r.name, async enregistrer(n) {
      const qty = Math.min(n, 99);
      await api('PATCH', `/api/panier/${r.id}`, { qty });
      r.qty = qty;
      if (qty) recalculer();
      else { annoncer(`${r.name} n’est plus dans ton panier.`, annulable); await afficher(true); }
      return qty;
    } });
    return h('li', { class: 'ligne-panier' },
      h('button', { type: 'button', class: 'vue-panier', 'aria-label': `Agrandir ${r.name}`, onclick: () => (c ? agrandir(c) : agrandirArticle(a, { ...a.set, priceDate })) }, image),
      h('div', { class: 'quoi' }, h('strong', {}, r.name), h('span', { class: 'petit discret' }, c ? `${numero(c)}, ${c.setName}` : a.set.name), c && h('span', { class: 'petit' }, gradee ? note(`${r.grader} ${r.grade}`) : 'Loose')),
      h('div', { class: 'prevu' }, h('span', { class: 'petit' }, 'Prix prévu'), h('label', { class: 'prix-vente' }, saisie, '€'),
        h('span', { class: 'petit discret' }, r.usual ? `Prix habituel : ${r.mixed ? '≈ ' : ''}${euros(r.usual)}` : 'Pas de prix connu')),
      compte.el,
      suivi(h('strong', { class: 'nombre sous-total' }), () => (prixDe(r) ? euros(prixDe(r) * r.qty) : '–')),
      h('div', { class: 'ou' }, r.sites.map((s) => lienAchat(s, { class: 'bouton', title: `Chercher sur ${s.site}. ${ordreAnnonces(s)}.` }, s.site === 'Graded Card Center' ? 'GCC' : s.site))),
      h('div', { class: 'fait' }, h('button', { type: 'button', class: 'bouton', title: 'Le retirer du panier et le ranger dans ma collection', onclick: essayer(async () => {
        await api('POST', `/api/panier/${r.id}/achat`);
        annoncer(`${r.name} est maintenant dans ta collection.`, annulable);
        await afficher(true);
      }) }, 'Acheté'), h('button', { type: 'button', class: 'lien petit', 'aria-label': `Retirer ${r.name} du panier`, onclick: () => compte.vouloir(0) }, 'Retirer')));
  };
  const rayon = (titre, genre, mot) => {
    const l = rows.filter((r) => r.kind === genre);
    return l.length > 0 && h('section', { class: 'rangee-groupe' }, h('div', { class: 'titre-ere' }, h('h2', {}, titre), suivi(h('span', { class: 'petit discret nombre' }), () => `${pluriel(somme(l, () => 1), mot)}${somme(l, prixDe) ? `, ${euros(somme(l, prixDe))}` : ''}`)),
      h('ul', { class: 'liste-panier' }, l.map(ligne)));
  };
  return [h('div', { class: 'entete' }, h('div', {}, h('h1', { class: 'lecteur' }, 'Panier de course'), h('div', { class: 'bilan nombre' }, suivi(h('strong', {}), () => euros(somme(rows, prixDe)))),
    suivi(h('p', { class: 'discret' }), () => { const sans = somme(rows.filter((r) => !prixDe(r)), () => 1); return `${pluriel(somme(rows, () => 1), 'article')} à acheter${sans ? `, dont ${sans} sans prix : note le tien pour l’ajouter au total` : ''}. Frais de port non compris.`; }),
    rows.some((r) => r.mixed && r.amount === null) && h('p', { class: 'petit discret' }, '« ≈ » : cote toutes langues, le prix français peut être différent.')),
  h('div', { class: 'outils' }, vers('bouton fort'), h('button', { type: 'button', class: 'bouton', onclick: essayer(async () => { await api('DELETE', '/api/panier'); annoncer('Ton panier est vidé.', annulable); await afficher(true); }) }, 'Vider le panier'))),
  rayon('Cartes', 'carte', 'carte'), rayon('Items scellés', 'scelle', 'item')];
}

// --- Une série ---------------------------------------------------------------

const TRIS_SERIE = {
  numero: ['Numéro', () => 0], // l'ordre reçu
  cher: ['Prix le plus élevé', (a, b) => (b.price?.amount ?? -1) - (a.price?.amount ?? -1)],
  moinsCher: ['Prix le plus bas', (a, b) => (a.price?.amount ?? Infinity) - (b.price?.amount ?? Infinity) || 0],
  rare: ['Rareté la plus haute', (a, b) => rang(b) - rang(a)],
  commune: ['Rareté la plus basse', (a, b) => (rang(a) < 0) - (rang(b) < 0) || rang(a) - rang(b)],
};
const rang = (c) => { const { ordre } = rarete(c.rarity); return ordre >= 98 ? -1 : ordre; }; // rareté inconnue : à la fin
let triSerie = 'numero';

async function pageSerie(id, relier) {
  const s = await api('GET', `/api/series/${encodeURIComponent(id)}`);
  if (s.sealed) relier({ scelles: `#/scelle/${encodeURIComponent(s.id)}` });
  const compte = h('p', { class: 'nombre' });
  const barre = h('i');
  let filtre = 'toutes';
  const cachees = new Set();
  const grille = h('ul', { class: 'pochettes' });
  const rien = h('p', { class: 'vide' });
  const compter = () => {
    const n = s.cards.filter((c) => c.owned).length;
    compte.textContent = `${n} sur ${pluriel(s.cards.length, 'carte')}`;
    barre.style.width = `${(n / s.cards.length) * 100}%`;
  };
  const remplir = () => {
    const visibles = s.cards.filter((c) => (filtre === 'toutes' || (filtre === 'possedees') === c.owned > 0) && !cachees.has(c.rarity ?? '')).sort(TRIS_SERIE[triSerie][1]);
    grille.replaceChildren(...visibles.map((c) => pochette(c, { changer: compter })));
    rien.hidden = visibles.length > 0;
    rien.textContent = cachees.size ? 'Aucune carte ne correspond. Clique sur un symbole pour faire réapparaître un type de cartes.' : filtre === 'possedees' ? 'Tu n’as encore aucune carte de cette série. Affiche toutes les cartes et clique sur « Ajouter » sous celles que tu as.' : 'Tu as toutes les cartes de cette série.';
  };
  compter();
  remplir();
  return [enteteSerie(s, h('a', { href: '#/series', class: 'petit' }, 'Toutes les séries'), compte, h('div', { class: 'jauge' }, barre)),
  h('div', { class: 'barre-outils' }, choix([['toutes', 'Toutes'], ['possedees', 'Possédées'], ['manquantes', 'Manquantes']], filtre, (f) => { filtre = f; remplir(); }),
    h('div', { class: 'fin' }, trierPar(TRIS_SERIE, triSerie, (t) => { triSerie = t; remplir(); }), menuReglages('Affichage', () => [reglageTaille()]).el)),
  filtreRaretes(s.cards, cachees, remplir),
  astuce('cartes', 'Clique sur une carte pour l’agrandir. Clic droit : l’ajouter à ta collection. Clic molette : en retirer une.'),
  grille, rien];
}

async function pageRecherche(q) {
  const cartes = await api('GET', `/api/recherche?q=${encodeURIComponent(q)}`);
  return [h('h1', {}, `Recherche : ${q}`),
    h('p', { class: 'discret', style: 'margin:.5rem 0 1.5rem' }, cartes.length === 200 ? '200 premières cartes. Ajoute un numéro ou une série pour préciser.' : cartes.length ? pluriel(cartes.length, 'carte') : 'Aucune carte trouvée. Essaie avec le nom seul, ou avec le numéro et la série.'),
    h('ul', { class: 'pochettes' }, cartes.map((c) => pochette(c, { serie: c.setName })))];
}

const memo = { groupe: localStorage.getItem('rangement') ?? 'serie', tri: 'ajout', vue: 'pochettes', texte: '', serie: '', etat: 'toutes', cachees: new Set() };
const TRIS = {
  ajout: ['Ajout récent', (a, b) => b.addedAt.localeCompare(a.addedAt) || b.itemId - a.itemId],
  hausse: ['Plus forte hausse', (a, b) => (b.evolution?.pct ?? -Infinity) - (a.evolution?.pct ?? -Infinity) || 0],
  baisse: ['Plus forte baisse', (a, b) => (a.evolution?.pct ?? Infinity) - (b.evolution?.pct ?? Infinity) || 0],
  valeur: ['Prix le plus élevé', (a, b) => (b.price?.amount ?? -1) - (a.price?.amount ?? -1)],
  nom: ['Nom', (a, b) => a.name.localeCompare(b.name, 'fr')],
  serie: ['Série', (a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? '') || a.setName.localeCompare(b.setName, 'fr') || a.number.localeCompare(b.number, 'fr', { numeric: true })],
};

// Rangement de la collection : à quel groupe appartient une carte, et dans quel ordre viennent les groupes.
const GROUPES = {
  serie: { cle: (r) => r.mainSetId, ordre: (a, b) => (b.mainSetDate ?? '').localeCompare(a.mainSetDate ?? '') || a.mainSetName.localeCompare(b.mainSetName, 'fr'),
    titre: (r) => [h('span', { class: 'embleme' }, r.mainSetLogo && h('img', { src: r.mainSetLogo, alt: '', loading: 'lazy', decoding: 'async', onerror: (e) => e.target.parentNode.remove() })), h('a', { href: `#/serie/${r.mainSetId}` }, r.mainSetName)] },
  rarete: { cle: (r) => rarete(r.rarity).cle, ordre: (a, b) => rarete(a.rarity).ordre - rarete(b.rarity).ordre || rarete(a.rarity).nom.localeCompare(rarete(b.rarity).nom, 'fr'),
    titre: (r) => [h('span', { class: 'embleme' }, rarete(r.rarity).symbole()), rarete(r.rarity).nom] },
};
const symboleRarete = (r) => h('span', { class: 'symbole-carte', role: 'img', title: rarete(r.rarity).nom, 'aria-label': rarete(r.rarity).nom }, rarete(r.rarity).symbole());

// --- Classeurs ---------------------------------------------------------------

const classeur = $('#classeur');
classeur.addEventListener('click', (e) => { if (e.target === classeur) classeur.close(); });
const fermerClasseur = () => h('button', { class: 'fermer', type: 'button', onclick: () => classeur.close(), 'aria-label': 'Fermer' }, '×');

/** Le logo du classeur : son image, son dessin, ou rien. */
function logoClasseur(b) {
  if (b.icon === 'image') return h('img', { class: 'logo-classeur', src: `/api/classeurs/${b.id}/logo?v=${b.image}`, alt: '' });
  if (!LOGOS.some(([id]) => id === b.icon)) return null;
  const el = h('span', { class: 'logo-classeur', 'aria-hidden': 'true' });
  el.innerHTML = dessinLogo(b.icon, b.color);
  return el;
}

/** Nom, couleur et logo, pour créer un classeur ou le modifier. La fenêtre reste ouverte si le nom est refusé. */
function reglerClasseur({ b, items, apres }) {
  const fois = (c) => (etat.classeurs ?? []).filter((x) => x === c).length;
  let couleur = b?.color ?? COULEURS.map(([c]) => c).reduce((m, c) => (fois(c) < fois(m) ? c : m)); // la première couleur la moins utilisée
  let logo = b?.icon ?? '';
  let image = null; // nouvelle image choisie
  const nom = h('input', { type: 'text', maxlength: 40, required: true, value: b?.name ?? '', placeholder: 'Mes cartes préférées', autocomplete: 'off' });
  const logos = h('div', { class: 'nuancier', role: 'group', 'aria-label': 'Logo du classeur' });
  const fichier = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: essayer(async () => {
    const [f] = fichier.files;
    fichier.value = '';
    if (!f) return;
    image = await fabriquerImage(f);
    logo = 'image';
    dessinerLogos();
  }) });
  let vue = null;
  const dessinerLogos = () => {
    if (vue) URL.revokeObjectURL(vue);
    vue = image && URL.createObjectURL(image);
    const bouton = (id, dessin, texte, onclick = () => { logo = id; dessinerLogos(); }) => h('button', { type: 'button', 'aria-pressed': logo === id, onclick }, dessin, texte);
    logos.replaceChildren(bouton('', h('span', { class: 'sans-logo' }, '–'), 'Aucun'), ...LOGOS.map(([id, texte]) => bouton(id, logoClasseur({ icon: id, color: couleur }), texte)),
      bouton('image', vue ? h('img', { class: 'logo-classeur', src: vue, alt: '' }) : b?.icon === 'image' ? logoClasseur(b) : h('span', { class: 'sans-logo' }, '+'), 'Mon image', () => fichier.click()));
  };
  dessinerLogos();
  classeur.className = 'regler';
  classeur.style.setProperty('--classeur', couleur);
  classeur.replaceChildren(fermerClasseur(), h('form', { onsubmit: essayer(async (e) => {
    e.preventDefault();
    const garder = logo === 'image'; // l'image s'envoie à part
    const corps = { name: nom.value, color: couleur, ...(!garder && { icon: logo }) };
    const groupe = crypto.randomUUID(); // le classeur et son image : une seule action à annuler
    geste = groupe;
    let id;
    try {
      id = b?.id ?? (await api('POST', '/api/classeurs', { ...corps, items })).id;
      if (b) await api('PATCH', `/api/classeurs/${id}`, corps);
    } finally { geste = null; }
    if (garder && image) {
      const r = await fetch(`/api/classeurs/${id}/logo`, { method: 'POST', headers: { 'Content-Type': 'image/png', 'X-Geste': groupe }, body: image }).catch(() => null);
      if (!r?.ok) annoncer('Le classeur est enregistré, mais pas son image. Réessaie avec « Modifier ».');
    }
    classeur.close();
    suivre();
    await apres(id);
  }) },
    h('h2', {}, b ? 'Modifier le classeur' : 'Nouveau classeur'), h('label', { class: 'champ' }, 'Nom', nom),
    h('h3', {}, 'Couleur'), nuancierCouleurs(couleur, (c) => { couleur = c; classeur.style.setProperty('--classeur', c); dessinerLogos(); }),
    h('h3', {}, 'Logo'), logos, fichier, h('button', { class: 'bouton fort' }, b ? 'Enregistrer' : 'Créer le classeur')));
  classeur.showModal();
  if (!b) nom.focus();
}

const creerClasseur = () => reglerClasseur({ apres: (id) => { location.hash = `#/collection/classeur-${id}`; } });
const modifierClasseur = (b) => reglerClasseur({ b, apres: () => afficher(true) });
const supprimerClasseur = essayer(async (b) => {
  await api('DELETE', `/api/classeurs/${b.id}`);
  if (location.hash === '#/collection/classeurs') afficher(true); else location.hash = '#/collection/classeurs';
  annoncer(`Classeur « ${b.name} » supprimé. Ses cartes restent dans ta collection.`, { nom: 'Annuler', faire: essayer(async () => { await api('POST', `/api/classeurs/${b.id}/restaurer`); if (location.hash === '#/collection/classeurs') afficher(true); }) });
});

/** Toute la collection en petit : un clic range la carte dans le classeur ou l'en sort. */
const remplirClasseur = (b) => choisirCartes({
  titre: `Remplir « ${b.name} »`, aide: 'Clique sur une carte pour la ranger dans le classeur, ou pour l’en sortir.', ou: 'dans ce classeur',
  dedans: (r) => r.binders.includes(b.id), enregistrer: (add, remove) => api('POST', `/api/classeurs/${b.id}/cartes`, { add, remove }),
});

/** Choisir des cartes de ma collection en cliquant dessus. `dedans(r)` : déjà choisie. `garder(r)` : proposée ou non. */
const choisirCartes = essayer(async ({ titre, aide, ou, dedans: choisie, garder = () => true, enregistrer }) => {
  const rows = (await api('GET', '/api/collection')).rows.filter(garder);
  rows.sort((x, y) => (y.mainSetDate ?? '').localeCompare(x.mainSetDate ?? '') || x.setId.localeCompare(y.setId) || x.number.localeCompare(y.number, 'fr', { numeric: true }));
  const avant = new Set(rows.filter(choisie).map((r) => r.itemId));
  const dedans = new Set(avant);
  const compte = h('span', { class: 'discret nombre', role: 'status' });
  const compter = () => { compte.textContent = dedans.size ? `${pluriel(dedans.size, 'carte')} ${ou}` : `Aucune carte ${ou}`; };
  const cartes = rows.map((r) => {
    const el = h('button', { type: 'button', 'aria-pressed': dedans.has(r.itemId), onclick: () => poser(!dedans.has(r.itemId)) }, visuel(r), h('span', { class: 'nom' }, r.name), h('span', { class: 'petit discret' }, r.graded ? note(`${r.grader} ${r.grade}`.trim() || 'Gradée') : numero(r)));
    const poser = (oui) => { if (oui) dedans.add(r.itemId); else dedans.delete(r.itemId); el.setAttribute('aria-pressed', oui); compter(); };
    return { el, poser, mots: sansAccent(`${r.name} ${numero(r)} ${r.setName} ${r.mainSetName} ${r.rarity ? rarete(r.rarity).nom : ''} ${r.graded ? `gradée ${r.grader} ${r.grade}` : 'loose'}`) };
  });
  const visibles = () => cartes.filter((c) => !c.el.hidden);
  const rien = h('p', { class: 'discret', hidden: true }, 'Aucune carte de ta collection ne correspond.');
  const filtre = h('input', { type: 'text', placeholder: 'Nom, série, rareté…', 'aria-label': 'Filtrer mes cartes', oninput: () => { const mots = sansAccent(filtre.value).split(' ').filter(Boolean); for (const c of cartes) c.el.hidden = !mots.every((m) => c.mots.includes(m)); rien.hidden = visibles().length > 0; } });
  classeur.className = 'remplir';
  classeur.replaceChildren(fermerClasseur(), h('div', { class: 'tete' }, h('h2', {}, titre), h('p', { class: 'discret' }, aide),
    h('div', { class: 'outils' }, filtre, h('button', { class: 'bouton', type: 'button', onclick: () => { for (const c of visibles()) c.poser(true); } }, 'Tout cocher'), h('button', { class: 'bouton', type: 'button', onclick: () => { for (const c of visibles()) c.poser(false); } }, 'Tout décocher'))),
  h('div', { class: 'planche' }, rien, cartes.map((c) => c.el)),
  h('div', { class: 'pied-fenetre' }, compte, h('button', { class: 'bouton fort', type: 'button', onclick: essayer(async () => {
    await enregistrer([...dedans].filter((i) => !avant.has(i)), [...avant].filter((i) => !dedans.has(i)));
    classeur.close();
    afficher(true);
  }) }, 'Enregistrer')));
  compter();
  classeur.showModal();
  filtre.focus();
});

const ongletsCollection = (vue, doubles, classeurs) => choix([['', 'Toutes mes cartes'], ['doublons', `Doublons${doubles ? ` (${doubles})` : ''}`], ['classeurs', `Classeurs${classeurs ? ` (${classeurs})` : ''}`]], vue, (v) => { location.hash = `#/collection${v && `/${v}`}`; });

// --- Partager ----------------------------------------------------------------

const partage = $('#partage');
partage.addEventListener('click', (e) => { if (e.target === partage) partage.close(); });
// « message » : le site s'ouvre sur un nouveau message déjà écrit. « coller » : il s'ouvre sur le choix de la personne, et le message, déjà copié, se colle.
const RESEAUX = [
  ['Instagram', 'coller', () => 'https://www.instagram.com/direct/new/'], ['Messenger', 'coller', () => 'https://www.facebook.com/messages/new'],
  ['WhatsApp', 'message', (texte) => `https://wa.me/?text=${encodeURIComponent(texte)}`], ['Discord', 'coller', () => 'https://discord.com/channels/@me'],
  ['Gmail', 'message', (texte, titre) => `https://mail.google.com/mail/?view=cm&fs=1&su=${encodeURIComponent(titre)}&body=${encodeURIComponent(texte)}`],
];

function telecharger(blob, nom) {
  const url = URL.createObjectURL(blob);
  h('a', { href: url, download: nom }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Mes items scellés pour la page d'un ami : ce qu'on voit, et de quoi le ranger chez lui. */
async function morceauxScelles(prix) {
  const { rows, totals, groups, priceDate } = await api('GET', '/api/collection-scelles');
  if (!rows.length) return null;
  // Les photos passent par l'application. Deux articles à la même photo n'en demandent qu'une ; sans photo, l'emballage est dessiné.
  const adresses = new Map();
  const locale = (liste, a, booster) => { if (!adresses.has(liste[0])) adresses.set(liste[0], `/api/scelles/${a.ids[0]}/photo${booster === undefined ? '' : `?booster=${booster}`}`); return adresses.get(liste[0]); };
  const prets = rows.map((a) => ({ ...a, large: a.large.length ? [locale(a.large, a)] : [], boosters: a.boosters?.map((b, i) => [locale(b, a, i)]), set: { ...a.set, logo: a.set.logo && `/api/series/${encodeURIComponent(a.set.id)}/logo` } }));
  const absentes = new Set((await parHuit([...adresses.values()], async (u) => (await fetch(u).catch(() => null))?.ok ? null : u)).filter(Boolean));
  const visuelDe = (a) => {
    const boosters = a.boosters?.filter(([u]) => !absentes.has(u));
    const photo = a.large.filter((u) => !absentes.has(u));
    const el = imageArticle({ ...a, boosters, photo, large: photo }, a.set, 'zoom');
    for (const img of el.querySelectorAll('img:not(.logo-article)')) img.dataset.grand = boosters?.length ? 300 : 640;
    return el;
  };
  const pochettes = prets.map((a, i) => h('li', { class: 'pochette', 'data-a': i },
    h('div', { class: 'boite' }, h('button', { type: 'button', class: 'carte possedee rangee', 'data-article': i, 'aria-label': `Agrandir ${a.name}${a.owned > 1 ? `, ${pluriel(a.owned, 'exemplaire')}` : ''}` }, visuelDe(a), a.owned > 1 && h('span', { class: 'badge', 'aria-hidden': 'true' }, a.owned))),
    legendeArticle(a, prix)));
  const infos = prets.map((a, i) => h('div', { class: 'infos', 'data-infos-scelle': i }, h('h2', {}, a.name), lignes([['Série', a.set.name], ['Bloc', a.set.serie !== a.set.name && a.set.serie], ['Sortie', a.set.date && jour(a.set.date)], ['Exemplaires', a.owned]]),
    contenuArticle(a, a.set, { prix }), a.foreign && h('p', { class: 'petit discret' }, 'La photo montre l’édition anglaise.')));
  const etiquettes = prix ? prets.map((a, i) => h('div', { class: 'etiquette nombre', 'data-prix-scelle': i }, h('strong', {}, prixArticle(a)), a.evolution && h('span', {}, tendance(a.evolution), ` sur 1 mois${a.price.french ? ', toutes langues' : ''}`), h('span', { class: 'petit discret' }, origineArticle(a, priceDate)))) : [];
  const par = rangementsScelles(groups);
  const cles = (nom) => [...new Map([...prets].sort(par[nom].ordre).map((a) => [par[nom].cle(a), a]))];
  const [series, types] = [cles('serie'), cles('type')];
  const rangs = (liste) => liste.map((a) => prets.indexOf(a));
  const zone = h('div', {}, series.map(([cle, s]) => h('section', { class: 'rangee-groupe' }, h('div', { class: 'titre-ere' }, h('h2', {}, h('span', { class: 'nom-groupe', 'data-serie-scelle': cle }, s.set.logo && h('span', { class: 'embleme' }, h('img', { src: s.set.logo, alt: '' })), h('span', {}, par.serie.nom(s))))),
    h('ul', { class: 'pochettes' }, rangs(prets.filter((a) => a.set.id === cle)).map((i) => pochettes[i])))));
  const bilan = () => lignesBilanScelles(totals, priceDate, prix, true);
  const reserve = h('div', {}, infos, etiquettes, h('div', { 'data-bilan': 'scelles' }, bilan()), types.map(([cle, a]) => h('span', { class: 'nom-groupe', 'data-type-scelle': cle }, par.type.nom(a))));
  return {
    tout: h('div', {}, zone, reserve), zone, reserve, bilan, totals,
    donnees: {
      titre: 'Items scellés',
      cartes: prets.map((a) => ({ texte: chercheArticle(a), serie: a.set.id, type: a.group, n: a.owned, ...(prix && a.price && { montant: a.price.amount }) })),
      tris: Object.entries(TRIS_MES_ARTICLES).filter(([id]) => prix || !['hausse', 'baisse', 'valeur'].includes(id)).map(([id, [nom, ordre]]) => [id, nom, rangs([...prets].sort(ordre))]),
      groupes: { serie: series.map(([cle]) => cle), type: types.map(([cle]) => cle) },
    },
  };
}

/** Les morceaux de « Ma collection » pour la page d'un ami : les mêmes cartes, tris et onglets, sans rien de ce qui sert à les modifier. */
async function morceauxPage({ rows, totals, doublons, binder, binders }, titre, prix, visuels, scelles) {
  const vues = rows.length ? [{ cle: '', titre, rows, totals, doublons, binder }] : []; // rien que du scellé
  if (binders && rows.length) {
    const [d, ...c] = await Promise.all([api('GET', '/api/collection?doublons=1'), ...binders.map((b) => api('GET', `/api/collection?classeur=${b.id}`))]);
    if (d.rows.length) vues.push({ cle: 'doublons', titre: 'Doublons', doublons: true, compte: d.doubles, ...d, binder: null });
    vues.push(...c.filter((x) => x.rows.length).map((x) => ({ ...x, cle: `classeur-${x.binder.id}`, titre: x.binder.name })));
  }
  const place = new Map(rows.map((r, i) => [r.itemId, i]));
  const rangs = (liste) => liste.map((r) => place.get(r.itemId)).filter((i) => i !== undefined);
  const fiches = new Map();
  await parHuit([...new Set(rows.map((r) => r.cardId))], async (id) => fiches.set(id, await api('GET', `/api/cartes/${encodeURIComponent(id)}`).catch(() => null)));
  const notee = (r) => (r.graded ? note(`${r.grader} ${r.grade}`.trim()) || 'Gradée' : 'Loose');
  const provenance = (r) => [source(r.price), r.graded && r.price && r.price.source !== 'gradee' && ', carte loose'];

  const pochettes = rows.map((r, i) => h('li', { class: 'pochette', 'data-i': i },
    h('div', { class: 'boite' }, h('button', { type: 'button', class: 'carte possedee rangee', 'data-carte': i, 'aria-label': `Agrandir ${r.name}${r.qty > 1 ? `, ${pluriel(r.qty, 'exemplaire')}` : ''}` }, visuels[i], r.qty > 1 && h('span', { class: 'badge', 'aria-hidden': 'true' }, r.qty))), legende(r, prix)));
  const enListe = rows.map((r, i) => h('tr', { 'data-i': i }, h('td', {}, symboleRarete(r), h('button', { type: 'button', class: 'lien', 'data-carte': i }, r.name), ' ', h('span', { class: 'discret nombre' }, numero(r))), h('td', {}, r.setName), h('td', {}, r.versionLabel || '–'), h('td', {}, r.graded ? '–' : r.condition), h('td', {}, notee(r)),
    h('td', { class: 'droite' }, r.qty), prix && [h('td', { class: 'droite nombre' }, r.price ? euros(r.price.amount) : '–'), h('td', { class: 'droite nombre' }, r.price ? tendance(r.evolution) : '–'), h('td', { class: 'petit' }, provenance(r))]));
  const infos = rows.map((r, i) => {
    const f = fiches.get(r.cardId);
    return h('div', { class: 'infos', 'data-infos': i }, titreInfos(r.name, f?.info, ''), lignes([['Série', r.setName], ['Numéro', numero(r)], ['Rareté', r.rarity && rarete(r.rarity).nom], ['Sortie', jour(r.releaseDate)], ['Illustration', f?.illustrator],
      ['Version', r.versionLabel], r.graded ? ['Gradation', notee(r)] : ['État', r.condition], ['Exemplaires', r.qty]]));
  });
  const etiquettes = prix ? rows.map((r, i) => h('div', { class: 'etiquette nombre', 'data-prix': i }, r.price
    ? [h('strong', {}, euros(r.price.amount)), h('span', {}, tendance(r.evolution), r.evolution && ' sur 1 mois'), h('span', { class: 'petit discret' }, provenance(r))] : h('strong', {}, 'Pas de prix'))) : [];

  const cles = (nom) => [...new Map([...rows].sort(GROUPES[nom].ordre).map((r) => [GROUPES[nom].cle(r), r]))];
  const [series, raretes] = [cles('serie'), cles('rarete')];
  const titreSerie = (r) => [r.mainSetLogo && h('span', { class: 'embleme' }, h('img', { src: `/api/series/${encodeURIComponent(r.mainSetId)}/logo`, alt: '' })), h('span', {}, r.mainSetName)];
  // La page déjà rangée par série : c'est ce qu'on voit là où le JavaScript ne tourne pas, comme l'aperçu d'un fichier sur iPhone.
  const zone = h('div', { id: 'zone', class: 'par-serie' }, series.map(([cle, s]) => h('section', { class: 'rangee-groupe' }, h('div', { class: 'titre-ere' }, h('h2', {}, h('span', { class: 'nom-groupe', 'data-serie': cle }, titreSerie(s)))),
    h('ul', { class: 'pochettes' }, rangs(rows.filter((r) => r.mainSetId === cle).sort(TRIS.serie[1])).map((i) => pochettes[i])))));
  const bilan = (v) => h('div', { 'data-bilan': v.cle }, lignesBilan(v.totals, v.doublons, prix, true, { plus: [
    !v.cle && scelles && h('p', { class: 'discret' }, `Avec ${itemsScelles(scelles.totals.copies)}`, prix && scelles.totals.value > 0 && [' : ', h('a', { href: '#scelles', class: 'nombre' }, euros(v.totals.value + scelles.totals.value))], !(prix && scelles.totals.value > 0) && '.')] }));
  if (scelles) zone.append(h('h2', { class: 'titre-scelles' }, 'Items scellés'), ...scelles.zone.childNodes); // caché dès que les volets sont là
  const reserve = h('div', {}, scelles && [...scelles.reserve.childNodes], h('table', {}, teteListe(prix), h('tbody', {}, enListe)), infos, etiquettes, vues.map(bilan),
    vues.filter((v) => v.binder).map((v) => { const l = logoClasseur(v.binder); l?.setAttribute('data-logo', v.cle); return l; }),
    raretes.map(([cle, r]) => [h('span', { class: 'nom-groupe', 'data-rarete': cle }, h('span', { class: 'embleme' }, rarete(r.rarity).symbole()), h('span', {}, rarete(r.rarity).nom)), h('span', { 'data-symbole': cle }, rarete(r.rarity).symbole())]));

  return {
    titre, zone, reserve, description: `${[rows.length && `${pluriel(totals.copies, 'carte')} Pokémon`, scelles && itemsScelles(scelles.totals.copies)].filter(Boolean).join(' et ')}${prix ? `, ${euros((totals.value ?? 0) + (scelles?.totals.value ?? 0))}` : ''}`,
    entete: h('div', { id: 'entete', class: 'entete' }, h('div', {}, h('h1', {}, titre), vues.length ? bilan(vues[0]) : scelles.bilan())),
    donnees: {
      scelles: scelles && { ...scelles.donnees, titre: rows.length ? scelles.donnees.titre : titre },
      groupe: memo.groupe,
      cartes: rows.map((r) => ({ texte: `${r.name} ${r.number} ${r.setName}`, serie: r.mainSetId, rarete: rarete(r.rarity).cle, n: r.qty, gradee: r.graded, ...(prix && r.price && { montant: r.price.amount }) })),
      tris: Object.entries(TRIS).filter(([id]) => prix || !['hausse', 'baisse', 'valeur'].includes(id)).map(([id, [nom, ordre]]) => [id, nom, rangs([...rows].sort(ordre))]),
      groupes: { serie: series.map(([cle]) => cle), rarete: raretes.map(([cle]) => cle) },
      series: series.map(([cle, r]) => [cle, r.mainSetName]).sort((a, b) => a[1].localeCompare(b[1], 'fr')),
      raretes: Object.fromEntries(raretes.map(([cle, r]) => [cle, rarete(r.rarity).nom])),
      vues: vues.map((v) => ({ cle: v.cle, titre: v.titre, compte: v.compte, classeur: v.binder?.color, cartes: rangs(v.rows), devant: v.binder ? rangs([...v.rows].sort(TRIS.valeur[1]).slice(0, 4)) : undefined })),
    },
  };
}

const itemsScelles = (n) => `${pluriel(n, 'item')} scellé${n > 1 ? 's' : ''}`;
const LIENS = 'liens-partage'; // adresse et clé de chaque page mise en ligne, gardées sur ce PC pour la mettre à jour ou la retirer
const lireLiens = () => { try { return JSON.parse(localStorage.getItem(LIENS)) ?? {}; } catch { return {}; } };

/** Envoie à un ami la page « Ma collection », à consulter seulement. Elle n'est mise en ligne que si l'utilisateur crée un lien. */
function partager(contenu, nomParDefaut) {
  const { rows, totals, binder } = contenu;
  const cle = binder ? `classeur-${binder.id}` : contenu.doublons ? 'doublons' : 'collection';
  const nom = h('input', { type: 'text', maxlength: 60, value: (cle === 'collection' && localStorage.getItem('titre-partage')) || nomParDefaut, oninput: () => { if (cle === 'collection') localStorage.setItem('titre-partage', nom.value.trim()); clearTimeout(attente); attente = setTimeout(preparer, 600); } });
  const prix = h('input', { type: 'checkbox', checked: localStorage.getItem('prix-partage') !== 'non', onchange: () => { localStorage.setItem('prix-partage', prix.checked ? 'oui' : 'non'); preparer(); } });
  const avecScelles = h('input', { type: 'checkbox', checked: contenu.surScelles || localStorage.getItem('scelles-partage') !== 'non', onchange: () => { localStorage.setItem('scelles-partage', avecScelles.checked ? 'oui' : 'non'); preparer(); } });
  const titre = () => nom.value.trim() || nomParDefaut;
  const phrase = () => (binder ? `Regarde mon classeur Pokémon « ${titre()} »` : contenu.doublons ? 'Regarde mes cartes Pokémon en double' : 'Regarde ma collection Pokémon');
  const fichier = (suite) => `${titre().replace(/[\\/:*?"<>|]/g, ' ')}.${suite}`;
  const vue = h('div', { class: 'apercu-partage' }, h('p', { class: 'discret' }, 'Préparation de la page…'));
  const dit = h('p', { class: 'petit', role: 'status' });
  const zoneLien = h('section', { class: 'envoi-partage' });
  const avancer = (i, total) => { dit.textContent = `Préparation des cartes : ${i} sur ${total}`; };
  let attente;
  let tour = 0;
  let page = null;
  let empreinte = null;
  let occupe = false;

  const activer = () => { for (const b of partage.querySelectorAll('.envoi-partage button')) b.disabled = occupe || !page; };
  const lien = () => { const l = lireLiens()[cle]; return l && (l.garde || !l.expires || new Date(l.expires) > new Date()) ? l : null; };
  const noter = (l) => { const tous = lireLiens(); if (l) tous[cle] = l; else delete tous[cle]; localStorage.setItem(LIENS, JSON.stringify(tous)); };

  const fabriquer = async (moi) => {
    const montrerPrix = prix.checked;
    const scelles = contenu.scelles && (avecScelles.checked || !rows.length) ? await morceauxScelles(montrerPrix) : null;
    await api('POST', '/api/partage/images', { ids: [...new Set(rows.map((r) => r.cardId))] });
    const neuve = await composerPage(rows, { numero, avancer, scelles: scelles?.tout, monter: (visuels) => morceauxPage(contenu, titre(), montrerPrix, visuels, scelles) });
    const octets = await neuve.arrayBuffer();
    const trace = [...new Uint8Array(await crypto.subtle.digest('SHA-256', octets))].map((x) => x.toString(16).padStart(2, '0')).join('');
    if (moi !== tour || !partage.open) return;
    const r = await fetch('/api/partage/page', { method: 'POST', headers: { 'Content-Type': 'text/html' }, body: neuve });
    if (!r.ok) throw new Error((await r.json()).error);
    if (moi !== tour || !partage.open) return;
    [page, empreinte] = [neuve, trace];
    vue.replaceChildren(h('iframe', { src: `/api/partage/page?${moi}${contenu.surScelles ? '#scelles' : ''}`, title: 'Ce que ton ami verra' }));
    dit.textContent = '';
    dessinerLien();
  };
  const preparer = essayer(async () => {
    const moi = ++tour;
    page = null;
    dessinerLien();
    try { await fabriquer(moi); } catch (e) {
      if (moi !== tour) return;
      dit.textContent = '';
      vue.replaceChildren(h('p', { class: 'discret' }, 'La page n’a pas pu être préparée. Ferme cette fenêtre et réessaie.'));
      throw e;
    }
  });

  const pendant = (texte, faire) => essayer(async () => {
    occupe = true;
    activer();
    dit.textContent = texte;
    try { dit.textContent = (await faire()) ?? ''; } catch (e) { dit.textContent = ''; throw e; } finally { occupe = false; if (partage.open) dessinerLien(); }
  });
  const mettreEnLigne = pendant('Mise en ligne de la page…', async () => {
    const ancien = lien();
    const neuf = await api('POST', '/api/partage/lien', ancien ? { slug: ancien.slug, claimToken: ancien.claimToken } : {});
    const meme = ancien?.slug === neuf.slug;
    noter({ ...(meme && ancien), ...neuf, claimUrl: neuf.claimUrl ?? (meme ? ancien.claimUrl : null), expires: neuf.expires ?? (meme ? ancien.expires : new Date(Date.now() + 864e5).toISOString()), empreinte });
    return meme ? 'Ton lien est à jour. Ton ami verra la nouvelle page dans quelques secondes.' : 'Ton lien est prêt. Choisis où l’envoyer.';
  });
  const retirer = pendant('Retrait de la page…', async () => {
    const l = lien();
    await api('POST', '/api/partage/retirer', { slug: l.slug, claimToken: l.claimToken });
    noter(null);
    return 'La page est retirée. Dans quelques secondes, son lien ne montrera plus ta collection.';
  });
  const copier = async (texte) => { try { await navigator.clipboard.writeText(texte); } catch { throw new Error('Le lien n’a pas pu être copié. Sélectionne-le et fais Ctrl+C.'); } };

  function dessinerLien() {
    const l = lien();
    const message = l && `${phrase()} : ${l.url}`;
    const envoyer = ([site, facon, url]) => h('button', { class: 'bouton', type: 'button', onclick: essayer(async () => {
      if (facon === 'coller') await copier(message);
      open(url(message, titre()), '_blank', 'noopener');
      dit.textContent = facon === 'coller' ? `Message copié. Dans ${site}, choisis la personne, puis fais Ctrl+V.` : `${site} s’ouvre avec le message déjà écrit : choisis la personne et envoie.`;
    }) }, site);
    const autre = navigator.canShare?.({ url: 'https://here.now', text: 'x' }) && h('button', { class: 'bouton', type: 'button', onclick: essayer(async () => {
      try { await navigator.share({ title: titre(), text: phrase(), url: l.url }); } catch (e) { if (e.name !== 'AbortError') throw new Error('Windows n’a pas pu ouvrir le partage. Copie le lien et colle-le dans ton message.'); }
    }) }, 'Autre application…');
    const quand = l?.expires && new Date(l.expires).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
    zoneLien.replaceChildren(h('h3', {}, 'Envoyer à quelqu’un'), ...(!l ? [
      h('p', { class: 'petit discret' }, 'Ta page est mise en ligne pendant 24 heures chez here.now, un hébergeur gratuit. Toute personne qui a le lien peut la voir.'),
      h('button', { class: 'bouton fort', type: 'button', onclick: mettreEnLigne }, 'Créer le lien'),
    ] : page && l.empreinte !== empreinte ? [
      h('p', { class: 'petit' }, 'Ton lien montre une version plus ancienne de cette page.'),
      h('button', { class: 'bouton fort', type: 'button', onclick: mettreEnLigne }, 'Mettre le lien à jour'),
      h('p', { class: 'petit' }, h('button', { class: 'lien', type: 'button', onclick: retirer }, 'Retirer la page')),
    ] : [
      h('div', { class: 'lien-partage' }, h('input', { type: 'text', readonly: true, value: l.url, 'aria-label': 'Lien de la page', onfocus: (e) => e.target.select() }), h('button', { class: 'bouton', type: 'button', onclick: essayer(async () => { await copier(l.url); dit.textContent = 'Lien copié.'; }) }, 'Copier')),
      h('div', { class: 'outils' }, RESEAUX.map(envoyer), autre),
      h('p', { class: 'petit discret' }, l.garde ? 'Si tu as enregistré la page sur here.now, le lien n’expire plus. ' : `Le lien marche jusqu’au ${quand}. `,
        !l.garde && l.claimUrl && [h('a', { href: l.claimUrl, target: '_blank', rel: 'noopener', onclick: () => { noter({ ...l, garde: true }); setTimeout(dessinerLien); } }, 'Le garder plus longtemps'), ' (avec un compte here.now gratuit).']),
      h('p', { class: 'petit' }, h('button', { class: 'lien', type: 'button', onclick: retirer }, 'Retirer la page')),
    ]));
    activer();
  }

  const enregistrerPage = () => { telecharger(page, fichier('html')); dit.textContent = `Fichier enregistré dans tes téléchargements (${(page.size / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo). Joins-le à un mail ou à un message Discord. Instagram ne prend pas les fichiers : utilise le lien.`; };
  const enregistrerImage = pendant('Préparation de l’image…', async () => {
    const triees = [...rows].sort((a, b) => GROUPES.serie.ordre(a, b) || a.number.localeCompare(b.number, 'fr', { numeric: true }));
    const toile = await composerImage(triees, { titre: titre(), numero, avancer, sous: [pluriel(totals.copies, 'carte'), prix.checked && euros(totals.value)].filter(Boolean).join(', '), prix: prix.checked ? (r) => (r.price ? euros(r.price.amount) : '') : null });
    telecharger(await enImage(toile, 'image/jpeg', 0.9), fichier('jpg'));
    return 'Image enregistrée dans tes téléchargements.';
  });

  partage.replaceChildren(h('button', { class: 'fermer', type: 'button', onclick: () => partage.close(), 'aria-label': 'Fermer' }, '×'),
    h('div', { class: 'partager' }, vue, h('div', { class: 'reglages-partage' }, h('h2', {}, 'Partager'), h('p', { class: 'petit discret' }, 'Ton ami voit ta collection comme toi, sans pouvoir la modifier.'),
      h('label', { class: 'champ' }, 'Titre', nom), h('label', { class: 'case' }, prix, 'Montrer les prix'), contenu.scelles > 0 && rows.length > 0 && h('label', { class: 'case' }, avecScelles, 'Montrer mes items scellés'), zoneLien,
      h('section', { class: 'envoi-partage' }, h('h3', {}, 'Sans mettre en ligne'), h('div', { class: 'outils' },
        h('button', { class: 'bouton', type: 'button', onclick: enregistrerPage }, 'Enregistrer la page'), rows.length > 0 && h('button', { class: 'bouton', type: 'button', onclick: enregistrerImage }, contenu.scelles > 0 ? 'Enregistrer une image des cartes' : 'Enregistrer une image'))),
      dit)));
  partage.addEventListener('close', () => { tour++; clearTimeout(attente); vue.replaceChildren(); oublier(); }, { once: true });
  partage.showModal();
  preparer();
}
// Le site qui héberge les pages partagées n'accepte que le PC.
const boutonPartager = (lire, nom) => !MOBILE && h('button', { class: 'bouton', type: 'button', onclick: essayer(async () => partager(await lire(), nom)) }, 'Partager');

async function pageClasseurs() {
  const { rows, doubles, binders } = await api('GET', '/api/collection');
  const nouveau = h('button', { class: 'bouton fort', type: 'button', onclick: creerClasseur }, 'Nouveau classeur');
  const bloc = (b) => {
    const cartes = rows.filter((r) => r.binders.includes(b.id)).sort((x, y) => (y.price?.amount ?? 0) - (x.price?.amount ?? 0));
    const valeur = cartes.reduce((s, r) => s + (r.price?.amount ?? 0) * r.qty, 0);
    return h('li', { class: 'classeur', style: `--classeur:${b.color}` },
      h('a', { href: `#/collection/classeur-${b.id}` }, h('span', { class: 'page', 'aria-hidden': 'true' }, [0, 1, 2, 3].map((i) => h('span', { class: 'poche' }, cartes[i] && visuel(cartes[i])))),
        h('span', { class: 'titre-classeur' }, logoClasseur(b), h('strong', {}, b.name)), h('span', { class: 'petit discret nombre' }, cartes.length ? `${pluriel(cartes.reduce((s, r) => s + r.qty, 0), 'carte')}${valeur ? `, ${euros(valeur)}` : ''}` : 'Vide')),
      h('div', { class: 'actions' }, h('button', { class: 'lien petit', type: 'button', onclick: () => modifierClasseur(b), 'aria-label': `Modifier ${b.name} : nom, couleur et logo` }, 'Modifier'), h('button', { class: 'lien petit', type: 'button', onclick: () => supprimerClasseur(b), 'aria-label': `Supprimer ${b.name}` }, 'Supprimer')));
  };
  return [h('div', { class: 'entete' }, h('div', {}, h('h1', { class: 'lecteur' }, 'Classeurs'), h('p', { class: 'discret' }, 'Range tes cartes comme tu veux. Une même carte peut être dans plusieurs classeurs.')), nouveau),
    h('div', { class: 'barre-outils' }, ongletsCollection('classeurs', doubles, binders.length)),
    binders.length ? h('ul', { class: 'classeurs' }, binders.map(bloc)) : h('div', { class: 'vide' }, h('p', {}, 'Tu n’as pas encore de classeur. Crées-en un, donne-lui un nom, une couleur et un logo, puis choisis les cartes à y ranger.'))];
}

/** Ce qui est écrit sous une carte. Sans `prix`, rien de ce qui touche à sa valeur. */
const legende = (r, prix = true) => h('div', { class: 'legende' }, h('span', { class: 'nom' }, r.name), prix && h('span', { class: `nombre${r.price ? '' : ' sans-prix'}` }, r.price ? euros(r.price.amount) : 'Pas de prix'),
  h('span', { class: 'suite' }, symboleRarete(r), numero(r)),
  prix && (r.graded && r.price && r.price.source !== 'gradee' ? h('span', { class: 'evolution', title: 'Aucune vente connue pour cette note' }, 'Prix loose') : evolutionCourte(r.evolution)), h('span', { class: 'suite de-quelle-serie', title: r.setName }, r.setName));

const teteListe = (prix = true) => h('thead', {}, h('tr', {}, ['Carte', 'Série', 'Version', 'État', 'Loose ou gradée'].map((x) => h('th', {}, x)), ['Qté', ...(prix ? ['Prix unitaire', 'Sur 1 mois'] : [])].map((x) => h('th', { class: 'droite' }, x)), prix && h('th', {}, 'Source')));

const lignesBilan = (t, doublons, prix = true, pourAmi = false, { plus = [], precision } = {}) => [
  prix && h('div', { class: 'bilan nombre' }, h('strong', {}, euros(t.value)), t.pct !== null && h('span', {}, tendance({ pct: t.pct }), ' sur 1 mois')),
  h('p', { class: 'discret' }, `${pluriel(t.cards, 'carte')} différente${t.cards > 1 ? 's' : ''}, ${pluriel(t.copies, 'exemplaire')}${doublons ? `, dont ${t.copies - t.cards} en trop${pourAmi ? '' : ' si tu gardes chaque carte une fois'}` : ''}`),
  ...plus,
  prix && aPropos(t.pct !== null && `L’évolution est calculée sur ${pluriel(t.compared, 'exemplaire')}.`, t.priced < t.copies && `${t.priced} sur ${pluriel(t.copies, 'exemplaire')} ont un prix.`, precision)].filter(Boolean);

async function pageCollection(vue = '') {
  if (vue === 'classeurs') return pageClasseurs();
  const doublons = vue === 'doublons';
  const numeroClasseur = Number(/^classeur-(\d+)$/.exec(vue)?.[1]) || null;
  const lireCollection = () => api('GET', `/api/collection${doublons ? '?doublons=1' : numeroClasseur ? `?classeur=${numeroClasseur}` : ''}`);
  let { rows, totals: t, doubles, binder, binders, sealed: scelles } = await lireCollection();
  const ici = location.hash;
  const onglets = (n) => ongletsCollection(binder ? 'classeurs' : vue, n, binders.length);
  const outilsClasseur = binder && h('div', { class: 'outils' }, h('button', { class: 'bouton fort', type: 'button', onclick: () => remplirClasseur(binder) }, 'Choisir les cartes'),
    rows.length > 0 && boutonPartager(() => ({ rows, totals: t, binder }), binder.name), h('button', { class: 'bouton', type: 'button', onclick: () => modifierClasseur(binder) }, 'Modifier'), h('button', { class: 'bouton', type: 'button', onclick: () => supprimerClasseur(binder) }, 'Supprimer'));
  if (!rows.length && binder) {
    return [h('div', { class: 'entete du-classeur', style: `--classeur:${binder.color}` }, h('div', { class: 'titre-classeur' }, logoClasseur(binder), h('h1', {}, binder.name)), outilsClasseur), h('div', { class: 'barre-outils' }, onglets(doubles)), h('div', { class: 'vide' }, h('p', {}, 'Ce classeur est vide. Clique sur « Choisir les cartes » pour y ranger celles de ta collection.'))];
  }
  if (!rows.length && doublons) {
    return [h('h1', { class: 'lecteur' }, 'Doublons'), h('div', { class: 'barre-outils' }, onglets(0)), h('div', { class: 'vide' }, h('p', {}, 'Tu n’as aucune carte en double. Une carte apparaît ici dès que tu en as deux exemplaires ou plus.'))];
  }
  if (!rows.length) {
    return [h('h1', { class: 'lecteur' }, 'Ma collection'), h('div', { class: 'vide' }, h('p', {}, `Ta collection est vide. ${MOBILE ? 'Ouvre' : 'Ajoute une photo de tes cartes, ou ouvre'} une série et clique sur « Ajouter » sous celles que tu as : elles apparaîtront ici avec leur prix.`), h('div', { class: 'outils' }, boutonPhoto(), h('a', { class: 'bouton', href: '#/series' }, 'Voir les séries')))];
  }
  const zone = h('div');
  const bilan = h('div');
  const sousTotaux = [];
  const barre = h('div');
  const dessinerBilan = () => { for (const f of sousTotaux) f(); barre.replaceChildren(onglets(doubles)); redireBilan(bilan, lignesBilan(t, doublons, true, false, {
    plus: scelles?.copies && !doublons && !binder ? [h('p', { class: 'discret' }, scelles.value ? [`Avec tes ${pluriel(scelles.copies, 'item')} scellé${scelles.copies > 1 ? 's' : ''} : `, h('a', { href: '#/collection-scelles', class: 'nombre' }, euros(t.value + scelles.value))] : h('a', { href: '#/collection-scelles' }, `${pluriel(scelles.copies, 'item')} scellé${scelles.copies > 1 ? 's' : ''}, sans prix`))] : [],
    precision: rows.some((r) => r.graded && r.price?.source !== 'gradee') && 'Certaines cartes gradées sont comptées au prix de la carte loose, faute de vente connue pour leur note. Tu peux en noter une dans leur fiche.' })); };
  const relire = async () => {
    ({ rows, totals: t, doubles } = await lireCollection());
    if (!rows.length) return void afficher();
    dessinerBilan();
    dessiner();
  };
  const quantite = (r, montrer) => compteur({
    n: r.qty,
    nom: r.name,
    montrer,
    async enregistrer(n) {
      const chemin = `/api/exemplaires/${r.itemId}`;
      if (n) await api('PATCH', chemin, { qty: n });
      else {
        const { removed } = await api('DELETE', chemin);
        annoncerRetrait(r.name, [removed], () => { if (location.hash === ici) afficher(true); });
      }
      r.qty = n;
      if (doublons) {
        const avant = rows.length;
        await relire();
        if (n && rows.length < avant) annoncer(`${r.name} n’est plus en double.`);
        return;
      }
      ({ totals: t, doubles } = await lireCollection());
      if (n) return dessinerBilan();
      rows = rows.filter((x) => x !== r);
      if (!rows.length) return void afficher();
      dessinerBilan();
      dessiner();
    },
  });
  const sortir = (r) => essayer(async () => {
    const ranger = (sens) => api('POST', `/api/classeurs/${binder.id}/cartes`, { [sens]: [r.itemId] });
    await ranger('remove');
    await relire();
    annoncer(`${r.name} n’est plus dans « ${binder.name} ». Elle reste dans ta collection.`, { nom: 'Annuler', faire: essayer(async () => { await ranger('add'); if (location.hash === ici) afficher(true); }) });
  });
  const grader = (r) => gradation(r, essayer(async (champs) => {
    await enregistrerGradation(r, champs);
    await relire();
  }));
  const series = [...new Map(rows.map((r) => [r.mainSetId, r.mainSetName]))].sort((a, b) => a[1].localeCompare(b[1], 'fr'));
  if (!series.some(([id]) => id === memo.serie)) memo.serie = '';
  let raretes;
  const effacerFiltres = () => { Object.assign(memo, { etat: 'toutes', serie: '', texte: '' }); memo.cachees.clear(); champ.value = ''; filtres.remplir(); dessiner(); };
  const filtres = menuReglages('Filtres', () => {
    raretes = listeRaretes(() => rows, memo.cachees, () => dessiner());
    return [reglage('Cartes', choix([['toutes', 'Toutes'], ['loose', 'Loose'], ['gradees', 'Gradées']], memo.etat, (v) => { memo.etat = v; dessiner(); })),
      reglage('Série', h('select', { 'aria-label': 'Série', onchange: (e) => { memo.serie = e.target.value; dessiner(); } }, [['', 'Toutes les séries'], ...series].map(([v, n]) => h('option', { value: v, selected: v === memo.serie }, n)))),
      reglage('Rareté', raretes.el),
      h('button', { type: 'button', class: 'bouton', onclick: effacerFiltres }, 'Enlever les filtres')];
  }, () => (memo.etat !== 'toutes') + Boolean(memo.serie) + rows.some((r) => memo.cachees.has(r.rarity ?? '')));
  const affichage = menuReglages('Affichage', () => [
    reglage('Présentation', choix([['pochettes', 'Cartes'], ['liste', 'Liste']], memo.vue, (v) => { memo.vue = v; dessiner(); })),
    reglage('Ranger par', choix([['serie', 'Série'], ['rarete', 'Rareté'], ['aucun', 'Sans groupe']], memo.groupe, (v) => { memo.groupe = v; localStorage.setItem('rangement', v); dessiner(); })),
    reglageTaille()]);
  const champ = chercher(binder ? 'Chercher dans ce classeur' : 'Chercher dans ma collection', memo.texte, (v) => { memo.texte = v; dessiner(); });
  const dessiner = () => {
    raretes.resumer();
    filtres.montrer();
    zone.className = memo.groupe === 'serie' ? 'par-serie' : '';
    sousTotaux.length = 0;
    const liste = rows.filter((r) => (memo.etat === 'toutes' || (memo.etat === 'gradees') === r.graded) && (!memo.serie || r.mainSetId === memo.serie) && !memo.cachees.has(r.rarity ?? '') && sansAccent(`${r.name} ${r.number} ${r.setName}`).includes(sansAccent(memo.texte))).sort(TRIS[memo.tri][1]);
    if (!liste.length) return zone.replaceChildren(h('div', { class: 'vide' }, h('p', {}, binder ? 'Aucune carte de ce classeur ne correspond.' : 'Aucune carte de ta collection ne correspond.'), h('button', { type: 'button', class: 'bouton', onclick: effacerFiltres }, 'Tout afficher')));
    const nom = (r) => h('button', { class: 'lien', onclick: () => ouvrir(r.cardId, r.itemId) }, r.name);
    const par = GROUPES[memo.groupe];
    const groupes = par ? [...Map.groupBy(liste, par.cle).values()].sort((a, b) => par.ordre(a[0], b[0])) : [liste];
    const resume = (cartes) => {
      const el = h('span', { class: 'petit discret nombre' });
      const calculer = () => {
        const valeur = cartes.reduce((s, r) => s + (r.price?.amount ?? 0) * r.qty, 0);
        el.textContent = `${pluriel(cartes.reduce((s, r) => s + r.qty, 0), 'carte')}${valeur ? `, ${euros(valeur)}` : ''}`;
      };
      sousTotaux.push(calculer);
      calculer();
      return el;
    };
    const pochettes = (cartes) => h('ul', { class: 'pochettes' }, cartes.map((r) => {
        const badge = h('span', { class: 'badge', 'aria-hidden': 'true' });
        const compte = quantite(r, (n) => { badge.textContent = n; badge.hidden = n < 2; });
        return h('li', { class: 'pochette' },
        gestes(h('div', { class: 'boite' }, h('button', { class: 'carte possedee rangee', onclick: () => agrandir(r), 'aria-label': `Agrandir ${r.name}` }, visuel(r, 'high'), badge), binder ? croix(r.name, sortir(r), 'de ce classeur') : croix(r.name, () => compte.vouloir(0)), h('div', { class: 'barre' }, compte.el, h('button', { class: 'appareil', type: 'button', title: r.scan ? 'Changer ma photo' : 'Mettre ma photo', 'aria-label': `${r.scan ? 'Changer' : 'Mettre'} ma photo de ${r.name}`, onclick: () => choisirPhoto(r, relire) }, appareil()))), compte),
        legende(r));
      }));
    zone.replaceChildren(...(memo.vue === 'pochettes'
      ? groupes.map((cartes) => (par ? h('section', { class: 'rangee-groupe' }, h('div', { class: 'titre-ere' }, h('h2', {}, par.titre(cartes[0])), resume(cartes)), pochettes(cartes)) : pochettes(cartes)))
      : [h('div', { class: 'cadre' }, h('table', {}, teteListe(),
        groupes.map((cartes) => h('tbody', {}, par && h('tr', { class: 'ligne-groupe' }, h('th', { colspan: 9, scope: 'rowgroup' }, h('div', {}, h('span', { class: 'nom-groupe' }, par.titre(cartes[0])), resume(cartes)))), cartes.map((r) => h('tr', {}, h('td', {}, symboleRarete(r), nom(r), ' ', h('span', { class: 'discret nombre' }, numero(r))), h('td', {}, r.setName), h('td', {}, r.versionLabel || '…'), h('td', {}, r.graded ? '–' : r.condition), h('td', {}, grader(r)),
          h('td', { class: 'droite' }, quantite(r).el), h('td', { class: 'droite nombre' }, r.price ? euros(r.price.amount) : '–'), h('td', { class: 'droite nombre' }, r.price ? tendance(r.evolution) : '–'), h('td', { class: 'petit' }, source(r.price), r.graded && r.price && r.price.source !== 'gradee' && ', carte loose')))))))]));
  };
  dessiner();
  dessinerBilan();
  return [h('div', { class: `entete${binder ? ' du-classeur' : ''}`, style: binder && `--classeur:${binder.color}` }, h('div', {}, binder ? h('div', { class: 'titre-classeur' }, logoClasseur(binder), h('h1', {}, binder.name)) : h('h1', { class: 'lecteur' }, doublons ? 'Doublons' : 'Ma collection'), bilan,
    !MOBILE && !etat.valo.hasKey && h('p', { class: 'petit' }, 'Prix eBay et Vinted pas encore activés. ', h('a', { href: '#/reglages/ebay' }, 'Les activer'))),
    outilsClasseur ?? h('div', { class: 'outils' }, h('a', { href: '#/statistiques/collection' }, 'Hausses et baisses'), boutonPartager(() => ({ rows, totals: t, doublons, binders: doublons ? null : binders, scelles: doublons ? 0 : scelles?.copies ?? 0 }), doublons ? 'Mes doubles' : 'Ma collection'), boutonPhoto())),
  h('div', { class: 'barre-outils' }, barre,
    h('div', { class: 'fin' }, champ, trierPar(TRIS, memo.tri, (v) => { memo.tri = v; dessiner(); }), filtres.el, affichage.el)),
  zone];
}

// --- Ajout depuis une photo --------------------------------------------------

const photos = []; // gardées jusqu'à la fermeture de l'onglet, la plus récente en premier
let lecture = Promise.resolve();

const selecteur = h('input', { type: 'file', accept: 'image/*', multiple: true, onchange: () => { recevoir([...selecteur.files]); selecteur.value = ''; } });
const boutonPhoto = (nom = 'Ajouter depuis une photo') => !MOBILE && h('button', { class: 'bouton fort', type: 'button', onclick: () => selecteur.click() }, nom);

function recevoir(fichiers) {
  if (!fichiers.length) return;
  for (const f of fichiers) {
    const p = { nom: f.name, etat: 'lecture', cartes: [], el: h('section', { class: 'photo' }) };
    photos.unshift(p);
    dessinerPhoto(p);
    lecture = lecture.then(() => lire(p, f));
  }
  if (dialog.open) dialog.close();
  if (location.hash === '#/photo') afficher(); else location.hash = '#/photo';
}

/** Redresse la photo et la réduit si elle est énorme. */
async function preparer(fichier, max = 6000) {
  let image;
  try { image = await createImageBitmap(fichier, { imageOrientation: 'from-image' }); } catch {
    throw new Error('Ce fichier ne s’ouvre pas comme une image. Si la photo vient d’un iPhone (format HEIC), enregistre-la d’abord en JPG.');
  }
  const k = Math.min(1, max / Math.max(image.width, image.height));
  const toile = h('canvas', { width: Math.round(image.width * k), height: Math.round(image.height * k) });
  const c = toile.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, toile.width, toile.height);
  c.drawImage(image, 0, 0, toile.width, toile.height);
  image.close();
  return toile;
}

async function enJpg(toile, qualite = 0.93) {
  const jpg = await new Promise((r) => toile.toBlob(r, 'image/jpeg', qualite));
  if (!jpg) throw new Error('Cette image est trop grande pour être lue.');
  return jpg;
}

async function lire(p, fichier) {
  try {
    const jpg = await enJpg(await preparer(fichier));
    p.url = URL.createObjectURL(jpg);
    dessinerPhoto(p);
    const r = await fetch('/api/reconnaitre', { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: jpg })
      .catch(() => { throw new Error('L’application est arrêtée. Relance-la avec le raccourci « ColleMon ».'); });
    const lu = await r.json();
    if (!r.ok) throw new Error(lu.error);
    lu.cards.forEach((c, i) => {
      const repere = { n: i + 1, x: c.x, y: c.y };
      const double = c.sure && p.cartes.find((x) => x.carte?.id === c.candidates[0].id);
      if (double) double.reperes.push(repere);
      else p.cartes.push({ reperes: [repere], candidats: c.candidates, carte: c.sure ? c.candidates[0] : null });
    });
    for (const x of p.cartes) if (x.carte) await ranger(x, x.carte);
    p.etat = 'fini';
  } catch (e) {
    p.etat = 'erreur';
    p.message = e.message;
  }
  dessinerPhoto(p);
  if (location.hash.startsWith('#/collection')) afficher(true);
}

/** Ajoute la carte, sauf si elle est déjà dans la collection : une photo envoyée deux fois ne crée pas de doubles. */
async function ranger(x, carte) {
  const [c] = await api('GET', `/api/apercus?ids=${encodeURIComponent(carte.id)}`);
  x.itemId = null;
  if (!c.owned) {
    x.itemId = (await api('POST', '/api/exemplaires', { cardId: c.id, qty: x.reperes.length })).itemId;
    c.owned = x.reperes.length;
  }
  x.carte = c;
}

/** Retire seulement ce que la photo avait ajouté. */
async function defaire(x) {
  if (!x.itemId) return;
  const liste = await api('GET', `/api/cartes/${encodeURIComponent(x.carte.id)}/exemplaires`);
  if (liste.some((i) => i.itemId === x.itemId)) await api('DELETE', `/api/exemplaires/${x.itemId}`);
  x.itemId = null;
}

function dessinerPhoto(p) {
  const pastilles = (x) => x.reperes.map((r) => h('span', { class: `repere${x.carte ? '' : ' doute'}` }, r.n));
  const agir = (fn) => essayer(async () => {
    if (p.occupe) return;
    p.occupe = true;
    try { await fn(); } finally { p.occupe = false; dessinerPhoto(p); }
  });
  const vignettes = (x, cartes) => h('ul', { class: 'candidats' }, cartes.map((c) => h('li', {},
    h('button', { type: 'button', onclick: agir(() => ranger(x, c)), 'aria-label': `Choisir ${c.name}, ${numero(c)}, ${c.setName}` }, visuel(c), h('span', {}, numero(c)), h('span', { class: 'discret' }, c.setName)))));
  const rangee = (x) => {
    const li = pochette(x.carte, { serie: x.carte.setName });
    li.prepend(h('div', { class: 'reperes' }, pastilles(x)));
    li.append(h('button', { class: 'lien petit', type: 'button', onclick: agir(async () => { await defaire(x); x.carte = null; }) }, 'Ce n’est pas cette carte'));
    return li;
  };
  const douteuse = (x) => {
    const trouvees = h('div');
    const champ = h('input', { type: 'text', placeholder: 'Nom, numéro ou série', 'aria-label': 'Chercher la bonne carte' });
    return h('div', { class: 'douteuse' }, h('div', { class: 'reperes' }, pastilles(x), h('strong', {}, x.candidats[0].name)),
      vignettes(x, x.candidats),
      h('details', {}, h('summary', {}, 'Elle n’est pas dans la liste'),
        h('form', { class: 'formulaire', onsubmit: essayer(async (e) => {
          e.preventDefault();
          const liste = champ.value.trim() ? await api('GET', `/api/recherche?q=${encodeURIComponent(champ.value.trim())}`) : [];
          trouvees.replaceChildren(liste.length ? vignettes(x, liste.slice(0, 40)) : h('p', { class: 'discret' }, 'Aucune carte trouvée.'),
            liste.length > 40 ? h('p', { class: 'discret' }, 'Seules les 40 premières sont affichées. Ajoute un numéro ou une série pour préciser.') : '');
        }) }, champ, h('button', { class: 'bouton' }, 'Chercher')), trouvees));
  };
  const groupe = (titre, aide, contenu) => h('div', { class: 'groupe' }, h('h3', {}, titre), aide && h('p', { class: 'discret' }, aide), contenu);
  const ajoutees = p.cartes.filter((x) => x.carte && x.itemId);
  const deja = p.cartes.filter((x) => x.carte && !x.itemId);
  const doutes = p.cartes.filter((x) => !x.carte);

  const corps = p.etat === 'lecture' ? h('p', {}, p.url ? 'Lecture des cartes en cours. Compte quelques secondes par photo.' : 'Photo en attente.')
    : p.etat === 'erreur' ? h('p', { class: 'note' }, p.message)
      : !p.cartes.length ? h('p', {}, 'Aucune carte reconnue. Pose les cartes à plat, dans le même sens, sans reflet, et prends la photo de plus près. Le nom de chaque carte doit être lisible.')
        : [doutes.length > 0 && groupe(`${pluriel(doutes.length, 'carte')} à confirmer`, 'Le nom est reconnu, mais plusieurs cartes correspondent. Clique sur la tienne.', doutes.map(douteuse)),
          ajoutees.length > 0 && groupe(`${pluriel(ajoutees.length, 'carte')} ajoutée${ajoutees.length > 1 ? 's' : ''} à ta collection`, null, h('ul', { class: 'pochettes' }, ajoutees.map(rangee))),
          deja.length > 0 && groupe(`${pluriel(deja.length, 'carte')} que tu avais déjà`, 'Rien n’a été ajouté. Si c’est un exemplaire de plus, clique sur +.', h('ul', { class: 'pochettes' }, deja.map(rangee)))];
  p.el.replaceChildren(
    h('div', { class: 'photo-vue' }, p.url && h('div', { class: 'cliche' }, h('img', { src: p.url, alt: `Photo ${p.nom}` }),
      p.cartes.flatMap((x) => x.reperes.map((r) => h('span', { class: `repere${x.carte ? '' : ' doute'}`, style: `left:${r.x * 100}%;top:${r.y * 100}%`, 'aria-hidden': 'true' }, r.n)))),
    h('p', { class: 'petit discret' }, p.nom),
    p.cartes.length > 0 && h('p', { class: 'petit' }, 'Une carte n’a pas de numéro sur la photo ? Elle n’a pas été reconnue : photographie-la seule, ou ajoute-la avec la recherche.'),
    ajoutees.length > 0 && h('button', { class: 'lien petit', type: 'button', onclick: agir(async () => {
      for (const x of ajoutees) await defaire(x);
      p.cartes = p.cartes.filter((x) => !ajoutees.includes(x));
      p.etat = p.cartes.length ? 'fini' : 'erreur';
      p.message = 'Les ajouts de cette photo ont été annulés.';
    }) }, 'Annuler les ajouts de cette photo')),
    h('div', { class: 'photo-cartes' }, corps));
}

async function pagePhoto() {
  const connues = photos.flatMap((p) => p.cartes.filter((x) => x.carte));
  if (connues.length) { // quantités peut-être changées ailleurs entre-temps
    const frais = new Map((await api('GET', `/api/apercus?ids=${[...new Set(connues.map((x) => x.carte.id))].map(encodeURIComponent).join(',')}`)).map((c) => [c.id, c]));
    for (const x of connues) x.carte = frais.get(x.carte.id) ?? x.carte;
    photos.forEach(dessinerPhoto);
  }
  return [h('div', { class: 'entete' }, h('div', {}, h('a', { href: '#/collection', class: 'petit' }, 'Ma collection'), h('h1', {}, 'Ajouter depuis une photo'),
    h('p', { class: 'discret' }, 'Choisis une ou plusieurs photos, ou fais-les glisser dans cette page. Les cartes reconnues sont ajoutées à ta collection, en version courante : change la version dans la fiche si la tienne est une reverse. Les photos restent sur ce PC.')),
  boutonPhoto(photos.length ? 'Choisir d’autres photos' : 'Choisir des photos')),
  photos.map((p) => p.el)];
}

// Une photo peut être déposée sur n'importe quelle page.
const avecFichiers = (e) => e.dataTransfer?.types.includes('Files');
addEventListener('dragover', (e) => { if (avecFichiers(e)) { e.preventDefault(); document.body.classList.add('depot'); } });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('depot'); });
addEventListener('drop', (e) => {
  if (!avecFichiers(e)) return;
  e.preventDefault();
  document.body.classList.remove('depot');
  if (recadrage.open) return void recadrer(photoDe, e.dataTransfer.files[0]);
  recevoir([...e.dataTransfer.files]);
});

// --- Ma photo à la place du visuel ---------------------------------------------

const recadrage = $('#recadrage');
let photoDe = null; // { r, apres } : l'exemplaire photographié, et quoi rafraîchir ensuite
const appareil = () => svg('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
  svg('path', { d: 'M3 8h4l2-3h6l2 3h4v11H3z' }), svg('circle', { cx: 12, cy: 13, r: 3.6 }));
const choixPhoto = h('input', { type: 'file', accept: 'image/*', onchange: () => { const [f] = choixPhoto.files; choixPhoto.value = ''; if (f) recadrer(photoDe, f); } });

function choisirPhoto(r, apres) {
  photoDe = { r, apres };
  choixPhoto.click();
}

const enPixels = (toile) => toile.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, toile.width, toile.height);

/** Recadrage : quatre coins à déplacer, l'aperçu se met à jour en direct. */
const recadrer = essayer(async (cible, fichier) => {
  let toile = await preparer(fichier, 2400);
  let pixels = enPixels(toile);
  let genre = cible.r.graded ? 'boitier' : 'carte';
  let coins;

  const vue = h('div', { class: 'cadrage' });
  const trait = svg('polygon', { class: 'contour' });
  const apercu = h('canvas', {});
  const aide = h('p', { class: 'petit discret' });
  const poignees = ['haut gauche', 'haut droit', 'bas droit', 'bas gauche'].map((nom, i) => h('button', { class: 'poignee', type: 'button', 'aria-label': `Coin ${nom} (flèches du clavier pour déplacer)`,
    onpointerdown: (e) => { e.target.setPointerCapture(e.pointerId); },
    onpointermove: (e) => {
      if (!e.target.hasPointerCapture(e.pointerId)) return;
      const b = vue.getBoundingClientRect();
      bouger(i, ((e.clientX - b.left) / b.width) * toile.width, ((e.clientY - b.top) / b.height) * toile.height);
    },
    onkeydown: (e) => {
      const pas = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!pas) return;
      e.preventDefault();
      const k = (toile.width / vue.clientWidth) * (e.shiftKey ? 10 : 1);
      bouger(i, coins[i][0] + pas[0] * k, coins[i][1] + pas[1] * k);
    } }));
  let attente = 0;
  const dessiner = () => {
    trait.setAttribute('points', coins.map(([x, y]) => `${x},${y}`).join(' '));
    poignees.forEach((p, i) => { p.style.left = `${(coins[i][0] / toile.width) * 100}%`; p.style.top = `${(coins[i][1] / toile.height) * 100}%`; });
    attente ||= requestAnimationFrame(() => { attente = 0; remplir(apercu, 260); });
  };
  const bouger = (i, x, y) => { coins[i] = [Math.min(toile.width, Math.max(0, x)), Math.min(toile.height, Math.max(0, y))]; dessiner(); };
  const remplir = (c, largeur) => {
    c.width = largeur;
    c.height = Math.round(largeur / RATIOS[genre]);
    c.getContext('2d').putImageData(new ImageData(redresser(pixels, coins, c.width, c.height), c.width, c.height), 0, 0);
    return c;
  };
  let vus;
  const reperer = (essaiCouche = true) => {
    const k = 320 / Math.max(toile.width, toile.height);
    const petite = h('canvas', { width: Math.round(toile.width * k), height: Math.round(toile.height * k) });
    petite.getContext('2d').drawImage(toile, 0, 0, petite.width, petite.height);
    const petits = enPixels(petite).data;
    vus = trouverCoins(petits, petite.width, petite.height, RATIOS[genre]);
    if (!vus && essaiCouche && trouverCoins(petits, petite.width, petite.height, 1 / RATIOS[genre])) return tourner(1, false); // carte couchée
    coins = vus ? vus.map(([x, y]) => [(x / petite.width) * toile.width, (y / petite.height) * toile.height]) : cadreCentre(toile.width, toile.height, RATIOS[genre]);
    const quoi = genre === 'boitier' ? 'du boîtier' : 'de la carte';
    aide.textContent = vus ? `Les coins ${quoi} ont été repérés. Déplace-les si besoin.` : `Place les quatre points sur les coins ${quoi}.`;
    dessiner();
  };
  const montrer = (essaiCouche) => {
    toile.className = 'cliche-entier';
    const cadre = svg('svg', { viewBox: `0 0 ${toile.width} ${toile.height}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' }, trait);
    vue.style.aspectRatio = `${toile.width} / ${toile.height}`;
    vue.style.setProperty('--forme', toile.width / toile.height);
    vue.replaceChildren(toile, cadre, ...poignees);
    reperer(essaiCouche);
  };
  /** Quarts de tour. Une carte déjà repérée est debout : il ne reste qu'à la mettre à l'endroit, d'un demi-tour. */
  const tourner = (quarts = vus ? 2 : 1, essaiCouche = true) => {
    const t = quarts === 1 ? h('canvas', { width: toile.height, height: toile.width }) : h('canvas', { width: toile.width, height: toile.height });
    const c = t.getContext('2d');
    c.translate(t.width / 2, t.height / 2);
    c.rotate((quarts * Math.PI) / 2);
    c.drawImage(toile, -toile.width / 2, -toile.height / 2);
    toile = t;
    pixels = enPixels(t);
    montrer(essaiCouche);
  };
  const enregistrer = h('button', { class: 'bouton fort', type: 'button', onclick: essayer(async () => {
    enregistrer.disabled = true;
    try {
      const jpg = await enJpg(remplir(h('canvas', {}), 900), 0.9);
      const rep = await fetch(`/api/exemplaires/${cible.r.itemId}/scan?genre=${genre}`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: jpg })
        .catch(() => { throw new Error('L’application est arrêtée. Relance-la avec le raccourci « ColleMon ».'); });
      if (!rep.ok) throw new Error((await rep.json()).error);
      recadrage.close();
      await cible.apres();
    } finally { enregistrer.disabled = false; }
  }) }, 'Enregistrer ma photo');

  recadrage.replaceChildren(h('div', { class: 'recadrer' },
    h('div', {}, h('h2', {}, `Ma photo de ${cible.r.name}`), aide),
    h('div', { class: 'recadrer-corps' }, h('div', { class: 'recadrer-photo' }, vue), h('div', { class: 'recadrer-apercu' }, h('h3', {}, 'Aperçu'), apercu)),
    h('div', { class: 'outils' },
      cible.r.graded && h('div', { class: 'ranger' }, h('span', { class: 'petit discret' }, 'La photo montre'), choix([['boitier', 'Le boîtier entier'], ['carte', 'La carte seule']], genre, (g) => { genre = g; reperer(); })),
      h('button', { class: 'bouton', type: 'button', onclick: () => tourner() }, 'Tourner'),
      h('button', { class: 'bouton', type: 'button', onclick: () => choixPhoto.click() }, 'Autre photo')),
    h('div', { class: 'outils' }, enregistrer, h('button', { class: 'bouton', type: 'button', onclick: () => recadrage.close() }, 'Annuler'))));
  photoDe = cible;
  if (!recadrage.open) recadrage.showModal();
  montrer();
});

const stats = { recent: localStorage.getItem('stats-recent') === 'oui', jours: '30', toutes: '5', collection: '0', scelles: '5', 'mes-scelles': '0' };

const PERIODES = { 7: '7 jours', 30: '1 mois', 90: '3 mois', 180: '6 mois', 365: '1 an' };

const unAn = (s) => `Aucun site ne donne les cotes européennes d’il y a un an, seulement des prix américains de cartes anglaises, trop différents. ColleMon garde donc ses propres relevés : « 1 an » se remplira tout seul${s.yearFrom ? ` à partir du ${jour(s.yearFrom)}` : ''}. En attendant, regarde sur 6 mois.`;

async function pageStatistiques(arg) {
  const portee = ['collection', 'scelles', 'mes-scelles'].includes(arg) ? arg : 'toutes';
  const mienne = portee === 'collection' || portee === 'mes-scelles';
  const scelles = portee === 'scelles' || portee === 'mes-scelles';
  const aller = (articles, miens) => { location.hash = `#/statistiques${articles ? (miens ? '/mes-scelles' : '/scelles') : miens ? '/collection' : ''}`; };
  const zone = h('div');
  const montant = (r) => h('div', { class: 'droite nombre' }, h('strong', {}, tendance({ pct: r.evolution.pct })), h('p', {}, scelles ? prixArticle(r) : euros(r.price.amount)),
    h('p', { class: 'petit discret' }, `${r.change > 0 ? '+' : '−'}${euros(Math.abs(r.change))}`));
  const ligneArticle = (a) => {
    const voir = () => agrandirArticle(a, { ...a.set, jours: stats.jours });
    return h('li', { class: 'mouvement' },
      h('button', { class: 'vue-article', onclick: voir, 'aria-label': `Agrandir ${a.name}` }, imageArticle(a, a.set)),
      h('div', {}, h('button', { class: 'lien nom', onclick: voir }, a.name),
        h('p', { class: 'petit' }, h('a', { class: 'lien discret', href: `#/scelle/${encodeURIComponent(a.set.id)}` }, a.set.name)),
        !a.set.cards && a.set.serie && h('p', { class: 'petit discret' }, a.set.serie),
        (mienne ? a.owned > 1 : a.owned > 0) && h('p', { class: 'petit discret' }, mienne ? pluriel(a.owned, 'exemplaire') : 'Dans ma collection')),
      montant(a));
  };
  const ligne = (r) => (scelles ? ligneArticle(r) : h('li', { class: 'mouvement' },
    h('button', { class: 'carte rangee possedee', onclick: () => agrandir(r), 'aria-label': `Agrandir ${r.name}` }, visuel(r)),
    h('div', {}, h('button', { class: 'lien nom', onclick: () => ouvrir(r.cardId, r.itemId) }, r.name),
      h('p', { class: 'petit discret' }, `${numero(r)}, ${r.setName}`),
      (mienne ? r.qty > 1 : r.owned > 0) && h('p', { class: 'petit discret' }, mienne ? pluriel(r.qty, 'exemplaire') : 'Dans ma collection')),
    montant(r)));
  const colonne = (titre, liste, vide) => h('section', {}, h('h2', {}, titre), liste.length ? h('ol', { class: 'mouvements' }, liste.map(ligne)) : h('p', { class: 'discret' }, vide));
  let tour = 0;
  const charger = essayer(async () => {
    const moi = ++tour;
    const s = await api('GET', `/api/statistiques?portee=${portee}&jours=${stats.jours}&min=${stats[portee]}${stats.recent ? '&recent=1' : ''}`);
    if (moi !== tour) return;
    const duree = `${stats.jours} derniers jours`;
    const passe = PERIODES[stats.jours];
    const attente = !mienne && s.job?.total ? `Première préparation : ${s.job.done.toLocaleString('fr-FR')} cartes sur ${s.job.total.toLocaleString('fr-FR')}. Le classement se complète au fur et à mesure.` : '';
    const recent = stats.recent ? ' Récent : séries sorties après Épée et Bouclier, à partir d’Écarlate et Violet.' : '';
    if (scelles) {
      if (mienne && !s.owned) return zone.replaceChildren(h('div', { class: 'vide' }, h('p', {}, 'Tu n’as pas encore d’item scellé dans ta collection. Ajoute les tiens pour suivre leurs hausses et leurs baisses.'), h('a', { class: 'bouton fort', href: '#/scelles' }, 'Ajouter des items')));
      const vide = !s.ready ? 'La liste des articles scellés n’est pas encore là. Elle se télécharge à l’ouverture de ColleMon, avec une connexion à Internet.'
        : s.since ? (mienne && s.missing.length ? 'Aucun de tes items n’a d’évolution fiable sur cette période.' : 'Aucun article ne correspond à ces critères.')
          : s.loading ? 'Les prix passés se téléchargent. Le classement arrive dans quelques minutes.'
            : stats.jours === '365' ? unAn(s)
              : stats.jours === '7' ? 'ColleMon n’a pas encore de relevé d’il y a 7 jours pour le scellé. Il en garde un par jour : le classement se remplira tout seul d’ici quelques jours. En attendant, regarde sur 1 mois.'
                : `ColleMon n’a pas encore pu récupérer les prix d’il y a ${passe} pour le scellé. Il réessaie tout seul toutes les heures.`;
      const diff = mienne && s.compared ? s.totals.now - s.totals.then : 0;
      zone.replaceChildren(...[s.error].filter(Boolean).map((x) => h('p', { class: 'note' }, x)), ...(s.compared ? [
        mienne && h('p', { class: 'bilan-scelle nombre' }, h('strong', {}, tendance({ pct: s.totals.pct })), ` sur ${passe}, soit ${signer(diff)} pour ${pluriel(s.totals.compared, 'item')} sur ${s.totals.copies}`),
        h('div', { class: 'colonnes' }, colonne('Plus fortes hausses', s.up, 'Aucune hausse sur cette période.'), colonne('Plus fortes baisses', s.down, 'Aucune baisse sur cette période.')),
        h('p', { class: 'petit discret pied' }, `${pluriel(s.compared, 'article')} comparé${s.compared > 1 ? 's' : ''}, cotes Cardmarket du ${jour(s.date)}, toutes langues, face à celles du ${jour(s.since)}.${recent} Les séries d’avant Épée et Bouclier n’y sont que si leur prix français est connu. Une hausse ou une baisse n’apparaît que si les ventes la confirment.`),
      ] : [h('p', { class: 'vide' }, vide)]).filter(Boolean), ...(mienne && s.since && s.missing.length ? [h('details', { class: 'pied', open: !s.compared }, h('summary', {}, `${pluriel(s.missing.length, 'article')} de ta collection sans évolution fiable sur ${passe}`),
        h('ul', { class: 'a-trouver' }, s.missing.map((m) => h('li', {}, h('a', { class: 'lien', href: `#/scelle/${encodeURIComponent(m.setId)}` }, m.name), h('span', { class: 'petit discret' }, `${m.setName}${m.priced ? '' : ', prix inconnu'}`)))),
        h('p', { class: 'petit discret' }, 'L’article est trop récent, son prix d’avant n’est pas connu, ou les ventes contredisent la cote.'))] : []));
      return;
    }
    if (!s.compared) {
      const absent = Number(stats.jours) > 30 && !s.since && (stats.jours === '365' ? unAn(s) : `ColleMon n’a pas encore pu récupérer les prix d’il y a ${passe}. Il réessaie tout seul toutes les heures.`);
      zone.replaceChildren(h('p', { class: 'vide' }, attente || s.error || absent || (mienne
        ? 'Aucune évolution connue pour ces critères. Ajoute des cartes, baisse le prix minimum ou choisis « Toutes les séries ».'
        : s.ready ? 'Aucune carte ne correspond à ces critères.' : 'Les cotes du jour se téléchargent. Le classement arrive dans un instant.')));
      return;
    }
    zone.replaceChildren(
      ...[attente, s.error].filter(Boolean).map((x) => h('p', { class: 'note' }, x)),
      h('div', { class: 'colonnes' }, colonne('Plus fortes hausses', s.up, 'Aucune hausse sur cette période.'), colonne('Plus fortes baisses', s.down, 'Aucune baisse sur cette période.')),
      h('p', { class: 'petit discret pied' }, `${pluriel(s.compared, 'carte')} comparée${s.compared > 1 ? 's' : ''}, ${mienne && !s.since ? 'prix' : 'cotes Cardmarket'} du ${jour(s.date)}. ${s.estimated ? `${s.estimated === s.compared ? 'Évolutions estimées' : 'Évolutions en partie estimées'} : la cote du jour est comparée à la moyenne des ${duree}, en attendant assez de relevés quotidiens.` : s.since ? `Comparées à celles du ${jour(s.since)}.${mienne ? ' Cartes gradées non comptées.' : ''}` : `Prix comparés à ceux d’il y a ${stats.jours} jours.`}${recent}${mienne && !s.since ? '' : ' Les variations que les ventes récentes ne confirment pas sont écartées.'}`));
  });
  await charger();
  const prix = [['0', 'Tous les prix'], ['1', 'Dès 1 €'], ['5', 'Dès 5 €'], ['20', 'Dès 20 €'], ['50', 'Dès 50 €'], ['100', 'Dès 100 €']];
  const filtres = menuReglages('Filtres', () => [
    reglage('Séries', choix([[false, 'Toutes'], [true, 'Récentes']], stats.recent, (r) => { stats.recent = r; localStorage.setItem('stats-recent', r ? 'oui' : 'non'); filtres.montrer(); charger(); })),
    reglage('Prix minimum', h('select', { 'aria-label': 'Prix minimum', onchange: (e) => { stats[portee] = e.target.value; filtres.montrer(); charger(); } }, prix.map(([v, n]) => h('option', { value: v, selected: v === stats[portee] }, n))))],
  () => stats.recent + (stats[portee] !== '0'));
  return [h('h1', { class: 'lecteur' }, 'Statistiques'),
    h('div', { class: 'barre-outils' },
      choix([[false, 'Cartes'], [true, 'Items scellés']], scelles, (x) => aller(x, mienne)), choix([[false, 'Tout le catalogue'], [true, 'Ma collection']], mienne, (x) => aller(scelles, x)),
      h('div', { class: 'fin' }, choix(Object.entries(PERIODES), stats.jours, (j) => { stats.jours = j; charger(); }), filtres.el)),
    zone];
}

// --- Gradation ---------------------------------------------------------------

const TRIS_GRADATION = {
  gain: ['Plus gros gain', (a, b) => b.ten.gain - a.ten.gain],
  risque: ['Moins de risque', (a, b) => (a.chance ?? 2) - (b.chance ?? 2) || b.ten.gain - a.ten.gain],
};
let triGradation = 'gain';

/** Panier pour PSA : ce que l'envoi coûte, et ce qu'il peut rapporter avec la note espérée pour chaque carte. */
async function pageEnvoi() {
  const { rows, minFee } = await api('GET', '/api/envoi');
  const choisir = h('button', { type: 'button', class: 'bouton fort', onclick: () => choisirCartes({
    titre: 'Cartes à envoyer chez PSA', aide: 'Clique sur les cartes loose de ta collection que tu veux faire noter.', ou: 'à envoyer', garder: (r) => !r.graded,
    dedans: (r) => r.itemId in etat.envoi, enregistrer: (add, remove) => api('POST', '/api/envoi', { add, remove }),
  }) }, rows.length ? 'Ajouter ou retirer des cartes' : 'Choisir mes cartes');
  if (!rows.length) return [h('div', { class: 'vide' }, h('p', {}, 'Ton panier PSA est vide. Choisis dans ta collection les cartes que tu veux faire noter : tu verras ce que PSA te coûterait et ce que tu pourrais y gagner.'), choisir)];
  // Comme dans le panier de course, les totaux suivent sans redessiner la page.
  const suivis = [];
  const recalculer = () => { for (const f of suivis) f(); };
  const suivi = (el, remplir) => { const f = () => el.replaceChildren(...[remplir()].flat()); suivis.push(f); f(); return el; };
  const annulable = { nom: 'Annuler', faire: () => revenir('/api/annuler', 'Annulé')() };
  const gain = (n) => h('span', { class: n > 0 ? 'hausse' : n < 0 ? 'baisse' : '' }, signer(n));
  const colis = () => Number(localStorage.getItem('envoi-colis')) || 0;
  const bilan = (note) => bilanEnvoi(rows, minFee, colis(), note);
  const cellule = (nom, remplir, classe = '') => h('div', { class: `nombre ${classe}` }, h('span', { class: 'petit discret' }, nom), suivi(h('span', {}), remplir));

  const ligne = (r) => {
    const calcul = () => ligneEnvoi(r, minFee);
    const revente = () => {
      const v = r.notes[r.hope];
      if (!v) return r.reverse ? h('span', { class: 'petit discret', title: 'Les ventes connues sont celles de la version normale.' }, 'Inconnu') : h('button', { type: 'button', class: 'lien petit', title: `Aucune vente connue de cette carte en français en PSA ${r.hope}. Note celle que tu trouves dans sa fiche.`, onclick: () => ouvrir(r.cardId, r.itemId) }, 'Noter un prix');
      const doute = !v.sure && !v.guide;
      return h('span', { class: doute ? 'douteux' : '', title: v.guide ? `Cote ${v.guide} du ${jour(v.asOf)}` : `${pluriel(v.sales, 'vente')} en français, la dernière le ${jour(v.asOf)}${doute ? '. Prix peu sûr.' : ''}` }, euros(calcul().valeur));
    };
    const compte = compteur({ n: r.qty, nom: r.name, async enregistrer(n) {
      const qty = Math.min(n, r.owned);
      if (n > r.owned) annoncer(`Tu n’as que ${pluriel(r.owned, 'exemplaire')} de cette carte.`);
      if (qty !== r.qty) await api('PATCH', `/api/envoi/${r.itemId}`, { qty });
      r.qty = qty;
      if (qty) recalculer();
      else { annoncer(`${r.name} n’est plus dans ton panier PSA.`, annulable); await afficher(true); }
      return qty;
    } });
    const espoir = choix([['10', '10'], ['9', '9']], r.hope, essayer(async (hope) => {
      const avant = r.hope;
      r.hope = hope;
      recalculer();
      try { await api('PATCH', `/api/envoi/${r.itemId}`, { hope }); } catch (e) { r.hope = avant; await afficher(true); throw e; }
    }));
    espoir.setAttribute('aria-label', `Note espérée pour ${r.name}`);
    return h('li', { class: 'ligne-envoi' },
      h('button', { type: 'button', class: 'vue-panier', 'aria-label': `Agrandir ${r.name}`, onclick: () => agrandir(r) }, visuel(r, 'high')),
      h('div', { class: 'quoi' }, h('strong', {}, r.name), h('span', { class: 'petit discret' }, `${numero(r)}, ${r.setName}`), h('span', { class: 'petit' }, r.condition)),
      h('div', { class: 'espoir' }, h('span', { class: 'petit discret' }, 'Note espérée'), espoir),
      compte.el,
      cellule('Loose', () => (r.loose === null ? '–' : euros(calcul().loose))), cellule('Frais PSA', () => euros(calcul().frais)), cellule('Une fois notée', revente),
      cellule('Gain', () => { const g = calcul().gain; return g === null ? '–' : h('strong', {}, gain(g)); }, 'gain'),
      h('button', { type: 'button', class: 'lien petit', 'aria-label': `Retirer ${r.name} du panier PSA`, onclick: () => compte.vouloir(0) }, 'Retirer'));
  };

  const port = h('input', { type: 'number', min: 0, max: 5000, step: 'any', class: 'envoi', placeholder: '0', value: localStorage.getItem('envoi-colis') ?? '', onchange: () => {
    localStorage.setItem('envoi-colis', port.value ? Math.min(5000, Math.max(0, Number(port.value) || 0)) : '');
    port.value = localStorage.getItem('envoi-colis');
    recalculer();
  } });
  const chiffre = (nom, remplir, sous, classe = '') => h('div', { class: classe }, h('dt', {}, nom), suivi(h('dd', { class: 'nombre' }), remplir), suivi(h('dd', { class: 'petit discret' }), sous));
  return [h('dl', { class: 'bilan-envoi' },
    chiffre('Ça te coûte', () => euros(bilan().cout), () => `${pluriel(bilan().cartes, 'carte')} : ${euros(bilan().frais)} de frais PSA${colis() ? ` et ${euros(colis())} de colis` : ', colis non compté'}`),
    chiffre('Tes cartes notées vaudraient', () => euros(bilan().valeur), () => `Contre ${euros(bilan().loose)} en loose aujourd’hui`),
    chiffre('Tu gagnerais', () => gain(bilan().gain), () => ['10', '9'].map((n) => { const b = bilan(n); return h('span', { style: 'display:block' }, `Tout noté ${n} : ${signer(b.gain)}${b.sans ? ` (${b.sans} sans prix)` : ''}`); }))),
  suivi(h('p', { class: 'sans-prix' }), () => { const { sans } = bilan(); return sans ? `${pluriel(sans, 'carte')} sans prix connu : ${sans > 1 ? 'leurs' : 'ses'} frais sont comptés, mais pas ce que tu pourrais en tirer.` : ''; }),
  h('div', { class: 'outils-envoi' }, choisir,
    h('label', { class: 'ranger' }, h('span', { class: 'petit discret' }, 'Colis, aller et retour (€)'), port),
    h('button', { type: 'button', class: 'lien petit', onclick: essayer(async () => { await api('DELETE', '/api/envoi'); annoncer('Ton panier PSA est vidé.', annulable); await afficher(true); }) }, 'Tout retirer')),
  h('ul', { class: 'liste-panier' }, rows.map(ligne)),
  aPropos('Gain : valeur une fois notée, moins la valeur en loose, les frais PSA et le colis. Les frais de vente (eBay, Vinted) ne sont pas comptés.',
    'PSA fixe ses frais selon la valeur de la carte une fois notée : ils changent avec la note espérée. Le montant exact s’affiche chez PSA avant de payer.',
    'Prix en couleur : une ou deux ventes seulement, ou des ventes anciennes. À vérifier avant d’envoyer la carte.',
    'Quand une carte revient notée, clique dessus et choisis « Gradée » : elle quitte le panier toute seule.')];
}

async function pageGradation(vue = '') {
  const onglets = choix([['', 'Ma collection'], ['potentiel', 'Meilleurs potentiels'], ['envoi', ongletEnvoi()]], vue, (v) => { location.hash = v ? `#/gradation/${v}` : '#/gradation'; });
  if (vue === 'envoi') return [h('h1', { class: 'lecteur' }, 'Panier PSA'), h('div', { class: 'barre-outils' }, onglets), ...await pageEnvoi()];
  const potentiel = vue === 'potentiel';
  const zone = h('div');
  const resume = h('p', { class: 'discret sous-intro' });
  let s;
  const signe = (n) => h('strong', { class: n > 0 ? 'hausse' : 'baisse' }, signer(n));
  const chance = (r) => (r.chance === 0 ? 'Rentable même avec un 9'
    : r.chance ? `Rentable si elle a au moins ${Math.max(1, Math.ceil(r.chance * 100))} % de chances d’avoir 10` : r.ten.gain > 0 ? 'Prix du 9 inconnu' : 'À perte, même avec un 10');
  const cellule = (nom, valeur, classe = '', plus = null) => h('div', { class: `nombre ${classe}` }, h('span', { class: 'petit discret' }, nom), valeur, plus);
  const popPsa = (r, g) => pop(r, 'PSA', g, r.pop, () => charger());
  const neuf = (r) => (!r.psa9 ? h('a', { class: 'petit', href: r.sold9, target: '_blank', rel: 'noopener', title: 'Aucune vente en français connue. Voir les ventes réussies sur eBay.' }, 'Voir les ventes')
    : h('span', { title: r.psa9.guide ? `Cote ${r.psa9.guide} du ${jour(r.psa9.asOf)}` : `${pluriel(r.psa9.sales, 'vente')} en français, la dernière le ${jour(r.psa9.asOf)}`, class: r.psa9.sure || r.psa9.guide ? '' : 'douteux' }, euros(r.psa9.amount)));
  const ligneGradee = (r) => {
    const n = r.pop?.grades[r.grade];
    const mieux = r.pop?.source === 'PSA' && n !== undefined ? notesDe(r.pop).reduce((s, [g, x]) => s + (Number(g) > Number(r.grade) ? x : 0), 0) : null;
    return h('li', { class: 'mouvement deja-notee' },
      h('button', { class: 'carte rangee possedee', onclick: () => agrandir(r), 'aria-label': `Agrandir ${r.name}` }, visuel(r)),
      h('div', { class: 'qui' }, h('button', { class: 'lien nom', onclick: () => ouvrir(r.cardId, r.itemId) }, r.name), h('p', { class: 'petit discret' }, `${numero(r)}, ${r.setName}`)),
      cellule('Note', h('strong', {}, note(`${r.grader} ${r.grade}`.trim()) || 'À préciser')),
      cellule('Population', r.grader && r.grader !== 'Autre' && r.grade && !r.version.startsWith('Reverse|') ? pop(r, r.grader, r.grade, r.pop, () => charger()) : '–', '', mieux !== null && h('span', { class: 'petit discret' }, mieux ? `${nombre(mieux)} mieux notée${mieux > 1 ? 's' : ''}` : 'Aucune mieux notée')),
      cellule('Prix', r.price?.source === 'gradee' ? h('strong', {}, euros(r.price.amount)) : h('span', { class: 'petit discret' }, 'Pas de vente fiable')));
  };
  const ligne = (r) => h('li', { class: 'mouvement note-psa' },
    h('button', { class: 'carte rangee possedee', onclick: () => agrandir(r), 'aria-label': `Agrandir ${r.name}` }, visuel(r)),
    h('div', { class: 'qui' }, h('button', { class: 'lien nom', onclick: () => ouvrir(r.cardId, r.itemId) }, r.name),
      h('p', { class: 'petit discret' }, `${numero(r)}, ${r.setName}${r.qty > 1 ? `, ${pluriel(r.qty, 'exemplaire')}` : ''}${potentiel && r.owned ? '. Dans ta collection' : ''}`),
      h('p', { class: 'petit' }, chance(r)),
      r.guide ? h('p', { class: 'petit discret' }, `Cote française ${r.guide} du ${jour(r.asOf)}.`)
        : h('p', { class: `petit ${r.sure ? 'discret' : 'douteux'}` }, `${r.sure ? '' : 'Prix du 10 peu sûr : '}${pluriel(r.sales, 'vente')} en français, la dernière le ${jour(r.asOf)}.`),
      !potentiel && boutonEnvoi(r, 'lien petit')),
    cellule('Loose', euros(r.price.amount)), cellule('PSA 9', neuf(r), '', popPsa(r, '9')), cellule('PSA 10', euros(r.ten.amount), '', popPsa(r, '10')), cellule('Frais PSA', euros(r.ten.fee)),
    cellule('Gain si 9', r.nine ? signe(r.nine.gain) : '–'), cellule('Gain si 10', signe(r.ten.gain), 'gain'));
  const liste = (rows) => h('ol', { class: 'mouvements' }, rows.map(ligne));
  const dessiner = () => {
    const rows = [...s.rows].sort(TRIS_GRADATION[triGradation][1]);
    const gagnantes = rows.filter((r) => r.ten.gain > 0);
    const sures = gagnantes.filter((r) => r.sure || r.guide);
    const douteuses = gagnantes.filter((r) => !r.sure && !r.guide);
    const perdantes = rows.filter((r) => r.ten.gain <= 0);
    if (!rows.length && !potentiel && !s.missing.length && !s.slabs.length) return zone.replaceChildren(h('p', { class: 'vide' }, 'Aucune carte loose dans ta collection. Ajoute des cartes pour voir lesquelles faire noter.'));
    resume.textContent = potentiel ? `${pluriel(rows.length, 'carte')}, dont ${rows.filter((r) => !r.owned).length} que tu n’as pas.` : rows.length ? `${gagnantes.length} sur ${pluriel(rows.length, 'carte')} loose avec un prix PSA 10 connu : gain possible avec un 10, dont ${rows.filter((r) => r.chance === 0).length} même avec un 9.` : '';
    zone.replaceChildren(...[
      !potentiel && s.slabs.length ? [h('h2', {}, 'Déjà gradées'), h('ol', { class: 'mouvements', style: 'margin-bottom:2.2rem' }, s.slabs.map(ligneGradee)), h('h2', {}, 'À faire grader')] : '',
      sures.length ? liste(sures) : '',
      douteuses.length ? [h('h2', { style: 'margin-top:2.2rem' }, 'Prix PSA 10 peu sûrs'), h('p', { class: 'petit discret' }, 'Une ou deux ventes seulement, ou des ventes anciennes : à vérifier avant d’envoyer la carte.'), liste(douteuses)] : '',
      perdantes.length ? h('details', { class: 'pied' }, h('summary', {}, `${pluriel(perdantes.length, 'carte')} à perte, même avec un 10`), liste(perdantes)) : '',
      potentiel && s.missing.length ? [h('h2', { style: 'margin-top:2.2rem' }, 'Prix PSA 10 à trouver'), h('p', { class: 'petit discret' }, 'Les cartes récentes les plus chères en loose, sans vente connue d’un PSA 10 français. Ouvre une carte : sa fiche a les liens vers les ventes. Note celles que tu trouves, et la carte se classera ici.'),
        h('ul', { class: 'a-trouver' }, s.missing.map((m) => h('li', {}, h('button', { class: 'lien', onclick: () => ouvrir(m.cardId) }, m.name), h('span', { class: 'petit discret' }, `${numero(m)}, ${m.setName}`), h('span', { class: 'nombre' }, euros(m.amount)))))] : '',
      !potentiel && s.missing.length ? h('details', { class: 'pied' }, h('summary', {}, `${pluriel(s.missing.length, 'carte')} sans vente récente d’un PSA 10 français`), h('p', {}, s.missing.flatMap((m, i) => [i ? ', ' : '', h('button', { class: 'lien', onclick: () => ouvrir(m.cardId, m.itemId) }, m.name)]), '. Si tu en vois une, note-la dans la fiche de la carte.')) : '',
      h('div', { class: 'petit discret pied' },
        h('p', {}, 'Gain = prix de vente une fois notée, moins le prix de la carte loose, les frais PSA et l’envoi. Les frais de vente (eBay, Vinted) ne sont pas comptés.'),
        h('p', {}, 'Prix PSA : ventes conclues de cartes françaises, relevées sur Graded Card Center ou notées par toi. À défaut, cote indicative du site OnlyCards, qui ne détaille pas ses ventes : vérifie-la avant d’acheter une carte. Une réédition (logo 25 ou 30 ans) n’est jamais mélangée avec la carte d’origine.'),
        h('p', {}, 'Pop (population) : nombre d’exemplaires français de la carte que PSA a notés 9 ou 10. Une carte renvoyée plusieurs fois peut être comptée plusieurs fois.'),
        h('p', {}, 'PSA 9 en couleur : une ou deux ventes seulement, ou des ventes anciennes.'),
        potentiel && h('p', {}, 'Prix loose des cartes que tu n’as pas : cote Cardmarket, toutes langues confondues.'),
        h('p', {}, h('a', { href: 'https://www.psacard.com/fr-DE/services/tradingcardgrading', target: '_blank', rel: 'noopener' }, 'Tarifs de PSA Europe'), ` au ${jour(s.feesDate)}, selon la valeur de la carte notée : ${s.fees.slice(0, 4).map(([max, f]) => `${euros(f)} jusqu’à ${max.toLocaleString('fr-FR')} €`).join(', ')}, puis plus cher.`),
        h('p', {}, 'Un 10 demande une carte parfaite : bords, coins, surface et centrage. Regarde bien la carte avant de l’envoyer.')),
    ].flat());
  };
  const charger = essayer(async () => { s = await api('GET', `/api/gradation?envoi=${Number(localStorage.getItem('envoi-psa')) || 0}${potentiel ? '&portee=potentiel' : ''}`); dessiner(); });
  await charger();
  return [h('h1', { class: 'lecteur' }, 'Gradation'), h('div', { class: 'barre-outils' }, onglets,
      h('div', { class: 'fin' }, trierPar(TRIS_GRADATION, triGradation, (t) => { triGradation = t; dessiner(); }),
        h('label', { class: 'ranger' }, h('span', { class: 'petit discret' }, 'Envoi par carte (€)'), h('input', { type: 'number', min: 0, max: 500, step: 'any', class: 'envoi', value: localStorage.getItem('envoi-psa') ?? '0', onchange: (e) => { localStorage.setItem('envoi-psa', Math.min(500, Math.max(0, Number(e.target.value) || 0))); e.target.value = localStorage.getItem('envoi-psa'); charger(); } })))),
    h('p', {}, potentiel ? 'Les cartes sorties depuis Écarlate et Violet qui rapportent au moins 50 € si PSA leur donne 10, que tu les aies ou non.' : 'Tes cartes loose qui prendraient le plus de valeur si PSA leur donnait 10.'), resume, zone];
}


/** Les neuf couleurs et une couleur libre. */
function nuancierCouleurs(valeur, poser) {
  const el = h('div', { class: 'nuancier', role: 'group', 'aria-label': 'Couleur' });
  const marquer = (c) => { for (const b of el.children) b.setAttribute('aria-pressed', b.dataset.couleur ? b.dataset.couleur === c : !COULEURS.some(([x]) => x === c)); };
  const choisir = (c) => { marquer(c); poser(c); };
  el.append(...COULEURS.map(([c, nom]) => h('button', { type: 'button', 'data-couleur': c, onclick: () => choisir(c) }, h('i', { style: `background:${c}` }), nom)),
    h('label', {}, h('input', { type: 'color', value: valeur, oninput: (e) => choisir(e.target.value) }), 'Ma couleur'));
  marquer(valeur);
  return el;
}

const imageLogo = $('.marque img');
const choixLogo = h('input', { type: 'file', accept: 'image/*', onchange: () => { const [f] = choixLogo.files; choixLogo.value = ''; if (f) changerLogo(f); } });

// Le téléphone garde son propre logo : il ne change pas celui du PC.
const logoMobile = () => logoValable(localStorage.getItem('logo-mobile')) ?? LOGO_MOBILE;
const montrerLogoMobile = () => { imageLogo.src = adresseLogo(logoMobile()); };
if (MOBILE) montrerLogoMobile();

/** Nouveau logo à partir d'une image, ou logo d'origine sans image. Sur le téléphone, `nom` désigne un des dessins. */
const changerLogo = essayer(async (image, nom) => {
  if (MOBILE) {
    localStorage.setItem('logo-mobile', nom ?? (image ? await fabriquerIcone(image) : LOGO_MOBILE));
    montrerLogoMobile();
    annoncer('Logo changé dans l’appli.');
    return afficher(true);
  }
  const corps = image && await fabriquerIco(image);
  const r = await fetch('/api/logo', image ? { method: 'POST', headers: { 'Content-Type': 'image/x-icon' }, body: corps } : { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: '{}' })
    .catch(() => { throw new Error('L’application est arrêtée. Relance-la avec le raccourci « ColleMon ».'); });
  const { url, error } = await r.json();
  if (!r.ok) throw new Error(error);
  imageLogo.src = url;
  $('link[rel=icon]').href = url;
  annoncer(image ? 'Logo changé.' : 'Logo d’origine remis.');
  if (location.hash.startsWith('#/reglages')) afficher(true);
});

const ADRESSE_MOBILE = 'https://aiselfb7.github.io/ColleMon/';
const depuis = (date) => new Date(date).toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' });

/** Un texte en QR code, toujours noir sur blanc pour que l'appareil photo le lise. */
async function qr(texte, nom) {
  const { default: qrcode } = await import('./qr.js');
  const q = qrcode(0, 'M');
  q.addData(texte, 'Byte');
  q.make();
  const n = q.getModuleCount();
  let trace = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) trace += `M${x + 4} ${y + 4}h1v1h-1z`;
  const el = h('span', { class: 'qr' });
  el.innerHTML = `<svg viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="${nom}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${trace}" fill="#000"/></svg>`;
  return el;
}

/** Réglages du PC : relier l'iPhone, puis suivre les échanges. */
async function liaisonTelephone(relire) {
  const t = etat.telephone;
  if (!t) return [];
  if (!t.linked) {
    const jeton = h('input', { type: 'password', autocomplete: 'off', required: true, placeholder: 'github_pat_…', 'aria-label': 'Jeton GitHub' });
    const espace = `https://github.com/new?${new URLSearchParams({ name: 'collemon-donnees', visibility: 'private', description: 'Synchronisation de ColleMon (chiffrée)' })}`;
    const acces = `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({ name: 'ColleMon', description: 'Synchronisation entre le PC et le téléphone', expires_in: 'none', contents: 'write' })}`;
    return [
      h('p', {}, 'Retrouve ta collection sur ton iPhone et modifie-la des deux côtés. Elle passe par un espace privé de ton compte GitHub, chiffrée : personne d’autre ne peut la lire.'),
      h('ol', { class: 'etapes' },
        h('li', {}, h('a', { href: espace, target: '_blank', rel: 'noopener' }, 'Crée l’espace privé'), ' : tout est déjà rempli, descends et clique sur « Create repository ».'),
        h('li', {}, h('a', { href: acces, target: '_blank', rel: 'noopener' }, 'Crée le jeton'), ' : sous « Repository access », choisis « Only select repositories », puis « collemon-donnees ». Clique ensuite sur « Generate token ».'),
        h('li', {}, 'Copie le jeton, qui commence par « github_pat_ », et colle-le ici.')),
      h('form', { class: 'formulaire', onsubmit: essayer(async (e) => { e.preventDefault(); const b = e.target.querySelector('button'); b.disabled = true; annoncer('ColleMon envoie ta collection…'); try { await api('POST', '/api/telephone', { token: jeton.value.trim() }); annoncer('C’est relié.'); } finally { b.disabled = false; } relire(); }) }, jeton, h('button', { class: 'bouton fort' }, 'Relier')),
    ];
  }
  const zone = h('div');
  const code = h('button', { class: 'bouton', type: 'button', onclick: essayer(async () => {
    const { code: texte } = await api('GET', '/api/telephone/code');
    code.replaceWith(await qr(texte, 'Code de liaison'), h('p', { class: 'petit discret' }, 'Ce code donne accès à ta collection : ne le montre à personne d’autre. ', h('button', { class: 'lien', type: 'button', onclick: essayer(async () => { await navigator.clipboard.writeText(texte); annoncer('Code copié.'); }) }, 'Le copier')));
  }) }, 'Afficher le code de liaison');
  zone.append(code);
  return [
    h('p', { class: t.trouble ? 'note' : '' }, t.trouble ?? (t.sending ? 'Envoi des cartes et des prix en cours…' : t.last ? `À jour avec l’espace privé, ${depuis(t.last)}.` : 'Première synchronisation en cours…')),
    h('ol', { class: 'etapes installer-mobile' },
      h('li', {}, h('p', {}, 'Scanne ce code avec l’appareil photo de l’iPhone pour ouvrir ColleMon dans Safari.'), await qr(ADRESSE_MOBILE, 'Adresse de ColleMon pour le téléphone')),
      h('li', {}, h('p', {}, 'Touche Partager, puis « Sur l’écran d’accueil ». Ouvre ColleMon depuis l’écran d’accueil.')),
      h('li', {}, h('p', {}, 'Dans ColleMon, touche « Scanner le code » et vise celui-ci.'), zone)),
    h('div', { class: 'outils' }, h('button', { class: 'bouton', type: 'button', onclick: essayer(async () => { const r = await api('POST', '/api/telephone/synchroniser'); annoncer(r.trouble ?? 'Synchronisé.'); relire(); }) }, 'Synchroniser maintenant'),
      h('button', { class: 'lien petit', type: 'button', onclick: essayer(async () => { await api('DELETE', '/api/telephone'); annoncer('Le téléphone n’est plus relié à ce PC. Ta collection reste sur les deux.'); relire(); }) }, 'Ne plus synchroniser')),
  ];
}

/** L'iPhone fige l'icône de l'écran d'accueil à l'installation : la changer demande de réinstaller depuis Safari. */
function iconeMobile() {
  const perso = logoMobile().startsWith('data:');
  const adresse = `${location.origin}${location.pathname}${perso ? '' : `?logo=${logoMobile()}`}`;
  return h('section', { class: 'icone-mobile' }, h('h3', {}, 'Icône de l’écran d’accueil'),
    h('p', {}, 'L’iPhone garde l’icône choisie à l’installation. Pour mettre celle-ci :'),
    h('ol', { class: 'etapes' },
      h('li', {}, h('a', { class: 'bouton', href: `x-safari-${adresse}` }, 'Ouvrir dans Safari'), h('p', { class: 'petit' }, 'Rien ne s’ouvre ? ', h('button', { class: 'lien', type: 'button', onclick: essayer(async () => { await navigator.clipboard.writeText(adresse); annoncer('Adresse copiée. Colle-la dans Safari.'); }) }, 'Copie l’adresse'), ' et colle-la dans Safari.')),
      h('li', {}, perso ? 'Choisis à nouveau ton image, puis touche Partager et « Sur l’écran d’accueil ».' : 'Ton logo est déjà choisi : touche Partager, puis « Sur l’écran d’accueil ».'),
      h('li', {}, 'Ouvre la nouvelle appli et scanne le code de liaison du PC. Quand ta collection est là, supprime l’ancienne.')),
    etat.telephone?.unsent && h('p', { class: 'note' }, 'Attends avant de supprimer l’ancienne : tes derniers changements ne sont pas encore partis.'));
}

/** Réglages du téléphone. */
function synchroMobile() {
  const t = etat.telephone;
  return [
    h('p', { class: t.trouble ? 'note' : '' }, t.trouble ?? (t.last ? `À jour, ${depuis(t.last)}.` : 'Synchronisation en cours…')),
    t.unsent && h('p', {}, 'Tes derniers changements sont gardés sur ce téléphone et partiront dès que possible.'),
    h('p', {}, 'Tes changements passent d’un appareil à l’autre tout seuls. Le PC envoie les nouveaux prix une fois par jour, quand ColleMon y est ouvert.'),
    h('div', { class: 'outils' }, h('button', { class: 'bouton', type: 'button', onclick: () => { dispatchEvent(new Event('collemon-synchroniser')); annoncer('Synchronisation lancée.'); } }, 'Synchroniser maintenant'),
      h('button', { class: 'lien petit', type: 'button', onclick: () => { if (confirm(`Retirer ta collection de ce téléphone ? Elle reste sur le PC.${t.unsent ? ' Tes derniers changements ne sont pas encore partis et seront perdus.' : ''}`)) dispatchEvent(new Event('collemon-oublier')); } }, 'Retirer de ce téléphone')),
  ];
}

async function pageReglages(ouvert) {
  await suivre();
  const v = etat.valo;
  const logos = h('div', { class: 'nuancier', role: 'group', 'aria-label': 'Logos proposés' });
  const origine = (MOBILE ? logoMobile() !== LOGO_MOBILE : imageLogo.getAttribute('src').startsWith('/api/logo')) && h('button', { class: 'bouton', onclick: () => changerLogo() }, 'Remettre le logo d’origine');
  const dessinerLogos = () => logos.replaceChildren(...LOGOS.map(([id, nom]) => {
    const svg = dessinLogo(id, couleurChoisie());
    const dessin = h('span');
    dessin.innerHTML = svg;
    const mobile = `${id}-${couleurChoisie().slice(1)}`;
    return h('button', { type: 'button', 'aria-pressed': MOBILE ? String(mobile === logoMobile()) : null, onclick: () => changerLogo(new Blob([svg], { type: 'image/svg+xml' }), mobile) }, dessin, nom);
  }));
  const nuancier = nuancierCouleurs(couleurChoisie(), (c) => { appliquerTheme(undefined, c); dessinerLogos(); });
  dessinerLogos();
  const cle = h('input', { type: 'password', name: 'key', autocomplete: 'off', placeholder: 'vd_test_…', 'aria-label': 'Clé Valo.Data' });
  const jeton = h('input', { type: 'password', name: 'token', autocomplete: 'off', required: true, 'aria-label': 'Jeton PSA' });
  const cleFr = h('input', { type: 'password', name: 'key', autocomplete: 'off', required: true, 'aria-label': 'Clé des prix français' });
  const relire = async () => { await suivre(); afficher(); };
  const rubrique = (id, nom, titre, ...contenu) => ({ id, nom, titre, contenu });
  const rubriques = [
    rubrique('apparence', 'Apparence', 'Apparence',
      h('p', {}, `Le choix s’applique tout de suite et reste enregistré sur ce ${MOBILE ? 'téléphone' : 'PC'}.`),
      choix([['sombre', 'Sombre'], ['clair', 'Clair']], document.documentElement.dataset.theme, (t) => appliquerTheme(t)),
      nuancier),
    MOBILE ? rubrique('synchro', 'Synchronisation', 'Synchronisation', ...synchroMobile()) : rubrique('telephone', 'Mon téléphone', 'Mon téléphone', ...await liaisonTelephone(relire)),
    rubrique('logo', 'Logo', 'Logo',
      h('p', {}, MOBILE ? 'Les dessins prennent la couleur choisie dans Apparence.' : 'Il change dans l’application, dans la barre des tâches et sur les raccourcis. Les dessins prennent la couleur du thème.'),
      logos,
      h('div', { class: 'outils' }, h('button', { class: 'bouton', onclick: () => choixLogo.click() }, 'Choisir une image…'), origine),
      MOBILE && iconeMobile()),
    rubrique('ebay', 'Prix eBay et Vinted', 'Prix eBay et Vinted',
      v.hasKey
        ? [h('p', {}, v.message ?? 'Clé enregistrée.'),
          h('p', { class: 'discret nombre' }, `${v.matched} sur ${pluriel(v.owned, 'carte')} associée${v.matched > 1 ? 's' : ''} à des ventes.${v.credits !== null ? ` ${pluriel(Number(v.credits), 'crédit')} restant${Number(v.credits) > 1 ? 's' : ''}${v.resetsAt ? ` jusqu’au ${jour(v.resetsAt)}` : ''}.` : ''}`),
          h('button', { class: 'bouton', onclick: essayer(async () => { await api('DELETE', '/api/cle'); relire(); }) }, 'Retirer la clé')]
        : [h('p', {}, 'Les prix viennent pour l’instant de Cardmarket. Une clé gratuite du site français ValoTCG ajoute les ventes réussies eBay et les prix demandés sur Vinted, pour les cartes de ta collection.'),
          h('ol', { class: 'etapes' },
            h('li', {}, 'Ouvre ', h('a', { href: 'https://valotcg.com/fr/developers/account', target: '_blank', rel: 'noopener' }, 'la page des clés de ValoTCG'), ' et crée un compte.'),
            h('li', {}, 'Choisis l’offre gratuite « Sandbox » de Valo.Data et crée une clé. Aucune carte bancaire n’est demandée.'),
            h('li', {}, 'Copie la clé, qui commence par « vd_test_ », et colle-la ici.')),
          h('form', { class: 'formulaire', onsubmit: essayer(async (e) => { e.preventDefault(); await api('POST', '/api/cle', { key: cle.value }); annoncer('Clé enregistrée.'); relire(); }) }, cle, h('button', { class: 'bouton fort' }, 'Enregistrer la clé')),
          h('p', { class: 'petit discret' }, 'La clé reste sur ce PC.')]),
    rubrique('scelle', 'Prix français du scellé', 'Prix français du scellé',
      etat.french.hasKey
        ? [h('p', { class: etat.french.level === 'erreur' ? 'note' : '' }, etat.french.message ?? 'Clé enregistrée.'),
          h('button', { class: 'bouton', onclick: essayer(async () => { await api('DELETE', '/api/prix-francais'); relire(); }) }, 'Retirer la clé')]
        : [h('p', {}, 'La cote publique de Cardmarket mélange toutes les langues. Une clé gratuite de Pokémon TCG API donne, pour chaque article scellé, l’offre en français la moins chère.'),
          h('ol', { class: 'etapes' },
            h('li', {}, 'Ouvre ', h('a', { href: 'https://rapidapi.com/tcggopro/api/pokemon-tcg-api/pricing', target: '_blank', rel: 'noopener' }, 'la page des offres'), ' et crée un compte.'),
            h('li', {}, 'Choisis l’offre « Basic », à 0 $. Le site peut demander une carte bancaire, car il facture les demandes au-delà de 100 par jour. ColleMon s’arrête à 80.'),
            h('li', {}, 'Copie la clé (« X-RapidAPI-Key ») et colle-la ici.')),
          h('form', { class: 'formulaire', onsubmit: essayer(async (e) => { e.preventDefault(); annoncer('ColleMon vérifie la clé…'); const r = await api('POST', '/api/prix-francais', { key: cleFr.value }); annoncer(r.message); relire(); }) }, cleFr, h('button', { class: 'bouton fort' }, 'Enregistrer la clé')),
          h('p', { class: 'petit discret' }, 'La clé reste sur ce PC. Il faut environ deux jours pour vérifier tous les articles.')]),
    rubrique('psa', 'Population PSA', 'Population PSA',
      etat.psa.hasToken
        ? [h('p', { class: etat.psa.level === 'erreur' ? 'note' : '' }, etat.psa.message ?? 'Jeton enregistré.'),
          h('button', { class: 'bouton', onclick: essayer(async () => { await api('DELETE', '/api/psa'); relire(); }) }, 'Retirer le jeton')]
        : [h('p', {}, 'PSA donne gratuitement le nombre d’exemplaires notés de chaque carte. ColleMon l’affiche dans l’onglet Gradation.'),
          h('ol', { class: 'etapes' },
            h('li', {}, 'Ouvre ', h('a', { href: 'https://www.psacard.com/publicapi/documentation', target: '_blank', rel: 'noopener' }, 'la page de PSA'), ' et connecte-toi, ou crée un compte gratuit.'),
            h('li', {}, 'Crée ton jeton d’accès (« access token »).'),
            h('li', {}, 'Copie-le et colle-le ici.')),
          h('form', { class: 'formulaire', onsubmit: essayer(async (e) => { e.preventDefault(); annoncer('ColleMon interroge PSA…'); const r = await api('POST', '/api/psa', { token: jeton.value }); annoncer(r.message); relire(); }) }, jeton, h('button', { class: 'bouton fort' }, 'Enregistrer le jeton')),
          h('p', { class: 'petit discret' }, 'Le jeton reste sur ce PC. 100 demandes par jour au plus.')]),
    etat.review.length > 0 && rubrique('verifier', `À vérifier (${etat.review.length})`, 'Associations à vérifier', h('p', {}, 'Choisis la fiche qui correspond exactement à ta carte.'),
      etat.review.map((c) => {
        const envoyer = (valoId) => essayer(async () => { await api('POST', `/api/associations/${encodeURIComponent(c.id)}`, { valoId }); relire(); });
        return h('div', { class: 'verifier' }, h('strong', {}, `${c.name} ${numero(c)}, ${c.setName}`),
          c.candidates.map((x) => h('button', { class: 'bouton', onclick: envoyer(x.id) }, `${x.name} ${x.number}, ${x.set}`)),
          h('button', { class: 'lien', onclick: envoyer(null) }, 'Aucune ne correspond'));
      })),
    rubrique('maj', 'Mises à jour', 'Mises à jour',
      h('p', {}, 'Les prix se mettent à jour une fois par jour, quand l’application est ouverte.'),
      h('button', { class: 'bouton', disabled: etat.pricesJob, onclick: essayer(async () => { await api('POST', '/api/actualiser'); annoncer('Mise à jour des prix lancée.'); relire(); }) }, etat.pricesJob ? 'Mise à jour en cours' : 'Mettre à jour les prix'),
      h('p', {}, `Catalogue : ${pluriel(etat.cards, 'carte')} dans ${pluriel(etat.sets, 'série')}${etat.catalogDate ? `, vérifié le ${jour(etat.catalogDate)}` : ''}.`),
      h('button', { class: 'bouton', disabled: Boolean(etat.catalogJob), onclick: essayer(async () => { await api('POST', '/api/catalogue'); relire(); }) }, 'Chercher de nouvelles séries')),
    rubrique('prix', 'Comprendre les prix', 'Comprendre les prix',
      h('p', {}, 'Le prix affiché est la médiane des ventes réussies eBay. Avec moins de 5 ventes, c’est l’offre en français la moins chère sur Cardmarket, si elle a été notée depuis moins de 45 jours. Sinon, c’est la cote Cardmarket, qui mélange toutes les langues.'),
      h('p', {}, 'Une carte gradée est comptée au prix des ventes françaises de sa note : la médiane des 5 dernières au plus. Sans vente depuis deux ans, ou si les prix sont trop différents entre eux, aucun prix n’est donné. Tu peux ajouter une vente dans la fiche de la carte, sous « Prix que j’ai constatés ».'),
      h('p', {}, 'Vinted ne publie pas le prix des ventes conclues : seuls les prix demandés dans les annonces sont connus. Ils sont montrés à part et ne comptent pas dans la valeur de ta collection.'),
      h('p', {}, 'L’état de ta carte ne change pas le prix, car les ventes eBay mélangent tous les états. Une évolution « estimée » compare la cote du jour à la moyenne des 30 derniers jours.'),
      h('p', { class: 'petit discret' }, 'Données : ', h('a', { href: 'https://valotcg.com', target: '_blank', rel: 'noopener' }, 'ValoTCG'), ', ', h('a', { href: 'https://www.cardmarket.com/fr/Pokemon', target: '_blank', rel: 'noopener' }, 'Cardmarket'), ', ', h('a', { href: 'https://gradedcardcenter.com', target: '_blank', rel: 'noopener' }, 'Graded Card Center'), ', ', h('a', { href: 'https://www.pokepedia.fr', target: '_blank', rel: 'noopener' }, 'Poképédia'), ', ', h('a', { href: 'https://tcgcsv.com', target: '_blank', rel: 'noopener' }, 'TCGCSV'), ', ', h('a', { href: 'https://limitlesstcg.com', target: '_blank', rel: 'noopener' }, 'Limitless TCG'), ' et ', h('a', { href: 'https://tcgdex.dev', target: '_blank', rel: 'noopener' }, 'TCGdex'), '. Application personnelle, sans lien avec les éditeurs des cartes.')),
    rubrique('arreter', 'Arrêter l’application', 'Arrêter l’application',
      h('p', {}, 'Ta collection est enregistrée au fur et à mesure.'),
      h('button', { class: 'bouton', onclick: essayer(async () => { await api('POST', '/api/quitter'); clearInterval(minuteur); page.replaceChildren(h('div', { class: 'vide' }, h('h1', {}, 'Application arrêtée'), h('p', {}, 'Tu peux fermer cette fenêtre. Pour revenir, ouvre « ColleMon » sur le Bureau ou dans le menu Démarrer.'))); }) }, 'Arrêter')),
  ].filter((r) => r && (!MOBILE || ['apparence', 'logo', 'synchro', 'prix'].includes(r.id)));
  const vue = rubriques.find((r) => r.id === ouvert) ?? rubriques[0];
  return [h('h1', {}, 'Réglages'), h('div', { class: 'reglages' },
    h('nav', { 'aria-label': 'Réglages' }, rubriques.map((r) => h('a', { href: `#/reglages/${r.id}`, 'aria-current': r === vue ? 'page' : null }, r.nom))),
    h('section', {}, h('h2', {}, vue.titre), vue.contenu))];
}

// --- Ventes -----------------------------------------------------------------

const vente = $('#vente');
const LIEU = { ebay: 'eBay', vinted: 'Vinted', gcc: 'Graded Card Center' };
let siteVente = localStorage.getItem('site-vente') ?? 'vinted';
if (!LIEU[siteVente]) siteVente = 'vinted';
vente.addEventListener('click', (e) => { if (e.target === vente) vente.close(); });

const net = (site, prix) => {
  if (site !== 'gcc') return prix;
  const { under, flat, rate } = etat.gccFees;
  return Math.max(0, prix < under ? prix - flat : prix * (1 - rate));
};

const copier = (champ, nom) => h('button', { class: 'bouton', type: 'button', onclick: async () => {
  try { await navigator.clipboard.writeText(champ.value); annoncer(`${nom} dans le presse-papiers.`); } catch { champ.focus(); champ.select(); annoncer('Le texte est sélectionné : copie-le avec Ctrl + C.'); }
} }, 'Copier');

const boutonVendre = (i) => h('button', { class: 'bouton', type: 'button', onclick: () => { if (zoom.open) zoom.close(); vendre(i); } }, 'Vendre');

/** Prépare une annonce. Rien n'est publié d'ici : on ouvre le site, puis on note que la carte y est. */
const vendre = essayer(async (carte) => {
  const zone = h('div', { class: 'vente-corps' });
  const montrer = async () => {
    const d = await api('GET', `/api/exemplaires/${carte.itemId}/annonce?site=${siteVente}`);
    if (d.site !== siteVente) return; // un autre site a été choisi entre-temps
    if (d.blocked) return void zone.replaceChildren(h('p', { class: 'note' }, d.blocked, ' Choisis un autre site, ou indique d’abord la société et la note de ta carte.'));
    const recu = h('p', { class: 'petit' });
    const titre = d.titleMax ? h('input', { type: 'text', maxlength: d.titleMax, value: d.title, 'aria-label': 'Titre de l’annonce' }) : null;
    const texte = d.titleMax ? h('textarea', { rows: 11, maxlength: 2000, 'aria-label': 'Description de l’annonce' }) : null;
    if (texte) texte.value = d.description;
    const prix = h('input', { type: 'number', min: '0.01', step: '0.01', value: d.price ?? '', 'aria-label': 'Prix en euros' });
    const adresseAnnonce = h('input', { type: 'url', placeholder: 'https://…', 'aria-label': 'Lien de l’annonce' });
    const lien = h('a', { class: 'bouton fort', target: '_blank', rel: 'noopener' }, `Ouvrir ${d.name}`);
    const suivre = () => {
      const p = Number(prix.value);
      recu.textContent = `${d.site === 'gcc' && p > 0 ? `Il te restera ${euros(net(d.site, p))}. ` : ''}${d.fees}`;
      lien.href = d.site === 'ebay' ? `${d.page}?title=${encodeURIComponent(titre.value)}` : d.page;
    };
    prix.addEventListener('input', suivre);
    titre?.addEventListener('input', suivre);
    suivre();
    zone.replaceChildren(
      ...(d.warnings.length ? [h('ul', { class: 'note' }, d.warnings.map((w) => h('li', {}, w)))] : []),
      h('section', {}, h('h3', {}, d.site === 'gcc' ? '1. Prépare l’envoi' : '1. Prépare l’annonce'),
        h('label', { class: 'champ' }, 'Prix en €', h('span', { class: 'avec-copie' }, prix, copier(prix, 'Prix copié'))), recu,
        titre && h('label', { class: 'champ' }, 'Titre', h('span', { class: 'avec-copie' }, titre, copier(titre, 'Titre copié'))),
        texte && h('label', { class: 'champ' }, 'Description', h('span', { class: 'avec-copie' }, texte, copier(texte, 'Description copiée'))),
        h('dl', { class: 'a-choisir' }, d.fields.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
        d.titleMax > 0 && carte.scan && h('a', { class: 'bouton', href: `/api/scans/${carte.scan.id}`, download: `${carte.name} ${carte.number}.jpg`.replace(/[\\/:*?"<>|]/g, ' ') }, 'Télécharger ma photo du recto')),
      h('section', {}, h('h3', {}, d.site === 'gcc' ? '2. Envoie la carte à leur coffre' : `2. Publie-la sur ${d.name}`),
        h('p', {}, d.site === 'gcc' ? 'Graded Card Center reçoit la carte, la vérifie et la photographie. Tu fixes ensuite le prix ou l’enchère dans ton coffre, sur leur site.' : d.site === 'ebay' ? 'Le titre est déjà rempli à l’ouverture. Colle la description et le prix, ajoute tes photos, puis publie.' : 'Colle le titre, la description et le prix, ajoute tes photos, puis publie.'),
        lien),
      h('section', {}, h('h3', {}, '3. Suis la vente ici'),
        d.site !== 'gcc' && h('label', { class: 'champ' }, 'Lien de l’annonce (facultatif)', adresseAnnonce),
        h('button', { class: 'bouton', type: 'button', onclick: essayer(async () => {
          await api('POST', '/api/ventes', { itemId: carte.itemId, site: d.site, price: Number(prix.value), title: titre?.value, description: texte?.value, url: adresseAnnonce.value });
          vente.close();
          if (dialog.open) dialog.close();
          if (location.hash === '#/ventes') afficher(true); else location.hash = '#/ventes';
          annoncer(d.site === 'gcc' ? `${carte.name} est dans les cartes à envoyer.` : `${carte.name} est notée en vente sur ${d.name}.`);
        }) }, d.site === 'gcc' ? 'Ajouter aux cartes à envoyer' : 'J’ai publié l’annonce')));
  };
  vente.replaceChildren(h('button', { class: 'fermer', type: 'button', onclick: () => vente.close(), 'aria-label': 'Fermer' }, '×'),
    h('div', { class: 'fiche' }, h('div', { class: 'grande' }, visuel(carte, 'high')),
      h('div', {}, h('div', { class: 'titre-fiche' }, h('h2', { style: 'font-size:1.7rem' }, `Vendre ${carte.name}`), h('p', { class: 'discret' }, `${numero(carte)}, ${carte.setName}${carte.graded === true && carte.grader ? `, ${note(`${carte.grader} ${carte.grade}`)}` : ''}`)),
        choix(Object.entries(LIEU), siteVente, (s) => { siteVente = s; localStorage.setItem('site-vente', s); essayer(montrer)(); }), zone)));
  await montrer();
  vente.showModal();
});

async function pageVentes() {
  const { current, sold, totals: t } = await api('GET', '/api/ventes');
  const aujourdhui = new Date().toLocaleDateString('sv');
  const modifier = (s, champs) => api('PATCH', `/api/ventes/${s.id}`, champs);
  const relire = () => afficher(true);
  const qui = (s) => [h('span', { class: 'mini' }, visuel(s.card)), h('div', { class: 'qui' }, h('strong', {}, s.card.name),
    h('span', { class: 'petit discret' }, `${numero(s.card)}, ${s.card.setName}${s.card.graded ? `, ${note(`${s.card.grader} ${s.card.grade}`)}` : ''}`))];
  const enCours = (s) => {
    const formulaire = h('form', { class: 'formulaire', hidden: true, onsubmit: essayer(async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const r = await modifier(s, { step: 'vendue', received: Number(f.get('received')), soldAt: f.get('soldAt') });
      await relire();
      annoncer([r.removed ? `${s.card.name} est vendue et retirée de ta collection.` : `${s.card.name} est vendue.`, r.elsewhere.length && `Pense à retirer aussi ton annonce sur ${r.elsewhere.join(' et ')}.`].filter(Boolean).join(' '));
    }) },
      h('label', {}, 'Montant reçu en €', h('input', { name: 'received', type: 'number', min: '0.01', step: '0.01', required: true, value: net(s.site, s.price).toFixed(2) })),
      h('label', {}, 'Date', h('input', { name: 'soldAt', type: 'date', required: true, max: aujourdhui, value: aujourdhui })),
      h('button', { class: 'bouton fort' }, 'Enregistrer la vente'));
    const prix = h('input', { type: 'number', min: '0.01', step: '0.01', value: s.price, 'aria-label': `Prix de ${s.card.name}`, onchange: async () => {
      try { await modifier(s, { price: Number(prix.value) }); relire(); } catch (e) { prix.value = s.price; annoncer(e.message); }
    } });
    return h('li', { class: 'ligne-vente' }, qui(s),
      h('div', {}, h('strong', {}, s.siteName), h('span', { class: 'petit' }, s.url ? h('a', { href: s.url, target: '_blank', rel: 'noopener' }, 'Voir l’annonce') : h('span', { class: 'discret' }, `depuis le ${jour(s.createdAt, { day: 'numeric', month: 'short' })}`))),
      s.steps.length > 2 ? h('select', { 'aria-label': `Étape de ${s.card.name}`, onchange: essayer(async (e) => { await modifier(s, { step: e.target.value }); relire(); }) }, s.steps.slice(0, -1).map(([v, n]) => h('option', { value: v, selected: v === s.step }, n))) : h('span', {}, 'En vente'),
      h('label', { class: 'prix-vente' }, prix, '€'),
      h('div', { class: 'outils' }, h('button', { class: 'bouton', type: 'button', onclick: (e) => { formulaire.hidden = !formulaire.hidden; e.currentTarget.setAttribute('aria-expanded', !formulaire.hidden); if (!formulaire.hidden) formulaire.elements.received.focus(); }, 'aria-expanded': false }, 'Vendue'),
        h('button', { class: 'lien petit', type: 'button', onclick: essayer(async () => { await api('DELETE', `/api/ventes/${s.id}`); relire(); annoncer(`${s.card.name} n’est plus suivie. Elle reste dans ta collection.${s.url ? ' L’annonce, elle, est toujours en ligne.' : ''}`); }) }, 'Ne plus suivre')),
      !s.owned && h('p', { class: 'petit douteux' }, 'Cette carte n’est plus dans ta collection. Si elle est vendue ailleurs, retire cette annonce.'),
      formulaire);
  };
  const aEnvoyer = current.filter((s) => s.step === 'a_envoyer');
  return [h('div', { class: 'entete' }, h('div', {}, h('h1', { class: 'lecteur' }, 'Ventes'),
    h('div', { class: 'bilan nombre' }, h('strong', {}, euros(t.received)), h('span', {}, `reçus pour ${pluriel(sold.length, 'vente')}`)),
    current.length > 0 && h('p', { class: 'discret' }, `${pluriel(current.length, 'vente')} en cours, pour ${euros(t.asked)}.`)),
    h('a', { class: 'bouton fort', href: '#/collection' }, 'Choisir une carte à vendre')),
  !current.length && !sold.length && h('div', { class: 'vide' }, h('p', {}, 'Tu n’as aucune vente en cours. Dans « Ma collection », clique sur une carte, puis sur « Vendre » : ColleMon prépare l’annonce pour eBay ou Vinted, ou l’envoi à Graded Card Center.')),
  current.length > 0 && h('section', { class: 'rangee-groupe' }, h('div', { class: 'titre-ere' }, h('h2', {}, 'En cours'), aEnvoyer.length > 0 && h('button', { class: 'bouton', type: 'button', onclick: () => bordereau(aEnvoyer) }, 'Bordereau d’envoi')), h('ul', { class: 'liste-ventes' }, current.map(enCours))),
  sold.length > 0 && h('section', { class: 'rangee-groupe' }, h('div', { class: 'titre-ere' }, h('h2', {}, 'Vendues'), h('span', { class: 'petit discret nombre' }, `${t.year} : ${pluriel(t.yearCount, 'vente')}, ${euros(t.yearReceived)}`)),
    h('ul', { class: 'liste-ventes' }, sold.map((s) => h('li', { class: 'ligne-vente' }, qui(s), h('strong', {}, s.siteName), h('span', {}, jour(s.soldAt)), h('strong', { class: 'nombre' }, euros(s.received)),
      h('button', { class: 'lien petit', type: 'button', onclick: essayer(async () => { await modifier(s, { step: 'en_vente' }); relire(); annoncer(`Vente annulée. ${s.card.name} est de nouveau en vente${s.removed ? ' et dans ta collection' : ''}.`); }) }, 'Annuler la vente')))),
    h('p', { class: 'petit discret pied' }, 'À partir de 30 ventes ou de 2 000 € dans l’année sur un même site, ce site transmet le total aux impôts. Être déclaré ne veut pas dire être imposé.'))];
}

/** Liste à imprimer et à glisser dans le colis pour Graded Card Center. */
function bordereau(ventes) {
  const coffre = h('input', { type: 'text', value: localStorage.getItem('vault-id') ?? '', maxlength: 40, oninput: () => localStorage.setItem('vault-id', coffre.value.trim()) });
  const numeroCoffre = h('strong');
  vente.replaceChildren(h('button', { class: 'fermer', type: 'button', onclick: () => vente.close(), 'aria-label': 'Fermer' }, '×'),
    h('div', { class: 'bordereau' }, h('div', { class: 'ecran' }, h('h2', {}, 'Bordereau d’envoi'), h('p', {}, 'Glisse-le dans ton colis. Ton « Vault ID » est affiché dans ton compte Graded Card Center : sans lui, ils ne sauront pas à qui sont les cartes. Vérifie aussi l’adresse sur leur site avant d’envoyer.'),
      h('label', { class: 'champ' }, 'Vault ID', coffre), h('button', { class: 'bouton fort', type: 'button', onclick: () => { numeroCoffre.textContent = coffre.value.trim() || 'à écrire à la main : ____________'; print(); } }, 'Imprimer')),
    h('div', { class: 'feuille' }, h('h2', {}, 'Envoi au coffre Graded Card Center'), h('p', { class: 'papier' }, 'Vault ID : ', numeroCoffre), h('p', {}, 'GCC, 383 rue Louis Rustin, Technopole, 74160 Archamps'),
      h('table', {}, h('thead', {}, h('tr', {}, ['Carte', 'Numéro', 'Série', 'Gradation'].map((x) => h('th', {}, x)), h('th', { class: 'droite' }, 'Valeur'))),
        h('tbody', {}, ventes.map((s) => h('tr', {}, h('td', {}, s.card.name), h('td', { class: 'nombre' }, numero(s.card)), h('td', {}, s.card.setName), h('td', {}, note(`${s.card.grader} ${s.card.grade}`)), h('td', { class: 'droite nombre' }, euros(s.price)))))),
      h('p', {}, h('strong', { class: 'nombre' }, `${pluriel(ventes.length, 'carte')}, ${euros(ventes.reduce((x, s) => x + s.price, 0))}`)))));
  vente.showModal();
}

// --- Fiche d'une carte -----------------------------------------------------

function courbe(points) {
  if (points.length < 2) return h('p', { class: 'discret' }, 'La courbe apparaîtra dès le deuxième relevé. L’application en fait un par jour.');
  const [W, H, G, D, T, B] = [560, 190, 62, 14, 26, 24];
  const x0 = Date.parse(points[0].date);
  const x1 = Date.parse(points.at(-1).date);
  const val = points.map((p) => p.amount);
  const marge = (Math.max(...val) - Math.min(...val)) * 0.12 || val[0] * 0.1;
  const bas = Math.max(0, Math.min(...val) - marge);
  const haut = Math.max(...val) + marge;
  const X = (d) => G + ((Date.parse(d) - x0) / (x1 - x0)) * (W - G - D);
  const Y = (v) => H - B - ((v - bas) / (haut - bas)) * (H - T - B);
  const court = { day: 'numeric', month: 'short' };
  const dessin = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Prix du ${jour(points[0].date)} au ${jour(points.at(-1).date)}, de ${euros(val[0])} à ${euros(val.at(-1))}` });
  for (const v of [bas, (bas + haut) / 2, haut]) {
    dessin.append(svg('line', { x1: G, x2: W - D, y1: Y(v), y2: Y(v), class: 'axe' }), svg('text', { x: G - 8, y: Y(v) + 4, 'text-anchor': 'end' }, euros(v)));
  }
  dessin.append(svg('text', { x: G, y: H - 5 }, jour(points[0].date, court)), svg('text', { x: W - D, y: H - 5, 'text-anchor': 'end' }, jour(points.at(-1).date, court)),
    svg('polyline', { points: points.map((p) => `${X(p.date)},${Y(p.amount)}`).join(' '), class: 'trace' }));
  const fil = svg('line', { y1: T, y2: H - B, class: 'fil', visibility: 'hidden' });
  const rond = svg('circle', { r: 5, class: 'rond' });
  dessin.append(fil, rond);
  const bulle = h('div', { class: 'bulle', hidden: true });
  const montrer = (p, survol) => {
    rond.setAttribute('cx', X(p.date)); rond.setAttribute('cy', Y(p.amount));
    fil.setAttribute('x1', X(p.date)); fil.setAttribute('x2', X(p.date));
    fil.setAttribute('visibility', survol ? 'visible' : 'hidden');
    bulle.hidden = !survol;
    bulle.textContent = `${jour(p.date, court)} : ${euros(p.amount)}`;
    bulle.style.left = `${Math.min(84, Math.max(16, (X(p.date) / W) * 100))}%`;
  };
  montrer(points.at(-1), false);
  dessin.addEventListener('pointermove', (e) => {
    const r = dessin.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    montrer(points.reduce((a, b) => (Math.abs(X(b.date) - px) < Math.abs(X(a.date) - px) ? b : a)), true);
  });
  dessin.addEventListener('pointerleave', () => montrer(points.at(-1), false));
  return h('div', { class: 'plein' }, h('div', { class: 'courbe' }, dessin, bulle),
    h('details', { class: 'petit' }, h('summary', {}, 'Voir les relevés'), h('table', {}, h('tbody', {}, points.toReversed().map((p) => h('tr', {}, h('td', {}, jour(p.date)), h('td', { class: 'droite nombre' }, euros(p.amount))))))));
}

let modifiee = false;
let versionVue = null;
let exemplaireVu = null; // celui dont la fiche montre le visuel

const ouvrir = essayer(async (id, itemId = null) => {
  versionVue = null;
  exemplaireVu = itemId;
  modifiee = false;
  await remplirFiche(id);
  if (!dialog.open) dialog.showModal();
});

async function remplirFiche(id) {
  const c = await api('GET', `/api/cartes/${encodeURIComponent(id)}`);
  const chemin = `/api/cartes/${encodeURIComponent(id)}`;
  const agir = (fn) => essayer(async (e) => { e?.preventDefault?.(); await fn(e); modifiee = true; await remplirFiche(id); });
  const vue = c.versions.find((v) => v.key === (versionVue ?? c.items[0]?.version)) ?? c.versions.find((v) => v.key === c.defaultVersion);
  const p = vue?.price;
  const points = p ? vue.points.filter((x) => x.source === (p.source === 'offre' ? 'cardmarket' : p.source)) : [];
  const option = (v, n, actif) => h('option', { value: v, selected: v === actif }, n);

  const mien = c.items.find((i) => i.itemId === exemplaireVu) ?? c.items.find((i) => !i.graded) ?? c.items[0] ?? c;
  const annonces = (c.listings?.list ?? []).filter((l) => l.status === 'available' && l.median_amount);
  const aujourdhui = new Date().toLocaleDateString('sv');

  dialog.replaceChildren(h('button', { class: 'fermer', onclick: () => dialog.close(), 'aria-label': 'Fermer la fiche' }, '×'),
    h('div', { class: 'fiche' },
      h('div', { class: 'grande' }, h('button', { class: 'carte rangee possedee', type: 'button', onclick: () => agrandir(mien), 'aria-label': `Agrandir ${c.name}` }, visuel(mien, 'zoom')),
        h('p', { class: 'petit discret' }, [c.rarity && rarete(c.rarity).nom, c.illustrator && `Illustration : ${c.illustrator}`, mien.scan ? 'Ma photo' : c.imageLang === 'en' && 'Image de la version anglaise'].filter(Boolean).map((x) => h('span', { style: 'display:block' }, x)))),
      h('div', {},
        h('div', { class: 'titre-fiche' }, h('h2', { style: 'font-size:1.7rem' }, c.name), h('p', { class: 'discret' }, `${numero(c)}, ${c.setName}`),
          c.offline && h('p', { class: 'petit' }, 'Fiche non actualisée : la source est injoignable. Les dernières données connues sont affichées.')),

        h('section', {}, h('h3', {}, 'Dans ma collection'),
          c.items.map((i) => h('div', { class: 'exemplaire' },
            h('select', { 'aria-label': 'Version', onchange: agir((e) => { versionVue = e.target.value; return api('PATCH', `/api/exemplaires/${i.itemId}`, { version: e.target.value }); }) }, c.versions.map((v) => option(v.key, v.label, i.version))),
            !i.graded && h('select', { 'aria-label': 'État', onchange: agir((e) => api('PATCH', `/api/exemplaires/${i.itemId}`, { condition: e.target.value })) }, etat.conditions.map((x) => option(x, x, i.condition))),
            h('input', { type: 'number', min: 1, max: 999, value: i.qty, 'aria-label': 'Quantité', onchange: agir((e) => api('PATCH', `/api/exemplaires/${i.itemId}`, { qty: Number(e.target.value) })) }),
            h('button', { class: 'lien', onclick: agir(() => api('DELETE', `/api/exemplaires/${i.itemId}`)) }, 'Retirer'),
            gradation(i, (champs) => agir(() => enregistrerGradation(i, champs))()),
            h('button', { class: 'bouton avec-icone', type: 'button', onclick: () => choisirPhoto(i, agir(() => { exemplaireVu = i.itemId; })) }, appareil(), i.scan ? 'Changer ma photo' : 'Mettre ma photo'),
            boutonVendre(i),
            i.scan && h('button', { class: 'lien petit', type: 'button', onclick: agir(() => api('DELETE', `/api/exemplaires/${i.itemId}/scan`)) }, 'Remettre le visuel'))),
          h('button', { class: c.items.length ? 'bouton' : 'bouton fort', onclick: agir(() => api('POST', '/api/exemplaires', { cardId: c.id })) }, c.items.length ? 'Ajouter une autre version' : 'Ajouter à ma collection')),

        mien.graded === true && h('section', {}, h('h3', {}, mien.grader && mien.grade ? `Prix en ${note(`${mien.grader} ${mien.grade}`)}` : 'Prix de la carte gradée'),
          mien.price?.source === 'gradee' ? [h('div', { class: 'nombre' }, h('span', { class: 'prix' }, euros(mien.price.amount))), h('p', { class: 'petit discret' }, `${source(mien.price)}.`)]
            : h('p', { class: 'discret' }, mien.grader && mien.grade ? 'Aucune vente fiable de cette carte en français pour cette note. En attendant, elle est comptée au prix de la carte loose.' : 'Choisis la société et la note de ta carte pour voir son prix.')),

        h('section', {}, h('h3', {}, mien.graded === true ? 'Prix de la carte loose' : 'Prix'),
          c.versions.length > 1 && h('select', { 'aria-label': 'Version affichée', onchange: (e) => { versionVue = e.target.value; remplirFiche(id); } }, c.versions.map((v) => option(v.key, v.label, vue?.key))),
          p ? [h('div', { class: 'nombre' }, h('span', { class: 'prix' }, euros(p.amount)), '  ', tendance(vue.evolution), vue.evolution && ' sur 1 mois'),
            h('p', { class: 'petit discret' }, `${source(p)}, relevé du ${jour(p.asOf)}. ${p.source === 'offre' ? 'Carte proche du neuf. C’est un prix demandé, pas une vente.' : 'Tous états confondus.'}`), courbe(points)]
            : h('p', { class: 'discret' }, 'Pas de prix fiable pour cette version.')),

        gradees(c),

        h('section', {}, h('h3', {}, 'Prix demandés, pas des ventes'),
          annonces.length ? annonces.map((l) => h('p', { class: 'nombre' }, `${l.source === 'vinted' ? 'Vinted' : 'eBay'} : ${euros(l.median_amount)} en général, dès ${euros(l.min_amount ?? l.median_amount)} (${pluriel(l.listing_count ?? 0, 'annonce')})`))
            : h('p', { class: 'discret' }, etat.valo.hasKey || MOBILE ? 'Aucun prix demandé relevé pour l’instant.' : 'Ajoute ta clé dans les réglages pour voir les prix demandés sur eBay et Vinted.'),
          h('div', { class: 'outils' }, h('a', { class: 'bouton', href: c.links.ebay, target: '_blank', rel: 'noopener' }, 'Ventes réussies sur eBay'), h('a', { class: 'bouton', href: c.links.vinted, target: '_blank', rel: 'noopener' }, 'Annonces sur Vinted'))),

        h('section', {}, h('h3', {}, 'Prix que j’ai constatés'),
          c.manual.map((m) => h('p', { class: 'nombre' }, `${m.label ? `${note(m.label)} : ` : ''}${euros(m.amount)} sur ${m.site}, le ${jour(m.date)} `, h('button', { class: 'lien petit', onclick: agir(() => api('DELETE', `/api/prix/${m.id}`)) }, 'Supprimer'))),
          h('form', { class: 'formulaire', onsubmit: agir((e) => { const f = new FormData(e.target); return api('POST', `${chemin}/prix`, { amount: Number(f.get('amount')), date: f.get('date'), site: f.get('site'), label: f.get('label') }); }) },
            h('label', {}, 'Prix en €', h('input', { name: 'amount', type: 'number', min: '0.01', step: '0.01', required: true })),
            h('label', {}, 'Carte', h('select', { name: 'label' }, h('option', { value: '' }, 'Loose'), [...new Set([...c.items.filter((i) => i.grader && i.grade).map((i) => `${i.grader} ${i.grade}`), 'PSA 10', 'PSA 9', 'PSA 8', 'PSA 7'])].map((x) => h('option', { value: x }, note(x))))),
            h('label', {}, 'Site', h('select', { name: 'site' }, [['Vinted'], ['eBay'], ['Graded Card Center'], ['Cardmarket français', 'Cardmarket, offre en français la moins chère'], ['Autre']].map(([x, nom]) => h('option', { value: x }, nom ?? x)))),
            h('label', {}, 'Date', h('input', { name: 'date', type: 'date', value: aujourdhui, max: aujourdhui, required: true })),
            h('button', { class: 'bouton' }, 'Noter ce prix'))))));
}

dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => { if (modifiee) afficher(true); });

// --- Navigation et suivi ---------------------------------------------------

// Onglets qui réunissent plusieurs pages : un choix en haut de page passe de l'une à l'autre.
const VOLETS = {
  catalogue: { series: 'Cartes', scelles: 'Items scellés' },
  collection: { collection: 'Cartes', 'collection-scelles': 'Items scellés', ouverts: 'Opening' },
  marche: { ventes: 'Ventes', panier: titrePanier, gradation: 'Gradation', statistiques: 'Statistiques' },
};
let jumelle = {}; // série ouverte : la même, côté cartes ou items scellés
let dehors = '#/series'; // dernière page vue hors du simulateur : on y revient en le quittant
const pageSimulateur = creerSimulateur({ h, api, choix, euros, pluriel, logo, image, numero, agrandir, imageOu, imageArticle, detourer, adresse, sortie: () => dehors, annoncer, visuel, profil: () => etat.profil });
const PARENTE = { '': 'series', serie: 'series', scelle: 'scelles', ouvrir: 'ouverts', photo: 'collection' };

/** Marque l'onglet ouvert, qui rouvrira la même page, et renvoie le choix à poser en haut de page. */
function situer(nom) {
  const ici = PARENTE[nom] ?? nom;
  const [onglet, volets] = Object.entries(VOLETS).find(([, v]) => v[ici]) ?? [ici];
  for (const a of document.querySelectorAll('.reliure [data-onglet]')) {
    const actif = a.dataset.onglet === onglet;
    a.toggleAttribute('aria-current', actif);
    if (actif && volets) a.href = `#/${ici}`;
  }
  return volets && h('nav', { class: 'volets', 'aria-label': 'Choix de la page' }, Object.entries(volets).map(([page, titre]) => h('a', { href: jumelle[page] ?? `#/${page}`, 'aria-current': page === ici ? 'page' : null }, typeof titre === 'function' ? titre() : titre)));
}

let tour = 0;
let montree = ''; // l'adresse de la page affichée
async function afficher(garder = false) {
  const moi = ++tour;
  const [, nom = 'series', arg = ''] = location.hash.split('/');
  const pages = { series: pageSeries, serie: pageSerie, scelles: pageScelles, scelle: pageScelle, simulateur: pageSimulateur, collection: pageCollection, 'collection-scelles': pageCollectionScelles, ouverts: pageOuverts, ouvrir: pageOuvrir, profil: pageProfil, photo: pagePhoto, gradation: pageGradation, ventes: pageVentes, panier: pagePanier, statistiques: pageStatistiques, reglages: pageReglages, recherche: pageRecherche };
  const haut = scrollY;
  let contenu;
  let autre = {};
  try {
    contenu = await (pages[nom] ?? pageSeries)(decodeURIComponent(arg), (liens) => { autre = liens; });
  } catch (e) {
    contenu = [h('div', { class: 'vide' }, h('h1', {}, 'Page indisponible'), h('p', {}, e.message))];
  }
  if (moi !== tour) return;
  const ici = location.hash;
  const poser = () => poserPage(contenu, autre, nom, pages[nom] ? nom : 'series', garder ? haut : 0);
  if (!garder && ici !== montree && ici.startsWith('#/simulateur') && montree.startsWith('#/simulateur')) await passer(poser, montree, ici); else poser();
  montree = ici;
}
function poserPage(contenu, autre, nom, connue, haut) {
  // Le simulateur est un endroit à part : le haut de page de ColleMon laisse place au sien (simulateur.css).
  document.documentElement.dataset.lieu = contenu[0]?.matches?.('.simu') ? 'simulateur' : '';
  if (nom !== 'simulateur') dehors = location.hash || '#/series';
  jumelle = autre;
  page.replaceChildren(...[situer(connue), ...contenu.flat(3)].filter(Boolean));
  const volet = page.querySelector('.volets [aria-current]'); // sur un petit écran, la rangée défile
  if (volet) volet.parentElement.scrollLeft = volet.offsetLeft + volet.offsetWidth / 2 - volet.parentElement.clientWidth / 2;
  scrollTo(0, haut);
}

let aRelire = false;
async function suivre() {
  const avant = etat;
  try { etat = await api('GET', '/api/etat'); } catch (e) { $('#bandeau').textContent = e.message; return; }
  if (!retourEnCours) montrerRetour(etat.history);
  // Des nouveautés sont arrivées de l'autre appareil : la page les montre, sauf si une saisie est en cours.
  if (avant && etat.telephone && avant.telephone && etat.telephone.revision !== avant.telephone.revision) aRelire = true;
  if (aRelire && !location.hash.startsWith('#/simulateur') && !document.querySelector('dialog[open]') && !document.activeElement?.matches('input, textarea, select')) { aRelire = false; afficher(true); }
  montrerProfil();
  const j = etat.catalogJob;
  $('#bandeau').textContent = j ? `Téléchargement du catalogue${j.total ? ` : ${j.done} séries sur ${j.total}` : ''}. C’est plus long la première fois.` : etat.error ?? '';
  const enSeries = !location.hash || location.hash === '#/series';
  if (avant?.catalogJob && !j && enSeries) afficher(true);
  if (['#/statistiques', '#/statistiques/scelles'].includes(location.hash) && !dialog.open && !zoom.open && (etat.marketJob?.done !== avant?.marketJob?.done || Boolean(etat.marketJob) !== Boolean(avant?.marketJob))) afficher(true);
  if (avant?.pricesJob && !etat.pricesJob && (location.hash.startsWith('#/collection') || location.hash === '#/gradation') && !dialog.open) afficher(true);
}

// Sur une longue page, un bouton pour remonter.
const remonter = h('button', { type: 'button', id: 'remonter', hidden: true, title: 'Revenir en haut', 'aria-label': 'Revenir en haut', onclick: () => { scrollTo({ top: 0 }); page.focus({ preventScroll: true }); } }, '↑');
document.body.append(remonter);
addEventListener('scroll', () => { remonter.hidden = scrollY < 1500; }, { passive: true });

addEventListener('hashchange', () => { for (const d of [zoom, vente, classeur, partage, population, dialog]) if (d.open) d.close(); afficher(); });
if (MOBILE) $('#recherche input').placeholder = 'Chercher';
$('#recherche').addEventListener('submit', (e) => {
  e.preventDefault();
  if (MOBILE) document.activeElement?.blur(); // range le clavier
  const q = e.target.q.value.trim();
  if (q) location.hash = `#/recherche/${encodeURIComponent(q)}`;
});

await suivre();
await afficher();
const minuteur = setInterval(suivre, 3000);
