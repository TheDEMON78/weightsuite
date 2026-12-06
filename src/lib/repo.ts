import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { PROFIL_DEFAUT, type Journee, type Mesure, type Nuit, type Photo, type Profil } from './types';

export type Collection = 'mesures' | 'journal' | 'sommeil' | 'photos';
type DocDe<C extends Collection> = C extends 'mesures' ? Mesure : C extends 'sommeil' ? Nuit : C extends 'photos' ? Photo : Journee;

/** Accès aux données, en local (sans compte) ou dans Firestore (synchronisé). */
export interface Repo {
  nom: string;
  ecouter<C extends Collection>(c: C, cb: (docs: DocDe<C>[]) => void, erreur?: (e: Error) => void): () => void;
  ecrire<C extends Collection>(c: C, d: DocDe<C>): Promise<void>;
  ecrireLot<C extends Collection>(c: C, docs: DocDe<C>[]): Promise<void>;
  supprimer(c: Collection, id: string): Promise<void>;
  ecouterProfil(cb: (p: Profil) => void): () => void;
  ecrireProfil(p: Profil): Promise<void>;
}

/** Anciens libellés par défaut corrigés (orthographe) : on les met à jour à la lecture du profil. */
const LIBELLES_CORRIGES: Record<string, string> = {
  'Petit déjeuner': 'Petit-déjeuner',
  'Renforcer muscles': 'Renforcement musculaire',
};
const corriger = <T extends { label: string }>(l?: T[]) =>
  l?.map((x) => (LIBELLES_CORRIGES[x.label] ? { ...x, label: LIBELLES_CORRIGES[x.label] } : x));

const avecProfilDefaut = (p: Partial<Profil> | undefined): Profil => {
  const profil = { ...PROFIL_DEFAUT, ...(p ?? {}) };
  return { ...profil, repas: corriger(profil.repas)!, activites: corriger(profil.activites)! };
};

/**
 * Erreur d'écriture ou de lecture côté Firestore : on la signale à l'interface (au lieu de l'ignorer)
 * pour que l'utilisateur sache que ses données ne partent pas vers le cloud.
 */
export function messageErreurFirestore(e: unknown, quoi: string): string {
  const code = (e as { code?: string }).code ?? '';
  if (code.includes('permission-denied'))
    return `Synchronisation refusée (${quoi}) : vérifiez les règles Firestore (voir FIREBASE.md).`;
  if (code.includes('resource-exhausted')) return `Quota Firebase dépassé (${quoi}) : réessayez plus tard.`;
  if (code.includes('unauthenticated')) return 'Session expirée : reconnectez-vous.';
  return `Synchronisation impossible (${quoi}) : ${(e as Error).message ?? e}`;
}
const signaler = (e: unknown, quoi: string) =>
  window.dispatchEvent(new CustomEvent('ws-erreur-synchro', { detail: messageErreurFirestore(e, quoi) }));

const NOMS: Record<Collection, string> = { mesures: 'mesures', journal: 'menus et sport', sommeil: 'sommeil', photos: 'photos' };

/** Firestore : users/{uid}/mesures|journal|sommeil/{date}, users/{uid}/meta/profil */
export function repoFirestore(db: Firestore, uid: string): Repo {
  const col = (c: Collection) => collection(db, 'users', uid, c);
  const profilRef = doc(db, 'users', uid, 'meta', 'profil');
  return {
    nom: 'cloud',
    ecouter(c, cb, erreur) {
      return onSnapshot(
        col(c),
        (snap) => cb(snap.docs.map((d) => d.data() as never)),
        (e) => {
          erreur?.(e);
          signaler(e, NOMS[c]);
        },
      );
    },
    async ecrire(c, d) {
      // Pas d'await sur le serveur : l'écriture locale suffit, la synchro se fait en arrière-plan.
      setDoc(doc(col(c), d.id), { ...d, updatedAt: Date.now() }).catch((e) => signaler(e, NOMS[c]));
    },
    async ecrireLot(c, docs) {
      for (let i = 0; i < docs.length; i += 400) {
        const b = writeBatch(db);
        for (const d of docs.slice(i, i + 400)) b.set(doc(col(c), d.id), { ...d, updatedAt: Date.now() });
        // Comme pour une écriture simple : pas d'attente du serveur (fonctionne hors ligne).
        b.commit().catch((e) => signaler(e, NOMS[c]));
      }
    },
    async supprimer(c, id) {
      deleteDoc(doc(col(c), id)).catch((e) => signaler(e, NOMS[c]));
    },
    ecouterProfil(cb) {
      return onSnapshot(profilRef, (s) => cb(avecProfilDefaut(s.data() as Partial<Profil>)), (e) => signaler(e, 'réglages'));
    },
    async ecrireProfil(p) {
      setDoc(profilRef, p).catch((e) => signaler(e, 'réglages'));
    },
  };
}

/** Stockage local (localStorage) pour essayer l'appli sans compte. */
export function repoLocal(): Repo {
  const ecouteurs = new Map<string, Set<(v: unknown) => void>>();
  const lire = <T,>(cle: string, def: T): T => {
    try {
      const s = localStorage.getItem('ws.local.' + cle);
      return s ? (JSON.parse(s) as T) : def;
    } catch {
      return def;
    }
  };
  const ecrireCle = (cle: string, v: unknown) => {
    try {
      localStorage.setItem('ws.local.' + cle, JSON.stringify(v));
    } catch {
      // Stockage du navigateur plein (photos surtout) : on prévient au lieu d'échouer en silence.
      window.dispatchEvent(new CustomEvent('ws-erreur-synchro', {
        detail: 'Stockage local plein : connectez-vous à un compte pour garder plus de photos.',
      }));
      return;
    }
    ecouteurs.get(cle)?.forEach((f) => f(v));
  };
  const abonner = (cle: string, f: (v: unknown) => void) => {
    if (!ecouteurs.has(cle)) ecouteurs.set(cle, new Set());
    ecouteurs.get(cle)!.add(f);
    return () => void ecouteurs.get(cle)!.delete(f);
  };
  const table = (c: Collection) => lire<Record<string, unknown>>(c, {});
  return {
    nom: 'local',
    ecouter(c, cb) {
      cb(Object.values(table(c)) as never);
      return abonner(c, (v) => cb(Object.values(v as object) as never));
    },
    async ecrire(c, d) {
      ecrireCle(c, { ...table(c), [d.id]: { ...d, updatedAt: Date.now() } });
    },
    async ecrireLot(c, docs) {
      const t = table(c);
      for (const d of docs) t[d.id] = { ...d, updatedAt: Date.now() };
      ecrireCle(c, t);
    },
    async supprimer(c, id) {
      const t = table(c);
      delete t[id];
      ecrireCle(c, t);
    },
    ecouterProfil(cb) {
      cb(avecProfilDefaut(lire('profil', undefined)));
      return abonner('profil', (v) => cb(avecProfilDefaut(v as Profil)));
    },
    async ecrireProfil(p) {
      ecrireCle('profil', p);
    },
  };
}

export function exporterLocal(): { mesures: Mesure[]; journal: Journee[] } {
  const r = (c: string) => {
    try {
      return Object.values(JSON.parse(localStorage.getItem('ws.local.' + c) || '{}'));
    } catch {
      return [];
    }
  };
  return { mesures: r('mesures') as Mesure[], journal: r('journal') as Journee[] };
}
