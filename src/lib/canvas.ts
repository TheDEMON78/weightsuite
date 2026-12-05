/**
 * Graphiques dessinés par le processeur plutôt que par la carte graphique.
 *
 * Sur certains Mac et téléphones Android, la carte graphique perd la surface de dessin des
 * canvas (veille, changement d'appli, mémoire graphique saturée) sans toujours le signaler :
 * le graphique devient noir ou vide jusqu'au redémarrage de l'appli. Avec `willReadFrequently`,
 * Chromium garde le canvas 2D en mémoire classique : ce problème ne peut plus se produire, et pour
 * quelques petits graphiques la différence de vitesse est imperceptible.
 *
 * Chart.js appelle lui-même `getContext('2d')` : on ajoute l'option à tous les contextes 2D.
 */
const original = HTMLCanvasElement.prototype.getContext;

if (!(original as { wsLogiciel?: boolean }).wsLogiciel) {
  const remplace = function (this: HTMLCanvasElement, type: string, options?: unknown) {
    if (type === '2d') {
      return original.call(this, type, { willReadFrequently: true, ...(options as object | undefined) } as CanvasRenderingContext2DSettings);
    }
    return original.call(this, type as '2d', options as CanvasRenderingContext2DSettings);
  } as typeof original;
  (remplace as { wsLogiciel?: boolean }).wsLogiciel = true;
  HTMLCanvasElement.prototype.getContext = remplace;
}

export {};
