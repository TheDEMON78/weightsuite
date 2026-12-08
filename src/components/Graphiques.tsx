import '../lib/canvas';
import { Component, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type ChartData,
  type ChartOptions,
  type ScriptableContext,
} from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';
import type { MesureCalculee } from '../lib/calc';
import { fmtCourt, fmtJour } from '../lib/dates';
import { num } from '../lib/format';
import type { CleCouleur, Journee, Nuit, Profil } from '../lib/types';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend, Filler);
ChartJS.defaults.font.family = 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
ChartJS.defaults.locale = 'fr-FR';

/** Couleurs par défaut (thème courant) de chaque courbe réglable. */
export function couleursParDefaut(): Record<CleCouleur, string> {
  const c = lireCouleurs();
  return {
    masse: c.accent, tourTaille: c.accent2, objectif: c.obj, pas: c.fort,
    score: c.accent, fc: c.accent2, profond: '#3b5bdb', paradoxal: '#9b6cd8', leger: '#9aa3ab', eveil: '#f0a04b',
  };
}

/** Couleur d'une courbe : celle choisie dans Réglages, sinon celle du thème. */
function couleur(profil: Profil | undefined, cle: CleCouleur): string {
  return profil?.couleurs?.[cle] || couleursParDefaut()[cle];
}

function lireCouleurs() {
  const s = getComputedStyle(document.documentElement);
  const v = (n: string) => s.getPropertyValue(n).trim();
  return {
    texte: v('--muted'), fort: v('--text'), grille: v('--grid'), surface: v('--surface'), bordure: v('--border'),
    accent: v('--accent'), accent2: v('--accent-2'), obj: v('--warn'),
  };
}

/** Couleurs du thème courant, relues quand le thème change. */
function useCouleurs() {
  const [c, setC] = useState(lireCouleurs);
  const [etroit, setEtroit] = useState(() => matchMedia('(max-width: 760px)').matches);
  useEffect(() => {
    const maj = () => requestAnimationFrame(() => setC(lireCouleurs()));
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const mw = matchMedia('(max-width: 760px)');
    const largeur = () => setEtroit(mw.matches);
    mq.addEventListener('change', maj);
    mw.addEventListener('change', largeur);
    window.addEventListener('ws-theme', maj);
    return () => {
      mq.removeEventListener('change', maj);
      mw.removeEventListener('change', largeur);
      window.removeEventListener('ws-theme', maj);
    };
  }, []);
  return { c, etroit };
}

/**
 * Le système (Android, macOS) peut libérer la surface de dessin d'un canvas : mise en veille,
 * changement d'application, pression mémoire GPU… Chart.js ne redessine pas tout seul et la zone
 * reste vide. On remonte donc le graphique quand l'appli revient au premier plan ou quand le
 * navigateur signale la perte / restauration du contexte du canvas.
 */
function Cadre({ children }: { children: ReactNode }) {
  const [cle, setCle] = useState(0);
  const boite = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let attente: ReturnType<typeof setTimeout> | undefined;
    const redessiner = () => {
      clearTimeout(attente);
      attente = setTimeout(() => setCle((k) => k + 1), 150);
    };
    const visible = () => document.visibilityState === 'visible' && redessiner();
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('pageshow', redessiner);
    const canvas = boite.current?.querySelector('canvas');
    canvas?.addEventListener('contextlost', redessiner);
    canvas?.addEventListener('contextrestored', redessiner);
    return () => {
      clearTimeout(attente);
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener('pageshow', redessiner);
      canvas?.removeEventListener('contextlost', redessiner);
      canvas?.removeEventListener('contextrestored', redessiner);
    };
  }, [cle]);
  return <div ref={boite} key={cle} className="graph">{children}</div>;
}

/** Si un graphique plante, on affiche un message et un bouton pour le redessiner au lieu d'une zone vide. */
class GardeGraphique extends Component<{ children: ReactNode }, { erreur: boolean; essai: number }> {
  state = { erreur: false, essai: 0 };
  static getDerivedStateFromError() {
    return { erreur: true };
  }
  componentDidCatch(e: unknown) {
    console.error('Graphique :', e);
  }
  render() {
    if (this.state.erreur) {
      return (
        <div className="graph graph-erreur">
          <div>Le graphique n'a pas pu s'afficher.</div>
          <button className="btn petit secondaire" onClick={() => this.setState((s) => ({ erreur: false, essai: s.essai + 1 }))}>Réessayer</button>
        </div>
      );
    }
    return <Cadre key={this.state.essai}>{this.props.children}</Cadre>;
  }
}

/**
 * Axe vertical à graduations compactes sur téléphone : nombres seuls, unité en titre,
 * couleur de la courbe associée (pour savoir quel axe lit quelle courbe).
 */
function axe(couleurTexte: string, unite: string, etroit: boolean, position: 'left' | 'right', extra: Record<string, unknown> = {}) {
  const { ticks, ...reste } = extra as { ticks?: Record<string, unknown> };
  return {
    position,
    // Sur téléphone, les axes de droite restent compacts : pas de titre (la couleur indique la courbe), graduations serrées.
    title: { display: etroit && position === 'left', text: unite, color: couleurTexte, font: { size: 10 } },
    ticks: {
      color: couleurTexte,
      font: { size: etroit ? (position === 'right' ? 9 : 10) : 12 },
      padding: etroit ? 2 : 3,
      maxTicksLimit: etroit ? 6 : 11,
      callback: (v: string | number) => (etroit ? `${v}` : `${v} ${unite}`),
      ...ticks,
    },
    grid: { display: false },
    border: { display: false },
    ...reste,
  };
}

function baseOptions(c: ReturnType<typeof lireCouleurs>, etroit: boolean) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    resizeDelay: 120, // évite les rafales de redimensionnement (plein écran, fenêtre déplacée)
    animation: { duration: 400 },
    interaction: { mode: 'index' as const, intersect: false },
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: { color: c.texte, usePointStyle: true, pointStyle: 'circle', boxWidth: 8, boxHeight: 8, padding: etroit ? 10 : 16, font: { size: etroit ? 11 : 12 } },
      },
      tooltip: {
        backgroundColor: c.surface, titleColor: c.fort, bodyColor: c.fort, borderColor: c.bordure, borderWidth: 1,
        padding: 10, cornerRadius: 10, usePointStyle: true, boxPadding: 4,
      },
    },
  };
}

export function GraphiquePoids({ mesures, profil }: { mesures: MesureCalculee[]; profil: Profil }) {
  const { c, etroit } = useCouleurs();
  const pts = mesures.filter((m) => m.masse !== undefined || m.tourTaille !== undefined);
  const derniere = [...pts].reverse().find((m) => m.masse !== undefined)?.masse ?? 0;
  const prochain = [...profil.objectifs].sort((a, b) => b.poids - a.poids).find((o) => o.poids < derniere);
  const cm = couleur(profil, 'masse'), ct = couleur(profil, 'tourTaille'), co = couleur(profil, 'objectif');
  const aTour = pts.some((m) => m.tourTaille !== undefined);
  const data: ChartData<'line'> = {
    labels: pts.map((m) => m.date),
    datasets: [
      {
        label: 'Masse',
        data: pts.map((m) => m.masse ?? null),
        borderColor: cm,
        borderWidth: 3,
        backgroundColor: (ctx: ScriptableContext<'line'>) => {
          const { chart } = ctx;
          if (!chart.chartArea) return cm + '22';
          const g = chart.ctx.createLinearGradient(0, chart.chartArea.top, 0, chart.chartArea.bottom);
          g.addColorStop(0, cm + '55');
          g.addColorStop(1, cm + '00');
          return g;
        },
        fill: 'start',
        tension: 0.35,
        spanGaps: true,
        yAxisID: 'y',
        pointRadius: etroit ? 0 : 3,
        pointHoverRadius: 6,
        pointBackgroundColor: c.surface,
        pointBorderWidth: 2,
      },
      ...(aTour
        ? [{
            label: 'Tour de taille',
            data: pts.map((m) => m.tourTaille ?? null),
            borderColor: ct,
            backgroundColor: ct,
            borderWidth: 2,
            spanGaps: true,
            yAxisID: 'y2',
            pointRadius: 4,
            pointHoverRadius: 6,
            borderDash: [5, 5],
          }]
        : []),
      ...(prochain
        ? [{
            label: `Objectif ${num(prochain.poids)} kg`,
            data: pts.map(() => prochain.poids),
            borderColor: co,
            backgroundColor: co,
            borderWidth: 2,
            borderDash: [8, 6],
            pointRadius: 0,
            pointHoverRadius: 0,
            yAxisID: 'y',
          }]
        : []),
    ],
  };
  const b = baseOptions(c, etroit);
  const options: ChartOptions<'line'> = {
    ...b,
    plugins: {
      ...b.plugins,
      tooltip: {
        ...b.plugins.tooltip,
        callbacks: {
          title: (items) => (items.length ? fmtJour(String(items[0].label)) : ''),
          label: (i) => ` ${i.dataset.label?.startsWith('Objectif') ? 'Objectif' : i.dataset.label} : ${num(i.parsed.y)} ${i.dataset.yAxisID === 'y2' ? 'cm' : 'kg'}`,
        },
      },
    },
    scales: {
      x: {
        ticks: { color: c.texte, maxRotation: 0, autoSkipPadding: 18, callback(v) { return fmtCourt(String(this.getLabelForValue(Number(v)))); } },
        grid: { display: false },
        border: { color: c.bordure },
      },
      y: { ...axe(c.texte, 'kg', etroit, 'left'), grid: { color: c.grille } },
      y2: { ...axe(ct, 'cm', etroit, 'right'), display: aTour },

    },
  };
  return (
    <GardeGraphique>
      <Line data={data} options={options} />
    </GardeGraphique>
  );
}

/**
 * Arrondit seulement le haut de la colonne empilée et sa base, pas chaque étage.
 * Chart.js empile les barres dans l'ordre des jeux de données (le premier en bas).
 */
function arrondiEmpile(ctx: ScriptableContext<'bar'>) {
  const r = 5;
  const { chart, dataIndex: i, datasetIndex: k } = ctx;
  const barres = chart.data.datasets
    .map((ds, idx) => ({ ds, idx }))
    .filter(({ ds, idx }) => (ds.type ?? 'bar') === 'bar' && chart.isDatasetVisible(idx) && Number(ds.data[i]) > 0);
  if (!barres.length) return 0;
  const enBas = barres[0].idx === k;
  const enHaut = barres[barres.length - 1].idx === k;
  return { topLeft: enHaut ? r : 0, topRight: enHaut ? r : 0, bottomLeft: enBas ? r : 0, bottomRight: enBas ? r : 0 };
}

/** Graphique d'activité sur une suite de jours (ex. tous les jours d'un mois). */
export function GraphiqueActivite({ dates, journees, profil }: { dates: string[]; journees: Journee[]; profil: Profil }) {
  const { c, etroit } = useCouleurs();
  const parDate = new Map(journees.map((j) => [j.date, j]));
  const triees = dates.map((d) => parDate.get(d) ?? ({ id: d, date: d, repas: {}, activites: {} } as Journee));
  const data: ChartData<'bar' | 'line'> = {
    labels: triees.map((j) => j.date),
    datasets: [
      {
        type: 'line' as const,
        label: 'Pas',
        data: triees.map((j) => j.pas ?? null),
        borderColor: couleur(profil, 'pas'),
        backgroundColor: couleur(profil, 'pas'),
        borderWidth: 2,
        pointRadius: etroit ? 0 : 2,
        tension: 0.35,
        spanGaps: true,
        yAxisID: 'y2',
        order: 0,
      },
      ...profil.activites.map((a) => ({
        type: 'bar' as const,
        label: a.label,
        data: triees.map((j) => j.activites?.[a.id] ?? 0),
        backgroundColor: a.couleur,
        borderRadius: arrondiEmpile,
        borderSkipped: false,
        maxBarThickness: 22,
        stack: 'min',
        yAxisID: 'y',
        order: 1,
      })),
    ],
  };
  const b = baseOptions(c, etroit);
  const options: ChartOptions<'bar' | 'line'> = {
    ...b,
    plugins: {
      ...b.plugins,
      tooltip: {
        ...b.plugins.tooltip,
        filter: (i) => i.parsed.y !== 0 && i.parsed.y !== null,
        callbacks: {
          title: (items) => (items.length ? fmtJour(String(items[0].label)) : ''),
          label: (i) => ` ${i.dataset.label} : ${num(i.parsed.y, 0)} ${i.dataset.label === 'Pas' ? 'pas' : 'min'}`,
        },
      },
    },
    scales: {
      x: {
        stacked: true,
        ticks: { color: c.texte, maxRotation: 0, autoSkipPadding: 8, callback(v) { return String(Number(String(this.getLabelForValue(Number(v))).slice(8, 10))); } },
        grid: { display: false },
        border: { color: c.bordure },
      },
      y: { ...axe(c.texte, 'min', etroit, 'left'), stacked: true, beginAtZero: true, grid: { color: c.grille } },
      y2: axe(couleur(profil, 'pas'), 'pas', etroit, 'right', { beginAtZero: true }),
    },
  };
  return (
    <GardeGraphique>
      <Bar data={data as ChartData<'bar'>} options={options as ChartOptions<'bar'>} />
    </GardeGraphique>
  );
}

/** Nuits d'un mois : phases empilées (heures) + score et fréquence cardiaque. */
export function GraphiqueSommeil({ dates, nuits, profil }: { dates: string[]; nuits: Nuit[]; profil?: Profil }) {
  const { c, etroit } = useCouleurs();
  const parDate = new Map(nuits.map((n) => [n.date, n]));
  const lignes = dates.map((d) => parDate.get(d));
  const h = (min?: number) => (min === undefined ? null : Math.round((min / 60) * 100) / 100);
  // Sommeil léger = durée de la nuit − profond − paradoxal − éveil (calculé, d'où le gris)
  const leger = (n?: Nuit) =>
    n?.duree === undefined ? null : h(Math.max(0, n.duree - (n.profond ?? 0) - (n.paradoxal ?? 0) - (n.eveil ?? 0)));
  const barre = (label: string, couleur: string, data: (number | null)[]) => ({
    type: 'bar' as const, label, data, backgroundColor: couleur, borderRadius: arrondiEmpile,
    borderSkipped: false, maxBarThickness: 22, stack: 'nuit', yAxisID: 'y', order: 1,
  });
  const ligne = (label: string, couleur: string, data: (number | null)[], axe: 'yScore' | 'yFc') => ({
    type: 'line' as const, label, data, borderColor: couleur, backgroundColor: couleur, borderWidth: 2,
    pointRadius: etroit ? 0 : 2, tension: 0.35, spanGaps: true, yAxisID: axe, order: 0,
  });
  const data: ChartData<'bar' | 'line'> = {
    labels: dates,
    datasets: [
      ligne('Score', couleur(profil, 'score'), lignes.map((n) => n?.score ?? null), 'yScore'),
      ligne('Fréquence cardiaque', couleur(profil, 'fc'), lignes.map((n) => n?.fc ?? null), 'yFc'),
      barre('Profond', couleur(profil, 'profond'), lignes.map((n) => h(n?.profond))),
      barre('Paradoxal', couleur(profil, 'paradoxal'), lignes.map((n) => h(n?.paradoxal))),
      barre('Léger (calculé)', couleur(profil, 'leger'), lignes.map(leger)),
      barre('Éveil', couleur(profil, 'eveil'), lignes.map((n) => h(n?.eveil))),
    ],
  };
  const b = baseOptions(c, etroit);
  const heures = (v: number) => `${Math.floor(v)} h ${String(Math.round((v % 1) * 60)).padStart(2, '0')}`;
  const options: ChartOptions<'bar' | 'line'> = {
    ...b,
    plugins: {
      ...b.plugins,
      tooltip: {
        ...b.plugins.tooltip,
        filter: (i) => i.parsed.y !== null && i.parsed.y !== 0,
        callbacks: {
          title: (items) => {
            if (!items.length) return '';
            const n = parDate.get(String(items[0].label));
            return `${fmtJour(String(items[0].label))}${n?.duree !== undefined ? ` · ${heures(n.duree / 60)}` : ''}`;
          },
          label: (i) => {
            if (i.dataset.label === 'Score') return ` Score : ${num(i.parsed.y, 0)}`;
            if (i.dataset.label === 'Fréquence cardiaque') return ` Fréquence cardiaque : ${num(i.parsed.y, 0)} bpm`;
            return ` ${i.dataset.label} : ${heures(i.parsed.y)}`;
          },
        },
      },
    },
    scales: {
      x: {
        stacked: true,
        ticks: { color: c.texte, maxRotation: 0, autoSkipPadding: 8, callback(v) { return String(Number(String(this.getLabelForValue(Number(v))).slice(8, 10))); } },
        grid: { display: false },
        border: { color: c.bordure },
      },
      y: { ...axe(c.texte, 'h', etroit, 'left'), stacked: true, beginAtZero: true, grid: { color: c.grille } },
      // Deux axes à droite, chacun de la couleur de sa courbe : score (0–100) et fréquence cardiaque (40–90 bpm).
      yScore: axe(couleur(profil, 'score'), 'score', etroit, 'right', { min: 0, max: 100, ticks: { stepSize: 20, callback: (v: string | number) => `${v}` } }),
      yFc: axe(couleur(profil, 'fc'), 'bpm', etroit, 'right', { min: 40, max: 90, ticks: { stepSize: 10 } }),
    },
  };
  return (
    <GardeGraphique>
      <Bar data={data as ChartData<'bar'>} options={options as ChartOptions<'bar'>} />
    </GardeGraphique>
  );
}
