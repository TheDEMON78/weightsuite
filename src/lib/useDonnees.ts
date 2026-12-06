import { useEffect, useState } from 'react';
import type { Repo } from './repo';
import { PROFIL_DEFAUT, type Journee, type Mesure, type Nuit, type Photo, type Profil } from './types';

export interface Donnees {
  mesures: Mesure[];
  journees: Journee[];
  nuits: Nuit[];
  photos: Photo[];
  profil: Profil;
  pret: boolean;
  erreur?: string;
}

export function useDonnees(repo: Repo): Donnees {
  const [mesures, setMesures] = useState<Mesure[]>([]);
  const [journees, setJournees] = useState<Journee[]>([]);
  const [nuits, setNuits] = useState<Nuit[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [profil, setProfil] = useState<Profil>(PROFIL_DEFAUT);
  const [charge, setCharge] = useState({ m: false, j: false });
  const [erreur, setErreur] = useState<string>();

  useEffect(() => {
    const err = (e: Error) => setErreur(e.message);
    const a = repo.ecouter('mesures', (d) => (setMesures(d), setCharge((c) => ({ ...c, m: true }))), err);
    const b = repo.ecouter('journal', (d) => (setJournees(d), setCharge((c) => ({ ...c, j: true }))), err);
    const n = repo.ecouter('sommeil', setNuits, err);
    const ph = repo.ecouter('photos', setPhotos, err);
    const c = repo.ecouterProfil(setProfil);
    return () => (a(), b(), n(), ph(), c());
  }, [repo]);

  return { mesures, journees, nuits, photos, profil, pret: charge.m && charge.j, erreur };
}
