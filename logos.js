// Logos au choix, et fabrication du fichier .ico que Windows affiche dans la barre des tâches et sur les raccourcis.

const GRIS = '#9ba8b7';
export const DESSINS_LOGO = {
  cartes: ['Cartes', (a) => `<rect x="14" y="11" width="16" height="19" rx="3" fill="${a}"/><rect x="34" y="11" width="16" height="19" rx="3" fill="${GRIS}"/><rect x="14" y="34" width="16" height="19" rx="3" fill="${GRIS}"/><rect x="34" y="34" width="16" height="19" rx="3" fill="${a}"/>`],
  main: ['Main', (a) => `<rect x="15" y="17" width="20" height="28" rx="3.5" fill="${GRIS}" transform="rotate(-16 25 45)"/><rect x="27" y="17" width="22" height="31" rx="3.5" fill="${a}" stroke="#222a35" stroke-width="3" transform="rotate(10 38 48)"/>`],
  eclair: ['Éclair', (a) => `<path d="M37 8 15 36h14l-4 20 24-30H34z" fill="${a}"/>`],
  flamme: ['Flamme', (a) => `<path d="M34 8c2 10 15 16 15 30a17 17 0 0 1-34 0c0-7 4-12 8-16 0 5 2 7 4 8 0-9 2-17 7-22z" fill="${a}"/><path d="M32 53a8 8 0 0 1-8-8c0-5 5-8 8-14 3 6 8 9 8 14a8 8 0 0 1-8 8z" fill="#222a35"/>`],
  goutte: ['Goutte', (a) => `<path d="M32 8c7 11 16 19 16 30a16 16 0 0 1-32 0c0-11 9-19 16-30z" fill="${a}"/><path d="M23 38a9 9 0 0 0 9 9" fill="none" stroke="#222a35" stroke-width="4" stroke-linecap="round"/>`],
  feuille: ['Feuille', (a) => `<path d="M51 12C28 10 13 19 13 36c0 5 2 9 4 12C38 53 52 38 51 12z" fill="${a}"/><path d="M12 54C19 42 27 34 39 25" fill="none" stroke="#222a35" stroke-width="4" stroke-linecap="round"/><path d="M12 54l5-7" stroke="${a}" stroke-width="4" stroke-linecap="round"/>`],
  etoile: ['Étoile', (a) => `<path d="M32 9l7 15.500 17 2-12.500 11.500L46.700 55 32 46.700 17.300 55l3.200-17L8 26.500l17-2z" fill="${a}"/>`],
  lune: ['Lune', (a) => `<path d="M39 10a23 23 0 1 0 14 33A19 19 0 0 1 39 10z" fill="${a}"/><circle cx="46" cy="22" r="3.500" fill="${GRIS}"/>`],
  gemme: ['Gemme', (a) => `<path d="M20 12h24l11 14-23 28L9 26z" fill="${a}"/><path d="M9 26h46M20 12l5 14 7 28 7-28 5-14" fill="none" stroke="#222a35" stroke-width="2.500" stroke-linejoin="round"/>`],
};
export const COULEURS = [['#ffc91f', 'Électrik'], ['#ff5a4f', 'Feu'], ['#ff9233', 'Combat'], ['#4fce7d', 'Plante'], ['#2dcfc0', 'Glace'], ['#4aa8ff', 'Eau'], ['#a98bff', 'Psy'], ['#ff7ab8', 'Fée'], ['#b4c0cd', 'Métal']];
export const LOGOS = Object.entries(DESSINS_LOGO).map(([id, [nom]]) => [id, nom]);

export const dessinLogo = (id, couleur) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="256" height="256"><rect x="1" y="1" width="62" height="62" rx="14" fill="#222a35" stroke="#465364" stroke-width="2"/>${DESSINS_LOGO[id][1](couleur)}</svg>`;

/** Le même dessin jusqu'aux bords : l'iPhone arrondit les coins lui-même. */
export const dessinIcone = (id, couleur, taille = 180) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${taille}" height="${taille}" style="display:block"><rect width="64" height="64" fill="#222a35"/>${DESSINS_LOGO[id][1](couleur)}</svg>`;

// Sur le téléphone, un logo est noté « flamme-ffc91f », ou bien c'est une image entière (data:).
export const LOGO_MOBILE = 'flamme-ffc91f';
const lireLogo = (v) => { const [, id, c] = /^([a-z]+)-([0-9a-f]{6})$/.exec(v ?? '') ?? []; return DESSINS_LOGO[id] ? [id, `#${c}`] : null; };
export const logoValable = (v) => (lireLogo(v) || /^data:image\/png;base64,[\w+/=]+$/.test(v ?? '') ? v : null);
export const adresseLogo = (v) => { const l = lireLogo(v); return l ? `data:image/svg+xml,${encodeURIComponent(dessinLogo(...l))}` : v; };

/** L'icône pour l'écran d'accueil : un fichier du site pour les couleurs proposées, sinon une image fabriquée ici. */
export async function iconeAccueil(v) {
  const l = lireLogo(v);
  if (!l) return v;
  if (COULEURS.some(([c]) => c === l[1])) return `icones/${v}.png`;
  return fabriquerIcone(new Blob([dessinIcone(...l)], { type: 'image/svg+xml' }));
}

const TAILLES = [256, 128, 64, 48, 40, 36, 32, 30, 24, 20, 16];
const toileDe = (taille) => Object.assign(document.createElement('canvas'), { width: taille, height: taille });

export async function ouvrirImage(blob) {
  const url = URL.createObjectURL(blob);
  const image = new Image();
  image.src = url;
  try { await image.decode(); } catch { throw new Error('Ce fichier ne s’ouvre pas comme une image. Essaie en PNG ou en JPG.'); } finally { setTimeout(() => URL.revokeObjectURL(url), 10_000); }
  if (!image.naturalWidth || !image.naturalHeight) throw new Error('Cette image n’a pas de taille. Essaie en PNG ou en JPG.');
  return image;
}

/** Une image détourée est montrée en entier ; une photo est recadrée au centre, coins arrondis. */
function placer(image, taille, detouree) {
  const c = toileDe(taille).getContext('2d');
  c.imageSmoothingQuality = 'high';
  const [l, t] = [image.naturalWidth, image.naturalHeight];
  const k = detouree ? taille / Math.max(l, t) : taille / Math.min(l, t);
  if (!detouree) { c.beginPath(); c.roundRect(0, 0, taille, taille, taille * 0.22); c.clip(); }
  c.drawImage(image, (taille - l * k) / 2, (taille - t * k) / 2, l * k, t * k);
  return c.canvas;
}

export function transparente(image) {
  const c = toileDe(64).getContext('2d', { willReadFrequently: true });
  c.drawImage(image, 0, 0, 64, 64);
  const { data } = c.getImageData(0, 0, 64, 64);
  let vides = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 200) vides += 1;
  return vides > 40;
}

const enPng = async (toile) => {
  const png = await new Promise((r) => toile.toBlob(r, 'image/png'));
  if (!png) throw new Error('Cette image est trop grande pour être lue.');
  return png;
};

/** Petite image carrée, pour le logo d'un classeur. */
export async function fabriquerImage(blob) {
  const image = await ouvrirImage(blob);
  return enPng(placer(image, 192, transparente(image)));
}

/** Icône carrée pleine, en data:. Une image détourée garde une marge sur le fond des logos. */
export async function fabriquerIcone(blob, taille = 180) {
  const image = await ouvrirImage(blob);
  const c = toileDe(taille).getContext('2d');
  c.fillStyle = '#222a35';
  c.fillRect(0, 0, taille, taille);
  c.imageSmoothingQuality = 'high';
  const [l, t] = [image.naturalWidth, image.naturalHeight];
  const k = transparente(image) ? (taille * 0.8) / Math.max(l, t) : taille / Math.min(l, t);
  c.drawImage(image, (taille - l * k) / 2, (taille - t * k) / 2, l * k, t * k);
  return c.canvas.toDataURL('image/png');
}

/** Fichier .ico contenant l'image dans chaque taille, pour rester nette partout. */
export async function fabriquerIco(blob) {
  const image = await ouvrirImage(blob);
  const detouree = transparente(image);
  const pngs = await Promise.all(TAILLES.map(async (t) => {
    const png = await enPng(placer(image, t, detouree));
    return new Uint8Array(await png.arrayBuffer());
  }));
  const tete = new DataView(new ArrayBuffer(6 + 16 * pngs.length));
  tete.setUint16(2, 1, true);
  tete.setUint16(4, pngs.length, true);
  let place = tete.byteLength;
  pngs.forEach((png, i) => {
    const o = 6 + 16 * i;
    tete.setUint8(o, TAILLES[i] % 256);
    tete.setUint8(o + 1, TAILLES[i] % 256);
    tete.setUint16(o + 4, 1, true);
    tete.setUint16(o + 6, 32, true);
    tete.setUint32(o + 8, png.length, true);
    tete.setUint32(o + 12, place, true);
    place += png.length;
  });
  return new Blob([tete, ...pngs], { type: 'image/x-icon' });
}
