/** Outils pour la navigation par mois calendaire (« 2026-11 »). */
const pad = (n: number) => String(n).padStart(2, '0');

export const moisDe = (iso: string) => iso.slice(0, 7);

export function decalerMois(mois: string, n: number): string {
  const [a, m] = mois.split('-').map(Number);
  const d = new Date(a, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function joursDuMois(mois: string): string[] {
  const [a, m] = mois.split('-').map(Number);
  const nb = new Date(a, m, 0).getDate();
  return Array.from({ length: nb }, (_, i) => `${mois}-${pad(i + 1)}`);
}

export function nomMois(mois: string): string {
  const [a, m] = mois.split('-').map(Number);
  const t = new Date(a, m - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return t.charAt(0).toUpperCase() + t.slice(1);
}
