/**
 * Le Quartier Général et sa réserve commune : les héros y versent des XP, le groupe y achète ses Modules.
 * Un joueur n'a pas forcément la main sur la fiche du QG, et le QG n'existe pas forcément encore :
 * dans ces deux cas, c'est le poste du MJ qui écrit, et qui crée la fiche au premier versement.
 */
import { ID, pluriel } from "./config.mjs";

const CANAL = `system.${ID}`;
const NOM_PAR_DEFAUT = "Quartier Général";
/**
 * La marque d'un achat d'XP, passée aux écritures pour que le partage MJ / joueurs les laisse passer.
 * Une marque neuve à chaque écriture : Foundry complète l'objet qu'on lui donne (fiche parente, action en cours…),
 * et le resservir ferait échouer l'écriture suivante.
 */
const commeAchat = () => ({ [ID]: { achat: true } });
const echappe = texte => foundry.utils.escapeHTML(String(texte ?? ""));

/** Les Quartiers Généraux du monde. Il n'y en a qu'un d'ordinaire. */
export function quartiers() {
  return game.actors.filter(a => a.type === "qg");
}

/** Un versement est-il possible ? Renvoie la raison du refus, ou une chaîne vide. Du calcul pur. */
export function refusDeVersement(montant, disponible) {
  if (!Number.isInteger(montant) || montant < 1) return "Il faut verser au moins 1 XP.";
  if (montant > disponible) return `Il n'y a que ${pluriel(disponible, "XP", "XP")} à dépenser.`;
  return "";
}

/** Ajoute une ligne à un journal tenu en texte. */
const ligne = (journal, texte) => (journal ? `${journal}\n${texte}` : texte);

/**
 * Verse des XP d'un héros dans la réserve commune.
 * @param {Actor} heros     Le héros qui verse.
 * @param {number} montant  Les XP versés.
 * @param {Actor|null} qg   Le Quartier Général choisi ; aucun : le premier du monde, ou un QG créé pour l'occasion.
 * @returns {Promise<boolean>} Vrai si le versement est fait, ou parti chez le MJ.
 */
export async function verser(heros, montant, qg = null) {
  montant = Math.trunc(Number(montant)) || 0;
  const refus = refusDeVersement(montant, heros._source.system.xp.disponible);
  if (refus) { ui.notifications.warn(refus); return false; }
  const ordre = { action: "verser", heros: heros.uuid, montant, qg: qg?.id ?? "", demandeur: game.user.id };
  if (game.user.isGM || (heros.isOwner && qg?.isOwner)) return executer(ordre);
  if (!game.users.activeGM) { ui.notifications.warn("Il faut un MJ connecté pour verser des XP au Quartier Général."); return false; }
  game.socket.emit(CANAL, ordre);
  return true;
}

/** Fait le versement, chez celui qui a le droit d'écrire sur les deux fiches. Le poste du MJ revérifie tout ce qu'un joueur lui demande. */
async function executer(ordre) {
  const demandeur = game.users.get(ordre.demandeur) ?? game.user;
  const heros = await fromUuid(ordre.heros);
  if (heros?.type !== "heros" || !heros.testUserPermission(demandeur, "OWNER")) return false;
  const montant = Math.trunc(Number(ordre.montant)) || 0;
  const disponible = heros._source.system.xp.disponible;
  if (refusDeVersement(montant, disponible)) return false;
  let qg = ordre.qg ? game.actors.get(ordre.qg) : quartiers()[0];
  if (qg && qg.type !== "qg") return false;
  if (!qg) {
    // Aucun Quartier Général dans ce monde : le MJ le crée, et tous les joueurs peuvent le lire.
    if (!game.user.isGM) return false;
    qg = await Actor.implementation.create({ name: NOM_PAR_DEFAUT, type: "qg", ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER } });
    if (!qg) return false;
  }
  const reserve = qg._source.system.reserve + montant;
  await heros.update({ "system.xp.disponible": disponible - montant, "system.xp.journal": ligne(heros._source.system.xp.journal, `Versé à ${qg.name} (${montant} XP)`) }, commeAchat());
  await qg.update({ "system.reserve": reserve, "system.journal": ligne(qg._source.system.journal, `${heros.name} : ${montant} XP`) }, commeAchat());
  const Message = ChatMessage.implementation;
  await Message.create({
    speaker: Message.getSpeaker({ actor: heros }),
    content: `<div class="hq-carte" style="--c:#FFD21F"><header class="hq-carte-tete"><span class="hq-carte-titres"><span class="hq-carte-titre">Réserve commune</span><span class="hq-carte-sous">${echappe(qg.name)}</span></span></header>
      <div class="hq-carte-corps"><div class="hq-carte-texte"><b>${echappe(heros.name)}</b> verse <b>${pluriel(montant, "XP", "XP")}</b>. La réserve passe à <b>${pluriel(reserve, "XP", "XP")}</b>.</div></div></div>`
  });
  return true;
}

/** Branche le poste du MJ : il fait les versements que les joueurs ne peuvent pas écrire eux-mêmes. */
export function brancher() {
  Hooks.once("ready", () => {
    // Le demandeur est celui que le serveur désigne comme expéditeur, jamais celui que le message prétend être.
    game.socket.on(CANAL, async (ordre, expediteur) => {
      if (ordre?.action !== "verser" || !expediteur || !game.user.isGM || !game.users.activeGM?.isSelf) return;
      try { await executer({ ...ordre, demandeur: expediteur }); } catch (erreur) { console.error("Héroïque | Versement au Quartier Général", erreur); }
    });
  });
}
