/**
 * L'habillage de Foundry aux couleurs du jeu : la bannière de pause et l'éclat jaune posé sous le jeton de celui qui joue.
 * Le menu Échap est habillé par la feuille de style seule.
 */
import { ID } from "./config.mjs";
import { acteurQuiJoue as relaisQuiJoue } from "./relais.mjs";

/** La photo de la une. Pour en changer, il suffit de remplacer ce fichier en gardant son nom. */
export const IMAGE_PAUSE = `systems/${ID}/images/journal-une.webp`;
/** Le temps que met le journal à repartir, en millisecondes : le même que dans la feuille de style. */
export const DUREE_DEPART = 1200;
/** La une du journal : le mot qui remplace « pause », et la manchette au-dessus. */
export const TEXTE_PAUSE = "Prochainement";
export const MANCHETTE = "Édition spéciale";
const IMAGE_ECLAT = `systems/${ID}/images/eclat.png`;

/**
 * Habille la pause une fois rendue : un journal qui arrive en tournant quand la pause commence, comme dans les vieux dessins animés,
 * puis flotte doucement tant qu'elle dure (il repart en tournant quand elle finit, voir brancherPause). Le texte de Foundry devient le gros titre,
 * son image la photo de la une.
 * Peut être rejoué à chaque rendu : le journal n'est construit qu'une fois.
 */
export function habillerPause(element) {
  const racine = element?.[0] ?? element;
  if (!racine?.querySelector) return null;
  const image = racine.querySelector("img");
  const legende = racine.querySelector("figcaption");
  if (!image || !legende) return null;
  racine.classList.add("hq-pause");
  if (!String(image.getAttribute("src") ?? "").endsWith(IMAGE_PAUSE)) image.setAttribute("src", IMAGE_PAUSE);
  image.setAttribute("alt", "");
  image.classList.remove("fa-spin");
  if (legende.textContent !== TEXTE_PAUSE) legende.textContent = TEXTE_PAUSE;
  legende.classList.add("hq-journal-titre");
  let bloc = racine.querySelector(".hq-pause-bloc");
  if (!bloc) {
    bloc = racine.ownerDocument.createElement("div");
    bloc.className = "hq-pause-bloc";
    racine.append(bloc);
  }
  let journal = bloc.querySelector(".hq-journal");
  if (!journal) {
    journal = racine.ownerDocument.createElement("div");
    journal.className = "hq-journal";
    journal.innerHTML = `<div class="hq-journal-manchette"><span>${MANCHETTE}</span></div><div class="hq-journal-une"></div>
      <div class="hq-journal-photo"></div><div class="hq-journal-pied" aria-hidden="true"></div>`;
    bloc.append(journal);
  }
  const une = journal.querySelector(".hq-journal-une");
  const photo = journal.querySelector(".hq-journal-photo");
  if (legende.parentElement !== une) une.append(legende);
  if (image.parentElement !== photo) photo.append(image);
  return bloc;
}

/** Le poste a-t-il demandé moins de mouvement ? Alors le journal ne tourne pas, ni à l'arrivée ni au départ. */
const sansAnimation = () => Boolean(globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);

/**
 * Le journal est-il à l'écran, assez grand pour qu'on le voie partir ? Au tout début de son arrivée, il est encore loin :
 * le faire grandir d'un coup pour le faire repartir serait un à-coup.
 */
export function journalVisible(journal) {
  const transformation = globalThis.getComputedStyle?.(journal)?.transform ?? "";
  const nombres = /^matrix\(([^)]+)\)$/.exec(transformation)?.[1].split(",").map(Number);
  if (!nombres || nombres.length < 2 || nombres.some(Number.isNaN)) return true;
  return Math.hypot(nombres[0], nombres[1]) >= 0.5;
}

/** À l'initialisation : la bannière de Foundry prend l'image et le texte du jeu, et chaque rendu est habillé. */
export function brancherPause() {
  const Base = globalThis.CONFIG?.ui?.pause;
  if (typeof Base === "function" && typeof Base.prototype?._prepareContext === "function") {
    CONFIG.ui.pause = class PauseHeroique extends Base {
      /** Le départ en cours du journal, s'il y en a un. */
      #depart = null;

      /** @override */
      async _prepareContext(options) {
        const contexte = await super._prepareContext(options);
        return { ...contexte, icon: IMAGE_PAUSE, text: TEXTE_PAUSE };
      }

      /**
       * Foundry efface la bannière dès que la pause finit. Ici, le journal repart d'abord en tournant ; la bannière ne s'efface qu'après.
       * Si la pause reprend pendant ce départ, il est abandonné et le journal revient.
       * @override
       */
      _replaceHTML(resultat, contenu, options) {
        const journal = contenu.querySelector?.(".hq-journal");
        const finit = contenu.classList.contains("paused") && !game.paused && Boolean(journal);
        if (!finit || sansAnimation() || !journalVisible(journal)) {
          this.#depart = null;
          contenu.classList.remove("hq-part");
          return super._replaceHTML(resultat, contenu, options);
        }
        const depart = this.#depart = {};
        contenu.classList.add("hq-part");
        const finir = () => {
          if (this.#depart !== depart) return;
          this.#depart = null;
          contenu.classList.remove("hq-part");
          super._replaceHTML(resultat, contenu, options);
          habillerPause(contenu);
        };
        journal.addEventListener("animationend", evenement => { if (evenement.animationName === "hq-journal-repart") finir(); });
        // Filet de sécurité : si l'animation ne se joue pas (onglet en arrière-plan), la bannière s'efface quand même.
        setTimeout(finir, DUREE_DEPART + 250);
      }

      /** @override */
      async _onRender(contexte, options) {
        await super._onRender?.(contexte, options);
        habillerPause(this.element);
      }
    };
  }
  Hooks.on("renderGamePause", (application, element) => { habillerPause(element ?? application?.element); });
}

/* ------------------------------------------------------------------ */
/*  L'éclat sous le jeton de celui qui joue                             */
/* ------------------------------------------------------------------ */

const eclats = new Map();
let texture = null;

function reglage(cle, defaut) {
  try { return game.settings.get(ID, cle); } catch (erreur) { return defaut; }
}

/** L'acteur qui joue : celui qui a le relais, pendant une scène d'action. */
export function acteurQuiJoue() {
  return relaisQuiJoue();
}

function retirer(identifiant) {
  const maille = eclats.get(identifiant);
  eclats.delete(identifiant);
  if (!maille || maille.destroyed) return;
  maille.parent?.removeChild(maille);
  maille.destroy();
}

/** Pose, déplace ou retire l'éclat d'un jeton. */
function rafraichir(jeton, actif = acteurQuiJoue()) {
  if (!jeton || jeton.destroyed) return;
  const groupe = canvas?.primary ?? null;
  const concerne = Boolean(actif) && jeton.actor?.uuid === actif.uuid && !jeton.document?.hidden;
  if (!groupe || !texture || !concerne) { if (eclats.has(jeton.id)) retirer(jeton.id); return; }
  let maille = eclats.get(jeton.id);
  if (!maille || maille.destroyed) {
    maille = new foundry.canvas.primary.PrimarySpriteMesh(texture);
    maille.name = "hq-eclat";
    maille.anchor.set(0.5, 0.5);
    // Dans la couche des jetons, mais sous chacun d'eux.
    maille.sortLayer = groupe.constructor?.SORT_LAYERS?.TOKENS ?? 700;
    maille.sort = -1e6;
    maille.zIndex = -1;
    groupe.addChild(maille);
    eclats.set(jeton.id, maille);
  }
  const cote = Math.max(jeton.w, jeton.h) * 1.75;
  maille.width = cote;
  maille.height = cote;
  maille.position.set(jeton.position.x + jeton.w / 2, jeton.position.y + jeton.h / 2);
  maille.elevation = jeton.document?.elevation ?? 0;
  maille.visible = jeton.visible !== false;
}

function rafraichirTout() {
  const actif = acteurQuiJoue();
  const jetons = canvas?.tokens?.placeables ?? [];
  for (const jeton of jetons) rafraichir(jeton, actif);
  for (const identifiant of [...eclats.keys()]) if (!jetons.some(j => j.id === identifiant)) retirer(identifiant);
}

/** Branche l'éclat : il suit les jetons, les tours pris et la scène d'action. */
export function brancherEclat() {
  Hooks.on("canvasReady", async () => {
    eclats.clear();
    try { texture = await foundry.canvas.loadTexture(IMAGE_ECLAT); } catch (erreur) { texture = null; console.error("Héroïque | Éclat du tour", erreur); }
    rafraichirTout();
  });
  Hooks.on("canvasTearDown", () => eclats.clear());
  Hooks.on("refreshToken", jeton => { try { rafraichir(jeton); } catch (erreur) { console.error("Héroïque | Éclat du tour", erreur); } });
  Hooks.on("destroyToken", jeton => retirer(jeton.id));
  for (const crochet of ["updateActor", "updateSetting", "createSetting", "updateUser"]) Hooks.on(crochet, () => { try { rafraichirTout(); } catch (erreur) { console.error("Héroïque | Éclat du tour", erreur); } });
}
