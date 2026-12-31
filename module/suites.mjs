/**
 * Les suites d'un jet et d'une attaque, depuis les cartes du tchat :
 * - la Réussite Exceptionnelle (I.B.4), sur un test réussi comme sur les dégâts d'une attaque ;
 * - le test en opposition et le soutien d'une Coopération (I.B.2 et I.B.3) ;
 * - l'Action Combinée (III.F.2) : plusieurs alliés, une seule cible, un seul test dont les réussites se cumulent ;
 * - le retour d'Immortalité, et les Actions spéciales d'un adversaire qui répondent à une Blessure.
 * Ce qui touche la fiche d'un autre passe par le poste du MJ, qui revérifie le droit du demandeur.
 */
import { ID, pluriel } from "./config.mjs";
import { carteJet, totalDe, refusAudace, depenserAudace, demanderJet, demanderJetAdversaire, momentDuCombat } from "./des.mjs";
import { blessuresSubies, contenuDeResolution, poserLesBlessures, choisirLaCible, jetsCombines } from "./combat.mjs";
import { acteurDepuis } from "./effets.mjs";
import { retirerBoutons } from "./droits.mjs";
import * as regles from "./regles.mjs";

const CANAL = `system.${ID}`;
const CLASSES_FENETRE = ["hq-fenetre", "themed", "theme-light"];
const echappe = texte => foundry.utils.escapeHTML(String(texte ?? ""));
const bandeau = (titre, texte) => ChatMessage.implementation.create({ content: `<div class="hq-bandeau"><span class="hq-bandeau-titre">${echappe(titre)}</span><span class="hq-bandeau-texte">${echappe(texte)}</span></div>` });

/* ------------------------------------------------------------------ */
/*  La Réussite Exceptionnelle                                          */
/* ------------------------------------------------------------------ */

/** Sur la carte d'un test réussi : 1 Point d'Audace, et le MJ apprécie l'avantage. */
async function exceptionnelle(message) {
  const j = message.getFlag(ID, "jet");
  if (!j || j.audace || j.exceptionnelle) return;
  const acteur = j.acteur ? await fromUuid(j.acteur) : null;
  if (!acteur?.isOwner || !message.canUserModify(game.user, "update")) return ui.notifications.warn("Seul le joueur qui a fait ce jet peut en faire une Réussite Exceptionnelle.");
  const refus = refusAudace(acteur);
  if (refus) return ui.notifications.warn(refus);
  await depenserAudace(acteur);
  const suite = { ...j, exceptionnelle: true };
  await message.update({ content: carteJet(suite), [`flags.${ID}.jet`]: suite });
}

/** Sur la carte des Blessures : l'attaquant dépense 1 Point d'Audace, ses réussites nettes gagnent leur moitié. */
async function exceptionnelleSurLesDegats(message) {
  const c = message.getFlag(ID, "calcul");
  if (!c || c.exceptionnelle) return;
  const attaquant = c.attaquant ? await fromUuid(c.attaquant) : null;
  if (!attaquant?.isOwner) return ui.notifications.warn("Seul le joueur de l'attaquant peut en faire une Réussite Exceptionnelle.");
  const source = c.source ? game.messages.get(c.source)?.getFlag(ID, "jet") : null;
  if (source?.audace || source?.exceptionnelle) return ui.notifications.warn("Un Point d'Audace a déjà servi sur ce jet.");
  const refus = refusAudace(attaquant);
  if (refus) return ui.notifications.warn(refus);
  return demander({ action: "exceptionnelle", message: message.id });
}

/** Sur le poste du MJ : la Réussite Exceptionnelle s'applique à la cible, et le Point d'Audace part. */
async function executerExceptionnelle(ordre) {
  const demandeur = game.users.get(ordre.demandeur) ?? game.user;
  const message = game.messages.get(ordre.message);
  const c = message?.getFlag(ID, "calcul");
  if (!c || c.exceptionnelle || !c.attaquantHeros || !(c.nettes > 0)) return false;
  const attaquant = c.attaquant ? await fromUuid(c.attaquant) : null;
  if (!attaquant || !(demandeur.isGM || attaquant.testUserPermission(demandeur, "OWNER"))) return false;
  const jetSource = c.source ? game.messages.get(c.source) : null;
  const j = jetSource?.getFlag(ID, "jet");
  if (j?.audace || j?.exceptionnelle || refusAudace(attaquant)) return false;
  const cible = await acteurDepuis(c.cible);
  if (!cible) return false;
  const neuf = { ...c, exceptionnelle: true, ...blessuresSubies({ attaque: c.attaque, defense: c.defense, resistance: c.resistance, bouclier: c.bouclier, exceptionnelle: true }) };
  await poserLesBlessures(cible, neuf, { subies: c.subies, absorbees: c.absorbees });
  await depenserAudace(attaquant);
  // Le jet d'origine ne peut plus recevoir d'autre Point d'Audace.
  if (jetSource && j) await jetSource.update({ [`flags.${ID}.jet`]: { ...j, exceptionnelle: true } });
  await message.update({ content: contenuDeResolution(neuf, cible), [`flags.${ID}.calcul`]: neuf });
  return true;
}

/* ------------------------------------------------------------------ */
/*  Opposition et Coopération                                           */
/* ------------------------------------------------------------------ */

/** Celui que l'utilisateur fait agir : le jeton qu'il a sélectionné, sinon son personnage. */
function monActeur() {
  const choisi = canvas?.tokens?.controlled?.[0]?.actor;
  if (choisi?.isOwner && ["heros", "adversaire"].includes(choisi.type)) return choisi;
  return game.user.character?.type === "heros" ? game.user.character : null;
}

/** « S'opposer » : on lance sa propre réserve contre le jet ; le plus de réussites gagne, l'écart forme les réussites nettes. */
async function opposer(message) {
  const j = message.getFlag(ID, "jet");
  if (!j) return;
  const acteur = monActeur();
  if (!acteur) return ui.notifications.warn("Qui s'oppose ? Sélectionnez son jeton, ou attribuez-vous un personnage.");
  if (acteur.uuid === j.acteur) return ui.notifications.warn("On ne s'oppose pas à son propre jet.");
  const mien = acteur.type === "adversaire" ? await demanderJetAdversaire(acteur) : await demanderJet(acteur, { type: "opposition" });
  if (!mien) return;
  // Le premier jet a pu recevoir un Point d'Audace entre-temps.
  const premier = totalDe(game.messages.get(message.id)?.getFlag(ID, "jet") ?? j);
  const second = totalDe(mien);
  const nomPremier = message.speaker?.alias || j.titre;
  const ecart = Math.abs(premier - second);
  const verdict = ecart ? `<b>${echappe(premier > second ? nomPremier : acteur.name)}</b> l'emporte : <b>${pluriel(ecart, "réussite nette", "réussites nettes")}</b>.` : "<b>Égalité</b> : statu quo.";
  const Message = ChatMessage.implementation;
  await Message.create({
    speaker: Message.getSpeaker({ actor: acteur }),
    ...(j.cache || mien.cache ? { whisper: game.users.filter(u => u.isGM).map(u => u.id) } : {}),
    content: `<div class="hq-carte" style="--c:#8E44AD"><header class="hq-carte-tete"><span class="hq-carte-titres"><span class="hq-carte-titre">Opposition</span><span class="hq-carte-sous">${echappe(nomPremier)} contre ${echappe(acteur.name)}</span></span></header>
      <div class="hq-carte-corps"><div class="hq-carte-texte">${echappe(nomPremier)} : <b>${premier}</b> · ${echappe(acteur.name)} : <b>${second}</b>. ${verdict}</div></div></div>`,
    flags: { [ID]: { opposition: { premier, second, de: j.acteur ?? "", contre: acteur.uuid } } }
  });
}

/** « En soutien » : le jet devient le soutien d'une Coopération ; ses réussites attendent le meneur. */
async function soutenir(message) {
  const j = message.getFlag(ID, "jet");
  if (!j || j.soutien || j.combinee) return;
  if (!message.canUserModify(game.user, "update")) return ui.notifications.warn("Seul le joueur qui a fait ce jet peut le donner en soutien.");
  const suite = { ...j, soutien: true };
  await message.update({ content: carteJet(suite), [`flags.${ID}.jet`]: suite });
}

/* ------------------------------------------------------------------ */
/*  L'Action Combinée                                                   */
/* ------------------------------------------------------------------ */

/** L'Action Combinée encore ouverte : annoncée depuis moins d'une demi-heure, et dont la cible n'est pas encore choisie. */
export function combineeOuverte() {
  const messages = [...(game.messages ?? [])];
  const visees = new Set(messages.map(m => m.getFlag(ID, "attaque")?.combinee).filter(Boolean));
  // Une Action Combinée annoncée puis laissée là ne reste pas ouverte : en scène d'action, elle vaut pour le Tour de Groupe
  // où elle a été annoncée ; hors scène d'action, dix minutes.
  const maintenant = momentDuCombat();
  const enAction = (() => { try { return game.settings.get(ID, "sceneAction") === true; } catch (erreur) { return false; } })();
  const tient = (k, age) => (enAction ? k.moment?.debut === maintenant.debut && k.moment?.numero === maintenant.numero && k.moment?.action === true : k.moment?.action !== true && age < 10 * 60000);
  return messages.filter(m => { const k = m.getFlag(ID, "combinee"); return k && !visees.has(k.id) && tient(k, Date.now() - (m.timestamp ?? Date.now())); }).at(-1) ?? null;
}

/** La carte d'une Action Combinée : qui y a versé quoi, et le total, Coup spécial partagé compris. */
export function carteCombinee(k, { visee = false } = {}) {
  const jets = jetsCombines(k.id);
  const compte = regles.totalCombine(jets);
  const lignes = jets.map(j => `${echappe(j.nomActeur || j.titre)} <b>${regles.reussitesDe(j)}</b>${j.coup ? ` (${echappe(j.coup.nom || "Coup spécial")})` : ""}`).join(" · ");
  const details = [];
  if (compte.doublees) details.push(`${compte.doublees} doublée${compte.doublees > 1 ? "s" : ""} par un Coup spécial`);
  if (compte.partagees) details.push(`dont ${compte.partagees} chez les alliés`);
  return `<div class="hq-carte" style="--c:#E6007E"><header class="hq-carte-tete"><span class="hq-carte-titres"><span class="hq-carte-titre">Action Combinée</span><span class="hq-carte-sous">Annoncée par ${echappe(k.nom)}</span></span><span class="hq-carte-reserve">${jets.length}</span></header>
  <div class="hq-carte-corps">
    <div class="hq-carte-detail">${lignes || "Personne n'a encore lancé."}</div>
    <div class="hq-carte-total"><span class="hq-carte-nombre">${compte.total}</span><span><span class="hq-carte-mot">${compte.total > 1 ? "RÉUSSITES" : "RÉUSSITE"}</span><span class="hq-carte-precision">${echappe(details.join(" · "))}</span></span></div>
    <div class="hq-carte-detail">Une seule cible, un seul test. Chaque allié qui s'y joint lance sa réserve, paie son Énergie, puis clique « Action Combinée » sur son jet. La famille de dégâts est celle que retient ${echappe(k.nom)}.</div>
    ${visee ? `<div class="hq-carte-verdict reussi"><b>Cible choisie</b> · l'Action Combinée est lancée.</div>` : `<div class="hq-carte-boutons"><button type="button" class="hq-bouton" data-action="hqCibleCombinee" data-tooltip="Quand tous ont lancé : la cible unique choisit sa Réaction">Choisir la cible</button></div>`}
  </div>
</div>`;
}

/** « Action Combinée » sur un jet : il ouvre l'action, ou rejoint celle qu'un allié a annoncée. */
async function combiner(message) {
  const j = message.getFlag(ID, "jet");
  if (!j || j.combinee || j.soutien) return;
  const acteur = j.acteur ? await fromUuid(j.acteur) : null;
  if (!acteur?.isOwner || !message.canUserModify(game.user, "update")) return ui.notifications.warn("Seul le joueur qui a fait ce jet peut le verser à une Action Combinée.");
  let ouverte = combineeOuverte();
  let k = ouverte?.getFlag(ID, "combinee") ?? null;
  // Un héros ne verse qu'un jet à une Action Combinée : s'il y est déjà, il en annonce une autre.
  if (k && jetsCombines(k.id).some(x => x.acteur === acteur.uuid)) { k = null; ouverte = null; }
  if (k) {
    const oui = await foundry.applications.api.DialogV2.confirm({
      classes: CLASSES_FENETRE, window: { title: "Action Combinée" }, position: { width: 440 }, rejectClose: false,
      content: `<div class="hq-jet hq-jet-simple"><p class="hq-jet-note">${echappe(k.nom)} a annoncé une Action Combinée. ${echappe(acteur.name)} s'y joint-il ? Ses réussites s'ajoutent au test commun, contre la même cible. « Non » en annonce une nouvelle.</p></div>`
    });
    if (oui === null || oui === undefined) return;
    if (!oui) k = null;
  }
  if (!k) k = { id: foundry.utils.randomID(), acteur: acteur.uuid, nom: acteur.name, titre: `Action Combinée de ${acteur.name}`, famille: j.famille ?? "", portee: -1, cache: false, moment: { ...momentDuCombat(), action: (() => { try { return game.settings.get(ID, "sceneAction") === true; } catch (erreur) { return false; } })() } };
  const suite = { ...j, combinee: k.id, nomActeur: acteur.name };
  await message.update({ content: carteJet(suite), [`flags.${ID}.jet`]: suite });
  if (!ouverte || k.id !== ouverte.getFlag(ID, "combinee")?.id) {
    const Message = ChatMessage.implementation;
    await Message.create({ speaker: Message.getSpeaker({ actor: acteur }), content: carteCombinee(k), flags: { [ID]: { combinee: k } } });
  }
}

/* ------------------------------------------------------------------ */
/*  Après une Blessure                                                  */
/* ------------------------------------------------------------------ */

/** Refait la carte du résultat, si l'utilisateur peut l'écrire. */
async function refaire(message, cible) {
  const c = message.getFlag(ID, "calcul");
  if (c && message.canUserModify(game.user, "update")) await message.update({ content: contenuDeResolution(c, cible) });
}

/** Immortalité : le héros se relève. Autant d'Énergie en Blessures que de retours faits dans la Scène, celui-ci compris ; tout le reste en Énergie Utilisée. */
async function relever(message) {
  const c = message.getFlag(ID, "calcul");
  const cible = c ? await acteurDepuis(c.cible) : null;
  if (!cible?.isOwner) return ui.notifications.warn("Seul le joueur du héros peut le relever.");
  const permis = (cible.system.enVigueur ?? []).filter(x => x.cible === "retours").reduce((t, x) => t + x.valeur, 0);
  const faits = cible.getFlag(ID, "retours") ?? 0;
  if (!cible.system.energie.horsDeCombat || faits >= permis) return ui.notifications.info(`${cible.name} n'a plus de retour pour cette Scène.`);
  const max = cible.system.energie.max;
  const blessures = Math.min(max - 1, faits + 1);
  await cible.update({ "system.energie.blessures": blessures, "system.energie.utilisee": max - blessures, [`flags.${ID}.retours`]: faits + 1 });
  await bandeau("Immortalité", `${cible.name} se relève : retour ${faits + 1} sur ${permis} pour cette Scène. ${pluriel(blessures, "Énergie")} en Blessures, le reste en Énergie Utilisée.`);
  await refaire(message, cible);
}

/** Les deux Actions spéciales qui répondent à une Blessure : Dernier rempart et Second souffle. Au MJ. */
async function speciale(message, laquelle) {
  if (!game.user.isGM) return;
  const c = message.getFlag(ID, "calcul");
  const cible = c ? await acteurDepuis(c.cible) : null;
  if (!cible || cible.type !== "adversaire") return;
  const s = cible.system;
  if (s.actions.value < 1) return ui.notifications.warn(`${cible.name} n'a plus d'Action spéciale pour cette Scène.`);
  const nom = cible.token?.name ?? cible.name;
  if (laquelle === "rempart") {
    if (!s.energie.horsDeCombat) return;
    await cible.update({ "system.energie.blessures": Math.max(0, s.energie.max - 1), "system.energie.utilisee": 0, "system.actions.value": s.actions.value - 1 });
    await bandeau("Action spéciale · Dernier rempart", `${nom} devrait tomber : il reste debout, avec 1 Énergie Disponible.`);
  } else {
    await cible.update({ "system.energie.utilisee": Math.max(0, s.energie.utilisee - 2), "system.actions.value": s.actions.value - 1 });
    await bandeau("Action spéciale · Second souffle", `${nom} reprend son souffle : 2 Énergies Utilisées redeviennent Disponibles.`);
  }
  await refaire(message, cible);
}

/* ------------------------------------------------------------------ */
/*  Le relais par le poste du MJ, et les branchements                   */
/* ------------------------------------------------------------------ */

async function demander(ordre) {
  ordre.demandeur = game.user.id;
  if (game.user.isGM) return executerExceptionnelle(ordre);
  if (!game.users.activeGM) { ui.notifications.warn("Il faut un MJ connecté pour une Réussite Exceptionnelle sur la fiche d'un autre."); return false; }
  game.socket.emit(CANAL, ordre);
  return true;
}

/** Retire un bouton chez qui ne peut pas s'en servir. */
function reserver(html, selecteur, uuid) {
  if (!html.querySelector(selecteur)) return;
  Promise.resolve(uuid ? acteurDepuis(uuid) : null).then(acteur => { if (!acteur?.isOwner) retirerBoutons(html, selecteur); }).catch(() => retirerBoutons(html, selecteur));
}

export function brancher() {
  Hooks.on("renderChatMessageHTML", (message, html) => {
    if (!html?.querySelector) return;
    const sur = (selecteur, fait) => { for (const bouton of html.querySelectorAll(selecteur)) bouton.addEventListener("click", () => Promise.resolve(fait(bouton)).catch(erreur => console.error("Héroïque | Suite d'un jet", erreur))); };
    sur("[data-action='hqExceptionnelle']", () => exceptionnelle(message));
    sur("[data-action='hqOpposer']", () => opposer(message));
    sur("[data-action='hqSoutien']", () => soutenir(message));
    sur("[data-action='hqCombiner']", () => combiner(message));
    sur("[data-action='hqExceptionnelleDegats']", () => exceptionnelleSurLesDegats(message));
    sur("[data-action='hqRelever']", () => relever(message));
    sur("[data-action='hqSpeciale']", bouton => speciale(message, bouton.dataset.speciale));
    // La carte d'une Action Combinée se lit au présent : elle compte les jets versés jusqu'ici.
    const k = message.getFlag(ID, "combinee");
    if (k) {
      const visee = [...game.messages].some(m => m.getFlag(ID, "attaque")?.combinee === k.id);
      const corps = html.querySelector(".message-content") ?? html;
      const carte = corps.querySelector(".hq-carte");
      if (carte) carte.outerHTML = carteCombinee(k, { visee });
      const bouton = html.querySelector("[data-action='hqCibleCombinee']");
      bouton?.addEventListener("click", () => choisirLaCible(message, { combinee: k.id }));
      reserver(html, "[data-action='hqCibleCombinee']", k.acteur);
    }
    const c = message.getFlag(ID, "calcul");
    if (c) {
      reserver(html, "[data-action='hqExceptionnelleDegats']", c.attaquant);
      reserver(html, "[data-action='hqRelever']", c.cible);
    }
  });
  // Un jet versé à une Action Combinée, ou sa cible choisie : la carte de l'action se redessine chez tout le monde.
  const redessiner = message => {
    const id = message.getFlag?.(ID, "jet")?.combinee ?? message.getFlag?.(ID, "attaque")?.combinee;
    if (!id) return;
    for (const m of game.messages) if (m.getFlag(ID, "combinee")?.id === id) { try { ui.chat?.updateMessage?.(m); } catch (erreur) { /* la carte se redessinera au prochain affichage */ } }
  };
  Hooks.on("updateChatMessage", redessiner);
  Hooks.on("createChatMessage", redessiner);
  Hooks.once("ready", () => {
    // Le demandeur est celui que le serveur désigne comme expéditeur.
    game.socket.on(CANAL, async (ordre, expediteur) => {
      if (ordre?.action !== "exceptionnelle" || !expediteur || !game.user.isGM || !game.users.activeGM?.isSelf) return;
      try { await executerExceptionnelle({ ...ordre, demandeur: expediteur }); } catch (erreur) { console.error("Héroïque | Réussite Exceptionnelle", erreur); }
    });
  });
}

export { executerExceptionnelle, opposer, soutenir, combiner, relever, speciale, exceptionnelle, exceptionnelleSurLesDegats };
