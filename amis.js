// Les amis du simulateur : on s'ajoute par pseudo, l'autre accepte, et chacun voit alors toutes les cartes du jeu de l'autre. Ce que vaut une collection se calcule ici, avec ma propre cote : un prix venu d'ailleurs ne se croit pas.
import { dollars } from './monnaie.js';
import { lireNote } from './notes.js';

/** Le texte d'une collection (voir `pack` dans serveur/echanges.js) → [[carte, genre, note, combien], …]. Ce qui ne se lit pas est laissé de côté. */
export const lireCollection = (texte) => String(texte ?? '').split(';').slice(0, 12_000).map((t) => t.split('|')).map(([id, kind = '', grade = '', n]) => [id, kind, grade, Number(n)])
  .filter(([id, kind, grade, n]) => /^[\w.-]{1,40}$/.test(id) && ['', 'reverse', 'promo', 'swirl'].includes(kind) && (grade === '' || lireNote(grade).valeur > 0) && Number.isInteger(n) && n > 0 && n < 1e6);
export const paire = (a, b) => [a, b].sort();
const sansAccent = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function creerAmis({ h, api, choix, agrandir, possedee, annoncer, lien, pluriel, deuxFois, image }, joueurs) {
  const { demander, racine, maFiche, moi, avatar, lireFiche, depuisChamp, versChamps, expliquer, dire, connaitre, carte, porte, PSEUDO } = joueurs.ligne;
  const pastille = h('span', { class: 's-pastille nombre', hidden: true });

  // --- Les liens entre joueurs, en ligne ----------------------------------------------

  let gardes = null; // { uid, quand, liens }
  /** Mes amis et les demandes en attente : [{ uid, etat, recue }]. */
  async function liens(frais) {
    await maFiche();
    const { uid } = moi();
    if (!frais && gardes?.uid === uid && Date.now() - gardes.quand < 20_000) return gardes.liens;
    const lu = await demander(':runQuery', { structuredQuery: { from: [{ collectionId: 'amis' }], where: { fieldFilter: { field: { fieldPath: 'duo' }, op: 'ARRAY_CONTAINS', value: { stringValue: uid } } }, limit: 200 } }, true);
    gardes = { uid, quand: Date.now(), liens: lu.filter((x) => x.document).map((x) => { const f = x.document.fields; const duo = depuisChamp(f.duo); return { uid: duo.find((u) => u !== uid), etat: depuisChamp(f.etat), recue: depuisChamp(f.de) !== uid }; }) };
    const n = gardes.liens.filter((l) => l.etat === 'demande' && l.recue).length;
    pastille.textContent = n;
    pastille.hidden = !n;
    pastille.setAttribute('aria-label', `${pluriel(n, 'demande')} en ami`);
    return gardes.liens;
  }
  const nomDe = (uid) => `${racine}/amis/${paire(uid, moi().uid).join('_')}`;
  const accepter = (uid) => demander(':commit', { writes: [{ update: { name: nomDe(uid), fields: versChamps({ etat: 'amis' }) }, updateMask: { fieldPaths: ['etat'] }, updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }], currentDocument: { exists: true } }] }, true);
  const defaire = (uid) => demander(':commit', { writes: [{ delete: nomDe(uid) }] }, true);
  /** Demande quelqu'un en ami, ou accepte sa demande s'il l'avait faite en premier. */
  async function inviter(uid, nom) {
    const deja = (await liens(true)).find((l) => l.uid === uid);
    if (deja?.etat === 'amis') throw dire(`${nom} est déjà dans tes amis.`);
    if (deja && !deja.recue) throw dire(`Ta demande à ${nom} est déjà partie.`);
    if (deja) await accepter(uid);
    else await demander(':commit', { writes: [{ update: { name: nomDe(uid), fields: versChamps({ duo: paire(uid, moi().uid), de: moi().uid, etat: 'demande' }) }, updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }], currentDocument: { exists: false } }] }, true);
    gardes = null;
    annoncer(deja ? `${nom} et toi êtes amis.` : `Demande envoyée à ${nom}.`);
  }
  async function lireFiches(uids) {
    const fiches = [];
    for (let i = 0; i < uids.length; i += 100) fiches.push(...(await demander(':batchGet', { documents: uids.slice(i, i + 100).map((u) => `${racine}/joueurs/${u}`) })).map((x) => x.found && lireFiche(x.found)).filter(Boolean));
    return new Map(fiches.map((f) => [f.uid, f]));
  }

  // --- La page ------------------------------------------------------------------------

  const agir = (classe, texte, faire) => { const b = h('button', { type: 'button', class: classe, onclick: async () => { b.disabled = true; try { await faire(); } catch (e) { annoncer(expliquer(e)); } b.disabled = false; } }, texte); return b; };

  const page = () => porte('Ajoute tes amis par leur pseudo pour voir leurs cartes et ce que vaut leur collection.', async () => {
    const zone = h('div', { class: 's-rangs s-amis' });
    const pseudo = h('input', { type: 'text', maxlength: '16', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: 'Son pseudo', 'aria-label': 'Le pseudo de ton ami' });
    const faute = h('p', { class: 's-faute', role: 'alert' });
    const ajouter = h('button', { type: 'submit', class: 'bouton fort' }, 'Ajouter');
    const formulaire = h('form', { class: 's-ajout', novalidate: true, onsubmit: async (e) => {
      e.preventDefault();
      faute.textContent = '';
      ajouter.disabled = true;
      try {
        const nom = pseudo.value.trim();
        if (!PSEUDO.test(nom)) throw dire('Un pseudo, c’est de 3 à 16 lettres sans accent, chiffres ou tirets.');
        const ma = await maFiche();
        if (nom.toLowerCase() === ma.slug) throw dire('C’est ton propre pseudo.');
        const doc = await demander(`/pseudos/${nom.toLowerCase()}`).catch((x) => { throw x.status === 404 ? dire('Aucun joueur ne porte ce pseudo.') : x; });
        await inviter(depuisChamp(doc.fields.uid), nom);
        pseudo.value = '';
        await remplir();
      } catch (x) { faute.textContent = expliquer(x); }
      ajouter.disabled = false;
    } }, h('h2', {}, 'Ajouter un ami'), h('div', { class: 's-ligne' }, pseudo, ajouter), faute);

    async function remplir() {
      const ma = await maFiche();
      const tous = await liens(true);
      const fiches = await lireFiches(tous.map((l) => l.uid));
      const de = (f) => tous.filter(f).map((l) => fiches.get(l.uid)).filter(Boolean);
      const [recues, parties] = [de((l) => l.etat === 'demande' && l.recue), de((l) => l.etat === 'demande' && !l.recue)];
      const amis = de((l) => l.etat === 'amis');
      await connaitre([ma, ...amis], 3);
      const rang = [ma, ...amis].sort((a, b) => b.all - a.all);
      const puis = (uid, f) => async () => { await f(uid); await remplir(); };
      const ligne = (j, ...boutons) => h('li', {}, h('a', { href: lien('joueur', j.uid) }, avatar(j), h('strong', {}, j.name)), h('span', { class: 's-boutons' }, boutons));
      zone.replaceChildren(...[
        recues.length > 0 && h('section', { class: 's-demandes' }, h('h2', {}, recues.length > 1 ? 'Ils veulent t’ajouter' : 'On veut t’ajouter'), h('ul', {}, recues.map((j) => ligne(j, agir('bouton fort', 'Accepter', puis(j.uid, accepter)), agir('bouton', 'Refuser', puis(j.uid, defaire)))))),
        amis.length ? h('ol', {}, rang.map((j, i) => h('li', { class: j.uid === ma.uid ? 's-moi' : '' }, h('a', { href: lien('joueur', j.uid) }, h('b', { class: 's-place-no nombre' }, String(i + 1)), avatar(j),
          h('span', { class: 's-joueur' }, h('strong', {}, j.uid === ma.uid ? `${j.name} (toi)` : j.name), h('span', { class: 's-serie nombre' }, pluriel(j.kept, 'carte'))),
          h('span', { class: 's-trois', 'aria-hidden': 'true' }, j.cards.slice(0, 3).map((c) => carte(c.id)).filter(Boolean).map((c) => image(c, 'low'))),
          h('strong', { class: 's-score nombre' }, dollars(j.all))))))
          : h('p', { class: 's-rien' }, recues.length || parties.length ? 'Ici viendront tes amis, rangés par valeur de collection.' : `Pas encore d’ami. Donne ton pseudo aux tiens, ${ma.name}, ou ajoute le leur.`),
        parties.length > 0 && h('section', { class: 's-demandes' }, h('h2', {}, 'En attente de leur réponse'), h('ul', {}, parties.map((j) => ligne(j, agir('lien petit', 'Annuler', puis(j.uid, defaire)))))),
      ].filter(Boolean));
    }
    await remplir();
    return [h('div', { class: 's-accueil' }, h('h1', {}, 'Mes amis')), h('div', { class: 's-classement' }, h('section', { class: 's-compte' }, formulaire), zone)];
  }, 'Mes amis');

  // --- Chez un ami ----------------------------------------------------------------------

  /** La suite de la page d'un joueur : toute sa collection si c'est un ami (ou moi), sinon de quoi le demander en ami. Rend { boutons, collection }. */
  async function chez(j) {
    if (!joueurs.marque()) return { boutons: [] };
    const ma = await maFiche();
    if (!ma) return { boutons: [] };
    const l = j.uid === ma.uid ? { etat: 'amis', moi: true } : (await liens()).find((x) => x.uid === j.uid);
    const relire = () => dispatchEvent(new Event('hashchange'));
    if (l?.etat !== 'amis') return { boutons: [l && !l.recue ? h('span', { class: 's-aide' }, 'Ta demande est partie.') : agir('bouton fort', l ? 'Accepter sa demande' : 'Demander en ami', async () => { await inviter(j.uid, j.name); relire(); })] };
    const boutons = l.moi ? [] : [deuxFois('lien petit', 'Retirer de mes amis', 'Appuie encore pour le retirer', async () => { try { await defaire(j.uid); } catch (e) { throw new Error(expliquer(e)); } gardes = null; annoncer(`${j.name} n’est plus dans tes amis.`); location.hash = lien('amis'); })];
    const doc = await demander(`/collections/${j.uid}`, null, true).catch((e) => { if (e.status === 404) return null; throw e; });
    const [{ cards: cartes }, miennes] = await Promise.all([api('POST', '/api/simulateur/estimer', { cards: lireCollection(depuisChamp(doc?.fields.cards ?? { stringValue: '' })) }), api('GET', '/api/simulateur/cartes')]);
    return { boutons, collection: cartes.length ? collection(cartes, l.moi ? null : new Set(miennes.cards.map((c) => c.id))) : null, cartes };
  }

  function collection(cartes, possedees) {
    let [vue, montrees] = ['toutes', 60];
    const grille = h('ul', { class: 's-grille' });
    const suite = h('div', { class: 's-suite' });
    const cherche = h('input', { type: 'search', class: 's-chercher', placeholder: 'Une carte, une série', 'aria-label': 'Chercher dans ses cartes', autocomplete: 'off', oninput: () => { montrees = 60; remplir(); } });
    const noms = new Map(cartes.map((c) => [c, sansAccent(`${c.name} ${c.setName}`)]));
    const vues = [['toutes', 'Toutes', () => true], ['gradees', 'Gradées', (c) => c.grade], ...(possedees ? [['manquent', 'Que je n’ai pas', (c) => !possedees.has(c.id)]] : [])];
    function remplir() {
      const mots = sansAccent(cherche.value.trim()).split(/\s+/);
      const garder = vues.find(([v]) => v === vue)[2];
      const liste = cartes.filter((c) => garder(c) && mots.every((m) => noms.get(c).includes(m)));
      grille.replaceChildren(...liste.slice(0, montrees).map((c) => possedee(c, () => agrandir(c))));
      suite.replaceChildren(liste.length ? '' : h('p', { class: 's-rien' }, 'Aucune carte ici.'), liste.length > montrees ? h('button', { type: 'button', class: 'bouton', onclick: () => { montrees += 120; remplir(); } }, `Voir plus (${(liste.length - montrees).toLocaleString('fr-FR')})`) : '');
    }
    remplir();
    return [h('div', { class: 's-outils s-outils-amis' }, cherche, choix(vues, vue, (v) => { vue = v; montrees = 60; remplir(); })), grille, suite];
  }

  /** Avant d'effacer un compte : plus aucun lien ne mène à lui. */
  async function partir() { for (const l of await liens(true)) await defaire(l.uid); gardes = null; }

  return { page, chez, pastille, visite: () => liens(true), partir };
}
