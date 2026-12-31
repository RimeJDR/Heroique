import { CARACTERISTIQUES, COMPETENCES, RANGS, RESISTANCES } from "../config.mjs";

const f = foundry.data.fields;
const entier = (initial = 0, options = {}) => new f.NumberField({ required: true, nullable: false, integer: true, initial, min: 0, ...options });
const texte = (initial = "") => new f.StringField({ required: true, blank: true, initial });
const oui = (initial = false) => new f.BooleanField({ required: true, initial });

/** Les jetons d'Énergie : un total, dont une part Utilisée et une part en Blessures. Le reste est Disponible. */
const energie = max => new f.SchemaField({ max: entier(max), utilisee: entier(0), blessures: entier(0) });
const resistances = () => new f.SchemaField(Object.fromEntries(Object.keys(RESISTANCES).map(cle => [cle, entier(0)])));
// D'où vient un effet posé sur la fiche : son nom de source, l'objet qui le maintient et le joueur qui l'a posé. C'est ce qui permet de le révoquer.
const origine = () => ({ id: texte(), source: texte(), objet: texte(), poseur: texte() });
// `finit` : l'État s'arrête à la fin du tour actif en cours.
const etats = () => new f.ArrayField(new f.SchemaField({ nom: texte(), duree: texte("Tour (1)"), finit: oui(), ...origine() }));
// Une altération : une capacité de la fiche modifiée d'une valeur, ou des dés en plus ou en moins. `quand` : la situation où elle joue.
const alterations = () => new f.ArrayField(new f.SchemaField({
  nom: texte(), cible: texte("des"), valeur: new f.NumberField({ required: true, nullable: false, integer: true, initial: 1 }),
  quand: texte(), duree: texte("Scène"), finit: oui(), ...origine()
}));

/** Les altérations en vigueur : celles posées sur la fiche, puis les passifs des Cartes et des Équipements portés. */
function alterationsEnVigueur(systeme) {
  const liste = systeme.alterations.map((a, i) => ({ ...a, i, passif: false }));
  for (const objet of systeme.parent?.items ?? []) {
    if (!["pouvoir", "equipement"].includes(objet.type)) continue;
    if (objet.type === "equipement" && !objet.system.porte) continue;
    for (const e of objet.system.effets ?? []) {
      if (!e.passif || e.sorte !== "alteration" || e.niveau > objet.system.niveau || e.cible.endsWith(".*")) continue;
      liste.push({ id: "", nom: e.nom, cible: e.cible, valeur: e.parNiveau ? e.valeur * objet.system.niveau : e.valeur, quand: e.quand, duree: "", finit: false, source: objet.name, objet: objet.uuid ?? "", poseur: "", i: -1, passif: true });
    }
  }
  return liste;
}

/**
 * Applique les altérations aux valeurs de la fiche. Les dés et les altérations liées à une situation ne s'appliquent pas d'office :
 * elles sont proposées au moment du jet ou de la Blessure. Un passif ne fait jamais descendre une Caractéristique sous 1 ;
 * un effet posé le peut : à 0, le héros est hors de combat (« Point sacrifié »).
 */
function appliquerAlterations(systeme) {
  systeme.enVigueur = alterationsEnVigueur(systeme);
  for (const a of systeme.enVigueur) {
    a.applique = false;
    if (a.quand || a.cible.startsWith("des")) continue;
    const [groupe, cle] = a.cible.split(".");
    const table = systeme[groupe];
    if (!table || typeof table[cle] !== "number") continue;
    const plancher = groupe === "caracteristiques" && a.passif ? Math.min(1, table[cle]) : 0;
    table[cle] = Math.max(plancher, table[cle] + a.valeur);
    a.applique = true;
  }
}

/** Range les jetons : jamais plus de Blessures ni d'Utilisée que de jetons, et le reste est Disponible. */
function rangerEnergie(e) {
  e.blessures = Math.min(e.blessures, e.max);
  e.utilisee = Math.min(e.utilisee, e.max - e.blessures);
  e.value = e.max - e.blessures - e.utilisee;
  e.horsDeCombat = e.max > 0 && e.blessures >= e.max;
}

/** Un héros. */
export class DonneesHeros extends foundry.abstract.TypeDataModel {

  static defineSchema() {
    const motivation = score => new f.SchemaField({ texte: texte(), score: entier(score, { max: 3 }), invoquee: oui() });
    return {
      identite: texte(),
      concept: texte(),
      accroche: texte(),
      regard: texte(),
      caracteristiques: new f.SchemaField(Object.fromEntries(Object.keys(CARACTERISTIQUES).map(cle => [cle, entier(1, { max: 6 })]))),
      competences: new f.SchemaField(Object.fromEntries(Object.keys(COMPETENCES).map(cle => [cle, entier(0, { max: 5 })]))),
      energie: energie(5),
      audace: new f.SchemaField({ max: entier(2), value: entier(2) }),
      // L'Énergie dépensée pendant le tour actif, options comprises : elle ne dépasse pas l'Audace maximale.
      depense: entier(0),
      motivations: new f.SchemaField({ personnelle: motivation(3), groupe: motivation(2), societale: motivation(1) }),
      resistances: resistances(),
      etats: etats(),
      alterations: alterations(),
      apparence: texte(),
      histoire: texte(),
      notes: texte(),
      // Ce que le MJ seul lit et écrit sur un héros.
      notesMJ: texte(),
      // Validée par le MJ : le joueur joue sa fiche, ses attributs ne changent plus qu'en dépensant des XP.
      validee: oui(),
      xp: new f.SchemaField({ disponible: entier(0), total: entier(0), journal: texte() })
    };
  }

  prepareDerivedData() {
    appliquerAlterations(this);
    rangerEnergie(this.energie);
    this.audace.value = Math.min(this.audace.value, this.audace.max);
    this.plafond = this.audace.max;
    // Une Balafre retire 1 niveau à une Caractéristique, tant qu'elle n'est pas soignée.
    this.balafres = {};
    for (const objet of this.parent?.items ?? []) {
      if (objet.type !== "balafre" || !(objet.system.caracteristique in this.caracteristiques)) continue;
      const cle = objet.system.caracteristique;
      this.balafres[cle] = (this.balafres[cle] ?? 0) + 1;
      this.caracteristiques[cle] = Math.max(0, this.caracteristiques[cle] - 1);
    }
    // Une Caractéristique à 0 : le héros ne tient plus debout (et s'il s'agit d'une Balafre, il quitte le scénario).
    this.aZero = Object.keys(this.caracteristiques).filter(cle => this.caracteristiques[cle] <= 0);
    if (this.aZero.length) this.energie.horsDeCombat = true;
    const c = this.caracteristiques;
    const k = this.competences;
    const moitie = n => Math.ceil(n / 2);
    this.reactions = {
      esquive: k.athletisme + c.coordination,
      parade: k.bagarre + Math.max(c.constitution, c.coordination),
      reception: k.athletisme + c.coordination,
      encaissement: { protection: moitie(c.constitution), dissipation: moitie(c.coordination), resolution: moitie(c.presence) }
    };
  }
}

/** Un adversaire : une fiche type (Sbire, Sous-chef, Lieutenant, Super-vilain) que le MJ adapte. */
export class DonneesAdversaire extends foundry.abstract.TypeDataModel {

  static defineSchema() {
    return {
      rang: new f.StringField({ required: true, blank: false, initial: "sbire", choices: Object.keys(RANGS) }),
      // Pour une bande de Sbires, l'Énergie est leur nombre : chacun vaut 1 Énergie.
      energie: energie(1),
      reserve: entier(3, { min: 1 }),
      depenseMax: entier(1, { min: 1 }),
      pointsPouvoir: entier(1),
      actions: new f.SchemaField({ max: entier(0), value: entier(0) }),
      fort: texte(),
      faible: texte(),
      resistances: resistances(),
      etats: etats(),
      alterations: alterations(),
      description: texte(),
      notes: texte()
    };
  }

  prepareDerivedData() {
    appliquerAlterations(this);
    rangerEnergie(this.energie);
    this.actions.value = Math.min(this.actions.value, this.actions.max);
    this.estBande = this.rang === "sbire" && this.energie.max > 1;
    // Bande de Sbires : +1D6 par Sbire supplémentaire encore debout, au plus +3D6.
    this.bonusBande = this.estBande ? Math.min(3, Math.max(0, this.energie.max - this.energie.blessures - 1)) : 0;
    // Les dés en plus ou en moins posés sur lui, hors situation particulière, entrent dans sa réserve.
    this.bonusAlterations = this.enVigueur.filter(a => a.cible === "des" && !a.quand).reduce((t, a) => t + a.valeur, 0);
    this.reserveTotale = Math.max(1, this.reserve + this.bonusBande + this.bonusAlterations);
  }

  /** Les valeurs de la fiche type d'un rang, prêtes à écrire sur l'acteur. */
  static valeursDuRang(rang, bande = 1) {
    const r = RANGS[rang] ?? RANGS.sbire;
    const nombre = rang === "sbire" ? Math.max(1, bande) : 1;
    return {
      "system.rang": rang,
      "system.energie.max": rang === "sbire" ? nombre : r.energie, "system.energie.utilisee": 0, "system.energie.blessures": 0,
      "system.reserve": r.reserve, "system.depenseMax": r.depense, "system.pointsPouvoir": r.points,
      "system.actions.max": r.actions, "system.actions.value": r.actions
    };
  }
}

/** Le Quartier Général du groupe : ses Modules et la réserve commune de XP. */
export class DonneesQG extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    // La réserve commune ne bouge que par les versements des héros et l'achat des Modules ; le journal en garde la trace.
    return { lieu: texte(), description: texte(), reserve: entier(0), journal: texte(), notes: texte() };
  }
}
