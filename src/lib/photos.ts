/**
 * Prépare une photo pour la synchronisation : redimensionnée (1280 px max) et recompressée en JPEG,
 * pour tenir largement sous la limite de 1 Mo d'un document Firestore (≈ 150-300 Ko en pratique).
 */
const LIMITE = 900_000; // caractères de data URL

export async function compresserPhoto(fichier: File): Promise<string> {
  const img = await charger(fichier);
  let cote = 1280;
  let qualite = 0.8;
  for (let essai = 0; essai < 6; essai++) {
    const r = Math.min(1, cote / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * r);
    c.height = Math.round(img.height * r);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', qualite);
    if (url.length <= LIMITE) return url;
    cote = Math.round(cote * 0.8);
    qualite = Math.max(0.5, qualite - 0.1);
  }
  throw new Error('Photo trop lourde');
}

function charger(fichier: File): Promise<HTMLImageElement | ImageBitmap> {
  // createImageBitmap respecte l'orientation EXIF des photos de téléphone.
  if ('createImageBitmap' in window)
    return createImageBitmap(fichier, { imageOrientation: 'from-image' } as ImageBitmapOptions).catch(() => chargerImg(fichier));
  return chargerImg(fichier);
}

function chargerImg(fichier: File): Promise<HTMLImageElement> {
  return new Promise((ok, ko) => {
    const url = URL.createObjectURL(fichier);
    const img = new Image();
    img.onload = () => (URL.revokeObjectURL(url), ok(img));
    img.onerror = () => (URL.revokeObjectURL(url), ko(new Error('Image illisible')));
    img.src = url;
  });
}

export const idPhoto = (date: string) => `${date}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
