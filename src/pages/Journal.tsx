import { useEffect, useMemo, useState } from 'react';
import { totalActivite } from '../lib/calc';
import { addDays, fmtJour, fmtLong, today } from '../lib/dates';
import { num, parseNombre } from '../lib/format';
import type { Repo } from '../lib/repo';
import type { Journee } from '../lib/types';
import type { Donnees } from '../lib/useDonnees';
import { GraphiqueActivite } from '../components/Graphiques';
import { IcCopier, IcGauche, IcDroite, IcGoutte, IcPas } from '../components/Icones';
import { toast } from '../components/Toast';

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
  const [nbHisto, setNbHisto] = useState(14);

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
    toast('Journée enregistrée');
  };

  const copierVeille = () => {
    const precedentes = [...d.journees].filter((j) => j.date < date).sort((a, b) => b.date.localeCompare(a.date));
    const p = precedentes[0];
    if (!p) return;
    changer((x) => ({ ...x, repas: { ...p.repas } }));
    toast(`Repas copiés depuis ${fmtJour(p.date)}`);
  };

  const recentes = [...d.journees].sort((a, b) => b.date.localeCompare(a.date));
  const passees = recentes.filter((j) => j.date <= today());
  const total = Object.values(f.activites).reduce((s, v) => s + (parseNombre(v) ?? 0), 0);
  const eau = parseNombre(f.eau) ?? 0;
  const ajouterEau = (l: number) => changer((x) => ({ ...x, eau: num(Math.max(0, Math.round((eau + l) * 100) / 100), 2) }));
  const estAujourdhui = date === today();

  return (
    <div className="page">
      <div className="carte navigation-jour">
        <button className="btn-rond" onClick={() => allerAu(addDays(date, -1))} aria-label="Jour précédent"><IcGauche /></button>
        <div className="centre">
          <div className="jour-titre">{estAujourdhui ? "Aujourd'hui" : fmtLong(date)}</div>
          <div className="jour-sous">
            <input type="date" value={date} onChange={(e) => e.target.value && allerAu(e.target.value)} aria-label="Choisir la date" />
            <span className={`badge ${existante ? 'niveau-0' : ''}`}>{existante ? 'Renseigné' : 'Vide'}</span>
            {!estAujourdhui && <button className="btn lien" onClick={() => allerAu(today())}>Revenir à aujourd'hui</button>}
          </div>
        </div>
        <button className="btn-rond" onClick={() => allerAu(addDays(date, 1))} aria-label="Jour suivant"><IcDroite /></button>
      </div>

      <div className="carte formulaire">
        <div className="ligne-entre">
          <h2>Menus</h2>
          <button className="btn petit secondaire" onClick={copierVeille}><IcCopier width={16} height={16} /> Copier le jour précédent</button>
        </div>
        <div className="grille-repas">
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
        </div>
      </div>

      <div className="deux-colonnes">
        <div className="carte formulaire">
          <div className="ligne-entre">
            <h2><IcGoutte width={18} height={18} className="titre-icone eau" /> Eau</h2>
            <span className="muted">objectif {num(d.profil.objectifEau, 2)} L</span>
          </div>
          <div className="eau">
            <div className="eau-ligne">
              <button className="btn-rond" onClick={() => ajouterEau(-0.25)} aria-label="Retirer 25 cl">−</button>
              <label className="eau-champ">
                <input inputMode="decimal" placeholder="0" value={f.eau} onChange={(e) => changer((x) => ({ ...x, eau: e.target.value }))} aria-label="Eau en litres" />
                <span>L</span>
              </label>
              <button className="btn-rond" onClick={() => ajouterEau(0.25)} aria-label="Ajouter 25 cl">+</button>
            </div>
            <div className="mini-barre eau-barre"><div style={{ width: `${Math.min(100, (eau / (d.profil.objectifEau || 1)) * 100)}%` }} /></div>
            <div className="puces">
              {[0.25, 0.33, 0.5].map((l) => (
                <button key={l} className="puce" onClick={() => ajouterEau(l)}>+ {num(l * 100, 0)} cl</button>
              ))}
            </div>
          </div>
        </div>

        <div className="carte formulaire">
          <div className="ligne-entre">
            <h2><IcPas width={18} height={18} className="titre-icone" /> Pas</h2>
            <span className="muted">objectif {num(d.profil.objectifPas, 0)}</span>
          </div>
          <input inputMode="numeric" className="grand-champ" placeholder="0" value={f.pas} onChange={(e) => changer((x) => ({ ...x, pas: e.target.value }))} aria-label="Total des pas du jour" />
          <div className="mini-barre"><div style={{ width: `${Math.min(100, ((parseNombre(f.pas) ?? 0) / (d.profil.objectifPas || 1)) * 100)}%` }} /></div>
        </div>
      </div>

      <div className="carte formulaire">
        <div className="ligne-entre">
          <h2>Sport</h2>
          <span className="badge">{total} min au total</span>
        </div>
        <div className="grille-champs">
          {d.profil.activites.map((a) => (
            <label key={a.id} className="champ-activite" style={{ '--c': a.couleur } as React.CSSProperties}>
              <span><i className="pastille" /> {a.label}</span>
              <span className="avec-unite">
                <input
                  inputMode="numeric"
                  placeholder="0"
                  value={f.activites[a.id] ?? ''}
                  onChange={(e) => changer((x) => ({ ...x, activites: { ...x.activites, [a.id]: e.target.value } }))}
                />
                <em>min</em>
              </span>
            </label>
          ))}
        </div>
        <label>
          Remarques
          <textarea rows={2} placeholder="Symptômes, ressenti, séance…" value={f.remarques} onChange={(e) => changer((x) => ({ ...x, remarques: e.target.value }))} />
        </label>
      </div>

      <div className={`barre-enregistrer ${modifie ? 'visible' : ''}`}>
        <span>{modifie ? 'Modifications non enregistrées' : 'Tout est enregistré'}</span>
        <button className="btn" onClick={enregistrer} disabled={!modifie}>Enregistrer la journée</button>
      </div>

      {passees.length > 0 && (
        <div className="carte">
          <h2>Sport et pas · 30 derniers jours renseignés</h2>
          <GraphiqueActivite journees={passees.slice(0, 30)} profil={d.profil} />
        </div>
      )}

      <div className="carte">
        <h2>Historique</h2>
        {!recentes.length && <p className="muted">Aucune journée.</p>}
        <div className="historique">
          {recentes.slice(0, nbHisto).map((j) => {
            const t = totalActivite(j);
            return (
              <button key={j.id} className={`jour-carte ${j.date === date ? 'selection' : ''}`}
                onClick={() => (allerAu(j.date), window.scrollTo({ top: 0, behavior: 'smooth' }))}>
                <div className="jour-carte-entete">
                  <b>{fmtJour(j.date)}</b>
                  <span className="jour-chips">
                    {j.eau ? <span className="chip"><IcGoutte width={13} height={13} /> {num(j.eau, 2)} L</span> : null}
                    {t ? <span className="chip">{t} min</span> : null}
                    {j.pas ? <span className="chip"><IcPas width={13} height={13} /> {num(j.pas, 0)}</span> : null}
                  </span>
                </div>
                <div className="jour-repas">
                  {d.profil.repas.filter((r) => j.repas?.[r.id]).map((r) => (
                    <div key={r.id}><span className="muted">{r.label} · </span>{j.repas[r.id]}</div>
                  ))}
                </div>
                {j.remarques && <div className="jour-remarque">{j.remarques}</div>}
              </button>
            );
          })}
        </div>
        {recentes.length > nbHisto && (
          <div className="actions centre"><button className="btn secondaire" onClick={() => setNbHisto(nbHisto + 14)}>Afficher plus</button></div>
        )}
      </div>
    </div>
  );
}
