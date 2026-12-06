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

## Android (branche `mobile`)

- L'APK est signé avec la clé `android/app/weightsuite.keystore` versionnée dans le dépôt : chaque nouvel APK
  s'installe **par-dessus** le précédent. Cette clé convient pour un usage personnel ; pour une publication
  sur le Play Store, il faudrait une clé privée stockée dans les secrets GitHub.
- Construire en local (SDK Android + Java 17 ou 21) : `npm run android:apk`.
- Les exports CSV passent par la feuille de partage Android.

## Google Play

- Package : `com.bloopstudio.weightsuite` — fiche, captures et questionnaire « Sécurité des données » dans [`play/FICHE.md`](play/FICHE.md).
- À chaque push, la CI produit aussi un **`.aab`** signé avec la clé d'importation Play (secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`) et l'envoie sur Google Play si le secret `PLAY_SERVICE_ACCOUNT_JSON` existe.
- Piste et statut réglables dans *Settings → Secrets and variables → Actions → Variables* : `PLAY_TRACK` (`alpha` = test fermé par défaut, ou `internal`, `beta`, `production`) et `PLAY_STATUS` (`completed` par défaut, `draft` tant que l'appli n'a jamais été publiée).
- L'APK de la release GitHub reste signé avec la clé du dépôt (mise à jour par-dessus les versions déjà installées).
