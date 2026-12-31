/**
 * Les deux tableaux permanents : le plateau d'Énergie, affiché chez tout le monde,
 * et le tableau des PNJ, affiché chez le MJ seul.
 */
import { ID, IMAGES, RANGS, DUREE_REVOCABLE, CARACTERISTIQUES, pluriel, libelleAlteration } from "./config.mjs";
import { revoquer as revoquerEffet, peutRevoquer } from "./effets.mjs";
import * as relais from "./relais.mjs";
import { herosAffiches, pnjAffiches } from "./relais.mjs";
import { demanderJetAdversaire, enSceneAction, jetsCaches } from "./des.mjs";

const echappe = texte => foundry.utils.escapeHTML(String(texte ?? ""));
let racine = null;
let acteurs = new Map();
let attente = null;
const CLASSES_FENETRE = ["hq-fenetre", "themed", "theme-light"];

function reglage(cle, defaut) {
  try { return game.settings.get(ID, cle); } catch (erreur) { return defaut; }
}

/**
 * Chacun règle ses tableaux pour son poste : repliés ou étendus, plus petits ou plus grands.
 * Ces choix restent dans le navigateur ; ils ne changent rien chez les autres.
 */
const CLES_PLI = { energie: `${ID}.energiePlie`, pnj: `${ID}.pnjPlie` };
const CLE_ECHELLE = `${ID}.plateauEchelle`;
export const ECHELLE = { min: 0.6, max: 1.5 };
const memoire = { lire: cle => { try { return localStorage.getItem(cle); } catch (erreur) { return null; } }, ecrire: (cle, valeur) => { try { localStorage.setItem(cle, valeur); } catch (erreur) { /* navigation privée : le choix ne sera pas retenu */ } } };
const estPlie = bloc => memoire.lire(CLES_PLI[bloc]) === "1";

/** La taille des tableaux, entre 60 % et 150 %. Hors bornes ou illisible : la taille d'origine. Du calcul pur. */
export function bornerEchelle(n) {
  n = Number(n);
  if (!Number.isFinite(n) || n <= 0) return 1;
  return Math.round(Math.max(ECHELLE.min, Math.min(ECHELLE.max, n)) * 100) / 100;
}

function appliquerEchelle(n) {
  racine?.style.setProperty("--echelle", String(bornerEchelle(n)));
}

/** Le bouton qui replie un tableau à son bandeau, ou le déplie. */
function boutonPlier(bloc, nom) {
  const plie = estPlie(bloc);
  return `<button type="button" class="hq-plateau-plier" data-geste="plier" data-bloc="${bloc}" data-tooltip="${plie ? "Déplier" : "Replier au bandeau"}" aria-label="${plie ? "Déplier" : "Replier"} ${nom}" aria-expanded="${plie ? "false" : "true"}"><i class="fa-solid fa-chevron-${plie ? "down" : "up"}"></i></button>`;
}


function jetons(acteur, taille) {
  const mien = acteur.isOwner;
  return acteur.jetons.map(j => `<button type="button" class="hq-jeton ${j.etat === "utilisee" ? "utilisee" : (j.etat === "blessure" ? "blessure" : "")}" style="--t:${taille}px" data-geste="jeton" data-etat="${j.etat}" ${mien ? "" : "disabled"} aria-label="Énergie ${j.nom}"><img src="${IMAGES.energie}" alt=""></button>`).join("");
}

/** « Joue » pour celui qui a le relais, « A joué » pour ceux qui l'ont passé dans ce Tour de Groupe. */
function marqueDeTour(acteur, tour) {
  if (!tour.action) return "";
  const ou = relais.situation(tour.etat, acteur.uuid);
  if (ou === "joue") return '<span class="hq-marque joue">Joue</span>';
  return ou === "passe" ? '<span class="hq-marque">A joué</span>' : "";
}

/**
 * Le bouton de tour d'une ligne. En scène d'action, seul celui qui joue en a un : « passer le relais », pour son joueur et pour le MJ.
 * Hors scène d'action, le bouton de début de tour reste à qui tient la fiche.
 */
function boutonDeTour(acteur, nom, tour) {
  if (tour.action) {
    if (tour.etat.courant !== acteur.uuid || !(acteur.isOwner || game.user.isGM)) return "";
    return `<button type="button" class="hq-plateau-tour relais" data-geste="relais" data-tooltip="Fin de son tour : passer le relais" aria-label="${echappe(nom)} passe le relais"><i class="fa-solid fa-hand-point-right"></i></button>`;
  }
  if (!acteur.isOwner) return "";
  return `<button type="button" class="hq-plateau-tour" data-geste="tour" data-tooltip="Début de son tour : l'Énergie Utilisée revient" aria-label="Début du tour de ${echappe(nom)}"><i class="fa-solid fa-play"></i></button>`;
}

/** Les États et les altérations posés sur un héros, sous sa ligne : chacun les lit ; le MJ et celui qui a posé l'effet y mettent fin d'une croix. */
function etatsDuHeros(acteur) {
  const s = acteur.system;
  const croix = (sorte, e, quoi) => (e.id && (game.user.isGM || peutRevoquer(e, game.user)) ? `<button type="button" class="hq-etiquette-croix" data-geste="finEffet" data-sorte="${sorte}" data-id="${echappe(e.id)}" data-tooltip="Mettre fin" aria-label="Mettre fin à ${echappe(quoi)} sur ${echappe(acteur.name)}">×</button>` : "");
  const etiquettes = s.etats.map(e => `<span class="hq-etiquette orange" data-tooltip="${echappe(e.source || "")}">${echappe(e.nom)} · ${echappe(e.finit ? "fin de ce tour" : e.duree)}${croix("etat", e, e.nom)}</span>`)
    .concat((s.enVigueur ?? []).filter(a => !a.passif).map(a => `<span class="hq-etiquette blanche" data-tooltip="${echappe(a.source || "")}">${echappe(libelleAlteration(a))} · ${echappe(a.finit ? "fin de ce tour" : a.duree)}${croix("alteration", a, libelleAlteration(a))}</span>`));
  return etiquettes.length ? `<div class="hq-plateau-etats" data-uuid="${acteur.uuid}">${etiquettes.join("")}</div>` : "";
}

function ligneHeros(acteur, tour) {
  const s = acteur.system;
  const marque = marqueDeTour(acteur, tour);
  const audace = Array.from({ length: s.audace.max }, (x, i) => `<button type="button" class="hq-jeton-audace ${i < s.audace.value ? "disponible" : "depense"}" data-geste="audace" data-etat="${i < s.audace.value ? "disponible" : "depense"}" ${acteur.isOwner ? "" : "disabled"} aria-label="Point d'Audace"><img src="${IMAGES.audace}" alt=""></button>`).join("");
  return `<div class="hq-plateau-ligne ${s.energie.horsDeCombat ? "hors" : ""} ${marque.includes("joue") ? "actif" : ""}" data-uuid="${acteur.uuid}">
    ${acteur.testUserPermission(game.user, "LIMITED") ? `<button type="button" class="hq-plateau-portrait" data-geste="ouvrir" data-tooltip="Ouvrir la fiche"><img src="${echappe(acteur.img)}" alt=""></button>` : `<span class="hq-plateau-portrait"><img src="${echappe(acteur.img)}" alt=""></span>`}
    <span class="hq-plateau-nom">${echappe(acteur.name)}${s.energie.horsDeCombat ? '<i>Hors de combat</i>' : marque}</span>
    <span class="hq-plateau-jetons">${jetons(acteur, 22)}</span>
    <span class="hq-plateau-audace">${audace}</span>
    ${boutonDeTour(acteur, acteur.name, tour)}
  </div>${etatsDuHeros(acteur)}`;
}

function lignePNJ({ acteur, nom }, tour) {
  const s = acteur.system;
  const rang = RANGS[s.rang] ?? RANGS.sbire;
  const hors = s.energie.horsDeCombat;
  const titreRang = s.estBande || (s.rang === "sbire" && s.energie.max > 1) ? `Bande de ${s.energie.max} Sbires` : rang.nom;
  // Chaque État, chaque altération posée porte sa croix : le MJ y met fin d'un clic, sans ouvrir la fiche.
  const croix = (sorte, e, quoi) => (e.id ? `<button type="button" class="hq-etiquette-croix" data-geste="finEffet" data-sorte="${sorte}" data-id="${echappe(e.id)}" data-tooltip="Mettre fin" aria-label="Mettre fin à ${echappe(quoi)} sur ${echappe(nom)}">×</button>` : "");
  const etats = (hors ? ['<span class="hq-etiquette rouge">Hors de combat</span>'] : []).concat(s.etats.map(e => `<span class="hq-etiquette orange">${echappe(e.nom)} · ${echappe(e.finit ? "fin de ce tour" : e.duree)}${croix("etat", e, e.nom)}</span>`))
    .concat((s.enVigueur ?? []).filter(a => !a.passif).map(a => `<span class="hq-etiquette blanche">${echappe(libelleAlteration(a))} · ${echappe(a.finit ? "fin de ce tour" : a.duree)}${croix("alteration", a, libelleAlteration(a))}</span>`)).join("");
  const actions = s.actions.max ? `<span class="hq-plateau-chiffre"><span>${s.actions.max > 1 ? "Actions spéciales" : "Action spéciale"}</span><span class="hq-plateau-points">${Array.from({ length: s.actions.max }, (x, i) => `<button type="button" class="hq-point-action ${i < s.actions.value ? "disponible" : "depense"}" data-geste="action" data-etat="${i < s.actions.value ? "disponible" : "depense"}" aria-label="Action spéciale"></button>`).join("")}</span></span>` : "";
  const bande = s.bonusBande ? `<span class="hq-plateau-chiffre"><span>En bande</span><b>+${s.bonusBande}D6</b></span>` : "";
  return `<div class="hq-plateau-pnj ${hors ? "hors" : ""}" data-uuid="${acteur.uuid}">
    <div class="hq-plateau-pnj-texte">
      <div class="hq-plateau-pnj-tete"><button type="button" class="hq-plateau-nom" data-geste="ouvrir" data-tooltip="Ouvrir la fiche">${echappe(nom)}</button><span class="hq-etiquette penche" style="background:${rang.couleur};color:${rang.encre}">${echappe(titreRang)}</span>${marqueDeTour(acteur, tour)}${etats}${boutonDeTour(acteur, nom, tour)}</div>
      <div class="hq-plateau-pnj-pied"><span class="hq-plateau-jetons">${jetons(acteur, 21)}</span>${actions}${bande}</div>
    </div>
    <div class="hq-plateau-reserve"><button type="button" data-geste="reserve" ${hors ? "disabled" : ""} aria-label="Lancer la réserve de ${echappe(nom)}"><span>RÉSERVE</span><b>${s.reserveTotale}D6</b></button><span class="hq-plateau-depense">DÉP. MAX <b>${s.depenseMax}</b></span></div>
  </div>`;
}

function entete(titre, classe, icone, droite) {
  return `<header class="hq-plateau-tete ${classe}" data-poignee><span class="hq-plateau-icone"><i class="fa-solid ${icone}"></i></span><h2>${titre}</h2>${droite}</header>`;
}

/** Le contenu des deux tableaux. */
export function composer() {
  acteurs = new Map();
  const heros = herosAffiches();
  for (const acteur of heros) acteurs.set(acteur.uuid, acteur);
  const action = enSceneAction();
  const numero = reglage("tourDeGroupe", 1);
  const pnjDeLaScene = pnjAffiches();
  const tour = { action, numero, etat: relais.etat() };
  let html = `<section class="hq-plateau-bloc energie ${estPlie("energie") ? "plie" : ""}" aria-label="Plateau d'Énergie">
    ${entete("Plateau d'Énergie", "vert", "fa-bolt", `<span class="hq-etiquette noire">${action ? `Tour de Groupe ${numero}` : "Hors scène d'action"}</span>${boutonPlier("energie", "le plateau d'Énergie")}`)}
    <div class="hq-plateau-corps">${heros.length ? heros.map(a => ligneHeros(a, tour)).join("") : '<p class="hq-plateau-vide">Aucun héros pour l\'instant : attribuez un personnage à un joueur, ou posez le jeton d\'un héros sur la scène.</p>'}
      <p class="hq-plateau-legende">Vif : Disponible. Pâle : Utilisée. Sur fond rouge : Blessure.</p></div>
  </section>`;
  if (game.user.isGM) {
    const pnj = pnjDeLaScene;
    for (const p of pnj) acteurs.set(p.acteur.uuid, p.acteur);
    html += `<section class="hq-plateau-bloc pnj ${estPlie("pnj") ? "plie" : ""}" aria-label="Tableau des PNJ">
      ${entete("Tableau des PNJ", "rouge", "fa-user-secret", `<span class="hq-etiquette noire">MJ seulement</span>${boutonPlier("pnj", "le tableau des PNJ")}`)}
      <div class="hq-plateau-corps">${pnj.length ? pnj.map(p => lignePNJ(p, tour)).join("") : '<p class="hq-plateau-vide">Aucun PNJ sur cette scène : posez le jeton d\'un adversaire.</p>'}
        <label class="hq-plateau-secret ${jetsCaches() ? "actif" : ""}" data-tooltip="Coché : les jets des PNJ ne partent que chez le MJ, et les joueurs n'en voient ni les dés ni les réussites. Décoché : tout se voit."><input type="checkbox" data-geste="secret" ${jetsCaches() ? "checked" : ""}> <i class="fa-solid ${jetsCaches() ? "fa-eye-slash" : "fa-eye"}"></i> Jets des PNJ cachés aux joueurs</label>
        <p class="hq-plateau-legende">Un clic sur la réserve lance le jet. Clic droit sur un jeton : Blessure ; sur une Blessure : soignée, elle redevient Utilisée.</p></div>
    </section>`;
  }
  // Le coin : on le tire pour rétrécir ou étendre les tableaux.
  html += `<span class="hq-plateau-coin" data-coin data-tooltip="Tirer pour rétrécir ou étendre. Double-clic : taille d'origine."><i class="fa-solid fa-up-right-and-down-left-from-center"></i></span>`;
  return html;
}

/** Redessine les deux tableaux. */
export function dessiner() {
  if (racine) racine.innerHTML = composer();
}

/** Redessine bientôt : plusieurs changements d'affilée ne donnent qu'un seul dessin. */
export function rafraichir() {
  clearTimeout(attente);
  attente = setTimeout(dessiner, 60);
}

async function geste(evenement, droit = false) {
  const cible = evenement.target.closest("[data-geste]");
  if (!cible || cible.disabled) return;
  const acteur = acteurs.get(cible.closest("[data-uuid]")?.dataset.uuid);
  const nom = cible.dataset.geste;
  if (droit && nom !== "jeton") return;
  evenement.preventDefault();
  if (nom === "secret") {
    if (game.user.isGM) await game.settings.set(ID, "jetsCaches", !jetsCaches());
    return dessiner();
  }
  if (nom === "plier") {
    const bloc = cible.dataset.bloc in CLES_PLI ? cible.dataset.bloc : "pnj";
    memoire.ecrire(CLES_PLI[bloc], estPlie(bloc) ? "0" : "1");
    return dessiner();
  }
  if (!acteur) return;
  // Mettre fin à un effet : le MJ sur toute fiche ; un joueur sur ce qu'il a posé lui-même (la demande passe alors par le poste du MJ).
  if (nom === "finEffet") return game.user.isGM ? acteur.revoquer(cible.dataset.sorte, { id: cible.dataset.id }) : revoquerEffet(acteur.token?.uuid ?? acteur.uuid, cible.dataset.sorte, cible.dataset.id);
  if (nom === "ouvrir") return acteur.testUserPermission(game.user, "LIMITED") ? acteur.sheet.render({ force: true }) : null;
  if (!acteur.isOwner) return;
  if (nom === "jeton") return acteur.basculerJeton(cible.dataset.etat, { blessure: droit || evenement.shiftKey });
  if (nom === "audace") return acteur.audace(cible.dataset.etat === "disponible" ? -1 : 1);
  if (nom === "relais") return relais.passer();
  if (nom === "tour") return enSceneAction() ? null : acteur.commencerSonTour();
  if (nom === "reserve") return demanderJetAdversaire(acteur);
  if (nom === "action") {
    const a = acteur.system.actions;
    return acteur.update({ "system.actions.value": Math.max(0, Math.min(a.max, a.value + (cible.dataset.etat === "disponible" ? -1 : 1))) });
  }
}

/** Les tableaux se déplacent par leur bandeau ; la place choisie est gardée sur cet ordinateur. */
function rendreDeplacable() {
  let depart = null;
  let taille = null;
  racine.addEventListener("pointerdown", evenement => {
    // Le coin : la largeur que prend le geste donne la nouvelle taille, toutes proportions gardées.
    if (evenement.target.closest("[data-coin]")) {
      const cadre = racine.getBoundingClientRect();
      taille = { x: evenement.clientX, largeur: Math.max(1, cadre.width), echelle: bornerEchelle(memoire.lire(CLE_ECHELLE) ?? 1) };
      racine.setPointerCapture(evenement.pointerId);
      evenement.preventDefault();
      return;
    }
    if (!evenement.target.closest("[data-poignee]") || evenement.target.closest("button")) return;
    const cadre = racine.getBoundingClientRect();
    depart = { x: evenement.clientX - cadre.left, y: evenement.clientY - cadre.top };
    racine.setPointerCapture(evenement.pointerId);
  });
  racine.addEventListener("pointermove", evenement => {
    if (taille) {
      taille.nouvelle = bornerEchelle(taille.echelle * (taille.largeur + evenement.clientX - taille.x) / taille.largeur);
      return appliquerEchelle(taille.nouvelle);
    }
    if (!depart) return;
    const x = Math.max(0, Math.min(window.innerWidth - 120, evenement.clientX - depart.x));
    const y = Math.max(0, Math.min(window.innerHeight - 60, evenement.clientY - depart.y));
    racine.style.left = `${x}px`;
    racine.style.top = `${y}px`;
  });
  const lacher = () => {
    if (taille) {
      if (taille.nouvelle) memoire.ecrire(CLE_ECHELLE, String(taille.nouvelle));
      taille = null;
      return;
    }
    if (!depart) return;
    depart = null;
    localStorage.setItem(`${ID}.plateau`, JSON.stringify({ left: racine.style.left, top: racine.style.top }));
  };
  racine.addEventListener("pointerup", lacher);
  racine.addEventListener("pointercancel", lacher);
  // Double-clic sur le coin : retour à la taille d'origine.
  racine.addEventListener("dblclick", evenement => {
    if (!evenement.target.closest("[data-coin]")) return;
    memoire.ecrire(CLE_ECHELLE, "1");
    appliquerEchelle(1);
  });
}

/** Pose les tableaux à l'écran et les tient à jour. À appeler une fois le jeu prêt. */
export function brancher() {
  racine = document.createElement("aside");
  racine.id = "hq-plateau";
  racine.className = "hq-plateau";
  // Par défaut : à droite des outils de la scène, sous la barre des scènes.
  let place = null;
  try { place = JSON.parse(localStorage.getItem(`${ID}.plateau`)); } catch (erreur) { /* place jamais choisie */ }
  const outils = document.querySelector("#scene-controls")?.getBoundingClientRect();
  const scenes = document.querySelector("#scene-navigation")?.getBoundingClientRect();
  racine.style.left = place?.left ?? `${Math.round((outils?.right ?? 100) + 16)}px`;
  racine.style.top = place?.top ?? `${Math.round(Math.min(scenes?.bottom ?? 48, 120) + 14)}px`;
  document.body.append(racine);
  appliquerEchelle(memoire.lire(CLE_ECHELLE) ?? 1);
  racine.addEventListener("click", evenement => geste(evenement));
  racine.addEventListener("contextmenu", evenement => geste(evenement, true));
  rendreDeplacable();
  for (const crochet of ["updateActor", "createActor", "deleteActor", "createToken", "updateToken", "deleteToken", "canvasReady", "updateUser", "updateSetting", "createSetting"]) Hooks.on(crochet, rafraichir);
  dessiner();
}

function annoncer(titre, texte) {
  return ChatMessage.implementation.create({ content: `<div class="hq-bandeau"><span class="hq-bandeau-titre">${echappe(titre)}</span><span class="hq-bandeau-texte">${echappe(texte)}</span></div>` });
}

/**
 * La Balafre (III.D.2) : un héros resté hors de combat jusqu'à la fin de la Scène, après un surplus de dégâts, perd 1 niveau
 * d'une Caractéristique que le MJ choisit selon la nature de la blessure. Le MJ peut y renoncer (relevé à temps, choix de table).
 */
export async function proposerBalafre(heros) {
  if (!game.user.isGM) return null;
  const natures = { ordinaire: "physique, d'origine ordinaire", surnaturelle: "physique, d'origine surnaturelle", sociale: "sociale", psychologique: "psychologique" };
  const soins = { ordinaire: "l'Infirmerie de Pointe du Quartier Général", surnaturelle: "le Sanctuaire Occulte du Quartier Général", sociale: "une intrigue", psychologique: "une intrigue" };
  const surplus = heros.getFlag(ID, "surplus") ?? 0;
  const reponse = await foundry.applications.api.DialogV2.input({
    classes: CLASSES_FENETRE, window: { title: `Balafre · ${heros.name}` }, position: { width: 460 }, rejectClose: false, ok: { label: "Valider" },
    content: `<div class="hq-jet hq-jet-simple">
      <p class="hq-jet-note">${echappe(heros.name)} finit la Scène hors de combat, après un surplus de ${pluriel(surplus, "Blessure")} : il reçoit une Balafre, qui retire 1 niveau à une Caractéristique.</p>
      <div class="hq-jet-bloc"><span class="hq-label">Quelle Caractéristique ?</span><select name="caracteristique">${Object.entries(CARACTERISTIQUES).map(([cle, nom]) => `<option value="${cle}">${nom} (${heros.system.caracteristiques[cle]} → ${Math.max(0, heros.system.caracteristiques[cle] - 1)})</option>`).join("")}</select></div>
      <div class="hq-jet-bloc"><span class="hq-label">Quelle Balafre ?</span><select name="nature">${Object.entries(natures).map(([cle, nom]) => `<option value="${cle}">${nom[0].toUpperCase()}${nom.slice(1)}</option>`).join("")}</select></div>
      <div class="hq-jet-bloc"><span class="hq-label">La trace qu'elle laisse</span><input type="text" name="trace" value="" placeholder="Une cicatrice, une réputation ternie, une peur…"></div>
      <div class="hq-cases"><label class="hq-case"><input type="checkbox" name="aucune"> Pas de Balafre cette fois</label></div></div>`
  });
  if (!reponse || reponse.aucune) return null;
  const cle = reponse.caracteristique in CARACTERISTIQUES ? reponse.caracteristique : Object.keys(CARACTERISTIQUES)[0];
  const nature = reponse.nature in natures ? reponse.nature : "ordinaire";
  const reste = Math.max(0, heros.system.caracteristiques[cle] - 1);
  const trace = String(reponse.trace ?? "").trim();
  await heros.createEmbeddedDocuments("Item", [{ name: trace || `Balafre ${natures[nature].split(",")[0]}`, type: "balafre", system: { caracteristique: cle, description: `Balafre ${natures[nature]}. Elle se soigne entre deux scénarios : ${soins[nature]}.` } }]);
  await ChatMessage.implementation.create({
    speaker: ChatMessage.implementation.getSpeaker({ actor: heros }),
    content: `<div class="hq-carte" style="--c:#111111"><header class="hq-carte-tete"><span class="hq-carte-titres"><span class="hq-carte-titre">Balafre</span><span class="hq-carte-sous">${echappe(heros.name)} · ${echappe(natures[nature])}</span></span></header>
      <div class="hq-carte-corps"><div class="hq-carte-texte">${trace ? `${echappe(trace)}. ` : ""}<b>${CARACTERISTIQUES[cle]} ${reste}</b> : 1 niveau de moins, jusqu'à sa guérison (${echappe(soins[nature])}, entre deux scénarios).${reste === 0 ? " <b>À 0, le héros quitte le scénario et devient un PNJ confié au MJ.</b>" : ""}</div></div></div>`
  });
  return cle;
}

/** Fin de Scène, de Séance ou de scénario, pour tous les héros du plateau et tous les PNJ de la scène. */
export async function finir() {
  if (!game.user.isGM) return ui.notifications.warn("Seul le MJ finit une Scène.");
  const choix = { scene: ["Fin de Scène", "Toute l'Énergie revient, Blessures comprises. Les Motivations peuvent resservir, les États de la Scène s'effacent."], seance: ["Fin de Séance", "En plus : les Coups spéciaux sont de nouveau prêts."], scenario: ["Fin de scénario", "En plus : les Points d'Audace reviennent."] };
  const reponse = await foundry.applications.api.DialogV2.input({
    classes: CLASSES_FENETRE, window: { title: "Finir" }, position: { width: 440 }, rejectClose: false, ok: { label: "Finir" },
    content: `<div class="hq-jet hq-jet-simple"><div class="hq-jet-bloc"><span class="hq-label">Que finit-on ?</span><div class="hq-cases colonne">${Object.entries(choix).map(([cle, c], i) => `<label class="hq-case"><input type="radio" name="jusque" value="${cle}" ${i === 0 ? "checked" : ""}> <b>${c[0]}</b> : ${c[1]}</label>`).join("")}</div></div>
      <div class="hq-jet-bloc"><span class="hq-label">XP gagnés par chaque héros</span><input type="number" name="xp" value="0" min="0" max="99" step="1"></div>
      <p class="hq-jet-note">Pour tous les héros du plateau et tous les PNJ de la scène affichée. Les XP s'ajoutent sur chaque fiche de héros, où le joueur les dépense.</p></div>`
  });
  if (!reponse) return;
  const jusque = reponse.jusque in choix ? reponse.jusque : "scene";
  const xp = Math.max(0, Math.min(99, Math.trunc(Number(reponse.xp)) || 0));
  // Les Balafres se décident avant que l'Énergie ne revienne : qui finit la Scène hors de combat après un surplus de dégâts.
  for (const heros of relais.balafresDues()) await proposerBalafre(heros);
  for (const acteur of [...herosAffiches(), ...pnjAffiches().map(p => p.acteur)]) await acteur.finDeScene(jusque);
  if (xp) for (const heros of herosAffiches()) await heros.update({ "system.xp.total": heros._source.system.xp.total + xp, "system.xp.disponible": heros._source.system.xp.disponible + xp });
  if (enSceneAction()) await game.settings.set(ID, "sceneAction", false);
  await relais.arreter();
  // Ce qui dure « tant que la cause dure » ou « jusqu'à révocation » ne finit pas seul : le bandeau rappelle ce qui reste en place.
  const restent = [];
  const sansFin = duree => ["Tant que la cause dure", DUREE_REVOCABLE].includes(duree);
  for (const acteur of [...herosAffiches(), ...pnjAffiches().filter(p => !p.cache).map(p => p.acteur)]) {
    const nom = acteur.token?.name ?? acteur.name;
    for (const e of acteur._source.system.etats ?? []) if (sansFin(e.duree)) restent.push(`${e.nom} sur ${nom}`);
    for (const a of acteur._source.system.alterations ?? []) if (sansFin(a.duree)) restent.push(`${libelleAlteration(a)} sur ${nom}`);
  }
  await annoncer(choix[jusque][0], `${choix[jusque][1]}${xp ? ` Chaque héros gagne ${pluriel(xp, "XP", "XP")}.` : ""}${restent.length ? ` Restent en place, jusqu'à ce qu'on y mette fin : ${restent.join(", ")}.` : ""}`);
}

/** Le MJ ouvre le combat en désignant qui commence, ou finit la scène d'action en cours. */
export async function basculerSceneAction() {
  if (!game.user.isGM) return ui.notifications.warn("Seul le MJ ouvre ou finit une scène d'action.");
  if (!enSceneAction()) return relais.commencer();
  await game.settings.set(ID, "sceneAction", false);
  await relais.arreter();
  return annoncer("Fin de la scène d'action", "Rien ne se dépense plus, et les options de pouvoir sont gratuites.");
}

/** Les trois outils du MJ dans la barre des jetons : la scène d'action, le Tour de Groupe suivant, et les fins. */
export function outilsDeScene(controles) {
  const outils = controles?.tokens?.tools;
  if (!outils || !game.user.isGM) return;
  const rang = Object.keys(outils).length;
  outils.hqSceneAction = {
    name: "hqSceneAction", title: "Scène d'action : désigner qui ouvre le combat, ou finir", icon: "fa-solid fa-star", order: rang, button: true, visible: true,
    onChange: () => basculerSceneAction()
  };
  outils.hqRelais = {
    name: "hqRelais", title: "Passer le relais : fin du tour de celui qui joue", icon: "fa-solid fa-hand-point-right", order: rang + 1, button: true, visible: true,
    onChange: () => relais.passer()
  };
  outils.hqFinir = {
    name: "hqFinir", title: "Fin de Scène, de Séance ou de scénario", icon: "fa-solid fa-flag-checkered", order: rang + 2, button: true, visible: true,
    onChange: () => finir()
  };
}
