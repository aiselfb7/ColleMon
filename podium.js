// La vitrine personnelle : un meuble éclairé, trois socles, et mes trois plus belles cartes qu'on prend en main. La place 1 est au milieu, la 2 à gauche, la 3 à droite.
import { nomGenre } from './finitions.js';
import { nomNote } from './notes.js';

const memes = (a, b) => a && b && a.id === b.id && a.kind === b.kind && a.grade === b.grade;
const cle = (c) => c && { id: c.id, kind: c.kind, grade: c.grade };
/** Où poser une carte : la première place libre ; si tout est pris, à la place de la moins chère. `cards` : les trois places. */
export function placePour(cards) {
  const libre = cards.findIndex((c) => !c);
  return libre >= 0 ? libre : cards.reduce((m, c, i) => (c.value <= cards[m].value ? i : m), 0);
}
/** Mes trois plus chères, la première au milieu. `cards` : du plus cher au moins cher, comme les rend le serveur. */
export const meilleures = (cards) => [0, 1, 2].map((i) => cards[i] ?? null);

export function creerPodium({ h, api, annoncer, noter, dollars, pluriel, tenir, possedee, fiche, lien, sansAccent }) {
  const ranger = async (cards) => (await api('POST', '/api/simulateur/vitrine', { cards: cards.map(cle) })).cards;
  const nommer = (c) => `${c.grade ? nomNote(c.grade) : c.setName}${c.kind === 'reverse' ? ', reverse' : nomGenre(c.kind)}`;

  /** Met une carte en vitrine, ou l'en retire, depuis sa fiche. */
  async function basculer(c) {
    const { cards } = await api('GET', '/api/simulateur/vitrine');
    const avant = [...cards];
    const ici = cards.findIndex((x) => memes(x, c));
    const place = ici >= 0 ? ici : placePour(cards);
    const partie = ici < 0 && cards[place];
    cards[place] = ici >= 0 ? null : c;
    await ranger(cards);
    annoncer(ici >= 0 ? `${c.name} n’est plus dans ta vitrine.` : partie ? `${c.name} prend la place de ${partie.name} dans ta vitrine.` : `${c.name} est dans ta vitrine.`, { nom: 'Annuler', faire: () => ranger(avant).then(() => { if (/vitrine$/.test(location.hash)) dispatchEvent(new Event('hashchange')); }).catch((e) => annoncer(e.message)) });
    return ici < 0;
  }

  /** Choisir la carte d'une place, parmi toutes les miennes. Rend la carte, `null` pour laisser la place vide, ou rien si on referme. */
  function choisir(cards, place) {
    return new Promise((rendre) => {
      let [choisie, montrees] = [undefined, 60];
      const liste = h('ul', { class: 's-grille' });
      const suite = h('button', { type: 'button', class: 'bouton', onclick: () => { montrees += 120; remplir(); } });
      const champ = h('input', { type: 'search', class: 's-chercher', placeholder: 'Chercher dans mes cartes', 'aria-label': 'Chercher dans mes cartes', autocomplete: 'off', oninput: () => { montrees = 60; remplir(); } });
      const fenetre = h('dialog', { class: 's-fiche s-choix-vitrine', tabindex: -1, 'aria-label': 'Choisir une carte pour la vitrine' },
        h('div', { class: 's-tri-vitrine' }, h('h2', {}, 'Quelle carte on expose ?'), champ, cards[place] && h('button', { type: 'button', class: 'lien petit', onclick: () => { choisie = null; fenetre.close(); } }, 'Laisser cette place vide')), liste, suite,
        h('button', { type: 'button', class: 's-fermer', 'aria-label': 'Fermer', onclick: () => fenetre.close() }, '×'));
      let miennes = [];
      function remplir() {
        const mots = sansAccent(champ.value.trim()).split(/\s+/);
        const bonnes = miennes.filter((c) => mots.every((m) => c.cherche.includes(m)));
        liste.replaceChildren(...bonnes.slice(0, montrees).map((c) => {
          const ou = cards.findIndex((x) => memes(x, c));
          const li = possedee({ ...c, qty: 1 }, () => { choisie = c; fenetre.close(); });
          if (ou >= 0) li.append(h('span', { class: 'petit discret' }, ou === place ? 'À cette place' : 'Déjà exposée : elles échangent'));
          return li;
        }), ...(bonnes.length ? [] : [h('li', { class: 's-rien' }, 'Aucune de tes cartes ne porte ce nom.')]));
        suite.hidden = bonnes.length <= montrees;
        suite.textContent = `Voir plus (${bonnes.length - montrees})`;
      }
      fenetre.addEventListener('click', (e) => { if (e.target === fenetre) fenetre.close(); });
      fenetre.addEventListener('close', () => { fenetre.remove(); rendre(choisie); });
      suite.hidden = true;
      document.querySelector('.simu').append(fenetre);
      fenetre.showModal();
      fenetre.focus();
      api('GET', '/api/simulateur/cartes').then((r) => { noter(r.account); miennes = r.cards.map((c) => ({ ...c, cherche: sansAccent(`${c.name} ${c.setName} ${c.number} ${c.grade}`) })); remplir(); }).catch((e) => { annoncer(e.message); fenetre.close(); });
    });
  }

  async function page() {
    const zone = h('div', { class: 's-vitrine-perso' });
    let tenues = [];
    let [{ cards, account }, toutes] = await Promise.all([api('GET', '/api/simulateur/vitrine'), api('GET', '/api/simulateur/cartes').then((r) => r.cards)]);
    noter(account);
    const poser = async (nouvelles) => { try { cards = await ranger(nouvelles); dessiner(); } catch (e) { annoncer(e.message); } };
    const changer = async (place) => {
      const c = await choisir(cards, place);
      if (c === undefined) return;
      const suite = [...cards];
      const ou = c ? suite.findIndex((x) => memes(x, c)) : -1;
      if (ou >= 0) suite[ou] = suite[place];
      suite[place] = c;
      await poser(suite);
    };
    const relire = async () => { [{ cards }, toutes] = await Promise.all([api('GET', '/api/simulateur/vitrine'), api('GET', '/api/simulateur/cartes').then((r) => r.cards)]); dessiner(); };

    function dessiner() {
      for (const t of tenues) t.fermer();
      tenues = [];
      const socle = (c, i) => {
        const tenue = c && tenir({ ...c, qty: 1, copy: Math.max(0, c.qty - 1) });
        if (tenue) tenues.push(tenue);
        return h('li', { class: 's-socle', 'data-place': i + 1, 'data-vide': !c },
          h('div', { class: 's-exposee' }, tenue ? tenue.el : h('button', { type: 'button', class: 's-place-libre', onclick: () => changer(i) }, h('span', { 'aria-hidden': 'true' }, '+'), 'Choisir une carte')),
          h('div', { class: 's-bloc' }, h('span', { class: 's-dessus' }), c ? h('button', { type: 'button', class: 's-cartouche', title: 'Ouvrir sa fiche', onclick: () => fiche(c, () => relire().catch((e) => annoncer(e.message))) }, h('strong', {}, c.name), h('span', {}, nommer(c)), h('b', { class: 'nombre' }, dollars(c.value))) : h('span', { class: 's-cartouche' }, h('span', {}, 'Place libre'))),
          h('button', { type: 'button', class: 'lien petit s-changer', onclick: () => changer(i) }, c ? 'Changer' : 'Choisir'));
      };
      const top = meilleures(toutes);
      const deja = top.every((c, i) => (c ? cards.some((x) => memes(x, c)) : !cards[i]));
      const exposees = cards.filter(Boolean);
      const valeur = exposees.reduce((n, c) => n + Math.round(c.value * 100), 0) / 100;
      zone.replaceChildren(...[h('div', { class: 's-titre-vitrine' }, h('h1', {}, 'Ma vitrine'),
        h('p', { class: 's-phrase nombre' }, exposees.length ? [`${pluriel(exposees.length, 'carte')}, `, h('strong', {}, dollars(valeur)), '. Prends-les en main pour les retourner.'] : toutes.length ? 'Trois places pour tes plus belles cartes.' : 'Tu n’as pas encore de carte à exposer. Ouvre un premier booster.'),
        h('div', { class: 's-boutons' }, toutes.length ? !deja && h('button', { type: 'button', class: 'bouton fort', onclick: () => poser(top) }, toutes.length > 2 ? 'Mettre mes trois plus chères' : 'Exposer mes cartes') : h('a', { class: 'bouton fort', href: '#/simulateur' }, 'Choisir un booster'))),
      toutes.length > 0 && h('div', { class: 's-cabinet' }, h('ul', {}, cards.map(socle)), h('span', { class: 's-vitre', 'aria-hidden': 'true' })),
      exposees.length > 0 && h('p', { class: 'petit discret s-note-vitrine' }, 'Une carte exposée n’est jamais vendue avec les autres.')].filter(Boolean));
    }
    dessiner();
    return { el: zone, lumiere: (cards.find(Boolean) ?? toutes[0])?.image };
  }
  return { page, basculer };
}
