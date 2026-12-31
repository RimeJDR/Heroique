/**
 * Les macros du jeu : des raccourcis pour la barre du bas. Chaque macro du compendium « Macros du jeu » tient en une ligne,
 * `game.heroique.macros.<nom>()`. Une Carte de Pouvoir ou un Équipement glissé sur la barre y devient une macro qui ouvre son jet.
 */
import { ID, COMPETENCES, BRANCHES } from "./config.mjs";
import { demanderJet, demanderJetAdversaire, encaisser } from "./des.mjs";
import * as relais from "./relais.mjs";
import * as plateau from "./plateau.mjs";
import * as creationGuidee from "./creation.mjs";
import * as image from "./image/fenetre.mjs";

const CLASSES_FENETRE = ["hq-fenetre", "themed", "theme-light"];
const echappe = texte => foundry.utils.escapeHTML(String(texte ?? ""));

/** Celui que l'utilisateur fait agir : le jeton qu'il a sélectionné, sinon son personnage. */
export function monActeur({ muet = false } = {}) {
  const choisi = canvas?.tokens?.controlled?.[0]?.actor;
  const acteur = choisi?.isOwner && ["heros", "adversaire"].includes(choisi.type) ? choisi : (game.user.character ?? null);
  if (!acteur && !muet) ui.notifications.warn("Qui agit ? Sélectionnez un jeton, ou demandez au MJ de vous attribuer un personnage.");
  return acteur;
}

/** Un jet de Compétence. Sans Compétence donnée, une fenêtre la demande. Pour un adversaire : son jet de réserve. */
export async function competence(cle = "") {
  const acteur = monActeur();
  if (!acteur) return null;
  if (acteur.type === "adversaire") return demanderJetAdversaire(acteur);
  if (!(cle in COMPETENCES)) {
    const reponse = await foundry.applications.api.DialogV2.input({
      classes: CLASSES_FENETRE, window: { title: `${acteur.name} · Jet de Compétence` }, position: { width: 420 }, rejectClose: false, ok: { label: "Continuer" },
      content: `<div class="hq-jet hq-jet-simple"><div class="hq-jet-bloc"><span class="hq-label">Quelle Compétence ?</span><select name="competence">${Object.values(BRANCHES).map(b => `<optgroup label="${echappe(b.nom)}">${b.competences.map(c => `<option value="${c}">${COMPETENCES[c]} ${acteur.system.competences?.[c] ?? 0}</option>`).join("")}</optgroup>`).join("")}</select></div></div>`
    });
    if (!reponse) return null;
    cle = reponse.competence;
  }
  return demanderJet(acteur, { competence: cle });
}

/** Une Réaction : « esquive », « parade », « reception » ou « encaisser ». */
export async function reaction(laquelle = "esquive") {
  const acteur = monActeur();
  if (!acteur) return null;
  if (acteur.type === "adversaire") return demanderJetAdversaire(acteur, { reaction: true });
  return laquelle === "encaisser" ? encaisser(acteur) : demanderJet(acteur, { reaction: ["esquive", "parade", "reception"].includes(laquelle) ? laquelle : "esquive" });
}

/** Le jet d'une Carte de Pouvoir ou d'un Équipement, d'après son identifiant universel. */
export async function objet(uuid) {
  const document = await fromUuid(uuid);
  const acteur = document?.parent;
  if (!document || !acteur) return ui.notifications.warn("Cette Carte n'est plus sur une fiche : la macro n'a plus rien à lancer.");
  if (!acteur.isOwner) return ui.notifications.warn(`Seul le joueur de ${acteur.name} peut utiliser ${document.name}.`);
  if (acteur.type === "adversaire") return demanderJetAdversaire(acteur);
  return demanderJet(acteur, document.type === "pouvoir" ? { pouvoir: document } : { equipement: document });
}

/** Fin de son tour : passer le relais. */
export const passerLeRelais = () => relais.passer();
/** MJ : ouvrir le combat (désigner qui commence), ou finir la scène d'action. */
export const sceneAction = () => plateau.basculerSceneAction();
/** MJ : fin de Scène, de Séance ou de scénario. */
export const finir = () => plateau.finir();
/** La création guidée du héros. */
export const creation = () => { const acteur = monActeur(); return acteur?.type === "heros" ? creationGuidee.ouvrir(acteur) : (acteur ? ui.notifications.warn("La création guidée est celle d'un héros.") : null); };
/** La fenêtre « Image et jeton ». */
export const imageEtJeton = () => { const acteur = monActeur(); return acteur ? image.ouvrir(acteur) : null; };

/** Une Carte ou un Équipement porté par un personnage, glissé sur la barre des macros : il y devient un raccourci vers son jet. */
async function auDepot(donnees, emplacement) {
  const document = await fromUuid(donnees.uuid);
  if (!document?.parent || !["pouvoir", "equipement"].includes(document.type)) return ui.notifications.info("Seule une Carte de Pouvoir ou un Équipement porté par un personnage devient une macro de jet.");
  const commande = `game.heroique.macros.objet("${document.uuid}");`;
  const Macro_ = CONFIG.Macro.documentClass;
  const macro = game.macros.find(m => m.command === commande && m.isOwner) ?? await Macro_.create({ name: `${document.name} · ${document.parent.name}`, type: "script", img: document.img, command: commande, flags: { [ID]: { objet: document.uuid } } });
  await game.user.assignHotbarMacro(macro, emplacement);
}

export function brancher() {
  Hooks.on("hotbarDrop", (barre, donnees, emplacement) => {
    if (donnees?.type !== "Item" || !donnees.uuid || !/\.Item\./.test(donnees.uuid) || !/^(Actor|Scene)\./.test(donnees.uuid)) return;
    auDepot(donnees, emplacement).catch(erreur => console.error("Héroïque | Macro d'une Carte", erreur));
    return false;
  });
}
