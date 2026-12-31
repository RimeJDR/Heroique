/**
 * Héroïque — « Image et jeton » : le cadrage d’une image dans la fenêtre : sa taille, sa place dans son cadre, et le jeton rond avec son contour.
 * Repris du module « Image et jeton », porté dans le système : les contours prennent les couleurs du jeu.
 * Le principe est celui des éditeurs de jetons : l’image de départ reste telle quelle, et ce que la fiche ou le jeton montre est une image
 * dessinée à partir d’elle, enregistrée dans les données de Foundry. Les réglages sont gardés sur la fiche, pour y revenir plus tard.
 *
 * - L’image de la fiche remplit son cadre (comme le portrait de la fiche) : à 100 %, on voit ce que la fiche montrait déjà.
 * - L’image du jeton tient tout entière dans son cadre (comme Foundry pose un jeton) : à 100 %, on voit le jeton tel qu’il était.
 * - Tant qu’une image est à 100 %, à sa place, et que le jeton n’est pas rond, rien n’est dessiné : le fichier de départ sert tel quel.
 *
 * Constaté dans le code de Foundry 14 (build 371) : un chemin d’image peut finir par « ?… » (hasFileExtension), ce qui permet de réécrire
 * le même fichier et de forcer le navigateur à le relire ; un jeton pose son image entière dans sa case (texture.fit « contain »).
 */
import { ID } from "../config.mjs";
import * as depot from "./depot-image.mjs";

/** Le côté, en pixels, des images dessinées. */
export const TAILLE = 512;
/** Les bornes de la taille, en pour cent, et de la place, en fractions du cadre. */
export const ZOOM = { min: 20, max: 400 };
const PLACE_MAX = 1.5;
/** Le dossier des images dessinées, à côté des images glissées. */
export const dossierDesCadrages = () => `${depot.dossierDesImages()}/cadrages`;
/** Comment chaque image tient dans son cadre à 100 %. */
export const AJUSTEMENTS = { fiche: "cover", jeton: "contain" };
/** L’épaisseur du contour d’un jeton rond, en fraction du côté, et celle du liseré blanc qui le double à l’intérieur. */
export const CONTOUR = { epaisseur: 0.05, lisere: 0.012 };

/** Les couleurs de contour proposées : celles du jeu. La couleur franche du contour, et le fond pastel du rond. */
export const COULEURS = [
  { cle: "cyan", nom: "Cyan", contour: "#19b5e8", fond: "#d6f0fa" },
  { cle: "magenta", nom: "Magenta", contour: "#e6007e", fond: "#fbd5e9" },
  { cle: "jaune", nom: "Jaune", contour: "#ffd21f", fond: "#fff5cc" },
  { cle: "rouge", nom: "Rouge", contour: "#e4202d", fond: "#fad8da" },
  { cle: "orange", nom: "Orange", contour: "#ff9f1c", fond: "#ffe8cc" },
  { cle: "violet", nom: "Violet", contour: "#8e44ad", fond: "#e9dcf0" },
  { cle: "vert", nom: "Vert", contour: "#3db54a", fond: "#d9f1dc" },
  { cle: "encre", nom: "Noir", contour: "#111111", fond: "#e4e2dc" },
  { cle: "blanc", nom: "Blanc", contour: "#ffffff", fond: "#f3f0e6" }
];

/** Les couleurs proposées pour une fiche : une copie de la liste, que la fenêtre peut lire sans rien y changer. */
export const couleursPour = () => COULEURS.map(c => ({ ...c }));

/** La couleur de contour proposée d’avance, d’après l’attitude du jeton : cyan pour un allié (un héros), jaune pour un neutre, rouge pour un hostile, noir pour un jeton secret. Du calcul pur. */
export function couleurParDefaut(acteur, couleurs = COULEURS) {
  const attitude = (acteur?.isToken ? acteur.token : acteur?.prototypeToken)?.disposition;
  const voulue = { 1: "cyan", 0: "jaune", [-1]: "rouge", [-2]: "encre" }[attitude];
  return (couleurs.find(c => c.cle === voulue) ?? couleurs[0]).cle;
}

const nombre = (valeur, defaut) => { const n = Number(valeur); return Number.isFinite(n) ? n : defaut; };
const arrondi = n => Math.round(n * 1000) / 1000;

/** Un cadrage remis dans ses bornes : une taille de 20 à 400 %, une place qui ne sort pas trop du cadre. Du calcul pur. */
export function borner({ zoom, x, y } = {}) {
  const place = v => arrondi(Math.max(-PLACE_MAX, Math.min(PLACE_MAX, nombre(v, 0)))) || 0;
  return { zoom: Math.round(Math.max(ZOOM.min, Math.min(ZOOM.max, nombre(zoom, 100) || 100))), x: place(x), y: place(y) };
}

/** Vrai si l’image est à 100 %, à sa place : il n’y a alors rien à dessiner. Du calcul pur. */
export const estNeutre = cadrage => { const c = borner(cadrage); return c.zoom === 100 && !c.x && !c.y; };

/** Vrai si deux cadrages donnent la même image. Du calcul pur. */
export function memeCadrage(a, b) {
  if (!a || !b) return false;
  const ca = borner(a), cb = borner(b);
  return a.source === b.source && ca.zoom === cb.zoom && ca.x === cb.x && ca.y === cb.y && Boolean(a.rond) === Boolean(b.rond) && (!a.rond || a.couleur === b.couleur);
}

/**
 * Où dessiner une image dans un cadre carré. Du calcul pur.
 * @param {number} largeur, hauteur  Les dimensions de l’image de départ.
 * @param {number} cote              Le côté du cadre.
 * @param {object} o                 { ajustement, zoom, x, y } : « cover » remplit le cadre, « contain » y tient tout entière ; la place est en fractions du cadre.
 * @returns {{dx: number, dy: number, dw: number, dh: number}}
 */
export function rectangle(largeur, hauteur, cote, { ajustement = "contain", zoom = 100, x = 0, y = 0 } = {}) {
  const l = largeur > 0 ? largeur : cote, h = hauteur > 0 ? hauteur : cote;
  const echelle = (ajustement === "cover" ? Math.max(cote / l, cote / h) : Math.min(cote / l, cote / h)) * (zoom / 100);
  const dw = l * echelle, dh = h * echelle;
  return { dx: cote / 2 + x * cote - dw / 2, dy: cote / 2 + y * cote - dh / 2, dw, dh };
}

/**
 * De combien agrandir une image qui tient tout entière dans un cadre carré pour qu’elle le remplisse. Du calcul pur.
 * Une image deux fois plus haute que large est agrandie deux fois ; une image carrée, ou dont on ignore les dimensions, ne l’est pas.
 */
export const couverture = (largeur, hauteur) => largeur > 0 && hauteur > 0 ? Math.max(largeur, hauteur) / Math.min(largeur, hauteur) : 1;

/**
 * La transformation CSS qui montre le même cadrage dans l’aperçu. L’image y est toujours posée entière dans son cadre, puis déplacée et agrandie :
 * rien d’elle n’est rogné d’avance, et ce qui dépasse du cadre se découvre quand on la déplace ou qu’on la réduit.
 * @param {object} cadrage   { zoom, x, y }
 * @param {number} [facteur] De combien l’agrandir en plus : pour l’image de la fiche, ce qu’il faut pour qu’elle remplisse son cadre à 100 % (voir couverture).
 */
export const styleDApercu = (cadrage, facteur = 1) => { const c = borner(cadrage); return `translate(${arrondi(c.x * 100)}%, ${arrondi(c.y * 100)}%) scale(${arrondi(c.zoom / 100 * (facteur > 0 ? facteur : 1))})`; };

/** Un nom de fichier sans accent ni espace, d’après le nom de la fiche. Du calcul pur. */
export function nomDuFichier(nom, identifiant, quoi) {
  const base = String(nom ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "fiche";
  return `${base}-${identifiant}-${quoi}.webp`;
}

/** Un chemin sans son « ?… » : deux chemins qui ne diffèrent que par là désignent le même fichier. */
export const sansMarque = chemin => String(chemin ?? "").split("?")[0];

/**
 * Ce que la fenêtre doit montrer en s’ouvrant : l’image de départ et le cadrage de la fiche et du jeton. Du calcul pur.
 * Les réglages gardés sur la fiche ne valent que si la fiche ou le jeton montre encore l’image qu’ils ont dessinée : après un changement fait ailleurs,
 * une autre apparence ou une image changée ailleurs, on repart de l’image en place.
 * @param {object} notes     Ce que la fiche garde (flags.cadrage), ou rien.
 * @param {object} enPlace   { fiche, jeton } : les images que la fiche et son jeton montrent.
 * @param {string} couleur   La couleur de contour proposée d’avance.
 */
export function etatDuCadrage(notes, enPlace, couleur = COULEURS[0].cle) {
  const lire = (garde, image) => garde?.rendu && garde.rendu === image && garde.source
    ? { source: garde.source, ...borner(garde), garde: true } : { source: image, ...borner(), garde: false };
  const fiche = lire(notes?.fiche, enPlace.fiche);
  const jeton = lire(notes?.jeton, enPlace.jeton);
  const rond = jeton.garde && Boolean(notes.jeton.rond);
  return { fiche, jeton: { ...jeton, rond, couleur: rond && notes.jeton.couleur ? notes.jeton.couleur : couleur } };
}

/**
 * Ce qu’il faut dessiner, d’après les réponses de la fenêtre. Du calcul pur.
 * @param {object} etat      L’état de la fenêtre à l’ouverture : { fiche, jeton, sources: { fiche, jeton }, cadrage }.
 * @param {object} reponse   Les valeurs du formulaire.
 * @returns {{fiche: object, jeton: object, meme: boolean}}  Pour chaque image : sa source, son cadrage, s’il faut la dessiner (« dessiner »), et l’image déjà dessinée qui convient encore (« garde »).
 */
export function voulu(etat, reponse = {}) {
  const meme = Boolean(reponse.meme);
  const sourceFiche = String(reponse.fiche || etat.sources.fiche || "");
  const fiche = { source: sourceFiche, ...borner({ zoom: reponse.zoomFiche, x: reponse.xFiche, y: reponse.yFiche }) };
  const jeton = { source: meme ? sourceFiche : String(reponse.jeton || etat.sources.jeton || sourceFiche), ...borner({ zoom: reponse.zoomJeton, x: reponse.xJeton, y: reponse.yJeton }), rond: Boolean(reponse.rond), couleur: String(reponse.couleur || etat.cadrage.jeton.couleur || COULEURS[0].cle) };
  fiche.dessiner = Boolean(fiche.source) && !estNeutre(fiche);
  jeton.dessiner = Boolean(jeton.source) && (jeton.rond || !estNeutre(jeton));
  // Une image déjà dessinée avec les mêmes réglages est gardée : on ne renvoie pas deux fois le même fichier.
  fiche.garde = fiche.dessiner && etat.cadrage.fiche.garde && memeCadrage(fiche, etat.cadrage.fiche) ? etat.fiche : "";
  jeton.garde = jeton.dessiner && etat.cadrage.jeton.garde && memeCadrage(jeton, etat.cadrage.jeton) ? etat.jeton : "";
  return { fiche, jeton, meme };
}

/* ------------------------------------------------------------------ */
/*  Le dessin et l’envoi (dans le navigateur)                         */
/* ------------------------------------------------------------------ */

/** Charge une image pour la dessiner. Une image d’un autre site n’est lisible que si ce site le permet. */
function charger(source) {
  return new Promise((resoudre, rejeter) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resoudre(image);
    image.onerror = () => rejeter(new Error(`Image illisible : ${source}`));
    image.src = /^[a-z][a-z0-9+.-]*:/i.test(source) ? source : (globalThis.foundry?.utils?.getRoute?.(source) ?? `/${source}`);
  });
}

/**
 * Trace un cadrage sur une toile. Séparé du chargement et de l’envoi, pour être essayé sans navigateur.
 * @param {CanvasRenderingContext2D} trait
 * @param {{width: number, height: number}} image   L’image chargée, ou ce qui en tient lieu.
 * @param {object} cadrage   { zoom, x, y, rond, contour, fond }
 * @param {string} quoi      « fiche » ou « jeton ».
 */
export function tracer(trait, image, cadrage, quoi, cote = TAILLE) {
  const r = rectangle(image.naturalWidth || image.width, image.naturalHeight || image.height, cote, { ...borner(cadrage), ajustement: AJUSTEMENTS[quoi] });
  trait.clearRect(0, 0, cote, cote);
  if (!cadrage.rond) { trait.drawImage(image, r.dx, r.dy, r.dw, r.dh); return; }
  const centre = cote / 2, epaisseur = cote * CONTOUR.epaisseur, lisere = cote * CONTOUR.lisere;
  trait.save();
  trait.beginPath(); trait.arc(centre, centre, centre - epaisseur / 2, 0, Math.PI * 2); trait.closePath(); trait.clip();
  trait.fillStyle = cadrage.fond; trait.fillRect(0, 0, cote, cote);
  trait.drawImage(image, r.dx, r.dy, r.dw, r.dh);
  trait.restore();
  trait.lineWidth = lisere; trait.strokeStyle = "#ffffff";
  trait.beginPath(); trait.arc(centre, centre, centre - epaisseur - lisere / 2, 0, Math.PI * 2); trait.stroke();
  trait.lineWidth = epaisseur; trait.strokeStyle = cadrage.contour;
  trait.beginPath(); trait.arc(centre, centre, centre - epaisseur / 2, 0, Math.PI * 2); trait.stroke();
}

/** Dessine un cadrage et rend le fichier d’image. Échoue si l’image ne peut pas être lue (un autre site qui ne le permet pas). */
export async function dessiner(cadrage, quoi, nom) {
  const image = await charger(cadrage.source);
  const toile = globalThis.document.createElement("canvas");
  toile.width = toile.height = TAILLE;
  tracer(toile.getContext("2d"), image, cadrage, quoi);
  const blob = await new Promise((resoudre, rejeter) => {
    try { toile.toBlob(b => b ? resoudre(b) : rejeter(new Error("Image vide")), "image/webp", 0.92); } catch (erreur) { rejeter(erreur); }
  });
  return new File([blob], nom, { type: "image/webp" });
}

/**
 * Dessine l’image cadrée d’une fiche ou d’un jeton, et l’envoie dans les données de Foundry.
 * Le fichier porte le nom de la fiche et remplace le précédent ; le chemin rendu finit par une marque qui change à chaque envoi, pour que Foundry relise l’image.
 * @returns {Promise<string|null>}  Le chemin de l’image dessinée, ou null si elle n’a pas pu être faite (la raison est dite).
 */
export async function enregistrer(acteur, quoi, cadrage, couleurs = couleursPour(acteur)) {
  const dire = phrase => globalThis.ui?.notifications?.warn(phrase);
  if (globalThis.game?.user?.can?.("FILES_UPLOAD") === false) { dire(depot.SANS_DROIT_D_ENVOI); return null; }
  const couleur = couleurs.find(c => c.cle === cadrage.couleur) ?? couleurs[0];
  const nom = nomDuFichier(acteur.name, acteur.isToken ? (acteur.token?.id ?? acteur.id) : acteur.id, quoi);
  let fichier;
  try {
    fichier = await dessiner({ ...cadrage, contour: couleur.contour, fond: couleur.fond }, quoi, nom);
  } catch (erreur) {
    console.error("Héroïque | Image et jeton : image cadrée", erreur);
    dire(/^https?:/i.test(cadrage.source)
      ? `${acteur.name} : cette image vient d’un autre site, qui ne laisse pas la redessiner. Enregistrez-la sur votre ordinateur, glissez le fichier dans la fenêtre, puis cadrez-la.`
      : `${acteur.name} : l’image n’a pas pu être redessinée. Elle est gardée telle quelle.`);
    return null;
  }
  const dossier = dossierDesCadrages();
  if (!(await depot.ouvrirLeDossier(dossier))) { dire(`Le dossier « ${dossier} » n’a pas pu être créé dans les données de Foundry : l’image est gardée telle quelle.`); return null; }
  const reponse = await foundry.applications.apps.FilePicker.implementation.upload("data", dossier, fichier, {}, { notify: false });
  if (!reponse?.path) { dire(`${acteur.name} : l’image cadrée n’a pas pu être envoyée dans « ${dossier} ». Elle est gardée telle quelle.`); return null; }
  return `${sansMarque(reponse.path)}?${Date.now().toString(36)}`;
}

/**
 * Fait les images demandées par la fenêtre, et dit ce qu’il faut écrire.
 * @param {Actor} acteur
 * @param {object} etat      L’état de la fenêtre à l’ouverture.
 * @param {object} reponse   Les valeurs du formulaire.
 * @param {object} [o]       { enregistrer, couleurs } : pour les essais, ce qui dessine et envoie ; les couleurs de contour proposées dans la fenêtre.
 * @returns {Promise<{reponse: object, notes: object|null, change: boolean}>}
 *   « reponse » : les images à poser sur la fiche et sur le jeton, pour le plan d’écriture habituel ; « notes » : les réglages à garder sur la fiche ;
 *   « change » : vrai si ces réglages diffèrent de ceux que la fiche gardait.
 */
export async function resoudre(acteur, etat, reponse = {}, { enregistrer: faire = enregistrer, couleurs } = {}) {
  const v = voulu(etat, reponse);
  const miroir = Boolean(reponse.miroir);
  const avant = acteur?.flags?.[ID]?.cadrage ?? null;
  if (!v.fiche.dessiner && !v.jeton.dessiner) {
    // Rien à dessiner : les fichiers de départ servent tels quels, comme avant qu’on puisse cadrer.
    return { reponse: { fiche: v.fiche.source, jeton: v.jeton.source, meme: v.meme, miroir }, notes: null, change: Boolean(avant?.fiche || avant?.jeton) };
  }
  const faite = async (quoi, c) => c.dessiner ? (c.garde || await faire(acteur, quoi, c, couleurs)) : "";
  const fiche = await faite("fiche", v.fiche);
  const jeton = await faite("jeton", v.jeton);
  const note = (c, rendu, plus = {}) => rendu ? { source: c.source, zoom: c.zoom, x: c.x, y: c.y, ...plus, rendu } : null;
  const notes = { fiche: note(v.fiche, fiche), jeton: note(v.jeton, jeton, { rond: v.jeton.rond, couleur: v.jeton.couleur }) };
  return {
    // Dès qu’une image est dessinée, chaque image est nommée : le jeton ne « suit » plus la fiche à l’écriture, il a la sienne.
    reponse: { fiche: fiche || v.fiche.source, jeton: jeton || v.jeton.source, meme: false, miroir },
    notes: notes.fiche || notes.jeton ? notes : null,
    change: JSON.stringify(notes) !== JSON.stringify({ fiche: avant?.fiche ?? null, jeton: avant?.jeton ?? null })
  };
}
