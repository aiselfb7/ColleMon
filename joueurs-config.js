// Le service en ligne des comptes et du classement : un projet Firebase qui appartient à l'utilisateur. Ces trois valeurs sont publiques par nature, ce ne sont pas des mots de passe ; ce qui protège les fiches, ce sont les règles (telephone/joueurs.rules).
// `null` : il n'y a pas encore de projet, l'onglet « Classement » n'apparaît pas et rien ne part en ligne.
/** { apiKey, authDomain, projectId } */
export const CONFIG = null;

/** Les adresses que la page a le droit de joindre pour cela, et aucune autre. */
export const ACCES = CONFIG ? {
  script: 'https://apis.google.com',
  frame: CONFIG.essai?.auth ?? `https://${CONFIG.authDomain}`,
  connect: CONFIG.essai ? `${CONFIG.essai.auth} ${CONFIG.essai.fiches}` : 'https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com',
} : null;
