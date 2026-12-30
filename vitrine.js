// La page envoyée à un ami. Ce fichier est recopié dans la page par partage.js : il tourne chez lui, sans ColleMon ni serveur, et ne sait que montrer.
// Les cartes, les items scellés, leurs prix et leurs tris sont déjà écrits dans la page par l'application ; ici, on range, on filtre et on agrandit.
(() => {
  const $ = (s, dans = document) => dans.querySelector(s);
  const D = JSON.parse($('#donnees').textContent);
  const reserve = $('#reserve').content;
  reserve.append(...document.querySelectorAll('#zone [data-serie], #zone [data-serie-scelle]')); // les titres des séries resservent dans la liste
  const modele = (type, cle) => reserve.querySelector(`[data-${type}="${CSS.escape(cle)}"]`)?.cloneNode(true) ?? '';
  const h = (tag, props = {}, ...enfants) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (v !== false) el.setAttribute(k, v === true ? '' : v);
    el.append(...enfants.flat().filter((x) => x !== false && x !== null));
    return el;
  };
  const sansAccent = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const pluriel = (n, mot) => `${n.toLocaleString('fr-FR')} ${mot}${n > 1 ? 's' : ''}`;
  const euros = (n) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
  const enOrdre = (type) => [...document.querySelectorAll(`#zone .pochette[data-${type}]`)].sort((a, b) => a.dataset[type] - b.dataset[type]);
  const pochettes = enOrdre('i');
  const articles = enOrdre('a');
  const lignes = [...reserve.querySelectorAll('tr[data-i]')];
  const etat = { affichage: 'pochettes', groupe: D.groupe, tri: 'ajout', type: 'toutes', texte: '', serie: '', cachees: new Set() };
  let vue = D.vues[0];
  const zone = $('#zone');
  const dansVue = () => vue.cartes.map((i) => D.cartes[i]);

  // --- Les cartes ------------------------------------------------------------

  function grouper(liste, groupe = etat.groupe, { groupes, cartes } = D) {
    const ordre = groupes[groupe];
    if (!ordre) return [[null, liste]];
    const par = new Map();
    for (const i of liste) { const cle = cartes[i][groupe]; if (par.has(cle)) par.get(cle).push(i); else par.set(cle, [i]); }
    return ordre.filter((cle) => par.has(cle)).map((cle) => [cle, par.get(cle)]);
  }
  const resume = (liste, mot = 'carte', { cartes } = D) => {
    const valeur = liste.reduce((t, i) => t + (cartes[i].montant ?? 0) * cartes[i].n, 0);
    return h('span', { class: 'petit discret nombre' }, `${pluriel(liste.reduce((t, i) => t + cartes[i].n, 0), mot)}${valeur ? `, ${euros(valeur)}` : ''}`);
  };

  function dessiner() {
    compterFiltres();
    zone.className = etat.groupe === 'serie' ? 'par-serie' : '';
    const ici = new Set(vue.cartes);
    const cherche = sansAccent(etat.texte);
    const liste = D.tris.find(([id]) => id === etat.tri)[2].filter((i) => {
      const c = D.cartes[i];
      return ici.has(i) && (etat.type === 'toutes' || (etat.type === 'gradees') === c.gradee) && (!etat.serie || c.serie === etat.serie) && !etat.cachees.has(c.rarete) && sansAccent(c.texte).includes(cherche);
    });
    if (!liste.length) return zone.replaceChildren(h('p', { class: 'vide' }, 'Aucune carte ne correspond à ce filtre.'));
    const groupes = grouper(liste);
    if (etat.affichage === 'liste') {
      zone.replaceChildren(h('div', { class: 'cadre' }, h('table', {}, reserve.querySelector('thead').cloneNode(true), groupes.map(([cle, l]) => h('tbody', {},
        cle !== null && h('tr', { class: 'ligne-groupe' }, h('th', { colspan: 9, scope: 'rowgroup' }, h('div', {}, h('span', { class: 'nom-groupe' }, modele(etat.groupe, cle)), resume(l)))), l.map((i) => lignes[i]))))));
      return;
    }
    const grille = (l) => h('ul', { class: 'pochettes' }, l.map((i) => pochettes[i]));
    zone.replaceChildren(...groupes.map(([cle, l]) => (cle === null ? grille(l) : h('section', { class: 'rangee-groupe' }, h('div', { class: 'titre-ere' }, h('h2', {}, modele(etat.groupe, cle)), resume(l)), grille(l)))));
  }

  // --- Les réglages ----------------------------------------------------------

  const choix = (options, actif, onchange) => {
    const boite = h('div', { class: 'choix', role: 'group' });
    for (const [id, nom] of options) boite.append(h('button', { type: 'button', 'aria-pressed': String(id === actif), onclick: (e) => { for (const b of boite.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); onchange(id); } }, nom));
    return boite;
  };
  const regler = (cle) => (v) => { etat[cle] = v; dessiner(); };
  const liste = (nom, options, cle) => h('select', { 'aria-label': nom, onchange: (e) => regler(cle)(e.target.value) }, options.map(([v, n]) => h('option', { value: v, selected: v === etat[cle] }, n)));
  const ranger = (nom, el) => h('div', { class: 'ranger' }, h('span', { class: 'petit discret' }, nom), el);
  const reglage = (nom, el) => h('div', { class: 'ligne-reglage' }, h('span', { class: 'petit discret' }, nom), el);
  const TAILLES = [['petites', 'Petites'], ['moyennes', 'Moyennes'], ['grandes', 'Grandes']];
  const reglageTaille = () => reglage('Taille des images', choix(TAILLES, document.documentElement.dataset.cartes ?? 'moyennes', (t) => { document.documentElement.dataset.cartes = t; }));
  /** Bouton qui ouvre un petit panneau de réglages. */
  const menu = (nom, ...contenu) => h('details', { class: 'menu reglage' }, h('summary', {}, nom), h('div', { class: 'panneau' }, contenu));
  const compterFiltres = () => {
    const n = (etat.type !== 'toutes') + Boolean(etat.serie) + dansVue().some((c) => etat.cachees.has(c.rarete));
    const el = $('#commandes .filtres');
    if (!el) return;
    $('summary', el).textContent = `Filtres${n ? ` (${n})` : ''}`;
    el.classList.toggle('actif', n > 0);
  };

  /** Liste déroulante des raretés : on coche celles à afficher. */
  function menuRaretes() {
    const nombre = new Map();
    for (const c of dansVue()) nombre.set(c.rarete, (nombre.get(c.rarete) ?? 0) + 1);
    const groupes = D.groupes.rarete.filter((cle) => nombre.has(cle));
    const titre = h('summary');
    const tout = h('button', { type: 'button', class: 'bouton tout', onclick: () => {
      const complet = groupes.every((cle) => !etat.cachees.has(cle));
      etat.cachees = new Set(complet ? groupes : []);
      changer();
    } });
    const cases = groupes.map((cle) => h('input', { type: 'checkbox', value: cle, onchange: () => { if (!etat.cachees.delete(cle)) etat.cachees.add(cle); changer(); } }));
    const resumer = () => {
      const vues = groupes.filter((cle) => !etat.cachees.has(cle));
      titre.textContent = vues.length === groupes.length ? 'Toutes les raretés' : !vues.length ? 'Aucune rareté' : vues.length === 1 ? D.raretes[vues[0]] : `${vues.length} raretés sur ${groupes.length}`;
      tout.textContent = vues.length < groupes.length ? 'Tout afficher' : 'Tout masquer';
      for (const c of cases) c.checked = !etat.cachees.has(c.value);
    };
    const changer = () => { resumer(); dessiner(); };
    resumer();
    return h('details', { class: 'menu' }, titre, h('div', { class: 'panneau' }, tout, groupes.map((cle, i) => h('div', { class: 'ligne' },
      h('label', {}, cases[i], h('span', { class: 'symbole' }, modele('symbole', cle)), h('span', {}, D.raretes[cle], ' ', h('span', { class: 'discret nombre' }, `(${nombre.get(cle)})`))),
      h('button', { type: 'button', class: 'lien petit', 'aria-label': `Afficher uniquement : ${D.raretes[cle]}`, onclick: () => { etat.cachees = new Set(groupes.filter((x) => x !== cle)); changer(); } }, 'Uniquement')))));
  }
  document.addEventListener('click', (e) => { for (const m of document.querySelectorAll('.menu[open]')) if (!m.contains(e.target)) m.open = false; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') for (const m of document.querySelectorAll('.menu[open]')) m.open = false; });

  // --- Les onglets : toutes les cartes, doublons, classeurs ------------------

  const classeurs = D.vues.filter((v) => v.classeur);
  const doublons = D.vues.find((v) => v.cle === 'doublons');
  const onglets = (actif) => (D.vues.length > 1 ? choix([['', 'Toutes les cartes'], doublons && ['doublons', `Doublons (${doublons.compte})`], classeurs.length && ['classeurs', `Classeurs (${classeurs.length})`]].filter(Boolean), actif, (v) => { location.hash = v; }) : '');

  function pageClasseurs() {
    $('#entete').className = 'entete';
    $('#entete').replaceChildren(h('h1', {}, 'Classeurs'));
    $('#commandes').replaceChildren(h('div', { class: 'barre-outils' }, onglets('classeurs')));
    zone.replaceChildren(h('ul', { class: 'classeurs' }, classeurs.map((v) => h('li', { class: 'classeur', style: `--classeur:${v.classeur}` }, h('a', { href: `#${v.cle}` },
      h('span', { class: 'page', 'aria-hidden': 'true' }, [0, 1, 2, 3].map((i) => h('span', { class: 'poche' }, v.devant[i] === undefined ? '' : $('.visuel', pochettes[v.devant[i]]).cloneNode(true)))),
      h('span', { class: 'titre-classeur' }, modele('logo', v.cle), h('strong', {}, v.titre)), resume(v.cartes))))));
  }

  // --- Items scellés ---------------------------------------------------------

  const S = D.scelles;
  const etatS = { groupe: 'serie', tri: 'ajout', texte: '' };
  function dessinerScelles() {
    const cherche = sansAccent(etatS.texte);
    const visibles = S.tris.find(([id]) => id === etatS.tri)[2].filter((i) => sansAccent(S.cartes[i].texte).includes(cherche));
    if (!visibles.length) return zone.replaceChildren(h('p', { class: 'vide' }, 'Aucun item ne correspond à ce filtre.'));
    const grille = (l) => h('ul', { class: 'pochettes' }, l.map((i) => articles[i]));
    zone.replaceChildren(...grouper(visibles, etatS.groupe, S).map(([cle, l]) => (cle === null ? grille(l)
      : h('section', { class: 'rangee-groupe' }, h('div', { class: 'titre-ere' }, h('h2', {}, modele(`${etatS.groupe}-scelle`, cle)), resume(l, 'item', S)), grille(l)))));
  }
  function pageScelles() {
    const reglerS = (cle) => (v) => { etatS[cle] = v; dessinerScelles(); };
    $('#entete').className = 'entete';
    $('#entete').replaceChildren(h('div', {}, h('h1', {}, S.titre), modele('bilan', 'scelles')));
    $('#commandes').replaceChildren(h('div', { class: 'barre-outils' },
      h('input', { type: 'text', class: 'filtre', placeholder: 'Chercher un item', 'aria-label': 'Chercher un item', value: etatS.texte, oninput: (e) => reglerS('texte')(e.target.value) }),
      h('div', { class: 'fin' }, ranger('Trier par', h('select', { 'aria-label': 'Trier par', onchange: (e) => reglerS('tri')(e.target.value) }, S.tris.map(([v, n]) => h('option', { value: v, selected: v === etatS.tri }, n)))),
        menu('Affichage', reglage('Ranger par', choix([['serie', 'Série'], ['type', 'Type'], ['aucun', 'Sans groupe']], etatS.groupe, reglerS('groupe'))), reglageTaille()))));
    dessinerScelles();
  }

  function afficher() {
    const cle = decodeURIComponent(location.hash.slice(1));
    const scelle = S && (cle === 'scelles' || !D.vues.length);
    if (S && D.vues.length) $('#volets').replaceChildren(h('nav', { class: 'volets', 'aria-label': 'Choix de la page' }, [['', 'Cartes', !scelle], ['scelles', 'Items scellés', scelle]].map(([v, nom, ici]) => h('a', { href: `#${v}`, 'aria-current': ici && 'page' }, nom))));
    if (scelle) return pageScelles();
    if (cle === 'classeurs' && classeurs.length) return pageClasseurs();
    vue = D.vues.find((v) => v.cle === cle) ?? D.vues[0];
    const series = D.series.filter(([id]) => dansVue().some((c) => c.serie === id));
    if (!series.some(([id]) => id === etat.serie)) etat.serie = '';
    const entete = $('#entete');
    entete.className = `entete${vue.classeur ? ' du-classeur' : ''}`;
    entete.style.setProperty('--classeur', vue.classeur ?? '');
    entete.replaceChildren(h('div', {}, h('div', { class: 'titre-classeur' }, modele('logo', vue.cle), h('h1', {}, vue.titre)), modele('bilan', vue.cle)));
    const filtres = menu('Filtres', reglage('Cartes', choix([['toutes', 'Toutes'], ['loose', 'Loose'], ['gradees', 'Gradées']], etat.type, regler('type'))),
      reglage('Série', liste('Série', [['', 'Toutes les séries'], ...series], 'serie')), reglage('Rareté', menuRaretes()));
    filtres.classList.add('filtres');
    $('#commandes').replaceChildren(
      h('div', { class: 'barre-outils' }, onglets(vue.classeur ? 'classeurs' : vue.cle), h('div', { class: 'fin' },
        h('input', { type: 'text', class: 'filtre', placeholder: 'Chercher une carte', 'aria-label': 'Chercher une carte', value: etat.texte, oninput: (e) => regler('texte')(e.target.value) }),
        ranger('Trier par', liste('Trier par', D.tris, 'tri')), filtres,
        menu('Affichage', reglage('Présentation', choix([['pochettes', 'Cartes'], ['liste', 'Liste']], etat.affichage, regler('affichage'))),
          reglage('Ranger par', choix([['serie', 'Série'], ['rarete', 'Rareté'], ['aucun', 'Sans groupe']], etat.groupe, regler('groupe'))), reglageTaille()))));
    dessiner();
  }

  // --- Carte ou item agrandi -------------------------------------------------

  const zoom = $('#zoom');
  zone.addEventListener('click', (e) => {
    const bouton = e.target.closest('[data-carte], [data-article]');
    if (!bouton) return;
    const article = bouton.dataset.article;
    const i = article ?? bouton.dataset.carte;
    const visuel = $('.visuel', (article ? articles : pochettes)[i]).cloneNode(true);
    zoom.replaceChildren(h('div', { class: `apercu${visuel.classList.contains('en-boitier') ? ' haut' : ''}` },
      h('div', { class: 'recto' }, h('button', { type: 'button', class: 'agrandie', 'aria-label': 'Fermer' }, visuel), modele(article ? 'prix-scelle' : 'prix', i)), modele(article ? 'infos-scelle' : 'infos', i)));
    zoom.showModal();
  });
  zoom.addEventListener('click', () => zoom.close());

  addEventListener('hashchange', () => { if (zoom.open) zoom.close(); afficher(); scrollTo(0, 0); });
  afficher();
})();
