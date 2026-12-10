// Fähigkeiten „Einkauf“ (Runde 6b): Lager und Logistik (Nr. 19), FPGA-Bausatz löten (Nr. 22), Vorbestellen beim Hersteller (Nr. 24),
// Gebrauchtmarkt (Nr. 25), Serienbau und Vorlagen (Nr. 26). Reine Daten, kein DOM.
// Logik: src/sim/skills_einkauf.js · Shop-Teile: src/ui/einkauf.js · Knoten im Baum: src/data/skills.js
// Echte Kurse, Hashrate und Difficulty bleiben unberührt. Gebrauchtpreise hängen am Neupreis von heute (itemPrice).
import { UPGRADES } from './world.js';
import { T } from '../i18n/index.js';

// ---------- Lager und Logistik (Nr. 19) ----------
// Mit der Fähigkeit darf der Bestand „zum Aufstellen“ über die freien Stellplätze hinaus wachsen: keller = Kartons im Kellerabteil
// (solange der Keller dein Standort ist), dazu Hochregale als Ausbau (UPGRADES[...].store, nur mit der Fähigkeit sichtbar).
export const LAGER = { keller: 4 };
export const HOCHREGAL = {
  werkstatt: { cost: 1200, store: 20, desc: T`Ein Schwerlastregal bis unters Dach. Da passen Kartons für zwanzig Geräte rein – aufgestellt wird, wenn Platz ist.` },
  halle: { cost: 8000, store: 100, desc: T`Hochregale mit Gabelstapler-Gasse. Hundert Geräte warten hier auf ihren Platz.` },
  rz: { cost: 40000, store: 200, desc: T`Ein Lagerraum im Keller des Rechenzentrums mit Regalen bis zur Decke.` },
  fjord: { cost: 120000, store: 400, desc: T`Ein Container am Kai, ausgebaut als Lager. Vierhundert Geräte, trocken und sicher vor dem Fjordwind.` },
};
// Ausbauten gehören zu den Daten der Standorte (world.js); die Hochregale hängen sich hier an, damit alles zum Lager an einer Stelle steht
for (const [fid, H] of Object.entries(HOCHREGAL)) {
  const list = UPGRADES[fid]; if (!list || list.some((u) => u.id === 'hochregal')) continue;
  list.push({ id: 'hochregal', name: T`Hochregal`, cost: H.cost, skill: 'lager', store: H.store, eff: T`+${H.store} Lagerplätze`, desc: H.desc });
}

// ---------- Vorbestellen beim Hersteller (Nr. 24) ----------
// Nur Geräte mit Kontingent (stock in hardware.js), solange der Graumarkt-Aufschlag gilt. Bezahlt wird der Listenpreis von heute (ohne stock.mult).
// days: Lieferung nach so vielen Tagen (gleich verteilt) · late: Chance, dass der Hersteller einmal um lateDays verschiebt · month: höchstens so viele je Kalendermonat
export const PRE = { days: [45, 120], late: 0.1, lateDays: 30, month: 10 };
export const MAKER = { gla1: 'Glacier', s1: 'Swarm' }; // Absender der Nachrichten (erfundene Firmen bleiben in allen Sprachen)

// ---------- Gebrauchtmarkt (Nr. 25) ----------
// Jede Woche neue Angebote: ASIC-Miner und Grafikkarten-Rigs, 1–3 Jahre alt (Modelle höchstens rel Tage alt). Preis = Anteil vom Neupreis je Zustand.
// cond: w = Anteil der Angebote, p = Preis-Spanne · C ist defekt; ohne Löten bzw. Hashboard-Reparatur kostet die Reparatur wreck-mal so viel
// min: Geräte, die neu weniger kosten, verkauft keiner gebraucht
export const USED = {
  from: '2014-03-01', n: [4, 5], age: [365, 1095], rel: 4 * 365, min: 40,
  cond: {
    A: { w: 0.3, p: [0.7, 0.8], hp: [85, 95], dust: [0, 10] },
    B: { w: 0.45, p: [0.6, 0.7], hp: [35, 80], dust: [20, 60] },
    C: { w: 0.25, p: [0.52, 0.56], hp: [0, 0], dust: [40, 80] },
  },
  sellers: ['Mining-Micha', 'Frau Kowalczyk', 'rig_ralf', 'Kellerkind_88', 'Hashbert', 'Svenja K.', 'BTC_Bernd', 'Gerda (Enkel hilft)', 'Dr. Blockzeit', 'Olli aus Lindental'],
  wreck: 3, floor: 1.04, // floor: nie unter dem Wiederverkaufswert (Händler zahlt die Hälfte vom Neupreis) + 4 %
};
// Schwemmen nach Krypto-Wintern und dem Merge (15.09.2022: Ethereum braucht keine Grafikkarten mehr): mehr und billigere Angebote
export const GLUTS = [
  { id: 'w2015', from: '2015-01-15', to: '2015-12-31', gpu: false, n: [7, 8], mul: 0.8, msg: T`Der Kurs ist im Keller, die halbe Szene gibt auf. Auf dem Gebrauchtmarkt stapeln sich die Miner – schau mal rein …` },
  { id: 'w2018', from: '2018-06-01', to: '2019-05-31', gpu: false, n: [7, 8], mul: 0.8, msg: T`Krypto-Winter: Überall werden Miner und Grafikkarten-Rigs verramscht. Der Gebrauchtmarkt ist voll …` },
  { id: 'merge', from: '2022-09-15', to: '2023-06-30', gpu: true, n: [7, 8], mul: 0.75, msg: T`Der Merge ist durch – Ethereum braucht keine Grafikkarten mehr. Jetzt verkaufen alle ihre Rigs …` },
];
export const GLUT_FROM = 'Jonas';

// ---------- Serienbau und Vorlagen (Nr. 26) ----------
export const SERIE = { max: 5, n: [1, 5, 10] };

// ---------- FPGA-Bausatz löten (Nr. 22) ----------
// off: Rabatt auf den Ladenpreis · n: Bausatz-Größen · Löten einmal je Bestellung (Mini-Spiel „bausatz“ in src/ui/minigame.js)
export const FKIT = { off: 0.35, n: [1, 4] };
