/**
 * Héroïque — « Image et jeton » : le miroir du jeton, et la fenêtre « Image et jeton » d’une fiche.
 * Repris du module « Image et jeton », porté dans le système : la fenêtre est celle du jeu (classe hq-fenetre), ses réglages sont gardés
 * dans les drapeaux du système (flags.heroique.cadrage), et le portrait des fiches l’ouvre par leur geste « portrait » (voir sheets/fiches.mjs).
 * - Le miroir : un bouton rond dans le menu du jeton (clic droit sur le jeton), pour le MJ et pour le joueur qui dirige le personnage.
 *   C’est le miroir de Foundry : l’échelle horizontale de l’image du jeton passe en négatif (texture.scaleX).
 * - La fenêtre : l’image de la fiche et celle du jeton, côte à côte. On change une image d’un clic ou en y glissant un fichier, on la déplace dans son cadre
 *   en maintenant le clic, on règle sa taille à la molette ou au curseur, et « Jeton rond » découpe le jeton en rond avec un contour.
 *   Une image cadrée est dessinée et enregistrée à l’application (voir cadrage.mjs) ; rien n’est écrit sur la fiche avant « Appliquer ».
 * Constaté dans Foundry 14 : le menu du jeton est #token-hud, avec trois colonnes (.col.left, .col.middle, .col.right) et des boutons button.control-icon ;
 * un bouton enfoncé porte la classe active. Foundry anime texture.scaleX : la valeur enregistrée se lit dans _source.
 */
import { ID } from "../config.mjs";
import * as depot from "./depot-image.mjs";
import * as cadrage from "./cadrage.mjs";

/** Le nom de la fenêtre, et de sa ligne dans le menu d’en-tête des fiches. */
export const TITRE = "Image et jeton";
const CLASSES_FENETRE = ["hq-fenetre", "themed", "theme-light", "hq-image"];

/* ------------------------------------------------------------------ */
/*  Le miroir                                                         */
/* ------------------------------------------------------------------ */

/** L’image est-elle retournée ? Une échelle horizontale négative. Du calcul pur. */
export const estRetourne = echelle => Number(echelle) < 0;

/** L’échelle horizontale d’une image, retournée ou non : sa taille ne change pas, seul son signe change. Du calcul pur. */
export function echelleDuMiroir(echelle = 1, miroir = false) {
  const taille = Math.abs(Number(echelle)) || 1;
  return miroir ? -taille : taille;
}

/** Ce joueur peut-il changer ce jeton ? Le MJ, et le joueur qui dirige le personnage. */
export function peutChanger(jeton, joueur = globalThis.game?.user) {
  if (!jeton) return false;
  if (joueur?.isGM) return true;
  if (typeof jeton.canUserModify === "function") { try { return Boolean(jeton.canUserModify(joueur, "update")); } catch { /* on retombe sur le propriétaire */ } }
  return Boolean(jeton.isOwner ?? jeton.actor?.isOwner);
}

/**
 * L’échelle horizontale enregistrée d’un jeton. Pendant que Foundry anime un jeton qui se retourne, sa fiche de jeton donne une valeur de passage
 * (par exemple −0,47 entre 1 et −1) : la lire ferait croire que rien n’a changé, ou rétrécirait l’image au clic suivant. La source, elle, ne ment pas.
 */
export const echelleEnregistree = jeton => Number(jeton?._source?.texture?.scaleX ?? jeton?.texture?.scaleX ?? 1) || 1;

/**
 * Retourne l’image d’un ou de plusieurs jetons, de gauche à droite. Sans sens donné, le premier change de sens et les autres prennent le même.
 * @param {object|object[]} jetons  Des jetons de la scène, ou leurs fiches de jeton.
 * @param {boolean|null} [miroir]   vrai : retournés ; faux : à l’endroit ; rien : l’inverse du premier.
 * @returns {Promise<number>}  Le nombre de jetons changés.
 */
export async function retourner(jetons, miroir = null) {
  const liste = (Array.isArray(jetons) ? jetons : [jetons]).map(j => j?.document ?? j).filter(j => typeof j?.update === "function");
  if (!liste.length) return 0;
  const voulu = miroir ?? !estRetourne(echelleEnregistree(liste[0]));
  const refuses = [];
  let faits = 0;
  for (const jeton of liste) {
    if (!peutChanger(jeton)) { refuses.push(jeton.name ?? ""); continue; }
    const echelle = echelleEnregistree(jeton);
    if (estRetourne(echelle) === voulu) continue;
    try { await jeton.update({ "texture.scaleX": echelleDuMiroir(echelle, voulu) }); faits++; } catch (erreur) { console.error("Héroïque | Image et jeton : miroir du jeton", erreur); }
  }
  if (refuses.length) globalThis.ui?.notifications?.warn(`Seul le MJ ou le joueur qui dirige le personnage retourne ce jeton : ${refuses.filter(Boolean).join(", ") || "Jeton d’un autre"}.`);
  return faits;
}

/** Les jetons que le bouton du menu retourne : celui du menu, et avec lui les autres jetons sélectionnés s’il en fait partie. */
export function jetonsDuMenu(jeton, choisis = []) {
  const fiche = jeton?.document ?? jeton;
  if (!fiche) return [];
  const autres = choisis.map(j => j?.document ?? j).filter(Boolean);
  return autres.some(j => j.id === fiche.id) ? [fiche, ...autres.filter(j => j.id !== fiche.id)] : [fiche];
}

/** À chaque rendu du menu du jeton : le bouton du miroir, au bas de la colonne de gauche. Il reste enfoncé tant que l’image est retournée. */
export function auMenuDuJeton(menu, element) {
  const racine = element?.querySelector ? element : (element?.[0] ?? menu?.element);
  const fiche = menu?.object?.document ?? menu?.document ?? null;
  // Un système qui pose déjà son bouton de miroir garde le sien.
  if (!racine?.querySelector || !fiche || racine.querySelector(".iej-miroir, .dn-miroir")) return null;
  if (!peutChanger(fiche)) return null;
  const retourne = estRetourne(echelleEnregistree(fiche));
  const bouton = globalThis.document.createElement("button");
  bouton.type = "button";
  bouton.className = `control-icon iej-miroir${retourne ? " active" : ""}`;
  bouton.dataset.tooltip = retourne ? "Remettre l’image à l’endroit" : "Retourner l’image, en miroir";
  bouton.setAttribute("aria-label", "Retourner l’image du jeton, de gauche à droite");
  bouton.setAttribute("aria-pressed", retourne ? "true" : "false");
  bouton.innerHTML = '<i class="fa-solid fa-left-right" inert></i>';
  bouton.addEventListener("click", async evenement => {
    evenement.preventDefault();
    evenement.stopPropagation();
    const choisis = globalThis.canvas?.tokens?.controlled ?? [];
    await retourner(jetonsDuMenu(fiche, choisis));
    // Le menu ne se redessine pas toujours après ce changement : le bouton suit de lui-même.
    const apres = estRetourne(echelleEnregistree(fiche));
    bouton.classList.toggle("active", apres);
    bouton.setAttribute("aria-pressed", apres ? "true" : "false");
    bouton.dataset.tooltip = apres ? "Remettre l’image à l’endroit" : "Retourner l’image, en miroir";
  });
  (racine.querySelector(".col.left") ?? racine).appendChild(bouton);
  return bouton;
}

/* ------------------------------------------------------------------ */
/*  La fenêtre                                                        */
/* ------------------------------------------------------------------ */

/**
 * Ce que la fiche montre aujourd’hui : son image, l’image de son jeton et le sens de celui-ci, avec les images de départ et leur cadrage.
 * Le jeton d’une fiche ouverte depuis un jeton à part (un PNJ posé sur la scène) est ce jeton-là ; sinon, c’est le jeton modèle de la fiche.
 */
export function etatDe(acteur, couleurs = cadrage.couleursPour(acteur)) {
  const jeton = acteur?.isToken ? acteur.token : acteur?.prototypeToken;
  const fiche = acteur?.img ?? "";
  const src = jeton?.texture?.src ?? "";
  const echelle = echelleEnregistree(jeton);
  // Un jeton sans image, ou resté sur la silhouette de Foundry, n’a pas d’image à lui : il prend celle de la fiche.
  const sansImage = !src || src === globalThis.CONST?.DEFAULT_TOKEN;
  // Les images de départ et leur cadrage : ceux que la fiche garde, tant qu’elle montre encore les images qu’ils ont dessinées.
  const cadres = cadrage.etatDuCadrage(acteur?.flags?.[ID]?.cadrage, { fiche, jeton: src }, cadrage.couleurParDefaut(acteur, couleurs));
  const sources = { fiche: cadres.fiche.source, jeton: sansImage ? cadres.fiche.source : cadres.jeton.source };
  return { fiche, jeton: src, echelle, miroir: estRetourne(echelle), meme: sansImage || sources.jeton === sources.fiche, sources, cadrage: cadres };
}

/**
 * Ce qu’il faut changer, d’après les réponses de la fenêtre. Du calcul pur.
 * @returns {{fiche: string|null, meme: boolean, jeton: string, miroir: boolean|null}}  « fiche » et « miroir » valent null quand ils ne changent pas.
 */
export function plan(etat, reponse = {}) {
  const fiche = String(reponse.fiche || etat.fiche || "");
  const meme = Boolean(reponse.meme);
  const miroir = Boolean(reponse.miroir);
  return { fiche: fiche !== etat.fiche ? fiche : null, meme, jeton: meme ? fiche : String(reponse.jeton || etat.jeton || ""), miroir: miroir !== etat.miroir ? miroir : null };
}

/**
 * Les jetons déjà posés qui suivent la fiche, sur toutes les scènes.
 * Un jeton lié est le personnage lui-même : il suit toujours. Un jeton à part (un PNJ posé plusieurs fois) ne suit que s’il montre encore l’image du jeton modèle.
 * Une fiche ouverte depuis un jeton à part n’a que ce jeton.
 */
export function jetonsPoses(acteur, etat, scenes = globalThis.game?.scenes?.contents ?? []) {
  if (acteur?.isToken) return acteur.token ? [acteur.token] : [];
  const tous = scenes.flatMap(scene => scene.tokens?.filter?.(t => t.actorId === acteur.id) ?? []);
  return tous.filter(t => t.actorLink || (t.texture?.src ?? "") === etat.jeton);
}

/**
 * Écrit les changements : l’image de la fiche, le jeton modèle, puis les jetons déjà posés.
 * @param {Actor} acteur
 * @param {object} etat    Ce que la fiche montrait, d’après etatDe.
 * @param {object} voulu   Ce qu’il faut changer, d’après plan.
 * @param {object} [o]     { majDeLImage } : pour un système qui a ses règles d’image, ce qu’il faut écrire quand l’image de la fiche change.
 * @returns {Promise<{fiche: boolean, jeton: boolean, miroir: boolean|null, poses: number}>}  Ce qui a changé, et le nombre de jetons posés qui ont suivi.
 */
export async function appliquer(acteur, etat, voulu, { majDeLImage = null } = {}) {
  const maj = {};
  if (voulu.fiche) Object.assign(maj, majDeLImage ? await majDeLImage(voulu.fiche) : { img: voulu.fiche });
  // « Même image » : le jeton prend l’image que la fiche montre pour finir, qui peut différer du fichier choisi si le système a ses règles d’image.
  const image = voulu.meme ? (maj.img ?? etat.fiche) : voulu.jeton;
  const change = Boolean(image) && image !== etat.jeton;
  if (!acteur.isToken) {
    if (change) maj["prototypeToken.texture.src"] = image;
    if (voulu.miroir !== null) maj["prototypeToken.texture.scaleX"] = echelleDuMiroir(etat.echelle, voulu.miroir);
  }
  // Les jetons à faire suivre sont relevés avant l’écriture : après, le jeton modèle ne montre plus l’ancienne image.
  const poses = jetonsPoses(acteur, etat);
  // « imageEtJeton » : un système qui fait suivre lui-même le jeton quand l’image change peut reconnaître cette écriture et ne pas s’en mêler.
  if (Object.keys(maj).length) await acteur.update(maj, { imageEtJeton: true });
  let suivis = 0;
  for (const jeton of poses) {
    const quoi = change && (jeton.texture?.src ?? "") !== image ? { "texture.src": image } : {};
    const echelle = echelleEnregistree(jeton);
    if (voulu.miroir !== null && estRetourne(echelle) !== voulu.miroir) quoi["texture.scaleX"] = echelleDuMiroir(echelle, voulu.miroir);
    if (!Object.keys(quoi).length) continue;
    try { await jeton.update(quoi); suivis++; } catch (erreur) { console.error("Héroïque | Image et jeton : image du jeton", erreur); }
  }
  return { fiche: Boolean(voulu.fiche), jeton: change, miroir: voulu.miroir, poses: suivis };
}

/**
 * Le contenu de la fenêtre : deux tuiles, l’image de la fiche et celle du jeton, chacune avec son cadre et son réglage de taille, puis les cases à cocher.
 * @param {object} etat  Ce que la fiche montre, d’après etatDe.
 * @param {object} [o]   { note, propose, couleurs, cadrable } : une ligne d’explication ; une image proposée d’avance pour la fiche (une image glissée
 *                       sur le portrait) ; les couleurs de contour proposées ; faux pour un compte qui ne peut pas envoyer de fichier, et donc pas cadrer.
 */
export function contenu(etat, { note = "", propose = "", couleurs = cadrage.COULEURS, cadrable = true } = {}) {
  const e = foundry.utils.escapeHTML;
  const sources = etat.sources ?? { fiche: etat.fiche, jeton: etat.jeton };
  const cadres = etat.cadrage ?? cadrage.etatDuCadrage(null, { fiche: etat.fiche, jeton: etat.jeton }, couleurs[0].cle);
  // Une image proposée d’avance arrive à 100 %, à sa place.
  const fiche = propose || sources.fiche;
  const cadreFiche = propose ? cadrage.borner() : cadres.fiche;
  const rond = Boolean(cadres.jeton.rond);
  const choisie = couleurs.find(c => c.cle === cadres.jeton.couleur) ?? couleurs[0];
  const majuscule = quoi => quoi === "fiche" ? "Fiche" : "Jeton";
  // Un compte qui ne peut pas cadrer voit le cadrage en place et le garde : ses réglages voyagent dans le formulaire, sans rien pour les changer.
  const garde = (quoi, cadre) => `<input type="hidden" name="zoom${majuscule(quoi)}" value="${cadre.zoom}"><input type="hidden" name="x${majuscule(quoi)}" value="${cadre.x}"><input type="hidden" name="y${majuscule(quoi)}" value="${cadre.y}">`;
  const reglage = (quoi, cadre, nom) => !cadrable ? garde(quoi, cadre) : `<span class="iej-zoom"><i class="fa-solid fa-magnifying-glass" inert></i>`
    + `<input type="range" name="zoom${majuscule(quoi)}" min="${cadrage.ZOOM.min}" max="${cadrage.ZOOM.max}" step="1" value="${cadre.zoom}" aria-label="Taille de l’image ${nom}" data-tooltip="Taille de l’image ${nom}">`
    + `<output data-zoom="${quoi}">${cadre.zoom} %</output>`
    + `<button type="button" class="iej-recentrer" data-recentrer="${quoi}" data-tooltip="Remettre l’image à sa place, à 100 %" aria-label="Remettre l’image ${nom} à sa place, à 100 %"><i class="fa-solid fa-rotate-left" inert></i></button></span>`
    + `<input type="hidden" name="x${majuscule(quoi)}" value="${cadre.x}"><input type="hidden" name="y${majuscule(quoi)}" value="${cadre.y}">`;
  const tuile = (quoi, titre, symbole, src, cadre, nom, geste, bulle) =>
    `<div class="iej-tuile" data-depot="${quoi}">`
    + `<span class="iej-titre"><i class="fa-solid fa-${symbole}" inert></i>${titre}</span>`
    + `<a class="iej-cadre ${quoi}" data-choisir="${quoi}" role="button" tabindex="0" data-tooltip="${bulle}" aria-label="${bulle}"><img src="${e(src)}" alt="" draggable="false" style="transform:${cadrage.styleDApercu(cadre)}"></a>`
    + reglage(quoi, cadre, nom)
    + `<button type="button" class="iej-geste" data-choisir="${quoi}"><i class="fa-solid fa-folder-open" inert></i><span data-geste>${geste}</span></button></div>`;
  const pastilles = couleurs.map(c => `<label class="iej-couleur" style="--c:${c.contour};--p:${c.fond}" data-tooltip="${e(c.nom)}"><input type="radio" name="couleur" value="${e(c.cle)}" data-contour="${c.contour}" data-fond="${c.fond}" aria-label="Contour : ${e(c.nom)}" ${c.cle === choisie.cle ? "checked" : ""}><span></span></label>`).join("");
  const mode = cadrable
    ? "Un clic sur une image en choisit une autre ; un fichier glissé dessus la remplace. Maintenez le clic pour déplacer l’image dans son cadre, et réglez sa taille à la molette ou au curseur."
    : "Cliquez sur une image pour en choisir une autre, ou glissez-y une image depuis votre ordinateur.";
  const case_ = (nom, coche, titre, phrase) => `<label class="iej-rang"><input type="checkbox" name="${nom}" ${coche ? "checked" : ""}><span class="iej-fort">${titre}</span><span class="iej-fin">${phrase}</span></label>`;
  return `<div class="iej${etat.meme ? " meme" : ""}${etat.miroir ? " miroir" : ""}${rond ? " rond" : ""}${cadrable ? " cadrable" : ""}" style="--iej-contour:${choisie.contour};--iej-fond:${choisie.fond}">
    <p class="iej-aide">${mode} Rien ne change avant «&nbsp;Appliquer&nbsp;» ; les jetons déjà posés suivent alors.</p>
    <div class="iej-tuiles">
      ${tuile("fiche", "Image de la fiche", "id-card", fiche, cadreFiche, "de la fiche", "Changer", "Choisir l’image de la fiche, ou en glisser une ici")}
      ${tuile("jeton", "Image du jeton", "chess-pawn", etat.meme ? fiche : sources.jeton, cadres.jeton, "du jeton", etat.meme ? "Comme la fiche" : "Changer", "Choisir une autre image pour le jeton, ou en glisser une ici")}
    </div>
    <input type="hidden" name="fiche" value="${e(fiche)}"><input type="hidden" name="jeton" value="${e(sources.jeton)}">
    ${case_("meme", etat.meme, "Même image pour le jeton", "Le jeton part de l’image de la fiche")}
    ${cadrable ? `${case_("rond", rond, "Jeton rond", "Il est découpé en rond, avec un contour")}
    <div class="iej-rang iej-couleurs" role="radiogroup" aria-label="Couleur du contour"><span class="iej-fort">Contour</span>${pastilles}</div>`
    : (rond ? `<input type="hidden" name="rond" value="1"><input type="hidden" name="couleur" value="${e(choisie.cle)}">` : "")}
    ${case_("miroir", etat.miroir, "Jeton en miroir", "Son image est retournée de gauche à droite")}
    ${note ? `<p class="iej-aide">${note}</p>` : ""}
  </div>`;
}

/**
 * Rend la fenêtre vivante : un clic sur une image ouvre le choix d’un fichier, une image glissée sur une tuile est prise, on déplace l’image dans son cadre
 * en maintenant le clic, on règle sa taille à la molette ou au curseur, et l’aperçu suit chaque réglage. Rien n’est écrit sur la fiche avant « Appliquer ».
 * @param {HTMLElement|null} bloc  Le bloc .iej de la fenêtre.
 */
export function brancherLaFenetre(bloc) {
  if (!bloc || bloc.dataset.iejBranche) return;
  bloc.dataset.iejBranche = "1";
  const champ = nom => bloc.querySelector(`input[name="${nom}"]`);
  const majuscule = quoi => quoi === "fiche" ? "Fiche" : "Jeton";
  const cadrable = bloc.classList.contains("cadrable");
  const lire = quoi => cadrage.borner({ zoom: champ(`zoom${majuscule(quoi)}`)?.value, x: champ(`x${majuscule(quoi)}`)?.value, y: champ(`y${majuscule(quoi)}`)?.value });
  const ecrire = (quoi, valeurs) => {
    const c = cadrage.borner(valeurs);
    if (champ(`zoom${majuscule(quoi)}`)) champ(`zoom${majuscule(quoi)}`).value = c.zoom;
    if (champ(`x${majuscule(quoi)}`)) champ(`x${majuscule(quoi)}`).value = c.x;
    if (champ(`y${majuscule(quoi)}`)) champ(`y${majuscule(quoi)}`).value = c.y;
  };
  const images = { fiche: bloc.querySelector(".iej-cadre.fiche img"), jeton: bloc.querySelector(".iej-cadre.jeton img") };
  const redessiner = () => {
    const meme = Boolean(champ("meme")?.checked);
    bloc.classList.toggle("meme", meme);
    bloc.classList.toggle("miroir", Boolean(champ("miroir")?.checked));
    // Pour un compte qui ne peut pas cadrer, « rond » est une valeur gardée, pas une case à cocher.
    bloc.classList.toggle("rond", champ("rond")?.type === "checkbox" ? champ("rond").checked : champ("rond")?.value === "1");
    const couleur = bloc.querySelector('input[name="couleur"]:checked');
    if (couleur) { bloc.style.setProperty("--iej-contour", couleur.dataset.contour); bloc.style.setProperty("--iej-fond", couleur.dataset.fond); }
    // L’image n’est rechargée que si elle change : pendant un déplacement, seul son cadrage bouge. Une image qui change est mesurée de nouveau.
    const montrer = (image, chemin) => { if (image && image.getAttribute("src") !== chemin) { delete image.dataset.mesuree; image.setAttribute("src", chemin); } };
    montrer(images.fiche, champ("fiche")?.value ?? "");
    montrer(images.jeton, (meme ? champ("fiche")?.value : champ("jeton")?.value) ?? "");
    for (const quoi of ["fiche", "jeton"]) {
      const c = lire(quoi);
      const image = images[quoi];
      if (image) {
        // L’image est montrée entière, jamais rognée d’avance. Celle de la fiche remplit son cadre à 100 % : elle est agrandie de ce qu’il faut,
        // d’après ses vraies dimensions, connues une fois l’image chargée.
        const facteur = cadrage.AJUSTEMENTS[quoi] === "cover" ? cadrage.couverture(image.naturalWidth, image.naturalHeight) : 1;
        image.style.transform = cadrage.styleDApercu(c, facteur);
      }
      const dit = bloc.querySelector(`[data-zoom="${quoi}"]`);
      if (dit) dit.textContent = `${c.zoom} %`;
    }
    const geste = bloc.querySelector('.iej-geste[data-choisir="jeton"] [data-geste]');
    if (geste) geste.textContent = meme ? "Comme la fiche" : "Changer";
  };
  const prendre = (quoi, chemin) => {
    if (!chemin || !champ(quoi)) return;
    // Une autre image arrive à 100 %, à sa place : l’ancien cadrage ne lui va pas.
    if (chemin !== champ(quoi).value) ecrire(quoi, {});
    champ(quoi).value = chemin;
    // Une image choisie pour le jeton : il n’a plus « la même image » que la fiche.
    if (quoi === "jeton" && champ("meme")) champ("meme").checked = false;
    redessiner();
  };
  const choisir = async quoi => {
    if (!depot.peutParcourir()) return null;
    const Choix = foundry.applications.apps.FilePicker.implementation;
    // Une icône d’un système ou une image de Foundry est dans un dossier où l’envoi est interdit : le choix s’ouvre alors dans un dossier qui l’accepte.
    const ou = await depot.optionsDuChoix(champ(quoi)?.value || champ("fiche")?.value || "");
    const choix = new Choix({ type: "image", ...ou, callback: chemin => prendre(quoi, chemin) });
    return choix.browse();
  };
  for (const tuile of bloc.querySelectorAll("[data-depot]")) depot.brancherUnDepot(tuile, chemin => prendre(tuile.dataset.depot, chemin), { toutSurvol: true });
  for (const bouton of bloc.querySelectorAll("[data-choisir]")) {
    const quoi = bouton.dataset.choisir;
    bouton.addEventListener("click", evenement => {
      evenement.preventDefault();
      // Le clic qui termine un déplacement de l’image n’est pas un choix de fichier.
      if (bouton.dataset.deplace) { delete bouton.dataset.deplace; return; }
      choisir(quoi);
    });
    // Au clavier, Entrée ou Espace ouvre le choix, sans valider la fenêtre.
    bouton.addEventListener("keydown", evenement => {
      if (evenement.key !== "Enter" && evenement.key !== " ") return;
      evenement.preventDefault();
      evenement.stopPropagation();
      choisir(quoi);
    });
  }
  if (cadrable) {
    for (const cadre of bloc.querySelectorAll(".iej-cadre")) {
      const quoi = cadre.dataset.choisir;
      // Déplacer l’image : on maintient le clic dans le cadre. La place se compte en fractions du cadre, pour valoir à toutes les tailles.
      let depart = null;
      cadre.addEventListener("dragstart", evenement => evenement.preventDefault());
      cadre.addEventListener("pointerdown", evenement => {
        if (evenement.button) return;
        delete cadre.dataset.deplace;
        depart = { px: evenement.clientX, py: evenement.clientY, ...lire(quoi), cote: cadre.getBoundingClientRect().width || cadre.offsetWidth || 1 };
        try { cadre.setPointerCapture?.(evenement.pointerId); } catch { /* sans capture, le déplacement s’arrête au bord du cadre */ }
      });
      cadre.addEventListener("pointermove", evenement => {
        if (!depart) return;
        const dx = evenement.clientX - depart.px, dy = evenement.clientY - depart.py;
        if (!cadre.dataset.deplace && Math.hypot(dx, dy) < 4) return;   // un clic tremble un peu : ce n’est pas un déplacement
        cadre.dataset.deplace = "1";
        // Un jeton en miroir est montré retourné, cadrage compris : son image suit la souris dans l’autre sens.
        const sens = quoi === "jeton" && bloc.classList.contains("miroir") ? -1 : 1;
        ecrire(quoi, { zoom: depart.zoom, x: depart.x + sens * dx / depart.cote, y: depart.y + dy / depart.cote });
        redessiner();
      });
      for (const fin of ["pointerup", "pointercancel"]) cadre.addEventListener(fin, () => { depart = null; });
      // La molette règle la taille, sans faire défiler la fenêtre.
      cadre.addEventListener("wheel", evenement => {
        evenement.preventDefault();
        const c = lire(quoi);
        const pas = Math.max(1, Math.round(c.zoom * 0.08));
        ecrire(quoi, { ...c, zoom: c.zoom + (evenement.deltaY < 0 ? pas : -pas) });
        redessiner();
      }, { passive: false });
    }
    for (const bouton of bloc.querySelectorAll("[data-recentrer]")) bouton.addEventListener("click", evenement => { evenement.preventDefault(); ecrire(bouton.dataset.recentrer, {}); redessiner(); });
    bloc.addEventListener("input", redessiner);
  }
  bloc.addEventListener("change", redessiner);
  // Une image qui finit de se charger donne ses dimensions : l’aperçu est repris avec elles, et l’image se montre. Une image illisible est montrée telle quelle.
  for (const image of Object.values(images)) {
    if (!image) continue;
    image.addEventListener("load", () => { image.dataset.mesuree = "1"; redessiner(); });
    image.addEventListener("error", () => { image.dataset.mesuree = "1"; });
    if (image.complete) image.dataset.mesuree = "1";   // déjà chargée, ou sans rien à charger
  }
  redessiner();
}

/** Ce que la fenêtre a fait, en phrases pour l’utilisateur ; rien du tout si rien n’a changé. Du calcul pur. */
export function bilan(nom, fait) {
  const phrases = [];
  if (fait.fiche && fait.jeton) phrases.push("L’image de sa fiche et celle de son jeton sont changées.");
  else if (fait.fiche) phrases.push("L’image de sa fiche est changée.");
  else if (fait.jeton) phrases.push("L’image de son jeton est changée.");
  if (fait.miroir !== null) phrases.push(fait.miroir ? "Son jeton est retourné en miroir." : "Son jeton est remis à l’endroit.");
  if (!phrases.length) return "";
  if (fait.poses) phrases.push(fait.poses > 1 ? `${fait.poses} jetons déjà posés ont suivi.` : "1 jeton déjà posé a suivi.");
  return `${nom} : ${phrases.join(" ")}`;
}

/**
 * Ce compte peut-il se servir de la fenêtre depuis cette fiche ? Il lui faut diriger le personnage, une fiche modifiable, et le droit de parcourir
 * ou d’envoyer des fichiers : sans l’un ni l’autre, la fenêtre ne lui permettrait presque rien.
 */
export function peutServir(fiche, acteur, joueur = globalThis.game?.user) {
  if (!acteur?.isOwner) return false;
  if (fiche && fiche.isEditable === false) return false;
  return joueur?.can?.("FILES_BROWSE") !== false || joueur?.can?.("FILES_UPLOAD") !== false;
}

/**
 * Ouvre la fenêtre « Image et jeton » d’une fiche, puis écrit ce qui a été choisi.
 * @param {Actor} acteur
 * @param {object} [o]  { majDeLImage, note, propose, couleurs } : pour un système qui a ses règles d’image, ce qu’il faut écrire quand l’image de la fiche change
 *                      (reçoit le chemin, rend les champs à écrire) ; une ligne d’explication à montrer dans la fenêtre ; une image proposée d’avance
 *                      pour la fiche (celle qu’on vient de glisser sur le portrait) ; d’autres couleurs de contour que celles du module.
 * @returns {Promise<object|null>}  Ce qui a changé, ou null si la fenêtre a été fermée ou refusée.
 */
export async function ouvrir(acteur, options = {}) {
  if (!acteur || acteur.documentName !== "Actor") return null;
  if (!acteur.isOwner) { globalThis.ui?.notifications?.warn(`Seul le MJ ou le joueur qui dirige ${acteur.name} change son image et son jeton.`); return null; }
  const { majDeLImage = null, note = "", propose = "" } = options;
  const couleurs = Array.isArray(options.couleurs) && options.couleurs.length ? options.couleurs : cadrage.couleursPour(acteur);
  const etat = etatDe(acteur, couleurs);
  // Cadrer une image, c’est en enregistrer une autre : il faut le droit d’envoyer des fichiers.
  const cadrable = globalThis.game?.user?.can?.("FILES_UPLOAD") !== false;
  const reponse = await foundry.applications.api.DialogV2.input({
    window: { title: `${TITRE} de ${acteur.name}`, icon: "fa-solid fa-image" },
    classes: CLASSES_FENETRE,
    position: { width: 480 },
    content: contenu(etat, { note, propose, couleurs, cadrable }),
    ok: { label: "Appliquer", icon: "fa-solid fa-check" },
    rejectClose: false
  }).catch(() => null);
  if (!reponse) return null;
  // Les images cadrées, ou le jeton rond, sont d’abord dessinés et envoyés ; l’écriture pose ensuite chaque image à sa place.
  const resolu = await cadrage.resoudre(acteur, etat, reponse, { couleurs });
  const fait = await appliquer(acteur, etat, plan(etat, resolu.reponse), { majDeLImage });
  if (resolu.change) {
    try {
      if (resolu.notes) await acteur.update({ [`flags.${ID}.cadrage`]: resolu.notes }, { imageEtJeton: true });
      else await acteur.unsetFlag(ID, "cadrage");
    } catch (erreur) { console.error("Héroïque | Image et jeton : réglages du cadrage", erreur); }
  }
  const dit = bilan(acteur.name, fait);
  if (dit) globalThis.ui?.notifications?.info(dit);
  return fait;
}

/** Le réglage du monde : le dossier des images glissées. À appeler une fois, à l’initialisation. */
export function enregistrer() {
  game.settings.register(ID, depot.REGLAGE_DU_DOSSIER, {
    name: "Dossier des images des fiches et des jetons",
    hint: `Où ranger, dans les données de Foundry, les images glissées depuis l’ordinateur sur une fiche ; les images cadrées et les jetons ronds vont dans son sous-dossier « cadrages ». Vide, ou interdit à l’envoi de fichiers, c’est « ${depot.DOSSIER_PAR_DEFAUT} ».`,
    scope: "world", config: true, type: String, default: depot.DOSSIER_PAR_DEFAUT
  });
}

/** La ligne « Image et jeton » du menu d’en-tête d’une fiche d’acteur, pour qui dirige le personnage. */
export function boutonDEnTete(fiche, boutons) {
  const acteur = fiche?.document?.documentName === "Actor" ? fiche.document : null;
  if (!acteur || !Array.isArray(boutons) || boutons.some(b => b?.action === "imageEtJeton")) return null;
  const bouton = { icon: "fa-solid fa-image", label: TITRE, action: "imageEtJeton", visible: () => Boolean(acteur.isOwner), onClick: () => ouvrir(acteur) };
  boutons.push(bouton);
  return bouton;
}

/** Branche le bouton du miroir dans le menu du jeton, la ligne du menu d’en-tête des fiches, et la vie de la fenêtre. À appeler une fois, à l’initialisation. */
export function brancher() {
  const sur = (quoi, fait) => (...a) => { try { return fait(...a); } catch (erreur) { console.error(`Héroïque | Image et jeton : ${quoi}`, erreur); return null; } };
  Hooks.on("renderTokenHUD", sur("miroir du jeton", (menu, element) => auMenuDuJeton(menu, element)));
  Hooks.on("getHeaderControlsActorSheetV2", sur("menu d’en-tête d’une fiche", (fiche, boutons) => boutonDEnTete(fiche, boutons)));
  Hooks.on("renderDialogV2", sur("fenêtre", (application, element) => {
    const racine = element?.querySelector ? element : application?.element;
    brancherLaFenetre(racine?.querySelector?.(".iej") ?? null);
  }));
}
