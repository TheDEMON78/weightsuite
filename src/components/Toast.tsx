import { useEffect, useState } from 'react';
import { IcCoche, IcHorsLigne } from './Icones';

/** Petit message de confirmation en bas de l'écran. */
let afficher: ((m: string, erreur?: boolean) => void) | null = null;
export const toast = (m: string) => afficher?.(m);
/** Message d'erreur, affiché plus longtemps. */
export const toastErreur = (m: string) => afficher?.(m, true);

export function ZoneToast() {
  const [msg, setMsg] = useState<{ t: string; id: number; erreur?: boolean } | null>(null);
  useEffect(() => {
    afficher = (t, erreur) => setMsg({ t, id: Date.now(), erreur });
    return () => {
      afficher = null;
    };
  }, []);
  useEffect(() => {
    if (!msg) return;
    const h = setTimeout(() => setMsg(null), msg.erreur ? 8000 : 2400);
    return () => clearTimeout(h);
  }, [msg]);
  return (
    <div className="zone-toast" role="status" aria-live="polite">
      {msg && (
        <div key={msg.id} className={`toast ${msg.erreur ? 'erreur' : ''}`}>
          {msg.erreur ? <IcHorsLigne width={18} height={18} /> : <IcCoche width={18} height={18} />} {msg.t}
        </div>
      )}
    </div>
  );
}
