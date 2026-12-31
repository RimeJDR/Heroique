/**
 * Les Cartes de Pouvoir en jeu.
 * - Le socle commun à toutes : envoyer le texte d'une Carte ou d'un Équipement dans le tchat, avec le bouton pour s'en servir.
 *   Les dés de la Carte s'ajoutent à n'importe quel test par la fenêtre de jet (des.mjs).
 * - Les mécanismes particuliers (config.mjs, MECANISMES) : Aura, Immunité, Attaque rapide, Contrôle des probabilités,
 *   Sorcellerie, Duplication de pouvoir, Vol de pouvoir. Miroir et Némésis se jouent dans combat.mjs et des.mjs.
 */
import { ID, TYPES_POUVOIR, CATEGORIES_EQUIPEMENT, MECANISMES, mecanismeDe, pluriel } from "./config.mjs";
import * as regles from "./regles.mjs";
import { lancer, demanderJet, demanderJetAdversaire, carteJet, totalDe, refusAudace, depenserAudace } from "./des.mjs";
import { riposter, contenuDeResolution } from "./combat.mjs";
import { acteurDepuis } from "./effets.mjs";
import { retirerBoutons } from "./droits.mjs";

const CLASSES_FENETRE = ["hq-fenetre", "themed", "theme-light"];
const CANAL = `system.${ID}`;
const echappe = texte => foundry.utils.escapeHTML(String(texte ?? ""));
const bandeau = (titre, texte, acteur = null) => ChatMessage.implementation.create({ speaker: acteur ? ChatMessage.implementation.getSpeaker({ actor: acteur }) : undefined, content: `<div class="hq-bandeau"><span class="hq-bandeau-titre">${echappe(titre)}</span><span class="hq-bandeau-texte">${echappe(texte)}</span></div>` });
const nomDe = acteur => acteur?.token?.name ?? acteur?.name ?? "";

/* ------------------------------------------------------------------ */
/*  Le socle : le texte d'une Carte ou d'un Équipement dans le tchat    */
/* ------------------------------------------------------------------ */

/** La carte de tchat d'une Carte de Pouvoir ou d'un Équipement : tout son texte, et le bouton pour s'en servir. Du calcul pur. */
export function carteTexte(objet, { niveau = objet.system.niveau, porteur = "" } = {}) {
  const s = objet.system;
  const pouvoir = objet.type === "pouvoir";
  const couleur = (pouvoir ? TYPES_POUVOIR[s.type]?.couleur : CATEGORIES_EQUIPEMENT[s.categorie]?.couleur) ?? "#111111";
  const genre = pouvoir ? `Carte de Pouvoir${TYPES_POUVOIR[s.type]?.nom ? ` · ${TYPES_POUVOIR[s.type].nom}` : ""}` : `Équipement${CATEGORIES_EQUIPEMENT[s.categorie]?.nom ? ` · ${CATEGORIES_EQUIPEMENT[s.categorie].nom}` : ""}`;
  const ligne = (titre, texte) => (texte ? `<div class="hq-carte-detail"><b>${titre}</b> ${echappe(texte)}</div>` : "");
  const permet = s.niveaux?.[`n${niveau}`] ?? "";
  const corps = pouvoir
    ? [
      s.manifestation ? `<div class="hq-carte-texte"><b>${echappe(s.manifestation)}</b></div>` : "",
      s.description ? `<div class="hq-carte-texte">${echappe(s.description)}</div>` : "",
      ligne(`Niveau ${niveau} :`, permet),
      ligne("Base :", [s.portee, s.cibles, s.duree, s.degats ? `dégâts ${s.degats}` : ""].filter(Boolean).join(" · ")),
      s.coupSpecial?.nom ? ligne(`Coup spécial, ${s.coupSpecial.nom} :`, s.coupSpecial.texte || "les réussites sont doublées jusqu'au niveau de la Carte.") : "",
      s.restriction?.nom ? ligne(`Restriction, ${s.restriction.nom} :`, s.restriction.texte) : "",
      s.contrepartie?.nom ? ligne(`Contrepartie, ${s.contrepartie.nom} :`, s.contrepartie.texte) : ""
    ]
    : [
      s.description ? `<div class="hq-carte-texte">${echappe(s.description)}</div>` : "",
      ligne("Passif :", s.passif),
      ...[1, 2, 3, 4, 5].filter(n => n <= niveau).map(n => ligne(`${n}.`, s.niveaux?.[`n${n}`])),
      ligne("Base :", s.base),
      s.effet ? `<div class="hq-carte-texte">${echappe(s.effet)}</div>` : "",
      s.consommable ? ligne("Usages :", `${s.usages}`) : ""
    ];
  const utiliser = objet.parent ? `<div class="hq-carte-boutons"><button type="button" class="hq-bouton ${pouvoir ? "rouge" : "jaune"}" data-action="hqUtiliser" data-tooltip="Ouvrir le jet : les dés de ${pouvoir ? "la Carte" : "l'Équipement"} s'ajoutent au test">${pouvoir ? `Utiliser le pouvoir (+${niveau}D6)` : "Utiliser"}</button></div>` : "";
  return `<div class="hq-carte hq-carte-objet" style="--c:${couleur}">
  <header class="hq-carte-tete">
    ${objet.img ? `<img src="${echappe(objet.img)}" alt="">` : ""}
    <span class="hq-carte-titres"><span class="hq-carte-titre">${echappe(objet.name)}</span><span class="hq-carte-sous">${echappe([porteur, genre].filter(Boolean).join(" · "))}</span></span>
    <span class="hq-carte-reserve">${pouvoir ? `+${niveau}D6` : `Niv. ${niveau}`}</span>
  </header>
  <div class="hq-carte-corps">${corps.filter(Boolean).join("")}${utiliser}</div>
</div>`;
}

/** Envoie dans le tchat le texte d'une Carte ou d'un Équipement. La carte d'un PNJ caché ne part que chez le MJ. */
export async function montrer(objet) {
  if (!objet || !["pouvoir", "equipement"].includes(objet.type)) return null;
  const acteur = objet.parent ?? null;
  const niveau = objet.type === "pouvoir" && acteur ? Math.max(1, regles.niveauDe(acteur, objet)) : objet.system.niveau;
  const Message = ChatMessage.implementation;
  const message = { speaker: acteur ? Message.getSpeaker({ actor: acteur }) : undefined, content: carteTexte(objet, { niveau, porteur: nomDe(acteur) }), flags: { [ID]: { objet: objet.uuid } } };
  if (acteur?.cacheAuxJoueurs) message.whisper = game.users.filter(u => u.isGM).map(u => u.id);
  return Message.create(message);
}

/** Le bouton « Utiliser » d'une carte de texte : le jet de l'objet, pour qui dirige son porteur. */
async function utiliser(message) {
  const objet = await fromUuid(message.getFlag(ID, "objet") ?? "");
  const acteur = objet?.parent;
  if (!objet || !acteur) return ui.notifications.warn("Cet objet n'est plus sur une fiche.");
  if (!acteur.isOwner) return ui.notifications.warn(`Seul le joueur de ${acteur.name} peut utiliser ${objet.name}.`);
  if (acteur.type === "adversaire") return demanderJetAdversaire(acteur);
  return demanderJet(acteur, objet.type === "pouvoir" ? { pouvoir: objet } : { equipement: objet });
}

/* ------------------------------------------------------------------ */
/*  Aura : qui le touche subit autant de D6 que le niveau de la Carte   */
/* ------------------------------------------------------------------ */

async function jetDAura(acteur, carte) {
  const niveau = regles.niveauDe(acteur, carte);
  if (niveau < 1) { ui.notifications.warn(`${carte.name} est éteinte pour le moment.`); return null; }
  return lancer({
    acteur, titre: carte.name, sousTitre: `${nomDe(acteur)} · qui le touche`, couleur: TYPES_POUVOIR[carte.system.type]?.couleur ?? "#111111",
    des: niveau, detail: `Niveau ${niveau} : ${niveau}D6 de dégâts, sans Compétence`, type: "opposition", cout: 0, cache: acteur.cacheAuxJoueurs === true,
    // Une aura sans famille de dégâts notée sur sa Carte brûle, gèle ou électrise : dégâts Énergétiques.
    portee: 0, famille: regles.familleDe(carte.system.degats) || "dissipation"
  });
}

/** Depuis la carte du résultat : l'attaquant a touché, il subit l'aura. */
async function aura(message) {
  const c = message.getFlag(ID, "calcul");
  if (!c?.aura || c.aura.faite) return;
  const cible = await acteurDepuis(c.cible);
  const carte = await fromUuid(c.aura.objet);
  if (!cible?.isOwner || !carte) return ui.notifications.warn("Seul le joueur du personnage peut déclencher son aura.");
  const jet = await jetDAura(cible, carte);
  if (!jet) return;
  const total = totalDe(jet);
  if (total > 0) await riposter({ de: cible, versUuid: c.attaquant, total, famille: jet.famille || "dissipation", titre: carte.name, cache: jet.cache });
  const suite = { ...c, aura: { ...c.aura, faite: true } };
  if (message.canUserModify(game.user, "update")) await message.update({ content: contenuDeResolution(suite, cible), [`flags.${ID}.calcul`]: suite });
}

/* ------------------------------------------------------------------ */
/*  Immunité : autant d'activations par Scène que le niveau             */
/* ------------------------------------------------------------------ */

async function immunite(acteur, carte) {
  const max = regles.niveauDe(acteur, carte);
  const faites = Number(carte.getFlag(ID, "charges")) || 0;
  const Dialogue = foundry.applications.api.DialogV2;
  if (faites >= max) {
    const choix = await Dialogue.wait({
      classes: CLASSES_FENETRE, window: { title: `${carte.name} · épuisée pour cette Scène` }, position: { width: 420 }, rejectClose: false,
      content: `<div class="hq-jet hq-jet-simple"><p class="hq-jet-note">Les ${pluriel(max, "activation")} de la Scène sont faites. Un Point d'Audace ou une Blessure la recharge entièrement.</p></div>`,
      buttons: [{ action: "audace", label: "1 Point d'Audace" }, { action: "blessure", label: "1 Blessure" }, { action: "non", label: "Annuler", default: true }]
    });
    if (choix === "audace") {
      if ((acteur.system.audace?.value ?? 0) < 1) return ui.notifications.warn(`${acteur.name} n'a plus de Point d'Audace.`);
      const refus = refusAudace(acteur);
      if (refus) return ui.notifications.warn(refus);
      await depenserAudace(acteur);
    } else if (choix === "blessure") await acteur.blesser(1);
    else return null;
    await carte.setFlag(ID, "charges", 0);
    return bandeau(carte.name, `${nomDe(acteur)} recharge son immunité : ${choix === "audace" ? "1 Point d'Audace" : "1 Blessure"}.`, acteur);
  }
  await carte.setFlag(ID, "charges", faites + 1);
  await acteur.poserEffet({ sorte: "etat", etat: "Immunisé", duree: "Tour (1)" }, { source: carte.name, objet: carte.uuid, poseur: game.user.id });
  return bandeau(carte.name, `${nomDe(acteur)} active son immunité (${faites + 1} sur ${max} cette Scène)${carte.system.manifestation ? ` : ${carte.system.manifestation}` : ""}. Elle dure jusqu'à la fin de son tour suivant.`, acteur);
}

/* ------------------------------------------------------------------ */
/*  Contrôle des probabilités : des réussites en plus ou en moins       */
/* ------------------------------------------------------------------ */

/** Les paliers encore libres cette Scène. Du calcul pur. */
export function paliersLibres(niveau, pris = {}) {
  return regles.paliersDeChance(niveau).map(p => ({ ...p, reste: p.fois - (Number(pris?.[p.reussites]) || 0) })).filter(p => p.reste > 0);
}

/** Ajoute ou retire des réussites à un jet du tchat. Sur le poste de qui peut modifier le message : son auteur, ou le MJ. */
export async function executerChance(ordre) {
  const message = game.messages.get(ordre.message);
  const j = message?.getFlag(ID, "jet");
  if (!j) return false;
  const suite = { ...j, chance: (Math.trunc(j.chance) || 0) + (Math.trunc(ordre.valeur) || 0), chancePar: String(ordre.par ?? "") };
  await message.update({ content: carteJet(suite), [`flags.${ID}.jet`]: suite });
  return true;
}

async function chance(acteur, carte) {
  const pris = carte.getFlag(ID, "charges") ?? {};
  const libres = paliersLibres(regles.niveauDe(acteur, carte), pris);
  if (!libres.length) return ui.notifications.warn(`${carte.name} : tous les paliers de cette Scène sont dépensés.`);
  const jets = [...game.messages].filter(m => m.getFlag(ID, "jet") && m.visible !== false).slice(-8).reverse();
  if (!jets.length) return ui.notifications.warn("Aucun jet dans le tchat sur lequel peser.");
  const reponse = await foundry.applications.api.DialogV2.input({
    classes: CLASSES_FENETRE, window: { title: `${carte.name} · Tordre la chance` }, position: { width: 440 }, rejectClose: false, ok: { label: "Peser sur ce jet" },
    content: `<div class="hq-jet hq-jet-simple">
      <div class="hq-jet-bloc"><span class="hq-label">Sur quel jet ?</span><select name="jet">${jets.map(m => { const j = m.getFlag(ID, "jet"); return `<option value="${m.id}">${echappe(`${j.sousTitre?.split(" · ")[0] || m.speaker?.alias || "?"} · ${j.titre} · ${pluriel(totalDe(j), "réussite")}`)}</option>`; }).join("")}</select></div>
      <div class="hq-jet-bloc"><span class="hq-label">De combien ?</span><select name="palier">${libres.map(p => `<option value="${p.reussites}">${pluriel(p.reussites, "réussite")} (reste ${p.reste} fois cette Scène)</option>`).join("")}</select>
        <div class="hq-puces"><label class="hq-puce"><input type="radio" name="sens" value="1" checked><span>En plus</span></label><label class="hq-puce"><input type="radio" name="sens" value="-1"><span>En moins</span></label></div></div>
      <p class="hq-jet-note">La Carte agit juste avant le jet : pesez dessus dès que sa carte paraît. Tout se recharge à chaque Scène.</p>
    </div>`
  });
  if (!reponse) return null;
  const valeur = Math.trunc(Number(reponse.palier)) || 0;
  if (!libres.some(p => p.reussites === valeur)) return null;
  const ordre = { action: "chance", message: reponse.jet, valeur: valeur * (Number(reponse.sens) < 0 ? -1 : 1), par: `${carte.name} (${nomDe(acteur)})` };
  const message = game.messages.get(ordre.message);
  if (!message) return null;
  if (message.canUserModify(game.user, "update")) await executerChance(ordre);
  else if (game.users.activeGM) game.socket.emit(CANAL, ordre);
  else return ui.notifications.warn("Il faut un MJ connecté pour peser sur le jet d'un autre.");
  await carte.setFlag(ID, "charges", { ...pris, [valeur]: (Number(pris[valeur]) || 0) + 1 });
  return true;
}

/* ------------------------------------------------------------------ */
/*  Sorcellerie, Duplication de pouvoir, Vol de pouvoir : une Carte     */
/*  d'un autre, pour un temps, sur sa propre fiche                      */
/* ------------------------------------------------------------------ */

/**
 * Ce que la Carte laisse emprunter. Du calcul pur.
 * @param {string} sorte        sorcellerie, duplication ou vol
 * @param {number} niveau       Niveau de la Carte qui emprunte
 * @param {object[]} deja       Les Cartes déjà empruntées par elle : { nom, niveau, de }
 * @param {object} voulu        { nom, niveau, de } : la Carte visée, à son niveau d'origine
 * @param {string[]} [choisies] Sorcellerie : les Cartes déjà reproduites dans la Scène
 * @returns {{niveau:number, retirer:boolean, refus:string}} Le niveau obtenu, s'il faut d'abord rendre les précédentes, ou pourquoi c'est refusé.
 */
export function emprunt(sorte, niveau, deja, voulu, choisies = []) {
  if (sorte === "sorcellerie") {
    const connue = choisies.includes(voulu.nom);
    if (!connue && choisies.length >= niveau + 1) return { niveau: 0, retirer: false, refus: `Déjà ${pluriel(choisies.length, "pouvoir")} cette Scène : ${choisies.join(", ")}.` };
    return { niveau, retirer: true, refus: "" };
  }
  if (sorte === "vol") return { niveau: Math.min(niveau, voulu.niveau), retirer: true, refus: "" };
  // Duplication : les niveaux se répartissent entre les pouvoirs d'une même personne ; copier quelqu'un d'autre efface tout.
  const autre = deja.some(d => d.de !== voulu.de);
  const pris = autre ? 0 : deja.filter(d => d.nom !== voulu.nom).reduce((t, d) => t + d.niveau, 0);
  const reste = niveau - pris;
  if (reste < 1) return { niveau: 0, retirer: false, refus: `Les ${pluriel(niveau, "niveau", "niveaux")} de la Carte sont déjà répartis.` };
  return { niveau: Math.min(reste, voulu.niveau), retirer: autre, refus: "" };
}

async function emprunter(acteur, carte) {
  const sorte = mecanismeDe(carte);
  const niveau = regles.niveauDe(acteur, carte);
  const miennes = acteur.items.filter(i => i.getFlag(ID, "emprunt")?.par === carte.id);
  const deja = miennes.map(i => ({ id: i.id, nom: i.getFlag(ID, "emprunt").nom, niveau: i.system.niveau, de: i.getFlag(ID, "emprunt").de }));
  let sources = [];
  let de = "";
  if (sorte === "sorcellerie") {
    const pack = game.packs.get(`${ID}.pouvoirs`);
    if (!pack) return ui.notifications.warn("Le compendium des Cartes de Pouvoir est introuvable.");
    const index = await pack.getIndex({ fields: ["type", "system.niveau"] });
    sources = [...index].filter(e => e.type === "pouvoir" && e.name !== carte.name && !/^Patron/.test(e.name)).map(e => ({ uuid: e.uuid, nom: e.name, niveau: 5 })).sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  } else {
    // La cible : le jeton ciblé (touche T), sinon le jeton sélectionné qui n'est pas le sien.
    const cible = [...(game.user.targets ?? [])].map(j => j.actor).find(a => a && a !== acteur) ?? (canvas?.tokens?.controlled ?? []).map(j => j.actor).find(a => a && a !== acteur);
    if (!cible) return ui.notifications.warn("Ciblez ou sélectionnez d'abord le jeton du personnage touché, puis recommencez.");
    if (sorte === "vol" && !game.users.activeGM) return ui.notifications.warn("Il faut un MJ connecté : c'est son poste qui retire le pouvoir à la victime.");
    de = nomDe(cible);
    // Un pouvoir déjà volé, ou tombé à 0, n'est plus à prendre.
    sources = cible.items.filter(i => i.type === "pouvoir" && !i.getFlag(ID, "emprunt") && !(sorte === "vol" && regles.niveauxVoles(i))).map(i => ({ uuid: i.uuid, nom: i.name, niveau: i.system.niveau }));
    if (!sources.length) return ui.notifications.warn(`${de} n'a aucune Carte de Pouvoir à prendre.`);
  }
  const choisies = sorte === "sorcellerie" ? (carte.getFlag(ID, "charges") ?? []) : [];
  const titre = MECANISMES[sorte].bouton;
  const reponse = await foundry.applications.api.DialogV2.input({
    classes: CLASSES_FENETRE, window: { title: `${carte.name} · ${titre}` }, position: { width: 440 }, rejectClose: false, ok: { label: titre },
    content: `<div class="hq-jet hq-jet-simple"><div class="hq-jet-bloc"><span class="hq-label">${de ? `Les pouvoirs de ${echappe(de)}` : "Quel pouvoir ?"}</span>
      <select name="source">${sources.map(x => `<option value="${x.uuid}">${echappe(x.nom)}${de ? ` · niveau ${x.niveau}` : (choisies.includes(x.nom) ? " · déjà choisi cette Scène" : "")}</option>`).join("")}</select></div>
      <p class="hq-jet-note">${sorte === "sorcellerie" ? `Au niveau ${niveau} de votre Carte, un seul à la fois. ${pluriel(niveau + 1, "pouvoir")} par Scène${choisies.length ? ` ; déjà choisis : ${echappe(choisies.join(", "))}` : ""}.` : (sorte === "vol" ? `Vous lui prenez jusqu'à ${pluriel(niveau, "niveau", "niveaux")} : sa Carte les perd tant que dure le vol. Un seul pouvoir volé à la fois : le précédent retourne à sa victime.` : `${pluriel(niveau, "niveau", "niveaux")} à répartir entre ses pouvoirs, sans dépasser l'original. Copier quelqu'un d'autre efface tout.`)}</p></div>`
  });
  if (!reponse?.source) return null;
  const source = sources.find(x => x.uuid === reponse.source);
  const original = source ? await fromUuid(source.uuid) : null;
  if (!original) return null;
  const voulu = { nom: original.name, niveau: sorte === "sorcellerie" ? 5 : original.system.niveau, de };
  const accord = emprunt(sorte, niveau, deja, voulu, choisies);
  if (accord.refus) return ui.notifications.warn(`${carte.name} : ${accord.refus}`);
  const aRetirer = miennes.filter(i => accord.retirer || i.getFlag(ID, "emprunt").nom === voulu.nom).map(i => i.id);
  if (aRetirer.length) await acteur.deleteEmbeddedDocuments("Item", aRetirer);
  const donnees = original.toObject();
  delete donnees._id;
  donnees.name = `${original.name} (${carte.name})`;
  donnees.system.niveau = accord.niveau;
  donnees.system.coupSpecial = { nom: "", texte: "", utilise: false };
  donnees.flags = { ...donnees.flags, [ID]: { ...donnees.flags?.[ID], mecanisme: mecanismeDe(original), emprunt: { par: carte.id, nom: original.name, de, scene: sorte === "sorcellerie", ...(sorte === "vol" ? { vole: { uuid: original.uuid, niveaux: accord.niveau } } : {}) } } };
  delete donnees.flags[ID].vole;
  await acteur.createEmbeddedDocuments("Item", [donnees]);
  if (sorte === "sorcellerie" && !choisies.includes(voulu.nom)) await carte.setFlag(ID, "charges", [...choisies, voulu.nom]);
  const suite = sorte === "sorcellerie" ? "jusqu'à la fin de la Scène, ou jusqu'au prochain pouvoir reproduit"
    : (sorte === "vol" ? `${de} en perd ${pluriel(accord.niveau, "niveau", "niveaux")} tant que dure le vol` : "jusqu'au sommeil, à la perte de connaissance, ou à la prochaine personne copiée");
  return bandeau(carte.name, `${nomDe(acteur)} ${sorte === "sorcellerie" ? "reproduit" : (sorte === "vol" ? "vole" : "copie")} ${original.name}${de ? ` de ${de}` : ""}, au niveau ${accord.niveau} : ${suite}.`, acteur);
}

/** Rend une Carte empruntée : elle quitte la fiche. Volée, sa victime la retrouve (voir `suivreLesVols`). */
export async function rendre(objet) {
  if (!objet?.getFlag(ID, "emprunt") || !objet.parent) return null;
  return objet.parent.deleteEmbeddedDocuments("Item", [objet.id]);
}

/**
 * Vol de pouvoir, côté victime. La Carte volée porte le drapeau `vole` { niveaux, par, copie } : elle perd ces niveaux tant que la copie
 * du voleur existe. C'est le poste du MJ qui l'écrit, car le voleur n'a pas la main sur la fiche de sa victime.
 */
export async function marquerLeVol(copie) {
  const v = copie?.getFlag?.(ID, "emprunt")?.vole;
  const original = v?.uuid ? await fromUuid(v.uuid) : null;
  if (!original) return false;
  await original.setFlag(ID, "vole", { niveaux: v.niveaux, par: nomDe(copie.parent), copie: copie.uuid });
  return true;
}

export async function effacerLeVol(copie) {
  const v = copie?.getFlag?.(ID, "emprunt")?.vole;
  const original = v?.uuid ? await fromUuid(v.uuid) : null;
  if (original?.getFlag(ID, "vole")?.copie !== copie.uuid) return false;
  await original.unsetFlag(ID, "vole");
  return true;
}

/** Depuis la fiche de la victime, le MJ lui rend son pouvoir : la copie du voleur disparaît, ou à défaut la marque seule. */
export async function restituer(carte) {
  const v = carte?.getFlag?.(ID, "vole");
  if (!v || !game.user.isGM) return null;
  const copie = v.copie ? await fromUuid(v.copie) : null;
  if (copie?.parent) return copie.parent.deleteEmbeddedDocuments("Item", [copie.id]);
  return carte.unsetFlag(ID, "vole");
}

/* ------------------------------------------------------------------ */
/*  Le bouton de la fiche, et les branchements du tchat                 */
/* ------------------------------------------------------------------ */

/** Ce que la fiche affiche pour le mécanisme d'une Carte : le libellé de son bouton, et où elle en est. Du calcul pur. */
export function etatDuMecanisme(acteur, carte) {
  const sorte = mecanismeDe(carte);
  if (!sorte) return null;
  const niveau = regles.niveauDe(acteur, carte);
  const charges = carte.flags?.[ID]?.charges;
  let note = "";
  if (sorte === "aura") note = `Qui le touche subit ${niveau}D6 de dégâts. La carte du résultat le propose quand on vient de le frapper.`;
  if (sorte === "miroir") note = `En Réaction, sur la carte « doit réagir » : réussi, l'attaquant reçoit jusqu'à ${pluriel(niveau, "dégât")}. ${acteur.flags?.[ID]?.miroir ? "Déjà utilisé : il se recharge au début de son tour." : "Prêt."}`;
  if (sorte === "immunite") note = `${Math.max(0, niveau - (Number(charges) || 0))} sur ${niveau} cette Scène. Un Point d'Audace ou une Blessure la recharge.`;
  if (sorte === "rapide") note = `${regles.coupsRapides(niveau)} coups : après chaque jet, le bouton « Coup suivant » de sa carte.`;
  if (sorte === "chance") note = paliersLibres(niveau, charges ?? {}).map(p => `${p.reste} × ${p.reussites}`).join(", ") || "Tous les paliers sont dépensés pour cette Scène.";
  if (sorte === "sorcellerie") note = `${(charges ?? []).length} sur ${niveau + 1} pouvoirs cette Scène${(charges ?? []).length ? ` : ${charges.join(", ")}` : ""}.`;
  if (sorte === "duplication") note = `${pluriel(niveau, "niveau", "niveaux")} à répartir. Ciblez ou sélectionnez d'abord le jeton du personnage touché.`;
  if (sorte === "vol") note = `Jusqu'à ${pluriel(niveau, "niveau", "niveaux")}, que sa Carte perd tant que dure le vol. Ciblez ou sélectionnez d'abord le jeton de la victime.`;
  // Éteinte par un effet (Némésis) : rien à déclencher tant qu'elle n'a plus de niveau.
  if (niveau < 1) return { sorte, nom: MECANISMES[sorte].nom, bouton: "", note: "Éteinte pour le moment : la Carte n'a plus de niveau." };
  return { sorte, nom: MECANISMES[sorte].nom, bouton: MECANISMES[sorte].bouton, note };
}

/** Le bouton du mécanisme, sur la fiche. */
export async function declencher(carte) {
  const acteur = carte?.parent;
  const sorte = mecanismeDe(carte);
  if (!acteur || !sorte) return null;
  if (!acteur.isOwner) return ui.notifications.warn(`Seul le joueur de ${acteur.name} peut utiliser ${carte.name}.`);
  if (regles.niveauDe(acteur, carte) < 1) return ui.notifications.warn(`${carte.name} est éteinte pour le moment.`);
  if (sorte === "aura") return jetDAura(acteur, carte);
  if (sorte === "immunite") return immunite(acteur, carte);
  if (sorte === "chance") return chance(acteur, carte);
  if (["sorcellerie", "duplication", "vol"].includes(sorte)) return emprunter(acteur, carte);
  return null;
}

/** Attaque rapide : le coup suivant, depuis la carte du coup qui vient d'être porté. */
async function coupSuivant(message) {
  const j = message.getFlag(ID, "jet");
  if (!j?.rapide || j.rapide.suite || j.rapide.n >= j.rapide.max) return;
  const acteur = j.acteur ? await fromUuid(j.acteur) : null;
  const carte = j.objet ? await fromUuid(j.objet) : null;
  if (!acteur?.isOwner || !carte) return ui.notifications.warn("Seul le joueur qui a porté ce coup peut enchaîner.");
  const jet = await demanderJet(acteur, { pouvoir: carte, coupNumero: j.rapide.n + 1 });
  if (!jet) return;
  const suite = { ...j, rapide: { ...j.rapide, suite: true } };
  if (message.canUserModify(game.user, "update")) await message.update({ content: carteJet(suite), [`flags.${ID}.jet`]: suite });
}

export function brancher() {
  Hooks.on("renderChatMessageHTML", (message, html) => {
    if (!html?.querySelector) return;
    const sur = (selecteur, geste) => html.querySelector(selecteur)?.addEventListener("click", () => Promise.resolve(geste(message)).catch(erreur => console.error("Héroïque | Pouvoirs", erreur)));
    sur("[data-action='hqUtiliser']", utiliser);
    sur("[data-action='hqAura']", aura);
    sur("[data-action='hqCoupSuivant']", coupSuivant);
    // Chaque bouton ne reste que chez celui qui peut s'en servir.
    const reserver = (selecteur, reference) => {
      if (!html.querySelector(selecteur)) return;
      Promise.resolve(reference ? acteurDepuis(reference) : null).then(acteur => { if (!acteur?.isOwner) retirerBoutons(html, selecteur); }).catch(() => retirerBoutons(html, selecteur));
    };
    const objet = message.getFlag(ID, "objet");
    if (objet) reserver("[data-action='hqUtiliser']", objet.split(".Item.")[0]);
    reserver("[data-action='hqAura']", message.getFlag(ID, "calcul")?.cible);
  });
  // Vol de pouvoir : la Carte de la victime perd ses niveaux quand la copie du voleur arrive, et les retrouve quand elle part
  // (rendue, remplacée par un autre vol, ou retirée). Une seule écriture, sur le poste du MJ.
  const mjActif = () => game.user.isGM && game.users.activeGM?.isSelf;
  Hooks.on("createItem", objet => { if (mjActif() && objet.getFlag?.(ID, "emprunt")?.vole) marquerLeVol(objet).catch(erreur => console.error("Héroïque | Vol de pouvoir", erreur)); });
  Hooks.on("deleteItem", objet => { if (mjActif() && objet.getFlag?.(ID, "emprunt")?.vole) effacerLeVol(objet).catch(erreur => console.error("Héroïque | Vol de pouvoir", erreur)); });
  Hooks.once("ready", () => {
    // Peser sur le jet d'un autre passe par le poste du MJ.
    game.socket.on(CANAL, async (ordre, expediteur) => {
      if (ordre?.action !== "chance" || !game.user.isGM || !game.users.activeGM?.isSelf) return;
      // Seul le joueur d'un personnage qui possède cette Carte peut le demander, et jamais au-delà de 5 réussites.
      const demandeur = game.users.get(expediteur);
      const permis = demandeur && game.actors.some(a => a.testUserPermission(demandeur, "OWNER") && a.items.some(i => mecanismeDe(i) === "chance"));
      if (!permis || Math.abs(Math.trunc(ordre.valeur) || 0) > 5) return;
      try { await executerChance(ordre); } catch (erreur) { console.error("Héroïque | Contrôle des probabilités", erreur); }
    });
  });
}

export { aura, coupSuivant, utiliser };
