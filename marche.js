// Le marché du simulateur : les joueurs se vendent leurs cartes, au prix qu'ils veulent. En ligne, une annonce devient une vente d'un seul geste, et le premier qui achète l'a ;
// ensuite chacun range chez soi ce qui lui revient, la carte ou l'argent, une seule fois (serveur/echanges.js). Un échange attend en ligne tant que les deux ne l'ont pas rangé.
import { dollars } from './monnaie.js';
import { lireNote, nomNote } from './notes.js';

export const PLACES = 30; // annonces à la fois par joueur
const LOTS = ['booster', 'item', 'creation', 'bug'];
const sansAccent = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export const estLot = (a) => LOTS.includes(a.kind);
/** Un prix écrit à la main : « 12,50 », « 1 200 € ». Null s'il ne va pas. */
export function lirePrix(texte) {
  const t = String(texte).replace(/[\s€]/g, '').replace(',', '.');
  const n = /^\d{1,7}(\.\d{1,2})?$/.test(t) ? Number(t) : 0;
  return n >= .01 && n <= 1_000_000 ? n : null;
}
export const cleDe = (c) => `${c.id}|${c.kind}|${c.grade}`;
/** Ce qu'on range d'une vente, vu de mon appareil : [[rôle, champ, déjà commencé], …]. « got » est à l'acheteur, « paid » au vendeur. */
export function aRanger(v, uid, appareil) {
  const faire = [];
  if (v.buyer === uid && v.got === appareil) faire.push([v.seller === uid ? 'retour' : 'achat', 'got', true]);
  if (v.seller === uid && v.buyer !== uid && (v.paid === '' || v.paid === appareil)) faire.push(['vente', 'paid', v.paid !== '']);
  return faire;
}

export function creerMarche({ h, api, choix, image, enBoitier, objetDe, annoncer, lien, pluriel, deuxFois, noter, numero }, joueurs) {
  const { demander, racine, maFiche, moi, depuisChamp, versChamps, expliquer, dire, porte, PSEUDO, erreurSure } = joueurs.ligne;
  const appareil = (() => {
    const neuf = [...crypto.getRandomValues(new Uint8Array(8))].map((x) => x.toString(16).padStart(2, '0')).join('');
    try { const a = localStorage.getItem('appareil'); if (/^[a-z0-9]{16}$/.test(a ?? '')) return a; localStorage.setItem('appareil', neuf); } catch { /* navigation privée */ }
    return neuf;
  })();

  // --- Les documents en ligne -----------------------------------------------------------

  const CHAMPS = { place: 1, seller: 1, name: 1, deal: 1, card: 1, kind: 1, grade: 1, qty: 1, price: 1, buyer: 1, buyerName: 1, got: 1, paid: 1, at: 1 };
  /** Une annonce ou une vente lue en ligne, ou null si elle ne se lit pas. */
  function lire(doc) {
    const d = Object.fromEntries(Object.entries(doc?.fields ?? {}).filter(([k]) => CHAMPS[k]).map(([k, v]) => [k, depuisChamp(v)]));
    const numeroDoc = doc?.name.split('/').pop();
    const bon = PSEUDO.test(d.name ?? '') && /^[\w.-]{1,40}$/.test(d.card ?? '') && (LOTS.includes(d.kind) ? d.grade === '' : ['', 'reverse', 'promo'].includes(d.kind) && d.qty === 1 && (d.grade === '' || lireNote(d.grade).valeur > 0)) && Number.isInteger(d.qty) && d.qty >= 1 && d.qty <= 1000 && d.price >= .01 && d.price <= 1_000_000;
    return bon ? { ...d, doc: numeroDoc, id: d.card, at: Date.parse(d.at) } : null;
  }
  const chercher = async (collectionId, suite, prive) => (await demander(':runQuery', { structuredQuery: { from: [{ collectionId }], ...suite } }, prive)).map((x) => x.document && lire(x.document)).filter(Boolean);
  const dont = (champ, valeur, limit) => ({ where: { fieldFilter: { field: { fieldPath: champ }, op: 'EQUAL', value: { stringValue: valeur } } }, limit });
  const miennesEnLigne = () => chercher('annonces', dont('seller', moi().uid, PLACES));
  const quand = { updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }] };
  const corps = ({ seller, name, card, kind, grade, qty, price }) => ({ seller, name, card, kind, grade, qty, price });
  const marquer = (v, champ, valeur) => demander(':commit', { writes: [{ update: { name: `${racine}/ventes/${v.doc}`, fields: versChamps({ [champ]: valeur }) }, updateMask: { fieldPaths: [champ] }, currentDocument: { exists: true } }] }, true);
  const verrou = (f) => (navigator.locks ? navigator.locks.request('collemon-marche', f) : f()); // une seule fenêtre à la fois range les échanges

  /** Range un échange chez moi, puis le dit en ligne. S'il s'interrompt, le prochain passage le reprend là où il en était. */
  async function ranger(v, role, champ, commence) {
    if (!commence) { await marquer(v, champ, appareil); v[champ] = appareil; }
    const { done, account } = await api('POST', '/api/simulateur/marche/recevoir', { deal: v.doc, role, device: appareil, id: v.card, kind: v.kind, grade: v.grade, qty: v.qty, price: v.price });
    noter(account);
    const autre = champ === 'got' ? 'paid' : 'got';
    const effacer = () => demander(':commit', { writes: [{ delete: `${racine}/ventes/${v.doc}` }] }, true);
    try { await (v[autre] === 'ok' ? effacer() : marquer(v, champ, 'ok')); } catch { /* au prochain passage */ }
    return done;
  }
  /** Passe prendre ce qui m'attend : l'argent de mes ventes, et ce qu'une coupure aurait laissé en route. */
  const relever = () => verrou(async () => {
    const { uid } = moi();
    const restees = (await api('GET', `/api/simulateur/marche?appareil=${appareil}`)).filter((p) => p.deal.startsWith(`${uid}.`));
    const [ventes, achats, annonces] = await Promise.all([chercher('ventes', dont('seller', uid, 200), true), chercher('ventes', dont('buyer', uid, 200), true), restees.length ? miennesEnLigne() : []]);
    for (const p of restees) noter(await api('POST', '/api/simulateur/marche/posee', { deal: p.deal, ok: annonces.some((a) => a.deal === p.deal) || [...ventes, ...achats].some((v) => v.doc === p.deal) }));
    const payees = [];
    for (const v of new Map([...ventes, ...achats].map((x) => [x.doc, x])).values()) {
      for (const [role, champ, commence] of aRanger(v, uid, appareil)) {
        try { if (await ranger(v, role, champ, commence) && role === 'vente') payees.push(v); } catch (e) { if (!e.status) throw e; /* un autre de mes appareils s'en occupe */ }
      }
      if (v.got === 'ok' && v.paid === 'ok') await demander(':commit', { writes: [{ delete: `${racine}/ventes/${v.doc}` }] }, true).catch(() => {});
    }
    if (payees.length) {
      const somme = payees.reduce((n, v) => n + Math.round(v.price * 100), 0) / 100;
      const [a] = payees.length === 1 ? await coter(payees) : [];
      annoncer(a ? `${a.buyerName} t’a acheté ${titreDe(a)} : +${dollars(somme)}.` : `${pluriel(payees.length, 'vente')} sur le marché : +${dollars(somme)}.`);
    }
    return payees.length;
  });

  /** Des annonces ou des ventes avec ce qu'elles proposent (`objet`), son nom et sa cote. Ce que mon ColleMon ne connaît pas est laissé de côté. */
  async function coter(liste) {
    const cle = (a) => `${cleDe(a)}|${a.qty}`;
    const uniques = [...new Map(liste.map((a) => [cle(a), a])).values()];
    const lu = await api('POST', '/api/simulateur/estimer', { cards: uniques.filter((a) => !estLot(a)).map((a) => [a.id, a.kind, a.grade, 1]), lots: uniques.filter(estLot).map((a) => [a.id, a.kind, a.qty]) });
    const connus = new Map([...lu.cards.map((c) => [cle(c), c]), ...lu.lots.map((l) => [cle({ id: l.ref, kind: l.what, grade: '', qty: l.qty }), l])]);
    return liste.filter((a) => connus.has(cle(a))).map((a) => { const objet = connus.get(cle(a)); return { ...a, objet, titre: objet.name, serie: objet.setName ?? objet.set?.name ?? '', value: objet.value }; });
  }
  const titreDe = (a) => (a.qty > 1 ? `${a.qty} × ${a.titre}` : a.titre);

  // --- Poster, acheter, reprendre ----------------------------------------------------------

  async function poster(c, price) {
    const ma = await maFiche();
    if (!ma) throw dire('Il te faut un compte pour vendre aux autres joueurs.');
    const { uid } = moi();
    const prises = new Set((await miennesEnLigne()).map((a) => a.doc));
    const place = Array.from({ length: PLACES }, (_, i) => `${uid}_${String(i).padStart(2, '0')}`).find((p) => !prises.has(p));
    if (!place) throw dire(`Tu as déjà ${PLACES} annonces. Reprends-en une pour faire de la place.`);
    const deal = `${uid}.${[...crypto.getRandomValues(new Uint8Array(8))].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
    await verrou(async () => {
      noter(await api('POST', '/api/simulateur/marche/poser', { deal, device: appareil, id: c.id, kind: c.kind, grade: c.grade, qty: c.qty }));
      try {
        await demander(':commit', { writes: [{ update: { name: `${racine}/annonces/${place}`, fields: versChamps({ ...corps({ seller: uid, name: ma.name, card: c.id, kind: c.kind, grade: c.grade, qty: c.qty, price }), deal }) }, ...quand, currentDocument: { exists: false } }] }, true);
      } catch (e) {
        if (!erreurSure(e)) throw dire('La connexion s’est coupée. Si l’annonce n’est pas partie, tout te reviendra tout seul.');
        noter(await api('POST', '/api/simulateur/marche/posee', { deal, ok: false }));
        throw e;
      }
      noter(await api('POST', '/api/simulateur/marche/posee', { deal, ok: true }));
    });
  }
  /** Acheter une annonce, ou reprendre la mienne : l'annonce devient une vente, puis la carte arrive chez moi. */
  async function prendre(a) {
    const ma = await maFiche();
    const mienne = a.seller === moi().uid;
    const v = { ...corps(a), place: a.doc, buyer: moi().uid, buyerName: ma.name, got: appareil, paid: mienne ? 'ok' : '' };
    await verrou(async () => {
      try {
        await demander(':commit', { writes: [{ delete: `${racine}/annonces/${a.doc}` }, { update: { name: `${racine}/ventes/${a.deal}`, fields: versChamps(v) }, ...quand, currentDocument: { exists: false } }] }, true);
      } catch (e) {
        if (!erreurSure(e)) throw dire('La connexion s’est coupée. Si l’achat est passé, il arrivera tout seul.');
        throw e.status === 401 ? e : dire(mienne ? 'Trop tard, quelqu’un vient de l’acheter.' : 'Ça vient de partir, ou le prix a changé.');
      }
      await ranger({ ...v, doc: a.deal }, mienne ? 'retour' : 'achat', 'got', true);
    });
  }
  const changer = (a, price) => demander(':commit', { writes: [{ update: { name: `${racine}/annonces/${a.doc}`, fields: versChamps({ price }) }, updateMask: { fieldPaths: ['price'] }, ...quand, currentDocument: { exists: true } }] }, true);

  // --- Les pages -------------------------------------------------------------------------

  /** Le prix qu'on choisit, et le bouton qui l'envoie. */
  function formePrix(depart, texte, faire, avant) {
    const champ = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', value: depart.toFixed(2).replace('.', ','), 'aria-label': 'Ton prix en euros' });
    const faute = h('p', { class: 's-faute', role: 'alert' });
    const ok = h('button', { type: 'submit', class: 'bouton fort' }, texte);
    return h('form', { class: 's-ton-prix', novalidate: true, onsubmit: async (e) => {
      e.preventDefault();
      faute.textContent = '';
      const prix = lirePrix(champ.value);
      if (!prix) { faute.textContent = 'Écris un prix entre 0,01 € et 1 000 000 €.'; return; }
      ok.disabled = true;
      try { await faire(prix); } catch (x) { faute.textContent = expliquer(x); ok.disabled = false; }
    } }, avant?.(champ), h('label', {}, 'Ton prix', h('span', { class: 's-ligne' }, h('span', { class: 's-euro' }, champ, '€'), ok)), faute);
  }
  /** Dans la fenêtre d'une de mes cartes : la proposer aux autres joueurs. */
  function volet(c, apres) {
    if (c.unique || c.kind === 'swirl') return null; // le règlement de la base en ligne ne connaît pas les swirls
    const zone = h('div', { class: 's-proposer' });
    const ouvrir = h('button', { type: 'button', class: 'bouton', onclick: () => {
      if (!joueurs.marque()) { location.hash = lien('marche'); return; }
      const forme = formePrix(c.value, 'Poster', async (prix) => { await poster({ ...c, qty: 1 }, prix); annoncer(`${c.name} est sur le marché à ${dollars(prix)}.`); apres(); });
      zone.replaceChildren(forme);
      forme.querySelector('input').select();
    } }, 'Vendre à un joueur');
    zone.append(ouvrir);
    return zone;
  }

  /** Une fenêtre du marché : l'objet en grand d'un côté, le reste de l'autre. Rend de quoi la fermer. */
  function fenetre(nom, objet, contenu) {
    const f = h('dialog', { class: 's-fiche', tabindex: -1, 'aria-label': nom });
    f.addEventListener('click', (e) => { if (e.target === f) f.close(); });
    f.addEventListener('close', () => f.remove());
    f.append(h('div', { class: 's-carnet' }, objet, h('div', { class: 's-volet' }, h('h2', {}, nom), contenu)), h('button', { type: 'button', class: 's-fermer', 'aria-label': 'Fermer', onclick: () => f.close() }, '×'));
    document.querySelector('.simu').append(f);
    f.showModal();
    f.focus();
    return f;
  }
  /** Vendre à un joueur une pile de la réserve, { what, ref, qty, name }, ou seulement une partie. */
  async function vendreLot(p, apres) {
    if (!joueurs.marque()) { location.hash = lien('marche'); return; }
    const { lots: [un] } = await api('POST', '/api/simulateur/estimer', { cards: [], lots: [[p.ref, p.what, 1]] });
    if (!un) throw dire('Ce lot ne se vend plus.');
    const max = Math.min(p.qty, 1000);
    let n = max;
    const cote = () => Math.round(un.value * n * 100) / 100;
    const dit = h('p', { class: 's-serie nombre' });
    const ecrire = () => { dit.textContent = `${un.boosters * n > n ? `${pluriel(un.boosters * n, 'booster')}. ` : ''}Au magasin : ${dollars(cote())}.`; };
    ecrire();
    const combien = (champ) => max > 1 && h('label', {}, `Combien, sur ${max}`, h('input', { type: 'number', min: 1, max, step: 1, value: n, inputmode: 'numeric', oninput: (e) => { n = Math.min(max, Math.max(1, Math.round(Number(e.target.value)) || 1)); champ.value = cote().toFixed(2).replace('.', ','); ecrire(); }, onchange: (e) => { e.target.value = n; } }));
    const f = fenetre(p.name, h('div', { class: 's-objet s-lot' }, objetDe(p)), [dit, formePrix(cote(), 'Poster', async (prix) => {
      await poster({ id: p.ref, kind: p.what, grade: '', qty: n }, prix);
      f.close();
      annoncer(`${n > 1 ? `${n} × ` : ''}${p.name} sur le marché à ${dollars(prix)}.`);
      apres();
    }, combien), h('p', { class: 's-aide' }, 'Le prix est pour le tout.')]);
  }

  const TRIS = [['recent', 'Récentes', (a, b) => b.at - a.at], ['bas', 'Moins chères', (a, b) => a.price - b.price], ['haut', 'Plus chères', (a, b) => b.price - a.price], ['affaire', 'Bonnes affaires', (a, b) => a.price / Math.max(a.value, .01) - b.price / Math.max(b.value, .01)]];
  let tri = 'recent';
  let gardees = null; // { quand, annonces }
  async function annonces(frais) {
    if (!frais && gardees && Date.now() - gardees.quand < 20_000) return gardees.annonces;
    const lues = await chercher('annonces', { orderBy: [{ field: { fieldPath: 'at' }, direction: 'DESCENDING' }], limit: 200 });
    const miennes = (await miennesEnLigne()).filter((a) => !lues.some((x) => x.doc === a.doc));
    const toutes = [...lues, ...miennes];
    gardees = { quand: Date.now(), annonces: await coter(toutes) };
    return gardees.annonces;
  }
  const vignette = (a, taille) => (estLot(a) ? [h('span', { class: 's-objet s-lot' }, objetDe(a.objet)), a.qty > 1 && h('b', { class: 's-combien nombre' }, String(a.qty))] : [a.grade ? enBoitier(a.objet, taille) : image(a.objet, 'high'), a.kind === 'reverse' && !a.grade && h('span', { class: 's-reflet s-fixe' })]);
  const cadre = (a) => (estLot(a) ? 's-carte s-scelle' : `s-carte${a.grade ? ' s-gradee' : ''}`);
  /** Ce qu'elle vaut, à côté du prix demandé ; en vert quand c'est une affaire. */
  const ecart = (a) => h('span', { class: a.price <= a.value * .95 ? 's-dessous' : '' }, `Vaut ${dollars(a.value)}`);
  const precision = (a) => [a.serie !== a.titre && a.serie, estLot(a) ? pluriel(a.objet.boosters, 'booster') : `${a.grade ? nomNote(a.grade) : numero(a.objet)}${a.kind === 'reverse' ? ' reverse' : a.kind === 'promo' ? ', promo' : ''}`].filter(Boolean).join(', ');

  const page = (depart = '') => porte('Ici, les joueurs se vendent leurs cartes et leurs boosters du simulateur, au prix qu’ils veulent.', async () => {
    const { uid } = moi();
    let vue = 'toutes';
    let liste = [];
    let montrees = 60;
    const grille = h('ul', { class: 's-grille s-marche' });
    const suite = h('div', { class: 's-suite' });
    const onglets = h('div', { class: 's-genres' });
    const cherche = h('input', { type: 'search', class: 's-chercher', placeholder: 'Carte, série, joueur', 'aria-label': 'Chercher sur le marché', autocomplete: 'off', value: depart, oninput: () => { montrees = 60; remplir(); } });
    const ranges = h('select', { 'aria-label': 'Ranger les annonces', onchange: (e) => { tri = e.target.value; remplir(); } }, TRIS.map(([v, t]) => h('option', { value: v, selected: v === tri }, t)));
    const relire = async () => { liste = await annonces(true); remplir(); };
    const tuile = (a) => h('li', {},
      h('button', { type: 'button', class: cadre(a), 'aria-label': `${titreDe(a)}, ${dollars(a.price)}, chez ${a.name}`, onclick: () => ouvrir(a) }, vignette(a)),
      h('span', { class: 's-nom' }, a.titre), h('span', { class: 's-prix nombre' }, dollars(a.price)), h('span', { class: 's-serie nombre' }, ecart(a)), h('span', { class: 's-serie' }, a.seller === uid ? 'Ton annonce' : `Chez ${a.name}`));
    function remplir() {
      const miennes = liste.filter((a) => a.seller === uid);
      onglets.replaceChildren(choix([['toutes', 'Tout'], ['cartes', 'Cartes'], ['lots', 'Boosters'], ['miennes', `Mes annonces${miennes.length ? ` (${miennes.length})` : ''}`]], vue, (v) => { vue = v; montrees = 60; remplir(); }));
      const mots = sansAccent(cherche.value.trim()).split(/\s+/);
      const vues = (vue === 'miennes' ? miennes : vue === 'toutes' ? liste : liste.filter((a) => estLot(a) === (vue === 'lots'))).filter((a) => { const t = sansAccent(`${a.titre} ${a.serie} ${a.name}`); return mots.every((m) => t.includes(m)); }).sort(TRIS.find(([v]) => v === tri)[2]);
      grille.replaceChildren(...vues.slice(0, montrees).map(tuile));
      suite.replaceChildren(vues.length ? '' : h('p', { class: 's-rien' }, cherche.value.trim() && liste.length ? 'Aucune annonce ne correspond.' : vue === 'miennes' ? 'Tu n’as rien en vente. ' : 'Rien en vente ici pour l’instant. ',
        !(cherche.value.trim() && liste.length) && ['Ouvre une de tes cartes, ou va dans ta réserve, et appuie sur « Vendre à un joueur ».', h('span', { class: 's-boutons' }, h('a', { class: 'bouton', href: lien('cartes') }, 'Mes cartes'), h('a', { class: 'bouton', href: lien('reserve') }, 'Ma réserve'))]),
      vues.length > montrees ? h('button', { type: 'button', class: 'bouton', onclick: () => { montrees += 120; remplir(); } }, `Voir plus (${vues.length - montrees})`) : '');
    }
    function ouvrir(a) {
      const mienne = a.seller === uid;
      const ou = estLot(a) ? 'dans ta réserve' : 'dans tes cartes';
      const finir = async (dit) => { f.close(); annoncer(dit); await relire().catch((e) => annoncer(expliquer(e))); };
      const faire = (geste) => async () => { try { await geste(); } catch (e) { if (e.dit) relire().catch(() => {}); throw new Error(expliquer(e)); } };
      const f = fenetre(titreDe(a), h('div', { class: cadre(a) }, vignette(a, 'zoom')), [h('p', { class: 's-serie' }, precision(a)), h('p', { class: 's-valeur nombre' }, dollars(a.price)),
          h('p', { class: 's-serie nombre' }, `${estLot(a) ? 'Au magasin' : 'Cote du jour'} : ${dollars(a.value)}. `, mienne ? 'C’est ton annonce.' : ['Chez ', h('a', { href: lien('joueur', a.seller) }, a.name), '.']),
          mienne ? [formePrix(a.price, 'Changer le prix', async (prix) => { await changer(a, prix); await finir(`Nouveau prix : ${dollars(prix)}.`); }), h('div', { class: 's-boutons' }, deuxFois('bouton', 'Retirer du marché', 'Appuie encore pour retirer', faire(async () => { await prendre(a); await finir(`${titreDe(a)} : de retour ${ou}.`); })))]
            : h('div', { class: 's-boutons' }, deuxFois('bouton fort', `Acheter, ${dollars(a.price)}`, 'Appuie encore pour acheter', faire(async () => { await prendre(a); await finir(`C’est à toi : ${titreDe(a)}, ${ou}.`); })))]);
    }
    await relever();
    liste = await annonces();
    remplir();
    return h('div', { class: 's-rayon-marche' }, h('div', { class: 's-accueil' }, h('h1', {}, 'Marché'), h('div', { class: 's-outils' }, cherche, ranges), onglets), grille, suite);
  }, 'Marché');

  /** Avant d'effacer un compte : l'argent rentre, les cartes reviennent. */
  async function partir() {
    await relever();
    for (const a of await miennesEnLigne()) await prendre(a);
    await relever();
  }
  return { page, volet, vendreLot, visite: relever, partir };
}
