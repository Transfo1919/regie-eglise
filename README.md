# Régie de l'église

Plan interactif de la régie : chaque appareil, chaque prise et chaque câble.

- **Vue 3D** : le matériel en 3D (portables, console, enceintes, caméra…). Clic sur un appareil pour voir où chaque prise est branchée, glisser pour le déplacer.
- **Câblage** : on ajoute un appareil ou on tire un câble en cliquant une prise puis une autre. Les câbles sont numérotés (C01, C02…) pour les étiquettes.
- **Liste des câbles** : le tableau complet, avec recherche et export CSV.

Le site fonctionne sans installation : ouvrir `index.html` dans un navigateur, ou la version en ligne : https://transfo1919.github.io/regie-eglise/

![Vue 3D de la régie](docs/vue_3d.png)

Un clic sur un appareil met ses liaisons en avant et liste, prise par prise, où il est branché :

![PC live sélectionné](docs/vue_3d_selection.png)

### Câblage

Chaque appareil avec ses prises, chaque câble avec son numéro. On tire un nouveau câble en cliquant une prise puis une autre : le type et le numéro suivant sont proposés.

![Vue câblage](docs/cablage.png)

![Nouveau câble](docs/nouveau_cable.png)

### Liste des câbles

![Liste des câbles](docs/liste_cables.png)

## Enregistrer dans un Google Sheet

Sans réglage, les modifications restent dans le navigateur. Pour les partager entre plusieurs PC :

1. Créer un Google Sheet vide.
2. Extensions > Apps Script : coller le contenu de `google-sheets/Code.gs`, enregistrer. Mettre un mot de passe dans `CLE_ACCES` (conseillé).
3. Déployer > Nouveau déploiement > Application Web, « Exécuter en tant que : moi », « Qui a accès : tout le monde ».
4. Copier l'adresse qui se termine par `/exec`.
5. Dans le site : Fichier > Google Sheets…, coller l'adresse et le mot de passe, Connecter.

L'adresse et le mot de passe restent dans le navigateur de chaque PC, ils ne sont jamais dans ce dépôt.

Le Sheet contient deux onglets. « Câbles » se lit comme une liste de câblage (on peut y corriger un numéro, un type ou une remarque) :

![Onglet Câbles du Google Sheet](docs/google_sheet_cables.png)

« Appareils » garde les appareils, leurs prises et leur place dans chaque vue :

![Onglet Appareils du Google Sheet](docs/google_sheet_appareils.png)

Après une modification du script, refaire Déployer > Gérer les déploiements > crayon > Nouvelle version.

## Fichiers

- `index.html`, `style.css`, `app.js` : la page, le câblage, la liste, la synchronisation.
- `vue3d.js` : les modèles 3D, dessinés avec [Three.js](https://threejs.org) (`lib/three.min.js`, licence MIT).
- `data.js` : le schéma de départ.
- `google-sheets/Code.gs` : le script à coller dans le Google Sheet.
