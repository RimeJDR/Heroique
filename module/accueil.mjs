/**
 * Les messages d’accueil d’un monde neuf. Foundry les écrit une seule fois, au premier lancement d’un monde vide, à partir de ses textes « NUE ».
 * Le fichier de langue du système donne ces textes en français : un monde créé ensuite reçoit donc ses deux messages en français.
 * Ce module s’occupe des mondes qui les ont déjà reçus en anglais : au chargement, le MJ les réécrit en français, une fois pour toutes.
 */

/** Le titre anglais de chacun des deux messages, tel que Foundry l’a écrit : c’est à lui qu’on reconnaît un message resté en anglais. */
export const TITRES_ANGLAIS = { debut: "Getting Started", inviter: "Inviting Your Players" };

/** Les textes de chaque message, dans l’ordre où Foundry les pose : le titre, les paragraphes, puis le rappel du bas. */
export const TEXTES = {
  debut: { titre: "NUE.FirstLaunchHeader", corps: ["NUE.FirstLaunchBody", "NUE.FirstLaunchKB"], pied: "NUE.FirstLaunchHint" },
  inviter: { titre: "NUE.FirstLaunchInvite", corps: ["NUE.FirstLaunchInviteBody", "NUE.FirstLaunchTroubleshooting"], pied: "NUE.FirstLaunchHint" }
};

/** Lequel des deux messages d’accueil est-ce ? Une chaîne vide : ce n’en est pas un, ou il n’est plus en anglais. Du calcul pur. */
export function sorteDAccueil(contenu) {
  const titre = String(contenu ?? "").match(/<h3 class="nue">([^<]*)<\/h3>/)?.[1]?.trim() ?? "";
  return Object.keys(TITRES_ANGLAIS).find(sorte => TITRES_ANGLAIS[sorte] === titre) ?? "";
}

/** Le contenu d’un message d’accueil, bâti comme Foundry le bâtit, avec les textes que rend « loc ». Du calcul pur. */
export function contenuDAccueil(sorte, loc) {
  const textes = TEXTES[sorte];
  if (!textes) return "";
  return `<h3 class="nue">${loc(textes.titre)}</h3>${textes.corps.map(cle => `<p class="nue">${loc(cle)}</p>`).join("")}<footer class="nue">${loc(textes.pied)}</footer>`;
}

/**
 * Les messages à réécrire : [{ _id, content }]. Du calcul pur.
 * Rien ne bouge tant que la traduction n’est pas chargée : un titre rendu tel quel, ou encore en anglais, laisse tout en place.
 * @param {Array<{id: string, content: string, flags: object}>} messages
 * @param {(cle: string) => string} loc
 */
export function traductions(messages, loc) {
  const sortie = [];
  for (const message of messages ?? []) {
    if (!message?.flags?.core?.nue) continue;
    const sorte = sorteDAccueil(message.content);
    if (!sorte) continue;
    const titre = loc(TEXTES[sorte].titre);
    if (!titre || titre === TEXTES[sorte].titre || titre === TITRES_ANGLAIS[sorte]) continue;
    sortie.push({ _id: message.id, content: contenuDAccueil(sorte, loc) });
  }
  return sortie;
}

/** Réécrit en français les messages d’accueil restés en anglais. Seul le MJ actif le fait, pour qu’ils ne soient écrits qu’une fois. Renvoie le nombre de messages traduits. */
export async function traduire() {
  if (!game.user?.isGM || !game.users?.activeGM?.isSelf) return 0;
  const maj = traductions(game.messages?.contents ?? [], cle => game.i18n.localize(cle));
  if (maj.length) await ChatMessage.implementation.updateDocuments(maj);
  return maj.length;
}
