import { TYPES_POUVOIR, CATEGORIES_EQUIPEMENT, COMPETENCES, CARACTERISTIQUES } from "../config.mjs";

const f = foundry.data.fields;
const entier = (initial = 0, options = {}) => new f.NumberField({ required: true, nullable: false, integer: true, initial, min: 0, ...options });
const texte = (initial = "") => new f.StringField({ required: true, blank: true, initial });
const oui = (initial = false) => new f.BooleanField({ required: true, initial });
const nomme = () => new f.SchemaField({ nom: texte(), texte: texte() });
/**
 * Les effets qu'une Carte ou un objet peut poser sur une fiche : un État, ou l'altération d'une capacité.
 * `passif` : il agit seul sur son porteur. `niveau` : le niveau à partir duquel il existe. `parNiveau` : sa valeur est multipliée par le niveau.
 */
const effets = () => new f.ArrayField(new f.SchemaField({
  nom: texte(), sorte: new f.StringField({ required: true, blank: false, initial: "etat", choices: ["etat", "alteration", "soin"] }),
  etat: texte("Aveuglé"), cible: texte("des"), valeur: new f.NumberField({ required: true, nullable: false, integer: true, initial: 1 }), parNiveau: oui(),
  quand: texte(), duree: texte("Tour (1)"), passif: oui(), niveau: entier(1, { min: 1, max: 5 })
}));

/** Une Carte de Pouvoir. */
export class DonneesPouvoir extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      type: new f.StringField({ required: true, blank: false, initial: "attaque", choices: Object.keys(TYPES_POUVOIR) }),
      // Un pouvoir double compte pour deux Cartes et coûte le double.
      double: oui(),
      niveau: entier(1, { min: 1, max: 5 }),
      // La Compétence du geste habituel : celle que la fenêtre de jet propose d'abord.
      competence: new f.StringField({ required: true, blank: true, initial: "", choices: ["", ...Object.keys(COMPETENCES)] }),
      manifestation: texte(),
      description: texte(),
      niveaux: new f.SchemaField({ n1: texte(), n2: texte(), n3: texte(), n4: texte(), n5: texte() }),
      portee: texte("Contact"),
      cibles: texte("Une cible"),
      duree: texte("Instantanée"),
      // La famille de dégâts quand le pouvoir en inflige : Physiques, Énergétiques, Psychiques, au choix…
      degats: texte(),
      skin: oui(),
      effets: effets(),
      coupSpecial: new f.SchemaField({ nom: texte(), texte: texte(), utilise: oui() }),
      restriction: nomme(),
      contrepartie: nomme()
    };
  }

  prepareDerivedData() {
    this.bonus = this.niveau;
    this.permet = this.niveaux[`n${this.niveau}`] ?? "";
    // Le Coup spécial s'ouvre au niveau 3.
    this.coupOuvert = this.niveau >= 3;
  }
}

/** Un Équipement, de niveau 1 à 5. Un consommable a autant d'usages que son niveau. */
export class DonneesEquipement extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      categorie: new f.StringField({ required: true, blank: false, initial: "gadget", choices: Object.keys(CATEGORIES_EQUIPEMENT) }),
      niveau: entier(1, { min: 1, max: 5 }),
      porte: oui(true),
      usages: entier(0),
      // Le Passif agit dès que l'objet est porté, sans action ni Énergie.
      passif: texte(),
      // Chaque niveau débloque une action nouvelle ; les niveaux se cumulent.
      niveaux: new f.SchemaField({ n1: texte(), n2: texte(), n3: texte(), n4: texte(), n5: texte() }),
      // La ligne Base : portée · Compétence + Caractéristique · utilisations.
      base: texte(),
      effets: effets(),
      effet: texte(),
      description: texte()
    };
  }

  prepareDerivedData() {
    this.consommable = this.categorie === "consommable";
    this.usagesMax = this.consommable ? this.niveau : 0;
    if (this.consommable) this.usages = Math.min(this.usages, this.usagesMax);
    this.actions = [1, 2, 3, 4, 5].filter(n => n <= this.niveau && this.niveaux[`n${n}`]).map(n => ({ n, texte: this.niveaux[`n${n}`] }));
  }
}

/** Une Origine : d'où vient le héros, et ce que cela lui ouvre. */
export class DonneesOrigine extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return { avantage: texte(), description: texte() };
  }
}

/** Un Trouble : un malus de −1 à −3D6 aux tests de son Domaine, tant que le Déclencheur est présent. */
export class DonneesTrouble extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return { malus: entier(1, { min: 1, max: 3 }), declencheur: texte(), domaine: texte(), description: texte() };
  }
}

/** Une Restriction ou une Contrepartie : à glisser sur une Carte de Pouvoir, une seule paire par héros. */
export class DonneesRegle extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return { description: texte() };
  }
}

/** Un Module du Quartier Général : 10 XP de la réserve commune. */
export class DonneesModule extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return { effet: texte(), description: texte() };
  }
}

/** Une Action spéciale d'adversaire : le MJ la déclenche, sans Action ni Énergie. */
export class DonneesAction extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return { moment: texte(), description: texte() };
  }
}

/** Une Balafre : elle retire 1 niveau à une Caractéristique, jusqu'à ce qu'elle soit soignée entre deux scénarios. */
export class DonneesBalafre extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return { caracteristique: new f.StringField({ required: true, blank: true, initial: "", choices: ["", ...Object.keys(CARACTERISTIQUES)] }), description: texte() };
  }
}
