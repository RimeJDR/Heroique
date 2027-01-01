# Héroïque : système pour Foundry VTT (V14)

Super-Héroïque (Héroïque), le jeu de rôle de super-héros de Rime. Tout est en français.

## Version 0.17.2

Trois textes illisibles corrigés dans l'interface, trouvés en passant en revue les onglets, les réglages et les fiches :

- **Onglet « Scènes »** : les noms des scènes, noirs sur fond sombre, sont maintenant blancs cernés de noir.
- **Tchat** : « À : … » sur les messages chuchotés se lit sur l'en-tête noir.
- **Gestion des modules** : les étiquettes de version jaunes sont écrites à l'encre.

## Version 0.17.1

Mise au pas des livres, suite : deux endroits du système suivaient encore l'ancien ordre d'action par blocs.

- **Écran du MJ** (compendium) : les quatre volets sont ceux de l'écran à jour. « Ordre d'action » décrit l'Initiative Transmise, le tableau des blocs a disparu, et Désorienté comme les consommables disent la même chose que le livre.
- **Centre de Crise et Analyse Tactique** (module de QG) : il a l'effet du livre. Une fois par combat, au début d'un Tour de Groupe, l'équipe choisit elle-même le héros qui agit en premier.

## Version 0.17.0

**Les neuf cartes en scènes.** Nouveau compendium « Cartes en scènes », rangé dans « Réservé au MJ » : Planète Terre, Concordia, Havre-Neuf, Stalgorod, Port Liberty, Pindroma, Euphorialis, Koush et Remnant.

- Pour s'en servir : glisser une carte du compendium dans l'onglet « Scènes », puis l'activer. On peut y poser des jetons et des notes.
- Chaque scène est **à l'échelle de sa carte** : l'outil de mesure donne des kilomètres (des mètres à Remnant), à peu près, comme la barre « Environ » dessinée sur la carte.
- Pas de grille ni de brouillard : toute la table voit la carte entière.

## Version 0.16.0

**L'univers est dans le système.** Nouveau compendium « Univers », ouvert aux joueurs comme au MJ, avec trois journaux :

- **Univers** : le monde de 2050 en huit pages (En bref, Chronologie, Le monde en 2050, Les surhumains, Les grandes organisations, La loi en Eurasia, Havre-Neuf, Le Journal d'un Jumper), avec la carte du monde et celle de Havre-Neuf.
- **Journal d'un Jumper** : le cahier complet, onze pages, de « Première page » à « Dernière page », présenté comme un texte tapé à la machine.
- **Atlas** : les neuf cartes en pleine page (Planète Terre, Concordia, Havre-Neuf, Stalgorod, Port Liberty, Pindroma, Euphorialis, Koush, Remnant). Le MJ peut montrer chacune aux joueurs depuis le journal.

Le texte est celui des livres, mot pour mot.

## Version 0.15.1

- **Sommaire des journaux lisible** : dans tous les journaux (livre de règles, aides de jeu), les titres des pages s'écrivaient en clair sur le papier clair et ne se voyaient pas. Ils sont maintenant à l'encre, et la page ouverte est en jaune sur noir.

## Version 0.15.0

**Le livre de règles est dans le système.** Nouveau compendium « Livre de règles », ouvert aux joueurs comme au MJ : un journal par chapitre (I. Les Règles, II. Options de Personnage, III. Les Combats, IV. Créer un héros, V. L'Expérience et l'Évolution, Annexe), une page par section, et dans chaque page le plan du livre (1_, a)…) dans la marge du journal.

- Le texte est celui du livre du 31 décembre, mot pour mot : Initiative Transmise, consommables, Blessure soignée, Centre de Crise.
- Les codes du livre sont gardés : mots-clés en bleu, exemples en orangé, encadrés « En résumé », tableaux, et le pentagone des Caractéristiques.
- Le journal se refait depuis le livre (`Heroique_V7.docx`) : quand le livre change, le compendium suit.

## Version 0.14.4

Mise au pas des livres (31 décembre) : le système ne change pas de comportement, seuls des textes de compendium suivent les livres mis à jour.

- **Miroir** : la Carte dit maintenant ce que le système fait déjà. Le renvoi réussit dès la première réussite ; « sans aucune réussite à votre test, vous le prenez de plein fouet ».
- **Aide du Vol de pouvoir** : la phrase sur la victime (ses niveaux volés lui reviennent à la fin de l'effet) est dans le compendium « aides ».

## Version 0.14.3

Corrections venues de la seconde vérification en direct, à trois postes (MJ et deux joueurs connectés ensemble) :

- **Action Combinée laissée ouverte** : annoncée puis jamais visée, elle restait ouverte une demi-heure, et les jets suivants s'y ajoutaient. Elle ne vaut plus que pour le Tour de Groupe où elle a été annoncée (dix minutes hors scène d'action), et un héros n'y verse qu'un jet.
- **PNJ caché et dégâts renvoyés** : quand un Miroir ou une Aura renvoyait des dégâts à un PNJ caché, la carte « doit réagir » le nommait aux joueurs. Elle dit maintenant « Son agresseur doit réagir », le nom restant au MJ, et la carte de ses Blessures ne part plus que chez le MJ.
- **Aura** : sans famille de dégâts notée sur la Carte, ses dégâts sont Énergétiques (ils prenaient la famille de l'attaque reçue).
- **Contrôle des probabilités** : il peut peser aussi sur un jet donné en soutien.

**Outil de vérification en direct** : `essais/direct.mjs`. Le système ne le charge jamais de lui-même. Dans la console (F12) d'un poste connecté au monde, `const E = await import("/systems/heroique/essais/direct.mjs"); await E.mjSeul();` rejoue en MJ toute la batterie (55 contrôles, environ trois minutes) sur les fiches du dossier « Essais de Claude », puis remet la table en ordre. Les pas à plusieurs postes (`E.pas("mjOuvre")`, `E.pas("j1Attaque")`…) sont listés dans le fichier.

## Version 0.14.2

Corrections venues de la vérification en direct dans Foundry (31 décembre) :

- **Coopération** : quand un jet donné « en soutien » attend, la fenêtre de jet du héros suivant s'ouvre d'elle-même en Coopération (elle restait sur « Simple », avec les réussites du soutien déjà comptées mais inutilisées).
- **Dégâts renvoyés** (Miroir, Aura) : la carte dit « lui renvoie 2 dégâts Physiques ».
- **« Mettre fin à l'effet » pour un joueur** : quand un joueur posait un effet sur la fiche d'un autre (écrite par le poste du MJ), sa carte « Posé sur… » concluait trop tôt « Effet terminé » et perdait son bouton. Elle attend maintenant que l'effet soit arrivé.

## Version 0.14.1

- **Vol de pouvoir, côté victime** : la Carte volée perd d'elle-même les niveaux pris, tant que dure le vol (« Carte éteinte » si tout est pris : plus de jet avec elle). Elle les retrouve dès que le voleur rend la Carte, en vole une autre, ou la perd. C'est le poste du MJ qui écrit sur la fiche de la victime : il faut un MJ connecté. Sur la fiche de la victime, le MJ a un bouton « Lui rendre ».
- **La cible d'un vol ou d'une copie** : le jeton ciblé (touche T), ou à défaut le jeton sélectionné.

## Version 0.14.0

**Toutes les Cartes sont jouables depuis la fiche, et huit de plus ont leur règle jouée par le système.** Le compendium des Cartes de Pouvoir et les aides changent : relancer le monde.

Le socle, pour chaque Carte et chaque Équipement :

- **« Au tchat »** : un bouton sur chaque Carte et chaque Équipement des fiches envoie son texte dans le tchat (manifestation, description, ce que permet le niveau, portée, Coup spécial, Restriction), avec le bouton « Utiliser » pour qui dirige le personnage. La Carte d'un PNJ caché ne part que chez le MJ.
- **Les dés de la Carte dans n'importe quel test** : la ligne « Carte de Pouvoir » de la fenêtre de jet ajoute son niveau en D6 à tout test, Réaction comprise. C'était déjà en place, c'est maintenant dit dans les aides.

Les Cartes à règle propre (encart « joué par le système » sur la fiche) :

- **Aura** : qui touche le porteur subit autant de D6 que le niveau, sans Compétence ni coût. La carte du résultat le propose après une attaque au Contact ; le bouton de la fiche sert quand c'est lui qui saisit.
- **Miroir** : un bouton « Miroir » sur la carte « doit réagir », une fois par Tour de Groupe (il revient au début de son tour). Test de la Carte en Réaction : avec au moins une réussite, l'attaquant reçoit jusqu'à autant de dégâts que le niveau et le porteur ne garde que le reste ; sans réussite, tout passe.
- **Némésis** : son effet « Pouvoirs éteints » retire autant de niveaux à toutes les Cartes de la cible pendant un tour. Une Carte à 0 est « éteinte » : plus de jet avec elle. Le contrecoup d'un échec reste au MJ.
- **Immunité** : autant d'activations par Scène que le niveau, l'État « Immunisé » pour un tour ; épuisée, un Point d'Audace ou une Blessure la recharge.
- **Attaque rapide** : après chaque coup, « Coup suivant (2 sur 3) » sur la carte du jet : un coup de plus par niveau, chacun avec son jet et son Énergie.
- **Contrôle des probabilités** : « Tordre la chance » ajoute ou retire des réussites à un jet du tchat, selon les paliers du livre ; tout revient à chaque Scène.
- **Sorcellerie, Duplication de pouvoir, Vol de pouvoir** : la Carte choisie vient sur la fiche, au niveau permis, avec ses propres boutons ; « Rendre » la retire. Pour copier ou voler, cibler d'abord le personnage touché (touche T). Les Cartes reproduites par Sorcellerie partent à la fin de la Scène. 
- **Une Carte de votre cru** peut reprendre l'un de ces mécanismes : onglet « Effets » de la Carte, « Mécanisme joué par le système ».

Les autres Cartes (mouvement, perception, transformations…) n'ont pas de chiffres dans leur texte : elles se jouent par leur test, avec leurs dés, et leur texte au tchat.

## Version 0.13.1

- **Un point soigné revient en Énergie Utilisée**, jamais en Disponible : c'était déjà le cas des soins par pouvoir ou objet, c'est maintenant vrai aussi du soin à la main (clic droit sur une Blessure, bouton « − » des Blessures sur la fiche, plateau).

## Version 0.13.0

**Les règles de combat qui manquaient, et les automatismes qui vont avec.** Deux compendiums changent (« Aides de jeu », « Cartes de Pouvoir ») et un nouveau arrive (« Macros du jeu ») : il faut relancer le monde, F5 ne suffit pas.

Les suites d'un jet (boutons sous la carte du tchat) :

- **Réussite Exceptionnelle** : sur un test réussi, 1 Point d'Audace. Sur une attaque qui blesse, le bouton est sur la carte du résultat : réussites nettes plus leur moitié (arrondie au supérieur), avant la Résistance ; les Blessures en plus se posent seules.
- **Un seul Point d'Audace par Tour de Groupe** en scène d'action : le système refuse le second.
- **S'opposer** : sur un test en opposition, l'adversaire lance le sien depuis la carte ; les totaux se comparent.
- **En soutien** : un jet donné en soutien attend le meneur de la Coopération, dont la fenêtre de jet reprend les réussites en D6.
- **Action Combinée** : un héros l'annonce depuis son jet, ses alliés s'y joignent depuis le leur. Une carte commune tient le total ; une seule cible ; le Coup spécial double d'abord les réussites de son auteur, puis celles des alliés jusqu'à son niveau.
- **Coup spécial** : la réussite du Point d'Audace est doublée elle aussi, comme le dit le livre.

Blessures :

- **Portées** : la fenêtre « Choisir la cible » indique la portée de chaque jeton (Contact, Proche, Moyenne, Lointaine) et rappelle celle de la Carte. C'est une indication, rien n'est interdit. Deux réglages du monde fixent les distances (6 et 12 cases d'avance ; 0 pour ne rien afficher).
- **Famille de dégâts** : celle de la Carte est cochée d'avance.
- **Champ de force** : poser l'effet de la Carte demande combien d'Énergie changer en points de bouclier ; la bulle arrête les dégâts point pour point, avant la Résistance, et se vide.
- **Immortalité** : la carte du résultat propose « Se relever », autant de fois par Scène que le niveau de la Carte, au prix indiqué par la Carte.
- **Hors de combat** : les effets que le personnage maintenait sur les autres cessent.
- **Balafre** : la fiche note le surplus de Blessures. À la fin de la Scène, pour chaque héros encore hors de combat après un surplus, le MJ choisit la Caractéristique et la nature : la Balafre se pose sur la fiche. Une Caractéristique à 0 met le héros hors de combat.

Scène d'action :

- **Le relais ouvre le tour** : le bouton « Début de tour » des fiches ne sert plus qu'en dehors des scènes d'action.
- **Désorienté** : ne reçoit le relais qu'en dernier dans son camp.
- **États visibles** : sous chaque héros du plateau, avec la croix pour y mettre fin (MJ, ou joueur qui a posé l'effet). Sur les jetons, chaque État a son icône, et « Hors de combat » aussi ; cocher une icône dans le menu du jeton pose ou retire l'État sur la fiche.
- **PNJ caché** : la carte « doit réagir » ne nomme plus l'attaquant aux joueurs.

Adversaires :

- **Avec quoi ?** : le jet de réserve peut se faire avec une Carte ou un Équipement de la fiche : son nom, sa portée, sa famille de dégâts et ses effets suivent.
- **Coup spécial du Super-vilain** : une fois par Scène, sur une Carte de niveau 3 ou plus.
- **Actions spéciales** : « Réaction de légende » dans la fenêtre de jet ; « Dernier rempart » et « Second souffle » sur la carte du résultat, pour le MJ.

Création et raccourcis :

- **Création guidée** : sur une fiche de héros non validée, le bouton « Création n/10 » ouvre les dix étapes du livre, avec ce qui reste à dépenser, les dépassements en alerte, et le tirage 2D6 de l'Origine et du Trouble. La fenêtre se met à jour pendant qu'on remplit la fiche.
- **Macros du jeu** : un compendium de neuf macros à glisser sur la barre du bas (jet de Compétence, Esquive, Parade, Encaisser, passer le relais, création guidée, image et jeton ; pour le MJ, scène d'action et fin de Scène). Une Carte ou un Équipement glissé de la fiche sur la barre devient un raccourci de son jet.
- **Aides de jeu** : un journal « Jouer avec le système » résume le relais, les suites d'un jet, les Blessures et Balafres, la création et les macros.

Ce qui reste à la main : Aura, Miroir, Némésis, Immunité et les Cartes surtout narratives (leur texte laisse trop de choix pour un automatisme sûr) ; le suivi de combat de Foundry n'est pas utilisé, le relais le remplace.

## Version 0.12.0

**« Image et jeton » fait partie du système** : le module du même nom n'est pas à installer dans un monde Héroïque.

- **Ouvrir la fenêtre** : un clic sur le portrait d'une fiche (héros, adversaire, Quartier Général), ou la ligne « Image et jeton » du menu d'en-tête de la fiche. Deux tuiles : l'image de la fiche, et l'image du jeton.
- **Changer une image** : un clic sur une image ouvre le choix d'image de Foundry ; un fichier glissé depuis l'ordinateur sur une tuile, ou directement sur le portrait de la fiche, la remplace. L'image d'un prétiré est dans le dossier du système, où Foundry interdit l'envoi : le choix s'ouvre alors dans le dossier des images.
- **Cadrer** : maintenir le clic dans le cadre déplace l'image ; la molette ou le curseur règle sa taille, de 20 à 400 %. Le bouton à la flèche la remet à sa place.
- **Jeton rond** : le jeton est découpé en rond sur un fond pastel, avec un contour aux couleurs du jeu (cyan d'avance pour un héros, rouge pour un hostile, jaune pour un neutre, noir pour un jeton secret).
- **Jeton en miroir** : l'image du jeton est retournée de gauche à droite. Le même miroir est dans le menu du jeton (clic droit sur un jeton de la scène, bouton aux deux flèches), pour le MJ et pour le joueur du personnage.
- **« Appliquer »** : rien ne change avant ce bouton. La fiche, le jeton modèle et les jetons déjà posés prennent alors leurs images.
- **Maj + clic sur le portrait** : le simple choix d'un fichier pour l'image de la fiche, comme avant.
- **Où vont les images** : les images glissées dans `assets/heroique`, les images cadrées et les jetons ronds dans `assets/heroique/cadrages`, sous le nom de la fiche. L'image de départ n'est jamais touchée. Le dossier se change dans les réglages du monde (« Dossier des images des fiches et des jetons »).
- **Qui peut le faire** : le MJ, et le joueur qui dirige le personnage, fiche validée ou non. Foundry ne donne d'origine aux joueurs ni le droit de choisir un fichier ni celui d'en envoyer : le MJ les coche dans « Configurer les permissions utilisateur », aux lignes « Parcourir l'explorateur de fichiers » (choisir) et « Télécharger des fichiers » (glisser un fichier, cadrer, jeton rond). Sans aucun des deux, un clic sur le portrait le dit au joueur.

## Version 0.11.2

- **Mettre fin à un effet** : la carte « Posé sur… » du tchat porte le bouton « Mettre fin à l'effet », pour celui qui l'a posé et pour le MJ. Un clic le retire de toutes les fiches touchées et l'annonce. C'est la sortie des effets qui durent « tant que la cause dure » ou « jusqu'à révocation », qui survivent aux fins de Scène et de Séance.
- **Tableau des PNJ** : chaque État, chaque altération posée y porte une croix, le MJ y met fin sans ouvrir la fiche.
- **Fin de Scène, de Séance, de scénario** : le bandeau rappelle les effets sans fin qui restent en place, et sur qui.
- Rappel : la durée se choisit au moment de poser l'effet (« Pour combien de temps ? »), et un effet se retire aussi par sa croix sur la fiche touchée (onglet Combat) ou sur la Carte qui le maintient (« Maintenu en ce moment »).

## Version 0.11.1

Corrections trouvées en jouant dans Foundry, avec le MJ et quatre comptes de joueurs.

- **Achats d'XP** : un Équipement, une nouvelle Carte, un niveau de Carte ou un Coup spécial étaient donnés sans retirer les XP dès le second achat d'une même session. Chaque achat est de nouveau payé.
- **Plateau d'Énergie chez un joueur** : le portrait des héros des autres joueurs s'affichait en grand et étirait le tableau. Toutes les lignes ont la même taille.
- **Jet caché** : il l'est tout à fait. Foundry annonçait encore aux joueurs « jet de dés privé » ; ils ne voient plus rien.
- **PNJ caché** : son nom ne sort plus dans le tchat des joueurs quand il reçoit, passe le relais ou ouvre un Tour de Groupe (le bandeau complet va au MJ seul) ; son jet est caché d'office, sans changer la case « jets cachés » des autres PNJ.
- **Demandes des joueurs au poste du MJ** (relais, effets, versement au QG) : le MJ retient l'expéditeur que le serveur lui donne, plus celui que le message annonce.
- **Quartier Général créé à la main** : lisible par tous les joueurs d'office, comme celui que le premier versement crée.
- Une erreur sans conséquence dans la console à l'ouverture des fenêtres « Choisir la cible », « Passer le relais » et « Finir ».

## Version 0.11.0

- **Fiches** : héros en sept onglets, adversaire en trois, Quartier Général en deux, et une fiche par objet (Carte de Pouvoir, Équipement, Origine, Trouble, Restriction, Contrepartie, Module, Action spéciale, Balafre).
- **Jets** : un clic sur une Compétence ouvre la fenêtre de jet. Les 6 explosent, la carte part dans le tchat, l'Énergie se dépense. Test simple, en opposition, en Coopération ou en Réaction.
- **Combat enchaîné** : « Choisir la cible » sur la carte d'un jet, la cible choisit sa Réaction, les Blessures se posent après la Résistance.
- **Scène d'action, au relais** (`module/relais.mjs`) : le MJ désigne le premier à agir sur un panneau où figurent tous les héros et tous les PNJ de la scène. À la fin de son tour, celui qui joue passe le relais à qui il veut, héros ou PNJ, pourvu qu'il n'ait pas encore joué dans ce Tour de Groupe ; celui-ci joue aussitôt (son Énergie Utilisée revient). Quand tous ont joué, le dernier à avoir reçu le relais ouvre le Tour de Groupe suivant et joue donc deux fois de suite. Le bouton magenta du plateau passe le relais : il n'apparaît que sur la ligne de celui qui joue, pour son joueur et pour le MJ. Marques « Joue » et « A joué ». Un personnage hors de combat n'est plus proposé ; un PNJ au jeton caché n'est proposé qu'au MJ et n'empêche pas le Tour de Groupe de finir.
- **États** : les vingt États, leurs malus proposés dans la fenêtre de jet, leur durée décomptée au début de chaque tour.
- **Plateau d'Énergie** affiché en permanence chez tout le monde, et **tableau des PNJ** chez le MJ seul.
- **Effets** : une Carte de Pouvoir ou un objet peut poser un État, altérer une capacité (Caractéristique, Compétence, Résistance, Énergie, Audace, dés d'un jet) ou soigner des Blessures sur une fiche, la sienne ou celle d'un autre, pour un temps ou jusqu'à révocation. Les passifs des Cartes et des objets portés s'appliquent seuls ; ceux qui dépendent d'une situation sont proposés au moment du jet ou de la Blessure. Une durée écrite par paliers (« Tour (1) / Scène / Séance ») suit le niveau de la Carte. Les effets se règlent dans l'onglet « Effets » de la Carte ou sur la fiche de l'objet.
- **Effets déjà écrits dans les compendiums** : 22 Cartes de Pouvoir sur 71 (32 effets) et les 30 Équipements (79 effets). Les 49 autres Cartes n'ont rien à poser, ou demandent un mécanisme qui n'existe pas encore (points de bouclier, renvoi d'attaque, immunité, vol de niveaux).
- **Expérience** : « Dépenser des XP » applique chaque achat au coût des règles. Une nouvelle Carte ou un nouvel Équipement se choisit dans les compendiums et s'ajoute seul à la fiche ; un Coup spécial reçoit son nom ; un héros peut verser des XP à la réserve commune du Quartier Général, dont la fiche est créée au premier versement. Balafres.
- **Partage MJ / joueurs** : chacun voit et utilise ce qui lui revient, voir « Qui voit quoi, qui peut quoi » plus bas.
- **Compendiums** : 71 pouvoirs, 30 équipements, 12 Origines, 11 Troubles, 11 Restrictions, 11 Contreparties, 11 Modules, 10 prétirés et les vingt États pour tous ; 6 Actions spéciales, 4 adversaires types, l'écran du MJ et 17 patrons à copier dans le dossier « Réservé au MJ ».
- **Interface de Foundry dans la DA du jeu** (`styles/heroique-interface.css`, `module/interface.mjs`) : barre latérale et ses répertoires, onglets, outils de scène, barre de macros, liste des joueurs, navigation entre les scènes, fenêtres et formulaires de Foundry, messages du tchat, menus contextuels, bulles d'aide et avis prennent le papier, l'encre, les ombres portées et les polices du jeu. Dans les mondes du jeu, l'interface passe en thème clair sans toucher au réglage du joueur. Pour retrouver l'interface d'origine : Paramètres de la partie → Héroïque → « Habiller Foundry aux couleurs du jeu ».
- **Habillage de Foundry** : menu Échap, éclat jaune sous le jeton de celui qui joue, messages d'accueil en français. Quand la pause commence, un journal arrive en tournant comme dans les vieux dessins animés, avec « Prochainement » à la une ; une fois posé il bouge légèrement tant qu'elle dure, et repart en tournant quand elle finit. Le mot et la manchette se changent en tête de `module/habillage.mjs` ; la photo de la une est `images/journal-une.webp`, à remplacer par une autre image du même nom pour en changer.
- **Foundry en français** : dans les mondes du jeu, tous les menus, fenêtres, messages automatiques et visites guidées de Foundry sont en français (3 760 textes, dans `lang/foundry.json`), quelle que soit la langue réglée sur le poste et sans module de traduction. Le vocabulaire : jeton, tchat, liste de lecture, calque, canevas, round, Maître de Jeu. La base vient du module « FR - Traduction du core » de la communauté La Fonderie (licence MIT, jointe dans `lang/LICENCE-fr-core.txt`). Les écrans hors des mondes (configuration de Foundry, écran de connexion) ne chargent pas le système : leur langue dépend de Foundry et de ses modules.

## Outils du MJ (barre des jetons)

- Étoile : commencer ou finir une scène d'action.
- Main qui désigne : passer le relais à la place de celui qui joue (fin de son tour).
- Drapeau : fin de Scène, de Séance ou de scénario, pour tous les héros du plateau et tous les PNJ de la scène. La même fenêtre donne des XP à chaque héros.

## Qui voit quoi, qui peut quoi

Le joueur joue sa fiche, le MJ tient le monde. Toutes ces règles sont dans `module/droits.mjs`.

| | Joueur | MJ |
|---|---|---|
| Sa fiche de héros | la lit et la joue : jets, jetons, Audace, Motivations, Équipement, achats d'XP | tout, plus le cadenas et les notes du MJ |
| Fiche d'un autre héros | selon le droit donné dans Foundry : rien, l'aperçu (Limité) ou toute la fiche en lecture (Observateur) | tout |
| Fiche d'un adversaire | rien ; si le MJ la lui montre, l'aperçu : nom, portrait, « Qui est-ce ? » | tout |
| Plateau d'Énergie | tous les héros ; il ne touche que ses jetons | tout |
| Tableau des PNJ | non | oui |
| Jet d'un adversaire dans le tchat | tout : réserve, dés, réussites. Rien du tout si le jet est caché | tout, et la case « jet caché » |
| Blessures d'un adversaire | le nombre de Blessures, et « hors de combat » | en plus sa Résistance et l'Énergie qui lui reste |
| Boutons d'une carte de jet | sur ses jets seulement | sur tous |
| Réaction | pour son héros | pour tous |
| Poser un effet | avec ses Cartes et ses objets, sur les jetons qu'il voit | avec tout, sur tous |
| Révoquer un effet, retirer un État | ce qu'il a posé lui-même | tout |
| XP | les dépense, en verse au Quartier Général | les donne |
| Réserve du Quartier Général | la lit ; elle monte par les versements | la corrige à la main, achète les Modules |
| Barre d'Énergie d'un jeton | celles des héros | toutes |
| Outils de la barre des jetons | non | oui |
| Compendiums | pouvoirs, équipements, Origines, Troubles, Restrictions, Contreparties, Modules, prétirés, aides de jeu | en plus le dossier « Réservé au MJ » |

- **L'aperçu** ne montre rien de chiffré. Pour un héros : nom, rôle, concept, regard du monde, apparence ; jamais l'identité civile.
- **Le cadenas** de l'en-tête d'un héros (MJ seulement) valide la fiche. Ouverte, le joueur la construit librement. Validée, il la joue : ses attributs, ses niveaux, ses Cartes et ses objets ne changent plus que par « Dépenser des XP » ou par le MJ. Un clic la rouvre.
- **Jets cachés** : la case « Jets des PNJ cachés aux joueurs », au pied du tableau des PNJ et dans la fenêtre de jet d'un adversaire. Cochée, elle le reste d'un jet au suivant : la carte du jet ne part que chez le MJ, et les cartes qui suivent (Réaction, Blessures) ne disent pas ses réussites aux joueurs.
- **Le Quartier Général** créé par un versement est lisible par tous les joueurs. Pour qu'ils achètent eux-mêmes ses Modules, leur donner le droit Propriétaire sur sa fiche.
- **Limite** : ce partage règle ce que l'interface montre et permet. Ce qui est masqué (la Résistance d'un adversaire, par exemple) arrive tout de même sur le poste du joueur : quelqu'un qui fouille la console de son navigateur peut le lire. Un jet caché, lui, n'est adressé qu'au MJ.

## Gestes utiles

- Jeton d'Énergie : un clic le dépense ou le récupère ; un clic droit le bloque en Blessure ou soigne la Blessure, qui redevient de l'Énergie Utilisée.
- Bouton rond jaune du plateau : début du tour du personnage, son Énergie Utilisée revient.
- Les deux tableaux se déplacent par leur bandeau.
- Le chevron d'un bandeau replie le tableau à ce bandeau, ou le déplie.
- Le coin rond jaune, en bas à droite, se tire pour rétrécir ou étendre les tableaux (de 60 % à 150 %). Un double-clic rend la taille d'origine.
- Place, repli et taille sont propres à chaque poste : chacun règle les siens sans changer ceux des autres.

## L'écran de connexion

Sur l'écran où l'on choisit son compte, Foundry ne charge ni le code ni les styles d'un système. L'habillage Héroïque tient donc en deux morceaux :

- **Le fond du monde.** À la première connexion du MJ, le système pose `images/connexion.jpg` comme image de fond du monde, si aucune n'a été choisie. C'est aussi à ce fond que l'habillage reconnaît un monde Héroïque : avec un autre fond, l'écran garde l'habillage d'origine. Le réglage « Écran de connexion aux couleurs d'Héroïque » le retire.
- **Le bloc de style.** Le contenu de `styles/ecran-de-connexion.css` doit être ajouté tel quel à la fin de la feuille de style de Foundry, `resources/app/public/css/foundry2.css` dans son dossier d'installation. Il ne touche que les mondes Héroïque ; les autres systèmes gardent leur écran.

Une mise à jour de Foundry remplace sa feuille de style : le bloc est alors à remettre. Le système le signale au MJ à sa connexion. Pour changer l'habillage, modifier `module/connexion.mjs`, qui écrit ce fichier.

## Mettre à jour le système

Les fichiers du dossier sont toujours ceux de la dernière version. Un monde déjà ouvert garde ce qu'il a chargé :

- code, styles, fiches : recharger la page (F5) ;
- numéro de version, liste et contenu des compendiums : revenir à la configuration et relancer le monde.

## Où modifier quoi

| Je veux… | Fichier |
|---|---|
| changer un nom, une couleur de Type, une fiche type d'adversaire | `module/config.mjs` |
| changer une règle de jet | `module/des.mjs` |
| changer ce qu'un joueur voit ou peut faire | `module/droits.mjs` |
| changer un achat d'XP | `module/achats.mjs` |
| changer le versement au Quartier Général | `module/qg.mjs` |
| changer l'écran de connexion | `module/connexion.mjs` |
| changer l'enchaînement du combat | `module/combat.mjs` |
| changer un État, un coût en XP | `module/config.mjs` |
| changer l'ordre de jeu (le relais) | `module/relais.mjs` |
| changer un calcul de règle (portées, Coup spécial, Balafre, budget de création) | `module/regles.mjs` |
| changer les boutons sous une carte de jet | `module/suites.mjs` |
| changer les icônes d'État des jetons | `module/jetons.mjs` |
| changer la règle propre d'une Carte (Aura, Miroir, Immunité…), le texte au tchat | `module/pouvoirs.mjs`, `MECANISMES` dans `module/config.mjs` |
| changer une macro, la création guidée | `module/macros.mjs`, `module/creation.mjs` |
| changer les couleurs, les polices, les ombres | `styles/heroique.css` |
| changer la disposition d'une fiche | `templates/` |

Polices : Bangers, Barlow et Barlow Condensed, sous licence SIL Open Font License (dossier `fonts`).
