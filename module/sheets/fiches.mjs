import { ID, IMAGES, CARACTERISTIQUES, COMPETENCES, BRANCHES, MOTIVATIONS, RESISTANCES, TYPES_POUVOIR, CATEGORIES_EQUIPEMENT, ETATS, DUREES, RANGS, pastel, libelleAlteration } from "../config.mjs";
import { effetsDe, libelleEffet, maintenus, poser, revoquer } from "../effets.mjs";
import { demanderJet, demanderJetAdversaire, enSceneAction, encaisser } from "../des.mjs";
import { DonneesAdversaire } from "../models/acteurs.mjs";
import { vueDe, champReserve, champObjetReserve, fermerAuxJoueurs, peutRevoquer } from "../droits.mjs";
import { acheter } from "../achats.mjs";
import * as image from "../image/fenetre.mjs";
import * as creation from "../creation.mjs";
import * as depotImage from "../image/depot-image.mjs";
import * as pouvoirs from "../pouvoirs.mjs";
import * as regles from "../regles.mjs";

const { HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;
const { ActorSheetV2 } = foundry.applications.sheets;
const echappe = texte => foundry.utils.escapeHTML(String(texte ?? ""));
const CLASSES_FENETRE = ["hq-fenetre", "themed", "theme-light"];
const NOMS_NEUFS = { pouvoir: "Nouvelle Carte de Pouvoir", equipement: "Nouvel Équipement", origine: "Nouvelle Origine", trouble: "Nouveau Trouble", balafre: "Nouvelle Balafre", module: "Nouveau Module", action: "Nouvelle Action spéciale" };

/** Cinq pastilles, pleines jusqu'à la valeur. */
const pastilles = (valeur, max = 5) => Array.from({ length: max }, (x, i) => ({ n: i + 1, plein: i < valeur }));

/** Une Carte de Pouvoir, prête pour un gabarit. */
export function contexteCarte(objet) {
  const s = objet.system;
  const type = TYPES_POUVOIR[s.type] ?? TYPES_POUVOIR.attaque;
  return {
    id: objet.id, nom: objet.name, img: objet.img, type: type.nom, couleur: type.couleur, encre: type.encre, pastel: pastel(type.couleur),
    double: s.double, skin: s.skin, niveau: s.niveau, pastilles: pastilles(s.niveau), manifestation: s.manifestation, permet: s.permet,
    portee: s.portee, cibles: s.cibles, duree: s.duree, degats: s.degats, description: s.description,
    coup: s.coupOuvert && s.coupSpecial.nom ? { nom: s.coupSpecial.nom, texte: s.coupSpecial.texte, utilise: s.coupSpecial.utilise } : null,
    coupFerme: !s.coupOuvert, restriction: s.restriction, contrepartie: s.contrepartie,
    // Le mécanisme particulier de la Carte, une Carte empruntée, et son niveau du moment si un effet lui en retire (Némésis).
    mecanisme: objet.parent ? pouvoirs.etatDuMecanisme(objet.parent, objet) : null, emprunt: objet.flags?.[ID]?.emprunt ?? null, vole: objet.flags?.[ID]?.vole ?? null,
    reduit: objet.parent && regles.niveauDe(objet.parent, objet) < s.niveau ? { niveau: regles.niveauDe(objet.parent, objet), eteinte: regles.niveauDe(objet.parent, objet) < 1 } : null,
    aRestriction: Boolean(s.restriction.nom || s.contrepartie.nom),
    ...contexteEffets(objet)
  };
}

/** Les effets d'une Carte ou d'un objet, pour un gabarit : ceux qu'il peut poser, ses passifs, et ce qu'il maintient en ce moment. */
export function contexteEffets(objet) {
  const niveau = objet.system.niveau ?? 1;
  return {
    effets: effetsDe(objet),
    passifs: (objet.system.effets ?? []).filter(e => e.passif && e.niveau <= niveau).map(e => `${libelleEffet(e, niveau).replace(" · passif", "")}${e.quand ? ` ${e.quand}` : ""}`),
    maintient: maintenus(objet)
  };
}

/** Le socle des fiches d'acteur : en-tête, barre d'onglets, un gabarit par onglet, et les gestes communs. */
export class FicheBase extends HandlebarsApplicationMixin(ActorSheetV2) {

  static DEFAULT_OPTIONS = {
    classes: ["hq-fiche", "themed", "theme-light"],
    tag: "form",
    position: { width: 860, height: 960 },
    window: { resizable: true },
    form: { submitOnChange: true },
    actions: {
      portrait: FicheBase.#onPortrait,
      jeton: FicheBase.#onJeton,
      debutDeTour: FicheBase.#onDebutDeTour,
      blessure: FicheBase.#onBlessure,
      finDeScene: FicheBase.#onFinDeScene,
      etatAjouter: FicheBase.#onEtatAjouter,
      etatRetirer: FicheBase.#onEtatRetirer,
      pastille: FicheBase.#onPastille,
      objetOuvrir: FicheBase.#onObjetOuvrir,
      objetSupprimer: FicheBase.#onObjetSupprimer,
      objetCreer: FicheBase.#onObjetCreer,
      bascule: FicheBase.#onBascule,
      effet: FicheBase.#onEffet,
      objetTchat: FicheBase.#onObjetTchat,
      mecanisme: FicheBase.#onMecanisme,
      rendre: FicheBase.#onRendre,
      restituer: FicheBase.#onRestituer,
      revoquerLoin: FicheBase.#onRevoquerLoin,
      alterationRetirer: FicheBase.#onAlterationRetirer,
      valider: FicheBase.#onValider
    }
  };

  /** L'onglet qui reste dans l'aperçu : ce qu'un joueur voit d'une fiche sur laquelle il n'a qu'un droit limité. */
  static APERCU = "";

  /** Ce que l'utilisateur voit de cette fiche : "mj", "joueur", "lecture" ou "apercu". Voir droits.mjs. */
  get vue() {
    return vueDe(this.actor, game.user);
  }

  /** Dans l'aperçu, il ne reste qu'un onglet. @override */
  _prepareTabs(groupe) {
    const seul = this.vue === "apercu" ? this.constructor.APERCU : "";
    if (seul) this.tabGroups[groupe] = seul;
    const tabs = super._prepareTabs(groupe);
    if (seul) for (const id of Object.keys(tabs)) if (id !== seul) delete tabs[id];
    return tabs;
  }

  /** Dans l'aperçu, seuls l'en-tête et cet onglet sont dessinés. @override */
  _configureRenderOptions(options) {
    super._configureRenderOptions(options);
    const seul = this.vue === "apercu" ? this.constructor.APERCU : "";
    if (seul && options.parts) options.parts = options.parts.filter(p => p === "entete" || p === seul);
  }

  static parties(dossier, onglets) {
    const gabarit = nom => `systems/${ID}/templates/${dossier}/${nom}.hbs`;
    const parties = { entete: { template: gabarit("entete") }, onglets: { template: `systems/${ID}/templates/onglets.hbs` } };
    for (const onglet of onglets) parties[onglet.id] = { template: gabarit(onglet.id), scrollable: [""] };
    return parties;
  }

  get title() {
    return this.document?.name ?? super.title;
  }

  /** Ce que tous les gabarits reçoivent. */
  _contexteCommun() {
    const acteur = this.actor;
    const e = acteur.system.energie;
    const jetons = acteur.jetons;
    return {
      acteur, s: acteur.system, source: acteur._source.system, modifiable: this.isEditable, mj: game.user.isGM, images: IMAGES,
      // Le partage : l'aperçu ne montre rien de chiffré, et une fiche validée ne se construit plus côté joueur.
      vue: this.vue, apercu: this.vue === "apercu", validee: acteur.system.validee === true, fige: acteur.figee === true,
      creationFaites: acteur.type === "heros" && acteur.system.validee !== true ? creation.bilanDe(acteur).faites : 0,
      tabs: this._prepareTabs("fiche"),
      energie: {
        value: e.value, max: e.max, hors: e.horsDeCombat,
        disponibles: jetons.filter(j => j.etat === "disponible"), utilisees: jetons.filter(j => j.etat === "utilisee"), blessures: jetons.filter(j => j.etat === "blessure")
      },
      // Le champ écrit la valeur de la fiche ; la valeur en jeu ajoute les passifs et les altérations.
      resistances: Object.entries(RESISTANCES).map(([cle, r]) => ({ cle, nom: r.nom, contre: r.contre, valeur: acteur._source.system.resistances[cle], enJeu: acteur.system.resistances[cle] !== acteur._source.system.resistances[cle] ? acteur.system.resistances[cle] : null })),
      etats: acteur.system.etats.map((etat, i) => ({ ...etat, i, retirable: this.isEditable && peutRevoquer(etat, game.user), effet: `${Object.values(ETATS).find(e => e.nom === etat.nom)?.effet ?? ""}${etat.source ? ` Source : ${etat.source}.` : ""}`, duree: etat.finit ? "fin de ce tour" : etat.duree })),
      // Tout ce qui modifie la fiche en ce moment : les altérations posées, puis les passifs des Cartes et des objets portés.
      alterations: (acteur.system.enVigueur ?? []).map(a => ({
        libelle: libelleAlteration(a), quand: a.quand, source: a.source || a.nom, passif: a.passif, i: a.i, retirable: !a.passif && this.isEditable && peutRevoquer(a, game.user),
        duree: a.passif ? "Passif" : (a.finit ? "fin de ce tour" : a.duree), propose: !a.applique
      })),
      sceneAction: enSceneAction(),
      cartes: acteur.items.filter(i => i.type === "pouvoir").map(contexteCarte)
    };
  }

  /** Clic droit sur un jeton d'Énergie : il se bloque en Blessure, ou la Blessure se soigne. @override */
  async _onRender(contexte, options) {
    await super._onRender(contexte, options);
    for (const jeton of this.element.querySelectorAll("[data-action='jeton']")) {
      if (jeton.dataset.ecoute || jeton.dataset.jeton === "audace") continue;
      jeton.dataset.ecoute = "1";
      jeton.addEventListener("contextmenu", evenement => {
        evenement.preventDefault();
        if (this.isEditable) this.actor.basculerJeton(jeton.dataset.etat, { blessure: true });
      });
    }
    if (!game.user.isGM && this.isEditable) fermerAuxJoueurs(this.element, { type: this.actor.type, validee: this.actor.system.validee === true });
    // Une image glissée sur le portrait ouvre « Image et jeton » avec cette image déjà proposée, pour qui peut s'en servir.
    const portrait = this.element.querySelector("[data-action='portrait']");
    // La marque dit au module « Image et jeton », s'il est actif dans le monde, que ce portrait a déjà sa fenêtre : celle du jeu.
    if (portrait) portrait.dataset.imageEtJeton = "1";
    if (portrait && this.isEditable && image.peutServir(this, this.actor)) depotImage.brancherUnDepot(portrait, chemin => image.ouvrir(this.actor, { propose: chemin }));
    // Une Carte de Pouvoir ou un Équipement se glisse par son en-tête : déposé sur la barre des macros, il devient un raccourci de son jet.
    for (const bloc of this.element.querySelectorAll("[data-objet]")) {
      const objet = this.actor.items.get(bloc.dataset.objet);
      if (!objet || !["pouvoir", "equipement"].includes(objet.type)) continue;
      const poignees = objet.type === "pouvoir" ? bloc.querySelectorAll(".hq-carte-pouvoir-tete") : bloc.querySelectorAll(":scope > .hq-etiquette, .hq-titre-objet");
      for (const poignee of poignees) {
        if (poignee.dataset.glisse) continue;
        poignee.dataset.glisse = "1";
        poignee.draggable = true;
        poignee.addEventListener("dragstart", evenement => {
          evenement.stopPropagation();
          evenement.dataTransfer?.setData("text/plain", JSON.stringify(objet.toDragData()));
        });
      }
    }
  }

  /** Ce champ est-il fermé à l'utilisateur ? Un champ d'objet l'est sur une fiche validée, un champ d'acteur selon droits.mjs. */
  _ferme(champ, surObjet = false) {
    if (game.user.isGM || !champ) return false;
    const validee = this.actor.system.validee === true;
    return surObjet ? champObjetReserve(champ, { validee }) : champReserve(champ, { type: this.actor.type, validee });
  }



  _objetDe(cible) {
    return this.actor.items.get(cible.closest("[data-objet]")?.dataset.objet) ?? null;
  }

  /**
   * Le portrait : il ouvre la fenêtre « Image et jeton » (l'image de la fiche et celle du jeton, à choisir, glisser, cadrer).
   * Maj + clic garde le simple choix d'un fichier pour l'image de la fiche. Sans le droit de parcourir les fichiers, le compte est prévenu.
   */
  static async #onPortrait(evenement) {
    if (!this.isEditable) return;
    if (!evenement?.shiftKey && image.peutServir(this, this.actor)) return image.ouvrir(this.actor);
    if (!depotImage.peutParcourir()) return;
    const Choix = foundry.applications.apps.FilePicker.implementation;
    await new Choix({ type: "image", ...(await depotImage.optionsDuChoix(this.actor.img)), callback: chemin => this.actor.update({ img: chemin }) }).browse();
  }

  static async #onJeton(evenement, cible) {
    if (!this.isEditable) return;
    if (cible.dataset.jeton === "audace") return this.actor.audace(cible.dataset.etat === "disponible" ? -1 : 1);
    await this.actor.basculerJeton(cible.dataset.etat, { blessure: evenement.shiftKey });
  }

  static async #onDebutDeTour() {
    // En scène d'action, c'est le relais qui ouvre le tour : le bouton n'existe que hors scène d'action.
    if (this.isEditable && !enSceneAction()) await this.actor.commencerSonTour();
  }

  static async #onBlessure(evenement, cible) {
    if (!this.isEditable) return;
    if (Number(cible.dataset.delta) < 0) await this.actor.soigner(1); else await this.actor.blesser(1);
  }

  static async #onFinDeScene() {
    if (!this.isEditable) return;
    const accord = await DialogV2.confirm({
      classes: CLASSES_FENETRE, window: { title: `Fin de Scène : ${this.actor.name}` }, position: { width: 420 },
      content: `<p>Toute l'Énergie de <strong>${echappe(this.actor.name)}</strong> revient, Blessures comprises${this.actor.estHeros ? ", et ses Motivations peuvent de nouveau être invoquées" : ""}.</p>`,
      yes: { label: "Oui" }, no: { label: "Non" }, rejectClose: false
    });
    if (accord) await this.actor.finDeScene();
  }

  static async #onEtatAjouter() {
    if (!this.isEditable) return;
    const options = liste => liste.map(([valeur, nom]) => `<option value="${echappe(valeur)}">${echappe(nom)}</option>`).join("");
    const reponse = await DialogV2.input({
      classes: CLASSES_FENETRE, window: { title: `Poser un État : ${this.actor.name}` }, position: { width: 400 }, rejectClose: false,
      content: `<div class="hq-jet hq-jet-simple"><div class="hq-jet-bloc"><span class="hq-label">État</span><select name="nom">${options(Object.values(ETATS).map(e => [e.nom, `${e.nom} · ${e.famille}`]))}</select></div>
        <div class="hq-jet-bloc"><span class="hq-label">Durée</span><select name="duree">${options(DUREES.map(d => [d, d]))}</select></div></div>`,
      ok: { label: "Poser l'État" }
    });
    if (!reponse?.nom) return;
    // Un État ne se cumule pas : subi de nouveau, sa durée repart. On note qui l'a posé : lui seul, ou le MJ, le retirera.
    await this.actor.poserEffet({ sorte: "etat", etat: reponse.nom, duree: reponse.duree || "Tour (1)" }, { source: game.user.isGM ? "le MJ" : "", poseur: game.user.id });
  }

  static async #onEtatRetirer(evenement, cible) {
    if (!this.isEditable) return;
    const i = Number(cible.dataset.i);
    if (!peutRevoquer(this.actor._source.system.etats[i], game.user)) return ui.notifications.warn("Cet État a été posé par quelqu'un d'autre : lui seul, ou le MJ, peut le retirer.");
    await this.actor.revoquer("etat", { i });
  }

  /** Une pastille : elle fixe la valeur, ou la baisse d'un cran si c'est déjà la sienne. */
  static async #onPastille(evenement, cible) {
    if (!this.isEditable) return;
    const champ = cible.closest("[data-champ]")?.dataset.champ;
    const objet = this._objetDe(cible);
    if (this._ferme(champ, Boolean(objet))) return;
    const document = objet ?? this.actor;
    const actuelle = Number(foundry.utils.getProperty(document._source, champ)) || 0;
    const n = Number(cible.dataset.n) || 0;
    const min = Number(cible.closest("[data-champ]")?.dataset.min) || 0;
    await document.update({ [champ]: Math.max(min, actuelle === n ? n - 1 : n) });
  }

  static async #onBascule(evenement, cible) {
    if (!this.isEditable) return;
    const champ = cible.dataset.champ;
    if (this._ferme(champ, Boolean(this._objetDe(cible)))) return;
    const document = this._objetDe(cible) ?? this.actor;
    await document.update({ [champ]: !foundry.utils.getProperty(document._source, champ) });
  }

  /** Poser un effet d'une Carte ou d'un objet, depuis la fiche. */
  static async #onEffet(evenement, cible) {
    const objet = this._objetDe(cible);
    if (objet && this.isEditable) await poser(objet, Number(cible.dataset.i));
  }

  /** Révoquer un effet que cette Carte ou cet objet maintient sur une fiche. */
  static async #onRevoquerLoin(evenement, cible) {
    if (!this.isEditable) return;
    await revoquer(cible.dataset.ref, cible.dataset.sorte, cible.dataset.id);
    // La fiche touchée n'est pas forcément celle-ci : on redessine pour que la liste suive.
    setTimeout(() => this.render(), 400);
  }

  /** Retirer une altération posée sur cette fiche. */
  static async #onAlterationRetirer(evenement, cible) {
    if (!this.isEditable) return;
    const i = Number(cible.dataset.i);
    if (!peutRevoquer(this.actor._source.system.alterations[i], game.user)) return ui.notifications.warn("Cette altération a été posée par quelqu'un d'autre : lui seul, ou le MJ, peut la révoquer.");
    await this.actor.revoquer("alteration", { i });
  }

  /** Le MJ valide la fiche d'un héros, ou la rouvre : validée, le joueur la joue et ne la construit plus. */
  static async #onValider() {
    if (!game.user.isGM || this.actor.type !== "heros") return;
    await this.actor.update({ "system.validee": !this.actor._source.system.validee });
  }

  static async #onObjetOuvrir(evenement, cible) {
    this._objetDe(cible)?.sheet.render({ force: true });
  }

  /** Le texte de la Carte ou de l'Équipement part dans le tchat. */
  static async #onObjetTchat(evenement, cible) {
    const objet = this._objetDe(cible);
    if (objet && this.actor.isOwner) await pouvoirs.montrer(objet);
  }

  /** Le mécanisme particulier d'une Carte : aura, immunité, chance, pouvoir reproduit. */
  static async #onMecanisme(evenement, cible) {
    const carte = this._objetDe(cible);
    if (carte && this.isEditable) await pouvoirs.declencher(carte);
  }

  /** Le MJ rend à sa victime un pouvoir volé. */
  static async #onRestituer(evenement, cible) {
    const carte = this._objetDe(cible);
    if (carte && game.user.isGM) await pouvoirs.restituer(carte);
  }

  /** Une Carte empruntée est rendue : elle quitte la fiche, même validée. */
  static async #onRendre(evenement, cible) {
    const carte = this._objetDe(cible);
    if (carte && this.isEditable) await pouvoirs.rendre(carte);
  }

  static async #onObjetSupprimer(evenement, cible) {
    const objet = this._objetDe(cible);
    if (!objet || !this.isEditable || this.actor.figee) return;
    const accord = await DialogV2.confirm({
      classes: CLASSES_FENETRE, window: { title: `Retirer : ${objet.name}` }, position: { width: 420 },
      content: `<p><strong>${echappe(objet.name)}</strong> sera retiré de la fiche de ${echappe(this.actor.name)}. Voulez-vous continuer ? La suppression est définitive, sans retour possible.</p>`,
      yes: { label: "Oui" }, no: { label: "Non" }, rejectClose: false
    });
    if (accord) await objet.delete();
  }

  static async #onObjetCreer(evenement, cible) {
    if (!this.isEditable || this.actor.figee) return;
    const type = cible.dataset.type;
    await this.actor.createEmbeddedDocuments("Item", [{ name: NOMS_NEUFS[type] ?? "Nouvel objet", type }], { renderSheet: true });
  }
}

/* ------------------------------------------------------------------ */
/*  Le héros                                                            */
/* ------------------------------------------------------------------ */

const ONGLETS_HEROS = [
  { id: "heros", label: "Héros" }, { id: "attributs", label: "Attributs" }, { id: "combat", label: "Combat" }, { id: "pouvoirs", label: "Pouvoirs" },
  { id: "equipement", label: "Équipement" }, { id: "histoire", label: "Histoire" }, { id: "experience", label: "Expérience" }
];

/** Le pentagone : centre, rayon, et où se posent les cinq Caractéristiques et les cinq branches. */
const PENTAGONE = { cx: 380, cy: 290, r: 158 };
const sommet = (i, rayon = PENTAGONE.r) => {
  const angle = (-90 + 72 * i) * Math.PI / 180;
  return [PENTAGONE.cx + rayon * Math.cos(angle), PENTAGONE.cy + rayon * Math.sin(angle)];
};
const POSES_BRANCHES = { puissance: "right:0;top:6px", instinct: "right:0;top:300px", analyse: "left:278px;top:488px", mental: "left:0;top:300px", finesse: "left:0;top:6px" };
const SENS_BADGES = ["haut", "bas", "droite", "gauche", "bas"];
/** « +1 », « −2 » : l'écart entre la valeur écrite et la valeur en jeu, quand une altération ou une Balafre la modifie. */
const ecart = n => (n ? `${n > 0 ? "+" : "−"}${Math.abs(n)}` : "");

export class FicheHeros extends FicheBase {

  static DEFAULT_OPTIONS = {
    classes: ["hq-heros"],
    actions: { jet: FicheHeros.#onJet, reaction: FicheHeros.#onReaction, pouvoir: FicheHeros.#onPouvoir, acheter: FicheHeros.#onAcheter, creation: FicheHeros.#onCreation, utiliser: FicheHeros.#onUtiliser }
  };

  static PARTS = FicheBase.parties("heros", ONGLETS_HEROS);

  static APERCU = "heros";

  static TABS = { fiche: { tabs: ONGLETS_HEROS, initial: "heros" } };

  /** @override */
  async _prepareContext(options) {
    const acteur = this.actor;
    const s = acteur.system;
    const cles = Object.keys(CARACTERISTIQUES);
    const points = liste => liste.map(p => p.map(n => n.toFixed(1)).join(",")).join(" ");

    // Le pentagone : un secteur par branche, et le tracé des cinq Caractéristiques.
    const noms = Object.keys(BRANCHES);
    const secteurs = noms.map((cle, i) => ({ couleur: BRANCHES[cle].couleur, points: points([[PENTAGONE.cx, PENTAGONE.cy], sommet(i), sommet((i + 1) % 5)]) }));
    const caracs = cles.map((cle, i) => {
      const [x, y] = sommet(i, PENTAGONE.r + 46);
      return { cle, nom: CARACTERISTIQUES[cle], valeur: acteur._source.system.caracteristiques[cle], ecart: ecart(s.caracteristiques[cle] - acteur._source.system.caracteristiques[cle]), x: Math.round(x), y: Math.round(y), sens: SENS_BADGES[i], rayon: sommet(i).map(n => n.toFixed(1)) };
    });
    const branches = noms.map(cle => {
      const b = BRANCHES[cle];
      return {
        cle, nom: b.nom, couleur: b.couleur, encre: b.encre, pastel: pastel(b.couleur), pose: POSES_BRANCHES[cle],
        competences: b.competences.map(c => ({ cle: c, nom: COMPETENCES[c], valeur: acteur._source.system.competences[c], pastilles: pastilles(acteur._source.system.competences[c]), ecart: ecart(s.competences[c] - acteur._source.system.competences[c]) }))
      };
    });

    const origine = acteur.items.find(i => i.type === "origine") ?? null;
    const trouble = acteur.items.find(i => i.type === "trouble") ?? null;
    const equipements = acteur.items.filter(i => i.type === "equipement").map(i => {
      const c = CATEGORIES_EQUIPEMENT[i.system.categorie] ?? CATEGORIES_EQUIPEMENT.gadget;
      return {
        id: i.id, nom: i.name, categorie: c.nom, couleur: c.couleur, pastel: pastel(c.couleur), niveau: i.system.niveau, porte: i.system.porte, effet: i.system.effet,
        passif: i.system.passif, base: i.system.base, actions: i.system.actions, ...contexteEffets(i),
        consommable: i.system.consommable, usages: Array.from({ length: i.system.usagesMax }, (x, n) => ({ n: n + 1, plein: n < i.system.usages }))
      };
    });
    const r = s.reactions;
    return {
      ...this._contexteCommun(),
      audace: Array.from({ length: s.audace.max }, (x, i) => ({ etat: i < s.audace.value ? "disponible" : "depense" })),
      motivations: Object.entries(MOTIVATIONS).map(([cle, m]) => ({ cle, nom: m.nom, ...s.motivations[cle] })).sort((a, b) => b.score - a.score),
      origine: origine ? { id: origine.id, nom: origine.name, avantage: origine.system.avantage, description: origine.system.description } : null,
      trouble: trouble ? { id: trouble.id, nom: trouble.name, malus: trouble.system.malus, declencheur: trouble.system.declencheur, domaine: trouble.system.domaine } : null,
      pentagone: { contour: points([0, 1, 2, 3, 4].map(i => sommet(i))), secteurs, trace: points(cles.map((cle, i) => sommet(i, PENTAGONE.r * Math.min(5, s.caracteristiques[cle]) / 5))), cx: PENTAGONE.cx, cy: PENTAGONE.cy },
      caracs, branches, equipements, portes: equipements.filter(e => e.porte).length,
      balafres: acteur.items.filter(i => i.type === "balafre").map(i => ({ id: i.id, nom: i.name, caracteristique: CARACTERISTIQUES[i.system.caracteristique] ?? "", description: i.system.description })),
      reactions: [
        { cle: "esquive", nom: "Esquive", detail: "Athlétisme + Coordination", valeur: `${r.esquive}D6`, jet: true },
        { cle: "parade", nom: "Parade", detail: "Bagarre + Constitution ou Coordination", valeur: `${r.parade}D6`, jet: true },
        { cle: "encaisser", nom: "Encaisser", detail: `Sans jet · Phys. ${r.encaissement.protection} · Éner. ${r.encaissement.dissipation} · Psy. ${r.encaissement.resolution}`, valeur: r.encaissement.protection, jet: false },
        { cle: "reception", nom: "Réception", detail: "Après une Chute", valeur: `${r.reception}D6`, jet: true }
      ],
      places: Math.max(0, 3 - acteur.items.filter(i => i.type === "pouvoir").reduce((t, i) => t + (i.system.double ? 2 : 1), 0))
    };
  }

  /**
   * Ce qu'on glisse sur la fiche : une seule Origine et un seul Trouble (le nouveau remplace l'ancien),
   * trois Cartes au plus et jamais deux du même Type, et une Restriction ou une Contrepartie qui se pose sur une Carte.
   * @override
   */
  async _onDropItem(evenement, objet) {
    if (!this.isEditable || !objet) return null;
    if (objet.parent === this.actor) return super._onDropItem(evenement, objet);
    if (this.actor.figee) return ui.notifications.warn(`La fiche de ${this.actor.name} est validée : c'est le MJ qui y ajoute une Carte ou un objet.`);
    const cartes = this.actor.items.filter(i => i.type === "pouvoir");
    if (objet.type === "restriction" || objet.type === "contrepartie") {
      const carte = this.actor.items.get(evenement.target?.closest?.("[data-objet]")?.dataset.objet);
      const cible = carte?.type === "pouvoir" ? carte : cartes[0];
      if (!cible) return ui.notifications.warn("Il faut d'abord une Carte de Pouvoir : la Restriction et la Contrepartie se posent sur une Carte.");
      await cible.update({ [`system.${objet.type}`]: { nom: objet.name, texte: objet.system.description } });
      return cible;
    }
    if (objet.type === "pouvoir") {
      const places = cartes.reduce((t, i) => t + (i.system.double ? 2 : 1), 0) + (objet.system.double ? 2 : 1);
      if (places > 3) return ui.notifications.warn("Trois Cartes de Pouvoir au plus. Un pouvoir double compte pour deux.");
      if (cartes.some(i => i.system.type === objet.system.type)) return ui.notifications.warn(`${this.actor.name} a déjà une Carte de ce Type : jamais deux du même Type.`);
    }
    if (["module", "action"].includes(objet.type)) return ui.notifications.warn("Cet objet ne va pas sur une fiche de héros.");
    const cree = await super._onDropItem(evenement, objet);
    if (cree && (objet.type === "origine" || objet.type === "trouble")) {
      const anciens = this.actor.items.filter(i => i.type === objet.type && i.id !== (cree.id ?? cree[0]?.id)).map(i => i.id);
      if (anciens.length) await this.actor.deleteEmbeddedDocuments("Item", anciens);
    }
    return cree;
  }

  /** Dépenser des XP : la fenêtre des achats, puis l'achat appliqué sur la fiche. Voir achats.mjs. */
  static async #onAcheter() {
    if (this.isEditable) await acheter(this.actor);
  }

  /** La création guidée : les dix étapes du livre, avec le décompte des points. */
  static async #onCreation() {
    await creation.ouvrir(this.actor);
  }

  /** Utiliser un Équipement : le jet part avec la Compétence et la Caractéristique de sa ligne Base. */
  static async #onUtiliser(evenement, cible) {
    const objet = this._objetDe(cible);
    if (objet && this.isEditable) await demanderJet(this.actor, { equipement: objet });
  }

  static async #onJet(evenement, cible) {
    if (this.isEditable) await demanderJet(this.actor, { competence: cible.dataset.competence });
  }

  static async #onReaction(evenement, cible) {
    if (!this.isEditable) return;
    if (cible.dataset.reaction !== "encaisser") return demanderJet(this.actor, { reaction: cible.dataset.reaction });
    await encaisser(this.actor);
  }

  static async #onPouvoir(evenement, cible) {
    const carte = this._objetDe(cible);
    if (carte && this.isEditable) await demanderJet(this.actor, { pouvoir: carte });
  }
}

/* ------------------------------------------------------------------ */
/*  L'adversaire                                                        */
/* ------------------------------------------------------------------ */

const ONGLETS_ADVERSAIRE = [{ id: "combat", label: "Combat" }, { id: "pouvoirs", label: "Pouvoirs" }, { id: "notes", label: "Notes du MJ" }];

export class FicheAdversaire extends FicheBase {

  static DEFAULT_OPTIONS = {
    classes: ["hq-adversaire"],
    position: { width: 700, height: 780 },
    actions: { reserve: FicheAdversaire.#onReserve, rang: FicheAdversaire.#onRang, action: FicheAdversaire.#onAction }
  };

  static PARTS = FicheBase.parties("adversaire", ONGLETS_ADVERSAIRE);

  /** D'un adversaire, un joueur ne voit que le portrait : son nom, son image, qui il est. Ses chiffres et les notes sont au MJ. */
  static APERCU = "notes";

  /** L'onglet des notes ne porte son nom que chez le MJ. @override */
  _prepareTabs(groupe) {
    const tabs = super._prepareTabs(groupe);
    if (!game.user.isGM && tabs.notes) tabs.notes.label = "Portrait";
    return tabs;
  }

  static TABS = { fiche: { tabs: ONGLETS_ADVERSAIRE, initial: "combat" } };

  /** @override */
  async _prepareContext(options) {
    const s = this.actor.system;
    const rang = RANGS[s.rang] ?? RANGS.sbire;
    return {
      ...this._contexteCommun(),
      rang: { cle: s.rang, ...rang },
      rangs: Object.entries(RANGS).map(([cle, r]) => ({ cle, nom: r.nom, choisi: cle === s.rang })),
      sbire: s.rang === "sbire",
      actions: Array.from({ length: s.actions.max }, (x, i) => ({ etat: i < s.actions.value ? "disponible" : "depense" })),
      equipements: this.actor.items.filter(i => i.type === "equipement").map(i => ({ id: i.id, nom: i.name, niveau: i.system.niveau, effet: i.system.effet })),
      speciales: this.actor.items.filter(i => i.type === "action").map(i => ({ id: i.id, nom: i.name, moment: i.system.moment, description: i.system.description }))
    };
  }

  static async #onReserve() {
    if (this.isEditable) await demanderJetAdversaire(this.actor);
  }

  /** Changer de rang remet les valeurs de la fiche type. */
  static async #onRang(evenement, cible) {
    if (!this.isEditable) return;
    await this.actor.update(DonneesAdversaire.valeursDuRang(cible.dataset.rang));
  }

  static async #onAction(evenement, cible) {
    if (!this.isEditable) return;
    const a = this.actor.system.actions;
    await this.actor.update({ "system.actions.value": Math.max(0, Math.min(a.max, a.value + (cible.dataset.etat === "disponible" ? -1 : 1))) });
  }
}

/* ------------------------------------------------------------------ */
/*  Le Quartier Général                                                 */
/* ------------------------------------------------------------------ */

const ONGLETS_QG = [{ id: "modules", label: "Modules" }, { id: "reserve", label: "Réserve commune" }];

export class FicheQG extends FicheBase {

  static DEFAULT_OPTIONS = { classes: ["hq-qg"], position: { width: 700, height: 760 }, actions: { module: FicheQG.#onModule } };

  static PARTS = FicheBase.parties("qg", ONGLETS_QG);

  static TABS = { fiche: { tabs: ONGLETS_QG, initial: "modules" } };

  /** @override */
  async _prepareContext(options) {
    const acteur = this.actor;
    return {
      acteur, s: acteur.system, source: acteur._source.system, modifiable: this.isEditable, mj: game.user.isGM, images: IMAGES,
      tabs: this._prepareTabs("fiche"),
      modules: acteur.items.filter(i => i.type === "module").map(i => ({ id: i.id, nom: i.name, effet: i.system.effet, description: i.system.description })),
      // Qui a versé quoi : le journal de la réserve, le plus récent en haut.
      versements: String(acteur.system.journal ?? "").split("\n").filter(Boolean).reverse(),
      assez: acteur.system.reserve >= 10
    };
  }

  /** Seuls les Modules vont au Quartier Général. @override */
  async _onDropItem(evenement, objet) {
    if (objet?.type !== "module") return ui.notifications.warn("Seuls les Modules vont au Quartier Général.");
    return super._onDropItem(evenement, objet);
  }

  /** Un Module coûte 10 XP de la réserve commune. */
  static async #onModule() {
    if (!this.isEditable) return;
    const reserve = this.actor._source.system.reserve;
    if (reserve < 10) return ui.notifications.warn(`La réserve commune n'a que ${reserve} XP : un Module en coûte 10.`);
    await this.actor.update({ "system.reserve": reserve - 10 }, { [ID]: { achat: true } });
    await this.actor.createEmbeddedDocuments("Item", [{ name: "Nouveau Module", type: "module" }], { renderSheet: true });
  }
}
