// Chargé avant l'affichage, pour que la page n'apparaisse jamais dans le mauvais thème.
// Le thème jaune est écrit dans style.css ; les autres se calculent à partir d'une seule couleur.
const COULEUR_ORIGINE = '#ffc91f';
const BARRE = { sombre: '#151a21', clair: '#dde1e6' }; // barre de titre de la fenêtre, comme l'en-tête
const garde = {
  lire: (nom) => { try { return localStorage.getItem(nom); } catch { return null; } },
  ecrire: (nom, valeur) => { try { localStorage.setItem(nom, valeur); } catch { /* navigation privée : le choix vaut jusqu'à la fermeture */ } },
};

/** Couleur #rrggbb vers clarté, intensité et teinte (OKLCH). */
function versOklch(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(x, y), h: Math.atan2(y, x) };
}

const lineaire = (l, c, h) => {
  const [x, y] = [c * Math.cos(h), c * Math.sin(h)];
  const [p, q, r] = [l + 0.3963377774 * x + 0.2158037573 * y, l - 0.1055613458 * x - 0.0638541728 * y, l - 0.0894841775 * x - 1.291485548 * y].map((v) => v ** 3);
  return [4.0767416621 * p - 3.3077115913 * q + 0.2309699292 * r, -1.2684380046 * p + 2.6097574011 * q - 0.3413193965 * r, -0.0041960863 * p - 0.7034186147 * q + 1.707614701 * r];
};

/** L'inverse. L'intensité baisse s'il le faut, jusqu'à une couleur qu'un écran peut afficher. */
function versHex(l, c, h) {
  let rvb = lineaire(l, c, h);
  while (c > 0 && rvb.some((v) => v < -0.0005 || v > 1.0005)) { c = Math.max(0, c - 0.004); rvb = lineaire(l, c, h); }
  return `#${rvb.map((v) => Math.min(1, Math.max(0, v))).map((v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0')).join('')}`;
}

const luminance = (hex) => { const { l, c, h } = versOklch(hex); const [r, g, b] = lineaire(l, c, h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

/** Toutes les couleurs du site à partir d'une seule, assez contrastées pour rester lisibles quelle qu'elle soit. */
function palette(couleur, theme) {
  const { l, c, h } = versOklch(couleur);
  const k = Math.min(1, c / 0.1); // une couleur grise donne un fond gris
  const ton = (clarte, intensite) => versHex(clarte, intensite * k, h);
  const sombre = theme === 'sombre';
  const clarte = sombre ? Math.max(l, 0.58) : Math.min(l, 0.86);
  const accent = clarte === l ? couleur : versHex(clarte, c, h);
  const fonds = sombre
    ? { fond: ton(0.165, 0.02), entete: ton(0.21, 0.028), panneau: ton(0.225, 0.03), haut: ton(0.285, 0.04), champ: ton(0.19, 0.024), trait: ton(0.325, 0.042), 'trait-fort': ton(0.45, 0.055), encre: ton(0.96, 0.008), discret: ton(0.74, 0.035) }
    : { fond: ton(0.88, 0.02), entete: ton(0.91, 0.014), panneau: ton(0.92, 0.012), haut: ton(0.85, 0.028), champ: ton(0.94, 0.009), trait: ton(0.81, 0.032), 'trait-fort': ton(0.58, 0.05), encre: ton(0.26, 0.025), discret: ton(0.43, 0.04) };
  const texteFonce = luminance(accent) > 0.19;
  return {
    ...fonds, accent, 'accent-vif': versHex(clarte + (texteFonce ? 0.05 : -0.05), c, h), // au survol, s'éloigne de la couleur du texte
    'sur-accent': texteFonce ? ton(0.18, 0.03) : '#ffffff',
    'accent-texte': versHex(sombre ? Math.max(l, 0.76) : Math.min(l, 0.4), c, h), teinte: `${accent}${sombre ? '2b' : '33'}`,
  };
}

const themeChoisi = () => (garde.lire('theme') === 'clair' ? 'clair' : 'sombre');
const couleurChoisie = () => { const c = garde.lire('couleur'); return /^#[0-9a-f]{6}$/.test(c ?? '') ? c : COULEUR_ORIGINE; };

function appliquerTheme(theme = document.documentElement.dataset.theme, couleur = couleurChoisie()) {
  garde.ecrire('theme', theme);
  garde.ecrire('couleur', couleur);
  const racine = document.documentElement;
  racine.dataset.theme = theme;
  racine.removeAttribute('style');
  const couleurs = couleur === COULEUR_ORIGINE ? null : palette(couleur, theme);
  for (const [nom, valeur] of Object.entries(couleurs ?? {})) racine.style.setProperty(`--${nom}`, valeur);
  document.querySelector('meta[name=theme-color]').content = couleurs?.entete ?? BARRE[theme];
}
appliquerTheme(themeChoisi());
