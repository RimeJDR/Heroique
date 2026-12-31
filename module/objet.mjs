import { ID } from "./config.mjs";
import { filtrer } from "./droits.mjs";

/** Un objet d'Héroïque. */
export default class ObjetHeroique extends Item {

  /** Sur la fiche d'un héros validé par le MJ, un joueur n'ajoute, ne retire et ne construit plus rien. */
  get surFicheFigee() {
    return this.parent?.documentName === "Actor" && this.parent.figee === true;
  }

  /** Un consommable arrive plein : autant d'usages que son niveau. @override */
  async _preCreate(donnees, options, utilisateur) {
    if ((await super._preCreate(donnees, options, utilisateur)) === false) return false;
    // Un achat d'XP ajoute lui-même la Carte ou l'Équipement acheté, même sur une fiche validée.
    if (this.surFicheFigee && options?.[ID]?.achat !== true) { ui.notifications.warn(`La fiche de ${this.parent.name} est validée : une Carte ou un objet s'y ajoute en dépensant des XP, ou par le MJ.`); return false; }
    if (this.type === "equipement" && this.system.categorie === "consommable" && !foundry.utils.hasProperty(donnees, "system.usages")) {
      this.updateSource({ "system.usages": this.system.niveau });
    }
  }

  /** Le niveau et les effets d'un objet se construisent : sur une fiche validée, ils sont au MJ, sauf achat d'XP. @override */
  async _preUpdate(changements, options, utilisateur) {
    if ((await super._preUpdate(changements, options, utilisateur)) === false) return false;
    if (!this.surFicheFigee) return;
    const retires = filtrer(changements, { objet: true, validee: true, mj: Boolean(utilisateur?.isGM), achat: options?.[ID]?.achat === true });
    if (retires.length) ui.notifications.warn(`La fiche de ${this.parent.name} est validée : seul le MJ change le niveau ou les effets de ${this.name}.`);
  }

  /** @override */
  async _preDelete(options, utilisateur) {
    if ((await super._preDelete(options, utilisateur)) === false) return false;
    if (this.surFicheFigee) { ui.notifications.warn(`La fiche de ${this.parent.name} est validée : c'est le MJ qui en retire une Carte ou un objet.`); return false; }
  }
}
