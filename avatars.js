// Photo de profil : des dessins au choix, ou une image recadrée dans un rond.
import { DESSINS_LOGO, ouvrirImage, transparente } from './logos.js';

const NOIR = '#222a35';
const BLANC = '#f3efe6';
const yeux = (x1, x2, y, r = 2.4) => `<circle cx="${x1}" cy="${y}" r="${r}" fill="${NOIR}"/><circle cx="${x2}" cy="${y}" r="${r}" fill="${NOIR}"/>`;
const sourire = (x, y, l = 3) => `<path d="M${x - l} ${y}q${l} ${l} ${l * 2} 0" fill="none" stroke="${NOIR}" stroke-width="1.800" stroke-linecap="round"/>`;

// Chaque dessin occupe un carré de 64 : les bords disparaissent dans le rond.
const PERSONNAGES = {
  dresseur: ['Dresseur', `<path d="M10 66c1-13 10-18 22-18s21 5 22 18z" fill="#3b6fb5"/><path d="M27 42h10v8c-2 4-8 4-10 0z" fill="#d99a6c"/><circle cx="32" cy="33" r="13" fill="#f0b98a"/><path d="M18 34c-2-15 5-21 14-21s16 6 14 21l-3-7H21z" fill="#4a2f22"/><path d="M17 27c0-11 7-16 15-16s15 5 15 16z" fill="#d8453d"/><path d="M29 11.500h6l1.500 15.500h-9z" fill="${BLANC}"/><path d="M15 27.500c9-3 25-3 34 0 2 1 1 3-1 3-10-2.500-22-2.500-32 0-2 0-3-2-1-3z" fill="#a92f2b"/>${yeux(27, 37, 36)}${sourire(32, 40.5)}`],
  dresseuse: ['Dresseuse', `<path d="M16 30c-3 14-4 22-8 27 7 1 12-2 14-6h20c2 4 7 7 14 6-4-5-5-13-8-27z" fill="#8a4a2b"/><path d="M12 66c1-12 9-17 20-17s19 5 20 17z" fill="#2f9c8f"/><path d="M27 42h10v8c-2 4-8 4-10 0z" fill="#c98a5e"/><circle cx="32" cy="33" r="13" fill="#e6ab7d"/><path d="M18 33c-1-13 5-20 14-20s15 7 14 20c-3-3-5-6-6-10-5 4-14 7-22 10z" fill="#8a4a2b"/><path d="M42 15l9-4v9zM42 15l-7-5-1 8z" fill="#f4c542"/><circle cx="42" cy="15.500" r="2.600" fill="#d99a1e"/>${yeux(27, 37, 36)}${sourire(32, 40.5)}`],
  capsule: ['Capsule', `<circle cx="32" cy="32" r="21" fill="${BLANC}"/><path d="M11 32a21 21 0 0 1 42 0z" fill="#d8453d"/><path d="M11 32h42" stroke="${NOIR}" stroke-width="5"/><circle cx="32" cy="32" r="21" fill="none" stroke="${NOIR}" stroke-width="3.500"/><circle cx="32" cy="32" r="6.500" fill="${BLANC}" stroke="${NOIR}" stroke-width="3.500"/>`],
  oeuf: ['Œuf', `<path d="M32 10c10 0 17 14 17 25s-7 18-17 18-17-7-17-18 7-25 17-25z" fill="${BLANC}"/><path d="M16 31l6 4 5-5 5 5 5-5 5 5 6-4c.700 2.700 1 5 .900 7l-6 4-6-4-5 4.500-5-4.500-6 4-6-4c-.200-2 .100-4.300 1-7z" fill="#4fae7b"/><circle cx="27" cy="20" r="2.800" fill="#e58a4a"/><circle cx="38" cy="23" r="2.200" fill="#e58a4a"/><circle cx="33" cy="47" r="2.600" fill="#e58a4a"/>`],
  renard: ['Renard', `<path d="M13 10l14 9-11 14zM51 10L37 19l11 14z" fill="#c95a22"/><path d="M16.500 15.500l7 5-5.500 7zM47.500 15.500l-7 5 5.500 7z" fill="${NOIR}"/><path d="M32 17c13 0 20 9 20 16 0 9-14 20-20 20S12 42 12 33c0-7 7-16 20-16z" fill="#ec7f37"/><path d="M12 34c7-1 14 2 20 12 6-10 13-13 20-12-1 8-14 19-20 19S13 42 12 34z" fill="${BLANC}"/>${yeux(24, 40, 32, 2.800)}<path d="M28.500 45h7L32 49.500z" fill="${NOIR}"/>`],
  dragon: ['Dragon', `<path d="M17 24C11 20 9 13 11 7c5 3 10 6 13 11zM47 24c6-4 8-11 6-17-5 3-10 6-13 11z" fill="#f1d9a0"/><path d="M32 14c12 0 18 8 18 18 0 6-3 9-6 12-2 6-6 10-12 10s-10-4-12-10c-3-3-6-6-6-12 0-10 6-18 18-18z" fill="#3f9e8a"/><path d="M32 12l4 7h-8zM32 20l3 6h-6z" fill="#e5604b"/><ellipse cx="32" cy="45" rx="10.500" ry="7.500" fill="#79c9ae"/><circle cx="28" cy="43" r="1.500" fill="${NOIR}"/><circle cx="36" cy="43" r="1.500" fill="${NOIR}"/><path d="M26 48.500q6 3 12 0" fill="none" stroke="${NOIR}" stroke-width="1.800" stroke-linecap="round"/><path d="M19.500 28l8 3.500M44.500 28l-8 3.500" stroke="${NOIR}" stroke-width="2.200" stroke-linecap="round"/>${yeux(24.500, 39.500, 33.500, 2.600)}`],
  fantome: ['Fantôme', `<path d="M32 10c12 0 18 9 18 21v22c-3 2-5-3-8-2s-3 4-6 4-2-3-4-3-1 3-4 3-3-3-6-4-5 4-8 2V31c0-12 6-21 18-21z" fill="#7b63b8"/><path d="M20 27l9 4c0 5-8 5-9-4zM44 27l-9 4c0 5 8 5 9-4z" fill="${BLANC}"/><circle cx="25.500" cy="31" r="1.500" fill="${NOIR}"/><circle cx="38.500" cy="31" r="1.500" fill="${NOIR}"/><path d="M22 39c5 4 15 4 20 0-1 7-5 9-10 9s-9-2-10-9z" fill="${NOIR}"/><path d="M26 41l2 3 2-2.300zM38 41l-2 3-2-2.300z" fill="${BLANC}"/>`],
  chouette: ['Chouette', `<path d="M15 12c5 0 8 3 17 3s12-3 17-3c0 5 3 10 3 20 0 13-8 22-20 22S12 45 12 32c0-10 3-15 3-20z" fill="#8c6548"/><path d="M32 32c7 0 12 5 12 12-2 6-6 10-12 10s-10-4-12-10c0-7 5-12 12-12z" fill="#d9b88c"/><circle cx="23.500" cy="28" r="8.500" fill="${BLANC}"/><circle cx="40.500" cy="28" r="8.500" fill="${BLANC}"/>${yeux(24.500, 39.500, 28, 4)}<circle cx="26" cy="26.500" r="1.300" fill="#fff"/><circle cx="41" cy="26.500" r="1.300" fill="#fff"/><path d="M28.500 33h7L32 39z" fill="#eda33a"/><path d="M27 45l2.500 2.500L32 45l2.500 2.500L37 45" fill="none" stroke="#8c6548" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/>`],
};
export const AVATARS = [...Object.entries(PERSONNAGES), ...Object.entries(DESSINS_LOGO)].map(([id, [nom]]) => [id, nom]);

/** Un personnage se pose sur la couleur choisie ; un symbole prend cette couleur, sur fond sombre. */
export function dessinAvatar(id, couleur) {
  const [fond, trait] = PERSONNAGES[id] ? [couleur, PERSONNAGES[id][1]] : [NOIR, `<g transform="translate(32 32) scale(.8) translate(-32 -32)">${(DESSINS_LOGO[id] ?? DESSINS_LOGO.etoile)[1](couleur)}</g>`];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="${fond}"/>${trait}</svg>`;
}

/** Taille de l'image par rapport au rond : elle le couvre toujours en entier. */
const emprise = ({ z, r }) => [Math.max(1, r) * z, Math.max(1, 1 / r) * z];

/** Garde le rond à l'intérieur de l'image. */
export function borner(cadre) {
  const [l, t] = emprise(cadre);
  const tenir = (v, taille) => Math.min(1 - 0.5 / taille, Math.max(0.5 / taille, v));
  return { ...cadre, x: tenir(cadre.x, l), y: tenir(cadre.y, t) };
}

/** Déplacement du doigt ou de la souris, en part du rond. */
export function glisser(cadre, dx, dy) {
  const [l, t] = emprise(cadre);
  return borner({ ...cadre, x: cadre.x - dx / l, y: cadre.y - dy / t });
}

/** Place l'image dans son rond, à toutes les tailles. */
export function cadrer(img, cadre) {
  const [l, t] = emprise(cadre);
  Object.assign(img.style, { width: `${l * 100}%`, height: `${t * 100}%`, left: `${(0.5 - cadre.x * l) * 100}%`, top: `${(0.5 - cadre.y * t) * 100}%` });
}

/** Image choisie, réduite pour rester légère : { blob, r }. */
export async function fabriquerPhoto(fichier) {
  const image = await ouvrirImage(fichier);
  const detouree = transparente(image);
  const k = Math.min(1, (detouree ? 700 : 1200) / Math.max(image.naturalWidth, image.naturalHeight));
  const toile = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(image.naturalWidth * k)), height: Math.max(1, Math.round(image.naturalHeight * k)) });
  const c = toile.getContext('2d');
  c.imageSmoothingQuality = 'high';
  c.drawImage(image, 0, 0, toile.width, toile.height);
  const blob = await new Promise((r) => toile.toBlob(r, detouree ? 'image/png' : 'image/jpeg', 0.9));
  if (!blob) throw new Error('Cette image est trop grande pour être lue.');
  return { blob, r: Math.min(20, Math.max(0.05, toile.width / toile.height)) };
}
