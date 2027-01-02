// Le service en ligne des comptes et du classement : un projet Firebase qui appartient à l'utilisateur. Ces trois valeurs sont publiques par nature, ce ne sont pas des mots de passe ; ce qui protège les fiches, ce sont les règles (telephone/joueurs.rules).
// Remis à `null`, l'endroit « Joueurs » disparaît et rien ne part en ligne.
/** { apiKey, authDomain, projectId } */
export const CONFIG = { apiKey: 'AIzaSyC0b_2r92aS-OdrLlJ_kOII_lTwHf3Zh7g', authDomain: 'collemon-5a9eb.firebaseapp.com', projectId: 'collemon-5a9eb' };

/** Les adresses que la page a le droit de joindre pour cela, et aucune autre. */
export const ACCES = CONFIG ? {
  script: 'https://apis.google.com',
  frame: CONFIG.essai?.auth ?? `https://${CONFIG.authDomain}`,
  connect: CONFIG.essai ? `${CONFIG.essai.auth} ${CONFIG.essai.fiches}` : 'https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com',
} : null;
