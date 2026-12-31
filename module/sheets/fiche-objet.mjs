import { ID, TYPES_POUVOIR, CATEGORIES_EQUIPEMENT, COMPETENCES, CARACTERISTIQUES, BRANCHES, ETATS, DUREES, DUREE_NIVEAU, ciblesAlteration, pastel, MECANISMES, mecanismeDe } from "../config.mjs";

const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ItemSheetV2 } = foundry.applications.sheets;
const gabarit = nom => `systems/${ID}/templates/objet/${nom}.hbs`;
const choix = (table, choisi, nom = v => v.nom ?? v) => Object.entries(table).map(([cle, v]) => ({ cle, nom: nom(v), choisi: cle === choisi }));

/** Le socle des fiches d'objet : même dessin que les fiches d'acteur, en plus petit. */
class FicheObjet extends HandlebarsApplicationMixin(ItemSheetV2) {

  static DEFAULT_OPTIONS = {
    classes: ["hq-fiche", "hq-objet", "themed", "theme-light"],
    tag: "form",
    position: { width: 560, height: 640 },
    window: { resizable: true },
    form: { submitOnChange: true },
    actions: { pastille: FicheObjet.#onPastille, type: FicheObjet.#onType, image: FicheObjet.#onImage, effetAjouter: FicheObjet.#onEffetAjouter, effetRetirer: FicheObjet.#onEffetRetirer }
  };

  get title() {
    return `${game.i18n.localize(`TYPES.Item.${this.item.type}`)} · ${this.item.name}`;
  }

  /** Sur la fiche d'un héros validé par le MJ, un joueur lit ses Cartes et ses objets sans les modifier. @override */
  get isEditable() {
    return super.isEditable && !this.item.surFicheFigee;
  }

  _contexteCommun() {
    const objet = this.item;
    return { objet, s: objet.system, source: objet._source.system, modifiable: this.isEditable, sorte: game.i18n.localize(`TYPES.Item.${objet.type}`), patron: Boolean(objet.getFlag(ID, "patron")) && Boolean(objet.pack) && objet.name.startsWith("Patron") };
  }

  /** Les effets de l'objet, prêts pour l'éditeur : chaque ligne avec ses listes de choix. */
  _contexteEffets() {
    const durees = [DUREE_NIVEAU, ...DUREES];
    return (this.item._source.system.effets ?? []).map((e, i) => ({
      ...e, i, estEtat: e.sorte === "etat", estAlteration: e.sorte === "alteration", estSoin: e.sorte === "soin",
      etats: Object.values(ETATS).map(x => ({ nom: x.nom, choisi: x.nom === e.etat })),
      cibles: ciblesAlteration().map(g => ({ groupe: g.groupe, choix: g.choix.map(([cle, nom]) => ({ cle, nom, choisi: cle === e.cible })) })),
      durees: (durees.includes(e.duree) ? durees : [e.duree, ...durees]).map(nom => ({ nom, choisi: nom === e.duree })),
      niveaux: [1, 2, 3, 4, 5].map(n => ({ n, choisi: n === e.niveau }))
    }));
  }

  /** L'éditeur d'effets : chaque champ modifié réécrit la liste entière, car une liste ne se modifie pas case par case. @override */
  async _onRender(contexte, options) {
    await super._onRender(contexte, options);
    const zone = this.element.querySelector(".hq-effets");
    if (!zone || zone.dataset.ecoute) return;
    zone.dataset.ecoute = "1";
    zone.addEventListener("change", async evenement => {
      if (!evenement.target.closest("[data-champ]") || !this.isEditable) return;
      evenement.stopPropagation();
      const effets = foundry.utils.deepClone(this.item._source.system.effets ?? []);
      for (const ligne of zone.querySelectorAll("[data-effet]")) {
        const effet = effets[Number(ligne.dataset.effet)];
        if (!effet) continue;
        for (const champ of ligne.querySelectorAll("[data-champ]")) {
          const cle = champ.dataset.champ;
          if (champ.type === "checkbox") effet[cle] = champ.checked;
          else if (cle === "valeur" || cle === "niveau") effet[cle] = Math.trunc(Number(champ.value)) || (cle === "niveau" ? 1 : 0);
          else effet[cle] = champ.value;
        }
        // Un État ne se pose pas en passif.
        if (effet.sorte !== "alteration") effet.passif = false;
        // Un soin guérit au moins 1 Blessure.
        if (effet.sorte === "soin") effet.valeur = Math.max(1, effet.valeur);
      }
      await this.item.update({ "system.effets": effets });
    });
  }

  static async #onEffetAjouter() {
    if (!this.isEditable) return;
    const effets = foundry.utils.deepClone(this.item._source.system.effets ?? []);
    effets.push({ nom: "", sorte: "etat", etat: "Aveuglé", cible: "des", valeur: 1, parNiveau: false, quand: "", duree: "Tour (1)", passif: false, niveau: 1 });
    await this.item.update({ "system.effets": effets });
  }

  static async #onEffetRetirer(evenement, cible) {
    if (!this.isEditable) return;
    const effets = (this.item._source.system.effets ?? []).filter((e, i) => i !== Number(cible.dataset.i));
    await this.item.update({ "system.effets": effets });
  }

  static async #onPastille(evenement, cible) {
    if (!this.isEditable) return;
    const zone = cible.closest("[data-champ]");
    const actuelle = Number(foundry.utils.getProperty(this.item._source, zone.dataset.champ)) || 0;
    const n = Number(cible.dataset.n) || 0;
    await this.item.update({ [zone.dataset.champ]: Math.max(Number(zone.dataset.min) || 0, actuelle === n ? n - 1 : n) });
  }

  static async #onType(evenement, cible) {
    if (this.isEditable) { const v = cible.dataset.valeur; await this.item.update({ [cible.dataset.champ]: /^\d+$/.test(v) ? Number(v) : v }); }
  }

  static async #onImage() {
    if (!this.isEditable) return;
    const Choix = foundry.applications.apps.FilePicker.implementation;
    await new Choix({ type: "image", current: this.item.img, callback: chemin => this.item.update({ img: chemin }) }).browse();
  }
}

const ONGLETS_POUVOIR = [{ id: "carte", label: "Carte" }, { id: "niveaux", label: "Niveaux" }, { id: "effets", label: "Effets" }, { id: "coup", label: "Coup spécial" }, { id: "restriction", label: "Restriction" }];

export class FichePouvoir extends FicheObjet {
  static DEFAULT_OPTIONS = { classes: ["hq-pouvoir"], position: { width: 600, height: 720 } };

  static PARTS = {
    entete: { template: gabarit("pouvoir-entete") },
    onglets: { template: `systems/${ID}/templates/onglets.hbs` },
    ...Object.fromEntries(ONGLETS_POUVOIR.map(o => [o.id, { template: gabarit(`pouvoir-${o.id}`), scrollable: [""] }]))
  };

  static TABS = { fiche: { tabs: ONGLETS_POUVOIR, initial: "carte" } };

  async _prepareContext(options) {
    const s = this.item.system;
    const type = TYPES_POUVOIR[s.type] ?? TYPES_POUVOIR.attaque;
    return {
      ...this._contexteCommun(), tabs: this._prepareTabs("fiche"),
      couleur: type.couleur, pastel: pastel(type.couleur), effets: this._contexteEffets(),
      types: Object.entries(TYPES_POUVOIR).map(([cle, t]) => ({ cle, nom: t.nom, couleur: t.couleur, encre: t.encre, choisi: cle === s.type })),
      competences: [{ cle: "", nom: "Au choix à chaque jet", choisi: !s.competence }, ...Object.values(BRANCHES).flatMap(b => b.competences.map(c => ({ cle: c, nom: COMPETENCES[c], choisi: c === s.competence })))],
      pastilles: Array.from({ length: 5 }, (x, i) => ({ n: i + 1, plein: i < s.niveau })),
      mecanismes: [{ cle: "", nom: "Aucun : la Carte se joue par son test et son texte", choisi: !mecanismeDe(this.item) }, ...Object.entries(MECANISMES).map(([cle, m]) => ({ cle, nom: m.nom, choisi: cle === mecanismeDe(this.item) }))],
      niveaux: [1, 2, 3, 4, 5].map(n => ({ n, champ: `system.niveaux.n${n}`, texte: s.niveaux[`n${n}`], atteint: n <= s.niveau,
        aide: ["À peine plus qu'un humain normal.", "Ce qui devient possible en plus.", "Le Coup spécial devient accessible.", "L'exploit spectaculaire.", "Hors norme : l'exploit maximal."][n - 1] }))
    };
  }
}

/** Les fiches à une seule page. */
function fichePage(type, largeur, hauteur, contexte = () => ({})) {
  return class extends FicheObjet {
    static DEFAULT_OPTIONS = { classes: [`hq-${type}`], position: { width: largeur, height: hauteur } };
    static PARTS = { page: { template: gabarit(type), scrollable: [""] } };
    async _prepareContext(options) {
      return { ...this._contexteCommun(), ...contexte(this.item), effets: this.item.type === "equipement" ? this._contexteEffets() : [] };
    }
  };
}

export const FicheEquipement = fichePage("equipement", 560, 760, objet => {
  const c = CATEGORIES_EQUIPEMENT[objet.system.categorie] ?? CATEGORIES_EQUIPEMENT.gadget;
  return {
    couleur: c.couleur, pastel: pastel(c.couleur), categories: choix(CATEGORIES_EQUIPEMENT, objet.system.categorie),
    pastilles: Array.from({ length: 5 }, (x, i) => ({ n: i + 1, plein: i < objet.system.niveau })),
    usages: Array.from({ length: objet.system.usagesMax }, (x, i) => ({ n: i + 1, plein: i < objet.system.usages })),
    niveaux: [1, 2, 3, 4, 5].map(n => ({ n, champ: `system.niveaux.n${n}`, texte: objet._source.system.niveaux[`n${n}`], atteint: n <= objet.system.niveau }))
  };
});
export const FicheOrigine = fichePage("origine", 500, 480, () => ({ couleur: "#3DB54A", pastel: pastel("#3DB54A") }));
export const FicheTrouble = fichePage("trouble", 500, 520, objet => ({
  couleur: "#FF9F1C", pastel: pastel("#FF9F1C"), malus: [1, 2, 3].map(n => ({ n, choisi: n === objet.system.malus }))
}));

const fixe = (couleur, plus = () => ({})) => objet => ({ couleur, pastel: pastel(couleur), ...plus(objet) });
export const FicheRestriction = fichePage("regle", 500, 440, fixe("#111111", () => ({ invite: "Ce que la Restriction impose, à chaque utilisation de la Carte." })));
export const FicheContrepartie = fichePage("regle", 500, 440, fixe("#6B6B6B", () => ({ invite: "Ce que la Contrepartie apporte, sans coût en Énergie." })));
export const FicheModule = fichePage("module", 500, 500, fixe("#3DB54A"));
export const FicheAction = fichePage("action", 500, 480, fixe("#E4202D"));
export const FicheBalafre = fichePage("balafre", 500, 480, fixe("#781038", objet => ({
  caracteristiques: [{ cle: "", nom: "À choisir par le MJ", choisi: !objet.system.caracteristique }, ...choix(CARACTERISTIQUES, objet.system.caracteristique, v => v)]
})));
