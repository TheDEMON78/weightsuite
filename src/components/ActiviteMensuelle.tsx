import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { totalActivite } from '../lib/calc';
import { today } from '../lib/dates';
import { decalerMois as decaler, joursDuMois, moisDe, nomMois } from '../lib/mois';
import { num } from '../lib/format';
import type { Journee, Profil } from '../lib/types';
import { GraphiqueActivite } from './Graphiques';
import { IcDroite, IcGauche } from './Icones';

/** Sport et pas d'un mois calendaire, avec navigation mois par mois (mois en cours par défaut). */
export function ActiviteMensuelle({ journees, profil, action, jour }: {
  journees: Journee[];
  profil: Profil;
  action?: ReactNode;
  /** Jour sélectionné ailleurs sur la page : le graphique se place sur son mois. */
  jour?: string;
}) {
  const courant = moisDe(today());
  const [mois, setMois] = useState(() => (jour && moisDe(jour) < courant ? moisDe(jour) : courant));
  useEffect(() => {
    if (jour) setMois(moisDe(jour) < courant ? moisDe(jour) : courant);
  }, [jour, courant]);
  const premier = useMemo(
    () => journees.reduce((min, j) => (moisDe(j.date) < min ? moisDe(j.date) : min), courant),
    [journees, courant],
  );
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
      <div className="navigation-mois">
        <button className="btn-rond petit" onClick={() => setMois(decaler(mois, -1))} disabled={mois <= premier} aria-label="Mois précédent"><IcGauche /></button>
        <div className="centre">
          <div className="mois-titre">{nomMois(mois)}</div>
          {mois !== courant && <button className="btn lien petit-texte" onClick={() => setMois(courant)}>Revenir au mois en cours</button>}
        </div>
        <button className="btn-rond petit" onClick={() => setMois(decaler(mois, 1))} disabled={mois >= courant} aria-label="Mois suivant"><IcDroite /></button>
      </div>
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
