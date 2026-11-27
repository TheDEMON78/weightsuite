export type Theme = 'auto' | 'clair' | 'sombre';
const CLE = 'ws.theme';

export function lireTheme(): Theme {
  try {
    return (localStorage.getItem(CLE) as Theme) || 'auto';
  } catch {
    return 'auto';
  }
}

export function appliquerTheme(t: Theme = lireTheme()) {
  const html = document.documentElement;
  if (t === 'auto') html.removeAttribute('data-theme');
  else html.setAttribute('data-theme', t === 'clair' ? 'light' : 'dark');
  try {
    localStorage.setItem(CLE, t);
  } catch {
    /* stockage indisponible */
  }
  window.dispatchEvent(new Event('ws-theme'));
}
