import { useEffect } from 'react';
import { fmtCourt } from '../lib/dates';
import type { Photo } from '../lib/types';
import { IcCroix, IcDroite, IcGauche } from './Icones';

/** Affichage plein écran d'une photo, avec passage à la précédente / suivante (flèches, clavier). */
export function Visionneuse({ photos, index, setIndex }: { photos: Photo[]; index: number | null; setIndex: (i: number | null) => void }) {
  const p = index === null ? undefined : photos[index];
  useEffect(() => {
    if (index === null) return;
    const clavier = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIndex(null);
      if (e.key === 'ArrowLeft' && index > 0) setIndex(index - 1);
      if (e.key === 'ArrowRight' && index < photos.length - 1) setIndex(index + 1);
    };
    window.addEventListener('keydown', clavier);
    return () => window.removeEventListener('keydown', clavier);
  }, [index, photos.length, setIndex]);
  if (!p || index === null) return null;
  return (
    <div className="visionneuse" onClick={() => setIndex(null)} role="dialog" aria-label="Photo">
      <img src={p.image} alt={`Photo du ${fmtCourt(p.date)}`} onClick={(e) => e.stopPropagation()} />
      <div className="visionneuse-barre" onClick={(e) => e.stopPropagation()}>
        <button className="btn-rond" disabled={index === 0} onClick={() => setIndex(index - 1)} aria-label="Photo précédente"><IcGauche /></button>
        <span>{fmtCourt(p.date)} · {index + 1}/{photos.length}</span>
        <button className="btn-rond" disabled={index === photos.length - 1} onClick={() => setIndex(index + 1)} aria-label="Photo suivante"><IcDroite /></button>
        <button className="btn-rond" onClick={() => setIndex(null)} aria-label="Fermer"><IcCroix /></button>
      </div>
    </div>
  );
}
