import { platform } from '../platform.js';

// Eigene Einstellungsdatei über dieselbe Plattform-Brücke wie „settings“.
const DATEI = 'settings_ui';
export const skalaStufen = Object.freeze(Array.from({ length: 13 }, (_, i) => 80 + i * 10));
let stufe = null, faktor = 1;

export function skalaFaktor(hoehe, fest = null) {
  if (skalaStufen.includes(fest)) return fest / 100;
  return Math.min(20, Math.max(10, Math.round(hoehe / 768 * 10))) / 10;
}

export function uiSkala() { return faktor; }
export function eingestellteSkala() { return stufe; }

export function aktualisiereSkala() {
  faktor = skalaFaktor(window.innerHeight, stufe);
  const root = document.documentElement;
  root.style.setProperty('--ui-skala', faktor);
  root.toggleAttribute('data-ui-skaliert', faktor !== 1);
}

export function ladeSkala() {
  try { stufe = JSON.parse(platform.read(DATEI)); } catch { stufe = null; }
  if (!skalaStufen.includes(stufe)) stufe = null;
  aktualisiereSkala();
}

export function setzeSkala(wert) {
  stufe = skalaStufen.includes(wert) ? wert : null;
  aktualisiereSkala();
  platform.write(DATEI, JSON.stringify(stufe));
}
