import { useEffect, useMemo, useState } from 'react';
import { totalActivite } from '../lib/calc';
import { addDays, fmtJour, fmtLong, today } from '../lib/dates';
import { num, parseNombre } from '../lib/format';
import type { Repo } from '../lib/repo';
import type { Journee } from '../lib/types';
import type { Donnees } from '../lib/useDonnees';
import { ActiviteMensuelle } from '../components/ActiviteMensuelle';
import { moisBorne, NavigationMois, premierMois } from '../components/NavigationMois';
import { moisDe, nomMois } from '../lib/mois';
import { IcCopier, IcGauche, IcDroite, IcGoutte, IcPas } from '../components/Icones';
import { toast } from '../components/Toast';

/** « menus » : repas, eau, remarques — « sport » : activités, pas, remarques. */
export type ModeJournal = 'menus' | 'sport';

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

interface Props {
  d: Donnees;
  repo: Repo;
  mode: ModeJournal;
  /** Jour affiché, partagé entre les onglets Menus et Sport. */
  date: string;
  setDate: (d: string) => void;
}

export function Journal({ d, repo, mode, date, setDate }: Props) {
  const parDate = useMemo(() => new Map(d.journees.map((j) => [j.date, j])), [d.journees]);
  const existante = parDate.get(date);
  const [f, setF] = useState<Formulaire>(versFormulaire(existante));
  const [modifie, setModifie] = useState(false);
  // Mois affiché (graphique et historique) : suit le jour sélectionné, modifiable avec les flèches
  const [mois, setMois] = useState(() => moisBorne(date));
  useEffect(() => setMois(moisBorne(date)), [date]);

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

  /** N'enregistre que les champs de cette page : l'autre partie de la journée (menus ou sport) est conservée. */
  const enregistrer = async () => {
    const base: Journee = parDate.get(date) ?? { id: date, date, repas: {}, activites: {} };
    const j: Journee = { ...base, id: date, date, remarques: f.remarques.trim() || undefined };
    if (mode === 'menus') {
      const repas: Record<string, string> = {};
      for (const [k, v] of Object.entries(f.repas)) if (v.trim()) repas[k] = v.trim();
      j.repas = repas;
      j.eau = parseNombre(f.eau);
    } else {
      const activites: Record<string, number> = {};
      for (const [k, v] of Object.entries(f.activites)) {
        const n = parseNombre(v);
        if (n) activites[k] = n;
      }
      j.activites = activites;
      j.pas = parseNombre(f.pas);
    }
    await repo.ecrire('journal', j);
    setModifie(false);
    toast(mode === 'menus' ? 'Menus enregistrés' : 'Sport enregistré');
  };

  const copierVeille = () => {
    const precedentes = [...d.journees]
      .filter((j) => j.date < date && Object.keys(j.repas ?? {}).length)
      .sort((a, b) => b.date.localeCompare(a.date));
    const p = precedentes[0];
    if (!p) return;
    changer((x) => ({ ...x, repas: { ...p.repas } }));
    toast(`Repas copiés depuis ${fmtJour(p.date)}`);
  };

  const aMenus = (j?: Journee) => !!j && (Object.keys(j.repas ?? {}).length > 0 || !!j.eau);
  const aSport = (j?: Journee) => !!j && (totalActivite(j) > 0 || !!j.pas);
  const rempli = mode === 'menus' ? aMenus(existante) : aSport(existante);
  const duType = d.journees.filter((j) => (mode === 'menus' ? aMenus(j) : aSport(j)) || !!j.remarques);
  const recentes = duType.filter((j) => moisDe(j.date) === mois).sort((x, y) => y.date.localeCompare(x.date));
  const total = Object.values(f.activites).reduce((s, v) => s + (parseNombre(v) ?? 0), 0);
  const eau = parseNombre(f.eau) ?? 0;
  const ajouterEau = (l: number) => changer((x) => ({ ...x, eau: num(Math.max(0, Math.round((eau + l) * 100) / 100), 2) }));
  const estAujourdhui = date === today();

  const remarques = (
    <div className="carte formulaire">
      <label>
        Remarques du jour
        <textarea rows={2} placeholder="Symptômes, ressenti, séance…" value={f.remarques} onChange={(e) => changer((x) => ({ ...x, remarques: e.target.value }))} />
      </label>
      <span className="muted petit-texte">Les mêmes remarques s'affichent dans Menus et dans Sport.</span>
    </div>
  );

  return (
    <div className="page">
      <div className="carte navigation-jour">
        <button className="btn-rond" onClick={() => allerAu(addDays(date, -1))} aria-label="Jour précédent"><IcGauche /></button>
        <div className="centre">
          <div className="jour-titre">{estAujourdhui ? "Aujourd'hui" : fmtLong(date)}</div>
          <div className="jour-sous">
            <input type="date" value={date} onChange={(e) => e.target.value && allerAu(e.target.value)} aria-label="Choisir la date" />
            <span className={`badge ${rempli ? 'niveau-0' : ''}`}>{rempli ? 'Renseigné' : 'Vide'}</span>
            {!estAujourdhui && <button className="btn lien" onClick={() => allerAu(today())}>Revenir à aujourd'hui</button>}
          </div>
        </div>
        <button className="btn-rond" onClick={() => allerAu(addDays(date, 1))} aria-label="Jour suivant"><IcDroite /></button>
      </div>

      {mode === 'menus' ? (
        <>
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
        </>
      ) : (
        <>
          <div className="carte formulaire">
            <div className="ligne-entre">
              <h2>Activités</h2>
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
          </div>

          <div className="carte formulaire">
            <div className="ligne-entre">
              <h2><IcPas width={18} height={18} className="titre-icone" /> Pas</h2>
              <span className="muted">objectif {num(d.profil.objectifPas, 0)}</span>
            </div>
            <input inputMode="numeric" className="grand-champ" placeholder="0" value={f.pas} onChange={(e) => changer((x) => ({ ...x, pas: e.target.value }))} aria-label="Total des pas du jour" />
            <div className="mini-barre"><div style={{ width: `${Math.min(100, ((parseNombre(f.pas) ?? 0) / (d.profil.objectifPas || 1)) * 100)}%` }} /></div>
          </div>
        </>
      )}

      {remarques}

      <div className={`barre-enregistrer ${modifie ? 'visible' : ''}`}>
        <span>{modifie ? 'Modifications non enregistrées' : 'Tout est enregistré'}</span>
        <button className="btn" onClick={enregistrer} disabled={!modifie}>{mode === 'menus' ? 'Enregistrer les menus' : 'Enregistrer le sport'}</button>
      </div>

      {mode === 'sport' && d.journees.length > 0 && <ActiviteMensuelle journees={d.journees} profil={d.profil} mois={mois} setMois={setMois} />}

      <div className="carte">
        <h2>Historique · {nomMois(mois).toLowerCase()}</h2>
        {/* En Sport, les flèches du graphique pilotent déjà le mois ; en Menus elles sont ici. */}
        {mode === 'menus' && <NavigationMois mois={mois} setMois={setMois} premier={premierMois(duType.map((j) => j.date))} />}
        {!recentes.length && <p className="muted vide-mois">Aucune journée renseignée en {nomMois(mois).toLowerCase()}.</p>}
        <div className="historique">
          {recentes.map((j) => {
            const t = totalActivite(j);
            return (
              <button key={j.id} className={`jour-carte ${j.date === date ? 'selection' : ''}`}
                onClick={() => (allerAu(j.date), window.scrollTo({ top: 0, behavior: 'smooth' }))}>
                <div className="jour-carte-entete">
                  <b>{fmtJour(j.date)}</b>
                  <span className="jour-chips">
                    {mode === 'menus' && j.eau ? <span className="chip"><IcGoutte width={13} height={13} /> {num(j.eau, 2)} L</span> : null}
                    {mode === 'sport' && t ? <span className="chip">{t} min</span> : null}
                    {mode === 'sport' && j.pas ? <span className="chip"><IcPas width={13} height={13} /> {num(j.pas, 0)}</span> : null}
                  </span>
                </div>
                {mode === 'menus' ? (
                  <div className="jour-repas">
                    {d.profil.repas.filter((r) => j.repas?.[r.id]).map((r) => (
                      <div key={r.id}><span className="muted">{r.label} · </span>{j.repas[r.id]}</div>
                    ))}
                  </div>
                ) : (
                  <div className="jour-activites">
                    {d.profil.activites.filter((a) => j.activites?.[a.id]).map((a) => (
                      <span key={a.id} className="chip" style={{ '--c': a.couleur } as React.CSSProperties}>
                        <i className="pastille" /> {a.label} {j.activites[a.id]} min
                      </span>
                    ))}
                  </div>
                )}
                {j.remarques && <div className="jour-remarque">{j.remarques}</div>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
