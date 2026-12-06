import type { SVGProps } from 'react';

/** Icônes au trait (24×24), héritent de la couleur du texte. */
function Base({ children, ...p }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
      {children}
    </svg>
  );
}
type P = SVGProps<SVGSVGElement>;

export const IcAccueil = (p: P) => <Base {...p}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V20h5v-6h4v6h5V9.5" /></Base>;
export const IcBalance = (p: P) => <Base {...p}><rect x="3" y="3" width="18" height="18" rx="5" /><path d="M8 9a5 5 0 0 1 8 0" /><path d="m12 11 1.5-2.5" /></Base>;
export const IcRepas = (p: P) => <Base {...p}><path d="M7 3v8a2 2 0 0 0 4 0V3" /><path d="M9 11v10" /><path d="M17 21V3c-2 1.5-3 4-3 7v3h3" /></Base>;
export const IcReglages = (p: P) => <Base {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></Base>;
export const IcPlus = (p: P) => <Base {...p}><path d="M12 5v14M5 12h14" /></Base>;
export const IcGauche = (p: P) => <Base {...p}><path d="m15 18-6-6 6-6" /></Base>;
export const IcDroite = (p: P) => <Base {...p}><path d="m9 18 6-6-6-6" /></Base>;
export const IcBas = (p: P) => <Base {...p}><path d="M12 5v14M19 12l-7 7-7-7" /></Base>;
export const IcHaut = (p: P) => <Base {...p}><path d="M12 19V5M5 12l7-7 7 7" /></Base>;
export const IcGoutte = (p: P) => <Base {...p}><path d="M12 2.7s6 6.3 6 11.3a6 6 0 0 1-12 0c0-5 6-11.3 6-11.3Z" /></Base>;
export const IcPas = (p: P) => <Base {...p}><path d="M4 16v-2.4C4 11.5 3 10.5 3 8c0-2.7 1.5-6 4.5-6C9.4 2 10 3.8 10 5.5c0 3.1-2 5.7-2 8.7V16a2 2 0 1 1-4 0Z" /><path d="M20 20v-2.4c0-2.1 1-3.1 1-5.6 0-2.7-1.5-6-4.5-6C14.6 6 14 7.8 14 9.5c0 3.1 2 5.7 2 8.7V20a2 2 0 1 0 4 0Z" /></Base>;
export const IcActivite = (p: P) => <Base {...p}><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></Base>;
export const IcCible = (p: P) => <Base {...p}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></Base>;
export const IcCalendrier = (p: P) => <Base {...p}><rect x="3" y="4" width="18" height="18" rx="3" /><path d="M16 2v4M8 2v4M3 10h18" /></Base>;
export const IcCoche = (p: P) => <Base {...p}><path d="M20 6 9 17l-5-5" /></Base>;
export const IcCroix = (p: P) => <Base {...p}><path d="M18 6 6 18M6 6l12 12" /></Base>;
export const IcCopier = (p: P) => <Base {...p}><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></Base>;
export const IcNuage = (p: P) => <Base {...p}><path d="M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9Z" /></Base>;
export const IcHorsLigne = (p: P) => <Base {...p}><path d="m2 2 20 20" /><path d="M5.8 5.8A7 7 0 0 0 9 19h8.5a4.5 4.5 0 0 0 1.4-.2" /><path d="M21.5 14.8A4.5 4.5 0 0 0 17.5 10h-1.8A7 7 0 0 0 10 5.1" /></Base>;
export const IcAppareil = (p: P) => <Base {...p}><rect x="5" y="2" width="14" height="20" rx="3" /><path d="M12 18h.01" /></Base>;
export const IcImporter = (p: P) => <Base {...p}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5M12 15V3" /></Base>;
export const IcExporter = (p: P) => <Base {...p}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m17 8-5-5-5 5M12 3v12" /></Base>;
export const IcSortie = (p: P) => <Base {...p}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></Base>;
export const IcCoeur = (p: P) => <Base {...p}><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z" /></Base>;
export const IcRegle = (p: P) => <Base {...p}><path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.4 2.4 0 0 1 0-3.4l2.6-2.6a2.4 2.4 0 0 1 3.4 0Z" /><path d="m14.5 12.5 2-2M11.5 9.5l2-2M8.5 6.5l2-2M17.5 15.5l2-2" /></Base>;
export const IcSoleil = (p: P) => <Base {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></Base>;
export const IcPhoto = (p: P) => <Base {...p}><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3Z" /><circle cx="12" cy="13" r="3.5" /></Base>;
export const IcLune = (p: P) => <Base {...p}><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" /></Base>;
export const IcAuto = (p: P) => <Base {...p}><circle cx="12" cy="12" r="9" /><path d="M12 3v18" /><path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" /></Base>;
