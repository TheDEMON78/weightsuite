import { initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import {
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
  // Cache local persistant : l'appli fonctionne hors-ligne et resynchronise au retour du réseau.
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    ignoreUndefinedProperties: true,
  });
  instance = { app, auth, db };
  return instance;
}
