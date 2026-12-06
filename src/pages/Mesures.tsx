import { Fragment, useMemo, useState } from 'react';
import { calculerMesures } from '../lib/calc';
import { fmtCourt, today } from '../lib/dates';
import { num, parseNombre, signe } from '../lib/format';
import type { Repo } from '../lib/repo';
import type { Mesure, Photo } from '../lib/types';
import { compresserPhoto, idPhoto } from '../lib/photos';
import type { Donnees } from '../lib/useDonnees';
import { GraphiquePoids } from '../components/Graphiques';
import { IcCible, IcCoche, IcCroix, IcPhoto, IcPlus } from '../components/Icones';
import { toast, toastErreur } from '../components/Toast';
import { Visionneuse } from '../components/Visionneuse';

const vide = () => ({ date: today(), masse: '', tour: '', remarque: '' });

export function Mesures({ d, repo }: { d: Donnees; repo: Repo }) {
  const [f, setF] = useState(vide());
  const [edition, setEdition] = useState<string | null>(null);
  // Photos en attente : ajoutées / retirées dans le formulaire, écrites seulement à l'enregistrement.
  const [ajoutees, setAjoutees] = useState<Photo[]>([]);
  const [retirees, setRetirees] = useState<string[]>([]);
  const [preparation, setPreparation] = useState(false);
  const [vue, setVue] = useState<{ liste: Photo[]; index: number | null }>({ liste: [], index: null });
  const calc = calculerMesures(d.mesures, d.profil);

  const toutes = useMemo(() => [...d.photos].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)), [d.photos]);
  const parDate = useMemo(() => {
    const m = new Map<string, Photo[]>();
    for (const p of toutes) m.set(p.date, [...(m.get(p.date) ?? []), p]);
    return m;
  }, [toutes]);
  const dateForm = edition ?? f.date;
  const photosForm = [...(parDate.get(dateForm) ?? []).filter((p) => !retirees.includes(p.id)), ...ajoutees];

  const reinitialiser = () => (setEdition(null), setF(vide()), setAjoutees([]), setRetirees([]));

  const ajouterPhotos = async (fichiers: FileList | null) => {
    if (!fichiers?.length) return;
    setPreparation(true);
    try {
      for (const fi of Array.from(fichiers)) {
        try {
          const image = await compresserPhoto(fi);
          setAjoutees((l) => [...l, { id: idPhoto(f.date), date: f.date, image }]);
        } catch {
          toastErreur(`Impossible de lire « ${fi.name} »`);
        }
      }
    } finally {
      setPreparation(false);
    }
  };

  const retirerPhoto = (p: Photo) => {
    if (ajoutees.some((a) => a.id === p.id)) setAjoutees((l) => l.filter((a) => a.id !== p.id));
    else setRetirees((l) => [...l, p.id]);
  };

  const charger = (m: Mesure) => {
    setEdition(m.id);
    setF({ date: m.date, masse: num(m.masse, 2), tour: num(m.tourTaille, 1), remarque: m.remarque ?? '' });
    setAjoutees([]);
    setRetirees([]);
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
    if (m.masse === undefined && m.tourTaille === undefined && !m.remarque && !photosForm.length) return;
    if (edition && edition !== f.date) await repo.supprimer('mesures', edition);
    await repo.ecrire('mesures', m);
    for (const id of retirees) await repo.supprimer('photos', id);
    // Photos déjà enregistrées (déplacées si la date a changé) et nouvelles photos, à la date de la mesure.
    const aEcrire = photosForm.filter((p) => p.date !== f.date || ajoutees.includes(p)).map((p) => ({ ...p, date: f.date }));
    for (const p of aEcrire) await repo.ecrire('photos', p);
    toast(edition ? 'Mesure modifiée' : 'Mesure ajoutée');
    reinitialiser();
  };

  const supprimer = (id: string) => {
    const n = parDate.get(id)?.length ?? 0;
    if (!confirm(`Supprimer la mesure du ${fmtCourt(id)}${n ? ` et ${n > 1 ? `ses ${n} photos` : 'sa photo'}` : ''} ?`)) return;
    void repo.supprimer('mesures', id);
    for (const p of parDate.get(id) ?? []) void repo.supprimer('photos', p.id);
    if (edition === id) reinitialiser();
    toast('Mesure supprimée');
  };

  const tc = (n?: number) => (n === undefined ? '' : n < 0 ? 'bon' : n > 0 ? 'mauvais' : '');

  return (
    <div className="page">
      <form className="carte formulaire" onSubmit={enregistrer}>
        <h2>{edition ? `Modifier la mesure du ${fmtCourt(edition)}` : 'Nouvelle mesure'}</h2>
        <div className="grille-champs">
          <label>Date<input type="date" required value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
          <label>Masse (kg)<input inputMode="decimal" placeholder="100" value={f.masse} onChange={(e) => setF({ ...f, masse: e.target.value })} /></label>
          <label>Tour de taille (cm)<input inputMode="decimal" placeholder="100" value={f.tour} onChange={(e) => setF({ ...f, tour: e.target.value })} /></label>
        </div>
        <label>Remarques<input placeholder="Autres mensurations, traitement, ressenti…" value={f.remarque} onChange={(e) => setF({ ...f, remarque: e.target.value })} /></label>
        <div className="photos-form">
          {photosForm.map((p, i) => (
            <div key={p.id} className="vignette">
              <button type="button" className="vignette-image" onClick={() => setVue({ liste: photosForm, index: i })} aria-label="Agrandir la photo">
                <img src={p.image} alt="" />
              </button>
              <button type="button" className="vignette-retirer" onClick={() => retirerPhoto(p)} aria-label="Retirer la photo" title="Retirer la photo"><IcCroix width={14} height={14} /></button>
            </div>
          ))}
          <label className={`ajout-photo${preparation ? ' en-cours' : ''}`}>
            {preparation ? <span className="rotation"><IcPhoto /></span> : <IcPlus />}
            <span>{preparation ? 'Préparation…' : 'Ajouter une photo'}</span>
            <input type="file" accept="image/*" multiple hidden disabled={preparation} onChange={(e) => (void ajouterPhotos(e.target.files), (e.target.value = ''))} />
          </label>
        </div>
        <div className="actions">
          {edition && <button type="button" className="btn secondaire danger" onClick={() => supprimer(edition)}>Supprimer</button>}
          {edition && <button type="button" className="btn secondaire" onClick={reinitialiser}>Annuler</button>}
          <button className="btn" disabled={preparation}>{edition ? 'Enregistrer' : 'Ajouter'}</button>
        </div>
      </form>

      {calc.length > 0 && (
        <div className="carte">
          <h2>Courbe</h2>
          <GraphiquePoids mesures={calc} profil={d.profil} />
        </div>
      )}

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

      <div className="carte">
        <h2>Historique</h2>
        <div className="tableau-defilant">
          <table className="tableau">
            <thead>
              <tr>
                <th>Date</th>
                <th>Masse<br /><small>kg</small></th>
                <th>Depuis le<br /><small>{fmtCourt(d.profil.dateReference)}</small></th>
                <th>Avec<br /><small>traitement</small></th>
                <th>Par<br /><small>semaine</small></th>
                <th>IMC</th>
                <th>Tour de<br /><small>taille</small></th>
                <th className="col-remarque">Remarques</th>
                <th className="col-suppr"></th>
              </tr>
            </thead>
            <tbody>
              {[...calc].reverse().map((m) => (
                <Fragment key={m.id}>
                  <tr onClick={() => charger(m)} className={m.remarque ? 'a-remarque' : ''}>
                    <td className="nowrap">
                      {fmtCourt(m.date)}
                      {parDate.has(m.date) && (
                        <button
                          className="pilule-photo"
                          title="Voir les photos"
                          onClick={(e) => {
                            e.stopPropagation();
                            setVue({ liste: toutes, index: toutes.findIndex((p) => p.date === m.date) });
                          }}
                        ><IcPhoto width={13} height={13} />{parDate.get(m.date)!.length}</button>
                      )}
                    </td>
                    <td className="fort">{num(m.masse)}</td>
                    <td>{m.variationRef !== undefined && <span className={`pilule ${tc(m.variationRef)}`}>{signe(m.variationRef)}</span>}</td>
                    <td>{m.variationTraitement !== undefined && <span className={`pilule ${tc(m.variationTraitement)}`}>{signe(m.variationTraitement)}</span>}</td>
                    <td>{m.variationSemaine !== undefined && <span className={`pilule ${tc(m.variationSemaine)}`}>{signe(m.variationSemaine)}</span>}</td>
                    <td>{num(m.imc)}</td>
                    <td>{num(m.tourTaille)}</td>
                    <td className="remarque col-remarque">{m.remarque}</td>
                    <td className="col-suppr">
                      <button
                        className="btn-icone"
                        title="Supprimer"
                        onClick={(e) => {
                          e.stopPropagation();
                          supprimer(m.id);
                        }}
                      ><IcCroix width={16} height={16} /></button>
                    </td>
                  </tr>
                  {/* Sur téléphone, la remarque passe sous la ligne au lieu d'une colonne en bout de tableau. */}
                  {m.remarque && (
                    <tr className="ligne-remarque" onClick={() => charger(m)}>
                      <td colSpan={7}>{m.remarque}</td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
          {!calc.length && <p className="muted">Aucune mesure.</p>}
        </div>
        <p className="muted petit-texte">Touchez ou cliquez sur une ligne pour la modifier.</p>
      </div>
      <Visionneuse photos={vue.liste} index={vue.index} setIndex={(i) => setVue((v) => ({ ...v, index: i }))} />

    </div>
  );
}
