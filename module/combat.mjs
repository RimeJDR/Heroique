/**
 * Le combat enchaîné : une action vise quelqu'un, la cible choisit sa Réaction, puis les Blessures se posent.
 * Chaque étape est une carte du tchat ; c'est toujours le joueur de la cible (ou le MJ) qui résout, sur son propre personnage.
 */
import { ID, RESISTANCES, FAMILLES_DEGATS, pluriel, mecanismeDe } from "./config.mjs";
import { retirerBoutons } from "./droits.mjs";
import { demanderJet, demanderJetAdversaire, encaisser, totalDe, etatsDe } from "./des.mjs";
import * as regles from "./regles.mjs";

const echappe = texte => foundry.utils.escapeHTML(String(texte ?? ""));
const CLASSES_FENETRE = ["hq-fenetre", "themed", "theme-light"];

/**
 * Les Blessures d'une attaque : réussites nettes (augmentées de leur moitié par une Réussite Exceptionnelle), que la bulle d'un
 * champ de force arrête point pour point, puis moins la Résistance de la bonne famille. Jamais moins de 0.
 */
export function blessuresSubies({ attaque, defense, resistance = 0, exceptionnelle = false, bouclier = 0 }) {
  const nettes = Math.max(0, attaque - defense);
  const potentielles = exceptionnelle ? regles.blessuresExceptionnelles(nettes) : nettes;
  const absorbees = Math.min(Math.max(0, bouclier), potentielles);
  return { nettes, potentielles, absorbees, subies: Math.max(0, potentielles - absorbees - Math.max(0, resistance)) };
}

/** Les jets versés à une Action Combinée. */
export function jetsCombines(identifiant) {
  return [...(game.messages ?? [])].map(m => m.getFlag(ID, "jet")).filter(j => j && j.combinee === identifiant);
}

/** Les réussites d'une attaque au moment où elle se résout : un Point d'Audace ajouté entre-temps compte, comme un allié qui a rejoint l'Action Combinée. */
export function totalActuel(a) {
  if (a.combinee) return regles.totalCombine(jetsCombines(a.combinee)).total;
  const j = a.message ? game.messages?.get(a.message)?.getFlag(ID, "jet") : null;
  return j ? totalDe(j) : a.total;
}

/** Les réglages de la table pour les portées : jusqu'à combien de cases va « Proche », puis « Moyenne ». 0 : aucune mesure. */
function reperes() {
  try { return { proche: Number(game.settings.get(ID, "porteeProche")) || 0, moyenne: Number(game.settings.get(ID, "porteeMoyenne")) || 0 }; } catch (erreur) { return { proche: 0, moyenne: 0 }; }
}

/** La portée où se trouve un jeton par rapport à un autre, d'après les repères de la table ; −1 si rien ne se mesure. */
export function porteeEntre(de, vers) {
  const r = reperes();
  const cote = canvas?.scene?.grid?.size ?? canvas?.grid?.size ?? 0;
  if (!de || !vers || !cote || !r.proche || !r.moyenne) return -1;
  const cadre = t => ({ x: t.x, y: t.y, w: (t.width ?? 1) * cote, h: (t.height ?? 1) * cote });
  return regles.porteeDesCases(regles.casesEntre(cadre(de), cadre(vers), cote), r);
}

/** L'acteur d'une cible : celui de son jeton s'il en a un, sinon sa fiche. */
async function acteurDe(cible) {
  const jeton = cible.jeton ? await fromUuid(cible.jeton) : null;
  return jeton?.actor ?? (cible.acteur ? await fromUuid(cible.acteur) : null);
}

/** La carte « X doit réagir ». */
export function carteReaction(a) {
  const heros = a.cible.heros;
  const bouton = (reaction, nom, classe = "") => `<button type="button" class="hq-bouton ${classe}" data-action="hqReagir" data-reaction="${reaction}">${nom}</button>`;
  const boutons = a.cible.fige
    ? bouton("aucune", "Aucune Réaction possible")
    : (heros ? bouton("esquive", "Esquive", "jaune") + bouton("parade", "Parade", "jaune") + bouton("encaisser", "Encaisser") : bouton("reserve", "Réaction", "jaune"))
      + (a.cible.miroir ? `<button type="button" class="hq-bouton violet" data-action="hqReagir" data-reaction="miroir" data-tooltip="Miroir : réussi, l'attaquant reçoit jusqu'à ${a.cible.miroir} de ces dégâts et la cible n'en garde que le reste. Une fois par Tour de Groupe.">Miroir</button>` : "") + bouton("aucune", "Sans Réaction");
  // Des dégâts renvoyés (Miroir, Aura) ne sont pas une attaque : la phrase le dit.
  const texte = a.riposte
    ? `${echappe(a.attaquant)} lui renvoie <b>${pluriel(a.total, "dégât")} ${FAMILLES_DEGATS[a.famille]}</b>.`
    : `${a.secret ? `Une attaque<span class="hq-mj"> de ${echappe(a.attaquant)}</span> le vise` : `${echappe(a.attaquant)} l'attaque`}${a.cache ? `<span class="hq-mj"> avec <b>${pluriel(a.total, "réussite")}</b></span>` : ` avec <b>${pluriel(a.total, "réussite")}</b>`}, en dégâts ${FAMILLES_DEGATS[a.famille]}.`;
  return `<div class="hq-carte" style="--c:#19B5E8">
  <header class="hq-carte-tete"><span class="hq-carte-titres"><span class="hq-carte-titre">${a.cible.secret ? `Son agresseur<span class="hq-mj"> (${echappe(a.cible.nom)})</span>` : echappe(a.cible.nom)} doit réagir</span></span><span class="hq-carte-note">1 Énergie</span></header>
  <div class="hq-carte-corps">
    <div class="hq-carte-texte">${texte}</div>
    <div class="hq-carte-boutons trois">${boutons}</div>
  </div>
</div>`;
}

/** La carte du résultat : les Blessures posées, et ce qu'il reste à la cible. */
export function carteBlessures({ nom, attaque, defense, comment, famille, resistance, subies, reste, hors, adversaire = false, cache = false, exceptionnelle = false, potentielles = 0, absorbees = 0, surplus = 0, boutons = "" }) {
  const r = RESISTANCES[famille];
  // Quand le jet de l'adversaire était caché (son attaque ou sa Réaction), le décompte des réussites reste au MJ.
  const compte = `${pluriel(attaque, "réussite")} contre ${defense}${comment ? ` (${echappe(comment)})` : ""}.`;
  // D'un adversaire, les joueurs voient les Blessures et s'il tombe ; sa Résistance et ce qu'il lui reste sont au MJ.
  const mj = adversaire ? ' class="hq-mj"' : "";
  return `<div class="hq-carte hq-carte-blessures" style="--c:#E4202D">
  <div class="hq-carte-corps ligne">
    <span class="hq-carte-coup">${subies ? `−${subies}` : "0"}</span>
    <span><span class="hq-carte-mot">${echappe(nom)} : ${subies ? pluriel(subies, "Blessure") : "aucune Blessure"}</span>
    ${cache ? `<span class="hq-mj">${compte}</span>` : compte} <span${mj}>${resistance ? `${r.nom} ${resistance}.` : `Aucune ${r.nom}.`}</span>
    ${exceptionnelle ? `<b>Réussite Exceptionnelle</b> : ${pluriel(potentielles, "Blessure potentielle", "Blessures potentielles")}. ` : ""}${absorbees ? `Le champ de force en arrête ${absorbees}. ` : ""}${hors ? `<b>Hors de combat</b>.` : `<span${mj}>Il lui reste ${pluriel(reste, "Énergie")}.</span>`}${surplus ? ` <b>Surplus de ${pluriel(surplus, "Blessure")}</b> : une Balafre s'il reste hors de combat jusqu'à la fin de la Scène.` : ""}</span>
  </div>${boutons}
</div>`;
}

/**
 * « Choisir la cible » : qui est visé, et par quelle famille de dégâts. Une carte de Réaction part pour chaque cible.
 * @param {ChatMessage} message  La carte du jet, ou celle de l'Action Combinée.
 * @param {object} [o]  { combinee } : l'identifiant d'une Action Combinée, qui n'a qu'une cible et dont le total se lit à la résolution.
 */
export async function choisirLaCible(message, { combinee = "" } = {}) {
  const j = message.getFlag(ID, "jet") ?? message.getFlag(ID, "combinee");
  if (!j) return;
  const attaquant = j.acteur ? await fromUuid(j.acteur) : null;
  if (attaquant && !attaquant.isOwner) return ui.notifications.warn("Seul le joueur qui a fait ce jet peut en choisir la cible.");
  const visees = new Set([...(game.user.targets ?? [])].map(t => t.document?.uuid));
  // Un joueur ne vise que les jetons qu'il voit : ceux que le MJ a cachés ne lui sont pas proposés.
  const tous = [...(canvas?.scene?.tokens ?? [])];
  const jetons = tous.filter(t => t.actor && t.actor.uuid !== j.acteur && ["heros", "adversaire"].includes(t.actor.type) && (game.user.isGM || !t.hidden));
  if (!jetons.length) return ui.notifications.warn("Aucun jeton à viser sur cette scène.");
  // La portée de chaque cible, à titre de repère : une portée est un maximum, et le MJ reste juge.
  const depuis = tous.find(t => t.actor?.uuid === j.acteur) ?? null;
  const maximum = Number.isInteger(j.portee) ? j.portee : -1;
  const ou = t => {
    const rang = porteeEntre(depuis, t);
    if (rang < 0) return "";
    return ` <span class="hq-portee${maximum >= 0 && rang > maximum ? " loin" : ""}">${regles.PORTEES[rang]}${maximum >= 0 && rang > maximum ? " · hors de portée" : ""}</span>`;
  };
  const prise = j.famille in FAMILLES_DEGATS ? j.famille : "protection";
  const saisie = t => (combinee ? `<input type="radio" name="cible" value="${t.id}" ${visees.has(t.uuid) || jetons.length === 1 ? "checked" : ""}>` : `<input type="checkbox" name="cible_${t.id}" ${visees.has(t.uuid) || jetons.length === 1 ? "checked" : ""}>`);
  const contenu = `<div class="hq-jet hq-jet-simple">
    <div class="hq-jet-bloc"><span class="hq-label">${combinee ? "Quelle est la cible ? Une seule." : "Qui est visé ?"}</span><div class="hq-cases colonne">${jetons.map(t => `<label class="hq-case">${saisie(t)} ${echappe(t.name)}${t.actor.system.energie.horsDeCombat ? " (hors de combat)" : ""}${ou(t)}</label>`).join("")}</div>
    ${maximum >= 0 ? `<p class="hq-jet-note">Portée de ${echappe(j.titre)} : ${regles.PORTEES[maximum]} au plus.</p>` : ""}</div>
    <div class="hq-jet-bloc"><span class="hq-label">Famille de dégâts</span><div class="hq-puces">${Object.entries(FAMILLES_DEGATS).map(([cle, nom]) => `<label class="hq-puce"><input type="radio" name="famille" value="${cle}" ${cle === prise ? "checked" : ""}><span>${nom}</span></label>`).join("")}</div></div>
  </div>`;
  const reponse = await foundry.applications.api.DialogV2.input({
    classes: CLASSES_FENETRE, window: { title: `${j.titre} · Choisir la cible` }, position: { width: 420 }, content: contenu, rejectClose: false, ok: { label: "Viser" }
  });
  if (!reponse) return;
  const famille = reponse.famille in FAMILLES_DEGATS ? reponse.famille : "protection";
  const choisis = jetons.filter(t => (combinee ? reponse.cible === t.id : reponse[`cible_${t.id}`]));
  if (!choisis.length) return ui.notifications.warn("Aucune cible cochée.");
  const Message = ChatMessage.implementation;
  for (const jeton of choisis) {
    const a = {
      id: foundry.utils.randomID(), attaquant: attaquant?.name ?? j.titre, attaquantUuid: j.acteur ?? "", heros: attaquant?.type === "heros",
      // Un PNJ dont le jeton est caché attaque sans se nommer devant les joueurs.
      secret: attaquant?.cacheAuxJoueurs === true,
      total: combinee ? regles.totalCombine(jetsCombines(combinee)).total : totalDe(j), famille, cache: j.cache === true, message: message.id, combinee, portee: combinee ? -1 : (j.portee ?? -1),
      cible: { jeton: jeton.uuid, acteur: jeton.actor.uuid, nom: jeton.name, heros: jeton.actor.type === "heros", fige: Boolean(etatsDe(jeton.actor).tout), miroir: miroirPret(jeton.actor) }
    };
    await Message.create({ speaker: a.secret ? { alias: "Attaque" } : message.speaker, content: carteReaction(a), flags: { [ID]: { attaque: a } } });
  }
}

/** Le Miroir d'une cible, s'il est prêt : le niveau de sa Carte. Un seul renvoi par Tour de Groupe ; il se recharge au début de son tour. */
export function miroirPret(acteur) {
  const carte = acteur?.items?.find(i => mecanismeDe(i) === "miroir");
  return carte && !acteur.getFlag(ID, "miroir") ? regles.niveauDe(acteur, carte) : 0;
}

/**
 * Des dégâts renvoyés à quelqu'un (Miroir, Aura) : il reçoit sa propre carte « doit réagir », et les encaisse comme toute attaque.
 * @param {object} p  { de: l'acteur d'où viennent les dégâts, versUuid: celui qui les reçoit, total, famille, titre }
 */
export async function riposter({ de, versUuid, total, famille, titre = "", cache = false }) {
  const vers = versUuid ? await fromUuid(versUuid) : null;
  if (!vers?.system?.energie || total < 1) return null;
  const jeton = vers.token ?? vers.getActiveTokens?.(false, true)?.[0] ?? null;
  const nom = de.token?.name ?? de.name;
  const a = {
    id: foundry.utils.randomID(), attaquant: titre ? `${titre} de ${nom}` : nom, attaquantUuid: "", heros: false, secret: false, riposte: true,
    total, famille: famille in FAMILLES_DEGATS ? famille : "protection", cache, message: "", combinee: "", portee: -1,
    cible: { jeton: jeton?.uuid ?? "", acteur: vers.uuid, nom: jeton?.name ?? vers.name, heros: vers.type === "heros", fige: Boolean(etatsDe(vers).tout), miroir: 0,
      // Des dégâts renvoyés à un PNJ caché : la carte ne le nomme qu'au MJ.
      secret: vers.cacheAuxJoueurs === true }
  };
  const Message = ChatMessage.implementation;
  return Message.create({ speaker: Message.getSpeaker({ actor: de }), content: carteReaction(a), flags: { [ID]: { attaque: a } } });
}

/**
 * Ce que la carte du résultat propose ensuite : la Réussite Exceptionnelle à l'attaquant, le retour d'Immortalité à la cible,
 * les Actions spéciales d'un adversaire au MJ. Chaque bouton n'apparaît que chez celui qui peut s'en servir.
 */
function suitesDe(c, cible) {
  const boutons = [];
  if (c.attaquantHeros && c.nettes > 0 && !c.exceptionnelle) boutons.push(`<button type="button" class="hq-bouton violet" data-action="hqExceptionnelleDegats" data-tooltip="1 Point d'Audace de l'attaquant : les réussites nettes gagnent leur moitié, avant la Résistance">Réussite Exceptionnelle : ${regles.blessuresExceptionnelles(c.nettes)} au lieu de ${c.nettes}</button>`);
  if (c.aura && !c.aura.faite) boutons.push(`<button type="button" class="hq-bouton orange" data-action="hqAura" data-tooltip="${echappe(c.aura.nom)} : qui le touche subit ${c.aura.niveau}D6 de dégâts. À lancer si l'attaquant l'a touché.">${echappe(c.aura.nom)} : ${c.aura.niveau}D6 pour qui l'a touché</button>`);
  const e = cible.system.energie;
  if (cible.type === "heros" && e.horsDeCombat) {
    const retours = (cible.system.enVigueur ?? []).filter(x => x.cible === "retours").reduce((t, x) => t + x.valeur, 0);
    const faits = cible.getFlag(ID, "retours") ?? 0;
    if (retours > faits) boutons.push(`<button type="button" class="hq-bouton jaune" data-action="hqRelever" data-tooltip="Immortalité : il se relève. ${faits + 1} Énergie en Blessures, tout le reste en Énergie Utilisée.">Se relever (${faits + 1} sur ${retours})</button>`);
  }
  let html = boutons.length ? `<div class="hq-carte-boutons">${boutons.join("")}</div>` : "";
  if (cible.type === "adversaire" && cible.system.actions.value > 0) {
    const mj = [];
    if (e.horsDeCombat) mj.push(`<button type="button" class="hq-bouton" data-action="hqSpeciale" data-speciale="rempart" data-tooltip="Action spéciale : il reste debout avec 1 Énergie Disponible">Dernier rempart</button>`);
    else if (c.subies > 0 && e.utilisee > 0) mj.push(`<button type="button" class="hq-bouton" data-action="hqSpeciale" data-speciale="souffle" data-tooltip="Action spéciale : 2 Énergies Utilisées redeviennent Disponibles">Second souffle</button>`);
    if (mj.length) html += `<div class="hq-carte-boutons hq-mj">${mj.join("")}</div>`;
  }
  return html;
}

/** La carte du résultat, refaite d'après son calcul : à la résolution, puis à chaque suite (Réussite Exceptionnelle, retour, Action spéciale). */
export function contenuDeResolution(c, cible) {
  const e = cible.system.energie;
  return carteBlessures({ nom: c.nom, attaque: c.attaque, defense: c.defense, comment: c.comment, famille: c.famille, resistance: c.resistance, subies: c.subies, reste: e.max - e.blessures, hors: e.horsDeCombat,
    adversaire: !c.cibleHeros, cache: c.cache, exceptionnelle: c.exceptionnelle, potentielles: c.potentielles, absorbees: c.absorbees, surplus: c.surplus, boutons: suitesDe(c, cible) });
}

/**
 * Pose sur la cible les Blessures d'un calcul : la bulle perd ses points, les jetons se bloquent, le surplus se note.
 * @param {object} avant  Ce qui a déjà été posé pour cette attaque (rien la première fois) : seule la différence s'ajoute.
 */
export async function poserLesBlessures(cible, c, avant = { subies: 0, absorbees: 0 }) {
  const bulle = c.absorbees - avant.absorbees;
  if (bulle > 0) {
    let reste = bulle;
    const alterations = cible._source.system.alterations.map(x => {
      if (x.cible !== "bouclier" || reste <= 0) return x;
      const pris = Math.min(x.valeur, reste);
      reste -= pris;
      return { ...x, valeur: x.valeur - pris };
    }).filter(x => x.cible !== "bouclier" || x.valeur > 0);
    await cible.update({ "system.alterations": alterations });
  }
  const blessures = c.subies - avant.subies;
  if (blessures > 0) {
    const e = cible.system.energie;
    c.surplus = (c.surplus ?? 0) + (cible.type === "heros" ? regles.surplusDe(blessures, { max: e.max, deja: e.blessures }) : 0);
    await cible.blesser(blessures);
    // Endormi : se réveille à la première Blessure.
    if (cible.system.etats.some(x => x.nom === "Endormi")) await cible.update({ "system.etats": cible._source.system.etats.filter(x => x.nom !== "Endormi") });
  }
  return c;
}

/** Un clic sur une Réaction : la cible se défend, puis l'attaque se résout sur elle. */
export async function reagir(message, reaction) {
  const a = message.getFlag(ID, "attaque");
  if (!a) return;
  const cible = await acteurDe(a.cible);
  if (!cible) return ui.notifications.warn("La cible n'est plus sur la scène.");
  if (!cible.isOwner) return ui.notifications.warn(`Seul le joueur de ${a.cible.nom} peut choisir sa Réaction.`);
  if (game.messages.some(m => m.getFlag(ID, "resolution") === a.id)) return ui.notifications.info("Cette attaque est déjà résolue.");

  let defense = 0;
  let comment = "sans Réaction";
  let cache = a.cache === true;
  let renvoi = null;
  if (reaction === "miroir") {
    const carte = cible.items.find(i => mecanismeDe(i) === "miroir");
    if (!carte || !miroirPret(cible)) return ui.notifications.warn("Miroir : un seul renvoi par Tour de Groupe. Il se recharge au début de son tour.");
    const jet = await demanderJet(cible, { pouvoir: carte, reaction: "miroir" });
    if (!jet) return;
    await cible.setFlag(ID, "miroir", true);
    renvoi = regles.miroir({ attaque: totalActuel(a), niveau: regles.niveauDe(cible, carte), reussi: totalDe(jet) > 0 });
    defense = renvoi.renvoyes;
    comment = renvoi.renvoyes ? `Miroir, ${pluriel(renvoi.renvoyes, "dégât")} renvoyé${renvoi.renvoyes > 1 ? "s" : ""}` : "Miroir manqué";
  } else if (reaction === "esquive" || reaction === "parade") {
    const jet = await demanderJet(cible, { reaction });
    if (!jet) return;
    defense = totalDe(jet);
    comment = reaction === "esquive" ? "Esquive" : "Parade";
  } else if (reaction === "encaisser") {
    const n = await encaisser(cible, a.famille);
    if (n === null) return;
    defense = n;
    comment = "Encaissement";
  } else if (reaction === "reserve") {
    const jet = await demanderJetAdversaire(cible, { reaction: true });
    if (!jet) return;
    cache ||= jet.cache === true;
    defense = totalDe(jet);
    comment = "Réaction";
  }
  // Une seconde vérification : la fenêtre de jet a pu rester ouverte pendant qu'un autre résolvait.
  if (game.messages.some(m => m.getFlag(ID, "resolution") === a.id)) return ui.notifications.info("Cette attaque est déjà résolue.");

  // Gelé : Protection 2 tant qu'il est gelé.
  const gele = a.famille === "protection" && cible.system.etats.some(e => e.nom === "Gelé") ? 2 : 0;
  let resistance = (cible.system.resistances[a.famille] ?? 0) + gele;
  // Les Résistances liées à une situation (« contre les attaques à distance ») : au joueur de la cible de dire si elles jouent ici.
  const selonLeCas = (cible.system.enVigueur ?? []).filter(x => x.cible === `resistances.${a.famille}` && x.quand);
  if (selonLeCas.length) {
    const reponse = await foundry.applications.api.DialogV2.input({
      classes: CLASSES_FENETRE, window: { title: `${a.cible.nom} · ${RESISTANCES[a.famille].nom}` }, position: { width: 420 }, rejectClose: false, ok: { label: "Appliquer" },
      content: `<div class="hq-jet hq-jet-simple"><div class="hq-jet-bloc"><span class="hq-label">Ces protections jouent-elles contre cette attaque ?</span><div class="hq-cases colonne">${selonLeCas.map((x, i) => `<label class="hq-case"><input type="checkbox" name="res_${i}"> <b>${RESISTANCES[a.famille].nom} ${x.valeur > 0 ? "+" : "−"}${Math.abs(x.valeur)}</b> ${echappe(x.quand)} (${echappe(x.source)})</label>`).join("")}</div></div></div>`
    });
    selonLeCas.forEach((x, i) => { if (reponse?.[`res_${i}`]) resistance += x.valeur; });
  }
  // La bulle d'un champ de force : chaque dégât qui la frappe lui coûte un point.
  const bouclier = cible._source.system.alterations.filter(x => x.cible === "bouclier").reduce((t, x) => t + Math.max(0, x.valeur), 0);
  const attaque = totalActuel(a);
  const c = {
    nom: a.cible.nom, cible: a.cible.jeton || a.cible.acteur, cibleHeros: a.cible.heros, attaquant: a.attaquantUuid ?? "", attaquantHeros: a.heros === true, source: a.combinee ? "" : (a.message ?? ""),
    defense, comment, famille: a.famille, resistance, bouclier, cache, exceptionnelle: false, surplus: 0,
    ...blessuresSubies({ attaque, defense, resistance, bouclier })
  };
  c.attaque = attaque;
  // Aura : qui le touche subit autant de D6 que le niveau de la Carte. Proposé quand l'attaque a pu le toucher (au Contact, ou portée inconnue).
  const aura = cible.items.find(i => mecanismeDe(i) === "aura");
  if (aura && a.attaquantUuid && a.attaquantUuid !== cible.uuid && (a.portee ?? -1) <= 0 && regles.niveauDe(cible, aura) > 0) c.aura = { objet: aura.uuid, nom: aura.name, niveau: regles.niveauDe(cible, aura), faite: false };
  await poserLesBlessures(cible, c);
  const Message = ChatMessage.implementation;
  await Message.create({
    speaker: Message.getSpeaker({ actor: cible }),
    content: contenuDeResolution(c, cible),
    flags: { [ID]: { resolution: a.id, calcul: c } },
    // Ce qui arrive à un PNJ caché (des dégâts renvoyés par un Miroir ou une Aura) ne se dit qu'au MJ.
    ...(cible.cacheAuxJoueurs === true ? { whisper: game.users.filter(u => u.isGM).map(u => u.id) } : {})
  });
  // Miroir : ce qui a été renvoyé revient à l'attaquant.
  if (renvoi?.renvoyes && a.attaquantUuid) await riposter({ de: cible, versUuid: a.attaquantUuid, total: renvoi.renvoyes, famille: a.famille, titre: "Miroir", cache });
}

/** Branche les boutons « Choisir la cible » et les Réactions des cartes du tchat. */
export function brancher() {
  Hooks.on("renderChatMessageHTML", (message, html) => {
    if (message.getFlag(ID, "jet")) html.querySelector?.("[data-action='hqCible']")?.addEventListener("click", () => choisirLaCible(message));
    const boutons = [...(html.querySelectorAll?.("[data-action='hqReagir']") ?? [])];
    for (const bouton of boutons) bouton.addEventListener("click", () => reagir(message, bouton.dataset.reaction));
    // Les Réactions ne s'affichent que chez le joueur de la cible, ou chez le MJ.
    const attaque = message.getFlag(ID, "attaque");
    if (boutons.length && attaque?.cible) {
      acteurDe(attaque.cible).then(cible => {
        if (cible?.isOwner) return;
        html.querySelector(".hq-carte-boutons")?.insertAdjacentHTML("beforebegin", `<div class="hq-carte-detail">${attaque.cible.secret && !game.user.isGM ? "Il" : echappe(attaque.cible.nom)} choisit sa Réaction.</div>`);
        retirerBoutons(html, "[data-action='hqReagir']");
      }).catch(() => {});
    }
  });
}
