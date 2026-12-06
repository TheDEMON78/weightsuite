import { useEffect, useRef, useState } from 'react';
import { csvJournal, csvMesures, csvSommeil, telecharger } from '../lib/exportCsv';
import { num, parseNombre } from '../lib/format';
import { importerOds, type ResultatImport } from '../lib/odsImport';
import type { Repo } from '../lib/repo';
import { COURBES, objectifsDepuisTaille, type CleCouleur, type Profil } from '../lib/types';
import { couleursParDefaut } from '../components/Graphiques';
import type { Donnees } from '../lib/useDonnees';
import { appliquerTheme, lireTheme, type Theme } from '../lib/theme';
import { IcAuto, IcCroix, IcExporter, IcImporter, IcLune, IcSoleil, IcSortie } from '../components/Icones';
import { toast, toastErreur } from '../components/Toast';
import { supprimerCompte } from '../lib/compte';

interface Props {
  d: Donnees;
  repo: Repo;
  compte?: string;
  deconnecter?: () => void;
  changerConfig: () => void;
  version: string;
}

/** Fonctions de l'application de bureau (Electron), absentes dans le navigateur et sur Android. */
const bureau = (window as unknown as { weightsuiteBureau?: { rechercherMisesAJour: () => Promise<void> } }).weightsuiteBureau;

const nouvelId = () => Math.random().toString(36).slice(2, 9);

export function Reglages({ d, repo, compte, deconnecter, changerConfig, version }: Props) {
  const [p, setP] = useState<Profil>(d.profil);
  const [modifie, setModifie] = useState(false);
  const [imp, setImp] = useState<ResultatImport | null>(null);
  const [etat, setEtat] = useState('');
  const fichier = useRef<HTMLInputElement>(null);
  const [suppression, setSuppression] = useState<null | { mdp: string; enCours: boolean }>(null);
  const defauts = couleursParDefaut();
  const [theme, setTheme] = useState<Theme>(lireTheme());
  const choisirTheme = (t: Theme) => {
    setTheme(t);
    appliquerTheme(t);
  };

  useEffect(() => {
    if (!modifie) setP(d.profil);
  }, [d.profil, modifie]);

  const maj = (q: Partial<Profil>) => {
    setP((x) => ({ ...x, ...q }));
    setModifie(true);
  };

  const enregistrer = async () => {
    await repo.ecrireProfil(p);
    setModifie(false);
    toast('Réglages enregistrés');
  };

  const lireFichier = async (f: File) => {
    setEtat('Lecture du fichier…');
    try {
      const r = await importerOds(await f.arrayBuffer(), d.profil.repas, d.profil.activites);
      setImp(r);
      setEtat('');
    } catch (e) {
      setEtat('Erreur : ' + (e as Error).message);
    }
  };

  const confirmerImport = async () => {
    if (!imp) return;
    setEtat('Import en cours…');
    await repo.ecrireLot('mesures', imp.mesures);
    await repo.ecrireLot('journal', imp.journees);
    setEtat('');
    toast(`${imp.mesures.length} mesures et ${imp.journees.length} journées importées`);
    setImp(null);
  };

  return (
    <div className="page">
      <div className="carte formulaire">
        <h2>Apparence</h2>
        <div className="segments large" role="radiogroup" aria-label="Thème">
          {([['auto', 'Automatique', <IcAuto key="a" width={16} height={16} />], ['clair', 'Clair', <IcSoleil key="c" width={16} height={16} />], ['sombre', 'Sombre', <IcLune key="s" width={16} height={16} />]] as const).map(([t, l, i]) => (
            <button key={t} role="radio" aria-checked={theme === t} className={theme === t ? 'actif' : ''} onClick={() => choisirTheme(t)}>{i} {l}</button>
          ))}
        </div>
      </div>

      <div className="carte formulaire">
        <h2>Profil</h2>
        <div className="grille-champs">
          <label>Taille (cm)
            <input inputMode="decimal" value={p.tailleCm} onChange={(e) => maj({ tailleCm: parseNombre(e.target.value) ?? 0 })} />
          </label>
          <label title="Date de départ de la colonne « Variation depuis… »">Date de référence
            <input type="date" value={p.dateReference} onChange={(e) => maj({ dateReference: e.target.value })} />
          </label>
          <label>Début du traitement
            <input type="date" value={p.dateTraitement} onChange={(e) => maj({ dateTraitement: e.target.value })} />
          </label>
          <label>Objectif d'eau (L / jour)
            <input inputMode="decimal" value={num(p.objectifEau, 2)} onChange={(e) => maj({ objectifEau: parseNombre(e.target.value) ?? 0 })} />
          </label>
          <label>Objectif de pas / jour
            <input inputMode="numeric" value={p.objectifPas} onChange={(e) => maj({ objectifPas: parseNombre(e.target.value) ?? 0 })} />
          </label>
        </div>
      </div>

      <div className="carte formulaire">
        <div className="ligne-entre">
          <h2>Objectifs de poids</h2>
          <button className="btn petit secondaire" onClick={() => maj({ objectifs: objectifsDepuisTaille(p.tailleCm) })}>
            Recalculer depuis la taille
          </button>
        </div>
        {p.objectifs.map((o, i) => (
          <div className="ligne-liste" key={o.id}>
            <input value={o.label} onChange={(e) => maj({ objectifs: p.objectifs.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
            <input className="court" inputMode="decimal" value={num(o.poids)} onChange={(e) => maj({ objectifs: p.objectifs.map((x, j) => (j === i ? { ...x, poids: parseNombre(e.target.value) ?? 0 } : x)) })} />
            <span className="muted">kg</span>
            <button className="btn-icone" onClick={() => maj({ objectifs: p.objectifs.filter((_, j) => j !== i) })}><IcCroix width={16} height={16} /></button>
          </div>
        ))}
        <button className="btn petit secondaire" onClick={() => maj({ objectifs: [...p.objectifs, { id: nouvelId(), label: 'Nouvel objectif', poids: 90 }] })}>+ Objectif</button>
      </div>

      <div className="carte formulaire">
        <h2>Activités suivies</h2>
        {p.activites.map((a, i) => (
          <div className="ligne-liste" key={a.id}>
            <input type="color" value={a.couleur} onChange={(e) => maj({ activites: p.activites.map((x, j) => (j === i ? { ...x, couleur: e.target.value } : x)) })} />
            <input value={a.label} onChange={(e) => maj({ activites: p.activites.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
            <button className="btn-icone" onClick={() => confirm(`Retirer « ${a.label} » ? (les minutes déjà saisies sont conservées)`) && maj({ activites: p.activites.filter((_, j) => j !== i) })}><IcCroix width={16} height={16} /></button>
          </div>
        ))}
        <button className="btn petit secondaire" onClick={() => maj({ activites: [...p.activites, { id: nouvelId(), label: 'Natation', couleur: '#4aa3a2' }] })}>+ Activité</button>
      </div>

      <div className="carte formulaire">
        <div className="ligne-entre">
          <h2>Couleurs des courbes</h2>
          {p.couleurs && Object.keys(p.couleurs).length > 0 && (
            <button className="btn petit secondaire" onClick={() => maj({ couleurs: {} })}>Tout remettre par défaut</button>
          )}
        </div>
        {(['Poids', 'Sport', 'Sommeil'] as const).map((g) => (
          <div key={g} className="groupe-couleurs">
            <div className="stat-label">{g}</div>
            <div className="grille-couleurs">
              {COURBES.filter((c) => c.groupe === g).map((c) => {
                const perso = p.couleurs?.[c.cle as CleCouleur];
                const valeur = perso || defauts[c.cle as CleCouleur];
                return (
                  <div key={c.cle} className="ligne-couleur">
                    <input type="color" value={valeur} aria-label={`Couleur : ${c.label}`}
                      onChange={(e) => maj({ couleurs: { ...(p.couleurs ?? {}), [c.cle]: e.target.value } })} />
                    <span>{c.label}</span>
                    {perso && (
                      <button className="btn lien petit-texte" onClick={() => {
                        const { [c.cle as CleCouleur]: _retire, ...reste } = p.couleurs ?? {};
                        maj({ couleurs: reste });
                      }}>Par défaut</button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        <p className="muted petit-texte">Les couleurs des activités sportives se règlent dans « Activités suivies ».</p>
      </div>

      <div className="carte formulaire">
        <h2>Repas</h2>
        {p.repas.map((r, i) => (
          <div className="ligne-liste" key={r.id}>
            <input value={r.label} onChange={(e) => maj({ repas: p.repas.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
            <button className="btn-icone" onClick={() => maj({ repas: p.repas.filter((_, j) => j !== i) })}><IcCroix width={16} height={16} /></button>
          </div>
        ))}
        <button className="btn petit secondaire" onClick={() => maj({ repas: [...p.repas, { id: nouvelId(), label: 'Collation (soir)' }] })}>+ Repas</button>
      </div>

      {modifie && (
        <div className="barre-enregistrer">
          <span className="muted">Réglages modifiés</span>
          <span>
            <button className="btn secondaire" onClick={() => (setModifie(false), setP(d.profil))}>Annuler</button>{' '}
            <button className="btn" onClick={enregistrer}>Enregistrer</button>
          </span>
        </div>
      )}

      <div className="carte formulaire">
        <h2>Importer / exporter</h2>
        <p className="muted">Importez votre classeur LibreOffice (.ods) « Mesures + courbe » / « Menus + sport ». Les jours déjà présents sont remplacés. Le sommeil s'importe depuis l'onglet <b>Sommeil</b>.</p>
        <input ref={fichier} type="file" accept=".ods,application/vnd.oasis.opendocument.spreadsheet" hidden onChange={(e) => e.target.files?.[0] && lireFichier(e.target.files[0])} />
        <div className="actions gauche">
          <button className="btn secondaire" onClick={() => fichier.current?.click()}><IcImporter width={16} height={16} /> Importer un fichier .ods</button>
          <button className="btn secondaire" onClick={() => telecharger('mesures.csv', csvMesures(d.mesures, d.profil))}><IcExporter width={16} height={16} /> Exporter les mesures (CSV)</button>
          <button className="btn secondaire" onClick={() => telecharger('menus-sport.csv', csvJournal(d.journees, d.profil))}><IcExporter width={16} height={16} /> Exporter le journal (CSV)</button>
          <button className="btn secondaire" onClick={() => telecharger('sommeil.csv', csvSommeil(d.nuits))}><IcExporter width={16} height={16} /> Exporter le sommeil (CSV)</button>
        </div>
        {imp && (
          <div className="encart">
            <p><b>{imp.mesures.length}</b> mesures et <b>{imp.journees.length}</b> journées trouvées.</p>
            {imp.avertissements.length > 0 && <ul className="petit-texte">{imp.avertissements.map((a, i) => <li key={i}>{a}</li>)}</ul>}
            <div className="actions gauche">
              <button className="btn" onClick={confirmerImport}>Importer</button>
              <button className="btn secondaire" onClick={() => setImp(null)}>Annuler</button>
            </div>
          </div>
        )}
        {etat && <p className="muted">{etat}</p>}
      </div>

      <div className="carte formulaire">
        <h2>Compte et synchronisation</h2>
        {compte ? (
          <p>Connecté : <b>{compte}</b>. Les données sont synchronisées via Firebase et restent disponibles hors ligne.</p>
        ) : (
          <p>Mode local : les données restent sur cet appareil uniquement.</p>
        )}
        <div className="actions gauche">
          {deconnecter && <button className="btn secondaire" onClick={deconnecter}><IcSortie width={16} height={16} /> {compte ? 'Se déconnecter' : 'Quitter le mode local'}</button>}
          <button className="btn secondaire" onClick={changerConfig}>Configuration Firebase</button>
          {compte && !suppression && (
            <button className="btn secondaire danger" onClick={() => setSuppression({ mdp: '', enCours: false })}>Supprimer mon compte</button>
          )}
        </div>
        {compte && suppression && (
          <form
            className="encart formulaire zone-danger"
            onSubmit={async (e) => {
              e.preventDefault();
              setSuppression({ ...suppression, enCours: true });
              try {
                await supprimerCompte(suppression.mdp);
                toast('Compte et données supprimés');
              } catch (err) {
                toastErreur((err as Error).message);
                setSuppression({ ...suppression, enCours: false });
              }
            }}
          >
            <b>Supprimer définitivement le compte {compte} ?</b>
            <p className="muted">
              Toutes vos mesures, menus, activités, nuits et réglages seront effacés du cloud, puis le compte sera supprimé.
              Cette action est irréversible : exportez vos données en CSV avant si vous voulez les garder.
            </p>
            <label>Mot de passe (confirmation)
              <input type="password" autoComplete="current-password" required value={suppression.mdp}
                onChange={(e) => setSuppression({ ...suppression, mdp: e.target.value })} />
            </label>
            <div className="actions">
              <button type="button" className="btn secondaire" onClick={() => setSuppression(null)} disabled={suppression.enCours}>Annuler</button>
              <button className="btn danger-plein" disabled={suppression.enCours || !suppression.mdp}>
                {suppression.enCours ? 'Suppression…' : 'Supprimer définitivement'}
              </button>
            </div>
          </form>
        )}
      </div>

      {bureau && (
        <div className="actions centre">
          <button className="btn secondaire" onClick={() => void bureau.rechercherMisesAJour()}>Rechercher des mises à jour</button>
        </div>
      )}
      <p className="credit">WeightSuite {version} · © {new Date().getFullYear()} BloopStudio</p>
    </div>
  );
}
