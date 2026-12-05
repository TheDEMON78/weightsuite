import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { firebase } from './lib/firebase';
import { repoFirestore, repoLocal, type Repo } from './lib/repo';
import { useDonnees } from './lib/useDonnees';
import { today } from './lib/dates';
import { ConfigFirebase, Connexion } from './pages/Accueil';
import { Journal } from './pages/Journal';
import { Mesures } from './pages/Mesures';
import { Reglages } from './pages/Reglages';
import { Tableau } from './pages/Tableau';
import { Sommeil } from './pages/Sommeil';
import { IcAccueil, IcActivite, IcAppareil, IcLune, IcBalance, IcHorsLigne, IcNuage, IcRepas, IcReglages } from './components/Icones';
import { toastErreur, ZoneToast } from './components/Toast';
import { appliquerTheme } from './lib/theme';
import '@fontsource-variable/inter';

appliquerTheme();

type Page = 'tableau' | 'mesures' | 'menus' | 'sport' | 'sommeil' | 'reglages';
const PAGES: { id: Page; label: string; icone: JSX.Element }[] = [
  { id: 'tableau', label: 'Accueil', icone: <IcAccueil /> },
  { id: 'mesures', label: 'Mesures', icone: <IcBalance /> },
  { id: 'menus', label: 'Menus', icone: <IcRepas /> },
  { id: 'sport', label: 'Sport', icone: <IcActivite /> },
  { id: 'sommeil', label: 'Sommeil', icone: <IcLune /> },
  { id: 'reglages', label: 'Réglages', icone: <IcReglages /> },
];

const CLE_LOCAL = 'ws.modeLocal';

export default function App() {
  const fb = useMemo(() => firebase(), []);
  const [local, setLocal] = useState(() => localStorage.getItem(CLE_LOCAL) === '1');
  const [config, setConfig] = useState(false);
  const [user, setUser] = useState<User | null | undefined>(fb ? undefined : null);

  useEffect(() => {
    if (fb) return onAuthStateChanged(fb.auth, setUser);
  }, [fb]);

  const passerLocal = () => {
    localStorage.setItem(CLE_LOCAL, '1');
    setLocal(true);
    setConfig(false);
  };
  const quitterLocal = () => {
    localStorage.removeItem(CLE_LOCAL);
    setLocal(false);
  };

  const repo = useMemo<Repo | null>(() => {
    if (local) return repoLocal();
    if (fb && user) return repoFirestore(fb.db, user.uid);
    return null;
  }, [local, fb, user]);

  if (config || (!fb && !local)) {
    return <ConfigFirebase annuler={config ? () => setConfig(false) : undefined} modeLocal={passerLocal} />;
  }
  if (!repo) {
    if (user === undefined) return <div className="chargement">Chargement…</div>;
    return <Connexion auth={fb!.auth} configurer={() => setConfig(true)} modeLocal={passerLocal} />;
  }
  return (
    <Coquille
      key={repo.nom + (user?.uid ?? '')}
      repo={repo}
      compte={local ? undefined : user?.email ?? undefined}
      deconnecter={local ? quitterLocal : () => void signOut(fb!.auth)}
      changerConfig={() => (local && quitterLocal(), setConfig(true))}
    />
  );
}

function Coquille({ repo, compte, deconnecter, changerConfig }: { repo: Repo; compte?: string; deconnecter: () => void; changerConfig: () => void }) {
  const [page, setPage] = useState<Page>('tableau');
  const d = useDonnees(repo);
  // Jour sélectionné, partagé entre les onglets Menus et Sport
  const [jour, setJour] = useState(today());
  const [enLigne, setEnLigne] = useState(navigator.onLine);
  useEffect(() => {
    const maj = () => setEnLigne(navigator.onLine);
    addEventListener('online', maj);
    addEventListener('offline', maj);
    return () => (removeEventListener('online', maj), removeEventListener('offline', maj));
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);
  // Erreurs de synchronisation Firestore (règles, quota, session) : message visible
  useEffect(() => {
    let dernier = '';
    const f = (e: Event) => {
      const m = (e as CustomEvent<string>).detail;
      if (m === dernier) return; // évite d'afficher dix fois la même erreur
      dernier = m;
      setTimeout(() => (dernier = ''), 10000);
      toastErreur(m);
    };
    window.addEventListener('ws-erreur-synchro', f);
    return () => window.removeEventListener('ws-erreur-synchro', f);
  }, []);

  return (
    <div className="appli">
      <header className="entete">
        <div className="marque"><img src="./icon.svg" alt="" /> <span>WeightSuite</span></div>
        <nav className="onglets">
          {PAGES.map((p) => (
            <button key={p.id} className={page === p.id ? 'actif' : ''} onClick={() => setPage(p.id)} aria-current={page === p.id ? 'page' : undefined}>
              <span className="icone">{p.icone}</span><span>{p.label}</span>
            </button>
          ))}
        </nav>
        <div className={`etat-synchro ${repo.nom === 'local' ? '' : enLigne ? 'ok' : 'horsligne'}`} title={compte ?? 'Données sur cet appareil'}>
          {repo.nom === 'local' ? <IcAppareil width={15} height={15} /> : enLigne ? <IcNuage width={15} height={15} /> : <IcHorsLigne width={15} height={15} />}
          <span>{repo.nom === 'local' ? 'Local' : enLigne ? 'Synchronisé' : 'Hors ligne'}</span>
        </div>
      </header>
      <main key={page} className="fondu">
        {d.erreur && <div className="carte erreur">Erreur de synchronisation : {d.erreur}</div>}
        {!d.pret ? (
          <div className="chargement">Chargement des données…</div>
        ) : page === 'tableau' ? (
          <Tableau d={d} allerA={setPage} />
        ) : page === 'mesures' ? (
          <Mesures d={d} repo={repo} />
        ) : page === 'sommeil' ? (
          <Sommeil d={d} repo={repo} />
        ) : page === 'menus' || page === 'sport' ? (
          <Journal d={d} repo={repo} mode={page} date={jour} setDate={setJour} />
        ) : (
          <Reglages d={d} repo={repo} compte={compte} deconnecter={deconnecter} changerConfig={changerConfig} version={__APP_VERSION__} />
        )}
      </main>
      <ZoneToast />
    </div>
  );
}
