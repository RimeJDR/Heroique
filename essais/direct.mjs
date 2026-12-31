/**
 * Vérification en direct du système, dans un monde ouvert. Outil d'essai : le système ne le charge jamais de lui-même.
 * Dans la console (F12) d'un poste connecté :
 *   const E = await import("/systems/heroique/essais/direct.mjs");
 *   await E.mjSeul();          // en MJ : toute la batterie à un seul poste, puis la table est remise en ordre
 *   await E.pas("mjOuvre");    // les pas à plusieurs postes, dans l'ordre donné en bas de ce fichier
 * Tout se joue sur les fiches du dossier « Essais de Claude » (Larsen, Le Témoin, Martingale, Veilleuse, et les quatre PNJ de la scène).
 */
const att = ms => new Promise(r => setTimeout(r, ms));
const A = n => game.actors.getName(n);
const jeton = n => canvas.tokens.placeables.find(t => t.name === n);
const pnj = n => jeton(n).actor;
const H = () => game.heroique;
const drapeau = (d, c) => d?.getFlag("heroique", c);
export const T = {
  r: [],
  ok(nom, c, d = "") { this.r.push((c ? "ok" : "ÉCHEC") + " · " + nom + (c || d === "" ? "" : " — " + (typeof d === "string" ? d : JSON.stringify(d)).slice(0, 420))); return c; },
  bilan() { const e = this.r.filter(x => x.startsWith("ÉCHEC")); return this.r.length + " contrôles, " + e.length + " en échec" + (e.length ? "\n" + e.join("\n") : ""); }
};
export const avis = [];
if (!ui.notifications.__essai) {
  ui.notifications.__essai = true;
  for (const k of ["warn", "error", "info"]) { const o = ui.notifications[k].bind(ui.notifications); ui.notifications[k] = (m, ...a) => { avis.push(k + ": " + m); return o(m, ...a); }; }
}
const fen = async (ms = 4000) => { for (let i = 0; i < ms / 100; i++) { const d = [...document.querySelectorAll("dialog.application, .application.dialog")].filter(x => !x.dataset.vue).at(-1); if (d) { d.dataset.vue = "1"; return d; } await att(100); } return null; };
const val = (d, a = "ok") => d?.querySelector(`button[data-action="${a}"]`)?.click();
const fermerTout = () => document.querySelectorAll("dialog.application, .application.dialog").forEach(d => d.querySelector('button[data-action="close"]')?.click());
const msg = (i = -1) => game.messages.contents.at(i);
const li = m => document.querySelector(`[data-message-id="${m?.id}"]`);
const txt = m => li(m)?.textContent.replace(/\s+/g, " ").trim() ?? "";
const clic = (m, sel) => { const b = li(m)?.querySelector(sel); b?.click(); return Boolean(b); };
const acts = m => [...(li(m)?.querySelectorAll("[data-action]") ?? [])].map(b => b.dataset.action + (b.dataset.reaction ? ":" + b.dataset.reaction : "") + (b.dataset.speciale ? ":" + b.dataset.speciale : ""));
const coche = (e, oui = true) => { if (e) { e.checked = oui; e.dispatchEvent(new Event("change", { bubbles: true })); } return Boolean(e); };
const total = j => H().des.totalDe(j ?? {});
const viderCibles = () => { for (const t of game.user.targets) t.setTarget(false, { releaseOthers: false }); };
const cibler = n => jeton(n).setTarget(true, { releaseOthers: true });
/** Un jet de héros par sa fenêtre. `avant` peut retoucher la fenêtre avant de lancer. */
async function jetDe(acteur, opts, type = "opposition", avant = null) {
  const p = H().des.demanderJet(acteur, opts); const d = await fen();
  if (!d) { await p; return [null, null, null]; }
  const vu = { type: [...d.querySelectorAll('input[name="type"]')].find(x => x.checked)?.value, soutien: Number(d.querySelector('[name="soutien"]')?.value ?? 0), options: [...(d.querySelector('select[name="pouvoir"]')?.options ?? [])].map(o => o.textContent.trim() + (o.disabled ? " (x)" : "")) };
  if (type) coche(d.querySelector(`input[name="type"][value="${type}"]`));
  if (avant) await avant(d);
  await att(200); val(d, "lancer"); const j = await p; await att(1200);
  return [j, j ? msg() : null, vu];
}
async function jetPnj(acteur, avant = null) {
  const p = H().des.demanderJetAdversaire(acteur); const d = await fen(); if (!d) { await p; return [null, null]; }
  if (avant) await avant(d); val(d, "lancer"); const j = await p; await att(1200); return [j, j ? msg() : null];
}
async function viser(m, noms) {
  if (!clic(m, '[data-action="hqCible"]')) clic(m, '[data-action="hqCibleCombinee"]'); const d = await fen(); if (!d) return null;
  const vu = { portees: [...d.querySelectorAll(".hq-portee")].map(x => x.textContent.trim()), noms: d.querySelector(".window-content").textContent.replace(/\s+/g, " "), famille: [...d.querySelectorAll('input[name="famille"]')].find(x => x.checked)?.value, radios: d.querySelectorAll('input[type="radio"][name="cible"]').length };
  d.querySelectorAll('input[type="checkbox"][name^="cible_"]').forEach(x => { x.checked = noms.some(n => x.name === "cible_" + jeton(n).id); });
  for (const r of d.querySelectorAll('input[type="radio"][name="cible"]')) if (noms.some(n => r.value === jeton(n).id)) coche(r);
  val(d); await att(1500); return vu;
}
const reacDe = nom => game.messages.contents.filter(m => drapeau(m, "attaque")?.cible.nom === nom && !game.messages.some(x => drapeau(x, "resolution") === drapeau(m, "attaque").id)).at(-1);
const resDe = nom => game.messages.contents.filter(m => drapeau(m, "calcul")?.nom === nom).at(-1);
async function reagir(nom, reaction, avant = null) {
  const m = reacDe(nom); if (!m || !clic(m, `[data-reaction="${reaction}"]`)) return null;
  if (reaction !== "aucune") { const d = await fen(); if (avant) await avant(d); val(d, "lancer"); }
  await att(2600); return game.messages.contents.find(x => drapeau(x, "resolution") === drapeau(m, "attaque").id) ?? null;
}
async function donner(acteur, nom, niveau) {
  const la = acteur.items.find(i => i.name === nom && !drapeau(i, "emprunt")); if (la) { if (la.system.niveau !== niveau) await la.update({ "system.niveau": niveau }); return la; }
  const o = (await game.packs.get("heroique.pouvoirs").getDocuments()).find(d => d.name === nom).toObject(); delete o._id; o.system.niveau = niveau;
  return (await acteur.createEmbeddedDocuments("Item", [o]))[0];
}
async function choisirEtValider(d, nom, valeur, action = "ok") { const c = d?.querySelector(`[name="${nom}"]`); if (c) { c.value = valeur; c.dispatchEvent(new Event("change", { bubbles: true })); } val(d, action); }
async function ouvrirLaScene(premier) {
  if (game.settings.get("heroique", "sceneAction")) return true;
  H().plateau.basculerSceneAction(); const d = await fen(); coche(d?.querySelector(`input[name="vers"][value="${premier.uuid}"]`)); val(d); await att(1500);
  return game.settings.get("heroique", "sceneAction") === true && H().relais.etat().courant === premier.uuid;
}
async function finirLaScene(balafre = null) {
  H().plateau.finir(); let d = await fen(5000); if (!d) return null;
  const rs = [...d.querySelectorAll('input[name="jusque"]')]; coche(rs.find(x => /scene/i.test(x.value)) ?? rs[0]); val(d);
  let vue = null;
  for (let i = 0; i < 5; i++) { const b = await fen(3000); if (!b) break; vue = b.querySelector(".window-title")?.textContent ?? vue;
    if (balafre && b.textContent.includes(balafre.nom)) { const c = b.querySelector('[name="caracteristique"]'); if (c) c.value = balafre.caracteristique; } else coche(b.querySelector('input[name="aucune"]'));
    val(b); await att(900); }
  await att(3000); return vue;
}
const HEROS = ["Larsen", "Le Témoin", "Martingale", "Veilleuse"], PNJ = ["Lieutenant", "Sbire", "Sous-chef", "Super-vilain"];
async function remiseAZero() {
  fermerTout(); viderCibles(); canvas.tokens.releaseAll();
  if (game.settings.get("heroique", "sceneAction")) await finirLaScene();
  for (const n of HEROS) { const a = A(n); await a.finDeScene("scene"); if (a.system.audace.value < a.system.audace.max) await a.update({ "system.audace.value": a.system.audace.max }); const pris = a.items.filter(i => drapeau(i, "emprunt")).map(i => i.id); if (pris.length) await a.deleteEmbeddedDocuments("Item", pris); if (a.system.etats.length || a._source.system.alterations.length) await a.update({ "system.etats": [], "system.alterations": [] }); }
  for (const n of PNJ) { const a = pnj(n); await a.finDeScene("scene"); if (a.system.etats.length || a._source.system.alterations.length) await a.update({ "system.etats": [], "system.alterations": [] }); if (jeton(n).document.hidden) await jeton(n).document.update({ hidden: false }); for (const i of a.items) if (drapeau(i, "vole")) await i.unsetFlag("heroique", "vole"); }
  await att(800);
}
const etape = async (nom, f) => { try { await f(); } catch (e) { T.ok(nom + " (exception)", false, String(e?.stack ?? e).slice(0, 380)); fermerTout(); } };

/* ====================================================================== */
/*  Toute la batterie à un seul poste, en MJ                                */
/* ====================================================================== */
export async function mjSeul() {
  T.r.length = 0; avis.length = 0;
  if (!game.user.isGM) return "À lancer en MJ.";
  const L = A("Larsen"), Te = A("Le Témoin"), Ma = A("Martingale"), V = A("Veilleuse");
  await remiseAZero();
  const balafresDavant = V.items.filter(i => i.type === "balafre").map(i => i.id); if (balafresDavant.length) await V.deleteEmbeddedDocuments("Item", balafresDavant);
  const lt = pnj("Lieutenant"), sb = pnj("Sbire"), sc = pnj("Sous-chef"), sv = pnj("Super-vilain");
  await donner(lt, "Aura", 2); await donner(V, "Miroir", 2); await donner(Te, "Vol de pouvoir", 2); await donner(Te, "Immunité", 2); await donner(Te, "Attaque rapide", 1);
  await donner(Te, "Sorcellerie", 1); await donner(Te, "Duplication de pouvoir", 3); await donner(Te, "Némésis", 2); await donner(Ma, "Champ de force", 2); await att(600);

  await etape("soin", async () => {
    await L.blesser(2); await L.soigner(1); await L.basculerJeton("blessure", { blessure: true }); const e = L.system.energie;
    T.ok("soin : chaque Blessure soignée (bouton, clic droit) devient de l'Énergie Utilisée", e.blessures === 0 && e.utilisee === 2 && e.value === e.max - 2, e);
    await L.debutDeTour(); T.ok("soin : elle redevient Disponible au début du tour", L.system.energie.value === L.system.energie.max);
  });
  await etape("au tchat", async () => {
    const m = await H().pouvoirs.montrer(L.items.getName("Décharge")); await att(700);
    T.ok("au tchat : la Carte part avec son texte et le bouton « Utiliser »", Boolean(li(m)?.querySelector(".hq-carte-objet")) && acts(m).includes("hqUtiliser") && /Niveau 3/.test(txt(m)), txt(m).slice(0, 120));
    const eq = L.items.find(i => i.type === "equipement"); const m2 = eq && await H().pouvoirs.montrer(eq); await att(500);
    T.ok("au tchat : un Équipement aussi", Boolean(m2 && li(m2)?.querySelector(".hq-carte-objet")));
    clic(m, '[data-action="hqUtiliser"]'); const d = await fen(); T.ok("au tchat : « Utiliser » ouvre le jet de la Carte", /Décharge/.test(d?.querySelector(".window-title")?.textContent ?? ""), d?.querySelector(".window-title")?.textContent); val(d, "annuler"); await att(400);
  });
  await etape("statuts", async () => {
    await L.poserEffet({ sorte: "etat", etat: "Paralysé", duree: "Tour (1)" }, { source: "essai", poseur: game.user.id }); await att(900);
    const un = L.statuses.has("hq-paralyse"); await L.update({ "system.etats": [] }); await att(900);
    T.ok("jetons : l'icône d'un État suit la fiche (posé, puis retiré)", un && !L.statuses.has("hq-paralyse"), [un, [...L.statuses]]);
    await L.toggleStatusEffect("hq-aveugle", { active: true }); await att(900); const deux = L.system.etats.some(e => e.nom === "Aveuglé");
    await L.toggleStatusEffect("hq-aveugle", { active: false }); await att(900);
    T.ok("jetons : cocher puis décocher une icône pose puis retire l'État sur la fiche", deux && !L.system.etats.some(e => e.nom === "Aveuglé"), [deux, L.system.etats.map(e => e.nom)]);
  });
  await etape("compendiums", async () => {
    const mac = await game.packs.get("heroique.macros").getDocuments();
    T.ok("macros : 9 macros, chacune appelle une fonction qui existe", mac.length === 9 && mac.every(d => typeof H().macros[d.command.match(/macros\.(\w+)/)?.[1]] === "function"));
    const ja = (await game.packs.get("heroique.aides").getDocuments()).find(j => j.name === "Jouer avec le système");
    T.ok("aides : « Jouer avec le système » et ses six pages", ja?.pages.size === 6, ja?.pages.map(p => p.name));
  });
  await etape("création guidée", async () => {
    let R = A("Recrue d'essai"); if (!R) R = await Actor.implementation.create({ name: "Recrue d'essai", type: "heros", folder: game.folders.find(f => f.name === "Essais de Claude")?.id });
    const vieux = R.items.filter(i => ["origine", "trouble"].includes(i.type)).map(i => i.id); if (vieux.length) await R.deleteEmbeddedDocuments("Item", vieux);
    H().creation.ouvrir(R); await att(1000); const d = document.querySelector(".hq-creation"); const tir = d?.querySelectorAll('[data-creation="tirage"]') ?? [];
    T.ok("création guidée : dix étapes, et le tirage 2D6 proposé pour l'Origine et le Trouble", d?.querySelectorAll(".hq-etape").length >= 10 && tir.length === 2, [d?.querySelectorAll(".hq-etape").length, tir.length]);
    tir[0]?.click(); await att(2500);
    const tire = R.items.filter(i => ["origine", "trouble"].includes(i.type)); const d2 = document.querySelector(".hq-creation");
    T.ok("création guidée : le tirage 2D6 pose l'objet tiré sur la fiche, et la fenêtre se met à jour", tire.length === 1 && d2?.querySelectorAll('[data-creation="tirage"]').length === 1, { tire: tire.map(i => i.type + " " + i.name), reste: d2?.querySelectorAll('[data-creation="tirage"]').length, avis: avis.slice(-2) });
    fermerTout(); await att(400);
  });
  await etape("image et jeton", async () => {
    H().image.ouvrir(Te); await att(1300); const d = document.querySelector(".hq-image");
    T.ok("Image et jeton : la fenêtre s'ouvre aux couleurs du jeu", Boolean(d?.classList.contains("hq-fenetre"))); fermerTout(); await att(400);
  });
  await etape("fiche", async () => {
    await L.sheet.render({ force: true }); await att(1200); const f = L.sheet.element; const tete = f.querySelector(".hq-carte-pouvoir-tete");
    const dt = new DataTransfer(); tete.dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: dt })); let g = {}; try { g = JSON.parse(dt.getData("text/plain")); } catch (e) { /* rien */ }
    T.ok("fiche : boutons « Au tchat », en-tête de Carte qui se glisse avec sa référence, bouton Création", f.querySelectorAll('[data-action="objetTchat"]').length >= 3 && tete.draggable && g.type === "Item" && Boolean(f.querySelector('[data-action="creation"]')), g);
    const dejaLa = game.macros.find(x => x.command.includes(g.uuid) && x.isOwner); if (dejaLa) await dejaLa.delete();
    const n0 = game.macros.size; const libre = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].find(s => !game.user.hotbar[s]); Hooks.call("hotbarDrop", ui.hotbar, g, libre); await att(1200); const mac = game.macros.contents.at(-1);
    T.ok("macros : une Carte déposée sur la barre devient un raccourci de son jet", game.macros.size === n0 + 1 && mac.command.includes(g.uuid) && game.user.hotbar[libre] === mac.id);
    if (game.macros.size === n0 + 1) await mac.delete(); await L.sheet.close();
  });
  await etape("effet", async () => {
    viderCibles(); cibler("Sbire"); await att(300); const p = H().effets.poser(L.items.getName("Paralysie"), 0); const d = await fen(); val(d); await p; await att(1500); const m = game.messages.contents.filter(x => drapeau(x, "pose")).at(-1);
    T.ok("effet : « Paralysé » sur le Sbire ciblé, son icône sur le jeton, la croix au plateau, le bouton sur la carte", sb.system.etats.some(e => e.nom === "Paralysé") && sb.statuses.has("hq-paralyse") && acts(m).includes("hqFinEffet") && Boolean(document.querySelector('[data-geste="finEffet"]')), [sb.system.etats.map(e => e.nom), [...sb.statuses], acts(m)]);
    clic(m, '[data-action="hqFinEffet"]'); await att(1500);
    T.ok("effet : « Mettre fin à l'effet » retire l'État et l'icône", !sb.system.etats.length && !sb.statuses.has("hq-paralyse") && drapeau(m, "pose").fini === true); viderCibles();
  });
  await etape("relais et attaque", async () => {
    T.ok("relais : la scène d'action s'ouvre, le MJ désigne Larsen", await ouvrirLaScene(L), H().relais.etat());
    await L.sheet.render({ force: true }); await att(900); L.sheet.changeTab?.("combat", "fiche"); await att(400);
    T.ok("fiche : en scène d'action, « Le relais ouvre le tour » remplace « Début de tour »", !L.sheet.element.querySelector('[data-action="debutDeTour"]') && Boolean(L.sheet.element.querySelector(".hq-note-tour"))); await L.sheet.close();
    const [j, m] = await jetDe(L, { pouvoir: L.items.getName("Décharge") });
    T.ok("jet : Décharge en opposition, 9D6, 1 Énergie", j?.reserve === 9 && L.system.energie.utilisee === 1 && acts(m).includes("hqCombiner"), j && [j.reserve, L.system.energie.utilisee]);
    const vu = await viser(m, ["Sous-chef"]);
    T.ok("visée : portée de chaque jeton, portée de la Carte, famille cochée d'avance", vu?.portees.length >= 6 && /Portée de Décharge/.test(vu.noms) && Boolean(vu.famille), vu);
    const res = await reagir("Sous-chef", "aucune"); const c = drapeau(res, "calcul");
    T.ok("résolution : sans Réaction, le Sous-chef subit les Blessures de l'attaque ; tombé, l'icône « Hors de combat » arrive", c?.subies === Math.max(0, c.attaque) && sc.system.energie.blessures === Math.min(3, c.subies) && sc.system.energie.horsDeCombat === sc.statuses.has("hq-hors"), [c?.attaque, c?.subies, total(j), j?.reussites, sc.system.energie]);
    const au = L.system.audace.value; clic(res, '[data-action="hqExceptionnelleDegats"]'); await att(1800); const c2 = drapeau(game.messages.get(res.id), "calcul");
    T.ok("Réussite Exceptionnelle sur les dégâts : moitié en plus, 1 Point d'Audace, puis un seul par Tour de Groupe", c2.exceptionnelle && c2.potentielles === c.nettes + Math.ceil(c.nettes / 2) && L.system.audace.value === au - 1 && /déjà dépensé/.test(H().des.refusAudace(L)), c2);
    H().relais.passer(); const d = await fen(); const choix = [...d.querySelectorAll('input[name="vers"]')].map(x => x.value); coche(d.querySelector(`input[name="vers"][value="${lt.uuid}"]`)); val(d); await att(1500);
    T.ok("relais : Larsen passe au Lieutenant ; ni lui-même ni un hors de combat n'étaient proposés", H().relais.etat().courant === lt.uuid && !choix.includes(L.uuid) && choix.includes(sc.uuid) === !sc.system.energie.horsDeCombat, choix.length);
  });
  await etape("Miroir", async () => {
    const [j, m] = await jetPnj(lt); await viser(m, ["Veilleuse"]); const a = drapeau(reacDe("Veilleuse"), "attaque");
    const res = await reagir("Veilleuse", "miroir"); const c = drapeau(res, "calcul"); const rip = game.messages.contents.filter(x => drapeau(x, "attaque")?.riposte).at(-1);
    const jm = game.messages.contents.filter(x => drapeau(x, "jet")?.type === "reaction").at(-1); const ren = total(drapeau(jm, "jet")) > 0 ? Math.min(2, a.total) : 0;
    T.ok("Miroir : bouton sur la carte, test en Réaction, la résolution retire ce qui est renvoyé", a.cible.miroir === 2 && c?.defense === ren && drapeau(V, "miroir") === true, { c, ren });
    if (ren) { const b0 = lt.system.energie.blessures; T.ok("Miroir : l'attaquant reçoit « lui renvoie n dégâts Physiques »", drapeau(rip, "attaque").total === ren && /lui renvoie \d dégâts? Physiques/.test(txt(rip)), txt(rip).slice(0, 120)); await reagir("Lieutenant", "aucune"); T.ok("Miroir : les dégâts renvoyés le blessent", lt.system.energie.blessures === b0 + ren, lt.system.energie); }
  });
  await etape("Aura", async () => {
    await L.debutDeTour(); const [j, m] = await jetDe(L, { competence: "bagarre" }); await viser(m, ["Lieutenant"]); const res = await reagir("Lieutenant", "aucune");
    T.ok("Aura : après un coup de Bagarre, la carte du résultat propose les 2D6", drapeau(res, "calcul")?.aura?.niveau === 2 && acts(res).includes("hqAura"), acts(res));
    const n0 = game.messages.size; clic(res, '[data-action="hqAura"]'); await att(3000); const ja = game.messages.contents.slice(n0).find(x => drapeau(x, "jet")?.titre === "Aura"); const rip = game.messages.contents.slice(n0).find(x => drapeau(x, "attaque")?.riposte); const t = total(drapeau(ja, "jet"));
    T.ok("Aura : 2D6 sans Compétence ni coût ; avec des réussites, Larsen reçoit ses dégâts Énergétiques ; une seule fois", drapeau(ja, "jet")?.reserve === 2 && (t > 0 ? drapeau(rip, "attaque")?.total === t && drapeau(rip, "attaque").famille === "dissipation" : !rip) && drapeau(game.messages.get(res.id), "calcul").aura.faite && !acts(res).includes("hqAura"), { t, rip: drapeau(rip, "attaque") && [drapeau(rip, "attaque").total, drapeau(rip, "attaque").famille], faite: drapeau(game.messages.get(res.id), "calcul").aura });
    if (rip) await reagir("Larsen", "aucune");
  });
  await etape("Immunité et Attaque rapide", async () => {
    const im = Te.items.getName("Immunité"); await H().pouvoirs.declencher(im); await H().pouvoirs.declencher(im); await att(900);
    T.ok("Immunité : deux activations au niveau 2, l'État « Immunisé »", drapeau(im, "charges") === 2 && Te.system.etats.some(e => e.nom === "Immunisé"));
    const p = H().pouvoirs.declencher(im); const d = await fen(); val(d, "blessure"); await p; await att(900);
    T.ok("Immunité : épuisée, 1 Blessure la recharge", drapeau(im, "charges") === 0 && Te.system.energie.blessures === 1, Te.system.energie);
    const [j, m1] = await jetDe(Te, { pouvoir: Te.items.getName("Attaque rapide") });
    T.ok("Attaque rapide : « coup 1 sur 2 » et le bouton du coup suivant", drapeau(m1, "jet")?.rapide?.max === 2 && acts(m1).includes("hqCoupSuivant"), acts(m1));
    clic(m1, '[data-action="hqCoupSuivant"]'); const d2 = await fen(); val(d2, "lancer"); await att(2500); const m2 = msg();
    T.ok("Attaque rapide : le second coup à part, plus de bouton ensuite", drapeau(m2, "jet")?.rapide?.n === 2 && !acts(m1).includes("hqCoupSuivant") && !acts(m2).includes("hqCoupSuivant"));
  });
  await etape("Vol de pouvoir", async () => {
    const aura = lt.items.getName("Aura"); viderCibles(); canvas.tokens.releaseAll(); jeton("Lieutenant").control({ releaseOthers: true }); await att(300);
    const p = H().pouvoirs.declencher(Te.items.getName("Vol de pouvoir")); const d = await fen(); val(d); await p; await att(1800); const copie = Te.items.find(i => drapeau(i, "emprunt")?.vole);
    T.ok("Vol de pouvoir : jeton sélectionné, l'Aura vient au niveau 2 et s'éteint chez sa victime", copie?.system.niveau === 2 && drapeau(aura, "vole")?.niveaux === 2 && H().regles.niveauDe(lt, aura) === 0, [copie?.name, aura.flags?.heroique]);
    const pa = H().des.demanderJetAdversaire(lt); const da = await fen(); const opts = [...(da.querySelector('select[name="objet"]')?.options ?? [])].map(o => o.textContent); val(da, "annuler"); await pa;
    await lt.sheet.render({ force: true }); await att(1100); lt.sheet.changeTab?.("pouvoirs", "fiche"); await att(400); const enc = lt.sheet.element.querySelector(".hq-encart.alerte");
    T.ok("Vol de pouvoir : la Carte éteinte n'est plus proposée au jet ; la fiche dit « volée par Le Témoin », bouton du MJ", !opts.some(o => /Aura/.test(o)) && /Volée par Le Témoin/.test(enc?.textContent ?? "") && Boolean(enc.querySelector('[data-action="restituer"]')), opts);
    enc?.querySelector('[data-action="restituer"]')?.click(); await att(1800); await lt.sheet.close();
    T.ok("Vol de pouvoir : « Lui rendre » (MJ) retire la copie au voleur et rend ses niveaux à la victime", !Te.items.some(i => drapeau(i, "emprunt")) && !drapeau(aura, "vole") && H().regles.niveauDe(lt, aura) === 2);
    canvas.tokens.releaseAll();
  });
  await etape("Sorcellerie", async () => {
    const so = Te.items.getName("Sorcellerie"); const prendre = async nom => { const p = H().pouvoirs.declencher(so); const d = await fen(); const s = d.querySelector('select[name="source"]'); const o = [...s.options].find(x => x.textContent.trim().startsWith(nom)); s.value = o.value; val(d); await p; await att(1500); };
    await prendre("Vol"); const un = Te.items.filter(i => drapeau(i, "emprunt")?.par === so.id).map(i => i.name + " " + i.system.niveau);
    await prendre("Télékinésie"); const deux = Te.items.filter(i => drapeau(i, "emprunt")?.par === so.id).map(i => i.name + " " + i.system.niveau);
    T.ok("Sorcellerie : le pouvoir choisi vient au niveau de la Carte ; un seul à la fois", un.length === 1 && /\(Sorcellerie\) 1$/.test(un[0]) && deux.length === 1 && /^Télékinésie/.test(deux[0]) && drapeau(so, "charges").length === 2, [un, deux, drapeau(so, "charges")]);
    avis.length = 0; await prendre("Invisibilité");
    T.ok("Sorcellerie : au niveau 1, deux pouvoirs par Scène, le troisième est refusé", avis.some(a => /Déjà 2 pouvoirs/.test(a)) && Te.items.filter(i => drapeau(i, "emprunt")?.par === so.id).length === 1, avis);
  });
  await etape("Duplication", async () => {
    const du = Te.items.getName("Duplication de pouvoir"); const copier = async (cible, nom) => { viderCibles(); cibler(cible); await att(300); const p = H().pouvoirs.declencher(du); const d = await fen(); const s = d.querySelector('select[name="source"]'); const o = [...s.options].find(x => x.textContent.trim().startsWith(nom)); s.value = o.value; val(d); await p; await att(1500); };
    const miens = () => Te.items.filter(i => drapeau(i, "emprunt")?.par === du.id).map(i => i.name.split(" (")[0] + " " + i.system.niveau).sort();
    await copier("Larsen", "Paralysie"); await copier("Larsen", "Décharge"); const deux = miens();
    avis.length = 0; await copier("Larsen", "Augmentation"); const refus = avis.some(a => /déjà répartis/.test(a));
    T.ok("Duplication : 3 niveaux répartis entre les pouvoirs de Larsen (Paralysie 2, Décharge 1), le suivant est refusé", deux.join() === "Décharge 1,Paralysie 2" && refus && L.items.getName("Décharge").system.niveau === 3, [deux, avis]);
    await copier("Veilleuse", "Guérison");
    T.ok("Duplication : copier quelqu'un d'autre efface les copies précédentes", miens().join() === "Guérison 2", miens()); viderCibles();
  });
  await etape("Némésis", async () => {
    viderCibles(); cibler("Larsen"); await att(300); const p = H().effets.poser(Te.items.getName("Némésis"), 0); const d = await fen(); val(d); await p; await att(1500);
    const niv = ["Décharge", "Paralysie", "Augmentation de capacité"].map(n => H().regles.niveauDe(L, L.items.getName(n)));
    avis.length = 0; const nul = await H().des.demanderJet(L, { pouvoir: L.items.getName("Paralysie") });
    T.ok("Némésis : les Cartes de Larsen perdent 2 niveaux (3, 2, 1 deviennent 1, 0, 0) ; une Carte éteinte n'ouvre plus de jet", niv.join() === "1,0,0" && nul === null && avis.some(a => /éteinte/.test(a)), [niv, avis]);
    await L.debutDeTour(); const pj = H().des.demanderJet(L, { competence: "athletisme" }); const dj = await fen(); const opts = [...dj.querySelector('select[name="pouvoir"]').options].map(o => o.textContent.trim() + (o.disabled ? " (x)" : "")); val(dj, "annuler"); await pj;
    T.ok("Némésis : dans la fenêtre de jet, Décharge est au niveau 1 et les Cartes éteintes sont grisées", opts.some(o => /Décharge · niveau 1 \(\+1D6\)$/.test(o)) && opts.filter(o => /éteinte \(x\)$/.test(o)).length === 2, opts);
    const m = game.messages.contents.filter(x => drapeau(x, "pose")).at(-1); clic(m, '[data-action="hqFinEffet"]'); await att(1500);
    T.ok("Némésis : l'effet fini, les Cartes retrouvent leur niveau", H().regles.niveauDe(L, L.items.getName("Paralysie")) === 2); viderCibles();
  });
  await etape("chance et Coopération", async () => {
    const ch = Ma.items.getName("Contrôle des probabilités"); const [js, ms] = await jetDe(Ma, { competence: "tactique" }, "simple"); clic(ms, '[data-action="hqSoutien"]'); await att(1200); const t0 = total(drapeau(ms, "jet"));
    const p = H().pouvoirs.declencher(ch); const d = await fen(); const opts = [...d.querySelector('select[name="jet"]').options].map(o => o.value); await choisirEtValider(d, "jet", ms.id); await p; await att(1500); const j2 = drapeau(game.messages.get(ms.id), "jet");
    T.ok("Contrôle des probabilités : +1 réussite sur un jet donné en soutien, palier dépensé", opts.includes(ms.id) && j2.chance === 1 && total(j2) === t0 + 1 && drapeau(ch, "charges")?.["1"] === 1 && /\+1 par Contrôle des probabilités/.test(txt(ms)), [j2.chance, drapeau(ch, "charges")]);
    avis.length = 0; await H().pouvoirs.declencher(ch); T.ok("Contrôle des probabilités : au niveau 1, un seul palier par Scène", avis.some(a => /tous les paliers/.test(a)));
    await L.debutDeTour(); const [jm, mm, vu] = await jetDe(L, { competence: "tactique" }, "");
    T.ok("Coopération : la fenêtre du meneur s'ouvre en Coopération avec les réussites du soutien ; repris, il ne sert plus", vu?.type === "cooperation" && vu.soutien === t0 + 1 && jm?.soutiens.length === 1 && !H().des.soutiensEnAttente().length, [vu, jm?.soutiens]);
  });
  await etape("Action Combinée et Actions spéciales", async () => {
    await V.debutDeTour(); await Te.debutDeTour(); const [j1, m1] = await jetDe(V, { competence: "bagarre" }); clic(m1, '[data-action="hqCombiner"]'); await att(1500); let d = await fen(700); if (d) { val(d, "yes"); await att(900); }
    const [j2, m2] = await jetDe(Te, { competence: "bagarre" }); clic(m2, '[data-action="hqCombiner"]'); d = await fen(1500); if (d) val(d, "yes"); await att(1800);
    const mK = game.messages.contents.filter(x => drapeau(x, "combinee")).at(-1); const k = drapeau(mK, "combinee"); const tot = H().regles.totalCombine(H().combat.jetsCombines(k.id)).total;
    T.ok("Action Combinée : deux jets, la carte commune les additionne", H().combat.jetsCombines(k.id).length === 2 && tot === total(j1) + total(j2) && txt(mK).includes(String(tot)), [tot, total(j1), total(j2)]);
    const vu = await viser(mK, ["Super-vilain"]); const a = drapeau(reacDe("Super-vilain"), "attaque");
    T.ok("Action Combinée : une seule cible (boutons radio), le total commun", vu?.radios >= 4 && a?.total === tot && a.combinee === k.id, [vu?.radios, a?.total]);
    const u0 = sv.system.energie.utilisee, ac0 = sv.system.actions.value; const res = await reagir("Super-vilain", "reserve", async dd => { coche(dd.querySelector('input[name="legende"]')); await att(200); });
    T.ok("Réaction de légende : le Super-vilain réagit sans payer d'Énergie, 1 Action spéciale en moins", Boolean(res) && sv.system.actions.value === ac0 - 1 && sv.system.energie.utilisee + sv.system.energie.blessures === u0 + drapeau(res, "calcul").subies, { u0, ac: [ac0, sv.system.actions.value], e: sv.system.energie, c: drapeau(res, "calcul") });
    // Second souffle : un adversaire blessé, de l'Énergie Utilisée, une Action spéciale
    await lt.finDeScene("scene"); await lt.debutDeTour(); await jetPnj(lt); await jetPnj(lt); await L.debutDeTour(); const [j3, m3] = await jetDe(L, { competence: "athletisme" }); await m3.update({ "flags.heroique.jet": { ...drapeau(m3, "jet"), reussites: 1, explosions: 0, audace: false, coup: null } }); await att(500); await viser(m3, ["Lieutenant"]); const r2 = await reagir("Lieutenant", "aucune");
    const e0 = { ...lt.system.energie }, a0 = lt.system.actions.value; const aSouffle = acts(r2).includes("hqSpeciale:souffle");
    clic(r2, '[data-speciale="souffle"]'); await att(1800);
    T.ok("Second souffle : proposé au MJ après une Blessure ; il rend de l'Énergie au Lieutenant pour 1 Action spéciale", aSouffle && lt.system.actions.value === a0 - 1 && lt.system.energie.value > e0.value, { aSouffle, e0, e: lt.system.energie, a: [a0, lt.system.actions.value], acts: acts(r2) });
    // Dernier rempart
    const e = sv.system.energie; if (!e.horsDeCombat) await sv.blesser(Math.max(0, e.max - e.blessures - 1)); await Ma.debutDeTour(); let r3 = null;
    for (let i = 0; i < 3 && !sv.system.energie.horsDeCombat; i++) { const [j, m] = await jetDe(Ma, { competence: "bagarre" }); if (!j) break; await viser(m, ["Super-vilain"]); r3 = await reagir("Super-vilain", "aucune"); }
    const ac1 = sv.system.actions.value; const aRempart = r3 && acts(r3).includes("hqSpeciale:rempart"); if (r3) clic(r3, '[data-speciale="rempart"]'); await att(1800);
    T.ok("Dernier rempart : le Super-vilain tombé reste debout avec 1 Énergie, 1 Action spéciale en moins", aRempart && !sv.system.energie.horsDeCombat && sv.system.energie.value === 1 && sv.system.actions.value === ac1 - 1 && !sv.statuses.has("hq-hors"), { aRempart, e: sv.system.energie, ac: [ac1, sv.system.actions.value] });
  });
  await etape("Champ de force", async () => {
    await Ma.debutDeTour(); viderCibles(); canvas.tokens.releaseAll(); const p = H().effets.poser(Ma.items.getName("Champ de force"), 0); const d = await fen(); coche(d.querySelector('input[name="cible_soi"]')); const n = d.querySelector('input[type="number"]'); if (n) { n.value = 2; n.dispatchEvent(new Event("change", { bubbles: true })); } val(d); await p; await att(1200);
    const d2 = await fen(900); if (d2) { const n2 = d2.querySelector('input[type="number"], select'); if (n2) { n2.value = 2; n2.dispatchEvent(new Event("change", { bubbles: true })); } val(d2); await att(1500); }
    const bulle = Ma._source.system.alterations.find(a => a.cible === "bouclier");
    T.ok("Champ de force : 2 Énergies font 2 points de bouclier", bulle?.valeur === 2 && Ma.system.energie.utilisee >= 2, [bulle, Ma.system.energie]);
    await lt.debutDeTour(); const [j, m] = await jetPnj(lt); await viser(m, ["Martingale"]); const res = await reagir("Martingale", "aucune"); const c = drapeau(res, "calcul");
    T.ok("Champ de force : la bulle arrête les dégâts point pour point", c?.absorbees === Math.min(2, c.potentielles), c);
  });
  await etape("Balafre et fin de Scène", async () => {
    await V.blesser(20); await att(800);
    T.ok("surplus : Veilleuse hors de combat, surplus noté, icône sur son jeton", V.system.energie.horsDeCombat && drapeau(V, "surplus") > 0 && V.statuses.has("hq-hors"));
    const vue = await finirLaScene({ nom: "Veilleuse", caracteristique: "presence" }); const bal = V.items.filter(i => i.type === "balafre");
    T.ok("Balafre : proposée au MJ en fin de Scène, elle se pose sur la fiche de Veilleuse", /Balafre/.test(vue ?? "") && bal.length === 1 && bal[0].system.caracteristique === "presence", [vue, bal.map(b => b.system.caracteristique)]);
    T.ok("fin de Scène : Énergie rendue, icônes parties, comptes par Scène à zéro, pouvoirs reproduits rendus", !game.settings.get("heroique", "sceneAction") && V.system.energie.value === V.system.energie.max && !V.statuses.has("hq-hors") && drapeau(Ma.items.getName("Contrôle des probabilités"), "charges") == null && drapeau(Te.items.getName("Sorcellerie"), "charges") == null && !Te.items.some(i => drapeau(i, "emprunt")?.scene), { reste: Te.items.filter(i => drapeau(i, "emprunt")).map(i => i.name) });
    if (bal.length) await V.deleteEmbeddedDocuments("Item", bal.map(b => b.id));
  });
  await remiseAZero();
  return T.bilan() + (avis.filter(a => a.startsWith("error")).length ? "\nerreurs affichées : " + avis.filter(a => a.startsWith("error")).join(" | ") : "");
}

/* ====================================================================== */
/*  À plusieurs postes : MJ, Joueur 1 (Larsen), Joueur 4 (Veilleuse)        */
/*  Ordre : mjOuvre, j1Attaque, mjReagit, j4Soigne, j1Mene, j4Rejoint,      */
/*          j1Vise, mjLegende, j4Miroir, mjFerme                            */
/* ====================================================================== */
const PAS = {
  async mjOuvre() {
    await remiseAZero(); await donner(pnj("Lieutenant"), "Aura", 2); await donner(A("Veilleuse"), "Miroir", 2);
    T.ok("à trois : le MJ, Joueur 1 et Joueur 4 sont connectés ensemble", ["Gamemaster", "Joueur 1", "Joueur 4"].every(n => game.users.getName(n)?.active), game.users.filter(u => u.active).map(u => u.name));
    await jeton("Sbire").document.update({ hidden: true });
    T.ok("MJ : il ouvre la scène d'action et désigne Larsen", await ouvrirLaScene(A("Larsen")));
  },
  async j1Attaque() {
    const L = A("Larsen"); await att(600);
    T.ok("Joueur 1 : c'est à Larsen ; le PNJ caché n'est pas sur sa table", H().relais.etat().courant === L.uuid && !jeton("Sbire")?.visible);
    const [j, m] = await jetDe(L, { pouvoir: L.items.getName("Décharge") }); await viser(m, ["Lieutenant"]); const r = reacDe("Lieutenant");
    T.ok("PJ → PNJ : sa Décharge vise le Lieutenant ; la carte « doit réagir » n'a pas de bouton pour lui", Boolean(j) && Boolean(r) && !acts(r).some(a => a.startsWith("hqReagir")), acts(r));
    viderCibles(); cibler("Sous-chef"); await att(300); const p = H().effets.poser(L.items.getName("Paralysie"), 0); const d = await fen(); val(d); await p; await att(4000); const mp = game.messages.contents.filter(x => drapeau(x, "pose")?.poseur === game.user.id).at(-1);
    T.ok("PJ → PNJ : « Paralysé » posé sur le Sous-chef par le poste du MJ ; sa carte garde « Mettre fin à l'effet »", pnj("Sous-chef").system.etats.some(e => e.nom === "Paralysé") && acts(mp).includes("hqFinEffet") && !/Effet terminé/.test(txt(mp)), [pnj("Sous-chef").system.etats.map(e => e.nom), acts(mp)]); viderCibles();
    H().relais.passer(); const dp = await fen(); const noms = [...dp.querySelectorAll('input[name="vers"]')].map(x => x.closest("label")?.textContent.replace(/\s+/g, " ").trim()); coche(dp.querySelector(`input[name="vers"][value="${A("Veilleuse").uuid}"]`)); val(dp); await att(3000);
    T.ok("PJ → PJ : Larsen passe le relais à Veilleuse (écrit par le MJ) ; le PNJ caché ne lui était pas proposé", H().relais.etat().courant === A("Veilleuse").uuid && !noms.some(n => /Sbire/.test(n)), noms);
  },
  async mjReagit() {
    await att(600); const lt = pnj("Lieutenant"); const res = await reagir("Lieutenant", "aucune");
    T.ok("MJ : il résout l'attaque du joueur, le Lieutenant est blessé", drapeau(res, "calcul")?.subies > 0 && lt.system.energie.blessures > 0, drapeau(res, "calcul"));
    T.ok("MJ : il voit l'État posé par le joueur, et le relais chez Veilleuse", pnj("Sous-chef").system.etats.some(e => e.nom === "Paralysé") && pnj("Sous-chef").statuses.has("hq-paralyse") && H().relais.etat().courant === A("Veilleuse").uuid);
    await A("Larsen").blesser(2);
  },
  async j4Soigne() {
    const V = A("Veilleuse"), L = A("Larsen"); await att(600);
    T.ok("Joueur 4 : le relais venu de Joueur 1 est chez Veilleuse", H().relais.etat().courant === V.uuid && V.isOwner && !L.isOwner);
    const e0 = { ...L.system.energie }; const gu = V.items.getName("Guérison"); viderCibles(); cibler("Larsen"); await att(300); const p = H().effets.poser(gu, gu.system.effets.findIndex(e => e.sorte === "soin")); const d = await fen(); val(d); await p; await att(3500); const e1 = L.system.energie;
    T.ok("PJ → PJ : Veilleuse soigne Larsen (fiche écrite par le MJ) ; les Blessures soignées deviennent de l'Énergie Utilisée", e1.blessures < e0.blessures && e1.utilisee === e0.utilisee + e0.blessures - e1.blessures && e1.value === e0.value, [e0, e1]); viderCibles();
    const [j, m] = await jetDe(V, { competence: "psychologie" }, "simple"); clic(m, '[data-action="hqSoutien"]'); await att(1500);
    T.ok("Joueur 4 : son jet est donné en soutien", H().des.soutiensEnAttente().some(s => s.id === m.id));
    H().relais.passer(); const dp = await fen(); coche(dp.querySelector(`input[name="vers"][value="${A("Le Témoin").uuid}"]`)); val(dp); await att(3000);
    T.ok("PJ : Veilleuse passe le relais à son tour", H().relais.etat().courant === A("Le Témoin").uuid && H().relais.etat().joues.includes(V.uuid));
  },
  async j1Mene() {
    const L = A("Larsen"); await att(600); const res = resDe("Lieutenant"); const c = drapeau(res, "calcul"); const au = L.system.audace.value;
    T.ok("Joueur 1 : la carte du résultat lui offre la Réussite Exceptionnelle, pas les Actions spéciales", acts(res).includes("hqExceptionnelleDegats") && !acts(res).some(a => a.startsWith("hqSpeciale")), acts(res));
    clic(res, '[data-action="hqExceptionnelleDegats"]'); await att(3200); const c2 = drapeau(game.messages.get(res.id), "calcul");
    T.ok("PJ → MJ : sa Réussite Exceptionnelle est appliquée par le poste du MJ", c2.exceptionnelle && c2.potentielles === c.nettes + Math.ceil(c.nettes / 2) && L.system.audace.value === au - 1, c2);
    T.ok("PJ : il voit son soin (Énergie Utilisée) sur sa fiche", L.system.energie.blessures === 0 && L.system.energie.utilisee >= 2, L.system.energie);
    await L.debutDeTour(); const promisAvant = H().des.soutiensEnAttente().reduce((t, x) => t + x.reussites, 0); const [jm, mm, vu] = await jetDe(L, { competence: "psychologie" }, "");
    const promisInutile = H().des.soutiensEnAttente().reduce((t, x) => t + x.reussites, 0);
    T.ok("PJ ↔ PJ : Larsen mène la Coopération avec le soutien de Veilleuse (un soutien sans réussite ne donne rien)", promisAvant > 0 ? vu?.type === "cooperation" && vu.soutien === promisAvant && jm?.soutiens.length === 1 : vu?.type === "simple", [promisAvant, vu?.type, vu?.soutien, jm?.soutiens]);
    const [j2, m2] = await jetDe(L, { competence: "bagarre" }); clic(m2, '[data-action="hqCombiner"]'); await att(1500); const d = await fen(700); if (d) { val(d, "yes"); await att(900); }
    T.ok("PJ ↔ PJ : Larsen annonce une Action Combinée", Boolean(drapeau(game.messages.get(m2.id), "jet").combinee));
  },
  async j4Rejoint() {
    const V = A("Veilleuse"); await att(600); await V.debutDeTour(); const [j, m] = await jetDe(V, { competence: "bagarre" }); clic(m, '[data-action="hqCombiner"]'); const d = await fen(1500); if (d) val(d, "yes"); await att(2500);
    const mK = game.messages.contents.filter(x => drapeau(x, "combinee")).at(-1); const k = drapeau(mK, "combinee");
    T.ok("PJ ↔ PJ : Veilleuse se joint à l'Action Combinée ; la carte commune compte deux jets, sans bouton de visée pour elle", H().combat.jetsCombines(k.id).length === 2 && !acts(mK).includes("hqCibleCombinee"), acts(mK));
  },
  async j1Vise() {
    await att(600); const mK = game.messages.contents.filter(x => drapeau(x, "combinee")).at(-1); const k = drapeau(mK, "combinee"); const tot = H().regles.totalCombine(H().combat.jetsCombines(k.id)).total;
    const vu = await viser(mK, ["Super-vilain"]); const a = drapeau(reacDe("Super-vilain"), "attaque");
    T.ok("PJ ↔ PJ : Larsen vise le Super-vilain avec le total commun ; le PNJ caché ne lui est pas proposé", a?.total === tot && a.combinee === k.id && !/Sbire/.test(vu?.noms ?? ""), [a?.total, tot]);
  },
  async mjLegende() {
    await att(600); const sv = pnj("Super-vilain"), sb = pnj("Sbire"); const ac0 = sv.system.actions.value, u0 = sv.system.energie.utilisee;
    const res = await reagir("Super-vilain", "reserve", async d => { coche(d.querySelector('input[name="legende"]')); await att(200); });
    T.ok("MJ : Réaction de légende contre l'Action Combinée des joueurs (sans payer, 1 Action spéciale)", Boolean(res) && sv.system.actions.value === ac0 - 1 && sv.system.energie.utilisee + sv.system.energie.blessures === u0 + drapeau(res, "calcul").subies, [sv.system.energie, sv.system.actions]);
    await A("Veilleuse").debutDeTour(); const [j, m] = await jetPnj(sb); await viser(m, ["Veilleuse"]);
    T.ok("MJ → PJ : le PNJ caché attaque Veilleuse, jet caché d'office", j?.cache === true && drapeau(reacDe("Veilleuse"), "attaque")?.secret === true);
  },
  async j4Miroir() {
    await att(600); const V = A("Veilleuse"); const r = reacDe("Veilleuse"); const a = drapeau(r, "attaque");
    T.ok("MJ → PJ : Veilleuse reçoit « Une attaque le vise », sans le nom du PNJ caché, avec son Miroir", /Une attaque/.test(txt(r)) && !/Sbire/.test(li(r).innerHTML) && acts(r).includes("hqReagir:miroir"), txt(r).slice(0, 100));
    const res = await reagir("Veilleuse", "miroir"); const c = drapeau(res, "calcul"); const rip = game.messages.contents.filter(x => drapeau(x, "attaque")?.riposte).at(-1);
    await att(1500); const vus = game.messages.contents.slice(-6).filter(x => x.visible).map(x => li(x)?.innerHTML ?? "").join(" ");
    T.ok("PJ : aucune des dernières cartes qu'elle voit ne nomme le PNJ caché", !/Sbire/.test(vus));
    T.ok("PJ → PNJ caché : son Miroir renvoie des dégâts ; la carte du renvoi ne nomme pas le PNJ caché pour elle", /Miroir/.test(c?.comment ?? "") && (c.defense > 0 ? drapeau(rip, "attaque")?.total === c.defense && !/Sbire/.test(li(rip)?.innerHTML ?? "") && /Son agresseur doit réagir/.test(txt(rip)) : true), [c?.comment, rip && txt(rip).slice(0, 100)]);
  },
  async mjFerme() {
    await att(600); const sb = pnj("Sbire"); const r = reacDe("Sbire");
    if (r) { await reagir("Sbire", "aucune"); T.ok("MJ : les dégâts renvoyés par le Miroir de la joueuse blessent le Sbire caché", sb.system.energie.blessures > 0, sb.system.energie); }
    T.ok("MJ : la carte des Blessures du PNJ caché n'est chuchotée qu'au MJ", !r || resDe("Sbire")?.whisper.length > 0, resDe("Sbire")?.whisper);
    const vue = await finirLaScene(); await remiseAZero();
    T.ok("MJ : fin de Scène, la table est remise en ordre", !game.settings.get("heroique", "sceneAction") && HEROS.every(n => A(n).system.energie.value === A(n).system.energie.max) && !jeton("Sbire").document.hidden);
  }
};
export async function pas(nom) {
  T.r.length = 0; avis.length = 0;
  try { await PAS[nom](); } catch (e) { T.ok(nom + " (exception)", false, String(e?.stack ?? e).slice(0, 380)); fermerTout(); }
  return T.bilan();
}
