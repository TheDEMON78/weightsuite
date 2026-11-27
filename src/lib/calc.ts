import type { Journee, Mesure, Objectif, Profil } from './types';

export interface MesureCalculee extends Mesure {
  variationRef?: number; // depuis la date de référence
  variationTraitement?: number; // depuis le début du traitement
  variationSemaine?: number; // depuis la pesée précédente
  imc?: number;
}

export const round1 = (n: number) => Math.round(n * 10) / 10;

export function imc(masse: number, tailleCm: number): number {
  return round1(masse / (tailleCm / 100) ** 2);
}

/** Masse de la première pesée à la date donnée ou après. */
function masseAuDepart(triees: Mesure[], date: string): number | undefined {
  return triees.find((m) => m.date >= date && m.masse !== undefined)?.masse;
}

/** Reproduit les colonnes calculées de la feuille « Mesures + courbe ». */
export function calculerMesures(mesures: Mesure[], profil: Profil): MesureCalculee[] {
  const triees = [...mesures].sort((a, b) => a.date.localeCompare(b.date));
  const ref = masseAuDepart(triees, profil.dateReference);
  const trt = masseAuDepart(triees, profil.dateTraitement);
  let precedente: number | undefined;
  return triees.map((m) => {
    const c: MesureCalculee = { ...m };
    if (m.masse !== undefined) {
      if (ref !== undefined && m.date >= profil.dateReference) c.variationRef = round1(m.masse - ref);
      if (trt !== undefined && m.date >= profil.dateTraitement) c.variationTraitement = round1(m.masse - trt);
      if (precedente !== undefined) c.variationSemaine = round1(m.masse - precedente);
      c.imc = imc(m.masse, profil.tailleCm);
      precedente = m.masse;
    }
    return c;
  });
}

export interface Resume {
  derniere?: MesureCalculee;
  min?: number;
  max?: number;
  moyenneHebdo?: number; // kg / semaine sur les 4 dernières pesées
  prochainObjectif?: Objectif;
  restant?: number;
  progression?: number; // 0..1 vers le prochain objectif depuis le max
}

export function resumer(calc: MesureCalculee[], profil: Profil): Resume {
  const pesees = calc.filter((m) => m.masse !== undefined);
  if (!pesees.length) return {};
  const derniere = pesees[pesees.length - 1];
  const masses = pesees.map((m) => m.masse!);
  const max = Math.max(...masses);
  const min = Math.min(...masses);
  const recentes = pesees.slice(-5);
  let moyenneHebdo: number | undefined;
  if (recentes.length >= 2) {
    const a = recentes[0];
    const jours = (new Date(derniere.date).getTime() - new Date(a.date).getTime()) / 86400000;
    if (jours > 0) moyenneHebdo = round1(((derniere.masse! - a.masse!) / jours) * 7);
  }
  const objectifs = [...profil.objectifs].sort((a, b) => b.poids - a.poids);
  const prochainObjectif = objectifs.find((o) => o.poids < derniere.masse!);
  const restant = prochainObjectif ? round1(derniere.masse! - prochainObjectif.poids) : undefined;
  const progression = prochainObjectif
    ? Math.max(0, Math.min(1, (max - derniere.masse!) / (max - prochainObjectif.poids)))
    : 1;
  return { derniere, min, max, moyenneHebdo, prochainObjectif, restant, progression };
}

export function totalActivite(j: Journee): number {
  return Object.values(j.activites ?? {}).reduce((s, v) => s + (v || 0), 0);
}

export function categorieImc(v?: number): { label: string; niveau: 0 | 1 | 2 | 3 | 4 } | undefined {
  if (v === undefined) return undefined;
  if (v >= 40) return { label: 'Obésité classe 3', niveau: 4 };
  if (v >= 35) return { label: 'Obésité classe 2', niveau: 3 };
  if (v >= 30) return { label: 'Obésité classe 1', niveau: 2 };
  if (v >= 25) return { label: 'Surpoids', niveau: 1 };
  return { label: 'Poids normal', niveau: 0 };
}
