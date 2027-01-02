// Ce qui donne du relief au simulateur : le présentoir qui traverse les époques, les objets qui s'inclinent sous la souris, les éclats d'une belle carte, les comptes qui défilent.
// Rien ne tourne tout seul : tout répond à un geste ou à une arrivée, puis s'arrête. Avec « animations réduites », tout est posé d'emblée.

/** Où se place un booster du présentoir à `d` rangs du milieu (à virgule pendant qu'on tourne) : de côté, en retrait, et tourné vers le milieu. Distances en largeurs de booster, angle en degrés. */
export function place(d) {
  const loin = Math.abs(d);
  const pres = Math.min(1, loin);
  const cote = Math.sign(d);
  return { x: cote * (pres * 1.05 + Math.max(0, loin - 1) * .62), z: -(pres * .9 + Math.max(0, loin - 1) * .42), angle: -cote * pres * 46, opacite: Math.max(0, Math.min(1, 4.4 - loin)) };
}
/** L'écart le plus court entre deux rangs, sur une boucle de `n` boosters. */
export const ecart = (de, a, n) => { const d = ((a - de) % n + n) % n; return d > n / 2 ? d - n : d; };

export function creerBoutique({ h, animer, calme }) {
  let arrive = false; // le présentoir ne fait son entrée qu'une fois
  let garde = 0; // le rang laissé devant : on le retrouve en revenant

  /**
   * Des boosters en arc de cercle, à faire tourner du doigt, à la souris, aux flèches ou au clavier.
   * `articles` : [{ href, nom, objet, legende }] ; `montrer(article)` : celui du milieu vient de changer.
   */
  function presentoir(articles, montrer = () => {}) {
    const n = articles.length;
    let pos = arrive || calme() ? garde : -2.6;
    let but = garde;
    let vu = false; // il tourne déjà un peu avant d'être posé dans la page
    let [boucle, avant, devant, geste, glisse, attend] = [0, 0, null, null, false, 0];
    arrive = true;
    const nom = h('strong', { class: 's-nom-presente' });
    const details = h('span', { class: 's-presente nombre' });
    const ouvrir = h('a', { class: 'bouton fort', href: articles[0].href }, 'Ouvrir');
    const legende = h('div', { class: 's-cartel' }, h('p', { 'aria-live': 'polite' }, nom, details), ouvrir);
    const objets = articles.map((a, i) => h('a', { class: 's-presente-objet', href: a.href, 'aria-label': a.nom, draggable: 'false', onclick: (e) => {
      if (glisse && e.detail) e.preventDefault(); else if (i !== devant) { e.preventDefault(); aller(ecart(but, i, n)); }
    } }, h('span', {}, a.objet)));
    const fleche = (sens, signe, texte) => h('button', { type: 'button', class: 's-fleche', 'aria-label': texte, onclick: () => aller(sens) }, signe);
    const plateau = h('div', { class: 's-tournant' }, h('span', { class: 's-faisceau' }), h('span', { class: 's-sol' }), objets);
    const el = h('section', { class: 's-presentoir', 'aria-label': 'Un booster par époque' }, plateau, fleche(-1, '‹', 'Booster précédent'), fleche(1, '›', 'Booster suivant'), legende);

    function poser() {
      const milieu = ((Math.round(pos) % n) + n) % n;
      objets.forEach((o, i) => {
        const { x, z, angle, opacite } = place(ecart(pos, i, n));
        o.style.transform = `translate3d(calc(var(--l) * ${x.toFixed(4)}), 0, calc(var(--l) * ${z.toFixed(4)})) rotateY(${angle.toFixed(2)}deg)`;
        o.style.opacity = opacite.toFixed(3);
        o.style.zIndex = Math.round(100 + z * 20);
        o.style.visibility = opacite ? '' : 'hidden';
      });
      if (milieu === devant) return;
      const premiere = devant === null;
      devant = milieu;
      if (pos === but || !premiere) garde = milieu;
      objets.forEach((o, i) => { o.classList.toggle('s-devant', i === milieu); o.tabIndex = i === milieu ? 0 : -1; });
      const a = articles[milieu];
      nom.textContent = a.nom;
      details.replaceChildren(...[a.legende()].flat().filter(Boolean));
      ouvrir.href = a.href;
      ouvrir.setAttribute('aria-label', `Ouvrir ${a.nom}`);
      clearTimeout(attend);
      if (!premiere) attend = setTimeout(() => { if (el.isConnected) montrer(a); }, 160); // en tournant vite, la lumière ne clignote pas
    }
    const pas = (t) => {
      const dt = Math.min(.04, (t - avant) / 1000);
      avant = t;
      pos += (but - pos) * (calme() ? 1 : 1 - Math.exp(-dt * 7.5));
      if (Math.abs(but - pos) < .0015) pos = but;
      poser();
      if (el.isConnected) vu = true;
      boucle = pos === but || (vu && !el.isConnected) ? 0 : requestAnimationFrame(pas);
    };
    const bouger = () => { if (!boucle) { avant = performance.now(); boucle = requestAnimationFrame(pas); } };
    const aller = (de) => { but = Math.round(but) + de; bouger(); };

    plateau.addEventListener('pointerdown', (e) => { glisse = false; if (e.button || geste) return; geste = { id: e.pointerId, x: e.clientX, y: e.clientY, depart: pos, large: objets[0].offsetWidth * 1.05, v: 0, dernier: e.clientX, t: e.timeStamp }; });
    plateau.addEventListener('pointermove', (e) => {
      if (geste?.id !== e.pointerId) return;
      const dx = e.clientX - geste.x;
      if (!glisse) { if (Math.abs(dx) < 7) return; glisse = true; plateau.setPointerCapture(e.pointerId); el.classList.add('s-tourne'); }
      if (e.timeStamp > geste.t) geste.v = geste.v * .5 + (e.clientX - geste.dernier) / (e.timeStamp - geste.t) * .5;
      Object.assign(geste, { dernier: e.clientX, t: e.timeStamp });
      cancelAnimationFrame(boucle); boucle = 0;
      pos = but = geste.depart - dx / geste.large;
      poser();
    });
    const lacher = (e) => {
      if (geste?.id !== e.pointerId) return;
      const { v, large, t } = geste;
      geste = null;
      el.classList.remove('s-tourne');
      if (!glisse) return;
      but = Math.round(pos - (e.timeStamp - t > 90 ? 0 : v) * 170 / large); // l'élan en fait passer plusieurs
      bouger();
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) plateau.addEventListener(type, lacher);
    plateau.addEventListener('dragstart', (e) => e.preventDefault());
    el.addEventListener('keydown', (e) => { const sens = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (sens) { e.preventDefault(); aller(sens); } });
    for (const i of plateau.querySelectorAll('img')) i.loading = 'eager'; // ceux de derrière arrivent vite devant
    poser();
    if (pos !== but) bouger();
    return el;
  }

  /** Les produits et les cartes s'inclinent vers la souris, et un reflet la suit. Au doigt, rien : la page défile. */
  function incliner(racine) {
    let [cible, cadre] = [null, null];
    const poser = (x, y) => { cible.style.setProperty('--px', x.toFixed(3)); cible.style.setProperty('--py', y.toFixed(3)); };
    const quitter = () => { if (!cible) return; cible.style.removeProperty('--px'); cible.style.removeProperty('--py'); cible = null; };
    racine.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || calme()) return;
      const el = e.target.closest?.('.s-produit, .s-carte, .s-case, .s-presente-objet.s-devant');
      if (el !== cible) { quitter(); cible = el ?? null; cadre = el?.getBoundingClientRect(); } // mesuré une fois : penché, il ne ferait que trembler
      if (cible) poser(Math.max(-1, Math.min(1, (e.clientX - cadre.left) / cadre.width * 2 - 1)), Math.max(-1, Math.min(1, (e.clientY - cadre.top) / cadre.height * 2 - 1)));
    }, { passive: true });
    racine.addEventListener('pointerleave', quitter);
    return racine;
  }

  /** Une belle carte se dévoile : quelques éclats s'échappent de ses bords. */
  function eclats(scene, eclat) {
    const combien = { 2: 10, 3: 18, 4: 26 }[eclat];
    if (!combien || calme()) return;
    const { width, height } = scene.querySelector('.s-pile').getBoundingClientRect();
    for (let i = 0; i < combien; i++) {
      const angle = (i + Math.random() * .8) / combien * 2 * Math.PI;
      const [x, y] = [Math.cos(angle), Math.sin(angle)];
      const bord = Math.min(width / 2 / Math.abs(x || .01), height / 2 / Math.abs(y || .01)) * .94;
      const loin = bord + 50 + Math.random() * 110;
      const e = h('i', { class: 's-eclat', style: `--t:${(.5 + Math.random() * .7).toFixed(2)}rem` });
      const ou = (r, chute) => `translate(${(x * r).toFixed(1)}px, ${(y * r + chute).toFixed(1)}px)`;
      const tour = Math.round(Math.random() * 300 - 150);
      scene.append(e);
      animer(e, [{ transform: `${ou(bord, 0)} rotate(0deg) scale(.2)`, opacity: 0 }, { opacity: 1, offset: .15 }, { transform: `${ou(loin, 0)} rotate(${tour}deg) scale(1)`, opacity: 1, offset: .55 }, { transform: `${ou(loin + 14, 34)} rotate(${tour * 1.4}deg) scale(.3)`, opacity: 0 }], { duration: 800 + Math.random() * 500, delay: Math.random() * 90, easing: 'cubic-bezier(.15,.7,.3,1)' }).then(() => e.remove());
    }
  }

  /** Les cartes du résultat arrivent une à une, comme distribuées sur la table. */
  function distribuer(liste) {
    if (calme()) return;
    const cartes = [...liste.children].slice(0, 16);
    const centre = liste.getBoundingClientRect();
    const places = cartes.map((c) => c.getBoundingClientRect());
    cartes.forEach((c, i) => animer(c, [{ transform: `perspective(900px) translate(${(centre.left + centre.width / 2 - places[i].left - places[i].width / 2) * .55}px, -4rem) rotateY(-75deg) rotateZ(${i % 2 ? 7 : -7}deg)`, opacity: 0 }, { opacity: 1, offset: .45 }, { transform: 'perspective(900px)', opacity: 1 }], { duration: 560, delay: 80 + i * 55, fill: 'backwards' }));
  }

  /** Un montant qui défile jusqu'à sa valeur. Un nouveau départ arrête le précédent. */
  const comptes = new WeakMap();
  function compter(el, de, a, ecrire, duree = 650) {
    const moi = {};
    comptes.set(el, moi);
    if (calme() || Math.abs(a - de) < .005) { el.textContent = ecrire(a); return; }
    const debut = performance.now();
    const pas = (t) => {
      if (comptes.get(el) !== moi) return;
      const k = Math.max(0, Math.min(1, (t - debut) / duree));
      el.textContent = ecrire(k < 1 ? de + (a - de) * (1 - (1 - k) ** 3) : a);
      if (k < 1) { if (el.isConnected) requestAnimationFrame(pas); else el.textContent = ecrire(a); }
    };
    el.textContent = ecrire(de);
    requestAnimationFrame(pas);
  }

  return { presentoir, incliner, eclats, distribuer, compter };
}

/** Passe d'une page du simulateur à l'autre : l'objet choisi quitte son étagère pour la table, et y retourne. `poser()` change la page ; `avant` et `apres` : les deux adresses. */
export async function passer(poser, avant, apres) {
  if (document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) { poser(); return; }
  if (!document.startViewTransition || /^Apple/.test(navigator.vendor)) { // le moteur de Safari se ferme quand la page quittée tient entière à l'écran : un simple fondu à la place
    poser();
    document.querySelector('.simu')?.animate([{ opacity: 0 }, {}], { duration: 260, easing: 'ease-out' });
    return;
  }
  const visible = (el) => { const r = el?.getBoundingClientRect(); return r?.width && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth ? el : null; };
  const surEtagere = (lien) => visible(document.querySelector(`.s-presente-objet.s-devant[href="${CSS.escape(lien)}"] > span > *`)) ?? visible(document.querySelector(`.s-produit[href="${CSS.escape(lien)}"] .s-objet > *`));
  const surTable = () => visible(document.querySelector('.s-gauche :is(.s-paquet, .s-boite)'));
  const nommer = (el) => { if (el) el.style.viewTransitionName = 'simu-objet'; return el; };
  const part = surEtagere(apres) ?? surTable();
  nommer(part);
  let arrive;
  const passage = document.startViewTransition(() => {
    poser();
    if (part) arrive = nommer(surTable() ?? surEtagere(avant));
  });
  passage.finished.finally(() => { if (arrive) arrive.style.viewTransitionName = ''; }).catch(() => {});
  await passage.updateCallbackDone;
}
