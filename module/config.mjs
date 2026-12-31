/** Les constantes du jeu : tout ce qui se nomme ou se compte dans Héroïque V7. */
export const ID = "heroique";

export const IMAGES = {
  energie: `systems/${ID}/images/jeton-energie.png`,
  audace: `systems/${ID}/images/jeton-audace.png`
};

/** Les cinq Caractéristiques, dans l'ordre du pentagone (sens des aiguilles d'une montre, depuis le haut). */
export const CARACTERISTIQUES = {
  coordination: "Coordination",
  constitution: "Constitution",
  sens: "Sens",
  savoir: "Savoir",
  presence: "Présence"
};

export const COMPETENCES = {
  bagarre: "Bagarre", athletisme: "Athlétisme", endurance: "Endurance",
  precision: "Précision", survie: "Survie", vigilance: "Vigilance",
  investigation: "Investigation", technologie: "Technologie", erudition: "Érudition",
  tactique: "Tactique", persuasion: "Persuasion", psychologie: "Psychologie",
  bluff: "Bluff", discretion: "Discrétion", prestance: "Prestance"
};

/** Les cinq branches : chacune tient entre deux Caractéristiques voisines, qui encadrent ses trois Compétences. */
export const BRANCHES = {
  puissance: { nom: "Puissance et mouvement", couleur: "#E6007E", encre: "#ffffff", caracs: ["coordination", "constitution"], competences: ["bagarre", "athletisme", "endurance"] },
  instinct: { nom: "Instinct et précision", couleur: "#FF9F1C", encre: "#111111", caracs: ["constitution", "sens"], competences: ["precision", "survie", "vigilance"] },
  analyse: { nom: "Analyse et déduction", couleur: "#19B5E8", encre: "#111111", caracs: ["sens", "savoir"], competences: ["investigation", "technologie", "erudition"] },
  mental: { nom: "Mental et social", couleur: "#8E44AD", encre: "#ffffff", caracs: ["savoir", "presence"], competences: ["tactique", "persuasion", "psychologie"] },
  finesse: { nom: "Finesse et projection", couleur: "#3DB54A", encre: "#111111", caracs: ["presence", "coordination"], competences: ["bluff", "discretion", "prestance"] }
};

/** La branche d'une Compétence. */
export function brancheDe(competence) {
  return Object.values(BRANCHES).find(b => b.competences.includes(competence)) ?? null;
}

export const MOTIVATIONS = {
  personnelle: { nom: "Personnelle", court: "Motivation Personnelle" },
  groupe: { nom: "de Groupe", court: "Motivation de Groupe" },
  societale: { nom: "Sociétale", court: "Motivation Sociétale" }
};

export const TYPES_POUVOIR = {
  alteration: { nom: "Altération", couleur: "#3850B0", encre: "#ffffff" },
  controle: { nom: "Contrôle", couleur: "#00A0D0", encre: "#111111" },
  defense: { nom: "Défense", couleur: "#20A048", encre: "#111111" },
  esprit: { nom: "Esprit", couleur: "#8840A8", encre: "#ffffff" },
  mouvement: { nom: "Mouvement", couleur: "#F09000", encre: "#111111" },
  attaque: { nom: "Attaque", couleur: "#E00010", encre: "#ffffff" },
  perception: { nom: "Perception", couleur: "#F8D000", encre: "#111111" }
};

export const CATEGORIES_EQUIPEMENT = {
  armement: { nom: "Armement", couleur: "#111111" },
  gadget: { nom: "Gadget", couleur: "#005870" },
  relique: { nom: "Relique", couleur: "#781038" },
  tenue: { nom: "Tenue", couleur: "#784828" },
  propulseur: { nom: "Propulseur", couleur: "#E05868" },
  consommable: { nom: "Consommable", couleur: "#687028" }
};

export const RESISTANCES = {
  protection: { nom: "Protection", contre: "Physiques", encaisse: "constitution" },
  dissipation: { nom: "Dissipation", contre: "Énergétiques", encaisse: "coordination" },
  resolution: { nom: "Résolution", contre: "Psychiques", encaisse: "presence" }
};

/** Les options d'un pouvoir : de l'Énergie en plus, sans D6. Gratuites hors scène d'action. */
export const OPTIONS_POUVOIR = {
  portee: { nom: "Étendre la portée", cout: 1 },
  repousser: { nom: "Repousser ou attirer", cout: 1 },
  etat: { nom: "Ajouter un État", cout: 2 }
};

/** Les fiches types des adversaires (règles, IV.E). */
export const RANGS = {
  sbire: { nom: "Sbire", energie: 1, reserve: 3, depense: 1, points: 1, actions: 0, couleur: "#6B6B6B", encre: "#ffffff" },
  souschef: { nom: "Sous-chef", energie: 3, reserve: 5, depense: 2, points: 3, actions: 0, couleur: "#FF9F1C", encre: "#111111" },
  lieutenant: { nom: "Lieutenant", energie: 5, reserve: 7, depense: 3, points: 5, actions: 1, couleur: "#8E44AD", encre: "#ffffff" },
  supervilain: { nom: "Super-vilain", energie: 7, reserve: 9, depense: 3, points: 8, actions: 3, couleur: "#111111", encre: "#FFD21F" }
};

/**
 * Les vingt États. `malus` : les D6 retirés aux tests concernés, proposés dans la fenêtre de jet.
 * `bloque` : « tout » interdit toute action et toute Réaction, « actions » interdit l'Action de Pouvoir et l'Action Physique.
 */
export const ETATS = {
  aveugle: { nom: "Aveuglé", famille: "Sensoriels", duree: "Tour (1)", malus: 2, effet: "−2D6 à tout test qui demande la vue, attaques à distance et Esquive comprises." },
  assourdi: { nom: "Assourdi", famille: "Sensoriels", duree: "Tour (1)", malus: 2, effet: "−2D6 aux tests d'écoute et de parole. Insensible aux effets purement sonores." },
  aTerre: { nom: "À terre", famille: "Mouvement", duree: "Tant qu'il n'est pas relevé", malus: 1, effet: "+1D6 aux attaques au Contact contre lui, −1D6 à ses attaques à distance. Il se relève avec son Déplacement." },
  agrippe: { nom: "Agrippé", famille: "Mouvement", duree: "Tant que la prise est tenue", effet: "Ni Déplacement ni Esquive. Fin : test en opposition (Bagarre ou Athlétisme) en Action Physique." },
  entrave: { nom: "Entravé", famille: "Mouvement", duree: "Tour (1)", effet: "Ni Déplacement, ni Sprint, ni Esquive." },
  paralyse: { nom: "Paralysé", famille: "Mouvement", duree: "Tour (1)", bloque: "tout", effet: "Aucune action ni Réaction. 0 réussite défensive." },
  etourdi: { nom: "Étourdi", famille: "Mouvement", duree: "Tour (1)", bloque: "actions", effet: "Ni Action de Pouvoir ni Action Physique. Les Réactions restent possibles." },
  gele: { nom: "Gelé", famille: "Mouvement", duree: "Tour (1)", protection: 2, effet: "Comme Entravé, avec Protection 2. Chaleur ou impact lourd l'abrègent." },
  chute: { nom: "Chute", famille: "Mouvement", duree: "Instantané", effet: "Blessures potentielles Physiques selon la hauteur : Proche 1, Moyenne 3, Lointaine 5. La Protection s'applique. Puis À terre. Réception possible." },
  charme: { nom: "Charmé", famille: "Mentaux", duree: "Tour (1)", effet: "Ne peut ni attaquer la source ni lui nuire. Cesse si elle l'attaque." },
  terrorise: { nom: "Terrorisé", famille: "Mentaux", duree: "Tour (1)", malus: 2, effet: "−2D6 contre la source, et s'en éloigne avec son Déplacement." },
  domine: { nom: "Dominé", famille: "Mentaux", duree: "Tour (1)", effet: "La source dicte son action, sauf si elle est suicidaire." },
  desoriente: { nom: "Désorienté", famille: "Mentaux", duree: "Tour (1)", malus: 2, caracs: ["sens", "savoir"], effet: "−2D6 aux tests de Sens et de Savoir. Reçoit le relais en dernier dans son camp." },
  endormi: { nom: "Endormi", famille: "Mentaux", duree: "Tour (1)", bloque: "tout", effet: "Comme Paralysé. Se réveille à la première Blessure." },
  malade: { nom: "Malade", famille: "Autres", duree: "Scène", malus: 1, branches: ["puissance"], effet: "−1D6 aux tests physiques, au plus jusqu'à la fin de la Scène." },
  invisible: { nom: "Invisible", famille: "Autres", duree: "Scène", effet: "−2D6 aux attaques contre lui. Discrétion même observé." },
  vulnerable: { nom: "Vulnérable", famille: "Autres", duree: "Tour (1)", effet: "+1 Blessure potentielle de la famille indiquée, avant Résistance." },
  enflamme: { nom: "Enflammé", famille: "Dégâts continus", duree: "Jusqu'à extinction", continu: "1 Blessure potentielle Énergétique au début de ce tour (Résistance permise).", effet: "1 Blessure potentielle Énergétique au début de chacun de ses tours. Fin : se rouler au sol (Action Physique) ou immersion." },
  noyade: { nom: "Noyade", famille: "Dégâts continus", duree: "Tant qu'il est immergé", continu: "Son souffle tient autant de Tours de Groupe que sa Constitution, puis 2 Blessures potentielles Physiques par tour, sans Protection.", effet: "Souffle pendant autant de Tours de Groupe que sa Constitution, puis 2 Blessures potentielles Physiques par tour, sans Protection." },
  empoisonne: { nom: "Empoisonné", famille: "Dégâts continus", duree: "Tour (1)", continu: "1 Blessure potentielle Physique au début de ce tour (Résistance permise).", effet: "1 Blessure potentielle Physique au début de chacun de ses tours. Fin : antidote ou soin." }
};

/** La fiche d'un État d'après son nom, tel qu'il est écrit sur une fiche. */
export function etatNomme(nom) {
  return Object.values(ETATS).find(e => e.nom === nom) ?? null;
}

/** Les durées, de la plus courte à la plus longue. La dernière ne finit que par une révocation. */
export const DUREE_REVOCABLE = "Jusqu'à révocation";
export const DUREES = ["Tour (1)", "Tour (2)", "Tour (3)", "Tant que la cause dure", "Scène", "Séance", "Scénario", DUREE_REVOCABLE];
/** Sur une Carte ou un objet, une durée peut suivre son niveau : elle se fixe au moment où l'effet est posé. */
export const DUREE_NIVEAU = "Tour (niveau)";

/** Un effet reste-t-il après une fin de Scène, de Séance ou de scénario ? */
export function survit(duree, jusque = "scene") {
  if ([DUREE_REVOCABLE, "Permanent", "Tant que la cause dure"].includes(duree)) return true;
  if (duree === "Séance") return jusque === "scene";
  if (duree === "Scénario") return jusque !== "scenario";
  return false;
}

/**
 * Ce qu'une altération peut modifier sur une fiche. « des » : les dés d'un jet, proposés dans la fenêtre de jet ;
 * « des.<compétence> » : les dés des tests de cette Compétence. Le reste modifie la valeur elle-même.
 */
export function ciblesAlteration() {
  return [
    { groupe: "Dés d'un jet", choix: [["des", "Dés d'un jet, selon la situation"], ...Object.entries(COMPETENCES).map(([cle, nom]) => [`des.${cle}`, `Dés des tests de ${nom}`])] },
    { groupe: "Caractéristiques", choix: [["caracteristiques.*", "Une Caractéristique, choisie à la pose"], ...Object.entries(CARACTERISTIQUES).map(([cle, nom]) => [`caracteristiques.${cle}`, nom])] },
    { groupe: "Compétences", choix: [["competences.*", "Une Compétence, choisie à la pose"], ...Object.entries(COMPETENCES).map(([cle, nom]) => [`competences.${cle}`, nom])] },
    { groupe: "Résistances", choix: Object.entries(RESISTANCES).map(([cle, r]) => [`resistances.${cle}`, r.nom]) },
    { groupe: "Ressources", choix: [["energie.max", "Énergie"], ["audace.max", "Audace"]] },
    // Deux réserves que la résolution d'une attaque consulte : elles ne changent aucune valeur de la fiche.
    { groupe: "Protections spéciales", choix: [["bouclier", "Points de bouclier"], ["retours", "Retours par Scène"], ["pouvoirs", "Niveau des Cartes de Pouvoir"]] }
  ];
}

/** Le nom d'une cible d'altération : « Sens », « Protection », « Dés des tests de Bagarre »… */
export function nomCible(cible) {
  for (const g of ciblesAlteration()) for (const [cle, nom] of g.choix) if (cle === cible) return nom;
  return cible;
}

/** « Sens +1 », « Protection +2 », « +1D6 aux tests de Discrétion » : une altération en quelques mots. */
export function libelleAlteration(a) {
  const signe = a.valeur < 0 ? "−" : "+";
  const n = Math.abs(a.valeur);
  if (a.cible === "des") return `${signe}${n}D6`;
  if (a.cible?.startsWith("des.")) return `${signe}${n}D6 en ${COMPETENCES[a.cible.slice(4)] ?? "test"}`;
  return `${nomCible(a.cible)} ${signe}${n}`;
}

export const FAMILLES_DEGATS = { protection: "Physiques", dissipation: "Énergétiques", resolution: "Psychiques" };

/** Les achats en XP (règles, V.) : le coût dépend parfois du niveau visé. */
export const ACHATS = {
  competence: { nom: "Compétence", cout: n => 2 * n },
  caracteristique: { nom: "Caractéristique", cout: n => 3 * n },
  carte: { nom: "Niveau de Carte", cout: (n, double) => (double ? 4 : 2) * n },
  energie: { nom: "Énergie +1", cout: () => 10 },
  audace: { nom: "Audace +1", cout: () => 8 },
  nouvelleCarte: { nom: "Nouvelle Carte de Pouvoir", cout: double => (double ? 16 : 8) },
  coupSpecial: { nom: "Coup spécial", cout: () => 5 },
  nouvelEquipement: { nom: "Nouvel Équipement", cout: () => 6 },
  equipement: { nom: "Niveau d'Équipement", cout: n => ({ 2: 1, 3: 3, 4: 5, 5: 7 })[n] ?? 0 }
};

export const DIFFICULTES = { 1: "Triviale", 2: "Courante", 3: "Exigeante", 4: "Difficile", 5: "Héroïque", 6: "Légendaire", 7: "Titanesque", 8: "Mythique" };

/** « 3 réussites », « 1 Énergie » : l'accord du nom avec son nombre. */
export function pluriel(n, nom, noms = `${nom}s`) {
  return `${n} ${Math.abs(n) > 1 ? noms : nom}`;
}

/** La couleur d'un bandeau à 10 % : le fond pastel des cases d'une fiche. */
export function pastel(hex, part = 0.1) {
  const n = parseInt(String(hex).replace("#", ""), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${part})`;
}

/**
 * Les Cartes dont le texte porte un mécanisme que le système joue lui-même. La Carte le dit par son drapeau `mecanisme`
 * (posé par le compendium, ou choisi sur une Carte de son cru) ; à défaut, par son nom.
 */
export const MECANISMES = {
  aura: { nom: "Aura", cartes: ["aura"], bouton: "Dégâts de l'aura" },
  miroir: { nom: "Miroir", cartes: ["miroir"], bouton: "" },
  immunite: { nom: "Immunité", cartes: ["immunité"], bouton: "Activer l'immunité" },
  rapide: { nom: "Attaque rapide", cartes: ["attaque rapide"], bouton: "" },
  chance: { nom: "Contrôle des probabilités", cartes: ["contrôle des probabilités"], bouton: "Tordre la chance" },
  sorcellerie: { nom: "Sorcellerie", cartes: ["sorcellerie"], bouton: "Reproduire un pouvoir" },
  duplication: { nom: "Duplication de pouvoir", cartes: ["duplication de pouvoir"], bouton: "Copier un pouvoir" },
  vol: { nom: "Vol de pouvoir", cartes: ["vol de pouvoir"], bouton: "Voler un pouvoir" }
};

export function mecanismeDe(objet) {
  if (objet?.type !== "pouvoir") return "";
  const voulu = objet.flags?.[ID]?.mecanisme;
  if (typeof voulu === "string") return voulu in MECANISMES ? voulu : "";
  const nom = String(objet.name ?? "").trim().toLowerCase();
  return Object.keys(MECANISMES).find(cle => MECANISMES[cle].cartes.includes(nom)) ?? "";
}
