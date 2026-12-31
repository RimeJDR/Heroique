import { ID, etatNomme, survit } from "./config.mjs";
import { filtrer } from "./droits.mjs";
import { DonneesAdversaire } from "./models/acteurs.mjs";

/** Un acteur d'Héroïque : ses jetons d'Énergie se dépensent, reviennent et se bloquent en Blessures. */
export default class ActeurHeroique extends Actor {

  get estHeros() { return this.type === "heros"; }
  get estAdversaire() { return this.type === "adversaire"; }

  /** Un PNJ que les joueurs ne voient pas : il a des jetons sur la scène, et le MJ les a tous cachés. */
  get cacheAuxJoueurs() {
    if (!this.estAdversaire) return false;
    const jetons = this.token ? [this.token] : (this.getActiveTokens?.(false, true) ?? []);
    return jetons.length > 0 && jetons.every(jeton => jeton.hidden);
  }

  /** Un adversaire neuf prend les valeurs de sa fiche type ; un héros lie son jeton à sa fiche ; un Quartier Général se lit par tous. @override */
  async _preCreate(donnees, options, utilisateur) {
    if ((await super._preCreate(donnees, options, utilisateur)) === false) return false;
    const maj = {};
    if (this.type === "heros") Object.assign(maj, { "prototypeToken.actorLink": true, "prototypeToken.disposition": 1, "prototypeToken.sight.enabled": true });
    // Les barres d'Énergie des jetons : celles des héros se voient de tous au survol, celles des adversaires du MJ seulement.
    const modes = CONST.TOKEN_DISPLAY_MODES;
    if (!this.prototypeToken.displayBars) maj["prototypeToken.displayBars"] = this.type === "adversaire" ? modes.OWNER_HOVER : modes.HOVER;
    if (!this.prototypeToken.displayName) maj["prototypeToken.displayName"] = modes.HOVER;
    if (this.type === "adversaire" && !foundry.utils.hasProperty(donnees, "system.rang")) Object.assign(maj, DonneesAdversaire.valeursDuRang("sbire"));
    // Un Quartier Général est le bien de tout le groupe : sauf choix contraire à la création, tous les joueurs peuvent le lire.
    if (this.type === "qg" && !foundry.utils.hasProperty(donnees, "ownership.default")) maj["ownership.default"] = CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER;
    if (!foundry.utils.isEmpty(maj)) this.updateSource(maj);
  }

  /** La fiche validée par le MJ : le joueur la joue, il ne la construit plus. Vrai pour un joueur seulement. */
  get figee() {
    return this.type === "heros" && this.system.validee === true && !game.user.isGM;
  }

  /** Un joueur n'écrit pas ce qui est au MJ : les champs réservés sont retirés de sa mise à jour. @override */
  async _preUpdate(changements, options, utilisateur) {
    if ((await super._preUpdate(changements, options, utilisateur)) === false) return false;
    const retires = filtrer(changements, { type: this.type, validee: this._source.system.validee === true, mj: Boolean(utilisateur?.isGM), achat: options?.[ID]?.achat === true });
    if (retires.length) ui.notifications.warn(retires.some(c => c.startsWith("system.xp") || c === "system.reserve") ? "Les XP sont donnés par le MJ." : `La fiche de ${this.name} est validée : seul le MJ change ses attributs. Ils progressent en dépensant des XP.`);
  }

  /** Dépense de l'Énergie Disponible. Hors Réaction, un héros la compte dans son tour (Plafond d'Audace). */
  async depenser(n, { reaction = false } = {}) {
    n = Math.max(0, Math.trunc(n));
    if (!n) return this;
    const e = this.system.energie;
    const maj = { "system.energie.utilisee": e.utilisee + Math.min(n, e.value) };
    if (this.estHeros && !reaction) maj["system.depense"] = this.system.depense + n;
    return this.update(maj);
  }

  /**
   * Début du tour actif : l'Énergie Utilisée revient, hors Blessures, et le compte du tour repart de zéro.
   * Les États qui devaient finir avec le tour précédent s'effacent ; ceux qui durent un tour finiront avec celui-ci.
   * @returns {Promise<string[]>} Les rappels des dégâts continus (Enflammé, Noyade, Empoisonné).
   */
  async debutDeTour() {
    const maj = { "system.energie.utilisee": 0 };
    if (this.estHeros) maj["system.depense"] = 0;
    // Le Miroir se recharge au début de son tour.
    if (this.getFlag(ID, "miroir")) maj[`flags.${ID}.miroir`] = false;
    // Les effets comptés en tours vieillissent d'un tour : ceux qui devaient finir s'effacent, ceux à un tour finiront avec celui-ci.
    const vieillir = liste => {
      const reste = [];
      for (const effet of liste) {
        if (effet.finit) continue;
        const tours = /^Tour \((\d+)\)$/.exec(effet.duree);
        if (!tours) reste.push({ ...effet });
        else if (Number(tours[1]) <= 1) reste.push({ ...effet, finit: true });
        else reste.push({ ...effet, duree: `Tour (${Number(tours[1]) - 1})` });
      }
      return reste;
    };
    const etats = vieillir(this._source.system.etats);
    maj["system.etats"] = etats;
    maj["system.alterations"] = vieillir(this._source.system.alterations);
    let numero = 1;
    try { numero = game.settings.get(ID, "tourDeGroupe"); } catch (erreur) { /* réglage pas encore lisible */ }
    maj[`flags.${ID}.tour`] = { numero, quand: Date.now() };
    await this.update(maj);
    return etats.map(e => etatNomme(e.nom)).filter(e => e?.continu).map(e => `${e.nom} : ${e.continu}`);
  }

  /** Chaque Blessure subie bloque un jeton : d'abord l'Énergie Utilisée, puis la Disponible. */
  async blesser(n = 1) {
    const e = this.system.energie;
    const voulu = Math.max(0, Math.trunc(n) || 0);
    const pris = Math.min(voulu, e.max - e.blessures);
    // Le surplus : des Blessures subies alors qu'il ne restait plus d'Énergie à bloquer. Pour un héros, il compte pour la Balafre.
    const surplus = this.estHeros ? voulu - pris : 0;
    if (!pris && !surplus) return this;
    const maj = {};
    if (pris) Object.assign(maj, { "system.energie.blessures": e.blessures + pris, "system.energie.utilisee": Math.max(0, e.utilisee - pris) });
    if (surplus) maj[`flags.${ID}.surplus`] = (this.getFlag(ID, "surplus") ?? 0) + surplus;
    return this.update(maj);
  }

  /** Guérir par un pouvoir ou un objet : chaque Blessure guérie redevient de l'Énergie Utilisée. */
  async guerir(n = 1) {
    const e = this.system.energie;
    n = Math.max(0, Math.min(Math.trunc(n) || 0, e.blessures));
    if (!n) return this;
    return this.update({ "system.energie.blessures": e.blessures - n, "system.energie.utilisee": e.utilisee + n });
  }

  /** Soigner à la main (clic droit sur un jeton, bouton de la fiche) : comme toute guérison, la Blessure redevient de l'Énergie Utilisée, pas Disponible. */
  async soigner(n = 1) {
    return this.guerir(n);
  }

  /**
   * Fin de Scène : toute l'Énergie revient, Blessures comprises, les Motivations peuvent resservir et les États s'effacent.
   * Fin de Séance : le Coup spécial est de nouveau prêt. Fin de scénario : les Points d'Audace reviennent.
   * @param {"scene"|"seance"|"scenario"} [jusque]
   */
  async finDeScene(jusque = "scene") {
    // Avec la Scène finissent aussi le surplus de dégâts (la Balafre se décide juste avant), les retours d'Immortalité et le Point d'Audace du Tour de Groupe.
    const maj = { "system.energie.utilisee": 0, "system.energie.blessures": 0, [`flags.${ID}.tour`]: { numero: 0, quand: 0 }, [`flags.${ID}.surplus`]: 0, [`flags.${ID}.retours`]: 0, [`flags.${ID}.audaceTour`]: null, [`flags.${ID}.miroir`]: false };
    maj["system.etats"] = this._source.system.etats.filter(e => survit(e.duree, jusque));
    maj["system.alterations"] = this._source.system.alterations.filter(a => survit(a.duree, jusque));
    if (this.estHeros) {
      maj["system.depense"] = 0;
      for (const cle of Object.keys(this.system.motivations)) maj[`system.motivations.${cle}.invoquee`] = false;
      if (jusque === "scenario") maj["system.audace.value"] = this.system.audace.max;
    }
    if (this.estAdversaire) maj["system.actions.value"] = this.system.actions.max;
    await this.update(maj);
    // Le Coup spécial d'un héros revient en fin de Séance ; celui d'un Super-vilain, à chaque Scène.
    if (jusque !== "scene" || this.estAdversaire) {
      const cartes = this.items.filter(i => i.type === "pouvoir" && i.system.coupSpecial.utilise).map(i => ({ _id: i.id, "system.coupSpecial.utilise": false }));
      if (cartes.length) await this.updateEmbeddedDocuments("Item", cartes);
    }
    // Ce qui se compte par Scène repart de zéro (Immunité, paliers de chance, Cartes reproduites), et les Cartes reproduites pour la Scène s'en vont.
    const comptes = this.items.filter(i => i.type === "pouvoir" && i.flags?.[ID]?.charges != null && !i.flags[ID].emprunt?.scene).map(i => ({ _id: i.id, [`flags.${ID}.-=charges`]: null }));
    if (comptes.length) await this.updateEmbeddedDocuments("Item", comptes);
    const reproduites = this.items.filter(i => i.flags?.[ID]?.emprunt?.scene).map(i => i.id);
    if (reproduites.length) await this.deleteEmbeddedDocuments("Item", reproduites);
    return this;
  }

  /**
   * Pose un effet sur cette fiche : un État (qui ne se cumule pas : subi de nouveau, sa durée repart) ou une altération.
   * @param {object} effet   { sorte, etat, cible, valeur, quand, duree, nom }
   * @param {object} origine { source, objet, poseur } : d'où il vient, pour pouvoir le révoquer.
   */
  async poserEffet(effet, origine = {}) {
    // Un soin ne laisse rien sur la fiche : il agit, et c'est tout.
    if (effet.sorte === "soin") return this.guerir(effet.valeur);
    const marque = { id: foundry.utils.randomID(), source: origine.source ?? "", objet: origine.objet ?? "", poseur: origine.poseur ?? "" };
    if (effet.sorte === "etat") {
      const etats = this._source.system.etats.filter(e => e.nom !== effet.etat);
      return this.update({ "system.etats": [...etats, { nom: effet.etat, duree: effet.duree || "Tour (1)", finit: false, ...marque }] });
    }
    // Une même source ne cumule pas deux fois la même altération sur la même capacité : la nouvelle remplace l'ancienne.
    const alterations = this._source.system.alterations.filter(a => !(marque.objet && a.objet === marque.objet && a.cible === effet.cible));
    return this.update({ "system.alterations": [...alterations, { nom: effet.nom ?? "", cible: effet.cible, valeur: Math.trunc(effet.valeur) || 0, quand: effet.quand ?? "", duree: effet.duree || "Scène", finit: false, ...marque }] });
  }

  /** Révoque un effet posé sur cette fiche, d'après son identifiant, ou à défaut son rang dans la liste. */
  async revoquer(sorte, { id = "", i = -1 } = {}) {
    const champ = sorte === "etat" ? "etats" : "alterations";
    const liste = this._source.system[champ].filter((e, rang) => (id ? e.id !== id : rang !== Number(i)));
    return this.update({ [`system.${champ}`]: liste });
  }

  /** Prend son tour : l'Énergie revient, et les dégâts continus de ses États sont rappelés dans le tchat (au MJ seul pour un PNJ caché). */
  async commencerSonTour({ cache = this.cacheAuxJoueurs } = {}) {
    const rappels = await this.debutDeTour();
    if (rappels.length) {
      const echappe = foundry.utils.escapeHTML;
      await ChatMessage.implementation.create({
        speaker: ChatMessage.implementation.getSpeaker({ actor: this }),
        ...(cache ? { whisper: game.users.filter(u => u.isGM).map(u => u.id) } : {}),
        content: `<div class="hq-carte" style="--c:#FF9F1C"><header class="hq-carte-tete"><span class="hq-carte-titres"><span class="hq-carte-titre">Début de tour</span><span class="hq-carte-sous">${echappe(this.name)} · États</span></span></header><div class="hq-carte-corps">${rappels.map(r => `<div class="hq-carte-detail">${echappe(r)}</div>`).join("")}</div></div>`
      });
    }
    return this;
  }

  /** A-t-il déjà pris son tour dans ce Tour de Groupe ? Et quand : le dernier servi est celui qui joue. */
  tourJoue(numero) {
    const tour = this.getFlag(ID, "tour");
    return tour?.numero === numero ? tour.quand : 0;
  }

  /**
   * Un clic sur un jeton d'Énergie : Disponible devient Utilisée, Utilisée redevient Disponible.
   * Avec `blessure`, le jeton se bloque en Blessure, ou une Blessure se soigne : elle redevient de l'Énergie Utilisée.
   */
  async basculerJeton(etat, { blessure = false } = {}) {
    const e = this.system.energie;
    if (blessure) return etat === "blessure" ? this.soigner(1) : this.blesser(1);
    if (etat === "disponible" && e.value > 0) return this.update({ "system.energie.utilisee": e.utilisee + 1 });
    if (etat === "utilisee" && e.utilisee > 0) return this.update({ "system.energie.utilisee": e.utilisee - 1 });
    if (etat === "blessure") return this.soigner(1);
    return this;
  }

  /** Dépense ou rend un Point d'Audace. */
  async audace(delta) {
    if (!this.estHeros) return this;
    const a = this.system.audace;
    return this.update({ "system.audace.value": Math.max(0, Math.min(a.max, a.value + delta)) });
  }

  /** Les jetons d'Énergie, un par un, pour un gabarit. */
  get jetons() {
    const e = this.system.energie;
    return [
      ...Array.from({ length: e.value }, () => ({ etat: "disponible", nom: "Disponible" })),
      ...Array.from({ length: e.utilisee }, () => ({ etat: "utilisee", nom: "Utilisée" })),
      ...Array.from({ length: e.blessures }, () => ({ etat: "blessure", nom: "Blessure" }))
    ];
  }
}
