/**
 * Dépenser des XP : chaque achat est appliqué sur la fiche, sans rien laisser à faire à la main.
 * Une Carte ou un Équipement acheté se choisit dans les compendiums et s'ajoute seul, même sur une fiche validée par le MJ.
 */
import { ID, COMPETENCES, CARACTERISTIQUES, TYPES_POUVOIR, CATEGORIES_EQUIPEMENT, ACHATS, pluriel } from "./config.mjs";
import { quartiers, verser } from "./qg.mjs";

const echappe = texte => foundry.utils.escapeHTML(String(texte ?? ""));
const CLASSES_FENETRE = ["hq-fenetre", "themed", "theme-light"];
/** Un achat est le geste prévu pour faire progresser une fiche : il écrit là où le joueur n'écrit pas à la main. */
/**
 * La marque d'un achat d'XP, passée aux écritures pour que le partage MJ / joueurs les laisse passer.
 * Une marque neuve à chaque écriture : Foundry complète l'objet qu'on lui donne (fiche parente, action en cours…),
 * et le resservir ferait échouer l'écriture suivante.
 */
const commeAchat = () => ({ [ID]: { achat: true } });

/** Les places de Cartes prises : trois en tout, un pouvoir double en prend deux. */
export function placesPrises(cartes) {
  return cartes.reduce((total, carte) => total + (carte.double ? 2 : 1), 0);
}

/** Les Cartes d'un héros, réduites à ce que les règles regardent. */
const cartesDe = acteur => acteur.items.filter(i => i.type === "pouvoir").map(i => ({ id: i.id, nom: i.name, type: i.system.type, double: i.system.double === true, niveau: i.system.niveau, coup: i.system.coupSpecial?.nom ?? "" }));

/**
 * Les achats ouverts à un héros, avec leur coût. Du calcul pur.
 * Un achat porte `maj` (il change la fiche), `objet` (il monte le niveau d'une Carte ou d'un Équipement) ou `choisir` (une étape de plus).
 * `ferme` dit pourquoi un achat n'est pas possible pour l'instant.
 */
export function listerAchats(acteur) {
  const source = acteur._source.system;
  const achats = [];
  for (const [cle, nom] of Object.entries(COMPETENCES)) {
    const n = source.competences[cle];
    if (n < 5) achats.push({ nom: `Compétence · ${nom} ${n} → ${n + 1}`, cout: ACHATS.competence.cout(n + 1), maj: { [`system.competences.${cle}`]: n + 1 } });
  }
  for (const [cle, nom] of Object.entries(CARACTERISTIQUES)) {
    const n = source.caracteristiques[cle];
    if (n < 5) achats.push({ nom: `Caractéristique · ${nom} ${n} → ${n + 1}`, cout: ACHATS.caracteristique.cout(n + 1), maj: { [`system.caracteristiques.${cle}`]: n + 1 } });
  }
  for (const objet of acteur.items) {
    const n = objet.system.niveau;
    if (objet.type === "pouvoir" && n < 5) achats.push({ nom: `Carte · ${objet.name} ${n} → ${n + 1}`, cout: ACHATS.carte.cout(n + 1, objet.system.double), objet: objet.id });
    if (objet.type === "equipement" && n < 5) achats.push({ nom: `Équipement · ${objet.name} ${n} → ${n + 1}`, cout: ACHATS.equipement.cout(n + 1), objet: objet.id });
  }
  achats.push({ nom: ACHATS.energie.nom, cout: ACHATS.energie.cout(), maj: { "system.energie.max": source.energie.max + 1 } });
  achats.push({ nom: ACHATS.audace.nom, cout: ACHATS.audace.cout(), maj: { "system.audace.max": source.audace.max + 1, "system.audace.value": source.audace.value + 1 } });
  const cartes = cartesDe(acteur);
  achats.push({ nom: ACHATS.nouvelleCarte.nom, cout: ACHATS.nouvelleCarte.cout(false), precision: `double : ${ACHATS.nouvelleCarte.cout(true)} XP`, choisir: "pouvoir", ferme: placesPrises(cartes) >= 3 ? "trois Cartes au plus" : "" });
  achats.push({ nom: ACHATS.coupSpecial.nom, cout: ACHATS.coupSpecial.cout(), choisir: "coup", ferme: cartes.some(c => c.niveau >= 3 && !c.coup) ? "" : "il faut une Carte au niveau 3, sans Coup spécial" });
  achats.push({ nom: ACHATS.nouvelEquipement.nom, cout: ACHATS.nouvelEquipement.cout(), choisir: "equipement" });
  achats.push({ nom: "Verser des XP au Quartier Général", cout: 1, choisir: "qg", libre: true });
  return achats;
}

/**
 * Les Cartes du catalogue qu'un héros peut prendre : jamais deux du même Type, trois places en tout, et assez d'XP.
 * Chaque Carte revient avec son coût et, si elle est refusée, la raison. Du calcul pur.
 */
export function cartesPossibles(catalogue, cartes, xp) {
  const places = 3 - placesPrises(cartes);
  const types = new Set(cartes.map(c => c.type));
  return catalogue.map(carte => {
    const cout = ACHATS.nouvelleCarte.cout(carte.double);
    let refus = "";
    if (types.has(carte.type)) refus = "Type déjà pris";
    else if ((carte.double ? 2 : 1) > places) refus = "pas assez de place";
    else if (cout > xp) refus = "pas assez d'XP";
    return { ...carte, cout, refus };
  });
}

/**
 * Ce que l'utilisateur peut acheter comme objets d'un type : ceux des compendiums qu'il voit, et ceux du monde qu'il voit.
 * Les patrons à copier n'en font pas partie.
 */
export async function catalogue(type) {
  const liste = [];
  for (const pack of game.packs) {
    if (pack.documentName !== "Item" || pack.visible === false) continue;
    let index;
    try { index = await pack.getIndex({ fields: ["system.type", "system.double", "system.categorie", `flags.${ID}.patron`] }); } catch (erreur) { continue; }
    for (const entree of index) {
      if (entree.type !== type || entree.flags?.[ID]?.patron) continue;
      liste.push({ uuid: entree.uuid, nom: entree.name, type: entree.system?.type ?? "", double: entree.system?.double === true, categorie: entree.system?.categorie ?? "" });
    }
  }
  for (const objet of game.items) {
    if (objet.type !== type || !objet.visible) continue;
    liste.push({ uuid: objet.uuid, nom: objet.name, type: objet.system.type ?? "", double: objet.system.double === true, categorie: objet.system.categorie ?? "" });
  }
  return liste.sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
}

/** Une liste déroulante rangée par groupes. Chaque choix : { valeur, nom, ferme }. */
function listeGroupee(nom, groupes) {
  const option = c => `<option value="${echappe(c.valeur)}" ${c.ferme ? "disabled" : ""}>${echappe(c.nom)}</option>`;
  return `<select name="${nom}">${groupes.filter(g => g.choix.length).map(g => `<optgroup label="${echappe(g.nom)}">${g.choix.map(option).join("")}</optgroup>`).join("")}</select>`;
}

const fenetre = (titre, contenu, bouton, largeur = 460) => foundry.applications.api.DialogV2.input({
  classes: CLASSES_FENETRE, window: { title: titre }, position: { width: largeur }, rejectClose: false, ok: { label: bouton }, content: `<div class="hq-jet hq-jet-simple">${contenu}</div>`
});

/** Retire les XP d'un achat et le note au journal du héros. */
async function payer(acteur, cout, libelle, maj = {}) {
  const xp = acteur._source.system.xp;
  await acteur.update({ ...maj, "system.xp.disponible": xp.disponible - cout, "system.xp.journal": `${xp.journal ? `${xp.journal}\n` : ""}${libelle} (${cout} XP)` }, commeAchat());
}

/** Copie sur la fiche un objet du catalogue, au niveau 1. Un consommable arrive plein. */
async function ajouter(acteur, uuid) {
  const modele = await fromUuid(uuid);
  if (!modele) { ui.notifications.warn("Cet objet n'existe plus."); return null; }
  const donnees = modele.toObject();
  delete donnees._id;
  delete donnees.folder;
  donnees.system.niveau = 1;
  if (donnees.type === "equipement" && donnees.system.categorie === "consommable") donnees.system.usages = 1;
  const [cree] = await acteur.createEmbeddedDocuments("Item", [donnees], commeAchat());
  return cree ?? null;
}

/** Une nouvelle Carte de Pouvoir : choisie parmi celles que les règles permettent, ajoutée à la fiche. */
async function acheterCarte(acteur, xp) {
  const possibles = cartesPossibles((await catalogue("pouvoir")), cartesDe(acteur), xp);
  if (!possibles.some(c => !c.refus)) return ui.notifications.warn(`Aucune Carte de Pouvoir n'est possible pour ${acteur.name} : jamais deux Cartes du même Type, trois places en tout.`);
  const groupes = Object.entries(TYPES_POUVOIR).map(([cle, type]) => ({
    nom: type.nom,
    choix: possibles.filter(c => c.type === cle).map(c => ({ valeur: c.uuid, ferme: Boolean(c.refus), nom: `${c.nom}${c.double ? " · double" : ""} : ${c.cout} XP${c.refus ? ` · ${c.refus}` : ""}` }))
  }));
  const reponse = await fenetre(`Nouvelle Carte de Pouvoir : ${acteur.name}`, `<div class="hq-jet-resume"><span class="hq-jet-total">${xp} XP</span><span class="hq-jet-detail">Une Carte par Type, trois places en tout. Un pouvoir double en prend deux.</span></div>
    <div class="hq-jet-bloc"><span class="hq-label">Quelle Carte ?</span>${listeGroupee("carte", groupes)}</div>
    <p class="hq-jet-note">La Carte s'ajoute à la fiche au niveau 1.</p>`, "Acheter");
  const choisie = possibles.find(c => c.uuid === reponse?.carte && !c.refus);
  if (!choisie) return null;
  const carte = await ajouter(acteur, choisie.uuid);
  if (!carte) return null;
  await payer(acteur, choisie.cout, `${ACHATS.nouvelleCarte.nom} : ${carte.name}`);
  return carte;
}

/** Un nouvel Équipement : choisi dans le catalogue, ajouté à la fiche. */
async function acheterEquipement(acteur, xp) {
  const cout = ACHATS.nouvelEquipement.cout();
  const liste = await catalogue("equipement");
  if (!liste.length) return ui.notifications.warn("Aucun Équipement à acheter : le compendium des Équipements n'est pas visible.");
  const groupes = Object.entries(CATEGORIES_EQUIPEMENT).map(([cle, categorie]) => ({ nom: categorie.nom, choix: liste.filter(e => e.categorie === cle).map(e => ({ valeur: e.uuid, nom: e.nom })) }));
  const reponse = await fenetre(`Nouvel Équipement : ${acteur.name}`, `<div class="hq-jet-resume"><span class="hq-jet-total">${xp} XP</span><span class="hq-jet-detail">Un Équipement coûte ${cout} XP.</span></div>
    <div class="hq-jet-bloc"><span class="hq-label">Quel Équipement ?</span>${listeGroupee("equipement", groupes)}</div>
    <p class="hq-jet-note">L'Équipement s'ajoute à la fiche au niveau 1.</p>`, "Acheter");
  const choisi = liste.find(e => e.uuid === reponse?.equipement);
  if (!choisi) return null;
  const objet = await ajouter(acteur, choisi.uuid);
  if (!objet) return null;
  await payer(acteur, cout, `${ACHATS.nouvelEquipement.nom} : ${objet.name}`);
  return objet;
}

/** Un Coup spécial : sur une Carte au niveau 3 qui n'en a pas encore ; le joueur lui donne son nom. */
async function acheterCoup(acteur, xp) {
  const cout = ACHATS.coupSpecial.cout();
  const cartes = cartesDe(acteur).filter(c => c.niveau >= 3 && !c.coup);
  if (!cartes.length) return ui.notifications.warn("Il faut une Carte au niveau 3 qui n'a pas encore de Coup spécial.");
  const reponse = await fenetre(`Coup spécial : ${acteur.name}`, `<div class="hq-jet-resume"><span class="hq-jet-total">${xp} XP</span><span class="hq-jet-detail">Un Coup spécial coûte ${cout} XP. Une fois par Séance, il double les réussites, jusqu'au niveau de la Carte.</span></div>
    <div class="hq-jet-bloc"><span class="hq-label">Sur quelle Carte ?</span><select name="carte">${cartes.map(c => `<option value="${c.id}">${echappe(c.nom)} · niveau ${c.niveau}</option>`).join("")}</select></div>
    <div class="hq-jet-bloc"><span class="hq-label">Son nom</span><input type="text" name="nom" placeholder="Mur du son" autofocus></div>
    <div class="hq-jet-bloc"><span class="hq-label">Ce qu'on voit</span><textarea name="texte" rows="3" placeholder="La mise en scène du coup, en une ou deux phrases."></textarea></div>`, "Acheter");
  const carte = acteur.items.get(reponse?.carte);
  const nom = String(reponse?.nom ?? "").trim();
  if (!reponse || !carte) return null;
  if (!nom) return ui.notifications.warn("Un Coup spécial porte un nom.");
  await carte.update({ "system.coupSpecial": { nom, texte: String(reponse.texte ?? "").trim(), utilise: false } }, commeAchat());
  await payer(acteur, cout, `${ACHATS.coupSpecial.nom} : ${nom} (${carte.name})`);
  return carte;
}

/** Verser des XP à la réserve commune du Quartier Général. Sans Quartier Général dans le monde, le premier versement le crée. */
async function verserAuQG(acteur, xp) {
  const liste = quartiers();
  const reponse = await fenetre(`Quartier Général : ${acteur.name}`, `<div class="hq-jet-resume"><span class="hq-jet-total">${xp} XP</span><span class="hq-jet-detail">Les XP versés vont à la réserve commune : le groupe y achète les Modules du Quartier Général, 10 XP chacun.</span></div>
    ${liste.length > 1 ? `<div class="hq-jet-bloc"><span class="hq-label">Quel Quartier Général ?</span><select name="qg">${liste.map(q => `<option value="${q.id}">${echappe(q.name)} · ${pluriel(q.system.reserve, "XP", "XP")} en réserve</option>`).join("")}</select></div>` : ""}
    <div class="hq-jet-bloc"><span class="hq-label">Combien d'XP ?</span><div class="hq-cases"><label class="hq-case"><input type="number" name="montant" value="1" min="1" max="${xp}" step="1"> sur ${xp}</label></div></div>
    <p class="hq-jet-note">${liste.length === 1 ? `${echappe(liste[0].name)} a ${pluriel(liste[0].system.reserve, "XP", "XP")} en réserve.` : (liste.length ? "" : "Aucun Quartier Général dans ce monde : sa fiche sera créée par ce premier versement.")}</p>`, "Verser", 440);
  if (!reponse) return null;
  return verser(acteur, reponse.montant, liste.find(q => q.id === reponse.qg) ?? liste[0] ?? null);
}

/** La fenêtre « Dépenser des XP » d'un héros, puis l'achat choisi. */
export async function acheter(acteur) {
  const xp = acteur._source.system.xp.disponible;
  const achats = listerAchats(acteur);
  const libelle = a => `${a.nom}${a.libre ? "" : ` : ${a.cout} XP`}${a.precision ? ` (${a.precision})` : ""}${a.ferme ? ` · ${a.ferme}` : ""}`;
  const reponse = await fenetre(`Dépenser des XP : ${acteur.name}`, `<div class="hq-jet-resume"><span class="hq-jet-total">${xp} XP</span><span class="hq-jet-detail">à dépenser entre deux scénarios.</span></div>
    <div class="hq-jet-bloc"><span class="hq-label">Achat</span><select name="achat">${achats.map((a, i) => `<option value="${i}" ${a.cout > xp || a.ferme ? "disabled" : ""}>${echappe(libelle(a))}</option>`).join("")}</select></div>
    <p class="hq-jet-note">Une nouvelle Carte, un Équipement ou un Coup spécial se choisit à l'étape suivante, puis s'ajoute seul à la fiche.</p>`, "Continuer");
  const achat = achats[Number(reponse?.achat)];
  if (!reponse || !achat) return null;
  if (achat.ferme) return ui.notifications.warn(`${achat.nom} : ${achat.ferme}.`);
  if (achat.cout > xp) return ui.notifications.warn(`${acteur.name} n'a que ${pluriel(xp, "XP", "XP")} : il en faut ${achat.cout}.`);
  if (achat.choisir === "pouvoir") return acheterCarte(acteur, xp);
  if (achat.choisir === "equipement") return acheterEquipement(acteur, xp);
  if (achat.choisir === "coup") return acheterCoup(acteur, xp);
  if (achat.choisir === "qg") return verserAuQG(acteur, xp);
  // Le niveau d'une Carte ou d'un Équipement monte d'un cran ; les autres achats changent la fiche elle-même.
  if (achat.objet) {
    const objet = acteur.items.get(achat.objet);
    if (!objet) return null;
    await objet.update({ "system.niveau": objet.system.niveau + 1 }, commeAchat());
  }
  await payer(acteur, achat.cout, achat.nom, achat.maj ?? {});
  return achat;
}
