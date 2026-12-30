import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { fmtCourt, fmtJour, today } from '../lib/dates';
import { num, parseNombre } from '../lib/format';
import { joursDuMois, moisDe, nomMois } from '../lib/mois';
import type { Repo } from '../lib/repo';
import { dureeChamp, fmtDuree, importerSommeil, parseDuree } from '../lib/sommeil';

/** Format compact pour le tableau : « 7h45 », « 30 min ». */
const court = dureeChamp;
import type { Nuit } from '../lib/types';
import type { Donnees } from '../lib/useDonnees';
import { GraphiqueSommeil } from '../components/Graphiques';
import { NavigationMois } from '../components/NavigationMois';
import { IcCroix, IcImporter, IcLune } from '../components/Icones';
import { toast } from '../components/Toast';

interface Formulaire { date: string; fc: string; duree: string; score: string; profond: string; paradoxal: string; eveil: string; commentaire: string }
const vide = (date = today()): Formulaire => ({ date, fc: '', duree: '', score: '', profond: '', paradoxal: '', eveil: '', commentaire: '' });
const versFormulaire = (n: Nuit): Formulaire => ({
  date: n.date,
  fc: n.fc !== undefined ? String(n.fc) : '',
  duree: dureeChamp(n.duree),
  score: n.score !== undefined ? String(n.score) : '',
  profond: dureeChamp(n.profond),
  paradoxal: dureeChamp(n.paradoxal),
  eveil: dureeChamp(n.eveil),
  commentaire: n.commentaire ?? '',
});
const moyenne = (l: (number | undefined)[]) => {
  const v = l.filter((x): x is number => x !== undefined);
  return v.length ? v.reduce((s, x) => s + x, 0) / v.length : undefined;
};

export function Sommeil({ d, repo }: { d: Donnees; repo: Repo }) {
  const parDate = useMemo(() => new Map(d.nuits.map((n) => [n.date, n])), [d.nuits]);
  const [f, setF] = useState<Formulaire>(() => (parDate.get(today()) ? versFormulaire(parDate.get(today())!) : vide()));
  const [modifie, setModifie] = useState(false);
  const courant = moisDe(today());
  const [mois, setMois] = useState(courant);
  const [imp, setImp] = useState<{ nuits: Nuit[]; avertissements: string[]; nom: string } | null>(null);
  const fichier = useRef<HTMLInputElement>(null);

  // Si la nuit affichée arrive d'un autre appareil, on recharge le formulaire (sauf saisie en cours).
  const existante = parDate.get(f.date);
  useEffect(() => {
    if (!modifie && existante) setF(versFormulaire(existante));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existante?.updatedAt]);

  const changer = (k: keyof Formulaire, v: string) => {
    if (k === 'date') {
      if (moisDe(v) <= courant) setMois(moisDe(v));
      const n = parDate.get(v);
      setF(n ? versFormulaire(n) : vide(v));
      setModifie(false);
      return;
    }
    setF((x) => ({ ...x, [k]: v }));
    setModifie(true);
  };

  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault();
    const n: Nuit = { id: f.date, date: f.date };
    const valeurs = {
      fc: parseNombre(f.fc), score: parseNombre(f.score),
      duree: parseDuree(f.duree, true), profond: parseDuree(f.profond), paradoxal: parseDuree(f.paradoxal), eveil: parseDuree(f.eveil),
    };
    for (const [k, v] of Object.entries(valeurs)) if (v !== undefined) (n as unknown as Record<string, number>)[k] = v;
    if (f.commentaire.trim()) n.commentaire = f.commentaire.trim();
    if (Object.keys(n).length <= 2) return toast('Renseignez au moins une valeur');
    await repo.ecrire('sommeil', n);
    setModifie(false);
    setMois(moisDe(f.date));
    toast(existante ? 'Nuit modifiée' : 'Nuit ajoutée');
  };

  const supprimer = (date: string) => {
    if (!confirm(`Supprimer la nuit du ${fmtCourt(date)} ?`)) return;
    void repo.supprimer('sommeil', date);
    if (f.date === date) setF(vide(date));
    toast('Nuit supprimée');
  };

  const lireFichier = async (fic: File) => {
    try {
      const r = await importerSommeil(fic);
      setImp({ ...r, nom: fic.name });
    } catch (e) {
      toast((e as Error).message);
    }
    if (fichier.current) fichier.current.value = '';
  };
  const confirmerImport = async () => {
    if (!imp) return;
    // L'import remplace les nuits aux mêmes dates : on conserve le commentaire déjà saisi.
    await repo.ecrireLot('sommeil', imp.nuits.map((n) => {
      const c = parDate.get(n.date)?.commentaire;
      return c && !n.commentaire ? { ...n, commentaire: c } : n;
    }));
    const derniere = [...imp.nuits].sort((a, b) => b.date.localeCompare(a.date))[0];
    if (derniere) setMois(moisDe(derniere.date) > courant ? courant : moisDe(derniere.date));
    toast(`${imp.nuits.length} nuit${imp.nuits.length > 1 ? 's' : ''} importée${imp.nuits.length > 1 ? 's' : ''}`);
    setImp(null);
  };

  const ouvrir = (date: string) => (changer('date', date), window.scrollTo({ top: 0, behavior: 'smooth' }));
  const premier = d.nuits.reduce((min, n) => (moisDe(n.date) < min ? moisDe(n.date) : min), courant);
  const duMois = d.nuits.filter((n) => moisDe(n.date) === mois).sort((a, b) => b.date.localeCompare(a.date));
  const dureeMoy = moyenne(duMois.map((n) => n.duree));
  const scoreMoy = moyenne(duMois.map((n) => n.score));
  const fcMoy = moyenne(duMois.map((n) => n.fc));
  const profondMoy = moyenne(duMois.map((n) => n.profond));
  const champ = (k: keyof Formulaire, label: string, ph: string, mode: 'numeric' | 'text' = 'text', titre?: string) => (
    <label title={titre}>{label}<input inputMode={mode} placeholder={ph} value={f[k]} aria-label={titre ?? label} onChange={(e) => changer(k, e.target.value)} /></label>
  );

  return (
    <div className="page">
      <form className="carte formulaire" onSubmit={enregistrer}>
        <div className="ligne-entre">
          <h2><IcLune width={18} height={18} className="titre-icone" /> {existante ? `Nuit du ${fmtJour(f.date)}` : 'Nouvelle nuit'}</h2>
          <button type="button" className="btn petit secondaire" onClick={() => fichier.current?.click()}>
            <IcImporter width={16} height={16} /> Importer un fichier
          </button>
        </div>
        <input ref={fichier} type="file" data-import-sommeil accept=".ods,.csv,.txt,application/vnd.oasis.opendocument.spreadsheet,text/csv" hidden
          onChange={(e) => e.target.files?.[0] && lireFichier(e.target.files[0])} />
        {imp && (
          <div className="encart">
            <p><b>{imp.nuits.length}</b> nuit{imp.nuits.length > 1 ? 's' : ''} trouvée{imp.nuits.length > 1 ? 's' : ''} dans « {imp.nom} ». Les nuits déjà présentes aux mêmes dates sont remplacées.</p>
            {imp.avertissements.length > 0 && <ul className="petit-texte">{imp.avertissements.map((a, i) => <li key={i}>{a}</li>)}</ul>}
            <div className="actions gauche">
              <button type="button" className="btn" onClick={confirmerImport} disabled={!imp.nuits.length}>Importer</button>
              <button type="button" className="btn secondaire" onClick={() => setImp(null)}>Annuler</button>
            </div>
          </div>
        )}
        <div className="grille-champs grille-sommeil">
          <label>Date<input type="date" required value={f.date} onChange={(e) => e.target.value && changer('date', e.target.value)} /></label>
          {champ('fc', 'FC moyenne (bpm)', '60', 'numeric', 'Fréquence cardiaque moyenne (bpm)')}
          {champ('duree', 'Durée de la nuit', '8h00')}
          {champ('score', 'Score de sommeil', '80', 'numeric')}
          {champ('profond', 'Sommeil profond', '1h00')}
          {champ('paradoxal', 'Sommeil paradoxal', '1h30')}
          {champ('eveil', 'Éveil nocturne', '20 min')}
          <label className="champ-commentaire">Commentaire<input placeholder="Ex. : réveil à 5 h pour un train, enfant malade…" value={f.commentaire} onChange={(e) => changer('commentaire', e.target.value)} /></label>
        </div>
        <p className="muted petit-texte">Durées au format 7h30, 07:30 ou en minutes (45).</p>
        <div className="actions">
          {existante && <button type="button" className="btn secondaire danger" onClick={() => supprimer(f.date)}>Supprimer</button>}
          <button className="btn" disabled={!modifie}>{existante ? 'Enregistrer' : 'Ajouter'}</button>
        </div>
      </form>

      <div className="carte">
        <NavigationMois mois={mois} setMois={setMois} premier={premier} />
        <div className="moyennes-mois">
          <div><span>Durée moyenne de sommeil sur le mois</span><b>{dureeMoy !== undefined ? dureeChamp(dureeMoy) : '—'}</b></div>
          <div><span>Score moyen</span><b>{scoreMoy !== undefined ? num(scoreMoy, 0) : '—'}</b></div>
          <div><span>Sommeil profond moyen</span><b>{profondMoy !== undefined ? dureeChamp(profondMoy) : '—'}</b></div>
          <div><span>FC moyenne du mois</span><b>{fcMoy !== undefined ? `${num(fcMoy, 0)} bpm` : '—'}</b></div>
        </div>
        {duMois.length ? (
          <GraphiqueSommeil dates={joursDuMois(mois)} nuits={duMois} profil={d.profil} />
        ) : (
          <p className="muted vide-mois">Aucune nuit renseignée en {nomMois(mois).toLowerCase()}.</p>
        )}
      </div>

      <div className="carte">
        <h2>Nuits de {nomMois(mois).toLowerCase()}</h2>
        <div className="tableau-defilant">
          <table className="tableau">
            <thead>
              <tr>
                <th>Date</th>
                <th><span className="entete-long">Fréq. cardiaque<br /><small>moyenne (bpm)</small></span><span className="entete-court">FC<br /><small>bpm</small></span></th>
                <th><span className="entete-long">Durée<br /><small>de la nuit</small></span><span className="entete-court">Durée</span></th>
                <th><span className="entete-long">Score<br /><small>de sommeil</small></span><span className="entete-court">Score</span></th>
                <th><span className="entete-long">Sommeil<br /><small>profond</small></span><span className="entete-court">Profond</span></th>
                <th><span className="entete-long">Sommeil<br /><small>paradoxal</small></span><span className="entete-court">Paradox.</span></th>
                <th><span className="entete-long">Éveil<br /><small>nocturne</small></span><span className="entete-court">Éveil</span></th>
                <th className="col-remarque">Commentaire</th>
                <th className="col-suppr"></th>
              </tr>
            </thead>
            <tbody>
              {duMois.map((n) => (
                <Fragment key={n.id}>
                <tr className={n.commentaire ? 'a-remarque' : ''} onClick={() => ouvrir(n.date)}>
                  <td className="nowrap">{fmtCourt(n.date).slice(0, 5)}</td>
                  <td>{num(n.fc, 0)}</td>
                  <td className="fort">{court(n.duree)}</td>
                  <td>{n.score !== undefined && <span className={`pilule ${n.score >= 80 ? 'bon' : n.score < 60 ? 'mauvais' : ''}`}>{num(n.score, 0)}</span>}</td>
                  <td>{court(n.profond)}</td>
                  <td>{court(n.paradoxal)}</td>
                  <td>{court(n.eveil)}</td>
                  <td className="remarque col-remarque">{n.commentaire}</td>
                  <td className="col-suppr">
                    <button className="btn-icone" title="Supprimer" onClick={(e) => (e.stopPropagation(), supprimer(n.date))}><IcCroix width={16} height={16} /></button>
                  </td>
                </tr>
                {/* Sur téléphone, le commentaire passe sous la ligne. */}
                {n.commentaire && (
                  <tr className="ligne-remarque" onClick={() => ouvrir(n.date)}>
                    <td colSpan={7}>{n.commentaire}</td>
                  </tr>
                )}
                </Fragment>
              ))}
            </tbody>
          </table>
          {!duMois.length && <p className="muted">Aucune nuit ce mois-ci.</p>}
        </div>
        <p className="muted petit-texte">Touchez ou cliquez sur une ligne pour la modifier.</p>
      </div>
    </div>
  );
}
