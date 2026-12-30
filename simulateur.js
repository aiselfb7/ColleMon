// Ouverture de boosters pour de faux. Rien ici ne touche à la collection : le total reste dans ce navigateur.
import { rarete } from './raretes.js';
import { booster, tirer } from './tirage.js';

const CLE = 'simulateur';
const VIDE = { boosters: 0, chiffres: 0, depense: 0, valeur: 0, valeurChiffree: 0, belles: [] };
const QUANTITES = [[1, '1 booster'], [10, '10'], [36, '36']];
const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function lireTotal() {
  try { const t = JSON.parse(localStorage.getItem(CLE)); return Array.isArray(t?.belles) ? { ...VIDE, ...t } : { ...VIDE }; } catch { return { ...VIDE }; }
}
function garderTotal(t) { try { localStorage.setItem(CLE, JSON.stringify(t)); } catch { /* navigation privée */ } }

/** Ajoute des boosters ouverts au total. `prix` : celui d'un booster, ou null. */
export function ajouterAuTotal(total, boosters, prix) {
  const tirages = boosters.flat();
  const valeur = tirages.reduce((n, t) => n + (t.carte.price?.amount ?? 0), 0);
  const belles = [...total.belles, ...tirages.filter((t) => t.carte.price).map(({ carte: { id, name, number, image, setId, setName, official, rarity, price } }) => ({ id, name, number, image, setId, setName, official, rarity, price }))]
    .sort((a, b) => b.price.amount - a.price.amount);
  return {
    boosters: total.boosters + boosters.length, valeur: total.valeur + valeur,
    chiffres: total.chiffres + (prix ? boosters.length : 0), depense: total.depense + (prix ?? 0) * boosters.length, valeurChiffree: total.valeurChiffree + (prix ? valeur : 0),
    belles: belles.filter((c, i) => belles.findIndex((x) => x.id === c.id) === i).slice(0, 6),
  };
}

/** Réunit les cartes identiques, les plus belles d'abord, puis les plus chères. */
export function regrouper(tirages) {
  const lots = new Map();
  for (const t of tirages) { const cle = `${t.carte.id}|${t.reverse}`; const lot = lots.get(cle); if (lot) lot.n++; else lots.set(cle, { ...t, n: 1 }); }
  return [...lots.values()].sort((a, b) => b.eclat - a.eclat || (b.carte.price?.amount ?? 0) - (a.carte.price?.amount ?? 0));
}

/** « 1 sur 5 » par rareté, la plus courante d'abord. */
export function chancesDe(places) {
  const lignes = new Map();
  for (const x of places.flatMap((p) => p.chances)) {
    const raretes = [...new Set(x.cartes.map((c) => c.rarity ?? ''))].sort((a, b) => rarete(a).ordre - rarete(b).ordre);
    const cle = raretes.join('|');
    const ligne = lignes.get(cle) ?? { raretes, p: 0 };
    ligne.p += 1 / x.sur;
    lignes.set(cle, ligne);
  }
  return [...lignes.values()].sort((a, b) => b.p - a.p);
}

export function creerSimulateur({ h, api, choix, euros, pluriel, logo, image, numero, agrandir, outilsSeries, imageOu, detourer, adresse }) {
  const nombre = (n) => Math.round(n).toLocaleString('fr-FR');
  const animer = (el, etapes, reglages) => (calme() ? Promise.resolve() : el.animate(etapes, { fill: 'both', easing: 'cubic-bezier(.2,.7,.2,1)', ...reglages }).finished.catch(() => {}));
  const symbole = (cle) => { const r = rarete(cle); return h('span', { class: 'symbole-carte', title: r.nom }, r.symbole()); };

  /** La photo du booster, détourée ; à défaut, un sachet uni avec le logo de la série. */
  function photo(art, serie, taille) {
    const uni = () => h('span', { class: 'sachet-uni' }, logo(serie));
    if (!art?.photo.length) return uni();
    const img = imageOu([...art[taille]], { draggable: 'false', class: 'simu-attente', onload: (e) => e.target.classList.remove('simu-attente'), ...(taille === 'large' && { loading: 'eager', style: `--petite:url("${art.photo[0]}")` }) }, (i) => i.replaceWith(uni())); // la petite photo patiente dessous
    if (art.outline) detourer(img, art.outline);
    return img;
  }

  // --- Le mur de boosters ------------------------------------------------------

  function bilan() {
    const el = h('section', { class: 'bilan-simu' });
    const remplir = () => {
      const t = lireTotal();
      el.replaceChildren(h('p', { class: 'discret' }, 'Choisis un booster et ouvre-le pour de faux. Rien ne s’ajoute à ta collection.'), ...(t.boosters ? [
        h('p', { class: 'phrase-bilan nombre' }, `${pluriel(t.boosters, 'booster')} ouvert${t.boosters > 1 ? 's' : ''}, `, h('strong', {}, `${euros(t.valeur)} de cartes`),
          t.chiffres > 0 && (t.chiffres === t.boosters ? ` pour ${euros(t.depense)} de boosters` : `. Quand le prix du booster est connu : ${euros(t.valeurChiffree)} de cartes pour ${euros(t.depense)}`), '.'),
        t.belles.length > 0 && h('ul', { class: 'belles', 'aria-label': 'Mes plus beaux tirages' }, t.belles.map((c) => h('li', {}, h('button', { type: 'button', class: 'carte', 'aria-label': `Agrandir ${c.name}`, onclick: () => agrandir(c) }, image(c, 'low')), h('span', { class: 'petit nombre' }, euros(c.price.amount))))),
        h('button', { type: 'button', class: 'lien petit', onclick: () => { garderTotal(VIDE); remplir(); } }, 'Remettre à zéro'),
      ].filter(Boolean) : []));
    };
    remplir();
    return el;
  }

  async function mur() {
    const eres = await api('GET', '/api/simulateur');
    if (!eres.length) return [h('h1', {}, 'Simulateur'), h('div', { class: 'vide' }, h('p', {}, 'La liste des boosters n’est pas encore là. Elle se télécharge à l’ouverture de ColleMon, avec une connexion à Internet.'))];
    const sections = eres.map((e) => h('section', { class: 'ere' }, h('div', { class: 'titre-ere' }, h('h2', {}, e.name)),
      h('div', { class: 'intercalaires mur' }, e.sets.map((s) => h('a', { class: 'intercalaire', href: `#/simulateur/${encodeURIComponent(s.id)}`, 'data-nom': `${s.name} ${e.name}` },
        h('span', { class: 'sachet' }, photo(s.art, s, 'photo')), h('span', { class: 'nom' }, s.name))))));
    return [h('h1', { class: 'lecteur' }, 'Simulateur'), bilan(), outilsSeries(sections), sections];
  }

  // --- L'ouverture ---------------------------------------------------------------

  async function ouverture(id, relier) {
    const s = await api('GET', `/api/series/${encodeURIComponent(id)}`);
    const places = s.booster && booster(s.id, s.cards);
    if (!places) return mur();
    relier({ series: `#/serie/${encodeURIComponent(s.id)}`, ...(s.sealed && { scelles: `#/scelle/${encodeURIComponent(s.id)}` }) });
    const prix = s.booster.price?.amount ?? null;
    const zone = h('div', { class: 'simulateur' });
    let art = Math.floor(Math.random() * s.booster.arts.length);
    let combien = 1;
    let tour = 0; // une ouverture abandonnée en route ne doit rien afficher
    let prets;

    /** Tire d'avance, pour que les images soient là quand on déchire. */
    const preparer = () => {
      prets = Array.from({ length: combien }, () => tirer(places));
      for (const t of aMontrer()) if (t.carte.image) new Image().src = adresse(t.carte.image, 'high');
    };
    const aMontrer = () => (prets.length === 1 ? prets[0] : prets.flat().filter((t) => t.eclat).sort((a, b) => a.eclat - b.eclat));

    // 1. Le booster fermé
    function ferme(focus = true) {
      tour++;
      preparer();
      const paquet = h('button', { type: 'button', class: 'paquet', 'aria-label': combien > 1 ? `Ouvrir ${combien} boosters` : 'Ouvrir le booster' });
      const moities = () => {
        const [haut, bas] = ['haut', 'bas'].map((c) => h('span', { class: `moitie ${c}` }, photo(s.booster.arts[art], s, 'large')));
        paquet.replaceChildren(...(combien > 1 ? [1, 2].map((n) => h('span', { class: `derriere d${n}` }, photo(s.booster.arts[(art + n) % s.booster.arts.length], s, 'photo'))) : []), bas, haut, h('span', { class: 'lueur' }));
      };
      moities();
      let depart = null;
      let glisse = 0;
      const dechirer = async () => {
        if (paquet.disabled) return;
        paquet.disabled = true;
        const moi = ++tour;
        garderTotal(ajouterAuTotal(lireTotal(), prets, prix));
        const [haut, bas, lueur] = ['.haut', '.bas', '.lueur'].map((x) => paquet.querySelector(x));
        commandes.classList.add('partie');
        await Promise.all([
          animer(haut, [{ transform: getComputedStyle(haut).transform }, { transform: 'translate(75%, -120%) rotate(38deg)', opacity: 0 }], { duration: 520 }),
          animer(lueur, [{ opacity: 0, transform: 'scaleX(.2)' }, { opacity: 1, transform: 'scaleX(1)', offset: .4 }, { opacity: 0, transform: 'scaleX(1.2)' }], { duration: 620 }),
          animer(bas, [{ transform: 'none' }, { transform: 'none', offset: .35 }, { transform: 'translateY(70%)', opacity: 0 }], { duration: 760 }),
        ]);
        if (moi === tour) cartes();
      };
      const lacher = (e) => {
        if (depart === null) return;
        depart = null;
        const loin = glisse > .4;
        if (!loin) paquet.style.setProperty('--dechire', 0);
        if (loin && e.type === 'pointerup') dechirer();
      };
      paquet.addEventListener('pointerdown', (e) => { depart = e.clientX; glisse = 0; });
      paquet.addEventListener('pointermove', (e) => {
        if (depart === null) return;
        glisse = Math.min(1, Math.abs(e.clientX - depart) / (paquet.clientWidth * .8));
        if (glisse > .04 && !paquet.hasPointerCapture(e.pointerId)) paquet.setPointerCapture(e.pointerId);
        paquet.style.setProperty('--dechire', glisse);
      });
      paquet.addEventListener('pointerup', lacher);
      paquet.addEventListener('pointercancel', lacher);
      paquet.addEventListener('click', () => { if (glisse < .04 || glisse > .4) dechirer(); });

      const illustrations = s.booster.arts.length > 1 && h('div', { class: 'illustrations', role: 'group', 'aria-label': 'Illustration du booster' }, s.booster.arts.map((a, i) => h('button', { type: 'button', 'aria-label': `Illustration ${i + 1}`, 'aria-pressed': i === art, onclick: (e) => {
        art = i;
        for (const b of e.currentTarget.parentElement.children) b.setAttribute('aria-pressed', b === e.currentTarget);
        moities();
      } }, photo(a, s, 'photo'))));
      const bouton = h('button', { type: 'button', class: 'bouton fort', onclick: dechirer }, 'Ouvrir');
      const cout = h('p', { class: 'petit discret nombre' });
      const chiffrer = () => { cout.textContent = prix ? `${euros(prix * combien)}${combien > 1 ? ` les ${combien}` : ' le booster'}` : ''; };
      chiffrer();
      const commandes = h('div', { class: 'commandes' },
        h('div', { class: 'ligne-ouvrir' }, choix(QUANTITES, combien, (n) => { combien = n; paquet.setAttribute('aria-label', n > 1 ? `Ouvrir ${n} boosters` : 'Ouvrir le booster'); preparer(); moities(); chiffrer(); }), bouton), cout, illustrations, chances());
      zone.replaceChildren(h('div', { class: 'scene' }, paquet), commandes);
      if (focus) bouton.focus({ preventScroll: true });
    }

    function chances() {
      const recente = /^(swsh|cel25|sv|me|30th)/.test(s.id);
      return h('details', { class: 'a-propos petit chances' }, h('summary', {}, 'Mes chances'),
        h('ul', {}, chancesDe(places).map(({ raretes, p }) => h('li', {}, h('span', { class: 'raretes-chance' }, raretes.map(symbole)), h('span', {}, raretes.map((r) => rarete(r).nom).join(', ')), h('span', { class: 'nombre' }, `1 sur ${nombre(1 / p)}`)))),
        h('p', { class: 'discret' }, `Pokémon ne publie pas ces chiffres. ${recente ? 'Ils viennent de collectionneurs qui ont compté des milliers de boosters anglais, et restent approximatifs.' : 'Pour une série de cette époque, ce sont des estimations de collectionneurs.'} Une carte reverse compte au prix de la carte normale.`));
    }

    // 2. Les cartes, une par une
    function cartes() {
      const suite = aMontrer();
      if (!suite.length) { resume(); return; }
      let rang = -1;
      const pile = h('div', { class: 'pile' });
      const nom = h('strong', {});
      const details = h('span', { class: 'details-tirage' });
      const compte = h('span', { class: 'petit discret nombre' });
      const scene = h('div', { class: 'scene' }, h('span', { class: 'halo' }), pile);
      const poser = (t) => {
        const cachee = t.eclat > 0;
        const corps = h('span', { class: 'corps' }, h('span', { class: 'face' }, image(t.carte, 'high'), (cachee || t.reverse) && h('span', { class: 'reflet' })), h('span', { class: 'dos' }, logo(s)));
        const el = h('button', { type: 'button', class: `tirage${cachee ? ' cachee' : ''}`, 'data-eclat': t.eclat }, corps);
        let x0 = null;
        let dx = 0;
        el.addEventListener('pointerdown', (e) => { x0 = e.clientX; dx = 0; });
        el.addEventListener('pointermove', (e) => {
          if (x0 !== null) {
            dx = e.clientX - x0;
            if (Math.abs(dx) > 6 && !el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId);
            if (!el.classList.contains('cachee')) el.style.translate = `${dx}px`;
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
        const cachee = pile.lastElementChild.classList.contains('cachee');
        scene.dataset.eclat = t.eclat;
        scene.classList.toggle('devoilee', !cachee);
        nom.textContent = cachee ? 'Retourne-la…' : t.carte.name;
        details.replaceChildren(...(cachee ? [] : [symbole(t.carte.rarity), `${rarete(t.carte.rarity).court}${t.reverse ? ' reverse' : ''}`, t.carte.price && h('span', { class: 'nombre' }, euros(t.carte.price.amount)), t.eclat > 1 && h('span', { class: 'discret' }, `1 booster sur ${nombre(t.sur)}`)].filter(Boolean)));
        pile.lastElementChild.setAttribute('aria-label', cachee ? 'Retourner la carte' : `${t.carte.name}. ${rang + 1 < suite.length ? 'Carte suivante' : 'Voir le résultat'}`);
        compte.textContent = `${rang + 1} sur ${suite.length}`;
      };
      const avancer = (sens) => {
        const partie = pile.lastElementChild;
        rang++;
        if (rang >= suite.length) { resume(); return; }
        if (rang === 0) pile.append(poser(suite[0]));
        else if (partie) {
          partie.disabled = true;
          partie.classList.add('partie');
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
      const toucher = async (sens = 1) => {
        const el = pile.lastElementChild;
        if (!el.classList.contains('cachee')) { avancer(sens); return; }
        el.style.translate = '';
        if (el.disabled) return;
        el.disabled = true; // le temps de la retourner
        const corps = el.querySelector('.corps');
        await animer(corps, [{ transform: 'rotateY(0)' }, { transform: 'rotateY(90deg) scale(1.06)' }], { duration: 190, easing: 'ease-in', fill: 'none' });
        if (!el.isConnected) return;
        el.classList.remove('cachee');
        el.disabled = false;
        legender();
        el.focus({ preventScroll: true });
        animer(corps, [{ transform: 'rotateY(-90deg) scale(1.06)' }, { transform: 'rotateY(0)' }], { duration: 420, easing: 'cubic-bezier(.2,1.2,.4,1)', fill: 'none' });
      };
      zone.replaceChildren(scene, h('div', { class: 'sous-carte', role: 'status' }, nom, details),
        h('p', { class: 'avance-tirage' }, compte, h('button', { type: 'button', class: 'lien petit', onclick: () => resume() }, 'Tout voir')));
      avancer(1);
      animer(pile, [{ transform: 'translateY(16%) scale(.86)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420 });
    }

    // 3. Le résultat
    function tuile(t) {
      const c = t.carte;
      return h('li', { class: 'pochette' }, h('div', { class: 'boite' }, h('button', { type: 'button', class: 'carte', 'aria-label': `Agrandir ${c.name}, ${numero(c)}`, onclick: () => agrandir(c) }, image(c, 'high'), t.reverse && h('span', { class: 'reflet fixe' })), t.n > 1 && h('span', { class: 'fois nombre' }, t.n)),
        h('div', { class: 'legende' }, h('span', { class: 'nom' }, c.name), h('span', { class: `nombre${c.price ? '' : ' sans-prix'}` }, c.price ? euros(c.price.amount) : 'Pas de prix'),
          h('span', { class: 'suite' }, symbole(c.rarity), `${numero(c)}${t.reverse ? ' reverse' : ''}`), t.eclat > 1 && h('span', { class: 'suite' }, `1 booster sur ${nombre(t.sur)}`)));
    }
    function resume() {
      tour++;
      const tous = prets.flat();
      const n = prets.length;
      const valeur = tous.reduce((x, t) => x + (t.carte.price?.amount ?? 0), 0);
      const lots = regrouper(tous);
      const [belles, autres] = n > 1 ? [lots.filter((t) => t.eclat), lots.filter((t) => !t.eclat)] : [lots, []];
      const reste = autres.length > 0 && h('details', { class: 'autres-tirages' }, h('summary', {}, `Voir les ${autres.reduce((x, t) => x + t.n, 0)} autres cartes`));
      if (reste) reste.addEventListener('toggle', () => { if (reste.children.length === 1) reste.append(h('ul', { class: 'pochettes' }, autres.map(tuile))); });
      const encore = h('button', { type: 'button', class: 'bouton fort', onclick: () => { ferme(); scrollTo(0, 0); } }, n > 1 ? `Ouvrir ${n} autres boosters` : 'Ouvrir un autre booster');
      const autant = h('button', { type: 'button', class: 'bouton', onclick: () => { combien = 1; ferme(); scrollTo(0, 0); } }, 'Changer le nombre');
      zone.replaceChildren(h('div', { class: 'resultat' }, h('p', { class: 'nombre', role: 'status' }, h('strong', {}, `${euros(valeur)} de cartes`), prix ? ` pour ${n > 1 ? `${n} boosters à ${euros(prix * n)}` : `un booster à ${euros(prix)}`}` : n > 1 ? ` dans ${n} boosters` : ' dans ce booster'),
        h('div', { class: 'actions' }, encore, n > 1 && autant)),
      belles.length ? h('ul', { class: 'pochettes' }, belles.map(tuile)) : h('p', { class: 'discret' }, 'Aucune belle carte cette fois.'), reste || '');
      encore.focus({ preventScroll: true });
    }

    ferme(false);
    return [h('div', { class: 'entete-simu' }, h('a', { href: '#/simulateur', class: 'petit' }, 'Tous les boosters'), h('h1', { class: 'titre-serie' }, logo(s))), zone];
  }

  return (id, relier) => (id ? ouverture(id, relier) : mur());
}
