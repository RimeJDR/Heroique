# Héroïque : système pour Foundry VTT (V14)

Super-Héroïque (Héroïque), le jeu de rôle de super-héros de Rime. Tout est en français.

## Installer

Dans Foundry VTT, onglet « Systèmes de jeu » → « Installer un système », coller cette adresse dans « URL du manifeste » :

```
https://raw.githubusercontent.com/RimeJDR/Heroique/main/system.json
```

Foundry VTT version 14 est nécessaire (vérifié sur la 14.371).

## Ce qu'il contient

Les fiches, les jets, le combat en Initiative Transmise, le plateau d'Énergie, les compendiums (pouvoirs, équipements, origines, troubles, prétirés…) **le livre de règles complet** (compendium « Livre de règles ») et **l'univers** : le monde de 2050, le Journal d'un Jumper et un atlas de neuf cartes (compendium « Univers »), que le MJ retrouve aussi en scènes de jeu à l'échelle (compendium « Cartes en scènes »).

## Contenu du dépôt

- La racine du dépôt est le dossier du système (`system.json`, `module/`, `templates/`, `styles/`, `lang/`, `packs/`…).
- `packs-src/` : les compendiums en clair (un fichier JSON par fiche), d'où sont construits les `packs/`.
- `LISEZMOI.md` : le journal des versions et le mode d'emploi.
