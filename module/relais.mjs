/**
 * L'ordre de jeu d'une scène d'action : le relais (« Initiative Transmise », règles III.F.1).
 *
 * 1. Le MJ désigne le premier à agir, parmi tous les héros et tous les PNJ de la scène.
 * 2. À la fin de son tour, celui qui joue passe le relais à qui il veut, héros ou PNJ, pourvu qu'il n'ait pas encore joué dans
 *    ce Tour de Groupe. Celui-ci joue aussitôt, puis passe le relais à son tour.
 * 3. Quand tous ont joué, le Tour de Groupe finit. Le dernier à avoir reçu le relais ouvre le suivant : il joue deux fois de suite.
 * 4. Personne ne joue deux fois dans le même Tour de Groupe.
 *
 * Un PNJ dont le jeton est caché n'est proposé qu'au MJ, et n'empêche pas le Tour de Groupe de finir : il ne joue que si le MJ
 * lui passe le relais.
 *
 * L'état tient dans le réglage du monde « relais » : { courant, joues }. Seul le poste du MJ l'écrit ; un joueur qui passe le
 * relais le lui demande, et le poste du MJ revérifie que c'est bien son tour.
 */
import { ID } from "./config.mjs";

const CANAL = `system.${ID}`;
const CLASSES_FENETRE = ["hq-fenetre", "themed", "theme-light"];
const VIDE = Object.freeze({ courant: "", joues: [] });
const echappe = texte => foundry.utils.escapeHTML(String(texte ?? ""));

function reglage(cle, defaut) {
  try { return game.settings.get(ID, cle); } catch (erreur) { return defaut; }
}

/* ------------------------------------------------------------------ */
/*  Les règles, sans Foundry                                            */
/* ------------------------------------------------------------------ */

/** Remet un état lu d'un réglage dans sa forme : qui joue, et qui a déjà joué dans ce Tour de Groupe. */
export function normaliser(brut) {
  const etat = { courant: typeof brut?.courant === "string" ? brut.courant : "", joues: Array.isArray(brut?.joues) ? brut.joues.filter(u => typeof u === "string" && u) : [] };
  // Le moment où le combat a commencé : il distingue un Tour de Groupe 1 d'un autre (le Point d'Audace du Tour de Groupe s'y repère).
  if (Number(brut?.debut) > 0) etat.debut = Number(brut.debut);
  return etat;
}

/** Ceux à qui le relais peut encore passer : présents, debout, et qui n'ont pas joué dans ce Tour de Groupe. */
export function restants(etat, participants) {
  return participants.filter(p => p.uuid !== etat.courant && !etat.joues.includes(p.uuid) && !p.hors);
}

/** Ceux qui doivent encore jouer avant la fin du Tour de Groupe : les mêmes, sans les PNJ cachés, que seul le MJ fait entrer. */
export function attendus(etat, participants) {
  return restants(etat, participants).filter(p => !p.cache);
}

/** Où en est chacun : "joue" s'il a le relais, "passe" s'il l'a déjà passé dans ce Tour de Groupe, "" s'il attend. */
export function situation(etat, uuid) {
  if (etat.courant && uuid === etat.courant) return "joue";
  return etat.joues.includes(uuid) ? "passe" : "";
}

/**
 * Le relais passe. Rend le nouvel état, ou null si ce n'est pas permis.
 * @param {{courant: string, joues: string[]}} etat
 * @param {string} vers          Celui qui reçoit le relais.
 * @param {object[]} participants  Tous ceux de la scène : { uuid, hors }.
 */
export function transmettre(etat, vers, participants) {
  if (!restants(etat, participants).some(p => p.uuid === vers)) return null;
  return { ...etat, courant: vers, joues: [...etat.joues, etat.courant].filter(Boolean) };
}

/**
 * Tous ont joué : le Tour de Groupe suivant commence. Il est ouvert par le dernier à avoir reçu le relais, sauf si le MJ en
 * désigne un autre (le dernier est tombé, ou a quitté la scène). Rend le nouvel état, ou null s'il reste quelqu'un à faire jouer
 * (un PNJ caché ne compte pas).
 */
export function tourSuivant(etat, participants, vers = "") {
  if (attendus(etat, participants).length) return null;
  const debout = participants.filter(p => !p.hors);
  const ouvre = vers && debout.some(p => p.uuid === vers) ? vers : (debout.some(p => p.uuid === etat.courant) ? etat.courant : "");
  return ouvre ? { ...etat, courant: ouvre, joues: [] } : null;
}

/* ------------------------------------------------------------------ */
/*  Qui est en scène                                                    */
/* ------------------------------------------------------------------ */

/** Les héros du plateau : le personnage de chaque joueur, et tout héros dont un jeton est sur la scène affichée. */
export function herosAffiches() {
  const vus = new Map();
  for (const joueur of game.users) if (joueur.character?.type === "heros") vus.set(joueur.character.uuid, joueur.character);
  for (const jeton of canvas?.scene?.tokens ?? []) if (jeton.actor?.type === "heros") vus.set(jeton.actor.uuid, jeton.actor);
  return [...vus.values()];
}

/** Les PNJ du tableau : les adversaires dont un jeton est posé sur la scène affichée. `cache` : aucun de ses jetons n'est visible. */
export function pnjAffiches() {
  const vus = new Map();
  for (const jeton of canvas?.scene?.tokens ?? []) {
    if (jeton.actor?.type !== "adversaire") continue;
    const deja = vus.get(jeton.actor.uuid);
    if (deja) { deja.cache = deja.cache && Boolean(jeton.hidden); continue; }
    vus.set(jeton.actor.uuid, { acteur: jeton.actor, nom: jeton.name || jeton.actor.name, img: jeton.texture?.src || jeton.actor.img, cache: Boolean(jeton.hidden) });
  }
  return [...vus.values()];
}

/**
 * Désorienté : il reçoit le relais en dernier dans son camp. Tant qu'un autre de son camp attend, il n'est pas proposé. Du calcul pur.
 * @param {object[]} liste  Ceux à qui le relais peut passer : { camp, desoriente }.
 */
export function sansLesDesorientes(liste) {
  return liste.filter(p => !p.desoriente || !liste.some(q => q.camp === p.camp && !q.desoriente));
}

/** Tous ceux qui peuvent recevoir le relais, héros d'abord. */
export function participants() {
  const desoriente = a => (a.system.etats ?? []).some(e => e.nom === "Désorienté");
  const liste = herosAffiches().map(a => ({ uuid: a.uuid, acteur: a, nom: a.name, img: a.img, camp: "pj", hors: Boolean(a.system.energie?.horsDeCombat), cache: false, desoriente: desoriente(a) }));
  for (const p of pnjAffiches()) liste.push({ uuid: p.acteur.uuid, acteur: p.acteur, nom: p.nom, img: p.img, camp: "pnj", hors: Boolean(p.acteur.system.energie?.horsDeCombat), cache: p.cache, desoriente: desoriente(p.acteur) });
  return liste;
}

/** L'état du relais, lu dans les réglages du monde. Hors scène d'action : personne ne joue. */
export function etat() {
  if (!reglage("sceneAction", false)) return { ...VIDE, joues: [] };
  return normaliser(reglage("relais", VIDE));
}

/** L'acteur qui joue en ce moment, ou null. */
export function acteurQuiJoue() {
  const e = etat();
  if (!e.courant) return null;
  return participants().find(p => p.uuid === e.courant)?.acteur ?? null;
}

/* ------------------------------------------------------------------ */
/*  Le panneau où l'on choisit quelqu'un                                 */
/* ------------------------------------------------------------------ */

/** Le contenu du panneau : une vignette par personnage. */
export function panneau({ question, note = "", liste }) {
  const vignettes = liste.map(p => `<label class="hq-relais-carte ${p.camp}">
      <input type="radio" name="vers" value="${echappe(p.uuid)}">
      <img src="${echappe(p.img || "icons/svg/mystery-man.svg")}" alt="">
      <span class="hq-relais-nom">${echappe(p.nom)}</span>
      <span class="hq-relais-camp">${p.camp === "pj" ? "Héros" : (p.camp === "fin" ? "Fin" : (p.cache ? "PNJ caché" : "PNJ"))}</span>
    </label>`).join("");
  return `<div class="hq-jet hq-jet-simple"><div class="hq-jet-bloc"><span class="hq-label">${echappe(question)}</span><div class="hq-relais">${vignettes}</div></div>
    ${note ? `<p class="hq-jet-note">${echappe(note)}</p>` : ""}</div>`;
}

async function choisir({ titre, question, note, liste, bouton }) {
  const reponse = await foundry.applications.api.DialogV2.input({
    classes: CLASSES_FENETRE, window: { title: titre }, position: { width: 560 }, rejectClose: false, ok: { label: bouton },
    content: panneau({ question, note, liste })
  });
  if (!reponse) return null;
  if (!liste.some(p => p.uuid === reponse.vers)) { ui.notifications.warn("Personne n'est choisi : cliquez sur une vignette, puis validez."); return null; }
  return reponse.vers;
}

/**
 * Un bandeau dans le tchat. Si un PNJ caché y est nommé (`cache`), le texte complet ne va qu'au MJ :
 * les joueurs lisent `pourTous`, qui ne le trahit pas, ou rien du tout s'il est vide.
 */
async function annoncer(titre, texte, { cache = false, pourTous = "" } = {}) {
  const Message = ChatMessage.implementation;
  const bandeau = corps => `<div class="hq-bandeau"><span class="hq-bandeau-titre">${echappe(titre)}</span><span class="hq-bandeau-texte">${echappe(corps)}</span></div>`;
  if (!cache) return Message.create({ content: bandeau(texte) });
  await Message.create({ content: bandeau(texte), whisper: game.users.filter(u => u.isGM).map(u => u.id) });
  if (pourTous) await Message.create({ content: bandeau(pourTous) });
}

/* ------------------------------------------------------------------ */
/*  Les gestes                                                          */
/* ------------------------------------------------------------------ */

/** Le MJ ouvre la scène d'action : il désigne, parmi tous les héros et tous les PNJ, le premier à agir. */
export async function commencer() {
  if (!game.user.isGM) return false;
  const debout = participants().filter(p => !p.hors);
  if (!debout.length) { ui.notifications.warn("Personne en scène : posez des jetons, ou attribuez un personnage à un joueur."); return false; }
  const vers = await choisir({
    titre: "Scène d'action", question: "Qui ouvre le combat ?", liste: debout, bouton: "Commencer",
    note: "Ni score ni jet d'Initiative : à la fin de son tour, chacun passe le relais à qui n'a pas encore joué, héros ou PNJ. Le dernier à le recevoir ouvre le Tour de Groupe suivant."
  });
  if (!vers) return false;
  const premier = debout.find(p => p.uuid === vers);
  await game.settings.set(ID, "tourDeGroupe", 1);
  await game.settings.set(ID, "relais", { courant: vers, joues: [], debut: Date.now() });
  await game.settings.set(ID, "sceneAction", true);
  await annoncer("Tour de Groupe 1", `${premier.nom} ouvre le combat. À la fin de son tour, le relais passe à qui n'a pas encore joué.`,
    { cache: premier.cache, pourTous: "Le combat commence. À la fin de son tour, chacun passe le relais à qui n'a pas encore joué." });
  await premier.acteur.commencerSonTour({ cache: premier.cache });
  return true;
}

/** La scène d'action finit : plus personne ne joue. */
export async function arreter() {
  if (!game.user.isGM) return;
  await game.settings.set(ID, "relais", { courant: "", joues: [] });
}

/** Les héros qui finissent la Scène hors de combat après un surplus de dégâts : chacun doit une Balafre. */
export function balafresDues() {
  return herosAffiches().filter(a => a.system.energie.horsDeCombat && (a.getFlag(ID, "surplus") ?? 0) > 0);
}

/**
 * Fin du tour de celui qui joue : il passe le relais. Ouvert au joueur de celui qui joue, et au MJ pour tout le monde.
 * S'il ne reste personne, le Tour de Groupe suivant commence, ouvert par le dernier à avoir reçu le relais.
 */
export async function passer() {
  if (!reglage("sceneAction", false)) { ui.notifications.info("Aucune scène d'action en cours."); return false; }
  const e = etat();
  const tous = participants();
  const courant = tous.find(p => p.uuid === e.courant);
  const mj = game.user.isGM;
  if (!mj && !courant?.acteur.isOwner) { ui.notifications.warn("Ce n'est pas votre tour : seul celui qui joue passe le relais."); return false; }
  // Un joueur ne se voit proposer que ceux qu'il voit. Le MJ voit aussi les PNJ cachés, qu'il est seul à pouvoir faire jouer.
  const liste = sansLesDesorientes(mj ? restants(e, tous) : attendus(e, tous));
  const resteDesCaches = mj && liste.length > 0 && attendus(e, tous).length === 0;
  if (liste.length) {
    const FIN = "fin-du-tour";
    const choix = resteDesCaches ? [...liste, { uuid: FIN, nom: "Personne : le Tour de Groupe finit", img: "icons/svg/clockwork.svg", camp: "fin" }] : liste;
    const vers = await choisir({
      titre: "Passer le relais", question: courant ? `${courant.nom} passe le relais à…` : "Qui joue maintenant ?", liste: choix, bouton: "Passer le relais",
      note: `Tour de Groupe ${reglage("tourDeGroupe", 1)}. Ne sont proposés que ceux qui n'ont pas encore joué.${resteDesCaches ? " Il ne reste que des PNJ cachés : faites-en jouer un, ou finissez le Tour de Groupe." : (liste.length === 1 ? " C'est le dernier : il ouvrira aussi le Tour de Groupe suivant." : "")}`
    });
    if (!vers) return false;
    if (vers !== FIN) return demander({ action: "relais", vers, nouveau: false });
  }
  // Tous ont joué : le dernier à avoir reçu le relais ouvre le Tour de Groupe suivant. S'il est tombé, le MJ désigne quelqu'un.
  const debout = tous.filter(p => !p.hors);
  if (!debout.length) { ui.notifications.warn("Plus personne n'est debout."); return false; }
  if (courant && !courant.hors) {
    const oui = await foundry.applications.api.DialogV2.confirm({
      classes: CLASSES_FENETRE, window: { title: "Tour de Groupe suivant" }, position: { width: 440 }, rejectClose: false,
      content: `<div class="hq-jet hq-jet-simple"><p class="hq-jet-note">Tout le monde a joué. ${echappe(courant.nom)}, dernier à avoir reçu le relais, ouvre le Tour de Groupe ${reglage("tourDeGroupe", 1) + 1} et joue donc deux fois de suite.</p></div>`
    });
    return oui ? demander({ action: "relais", vers: courant.uuid, nouveau: true }) : false;
  }
  if (!mj) { ui.notifications.info("Le MJ désigne qui ouvre le Tour de Groupe suivant."); return false; }
  const vers = await choisir({ titre: "Tour de Groupe suivant", question: "Qui ouvre le Tour de Groupe suivant ?", liste: debout, bouton: "Commencer", note: "Le dernier à avoir reçu le relais n'est plus en état de jouer." });
  return vers ? demander({ action: "relais", vers, nouveau: true }) : false;
}

/** Envoie l'ordre à celui qui peut écrire l'état : soi-même si l'on est le MJ, sinon le MJ connecté. */
async function demander(ordre) {
  ordre.demandeur = game.user.id;
  if (game.user.isGM) return executer(ordre);
  if (!game.users.activeGM) { ui.notifications.warn("Il faut un MJ connecté pour passer le relais."); return false; }
  game.socket.emit(CANAL, ordre);
  return true;
}

/** Fait passer le relais, sur le poste du MJ, qui revérifie tout ce qu'un joueur lui demande. */
export async function executer(ordre) {
  if (!game.user.isGM || !reglage("sceneAction", false)) return false;
  const demandeur = game.users.get(ordre.demandeur) ?? game.user;
  const e = normaliser(reglage("relais", VIDE));
  const tous = participants();
  const courant = tous.find(p => p.uuid === e.courant);
  if (!demandeur.isGM && !courant?.acteur.testUserPermission(demandeur, "OWNER")) return false;
  const numero = reglage("tourDeGroupe", 1);
  if (ordre.nouveau) {
    const suivant = tourSuivant(e, tous, demandeur.isGM ? ordre.vers : "");
    if (!suivant) return false;
    const ouvre = tous.find(p => p.uuid === suivant.courant);
    await game.settings.set(ID, "tourDeGroupe", numero + 1);
    await game.settings.set(ID, "relais", suivant);
    await annoncer(`Tour de Groupe ${numero + 1}`, `${ouvre.nom}${suivant.courant === e.courant ? ", dernier à avoir reçu le relais," : ""} ouvre le Tour de Groupe${suivant.courant === e.courant ? " : il joue deux fois de suite" : ""}. Un Point d'Audace par Tour de Groupe.`,
      { cache: ouvre.cache, pourTous: "Un nouveau Tour de Groupe commence. Un Point d'Audace par Tour de Groupe." });
    await ouvre.acteur.commencerSonTour({ cache: ouvre.cache });
    return true;
  }
  const suivant = transmettre(e, ordre.vers, tous);
  if (!suivant) return false;
  const recoit = tous.find(p => p.uuid === ordre.vers);
  if (!demandeur.isGM && recoit.cache) return false;
  // Un Désorienté ne reçoit le relais d'un joueur qu'en dernier dans son camp ; le MJ, lui, reste libre.
  if (!demandeur.isGM && !sansLesDesorientes(attendus(e, tous)).some(p => p.uuid === ordre.vers)) return false;
  await game.settings.set(ID, "relais", suivant);
  // Un PNJ caché ne se nomme pas devant les joueurs : ni quand il reçoit le relais, ni quand il le passe.
  await annoncer("Relais", courant ? `${courant.nom} passe le relais à ${recoit.nom}.` : `${recoit.nom} reçoit le relais.`,
    { cache: Boolean(courant?.cache || recoit.cache), pourTous: recoit.cache ? "" : `${recoit.nom} reçoit le relais.` });
  await recoit.acteur.commencerSonTour({ cache: recoit.cache });
  return true;
}

/** À l'initialisation : le poste du MJ écoute les demandes des joueurs. */
export function brancher() {
  Hooks.once("ready", () => {
    // Le demandeur est celui que le serveur désigne comme expéditeur, jamais celui que le message prétend être.
    game.socket.on(CANAL, async (ordre, expediteur) => {
      if (ordre?.action !== "relais" || !expediteur || !game.user.isGM || !game.users.activeGM?.isSelf) return;
      try { await executer({ ...ordre, demandeur: expediteur }); } catch (erreur) { console.error("Héroïque | Relais", erreur); }
    });
  });
}
