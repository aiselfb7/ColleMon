// La monnaie du simulateur : des euros pour de faux, qui ne valent rien en vrai. Une carte y coûte le même prix que sur le marché.
export const SIGNE = '€';

/** « 12,50 € » ; `centimes` : combien de chiffres après la virgule. */
export const dollars = (n, centimes = 2) => `${n.toLocaleString('fr-FR', { minimumFractionDigits: centimes, maximumFractionDigits: centimes })}\u00a0${SIGNE}`;
/** « 5 € », « 7,50 € » : sans centimes quand il n'y en a pas. */
export const montant = (n) => dollars(n, Number.isInteger(n) ? 0 : 2);
