# WeightSuite

Application de suivi du poids, des menus et du sport, reprise du classeur `suivi-menus-sport.ods`,
avec **synchronisation cloud (Firebase)** entre le PC et le téléphone et **fonctionnement hors-ligne**.

## Branches

| Branche | Contenu | Builds automatiques (GitHub Actions) |
|---|---|---|
| `main` | Cœur commun de l'application (React + TypeScript + Firebase) | — |
| `pc` | Cœur + emballage **Electron** | `.exe` (Windows) et `.dmg` (macOS) |
| `mobile` | Cœur + emballage **Capacitor** | `.apk` (Android) |

Chaque push sur `pc` ou `mobile` compile les installeurs et les publie dans **Releases**
(`pc-latest` et `mobile-latest`). Une modification du cœur se fait sur `main` puis se fusionne dans `pc` et `mobile`.

## Fonctionnalités

- **Mesures** (feuille « Mesures + courbe ») : masse, tour de taille, remarque ; colonnes calculées
  *variation depuis la date de référence*, *évolution avec le traitement*, *évolution par semaine*, plus l'**IMC** ;
  courbe poids / tour de taille avec le prochain objectif.
- **Menus & sport** (feuille « Menus + sport ») : une fiche par jour (repas, eau, minutes par activité, pas, remarques),
  navigation jour par jour, « copier le jour précédent », graphique activités + pas.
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
