// Une carte qu'on tient : elle tourne sous le doigt, se retourne, montre sa matière (matiere.js) et ses défauts (notes.js). Dans son boîtier si elle est notée.
import { poserMatiere } from './matiere.js';
import { calque } from './examen.js';
import { aLOeil, endroit, examenDe, lireNote, NOMS } from './notes.js';

const borner = (n, a, b) => Math.max(a, Math.min(b, n));
/** La face où elle se pose quand on la lâche à cet angle, avec cet élan (degrés par milliseconde) : un petit geste la ramène, un bon coup la retourne. */
export const faceVisee = (angle, elan = 0) => Math.round((angle + borner(elan, -2, 2) * 190) / 180) * 180;
/** L'état d'une carte, notée ou pas, ou rien si on ne le connaît pas. `c.state` et `c.graine` viennent de serveur/jeu.js. */
export const etatDe = (c) => (c.state ? examenDe({ id: c.id, kind: c.kind, ...c.state }) : c.grade ? examenDe({ ...c, copie: c.copy ?? Math.max(0, (c.qty ?? 1) - 1) }) : null);

export function creerTenue({ h, image, adresse, enBoitier, calme, reliefs = () => true }) {
  /**
   * `c` : la carte, avec son état s'il est connu. `souffle` : elle bouge un peu d'elle-même en arrivant, pour montrer ses reflets ; `taille` : celle de l'image ; `touche` : ce que fait un appui (sinon, il la retourne).
   * Rend { el, retourner(face), fermer() }.
   */
  return function tenir(c, { souffle = true, taille = 'high', touche, change = () => {} } = {}) {
    const etat = etatDe(c);
    const defauts = (face) => etat && calque(etat.defauts.filter((d) => d.face === face));
    const dos = (...plus) => h('span', { class: 's-dos' }, ...plus);
    let [devant, derriere, boite, forme] = [null, null, null, ''];
    if (c.grade) {
      const avant = enBoitier(c, taille);
      boite = avant.querySelector('.logement .visuel');
      boite.append(defauts('recto') ?? '');
      const coque = avant.querySelector('.boitier');
      const arriere = coque.cloneNode(true);
      forme = coque.style.getPropertyValue('--forme');
      arriere.querySelector('.logement').replaceChildren(h('span', { class: 's-logee' }, dos(defauts('verso'))));
      arriere.append(h('span', { class: 's-etiquette-dos' }, lireNote(c.grade).societe));
      devant = h('span', { class: 's-recto' }, avant);
      derriere = h('span', { class: 's-verso' }, h('span', { class: 'visuel en-boitier' }, arriere));
    } else {
      boite = image(c, taille);
      boite.append(defauts('recto') ?? '');
      devant = h('span', { class: 's-recto' }, boite);
      const revers = dos(); // imprimé à part : il a son propre décalage, plutôt à l'inverse de la face
      if (etat) revers.style.translate = `${((50 - etat.centre[0]) * .07).toFixed(2)}% ${((etat.centre[1] - 50) * .045).toFixed(2)}%`;
      derriere = h('span', { class: 's-verso' }, revers, defauts('verso') ?? '');
    }
    const corps = h('span', { class: 's-volume' }, h('span', { class: 's-chant' }), devant, derriere);
    const ombre = h('span', { class: 's-sous-elle' });
    const el = h('button', { type: 'button', class: `s-tenue-3d${c.grade ? ' s-en-coque' : ''}`, 'aria-label': `${c.name}, de face. Retourner la carte` }, ombre, corps);
    if (forme) el.style.setProperty('--forme', forme);
    const fixe = boite.querySelector('img');
    fixe?.setAttribute('draggable', 'false');
    if (fixe) fixe.loading = 'eager';
    const decale = etat && !c.grade ? [(etat.centre[0] - 50) / 50 * .042, (etat.centre[1] - 50) / 50 * .031] : [0, 0];
    const matiere = c.image && reliefs() ? poserMatiere(boite, c, { kind: c.kind ?? '', url: adresse(c.image, taille), decale }) : null;

    let [rx, ry, vx, vy] = [0, 0, 0, 0]; // en degrés ; ry n'a pas de limite : elle peut faire plusieurs tours
    let face = 0; // 0, 180, 360… la face où elle se pose
    let [sx, sy] = [0, 0]; // ce que la souris lui fait pencher
    let prise = null;
    let bouge = false;
    let [boucle, avant, visible, eveil] = [0, 0, false, 0];
    const verso = () => Math.abs(Math.round(face / 180)) % 2 === 1;
    function poser() {
      corps.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      const a = ry * Math.PI / 180;
      ombre.style.transform = `scaleX(${(.35 + .65 * Math.abs(Math.cos(a))).toFixed(3)})`;
      const cote = ((ry % 180) + 270) % 180 - 90; // de -90 à 90, pour la face qu'on voit
      el.style.setProperty('--jour', borner((Math.abs(cote) + Math.abs(rx)) / 15, 0, 1).toFixed(2)); // une rayure ne se voit qu'en penchant la carte
      for (const [k, v] of [['--lx', 50 + cote * 2], ['--ly', 50 - rx * 2.4]]) el.style.setProperty(k, `${borner(v, 0, 100).toFixed(1)}%`); // le jour vient d'en haut à gauche
      const deDos = Math.cos(a) < 0; // Safari montre parfois les deux faces à la fois : on n'en garde qu'une
      devant.style.visibility = deDos ? 'hidden' : ''; derriere.style.visibility = deDos ? '' : 'hidden';
      if (!deDos) matiere?.pencher(Math.sin(a) * 1.15, Math.sin(rx * Math.PI / 180) * 1.3);
    }
    const pas = (t) => {
      const dt = Math.min(.03, (t - avant) / 1000);
      avant = t;
      if (prise && bouge) { [vx, vy] = [0, 0]; } else {
        const k = souffle && !calme() && !prise ? borner((6200 - t + eveil) / 2600, 0, 1) : 0;
        const [bx, by] = [sx + k * 5 * Math.sin((t - eveil) / 760), face + sy + k * 17 * Math.sin((t - eveil) / 620)];
        if (calme()) [rx, ry] = [bx, by]; else for (let i = 0; i < 2; i++) {
          vx += ((bx - rx) * 90 - vx * 13) * dt / 2; rx += vx * dt / 2;
          vy += ((by - ry) * 62 - vy * 11.5) * dt / 2; ry += vy * dt / 2;
        }
        if (!k && Math.abs(vx) + Math.abs(vy) < .06 && Math.abs(bx - rx) + Math.abs(by - ry) < .03) { [rx, ry] = [bx, by]; poser(); boucle = 0; return; }
      }
      poser();
      boucle = visible ? requestAnimationFrame(pas) : 0;
    };
    const reveiller = () => { if (!boucle && visible) { avant = performance.now(); boucle = requestAnimationFrame(pas); } };
    const oeil = new IntersectionObserver((l) => { visible = l.at(-1).isIntersecting; if (visible) { eveil ||= performance.now(); reveiller(); } });
    oeil.observe(el);

    /** La pose sur une face ; sans rien, sur l'autre. */
    function retourner(vers) {
      if (vers !== undefined && (vers === 'verso') === verso()) return;
      viserFace(face + 180);
    }
    function viserFace(f) {
      const etait = verso();
      face = f; eveil = -1e6;
      if (verso() !== etait) { el.setAttribute('aria-label', `${c.name}, de ${verso() ? 'dos' : 'face'}. Retourner la carte`); change(verso() ? 'verso' : 'recto'); }
      reveiller();
    }

    el.addEventListener('pointerdown', (e) => {
      if (e.button || prise) return;
      bouge = false;
      prise = { id: e.pointerId, x: e.clientX, y: e.clientY, rx, ry, dernier: e.clientX, t: e.timeStamp, v: 0, large: el.offsetWidth };
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!prise) {
        if (e.pointerType === 'mouse' && !calme()) { const r = el.getBoundingClientRect(); eveil = -1e6; [sx, sy] = [(.5 - (e.clientY - r.top) / r.height) * 20, ((e.clientX - r.left) / r.width - .5) * 30]; reveiller(); }
        return;
      }
      if (e.pointerId !== prise.id) return;
      const [dx, dy] = [e.clientX - prise.x, e.clientY - prise.y];
      if (!bouge) { if (Math.hypot(dx, dy) < 6) return; if (e.pointerType !== 'mouse' && Math.abs(dy) > Math.abs(dx) * 1.3) { prise = null; return; } bouge = true; el.classList.add('s-prise'); reveiller(); }
      const dt = e.timeStamp - prise.t;
      const tour = 165 / prise.large;
      if (dt > 0) prise.v = prise.v * .45 + (e.clientX - prise.dernier) * tour / dt * .55;
      Object.assign(prise, { dernier: e.clientX, t: e.timeStamp });
      ry = prise.ry + dx * tour;
      rx = 24 * Math.tanh((prise.rx - dy * .16) / 24);
    });
    const lacher = (e) => {
      if (prise?.id !== e.pointerId) return;
      const { v, t } = prise;
      prise = null;
      el.classList.remove('s-prise');
      if (!bouge) return;
      const elan = e.timeStamp - t > 90 ? 0 : v;
      vy = elan * 1000 * .6; [sx, sy] = [0, 0];
      viserFace(faceVisee(ry, elan));
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, lacher);
    el.addEventListener('pointerleave', () => { if (!prise) { [sx, sy] = [0, 0]; reveiller(); } });
    el.addEventListener('touchmove', (e) => { if (bouge && e.cancelable) e.preventDefault(); }, { passive: false });
    el.addEventListener('dragstart', (e) => e.preventDefault());
    el.addEventListener('click', (e) => { if (bouge && e.detail) return; if (touche) touche(); else retourner(); });
    poser();
    return { el, etat, retourner, fermer() { oeil.disconnect(); cancelAnimationFrame(boucle); visible = false; matiere?.fermer(); } };
  };
}

/** L'état d'une carte, en mots : chaque ligne montre la face où se trouve le défaut. `tenue` : la carte tenue, à retourner. */
export function lireEtat({ h, pluriel }, c, tenue) {
  if (!tenue.etat) return null;
  const { defauts, decentree } = aLOeil(tenue.etat);
  const ligne = (texte, ou, face) => h('li', {}, h('button', { type: 'button', onclick: () => tenue.retourner(face) }, h('b', {}, texte), h('span', {}, ou)));
  const lignes = [
    decentree && ligne('Décentrée', decentree, 'recto'),
    ...defauts.map((d) => ligne(NOMS[d.type], `${d.face === 'verso' ? 'au dos, ' : 'devant, '}${endroit(d)}`, d.face)),
  ].filter(Boolean);
  return h('section', { class: 's-etat' }, h('h3', {}, 'Son état'),
    h('p', {}, lignes.length ? `${pluriel(lignes.length, 'défaut')} à l’œil nu${c.qty > 1 && !c.grade ? ', pour celle du dessus' : ''}.` : `Rien à l’œil nu${c.qty > 1 && !c.grade ? ', pour celle du dessus' : ''}.`, !c.grade && ' La loupe du gradeur peut trouver d’autres petits défauts.'),
    lignes.length > 0 && h('ul', {}, lignes));
}
