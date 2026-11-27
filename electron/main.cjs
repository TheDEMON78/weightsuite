// Processus principal Electron : sert l'application web (dossier dist) via le schéma app://
const { app, BrowserWindow, protocol, net, shell, Menu, dialog } = require('electron');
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
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true },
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

function menu() {
  const r = lireReglages();
  const aide = {
    label: 'Aide',
    submenu: [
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
    ? [{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' }, aide]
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
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
