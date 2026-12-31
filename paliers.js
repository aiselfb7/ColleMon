// Les paliers du simulateur : ce qu'on gagne en sortant des cartes différentes, et où on en est. Le serveur tient les règles et choisit les récompenses.
import { montant } from './monnaie.js';
import { REGIONS } from './pokemon.js';

const FAMILLES = [['series', 'Séries'], ['pokemon', 'Pokémon'], ['regions', 'Générations'], ['general', 'Général']];
const POSEES = 6; // récompenses montrées d'abord sur l'étagère
const RANGS = 12; // lignes montrées d'abord
const SUITE = 24; // de plus à chaque « Voir plus »
const REPERES = 6; // au plus, paliers dessinés sur une piste

/** « 3 cartes », « 12 Pokémon », « 2 notes de 10 », « 5 cartes très rares » */
export const compter = (n, unite) => `${n.toLocaleString('fr-FR')}\u00a0${n > 1 ? unite.replace(/^(carte|booster|note)|rare$/g, '$&s') : unite}`;

const SORTES = { etb: 'un ETB', display: 'un display', tin: 'une boîte en métal', blister: 'un blister', deck: 'un deck', case: 'une case' };
const serieDe = (r, famille) => (famille === 'serie' || /^divers/.test(r.set.id) ? '' : ` ${r.set.name}`); // le palier d'une série dit déjà son nom, et un article hors série n'en a pas
/** Ce que donne un palier, dans une phrase : « 10 C$ », « 2 boosters Jungle », « un ETB ». */
export function gain(r, famille) {
  if (r.type === 'money') return montant(r.amount);
  if (r.type === 'booster') return (r.count > 1 ? compter(r.count, 'booster') : 'un booster') + serieDe(r, famille);
  return (/^demi /i.test(r.product.name) ? 'un demi display' : SORTES[r.product.group] ?? 'un coffret') + serieDe(r, famille);
}
/** La même chose sous l'objet, avec ce qu'il contient : « 2 boosters », « ETB, 9 boosters ». Son nom exact est sur la page où on l'ouvre. */
export function contenu(r, famille) {
  if (r.type === 'booster') return compter(r.count, 'booster') + serieDe(r, famille);
  return `${gain(r, famille).replace(/^une? (.)/, (_, x) => x.toUpperCase())}, ${compter(r.product.count, 'booster')}`;
}

/** Les ColleDollars à récupérer. */
export const somme = (gagnes) => gagnes.reduce((n, g) => n + (g.reward.amount ?? 0), 0);

/** Tout ce qui est gagné, en une phrase : « 23 C$, 2 boosters et un ETB ». */
export function bilan(gagnes) {
  const boosters = gagnes.reduce((n, { reward: r }) => n + (r.type === 'booster' ? r.count : 0), 0);
  const articles = gagnes.filter((g) => g.reward.type === 'item');
  const lots = [somme(gagnes) && montant(somme(gagnes)), boosters && (boosters > 1 ? compter(boosters, 'booster') : 'un booster'), articles.length && (articles.length > 1 ? `${articles.length} coffrets` : gain(articles[0].reward, 'serie'))].filter(Boolean).map((x) => x.replaceAll(' ', '\u00a0'));
  return lots.length > 1 ? `${lots.slice(0, -1).join(', ')} et ${lots.at(-1)}` : lots[0];
}

const voirPlus = (n) => `Voir plus (${n.toLocaleString('fr-FR')})`;

const valeur = ({ reward: r }) => r.amount ?? r.value;
/** Les plus belles récompenses d'abord. */
export const plusBelles = (gagnes) => [...gagnes].sort((a, b) => valeur(b) - valeur(a));

/** « Évolutions Prismatiques à 25 % », « Pikachu, 10 cartes », « 50 boosters ouverts », « Première note de 10 » */
export function nomPalier({ id, family, title, label }) {
  const uni = label.replaceAll(' ', '\u00a0'); // ne se coupe pas en fin de ligne
  if (label.endsWith('%')) return `${title} à\u00a0${uni}`;
  if (family !== 'general') return `${title}, ${uni}`;
  return label.replace('très ', 'très\u00a0').replace(/^1\s(?!\d)/, /carte|note/.test(label) ? 'Première ' : 'Premier ') + (id.includes('boosters') ? ' ouverts' : id.includes('cartes') ? ' différentes' : '');
}

export const prochain = (piste) => piste.steps.find((s) => s.state === 'todo');

/** La progression d'une série, sur la page de son booster. */
export function phrase(piste) {
  const p = prochain(piste);
  if (!p) return `Série complète, ${compter(piste.of, piste.unit)}.`;
  if (!piste.value) return `Sors ${compter(p.need, piste.unit)} différentes de cette série pour gagner ${gain(p.reward, 'serie')}.`;
  return `${compter(piste.value, piste.unit)} sur ${piste.of}. Encore ${p.need - piste.value} pour gagner ${gain(p.reward, 'serie')}.`;
}

/** Trois vraies récompenses pour donner envie tant que rien n'est ouvert : la première, un cadeau et la plus grosse. */
export function exemples(pistes) {
  const tous = pistes.flatMap((t) => t.steps.map((s) => ({ id: s.id, family: t.family, title: t.name, label: s.label, reward: s.reward })));
  return [...new Set([tous[0], tous.find((g) => g.reward.type !== 'money'), plusBelles(tous)[0]])].filter(Boolean);
}

/** Les paliers à dessiner : tous, ou deux gagnés, le prochain et la suite. */
export function reperes({ steps }) {
  const i = steps.findIndex((s) => s.state === 'todo');
  const debut = Math.max(0, Math.min((i < 0 ? steps.length : i) - 2, steps.length - REPERES));
  return steps.slice(debut, debut + REPERES);
}
/** Où s'arrête la barre, en nombre de paliers : ils sont dessinés à égale distance, quel que soit l'écart entre eux. */
export function avancee(valeur, etapes) {
  let avant = 0;
  for (const [i, { need }] of etapes.entries()) { if (valeur < need) return i + (valeur - avant) / (need - avant); avant = need; }
  return etapes.length;
}

/** « 1re génération », « 4e génération » ; les Pokémon de Hisui sont arrivés avec la huitième. */
export function generation(region) {
  const n = { Hisui: 8, Paldea: 9 }[region] ?? REGIONS.findIndex(([r]) => r === region) + 1;
  return `${n}${n > 1 ? 'e' : 're'} génération`;
}

// Ce que donne un palier, en silhouette posée sur la piste.
const SILHOUETTES = {
  money: '<circle cx="12" cy="13.5" r="10"/><path class="creux" d="M16 10.2a4.7 4.7 0 1 0 0 6.6M12.4 6.6v13.8"/>',
  booster: '<path d="M4 4.3V1.8l2-1.3 2 1.3 2-1.3 2 1.3 2-1.3 2 1.3 2-1.3 2 1.3v2.5zM4.4 5.6h15.2v13H4.4zM4 19.9h16v2.5l-2 1.3-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3z"/><path class="plein" d="m12 7.5 1.5 3 3.3.5-2.4 2.3.6 3.3-3-1.6-3 1.6.6-3.3-2.4-2.3 3.3-.5z"/>',
  item: '<path d="M3 9.5h18v14H3zM1.8 4.5h20.4v4.2H1.8z"/><path class="creux" d="M12 4.5v19"/><path class="trait" d="M12 4.2C9.5-.6 5.3 2 8 4.2M12 4.2c2.5-4.8 6.7-2.2 4 0"/>',
};
const DESSINS = { cartes: '<path d="M8.5 3.5h11v15h-11z"/><path d="M8.5 6.3 4.3 7.5l3.9 14 9.2-2.6"/>', boosters: '<path d="M6 6.5h12v14.8H6z"/><path d="M6 6.5 5.2 2.7h13.6L18 6.5"/>', psa10: '<path d="M5.5 2.5h13v19h-13z"/><path d="M5.5 7.5h13M8.5 10.5h7v8h-7z"/>', rares: '<path d="m12 3 2.7 5.8 6.3.8-4.6 4.3 1.2 6.3L12 17.1l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z"/>' };
const svg = (el, dessin) => { el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${dessin}</svg>`; return el; };

export function creerPaliers({ h, api, choix, image, imageArticle, annoncer, photo, animer, lien, noter, bourse }) {
  let famille = 'series';

  /** La récompense elle-même : une pièce, des boosters en éventail ou l'article. */
  function objet(r) {
    if (r.type === 'money') return h('span', { class: 's-piece', style: `--n:${montant(r.amount).length}` }, h('span', {}, montant(r.amount)));
    if (r.type === 'item') return imageArticle(r.product, r.set);
    return h('span', { class: 's-eventail' }, [0, 1, -1].slice(0, r.count).map((i) => h('span', { style: `--i:${i}`, 'aria-hidden': i ? 'true' : null }, photo(r.art, r.set, 'photo'))).reverse());
  }
  const surEtagere = (g) => h('span', { class: 's-objet' }, objet(g.reward));
  /** Le palier, et ce que contient son cadeau ; la pièce dit déjà sa somme. */
  const legende = (g) => [h('strong', { class: 's-nom' }, nomPalier(g)), g.reward.type !== 'money' && h('span', { class: 's-serie' }, contenu(g.reward, g.family))];

  /** La pièce tourne et s'envole vers le portefeuille ; d'une fenêtre, elle monte et disparaît. */
  async function envoler(piece, i) {
    const [de, a] = [piece, bourse].map((el) => el.getBoundingClientRect());
    const [x, y] = [a.left + a.width / 2 - de.left - de.width / 2, a.top + a.height / 2 - de.top - de.height / 2];
    const [monte, delay] = [piece.closest('dialog'), Math.min(i * 60, 480)];
    piece.style.zIndex = 9;
    if (!monte) animer(piece.firstChild, [{ opacity: 1 }, { opacity: 0 }], { duration: 80, delay }); // le revers est lisse
    await animer(piece, monte ? [{ transform: 'none' }, { transform: 'translateY(-90%)', opacity: 0 }]
      : [{ transform: 'none' }, { transform: `translate(${x * .1}px, ${y * .25 - 20}px) rotateY(180deg)`, offset: .35, easing: 'ease-in' }, { transform: `translate(${x}px, ${y}px) rotateY(720deg) scale(.15)` }], { duration: 720, delay, easing: 'ease-out' });
    piece.style.visibility = 'hidden';
  }

  /** Récupère des ColleDollars (`ids`, ou tous), puis `ranger` met la page à jour. En cas de refus, `relire` la redemande au serveur ; s'il ne répond pas non plus, `rendre` laisse réessayer. */
  async function prendre(ids, pieces, ranger, relire, rendre) {
    try {
      const r = await api('POST', '/api/simulateur/paliers', ids ? { ids } : {});
      if (!r.count) throw new Error('C’est déjà récupéré.'); // dans un autre onglet
      await Promise.all(pieces.map(envoler));
      noter(r.account);
      annoncer(`+${montant(r.gained)} dans ton portefeuille.`);
      ranger();
    } catch (e) { annoncer(e.message); await relire().catch(rendre); }
  }

  /** « Récupérer » pour des ColleDollars, « Ouvrir » pour un cadeau. */
  const bouton = (g, classe, recuperer) => (g.reward.type === 'money'
    ? h('button', { type: 'button', class: classe, 'aria-label': `Récupérer ${montant(g.reward.amount)} : ${nomPalier(g)}`, onclick: recuperer }, 'Récupérer')
    : h('a', { class: classe, href: lien('cadeau', g.id), 'aria-label': `Ouvrir ${gain(g.reward, g.family)} : ${nomPalier(g)}` }, 'Ouvrir'));

  /** Met des cadeaux de côté (`ids`, ou tous) : ils s'ouvriront depuis la réserve. */
  async function garder(ids, relire) {
    try {
      const r = await api('POST', '/api/simulateur/reserve', { gifts: ids ?? true });
      annoncer(`${compter(r.boosters, 'booster')} de côté.`, { nom: 'Voir', faire: () => { location.hash = lien('reserve'); } });
    } catch (e) { annoncer(e.message); }
    await relire();
  }

  // --- La page ---------------------------------------------------------------------

  /** Son contenu, et l'image qui l'éclaire. */
  async function page() {
    const zone = h('div', { class: 's-paliers' });
    let d;
    let posees = POSEES;
    let montres = RANGS;
    const relire = async () => {
      d = await api('GET', '/api/simulateur/paliers');
      d.ready = plusBelles(d.ready);
      d.pokemon.sort((a, b) => Boolean(prochain(b)) - Boolean(prochain(a))); // ceux qui n'ont plus rien à donner ferment la marche
      noter(d.account);
      dessiner();
    };
    const pistes = () => [...d.series, ...d.pokemon, ...d.regions, ...d.general];
    const dessiner = () => zone.replaceChildren(...(d.ready.length ? [gagnes()] : d.series.length ? [] : [accueil()]), progression());
    const poser = (g, ...action) => h('li', { class: 's-gagne', 'data-id': g.id }, surEtagere(g), h('div', { class: 's-etiquette' }, legende(g), ...action));

    /** L'étagère de ce qui est gagné. */
    function gagnes() {
      const argent = d.ready.filter((g) => g.reward.type === 'money');
      const cadeaux = d.ready.filter((g) => g.reward.type !== 'money');
      const vues = d.ready.slice(0, posees);
      const etagere = h('ul', { class: `s-etagere${vues.length < 4 ? ' s-peu' : ''}` });
      const recuperer = (partis, ids) => () => {
        const pris = new Set(partis.map((g) => g.id));
        for (const b of zone.querySelectorAll('.s-gagnes button')) b.disabled = true;
        const places = [...etagere.children].flatMap((li, i) => (pris.has(li.dataset.id) ? [i] : []));
        prendre(ids, places.map((i) => etagere.children[i].querySelector('.s-piece')), () => {
          d.ready = d.ready.filter((g) => !pris.has(g.id));
          for (const s of pistes().flatMap((t) => t.steps)) if (pris.has(s.id)) s.state = 'done';
          glisser(dessiner);
          const boutons = zone.querySelectorAll('.s-gagne .bouton');
          (boutons[ids ? Math.min(places[0], boutons.length - 1) : 0] ?? zone.querySelector('h1')).focus({ preventScroll: true }); // celui qui a pris la place
        }, relire, dessiner);
      };
      etagere.append(...vues.map((g, i) => poser(g, bouton(g, i || argent.length > 1 ? 'bouton' : 'bouton fort', recuperer([g], [g.id])), g.reward.type !== 'money' && h('button', { type: 'button', class: 'lien petit s-garder', onclick: (e) => { e.currentTarget.disabled = true; garder([g.id], relire); } }, 'Mettre de côté')))); // un seul bouton fort : tout récupérer, ou la plus belle
      return h('section', { class: 's-gagnes' }, h('h1', { tabindex: -1 }, `Tu as gagné ${bilan(d.ready)}`),
        (argent.length > 1 || cadeaux.length > 1) && h('div', { class: 's-boutons s-tous' }, argent.length > 1 && h('button', { type: 'button', class: 'bouton fort s-tout', onclick: recuperer(argent) }, `Tout récupérer, +${montant(somme(argent))}`),
          cadeaux.length > 1 && h('button', { type: 'button', class: 'bouton s-tout', onclick: (e) => { e.currentTarget.disabled = true; garder(null, relire); } }, 'Mettre les cadeaux de côté')), etagere,
        vues.length < d.ready.length && h('button', { type: 'button', class: 'lien', onclick: () => { posees += SUITE; dessiner(); zone.querySelectorAll('.s-gagne .bouton')[vues.length].focus({ preventScroll: true }); } }, voirPlus(d.ready.length - vues.length)));
    }

    /** Ce qui reste à l'écran glisse de son ancienne place à la nouvelle. */
    function glisser(changer) {
      const ou = () => new Map([...zone.querySelectorAll('.s-gagne'), zone.lastElementChild].map((el) => [el.dataset.id ?? '', el]));
      const avant = new Map([...ou()].map(([cle, el]) => [cle, el.getBoundingClientRect()]));
      changer();
      for (const [cle, el] of ou()) {
        const [a, b] = [avant.get(cle), el.getBoundingClientRect()];
        if (a) animer(el, [{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: 'none' }], { duration: 420, fill: 'none' });
      }
    }

    const promis = () => exemples([...d.general, ...d.regions]);
    const aOuvrir = () => h('a', { class: 'bouton fort s-tout', href: '#/simulateur' }, 'Choisir un booster');
    /** Rien d'ouvert encore : ce qu'on peut gagner. */
    const accueil = () => h('section', { class: 's-gagnes' }, h('h1', {}, 'Des cadeaux à gagner'), h('p', { class: 's-bienvenue' }, 'Sors des cartes différentes : à chaque palier, tu gagnes des ColleDollars, des boosters ou un coffret.'), aOuvrir(),
      h('ul', { class: 's-etagere s-peu' }, promis().map((g) => poser(g))));

    /** Où j'en suis, famille par famille. */
    function progression() {
      const fini = pistes().every((t) => !prochain(t));
      const seule = d.series.length > 0 && !d.ready.length; // rien au-dessus : c'est elle qui porte le titre de la page
      let ici = d[famille].length ? famille : 'general';
      const liste = h('ul', { class: 's-pistes' });
      const suite = h('button', { type: 'button', class: 'bouton', onclick: () => { montres += SUITE; remplir(); } });
      const remplir = () => {
        liste.replaceChildren(...d[ici].slice(0, montres).map(rang));
        suite.hidden = d[ici].length <= montres;
        suite.textContent = voirPlus(d[ici].length - montres);
      };
      remplir();
      return h('section', { class: 's-progres' },
        h('div', { class: 's-tete-progres' }, h(seule ? 'h1' : 'h2', { tabindex: -1 }, fini ? 'Tu as tout gagné' : 'Tes paliers'),
          h('p', {}, fini ? 'Ouvre une autre série : elle a ses propres paliers.' : 'Chaque carte différente compte une fois, même si tu la vends.'), fini && seule && aOuvrir()),
        h('div', { class: 's-genres' }, choix(FAMILLES.filter(([f]) => d[f].length), ici, (f) => { famille = ici = f; montres = RANGS; remplir(); })), liste, suite);
    }

    await relire();
    const cadeau = (d.series.length ? d.ready : promis()).map((g) => g.reward).find((r) => r.type !== 'money');
    return [zone, (cadeau?.art ?? cadeau?.product ?? d.series[0]?.art)?.photo];
  }

  /** Une piste, de zéro au dernier palier, avec sur chacun la silhouette de ce qu'il donne. */
  function piste(t) {
    const etapes = reperes(t);
    const suivant = prochain(t);
    const gagnes = t.steps.filter((s) => s.state !== 'todo').length;
    return h('span', { class: `s-piste${suivant ? '' : ' s-pleine'}`, role: 'img', 'aria-label': `${gagnes} palier${gagnes > 1 ? 's gagnés' : ' gagné'} sur ${t.steps.length}`, style: `--n:${etapes.length};--ou:${avancee(t.value, etapes)}` }, h('i', {}),
      etapes.map((s) => { const el = svg(h('span', { class: `s-repere${s === suivant ? ' s-suivant' : ''}`, 'data-etat': s.state, title: `${s.label} : ${gain(s.reward, t.family)}` }), SILHOUETTES[s.reward.type]); el.append(h('span', { class: 'nombre' }, s.label.endsWith('%') ? s.label : s.need.toLocaleString('fr-FR'))); return el; }));
  }

  const vignette = (t) => (t.family === 'general' ? svg(h('span', { class: 's-vignette' }), DESSINS[t.key] ?? DESSINS.cartes)
    : h('span', { class: 's-vignette', 'aria-hidden': 'true' }, t.family === 'serie' ? photo(t.art, t.set, 'photo') : t.image ? image(t, 'low') : h('span', { class: 's-dos' })));

  function rang(t) {
    const p = prochain(t);
    const [nombre, unite] = compter(t.value, t.unit).split('\u00a0');
    const corps = [vignette(t),
      h('span', { class: 's-qui' }, h('strong', { class: 's-nom' }, t.name, t.family === 'serie' && h('span', { 'aria-hidden': 'true' }, ' ›')), h('span', { class: 's-serie nombre' }, t.family === 'region' && `${generation(t.region)}, `, nombre, h('span', { class: t.of && 's-long' }, `\u00a0${unite}`), t.of && ` sur ${t.of}`)), piste(t),
      h('span', { class: 's-reste-a' }, p ? [h('strong', { class: 'nombre' }, `Encore ${compter(p.need - t.value, t.unit)}`), ' ', h('span', {}, `pour gagner ${gain(p.reward, t.family)}`)] : h('strong', {}, 'Tout est gagné'))];
    return h('li', {}, t.family === 'serie' ? h('a', { class: 's-rang', href: lien('booster', t.set.id) }, corps) : h('div', { class: 's-rang' }, corps));
  }

  // --- Ailleurs dans le simulateur ---------------------------------------------------

  /** Les paliers qu'un geste vient de franchir, à prendre tout de suite : les plus beaux, puis un lien vers les autres. Rien s'il n'y en a pas. */
  function franchis(reached) {
    if (!reached?.length) return null;
    const vus = plusBelles(reached).slice(0, reached.length > 4 ? 3 : 4);
    const reste = reached.length - vus.length;
    const pris = (li) => { li.firstChild.replaceChildren(h('span', { class: 's-coche', 'aria-hidden': 'true' }, '✓')); li.querySelector('.bouton').replaceWith(h('span', { class: 's-pris' }, 'Récupéré')); };
    const lignes = vus.map((g) => {
      const b = bouton(g, 'bouton', () => { b.disabled = true; prendre([g.id], [li.querySelector('.s-piece')], () => { pris(li); (el.querySelector('.bouton') ?? el).focus({ preventScroll: true }); }, relire, () => { b.disabled = false; }); });
      const li = h('li', {}, surEtagere(g), h('div', { class: 's-qui' }, legende(g), b));
      return li;
    });
    const relire = async () => {
      const { ready, account } = await api('GET', '/api/simulateur/paliers');
      noter(account);
      for (const [i, li] of lignes.entries()) { const b = li.querySelector('button'); if (!b) continue; if (ready.some((g) => g.id === vus[i].id)) b.disabled = false; else pris(li); }
    };
    const el = h('section', { class: 's-franchis', tabindex: -1 }, h('div', {}, h('h2', {}, reached.length > 1 ? `${reached.length} paliers atteints` : 'Palier atteint'), reste > 0 && h('a', { href: lien('paliers') }, `Voir les ${reste} autres`)), h('ul', {}, lignes));
    return el;
  }

  /** La progression d'une série, en une ligne. */
  const ligne = (t) => (t ? [h('a', { href: lien('paliers') }, phrase(t))] : []);

  return { page, franchis, ligne };
}
