import JSZip from 'jszip';
import { addDays, diffDays, parseDateFr } from './dates';
import { parseNombre } from './format';
import type { Journee, Mesure } from './types';

export const NS_TABLE = 'urn:oasis:names:tc:opendocument:xmlns:table:1.0';
const NS_OFFICE = 'urn:oasis:names:tc:opendocument:xmlns:office:1.0';
const NS_TEXT = 'urn:oasis:names:tc:opendocument:xmlns:text:1.0';

export type Cellule = string | number | null;

/** Lit une feuille ODS en tableau de lignes (valeurs typées : date ISO, nombre ou texte). */
export function lireFeuille(table: Element, maxCols = 20): Cellule[][] {
  const lignes: Cellule[][] = [];
  let vides = 0;
  for (const row of Array.from(table.getElementsByTagNameNS(NS_TABLE, 'table-row'))) {
    const repRow = Math.min(Number(row.getAttributeNS(NS_TABLE, 'number-rows-repeated') || 1), 1000);
    const cells: Cellule[] = [];
    for (const c of Array.from(row.children)) {
      if (c.localName !== 'table-cell' && c.localName !== 'covered-table-cell') continue;
      const rep = Number(c.getAttributeNS(NS_TABLE, 'number-columns-repeated') || 1);
      const type = c.getAttributeNS(NS_OFFICE, 'value-type');
      let v: Cellule = null;
      if (type === 'date') v = (c.getAttributeNS(NS_OFFICE, 'date-value') || '').slice(0, 10);
      else if (type === 'float' || type === 'percentage' || type === 'currency') {
        v = Number(c.getAttributeNS(NS_OFFICE, 'value'));
      } else {
        const t = Array.from(c.getElementsByTagNameNS(NS_TEXT, 'p'))
          .map((p) => p.textContent ?? '')
          .join(' ')
          .trim();
        v = t || null;
      }
      for (let i = 0; i < rep && cells.length < maxCols; i++) cells.push(v);
      if (cells.length >= maxCols) break;
    }
    const vide = cells.every((x) => x === null || x === '');
    vides = vide ? vides + repRow : 0;
    if (vides > 200) break;
    for (let i = 0; i < repRow; i++) lignes.push(cells);
  }
  return lignes;
}

export const txt = (v: Cellule) => (v === null || v === undefined ? '' : String(v).trim());
const nb = (v: Cellule) => parseNombre(v ?? undefined);

export function dateCellule(v: Cellule): string | null {
  if (v === null) return null;
  if (typeof v === 'number') {
    // numéro de série tableur (jours depuis 1899-12-30)
    const d = new Date(Date.UTC(1899, 11, 30) + v * 86400000);
    return d.toISOString().slice(0, 10);
  }
  return parseDateFr(v);
}

export function normaliser(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/-/g, ' ');
}

/** Mot-clé de colonne pour une activité : début du premier mot (« Renforcement musculaire » → « renfor »,
 *  qui reconnaît aussi l'en-tête « Renforcer muscles » du classeur). */
const cleActivite = (label: string) => normaliser(label).split(' ')[0].slice(0, 6);

export function indexColonnes(entete: Cellule[], motsCles: Record<string, string[]>): Record<string, number> {
  const res: Record<string, number> = {};
  const deja = new Set<number>();
  for (const [cle, mots] of Object.entries(motsCles)) {
    const i = entete.findIndex((h, idx) => !deja.has(idx) && mots.some((m) => normaliser(txt(h)).includes(m)));
    if (i >= 0) {
      res[cle] = i;
      deja.add(i);
    }
  }
  return res;
}

export interface ResultatImport {
  mesures: Mesure[];
  journees: Journee[];
  avertissements: string[];
}

export function importerMesures(lignes: Cellule[][]): Mesure[] {
  const col = indexColonnes(lignes[0] ?? [], {
    date: ['date'],
    masse: ['masse', 'poids'],
    tour: ['tour de taille', 'taille'],
    remarque: ['remarque'],
  });
  const parDate = new Map<string, Mesure>();
  for (const l of lignes.slice(1)) {
    const date = dateCellule(l[col.date ?? 0]);
    if (!date) continue;
    const masse = col.masse !== undefined ? nb(l[col.masse]) : undefined;
    const tour = col.tour !== undefined ? nb(l[col.tour]) : undefined;
    const remarque = col.remarque !== undefined ? txt(l[col.remarque]) : '';
    if (masse === undefined && tour === undefined && !remarque) continue;
    const prec = parDate.get(date);
    parDate.set(date, {
      id: date,
      date,
      masse: masse ?? prec?.masse,
      tourTaille: tour ?? prec?.tourTaille,
      remarque: [prec?.remarque, remarque].filter(Boolean).join(' ; ') || undefined,
    });
  }
  return [...parDate.values()];
}

export function importerJournees(
  lignes: Cellule[][],
  repas: { id: string; label: string }[],
  activites: { id: string; label: string }[],
  avertissements: string[] = [],
): Journee[] {
  const entete = lignes[0] ?? [];
  // Les deux colonnes « Collation » portent le même titre : on les attribue dans l'ordre.
  const cles: Record<string, string[]> = { date: ['date'] };
  for (const r of repas) cles['r:' + r.id] = [normaliser(r.label).split(' (')[0]];
  cles.eau = ['eau'];
  for (const a of activites) cles['a:' + a.id] = [normaliser(a.label), cleActivite(a.label)];
  cles.pas = ['pas'];
  cles.remarques = ['remarque'];
  const col = indexColonnes(entete, cles);

  const res: Journee[] = [];
  let precedente: string | null = null;
  for (const l of lignes.slice(1)) {
    let date = dateCellule(l[col.date ?? 0]);
    if (!date) continue;
    // Corrige les fautes de frappe (ex. « 23/11/28 » au milieu de 2026).
    if (precedente && (diffDays(precedente, date) > 31 || diffDays(precedente, date) < 0)) {
      const corrigee = addDays(precedente, 1);
      avertissements.push(`Date « ${txt(l[col.date ?? 0])} » corrigée en ${corrigee}.`);
      date = corrigee;
    }
    precedente = date;
    const j: Journee = { id: date, date, repas: {}, activites: {} };
    let rempli = false;
    for (const r of repas) {
      const i = col['r:' + r.id];
      const v = i !== undefined ? txt(l[i]) : '';
      if (v) {
        j.repas[r.id] = v;
        rempli = true;
      }
    }
    for (const a of activites) {
      const i = col['a:' + a.id];
      const v = i !== undefined ? nb(l[i]) : undefined;
      if (v) {
        j.activites[a.id] = v;
        rempli = true;
      }
    }
    if (col.eau !== undefined && nb(l[col.eau]) !== undefined) {
      j.eau = nb(l[col.eau]);
      rempli = true;
    }
    if (col.pas !== undefined && nb(l[col.pas]) !== undefined) {
      j.pas = nb(l[col.pas]);
      rempli = true;
    }
    if (col.remarques !== undefined && txt(l[col.remarques])) {
      j.remarques = txt(l[col.remarques]);
      rempli = true;
    }
    if (rempli) res.push(j);
  }
  return res;
}

/** Importe un classeur .ods au format du fichier « suivi-menus-sport ». */
export async function importerOds(
  fichier: ArrayBuffer,
  repas: { id: string; label: string }[],
  activites: { id: string; label: string }[],
): Promise<ResultatImport> {
  const zip = await JSZip.loadAsync(fichier);
  const xml = await zip.file('content.xml')?.async('string');
  if (!xml) throw new Error("Ce fichier n'est pas un classeur .ods valide.");
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const tables = Array.from(doc.getElementsByTagNameNS(NS_TABLE, 'table'));
  const avertissements: string[] = [];
  let mesures: Mesure[] = [];
  let journees: Journee[] = [];
  for (const t of tables) {
    const nom = normaliser(t.getAttributeNS(NS_TABLE, 'name') || '');
    const lignes = lireFeuille(t);
    const entete = normaliser(lignes[0]?.map(txt).join(' ') ?? '');
    if (nom.includes('mesure') || entete.includes('masse')) mesures = mesures.concat(importerMesures(lignes));
    else if (nom.includes('menu') || entete.includes('petit dejeuner'))
      journees = journees.concat(importerJournees(lignes, repas, activites, avertissements));
  }
  if (!mesures.length && !journees.length) avertissements.push('Aucune feuille reconnue dans ce fichier.');
  return { mesures, journees, avertissements };
}
