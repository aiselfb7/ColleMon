// La gradation du simulateur : l'envoi chez PSA, PCA, CCC ou Collect Aura, l'attente d'un quart d'heure, et les retours, qu'on découvre un par un en les faisant glisser vers le haut ou vers le bas.
// La note est tirée par le serveur à l'envoi (serveur/jeu.js), qui ne la donne qu'une fois la carte revenue.

import { SIGNE, dollars } from './monnaie.js';
import { creerExamen } from './examen.js';
import { eclatDe, estDix, lireNote, nomNote, rangNote } from './notes.js';
export { eclatDe };

/** Ce que veut dire chaque note. */
const MENTIONS = { 10: 'Parfaite !', 9.5: 'À un cheveu du 10', 9: 'Presque parfaite', 8.5: 'Très belle', 8: 'Très belle', 7: 'Quelques défauts', 6: 'Des défauts bien visibles', 5: 'Bien abîmée', 4: 'Elle a beaucoup vécu' };
const LABELS = { Gold: 'Gold Label : trois 10 et un 9,5 !', Black: 'Black Label : quatre fois 10 !', Perfect: 'Perfect : quatre fois 10 !' };
const mentionDe = (grade) => { const { valeur, label } = lireNote(grade); return LABELS[label] ?? MENTIONS[valeur]; };
const FETES = { 4: { n: 230, force: 1.15, couleurs: ['#fffbe6', '#ffdf5e', '#ffc91f', '#ffffff', '#c9a04e'] }, 3: { n: 150, force: 1, couleurs: ['#fff6cf', '#ffdf5e', '#ffc91f', '#f3a90c', '#ffffff'] }, 2: { n: 46, force: .72, couleurs: ['#f3dcff', '#c99bff', '#9b5cf0', '#ffffff'] } };

/** Où part ce qu'on lâche : vers le haut ou vers le bas dès un cinquième de sa hauteur, ou d'un petit coup sec (`v` en pixels par milliseconde) ; sinon il revient. */
export function versDehors(dy, v, hauteur) {
  const lance = Math.abs(v) > .5 && Math.abs(dy) > 24 && Math.sign(v) === Math.sign(dy);
  return Math.abs(dy) > hauteur * .2 || lance ? (dy < 0 ? 'haut' : 'bas') : null;
}

/** Le temps qui reste, « 14:59 ». */
export function chrono(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Un prix qui tient dans une colonne étroite. */
export const prixCourt = (n) => (n < 10 ? dollars(n) : n < 10_000 ? dollars(Math.round(n), 0) : `${(n / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })}\u00a0k${SIGNE}`);

export function creerRetours({ h, api, image, pluriel, pourcent, lien, noter, vendre, annoncer, animer, calme, enBoitier, possedee, franchis }) {
  const bouton = (texte, fort, faire) => { const b = h('button', { type: 'button', class: `bouton${fort ? ' fort' : ''}`, onclick: async () => { b.disabled = true; try { await faire(); } catch (e) { annoncer(e.message); } b.disabled = false; } }, texte); return b; };
  const examiner = creerExamen({ h, image, animer, calme });
  /** L'étiquette d'un colis. Des cartes de plusieurs sociétés dans le même : elle ne dit que « Notées ». */
  const etiquette = (societe, mot) => h('span', { class: 's-colis', 'data-house': societe }, h('b', { class: societe.length > 3 || !societe ? 's-long-nom' : '' }, ...(societe === 'PSA' ? ['P', h('i', {}, 'S'), 'A'] : [societe || 'Notées'])), mot && h('span', {}, mot));
  const carton = (n, societe) => [h('span', { class: 's-scotch' }), etiquette(societe, n > 1 ? `${n} cartes notées` : '1 carte notée'), h('span', { class: 's-tampon' }, 'Fragile')];
  const societeDe = (cartes) => { const s = new Set(cartes.map((c) => c.house ?? 'PSA')); return s.size === 1 ? [...s][0] : ''; };

  // --- L'envoi -------------------------------------------------------------------

  let choisie = 'PSA'; // la dernière société choisie
  try { choisie = localStorage.getItem('simulateur-gradeur') ?? choisie; } catch { /* navigation privée */ }
  const LEGENDES = { PCA: '10+ : le Black Label, quatre fois 10.', CCC: 'Doré : le Gold Label, trois 10 et un 9,5. Noir : le Black Label, quatre fois 10.', 'Collect Aura': 'Bleu : le 10 Perfect, quatre fois 10.' };
  /** À qui l'envoyer, puis les chances de chaque note, en colonnes, et ce que la carte vaudrait. `d` : la fiche de la carte ; `valeur` : ce qu'elle vaut aujourd'hui ; `envoyer(société)`. */
  function volet(d, valeur, envoyer) {
    const detail = h('div', {});
    const boutons = d.houses.map((x) => h('button', { type: 'button', onclick: () => { choisie = x.house; try { localStorage.setItem('simulateur-gradeur', choisie); } catch { /* navigation privée */ } montrer(); } }, h('b', {}, x.house), h('span', { class: 'nombre' }, dollars(x.fee), x.off && [' ', h('b', { class: 's-remise' }, `−${x.off}\u00a0%`)])));
    function montrer() {
      const { house, fee, odds, was, until } = d.houses.find((x) => x.house === choisie) ?? d.houses[0];
      boutons.forEach((b, i) => b.setAttribute('aria-pressed', String(d.houses[i].house === house)));
      const haut = Math.max(...odds.map((o) => o.p));
      const dix = odds.reduce((n, o) => n + (estDix(o.grade) ? o.p : 0), 0);
      detail.replaceChildren(h('p', { class: 's-legende s-vu' }, dix ? 'Ses chances, vu son état.' : 'Ses chances, vu son état. Avec ces défauts, le 10 n’est plus possible.'), h('ul', { class: 's-notes', 'data-house': house, style: `--n:${odds.length}` }, odds.map((o) => { const { note, label } = lireNote(o.grade); return h('li', { 'data-eclat': eclatDe(o.grade), 'aria-label': `${nomNote(o.grade)} : ${pourcent(o.p)}, ${dollars(o.value)}` },
        h('span', { class: 's-part nombre' }, o.p ? pourcent(o.p) : '0\u00a0%'), h('span', { class: 's-colonne' }, h('i', { style: `height:${Math.max(3, o.p / haut * 100)}%` })),
        h('b', { class: 's-plaque nombre', 'data-label': label }, note.replace('.', ',')), h('span', { class: `nombre ${o.value >= valeur ? 's-plus' : 's-moins'}` }, prixCourt(o.value))); })),
      LEGENDES[house] ? h('p', { class: 's-legende' }, LEGENDES[house]) : '',
      h('div', { class: 's-envoi' }, bouton(`Envoyer chez ${house}, ${dollars(fee)}`, false, () => (until < Date.now() ? annoncer('Cette promo vient de finir. Rouvre la carte pour voir le tarif d’aujourd’hui.') : envoyer(house))), h('span', { class: 's-serie' }, was ? `Au lieu de ${dollars(was)}. Retour dans 15 minutes` : 'Retour dans 15 minutes')));
    }
    montrer();
    return h('section', { class: 's-gradation' }, h('h3', {}, 'La faire noter'), h('div', { class: 's-societes', role: 'group', 'aria-label': 'Société de gradation' }, boutons), detail);
  }

  /** La carte glisse dans son carton, et le carton s'en va. */
  async function partir(scene, carte, due, societe, fermer) {
    const colis = h('span', { class: 's-carton' }, carton(0, societe).filter((x) => !x.classList.contains('s-colis')), etiquette(societe, 'À noter'));
    const objet = h('span', { class: 's-paquet-psa' }, h('span', { class: 's-dedans-psa' }, carte), colis);
    const reste = h('strong', { class: 'nombre s-chrono' }, chrono(due - Date.now()));
    const ok = h('button', { type: 'button', class: 'bouton fort', onclick: fermer }, 'D’accord');
    const texte = h('div', { class: 's-dit', role: 'status' }, h('h2', {}, `Partie chez ${societe}`), h('p', { class: 's-phrase' }, 'Sa note t’attend dans ', reste), h('p', { class: 's-serie' }, 'Tu peux fermer ColleMon en attendant.'), ok);
    const place = h('div', { class: 's-support' }, objet);
    scene.replaceChildren(h('div', { class: 's-retour' }, place, texte));
    scene.scrollTop = 0;
    const tic = setInterval(() => { if (!reste.isConnected) clearInterval(tic); else reste.textContent = chrono(due - Date.now()); }, 1000);
    if (!calme()) {
      texte.style.visibility = 'hidden';
      await animer(colis, [{ transform: 'translateY(118%) rotate(4deg)' }, { transform: 'none' }], { duration: 560, delay: 160 });
      await animer(objet, [{ transform: 'none' }, { transform: 'scale(.93) rotate(-1.5deg)', offset: .4 }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
      texte.style.visibility = '';
      animer(texte, [{ opacity: 0, transform: 'translateY(.8rem)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 260 });
      await animer(objet, [{ transform: 'none' }, { transform: 'translateY(5%) scale(.97)', offset: .28 }, { transform: 'translate(22%, -135%) rotate(9deg) scale(.7)', opacity: 0 }], { duration: 720, easing: 'cubic-bezier(.5,0,.6,1)' });
    }
    objet.remove();
    place.append(h('span', { class: 's-parti', 'aria-hidden': 'true' }, h('span', { class: 's-carton s-petit' }, carton(0, societe)[0], etiquette(societe))));
    place.classList.add('s-vide');
    animer(place, [{ transform: 'translateY(1rem) scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 350 });
    ok.focus({ preventScroll: true });
  }

  // --- L'attente -----------------------------------------------------------------

  /** En haut de « Mes cartes » : ce qui est revenu, puis ce qui est encore chez les gradeurs. Une carte reprend ses couleurs à mesure que son retour approche. */
  function bandeau({ ready, waiting, duration }, relire) {
    if (!ready.length && !waiting.length) return null;
    const attentes = waiting.map((c) => { const temps = h('strong', { class: 'nombre' }); return { c, temps, el: h('li', { title: `${c.name}, chez ${c.house ?? 'PSA'}` }, h('span', { class: 's-attendue' }, image(c, 'low'), h('span', { class: 's-couleurs' }, image(c, 'low'))), temps, !societeDe(waiting) && h('span', { class: 's-serie' }, c.house)) }; });
    const el = h('section', { class: 's-chez-psa' },
      ready.length > 0 && h('div', { class: 's-revenues' }, h('a', { class: 's-carton s-petit', href: lien('retours'), tabindex: -1, 'aria-hidden': 'true' }, carton(0, '')[0], etiquette(societeDe(ready)), ready.length > 1 && h('span', { class: 's-fois nombre' }, String(ready.length))),
        h('div', {}, h('h2', {}, ready.length > 1 ? `${ready.length} cartes sont revenues` : 'Une carte est revenue'), h('a', { class: 'bouton fort', href: lien('retours') }, ready.length > 1 ? 'Découvrir leurs notes' : 'Découvrir sa note'))),
      waiting.length > 0 && h('div', { class: 's-encours' }, h('h2', {}, societeDe(waiting) ? `Chez ${societeDe(waiting)}` : 'Chez les gradeurs'), h('ul', {}, attentes.map((a) => a.el))));
    const compter = () => { for (const { c, temps, el: li } of attentes) { const reste = c.due - Date.now(); temps.textContent = chrono(Math.min(reste, duration)); li.style.setProperty('--fait', Math.max(0, Math.min(1, 1 - reste / duration)).toFixed(3)); } };
    compter();
    const tic = setInterval(() => {
      if (!el.isConnected) { clearInterval(tic); return; }
      if (waiting.some((c) => c.due <= Date.now())) { clearInterval(tic); relire(); } else compter();
    }, 1000);
    return el;
  }

  // --- Les retours ---------------------------------------------------------------

  /** Des éclats de lumière partent de derrière le boîtier, puis retombent. */
  function feter(zone, pile, note) {
    const fete = FETES[eclatDe(note)];
    if (!fete || calme()) return;
    const toile = h('canvas', { class: 's-feux', 'aria-hidden': 'true' });
    zone.append(toile);
    const [l, H] = [innerWidth, innerHeight];
    const dpr = Math.min(2, devicePixelRatio || 1);
    toile.width = l * dpr; toile.height = H * dpr;
    const ctx = toile.getContext('2d');
    const r = pile.getBoundingClientRect();
    const [x0, y0] = [r.left + r.width / 2, r.top + r.height / 2];
    const elan = Math.min(l, 900) * 1.15 * fete.force + 260;
    const grains = Array.from({ length: fete.n }, (_, i) => {
      const a = Math.random() * Math.PI * 2;
      const v = elan * (.35 + Math.random() * .65);
      return { x: x0 + Math.cos(a) * r.width * .3, y: y0 + Math.sin(a) * r.height * .3, vx: Math.cos(a) * v, vy: Math.sin(a) * v - elan * .35, t: 5 + Math.random() * 7, tour: Math.random() * 6, vt: (Math.random() - .5) * 14, c: fete.couleurs[i % fete.couleurs.length], etoile: i % 3 === 0, vie: 1.5 + Math.random() * .9 };
    });
    let debut = 0;
    let avant = 0;
    const pas = (t) => {
      debut ||= t; avant ||= t;
      const [age, dt] = [(t - debut) / 1000, Math.min(.04, (t - avant) / 1000)];
      avant = t;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, l, H);
      for (const g of grains) {
        const reste = 1 - age / g.vie;
        if (reste <= 0) continue;
        const frein = .97 ** (dt * 60);
        g.vx *= frein; g.vy = g.vy * frein + 780 * dt;
        g.x += g.vx * dt; g.y += g.vy * dt; g.tour += g.vt * dt;
        ctx.save();
        ctx.translate(g.x, g.y); ctx.rotate(g.tour);
        ctx.globalAlpha = Math.min(1, reste * 2.2); ctx.fillStyle = g.c;
        if (g.etoile) { ctx.beginPath(); for (let i = 0; i < 8; i++) { const q = (i % 2 ? .28 : 1) * g.t; ctx.lineTo(Math.cos(i * Math.PI / 4) * q, Math.sin(i * Math.PI / 4) * q); } ctx.fill(); } else ctx.fillRect(-g.t / 2, -g.t / 4 * Math.abs(Math.cos(g.tour * 1.7)), g.t, g.t / 2 * Math.abs(Math.cos(g.tour * 1.7)) + .6);
        ctx.restore();
      }
      if (age < 2.4 && toile.isConnected) requestAnimationFrame(pas); else toile.remove();
    };
    requestAnimationFrame(pas);
  }

  /** Le boîtier réagit à sa note : un 10 bondit dans un éclat d'or, une mauvaise note vacille. */
  function reagir(corps, note) {
    const eclat = Math.min(3, eclatDe(note));
    if (eclat) animer(corps.querySelector('.s-lueur'), [{ transform: 'translateX(-130%) skewX(-18deg)', opacity: 1 }, { transform: 'translateX(230%) skewX(-18deg)', opacity: 1 }], { duration: eclat === 3 ? 900 : 1100, delay: 120, easing: 'ease-in-out', iterations: eclat === 3 ? 2 : 1, fill: 'backwards' });
    const gestes = {
      3: [[{ transform: 'none' }, { transform: 'scale(.94)', offset: .12 }, { transform: 'translateY(-4%) scale(1.09) rotateY(14deg)', offset: .38 }, { transform: 'translateY(-2%) scale(1.06) rotateY(-10deg)', offset: .64 }, { transform: 'none' }], 1150],
      2: [[{ transform: 'none' }, { transform: 'translateY(-2.5%) scale(1.045) rotateY(8deg)', offset: .4 }, { transform: 'none' }], 760],
      1: [[{ transform: 'none' }, { transform: 'translateY(-1.5%) scale(1.02)', offset: .4 }, { transform: 'none' }], 520],
      0: lireNote(note).valeur >= 7 ? [[{ transform: 'none' }, { transform: 'translateY(1%)', offset: .5 }, { transform: 'none' }], 420]
        : [[{ transform: 'none' }, { transform: 'rotate(-2.6deg) translateX(-1.5%)', offset: .16 }, { transform: 'rotate(2.2deg) translateX(1.4%)', offset: .34 }, { transform: 'rotate(-1.4deg)', offset: .52 }, { transform: 'translateY(2.5%) rotate(.8deg)', offset: .74 }, { transform: 'none' }], 820],
    }[eclat];
    animer(corps, gestes[0], { duration: gestes[1], easing: 'ease-in-out', fill: 'none' });
  }

  /** Un prix qui monte ou descend jusqu'à sa nouvelle valeur. */
  function rouler(el, de, a) {
    if (calme()) { el.textContent = dollars(a); return; }
    const debut = performance.now();
    const pas = (t) => {
      const k = Math.max(0, Math.min(1, (t - debut) / 900));
      el.textContent = dollars(k === 1 ? a : de + (a - de) * (1 - (1 - k) ** 3));
      if (k < 1 && el.isConnected) requestAnimationFrame(pas);
    };
    pas(debut);
  }

  /** Les cartes revenues, sous leur carton. `liste` : dans l'ordre des retours ; `fiche` : ouvre la fenêtre d'une de mes cartes. */
  function deballer(liste, fiche) {
    const zone = h('div', { class: 's-retours' });
    const pile = h('div', { class: 's-tour' });
    const scene = h('div', { class: 's-quai' }, h('span', { class: 's-halo' }), pile);
    const verdict = h('div', { class: 's-dit', role: 'status' });
    const suite = h('div', { class: 's-boutons' });
    const avance = h('p', { class: 's-avance' });
    const atteints = [];
    let rang = -1;
    let dessus;
    let dessous;
    let fini = false;

    /** Range la carte avec les miennes : ce n'est fait qu'au moment où on la découvre. */
    const ranger = async (cartes) => {
      const { account, reached } = await api('POST', '/api/simulateur/gradation/retour', { ids: cartes.map((c) => c.grading) });
      atteints.push(...reached);
      noter(account);
    };

    function objet(contenu, classe, nom) {
      const el = h('button', { type: 'button', class: `s-glisse ${classe}`, 'aria-label': nom }, contenu);
      let prise = null;
      let bouge = false;
      el.addEventListener('pointerdown', (e) => { if (e.button || prise || el !== dessus) return; prise = { id: e.pointerId, y: e.clientY, dy: 0, v: 0, t: e.timeStamp }; bouge = false; el.setPointerCapture(e.pointerId); });
      el.addEventListener('pointermove', (e) => {
        if (prise?.id !== e.pointerId) return;
        const [dy, dt] = [e.clientY - prise.y, e.timeStamp - prise.t];
        if (dt > 0) prise.v = prise.v * .4 + (dy - prise.dy) / dt * .6;
        Object.assign(prise, { dy, t: e.timeStamp });
        if (!bouge && Math.abs(dy) > 6) { bouge = true; el.classList.add('s-tenue'); }
        if (!bouge) return;
        el.style.translate = `0 ${dy}px`;
        pile.style.setProperty('--leve', Math.min(1, Math.abs(dy) / (el.offsetHeight * .5)));
      });
      const lacher = (e) => {
        if (prise?.id !== e.pointerId) return;
        const { dy, v, t } = prise;
        prise = null;
        if (!bouge) return; // un simple appui : le clic s'en charge
        el.classList.remove('s-tenue');
        const vers = e.type === 'pointerup' && versDehors(dy, e.timeStamp - t > 80 ? 0 : v, el.offsetHeight); // tenu immobile, il n'a plus d'élan
        if (vers) { avancer(vers, dy); return; }
        el.style.removeProperty('translate');
        pile.style.removeProperty('--leve');
      };
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, lacher);
      el.addEventListener('click', (e) => { if (el === dessus && (!bouge || !e.detail)) avancer(); }); // pas après un glissé ; au clavier, toujours
      el.addEventListener('keydown', (e) => { const vers = { ArrowUp: 'haut', ArrowDown: 'bas' }[e.key]; if (vers && el === dessus) { e.preventDefault(); avancer(vers); } });
      return el;
    }
    const boitier = (c) => c && objet(h('span', { class: 's-tenu' }, enBoitier(c, 'zoom'), h('span', { class: 's-verre' }, h('span', { class: 's-lueur' }))), 's-boitier-psa', `${c.name}, ${nomNote(c.grade)}`);

    /** Ce qui est dessus s'en va ; ce qui était dessous se découvre. D'un simple appui, il part lentement : la note arrive en dernier. */
    function avancer(vers = 'haut', dy = null) {
      if (fini) return;
      const partie = dessus;
      const c = liste[++rang];
      dessus = dessous;
      dessous = null;
      partie.disabled = true;
      partie.classList.add('s-partie-psa');
      const [de, loin] = [dy ?? 0, vers === 'haut' ? -1 : 1];
      partie.style.removeProperty('translate');
      const duree = dy === null ? 620 : 340;
      animer(partie, [{ transform: `translateY(${de}px)`, opacity: 1 }, { opacity: 1, offset: .7 }, { transform: `translateY(calc(${loin * 128}% + ${de}px)) rotate(${loin * 3}deg)`, opacity: 0 }], { duration: duree, easing: dy === null ? 'cubic-bezier(.55,0,.45,1)' : 'ease-out' }).then(() => partie.remove());
      pile.style.setProperty('--leve', 1);
      if (!c) { fini = true; setTimeout(terminer, calme() ? 0 : duree * .8); return; }
      dessous = boitier(liste[rang + 1]);
      if (dessous) { dessous.tabIndex = -1; pile.prepend(dessous); }
      dessus.tabIndex = 0;
      dessus.focus({ preventScroll: true });
      const moi = rang;
      scene.dataset.eclat = 0;
      verdict.replaceChildren();
      suite.replaceChildren();
      const rangee = ranger([c]);
      rangee.catch((e) => annoncer(e.message));
      setTimeout(() => { if (moi === rang && zone.isConnected) reveler(c, rangee); }, calme() ? 0 : duree * .72);
    }

    function reveler(c, rangee) {
      pile.style.removeProperty('--leve');
      const eclat = eclatDe(c.grade);
      scene.dataset.eclat = eclat;
      scene.classList.add('s-devoilee');
      reagir(dessus.querySelector('.s-tenu'), c.grade);
      feter(zone, pile, c.grade);
      const valeur = h('strong', { class: c.value >= c.before ? 's-plus' : 's-moins' });
      const gain = c.value - c.before - c.fee;
      const titre = h('h2', { class: 's-note-psa', 'data-eclat': eclat, 'data-label': lireNote(c.grade).label }, nomNote(c.grade));
      verdict.replaceChildren(titre, h('p', { class: 's-mention' }, mentionDe(c.grade)), h('p', { class: 's-phrase nombre' }, `Elle valait ${dollars(c.before)}, elle en vaut `, valeur),
        h('p', { class: 's-serie nombre' }, `Frais compris, tu ${gain >= 0 ? 'gagnes' : 'perds'} ${dollars(Math.abs(gain))}`));
      rouler(valeur, c.before, c.value);
      animer(titre, eclat >= 3 ? [{ transform: 'scale(2.4) rotate(-7deg)', opacity: 0 }, { transform: 'scale(.92)', opacity: 1, offset: .55 }, { transform: 'none' }] : [{ transform: 'translateY(.7rem)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: eclat >= 3 ? 520 : 320 });
      const dernier = rang + 1 >= liste.length;
      const suivant = h('button', { type: 'button', class: 'bouton fort', onclick: () => avancer() }, dernier ? 'Terminer' : 'La suivante');
      suite.replaceChildren(suivant, bouton('Voir l’examen', false, () => examiner({ ...c, copie: c.copy })), bouton('La vendre', false, async () => {
        await rangee;
        const v = await vendre({ cards: [[c.id, c.kind, c.grade, 1]] });
        c.vendue = true;
        annoncer(`${c.name} ${nomNote(c.grade)} : +${dollars(v.gained)}.`);
        avancer();
      }));
      compter();
    }

    function compter() {
      const reste = liste.length - rang - 1;
      avance.replaceChildren(...(liste.length > 1 ? [h('span', { class: 'petit discret nombre' }, rang < 0 ? '' : `${rang + 1} sur ${liste.length}`), reste > 1 ? h('button', { type: 'button', class: 'lien petit', onclick: tout }, 'Tout découvrir d’un coup') : ''] : []));
    }
    async function tout() {
      if (fini) return;
      fini = true;
      try { await ranger(liste.slice(rang + 1)); } catch (e) { annoncer(e.message); fini = false; return; }
      terminer();
    }

    /** Le bilan. Une seule carte et rien de gagné : on retourne à ses cartes. */
    function terminer() {
      if (!zone.isConnected) return;
      if (liste.length === 1 && !atteints.length) { location.hash = lien('cartes'); return; }
      const somme = (f) => liste.reduce((n, c) => n + Math.round(f(c) * 100), 0) / 100;
      const [avant, apres, frais] = [somme((c) => c.before), somme((c) => c.value), somme((c) => c.fee)];
      const gain = apres - avant - frais;
      const cartes = [...liste].sort((a, b) => rangNote(b.grade) - rangNote(a.grade) || b.value - a.value);
      const case_ = (c) => {
        const li = possedee({ ...c, qty: 1 }, () => { if (!c.vendue) fiche(c, () => { c.vendue = true; li.replaceWith(case_(c)); }); });
        if (c.vendue) { li.classList.add('s-sortie'); li.querySelector('.s-prix').textContent = 'Vendue'; li.querySelector('button').disabled = true; }
        return li;
      };
      const retour = h('a', { class: 'bouton fort', href: lien('cartes') }, 'Voir mes cartes');
      zone.classList.add('s-tirages');
      zone.replaceChildren(...[h('h1', { class: 's-valeur nombre' }, dollars(apres), h('span', { class: `s-ecart ${gain < 0 ? 's-moins' : 's-plus'}` }, `${gain < 0 ? '−' : '+'}${dollars(Math.abs(gain))}`)),
        h('p', { class: 's-phrase nombre' }, `${pluriel(liste.length, 'carte')} notée${liste.length > 1 ? 's' : ''}, qui valai${liste.length > 1 ? 'ent' : 't'} ${dollars(avant)} avant. Frais de gradation : ${dollars(frais)}.`),
        franchis(atteints), h('ul', { class: 's-grille' }, cartes.map(case_)), retour].filter(Boolean));
      scrollTo(0, 0);
      retour.focus({ preventScroll: true });
    }

    dessus = objet(carton(liste.length, societeDe(liste)), 's-carton', 'Ouvrir le carton');
    dessous = boitier(liste[0]);
    dessous.tabIndex = -1;
    pile.append(dessous, dessus);
    verdict.append(h('h2', {}, liste.length > 1 ? `${liste.length} cartes sont revenues` : 'Ta carte est revenue'), h('p', { class: 's-phrase' }, 'Fais glisser le carton vers le haut ou vers le bas.'));
    if (liste.length === 1) suite.append(bouton('Suivre l’examen d’abord', false, async () => { if (await examiner({ ...liste[0], copie: liste[0].copy }, { secret: true }) && rang < 0) avancer(); }));
    compter();
    zone.append(scene, verdict, suite, avance);
    if (!calme()) {
      animer(pile, [{ transform: 'translateY(-30%) rotate(-5deg)', opacity: 0 }, { transform: 'translateY(2%) rotate(1deg)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 620 });
      dessus.classList.add('s-invite');
    }
    return zone;
  }

  return { volet, partir, bandeau, deballer, examiner };
}
