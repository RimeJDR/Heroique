/**
 * Héroïque (Super-Héroïque, V7), système pour Foundry VTT.
 * Le fichier d'entrée : il déclare les données, les fiches, les réglages et les tableaux permanents.
 */
import * as config from "./module/config.mjs";
import * as des from "./module/des.mjs";
import * as plateau from "./module/plateau.mjs";
import * as combat from "./module/combat.mjs";
import * as effets from "./module/effets.mjs";
import * as droits from "./module/droits.mjs";
import * as achats from "./module/achats.mjs";
import * as qg from "./module/qg.mjs";
import * as connexion from "./module/connexion.mjs";
import * as interfaceJeu from "./module/interface.mjs";
import * as relais from "./module/relais.mjs";
import * as habillage from "./module/habillage.mjs";
import * as accueil from "./module/accueil.mjs";
import * as image from "./module/image/fenetre.mjs";
import * as regles from "./module/regles.mjs";
import * as suites from "./module/suites.mjs";
import * as jetons from "./module/jetons.mjs";
import * as macros from "./module/macros.mjs";
import * as creation from "./module/creation.mjs";
import * as pouvoirs from "./module/pouvoirs.mjs";
import ActeurHeroique from "./module/acteur.mjs";
import ObjetHeroique from "./module/objet.mjs";
import { DonneesHeros, DonneesAdversaire, DonneesQG } from "./module/models/acteurs.mjs";
import { DonneesPouvoir, DonneesEquipement, DonneesOrigine, DonneesTrouble, DonneesRegle, DonneesModule, DonneesAction, DonneesBalafre } from "./module/models/objets.mjs";
import { FicheHeros, FicheAdversaire, FicheQG } from "./module/sheets/fiches.mjs";
import { FichePouvoir, FicheEquipement, FicheOrigine, FicheTrouble, FicheRestriction, FicheContrepartie, FicheModule, FicheAction, FicheBalafre } from "./module/sheets/fiche-objet.mjs";

const { ID } = config;

Hooks.once("init", () => {
  console.log("Héroïque | Initialisation du système");

  // Tout Foundry en français dans les mondes du jeu : la traduction est dans lang/foundry.json, déclarée dans system.json.
  // Un module de traduction réglé comme langue du serveur mais inactif dans ce monde (version dépassée) passerait par-dessus : on l'écarte.
  // Un module de traduction activé dans le monde garde, lui, le dernier mot.
  if (game.i18n && game.i18n.defaultModule !== "core") game.i18n.defaultModule = "core";

  // Accès pour les macros et la console
  game.heroique = { config, des, plateau, combat, effets, droits, achats, qg, connexion, interface: interfaceJeu, relais, image, regles, suites, jetons, macros, creation, pouvoirs };
  CONFIG.HEROIQUE = config;

  // Réglages du monde : la scène d'action en cours et son Tour de Groupe.
  game.settings.register(ID, "sceneAction", { name: "HEROIQUE.Reglages.sceneAction.nom", hint: "HEROIQUE.Reglages.sceneAction.aide", scope: "world", config: false, type: Boolean, default: false });
  game.settings.register(ID, "tourDeGroupe", { name: "HEROIQUE.Reglages.tourDeGroupe.nom", scope: "world", config: false, type: Number, default: 1 });
  // La case du tableau des PNJ : cochée, les jets des adversaires ne partent que chez le MJ.
  game.settings.register(ID, "jetsCaches", { name: "HEROIQUE.Reglages.jetsCaches.nom", scope: "world", config: false, type: Boolean, default: false });
  // L'écran de connexion aux couleurs du jeu : le fond du monde, qui sert aussi de marque à son habillage.
  connexion.enregistrer();
  // Toute l'interface de Foundry dans la DA du jeu (menus, fenêtres, barre latérale, outils, tchat), réglable par poste.
  interfaceJeu.enregistrer();
  interfaceJeu.brancher();
  // Le relais d'une scène d'action : qui joue, et qui a déjà joué dans ce Tour de Groupe (module/relais.mjs).
  game.settings.register(ID, "relais", { name: "HEROIQUE.Reglages.relais.nom", scope: "world", config: false, type: Object, default: { courant: "", joues: [] } });
  relais.brancher();
  // « Image et jeton » : l'image d'une fiche et celle de son jeton dans une même fenêtre, et le miroir dans le menu du jeton.
  image.enregistrer();
  image.brancher();
  // Les portées ne se mesurent pas en mètres : ces deux repères disent seulement, au choix de la cible, où chacun se trouve.
  game.settings.register(ID, "porteeProche", {
    name: "Portée Proche : jusqu'à combien de cases",
    hint: "Un repère pour le choix d'une cible : deux jetons qui se touchent sont au Contact, puis Proche jusqu'à ce nombre de cases. 0 : aucune portée n'est indiquée. Le MJ reste juge : rien n'est interdit.",
    scope: "world", config: true, type: Number, default: 6
  });
  game.settings.register(ID, "porteeMoyenne", {
    name: "Portée Moyenne : jusqu'à combien de cases",
    hint: "Au-delà de Proche et jusqu'à ce nombre de cases, la cible est à portée Moyenne ; plus loin, Lointaine. 0 : aucune portée n'est indiquée.",
    scope: "world", config: true, type: Number, default: 12
  });
  // Les suites d'un jet (Réussite Exceptionnelle, opposition, soutien, Action Combinée), les États en icônes sur les jetons, les macros, la création guidée.
  suites.brancher();
  pouvoirs.brancher();
  jetons.enregistrer();
  jetons.brancher();
  macros.brancher();
  creation.brancher();

  // Données
  CONFIG.Actor.documentClass = ActeurHeroique;
  CONFIG.Actor.dataModels = { heros: DonneesHeros, adversaire: DonneesAdversaire, qg: DonneesQG };
  CONFIG.Item.documentClass = ObjetHeroique;
  CONFIG.Item.dataModels = {
    pouvoir: DonneesPouvoir, equipement: DonneesEquipement, origine: DonneesOrigine, trouble: DonneesTrouble,
    restriction: DonneesRegle, contrepartie: DonneesRegle, module: DonneesModule, action: DonneesAction, balafre: DonneesBalafre
  };
  CONFIG.Actor.trackableAttributes = {
    heros: { bar: ["energie"], value: [] },
    adversaire: { bar: ["energie"], value: ["reserve"] }
  };

  // Fiches
  const fiches = foundry.applications.apps.DocumentSheetConfig;
  fiches.unregisterSheet(Actor, "core", foundry.appv1.sheets.ActorSheet);
  fiches.registerSheet(Actor, ID, FicheHeros, { types: ["heros"], label: "HEROIQUE.Fiches.heros", makeDefault: true });
  fiches.registerSheet(Actor, ID, FicheAdversaire, { types: ["adversaire"], label: "HEROIQUE.Fiches.adversaire", makeDefault: true });
  fiches.registerSheet(Actor, ID, FicheQG, { types: ["qg"], label: "HEROIQUE.Fiches.qg", makeDefault: true });
  fiches.unregisterSheet(Item, "core", foundry.appv1.sheets.ItemSheet);
  fiches.registerSheet(Item, ID, FichePouvoir, { types: ["pouvoir"], label: "HEROIQUE.Fiches.pouvoir", makeDefault: true });
  fiches.registerSheet(Item, ID, FicheEquipement, { types: ["equipement"], label: "HEROIQUE.Fiches.equipement", makeDefault: true });
  fiches.registerSheet(Item, ID, FicheOrigine, { types: ["origine"], label: "HEROIQUE.Fiches.origine", makeDefault: true });
  fiches.registerSheet(Item, ID, FicheTrouble, { types: ["trouble"], label: "HEROIQUE.Fiches.trouble", makeDefault: true });

  for (const [type, Fiche] of Object.entries({ restriction: FicheRestriction, contrepartie: FicheContrepartie, module: FicheModule, action: FicheAction, balafre: FicheBalafre })) {
    fiches.registerSheet(Item, ID, Fiche, { types: [type], label: `HEROIQUE.Fiches.${type}`, makeDefault: true });
  }

  // Tchat, fenêtre de jet et combat enchaîné
  des.brancherTchat();
  combat.brancher();
  effets.brancher();
  qg.brancher();

  // Habillage de Foundry : pause et éclat du tour. Le menu Échap est habillé par la feuille de style.
  try { habillage.brancherPause(); habillage.brancherEclat(); } catch (erreur) { console.error("Héroïque | Habillage", erreur); }
  Hooks.on("renderDialogV2", des.brancherFenetreJet);
});

Hooks.on("getSceneControlButtons", controles => {
  try { plateau.outilsDeScene(controles); } catch (erreur) { console.error("Héroïque | Outils de la scène", erreur); }
});

Hooks.once("ready", () => {
  try { plateau.brancher(); } catch (erreur) { console.error("Héroïque | Plateau d'Énergie", erreur); }
  // Les messages d'accueil d'un monde neuf, s'ils sont restés en anglais.
  accueil.traduire().catch(erreur => console.error("Héroïque | Messages d'accueil", erreur));
  // L'écran de connexion : le fond du système sur le monde, et le rappel si son habillage n'est plus dans Foundry.
  connexion.habiller().then(() => connexion.verifier()).catch(erreur => console.error("Héroïque | Écran de connexion", erreur));
});
