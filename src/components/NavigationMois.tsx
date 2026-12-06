import { today } from '../lib/dates';
import { decalerMois, moisDe, nomMois } from '../lib/mois';
import { IcDroite, IcGauche } from './Icones';

/** ‹ Novembre 2026 › — navigation mois par mois, jusqu'au mois en cours. */
export function NavigationMois({ mois, setMois, premier }: { mois: string; setMois: (m: string) => void; premier: string }) {
  const courant = moisDe(today());
  return (
    <div className="navigation-mois">
      <button className="btn-rond petit" onClick={() => setMois(decalerMois(mois, -1))} disabled={mois <= premier} aria-label="Mois précédent"><IcGauche /></button>
      <div className="centre">
        <div className="mois-titre">{nomMois(mois)}</div>
        {mois !== courant && <button className="btn lien petit-texte" onClick={() => setMois(courant)}>Revenir au mois en cours</button>}
      </div>
      <button className="btn-rond petit" onClick={() => setMois(decalerMois(mois, 1))} disabled={mois >= courant} aria-label="Mois suivant"><IcDroite /></button>
    </div>
  );
}

/** Mois du jour donné, sans dépasser le mois en cours. */
export const moisBorne = (jour: string) => (moisDe(jour) < moisDe(today()) ? moisDe(jour) : moisDe(today()));

/** Premier mois contenant des données (pour borner la flèche « mois précédent »). */
export const premierMois = (dates: string[]) => dates.reduce((min, d) => (moisDe(d) < min ? moisDe(d) : min), moisDe(today()));
