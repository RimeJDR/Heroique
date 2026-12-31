import { ID, COMPETENCES, CARACTERISTIQUES, BRANCHES, brancheDe, MOTIVATIONS, TYPES_POUVOIR, CATEGORIES_EQUIPEMENT, OPTIONS_POUVOIR, DIFFICULTES, RESISTANCES, FAMILLES_DEGATS, mecanismeDe, etatNomme, libelleAlteration, pluriel } from "./config.mjs";
import { BOUTONS_DE_JET, retirerCeQuiEstAuMJ, retirerBoutons } from "./droits.mjs";
import { effetsDe } from "./effets.mjs";
import * as regles from "./regles.mjs";

const echappe = texte => foundry.utils.escapeHTML(String(texte ?? ""));
const signe = n => `${n < 0 ? "−" : "+"}${Math.abs(n)}D6`;
const borne = (n, min, max) => Math.max(min, Math.min(max, Math.trunc(Number(n) || 0)));

/** En scène d'action, toute action ou Réaction coûte au moins 1 Énergie. Hors scène d'action, rien ne se dépense. */
export function enSceneAction() {
  try { return Boolean(game.settings.get(ID, "sceneAction")); } catch (erreur) { return true; }
}

/* ------------------------------------------------------------------ */
/*  Les règles, sans Foundry                                            */
/* ------------------------------------------------------------------ */

/**
 * Dépouille un jet : 4, 5 ou 6 = 1 réussite ; les dés au-delà de la réserve viennent des 6 qui ont explosé.
 * @param {number[]} valeurs  Tous les dés, dans l'ordre du jet.
 * @param {number} reserve    Le nombre de dés lancés au départ.
 */
export function depouiller(valeurs, reserve) {
  const des = valeurs.map((v, i) => ({ v, boum: i >= reserve }));
  const reussites = des.filter(d => d.v >= 4).length;
  return { des, reussites, explosions: des.filter(d => d.boum && d.v >= 4).length, echecExceptionnel: reussites === 0 && valeurs.includes(1) };
}

/** Coup spécial : les réussites sont doublées jusqu'au niveau de la Carte. */
export function bonusCoupSpecial(reussites, niveau) {
  return Math.min(Math.max(0, reussites), Math.max(0, niveau));
}

/**
 * Le calcul d'un jet de héros : la réserve, d'où elle vient, et ce qu'il coûte.
 * Sert à la fenêtre (en direct) comme au lancer : une seule règle pour les deux.
 */
export function calculerJet(e) {
  const reaction = e.type === "reaction";
  const coutOptions = e.pouvoir && e.action && !reaction ? e.options : 0;
  const base = e.action ? 1 : 0;
  const plafond = reaction ? Infinity : e.plafondReste;
  const investiMax = e.action && !reaction ? Math.max(0, Math.min(e.disponible, plafond) - base - coutOptions) : 0;
  const investi = Math.max(0, Math.min(e.investi, investiMax));
  const cout = base + coutOptions + investi;
  const morceaux = [];
  if (e.competenceNom) morceaux.push(`${e.competenceNom} ${e.competence}`);
  if (e.caracteristiqueNom) morceaux.push(`${e.caracteristiqueNom} ${e.caracteristique}`);
  if (e.pouvoir) morceaux.push(`${e.pouvoir.nom} ${e.pouvoir.niveau}`);
  if (investi) morceaux.push(`Énergie ${investi}`);
  if (e.motivation) morceaux.push(`Motivation ${e.motivation}`);
  if (e.soutien) morceaux.push(`Soutiens ${e.soutien}`);
  if (e.etats) morceaux.push(`États −${e.etats}`);
  if (e.alterations) morceaux.push(`Effets ${e.alterations > 0 ? "+" : "−"}${Math.abs(e.alterations)}`);
  if (e.trouble) morceaux.push(`Trouble −${e.trouble}`);
  if (e.bonus) morceaux.push(`Bonus ${e.bonus > 0 ? "+" : "−"}${Math.abs(e.bonus)}`);
  const brut = e.competence + e.caracteristique + (e.pouvoir?.niveau ?? 0) + investi + e.motivation + (e.soutien ?? 0) - e.trouble - (e.etats ?? 0) + (e.alterations ?? 0) + e.bonus;
  const des = Math.max(1, brut);
  // Deux façons d'être à court : plus de jeton Disponible, ou le Plafond d'Audace du tour déjà atteint.
  const sansEnergie = e.action && e.disponible < base + coutOptions;
  const plafondAtteint = e.action && !reaction && !sansEnergie && e.plafondReste < base + coutOptions;
  const alerte = sansEnergie ? "Pas assez d'Énergie Disponible pour cette action." : (plafondAtteint ? "Plafond d'Audace atteint pour ce tour : il repart de zéro au début du prochain." : "");
  return { des, investi, investiMax, cout, coutOptions, detail: morceaux.join(" + ").replace(/\+ (Trouble|Bonus|États|Effets) −/g, "− $1 ").replace(/(Bonus|Effets) \+/g, "$1 "), manque: sansEnergie || plafondAtteint, alerte };
}

/* ------------------------------------------------------------------ */
/*  La carte du tchat                                                   */
/* ------------------------------------------------------------------ */

function faceDe(d) {
  const classe = d.v === 6 ? "six" : (d.v >= 4 ? "reussi" : "rate");
  return `<span class="hq-de ${classe}${d.boum ? " boum" : ""}" aria-label="${d.v}${d.boum ? ", dé d'explosion" : ""}">${d.v}${d.boum ? '<i>BOUM</i>' : ""}</span>`;
}

/**
 * Le mode de jet choisi dans le tchat (public, privé au MJ, à l'aveugle, pour soi) s'applique aux cartes du système :
 * le MJ peut ainsi garder un jet pour lui.
 */
export function appliquerMode(donnees) {
  try {
    const Message = ChatMessage.implementation;
    if (typeof Message.applyMode === "function") Message.applyMode(donnees);
  } catch (erreur) { /* mode de jet indisponible : la carte part en public */ }
  return donnees;
}

/** Les MJ, à qui part un jet caché. */
export function destinatairesMJ() {
  return game.users.filter(u => u.isGM).map(u => u.id);
}

/** Les jets des adversaires sont-ils cachés aux joueurs en ce moment ? C'est la case du tableau des PNJ. */
export function jetsCaches() {
  try { return game.settings.get(ID, "jetsCaches") === true; } catch (erreur) { return false; }
}

/** Les réussites d'un jet, Coup spécial et Point d'Audace compris : la réussite du Point d'Audace se double aussi, dans la limite du niveau. */
export function totalDe(j) {
  return regles.totalDuJet(j);
}

/** Le relais en cours, tel que le réglage du monde le garde : il date le combat et son Tour de Groupe. */
export function momentDuCombat() {
  try { return { debut: Number(game.settings.get(ID, "relais")?.debut) || 0, numero: Number(game.settings.get(ID, "tourDeGroupe")) || 1 }; } catch (erreur) { return { debut: 0, numero: 1 }; }
}

/**
 * Un seul Point d'Audace par Tour de Groupe en scène d'action (hors scène d'action : un seul par test, ce que la carte tient déjà).
 * @returns {string} La raison du refus, ou "" si le héros peut dépenser un point.
 */
export function refusAudace(acteur) {
  if (!acteur || acteur.type !== "heros") return "Seul un héros a des Points d'Audace.";
  if (acteur.system.audace.value < 1) return `${acteur.name} n'a plus de Point d'Audace.`;
  if (!enSceneAction()) return "";
  const m = momentDuCombat();
  const pris = acteur.getFlag(ID, "audaceTour");
  return pris && pris.debut === m.debut && pris.numero === m.numero ? `${acteur.name} a déjà dépensé un Point d'Audace dans ce Tour de Groupe.` : "";
}

/** Dépense le Point d'Audace du héros et note dans quel Tour de Groupe. */
export async function depenserAudace(acteur) {
  await acteur.update({ "system.audace.value": Math.max(0, acteur.system.audace.value - 1), [`flags.${ID}.audaceTour`]: enSceneAction() ? momentDuCombat() : null });
}

/** Le contenu d'une carte de jet, refait à l'identique quand un Point d'Audace s'y ajoute. */
export function carteJet(j) {
  const total = totalDe(j);
  const precisions = [];
  if (j.explosions) precisions.push(`dont ${j.explosions} par explosion`);
  const doublees = regles.doubleesDe(j);
  if (doublees) precisions.push(`${doublees} doublée${doublees > 1 ? "s" : ""} par ${j.coup.nom || "le Coup spécial"}`);
  if (j.audace) precisions.push("+1 par Point d'Audace");
  if (j.chance) precisions.push(`${j.chance > 0 ? "+" : "−"}${Math.abs(j.chance)} par ${j.chancePar || "un coup du sort"}`);
  let verdict = "";
  if (j.type === "simple" && j.difficulte > 0) {
    const reussi = total >= j.difficulte;
    verdict = `<div class="hq-carte-verdict ${reussi ? "reussi" : "rate"}"><b>${reussi ? "Réussi" : "Raté"}</b> · difficulté ${j.difficulte}${DIFFICULTES[j.difficulte] ? ` (${DIFFICULTES[j.difficulte]})` : ""}${reussi && total > j.difficulte ? ` · ${pluriel(total - j.difficulte, "réussite")} en plus` : ""}</div>`;
  }
  if (j.echecExceptionnel && !j.audace) verdict += `<div class="hq-carte-verdict rate"><b>Échec Exceptionnel</b> · aucune réussite et au moins un 1 : le MJ impose une complication sévère.</div>`;
  if (j.exceptionnelle) verdict += `<div class="hq-carte-verdict reussi"><b>Réussite Exceptionnelle</b> · 1 Point d'Audace : un avantage narratif majeur, que le MJ apprécie.</div>`;
  if (j.soutien) verdict += `<div class="hq-carte-verdict reussi"><b>En soutien</b> · ${total ? `+${total}D6 pour le meneur de la Coopération.` : "aucune réussite : rien pour le meneur."}</div>`;
  if (j.combinee) verdict += `<div class="hq-carte-verdict reussi"><b>Action Combinée</b> · ces réussites s'ajoutent au test commun.</div>`;
  if (j.conditions) verdict += `<div class="hq-carte-detail">${echappe(j.conditions)}</div>`;
  if (j.rapide) verdict += `<div class="hq-carte-detail"><b>Attaque rapide</b> · coup ${j.rapide.n} sur ${j.rapide.max}. Chaque coup se résout à part et coûte son Énergie.</div>`;
  const boutons = [];
  const reussi = j.type === "simple" && j.difficulte > 0 && total >= j.difficulte;
  if (j.heros && !j.audace && !j.exceptionnelle) boutons.push(`<button type="button" class="hq-bouton violet" data-action="hqAudace" data-tooltip="Dépenser 1 Point d'Audace : +1 réussite">Point d'Audace</button>`);
  if (j.heros && !j.audace && !j.exceptionnelle && reussi) boutons.push(`<button type="button" class="hq-bouton violet" data-action="hqExceptionnelle" data-tooltip="Dépenser 1 Point d'Audace : le test réussi devient une Réussite Exceptionnelle">Réussite Exceptionnelle</button>`);
  if (j.type !== "reaction" && !j.soutien && !j.combinee) boutons.push(`<button type="button" class="hq-bouton" data-action="hqCible" data-tooltip="Cette action vise quelqu'un : la cible choisit sa Réaction">Choisir la cible</button>`);
  if (j.rapide && j.rapide.n < j.rapide.max && !j.rapide.suite) boutons.push(`<button type="button" class="hq-bouton jaune" data-action="hqCoupSuivant" data-tooltip="Attaque rapide : le coup suivant, 1 Énergie de plus">Coup suivant (${j.rapide.n + 1} sur ${j.rapide.max})</button>`);
  for (const e of j.effets ?? []) boutons.push(`<button type="button" class="hq-bouton orange" data-action="hqEffet" data-i="${e.i}" data-tooltip="Poser cet effet sur une fiche">${echappe(e.libelle)}</button>`);
  // Les suites d'un jet : s'opposer à lui, le donner en soutien d'une Coopération, ou le verser à une Action Combinée.
  const suites = [];
  if (j.type === "opposition" && !j.combinee) suites.push(`<button type="button" data-action="hqOpposer" data-tooltip="Lancer sa propre réserve contre ce jet : l'écart forme les réussites nettes">S'opposer</button>`);
  if (j.heros && j.type === "simple" && !j.difficulte && !j.soutien && !j.combinee) suites.push(`<button type="button" data-action="hqSoutien" data-tooltip="Coopération : chaque réussite de ce jet donne +1D6 au meneur">En soutien</button>`);
  if (j.heros && j.type !== "reaction" && !j.soutien && !j.combinee) suites.push(`<button type="button" data-action="hqCombiner" data-tooltip="Action Combinée : plusieurs alliés, une seule cible, un seul test dont les réussites se cumulent">Action Combinée</button>`);
  const boutonAudace = (boutons.length ? `<div class="hq-carte-boutons">${boutons.join("")}</div>` : "") + (suites.length ? `<div class="hq-carte-suites">${suites.join("")}</div>` : "");
  // Un jet caché n'est envoyé qu'au MJ : la carte le lui rappelle.
  const cache = j.cache ? `<div class="hq-carte-secret"><i class="fa-solid fa-eye-slash"></i> Jet caché : les joueurs ne voient pas cette carte.</div>` : "";
  return `<div class="hq-carte" style="--c:${j.couleur ?? "#111111"}">
  <header class="hq-carte-tete">
    ${j.img ? `<img src="${echappe(j.img)}" alt="">` : ""}
    <span class="hq-carte-titres"><span class="hq-carte-titre">${echappe(j.titre)}</span><span class="hq-carte-sous">${echappe(j.sousTitre)}</span></span>
    <span class="hq-carte-reserve">${j.reserve}D6</span>
  </header>
  <div class="hq-carte-corps">
    ${cache}<div class="hq-carte-detail">${echappe(j.detail)}${j.cout ? ` Coût : ${pluriel(j.cout, "Énergie")}.` : ""}</div>
    <div class="hq-carte-des">${j.des.map(faceDe).join("")}</div>
    <div class="hq-carte-legende"><span><b>Jaune</b> : réussite</span><span><b class="rouge">Rouge</b> : 6, qui se relance</span></div>
    <div class="hq-carte-total"><span class="hq-carte-nombre">${total}</span><span><span class="hq-carte-mot">${total > 1 ? "RÉUSSITES" : "RÉUSSITE"}</span><span class="hq-carte-precision">${echappe(precisions.join(" · "))}</span></span></div>
    ${verdict}${boutonAudace}
  </div>
</div>`;
}

/**
 * Lance une réserve de D6 : les 6 explosent sans limite, et la carte part dans le tchat.
 * @returns {Promise<object|null>} Le dépouillement, ou null si rien n'a été lancé.
 */
export async function lancer({ acteur, titre, sousTitre = "", couleur = "#111111", des, detail = "", type = "simple", difficulte = 0, cout = 0, coup = null, objet = null, effets = [], cache = false, portee = -1, famille = "", conditions = "", soutiens = [], rapide = null }) {
  des = Math.max(1, Math.trunc(des));
  const jet = new Roll(`${des}d6x6cs>=4`);
  await jet.evaluate();
  const valeurs = jet.dice[0].results.map(r => r.result);
  const lu = depouiller(valeurs, des);
  const donnees = {
    titre, sousTitre, couleur, img: acteur?.img ?? "", reserve: des, detail, type, difficulte, cout,
    des: lu.des, reussites: lu.reussites, explosions: lu.explosions, echecExceptionnel: lu.echecExceptionnel,
    coup: coup ? { nom: coup.nom, niveau: coup.niveau, bonus: bonusCoupSpecial(lu.reussites, coup.niveau) } : null,
    audace: false, heros: acteur?.type === "heros", acteur: acteur?.uuid ?? null, cache: Boolean(cache),
    // Ce que la Carte ou l'Équipement annonce : sa portée (rang dans les quatre portées, −1 si rien), sa famille de dégâts, ses conditions de base.
    portee, famille, conditions, soutiens, rapide,
    // La Carte ou l'objet du jet, et les effets qu'il peut poser : ce sont les boutons orange de la carte.
    objet: objet?.uuid ?? null, effets
  };
  const Message = ChatMessage.implementation;
  const message = { speaker: Message.getSpeaker({ actor: acteur }), content: carteJet(donnees), rolls: [jet], sound: CONFIG.sounds.dice, flags: { [ID]: { jet: donnees } } };
  // Un jet caché ne part que chez le MJ, et sans ses dés attachés : Foundry signale à tous un jet chuchoté (« jet de dés privé »),
  // alors qu'une carte chuchotée sans dés ne se voit pas du tout. Les dés restent lisibles sur la carte du MJ.
  // Les autres jets suivent le mode de message choisi dans le tchat.
  if (donnees.cache) { message.whisper = destinatairesMJ(); delete message.rolls; }
  else appliquerMode(message);
  await Message.create(message);
  return donnees;
}

/** Le bouton « Point d'Audace » d'une carte : 1 point du héros, +1 réussite. Un seul par jet. */
export function brancherTchat() {
  Hooks.on("renderChatMessageHTML", (message, html) => {
    if (!html?.querySelector) return;
    // Ce qui est au MJ ne s'affiche que chez lui.
    if (!game.user.isGM) retirerCeQuiEstAuMJ(html);
    // Les boutons d'un jet ne s'affichent que chez celui qui peut s'en servir : le joueur du personnage, ou le MJ.
    const jet = message.getFlag(ID, "jet");
    if (jet?.acteur && !game.user.isGM && html.querySelector(BOUTONS_DE_JET)) {
      Promise.resolve(fromUuid(jet.acteur)).then(acteur => { if (!acteur?.isOwner) retirerBoutons(html); }).catch(() => {});
    }
    const bouton = html.querySelector("[data-action='hqAudace']");
    if (!bouton) return;
    bouton.addEventListener("click", async () => {
      const j = message.getFlag(ID, "jet");
      if (!j || j.audace) return;
      const acteur = j.acteur ? await fromUuid(j.acteur) : null;
      if (!acteur?.isOwner || !message.canUserModify(game.user, "update")) return ui.notifications.warn("Seul le joueur qui a fait ce jet peut y ajouter un Point d'Audace.");
      const refus = refusAudace(acteur);
      if (refus) return ui.notifications.warn(refus);
      await depenserAudace(acteur);
      const suite = { ...j, audace: true };
      await message.update({ content: carteJet(suite), [`flags.${ID}.jet`]: suite });
    });
  });
}

/* ------------------------------------------------------------------ */
/*  La fenêtre de jet                                                   */
/* ------------------------------------------------------------------ */

const CLASSES_FENETRE = ["hq-fenetre", "themed", "theme-light"];
const bloc = (titre, corps, attributs = "") => `<div class="hq-jet-bloc" ${attributs}><span class="hq-label">${titre}</span>${corps}</div>`;
const puce = (nom, valeur, texte, coche = false, attributs = "") =>
  `<label class="hq-puce"><input type="radio" name="${nom}" value="${valeur}" ${coche ? "checked" : ""} ${attributs}><span>${texte}</span></label>`;

/** Ce que la fenêtre lit du héros pour calculer en direct. */
function etatDuHeros(acteur) {
  const s = acteur.system;
  return {
    caracs: { ...s.caracteristiques }, comps: { ...s.competences },
    branches: Object.fromEntries(Object.values(BRANCHES).flatMap(b => b.competences.map(c => [c, b.caracs]))),
    nomsCaracs: CARACTERISTIQUES, nomsComps: COMPETENCES,
    disponible: s.energie.value, plafondReste: Math.max(0, s.plafond - s.depense), action: enSceneAction()
  };
}

/** Les États d'un personnage qui pèsent sur ses jets : ceux qui retirent des D6, et ceux qui l'empêchent d'agir. */
export function etatsDe(acteur) {
  const fiches = acteur.system.etats.map(e => etatNomme(e.nom)).filter(Boolean);
  return {
    malus: fiches.filter(f => f.malus).map(f => ({ cle: f.nom, nom: f.nom, malus: f.malus, effet: f.effet, branches: f.branches ?? [] })),
    tout: fiches.find(f => f.bloque === "tout") ?? null,
    actions: fiches.find(f => f.bloque === "actions") ?? null
  };
}

/**
 * Les jets donnés « en soutien » d'une Coopération qu'aucun meneur n'a encore repris : chaque réussite vaut +1D6 au meneur.
 * Un soutien de plus d'une demi-heure est oublié.
 */
export function soutiensEnAttente() {
  const messages = [...(game.messages ?? [])];
  const pris = new Set(messages.flatMap(m => m.getFlag(ID, "jet")?.soutiens ?? []));
  return messages.filter(m => m.getFlag(ID, "jet")?.soutien && !pris.has(m.id) && Date.now() - (m.timestamp ?? Date.now()) < 30 * 60000)
    .map(m => ({ id: m.id, nom: m.speaker?.alias || m.getFlag(ID, "jet").titre, reussites: totalDe(m.getFlag(ID, "jet")) }));
}

/** Lit le formulaire de la fenêtre et rend l'entrée de `calculerJet`. */
function lireFormulaire(valeurs, etat, pouvoirs) {
  const competence = valeurs.competence in etat.comps ? valeurs.competence : Object.keys(etat.comps)[0];
  const deux = etat.branches[competence];
  const caracteristique = deux.includes(valeurs.caracteristique) ? valeurs.caracteristique : deux[0];
  const pouvoir = pouvoirs.find(p => p.id === valeurs.pouvoir) ?? null;
  const options = pouvoir
    ? Object.entries(OPTIONS_POUVOIR).reduce((t, [cle, o]) => t + (valeurs[`option_${cle}`] ? o.cout : 0), 0) + borne(valeurs.cibles, 0, 9) + borne(valeurs.duree, 0, 2)
    : 0;
  return {
    type: ["simple", "opposition", "cooperation", "reaction"].includes(valeurs.type) ? valeurs.type : "simple",
    soutien: valeurs.type === "cooperation" ? borne(valeurs.soutien, 0, 20) : 0,
    etats: (etat.etats ?? []).reduce((t, x, i) => t + (valeurs[`etat_${i}`] ? x.malus : 0), 0),
    alterations: (etat.alterations ?? []).reduce((t, x, i) => t + (valeurs[`alt_${i}`] ? x.valeur : 0), 0),
    competenceCle: competence, caracteristiqueCle: caracteristique,
    competence: etat.comps[competence], competenceNom: etat.nomsComps[competence],
    caracteristique: etat.caracs[caracteristique], caracteristiqueNom: etat.nomsCaracs[caracteristique],
    pouvoir: pouvoir ? { id: pouvoir.id, nom: pouvoir.nom, niveau: pouvoir.niveau } : null,
    options, investi: borne(valeurs.energie, 0, 20),
    motivationCle: valeurs.motivation in MOTIVATIONS ? valeurs.motivation : "",
    motivation: Number(etat.motivations?.[valeurs.motivation] ?? 0),
    trouble: (etat.troubles ?? []).reduce((t, x) => t + (valeurs[`trouble_${x.id}`] ? x.malus : 0), 0),
    bonus: borne(valeurs.bonus, -9, 9),
    difficulte: borne(valeurs.difficulte, 0, 8),
    coup: Boolean(valeurs.coup) && Boolean(pouvoir?.coup),
    optionPortee: Boolean(pouvoir) && Boolean(valeurs.option_portee),
    disponible: etat.disponible, plafondReste: etat.plafondReste, action: etat.action
  };
}

/** Les valeurs d'un formulaire, cases cochées et boutons radio compris. */
function valeursDe(formulaire) {
  const valeurs = {};
  for (const champ of formulaire.querySelectorAll("[name]")) {
    if (champ.type === "radio") { if (champ.checked) valeurs[champ.name] = champ.value; }
    else if (champ.type === "checkbox") valeurs[champ.name] = champ.checked;
    else valeurs[champ.name] = champ.value;
  }
  return valeurs;
}

/** Le calcul en direct de la fenêtre : la réserve, son détail, les jetons d'Énergie et le bouton « Lancer ». */
export function brancherFenetreJet(application, element) {
  const racine = element?.querySelector ? element : application?.element;
  const jet = racine?.querySelector?.(".hq-jet");
  // Les autres fenêtres du jeu (choix de la cible, relais, fin de Scène) portent la même classe sans être une fenêtre de jet de héros.
  if (!jet || jet.dataset.branche || !jet.dataset.etat || !jet.dataset.pouvoirs) return;
  jet.dataset.branche = "1";
  const etat = JSON.parse(jet.dataset.etat);
  const pouvoirs = JSON.parse(jet.dataset.pouvoirs);
  const formulaire = jet.closest("form") ?? racine;
  const calculer = () => {
    const valeurs = valeursDe(formulaire);
    // Les deux Caractéristiques proposées sont celles qui encadrent la Compétence choisie.
    const deux = etat.branches[valeurs.competence] ?? [];
    jet.querySelectorAll("input[name='caracteristique']").forEach((radio, i) => {
      const cle = deux[i];
      if (!cle) return;
      if (radio.value !== cle) { radio.value = cle; if (i === 0) radio.checked = true; }
      const etiquette = radio.closest("label");
      etiquette.querySelector(".hq-carac-valeur").textContent = etat.caracs[cle];
      etiquette.querySelector(".hq-carac-nom").textContent = etat.nomsCaracs[cle];
    });
    const entree = lireFormulaire(valeursDe(formulaire), etat, pouvoirs);
    const reaction = entree.type === "reaction";
    const r = calculerJet(entree);
    const champEnergie = jet.querySelector("input[name='energie']");
    if (champEnergie && Number(champEnergie.value) !== r.investi) champEnergie.value = r.investi;
    jet.querySelectorAll("[data-si-pouvoir]").forEach(e => { e.hidden = !entree.pouvoir || reaction; });
    jet.querySelectorAll("[data-si-coup]").forEach(e => { e.hidden = !pouvoirs.find(p => p.id === entree.pouvoir?.id)?.coup; });
    jet.querySelectorAll("[data-si-simple]").forEach(e => { e.hidden = entree.type !== "simple" && entree.type !== "cooperation"; });
    jet.querySelectorAll("[data-si-cooperation]").forEach(e => { e.hidden = entree.type !== "cooperation"; });
    const jetons = jet.querySelector(".hq-jet-jetons");
    if (jetons) {
      const image = jet.dataset.jeton;
      const un = (classe, texte) => `<span class="hq-jet-jeton ${classe}">${classe === "libre" ? "<i></i>" : `<img src="${image}" alt="">`}<b>${texte}</b></span>`;
      jetons.innerHTML = etat.action
        ? un("oblige", "SANS DÉ") + Array.from({ length: r.coutOptions }, () => un("oblige", "OPTION")).join("")
          + Array.from({ length: r.investi }, () => un("", "+1D6")).join("") + Array.from({ length: Math.min(4, r.investiMax - r.investi) }, () => un("libre", "LIBRE")).join("")
        : `<span class="hq-jet-note">Hors scène d'action : rien ne se dépense.</span>`;
    }
    jet.querySelector(".hq-jet-total").textContent = `${r.des}D6`;
    jet.querySelector(".hq-jet-detail").textContent = `${r.detail}.${r.cout ? ` Coût : ${pluriel(r.cout, "Énergie")}.` : ""}${r.alerte ? ` ${r.alerte}` : ""}`;
    jet.querySelector(".hq-jet-detail").classList.toggle("manque", r.manque);
    const bouton = racine.querySelector("button[data-action='lancer']");
    if (bouton) (bouton.querySelector("span") ?? bouton).textContent = `Lancer ${r.des}D6`;
  };
  jet.addEventListener("click", evenement => {
    const pas = evenement.target.closest("[data-pas]");
    if (!pas) return;
    const champ = jet.querySelector("input[name='energie']");
    champ.value = Math.max(0, (Number(champ.value) || 0) + Number(pas.dataset.pas));
    calculer();
  });
  formulaire.addEventListener("change", calculer);
  formulaire.addEventListener("input", calculer);
  calculer();
}

/**
 * Ouvre la fenêtre de jet d'un héros, puis lance.
 * @param {Actor} acteur
 * @param {object} [options]
 * @param {string} [options.competence]  La Compétence proposée d'abord.
 * @param {Item} [options.pouvoir]       La Carte de Pouvoir utilisée.
 * @param {string} [options.reaction]    « esquive », « parade » ou « reception » : le test part en Réaction.
 */
export async function demanderJet(acteur, { competence = "", pouvoir = null, reaction = "", equipement = null, type: typeVoulu = "", coupNumero = 1 } = {}) {
  const s = acteur.system;
  // Némésis : une Carte qui a perdu tous ses niveaux est éteinte.
  if (pouvoir && regles.niveauDe(acteur, pouvoir) < 1) { ui.notifications.warn(`${pouvoir.name} est éteinte pour le moment : un effet lui a retiré tous ses niveaux.`); return null; }
  if (s.energie.horsDeCombat) { ui.notifications.warn(`${acteur.name} est hors de combat : aucun jet.`); return null; }
  const poids = etatsDe(acteur);
  if (poids.tout) { ui.notifications.warn(`${acteur.name} est ${poids.tout.nom} : aucune action ni Réaction.`); return null; }
  if (equipement?.system.consommable && equipement.system.usages < 1) { ui.notifications.warn(`${equipement.name} n'a plus d'usage.`); return null; }
  const etat = etatDuHeros(acteur);
  etat.etats = poids.malus;
  // Les dés en plus ou en moins que lui valent ses altérations et les passifs de ses objets.
  etat.alterations = s.enVigueur.filter(a => a.cible.startsWith("des")).map(a => ({ libelle: libelleAlteration(a), valeur: a.valeur, quand: a.quand, source: a.source, competence: a.cible.slice(4) }));
  // Un Équipement dit dans sa ligne Base avec quoi il s'utilise : « Précision + Sens ».
  const geste = equipement ? gesteDe(equipement.system.base) : null;
  etat.motivations = Object.fromEntries(Object.entries(s.motivations).map(([cle, m]) => [cle, m.score]));
  etat.troubles = acteur.items.filter(i => i.type === "trouble").map(i => ({ id: i.id, nom: i.name, malus: i.system.malus }));
  const cartes = acteur.items.filter(i => i.type === "pouvoir").map(i => ({
    id: i.id, nom: i.name, niveau: regles.niveauDe(acteur, i), competence: i.system.competence,
    coup: i.system.coupOuvert && !i.system.coupSpecial.utilise && Boolean(i.system.coupSpecial.nom), coupNom: i.system.coupSpecial.nom,
    couleur: TYPES_POUVOIR[i.system.type]?.couleur ?? "#111111"
  }));
  const REACTIONS = { esquive: ["athletisme", "coordination", "Esquive"], parade: ["bagarre", s.caracteristiques.constitution > s.caracteristiques.coordination ? "constitution" : "coordination", "Parade"], reception: ["athletisme", "coordination", "Réception"] };
  const depart = REACTIONS[reaction];
  // Coopération : les réussites des soutiens déjà lancés attendent le meneur.
  const attente = reaction ? [] : soutiensEnAttente().filter(x => x.reussites > 0);
  const dusAuMeneur = attente.reduce((t, x) => t + x.reussites, 0);
  const choisie = depart?.[0] ?? geste?.competence ?? (pouvoir?.system.competence || competence || "bagarre");
  const deux = etat.branches[choisie];
  const type = reaction ? "reaction" : (["opposition", "cooperation"].includes(typeVoulu) ? typeVoulu : (attente.length ? "cooperation" : "simple"));

  const contenu = `<div class="hq-jet" data-etat='${echappe(JSON.stringify(etat))}' data-pouvoirs='${echappe(JSON.stringify(cartes))}' data-jeton="systems/${ID}/images/jeton-energie.png">
  ${bloc("Type de test", `<div class="hq-puces">${puce("type", "simple", "Simple", type === "simple")}${puce("type", "opposition", "Opposition", type === "opposition")}${puce("type", "cooperation", "Coopération", type === "cooperation")}${puce("type", "reaction", "Réaction", type === "reaction")}</div>${poids.actions ? `<p class="hq-jet-alerte">${poids.actions.nom} : ni Action de Pouvoir ni Action Physique. Les Réactions restent possibles.</p>` : ""}`)}
  ${bloc("Soutiens", `<div class="hq-cases"><label class="hq-case">Réussites des soutiens <input type="number" name="soutien" value="${dusAuMeneur}" min="0" max="20"> <b>+1D6 chacune</b></label></div>${attente.length ? `<p class="hq-jet-note">Déjà lancés en soutien : ${attente.map(x => `${echappe(x.nom)} ${x.reussites}`).join(", ")}.</p>` : ""}`, "data-si-cooperation hidden")}
  ${bloc("Compétence", `<select name="competence">${Object.values(BRANCHES).map(b => `<optgroup label="${b.nom}">${b.competences.map(c => `<option value="${c}" ${c === choisie ? "selected" : ""}>${COMPETENCES[c]} ${s.competences[c]}</option>`).join("")}</optgroup>`).join("")}</select>`)}
  ${bloc("Avec quelle Caractéristique ?", `<div class="hq-caracs">${deux.map((cle, i) => `<label class="hq-carac"><input type="radio" name="caracteristique" value="${cle}" ${((depart?.[1] ?? geste?.caracteristique) && deux.includes(depart?.[1] ?? geste?.caracteristique) ? cle === (depart?.[1] ?? geste?.caracteristique) : i === (s.caracteristiques[deux[1]] > s.caracteristiques[deux[0]] ? 1 : 0)) ? "checked" : ""}><span class="hq-carac-valeur">${s.caracteristiques[cle]}</span><span class="hq-carac-nom">${CARACTERISTIQUES[cle]}</span></label>`).join("")}</div>`)}
  ${cartes.length ? bloc("Carte de Pouvoir", `<select name="pouvoir"><option value="">Aucune</option>${cartes.map(c => `<option value="${c.id}" ${c.id === pouvoir?.id ? "selected" : ""} ${c.niveau < 1 ? "disabled" : ""}>${echappe(c.nom)} · ${c.niveau < 1 ? "éteinte" : `niveau ${c.niveau} (+${c.niveau}D6)`}</option>`).join("")}</select>
    <label class="hq-case" data-si-coup hidden><input type="checkbox" name="coup"> Coup spécial : les réussites sont doublées jusqu'au niveau de la Carte (un seul par Séance)</label>`) : ""}
  ${bloc(`Énergie · Plafond d'Audace ${s.plafond}${etat.action ? ` · reste ${etat.plafondReste} ce tour` : ""}`, `<div class="hq-jet-energie"><span class="hq-jet-jetons"></span><span class="hq-jet-pas"><button type="button" data-pas="-1" aria-label="Retirer une Énergie">−</button><button type="button" data-pas="1" class="plus" aria-label="Investir une Énergie">+</button></span><input type="hidden" name="energie" value="0"></div>`)}
  ${cartes.length ? bloc("Options de pouvoir", `<div class="hq-cases">${Object.entries(OPTIONS_POUVOIR).map(([cle, o]) => `<label class="hq-case"><input type="checkbox" name="option_${cle}"> ${o.nom} <b>${o.cout}</b></label>`).join("")}
    <label class="hq-case">Cibles en plus <input type="number" name="cibles" value="0" min="0" max="9"> <b>1 par cible</b></label>
    <label class="hq-case">Prolonger la durée <select name="duree"><option value="0">Non</option><option value="1">Jusqu'à la fin de la Scène (1)</option><option value="2">Un tour de plus (2)</option></select></label></div>`, "data-si-pouvoir hidden") : ""}
  ${bloc("Dés en plus ou en moins", `<div class="hq-puces">${puce("motivation", "", "Sans Motivation", true)}${Object.entries(MOTIVATIONS).map(([cle, m]) => puce("motivation", cle, `${m.court} <b>+${s.motivations[cle].score}D6</b>`, false, s.motivations[cle].invoquee ? "disabled" : "")).join("")}</div>
    <div class="hq-cases">${etat.troubles.map(t => `<label class="hq-case"><input type="checkbox" name="trouble_${t.id}"> Trouble : ${echappe(t.nom)} <b class="rouge">−${t.malus}D6</b></label>`).join("")}
${etat.etats.map((e, i) => `<label class="hq-case" data-tooltip="${echappe(e.effet)}"><input type="checkbox" name="etat_${i}" ${e.branches.includes(Object.keys(BRANCHES).find(b => BRANCHES[b].competences.includes(choisie))) ? "checked" : ""}> État : ${echappe(e.nom)} <b class="rouge">−${e.malus}D6</b></label>`).join("")}
${etat.alterations.map((a, i) => `<label class="hq-case" data-tooltip="${echappe(a.source)}"><input type="checkbox" name="alt_${i}" ${!a.quand && (!a.competence || a.competence === choisie) ? "checked" : ""}> ${echappe(a.source || "Effet")}${a.quand ? `, ${echappe(a.quand)}` : ""} <b class="${a.valeur < 0 ? "rouge" : ""}">${a.valeur < 0 ? "−" : "+"}${Math.abs(a.valeur)}D6</b></label>`).join("")}
    <label class="hq-case">Bonus du MJ <input type="number" name="bonus" value="0" min="-9" max="9"></label>
    <label class="hq-case" data-si-simple>Difficulté <input type="number" name="difficulte" value="0" min="0" max="8"></label></div>`)}
  <div class="hq-jet-resume"><span class="hq-jet-total">1D6</span><span class="hq-jet-detail"></span></div>
</div>`;

  const titre = `${acteur.name} · ${pouvoir ? pouvoir.name : (equipement ? equipement.name : (depart ? depart[2] : `Jet de ${COMPETENCES[choisie]}`))}`;
  const reponse = await foundry.applications.api.DialogV2.wait({
    classes: CLASSES_FENETRE, window: { title: titre }, position: { width: 470 }, content: contenu, rejectClose: false,
    buttons: [
      { action: "annuler", label: "Annuler" },
      { action: "lancer", label: "Lancer", default: true, callback: (evenement, bouton) => valeursDe(bouton.form ?? bouton.closest("form")) }
    ]
  });
  if (!reponse || typeof reponse !== "object") return null;

  // Le lancer : tout est recalculé d'après l'état du héros à cet instant.
  const frais = etatDuHeros(acteur);
  frais.motivations = etat.motivations;
  frais.troubles = etat.troubles;
  frais.etats = etat.etats;
  frais.alterations = etat.alterations;
  const entree = lireFormulaire(reponse, frais, cartes);
  const r = calculerJet(entree);
  if (r.manque) return ui.notifications.warn(`${acteur.name} : ${r.alerte}`);
  const carte = cartes.find(c => c.id === entree.pouvoir?.id) ?? null;
  const reactionNom = entree.type === "reaction" ? (depart?.[2] ?? "Réaction") : "";
  const genre = entree.type === "reaction" ? `Réaction${depart ? "" : ` · ${entree.competenceNom}`}` : ((carte ? "Action de Pouvoir" : `${entree.competenceNom} + ${entree.caracteristiqueNom}`) + (entree.type === "cooperation" ? " · meneur d'une Coopération" : ""));
  // La Carte du jet, sinon l'Équipement utilisé : c'est lui qui propose ses effets sur la carte du tchat.
  const objetDuJet = carte ? acteur.items.get(carte.id) : equipement;
  // Ce que la Carte ou l'Équipement annonce, pour le choix de la cible : sa portée (un cran de plus avec l'option), sa famille de dégâts.
  const porteeDeBase = carte ? regles.porteeDe(objetDuJet.system.portee, carte.niveau) : (equipement ? regles.porteeDe(equipement.system.base) : -1);
  const conditions = carte && entree.type !== "reaction" ? `${[objetDuJet.system.portee, objetDuJet.system.cibles, objetDuJet.system.duree].filter(Boolean).join(" · ")}${objetDuJet.system.permet ? `. Niveau ${carte.niveau} : ${objetDuJet.system.permet}` : ""}` : "";
  const resultat = await lancer({
    portee: entree.optionPortee ? regles.etendre(porteeDeBase) : porteeDeBase, famille: carte ? regles.familleDe(objetDuJet.system.degats) : "", conditions,
    soutiens: entree.type === "cooperation" && entree.soutien > 0 ? attente.map(x => x.id) : [],
    acteur, titre: carte ? carte.nom : (equipement ? equipement.name : (reactionNom || entree.competenceNom)), sousTitre: `${acteur.name} · ${equipement && !carte ? `Équipement · ${entree.competenceNom} + ${entree.caracteristiqueNom}` : genre}`,
    couleur: carte?.couleur ?? (equipement ? CATEGORIES_EQUIPEMENT[equipement.system.categorie]?.couleur : null) ?? brancheDe(entree.competenceCle)?.couleur ?? "#111111",
    objet: objetDuJet ?? null, effets: objetDuJet ? effetsDe(objetDuJet) : [],
    des: r.des, detail: `${r.detail}.`, type: entree.type === "cooperation" ? "simple" : entree.type, difficulte: entree.type === "simple" || entree.type === "cooperation" ? entree.difficulte : 0, cout: r.cout,
    coup: entree.coup && carte ? { nom: carte.coupNom, niveau: carte.niveau } : null,
    // Attaque rapide : un coup de plus par niveau, chacun résolu à part.
    rapide: carte && entree.type !== "reaction" && mecanismeDe(objetDuJet) === "rapide" ? { n: Math.max(1, Math.trunc(coupNumero) || 1), max: regles.coupsRapides(carte.niveau), suite: false } : null
  });
  if (r.cout) await acteur.depenser(r.cout, { reaction: entree.type === "reaction" });
  if (entree.motivationCle) await acteur.update({ [`system.motivations.${entree.motivationCle}.invoquee`]: true });
  if (entree.coup && carte) await acteur.items.get(carte.id)?.update({ "system.coupSpecial.utilise": true });
  // Un consommable perd un usage à chaque utilisation.
  if (equipement?.system.consommable) await equipement.update({ "system.usages": Math.max(0, equipement.system.usages - 1) });
  return resultat;
}

/** Ce que dit la ligne Base d'un Équipement : « Moyenne · Précision + Sens · illimité » donne la Compétence et la Caractéristique du geste. Du calcul pur. */
export function gesteDe(base) {
  const sansAccent = t => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const texte = sansAccent(base);
  const competence = Object.entries(COMPETENCES).find(([, nom]) => texte.includes(sansAccent(nom)))?.[0] ?? null;
  const caracteristique = Object.entries(CARACTERISTIQUES).find(([, nom]) => texte.includes(sansAccent(nom)))?.[0] ?? null;
  return competence ? { competence, caracteristique } : null;
}

/** Le jet d'un adversaire : sa réserve, l'Énergie investie dans la limite de sa dépense maximale, et l'ajustement du MJ. */
export async function demanderJetAdversaire(acteur, { reaction: enReaction = false } = {}) {
  const s = acteur.system;
  if (s.energie.horsDeCombat) { ui.notifications.warn(`${acteur.name} est hors de combat : aucun jet.`); return null; }
  const poids = etatsDe(acteur);
  if (poids.tout) { ui.notifications.warn(`${acteur.name} est ${poids.tout.nom} : aucune action ni Réaction.`); return null; }
  const action = enSceneAction();
  const investiMax = action ? Math.max(0, Math.min(s.depenseMax, s.energie.value) - 1) : 0;
  // Ses Cartes et ses gadgets : leurs dés sont déjà dans sa réserve moyenne ; la Carte nomme le jet, donne sa famille de dégâts et propose ses effets.
  const objets = acteur.items.filter(i => ["pouvoir", "equipement"].includes(i.type)).filter(i => i.type !== "pouvoir" || regles.niveauDe(acteur, i) > 0);
  // Le Coup spécial : au Super-vilain seul, sur une Carte de niveau 3 ou plus, une fois par Scène.
  const coupPret = i => i?.type === "pouvoir" && s.rang === "supervilain" && i.system.coupOuvert && Boolean(i.system.coupSpecial.nom) && !i.system.coupSpecial.utilise;
  const contenu = `<div class="hq-jet hq-jet-simple">
  ${bloc("Réserve moyenne", `<div class="hq-jet-resume"><span class="hq-jet-total">${s.reserveTotale}D6</span><span class="hq-jet-detail">${s.bonusBande ? `Bande de Sbires : +${s.bonusBande}D6 déjà comptés. ` : ""}${action ? "Le point obligatoire ne donne aucun D6." : "Hors scène d'action : rien ne se dépense."}</span></div>`)}
  ${bloc("Type de test", `<div class="hq-puces">${puce("type", "action", "Action", !enReaction)}${puce("type", "reaction", "Réaction (1 Énergie, sans D6)", enReaction)}</div>${s.actions.value > 0 ? `<div class="hq-cases"><label class="hq-case"><input type="checkbox" name="legende"> Réaction de légende : il réagit sans payer, même sans Énergie Disponible (1 Action spéciale)</label></div>` : ""}`)}
  ${objets.length ? bloc("Avec quoi ?", `<select name="objet"><option value="">Sa réserve seule</option>${objets.map(i => `<option value="${i.id}">${echappe(i.name)} · niveau ${i.system.niveau}${coupPret(i) ? ` · Coup spécial : ${echappe(i.system.coupSpecial.nom)}` : ""}</option>`).join("")}</select>
    ${objets.some(coupPret) ? `<div class="hq-cases"><label class="hq-case"><input type="checkbox" name="coup"> Coup spécial de la Carte choisie : réussites doublées jusqu'à son niveau (une fois par Scène)</label></div>` : ""}`) : ""}
  ${bloc(`Énergie investie en plus · dépense maximale ${s.depenseMax}`, `<div class="hq-cases"><label class="hq-case">+1D6 par Énergie <input type="number" name="energie" value="0" min="0" max="${investiMax}"></label></div>`)}
  ${bloc("Point fort ou point faible", `<div class="hq-puces">${[-2, -1, 0, 1, 2].map(n => puce("bonus", n, n ? signe(n) : "Aucun", n === 0)).join("")}</div>`)}
  ${bloc("Qui voit ce jet ?", `<div class="hq-cases"><label class="hq-case"><input type="checkbox" name="cache" ${jetsCaches() || acteur.cacheAuxJoueurs ? "checked" : ""}> Jet caché : les joueurs n'en voient rien</label></div>`)}
</div>`;
  const reponse = await foundry.applications.api.DialogV2.wait({
    classes: CLASSES_FENETRE, window: { title: `${acteur.name} · Jet de réserve` }, position: { width: 430 }, content: contenu, rejectClose: false,
    buttons: [{ action: "annuler", label: "Annuler" }, { action: "lancer", label: "Lancer", default: true, callback: (evenement, bouton) => valeursDe(bouton.form ?? bouton.closest("form")) }]
  });
  if (!reponse || typeof reponse !== "object") return null;
  const reaction = reponse.type === "reaction";
  const investi = reaction ? 0 : borne(reponse.energie, 0, investiMax);
  const bonus = borne(reponse.bonus, -2, 2);
  const objet = acteur.items.get(reponse.objet) ?? null;
  const coup = reponse.coup === true && coupPret(objet) ? { nom: objet.system.coupSpecial.nom, niveau: objet.system.niveau } : null;
  // Réaction de légende : une Action spéciale, déclenchée quand il est visé. Le point économisé ne donne aucun D6.
  const legende = reaction && reponse.legende === true && s.actions.value > 0;
  const cout = action && !legende ? 1 + investi : 0;
  if (action && !legende && s.energie.value < 1) { ui.notifications.warn(`${acteur.name} n'a plus d'Énergie Disponible.`); return null; }
  const morceaux = [`Réserve ${s.reserveTotale}`];
  if (legende) morceaux.push("Réaction de légende");
  if (investi) morceaux.push(`Énergie ${investi}`);
  if (bonus) morceaux.push(bonus > 0 ? `point fort ${bonus}` : `point faible ${-bonus}`);
  // La case reste dans l'état où le MJ l'a laissée, d'un jet au suivant. Un PNJ caché lance en secret d'office :
  // son jet ne change rien au choix du MJ pour les autres.
  const cache = reponse.cache === true;
  if (!acteur.cacheAuxJoueurs && cache !== jetsCaches()) { try { await game.settings.set(ID, "jetsCaches", cache); } catch (erreur) { /* réglage indisponible : ce jet seul suit la case */ } }
  const resultat = await lancer({
    acteur, titre: objet ? objet.name : acteur.name, sousTitre: `${objet ? `${acteur.name} · ` : ""}${reaction ? "Réaction" : "Jet de réserve"}`, couleur: "#E4202D",
    des: Math.max(1, s.reserveTotale + investi + bonus), detail: `${morceaux.join(" + ").replace("+ point faible", "− point faible").replace("+ Réaction de légende", "· Réaction de légende, sans payer")}.`, type: reaction ? "reaction" : "opposition", cout, cache,
    objet, effets: objet && !reaction ? effetsDe(objet) : [], coup,
    portee: objet ? regles.porteeDe(objet.type === "pouvoir" ? objet.system.portee : objet.system.base, objet.system.niveau) : -1, famille: objet?.type === "pouvoir" ? regles.familleDe(objet.system.degats) : ""
  });
  if (cout) await acteur.depenser(cout);
  if (coup) await objet.update({ "system.coupSpecial.utilise": true });
  if (legende) await acteur.update({ "system.actions.value": Math.max(0, s.actions.value - 1) });
  return resultat;
}

/**
 * L'Encaissement : 1 Énergie en scène d'action, sans jet. Le résultat est certain : la moitié de la Caractéristique, arrondie au supérieur.
 * @param {string} [famille]  « protection », « dissipation » ou « resolution » : la famille des dégâts encaissés.
 * @returns {Promise<number|null>} Les réussites défensives, ou null si l'Encaissement est impossible.
 */
export async function encaisser(acteur, famille = "") {
  if (acteur.type !== "heros") return null;
  if (etatsDe(acteur).tout) { ui.notifications.warn(`${acteur.name} ne peut pas réagir.`); return null; }
  if (enSceneAction()) {
    if (acteur.system.energie.value < 1) { ui.notifications.warn(`${acteur.name} n'a plus d'Énergie Disponible.`); return null; }
    await acteur.depenser(1, { reaction: true });
  }
  const e = acteur.system.reactions.encaissement;
  const lignes = Object.entries(FAMILLES_DEGATS).filter(([cle]) => !famille || cle === famille).map(([cle, nom]) => `<b>${e[cle]}</b> contre les dégâts ${nom}`);
  const Message = ChatMessage.implementation;
  await Message.create({
    speaker: Message.getSpeaker({ actor: acteur }),
    content: `<div class="hq-carte" style="--c:#19B5E8"><header class="hq-carte-tete"><span class="hq-carte-titres"><span class="hq-carte-titre">Encaissement</span><span class="hq-carte-sous">${echappe(acteur.name)} · Réaction sans jet</span></span></header>
      <div class="hq-carte-corps"><div class="hq-carte-detail">Réussites défensives certaines : ${lignes.join(", ")}. Immobile jusqu'à son prochain tour : plus d'Esquive.</div></div></div>`
  });
  return famille ? e[famille] : e.protection;
}
