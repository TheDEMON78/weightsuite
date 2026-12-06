# WeightSuite

Application de suivi du poids, des menus et du sport, reprise du classeur `suivi-menus-sport.ods`,
avec **synchronisation cloud (Firebase)** entre le PC et le téléphone et **fonctionnement hors ligne**.

## Branches

| Branche | Contenu | Builds automatiques (GitHub Actions) |
|---|---|---|
| `pc` | Application + emballage **Electron** | `.exe` (Windows) et `.dmg` (macOS) |
| `mobile` | Application + emballage **Capacitor** | `.apk` (Android) |

Les deux branches partagent le même code d'application (`src/`) ; seul l'emballage diffère.
Chaque push compile les installeurs et les publie dans **Releases** (`pc-latest` et `mobile-latest`).

## Fonctionnalités

- **Mesures** (feuille « Mesures + courbe ») : masse, tour de taille, remarques, photos ; colonnes calculées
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
- macOS : l'application n'est pas signée ; au premier lancement, clic droit → **Ouvrir**.
