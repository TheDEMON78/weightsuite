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
} from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';
import type { MesureCalculee } from '../lib/calc';
import { fmtCourt } from '../lib/dates';
import type { Journee, Profil } from '../lib/types';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend, Filler);
ChartJS.defaults.font.family = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

function couleurs() {
  const s = getComputedStyle(document.documentElement);
  const v = (n: string) => s.getPropertyValue(n).trim();
  return { texte: v('--muted'), grille: v('--border'), accent: v('--accent'), accent2: v('--accent-2'), obj: v('--warn') };
}

export function GraphiquePoids({ mesures, profil }: { mesures: MesureCalculee[]; profil: Profil }) {
  const c = couleurs();
  const pts = mesures.filter((m) => m.masse !== undefined || m.tourTaille !== undefined);
  const prochain = [...profil.objectifs].sort((a, b) => b.poids - a.poids).find((o) => o.poids < (pts.at(-1)?.masse ?? 0));
  const data: ChartData<'line'> = {
    labels: pts.map((m) => fmtCourt(m.date)),
    datasets: [
      {
        label: 'Masse (kg)',
        data: pts.map((m) => m.masse ?? null),
        borderColor: c.accent,
        backgroundColor: c.accent + '22',
        fill: true,
        tension: 0.25,
        spanGaps: true,
        yAxisID: 'y',
        pointRadius: 3,
      },
      {
        label: 'Tour de taille (cm)',
        data: pts.map((m) => m.tourTaille ?? null),
        borderColor: c.accent2,
        backgroundColor: c.accent2,
        spanGaps: true,
        yAxisID: 'y2',
        pointRadius: 4,
        borderDash: [4, 4],
      },
      ...(prochain
        ? [{
            label: `Objectif : ${prochain.poids} kg`,
            data: pts.map(() => prochain.poids),
            borderColor: c.obj,
            borderWidth: 1.5,
            borderDash: [8, 6],
            pointRadius: 0,
            yAxisID: 'y',
          }]
        : []),
    ],
  };
  const options: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: { legend: { labels: { color: c.texte, boxWidth: 12 } } },
    scales: {
      x: { ticks: { color: c.texte, maxRotation: 0, autoSkipPadding: 12 }, grid: { color: c.grille } },
      y: { position: 'left', ticks: { color: c.texte }, grid: { color: c.grille }, title: { display: true, text: 'kg', color: c.texte } },
      y2: { position: 'right', ticks: { color: c.texte }, grid: { display: false }, title: { display: true, text: 'cm', color: c.texte } },
    },
  };
  return (
    <div className="graph">
      <Line data={data} options={options} />
    </div>
  );
}

export function GraphiqueActivite({ journees, profil }: { journees: Journee[]; profil: Profil }) {
  const c = couleurs();
  const triees = [...journees].sort((a, b) => a.date.localeCompare(b.date));
  const data: ChartData<'bar' | 'line'> = {
    labels: triees.map((j) => fmtCourt(j.date)),
    datasets: [
      ...profil.activites.map((a) => ({
        type: 'bar' as const,
        label: a.label,
        data: triees.map((j) => j.activites?.[a.id] ?? 0),
        backgroundColor: a.couleur,
        stack: 'min',
        yAxisID: 'y',
      })),
      {
        type: 'line' as const,
        label: 'Pas',
        data: triees.map((j) => j.pas ?? null),
        borderColor: c.texte,
        backgroundColor: c.texte,
        pointRadius: 2,
        tension: 0.2,
        spanGaps: true,
        yAxisID: 'y2',
      },
    ],
  };
  const options: ChartOptions<'bar' | 'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: { legend: { labels: { color: c.texte, boxWidth: 12 } } },
    scales: {
      x: { stacked: true, ticks: { color: c.texte, maxRotation: 0, autoSkipPadding: 12 }, grid: { display: false } },
      y: { stacked: true, beginAtZero: true, ticks: { color: c.texte }, grid: { color: c.grille }, title: { display: true, text: 'minutes', color: c.texte } },
      y2: { position: 'right', beginAtZero: true, ticks: { color: c.texte }, grid: { display: false }, title: { display: true, text: 'pas', color: c.texte } },
    },
  };
  return (
    <div className="graph">
      <Bar data={data as ChartData<'bar'>} options={options as ChartOptions<'bar'>} />
    </div>
  );
}
