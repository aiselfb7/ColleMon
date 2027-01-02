// Les comptes et le classement du simulateur. La connexion passe par Firebase (connexion.js, chargé seulement quand on en a besoin) ; les fiches, par Firestore, avec de simples demandes.
// Ce qui part en ligne : le pseudo, le dessin, et ce que dit `GET /api/simulateur/score`. Jamais l'adresse e-mail, ni rien de la vraie collection.
import { AVATARS, dessinAvatar } from './avatars.js';
import { CONFIG } from './joueurs-config.js';
import { dollars } from './monnaie.js';
import { lireNote } from './notes.js';

export const PSEUDO = /^[A-Za-z0-9_-]{3,16}$/;
/** Les classements : le champ qui les range, leur nom, et ce qu'on en dit. */
const TRIS = [['total', 'Dix meilleures cartes'], ['best', 'Plus belle carte'], ['all', 'Collection'], ['luck', 'Rendement']];
const DITS = { total: 'La valeur des dix cartes différentes les plus chères de chacun, notées ou non.', best: 'La carte la plus chère de chacun.', all: 'La valeur de toutes les cartes de chacun.', luck: 'Ce que valent les cartes pour 100 € dépensés, ventes comprises. Il faut avoir ouvert 50 boosters.' };

// --- Les fiches, telles que Firestore les écrit ------------------------------------

export function versChamp(v) {
  if (typeof v === 'number') return { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(versChamp) } };
  if (v && typeof v === 'object') return { mapValue: { fields: versChamps(v) } };
  return { stringValue: String(v) };
}
export const versChamps = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, versChamp(v)]));
export function depuisChamp(f) {
  if ('integerValue' in f || 'doubleValue' in f) return Number(f.integerValue ?? f.doubleValue);
  if (f.arrayValue) return (f.arrayValue.values ?? []).map(depuisChamp);
  if (f.mapValue) return Object.fromEntries(Object.entries(f.mapValue.fields ?? {}).map(([k, v]) => [k, depuisChamp(v)]));
  return f.stringValue ?? f.timestampValue ?? null;
}
const nombre = (v) => (Number.isFinite(v) && v >= 0 ? v : 0);
/** Une fiche lue en ligne, ou null si elle ne se lit pas : elle vient de quelqu'un d'autre, rien n'y est cru sur parole. */
export function lireFiche(doc) {
  const d = Object.fromEntries(Object.entries(doc?.fields ?? {}).map(([k, v]) => [k, depuisChamp(v)]));
  if (!PSEUDO.test(d.name ?? '')) return null;
  return {
    uid: doc.name.split('/').pop(), name: d.name, slug: d.name.toLowerCase(), icon: AVATARS.some(([id]) => id === d.icon) ? d.icon : 'dresseur', color: /^#[0-9a-f]{6}$/.test(d.color) ? d.color : '#ffc91f',
    total: nombre(d.total), best: nombre(d.best), luck: Number.isFinite(d.luck) ? nombre(d.luck) : null, boosters: nombre(d.boosters), distinct: nombre(d.distinct), all: nombre(d.all), kept: nombre(d.kept),
    cards: (Array.isArray(d.cards) ? d.cards : []).slice(0, 10).map((c) => String(c).split('|')).filter(([id]) => /^[\w.-]{1,40}$/.test(id)).map(([id, kind, grade, value]) => ({ id, kind: kind === 'reverse' || kind === 'promo' ? kind : '', grade: lireNote(grade).valeur ? grade : '', value: nombre(Number(value)) })),
  };
}

/** Mes cartes, comme la fiche les garde : « numéro|genre|note|valeur ». */
export const enTextes = (cards) => cards.map((c) => [c.id, c.kind === 'swirl' ? '' : c.kind, /* le règlement de la base ne connaît pas les swirls */ c.grade, c.value].join('|'));

/** Ce que répond Firebase, dit simplement. */
export function expliquer(e) {
  if (e?.dit) return e.message;
  const code = String(e?.code ?? e?.message ?? '');
  return [
    [/email-already-in-use/, 'Il y a déjà un compte avec cette adresse. Connecte-toi.'],
    [/invalid-email|missing-email/, 'Cette adresse e-mail n’est pas lisible.'],
    [/weak-password|missing-password/, 'Il faut un mot de passe d’au moins 6 caractères.'],
    [/invalid-credential|wrong-password|user-not-found|invalid-login/, 'L’adresse ou le mot de passe ne va pas.'],
    [/too-many-requests/, 'Trop d’essais. Attends quelques minutes.'],
    [/popup-closed|cancelled-popup/, 'La fenêtre Google s’est fermée avant la fin.'],
    [/popup-blocked|operation-not-supported|web-storage/, 'La fenêtre Google n’a pas pu s’ouvrir ici. Passe par ton adresse e-mail.'],
    [/unauthorized-domain|operation-not-allowed|configuration-not-found/, 'Cette façon de se connecter n’est pas encore activée.'],
    [/requires-recent-login/, 'Par sécurité, reconnecte-toi puis recommence.'],
    [/network|Failed to fetch|Load failed|NetworkError/i, 'Pas de connexion à Internet.'],
  ].find(([r]) => r.test(code))?.[1] ?? 'Le service des comptes ne répond pas. Réessaie dans un moment.';
}

/** Une erreur dont le texte se montre tel quel. */
const dire = (texte) => Object.assign(new Error(texte), { dit: true });

const G = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"/><path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"/><path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z"/><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"/></svg>';

export function creerJoueurs({ h, api, choix, image, agrandir, possedee, annoncer, lien, pluriel, profil, deuxFois }) {
  const racine = `projects/${CONFIG.projectId}/databases/(default)/documents`;
  const adresse = `${CONFIG.essai?.fiches ?? 'https://firestore.googleapis.com'}/v1/${racine}`;
  const marque = (v) => { try { if (v === undefined) return localStorage.getItem('joueur'); if (v) localStorage.setItem('joueur', v); else localStorage.removeItem('joueur'); } catch { /* navigation privée */ } return null; };

  // --- La connexion ------------------------------------------------------------------

  let moi = null; // { uid, google }, quand on est connecté
  let fiche = null; // ma fiche en ligne
  let ouverte; // la connexion, chargée une seule fois
  const suivi = [];
  const branches = []; // les amis et le marché : { visite(), partir(), chez(joueur) }
  function connexion() {
    ouverte ??= import('./connexion.js').then((m) => new Promise((pret) => {
      const c = m.creerConnexion(CONFIG);
      c.suivre((u) => { const change = u?.uid !== moi?.uid; moi = u; if (change) fiche = null; marque(u ? u.uid : ''); pret(c); for (const f of suivi) f(change); });
    }));
    ouverte.catch(() => { ouverte = null; });
    return ouverte;
  }

  async function demander(chemin, corps, prive) {
    const jeton = prive && await (await connexion()).jeton();
    const r = await fetch(`${adresse}${chemin}`, { method: corps ? 'POST' : 'GET', headers: { ...(corps && { 'Content-Type': 'application/json' }), ...(jeton && { Authorization: `Bearer ${jeton}` }) }, body: corps && JSON.stringify(corps) });
    const lu = await r.json();
    if (!r.ok) throw Object.assign(new Error((lu.error ?? lu[0]?.error)?.status ?? 'erreur'), { status: r.status });
    return lu;
  }
  const lireUne = async (uid) => { try { return lireFiche(await demander(`/joueurs/${encodeURIComponent(uid)}`)); } catch (e) { if (e.status === 404) return null; throw e; } };
  const ecrire = (d) => ({ update: { name: `${racine}/joueurs/${moi.uid}`, fields: versChamps(d) }, updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }] });
  const maFiche = async () => { await connexion(); return moi ? (fiche ??= await lireUne(moi.uid)) : null; };

  /** Enregistre ma fiche, avec le score du moment. `qui` : { name, icon, color }. Un nouveau pseudo se prend et l'ancien se rend d'un même geste. */
  async function enregistrer(qui) {
    const slug = qui.name.toLowerCase();
    const score = await api('GET', '/api/simulateur/score');
    const ecrits = [ecrire({ name: qui.name, slug, icon: qui.icon, color: qui.color, ...score, cards: enTextes(score.cards) })];
    if (slug !== fiche?.slug) ecrits.push({ update: { name: `${racine}/pseudos/${slug}`, fields: versChamps({ uid: moi.uid }) }, currentDocument: { exists: false } }, ...(fiche ? [{ delete: `${racine}/pseudos/${fiche.slug}` }] : []));
    try { await demander(':commit', { writes: ecrits }, true); } catch (e) {
      if (slug !== fiche?.slug && (e.status === 409 || e.status === 403) && await demander(`/pseudos/${slug}`).then(() => true, () => false)) throw dire('Ce pseudo est déjà pris.');
      throw e;
    }
    fiche = { ...fiche, uid: moi.uid, ...qui, slug, ...score, luck: score.luck ?? null };
    envoye = JSON.stringify(score);
    listes.clear();
  }

  let envoye = ''; // le dernier score parti
  let minuteur;
  /** Le simulateur a bougé : le score part un peu plus tard, une fois pour plusieurs gestes, et seulement si on a un compte. Sans Internet, il partira au prochain geste. */
  function bouger() {
    if (!marque()) return;
    passer();
    clearTimeout(minuteur);
    minuteur = setTimeout(async () => {
      try {
        if (!await maFiche()) return;
        if (JSON.stringify(await api('GET', '/api/simulateur/score')) !== envoye) await enregistrer({ name: fiche.name, icon: fiche.icon, color: fiche.color });
        await publier();
      } catch { /* la prochaine fois */ }
    }, 15_000);
  }

  let publiee; // { uid, cards, quand } : la dernière collection envoyée
  /** Toutes mes cartes du simulateur, pour mes amis. Un envoi par minute au plus : le suivant attend son tour. */
  async function publier() {
    const { cards } = await api('GET', '/api/simulateur/collection');
    if (publiee?.uid === moi.uid && publiee.cards === cards) return;
    if (Date.now() - (publiee?.quand ?? 0) < 60_000) { setTimeout(bouger, 50_000); return; }
    publiee = { uid: moi.uid, cards, quand: Date.now() };
    try { await demander(':commit', { writes: [{ update: { name: `${racine}/collections/${moi.uid}`, fields: versChamps({ cards }) }, updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }] }] }, true); } catch (e) { publiee.cards = null; throw e; }
  }
  let passage = 0;
  /** Une fois par minute au plus : l'argent de mes ventes, et les demandes d'amis. */
  function passer() {
    if (Date.now() - passage < 60_000) return;
    passage = Date.now();
    setTimeout(async () => { try { if (await maFiche()) for (const b of branches) await b.visite?.(); } catch { /* la prochaine fois */ } }, 1200);
  }

  // --- Le classement -----------------------------------------------------------------

  let tri = 'total';
  const listes = new Map(); // tri → { quand, joueurs }
  async function classer(champ) {
    const gardee = listes.get(champ);
    if (gardee && Date.now() - gardee.quand < 60_000) return gardee.joueurs;
    const lu = await demander(':runQuery', { structuredQuery: { from: [{ collectionId: 'joueurs' }], orderBy: [{ field: { fieldPath: champ }, direction: 'DESCENDING' }], limit: 100 } });
    const joueurs = lu.map((x) => x.document && lireFiche(x.document)).filter((j) => j && j[champ] > 0);
    listes.set(champ, { quand: Date.now(), joueurs });
    return joueurs;
  }
  const connues = new Map(); // les cartes des autres, lues dans mon propre catalogue
  async function cartesDe(joueurs, combien) {
    const ids = [...new Set(joueurs.flatMap((j) => j.cards.slice(0, combien).map((c) => c.id)))].filter((id) => !connues.has(id));
    for (let i = 0; i < ids.length; i += 300) for (const c of await api('GET', `/api/simulateur/fiches?ids=${ids.slice(i, i + 300).map(encodeURIComponent).join(',')}`)) connues.set(c.id, c);
  }
  const avatar = ({ icon, color }, classe = '') => { const el = h('span', { class: `avatar ${classe}`, style: `--avatar:${color}` }); el.innerHTML = dessinAvatar(icon, color); return el; };
  const montrer = (j, champ) => dollars(j[champ]);

  function rang(j, i, champ) {
    return h('li', { class: j.uid === moi?.uid ? 's-moi' : '' }, h('a', { href: lien('joueur', j.uid), 'data-place': i < 3 ? i + 1 : null },
      h('b', { class: 's-place-no nombre' }, String(i + 1)), avatar(j),
      h('span', { class: 's-joueur' }, h('strong', {}, j.name), h('span', { class: 's-serie nombre' }, pluriel(j.boosters, 'booster'))),
      h('span', { class: 's-trois', 'aria-hidden': 'true' }, j.cards.slice(0, champ === 'best' ? 1 : 3).map((c) => connues.get(c.id)).filter(Boolean).map((c) => image(c, 'low'))),
      h('strong', { class: 's-score nombre' }, montrer(j, champ))));
  }

  /** Ce qui demande un compte : tant qu'il n'y en a pas, de quoi en créer un. `contenu()` est appelé une fois connecté. */
  async function porte(phrase, contenu, titre) {
    const zone = h('div', { class: 's-porte' });
    async function tout() {
      try {
        await maFiche();
        if (moi && fiche) { const c = await contenu(); zone.replaceChildren(...(Array.isArray(c) ? c : [c])); return; }
      } catch (e) { zone.replaceChildren(h('div', { class: 's-accueil' }, h('h1', {}, titre)), h('p', { class: 's-rien' }, expliquer(e))); return; }
      zone.replaceChildren(h('div', { class: 's-accueil' }, h('h1', {}, titre), h('p', { class: 's-bienvenue' }, phrase)), h('section', { class: 's-compte s-seul' }, moi ? sePresenter(tout) : seConnecter()));
    }
    const suivre = (change) => { if (!zone.isConnected) { suivi.splice(suivi.indexOf(suivre), 1); return; } if (change) tout(); };
    await tout();
    setTimeout(() => suivi.push(suivre));
    return zone;
  }

  async function page() {
    const liste = h('div', { class: 's-rangs' });
    const compte = h('section', { class: 's-compte' });
    let demande = 0;
    async function remplir() {
      const ici = ++demande;
      const dit = h('p', { class: 's-aide' }, DITS[tri]);
      if (!liste.childElementCount) liste.replaceChildren(h('p', { class: 's-rien' }, 'Le classement arrive…'));
      try {
        const joueurs = await classer(tri);
        await cartesDe(joueurs, 3);
        if (ici !== demande) return;
        const a = joueurs.findIndex((j) => j.uid === moi?.uid);
        liste.replaceChildren(dit, joueurs.length ? h('ol', {}, joueurs.map((j, i) => rang(j, i, tri))) : h('p', { class: 's-rien' }, 'Personne pour l’instant. La première place est à prendre.'),
          fiche && a < 0 && joueurs.length >= 100 ? h('p', { class: 's-aide' }, 'Tu n’es pas encore dans les cent premiers.') : '');
      } catch (e) { if (ici === demande) liste.replaceChildren(h('p', { class: 's-rien' }, expliquer(e))); }
    }
    const montrerCompte = async () => {
      try { await maFiche(); } catch (e) { compte.replaceChildren(h('p', { class: 's-aide' }, expliquer(e))); return; }
      compte.replaceChildren(...(!moi ? seConnecter() : !fiche ? sePresenter(tout) : monCompte(tout)));
    };
    async function tout() { await montrerCompte(); await remplir(); }
    const suivre = (change) => { if (!compte.isConnected) { suivi.splice(suivi.indexOf(suivre), 1); return; } if (change) tout(); };
    compte.append(h('p', { class: 's-aide' }, 'Un instant…'));
    setTimeout(() => { suivi.push(suivre); tout().then(bouger); });
    return [h('div', { class: 's-accueil' }, h('h1', {}, 'Classement')), h('div', { class: 's-classement' }, compte, h('div', {}, h('div', { class: 's-genres' }, choix(TRIS, tri, (t) => { tri = t; remplir(); })), liste))];
  }

  // --- Mon compte --------------------------------------------------------------------

  /** Un formulaire qui dit ce qui ne va pas sous ses champs. */
  function formulaire(champs, texte, faire, reste) {
    const erreur = h('p', { class: 's-faute', role: 'alert' });
    const ok = h('button', { type: 'submit', class: 'bouton fort' }, texte);
    return h('form', { novalidate: true, onsubmit: async (e) => {
      e.preventDefault();
      ok.disabled = true;
      erreur.textContent = '';
      try { await faire(); } catch (x) { erreur.textContent = expliquer(x); }
      ok.disabled = false;
    } }, champs, erreur, ok, reste);
  }
  const champ = (nom, props) => { const i = h('input', props); return [h('label', {}, nom, i), i]; };

  function seConnecter(nouveau = true) {
    const c = connexion();
    const [mailEl, mail] = champ('Adresse e-mail', { type: 'email', autocomplete: 'email', inputmode: 'email', autocapitalize: 'none' });
    const [passeEl, passe] = champ('Mot de passe', { type: 'password', autocomplete: nouveau ? 'new-password' : 'current-password' });
    const faute = h('p', { class: 's-faute', role: 'alert' });
    const google = h('button', { type: 'button', class: 'bouton s-google', onclick: async () => {
      faute.textContent = '';
      try { await (await c).google(); } catch (e) { faute.textContent = expliquer(e); }
    } });
    google.innerHTML = G;
    google.append('Continuer avec Google');
    const changer = (v) => (e) => { const la = e.currentTarget.closest('.s-compte'); la.replaceChildren(...seConnecter(v)); la.querySelector('input').value = mail.value; };
    return [h('h2', {}, nouveau ? 'Crée ton compte' : 'Connecte-toi'), nouveau && h('p', { class: 's-aide' }, 'Pour le classement, les amis et le marché. Rien ne s’efface : tu gardes toutes tes cartes, ton argent et ta collection.'), google, faute, h('p', { class: 's-ou' }, 'ou'),
      formulaire([mailEl, passeEl], nouveau ? 'Créer mon compte' : 'Me connecter', async () => { const x = await c; await (nouveau ? x.creer : x.entrer)(mail.value.trim(), passe.value); },
        h('div', { class: 's-liens' }, h('button', { type: 'button', class: 'lien petit', onclick: changer(!nouveau) }, nouveau ? 'J’ai déjà un compte' : 'Créer un compte'),
          !nouveau && h('button', { type: 'button', class: 'lien petit', onclick: async () => { try { await (await c).oublie(mail.value.trim()); annoncer('Si un compte existe à cette adresse, un e-mail pour changer de mot de passe vient de partir.'); } catch (e) { annoncer(expliquer(e)); } } }, 'Mot de passe oublié')))].filter(Boolean);
  }

  /** Le pseudo et le dessin, à la création ou après. */
  function choisirQui(depart, texte, apres, reste) {
    const [nomEl, nom] = champ('Pseudo', { type: 'text', autocomplete: 'nickname', maxlength: '16', autocapitalize: 'none', spellcheck: 'false', value: depart.name });
    let { icon } = depart;
    const couleur = h('input', { type: 'color', value: depart.color, 'aria-label': 'Couleur', oninput: () => dessiner() });
    const dessins = h('div', { class: 's-dessins', role: 'group', 'aria-label': 'Ton dessin' });
    const dessiner = () => dessins.replaceChildren(...AVATARS.map(([id, titre]) => h('button', { type: 'button', title: titre, 'aria-label': titre, 'aria-pressed': icon === id, onclick: () => { icon = id; dessiner(); } }, avatar({ icon: id, color: couleur.value }))));
    dessiner();
    return formulaire([nomEl, dessins, h('label', { class: 's-couleur' }, 'Couleur', couleur)], texte, async () => {
      if (!PSEUDO.test(nom.value.trim())) throw dire('Il faut de 3 à 16 lettres sans accent, chiffres, tirets ou tirets bas.');
      await enregistrer({ name: nom.value.trim(), icon, color: couleur.value });
      await apres();
    }, reste);
  }
  const sortir = async () => { await (await connexion()).sortir(); };

  function sePresenter(tout) {
    const p = profil();
    const propose = (p.name ?? '').normalize('NFD').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 16);
    return [h('h2', {}, 'Ton pseudo'), h('p', { class: 's-aide' }, 'Tout le monde verra ton pseudo, ton dessin, tes dix meilleures cartes du simulateur, ce que vaut ta collection du simulateur et ton nombre de boosters. Tes amis verront toutes tes cartes du simulateur. Jamais ton adresse e-mail ni ta vraie collection.'),
      choisirQui({ name: propose, icon: AVATARS.some(([id]) => id === p.icon) ? p.icon : 'dresseur', color: p.color }, 'C’est parti', tout, h('div', { class: 's-liens' }, h('button', { type: 'button', class: 'lien petit', onclick: sortir }, 'Me déconnecter')))];
  }

  function monCompte(tout) {
    const effacer = deuxFois('lien petit', 'Supprimer mon compte', 'Appuie encore pour tout effacer', async () => {
      const c = await connexion();
      try { for (const b of branches) await b.partir?.(); await demander(':commit', { writes: [{ delete: `${racine}/collections/${moi.uid}` }, { delete: `${racine}/joueurs/${moi.uid}` }, { delete: `${racine}/pseudos/${fiche.slug}` }] }, true); } catch (e) { throw dire(expliquer(e)); }
      fiche = null; envoye = ''; publiee = null; listes.clear();
      try { await c.supprimer(); annoncer('Ton compte est effacé. Tes cartes du simulateur restent là.'); } catch (e) { await c.sortir(); throw new Error(/recent-login/.test(e.code) ? 'Ta fiche est effacée. Reconnecte-toi et recommence pour effacer aussi ton adresse.' : expliquer(e)); }
    });
    const modifier = h('button', { type: 'button', class: 'bouton', onclick: (e) => e.currentTarget.closest('.s-compte').replaceChildren(h('h2', {}, 'Modifier'), choisirQui(fiche, 'Enregistrer', tout, h('div', { class: 's-liens' }, h('button', { type: 'button', class: 'lien petit', onclick: tout }, 'Annuler')))) }, 'Modifier');
    return [h('a', { class: 's-qui', href: lien('joueur', moi.uid) }, avatar(fiche, 'grand'), h('strong', {}, fiche.name)),
      h('dl', {}, h('dt', {}, 'Dix meilleures cartes'), h('dd', { class: 'nombre' }, dollars(fiche.total)), h('dt', {}, 'Plus belle carte'), h('dd', { class: 'nombre' }, dollars(fiche.best)), h('dt', {}, 'Rendement pour 100 €'), h('dd', { class: 'nombre' }, fiche.luck === null ? 'Après 50 boosters' : dollars(fiche.luck))),
      modifier, h('div', { class: 's-liens' }, h('button', { type: 'button', class: 'lien petit', onclick: sortir }, 'Me déconnecter'), effacer)];
  }

  // --- Un joueur ---------------------------------------------------------------------

  async function pageJoueur(uid) {
    let j = null;
    let souci = 'Ce joueur n’est plus dans le classement.';
    try { j = [...listes.values()].flatMap((l) => l.joueurs).find((x) => x.uid === uid) ?? await lireUne(uid); if (j) await cartesDe([j], 10); } catch (e) { souci = expliquer(e); }
    const retour = h('a', { class: 'bouton', href: lien('classement') }, 'Voir le classement');
    if (!j) return h('div', { class: 's-tirages' }, h('h1', {}, 'Personne ici'), h('p', {}, souci), retour);
    const vues = j.cards.map((c) => (connues.has(c.id) ? { ...connues.get(c.id), kind: c.kind, grade: c.grade, value: c.value, qty: 1, copy: 0 } : null)).filter(Boolean);
    let plus = { boutons: [] };
    for (const b of branches) if (b.chez) try { plus = await b.chez(j); } catch { /* sans Internet : le reste suffit */ }
    const somme = plus.cartes ? plus.cartes.reduce((n, c) => n + Math.round(c.value * 100) * c.qty, 0) / 100 : j.all;
    const info = (t, v) => h('div', {}, h('dt', {}, t), h('dd', { class: 'nombre' }, v));
    return h('div', { class: 's-tirages s-vitrine' }, h('div', { class: 's-tete-joueur' }, avatar(j, 'grand'), h('div', {}, h('h1', {}, j.name), h('div', { class: 's-boutons' }, plus.boutons, j.uid !== marque() && h('a', { class: 'bouton', href: lien('marche', j.name) }, 'Ses annonces')))),
      h('dl', { class: 's-infos' }, info('Sa collection vaut', dollars(somme)), info('Cartes', (plus.cartes ? plus.cartes.reduce((n, c) => n + c.qty, 0) : j.kept).toLocaleString('fr-FR')), info('Différentes', j.distinct.toLocaleString('fr-FR')), info('Boosters ouverts', j.boosters.toLocaleString('fr-FR')), info('Plus belle carte', dollars(j.best)), info('Rendement pour 100 €', j.luck === null ? 'Pas encore' : dollars(j.luck))),
      vues.length > 0 && !plus.collection && [h('h2', {}, 'Ses dix meilleures cartes'), h('ul', { class: 's-grille' }, vues.map((c) => possedee(c, () => agrandir(connues.get(c.id)))))], plus.collection ? [h('h2', {}, 'Toutes ses cartes'), plus.collection] : !vues.length && h('p', {}, 'Pas encore de carte.'), retour);
  }

  /** Ce que les amis et le marché partagent avec les comptes. */
  const ligne = { demander, racine, maFiche, moi: () => moi, avatar, lireFiche, depuisChamp, versChamps, expliquer, dire, connaitre: cartesDe, carte: (id) => connues.get(id), porte, PSEUDO, erreurSure: (e) => e.status >= 400 && e.status < 500 };
  return { page, pageJoueur, bouger, ligne, marque, brancher: (b) => { branches.push(b); return b; } };
}
