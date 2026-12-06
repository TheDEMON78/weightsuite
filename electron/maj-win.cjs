// Mises à jour automatiques sur Windows avec electron-updater (installeur NSIS, release GitHub publique).
const { comparerVersions } = require('./maj-mac.cjs');

function creer({ journal, fenetre }) {
  const { app, dialog } = require('electron');
  const { autoUpdater } = require('electron-updater');
  let proposee = null; // version déjà proposée au redémarrage (évite les dialogues en double)
  let manuelEnCours = false;

  const boite = (opts) => {
    const w = fenetre();
    return w ? dialog.showMessageBox(w, opts) : dialog.showMessageBox(opts);
  };

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.logger = {
    info: (m) => journal('maj win :', m),
    warn: (m) => journal('maj win (avertissement) :', m),
    error: (m) => journal('maj win (erreur) :', m),
    debug: () => {},
  };
  autoUpdater.on('error', (e) => journal('maj win : erreur', e && (e.stack || e.message)));
  autoUpdater.on('download-progress', (p) => {
    const w = fenetre();
    if (w && !w.isDestroyed()) w.setProgressBar(p.percent / 100);
  });
  async function proposer(version, forcer) {
    if (proposee === version && !forcer) return;
    proposee = version;
    const { response } = await boite({
      type: 'info',
      message: `Une nouvelle version (${version}) de WeightSuite est prête. Redémarrer maintenant pour l'installer ?`,
      detail: 'Sinon, elle sera installée automatiquement à la fermeture de WeightSuite.',
      buttons: ['Redémarrer', 'Plus tard'],
      defaultId: 0,
      cancelId: 1,
    });
    if (response === 0) setImmediate(() => autoUpdater.quitAndInstall());
  }
  autoUpdater.on('update-downloaded', (info) => {
    const w = fenetre();
    if (w && !w.isDestroyed()) w.setProgressBar(-1);
    proposer(info.version, false);
  });

  /** Recherche une mise à jour. manuel = lancée depuis le menu (on affiche alors le résultat et les erreurs). */
  async function verifier(manuel = false) {
    if (!app.isPackaged) {
      if (manuel) await boite({ type: 'info', message: 'Mises à jour indisponibles en mode développement.' });
      return;
    }
    if (manuel && manuelEnCours) return;
    manuelEnCours = manuel;
    try {
      const r = await autoUpdater.checkForUpdates();
      if (!manuel) return;
      const version = r && r.updateInfo && r.updateInfo.version;
      if (!version || comparerVersions(version, app.getVersion()) <= 0) {
        await boite({ type: 'info', message: `WeightSuite est à jour (version ${app.getVersion()}).` });
      } else if (proposee !== version) {
        await boite({
          type: 'info',
          message: `La version ${version} de WeightSuite est en cours de téléchargement.`,
          detail: 'Un message vous proposera de redémarrer dès qu’elle sera prête.',
        });
      } else {
        await proposer(version, true); // déjà téléchargée : on repropose le redémarrage
      }
    } catch (e) {
      journal('maj win : erreur', e && (e.stack || e.message));
      if (manuel) {
        await boite({
          type: 'warning',
          message: 'Impossible de rechercher les mises à jour',
          detail: String(e && e.message),
        });
      }
    } finally {
      if (manuel) manuelEnCours = false;
    }
  }

  return { verifier };
}

module.exports = { creer };
