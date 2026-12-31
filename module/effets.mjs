/**
 * Les effets : ce qu'une Carte de Pouvoir ou un objet pose sur la fiche d'un personnage.
 * Un État, ou l'altération d'une capacité, pour un temps ou jusqu'à révocation.
 * Poser un effet sur la fiche d'un autre passe par le poste du MJ, seul à pouvoir écrire partout.
 */
import { ID, ETATS, DUREES, DUREE_NIVEAU, CARACTERISTIQUES, COMPETENCES, libelleAlteration, pluriel } from "./config.mjs";
import { peutRevoquer, peutUtiliser, retirerBoutons } from "./droits.mjs";

export { peutRevoquer };

const echappe = texte => foundry.utils.escapeHTML(String(texte ?? ""));
const CLASSES_FENETRE = ["hq-fenetre", "themed", "theme-light"];
const CANAL = `system.${ID}`;

/** Un soin de cette valeur, ou plus, guérit toutes les Blessures. */
export const SOIN_TOTAL = 99;

/**
 * La durée d'un effet au niveau de son objet. « Tour (niveau) » compte autant de tours que le niveau.
 * Une durée écrite par paliers, « Tour (1) / Scène / Séance », change avec le niveau : le premier palier au niveau 1,
 * le dernier pour tous les niveaux qui restent. Du calcul pur.
 */
export function dureeAuNiveau(duree, niveau = 1) {
  if (duree === DUREE_NIVEAU) return `Tour (${niveau})`;
  const paliers = String(duree ?? "").split(" / ");
  return paliers.length > 1 ? paliers[Math.min(paliers.length, Math.max(1, niveau)) - 1] : duree;
}

/** La valeur et la durée d'un effet au niveau actuel de son objet. Du calcul pur. */
export function resoudre(effet, niveau = 1) {
  return {
    ...effet,
    valeur: effet.parNiveau ? effet.valeur * niveau : effet.valeur,
    duree: dureeAuNiveau(effet.duree, niveau)
  };
}

/** « Soigne 2 Blessures » : un soin en quelques mots. Du calcul pur. */
export function libelleSoin(valeur) {
  return valeur >= SOIN_TOTAL ? "Soigne toutes les Blessures" : `Soigne ${pluriel(Math.max(0, valeur), "Blessure")}`;
}

/** « Aveuglé · Tour (1) », « Sens −2 · Tour (3) » : un effet en quelques mots. Du calcul pur. */
export function libelleEffet(effet, niveau = 1) {
  const e = resoudre(effet, niveau);
  if (e.sorte === "soin") return `${e.nom ? `${e.nom} : ` : ""}${libelleSoin(e.valeur)}`;
  let quoi = e.etat;
  if (e.sorte === "alteration") {
    if (e.cible === "caracteristiques.*") quoi = `Caractéristique au choix ${e.valeur < 0 ? "−" : "+"}${Math.abs(e.valeur)}`;
    else if (e.cible === "competences.*") quoi = `Compétence au choix ${e.valeur < 0 ? "−" : "+"}${Math.abs(e.valeur)}`;
    else quoi = libelleAlteration(e);
  }
  return `${e.nom ? `${e.nom} : ` : ""}${quoi}${e.passif ? " · passif" : ` · ${e.duree}`}`;
}

/** Les effets qu'un objet peut poser à son niveau actuel, passifs exclus : ce sont les boutons de sa carte. */
export function effetsDe(objet) {
  const niveau = objet?.system?.niveau ?? 1;
  return (objet?.system?.effets ?? []).map((e, i) => ({ ...e, i })).filter(e => !e.passif && e.niveau <= niveau).map(e => ({ i: e.i, libelle: libelleEffet(e, niveau) }));
}

/** L'acteur d'une référence : celui d'un jeton, ou une fiche du monde. */
export async function acteurDepuis(reference) {
  if (!reference) return null;
  const jeton = /^(Scene\.[^.]+\.Token\.[^.]+)/.exec(reference);
  const document = await fromUuid(jeton ? jeton[1] : reference);
  return document?.actor ?? (document?.documentName === "Actor" ? document : null);
}

/** La référence d'un acteur, à donner à `acteurDepuis`. */
const referenceDe = acteur => acteur.token?.uuid ?? acteur.uuid;

/** Écrit sur une fiche : directement si elle est à moi, sinon par le poste du MJ. */
async function ecrire(acteur, ordre) {
  if (acteur.isOwner) return executer(acteur, ordre);
  if (!game.users.activeGM) { ui.notifications.warn("Il faut un MJ connecté pour poser ou révoquer un effet sur la fiche d'un autre."); return false; }
  game.socket.emit(CANAL, { ...ordre, acteur: referenceDe(acteur), demandeur: game.user.id });
  return true;
}

/**
 * Exécute un ordre, chez celui qui a le droit d'écrire sur la fiche. Le poste du MJ revérifie le droit du demandeur :
 * on ne pose un effet qu'avec une Carte ou un objet à soi, et on ne révoque que ce qu'on a posé.
 */
async function executer(acteur, ordre) {
  const demandeur = game.users.get(ordre.demandeur) ?? game.user;
  if (ordre.action === "poser") {
    const objet = ordre.origine?.objet ? await fromUuid(ordre.origine.objet) : null;
    if (!peutUtiliser(objet, demandeur)) return false;
    await acteur.poserEffet(ordre.effet, { ...ordre.origine, poseur: demandeur.id });
  }
  if (ordre.action === "revoquer") {
    const effet = (acteur._source.system[ordre.sorte === "etat" ? "etats" : "alterations"] ?? []).find(e => e.id === ordre.id);
    if (!effet || !peutRevoquer(effet, demandeur)) return false;
    await acteur.revoquer(ordre.sorte, { id: ordre.id });
  }
  return true;
}

/** Tout ce qu'un objet maintient en ce moment, et sur qui : fiches du monde et jetons de la scène affichée. */
export function maintenus(objet) {
  if (!objet?.uuid) return [];
  const vus = new Map();
  for (const acteur of game.actors ?? []) vus.set(acteur.uuid, acteur);
  for (const jeton of canvas?.scene?.tokens ?? []) if (jeton.actor) vus.set(jeton.actor.uuid, jeton.actor);
  const liste = [];
  for (const acteur of vus.values()) {
    if (!["heros", "adversaire"].includes(acteur.type)) continue;
    for (const e of acteur._source.system.etats ?? []) if (e.objet === objet.uuid) liste.push({ reference: referenceDe(acteur), qui: acteur.token?.name ?? acteur.name, sorte: "etat", id: e.id, libelle: `${e.nom} · ${e.duree}` });
    for (const a of acteur._source.system.alterations ?? []) if (a.objet === objet.uuid) liste.push({ reference: referenceDe(acteur), qui: acteur.token?.name ?? acteur.name, sorte: "alteration", id: a.id, libelle: `${libelleAlteration(a)} · ${a.duree}` });
  }
  return liste;
}

/** Révoque un effet posé sur une fiche, la sienne ou celle d'un autre. */
export async function revoquer(reference, sorte, id) {
  const acteur = await acteurDepuis(reference);
  if (!acteur) return ui.notifications.warn("Cette fiche n'est plus là.");
  return ecrire(acteur, { action: "revoquer", sorte, id, demandeur: game.user.id });
}

/**
 * Pose un effet d'une Carte ou d'un objet : sur qui, pour combien de temps, puis l'écrit sur chaque fiche choisie.
 * @param {Item} objet    La Carte ou l'Équipement.
 * @param {number} index  Le rang de l'effet dans sa liste.
 */
export async function poser(objet, index) {
  const brut = objet?.system?.effets?.[index];
  if (!brut) return;
  const porteur = objet.parent ?? null;
  if (!peutUtiliser(objet, game.user)) return ui.notifications.warn(porteur ? `Seul le joueur de ${porteur.name} peut utiliser ${objet.name}.` : `Seul le MJ pose un effet depuis un objet qui n'est sur aucune fiche.`);
  const effet = resoudre(brut, objet.system.niveau ?? 1);
  const visees = new Set([...(game.user.targets ?? [])].map(t => t.document?.uuid));
  // Un joueur ne vise que les jetons qu'il voit : ceux que le MJ a cachés ne lui sont pas proposés.
  const jetons = (canvas?.scene?.tokens ?? []).filter(t => t.actor && ["heros", "adversaire"].includes(t.actor.type) && t.actor.uuid !== porteur?.uuid && (game.user.isGM || !t.hidden));
  const surSoi = /soi/i.test(objet.system.cibles ?? "") || (!visees.size && !jetons.length);
  const cibles = [];
  if (porteur && ["heros", "adversaire"].includes(porteur.type)) cibles.push({ cle: "soi", nom: `${porteur.name} (soi-même)`, acteur: porteur, coche: surSoi });
  for (const t of jetons) cibles.push({ cle: t.id, nom: t.name, acteur: t.actor, coche: visees.has(t.uuid) });
  if (!cibles.length) return ui.notifications.warn("Personne à qui poser cet effet : il faut un jeton sur la scène.");
  const options = liste => liste.map(([valeur, nom, choisi]) => `<option value="${echappe(valeur)}" ${choisi ? "selected" : ""}>${echappe(nom)}</option>`).join("");
  const auChoix = effet.sorte === "alteration" && effet.cible.endsWith(".*") ? effet.cible.split(".")[0] : "";
  const table = auChoix === "caracteristiques" ? CARACTERISTIQUES : COMPETENCES;
  const durees = DUREES.includes(effet.duree) ? DUREES : [effet.duree, ...DUREES];
  const reponse = await foundry.applications.api.DialogV2.input({
    classes: CLASSES_FENETRE, window: { title: `${objet.name} · ${effet.sorte === "soin" ? "Soigner" : "Poser un effet"}` }, position: { width: 440 }, rejectClose: false, ok: { label: effet.sorte === "soin" ? "Soigner" : "Poser" },
    content: `<div class="hq-jet hq-jet-simple">
      <div class="hq-jet-resume"><span class="hq-jet-detail">${echappe(libelleEffet(brut, objet.system.niveau ?? 1))}${effet.quand ? `, ${echappe(effet.quand)}` : ""}</span></div>
      <div class="hq-jet-bloc"><span class="hq-label">Sur qui ?</span><div class="hq-cases colonne">${cibles.map(c => `<label class="hq-case"><input type="checkbox" name="cible_${c.cle}" ${c.coche ? "checked" : ""}> ${echappe(c.nom)}</label>`).join("")}</div></div>
      ${auChoix ? `<div class="hq-jet-bloc"><span class="hq-label">${auChoix === "caracteristiques" ? "Quelle Caractéristique ?" : "Quelle Compétence ?"}</span><select name="choix">${options(Object.entries(table).map(([cle, nom]) => [cle, nom]))}</select></div>` : ""}
      ${effet.sorte === "soin"
    ? (effet.valeur >= SOIN_TOTAL ? "" : `<div class="hq-jet-bloc"><span class="hq-label">Combien de Blessures ?</span><div class="hq-cases"><label class="hq-case"><input type="number" name="soin" value="${effet.valeur}" min="1" max="${effet.valeur}" step="1"> sur ${effet.valeur} au plus</label></div></div>`)
    : `<div class="hq-jet-bloc"><span class="hq-label">Pour combien de temps ?</span><select name="duree">${options(durees.map(d => [d, d, d === effet.duree]))}</select></div>`}
      ${effet.sorte === "soin" ? `<p class="hq-jet-note">Chaque Blessure guérie redevient de l'Énergie Utilisée.</p>` : ""}
      ${effet.cible === "bouclier" ? `<div class="hq-jet-bloc"><span class="hq-label">Énergie changée en points de bouclier</span><div class="hq-cases"><label class="hq-case"><input type="number" name="bouclier" value="${Math.max(1, Math.min(effet.valeur, porteur?.system?.energie?.value ?? effet.valeur))}" min="1" max="${effet.valeur}" step="1"> sur ${effet.valeur} au plus</label></div>
        <p class="hq-jet-note">Chaque Énergie dépensée devient un point de bouclier. Chaque dégât qui frappe la bulle lui coûte un point.</p></div>` : ""}
    </div>`
  });
  if (!reponse) return;
  const choisies = cibles.filter(c => reponse[`cible_${c.cle}`]);
  if (!choisies.length) return ui.notifications.warn("Aucune fiche cochée.");
  const pose = { sorte: effet.sorte, etat: effet.etat, nom: effet.nom || objet.name, cible: auChoix ? `${auChoix}.${reponse.choix in table ? reponse.choix : Object.keys(table)[0]}` : effet.cible, valeur: effet.valeur, quand: effet.quand, duree: reponse.duree || effet.duree };
  // Un champ de force : autant de points que d'Énergie dépensée, dans la limite de ce que la Carte permet.
  if (pose.cible === "bouclier") {
    const points = Math.max(1, Math.min(effet.valeur, Math.trunc(Number(reponse.bouclier)) || 1));
    if (porteur?.isOwner && porteur.system?.energie) {
      if (porteur.system.energie.value < points) return ui.notifications.warn(`${porteur.name} n'a pas ${pluriel(points, "Énergie Disponible", "Énergies Disponibles")}.`);
      await porteur.depenser(points);
    }
    pose.valeur = points;
  }
  // Un soin : jamais plus que ce que la Carte ou l'objet permet.
  if (pose.sorte === "soin" && effet.valeur < SOIN_TOTAL) pose.valeur = Math.max(1, Math.min(effet.valeur, Math.trunc(Number(reponse.soin)) || effet.valeur));
  const origine = { source: porteur ? `${objet.name} de ${porteur.name}` : objet.name, objet: objet.uuid, poseur: game.user.id };
  const touchees = [];
  const references = [];
  for (const c of choisies) if (await ecrire(c.acteur, { action: "poser", effet: pose, origine })) { touchees.push(c.acteur.token?.name ?? c.acteur.name); references.push(referenceDe(c.acteur)); }
  if (!touchees.length) return;
  const quoi = pose.sorte === "soin" ? libelleSoin(pose.valeur) : (pose.sorte === "etat" ? pose.etat : libelleAlteration(pose));
  const Message = ChatMessage.implementation;
  await Message.create({
    speaker: Message.getSpeaker({ actor: porteur }),
    content: `<div class="hq-carte" style="--c:#FF9F1C"><header class="hq-carte-tete"><span class="hq-carte-titres"><span class="hq-carte-titre">${echappe(quoi)}</span><span class="hq-carte-sous">${echappe(origine.source)}${pose.sorte === "soin" ? "" : ` · ${echappe(pose.duree)}`}</span></span></header>
      <div class="hq-carte-corps"><div class="hq-carte-texte">${pose.sorte === "soin" ? "Pour" : "Posé sur"} <b>${echappe(touchees.join(", "))}</b>.${pose.sorte === "soin" ? " Chaque Blessure guérie redevient de l'Énergie Utilisée." : ""}${pose.sorte === "soin" ? "" : pose.sorte === "etat" ? ` ${echappe(Object.values(ETATS).find(e => e.nom === pose.etat)?.effet ?? "")}` : (pose.quand ? ` ${echappe(Maj(pose.quand))}.` : "")}</div>
      ${pose.sorte === "soin" ? "" : `<div class="hq-carte-boutons"><button type="button" class="hq-bouton" data-action="hqFinEffet" data-tooltip="La cause cesse : l'effet quitte les fiches où cette carte l'a posé.">Mettre fin à l'effet</button></div>`}</div></div>`,
    // Ce que la carte a posé, pour pouvoir y mettre fin d'un clic : un soin, lui, ne laisse rien sur la fiche.
    ...(pose.sorte === "soin" ? {} : { flags: { [ID]: { pose: { objet: objet.uuid, sorte: pose.sorte, etat: pose.etat ?? "", cible: pose.cible ?? "", quoi, poseur: game.user.id, cibles: references, fini: false } } } })
  });
}

/** Ce qu'une carte « Posé sur… » a posé et qui tient encore : le même effet, de la même source, sur les fiches qu'elle a touchées. */
export async function encorePoses(pose) {
  const tenus = [];
  const champ = pose?.sorte === "etat" ? "etats" : "alterations";
  for (const reference of pose?.cibles ?? []) {
    const acteur = await acteurDepuis(reference);
    for (const e of acteur?._source.system[champ] ?? []) {
      if (e.objet !== pose.objet || (pose.sorte === "etat" ? e.nom !== pose.etat : e.cible !== pose.cible)) continue;
      tenus.push({ reference, id: e.id, qui: acteur.token?.name ?? acteur.name });
    }
  }
  return tenus;
}

/**
 * « Mettre fin à l'effet » : la cause cesse, et l'effet quitte toutes les fiches où cette carte l'a posé.
 * À celui qui l'a posé, et au MJ. C'est la sortie d'un effet qui dure « tant que la cause dure » ou « jusqu'à révocation ».
 */
export async function mettreFin(message) {
  const pose = message.getFlag(ID, "pose");
  if (!pose) return false;
  if (!game.user.isGM && pose.poseur !== game.user.id) { ui.notifications.warn("Seul celui qui a posé cet effet, ou le MJ, peut y mettre fin."); return false; }
  const tenus = await encorePoses(pose);
  for (const tenu of tenus) await revoquer(tenu.reference, pose.sorte, tenu.id);
  if (message.isAuthor || game.user.isGM) await message.update({ [`flags.${ID}.pose.fini`]: true });
  if (!tenus.length) { ui.notifications.info("Cet effet n'était déjà plus sur aucune fiche."); return false; }
  await ChatMessage.implementation.create({ content: `<div class="hq-bandeau"><span class="hq-bandeau-titre">Fin de l'effet</span><span class="hq-bandeau-texte">${echappe(pose.quoi)} ne tient plus sur ${echappe(tenus.map(t => t.qui).join(", "))}.</span></div>` });
  return true;
}

const Maj = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

/** Branche le poste du MJ (il écrit pour les autres) et les boutons d'effet des cartes du tchat. */
export function brancher() {
  Hooks.once("ready", () => {
    // Le demandeur est celui que le serveur désigne comme expéditeur, jamais celui que le message prétend être.
    game.socket.on(CANAL, async (ordre, expediteur) => {
      if (!["poser", "revoquer"].includes(ordre?.action) || !expediteur || !game.user.isGM || !game.users.activeGM?.isSelf) return;
      try {
        const acteur = await acteurDepuis(ordre?.acteur);
        if (acteur) await executer(acteur, { ...ordre, demandeur: expediteur });
      } catch (erreur) { console.error("Héroïque | Effet demandé par un joueur", erreur); }
    });
  });
  Hooks.on("renderChatMessageHTML", (message, html) => {
    for (const bouton of html.querySelectorAll?.("[data-action='hqEffet']") ?? []) {
      bouton.addEventListener("click", async () => {
        const objet = await fromUuid(message.getFlag(ID, "jet")?.objet ?? "");
        if (!objet) return ui.notifications.warn("L'objet de ce jet n'existe plus.");
        await poser(objet, Number(bouton.dataset.i));
      });
    }
    // « Mettre fin à l'effet » : au poseur et au MJ, tant que l'effet tient encore sur une fiche.
    const fin = html.querySelector?.("[data-action='hqFinEffet']");
    if (fin) {
      const pose = message.getFlag(ID, "pose");
      const termine = () => {
        if (!html.querySelector(".hq-effet-fini")) fin.closest(".hq-carte-boutons")?.insertAdjacentHTML("beforebegin", `<div class="hq-carte-detail hq-effet-fini">Effet terminé.</div>`);
        retirerBoutons(html, "[data-action='hqFinEffet']");
      };
      if (pose?.fini) termine();
      else if (!pose || (!game.user.isGM && pose.poseur !== game.user.id)) retirerBoutons(html, "[data-action='hqFinEffet']");
      else {
        fin.addEventListener("click", () => mettreFin(message));
        // L'effet a pu finir autrement (durée écoulée, croix sur une fiche) : le bouton ne sert alors plus.
        // Posé à l'instant par un joueur sur la fiche d'un autre, c'est le poste du MJ qui écrit : la fiche peut avoir un temps de retard
        // sur la carte. On ne conclut donc « terminé » qu'après avoir laissé à l'effet le temps d'arriver.
        const verifier = (essais = 0) => encorePoses(pose).then(tenus => {
          if (tenus.length || !html.isConnected && essais > 0) return;
          if (Date.now() - (message.timestamp ?? 0) < 15000 && essais < 8) return void setTimeout(() => verifier(essais + 1), 1500);
          termine();
        }).catch(() => {});
        verifier();
      }
    }
  });
}
