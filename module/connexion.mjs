/**
 * L'écran de connexion d'un monde Héroïque, aux couleurs du jeu.
 *
 * Constaté dans Foundry 14 : sur cet écran, Foundry ne charge ni le code ni les styles d'un système, et rien dans la page ne dit
 * quel système joue le monde. Un habillage ne peut donc venir que de la feuille de style de Foundry lui-même, et il s'applique
 * alors à tous les mondes. Pour qu'il ne touche que les mondes Héroïque, il lui faut une marque dans la page : c'est l'image de
 * fond du monde, la seule chose qu'un système règle par la voie prévue. Tant que ce fond est celui du système, l'écran est habillé.
 *
 * Deux moitiés :
 * - `habiller()` pose le fond du système sur le monde, si le MJ n'en a choisi aucun ;
 * - `style()` écrit la feuille de style, rangée dans styles/ecran-de-connexion.css. Elle ne prend effet qu'une fois ajoutée
 *   à la feuille de style de Foundry, dans son dossier d'installation, entre ses deux repères.
 */
import { ID } from "./config.mjs";

const DOSSIER = `systems/${ID}`;
/** Le fond de l'écran de connexion. Pour en changer, il suffit de remplacer ce fichier en gardant son nom. */
export const IMAGES = { connexion: `${DOSSIER}/images/connexion.jpg`, marque: `${DOSSIER}/images/marque.png` };
/** Les repères qui encadrent le bloc ajouté à la feuille de style de Foundry. */
export const DEBUT = "/* ===== Héroïque : Écran de connexion, début ===== */";
export const FIN = "/* ===== Héroïque : Écran de connexion, fin ===== */";
/** Les textes français de l'écran de connexion : Foundry n'y charge pas la langue du monde. */
export const TEXTES = {
  rejoindre: "Rejoindre la partie", partie: "La partie", retour: "Retour à la configuration", monde: "Le monde", seance: "Prochaine séance", joueurs: "Joueurs connectés",
  motDePasse: "Mot de passe", administrateur: "Mot de passe administrateur", compte: "Choisir son compte", enJeu: "Déjà en jeu"
};

/**
 * La marque d'un monde Héroïque dans la page : son image de fond vient du dossier du système.
 * Foundry peut l'écrire sur la page, sur son corps ou sur le fond lui-même ; une image du système dans la description du monde vaut aussi marque.
 */
export const MARQUE = `body.join:is([style*="${DOSSIER}/"], html[style*="${DOSSIER}/"] *, :has(#main-background[style*="${DOSSIER}/"]), :has(#world-description [src*="${DOSSIER}/"]))`;

const texte = t => `"${String(t).replace(/\\/g, "\\\\").replace(/"/g, "\\\"")}"`;
/** Chaque déclaration est marquée « important » : l'habillage d'un autre système, rangé dans la même feuille, ne doit rien laisser passer. */
const regle = (selecteur, declarations) => `  ${selecteur} { ${declarations.map(d => `${d} !important;`).join(" ")} }`;

/** La feuille de style de l'écran de connexion. Hors d'un monde Héroïque, et dans la partie, elle ne change rien. */
export function style(racine = "../") {
  // « racine » mène de la feuille où ce style est rangé à la racine du site : « ../ » depuis le dossier css de Foundry.
  const url = chemin => `url("${racine}${chemin}")`;
  const J = "#join-game";
  const titre = `"Bangers", "Impact", sans-serif`;
  const etiquette = `"Barlow Condensed", "Arial Narrow", sans-serif`;
  const courant = `"Barlow", "Signika", sans-serif`;
  const encre = "#111111", papier = "#FFFDF6", jaune = "#FFD21F", rouge = "#E4202D";
  const trame = "radial-gradient(circle, rgba(17, 17, 17, .22) 1.5px, transparent 1.9px)";
  const bandeau = (id, couleur, t) => [
    regle(`${J} #${id}`, [`--c: ${couleur}`]),
    regle(`${J} #${id} > h2.divider::before`, [`content: ${texte(t)}`])
  ];
  const polices = [
    ["Bangers", 400, "bangers-latin-400-normal"], ["Barlow Condensed", 700, "barlow-condensed-latin-700-normal"],
    ["Barlow", 500, "barlow-latin-500-normal"], ["Barlow", 700, "barlow-latin-700-normal"]
  ].map(([famille, poids, fichier]) => `@font-face { font-family: "${famille}"; font-weight: ${poids}; font-style: normal; src: ${url(`${DOSSIER}/fonts/${fichier}.woff2`)} format("woff2"); font-display: swap; }`);
  return [
    ...polices,
    `${MARQUE} {`,
    // Le fond : plein cadre, à pleine force
    regle("#main-background", ["background-size: cover", "background-position: center", "opacity: 1"]),
    // Le titre du monde : le lettrage des fiches
    regle("#main-header", ["background-image: none", "min-height: 0", "padding: 18px 0 6px"]),
    regle("#main-header h1", [`font: 400 76px/1 ${titre}`, "letter-spacing: 3px", "text-transform: uppercase", `color: ${rouge}`, `-webkit-text-stroke: 5px ${encre}`, "paint-order: stroke fill",
      `text-shadow: 6px 6px 0 ${encre}`, "transform: rotate(-2deg)", "border: 0", "margin: 0"]),
    // Les encadrés : papier, bordure noire, ombre portée sans flou
    regle(`${J}`, ["gap: 22px 26px"]),
    regle(`${J} .application.framed`, ["--c: #E6007E", "border: 4px solid " + encre, "border-image: none", "border-radius: 0", "padding: 0 0 16px", `background: color-mix(in srgb, var(--c) 10%, ${papier})`,
      `box-shadow: 8px 8px 0 ${encre}`, "backdrop-filter: none", "-webkit-backdrop-filter: none", `color: ${encre}`, "overflow: visible"]),
    // Leur bandeau : couleur de l'encadré, trame de points, lettrage blanc cerné de noir
    regle(`${J} h2.divider`, ["display: flex", "justify-content: flex-start", "align-items: center", "margin: 0 0 16px", "padding: 7px 16px 4px", "border: 0", `border-bottom: 4px solid ${encre}`,
      `background: ${trame} 0 0 / 8px 8px, var(--c)`, "font-size: 0", "line-height: 0", "opacity: 1", "text-shadow: none", "gap: 0"]),
    regle(`${J} h2.divider::before`, ["flex: none", "width: auto", "height: auto", "margin: 0", "padding: 0", "border: 0", "border-radius: 0", "background: none", "box-shadow: none",
      `font: 400 27px/1.1 ${titre}`, "letter-spacing: 1px", "text-transform: uppercase", "color: #ffffff", `-webkit-text-stroke: 3px ${encre}`, "paint-order: stroke fill", "opacity: 1",
      // Foundry fond les filets de ses titres dans un dégradé : sans cette ligne, le début du titre s'efface.
      "-webkit-mask-image: none", "mask-image: none"]),
    regle(`${J} h2.divider::after`, ["display: none"]),
    ...bandeau("join-game-form", "#E6007E", TEXTES.rejoindre), ...bandeau("join-game-details", "#19B5E8", TEXTES.partie),
    ...bandeau("join-game-setup", "#FF9F1C", TEXTES.retour), ...bandeau("join-game-world", "#3DB54A", TEXTES.monde),
    // Les champs
    regle(`${J} .form-group`, ["align-items: center", "gap: 12px", "margin: 0 18px 12px"]),
    regle(`${J} .form-group label`, [`color: ${encre}`, `font: 700 15px/1.2 ${etiquette}`, "letter-spacing: .08em", "text-transform: uppercase"]),
    regle(`${J} .form-group label.icon`, ["flex: none", "width: 34px", "height: 34px", "display: flex", "align-items: center", "justify-content: center", "border-radius: 50%", `background: ${encre}`, `color: ${jaune}`, "font-size: 14px"]),
    regle(`${J} .form-fields`, ["position: relative"]),
    regle(`${J} :is(select, input[type="password"])`, ["height: 40px", "padding: 0 14px", `border: 3px solid ${encre}`, "border-radius: 0", "background: #ffffff", `color: ${encre}`, `font: 700 16px/1 ${courant}`,
      `box-shadow: 3px 3px 0 ${encre}`, "outline: none"]),
    regle(`${J} :is(select, input[type="password"]):focus`, [`box-shadow: 3px 3px 0 ${encre}, 0 0 0 3px #E6007E`]),
    regle(`${J} input[type="password"]::placeholder`, ["color: transparent"]),
    regle(`${J} .form-fields:is(:has(> input:placeholder-shown), :has(> select option[value=""]:checked))::after`, ["position: absolute", "left: 16px", "top: 50%", "transform: translateY(-50%)", "color: #6B6B6B",
      `font: 500 15px/1 ${courant}`, "pointer-events: none"]),
    regle(`${J} .form-fields:has(> #join-password:placeholder-shown)::after`, [`content: ${texte(TEXTES.motDePasse)}`]),
    regle(`${J} .form-fields:has(> #auth-password:placeholder-shown)::after`, [`content: ${texte(TEXTES.administrateur)}`]),
    // La liste des comptes : tant que personne n'est choisi, le champ le dit ; la ligne vide de Foundry ne s'affiche plus dans la liste.
    regle(`${J} .form-fields:has(> select option[value=""]:checked)::after`, [`content: ${texte(TEXTES.compte)}`]),
    regle(`${J} select option[value=""]`, ["display: none"]),
    regle(`${J} select option`, ["background-color: #ffffff", `color: ${encre}`, `font: 700 15px/1.3 ${courant}`]),
    regle(`${J} select option:disabled`, ["color: #8A8A8A"]),
    // Sa liste ouverte, là où le navigateur sait l'habiller : un encadré de papier, une ligne par compte.
    "  @supports (appearance: base-select) {",
    regle(`  ${J} select, ${J} select::picker(select)`, ["appearance: base-select"]),
    regle(`  ${J} select`, ["display: flex", "align-items: center", "justify-content: space-between", "gap: 8px", "cursor: pointer"]),
    regle(`  ${J} select::picker-icon`, [`color: ${encre}`, "font-size: 12px"]),
    regle(`  ${J} select::picker(select)`, ["margin: 6px 0 0", "padding: 4px", `border: 3px solid ${encre}`, "border-radius: 0", `background: ${papier}`, `box-shadow: 5px 5px 0 ${encre}`]),
    regle(`  ${J} select option`, ["display: flex", "align-items: center", "gap: 8px", "min-height: 34px", "margin: 0", "padding: 0 12px", "border: 0", "border-radius: 0", "background: transparent", `color: ${encre}`,
      `font: 700 15px/1 ${courant}`, "cursor: pointer", "outline: none"]),
    regle(`  ${J} select option + option`, ["margin-top: 2px"]),
    regle(`  ${J} select option[value=""]`, ["display: none"]),
    regle(`  ${J} select option::checkmark`, ["display: none"]),
    regle(`  ${J} select option:checked`, [`background: ${jaune}`, "font-weight: 700"]),
    regle(`  ${J} select option:is(:hover, :focus-visible):not(:disabled)`, [`background: ${encre}`, `color: ${jaune}`]),
    regle(`  ${J} select option:disabled`, ["color: #8A8A8A", "background: transparent", "cursor: default"]),
    regle(`  ${J} select option:disabled::after`, [`content: ${texte(TEXTES.enJeu)}`, "margin-left: auto", "padding: 2px 8px 1px", "border-radius: 0", `background: ${encre}`, "color: #ffffff", `font: 700 11px/1.2 ${etiquette}`,
      "letter-spacing: .1em", "text-transform: uppercase"]),
    "  }",
    // Les boutons : rouge pour entrer en jeu, jaune pour revenir à la configuration
    regle(`${J} .form-footer`, ["margin: 6px 18px 0"]),
    regle(`${J} .form-footer button`, ["display: flex", "align-items: center", "justify-content: center", "gap: 10px", "width: 100%", "height: 48px", `border: 3px solid ${encre}`, "border-radius: 0", `background: ${rouge}`,
      "color: #ffffff", "font-size: 0", `box-shadow: 5px 5px 0 ${encre}`, "cursor: pointer", "filter: none", "text-shadow: none"]),
    regle(`${J} .form-footer button:hover`, ["transform: translate(-1px, -1px)", `box-shadow: 6px 6px 0 ${encre}`, "filter: none"]),
    regle(`${J} .form-footer button i`, ["font-size: 16px", "color: #ffffff"]),
    regle(`${J} .form-footer button label`, ["display: none"]),
    regle(`${J} .form-footer button::after`, [`font: 400 24px/1 ${titre}`, "letter-spacing: 1.5px", "text-transform: uppercase", "color: #ffffff", `-webkit-text-stroke: 2.5px ${encre}`, "paint-order: stroke fill", "padding-top: 3px"]),
    regle(`${J} #join-game-form .form-footer button::after`, [`content: ${texte(TEXTES.rejoindre)}`]),
    regle(`${J} #join-game-setup .form-footer button`, [`background: ${jaune}`]),
    regle(`${J} #join-game-setup .form-footer button i`, [`color: ${encre}`]),
    regle(`${J} #join-game-setup .form-footer button::after`, [`content: ${texte(TEXTES.retour)}`, `color: ${encre}`, "-webkit-text-stroke: 0", "font-size: 21px"]),
    // « La partie » : la prochaine séance et les joueurs connectés
    regle(`${J} #join-game-details .form-group label`, ["display: flex", "align-items: center", "gap: 9px", "font-size: 0"]),
    regle(`${J} #join-game-details .form-group label i`, ["font-size: 15px", `color: ${encre}`]),
    regle(`${J} #join-game-details .form-group label::after`, ["order: 1", `font: 700 15px/1.2 ${etiquette}`, "letter-spacing: .08em", "text-transform: uppercase"]),
    regle(`${J} #join-game-details .form-group label #next-tz`, ["order: 2", `font: 500 12px/1.2 ${courant}`, "text-transform: none", "letter-spacing: 0"]),
    regle(`${J} #join-game-details .form-group:nth-of-type(1) label::after`, [`content: ${texte(TEXTES.seance)}`]),
    regle(`${J} #join-game-details .form-group:nth-of-type(2) label::after`, [`content: ${texte(TEXTES.joueurs)}`]),
    regle(`${J} #join-game-details .form-fields`, [`color: ${encre}`, `font: 400 24px/1 ${titre}`, "letter-spacing: 1px"]),
    // « Le monde » : la description, et la marque du système qui ne se voit pas
    regle(`${J} #join-game-world`, [`color: ${encre}`, `font: 500 15px/1.5 ${courant}`]),
    regle(`${J} #world-description`, ["padding: 0 18px", `color: ${encre}`]),
    regle(`${J} #world-description img[src$="${IMAGES.marque.split("/").pop()}"]`, ["display: none"]),
    // Le numéro de version, en bas de page
    regle("#watermark p", [`font: 700 13px/1 ${etiquette}`, "letter-spacing: .12em", "text-transform: uppercase", `color: ${encre}`, "text-shadow: none", `background: ${jaune}`, `border: 2px solid ${encre}`, "padding: 3px 10px 1px", "display: inline-block"]),
    "}"
  ].join("\n");
}

/** Le bloc à ajouter à la feuille de style de Foundry, entre ses deux repères. */
export const bloc = () => `${DEBUT}\n${style()}\n${FIN}\n`;

/**
 * Ce qu'il faut changer sur le monde : du calcul pur. Le fond n'est posé que si le MJ n'en a choisi aucun, et retiré seulement si c'est celui du système.
 * @param {{background: string|null}} monde
 * @param {boolean} voulu  Le réglage « Écran de connexion aux couleurs d'Héroïque ».
 * @returns {object|null}  Les champs à écrire, ou null quand tout est déjà en place.
 */
export function changements(monde, voulu = true) {
  if (voulu && !monde?.background) return { background: IMAGES.connexion };
  if (!voulu && monde?.background === IMAGES.connexion) return { background: "" };
  return null;
}

/** Écrit sur le monde ce qui manque. Seul le MJ le peut : c'est la même requête que la fenêtre « Configuration du monde » de Foundry. */
export async function habiller({ voulu = null } = {}) {
  if (!game.user?.isGM || !game.users?.activeGM?.isSelf) return null;
  const souhaite = voulu ?? Boolean(game.settings.get(ID, "ecranDeConnexion"));
  const monde = game.world;
  const maj = changements({ background: monde.background }, souhaite);
  if (!maj) return null;
  try {
    const reponse = await foundry.utils.fetchWithTimeout(foundry.utils.getRoute("setup"), {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "editWorld", id: monde.id, title: monde.title, nextSession: monde.nextSession ?? null, description: monde.description ?? "", background: maj.background })
    });
    if (!reponse.ok) throw new Error(`Foundry a répondu ${reponse.status}`);
    // La copie du monde que garde ce poste suit, pour ne pas renvoyer la même demande.
    try { monde.updateSource?.(maj); } catch (erreur) { /* la copie locale se remettra à jour au prochain chargement */ }
    return maj;
  } catch (erreur) {
    console.error("Héroïque | Écran de connexion", erreur);
    ui.notifications.warn("Le fond de l'écran de connexion n'a pas pu être posé : Foundry a refusé la modification du monde.");
    return null;
  }
}

/**
 * Le bloc est-il dans la feuille de style de Foundry ? Sans lui, le fond est posé mais l'écran garde l'habillage d'origine.
 * Une mise à jour de Foundry remplace sa feuille et efface le bloc : le MJ en est averti, une fois par session.
 * @returns {Promise<boolean|null>} Présent, absent, ou null si la question ne se pose pas.
 */
export async function verifier() {
  if (!game.user?.isGM || !game.users?.activeGM?.isSelf || !game.settings.get(ID, "ecranDeConnexion")) return null;
  try {
    const reponse = await fetch(foundry.utils.getRoute("css/foundry2.css"));
    if (!reponse.ok) return null;
    const present = (await reponse.text()).includes(DEBUT);
    if (!present) {
      console.warn("Héroïque | Écran de connexion : le bloc de styles/ecran-de-connexion.css n'est pas dans la feuille de style de Foundry (css/foundry2.css). Voir le LISEZMOI.");
      let dejaDit = false;
      try { dejaDit = sessionStorage.getItem(`${ID}.blocAbsent`) === "1"; sessionStorage.setItem(`${ID}.blocAbsent`, "1"); } catch (erreur) { /* pas de mémoire de session : on prévient quand même */ }
      if (!dejaDit) ui.notifications.warn("L'écran de connexion n'a pas son habillage Héroïque : son bloc n'est pas, ou plus, dans la feuille de style de Foundry. Le LISEZMOI du système dit comment le remettre.");
    }
    return present;
  } catch (erreur) {
    return null;
  }
}

/** Le réglage du monde, à l'initialisation. */
export function enregistrer() {
  game.settings.register(ID, "ecranDeConnexion", {
    name: "Écran de connexion aux couleurs d'Héroïque",
    hint: "L'écran où les joueurs choisissent leur compte prend l'image de fond du système, tant que vous n'avez pas choisi vous-même l'image du monde. C'est aussi à ce fond que l'habillage de l'écran reconnaît un monde Héroïque. Décochez pour retrouver le fond de Foundry.",
    scope: "world", config: true, type: Boolean, default: true,
    onChange: valeur => { habiller({ voulu: Boolean(valeur) }); }
  });
}
