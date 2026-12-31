/**
 * Héroïque — « Image et jeton » : les images qu’on glisse sur une fiche ou dans la fenêtre, et le dossier où le choix d’image de Foundry s’ouvre.
 * Repris du module « Image et jeton », porté dans le système : mêmes règles, réglage et dossier du jeu.
 *
 * Constaté dans le code de Foundry 14 (build 371), classe FilePicker :
 * - canCreateFolder et canUpload : l’envoi d’un fichier est refusé à la racine des données, dans les dossiers d’origine de Foundry (icons, ui, sounds…),
 *   dans « worlds », « systems » et « modules » eux-mêmes, dans le dossier d’un autre monde, et dans le dossier d’un système ou d’un module
 *   qui ne porte pas le drapeau canUpload. Il demande aussi la permission FILES_UPLOAD. Le choix d’image dit alors « Uploads to this folder are prohibited ».
 * - _inferSourceAndTarget : le choix d’image s’ouvre dans le dossier de l’image actuelle, sauf si elle figure dans l’option redirectToRoot :
 *   il s’ouvre alors dans le dernier dossier visité (FilePicker.LAST_BROWSED_DIRECTORY).
 * - browse : sans la permission FILES_BROWSE, le choix d’image ne s’ouvre pas, et il ne dit rien.
 * - upload(source, dossier, fichier, corps, { notify }) : il répond { path }, et il remplace sans prévenir un fichier du même nom.
 * - Une vignette glissée depuis le choix d’image porte { type: "Tile", texture: { src }, fromFilePicker: true }, en text/plain.
 */

import { ID } from "../config.mjs";

/** Le dossier où vont les images glissées depuis l’ordinateur, si le réglage du monde n’en donne pas d’autre : dans « assets », le dossier que Foundry réserve aux fichiers de l’utilisateur. */
export const DOSSIER_PAR_DEFAUT = "assets/heroique";
/** La clé du réglage du monde qui nomme ce dossier. */
export const REGLAGE_DU_DOSSIER = "dossierImages";

/** Le dossier des images glissées : celui du réglage du monde s’il accepte l’envoi de fichiers, sinon le dossier par défaut. */
export function dossierDesImages() {
  let voulu = "";
  try { voulu = String(globalThis.game?.settings?.get(ID, REGLAGE_DU_DOSSIER) ?? ""); } catch { /* réglage pas encore lisible */ }
  voulu = voulu.trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  return voulu && peutRecevoir(voulu) ? voulu : DOSSIER_PAR_DEFAUT;
}

/** Les dossiers d’origine de Foundry (CONST.FILE_PICKER_PUBLIC_DIRS) : on y lit, on n’y écrit pas. */
const DOSSIERS_DE_FOUNDRY = ["cards", "css", "fonts", "icons", "lang", "scripts", "sounds", "ui"];
/** Les images que Foundry accepte (CONST.IMAGE_FILE_EXTENSIONS), si Foundry n’est pas là pour le dire. */
const EXTENSIONS_CONNUES = ["apng", "avif", "bmp", "gif", "jpeg", "jpg", "png", "svg", "tiff", "webp"];

// Les deux lignes citées sont celles de la fenêtre « Configurer les permissions utilisateur », telles que le jeu les traduit (lang/foundry.json).
export const SANS_DROIT_DE_PARCOURIR = "Votre compte n’a pas le droit de parcourir les fichiers : le MJ peut le donner dans les permissions utilisateur, à la ligne « Parcourir l’explorateur de fichiers ».";
export const SANS_DROIT_D_ENVOI = "Votre compte n’a pas le droit d’envoyer des fichiers : le MJ peut le donner dans les permissions utilisateur, à la ligne « Télécharger des fichiers ».";
export const PAS_UNE_IMAGE = "Ce fichier n’est pas une image que Foundry sait afficher : glissez un fichier PNG, JPG, WEBP, GIF ou SVG.";
export const LIEN_SANS_IMAGE = "Ce lien ne mène pas à un fichier d’image : enregistrez l’image sur votre ordinateur, puis glissez le fichier.";
export const IMAGE_DISTANTE = "Cette image reste sur le site d’où elle vient : si ce site la retire, elle disparaît de la fiche. Pour la garder, enregistrez-la sur votre ordinateur, puis glissez le fichier.";

const extensions = () => Object.keys(globalThis.CONST?.IMAGE_FILE_EXTENSIONS ?? {}).length ? Object.keys(globalThis.CONST.IMAGE_FILE_EXTENSIONS) : EXTENSIONS_CONNUES;
const dire = (sorte, phrase) => globalThis.ui?.notifications?.[sorte]?.(phrase);
const decode = texte => { try { return decodeURIComponent(texte); } catch { return texte; } };
/** Le nom d’un fichier d’après son chemin, sans ses dossiers. */
export const nomDe = chemin => decode(String(chemin ?? "").split(/[?#]/)[0].split("/").pop());

/** Vrai si ce nom ou ce chemin finit comme un fichier d’image. Du calcul pur. */
export function estUneImage(chemin, connues = extensions()) {
  const nom = String(chemin ?? "").split(/[?#]/)[0].split("/").pop();
  const point = nom.lastIndexOf(".");
  return point > 0 && connues.includes(nom.slice(point + 1).toLowerCase());
}

/** Le dossier d’un fichier, lu comme Foundry le lit : le dernier morceau du chemin est un fichier s’il porte un point. Du calcul pur. */
export function dossierDe(chemin) {
  const texte = String(chemin ?? "");
  if (/^[a-z][a-z0-9+.-]*:/i.test(texte)) return texte;   // une adresse (http:, data:) n’est pas un dossier des données
  const morceaux = texte.replace(/^\/+/, "").split("/");
  if (morceaux[morceaux.length - 1].includes(".")) morceaux.pop();
  return morceaux.join("/").replace(/\/+$/, "");
}

/**
 * Vrai si Foundry accepte l’envoi d’un fichier dans ce dossier des données. Du calcul pur, calqué sur FilePicker#canUpload.
 * @param {string} dossier
 * @param {object} [o]  { monde, systeme, modules } : le monde ouvert, le système du monde et les modules, pris dans « game » par défaut.
 */
export function peutRecevoir(dossier, { monde = globalThis.game?.world?.id, systeme = globalThis.game?.system, modules = globalThis.game?.modules } = {}) {
  const lieu = String(dossier ?? "").replace(/^\/+|\/+$/g, "");
  if (!lieu || /^[a-z][a-z0-9+.-]*:/i.test(lieu)) return false;
  const [tete, id] = lieu.split("/");
  if (DOSSIERS_DE_FOUNDRY.includes(tete)) return false;
  if (["worlds", "systems", "modules"].includes(lieu)) return false;
  if (tete === "worlds") return id === monde;
  if (tete === "systems") return id === systeme?.id && Boolean(systeme?.flags?.canUpload);
  if (tete === "modules") return Boolean(modules?.get?.(id)?.flags?.canUpload);
  return true;
}

/**
 * Où ouvrir le choix d’image. Du calcul pur.
 * L’image actuelle est dans un dossier qui accepte l’envoi : on s’y ouvre, comme toujours. Sinon (une icône du système, une image de Foundry, une adresse),
 * on s’ouvre dans le dernier dossier visité s’il accepte l’envoi, et dans le dossier des images glissées sinon.
 * @returns {{rediriger: boolean, versLeDepot: boolean}}
 */
export function planDOuverture(courant, dernier, contexte = {}) {
  const rediriger = !courant || !peutRecevoir(dossierDe(courant), contexte);
  return { rediriger, versLeDepot: rediriger && !peutRecevoir(dernier, contexte) };
}

/**
 * Un nom de fichier qui ne remplace aucun fichier du dossier : « image.png », puis « image-2.png », « image-3.png »… Du calcul pur.
 * @param {string} nom       Le nom voulu.
 * @param {string[]} pris    Les fichiers du dossier, en noms ou en chemins.
 */
export function nomLibre(nom, pris = []) {
  const propre = String(nom ?? "").replace(/[\\/:*?"<>|#%]+/g, "-").trim() || "image";
  const noms = new Set(pris.map(p => nomDe(p).toLowerCase()));
  if (!noms.has(propre.toLowerCase())) return propre;
  const point = propre.lastIndexOf(".");
  const base = point > 0 ? propre.slice(0, point) : propre;
  const fin = point > 0 ? propre.slice(point) : "";
  for (let n = 2; ; n++) {
    const essai = `${base}-${n}${fin}`;
    if (!noms.has(essai.toLowerCase())) return essai;
  }
}

/**
 * Ce qu’un glisser-déposer apporte. Du calcul pur, à lire au moment du dépôt.
 * @param {DataTransfer} transfert
 * @param {object} [o]  { origine } : l’adresse du serveur de Foundry, pour reconnaître une image qui en vient.
 * @returns {{fichier: File}|{chemin: string, distant: boolean}|{refus: string}|null}
 *   Un fichier de l’ordinateur à envoyer, le chemin d’une image prête à servir, un refus à dire, ou null si le dépôt ne parle pas d’image (un objet, une fiche…).
 */
export function lireLeDepot(transfert, { origine = globalThis.location?.origin ?? "" } = {}) {
  if (!transfert) return null;
  const fichiers = Array.from(transfert.files ?? []);
  // Le serveur de Foundry juge un fichier à son nom : seul un nom qui finit comme une image passe.
  const fichier = fichiers.find(f => estUneImage(f.name));
  if (fichier) return { fichier };
  if (fichiers.length) return { refus: PAS_UNE_IMAGE };
  const lire = sorte => { try { return String(transfert.getData?.(sorte) ?? ""); } catch { return ""; } };
  const texte = lire("text/plain").trim();
  // Une donnée de Foundry : une vignette du choix d’image porte son image ; un objet ou une fiche qu’on glisse n’en parle pas.
  if (texte.startsWith("{")) {
    let donnee = null;
    try { donnee = JSON.parse(texte); } catch { /* ce n’est pas une donnée de Foundry */ }
    if (donnee && typeof donnee === "object") {
      const src = donnee.fromFilePicker || donnee.type === "Tile" ? donnee.texture?.src : null;
      if (typeof src !== "string" || !src) return null;
      return estUneImage(src) ? { chemin: src, distant: false } : { refus: PAS_UNE_IMAGE };
    }
  }
  const lien = (lire("text/uri-list").split(/\r?\n/).map(l => l.trim()).find(l => l && !l.startsWith("#")) || texte).trim();
  if (!lien || /\s/.test(lien)) return null;
  const adresse = /^[a-z][a-z0-9+.-]*:/i.test(lien);
  if (!adresse && !estUneImage(lien)) return null;   // un simple texte : ce n’est pas une image
  // Une image qui vient de Foundry lui-même (le portrait d’une autre fiche) : son chemin dans les données suffit.
  if (origine && lien.startsWith(`${origine}/`)) {
    const chemin = decode(lien.slice(origine.length + 1).split(/[?#]/)[0]);
    return estUneImage(chemin) ? { chemin, distant: false } : { refus: LIEN_SANS_IMAGE };
  }
  if (!adresse) return { chemin: lien.replace(/^\/+/, ""), distant: false };
  if (!/^https?:/i.test(lien) || !estUneImage(lien)) return { refus: LIEN_SANS_IMAGE };
  return { chemin: lien, distant: true };
}

/* ------------------------------------------------------------------ */
/*  Avec Foundry : le dossier, l’envoi, le choix d’image              */
/* ------------------------------------------------------------------ */

const Choix = () => foundry.applications.apps.FilePicker.implementation;
const peut = permission => globalThis.game?.user?.can?.(permission) !== false;

/** Vrai si ce compte peut ouvrir le choix d’image ; sinon, il le dit. */
export function peutParcourir() {
  if (peut("FILES_BROWSE")) return true;
  dire("warn", SANS_DROIT_DE_PARCOURIR);
  return false;
}

/**
 * Lit le dossier des images glissées, en le créant s’il manque.
 * @returns {Promise<object|null>}  Ce que le dossier contient ({ files }), ou null s’il ne peut être ni lu ni créé.
 */
export async function ouvrirLeDossier(dossier = dossierDesImages()) {
  const lire = async () => { try { return await Choix().browse("data", dossier); } catch { return null; } };
  const lu = await lire();
  if (lu) return lu;
  if (!peut("FILES_UPLOAD")) return null;
  let fait = "";
  for (const morceau of dossier.split("/")) {
    fait = fait ? `${fait}/${morceau}` : morceau;
    // Un dossier qui existe déjà répond par une erreur : c’est sans gravité, le suivant est créé dedans.
    try { await Choix().createDirectory("data", fait); } catch { /* il existe déjà */ }
  }
  return lire();
}

/** Vrai si le fichier déjà rangé à ce chemin pèse ce poids : c’est alors le même fichier, glissé une seconde fois. */
async function memePoids(chemin, poids) {
  try {
    const adresse = globalThis.foundry?.utils?.getRoute?.(chemin) ?? `/${chemin}`;
    const reponse = await fetch(adresse, { method: "HEAD" });
    return reponse.ok && Number(reponse.headers.get("content-length")) === Number(poids);
  } catch { return false; }
}

/**
 * Envoie une image de l’ordinateur dans le dossier des images glissées.
 * Un fichier déjà envoyé (même nom, même poids) est repris tel quel ; un autre fichier du même nom prend un numéro, pour ne rien remplacer.
 * @returns {Promise<string|null>}  Le chemin de l’image dans les données de Foundry, ou null si l’envoi n’a pas pu se faire (la raison est dite).
 */
export async function envoyer(fichier, { dossier = dossierDesImages() } = {}) {
  if (!peut("FILES_UPLOAD")) { dire("warn", SANS_DROIT_D_ENVOI); return null; }
  const contenu = await ouvrirLeDossier(dossier);
  if (!contenu) { dire("warn", `Le dossier « ${dossier} » n’a pas pu être créé dans les données de Foundry : l’image n’est pas envoyée.`); return null; }
  const pris = Array.from(contenu.files ?? []);
  const deja = pris.find(p => nomDe(p).toLowerCase() === String(fichier.name).toLowerCase());
  if (deja && await memePoids(deja, fichier.size)) return deja;
  const nom = nomLibre(fichier.name, pris);
  const aEnvoyer = nom === fichier.name ? fichier : new File([fichier], nom, { type: fichier.type });
  const reponse = await Choix().upload("data", dossier, aEnvoyer, {}, { notify: false });
  if (!reponse?.path) { dire("warn", `${fichier.name} : l’image n’a pas pu être envoyée dans « ${dossier} ».`); return null; }
  return reponse.path;
}

/**
 * Ce qu’il faut donner au choix d’image de Foundry pour qu’il s’ouvre dans un dossier où l’on peut aussi envoyer un fichier.
 * L’image actuelle reste notée dans le choix : le fermer sans rien choisir ne change rien.
 * @param {string} courant  Le chemin de l’image actuelle.
 * @returns {Promise<object>}  Les options à ajouter : { current } et, s’il faut s’ouvrir ailleurs que dans le dossier de l’image, { redirectToRoot }.
 */
export async function optionsDuChoix(courant) {
  try {
    const voulu = planDOuverture(courant, Choix().LAST_BROWSED_DIRECTORY);
    if (!voulu.rediriger) return { current: courant };
    const dossier = dossierDesImages();
    if (voulu.versLeDepot && await ouvrirLeDossier(dossier)) Choix().LAST_BROWSED_DIRECTORY = dossier;
    return courant ? { current: courant, redirectToRoot: [courant] } : { current: "" };
  } catch (erreur) {
    // Quoi qu’il arrive au dossier, le choix d’image s’ouvre : au pire, là où l’image actuelle se trouve.
    console.error("Héroïque | Image et jeton : dossier du choix d’image", erreur);
    return { current: courant };
  }
}

/**
 * Rend un élément capable de recevoir une image glissée : un fichier de l’ordinateur, une vignette du choix d’image, ou l’image d’une autre fenêtre.
 * Un dépôt qui ne parle pas d’image (un objet, une autre fiche) n’est pas retenu : il continue vers la fiche, qui s’en occupe.
 * @param {HTMLElement|null} element
 * @param {(chemin: string) => any} auDepot  Reçoit le chemin de l’image, une fois le fichier envoyé s’il venait de l’ordinateur.
 * @param {object} [o]  { toutSurvol } : vrai pour un élément qui ne reçoit que des images (une tuile de la fenêtre) ; il s’entoure alors pour tout ce qu’on y glisse.
 */
export function brancherUnDepot(element, auDepot, { toutSurvol = false } = {}) {
  if (!element || element.dataset.depotDImage) return;
  element.dataset.depotDImage = "1";
  // Pendant le survol, le navigateur ne dit que la sorte de ce qu’on glisse : un fichier ou un lien annonce une image, un texte peut être
  // une vignette du choix d’image comme un objet de Foundry. Le navigateur n’autorise le dépôt que si le survol est accepté : on l’accepte pour les trois.
  const sortes = transfert => Array.from(transfert?.types ?? []);
  element.addEventListener("dragover", evenement => {
    const vues = sortes(evenement.dataTransfer);
    const image = vues.includes("Files") || vues.includes("text/uri-list");
    if (!image && !vues.includes("text/plain")) return;
    evenement.preventDefault();
    if (image || toutSurvol) element.classList.add("iej-depot");
  });
  element.addEventListener("dragleave", () => element.classList.remove("iej-depot"));
  element.addEventListener("drop", async evenement => {
    element.classList.remove("iej-depot");
    const lu = lireLeDepot(evenement.dataTransfer);
    if (!lu) return;
    evenement.preventDefault();
    evenement.stopPropagation();
    if (lu.refus) { dire("warn", lu.refus); return; }
    if (element.classList.contains("iej-envoi")) return;   // un envoi est déjà en cours sur cette image
    element.classList.add("iej-envoi");
    try {
      const chemin = lu.fichier ? await envoyer(lu.fichier) : lu.chemin;
      if (!chemin) return;
      if (lu.distant) dire("info", IMAGE_DISTANTE);
      await auDepot(chemin);
    } catch (erreur) {
      console.error("Héroïque | Image et jeton : image glissée", erreur);
      dire("warn", "L’image glissée n’a pas pu être prise : le détail est dans la console.");
    } finally {
      element.classList.remove("iej-envoi");
    }
  });
}
