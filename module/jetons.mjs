/**
 * Les États sur les jetons : chaque État d'une fiche s'affiche en icône sur ses jetons, par les effets de statut de Foundry.
 * La fiche fait foi : le poste du MJ tient les icônes à jour d'après elle. Dans l'autre sens, cocher ou décocher une icône
 * dans le menu d'un jeton pose ou retire l'État sur la fiche.
 * Un personnage mis hors de combat voit aussi cesser les effets qu'il maintenait (III.D.2).
 */
import { ID, ETATS } from "./config.mjs";
import { maintenus, acteurDepuis } from "./effets.mjs";

const PREFIXE = "hq-";
const HORS = `${PREFIXE}hors`;
/** Une icône de Foundry par État. */
const ICONES = {
  aveugle: "icons/svg/blind.svg", assourdi: "icons/svg/deaf.svg", aTerre: "icons/svg/falling.svg", agrippe: "icons/svg/net.svg", entrave: "icons/svg/trap.svg",
  paralyse: "icons/svg/paralysis.svg", etourdi: "icons/svg/daze.svg", gele: "icons/svg/frozen.svg", chute: "icons/svg/falling.svg", charme: "icons/svg/aura.svg",
  terrorise: "icons/svg/terror.svg", domine: "icons/svg/eye.svg", desoriente: "icons/svg/stoned.svg", endormi: "icons/svg/sleep.svg", malade: "icons/svg/biohazard.svg",
  invisible: "icons/svg/invisible.svg", vulnerable: "icons/svg/downgrade.svg", enflamme: "icons/svg/fire.svg", noyade: "icons/svg/degen.svg", empoisonne: "icons/svg/poison.svg"
};

/** Les statuts du jeu, à la place de ceux de Foundry : les vingt États, et « Hors de combat ». Du calcul pur. */
export function statuts() {
  return [...Object.entries(ETATS).map(([cle, e]) => ({ id: `${PREFIXE}${cle}`, name: e.nom, img: ICONES[cle] ?? "icons/svg/aura.svg" })), { id: HORS, name: "Hors de combat", img: "icons/svg/unconscious.svg" }];
}

/** Les statuts que la fiche demande : un par État connu, et « Hors de combat ». Du calcul pur. */
export function statutsVoulus(systeme) {
  const voulus = new Set();
  for (const e of systeme.etats ?? []) {
    const cle = Object.keys(ETATS).find(c => ETATS[c].nom === e.nom);
    if (cle) voulus.add(`${PREFIXE}${cle}`);
  }
  if (systeme.energie?.horsDeCombat) voulus.add(HORS);
  return voulus;
}

const enCours = new Set();

/** Met les icônes d'un acteur d'accord avec sa fiche. Sur le poste du MJ. */
export async function synchroniser(acteur) {
  if (!acteur || !["heros", "adversaire"].includes(acteur.type) || typeof acteur.toggleStatusEffect !== "function") return;
  if (enCours.has(acteur.uuid)) return;
  enCours.add(acteur.uuid);
  try {
    const voulus = statutsVoulus(acteur.system);
    for (const statut of statuts()) {
      const actif = acteur.statuses?.has(statut.id) ?? false;
      if (actif !== voulus.has(statut.id)) await acteur.toggleStatusEffect(statut.id, { active: voulus.has(statut.id) });
    }
  } finally { enCours.delete(acteur.uuid); }
}

/** Hors de combat : les effets qu'il maintenait « tant que la cause dure » cessent aussitôt. Sur le poste du MJ. */
export async function cesserLesEffets(acteur) {
  const finis = [];
  for (const objet of acteur.items ?? []) {
    for (const tenu of maintenus(objet)) {
      if (!tenu.libelle.endsWith("Tant que la cause dure")) continue;
      const cible = await acteurDepuis(tenu.reference);
      if (!cible) continue;
      await cible.revoquer(tenu.sorte, { id: tenu.id });
      finis.push(`${tenu.libelle.split(" · ")[0]} sur ${tenu.qui}`);
    }
  }
  if (finis.length) await ChatMessage.implementation.create({ content: `<div class="hq-bandeau"><span class="hq-bandeau-titre">Hors de combat</span><span class="hq-bandeau-texte">${foundry.utils.escapeHTML(`${acteur.token?.name ?? acteur.name} ne maintient plus rien : ${finis.join(", ")}.`)}</span></div>` });
  return finis;
}

const estLeMJ = () => game.user.isGM && game.users.activeGM?.isSelf;
const cleDuStatut = effet => [...(effet.statuses ?? [])].find(s => s.startsWith(PREFIXE) && s !== HORS)?.slice(PREFIXE.length) ?? "";

export function enregistrer() {
  CONFIG.statusEffects = statuts();
  // Le statut « vaincu » de Foundry (suivi de combat) devient « Hors de combat » : l'ancien n'existe plus dans la liste.
  if (CONFIG.specialStatusEffects) CONFIG.specialStatusEffects.DEFEATED = HORS;
}

export function brancher() {
  const sur = fait => (...a) => Promise.resolve().then(() => fait(...a)).catch(erreur => console.error("Héroïque | États sur les jetons", erreur));
  Hooks.on("updateActor", sur(async (acteur, changements) => {
    if (!estLeMJ() || !changements?.system) return;
    if ("etats" in changements.system || "energie" in changements.system || "caracteristiques" in changements.system || "alterations" in changements.system) await synchroniser(acteur);
    if (acteur.system.energie?.horsDeCombat && "energie" in changements.system) await cesserLesEffets(acteur);
  }));
  Hooks.on("createToken", sur(async jeton => { if (estLeMJ()) await synchroniser(jeton.actor); }));
  // Une icône cochée dans le menu du jeton : l'État se pose sur la fiche, avec sa durée habituelle.
  Hooks.on("createActiveEffect", sur(async (effet, options, utilisateur) => {
    const acteur = effet.parent;
    const cle = cleDuStatut(effet);
    if (utilisateur !== game.user.id || !cle || !acteur?.system?.etats || !(cle in ETATS)) return;
    if (acteur.system.etats.some(e => e.nom === ETATS[cle].nom)) return;
    await acteur.poserEffet({ sorte: "etat", etat: ETATS[cle].nom, duree: ETATS[cle].duree }, { source: "Menu du jeton", poseur: game.user.id });
  }));
  // Une icône décochée : l'État quitte la fiche.
  Hooks.on("deleteActiveEffect", sur(async (effet, options, utilisateur) => {
    const acteur = effet.parent;
    const cle = cleDuStatut(effet);
    if (utilisateur !== game.user.id || !cle || !acteur?._source?.system?.etats || !(cle in ETATS)) return;
    const reste = acteur._source.system.etats.filter(e => e.nom !== ETATS[cle].nom);
    if (reste.length !== acteur._source.system.etats.length) await acteur.update({ "system.etats": reste });
  }));
  // À l'ouverture d'une scène, les jetons déjà posés prennent leurs icônes.
  Hooks.on("canvasReady", sur(async () => { if (estLeMJ()) for (const jeton of canvas.scene?.tokens ?? []) await synchroniser(jeton.actor); }));
}
