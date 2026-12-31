/**
 * Qui voit quoi, qui peut quoi : le partage entre le MJ et les joueurs tient dans ce fichier.
 * Tout y est du calcul pur, sans appel à Foundry, pour que le banc d'essai puisse le contrôler.
 *
 * En deux phrases : le joueur joue sa fiche, le MJ tient le monde. Un joueur voit des adversaires ce que ses héros en voient à la table.
 */

/**
 * Ce qu'un utilisateur voit d'une fiche d'acteur.
 * - "mj"      : tout, notes du MJ comprises.
 * - "joueur"  : c'est sa fiche (droit Propriétaire) : il la lit et il la joue.
 * - "lecture" : il lit toute la fiche d'un héros sans y toucher (droit Observateur).
 * - "apercu"  : le nom, le portrait et la présentation, rien de chiffré. C'est le droit Limité sur un héros,
 *               et tout droit en dessous de Propriétaire sur un adversaire.
 * - "rien"    : la fiche ne s'ouvre pas.
 * @param {{type:string, testUserPermission:Function}} acteur
 * @param {{isGM:boolean}} utilisateur
 */
export function vueDe(acteur, utilisateur) {
  if (utilisateur?.isGM) return "mj";
  const peut = niveau => Boolean(acteur?.testUserPermission?.(utilisateur, niveau));
  if (peut("OWNER")) return "joueur";
  if (acteur?.type === "adversaire") return peut("LIMITED") ? "apercu" : "rien";
  if (peut("OBSERVER")) return "lecture";
  return peut("LIMITED") ? "apercu" : "rien";
}

/** Ce qui se construit sur un héros. Une fois la fiche validée par le MJ, le joueur n'y touche plus qu'en dépensant ses XP. */
export const CHAMPS_CONSTRUITS = ["system.caracteristiques", "system.competences", "system.energie.max", "system.audace.max", "system.resistances"];

/** Ce que seul le MJ écrit, que la fiche soit validée ou non. */
export const CHAMPS_MJ = {
  heros: ["system.validee", "system.notesMJ", "system.xp.total", "system.xp.disponible"],
  adversaire: [],
  qg: ["system.reserve", "system.journal"]
};

/** Sur une Carte ou un objet porté par un héros validé : ce qui le construit. Ses usages, « porté » et le Coup spécial utilisé restent au joueur. */
export const CHAMPS_OBJET = ["system.niveau", "system.effets"];

const couvre = (liste, chemin) => liste.some(c => chemin === c || chemin.startsWith(`${c}.`));

/** Ce champ d'acteur est-il fermé aux joueurs ? */
export function champReserve(chemin, { type = "heros", validee = false } = {}) {
  return couvre(CHAMPS_MJ[type] ?? [], chemin) || (type === "heros" && validee && couvre(CHAMPS_CONSTRUITS, chemin));
}

/** Ce champ d'objet est-il fermé aux joueurs ? Seulement sur la fiche d'un héros validé. */
export function champObjetReserve(chemin, { validee = false } = {}) {
  return validee && couvre(CHAMPS_OBJET, chemin);
}

/**
 * Grise, dans une fiche d'acteur affichée chez un joueur, ce que seul le MJ écrit : les XP, et sur une fiche validée tout ce qui la construit.
 * @param {HTMLElement} element  La fiche.
 * @param {object} fiche         { type, validee }
 * @returns {number} Le nombre de champs et de boutons fermés.
 */
export function fermerAuxJoueurs(element, { type = "heros", validee = false } = {}) {
  let fermes = 0;
  for (const champ of element.querySelectorAll("[name]")) {
    if (champReserve(champ.name, { type, validee })) { champ.disabled = true; fermes++; }
  }
  for (const zone of element.querySelectorAll("[data-champ]")) {
    const ferme = zone.closest("[data-objet]") ? champObjetReserve(zone.dataset.champ, { validee }) : champReserve(zone.dataset.champ, { type, validee });
    if (!ferme) continue;
    for (const bouton of (zone.matches("button") ? [zone] : zone.querySelectorAll("button"))) { bouton.disabled = true; fermes++; }
  }
  if (type === "heros" && validee) {
    for (const bouton of element.querySelectorAll("[data-action='objetCreer'], [data-action='objetSupprimer']")) { bouton.disabled = true; fermes++; }
  }
  return fermes;
}

/** Les boutons d'une carte de jet : ils ne servent qu'au joueur du personnage, ou au MJ. */
export const BOUTONS_DE_JET = "[data-action='hqAudace'], [data-action='hqExceptionnelle'], [data-action='hqCible'], [data-action='hqEffet'], [data-action='hqSoutien'], [data-action='hqCombiner'], [data-action='hqCoupSuivant']";

/** Retire d'une carte du tchat ce qui est au MJ : tout ce qui porte la classe « hq-mj ». Renvoie le nombre d'éléments retirés. */
export function retirerCeQuiEstAuMJ(carte) {
  const reserves = [...carte.querySelectorAll(".hq-mj")];
  for (const reserve of reserves) reserve.remove();
  return reserves.length;
}

/** Retire d'une carte du tchat les boutons dont l'utilisateur ne peut pas se servir, puis la rangée qu'ils laissent vide. */
export function retirerBoutons(carte, selecteur = BOUTONS_DE_JET) {
  const boutons = [...carte.querySelectorAll(selecteur)];
  for (const bouton of boutons) bouton.remove();
  for (const rangee of carte.querySelectorAll(".hq-carte-boutons, .hq-carte-suites")) if (!rangee.children.length) rangee.remove();
  return boutons.length;
}

/** Retire un champ d'une mise à jour, qu'elle soit écrite à plat ("system.xp.total") ou déployée ({ system: { xp: { total } } }). */
function retirer(changements, chemin) {
  let retire = false;
  for (const cle of Object.keys(changements)) {
    if (cle === chemin || cle.startsWith(`${chemin}.`)) { delete changements[cle]; retire = true; }
  }
  const morceaux = chemin.split(".");
  let o = changements;
  for (const morceau of morceaux.slice(0, -1)) {
    o = o?.[morceau];
    if (o === null || typeof o !== "object") return retire;
  }
  const dernier = morceaux.at(-1);
  if (Object.hasOwn(o, dernier)) { delete o[dernier]; retire = true; }
  return retire;
}

/**
 * Retire d'une mise à jour ce que son auteur n'a pas le droit d'écrire. Le MJ écrit tout ; un achat d'XP passe, car c'est le geste prévu.
 * @param {object} changements  La mise à jour, modifiée sur place.
 * @param {object} qui          { type, validee, mj, achat, objet } ; `objet` pour une Carte ou un Équipement porté par un héros.
 * @returns {string[]} Les champs retirés.
 */
export function filtrer(changements, { type = "heros", validee = false, mj = false, achat = false, objet = false } = {}) {
  if (mj || achat) return [];
  const fermes = objet ? (validee ? CHAMPS_OBJET : []) : [...(CHAMPS_MJ[type] ?? []), ...(type === "heros" && validee ? CHAMPS_CONSTRUITS : [])];
  return fermes.filter(chemin => retirer(changements, chemin));
}

/** Qui peut révoquer un effet : le MJ, et celui qui l'a posé. Un effet sans auteur connu se retire par le joueur de la fiche. */
export function peutRevoquer(effet, utilisateur) {
  return Boolean(utilisateur?.isGM) || !effet?.poseur || effet.poseur === utilisateur?.id;
}

/** Qui peut se servir d'une Carte ou d'un objet pour poser un effet : le joueur de son porteur. Sans porteur (compendium, objets du monde), le MJ seul. */
export function peutUtiliser(objet, utilisateur) {
  if (utilisateur?.isGM) return true;
  return Boolean(objet?.parent?.testUserPermission?.(utilisateur, "OWNER"));
}
