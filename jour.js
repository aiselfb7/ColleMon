// Les trois informations du jour sur « Mon profil » : les mêmes toute la journée, d'autres le lendemain.

/** Un nombre tiré d'un texte, toujours le même pour le même texte : de quoi mélanger sans hasard. */
function melange(texte) {
  let n = 2166136261;
  for (const c of texte) n = Math.imul(n ^ c.codePointAt(0), 16777619);
  n = Math.imul(n ^ (n >>> 15), 2246822507);
  return (n ^ (n >>> 13)) >>> 0;
}

/**
 * `titres` : les informations possibles. `memoire` : ce que la fonction a rendu la dernière fois, ou null.
 * Chacune passe une fois avant qu'une autre revienne, et celles du jour d'avant ne reviennent que s'il n'y en a pas assez.
 */
export function infosDuJour(titres, memoire, date, combien = 3) {
  const meme = memoire?.date === date;
  const hier = (meme ? memoire.hier : memoire?.jour) ?? [];
  const vues = memoire?.vues ?? [];
  const jour = meme ? memoire.jour.filter((t) => titres.includes(t)) : [];
  const rang = (t) => (hier.includes(t) ? 2 : vues.includes(t) ? 1 : 0);
  const ajoutees = titres.filter((t) => !jour.includes(t)).sort((a, b) => rang(a) - rang(b) || melange(date + a) - melange(date + b)).slice(0, combien - jour.length);
  jour.push(...ajoutees);
  const recommence = ajoutees.some((t) => rang(t) > 0); // tout est passé : un nouveau tour commence
  return { date, jour, hier, vues: recommence ? jour : [...new Set([...vues, ...jour])] };
}
