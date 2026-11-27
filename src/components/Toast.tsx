import { useEffect, useState } from 'react';
import { IcCoche } from './Icones';

/** Petit message de confirmation en bas de l'écran. */
let afficher: ((m: string) => void) | null = null;
export const toast = (m: string) => afficher?.(m);

export function ZoneToast() {
  const [msg, setMsg] = useState<{ t: string; id: number } | null>(null);
  useEffect(() => {
    afficher = (t) => setMsg({ t, id: Date.now() });
    return () => {
      afficher = null;
    };
  }, []);
  useEffect(() => {
    if (!msg) return;
    const h = setTimeout(() => setMsg(null), 2400);
    return () => clearTimeout(h);
  }, [msg]);
  return (
    <div className="zone-toast" role="status" aria-live="polite">
      {msg && (
        <div key={msg.id} className="toast">
          <IcCoche width={18} height={18} /> {msg.t}
        </div>
      )}
    </div>
  );
}
