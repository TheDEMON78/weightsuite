import { useEffect, useMemo, useState } from 'react';
import { totalActivite } from '../lib/calc';
import { addDays, fmtJour, fmtLong, today } from '../lib/dates';
import { num, parseNombre } from '../lib/format';
import type { Repo } from '../lib/repo';
import type { Journee } from '../lib/types';
import type { Donnees } from '../lib/useDonnees';
import { GraphiqueActivite } from '../components/Graphiques';

interface Formulaire {
  repas: Record<string, string>;
  eau: string;
  activites: Record<string, string>;
  pas: string;
  remarques: string;
}

function versFormulaire(j?: Journee): Formulaire {
  return {
    repas: { ...(j?.repas ?? {}) },
    eau: num(j?.eau, 2),
    activites: Object.fromEntries(Object.entries(j?.activites ?? {}).map(([k, v]) => [k, String(v)])),
    pas: j?.pas !== undefined ? String(j.pas) : '',
    remarques: j?.remarques ?? '',
  };
}

export function Journal({ d, repo }: { d: Donnees; repo: Repo }) {
  const [date, setDate] = useState(today());
  const parDate = useMemo(() => new Map(d.journees.map((j) => [j.date, j])), [d.journees]);
  const existante = parDate.get(date);
  const [f, setF] = useState<Formulaire>(versFormulaire(existante));
  const [modifie, setModifie] = useState(false);
  const [message, setMessage] = useState('');

  // Recharge le formulaire quand on change de jour, ou quand les données arrivent d'un autre appareil.
  useEffect(() => {
    if (!modifie) setF(versFormulaire(existante));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, existante?.updatedAt]);

  const changer = (g: (f: Formulaire) => Formulaire) => {
    setF(g);
    setModifie(true);
  };

  const allerAu = (nouvelle: string) => {
    if (modifie && !confirm('Modifications non enregistrées. Changer de jour quand même ?')) return;
    setModifie(false);
    setDate(nouvelle);
    setF(versFormulaire(parDate.get(nouvelle)));
  };

  const enregistrer = async () => {
    const activites: Record<string, number> = {};
    for (const [k, v] of Object.entries(f.activites)) {
      const n = parseNombre(v);
      if (n) activites[k] = n;
    }
    const repas: Record<string, string> = {};
    for (const [k, v] of Object.entries(f.repas)) if (v.trim()) repas[k] = v.trim();
    const j: Journee = {
      id: date,
      date,
      repas,
      activites,
      eau: parseNombre(f.eau),
      pas: parseNombre(f.pas),
      remarques: f.remarques.trim() || undefined,
    };
    await repo.ecrire('journal', j);
    setModifie(false);
    setMessage('Journée enregistrée ✓');
    setTimeout(() => setMessage(''), 2000);
  };

  const copierVeille = () => {
    const precedentes = [...d.journees].filter((j) => j.date < date).sort((a, b) => b.date.localeCompare(a.date));
    const p = precedentes[0];
    if (!p) return;
    changer((x) => ({ ...x, repas: { ...p.repas } }));
    setMessage(`Repas copiés depuis ${fmtJour(p.date)}`);
    setTimeout(() => setMessage(''), 2500);
  };

  const recentes = [...d.journees].sort((a, b) => b.date.localeCompare(a.date));
  const total = Object.values(f.activites).reduce((s, v) => s + (parseNombre(v) ?? 0), 0);

  return (
    <div className="page">
      <div className="carte navigation-jour">
        <button className="btn secondaire" onClick={() => allerAu(addDays(date, -1))} aria-label="Jour précédent">‹</button>
        <div className="centre">
          <input type="date" value={date} onChange={(e) => e.target.value && allerAu(e.target.value)} />
          <div className="muted petit-texte">{fmtLong(date)}{existante ? '' : ' · non renseigné'}</div>
        </div>
        <button className="btn secondaire" onClick={() => allerAu(addDays(date, 1))} aria-label="Jour suivant">›</button>
      </div>

      <div className="carte formulaire">
        <div className="ligne-entre">
          <h2>Menus</h2>
          <button className="btn petit secondaire" onClick={copierVeille}>Copier le jour précédent</button>
        </div>
        {d.profil.repas.map((r) => (
          <label key={r.id}>
            {r.label}
            <textarea
              rows={2}
              value={f.repas[r.id] ?? ''}
              onChange={(e) => changer((x) => ({ ...x, repas: { ...x.repas, [r.id]: e.target.value } }))}
            />
          </label>
        ))}
        <label className="court">
          Eau (litres)
          <input inputMode="decimal" placeholder="1,75" value={f.eau} onChange={(e) => changer((x) => ({ ...x, eau: e.target.value }))} />
        </label>
      </div>

      <div className="carte formulaire">
        <div className="ligne-entre">
          <h2>Sport</h2>
          <span className="muted">{total} min au total</span>
        </div>
        <div className="grille-champs">
          {d.profil.activites.map((a) => (
            <label key={a.id}>
              <span><i className="pastille" style={{ background: a.couleur }} /> {a.label} (min)</span>
              <input
                inputMode="numeric"
                value={f.activites[a.id] ?? ''}
                onChange={(e) => changer((x) => ({ ...x, activites: { ...x.activites, [a.id]: e.target.value } }))}
              />
            </label>
          ))}
          <label>
            Total des pas du jour
            <input inputMode="numeric" value={f.pas} onChange={(e) => changer((x) => ({ ...x, pas: e.target.value }))} />
          </label>
        </div>
        <label>
          Remarques
          <textarea rows={2} placeholder="Symptômes, ressenti, séance…" value={f.remarques} onChange={(e) => changer((x) => ({ ...x, remarques: e.target.value }))} />
        </label>
      </div>

      <div className="barre-enregistrer">
        <span className="muted">{message || (modifie ? 'Modifications non enregistrées' : '')}</span>
        <button className="btn" onClick={enregistrer} disabled={!modifie}>Enregistrer la journée</button>
      </div>

      {recentes.length > 0 && (
        <div className="carte">
          <h2>Sport et pas</h2>
          <GraphiqueActivite journees={recentes.slice(0, 30)} profil={d.profil} />
        </div>
      )}

      <div className="carte">
        <h2>Historique</h2>
        <div className="tableau-defilant">
          <table className="tableau journal">
            <thead>
              <tr>
                <th>Date</th>
                {d.profil.repas.map((r) => <th key={r.id}>{r.label}</th>)}
                <th>Eau</th>
                <th>Sport</th>
                <th>Pas</th>
                <th>Remarques</th>
              </tr>
            </thead>
            <tbody>
              {recentes.map((j) => (
                <tr key={j.id} onClick={() => (allerAu(j.date), window.scrollTo({ top: 0, behavior: 'smooth' }))} className={j.date === date ? 'selection' : ''}>
                  <td className="nowrap">{fmtJour(j.date)}</td>
                  {d.profil.repas.map((r) => <td key={r.id} className="texte">{j.repas?.[r.id]}</td>)}
                  <td className="nombre">{j.eau ? `${num(j.eau, 2)} L` : ''}</td>
                  <td className="nombre">{totalActivite(j) ? `${totalActivite(j)} min` : ''}</td>
                  <td className="nombre">{num(j.pas, 0)}</td>
                  <td className="texte">{j.remarques}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!recentes.length && <p className="muted">Aucune journée.</p>}
        </div>
      </div>
    </div>
  );
}
