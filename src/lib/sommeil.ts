import JSZip from 'jszip';
import { parseDateFr } from './dates';
import { parseNombre } from './format';
import {
  NS_TABLE, dateCellule, indexColonnes, lireFeuille, normaliser, txt, type Cellule,
} from './odsImport';
import type { Nuit } from './types';

/**
 * Lit une durée et la renvoie en minutes. Formats acceptés :
 * « 7h32 », « 7 h 32 », « 7h », « 07:32 », « 07:32:00 », « 32 min », « 1h05min »,
 * une fraction de journée issue d'un tableur (< 1, ex. 0,3139 = 7 h 32),
 * un nombre seul : en minutes ; sauf si `heuresSiPetit` (durée de la nuit) et ≤ 24 → heures (ex. 7,5).
 */
export function parseDuree(v: unknown, heuresSiPetit = false): number | undefined {
  if (v === null || v === undefined || v === '') return undefined;
  if (typeof v === 'number') {
    if (!Number.isFinite(v) || v < 0) return undefined;
    if (v > 0 && v < 1) return Math.round(v * 24 * 60);
    return Math.round(heuresSiPetit && v <= 24 ? v * 60 : v);
  }
  const s = String(v).trim().toLowerCase().replace(',', '.');
  if (!s) return undefined;
  let m = s.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
  if (m) return Number(m[1]) * 60 + Number(m[2]) + Math.round(Number(m[3] ?? 0) / 60);
  m = s.match(/^(?:(\d+(?:\.\d+)?)\s*h(?:eures?)?)?\s*(?:(\d+)\s*(?:min|mn|m)?)?$/);
  if (m && (m[1] || m[2])) {
    if (!m[1] && /^\d+$/.test(s)) return parseDuree(Number(s), heuresSiPetit); // nombre seul
    return Math.round(Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0));
  }
  const n = parseNombre(s);
  return n === undefined ? undefined : parseDuree(n, heuresSiPetit);
}

/** 452 → « 7 h 32 », 45 → « 45 min » */
export function fmtDuree(min?: number): string {
  if (min === undefined || min === null || Number.isNaN(min)) return '';
  const r = Math.round(min);
  if (r < 60) return `${r} min`;
  return `${Math.floor(r / 60)} h ${String(r % 60).padStart(2, '0')}`;
}

/** Pour un champ de saisie ou un tableau : 452 → « 7h32 », 11 → « 11 min » */
export const dureeChamp = (min?: number) =>
  min === undefined ? '' : Math.round(min) < 60 ? `${Math.round(min)} min`
    : `${Math.floor(Math.round(min) / 60)}h${String(Math.round(min) % 60).padStart(2, '0')}`;

const COLONNES: Record<string, string[]> = {
  date: ['date'],
  fc: ['frequence', 'bpm', 'cardiaque', 'fc '],
  duree: ['duree', 'nuit'],
  score: ['score'],
  profond: ['profond'],
  paradoxal: ['paradoxal', 'rem'],
  eveil: ['eveil', 'reveil'],
};

/** Transforme un tableau de lignes (1re ligne = en-têtes) en nuits. */
export function lignesVersNuits(lignes: Cellule[][]): { nuits: Nuit[]; avertissements: string[] } {
  const avertissements: string[] = [];
  const iEntete = lignes.findIndex((l) => l.some((c) => normaliser(txt(c)).includes('sommeil') || normaliser(txt(c)).includes('frequence')));
  if (iEntete < 0) return { nuits: [], avertissements: ['Colonnes du sommeil introuvables (en-têtes attendus : Date, Fréquence cardiaque moyenne, Durée de la nuit…).'] };
  const col = indexColonnes(lignes[iEntete], COLONNES);
  if (col.date === undefined) avertissements.push('Colonne « Date » introuvable : la première colonne est utilisée.');
  const parDate = new Map<string, Nuit>();
  for (const l of lignes.slice(iEntete + 1)) {
    const brut = l[col.date ?? 0];
    const date = typeof brut === 'string' ? parseDateFr(brut) : dateCellule(brut);
    if (!date) continue;
    const n: Nuit = { id: date, date };
    if (col.fc !== undefined) n.fc = parseNombre(l[col.fc] ?? undefined);
    if (col.score !== undefined) n.score = parseNombre(l[col.score] ?? undefined);
    for (const k of ['duree', 'profond', 'paradoxal', 'eveil'] as const) {
      if (col[k] !== undefined) n[k] = parseDuree(l[col[k]], k === 'duree');
    }
    const rempli = ['fc', 'duree', 'score', 'profond', 'paradoxal', 'eveil'].some((k) => n[k as keyof Nuit] !== undefined);
    if (!rempli) continue;
    if (parDate.has(date)) avertissements.push(`Deux lignes pour le ${date} : la dernière est conservée.`);
    // supprime les champs vides (Firestore n'aime pas undefined)
    for (const k of Object.keys(n) as (keyof Nuit)[]) if (n[k] === undefined) delete n[k];
    parDate.set(date, n);
  }
  const manquantes = Object.keys(COLONNES).filter((k) => col[k] === undefined && k !== 'date');
  if (manquantes.length) avertissements.push(`Colonnes non trouvées : ${manquantes.join(', ')}.`);
  return { nuits: [...parDate.values()], avertissements };
}

function lireCsv(texte: string): Cellule[][] {
  const premiere = texte.split(/\r?\n/)[0] ?? '';
  const sep = (premiere.match(/;/g)?.length ?? 0) >= (premiere.match(/,/g)?.length ?? 0) ? ';' : premiere.includes('\t') ? '\t' : ',';
  const lignes: string[][] = [];
  let ligne: string[] = [], champ = '', guillemets = false;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (guillemets) {
      if (c === '"' && texte[i + 1] === '"') (champ += '"'), i++;
      else if (c === '"') guillemets = false;
      else champ += c;
    } else if (c === '"') guillemets = true;
    else if (c === sep) (ligne.push(champ), (champ = ''));
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texte[i + 1] === '\n') i++;
      ligne.push(champ); lignes.push(ligne); ligne = []; champ = '';
    } else champ += c;
  }
  if (champ || ligne.length) (ligne.push(champ), lignes.push(ligne));
  return lignes.map((l) => l.map((v) => (v.trim() === '' ? null : v.replace(/^﻿/, '').trim())));
}

/** Importe un fichier .ods ou .csv contenant les colonnes du sommeil. */
export async function importerSommeil(fichier: File): Promise<{ nuits: Nuit[]; avertissements: string[] }> {
  if (/\.(csv|txt|tsv)$/i.test(fichier.name)) return lignesVersNuits(lireCsv(await fichier.text()));
  const zip = await JSZip.loadAsync(await fichier.arrayBuffer()).catch(() => null);
  const xml = await zip?.file('content.xml')?.async('string');
  if (!xml) throw new Error('Format non reconnu : utilisez un classeur .ods (LibreOffice) ou un fichier .csv.');
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const avertissements: string[] = [];
  let nuits: Nuit[] = [];
  for (const t of Array.from(doc.getElementsByTagNameNS(NS_TABLE, 'table'))) {
    const r = lignesVersNuits(lireFeuille(t));
    if (r.nuits.length) {
      nuits = nuits.concat(r.nuits);
      avertissements.push(...r.avertissements);
    }
  }
  if (!nuits.length) avertissements.push('Aucune nuit trouvée dans ce fichier.');
  return { nuits, avertissements };
}
