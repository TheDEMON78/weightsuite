// Processus principal Electron : sert l'application web (dossier dist) via le schéma app://
const { app, BrowserWindow, protocol, net, shell, Menu, dialog, ipcMain } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
]);

const DIST = path.join(__dirname, '..', 'dist');

// ---- Réglage : accélération graphique (désactivable si l'affichage se fige) ----
const fichierReglages = () => path.join(app.getPath('userData'), 'reglages-bureau.json');
function lireReglages() {
  try {
    return JSON.parse(fs.readFileSync(fichierReglages(), 'utf8'));
  } catch {
    return {};
  }
}
function ecrireReglages(r) {
  fs.mkdirSync(path.dirname(fichierReglages()), { recursive: true });
  fs.writeFileSync(fichierReglages(), JSON.stringify(r, null, 2));
}
if (lireReglages().sansAccelerationGraphique) app.disableHardwareAcceleration();

// ---- Journal (diagnostic) : ~/Library/Logs/WeightSuite sur Mac, %APPDATA%\WeightSuite\logs sur Windows ----
const fichierJournal = () => path.join(app.getPath('logs'), 'weightsuite.log');
function journal(...msg) {
  const ligne = `[${new Date().toISOString()}] ${msg.join(' ')}\n`;
  try {
    fs.mkdirSync(path.dirname(fichierJournal()), { recursive: true });
    fs.appendFileSync(fichierJournal(), ligne);
  } catch {
    /* rien */
  }
}
process.on('uncaughtException', (e) => journal('main uncaughtException', e && e.stack));

// ---- Mises à jour automatiques : electron-updater sur Windows, mécanisme maison sur Mac (signature ad hoc) ----
let majs = null;
function misesAJour() {
  if (majs || (process.platform !== 'win32' && process.platform !== 'darwin')) return majs;
  try {
    const fenetre = () => BrowserWindow.getAllWindows()[0] || null;
    const module_ = process.platform === 'darwin' ? require('./maj-mac.cjs') : require('./maj-win.cjs');
    majs = module_.creer({ journal, fenetre });
  } catch (e) {
    journal('mises à jour indisponibles', e && (e.stack || e.message));
  }
  return majs;
}

function creerFenetre() {
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 380,
    minHeight: 500,
    title: 'WeightSuite',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    backgroundColor: '#f3f5f2',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });
  // Les liens externes s'ouvrent dans le navigateur.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  const wc = win.webContents;
  wc.on('console-message', (_e, niveau, message, ligne, source) => {
    if (niveau >= 2) journal(`console[${niveau}]`, message, source ? `(${source}:${ligne})` : '');
  });
  wc.on('render-process-gone', (_e, d) => {
    journal('render-process-gone', d.reason, String(d.exitCode));
    if (d.reason !== 'clean-exit') win.reload();
  });
  win.on('unresponsive', async () => {
    journal('fenêtre ne répond plus');
    const { response } = await dialog.showMessageBox(win, {
      type: 'warning',
      message: "WeightSuite ne répond plus",
      detail: "Vous pouvez attendre ou recharger la fenêtre (vos données enregistrées sont conservées).",
      buttons: ['Recharger', 'Attendre'],
      defaultId: 0,
    });
    if (response === 0) wc.forcefullyCrashRenderer();
  });
  win.on('responsive', () => journal('fenêtre de nouveau réactive'));
  app.on('child-process-gone', (_e, d) => journal('child-process-gone', d.type, d.reason));

  win.loadURL('app://weightsuite/index.html');
}

// Bouton « Rechercher des mises à jour » de la page Réglages.
ipcMain.handle('maj:verifier', () => {
  const m = misesAJour();
  if (m) m.verifier(true);
  else dialog.showMessageBox({ type: 'info', message: 'Les mises à jour automatiques ne sont pas disponibles sur ce système.' });
});

function menu() {
  const r = lireReglages();
  const rechercher = { label: 'Rechercher des mises à jour…', click: () => misesAJour() && misesAJour().verifier(true) };
  const aide = {
    label: 'Aide',
    submenu: [
      ...(process.platform === 'win32' || process.platform === 'darwin'
        ? [
            rechercher,
            { type: 'separator' },
          ]
        : []),
      { label: 'Ouvrir le journal de diagnostic', click: () => shell.openPath(fichierJournal()) },
      { label: 'Afficher le dossier du journal', click: () => shell.showItemInFolder(fichierJournal()) },
      { type: 'separator' },
      {
        label: "Désactiver l'accélération graphique (si l'affichage se fige)",
        type: 'checkbox',
        checked: !!r.sansAccelerationGraphique,
        click: (item) => {
          ecrireReglages({ ...lireReglages(), sansAccelerationGraphique: item.checked });
          app.relaunch();
          app.exit(0);
        },
      },
      { label: 'Recharger la fenêtre', accelerator: 'CmdOrCtrl+R', role: 'reload' },
    ],
  };
  const modele = process.platform === 'darwin'
    ? [
        {
          // Menu « WeightSuite » (à côté de la pomme) : place habituelle de la recherche de mises à jour sur Mac.
          label: app.name,
          submenu: [
            { role: 'about', label: `À propos de ${app.name}` },
            rechercher,
            { type: 'separator' },
            { role: 'services', label: 'Services' },
            { type: 'separator' },
            { role: 'hide', label: `Masquer ${app.name}` },
            { role: 'hideOthers', label: 'Masquer les autres' },
            { role: 'unhide', label: 'Tout afficher' },
            { type: 'separator' },
            { role: 'quit', label: `Quitter ${app.name}` },
          ],
        },
        { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' }, aide]
    : [aide];
  Menu.setApplicationMenu(Menu.buildFromTemplate(modele));
}

// Une seule instance à la fois.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const w = BrowserWindow.getAllWindows()[0];
    if (w) {
      if (w.isMinimized()) w.restore();
      w.focus();
    }
  });

  app.whenReady().then(() => {
    journal(`démarrage v${app.getVersion()} ${process.platform}/${process.arch}`,
      `accélération=${!lireReglages().sansAccelerationGraphique}`);
    protocol.handle('app', (req) => {
      const { pathname } = new URL(req.url);
      const fichier = path.normalize(path.join(DIST, decodeURIComponent(pathname)));
      if (!fichier.startsWith(DIST)) return new Response('Interdit', { status: 403 });
      return net.fetch(pathToFileURL(fichier).toString());
    });
    menu();
    creerFenetre();
    app.on('activate', () => BrowserWindow.getAllWindows().length === 0 && creerFenetre());
    // Recherche silencieuse au démarrage puis toutes les 6 h (appli installée uniquement).
    if (app.isPackaged && misesAJour()) {
      setTimeout(() => majs.verifier(false), 5000);
      setInterval(() => majs.verifier(false), 6 * 60 * 60 * 1000);
    }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
