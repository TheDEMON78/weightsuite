import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { definirTelechargeur } from '../lib/exportCsv';

/** Sur Android, les exports CSV passent par la feuille de partage (Drive, mail, Fichiers…). */
export function initialiserPlateforme() {
  if (!Capacitor.isNativePlatform()) return;
  document.documentElement.classList.add('natif');
  definirTelechargeur(async (nom, contenu) => {
    const r = await Filesystem.writeFile({
      path: nom,
      data: '﻿' + contenu,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    await Share.share({ title: nom, url: r.uri, dialogTitle: 'Exporter ' + nom });
  });
}
