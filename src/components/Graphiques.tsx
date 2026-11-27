import { useEffect, useState } from 'react';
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
import type { Journee, Profil } from '../lib/types';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend, Filler);
ChartJS.defaults.font.family = 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
ChartJS.defaults.locale = 'fr-FR';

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

function baseOptions(c: ReturnType<typeof lireCouleurs>, etroit: boolean) {
  return {
    responsive: true,
    maintainAspectRatio: false,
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
  const aTour = pts.some((m) => m.tourTaille !== undefined);
  const data: ChartData<'line'> = {
    labels: pts.map((m) => m.date),
    datasets: [
      {
        label: 'Masse',
        data: pts.map((m) => m.masse ?? null),
        borderColor: c.accent,
        borderWidth: 3,
        backgroundColor: (ctx: ScriptableContext<'line'>) => {
          const { chart } = ctx;
          if (!chart.chartArea) return c.accent + '22';
          const g = chart.ctx.createLinearGradient(0, chart.chartArea.top, 0, chart.chartArea.bottom);
          g.addColorStop(0, c.accent + '55');
          g.addColorStop(1, c.accent + '00');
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
            borderColor: c.accent2,
            backgroundColor: c.accent2,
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
            borderColor: c.obj,
            backgroundColor: c.obj,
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
          title: (items) => fmtJour(String(items[0].label)),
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
      y: { position: 'left', ticks: { color: c.texte, callback: (v) => `${v} kg` }, grid: { color: c.grille }, border: { display: false } },
      y2: { display: aTour && !etroit, position: 'right', ticks: { color: c.texte, callback: (v) => `${v} cm` }, grid: { display: false }, border: { display: false } },
    },
  };
  return (
    <div className="graph">
      <Line data={data} options={options} />
    </div>
  );
}

export function GraphiqueActivite({ journees, profil }: { journees: Journee[]; profil: Profil }) {
  const { c, etroit } = useCouleurs();
  const triees = [...journees].sort((a, b) => a.date.localeCompare(b.date));
  const data: ChartData<'bar' | 'line'> = {
    labels: triees.map((j) => j.date),
    datasets: [
      {
        type: 'line' as const,
        label: 'Pas',
        data: triees.map((j) => j.pas ?? null),
        borderColor: c.fort,
        backgroundColor: c.fort,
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
        borderRadius: 4,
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
          title: (items) => fmtJour(String(items[0].label)),
          label: (i) => ` ${i.dataset.label} : ${num(i.parsed.y, 0)} ${i.dataset.label === 'Pas' ? 'pas' : 'min'}`,
        },
      },
    },
    scales: {
      x: {
        stacked: true,
        ticks: { color: c.texte, maxRotation: 0, autoSkipPadding: 14, callback(v) { return fmtCourt(String(this.getLabelForValue(Number(v)))).slice(0, 5); } },
        grid: { display: false },
        border: { color: c.bordure },
      },
      y: { stacked: true, beginAtZero: true, ticks: { color: c.texte, callback: (v) => `${v} min` }, grid: { color: c.grille }, border: { display: false } },
      y2: { display: !etroit, position: 'right', beginAtZero: true, ticks: { color: c.texte }, grid: { display: false }, border: { display: false } },
    },
  };
  return (
    <div className="graph">
      <Bar data={data as ChartData<'bar'>} options={options as ChartOptions<'bar'>} />
    </div>
  );
}
