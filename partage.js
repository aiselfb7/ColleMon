// Fabrique ce qu'on envoie à ses amis : la page « Ma collection » dans un seul fichier, ou une grande image de toutes les cartes.
import { boitier } from './boitiers.js';

const POLICE = '"Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif';
const FORME = 337 / 245;
const images = new Map(); // adresse → image, gardées pour que changer une option soit immédiat

const charger = (adresse) => {
  const lire = async (essais) => {
    try {
      const r = await fetch(adresse);
      if (r.status === 404) return null; // cette carte n'a pas d'image
      if (!r.ok) throw new Error('image absente');
      return await createImageBitmap(await r.blob());
    } catch { if (essais > 1) return lire(essais - 1); images.delete(adresse); return null; }
  };
  if (!images.has(adresse)) images.set(adresse, lire(3));
  return images.get(adresse);
};

/** L'étiquette et la coque d'un boîtier, en image. Les dégradés communs sont dans la page : il faut les joindre. */
async function coque(r, numero) {
  const svg = boitier(r, document.createElement('span'), numero).querySelector('svg');
  svg.querySelector('.gros')?.remove();
  svg.prepend(document.querySelector('#b-givre').closest('defs').cloneNode(true));
  const [, , l, h] = svg.getAttribute('viewBox').split(' ');
  svg.setAttribute('width', l / 2);
  svg.setAttribute('height', h / 2);
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { img, forme: h / l };
  } catch { return null; } finally { URL.revokeObjectURL(url); }
}

/** Prépare une carte : son image, et son boîtier si elle est gradée. */
async function preparer(r, numero) {
  const photo = r.scan && await charger(`/api/scans/${r.scan.id}`);
  if (photo && r.scan.kind === 'boitier') return { image: photo, entiere: true };
  const image = photo || (r.image ? await charger(`/api/cartes/${encodeURIComponent(r.cardId)}/image`) : null);
  if (!r.graded) return { image };
  const el = boitier(r, document.createElement('span'), numero(r));
  return { image, boite: await coque(r, numero(r)), haut: parseFloat(el.style.getPropertyValue('--haut')) / 100 };
}

const arrondi = (c, x, y, l, h, r) => { c.beginPath(); c.roundRect(x, y, l, h, r); };

function dessinerImage(c, r, image, x, y, l, h, couleurs, rayon) {
  c.save();
  arrondi(c, x, y, l, h, rayon);
  c.clip();
  if (!image) {
    c.fillStyle = couleurs.haut;
    c.fillRect(x, y, l, h);
    c.fillStyle = couleurs.encre;
    c.font = `700 ${l / 10}px ${POLICE}`;
    c.textBaseline = 'top';
    c.fillText(r.name, x + l * 0.07, y + l * 0.08, l * 0.86);
    c.fillText(r.number, x + l * 0.07, y + h - l * 0.2);
  } else if (image.width > image.height) { // carte imprimée en largeur : redressée
    c.translate(x + l / 2, y + h / 2);
    c.rotate(-Math.PI / 2);
    c.drawImage(image, -h / 2, -l / 2, h, l);
  } else c.drawImage(image, x, y, l, h);
  c.restore();
}

/** Dessine une carte dans une case de `l` sur `l * FORME`. */
function dessinerCarte(c, r, p, x, y, l, couleurs) {
  const h = l * FORME;
  if (p.entiere) {
    const k = Math.min(l / p.image.width, h / p.image.height);
    return void c.drawImage(p.image, x + (l - p.image.width * k) / 2, y + (h - p.image.height * k) / 2, p.image.width * k, p.image.height * k);
  }
  if (!p.boite) return dessinerImage(c, r, p.image, x, y, l, h, couleurs, l * 0.045);
  const L = h / p.boite.forme;
  const X = x + (l - L) / 2;
  c.drawImage(p.boite.img, X, y, L, h);
  dessinerImage(c, r, p.image, X + L * 0.114, y + L * p.haut, L * 0.772, L * 0.772 * FORME, couleurs, L * 0.025);
}

/** Lance `faire` sur chaque élément, huit à la fois. */
export async function parHuit(liste, faire, avancer) {
  const sorties = [];
  let i = 0;
  let faits = 0;
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (i < liste.length) {
      const n = i++;
      sorties[n] = await faire(liste[n]);
      avancer?.(++faits, liste.length);
    }
  }));
  return sorties;
}

function couper(c, texte, large) {
  if (c.measureText(texte).width <= large) return texte;
  let t = texte;
  while (t.length > 1 && c.measureText(`${t}…`).width > large) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

export const couleursPage = () => {
  const s = getComputedStyle(document.documentElement);
  return Object.fromEntries(['fond', 'panneau', 'haut', 'encre', 'discret', 'trait', 'accent', 'sur-accent', 'accent-texte'].map((n) => [n, s.getPropertyValue(`--${n}`).trim()]));
};

/** Toutes les cartes sur une seule image. `sous` : la ligne sous le titre ; `prix(r)` : le prix écrit sous une carte, ou rien. */
export async function composerImage(rows, { titre, sous, prix, numero, avancer }) {
  const k = couleursPage();
  const cartes = await parHuit(rows, (r) => preparer(r, numero), avancer);
  const colonnes = Math.max(Math.min(rows.length, 4), Math.ceil(Math.sqrt(rows.length * 1.15)));
  const ecart = 14;
  const l = Math.max(90, Math.min(300, Math.floor(2300 / colonnes) - ecart));
  const texte = Math.max(12, Math.round(l * 0.085));
  const ligne = l * FORME + texte * 1.4 * (prix ? 2 : 1) + 12 + ecart;
  const marge = 48;
  const entete = 150;
  const toile = document.createElement('canvas');
  toile.width = Math.max(760, colonnes * (l + ecart) - ecart + marge * 2);
  toile.height = Math.ceil(entete + marge + Math.ceil(rows.length / colonnes) * ligne + marge);
  const c = toile.getContext('2d');
  c.imageSmoothingQuality = 'high';
  c.fillStyle = k.fond;
  c.fillRect(0, 0, toile.width, toile.height);
  c.textBaseline = 'alphabetic';
  c.fillStyle = k.accent;
  arrondi(c, marge, marge, 12, 88, 6);
  c.fill();
  c.fillStyle = k.encre;
  c.font = `700 56px ${POLICE}`;
  c.fillText(couper(c, titre, toile.width - marge * 2 - 36), marge + 36, marge + 50);
  c.fillStyle = k.discret;
  c.font = `500 28px ${POLICE}`;
  c.fillText(couper(c, sous, toile.width - marge * 2 - 36), marge + 36, marge + 90);
  const gauche = (toile.width - (Math.min(colonnes, rows.length) * (l + ecart) - ecart)) / 2;
  rows.forEach((r, i) => {
    const x = gauche + (i % colonnes) * (l + ecart);
    const y = entete + marge + Math.floor(i / colonnes) * ligne;
    dessinerCarte(c, r, cartes[i], x, y, l, k);
    if (r.qty > 1) {
      const t = l * 0.17;
      c.fillStyle = k.accent;
      arrondi(c, x + l - t, y, t, t, [0, l * 0.045, 0, l * 0.05]);
      c.fill();
      c.fillStyle = k['sur-accent'];
      c.font = `800 ${t * 0.62}px ${POLICE}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(r.qty, x + l - t / 2, y + t / 2, t * 0.85);
      c.textAlign = 'start';
      c.textBaseline = 'alphabetic';
    }
    c.fillStyle = k.encre;
    c.font = `600 ${texte}px ${POLICE}`;
    c.fillText(couper(c, r.name, l), x, y + l * FORME + texte * 1.35);
    const p = prix?.(r);
    if (p) { c.fillStyle = k.discret; c.fillText(p, x, y + l * FORME + texte * 2.75, l); }
  });
  return toile;
}

export const enImage = (toile, type, qualite) => new Promise((ok, non) => toile.toBlob((b) => (b ? ok(b) : non(new Error('L’image n’a pas pu être fabriquée.'))), type, qualite));

const enTexte = (blob) => new Promise((ok, non) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = non; f.readAsDataURL(blob); });
const sur = (s) => String(s).replace(/[&<>"']/g, (x) => `&#${x.charCodeAt(0)};`);

// --- La page à envoyer -------------------------------------------------------

const POIDS = 9e6; // avec le reste de la page, on reste sous les 10 Mo que Discord accepte
let encodees = null; // les cartes déjà préparées, pour que changer le titre ou les prix soit immédiat

/** Chaque carte en image, aussi grande que le poids total le permet. `forme` : largeur sur hauteur d'un boîtier. */
async function encoder(rows, numero, avancer, poids) {
  const cle = JSON.stringify([poids, ...rows.map((r) => [r.itemId, r.image, r.scan, r.graded, r.grader, r.grade])]);
  if (encodees?.cle === cle) return encodees.liste;
  const couleurs = couleursPage();
  const prets = await parHuit(rows, (r) => preparer(r, numero), avancer);
  let liste;
  // Trop lourd : on compresse d'abord un peu plus, puis on réduit. Une carte reste ainsi plus nette.
  const reglages = [[600, 0.8], [600, 0.68], [600, 0.58], [430, 0.58], [370, 0.58], [300, 0.58], [240, 0.58], [180, 0.58], [120, 0.5]];
  for (const [large, qualite] of reglages) {
    liste = await parHuit(rows.map((r, i) => [r, prets[i]]), async ([r, p]) => {
      const forme = p.entiere ? p.image.width / p.image.height : p.boite ? 1 / p.boite.forme : 1 / FORME;
      const toile = document.createElement('canvas');
      const l = p.boite || !p.image ? large : Math.min(large, p.entiere ? p.image.width : Math.min(p.image.width, p.image.height)); // jamais plus grande que l'original
      toile.width = l;
      toile.height = Math.round(l / forme);
      const c = toile.getContext('2d');
      c.imageSmoothingQuality = 'high';
      if (p.entiere) c.drawImage(p.image, 0, 0, toile.width, toile.height);
      else if (p.boite) dessinerCarte(c, r, p, (l - toile.height / FORME) / 2, 0, toile.height / FORME, couleurs);
      else dessinerImage(c, r, p.image, 0, 0, toile.width, toile.height, couleurs, 0);
      return { src: await enTexte(await enImage(toile, 'image/webp', qualite)), forme, genre: p.entiere ? 'photo' : p.boite ? 'boitier' : 'carte' };
    });
    if (liste.reduce((t, x) => t + x.src.length, 0) <= poids) break;
  }
  encodees = { cle, liste };
  return liste;
}

/** Une image de la page, réduite à `l` sur `ht` et écrite en texte. */
const reduites = new Map();
function reduire(src, l, ht, qualite) {
  const cle = `${src} ${l}`;
  if (!reduites.has(cle)) reduites.set(cle, (async () => {
      const r = await fetch(src);
      if (!r.ok) throw new Error('image absente');
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      try {
        const vue = new Image();
        vue.src = url;
        await vue.decode();
        const k = Math.min(1, l / vue.naturalWidth, ht / vue.naturalHeight);
        if (/svg/.test(blob.type) || (k === 1 && blob.size < 40_000)) return await enTexte(blob);
        const toile = document.createElement('canvas');
        [toile.width, toile.height] = [Math.round(vue.naturalWidth * k), Math.round(vue.naturalHeight * k)];
        const c = toile.getContext('2d');
        c.imageSmoothingQuality = 'high';
        c.drawImage(vue, 0, 0, toile.width, toile.height);
        return await enTexte(await enImage(toile, 'image/webp', qualite));
      } finally { URL.revokeObjectURL(url); }
  })().catch(() => { reduites.delete(cle); return null; }));
  return reduites.get(cle);
}

/**
 * Remplace les images d'un morceau de page par leur contenu : la page n'a besoin d'aucun autre fichier.
 * Une photo porte sa taille dans `data-grand` ; toutes rétrécissent ensemble jusqu'à tenir dans `poids`. Rend ce qu'elles pèsent.
 */
async function embarquer(morceau, poser, poids = Infinity) {
  const imgs = [...morceau.querySelectorAll('img')].filter((img) => img.getAttribute('src'));
  let textes;
  for (const k of [1, 0.8, 0.6, 0.45, 0.3, 0.2]) {
    textes = await parHuit(imgs, (img) => {
      const grand = Math.round(img.dataset.grand * k);
      return grand ? reduire(img.getAttribute('src'), grand, grand, 0.8) : reduire(img.getAttribute('src'), 320, 180, 0.9);
    });
    if (textes.reduce((t, x) => t + (x?.length ?? 0), 0) <= poids) break;
  }
  imgs.forEach((img, i) => {
    if (!textes[i]) return void img.remove();
    img.removeAttribute('src');
    delete img.dataset.grand;
    img.dataset.src = poser(textes[i]);
  });
  return textes.reduce((t, x) => t + (x?.length ?? 0), 0);
}

/**
 * « Ma collection » dans un seul fichier, à consulter seulement. Elle s'ouvre partout, sans ColleMon ni internet.
 * `scelles` : les items scellés à joindre, ou rien. `monter(visuels)` rend les morceaux de la page ; vitrine.js les range et les filtre chez l'ami. Sans JavaScript, les cartes restent visibles.
 */
export async function composerPage(rows, { numero, avancer, scelles, monter }) {
  // Les images ne sont écrites que dans le fichier final : ici, un simple numéro les remplace.
  const contenus = [];
  const poser = (donnees) => String(contenus.push(donnees) - 1);
  const pris = scelles ? await embarquer(scelles, poser, rows.length ? 3e6 : POIDS) : 0; // le reste est pour les cartes
  const logos = Math.max(0, new Set(rows.map((r) => r.mainSetId)).size - 12) * 22e3; // au-delà d'une douzaine de séries, leurs logos comptent aussi
  const images = await encoder(rows, numero, avancer, POIDS - pris - logos);
  const visuels = images.map(({ src, forme, genre }) => {
    const el = document.createElement('span');
    el.className = `visuel${genre === 'carte' ? '' : ' en-boitier'}`;
    const img = document.createElement('img');
    img.dataset.src = poser(src);
    img.alt = '';
    if (genre === 'boitier') {
      const boite = document.createElement('span');
      boite.className = 'boitier';
      boite.style.cssText = `--forme: ${forme}`;
      boite.append(img);
      el.append(boite);
    } else { if (genre === 'photo') img.className = 'photo-boitier'; el.append(img); }
    return el;
  });
  const [{ titre, description, entete, zone, reserve, donnees }, style, script] = await Promise.all([monter(visuels), ...['/style.css', '/vitrine.js'].map((x) => fetch(x).then((r) => r.text()))]);
  const marque = document.querySelector('.marque').cloneNode(true);
  const tout = document.createElement('div');
  tout.append(marque, entete, zone, reserve);
  await embarquer(tout, poser);
  const ecrire = (html) => html.replace(/data-src="(\d+)"/g, (_, n) => `src="${contenus[n]}"`);
  const racine = document.documentElement;
  const icone = contenus[marque.querySelector('img')?.dataset.src];
  return new Blob([`<!doctype html>
<html lang="fr" data-theme="${sur(racine.dataset.theme)}" style="${sur(racine.getAttribute('style') ?? '')}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${sur(titre)}</title>
<meta name="robots" content="noindex"><meta name="description" content="${sur(description)}"><meta property="og:title" content="${sur(titre)}"><meta property="og:description" content="${sur(description)}"><meta name="theme-color" content="${sur(document.querySelector('meta[name=theme-color]').content)}">${icone ? `<link rel="icon" href="${icone}">` : ''}
<style>${style}</style></head><body class="vitrine"><header class="reliure"><span class="marque">${ecrire(marque.innerHTML)}</span></header>
<main><div id="volets"></div>${ecrire(entete.outerHTML)}<div id="commandes"></div>${ecrire(zone.outerHTML)}</main><dialog id="zoom" aria-label="Image agrandie"></dialog>
<template id="reserve">${ecrire(reserve.innerHTML)}</template><script type="application/json" id="donnees">${JSON.stringify(donnees).replaceAll('<', '\\u003c')}</script>
<script>${script}</script></body></html>`], { type: 'text/html' });
}

/** Rend la mémoire prise par les images une fois le partage fermé. */
export function oublier() { images.clear(); reduites.clear(); encodees = null; }
