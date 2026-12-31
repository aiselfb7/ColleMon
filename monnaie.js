// La monnaie du simulateur, le ColleDollar : elle ne vaut rien en vrai. Une carte y coûte autant de ColleDollars que d'euros sur le marché.
export const SIGNE = 'C$';

/** « 12,50 C$ » ; `centimes` : combien de chiffres après la virgule. */
export const dollars = (n, centimes = 2) => `${n.toLocaleString('fr-FR', { minimumFractionDigits: centimes, maximumFractionDigits: centimes })}\u00a0${SIGNE}`;
/** « 5 C$ », « 7,50 C$ » : sans centimes quand il n'y en a pas. */
export const montant = (n) => dollars(n, Number.isInteger(n) ? 0 : 2);
