// Le booster fermé, en volume : il pivote sous le doigt, s'ouvre par le haut, et les cartes en sortent.
// Deux façons de l'ouvrir : pour de vrai, en écartant l'avant et l'arrière jusqu'à ce que la soudure cède ; ou en déchirant la bande du haut.
// Tout est en CSS 3D : les photos viennent d'autres sites, un canvas ou WebGL n'aurait pas le droit de les lire.
// La photo est découpée en facettes posées sur une forme de coussin. Vue de face, chacune reste à sa place : l'illustration n'est jamais déformée.
// Les places sont en parts de la largeur et de la hauteur du sachet ; les reliefs, en parts de sa hauteur.

const SERTI = .08; // le haut plat et cranté, celui qu'on arrache
const BAS = .93; // là où commence le serti du bas
const BOMBE = .05; // avancée du milieu
const LARGEUR = .546; // celle d'un booster courant, pour une hauteur de 1
const JOINT = .0022; // les facettes se chevauchent d'un pixel, sinon le jour passe entre elles
const BOUTS = 9; // morceaux de la bande qu'on arrache
const BIAIS = .34; // ses plis penchent : le coin déchiré se lève d'abord
const COTE = [[0, .07], [.008, .1], [.016, .14], [.021, .18], [.021, .82], [.016, .86], [.008, .9], [0, .93]]; // les sertis dépassent, le corps se resserre
export const SILHOUETTE = [[0, 0], [1, 0], ...COTE.map(([x, y]) => [1 - x, y]), [1, 1], [0, 1], ...COTE.toReversed()];
const PLACE = 'translate3d(calc(var(--l) * var(--x)), calc(var(--h) * var(--y)), 0)'; // celle d'un morceau posé à plat
const VU = 'simulateur-paquet'; // l'indication de la première fois

const PLI = .44; // jusqu'où le devant s'ouvre, quand on l'écarte
const COLONNES = [0, .06, .15, .26, .37, .46, .54, .63, .74, .85, .94, 1];
const RANGS = 6;
/** Le devant qui s'écarte, en triangles : trois points suffisent à poser un triangle, ses voisins le touchent donc exactement. Sommets [x, y], dans le sens des aiguilles d'une montre. */
export const TRIANGLES = COLONNES.slice(1).flatMap((x1, i) => Array.from({ length: RANGS }, (_, j) => {
  const [x0, y0, y1] = [COLONNES[i], PLI * j / RANGS, PLI * (j + 1) / RANGS];
  return i < (COLONNES.length - 1) / 2 ? [[[x0, y0], [x1, y0], [x0, y1]], [[x1, y0], [x1, y1], [x0, y1]]] : [[[x0, y0], [x1, y0], [x1, y1]], [[x0, y0], [x1, y1], [x0, y1]]];
}).flat());
const borner = (n) => Math.max(0, Math.min(1, n));
/** Jusqu'où s'ouvre le sachet quand on a tiré de `d` (en parts de sa hauteur) : la soudure résiste d'abord, puis cède d'un coup. */
export const CEDE = .17;
export const ecartement = (d) => (d < CEDE ? .12 * (d / CEDE) ** .7 : borner(.34 + (d - CEDE) * 1.9));
/** La hauteur du coussin en ce point. */
const relief = (x, y) => BOMBE * Math.max(0, Math.min(...PLANS.map(([z, px, py]) => z + px * x + py * y)));
/** Le devant du sachet, écarté de `q` : le point (x, y) du film, en parts de la largeur et de la hauteur. Il s'enroule vers nous, beaucoup au milieu, presque pas sur les côtés, qui restent soudés. */
const courbure = (x, q) => q * (.3 + 1.95 * Math.sin(Math.PI * borner(x)) ** .8) / PLI; // en radians par unité de hauteur
/** De combien le film a tourné en ce point, en radians. */
const enroule = (x, y, q) => courbure(x, q) * Math.max(0, PLI - y);
export function ecarte(x, y, q) {
  const v = Math.max(0, PLI - y);
  const courbe = courbure(x, q);
  const a = courbe * v;
  const [monte, avance] = a < .001 ? [v, 0] : [Math.sin(a) / courbe, (1 - Math.cos(a)) / courbe];
  const k = Math.min(1, q * 4);
  return [.5 + (x - .5) * (1 - .1 * q * v / PLI), Math.min(y, PLI) === y ? PLI - monte : y, avance + relief(x, y) * (1 - k) + relief(x, PLI) * k];
}
/** Un angle qui résiste de plus en plus, et ne dépasse jamais `max`. */
export const retenir = (angle, max) => max * Math.tanh(angle / max);

// La forme du sachet gonflé : quelques plans, et en chaque point le plus bas l'emporte. Les facettes se rejoignent donc exactement, sans marche entre elles.
const flanc = (x) => (1 - Math.abs(1 - 2 * x) ** 2.5) ** .6; // d'un côté à l'autre
const epaule = (y) => y / .1 * (2 - y / .1); // d'un serti au panneau
const corde = (f, a, b) => { const pente = (f(b) - f(a)) / (b - a); return [f(a) - pente * a, pente]; };
const COUPES = [.021, .036, .07, .14, .24, .36]; // là où le film change de pente : serrées près du bord, où il s'arrondit
const MARCHES = [0, .03, .062, .1];
/** Chaque plan : hauteur en haut à gauche, pente en largeur, pente en hauteur ; et de quel x à quel x, pour ceux qui vont de haut en bas. */
export const PLANS = [
  [flanc(.36), 0, 0, .36, .64],
  ...COUPES.slice(1).flatMap((b, i) => { const [z, p] = corde(flanc, COUPES[i], b); return [[z, p, 0, COUPES[i], b], [z + p, -p, 0, 1 - b, 1 - COUPES[i]]]; }),
  ...MARCHES.slice(1).flatMap((b, i) => { const [z, p] = corde(epaule, MARCHES[i], b); return [[z - p * SERTI, 0, p], [z + p * BAS, 0, -p]]; }),
];
/** La part d'un contour où ce plan est le plus bas : sa facette. */
export const facette = ([z, px, py], contour) => PLANS.reduce((forme, [z2, px2, py2]) => {
  const [dz, dx, dy] = [z2 - z, px2 - px, py2 - py];
  return rogner(forme, ([x, y]) => dz + dx * x + dy * y + JOINT * Math.hypot(dx / LARGEUR, dy));
}, contour);

/** Où en est la déchirure quand le doigt est allé de `de` à `a`, en parts de la largeur : elle le rattrape vite, puis le suit. */
export const avancee = (de, a, sens) => borner(sens > 0 ? a : 1 - a) * borner((a - de) * sens / .3);

/** La ligne irrégulière que suit la déchirure. */
export const dechirure = (x) => SERTI + .004 * Math.sin(x * 7 + 1) + .0022 * Math.sin(x * 23 + 2) + .0018 * Math.asin(Math.sin(x * 61)) * Math.sin(x * 13 + 1);

/** Les bords gauche et droit d'un contour, à une hauteur. */
export function bords(contour, y) {
  const xs = contour.flatMap(([x0, y0], i) => { const [x1, y1] = contour[(i + 1) % contour.length]; return y0 !== y1 && (y0 - y) * (y1 - y) <= 0 ? [x0 + (x1 - x0) * (y - y0) / (y1 - y0)] : []; });
  return [Math.min(...xs), Math.max(...xs)];
}

/** Garde d'un contour ce qui est du bon côté d'une coupe (`cote` positif) ; `bord`, de gauche à droite, est le chemin à suivre le long de cette coupe. */
export function rogner(contour, cote, bord = []) {
  return contour.flatMap((p, i) => {
    const q = contour.at(i - 1);
    const [a, b] = [cote(q), cote(p)];
    if (a < 0 === b < 0) return b < 0 ? [] : [p];
    const m = q.map((n, k) => n + (p[k] - n) * a / (a - b));
    return b < 0 ? [m, ...(m[0] < .5 ? bord : bord.toReversed())] : [m, p];
  });
}

const pc = (n) => `${(n * 100).toFixed(3)}%`;
const tracer = (contour) => `polygon(${contour.map((p) => p.map(pc).join(' ')).join(',')})`;

/** Prend un objet en main : il pivote sous le doigt, suit un peu la souris, et revient souplement. `poser(bascule, pivot)` reçoit les angles, en degrés, à chaque image ; `max` les limite. `pris` : le geste est reconnu. `haut` : ce que fait un glissé le long du haut. */
export function manier(el, { poser, calme, max = [16, 32], souffle = 0, pris, haut }) {
  let [rx, ry, vx, vy] = [0, 0, 0, 0];
  let but = [0, 0];
  let geste = null;
  let glisse = false;
  let [boucle, avant, eveil, visible] = [0, 0, 0, false];
  const pas = (t) => {
    const dt = Math.min(.03, (t - avant) / 1000);
    avant = t;
    const balance = calme() || geste ? 0 : souffle * borner((14_000 - t + eveil) / 4000); // il se pose au bout de quelques secondes
    const [bx, by] = [but[0] + balance * .6 * Math.sin(t / 1900), but[1] + balance * Math.sin(t / 1300)];
    if (calme()) [rx, ry] = but;
    else {
      const [raideur, frein] = geste ? [420, 38] : [95, 11];
      vx += (raideur * (bx - rx) - frein * vx) * dt; rx += vx * dt;
      vy += (raideur * (by - ry) - frein * vy) * dt; ry += vy * dt;
    }
    poser(rx.toFixed(2), ry.toFixed(2));
    const pose = !balance && Math.abs(vx) + Math.abs(vy) < .05 && Math.abs(bx - rx) + Math.abs(by - ry) < .02;
    boucle = visible && !pose ? requestAnimationFrame(pas) : 0;
  };
  const reveiller = () => { eveil = performance.now(); if (visible && !boucle) { avant = eveil; boucle = requestAnimationFrame(pas); } };
  const viser = (x, y) => { but = [x, y]; reveiller(); };
  new IntersectionObserver((l) => { visible = l.at(-1).isIntersecting; if (visible) reveiller(); }).observe(el); // hors de l'écran, il ne coûte rien

  el.addEventListener('pointerdown', (e) => {
    if (e.button || geste || el.disabled) return; // un second doigt ne compte pas
    glisse = false;
    geste = { id: e.pointerId, x: e.clientX, y: e.clientY, sorte: null };
    el.setPointerCapture(e.pointerId); // un glissé rapide sort du booster avant d'être reconnu
  });
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    if (!geste) { if (e.pointerType === 'mouse' && !el.disabled && !calme()) viser((.5 - (e.clientY - r.top) / r.height) * max[0] * .6, ((e.clientX - r.left) / r.width - .5) * max[1] * .6); return; }
    if (e.pointerId !== geste.id) return;
    const [dx, dy] = [e.clientX - geste.x, e.clientY - geste.y];
    if (!geste.sorte) {
      if (Math.hypot(dx, dy) < 6) return;
      const enHaut = haut && geste.y - r.top < r.height * (haut.libre?.() ? .3 : .2);
      if (e.pointerType !== 'mouse' && Math.abs(dy) > Math.abs(dx) && !(enHaut && haut.libre?.())) { geste = null; return; } // la page défile
      geste.sorte = enHaut && (haut.libre?.() || Math.abs(dx) > Math.abs(dy)) ? 'haut' : 'pivot';
      glisse = true;
      pris?.();
    }
    if (geste.sorte === 'haut') haut.tirer((geste.x - r.left) / r.width, (e.clientX - r.left) / r.width, Math.hypot(dx, dy) / r.height);
    else viser(retenir(-dy / r.height * max[0] * 3.4, max[0]), retenir(dx / r.width * max[1] * 2.3, max[1]));
  });
  const lacher = (e) => {
    if (geste?.id !== e.pointerId) return;
    const { sorte } = geste;
    geste = null;
    if (sorte === 'haut') haut.lacher(e.type === 'pointerup');
    viser(0, 0);
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, lacher);
  el.addEventListener('pointerleave', () => { if (!geste) viser(0, 0); });
  el.addEventListener('touchmove', (e) => { if (geste?.sorte && e.cancelable) e.preventDefault(); }, { passive: false }); // une fois le booster en main, la page ne défile plus
  poser(0, 0);
  return { viser, lache: () => { geste = null; }, glisse: (e) => glisse && e.detail > 0 };
}

/** `facon()` : « vraie », on écarte le haut ; « dechire », on arrache la bande. */
export function creerPaquet({ h, photo, logo, animer, calme, facon = () => 'dechire' }) {
  /** Un morceau du sachet : son cadre, le plan où il est posé (comme dans PLANS) et ce qu'il découpe. */
  const morceau = (classe, [x0, y0, x1, y1], [z, px, py], trace, ...dedans) => h('span', { class: `s-morceau ${classe}`, style: `--x:${x0};--y:${y0};--z:${z + px * x0 + py * y0};--a:${px};--b:${py};width:${pc(x1 - x0)};height:${pc(y1 - y0)};${trace ? `--trace:${tracer(trace)}` : ''}` }, ...dedans);
  const aPlat = (z) => [z, 0, 0];
  /** De combien de degrés la surface regarde de côté, en forçant un peu le trait. */
  const cote = (x) => -Math.atan((flanc(x + 5e-4) - flanc(x - 5e-4)) * 1e3 * BOMBE / LARGEUR) * 86;
  /** Le reflet d'une facette : toutes regardent le même décor de lumières, chacune selon sa pente. */
  const lustre = (n0, n1, largeur) => h('i', { class: 's-lustre', style: `--n:${(n0 + 100).toFixed(1)};--k:${(largeur * 400 / (n1 - n0)).toFixed(2)}` });
  const cadre = (forme) => { const [xs, ys] = [0, 1].map((k) => forme.map((p) => p[k])); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };

  /** Tous les morceaux d'un sachet fermé, du fond vers l'avant. */
  function habiller(contour) {
    const [debut, fin] = bords(contour, SERTI);
    const ligne = Array.from({ length: 61 }, (_, i) => { const x = debut + (fin - debut) * i / 60; return [x, dechirure(x)]; });
    const baisser = (n) => ligne.map(([x, y]) => [x, y + n]);
    const haut = rogner(contour, ([x, y]) => dechirure(x) + .002 - y, baisser(.002)); // il recouvre à peine le corps : rien ne trahit la coupe
    const corps = rogner(contour, ([x, y]) => y - dechirure(x), ligne);
    const [g, d] = [.18, .5, .82].map((y) => bords(contour, y)).reduce(([a, b], [c, e]) => [Math.max(a, c), Math.min(b, e)]);
    const facettes = (corps) => PLANS.map((plan) => {
      const [,,, x0, x1] = plan;
      const forme = facette(plan, rogner(corps, ([, y]) => BAS + JOINT - y));
      if (forme.length < 3) return [];
      const place = cadre(forme);
      const n = (x) => cote(x0) + (cote(x1) - cote(x0)) * (x - x0) / (x1 - x0);
      const lisse = x0 > g && x1 < d; // le long des côtés, une ombre suffit
      return morceau(x0 && !lisse ? 's-bord' : '', place, plan.slice(0, 3).map((p) => p * BOMBE), forme, lisse && lustre(n(place[0]), n(place[2]), place[2] - place[0]));
    });
    const tranches = (haut) => Array.from({ length: 4 }, (_, k) => { const y = .125 + .018 * k; const m = morceau('s-tranche', [g, Math.max(y, haut), d, 1.005 - y], aPlat(.0065 - .0062 * k)); m.style.setProperty('--k', k); return m; }).toReversed();
    const bas = rogner(contour, ([, y]) => y - PLI + JOINT);
    return {
      contour,
      /** Le sachet qu'on écarte : le bas ne bouge pas, et le devant est une nappe de petits morceaux. */
      ecarte: () => {
        const nappe = [];
        for (const coins of TRIANGLES) {
          let forme = contour; // coupé aux trois côtés, qui débordent un peu sur les voisins
          for (const [k, [x, y]] of coins.entries()) {
            const [dx, dy] = [coins[(k + 1) % 3][0] - x, coins[(k + 1) % 3][1] - y];
            const long = Math.hypot(dx, dy);
            forme = rogner(forme, ([a, b]) => (dx * (b - y) - dy * (a - x)) / long + .0035);
            if (forme.length < 3) break;
          }
          if (forme.length < 3) continue;
          const ici = cadre(forme);
          const nuit = h('i', { class: 's-nuit' });
          nappe.push({ coins, ici, nuit, envers: morceau('s-envers', ici, aPlat(0), forme), endroit: morceau('', ici, aPlat(0), forme, nuit) });
        }
        return { fixes: [...tranches(PLI - .02), morceau('', [0, PLI - JOINT, 1, .996], aPlat(-.0008), bas), ...facettes(bas).flat(), morceau('s-serti', [0, BAS, 1, 1], aPlat(0), contour, lustre(-16, 16, 1))], nappe };
      },
      fond: [[.02, .012], [.25, .002], [.5, -.004], [.75, .002], [.98, .012], [.97, .5], [.03, .5]], // le film de derrière, debout
      corps: [...tranches(0), morceau('s-lisere', [0, SERTI - .016, 1, SERTI + .016], aPlat(-.0016), [...ligne.map(([x, y]) => [x, y - .0022 - .0032 * Math.sin(x * 47) ** 2]), ...baisser(.004).toReversed()]),
        morceau('', [0, SERTI - .012, 1, .996], aPlat(-.0008), corps), ...facettes(corps).flat(), morceau('s-serti', [0, BAS, 1, 1], aPlat(0), contour, lustre(-16, 16, 1))],
      bande: () => morceau('s-serti', [0, 0, 1, SERTI + .012], aPlat(.0012), haut, lustre(-16, 16, 1)),
      haut,
      dos: [...ligne.map(([x, y]) => [.012 + .976 * x, y - .004 - .013 * Math.sin(Math.PI * x) ** .6]), [.97, .3], [.03, .3]], // le film de derrière, qui bâille
    };
  }

  /** La première photo qui répond, avec ses proportions. Celle d'un booster inventé peut être encore en train de se dessiner. */
  async function charger(adresses) {
    for await (const url of adresses) { const i = new Image(); i.src = url; try { await i.decode(); return { url, ratio: i.naturalWidth / i.naturalHeight }; } catch { /* la suivante */ } }
    return null;
  }

  /** `partir()` paie : il répond non si c'est refusé, et le booster se referme. `suite(place)` reçoit l'endroit où sont les cartes, une fois sorties. */
  return function paquet(boosters, partir, suite) {
    const derriere = h('span');
    const sachet = h('span', { class: 's-sachet' });
    const vue = h('span', { class: 's-vue' }, sachet);
    const ombre = h('span', { class: 's-ombre' });
    const interieur = h('span', { class: 's-interieur' });
    const liasse = h('span', { class: 's-liasse' }, h('span', { class: 's-dos' }), h('span', { class: 's-dos' }), h('span', { class: 's-dos' }));
    const sorties = h('span', { class: 's-sorties' }, liasse);
    const el = h('button', { type: 'button', class: 's-paquet' }, derriere, ombre, interieur, sorties, vue, h('span', { class: 's-poignee' }));
    const vraie = facon() === 'vraie';
    el.classList.toggle('s-vraie', vraie);
    let nappe; // les morceaux du devant, quand on l'écarte
    let art; // l'illustration habillée
    let formes;
    let bande; // le haut du sachet
    let bouts; // ses morceaux articulés, du premier arraché au dernier ; rien tant qu'il est d'un seul tenant
    let [p, sens] = [0, 1]; // où en est la déchirure, et de quel côté elle part
    let essai = 0; // change à chaque geste : une bande qui se refermait s'arrête

    /** Le haut d'un seul tenant : le booster est intact. */
    function fermer() {
      essai++;
      p = 0;
      bouts = null;
      if (nappe) { nappe = null; sachet.replaceChildren(...formes.corps); }
      bande?.remove();
      bande = formes.bande();
      sachet.append(bande);
      el.classList.remove('s-entame');
    }

    function habit(nouveau, serie) {
      art = nouveau;
      formes = habiller(art?.outline ? art.outline[1].split(';')[0].split(',').map((c) => c.split(' ').map((n) => n / 100)) : SILHOUETTE);
      sachet.replaceChildren(...formes.corps);
      fermer();
      interieur.style.clipPath = tracer(vraie ? formes.fond : formes.dos);
      const uni = () => { if (art === nouveau) { el.classList.add('s-sans-photo'); el.style.removeProperty('--photo'); sachet.append(h('span', { class: 's-marque' }, logo(serie))); } };
      el.classList.remove('s-sans-photo');
      if (!art?.photo.length) { uni(); return; }
      el.style.setProperty('--photo', `url("${art.photo[0]}"), var(--film)`);
      charger(art.large).then((i) => {
        if (art !== nouveau) return; // une autre illustration a été choisie entre-temps
        if (!i) { uni(); return; }
        el.style.setProperty('--ratio', i.ratio.toFixed(4));
        el.style.setProperty('--photo', `url("${i.url}"), url("${art.photo[0]}")`); // la petite patiente dessous
      });
    }

    const eventail = (liste) => {
      boosters = liste;
      el.setAttribute('aria-label', liste.length > 1 ? `Ouvrir ${liste.length} boosters` : 'Ouvrir le booster');
      const [devant] = liste;
      const combien = Math.min(liste.length > 36 ? 6 : liste.length > 10 ? 4 : 2, liste.length - 1);
      derriere.replaceChildren(...Array.from({ length: combien }, (_, i) => h('span', { class: 's-derriere', style: `--i:${(Math.floor(i / 2) + 1) * (i % 2 ? -1 : 1)}` }, photo(liste[i + 1].art, liste[i + 1].serie, 'photo'))).reverse());
      if (!formes || devant.art !== art) habit(devant.art, devant.serie);
    };

    // --- L'ouverture pour de vrai ------------------------------------------------------

    /** Le devant devient une nappe souple. */
    function pincer() {
      const f = formes.ecarte();
      nappe = f.nappe;
      bouts = []; // entamé
      bande.remove();
      sachet.replaceChildren(...f.fixes, ...nappe.flatMap((n) => [n.envers, n.endroit]));
      el.classList.add('s-entame');
    }
    /** Écarte le devant de `q`, de 0 à 1. */
    function ecarter(q) {
      p = q;
      const [l, H] = [el.offsetWidth, el.offsetHeight];
      const point = (x, y) => { const [a, b, c] = ecarte(x, y, q); return [a * l, b * H, c * H]; };
      for (const { coins: [A, B, C], ici: [x0, y0], envers, endroit, nuit } of nappe) {
        const [a, b, c] = [point(...A), point(...B), point(...C)];
        const [bx, by, cx, cy] = [(B[0] - A[0]) * l, (B[1] - A[1]) * H, (C[0] - A[0]) * l, (C[1] - A[1]) * H];
        const aire = bx * cy - by * cx;
        const u = a.map((v, k) => ((b[k] - v) * cy - (c[k] - v) * by) / aire); // où vont un pixel vers la droite, et un vers le bas
        const w = a.map((v, k) => ((c[k] - v) * bx - (b[k] - v) * cx) / aire);
        const o = a.map((v, k) => v + u[k] * (x0 - A[0]) * l + w[k] * (y0 - A[1]) * H);
        const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
        const pose = (de) => `matrix3d(${[...u, 0, ...w, 0, ...n, 0, ...o.map((v, k) => v + n[k] * de), 1].map((v) => v.toFixed(5)).join()})`;
        endroit.style.transform = pose(.6);
        envers.style.transform = pose(-.4);
        endroit.style.visibility = n[2] < -.3 ? 'hidden' : ''; // un seul des deux côtés se voit : la moitié de travail en moins
        envers.style.visibility = n[2] > .3 ? 'hidden' : '';
        const [x, y] = [(Math.min(A[0], B[0], C[0]) + Math.max(A[0], B[0], C[0])) / 2, (Math.min(A[1], B[1], C[1]) + Math.max(A[1], B[1], C[1])) / 2];
        nuit.style.opacity = ((1 - Math.cos(enroule(x, y, q))) * .3).toFixed(3); // la même ombre pour les deux triangles d'une case
        envers.style.setProperty('--clair', (.72 + .28 * Math.max(0, -n[2])).toFixed(3));
      }
    }

    // --- La déchirure ----------------------------------------------------------------

    /** La bande n'est plus d'un seul tenant : des morceaux articulés, argentés au dos. */
    function entamer(vers) {
      sens = vers;
      const biais = sens * BIAIS * el.offsetHeight / el.offsetWidth;
      const pli = ([x, y]) => x - biais * y; // où le pli qui passe par ce point rejoint le haut
      bouts = Array.from({ length: BOUTS }, (_, i) => {
        let forme = formes.haut;
        if (i) forme = rogner(forme, (q) => pli(q) - i / BOUTS);
        if (i < BOUTS - 1) forme = rogner(forme, (q) => (i + 1) / BOUTS + .004 - pli(q));
        return ['s-envers', 's-serti'].map((c) => morceau(c, cadre(forme), aPlat(0), forme));
      });
      if (sens < 0) bouts.reverse();
      bande.remove();
      bande = h('span', { class: 's-bande' }, bouts.flat());
      sachet.append(bande);
      el.classList.add('s-entame');
    }

    /** Pose la bande : ce qui est déchiré se soulève, s'enroule et montre son dos. */
    function dechirer(ou) {
      p = ou;
      const largeur = el.offsetWidth; // lue avant d'écrire, sinon tout serait recalculé à chaque morceau
      let m = new DOMMatrix().translate(0, 0, .6);
      for (let i = BOUTS - 1; i >= 0; i--) { // en partant du côté qui tient encore
        const charniere = largeur * (sens > 0 ? i + 1 : BOUTS - 1 - i) / BOUTS;
        m = m.translate(charniere).rotateAxisAngle(BIAIS, sens, 0, borner(p * BOUTS - i) * (20 + 1.6 * (BOUTS - i))).translate(-charniere);
        const [envers, endroit] = bouts[i];
        endroit.style.transform = `${m} ${PLACE}`;
        envers.style.transform = `${m.translate(0, 0, -.3)} ${PLACE}`;
      }
    }

    /** Fait varier quelque chose de 0 à 1, image par image. Une page quittée arrête tout. */
    const pendant = (duree, faire) => new Promise((fini) => {
      let debut;
      const pas = (t) => { debut ??= t; const k = duree ? borner((t - debut) / duree) : 1; faire(k); if (k < 1 && el.isConnected) requestAnimationFrame(pas); else fini(); };
      requestAnimationFrame(pas);
    });

    /** La bande revient à sa place, sauf si on la reprend en main. */
    const refermer = async () => {
      if (!bouts) return;
      const [moi, de] = [++essai, p];
      const faire = vraie ? ecarter : dechirer;
      await pendant(calme() ? 0 : 260, (k) => { if (moi === essai) faire(de * (1 - k) ** 3); });
      if (moi === essai) fermer();
    };

    /** Tourne le booster. Les angles vont droit à ce qui bouge : posés sur `el`, ils feraient recalculer toutes les facettes à chaque image. */
    const poser = (bascule, pivot) => {
      for (const x of [sachet, interieur, sorties]) x.style.transform = `perspective(var(--loin)) rotateX(${bascule}deg) rotateY(${pivot}deg)`;
      for (const x of el.querySelectorAll('.s-ombre, .s-lustre, .s-bord')) { x.style.setProperty('--bascule', bascule); x.style.setProperty('--pivot', pivot); }
    };

    let cede = false; // la soudure vient de lâcher
    const main = manier(el, { poser, calme, souffle: 1.7, pris: oublier, haut: {
      libre: () => vraie,
      tirer(de, a, loin) {
        essai++;
        if (vraie) {
          if (!nappe) { cede = false; pincer(); }
          const q = ecartement(loin);
          ecarter(q);
          main.viser(-4 - q * 12, (a - de) * 8);
          if (!cede && loin >= CEDE) { cede = true; craquer(); }
          if (q > .97) { main.lache(); ouvrir(); }
          return;
        }
        if (!bouts || (!p && Math.sign(a - de) !== sens)) entamer(Math.sign(a - de) || 1);
        dechirer(avancee(de, a, sens));
        main.viser(-5, sens * (p - .5) * 14);
        if (p > .97) { main.lache(); ouvrir(); }
      },
      lacher(tout) { if (tout && p > (vraie ? .3 : .55)) ouvrir(); else refermer(); },
    } });
    /** La soudure cède : le sachet sursaute dans la main. */
    function craquer() { navigator.vibrate?.(14); animer(vue, [{ translate: '0 0' }, { translate: '0 1.1%', offset: .3 }, { translate: '0 -.5%', offset: .65 }, { translate: '0 0' }], { duration: 190, fill: 'none' }); }

    async function ouvrir() {
      if (el.disabled) return;
      el.disabled = true;
      essai++;
      oublier();
      main.viser(-6, 0); // il réagit tout de suite, même si le paiement tarde
      if (!(await partir())) { el.disabled = false; main.viser(0, 0); refermer(); return; }
      if (!el.isConnected) return;
      if (calme()) { suite(); return; }
      if (el.getBoundingClientRect().top < 0) scrollTo({ top: 0, behavior: 'smooth' }); // ouvert du bas de la page, sur téléphone
      if (vraie) { await sortir(); return; }
      if (!bouts) entamer(1);
      const de = p;
      await pendant(380 * (1 - de), (k) => dechirer(de + (1 - de) * k * k * (3 - 2 * k)));
      el.classList.add('s-ouvert');
      animer(bande, [{ transform: 'none' }, { transform: `translate3d(${sens * 45}%, -48%, 6rem) rotate(${sens * 38}deg)` }], { duration: 420, easing: 'cubic-bezier(.3,.1,.6,1)' });
      main.viser(0, 0);
      const sol = Math.max(document.documentElement.scrollHeight, innerHeight) - scrollY - el.getBoundingClientRect().bottom - 16; // plus bas, la page s'allongerait
      const tomber = (fin) => [{ translate: '0 0', rotate: '0deg', opacity: 1 }, { opacity: 1, offset: fin - .45 }, { opacity: 0, offset: fin }, { translate: `0 ${Math.min(sol, el.offsetHeight * .8)}px`, rotate: `${sens * -5}deg`, opacity: 0 }];
      await Promise.all([
        animer(liasse, [{ transform: 'none' }, { transform: 'translateY(-46%)' }], { duration: 460, easing: 'cubic-bezier(.3,.6,.3,1)' }),
        ...[[vue, 1], [ombre, .6], [interieur, .6]].map(([x, fin]) => animer(x, tomber(fin), { duration: 420, delay: 90, easing: 'cubic-bezier(.5,0,.8,.6)' })),
        animer(derriere, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 150 }),
      ]);
      if (el.isConnected) suite(liasse.getBoundingClientRect());
    }
    /** La vraie ouverture, jusqu'au bout : on tire, la soudure résiste, cède, le sachet bâille, et les cartes montent. */
    async function sortir() {
      if (!nappe) { pincer(); ecarter(0); }
      if (p < .3) {
        const de = p;
        await pendant(330, (k) => ecarter(de + (.12 - de) * k + Math.sin(k * 26) * .006 * k)); // il force
        craquer();
      }
      main.viser(-17, 0);
      const de = p;
      await pendant(430 * (1 - de) + 60, (k) => ecarter(de + (1 - de) * (1 - (1 - k) ** 3)));
      el.classList.add('s-ouvert');
      if (!el.isConnected) return;
      const sol = Math.max(document.documentElement.scrollHeight, innerHeight) - scrollY - el.getBoundingClientRect().bottom - 16;
      const tomber = (fin) => [{ translate: '0 0', opacity: 1 }, { opacity: 1, offset: fin - .4 }, { opacity: 0, offset: fin }, { translate: `0 ${Math.min(sol, el.offsetHeight * .8)}px`, opacity: 0 }];
      main.viser(-6, 0);
      await Promise.all([
        animer(liasse, [{ transform: 'none' }, { transform: 'translateY(-10%)', offset: .25 }, { transform: 'translateY(-52%)' }], { duration: 620, easing: 'cubic-bezier(.35,.1,.3,1)' }),
        ...[[vue, 1], [ombre, .6], [interieur, .9]].map(([x, fin]) => animer(x, tomber(fin), { duration: 430, delay: 330, easing: 'cubic-bezier(.5,0,.8,.6)' })),
        animer(derriere, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 300 }),
      ]);
      if (el.isConnected) suite(liasse.getBoundingClientRect());
    }
    el.addEventListener('click', (e) => { if (!main.glisse(e)) ouvrir(); });

    // Une seule fois, une ligne qui dit quoi faire.
    let astuce = null;
    try { if (!localStorage.getItem(VU)) { astuce = h('span', { class: 's-astuce' }, vraie ? 'Pince le haut et tire pour l’ouvrir' : 'Fais-le pivoter, ou déchire le haut'); el.append(astuce); } } catch { /* navigation privée */ }
    function oublier() { if (!astuce) return; astuce.remove(); astuce = null; try { localStorage.setItem(VU, '1'); } catch { /* navigation privée */ } }

    eventail(boosters);
    return { el, ouvrir, eventail };
  };
}
