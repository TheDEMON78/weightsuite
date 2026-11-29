# Configurer Firebase pour WeightSuite

Firebase sert à **synchroniser** les données entre le PC et le téléphone. L'offre gratuite (« Spark ») suffit largement.
Comptez environ 10 minutes.

## 1. Créer le projet

1. Allez sur <https://console.firebase.google.com> et connectez-vous avec un compte Google.
2. **Créer un projet** → nom : `weightsuite` (ou ce que vous voulez).
3. Google Analytics : **désactivez-le** (inutile ici) → **Créer le projet**.

## 2. Activer la connexion par e-mail

1. Menu de gauche → **Créer** → **Authentication** → **Commencer**.
2. Onglet **Sign-in method** → **E-mail/Mot de passe** → activez le **premier** interrupteur → **Enregistrer**.

> Le compte lui-même se crée depuis l'application (bouton « Créer un compte »).
> Utilisez le **même adresse e-mail** sur le PC et le téléphone pour retrouver les mêmes données.

## 3. Créer la base de données

1. Menu de gauche → **Créer** → **Firestore Database** → **Créer une base de données**.
2. Emplacement : `eur3 (europe-west)` (ou `europe-west9` Paris) → **Suivant**.
3. Choisissez **Démarrer en mode production** → **Créer**.
4. Onglet **Règles** : remplacez tout le contenu par celui du fichier [`firestore.rules`](firestore.rules) de ce dépôt, puis **Publier** :

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

Ces règles garantissent que personne d'autre que vous ne peut lire vos données.

## 4. Récupérer la configuration

1. Roue dentée en haut à gauche → **Paramètres du projet**.
2. En bas, **Vos applications** → icône **`</>`** (Web).
3. Surnom : `weightsuite` → **ne cochez pas** Firebase Hosting → **Enregistrer l'application**.
4. Copiez le bloc affiché :

```js
const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "weightsuite-xxxx.firebaseapp.com",
  projectId: "weightsuite-xxxx",
  storageBucket: "weightsuite-xxxx.firebasestorage.app",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef"
};
```

Ces valeurs **ne sont pas secrètes** (elles identifient le projet ; la sécurité vient des règles de l'étape 3),
mais inutile de les publier n'importe où.

## 5. Brancher l'application — deux possibilités

### A. Coller la config dans l'appli (le plus simple)
Au premier lancement, l'application affiche un écran « Configuration Firebase » : collez-y le bloc copié, validez,
puis créez votre compte. À faire une fois sur chaque appareil.

### B. L'intégrer aux builds automatiques (recommandé ensuite)
Sur GitHub : dépôt → **Settings** → **Secrets and variables** → **Actions** → onglet **Variables** (ou **Secrets**, les deux fonctionnent) →
**New repository variable**, et créez :

| Nom | Valeur |
|---|---|
| `VITE_FIREBASE_API_KEY` | `apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | `projectId` |
| `VITE_FIREBASE_STORAGE_BUCKET` | `storageBucket` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |
| `VITE_FIREBASE_APP_ID` | `appId` |

Les prochains `.exe`, `.dmg` et `.apk` contiendront alors la configuration : il n'y aura plus qu'à se connecter.

## 6. Importer vos données existantes

Une fois connecté : **Réglages** → **Importer un fichier .ods** → choisissez votre classeur `suivi-menus-sport.ods`.
Les deux feuilles (« Mesures + courbe » et « Menus + sport ») sont reprises ; il suffit de le faire sur **un seul** appareil,
l'autre se met à jour tout seul.
