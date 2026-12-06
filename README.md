# WeightSuite

Application de **suivi du poids, des menus et du sport**, reprise du classeur LibreOffice
`suivi-menus-sport.ods` (feuilles « Mesures + courbe » et « Menus + sport »), avec
**synchronisation cloud (Firebase)** entre le PC, le Mac et le téléphone, et **fonctionnement hors ligne**.

## Télécharger

| Plateforme | Fichier | Lien |
|---|---|---|
| Windows | `WeightSuite-x.y.z-win-x64.exe` | [Dernière version](https://github.com/TheDEMON78/weightsuite/releases/latest) |
| macOS (M1/M2/M3…) | `WeightSuite-x.y.z-mac-arm64.dmg` | [Dernière version](https://github.com/TheDEMON78/weightsuite/releases/latest) |
| macOS (Intel) | `WeightSuite-x.y.z-mac-x64.dmg` | [Dernière version](https://github.com/TheDEMON78/weightsuite/releases/latest) |
| Android | `WeightSuite-x.y.z.apk` | [Release `mobile-latest`](https://github.com/TheDEMON78/weightsuite/releases/tag/mobile-latest) |

### Installation

- **Windows** : lancez le `.exe`. Si SmartScreen bloque : *Informations complémentaires* → *Exécuter quand même*.
  Ensuite, les mises à jour sont **automatiques** (téléchargées en arrière-plan, installées au redémarrage).
- **macOS** (sans Terminal) :
  1. Ouvrez le `.dmg` et **glissez WeightSuite dans Applications**.
  2. Lancez WeightSuite depuis Applications.
  3. Si macOS bloque l'ouverture : *Réglages Système* → *Confidentialité et sécurité* → tout en bas,
     **« Ouvrir quand même »** (une seule fois).

  Ensuite, les mises à jour sont **automatiques** : WeightSuite propose d'installer la nouvelle version et redémarre.
- Sur PC et Mac, menu **Aide → Rechercher des mises à jour…** pour vérifier à la demande.
- **Android** : ouvrez le lien depuis le téléphone, téléchargez l'APK et autorisez l'installation depuis cette source.
  Les nouvelles versions s'installent par-dessus l'ancienne sans perte de données.

**Dépannage macOS** (seulement si « Ouvrir quand même » n'apparaît pas ou si l'appli est dite « endommagée ») :

```bash
xattr -cr /Applications/WeightSuite.app
```

## Fonctionnalités

### Accueil
- Poids actuel et IMC, perte depuis la date de référence, perte depuis le début du traitement, évolution de la dernière semaine et tendance récente.
- Progression vers le prochain objectif de poids.
- Moyennes sur 7 jours : minutes d'activité, pas, eau.

### Mesures (feuille « Mesures + courbe »)
- Saisie : date, masse, tour de taille, remarque.
- Colonnes calculées comme dans le classeur : **variation depuis la date de référence**, **évolution avec le traitement**, **évolution par semaine**, plus l'**IMC**.
- Courbe poids + tour de taille, avec la ligne du prochain objectif.
- Liste des objectifs (paliers d'IMC 40 / 35 / 30 / 25 et objectif à long terme), cochés quand ils sont atteints.

### Menus et Sport (feuille « Menus + sport », en deux onglets)
- **Menus** : petit-déjeuner, collations, déjeuner, dîner et eau, avec le bouton **« Copier le jour précédent »**.
- **Sport** : minutes par activité (vélo, renforcement musculaire, yoga, marche, APA…) et total des pas.
- Remarques du jour communes aux deux onglets ; le jour choisi est conservé en passant de l'un à l'autre.
- Graphique par mois calendaire : minutes d'activité empilées + courbe des pas, navigation vers les mois précédents.

### Sommeil
- Une ligne par nuit : fréquence cardiaque moyenne (bpm), durée de la nuit, score de sommeil, sommeil profond,
  sommeil paradoxal, éveil nocturne. Durées saisies au format 7h30, 07:30 ou en minutes.
- **Import dédié** (.ods ou .csv) avec ces colonnes, depuis l'onglet Sommeil ; export CSV dans Réglages.
- Graphique par mois : phases empilées (profond, paradoxal, léger), score et fréquence cardiaque ; tableau des nuits du mois.

### Réglages
- Taille, date de référence, date de début du traitement, objectifs d'eau et de pas.
- Objectifs de poids recalculables depuis la taille ou libres.
- Activités (avec couleur) et repas personnalisables.
- **Import du classeur `.ods`** existant (les fautes de frappe dans les dates sont corrigées automatiquement).
- **Export CSV** des mesures et du journal (sur Android, via la feuille de partage).

### Synchronisation
- Compte par e-mail et mot de passe (le même sur tous les appareils).
- Données stockées dans **Cloud Firestore** et gardées en cache local : l'application fonctionne sans réseau et se resynchronise automatiquement.
- Mode **sans compte** possible (données uniquement sur l'appareil).

## Configuration Firebase

Le guide pas à pas est dans **`FIREBASE.md`** (branches `pc` et `mobile`). En résumé :

1. Créer un projet sur <https://console.firebase.google.com>.
2. **Authentication** → *Sign-in method* → activer **E-mail/Mot de passe**.
3. **Firestore Database** → créer la base (mode production, région Europe) puis publier les règles de `firestore.rules` :
   chaque utilisateur n'accède qu'à `users/{son uid}/…`.
4. **Paramètres du projet** → *Vos applications* → **`</>` (Web)** → copier `firebaseConfig`.
5. Sur GitHub : *Settings → Secrets and variables → Actions* → ajouter (en **Secrets** ou **Variables**) :

| Nom | Champ de `firebaseConfig` |
|---|---|
| `VITE_FIREBASE_API_KEY` | `apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | `projectId` |
| `VITE_FIREBASE_STORAGE_BUCKET` | `storageBucket` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |
| `VITE_FIREBASE_APP_ID` | `appId` |

Les installeurs construits ensuite contiennent la configuration. Sans elle, l'application propose de coller
`firebaseConfig` au premier lancement.

### Structure des données (Firestore)

```
users/{uid}/mesures/{AAAA-MM-JJ}   date, masse, tourTaille, remarque
users/{uid}/journal/{AAAA-MM-JJ}   date, repas{…}, eau, activites{…}, pas, remarques
users/{uid}/sommeil/{AAAA-MM-JJ}   date, fc, duree, score, profond, paradoxal, eveil (durées en minutes)
users/{uid}/meta/profil            taille, dates de référence, objectifs, activités, repas
```

## Organisation du dépôt

| Branche | Contenu | Build automatique (GitHub Actions) |
|---|---|---|
| `main` | Cette présentation + site `site/` (politique de confidentialité) | Firebase Hosting → https://weightsuite.web.app |
| `pc` | Application (React + TypeScript + Firebase) + emballage **Electron** | `.exe` Windows et `.dmg` macOS → release `pc-latest` |
| `mobile` | Même application + emballage **Capacitor** | `.apk` (+ `.aab`) Android → release `mobile-latest`, et envoi sur **Google Play** |

- Chaque **push** sur `pc` ou `mobile` déclenche la compilation et remplace la release correspondante.
- Les deux branches partagent le même code d'application (`src/`) ; une évolution de l'interface est appliquée aux deux.
- **Numéro de version** : `0.1.N`, où **N = nombre de commits** de la branche (sur Android, `versionCode = N`).

### Google Play

- Package : **`com.bloopstudio.weightsuite`**.
- Textes de la fiche, captures (données fictives) et réponses au questionnaire « Sécurité des données » : `play/FICHE.md` sur la branche `mobile`.
- Secrets GitHub utilisés : `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (clé d'importation) et `PLAY_SERVICE_ACCOUNT_JSON` (compte de service Google Cloud invité dans la Play Console, qui publie aussi le site sur Firebase Hosting).
- Variables facultatives : `PLAY_TRACK` (`alpha` = test fermé par défaut, `internal`, `production`) et `PLAY_STATUS` (`completed` par défaut).
- Politique de confidentialité : https://weightsuite.web.app/confidentialite.html — suppression du compte : dans l'appli (Réglages) ou https://weightsuite.web.app/confidentialite.html#suppression.

### Développement

```bash
git checkout pc          # ou mobile
npm install
npm run dev              # application dans le navigateur : http://localhost:5173
```

- Branche `pc` : `npm run electron` (fenêtre de bureau), `npm run dist:win` / `dist:mac` / `dist:linux` (installeurs).
- Branche `mobile` : `npm run android:apk` (nécessite Node 24, le SDK Android et Java 21).

### Technologies

React 18, TypeScript, Vite, Chart.js, Firebase (Auth + Firestore), JSZip (lecture `.ods`),
Electron + electron-builder (PC/Mac), Capacitor (Android).
