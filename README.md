# WeightSuite

Application de suivi du poids, des menus et du sport, reprise du classeur `suivi-menus-sport.ods`,
avec **synchronisation cloud (Firebase)** entre le PC et le téléphone et **fonctionnement hors ligne**.

## Branches

| Branche | Contenu | Builds automatiques (GitHub Actions) |
|---|---|---|
| `pc` | Application + emballage **Electron** | `.exe` (Windows), `.dmg` et `.zip` (macOS) |
| `mobile` | Application + emballage **Capacitor** | `.apk` (Android) |

Les deux branches partagent le même code d'application (`src/`) ; seul l'emballage diffère.
Chaque push compile les installeurs et les publie dans **Releases** (`pc-latest` et `mobile-latest`, en pré-release).
Les builds PC sont aussi publiés dans une release versionnée `v0.1.N`, marquée *Latest* : c'est elle que
téléchargent les utilisateurs et qu'utilisent les mises à jour automatiques.

## Télécharger et installer (PC / Mac)

Téléchargements : **<https://github.com/TheDEMON78/weightsuite/releases/latest>**

- **Windows** : `WeightSuite-x.y.z-win-x64.exe`. Lancez-le ; si SmartScreen bloque :
  *Informations complémentaires* → *Exécuter quand même*. Ensuite, les mises à jour sont **automatiques**
  (téléchargées en arrière-plan, installées au redémarrage).
- **macOS** : `WeightSuite-x.y.z-mac-arm64.dmg` pour les Mac M1/M2/M3…, `…-mac-x64.dmg` pour les Mac Intel.
  1. Ouvrez le `.dmg` et **glissez WeightSuite dans Applications**.
  2. Lancez WeightSuite depuis Applications.
  3. Si macOS bloque l'ouverture : *Réglages Système* → *Confidentialité et sécurité* → tout en bas,
     **« Ouvrir quand même »** (une seule fois).

  Ensuite, les mises à jour sont **automatiques** : WeightSuite propose d'installer la nouvelle version et redémarre.
- Menu **Aide → Rechercher des mises à jour…** pour vérifier à la demande.

**Dépannage macOS** (seulement si « Ouvrir quand même » n'apparaît pas ou si l'appli est dite « endommagée ») :

```bash
xattr -cr /Applications/WeightSuite.app
```

L'APK Android reste sur la pré-release [`mobile-latest`](https://github.com/TheDEMON78/weightsuite/releases/tag/mobile-latest).

## Fonctionnalités

- **Mesures** (feuille « Mesures + courbe ») : masse, tour de taille, remarques ; colonnes calculées
  *variation depuis la date de référence*, *évolution avec le traitement*, *évolution par semaine*, plus l'**IMC** ;
  courbe poids / tour de taille avec le prochain objectif.
- **Menus** et **Sport** (feuille « Menus + sport », en deux onglets) : repas et eau d'un côté, minutes par activité et pas
  de l'autre, remarques communes ; navigation jour par jour, « copier le jour précédent », graphique mensuel activités + pas.
- **Sommeil** : fréquence cardiaque moyenne, durée de la nuit, score, sommeil profond et paradoxal, éveil nocturne ;
  import dédié (.ods ou .csv avec ces colonnes), graphique et tableau par mois.
- **Accueil** : poids actuel, pertes cumulées, tendance hebdomadaire, progression vers le prochain objectif, moyennes sur 7 jours.
- **Réglages** : taille, dates de référence / traitement, objectifs (calculés depuis l'IMC ou libres), activités et repas
  personnalisables, **import du fichier .ods**, export CSV.
- Mode **sans compte** (données locales) pour essayer.

## Configurer Firebase

Voir **[FIREBASE.md](FIREBASE.md)**.

## Développement

```bash
npm install
npm run dev      # http://localhost:5173
npm run build
```

## PC (branche `pc`)

- Lancer en développement : `npm run electron`.
- Installeurs locaux : `npm run dist:win`, `npm run dist:mac` (sur un Mac), `npm run dist:linux`.
- macOS : l'application est signée « ad hoc » (sans compte Apple payant) par `scripts/adhoc-sign.cjs`.
- Mises à jour automatiques : `electron-updater` sur Windows (`electron/maj-win.cjs`) ; sur Mac, mécanisme maison
  (`electron/maj-mac.cjs`) qui lit la dernière release GitHub, télécharge le `.zip` de l'architecture et remplace
  l'application (l'autoUpdater Squirrel refuse les applis signées ad hoc). Journal : `weightsuite.log` (menu Aide).
