import { calculerMesures, resumer, totalActivite } from '../lib/calc';
import { addDays, fmtCourt, fmtLong, today } from '../lib/dates';
import { num, signe } from '../lib/format';
import type { Donnees } from '../lib/useDonnees';
import { GraphiqueActivite, GraphiquePoids } from '../components/Graphiques';

function Stat({ label, valeur, detail, ton }: { label: string; valeur: string; detail?: string; ton?: 'bon' | 'mauvais' }) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className={`stat-valeur ${ton ?? ''}`}>{valeur || '—'}</div>
      {detail && <div className="stat-detail">{detail}</div>}
    </div>
  );
}

const ton = (n?: number) => (n === undefined ? undefined : n <= 0 ? 'bon' : 'mauvais');

export function Tableau({ d, allerA }: { d: Donnees; allerA: (p: 'mesures' | 'journal') => void }) {
  const calc = calculerMesures(d.mesures, d.profil);
  const r = resumer(calc, d.profil);
  const depuis = addDays(today(), -6);
  const semaine = d.journees.filter((j) => j.date >= depuis);
  const minutes = semaine.reduce((s, j) => s + totalActivite(j), 0);
  const pas = semaine.filter((j) => j.pas);
  const eau = semaine.filter((j) => j.eau);
  const auj = d.journees.find((j) => j.date === today());
  const recentes = [...d.journees].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30);

  return (
    <div className="page">
      <p className="sous-titre">{fmtLong(today())}</p>

      {!calc.length && !d.journees.length && (
        <div className="carte vide">
          <p>Aucune donnée pour l'instant.</p>
          <p>Ajoutez une pesée, remplissez votre journée, ou importez votre fichier .ods dans <b>Réglages</b>.</p>
        </div>
      )}

      <div className="stats">
        <Stat
          label="Poids actuel"
          valeur={r.derniere ? `${num(r.derniere.masse)} kg` : ''}
          detail={r.derniere ? `le ${fmtCourt(r.derniere.date)} · IMC ${num(r.derniere.imc)}` : undefined}
        />
        <Stat
          label={`Depuis le ${fmtCourt(d.profil.dateReference)}`}
          valeur={r.derniere?.variationRef !== undefined ? `${signe(r.derniere.variationRef)} kg` : ''}
          ton={ton(r.derniere?.variationRef)}
        />
        <Stat
          label="Avec le traitement"
          valeur={r.derniere?.variationTraitement !== undefined ? `${signe(r.derniere.variationTraitement)} kg` : ''}
          ton={ton(r.derniere?.variationTraitement)}
          detail={`depuis le ${fmtCourt(d.profil.dateTraitement)}`}
        />
        <Stat
          label="Dernière semaine"
          valeur={r.derniere?.variationSemaine !== undefined ? `${signe(r.derniere.variationSemaine)} kg` : ''}
          ton={ton(r.derniere?.variationSemaine)}
          detail={r.moyenneHebdo !== undefined ? `moyenne récente ${signe(r.moyenneHebdo)} kg/sem.` : undefined}
        />
      </div>

      {r.prochainObjectif && (
        <div className="carte objectif">
          <div className="ligne-entre">
            <div>
              <div className="stat-label">Prochain objectif</div>
              <div className="objectif-titre">{r.prochainObjectif.label} — {num(r.prochainObjectif.poids)} kg</div>
            </div>
            <div className="objectif-reste">encore {num(r.restant)} kg</div>
          </div>
          <div className="barre"><div style={{ width: `${Math.round((r.progression ?? 0) * 100)}%` }} /></div>
        </div>
      )}

      <div className="carte">
        <div className="ligne-entre">
          <h2>Courbe de poids</h2>
          <button className="btn petit" onClick={() => allerA('mesures')}>+ Pesée</button>
        </div>
        {calc.length ? <GraphiquePoids mesures={calc} profil={d.profil} /> : <p className="muted">Pas encore de pesée.</p>}
      </div>

      <div className="stats">
        <Stat label="Activité (7 jours)" valeur={`${minutes} min`} detail={`${semaine.length} jour(s) renseigné(s)`} />
        <Stat
          label="Pas moyens (7 j)"
          valeur={pas.length ? num(pas.reduce((s, j) => s + j.pas!, 0) / pas.length, 0) : ''}
          detail={`objectif ${num(d.profil.objectifPas, 0)}`}
        />
        <Stat
          label="Eau moyenne (7 j)"
          valeur={eau.length ? `${num(eau.reduce((s, j) => s + j.eau!, 0) / eau.length, 2)} L` : ''}
          detail={`objectif ${num(d.profil.objectifEau, 2)} L`}
        />
        <Stat label="Aujourd'hui" valeur={auj ? 'Rempli' : 'À remplir'} detail={auj ? `${totalActivite(auj)} min d'activité` : undefined} />
      </div>

      <div className="carte">
        <div className="ligne-entre">
          <h2>Sport et pas (30 derniers jours renseignés)</h2>
          <button className="btn petit" onClick={() => allerA('journal')}>Ma journée</button>
        </div>
        {recentes.length ? <GraphiqueActivite journees={recentes} profil={d.profil} /> : <p className="muted">Pas encore de journée.</p>}
      </div>
    </div>
  );
}
