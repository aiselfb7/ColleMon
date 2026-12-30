// Calculs du panier pour PSA. Même code pour chaque ligne et pour le total : les colonnes s'additionnent toujours.

/**
 * Une carte de l'envoi, pour tous ses exemplaires, avec la note `note` (celle espérée sinon).
 * Sans prix de revente ou sans prix loose, `gain` est null, et les frais sont ceux du tarif le plus bas.
 */
export function ligneEnvoi(r, minFee, note = r.hope) {
  const vente = r.notes[note];
  const frais = (vente?.fee ?? minFee) * r.qty;
  const loose = r.loose === null ? null : r.loose * r.qty;
  const valeur = vente ? vente.amount * r.qty : null;
  return { frais, loose, valeur, gain: valeur === null || loose === null ? null : valeur - loose - frais };
}

/**
 * Tout l'envoi. `colis` : prix de l'aller et du retour. `cout` : ce que l'on paie.
 * Une carte sans prix compte dans le coût, jamais dans ce que l'envoi rapporte : le gain n'est pas embelli. `sans` : leur nombre.
 */
export function bilanEnvoi(rows, minFee, colis = 0, note) {
  const total = { cartes: 0, frais: 0, valeur: 0, loose: 0, sans: 0 };
  for (const r of rows) {
    const l = ligneEnvoi(r, minFee, note);
    total.cartes += r.qty;
    total.frais += l.frais;
    if (l.gain === null) total.sans += r.qty;
    else { total.valeur += l.valeur; total.loose += l.loose; }
  }
  const cout = total.cartes ? total.frais + colis : 0;
  return { ...total, cout, gain: total.valeur - total.loose - cout };
}
