// Mises à jour automatiques sur macOS, sans l'autoUpdater Squirrel (qui refuse les applis signées ad hoc).
// Principe : interroger la dernière release GitHub, télécharger le .zip de l'architecture du Mac,
// l'extraire avec ditto puis remplacer le .app via un petit script shell lancé après la fermeture.
const fs = require('node:fs');
const path = require('node:path');
const { execFile, spawn } = require('node:child_process');

const DEPOT = 'TheDEMON78/weightsuite';
const API_DERNIERE = `https://api.github.com/repos/${DEPOT}/releases/latest`;
const PAGE_DERNIERE = `https://github.com/${DEPOT}/releases/latest`;

// ---- Logique pure (testable hors Electron) ----

/** Compare deux versions « v0.1.N » / « 0.1.N » segment par segment : >0 si a est plus récente. */
function comparerVersions(a, b) {
  const seg = (v) => String(v).trim().replace(/^v/i, '').split(/[.+-]/).map((s) => parseInt(s, 10) || 0);
  const x = seg(a);
  const y = seg(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d !== 0) return d;
  }
  return 0;
}

/** Choisit l'asset .zip correspondant à l'architecture (arm64 ou x64). */
function choisirAsset(assets, arch) {
  const cle = arch === 'arm64' ? 'arm64' : 'x64';
  return (assets || []).find((a) => /\.zip$/i.test(a.name) && a.name.includes(cle)) || null;
}

/** Échappe une chaîne pour l'insérer entre apostrophes dans un script sh. */
const sh = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;

// ---- Partie Electron ----

function creer({ journal, fenetre }) {
  const { app, dialog, shell, net } = require('electron');
  let enCours = false;
  const refusees = new Set(); // versions pour lesquelles l'utilisateur a répondu « Plus tard »

  const boite = (opts) => {
    const w = fenetre();
    return w ? dialog.showMessageBox(w, opts) : dialog.showMessageBox(opts);
  };
  const progression = (p) => {
    const w = fenetre();
    if (w && !w.isDestroyed()) w.setProgressBar(p);
  };

  async function lireDerniere() {
    const r = await net.fetch(API_DERNIERE, {
      headers: { 'User-Agent': 'WeightSuite', Accept: 'application/vnd.github+json' },
    });
    if (!r.ok) throw new Error(`GitHub a répondu ${r.status}`);
    return r.json();
  }

  async function telecharger(url, destination, taille) {
    const r = await net.fetch(url, { headers: { 'User-Agent': 'WeightSuite' } });
    if (!r.ok || !r.body) throw new Error(`téléchargement impossible (${r.status})`);
    const total = Number(r.headers.get('content-length')) || taille || 0;
    const sortie = fs.createWriteStream(destination);
    let recu = 0;
    const lecteur = r.body.getReader();
    try {
      for (;;) {
        const { done, value } = await lecteur.read();
        if (done) break;
        recu += value.length;
        if (!sortie.write(Buffer.from(value))) await new Promise((ok) => sortie.once('drain', ok));
        progression(total ? recu / total : 2); // 2 = barre indéterminée
      }
    } finally {
      await new Promise((ok) => sortie.end(ok));
    }
  }

  const executer = (cmd, args) =>
    new Promise((ok, ko) => execFile(cmd, args, (e, _out, err) => (e ? ko(new Error(`${cmd} : ${err || e.message}`)) : ok())));

  /** Chemin du .app en cours d'exécution (…/WeightSuite.app/Contents/MacOS/WeightSuite → …/WeightSuite.app). */
  function appActuelle() {
    return path.resolve(app.getPath('exe'), '../../..');
  }

  function remplacable(chemin) {
    if (!chemin.endsWith('.app') || chemin.includes('/AppTranslocation/')) return false;
    try {
      fs.accessSync(path.dirname(chemin), fs.constants.W_OK);
      return true;
    } catch {
      return false;
    }
  }

  async function installer(release, version) {
    const actuelle = appActuelle();
    if (!remplacable(actuelle)) {
      journal('maj mac : appli non remplaçable', actuelle);
      shell.openExternal(PAGE_DERNIERE);
      await boite({
        type: 'info',
        message: 'Installation manuelle nécessaire',
        detail:
          "WeightSuite ne peut pas se mettre à jour depuis cet emplacement. La page de téléchargement vient de s'ouvrir : " +
          'téléchargez le fichier .dmg, ouvrez-le puis glissez WeightSuite dans le dossier Applications ' +
          '(en remplaçant l’ancienne version). Lancez ensuite WeightSuite depuis Applications : ' +
          'les prochaines mises à jour seront alors automatiques.',
      });
      return;
    }
    const asset = choisirAsset(release.assets, process.arch);
    if (!asset) throw new Error(`aucun fichier .zip pour ${process.arch} dans ${release.tag_name}`);

    const dossier = fs.mkdtempSync(path.join(app.getPath('temp'), 'weightsuite-maj-'));
    const zip = path.join(dossier, asset.name);
    const extrait = path.join(dossier, 'extrait');
    journal('maj mac : téléchargement', asset.browser_download_url);
    progression(0);
    try {
      await telecharger(asset.browser_download_url, zip, asset.size);
      progression(2);
      fs.mkdirSync(extrait);
      await executer('/usr/bin/ditto', ['-x', '-k', zip, extrait]);
    } finally {
      progression(-1);
    }
    const nom = fs.readdirSync(extrait).find((n) => n.endsWith('.app'));
    if (!nom) throw new Error("aucune application dans l'archive");
    const nouvelle = path.join(extrait, nom);
    const sauvegarde = `${actuelle}.ancienne`;

    // Script exécuté après la fermeture : remplace l'appli (avec retour arrière en cas d'échec) puis la relance.
    const script = path.join(dossier, 'installer.sh');
    fs.writeFileSync(
      script,
      [
        '#!/bin/sh',
        `while kill -0 ${process.pid} 2>/dev/null; do sleep 0.5; done`,
        `rm -rf ${sh(sauvegarde)}`,
        `mv ${sh(actuelle)} ${sh(sauvegarde)} || { open ${sh(actuelle)}; exit 1; }`,
        `if mv ${sh(nouvelle)} ${sh(actuelle)}; then`,
        `  rm -rf ${sh(sauvegarde)}`,
        'else',
        `  rm -rf ${sh(actuelle)}; mv ${sh(sauvegarde)} ${sh(actuelle)}`,
        'fi',
        `xattr -cr ${sh(actuelle)} 2>/dev/null`,
        `open ${sh(actuelle)}`,
        `rm -rf ${sh(dossier)}`,
        '',
      ].join('\n'),
    );
    journal(`maj mac : installation de ${version} puis redémarrage`);
    spawn('/bin/sh', [script], { detached: true, stdio: 'ignore' }).unref();
    app.quit();
  }

  /** Recherche une mise à jour. manuel = lancée depuis le menu (on affiche alors le résultat et les erreurs). */
  async function verifier(manuel = false) {
    if (enCours) return;
    if (!app.isPackaged) {
      if (manuel) await boite({ type: 'info', message: 'Mises à jour indisponibles en mode développement.' });
      return;
    }
    enCours = true;
    try {
      const release = await lireDerniere();
      const version = String(release.tag_name || '').replace(/^v/i, '');
      const actuelle = app.getVersion();
      journal(`maj mac : dernière version ${version}, installée ${actuelle}`);
      if (!version || comparerVersions(version, actuelle) <= 0) {
        if (manuel) await boite({ type: 'info', message: `WeightSuite est à jour (version ${actuelle}).` });
        return;
      }
      if (!manuel && refusees.has(version)) return;
      const { response } = await boite({
        type: 'info',
        message: `La version ${version} de WeightSuite est disponible (vous avez ${actuelle}). Installer maintenant ?`,
        buttons: ['Installer', 'Plus tard'],
        defaultId: 0,
        cancelId: 1,
      });
      if (response !== 0) {
        refusees.add(version);
        return;
      }
      await installer(release, version);
    } catch (e) {
      journal('maj mac : erreur', e && (e.stack || e.message));
      if (manuel) {
        await boite({
          type: 'warning',
          message: 'Impossible de rechercher ou d’installer la mise à jour',
          detail: `${e && e.message}\n\nVous pouvez télécharger la dernière version sur ${PAGE_DERNIERE}`,
        });
      }
    } finally {
      enCours = false;
    }
  }

  return { verifier };
}

module.exports = { creer, comparerVersions, choisirAsset, PAGE_DERNIERE };
