/**
 * Des règles d'Héroïque V7 en calcul pur, sans Foundry : elles s'essaient au banc telles quelles.
 * Réussite Exceptionnelle (I.B.4), portées (I.C), Action Combinée et Coup spécial partagé (III.F.2, II.B.1.e),
 * Balafre (III.D.2), création d'un héros (IV.A).
 */
import { ID, CARACTERISTIQUES, COMPETENCES, BRANCHES } from "./config.mjs";

/* ------------------------------------------------------------------ */
/*  Réussite Exceptionnelle                                             */
/* ------------------------------------------------------------------ */

/** Pour les dégâts, les réussites nettes gagnent leur moitié, arrondie au supérieur, avant la Résistance : 1 → 2, 2 → 3, 3 → 5, 4 → 6. */
export function blessuresExceptionnelles(nettes) {
  const n = Math.max(0, Math.trunc(nettes) || 0);
  return n + Math.ceil(n / 2);
}

/* ------------------------------------------------------------------ */
/*  Les portées                                                         */
/* ------------------------------------------------------------------ */

/** Les quatre portées, de la plus proche à la plus éloignée. Les distances ne se mesurent pas en mètres : une portée est un maximum. */
export const PORTEES = ["Contact", "Proche", "Moyenne", "Lointaine"];
const sansAccent = t => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * La portée qu'annonce une Carte ou la ligne Base d'un Équipement : « Moyenne, Lointaine au niveau 3 », « Proche · Précision + Sens ».
 * @returns {number} Le rang de la portée dans PORTEES, ou −1 si le texte n'en nomme aucune.
 */
export function porteeDe(texte, niveau = 1) {
  const t = sansAccent(texte);
  let rang = -1;
  for (const morceau of t.split(/[,;·]/)) {
    const i = PORTEES.findIndex(p => morceau.includes(sansAccent(p)));
    if (i < 0) continue;
    const palier = /niveau (\d)/.exec(morceau);
    if (palier && niveau < Number(palier[1])) continue;
    rang = Math.max(rang, i);
  }
  return rang;
}

/** Une portée relevée d'un ou plusieurs crans (option « Étendre la portée », Contrepartie), sans dépasser Lointaine. */
export function etendre(rang, crans = 1) {
  return rang < 0 ? rang : Math.min(PORTEES.length - 1, rang + Math.max(0, crans));
}

/**
 * Le nombre de cases qui séparent deux jetons, bord à bord : 0 s'ils se touchent. Du calcul pur.
 * @param {{x:number,y:number,w:number,h:number}} a, b  Les rectangles des deux jetons, en pixels.
 * @param {number} case_  Le côté d'une case, en pixels.
 */
export function casesEntre(a, b, case_) {
  const ecart = (a1, a2, b1, b2) => Math.max(0, Math.max(a1, b1) - Math.min(a2, b2));
  const dx = ecart(a.x, a.x + a.w, b.x, b.x + b.w);
  const dy = ecart(a.y, a.y + a.h, b.y, b.y + b.h);
  return Math.round(Math.max(dx, dy) / Math.max(1, case_));
}

/**
 * La portée où se trouve une cible d'après le nombre de cases qui la séparent : un repère, que le MJ règle pour sa table.
 * Au Contact si les jetons se touchent ; puis Proche, Moyenne, et Lointaine au-delà.
 */
export function porteeDesCases(cases, { proche = 6, moyenne = 12 } = {}) {
  if (cases <= 0) return 0;
  if (cases <= proche) return 1;
  return cases <= moyenne ? 2 : 3;
}

/** La famille de dégâts qu'annonce une Carte : « Physiques », « Énergétiques », « Psychiques ». Vide si elle laisse le choix. */
export function familleDe(texte) {
  const t = sansAccent(texte);
  if (t.includes("physique")) return "protection";
  if (t.includes("energetique")) return "dissipation";
  return t.includes("psychique") ? "resolution" : "";
}

/* ------------------------------------------------------------------ */
/*  Les réussites d'un jet, et l'Action Combinée                        */
/* ------------------------------------------------------------------ */

/** Les réussites d'un jet avant doublement : celles des dés, plus celle d'un Point d'Audace. */
export const reussitesDe = j => Math.max(0, j.reussites ?? 0) + (j.audace ? 1 : 0);

/**
 * Ce qu'un Coup spécial double dans le jet de son auteur : ses premières réussites, à concurrence du niveau de la Carte.
 * La réussite d'un Point d'Audace compte comme une réussite du test.
 */
export function doubleesDe(j) {
  if (!j.coup) return 0;
  // Les jets d'avant cette règle ne gardaient que le bonus, calculé sur les dés seuls.
  return Math.min(reussitesDe(j), Number.isFinite(j.coup.niveau) ? j.coup.niveau : (j.coup.bonus ?? 0));
}

/** Les réussites d'un jet, Coup spécial et Point d'Audace compris. */
export const totalDuJet = j => Math.max(0, reussitesDe(j) + doubleesDe(j) + (Math.trunc(j?.chance) || 0));

/**
 * Le total d'une Action Combinée : les réussites de tous se cumulent. Un participant qui joue son Coup spécial double d'abord
 * les siennes ; s'il n'atteint pas son maximum, il double aussi celles de ses alliés. Une même réussite n'est jamais doublée deux fois.
 * @returns {{total:number, simples:number, doublees:number, partagees:number}}
 */
export function totalCombine(jets) {
  let simples = 0, doublees = 0, capacite = 0, libres = 0;
  for (const j of jets) {
    const r = reussitesDe(j), d = doubleesDe(j);
    simples += r;
    doublees += d;
    libres += r - d;
    if (j.coup && Number.isFinite(j.coup.niveau)) capacite += Math.max(0, j.coup.niveau - d);
  }
  const partagees = Math.min(capacite, libres);
  return { total: simples + doublees + partagees, simples, doublees, partagees };
}

/* ------------------------------------------------------------------ */
/*  La Balafre                                                          */
/* ------------------------------------------------------------------ */

/** Le surplus d'un coup : les Blessures subies au-delà de l'Énergie qui restait à bloquer. */
export function surplusDe(blessures, { max, deja }) {
  return Math.max(0, Math.trunc(blessures) - Math.max(0, max - deja));
}

/** Un héros reçoit une Balafre s'il finit la Scène hors de combat après avoir subi un surplus de dégâts. */
export const balafreDue = ({ horsDeCombat, surplus }) => Boolean(horsDeCombat) && surplus > 0;

/* ------------------------------------------------------------------ */
/*  La création d'un héros                                              */
/* ------------------------------------------------------------------ */

/** Les répartitions permises des trois choix de Pouvoir : les niveaux des Cartes, un pouvoir double comptant pour deux choix. */
export function choixDePouvoir(cartes) {
  return cartes.reduce((t, c) => t + (c.double ? 2 : 1) * Math.max(1, c.niveau), 0);
}

/**
 * Le bilan des dix étapes de la création (IV.A), d'après ce que la fiche porte. Du calcul pur.
 * @param {object} h  { nom, identite, concept, regard, motivations, caracteristiques, competences, energie, audace, origines, troubles, cartes, equipements, apparence }
 *                    Les Caractéristiques et les Compétences sont celles de la fiche, hors altérations ; `cartes` : [{ nom, type, niveau, double, coup }].
 * @returns {{etapes: object[], faites: number, pretes: boolean}}  Chaque étape : { n, nom, fait, detail, alerte }.
 */
export function bilanCreation(h) {
  const etapes = [];
  const etape = (nom, fait, detail, alerte = "") => etapes.push({ n: etapes.length + 1, nom, fait: Boolean(fait) && !alerte, detail, alerte });
  const pluriel = (n, mot) => `${n} ${mot}${Math.abs(n) > 1 ? "s" : ""}`;

  // 1. Concept et Archétype
  const manque1 = [["un nom de héros", h.nom], ["une identité civile", h.identite], ["un Archétype", h.concept], ["le Regard du monde", h.regard]].filter(([, v]) => !String(v ?? "").trim()).map(([quoi]) => quoi);
  etape("Concept et Archétype", !manque1.length, manque1.length ? `Il manque ${manque1.join(", ")}.` : "Nom, identité civile, Archétype et Regard du monde sont notés.");

  // 2. Motivations : trois textes, classés 3, 2 et 1
  const m = Object.values(h.motivations ?? {});
  const scores = m.map(x => x.score).sort().join("");
  const vides = m.filter(x => !String(x.texte ?? "").trim()).length;
  etape("Motivations", !vides && scores === "123", vides ? `${pluriel(vides, "Motivation")} à formuler.` : "Les trois Motivations sont formulées.", scores === "123" ? "" : "Les scores doivent être 3, 2 et 1, un par Motivation.");

  // 3 et 4. Origine et Trouble
  etape("Origine", h.origines === 1, h.origines === 1 ? "L'Origine est choisie." : (h.origines ? "" : "Choisissez une Origine, ou tirez-la avec 2D6."), h.origines > 1 ? "Une seule Origine par héros." : "");
  etape("Trouble", h.troubles === 1, h.troubles === 1 ? "Le Trouble est choisi." : (h.troubles ? "" : "Choisissez un Trouble, ou tirez-le avec 2D6."), h.troubles > 1 ? "Un seul Trouble par héros." : "");

  // 5. Caractéristiques : chacune part de 1, 5 points à répartir, 3 au plus
  const caracs = Object.keys(CARACTERISTIQUES).map(cle => h.caracteristiques?.[cle] ?? 1);
  const points = caracs.reduce((t, v) => t + v - 1, 0);
  const tropHaut = Object.entries(CARACTERISTIQUES).filter(([cle]) => (h.caracteristiques?.[cle] ?? 1) > 3).map(([, nom]) => nom);
  const tropBas = caracs.some(v => v < 1);
  etape("Caractéristiques", points === 5, points === 5 ? "Les 5 points sont répartis." : (points < 5 ? `${pluriel(5 - points, "point")} à répartir sur 5.` : ""),
    tropHaut.length ? `3 au plus à la création : ${tropHaut.join(", ")}.` : (tropBas ? "Chaque Caractéristique part de 1." : (points > 5 ? `${pluriel(points - 5, "point")} de trop : 5 points à répartir.` : "")));

  // 6. Compétences : les points d'une branche = la somme de ses deux Caractéristiques voisines, 3 au plus par Compétence
  const branches = Object.values(BRANCHES).map(b => {
    const dus = b.caracs.reduce((t, c) => t + (h.caracteristiques?.[c] ?? 1), 0);
    const mis = b.competences.reduce((t, c) => t + (h.competences?.[c] ?? 0), 0);
    return { nom: b.nom, dus, mis };
  });
  const enTrop = branches.filter(b => b.mis > b.dus);
  const aMettre = branches.filter(b => b.mis < b.dus);
  const compTropHaut = Object.entries(COMPETENCES).filter(([cle]) => (h.competences?.[cle] ?? 0) > 3).map(([, nom]) => nom);
  etape("Compétences", !enTrop.length && !aMettre.length,
    aMettre.length ? aMettre.map(b => `${b.nom} : ${b.mis} sur ${b.dus}`).join(" · ") : "Chaque branche a tous ses points.",
    compTropHaut.length ? `3 au plus à la création : ${compTropHaut.join(", ")}.` : (enTrop.length ? enTrop.map(b => `${b.nom} : ${b.mis} pour ${b.dus} permis`).join(" · ") : ""));
  etapes.at(-1).branches = branches;

  // 7. Ressources : Énergie 5, Audace 2, et 2 points à distribuer
  const ressources = (h.energie ?? 5) - 5 + (h.audace ?? 2) - 2;
  etape("Ressources", ressources === 2, ressources === 2 ? `Énergie ${h.energie}, Audace ${h.audace}.` : (ressources < 2 ? `${pluriel(2 - ressources, "Point")} de Ressource à mettre en Énergie ou en Audace.` : ""),
    (h.energie ?? 5) < 5 || (h.audace ?? 2) < 2 ? "L'Énergie part de 5 et l'Audace de 2." : (ressources > 2 ? `${pluriel(ressources - 2, "point")} de trop : 2 Points de Ressource.` : ""));

  // 8 et 9. Pouvoirs : trois choix, un Équipement de niveau 1 pouvant en remplacer un
  const cartes = h.cartes ?? [];
  const choix = choixDePouvoir(cartes) + (h.equipements ?? 0);
  const places = cartes.reduce((t, c) => t + (c.double ? 2 : 1), 0);
  const types = cartes.map(c => c.type);
  const doublons = [...new Set(types.filter((t, i) => types.indexOf(t) !== i))];
  let alerte8 = "";
  if (places > 3) alerte8 = "Jamais plus de 3 Cartes, un pouvoir double comptant pour deux.";
  else if (doublons.length) alerte8 = "Jamais deux Cartes du même Type.";
  else if (cartes.some(c => c.niveau > 3)) alerte8 = "Niveau 3 au plus à la création.";
  else if (choix > 3) alerte8 = `${pluriel(choix - 3, "choix")} de trop : trois choix de Pouvoir, Équipement compris.`.replace("choixs", "choix");
  const sansCoup = cartes.filter(c => c.niveau >= 3 && !c.coup).map(c => c.nom);
  etape("Pouvoirs", choix === 3 && !sansCoup.length,
    choix < 3 ? `${3 - choix} choix de Pouvoir à faire sur 3 (1 choix = 1 niveau de Carte).` : (sansCoup.length ? `Le Coup spécial offert de ${sansCoup.join(", ")} reste à nommer.` : `${pluriel(cartes.length, "Carte")} : ${cartes.map(c => `${c.nom} ${c.niveau}`).join(", ")}.`), alerte8);
  etape("Équipement (optionnel)", true, h.equipements ? `${pluriel(h.equipements, "Équipement")} de niveau 1, à la place d'un niveau de Carte.` : "Aucun : les trois choix vont aux Cartes.", (h.equipements ?? 0) > 2 ? "2 Équipements portés au plus." : "");

  // 10. Finitions
  etape("Finitions", String(h.apparence ?? "").trim(), String(h.apparence ?? "").trim() ? "L'apparence est décrite." : "Décrivez l'apparence du héros (onglet Histoire).");

  const faites = etapes.filter(e => e.fait).length;
  return { etapes, faites, pretes: faites === etapes.length };
}


/* ------------------------------------------------------------------ */
/*  Pouvoirs à mécanisme particulier                                    */
/* ------------------------------------------------------------------ */

/** Contrôle des probabilités : au niveau N, 1 × N réussites, 2 × (N − 1)… jusqu'à N × 1. */
export function paliersDeChance(niveau) {
  const n = Math.max(0, Math.min(5, Math.trunc(niveau) || 0));
  return Array.from({ length: n }, (_, i) => ({ reussites: n - i, fois: i + 1 }));
}

/** Miroir : réussi, il renvoie à l'attaquant jusqu'à son niveau de dégâts et n'en laisse que le reste ; manqué, tout passe. */
export function miroir({ attaque, niveau, reussi }) {
  const degats = Math.max(0, Math.trunc(attaque) || 0);
  const renvoyes = reussi ? Math.min(Math.max(0, Math.trunc(niveau) || 0), degats) : 0;
  return { renvoyes, restent: degats - renvoyes };
}

/** Némésis : une Carte perd des niveaux ; à 0, elle est éteinte. */
export const niveauReduit = (niveau, malus) => Math.max(0, (Math.trunc(niveau) || 0) + Math.min(0, Math.trunc(malus) || 0));

/** Attaque rapide : un coup de plus par niveau. */
export const coupsRapides = niveau => 1 + Math.max(0, Math.min(5, Math.trunc(niveau) || 0));

/** Les niveaux qu'un Vol de pouvoir retire à cette Carte, tant que dure le vol. */
export const niveauxVoles = objet => Math.max(0, Math.trunc(objet?.flags?.[ID]?.vole?.niveaux) || 0);

/** Le niveau qu'une Carte a en ce moment : celui de la fiche, moins ce qu'on lui a volé (Vol de pouvoir) et ce qu'un effet lui retire (Némésis). À 0, elle est éteinte. */
export function niveauDe(acteur, objet) {
  const malus = (acteur?.system?.enVigueur ?? []).filter(a => a.cible === "pouvoirs").reduce((t, a) => t + a.valeur, 0);
  return niveauReduit(Math.max(0, (objet?.system?.niveau ?? 0) - niveauxVoles(objet)), malus);
}
