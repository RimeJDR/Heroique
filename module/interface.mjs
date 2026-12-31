/**
 * Héroïque : l'habillage de l'interface de Foundry. Menus, fenêtres, barre latérale, outils, barre de macros, joueurs,
 * tchat et avis prennent le papier, l'encre et les polices du jeu (styles/heroique-interface.css).
 * Un réglage par poste permet de retrouver l'interface d'origine de Foundry.
 */
import { ID } from "./config.mjs";

const CLASSE = "hq-interface";

/** Le réglage, à enregistrer à l'initialisation. */
export function enregistrer() {
  game.settings.register(ID, "interface", {
    name: "Habiller Foundry aux couleurs du jeu",
    hint: "Menus, fenêtres, barre latérale, outils, barre de macros et tchat prennent le papier, l'encre et les polices d'Héroïque. Décochez pour retrouver l'interface d'origine de Foundry.",
    scope: "client", config: true, type: Boolean, default: true, requiresReload: true
  });
}

/** L'habillage est-il demandé sur ce poste ? Avant l'enregistrement du réglage : non. */
export function actif() {
  try { return game.settings.get(ID, "interface") === true; } catch (erreur) { return false; }
}

/**
 * L'habillage est fait d'encre sur papier : il s'appuie sur le thème clair de Foundry. Dans les mondes du jeu, l'interface et
 * chaque fenêtre passent donc en thème clair, sans toucher au réglage de thème du joueur, qui reste le sien ailleurs.
 */
export function clair(element) {
  if (!(element instanceof HTMLElement)) return;
  element.classList.remove("theme-dark");
  if (element !== document.body) element.classList.add("themed");
  element.classList.add("theme-light");
}

let veille = null;

/** Pose la classe qui porte tout l'habillage, et le thème clair partout où il manque. */
export function appliquer() {
  const corps = globalThis.document?.body;
  if (!corps?.classList) return;
  const habille = actif();
  corps.classList.toggle(CLASSE, habille);
  if (!habille) return;
  clair(document.body);
  for (const application of foundry.applications.instances.values()) clair(application.element);
  for (const sombre of document.querySelectorAll(".theme-dark")) clair(sombre);
  // Foundry repose ses classes de thème (réglage modifié, menu contextuel, bulle, fenêtre d'un module) : on les reprend aussitôt.
  if (veille) return;
  veille = new MutationObserver(mutations => {
    if (!document.body.classList.contains(CLASSE)) return;
    for (const mutation of mutations) {
      if (mutation.type === "attributes") {
        if (mutation.target.classList.contains("theme-dark")) clair(mutation.target);
        continue;
      }
      for (const noeud of mutation.addedNodes) {
        if (!(noeud instanceof HTMLElement)) continue;
        if (noeud.classList.contains("theme-dark")) clair(noeud);
        for (const sombre of noeud.querySelectorAll(".theme-dark")) clair(sombre);
      }
    }
  });
  veille.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
}

/** À l'initialisation : chaque fenêtre et chaque morceau d'interface qui se dessine passe en thème clair. */
export function brancher() {
  Hooks.on("renderApplicationV2", application => { if (actif()) clair(application.element); });
  Hooks.on("renderApplication", (application, html) => { if (actif()) clair(html?.[0] ?? html); });
  // Un changement du thème de Foundry repeint les fenêtres ouvertes : on les reprend.
  Hooks.on("clientSettingChanged", () => setTimeout(() => { if (document.body.classList.contains(CLASSE)) appliquer(); }, 50));
  Hooks.once("ready", appliquer);
  appliquer();
}
