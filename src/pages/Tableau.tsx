import { useState } from 'react';
import { calculerMesures, categorieImc, resumer, totalActivite } from '../lib/calc';
import { addDays, fmtCourt, fmtLong, today } from '../lib/dates';
import { num, signe } from '../lib/format';
import type { Donnees } from '../lib/useDonnees';
import { GraphiquePoids } from '../components/Graphiques';
import { ActiviteMensuelle } from '../components/ActiviteMensuelle';
import { IcActivite, IcBas, IcCible, IcGoutte, IcHaut, IcLune, IcPas, IcPlus } from '../components/Icones';
import { dureeChamp } from '../lib/sommeil';

type Periode = '3m' | '6m' | 'tout';

function Variation({ v, label, detail }: { v?: number; label: string; detail?: string }) {
  const ton = v === undefined ? '' : v < 0 ? 'bon' : v > 0 ? 'mauvais' : '';
  return (
    <div className="variation">
      <div className="variation-label">{label}</div>
      <div className={`variation-valeur ${ton}`}>
        {v !== undefined && v !== 0 && (v < 0 ? <IcBas width={18} height={18} /> : <IcHaut width={18} height={18} />)}
        {v === undefined ? '—' : `${signe(v)} kg`}
      </div>
      {detail && <div className="variation-detail">{detail}</div>}
    </div>
  );
}

function Tuile({ icone, couleur, label, valeur, detail, jauge }: {
  icone: React.ReactNode; couleur: string; label: string; valeur: string; detail?: string; jauge?: number;
}) {
  return (
    <div className="tuile" style={{ '--c': couleur } as React.CSSProperties}>
      <div className="tuile-icone">{icone}</div>
      <div className="tuile-corps">
        <div className="stat-label">{label}</div>
        <div className="tuile-valeur">{valeur || '—'}</div>
        {detail && <div className="stat-detail">{detail}</div>}
        {jauge !== undefined && <div className="mini-barre"><div style={{ width: `${Math.min(100, jauge * 100)}%` }} /></div>}
      </div>
    </div>
  );
}

export function Tableau({ d, allerA }: { d: Donnees; allerA: (p: 'mesures' | 'menus' | 'sport') => void }) {
  const [periode, setPeriode] = useState<Periode>('tout');
  const calc = calculerMesures(d.mesures, d.profil);
  const r = resumer(calc, d.profil);
  const cat = categorieImc(r.derniere?.imc);
  const depuis = addDays(today(), -6);
  const semaine = d.journees.filter((j) => j.date >= depuis && j.date <= today());
  const minutes = semaine.reduce((s, j) => s + totalActivite(j), 0);
  const pas = semaine.filter((j) => j.pas);
  const eau = semaine.filter((j) => j.eau);
  const pasMoy = pas.length ? pas.reduce((s, j) => s + j.pas!, 0) / pas.length : undefined;
  const eauMoy = eau.length ? eau.reduce((s, j) => s + j.eau!, 0) / eau.length : undefined;
  // Sommeil : moyennes sur les 7 dernières nuits (aujourd'hui compris)
  const nuits7 = d.nuits.filter((n) => n.date >= depuis && n.date <= today());
  const moy = (l: (number | undefined)[]) => {
    const v = l.filter((x): x is number => x !== undefined);
    return v.length ? v.reduce((s, x) => s + x, 0) / v.length : undefined;
  };
  const dureeSommeil = moy(nuits7.map((n) => n.duree));
  const scoreSommeil = moy(nuits7.map((n) => n.score));
  const limite = periode === 'tout' ? '' : addDays(today(), periode === '3m' ? -92 : -183);
  const visibles = calc.filter((m) => m.date >= limite && m.date <= today());
  const objectifs = [...d.profil.objectifs].sort((a, b) => b.poids - a.poids);

  return (
    <div className="page">
      <p className="sous-titre">{fmtLong(today())}</p>

      {!calc.length && !d.journees.length && (
        <div className="carte vide">
          <div className="vide-icone"><IcCible width={32} height={32} /></div>
          <h2>Bienvenue dans WeightSuite</h2>
          <p className="muted">Ajoutez une première pesée, remplissez votre journée ou importez votre classeur .ods depuis <b>Réglages</b>.</p>
          <div className="actions centre">
            <button className="btn" onClick={() => allerA('mesures')}><IcPlus width={18} height={18} /> Pesée</button>
            <button className="btn secondaire" onClick={() => allerA('menus')}>Mes menus</button>
            <button className="btn secondaire" onClick={() => allerA('sport')}>Mon sport</button>
          </div>
        </div>
      )}

      {r.derniere && (
        <div className="carte hero">
          <div className="hero-poids">
            <div className="stat-label">Poids actuel</div>
            <div className="hero-valeur">{num(r.derniere.masse)}<span> kg</span></div>
            <div className="hero-meta">
              <span>le {fmtCourt(r.derniere.date)}</span>
              {cat && <span className={`badge niveau-${cat.niveau}`}>IMC {num(r.derniere.imc)} · {cat.label}</span>}
            </div>
          </div>
          <div className="hero-variations">
            <Variation label={`Depuis le ${fmtCourt(d.profil.dateReference)}`} v={r.derniere.variationRef} />
            <Variation label="Avec le traitement" v={r.derniere.variationTraitement} detail={`depuis le ${fmtCourt(d.profil.dateTraitement)}`} />
            <Variation label="Dernière pesée" v={r.derniere.variationSemaine}
              detail={r.moyenneHebdo !== undefined ? `tendance ${signe(r.moyenneHebdo)} kg/sem.` : undefined} />
          </div>
        </div>
      )}

      {r.prochainObjectif && (
        <div className="carte objectif">
          <div className="ligne-entre">
            <div className="objectif-entete">
              <div className="tuile-icone petit" style={{ '--c': 'var(--warn)' } as React.CSSProperties}><IcCible /></div>
              <div>
                <div className="stat-label">Prochain objectif</div>
                <div className="objectif-titre">{r.prochainObjectif.label}</div>
              </div>
            </div>
            <div className="objectif-reste"><b>{num(r.restant)} kg</b> à perdre pour {num(r.prochainObjectif.poids)} kg</div>
          </div>
          <div className="barre"><div style={{ width: `${Math.round((r.progression ?? 0) * 100)}%` }} /></div>
          <div className="jalons">
            {objectifs.map((o) => {
              const ok = (r.derniere?.masse ?? Infinity) < o.poids;
              return <span key={o.id} className={ok ? 'jalon ok' : 'jalon'} title={o.label}>{ok ? '✓ ' : ''}{num(o.poids)} kg</span>;
            })}
          </div>
        </div>
      )}

      <div className="carte">
        <div className="ligne-entre">
          <h2>Courbe de poids</h2>
          <div className="groupe-boutons">
            <div className="segments" role="tablist">
              {(['3m', '6m', 'tout'] as Periode[]).map((p) => (
                <button key={p} className={periode === p ? 'actif' : ''} onClick={() => setPeriode(p)}>
                  {p === '3m' ? '3 mois' : p === '6m' ? '6 mois' : 'Tout'}
                </button>
              ))}
            </div>
            <button className="btn petit" onClick={() => allerA('mesures')}><IcPlus width={16} height={16} /> Pesée</button>
          </div>
        </div>
        {visibles.length ? <GraphiquePoids mesures={visibles} profil={d.profil} /> : <p className="muted">Pas de pesée sur cette période.</p>}
      </div>

      <div className="tuiles">
        <Tuile icone={<IcActivite />} couleur="var(--accent)" label="Activité · 7 jours" valeur={`${minutes} min`}
          detail={semaine.length > 1 ? `${semaine.length} jours renseignés` : `${semaine.length} jour renseigné`} />
        <Tuile icone={<IcPas />} couleur="#3a86c8" label="Pas moyens · 7 jours" valeur={pasMoy !== undefined ? num(pasMoy, 0) : ''}
          detail={`objectif ${num(d.profil.objectifPas, 0)}`} jauge={pasMoy !== undefined ? pasMoy / d.profil.objectifPas : undefined} />
        <Tuile icone={<IcGoutte />} couleur="#4aa3c9" label="Eau moyenne · 7 jours" valeur={eauMoy !== undefined ? `${num(eauMoy, 2)} L` : ''}
          detail={`objectif ${num(d.profil.objectifEau, 2)} L`} jauge={eauMoy !== undefined ? eauMoy / d.profil.objectifEau : undefined} />
        <Tuile icone={<IcLune />} couleur="#9b6cd8" label="Sommeil · 7 nuits"
          valeur={dureeSommeil !== undefined ? dureeChamp(dureeSommeil) : ''}
          detail={scoreSommeil !== undefined ? `score moyen ${num(scoreSommeil, 0)}` : nuits7.length ? 'durée moyenne' : 'aucune nuit renseignée'} />
      </div>

      <ActiviteMensuelle journees={d.journees} profil={d.profil}
        action={<button className="btn petit secondaire" onClick={() => allerA('sport')}>Mon sport</button>} />
    </div>
  );
}
