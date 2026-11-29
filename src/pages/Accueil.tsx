import { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  type Auth,
} from 'firebase/auth';
import { analyserConfig, configIntegree, enregistrerConfig, lireConfig } from '../lib/firebase';

const messagesErreur: Record<string, string> = {
  'auth/invalid-credential': 'Adresse e-mail ou mot de passe incorrect.',
  'auth/invalid-email': 'Adresse e-mail invalide.',
  'auth/email-already-in-use': 'Un compte existe déjà avec cette adresse e-mail.',
  'auth/weak-password': 'Mot de passe trop court (6 caractères minimum).',
  'auth/network-request-failed': 'Pas de connexion réseau.',
  'auth/operation-not-allowed': "La connexion par e-mail n'est pas activée dans Firebase (Authentication > Sign-in method).",
  'auth/too-many-requests': 'Trop de tentatives, réessayez plus tard.',
};
const traduire = (e: unknown) => messagesErreur[(e as { code?: string }).code ?? ''] ?? (e as Error).message;

export function ConfigFirebase({ annuler, modeLocal }: { annuler?: () => void; modeLocal: () => void }) {
  const actuelle = lireConfig();
  const [texte, setTexte] = useState(actuelle ? JSON.stringify(actuelle, null, 2) : '');
  const [erreur, setErreur] = useState('');

  const valider = () => {
    try {
      enregistrerConfig(analyserConfig(texte));
      location.reload();
    } catch (e) {
      setErreur((e as Error).message);
    }
  };

  return (
    <div className="accueil">
      <div className="carte formulaire accueil-carte">
        <img src="./icon.svg" alt="" className="logo" />
        <h1>WeightSuite</h1>
        {configIntegree() ? (
          <p>La configuration Firebase est intégrée à cette version de l'application.</p>
        ) : (
          <>
            <p>
              Pour synchroniser vos appareils, collez la configuration de votre projet Firebase
              (console Firebase → Paramètres du projet → Vos applications → <code>firebaseConfig</code>).
            </p>
            <textarea rows={9} className="code" placeholder={'const firebaseConfig = {\n  apiKey: "...",\n  authDomain: "...",\n  projectId: "...",\n  ...\n};'} value={texte} onChange={(e) => setTexte(e.target.value)} />
            {erreur && <p className="erreur">{erreur}</p>}
            <button className="btn" onClick={valider}>Enregistrer la configuration</button>
            {actuelle && (
              <button className="btn secondaire" onClick={() => (enregistrerConfig(null), location.reload())}>Effacer la configuration</button>
            )}
          </>
        )}
        <div className="actions">
          {annuler && <button className="btn secondaire" onClick={annuler}>Retour</button>}
          <button className="btn lien" onClick={modeLocal}>Utiliser sans compte (données sur cet appareil uniquement)</button>
        </div>
      </div>
      <p className="credit">par BloopStudio</p>
    </div>
  );
}

export function Connexion({ auth, configurer, modeLocal }: { auth: Auth; configurer: () => void; modeLocal: () => void }) {
  const [email, setEmail] = useState('');
  const [mdp, setMdp] = useState('');
  const [creation, setCreation] = useState(false);
  const [erreur, setErreur] = useState('');
  const [info, setInfo] = useState('');
  const [attente, setAttente] = useState(false);

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    setErreur('');
    setAttente(true);
    try {
      if (creation) await createUserWithEmailAndPassword(auth, email.trim(), mdp);
      else await signInWithEmailAndPassword(auth, email.trim(), mdp);
    } catch (e) {
      setErreur(traduire(e));
    } finally {
      setAttente(false);
    }
  };

  const oubli = async () => {
    setErreur('');
    if (!email) return setErreur("Saisissez d'abord votre adresse e-mail.");
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfo('E-mail de réinitialisation envoyé.');
    } catch (e) {
      setErreur(traduire(e));
    }
  };

  return (
    <div className="accueil">
      <form className="carte formulaire accueil-carte" onSubmit={envoyer}>
        <img src="./icon.svg" alt="" className="logo" />
        <h1>WeightSuite</h1>
        <p className="muted">Suivi du poids, des menus et du sport — synchronisé entre vos appareils.</p>
        <div className="separateur" />
        <label>Adresse e-mail<input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Mot de passe<input type="password" autoComplete={creation ? 'new-password' : 'current-password'} required minLength={6} value={mdp} onChange={(e) => setMdp(e.target.value)} /></label>
        {erreur && <p className="erreur">{erreur}</p>}
        {info && <p className="bon">{info}</p>}
        <button className="btn" disabled={attente}>{creation ? 'Créer mon compte' : 'Se connecter'}</button>
        <button type="button" className="btn lien" onClick={() => setCreation(!creation)}>
          {creation ? "J'ai déjà un compte" : 'Créer un compte'}
        </button>
        {!creation && <button type="button" className="btn lien" onClick={oubli}>Mot de passe oublié</button>}
        <div className="separateur" />
        <button type="button" className="btn lien" onClick={configurer}>Configuration Firebase</button>
        <button type="button" className="btn lien" onClick={modeLocal}>Utiliser sans compte</button>
      </form>
      <p className="credit">par BloopStudio</p>
    </div>
  );
}
