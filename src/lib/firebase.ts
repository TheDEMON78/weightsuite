import { initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  disableNetwork,
  enableNetwork,
  waitForPendingWrites,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

const CLE = 'ws.firebaseConfig';

function depuisEnv(): FirebaseOptions | null {
  const e = import.meta.env;
  if (!e.VITE_FIREBASE_API_KEY || !e.VITE_FIREBASE_PROJECT_ID) return null;
  return {
    apiKey: e.VITE_FIREBASE_API_KEY,
    authDomain: e.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: e.VITE_FIREBASE_PROJECT_ID,
    storageBucket: e.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: e.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: e.VITE_FIREBASE_APP_ID,
  };
}

export function configIntegree(): boolean {
  return depuisEnv() !== null;
}

export function lireConfig(): FirebaseOptions | null {
  const env = depuisEnv();
  if (env) return env;
  try {
    const s = localStorage.getItem(CLE);
    return s ? (JSON.parse(s) as FirebaseOptions) : null;
  } catch {
    return null;
  }
}

/**
 * Accepte soit le JSON de config, soit le bloc JS copié depuis la console Firebase
 * (`const firebaseConfig = { apiKey: "...", ... };`).
 */
export function analyserConfig(texte: string): FirebaseOptions {
  const champs = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId', 'measurementId'];
  const cfg: Record<string, string> = {};
  for (const c of champs) {
    const m = texte.match(new RegExp(`["']?${c}["']?\\s*:\\s*["']([^"']+)["']`));
    if (m) cfg[c] = m[1];
  }
  if (!cfg.apiKey || !cfg.projectId || !cfg.appId) {
    throw new Error('Configuration incomplète : apiKey, projectId et appId sont requis.');
  }
  return cfg as FirebaseOptions;
}

export function enregistrerConfig(cfg: FirebaseOptions | null) {
  if (cfg) localStorage.setItem(CLE, JSON.stringify(cfg));
  else localStorage.removeItem(CLE);
}

let instance: { app: FirebaseApp; auth: Auth; db: Firestore } | null = null;

export function firebase() {
  if (instance) return instance;
  const cfg = lireConfig();
  if (!cfg) return null;
  const app = initializeApp(cfg);
  const auth = getAuth(app);
  // Cache local persistant : l'appli fonctionne hors ligne et resynchronise au retour du réseau.
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    ignoreUndefinedProperties: true,
  });
  // Tests uniquement : émulateurs Firebase locaux (variable absente des builds normaux)
  const emu = import.meta.env.VITE_FIREBASE_EMULATEUR;
  if (emu) {
    connectAuthEmulator(auth, `http://${emu}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, emu, 8080);
  }
  instance = { app, auth, db };
  surveillerReprise();
  return instance;
}

let enCours: Promise<void> | null = null;

/**
 * Force Firestore à rouvrir sa connexion. Sur téléphone, quand l'appli passe en arrière-plan,
 * Android met la WebView en pause et la connexion temps réel peut mourir sans que Firestore
 * s'en aperçoive : au retour, les données saisies sur un autre appareil n'arrivaient plus
 * avant un redémarrage. Couper puis rétablir le réseau relance l'écoute et récupère les
 * changements. Les écritures en attente sont conservées et envoyées à la reconnexion.
 */
export function reconnecter(): Promise<void> {
  if (!instance) return Promise.resolve();
  if (enCours) return enCours;
  const { db } = instance;
  enCours = disableNetwork(db)
    .then(() => enableNetwork(db))
    .finally(() => {
      enCours = null;
    });
  return enCours;
}

/** Reconnexion manuelle : renvoie true si tout est envoyé au serveur (attente max. 8 s). */
export async function synchroniserMaintenant(): Promise<boolean> {
  if (!instance) return false;
  await reconnecter();
  const delai = new Promise<boolean>((r) => setTimeout(() => r(false), 8000));
  return Promise.race([waitForPendingWrites(instance.db).then(() => true), delai]);
}

/** Reconnexion automatique au retour au premier plan, au retour du réseau, ou au retour sur la fenêtre. */
function surveillerReprise() {
  let cacheDepuis = 0;
  let quitteeDepuis = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') cacheDepuis = Date.now();
    else if (cacheDepuis && Date.now() - cacheDepuis > 2000) void reconnecter();
  });
  window.addEventListener('online', () => void reconnecter());
  window.addEventListener('pageshow', (e) => e.persisted && void reconnecter());
  // PC/Mac : fenêtre laissée de côté un moment (ou ordinateur sorti de veille)
  window.addEventListener('blur', () => (quitteeDepuis = Date.now()));
  window.addEventListener('focus', () => {
    if (quitteeDepuis && Date.now() - quitteeDepuis > 30000) void reconnecter();
  });
}
