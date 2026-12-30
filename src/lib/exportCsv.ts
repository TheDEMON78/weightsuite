import { calculerMesures } from './calc';
import { fmtCourt } from './dates';
import type { Journee, Mesure, Nuit, Profil } from './types';
import { dureeChamp } from './sommeil';

const cel = (v: unknown) => {
  if (v === undefined || v === null) return '';
  const s = typeof v === 'number' ? String(v).replace('.', ',') : String(v);
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const ligne = (vals: unknown[]) => vals.map(cel).join(';');

export function csvMesures(mesures: Mesure[], profil: Profil): string {
  const rows = calculerMesures(mesures, profil);
  return [
    ligne(['Date', 'Masse', `Variation depuis le ${fmtCourt(profil.dateReference)}`, 'Évolution avec le traitement',
      'Évolution par semaine', 'IMC', 'Tour de taille', 'Remarques']),
    ...rows.map((m) =>
      ligne([fmtCourt(m.date), m.masse, m.variationRef, m.variationTraitement, m.variationSemaine, m.imc, m.tourTaille, m.remarque]),
    ),
  ].join('\r\n');
}

export function csvJournal(journees: Journee[], profil: Profil): string {
  const triees = [...journees].sort((a, b) => a.date.localeCompare(b.date));
  return [
    ligne(['Date', ...profil.repas.map((r) => r.label), 'Eau (L)', ...profil.activites.map((a) => `${a.label} (min)`),
      'Total des pas du jour', 'Remarques']),
    ...triees.map((j) =>
      ligne([fmtCourt(j.date), ...profil.repas.map((r) => j.repas?.[r.id]), j.eau,
        ...profil.activites.map((a) => j.activites?.[a.id]), j.pas, j.remarques]),
    ),
  ].join('\r\n');
}

type Telechargeur = (nom: string, contenu: string) => void | Promise<void>;
let telechargeur: Telechargeur | null = null;
/** Permet à une plateforme (ex. Android) de remplacer le téléchargement navigateur. */
export function definirTelechargeur(f: Telechargeur) {
  telechargeur = f;
}

export async function telecharger(nom: string, contenu: string) {
  if (telechargeur) return telechargeur(nom, contenu);
  const blob = new Blob(['﻿' + contenu], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function csvSommeil(nuits: Nuit[]): string {
  const triees = [...nuits].sort((a, b) => a.date.localeCompare(b.date));
  return [
    ligne(['Date', 'Fréquence cardiaque moyenne (bpm)', 'Durée de la nuit', 'Score de sommeil', 'Sommeil profond',
      'Sommeil paradoxal', 'Éveil nocturne', 'Commentaire']),
    ...triees.map((n) =>
      ligne([fmtCourt(n.date), n.fc, dureeChamp(n.duree), n.score, dureeChamp(n.profond), dureeChamp(n.paradoxal), dureeChamp(n.eveil), n.commentaire]),
    ),
  ].join('\r\n');
}
