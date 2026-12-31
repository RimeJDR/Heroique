/**
 * La création guidée d'un héros (IV.A) : les dix étapes du livre, avec le décompte des points de chacune.
 * La fenêtre ne remplit rien à la place du joueur : elle lit la fiche, dit où il en est, et ouvre ce qu'il lui faut
 * (le bon onglet, le bon compendium, le tirage de l'Origine ou du Trouble).
 */
import { ID } from "./config.mjs";
import { bilanCreation } from "./regles.mjs";

const CLASSES_FENETRE = ["hq-fenetre", "themed", "theme-light", "hq-creation"];
const echappe = texte => foundry.utils.escapeHTML(String(texte ?? ""));
/** Où se fait chaque étape : l'onglet de la fiche, et le compendium à ouvrir. */
const OU = [
  { onglet: "heros" }, { onglet: "heros" }, { onglet: "heros", pack: "origines", tirage: "origine" }, { onglet: "heros", pack: "troubles", tirage: "trouble" },
  { onglet: "attributs" }, { onglet: "attributs" }, { onglet: "experience" }, { onglet: "pouvoirs", pack: "pouvoirs" }, { onglet: "equipement", pack: "equipements" }, { onglet: "histoire" }
];

/** Ce que la fiche porte, lu hors altérations et hors Balafres : c'est la création qu'on juge, pas l'état du moment. */
export function lecture(acteur) {
  const s = acteur._source?.system ?? acteur.system;
  const objets = [...(acteur.items ?? [])];
  return {
    nom: acteur.name === "Nouveau héros" ? "" : acteur.name, identite: s.identite, concept: s.accroche || s.concept, regard: s.regard,
    motivations: s.motivations, caracteristiques: s.caracteristiques, competences: s.competences, energie: s.energie?.max, audace: s.audace?.max,
    origines: objets.filter(i => i.type === "origine").length, troubles: objets.filter(i => i.type === "trouble").length,
    cartes: objets.filter(i => i.type === "pouvoir").map(i => ({ nom: i.name, type: i.system.type, niveau: i.system.niveau, double: i.system.double, coup: Boolean(i.system.coupSpecial?.nom) })),
    equipements: objets.filter(i => i.type === "equipement").length, apparence: s.apparence
  };
}

export const bilanDe = acteur => bilanCreation(lecture(acteur));

/** Le contenu de la fenêtre : une ligne par étape. */
export function contenu(acteur) {
  const bilan = bilanDe(acteur);
  const lignes = bilan.etapes.map((e, i) => {
    const ou = OU[i] ?? {};
    const boutons = [
      ou.onglet ? `<button type="button" data-creation="onglet" data-onglet="${ou.onglet}" data-tooltip="Ouvrir la fiche au bon onglet"><i class="fa-solid fa-pen" inert></i></button>` : "",
      ou.pack ? `<button type="button" data-creation="pack" data-pack="${ou.pack}" data-tooltip="Ouvrir le compendium : glissez votre choix sur la fiche"><i class="fa-solid fa-book-open" inert></i></button>` : "",
      ou.tirage && !e.fait ? `<button type="button" data-creation="tirage" data-tirage="${ou.tirage}" data-tooltip="Tirer avec 2D6"><i class="fa-solid fa-dice" inert></i></button>` : ""
    ].join("");
    return `<li class="hq-etape ${e.alerte ? "alerte" : (e.fait ? "faite" : "")}"><span class="hq-etape-n">${e.n}</span><span class="hq-etape-texte"><b>${echappe(e.nom)}</b><span>${echappe(e.alerte || e.detail)}</span></span><span class="hq-etape-gestes">${boutons}</span></li>`;
  }).join("");
  return `<div class="hq-jet hq-jet-simple hq-creation-corps" data-acteur="${acteur.uuid}">
    <p class="hq-jet-note">La création va du récit vers les chiffres. ${bilan.pretes ? "Tout est en place : le MJ peut valider la fiche." : `${bilan.faites} étape${bilan.faites > 1 ? "s" : ""} sur ${bilan.etapes.length} : la fenêtre suit la fiche à mesure que vous la remplissez.`}</p>
    <ol class="hq-etapes">${lignes}</ol>
    ${acteur.system.validee ? `<p class="hq-jet-note">Cette fiche est validée par le MJ : elle ne change plus qu'en dépensant des XP.</p>` : ""}
  </div>`;
}

/** Tire l'Origine ou le Trouble avec 2D6, et le pose sur la fiche. La 13e Origine est le choix libre : elle ne se tire pas. */
export async function tirer(acteur, quoi) {
  const type = quoi === "trouble" ? "trouble" : "origine";
  if (acteur.items.some(i => i.type === type)) return ui.notifications.info(`${acteur.name} a déjà ${type === "origine" ? "une Origine" : "un Trouble"}.`);
  const pack = game.packs.get(`${ID}.${type === "origine" ? "origines" : "troubles"}`);
  const documents = pack ? await pack.getDocuments() : [];
  const jet = new Roll("2d6");
  await jet.evaluate();
  const tire = documents.find(d => new RegExp(`Table 2D6 : ${jet.total}\\b`).test(d.system.description ?? ""));
  if (!tire) return ui.notifications.warn(`Le compendium n'a rien pour un ${jet.total} : choisissez à la main.`);
  await acteur.createEmbeddedDocuments("Item", [tire.toObject()]);
  await jet.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ actor: acteur }), flavor: `${type === "origine" ? "Origine" : "Trouble"} tiré${type === "origine" ? "e" : ""} avec 2D6 : <b>${echappe(tire.name)}</b>` });
  return tire;
}

const ouvertes = new Map();

/** Rend la fenêtre vivante : ses boutons, et sa mise à jour quand la fiche change. */
export function brancherLaFenetre(application, element) {
  const racine = element?.querySelector ? element : application?.element;
  const corps = racine?.querySelector?.(".hq-creation-corps");
  if (!corps || corps.dataset.branche) return;
  corps.dataset.branche = "1";
  ouvertes.set(corps.dataset.acteur, corps);
  corps.addEventListener("click", async evenement => {
    const bouton = evenement.target.closest("[data-creation]");
    if (!bouton) return;
    evenement.preventDefault();
    const acteur = await fromUuid(corps.dataset.acteur);
    if (!acteur) return;
    if (bouton.dataset.creation === "onglet") {
      await acteur.sheet.render({ force: true });
      try { acteur.sheet.changeTab(bouton.dataset.onglet, "fiche"); } catch (erreur) { /* la fiche s'ouvre sur son onglet courant */ }
    }
    if (bouton.dataset.creation === "pack") game.packs.get(`${ID}.${bouton.dataset.pack}`)?.render(true);
    if (bouton.dataset.creation === "tirage") await tirer(acteur, bouton.dataset.tirage);
  });
}

/** Ouvre la création guidée d'un héros. */
export async function ouvrir(acteur) {
  if (!acteur || acteur.type !== "heros") return null;
  if (!acteur.isOwner) return ui.notifications.warn(`Seul le joueur de ${acteur.name}, ou le MJ, suit sa création.`);
  return foundry.applications.api.DialogV2.wait({
    classes: CLASSES_FENETRE, window: { title: `Création de ${acteur.name}`, icon: "fa-solid fa-list-check" }, position: { width: 520 }, rejectClose: false, modal: false,
    content: contenu(acteur), buttons: [{ action: "fermer", label: "Fermer", default: true }]
  });
}

export function brancher() {
  Hooks.on("renderDialogV2", (application, element) => { try { brancherLaFenetre(application, element); } catch (erreur) { console.error("Héroïque | Création guidée", erreur); } });
  // La fenêtre suit la fiche : un point posé, une Carte glissée, et le décompte se refait.
  const suivre = document => {
    const acteur = document?.documentName === "Actor" ? document : document?.parent;
    const corps = acteur ? ouvertes.get(acteur.uuid) : null;
    if (!corps) return;
    if (!corps.isConnected) { ouvertes.delete(acteur.uuid); return; }
    const neuf = globalThis.document.createElement("div");
    neuf.innerHTML = contenu(acteur);
    corps.innerHTML = neuf.firstElementChild.innerHTML;
  };
  for (const crochet of ["updateActor", "createItem", "updateItem", "deleteItem"]) Hooks.on(crochet, document => { try { suivre(document); } catch (erreur) { console.error("Héroïque | Création guidée", erreur); } });
}
