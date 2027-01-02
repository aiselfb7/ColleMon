// « Ma collection » du simulateur : toutes les cartes sorties d'un booster un jour, même revendues, rangées dans un album par série, avec ce qu'il reste à trouver.

/** Le pourcentage d'un album. Jamais 100 % tant qu'il manque une carte, ni 0 % quand il y en a une. */
export const part = (n, sur) => (!sur || !n ? 0 : n >= sur ? 100 : Math.min(99, Math.max(1, Math.floor((n / sur) * 100))));

/** Les albums commencés, les plus remplis d'abord ; à égalité, celui où il reste le moins à trouver. */
export const avances = (albums) => albums.filter((a) => a.value).sort((a, b) => b.value / b.of - a.value / a.of || (a.of - a.value) - (b.of - b.value));

/** Ce que montre un album : tout, ce qui est sorti, ou ce qui manque. */
export const pagesDe = (cartes, vue) => (vue === 'sorties' ? cartes.filter((c) => c.drawn) : vue === 'manquantes' ? cartes.filter((c) => !c.drawn) : cartes);

const PAS = 90; // cartes montrées à la fois
const TEINTES = ['#27406e', '#5b2a3c', '#1f5148', '#4a3a6b', '#6a4420', '#2b4a5c', '#53302a', '#374a25']; // une par époque

export function creerAlbum({ h, api, choix, logo, image, numero, symbole, dollars, pluriel, enGrand, lien }) {
  let tri = 'avances';
  let vue = 'toutes';
  const barre = (n, sur) => h('span', { class: 's-rempli', 'aria-hidden': 'true' }, h('i', { style: `width:${sur ? (100 * n) / sur : 0}%` }));
  const couverture = (s, teinte) => h('span', { class: 's-album', style: `--cuir:${teinte}` }, h('span', { class: 's-album-logo' }, logo(s)));
  const tuile = (s) => h('a', { class: `s-produit${s.value >= s.of ? ' s-complet' : s.value ? '' : ' s-vierge'}`, href: lien('collection', s.id), 'aria-label': `${s.name}, ${s.value} cartes sur ${s.of}, ${part(s.value, s.of)} %` },
    h('span', { class: 's-objet' }, couverture(s, s.teinte)),
    h('span', { class: 's-etiquette' }, h('span', { class: 's-nom' }, s.name), barre(s.value, s.of), h('span', { class: 's-compte nombre' }, h('strong', {}, `${part(s.value, s.of)} %`), h('span', {}, `${s.value}/${s.of}`))));
  const rayon = (nom, albums) => albums.length > 0 && h('section', { class: 's-rayon' }, h('h2', {}, nom), h('div', { class: 's-planche' }, albums.map(tuile)));

  /** Tous les albums. */
  async function etagere() {
    const { series, promos, value, of, drawn } = await api('GET', '/api/simulateur/classeur');
    const epoques = series.map((g, i) => ({ ...g, sets: g.sets.map((s) => ({ ...s, teinte: TEINTES[i % TEINTES.length] })) }));
    const tous = epoques.flatMap((g) => g.sets);
    const speciales = promos.map((s) => ({ ...s, teinte: '#3a3d45' }));
    const finis = tous.filter((s) => s.value >= s.of).length;
    const zone = h('div', { class: 's-rayons s-albums' });
    const remplir = () => zone.replaceChildren(...(tri === 'avances'
      ? [rayon('Albums commencés', avances(tous)), rayon('Cartes promo', avances(speciales))]
      : [...epoques.map((g) => rayon(g.name, g.sets)), rayon('Cartes promo', speciales)]).filter(Boolean));
    if (!value) tri = 'epoques';
    remplir();
    return { el: [h('div', { class: 's-accueil' }, h('h1', {}, 'Ma collection'),
      value ? h('div', { class: 's-total' }, h('p', { class: 's-phrase nombre' }, h('strong', {}, `${part(value, of)} %`), ` de toutes les cartes qu’un booster peut donner : ${value.toLocaleString('fr-FR')} sur ${of.toLocaleString('fr-FR')}.`), barre(value, of),
        h('p', { class: 's-serie nombre' }, `${pluriel(drawn, 'carte')} sortie${drawn > 1 ? 's' : ''} en tout, doubles compris. ${finis ? `${pluriel(finis, 'série')} complète${finis > 1 ? 's' : ''}. ` : ''}Une carte revendue reste dans l’album.`))
        : h('p', { class: 's-bienvenue' }, 'Chaque carte que tu sors d’un booster se range ici, dans l’album de sa série.'),
      value > 0 && h('div', { class: 's-genres' }, choix([['avances', 'Les plus avancés'], ['epoques', 'Toutes les séries']], tri, (v) => { tri = v; remplir(); }))), zone] };
  }

  const fiche = (c) => h('li', { class: c.drawn ? null : 's-absente' },
    h('button', { type: 'button', class: 's-carte', 'aria-label': `${c.name}, ${c.drawn ? `sortie ${c.drawn} fois` : 'pas encore sortie'}`, onclick: () => enGrand(c) }, image(c, c.drawn ? 'high' : 'low'), c.drawn > 1 && h('span', { class: 's-fois nombre' }, c.drawn.toLocaleString('fr-FR'))),
    h('span', { class: 's-nom' }, c.name), h('span', { class: 's-prix nombre' }, c.price ? dollars(c.price.amount) : 'Pas de prix'),
    h('span', { class: 's-serie' }, c.rarity && symbole(c.rarity), numero(c)));

  /** Un album ouvert. */
  async function ouvert(id) {
    const s = await api('GET', `/api/simulateur/classeur/${encodeURIComponent(id)}`);
    const grille = h('ul', { class: 's-grille' });
    const suite = h('button', { type: 'button', class: 'bouton' });
    const manque = s.of - s.value;
    let montrees = PAS;
    const remplir = () => {
      const liste = pagesDe(s.cards, vue);
      grille.replaceChildren(...(liste.length ? liste.slice(0, montrees).map(fiche) : [h('li', { class: 's-rien' }, vue === 'sorties' ? 'Aucune carte de cette série pour l’instant.' : 'Il n’en manque aucune !')]));
      suite.hidden = liste.length <= montrees;
      suite.textContent = `Voir plus (${liste.length - montrees})`;
    };
    suite.onclick = () => { montrees += PAS; remplir(); };
    remplir();
    return { el: h('div', { class: 's-tirages s-album-ouvert' },
      h('a', { class: 'lien petit', href: lien('collection') }, '‹ Tous les albums'),
      h('div', { class: `s-album-tete${manque ? '' : ' s-complet'}` }, h('h1', { class: 's-album-logo', 'aria-label': s.name }, logo(s)),
        h('div', {}, h('p', { class: 's-phrase nombre' }, h('strong', {}, `${part(s.value, s.of)} %`), manque ? ` : ${s.value} sur ${s.of}, encore ${pluriel(manque, 'carte')} à trouver.` : ` : les ${s.of} cartes sont là. Série complète !`), barre(s.value, s.of)),
        s.booster && h('a', { class: 'bouton fort', href: lien('booster', s.id) }, 'Ouvrir un booster')),
      h('div', { class: 's-genres' }, choix([['toutes', `Toutes (${s.cards.length})`], ['sorties', `Sorties (${s.value})`], ['manquantes', `Manquantes (${manque})`]], vue, (v) => { vue = v; montrees = PAS; remplir(); })),
      grille, suite) };
  }
  return { etagere, ouvert };
}
