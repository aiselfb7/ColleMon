// Photo d'une carte : repérage des quatre coins, puis redressement. Tout se passe dans la page, rien n'est envoyé ailleurs.

/** Largeur / hauteur d'une carte (celle des visuels du site) et d'un boîtier de gradation. */
export const RATIOS = { carte: 245 / 337, boitier: 0.6 };

const pleine = (w, h) => [[0, 0], [w, 0], [w, h], [0, h]];

/** Cadre de départ quand la carte n'est pas repérée : au milieu, à la bonne forme. */
export function cadreCentre(w, h, ratio, part = 0.86) {
  const l = Math.min(w * part, h * part * ratio);
  const x = (w - l) / 2;
  const y = (h - l / ratio) / 2;
  return [[x, y], [x + l, y], [x + l, y + l / ratio], [x, y + l / ratio]];
}

const aire = (q) => Math.abs(q.reduce((s, [x, y], i) => { const [a, b] = q[(i + 1) % 4]; return s + x * b - a * y; }, 0)) / 2;
const cote = ([a, b], [c, d]) => Math.hypot(a - c, b - d);

/** Droite qui passe au mieux par des points : [point, direction]. */
function droite(points) {
  const n = points.length;
  const [mx, my] = [0, 1].map((k) => points.reduce((s, p) => s + p[k], 0) / n);
  let [xx, yy, xy] = [0, 0, 0];
  for (const [x, y] of points) { xx += (x - mx) ** 2; yy += (y - my) ** 2; xy += (x - mx) * (y - my); }
  const angle = Math.atan2(2 * xy, xx - yy) / 2;
  return [[mx, my], [Math.cos(angle), Math.sin(angle)]];
}
function croisement([[a, b], [c, d]], [[e, f], [g, k]]) {
  const det = c * k - d * g;
  const t = ((e - a) * k - (f - b) * g) / det;
  return [a + c * t, b + d * t];
}

/** Les coins d'une carte sont arrondis : on suit plutôt ses quatre bords, et on prend leurs croisements. */
function affiner(q, dedans) {
  const taille = Math.min(cote(q[0], q[1]), cote(q[1], q[2]));
  const bords = q.map((p, i) => {
    const s = q[(i + 1) % 4];
    const l = cote(p, s);
    const [dx, dy] = [(s[0] - p[0]) / l, (s[1] - p[1]) / l]; // vers l'extérieur : (dy, -dx)
    const points = [];
    for (let t = 0.15; t <= 0.85; t += 0.02) {
      for (let r = taille * 0.07; r > -taille * 0.07; r -= 0.5) {
        const x = p[0] + dx * l * t + dy * r;
        const y = p[1] + dy * l * t - dx * r;
        if (dedans(Math.floor(x), Math.floor(y))) { points.push([x, y]); break; }
      }
    }
    return points.length > 20 ? droite(points) : null;
  });
  return bords.every(Boolean) ? q.map((_, i) => croisement(bords[(i + 3) % 4], bords[i])) : q;
}

/**
 * Quatre coins de la carte posée sur un fond à peu près uni, ou null.
 * `pixels` : RVBA d'une image réduite de w × h. Ordre : haut gauche, haut droit, bas droit, bas gauche.
 */
export function trouverCoins(pixels, w, h, ratio) {
  const bord = [];
  for (let x = 0; x < w; x++) bord.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) bord.push(y * w, y * w + w - 1);
  const fond = [0, 1, 2].map((k) => bord.map((i) => pixels[i * 4 + k]).sort((a, b) => a - b)[bord.length >> 1]);
  const ecart = (i) => Math.hypot(pixels[i * 4] - fond[0], pixels[i * 4 + 1] - fond[1], pixels[i * 4 + 2] - fond[2]);
  if (bord.filter((i) => ecart(i) < 45).length < bord.length * 0.7) return Math.abs(w / h / ratio - 1) < 0.07 ? pleine(w, h) : null; // déjà recadrée, ou fond trop chargé

  // Plus grande tache qui se détache du fond.
  const vu = new Uint32Array(w * h); // numéro de la tache
  let mieux = null;
  let taches = 0;
  for (let depart = 0; depart < w * h; depart++) {
    if (vu[depart] || ecart(depart) < 45) continue;
    const pile = [depart];
    vu[depart] = ++taches;
    const coins = [[1e9], [-1e9], [-1e9], [1e9]]; // extrêmes de x+y et de x-y
    let n = 0;
    while (pile.length) {
      const i = pile.pop();
      const x = i % w;
      const y = (i - x) / w;
      n++;
      if (x + y < coins[0][0]) coins[0] = [x + y, x, y];
      if (x - y > coins[1][0]) coins[1] = [x - y, x + 1, y];
      if (x + y > coins[2][0]) coins[2] = [x + y, x + 1, y + 1];
      if (x - y < coins[3][0]) coins[3] = [x - y, x, y + 1];
      for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        const j = b * w + a;
        if (a >= 0 && b >= 0 && a < w && b < h && !vu[j] && ecart(j) >= 45) { vu[j] = taches; pile.push(j); }
      }
    }
    if (!mieux || n > mieux.n) mieux = { n, tache: taches, q: coins.map(([, x, y]) => [x, y]) };
  }
  if (!mieux) return null;
  const q = affiner(mieux.q, (x, y) => x >= 0 && y >= 0 && x < w && y < h && vu[y * w + x] === mieux.tache);
  const forme = (cote(q[0], q[1]) + cote(q[3], q[2])) / (cote(q[1], q[2]) + cote(q[0], q[3]));
  return aire(q) > w * h * 0.12 && Math.abs(forme / ratio - 1) < 0.16 ? q : null;
}

/** Transformation du carré unité vers un quadrilatère (perspective). */
function perspective([[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
  const sx = x0 - x1 + x2 - x3;
  const sy = y0 - y1 + y2 - y3;
  const [ax, ay, bx, by] = [x1 - x2, y1 - y2, x3 - x2, y3 - y2];
  const det = ax * by - bx * ay;
  const g = (sx * by - bx * sy) / det;
  const k = (ax * sy - sx * ay) / det;
  return [x1 - x0 + g * x1, x3 - x0 + k * x3, x0, y1 - y0 + g * y1, y3 - y0 + k * y3, y0, g, k];
}

/** Le contenu des quatre coins, remis à plat dans un rectangle de W × H. */
export function redresser({ data, width, height }, coins, W, H) {
  const [a, b, c, d, e, f, g, k] = perspective(coins);
  const out = new Uint8ClampedArray(W * H * 4);
  for (let y = 0, o = 0; y < H; y++) {
    const v = (y + 0.5) / H;
    for (let x = 0; x < W; x++, o += 4) {
      const u = (x + 0.5) / W;
      const z = g * u + k * v + 1;
      const X = Math.min(width - 1.001, Math.max(0, (a * u + b * v + c) / z - 0.5));
      const Y = Math.min(height - 1.001, Math.max(0, (d * u + e * v + f) / z - 0.5));
      const i = ((Y | 0) * width + (X | 0)) * 4;
      const fx = X % 1;
      const fy = Y % 1;
      for (let n = 0; n < 3; n++) {
        const haut = data[i + n] * (1 - fx) + data[i + 4 + n] * fx;
        const bas = data[i + width * 4 + n] * (1 - fx) + data[i + width * 4 + 4 + n] * fx;
        out[o + n] = haut * (1 - fy) + bas * fy;
      }
      out[o + 3] = 255;
    }
  }
  return out;
}
