import { EmailAuthProvider, deleteUser, reauthenticateWithCredential } from 'firebase/auth';
import { collection, doc, getDocsFromServer, writeBatch } from 'firebase/firestore';
import { firebase } from './firebase';

/**
 * Suppression définitive du compte (exigence Google Play) : toutes les données Firestore
 * de l'utilisateur, puis le compte Firebase Authentication lui-même.
 */
export async function supprimerCompte(motDePasse: string): Promise<void> {
  const fb = firebase();
  const user = fb?.auth.currentUser;
  if (!fb || !user?.email) throw new Error('Aucun compte connecté.');
  try {
    // Firebase exige une connexion récente pour supprimer un compte : on redemande le mot de passe.
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, motDePasse));
  } catch (e) {
    const code = (e as { code?: string }).code ?? '';
    if (code.includes('wrong-password') || code.includes('invalid-credential') || code.includes('invalid-login'))
      throw new Error('Mot de passe incorrect.');
    if (code.includes('too-many-requests')) throw new Error('Trop de tentatives : réessayez dans quelques minutes.');
    if (code.includes('network')) throw new Error('Pas de connexion internet : la suppression doit se faire en ligne.');
    throw e;
  }
  const uid = user.uid;
  const refs = [doc(fb.db, 'users', uid, 'meta', 'profil')];
  for (const c of ['mesures', 'journal', 'sommeil']) {
    // Lecture sur le serveur (et non le cache) pour être sûr de tout supprimer.
    const snap = await getDocsFromServer(collection(fb.db, 'users', uid, c));
    refs.push(...snap.docs.map((d) => d.ref));
  }
  for (let i = 0; i < refs.length; i += 400) {
    const b = writeBatch(fb.db);
    for (const r of refs.slice(i, i + 400)) b.delete(r);
    await b.commit();
  }
  await deleteUser(user);
}
