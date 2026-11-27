import { useState } from 'react';
import { calculerMesures } from '../lib/calc';
import { fmtCourt, today } from '../lib/dates';
import { num, parseNombre, signe } from '../lib/format';
import type { Repo } from '../lib/repo';
import type { Mesure } from '../lib/types';
import type { Donnees } from '../lib/useDonnees';
import { GraphiquePoids } from '../components/Graphiques';
import { IcCible, IcCoche, IcCroix } from '../components/Icones';
import { toast } from '../components/Toast';

const vide = () => ({ date: today(), masse: '', tour: '', remarque: '' });

export function Mesures({ d, repo }: { d: Donnees; repo: Repo }) {
  const [f, setF] = useState(vide());
  const [edition, setEdition] = useState<string | null>(null);
  const calc = calculerMesures(d.mesures, d.profil);

  const charger = (m: Mesure) => {
    setEdition(m.id);
    setF({ date: m.date, masse: num(m.masse, 2), tour: num(m.tourTaille, 1), remarque: m.remarque ?? '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault();
    const m: Mesure = {
      id: f.date,
      date: f.date,
      masse: parseNombre(f.masse),
      tourTaille: parseNombre(f.tour),
      remarque: f.remarque.trim() || undefined,
    };
    if (m.masse === undefined && m.tourTaille === undefined && !m.remarque) return;
    if (edition && edition !== f.date) await repo.supprimer('mesures', edition);
    await repo.ecrire('mesures', m);
    toast(edition ? 'Mesure modifiée' : 'Mesure ajoutée');
    setEdition(null);
    setF(vide());
  };

  const tc = (n?: number) => (n === undefined ? '' : n < 0 ? 'bon' : n > 0 ? 'mauvais' : '');

  return (
    <div className="page">
      <form className="carte formulaire" onSubmit={enregistrer}>
        <h2>{edition ? `Modifier la mesure du ${fmtCourt(edition)}` : 'Nouvelle mesure'}</h2>
        <div className="grille-champs">
          <label>Date<input type="date" required value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
          <label>Masse (kg)<input inputMode="decimal" placeholder="98,2" value={f.masse} onChange={(e) => setF({ ...f, masse: e.target.value })} /></label>
          <label>Tour de taille (cm)<input inputMode="decimal" placeholder="106,5" value={f.tour} onChange={(e) => setF({ ...f, tour: e.target.value })} /></label>
        </div>
        <label>Remarque<input placeholder="Photos, autres mensurations, traitement…" value={f.remarque} onChange={(e) => setF({ ...f, remarque: e.target.value })} /></label>
        <div className="actions">
          {edition && <button type="button" className="btn secondaire" onClick={() => (setEdition(null), setF(vide()))}>Annuler</button>}
          <button className="btn">{edition ? 'Enregistrer' : 'Ajouter'}</button>
        </div>
      </form>

      {calc.length > 0 && (
        <div className="carte">
          <h2>Courbe</h2>
          <GraphiquePoids mesures={calc} profil={d.profil} />
        </div>
      )}

      <div className="carte">
        <h2>Historique</h2>
        <div className="tableau-defilant">
          <table className="tableau">
            <thead>
              <tr>
                <th>Date</th>
                <th>Masse</th>
                <th>Depuis le {fmtCourt(d.profil.dateReference)}</th>
                <th>Avec traitement</th>
                <th>Par semaine</th>
                <th>IMC</th>
                <th>Tour de taille</th>
                <th>Remarque</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {[...calc].reverse().map((m) => (
                <tr key={m.id} onClick={() => charger(m)}>
                  <td className="nowrap">{fmtCourt(m.date)}</td>
                  <td className="nombre fort">{num(m.masse)}</td>
                  <td className="nombre">{m.variationRef !== undefined && <span className={`pilule ${tc(m.variationRef)}`}>{signe(m.variationRef)}</span>}</td>
                  <td className="nombre">{m.variationTraitement !== undefined && <span className={`pilule ${tc(m.variationTraitement)}`}>{signe(m.variationTraitement)}</span>}</td>
                  <td className="nombre">{m.variationSemaine !== undefined && <span className={`pilule ${tc(m.variationSemaine)}`}>{signe(m.variationSemaine)}</span>}</td>
                  <td className="nombre">{num(m.imc)}</td>
                  <td className="nombre">{num(m.tourTaille)}</td>
                  <td className="remarque">{m.remarque}</td>
                  <td>
                    <button
                      className="btn-icone"
                      title="Supprimer"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm(`Supprimer la mesure du ${fmtCourt(m.date)} ?`)) void repo.supprimer('mesures', m.id);
                      }}
                    ><IcCroix width={16} height={16} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!calc.length && <p className="muted">Aucune mesure.</p>}
        </div>
        <p className="muted petit-texte">Touchez une ligne pour la modifier.</p>
      </div>

      <div className="carte">
        <h2><IcCible width={18} height={18} className="titre-icone" /> Objectifs</h2>
        <ul className="objectifs">
          {[...d.profil.objectifs].sort((a, b) => b.poids - a.poids).map((o) => {
            const atteint = calc.some((m) => m.masse !== undefined && m.masse < o.poids);
            return (
              <li key={o.id} className={atteint ? 'atteint' : ''}>
                <span className="objectif-puce">{atteint && <IcCoche width={14} height={14} />}</span>
                <span className="objectif-nom">{o.label}</span>
                <b>{num(o.poids)} kg</b>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
