import { useEffect, useState, type ReactNode } from 'react';
import { totalActivite } from '../lib/calc';
import { today } from '../lib/dates';
import { joursDuMois, moisDe, nomMois } from '../lib/mois';
import { num } from '../lib/format';
import type { Journee, Profil } from '../lib/types';
import { GraphiqueActivite } from './Graphiques';
import { moisBorne, NavigationMois, premierMois } from './NavigationMois';

/**
 * Sport et pas d'un mois calendaire, avec navigation mois par mois (mois en cours par défaut).
 * Le mois peut être piloté par la page (`mois` + `setMois`) pour synchroniser l'historique.
 */
export function ActiviteMensuelle({ journees, profil, action, jour, mois: moisPilote, setMois: setMoisPilote }: {
  journees: Journee[];
  profil: Profil;
  action?: ReactNode;
  /** Jour sélectionné ailleurs sur la page : le graphique se place sur son mois. */
  jour?: string;
  mois?: string;
  setMois?: (m: string) => void;
}) {
  const [moisLocal, setMoisLocal] = useState(() => moisBorne(jour ?? today()));
  useEffect(() => {
    if (jour && !setMoisPilote) setMoisLocal(moisBorne(jour));
  }, [jour, setMoisPilote]);
  const mois = moisPilote ?? moisLocal;
  const setMois = setMoisPilote ?? setMoisLocal;
  const premier = premierMois(journees.map((j) => j.date));
  const jours = joursDuMois(mois);
  const duMois = journees.filter((j) => moisDe(j.date) === mois && j.date <= today());
  const minutes = duMois.reduce((s, j) => s + totalActivite(j), 0);
  const actifs = duMois.filter((j) => totalActivite(j) > 0).length;
  const avecPas = duMois.filter((j) => j.pas);
  const pasMoy = avecPas.length ? avecPas.reduce((s, j) => s + j.pas!, 0) / avecPas.length : undefined;

  return (
    <div className="carte">
      <div className="ligne-entre">
        <h2>Sport et pas</h2>
        {action}
      </div>
      <NavigationMois mois={mois} setMois={setMois} premier={premier} />
      <div className="resume-mois">
        <span><b>{minutes}</b> min de sport</span>
        <span><b>{actifs}</b> jour{actifs > 1 ? 's' : ''} actif{actifs > 1 ? 's' : ''}</span>
        <span><b>{pasMoy !== undefined ? num(pasMoy, 0) : '—'}</b> pas / jour en moyenne</span>
      </div>
      {duMois.length ? (
        <GraphiqueActivite dates={jours} journees={duMois} profil={profil} />
      ) : (
        <p className="muted vide-mois">Aucune journée renseignée en {nomMois(mois).toLowerCase()}.</p>
      )}
    </div>
  );
}
