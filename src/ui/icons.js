// Linien auf dem 24er-Raster, auch für den Canvas-Monitor.
const path = d => `<path d="${d}"/>`;
const circle = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`;
const rect = (x, y, width, height) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="2"/>`;

export const ICONS = {
  // Programme
  shop: path('M3 4h3l2.5 11h10l2.5-8H7') + circle(10, 19, 1.5) + circle(18, 19, 1.5),
  boerse: path('M3 3v17h18M6 15l4.5-6 4 3L21 5'),
  handy: rect(6, 3, 12, 18) + path('M10 5h4M11 18.5h2'),
  nachrichten: path('M5 4h14q2 0 2 2v9q0 2-2 2h-8l-6 4v-4q-2 0-2-2V6q0-2 2-2z'),
  konto: rect(3, 5.5, 18, 13) + circle(12, 12, 3) + path('M6 9v1M18 14v1'),
  bude: path('M3 11.5L12 3l9 8.5M5 10v10h14V10M10 20v-6h4v6'),
  baum: path('M12 3l1.5 3 3.5.5-2.5 2.5.5 3.5-3-1.5L9 12l.5-3.5L7 6l3.5-.5zM12 11v9M4 20v-4l8-2 8 2v4'),
  logbuch: path('M12 6Q8 3 3 4v14q5-1 9 2 4-3 9-2V4q-5-1-9 2zM12 6v14'),
  karte: path('M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15'),
  menue: path('M3 5.5h18M3 12h18M3 18.5h18'),

  // HUD
  geld: circle(12, 12, 9) + path('M15.5 8.5q-1-1.5-3.5-1.5-3 0-3 2.5t3 2.5q3 0 3 2.5T12 17q-2.5 0-4-1.5M12 5.5V7m0 10v1.5'),
  btc: circle(12, 12, 9) + path('M8 7.5h5q5 0 2 4-1 .5-2 .5H10h3.5q5 0 2 4-1 .5-2 .5H8M10 7.5v9M10.5 5.5v2m3-2v2m-3 9v2m3-2v2'),
  hash: path('M9 3L6 21M17 3l-3 18M4 9h17M3 15h17'),
  strom: path('M14.5 3L4 14h7l-1.5 7L20 10h-7z'),
  platz: rect(3, 3, 7, 7) + rect(14, 3, 7, 7) + rect(3, 14, 7, 7) + rect(14, 14, 7, 7),
  temp: path('M9 13v-7a3 3 0 0 1 6 0v7a4.5 4.5 0 1 1-6 0zM12 9v8M17.5 6H20'),
  staub: circle(6, 7, 1.5) + circle(13, 11, 1.5) + circle(19, 5, 1) + path('M3 15q8 8 18 0'),
  zustand: circle(12, 12, 9) + path('M7.5 16.5l4-5a3.5 3.5 0 0 1 4-4.5l-2 2 1.5 1.5 2-2a3.5 3.5 0 0 1-4.5 4.5l-4 4z'),
  sonne: circle(12, 12, 4) + path('M12 3v2M12 19v2M3 12h2m14 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19'),
  mond: path('M10 3.5C5.5 4.5 3 8 3 12.5c0 5 4 8.5 9 8.5 4 0 7-2 8.5-5.5C12 18 5.5 11 10 3.5z'),
  hitze: path('M5 13.5v-8a2.5 2.5 0 0 1 5 0v8a4 4 0 1 1-5 0zM7.5 11v6M14 9q2-3 4 0 2 2 3-1M14 14q2-3 4 0 2 2 3-1'),
  pause: rect(5, 4, 4, 16) + rect(15, 4, 4, 16),
  play: path('M6 3.5L20 12 6 20.5z'),
  schnell: path('M3 5l9 7-9 7zM12 5l9 7-9 7z'),
  ziel: path('M5 21V5q4-3 8 0 4 3 7 0v8q-3 3-7 0-4-3-8 0'),
  pin: path('M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0z') + circle(12, 10, 2.5),

  // Aktionen
  ok: path('M4 12.5l5 5L20 6.5'),
  x: path('M5.5 5.5l13 13M18.5 5.5l-13 13'),
  zurueck: path('M20.5 12h-17m7-7-7 7 7 7'),
  weiter: path('M3.5 12h17m-7-7 7 7-7 7'),
  plus: path('M3.5 12h17M12 3.5v17'),
  minus: path('M3.5 12h17'),
  kauf: path('M12 3v10.5m-4-4 4 4 4-4M3 12l2 8h14l2-8'),
  verkauf: path('M13 8H5q-2 0-2 2v8q0 2 2 2h12q2 0 2-2v-5M15 11l6-7m-5 0h5v5') + circle(10, 14, 2.5),
  bauen: path('M14 4a6 6 0 0 0-7 7.5L3.5 16a2.5 2.5 0 0 0 3.5 3.5l5-5a6 6 0 0 0 7.5-7l-4 4-3.5-3.5z'),
  suche: circle(10, 10, 6.5) + path('M15 15l6 6'),
  anrufen: path('M4.5 3.5l3-.5 3 5-2.5 2.5q1 3.5 5 5L15.5 13l5 3-.5 3q-.5 2-3 2C10 20 4 14 3 7q-.5-2.5 1.5-3.5z'),
  senden: path('M3 10.5L21 3l-5 18-4.5-6.5L8 18v-5zM8 13l13-10'),
  uhr: circle(12, 12, 9) + path('M12 6v6l4 2.5'),
  punkt: path('M12 3l3 5.5 6 1-4.5 4.5 1 6.5-5.5-3-5.5 3 1-6.5L3 9.5l6-1z'),
  geschenk: rect(3, 8, 18, 5) + path('M5 13v7.5h14V13M12 8v12M12 8Q5 8 6 4.5 8 1 12 8q4-7 6-3.5Q19 8 12 8'),
  zeigwo: circle(12, 12, 6.5) + circle(12, 12, 1.5) + path('M12 3v3m0 12v3M3 12h3m12 0h3'),
  schloss: rect(4.5, 10, 15, 11) + path('M8 10V7a4 4 0 0 1 8 0v3M12 14v3'),
  tausch: path('M3 7h17l-4-4m4 4-4 4M21 17H4l4 4m-4-4 4-4'),

  // Meldungen
  info: circle(12, 12, 9) + path('M12 7v.5M10 11h2v6m-2 0h4'),
  warnung: path('M11 4q1-2 2 0l7.5 14q1 2-1 2h-15q-2 0-1-2zM12 8v5m0 3v.5'),
  fehler: circle(12, 12, 9) + path('M8.5 8.5l7 7m0-7-7 7'),
  tipp: path('M8.5 16.5c0-2-3-3.5-3-7a6.5 6.5 0 1 1 13 0c0 3.5-3 5-3 7zM9 20h6M11 17v-5l-2-2m4 7v-5l2-2'),

  // Shop
  rigs: rect(3, 4, 18, 15) + path('M3 14h18M6 19v2m12-2v2M7 8v3m5-3v3m5-3v3'),
  teile: rect(6, 6, 12, 12) + path('M9 3v3m6-3v3m-6 12v3m6-3v3M3 9h3m-3 6h3m12-6h3m-3 6h3'),
  miner: path('M4 20L14.5 7.5M7 4q10-2 14 10-6-6-14-10z'),
  kuehlung: circle(12, 12, 2.5) + path('M10 10Q7 7 10 3.5q6-1 6 3l-3 3M14.5 11q5-1 6 3-1 5-5 4l-2-4M11 14.5q-2 5-6 3-3-4-.5-6l5 .5'),
  deko: path('M6 13h12l-2 8H8zM12 13V9Q5 9 4.5 3.5 11 3 12 9q1-6 7.5-5.5Q19 10 12 10'),
  gebraucht: path('M3.5 10a8.5 8.5 0 0 1 14-4l2.5 2m0-5v5h-5M20.5 14a8.5 8.5 0 0 1-14 4L4 16m0 5v-5h5'),
  paket: rect(3, 4, 18, 16) + path('M9 4v7l3-1.5 3 1.5V4M6.5 16.5h4'),
  lager: path('M3.5 3v18m17-18v18M4 11h16M4 19h16M6 11V5h5v6m2 8v-5h5v5'),

  // Teile
  mainboard: rect(4, 3, 16, 18) + rect(7, 6, 6, 6) + path('M16.5 6v7M7 16h6m-6 2.5h9'),
  cpu: rect(5.5, 5.5, 13, 13) + rect(9, 9, 6, 6) + path('M9 3v2.5M15 3v2.5M9 18.5V21m6-2.5V21M3 9h2.5M3 15h2.5m13-6H21m-2.5 6H21'),
  gpu: rect(4, 6, 17, 11) + circle(14, 11.5, 3) + path('M3 3.5H4V20m3-3v2.5h6V17M7 9v5'),
  netzteil: rect(3, 4, 18, 16) + circle(9, 12, 3.5) + path('M16 8v3m0 4h2'),
  gehaeuse: rect(6, 3, 12, 18) + path('M9 6h6M9 9h6') + circle(12, 16.5, 1.5),
  luefter: rect(3, 3, 18, 18) + circle(12, 12, 2) + path('M11 10Q8 7 12 5q3 1 1 5m1 2q4-1 4 3-2 3-5-1m-2 0q-1 4-5 2-2-3 4-4'),

  // Betrieb
  sicherung: rect(5, 3, 14, 18) + path('M8.5 7.5h7l-2 8h-7zM9 18h5'),
  kasten: rect(3, 3, 18, 18) + path('M6 7h12M7 11v5m5-5v5m5-5v5'),
  waermebild: path('M5 21c-6-7 6-10 0-18m7 18c-6-7 6-10 0-18m7 18c-6-7 6-10 0-18'),
  kreis: path('M5 19h3v-8h8V5h3') + circle(19.5, 5, 1.5) + circle(4.5, 19, 1.5),

  // Absender
  amt: path('M3 8l9-5 9 5zM6 11v6m6-6v6m6-6v6M3 20h18'),
  bank: path('M3 8l9-5 9 5zM5 10v8m14-8v8M3 21h18') + circle(12, 14, 3),
  stadtwerke: path('M3 10l9-7 9 7M5 9v12h14V9M13 8l-4 6h5l-3 4'),
  schule: path('M3 21V10h5l4-5 4 5h5v11zM12 5V3h4M10 21v-6h4v6M5.5 13v2m13-2v2') + circle(12, 10.5, 1),
  brief: rect(3, 5, 18, 14) + path('M3.5 6l8.5 7 8.5-7'),

  // System
  speichern: path('M3.5 3.5h13l4 4v13h-17zM7 3.5v6h9v-6M7 20v-6h10v6'),
  laden: path('M3 18V5q0-2 2-2h4l3 3h7q2 0 2 2v1M3 19l3-9h15l-3 10H4z'),
  einstellungen: path('M10 3h4l.5 2.5 2 1 2.5-1 2 3.5-2 2v2l2 2-2 3.5-2.5-1-2 1L14 21h-4l-.5-2.5-2-1-2.5 1-2-3.5 2-2v-2l-2-2 2-3.5 2.5 1 2-1z') + circle(12, 12, 3),
  hilfe: circle(12, 12, 9) + path('M9 8.5q.5-2 3-2 3 0 3 2.5 0 1.5-2 3-1 .5-1 2M12 17v.5'),
  ton: path('M3 9h4l5-5v16l-5-5H3zM15 8q4 4 0 8m3-11q6 7 0 14'),
  grafik: rect(3, 3.5, 18, 13) + path('M12 16.5V20m-5 .5h10'),
  maus: rect(5.5, 3, 13, 18) + path('M12 3v7M6 10h12'),
  tasten: rect(3, 5.5, 18, 13) + path('M6 9.5h.5m3.5 0h.5m3.5 0h.5m3.5 0h.5M7 14.5h10'),
  spiel: rect(3, 3, 18, 18) + path('M7 7h.5M16.5 7h.5M12 12h.5M7 17h.5m9 0h.5'),
  sprache: circle(12, 12, 9) + path('M3 12h18M12 3q-9 9 0 18 9-9 0-18z'),
  haus: path('M3 11l9-8 9 8h-3v9h-5v-6h-3v6H6v-9z'),
  neu: path('M12 3q1 7 9 9-8 1-9 9-1-8-9-9 8-2 9-9z'),
  beenden: path('M10 3H4v18h6M9 12h12l-5-5m5 5-5 5'),
  tagesbilanz: path('M3 16h18M6.5 16a5.5 5.5 0 0 1 11 0M12 3v3M4 8l2 2m14-2-2 2M6 20h12'),
};

export function icon(name, size = 20, cls = '') {
  const classes = String(cls).match(/[\w-]+/g) || [];
  const side = Number.isFinite(size) && size > 0 ? size : 20;
  const drawing = Object.hasOwn(ICONS, name) ? ICONS[name] : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" class="${['ic', ...classes].join(' ')}" viewBox="0 0 24 24" width="${side}" height="${side}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${drawing}</svg>`;
}
