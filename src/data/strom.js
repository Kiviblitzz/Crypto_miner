// Fähigkeiten „Strom und Kühlung“ (Runde 6b): Stromtarif (Nr. 11), Elektrik mit Opa (Nr. 14), Sensoren (Nr. 38), Fensterabluft (Nr. 8), Hydro-Kühlkreislauf (Nr. 39).
// Reine Daten, kein DOM. Logik: src/sim/skills_strom.js · Firmenfenster, Shop, Inspektor: src/ui/strom.js · Modelle: src/world/models_strom.js
// Die beiden Bau-Objekte stehen hier und werden in src/data/hardware.js in PLACEABLES eingereiht (dort heißt T schon „Tera“).
import { T } from '../i18n/index.js';

// ---------- Stromtarif wechseln (Nr. 11) ----------
// neu: Neukundentarif (Faktor auf den Haushaltsstrom) für days Tage · alt: danach, bis man wieder wechselt (teurer als die Grundversorgung = 1)
// sites: nur Haushaltsstrom der kleinen Standorte (Halle und RZ kaufen über Rahmenverträge, die Fjordhalle hat einen Festpreis)
// mama: nach so vielen Wechseln bietet Mama an, das jedes Jahr zu übernehmen
export const TARIF = { neu: 0.88, alt: 1.08, days: 365, sites: ['kinder', 'keller', 'werkstatt'], mama: 3 };

// ---------- Elektrik mit Opa (Nr. 14) ----------
// Stromausbau selbst: mul × Preis des Netzbetreibers, dafür steht der Standort days Tage still (heute und morgen).
// steps: welche Ausbaustufen (Index in FACILITY.power) Haushaltsstufen sind – den Trafo-Abgang der Werkstatt macht nur der Netzbetreiber.
export const DIY = { mul: 0.6, days: 2, steps: { kinder: [1], keller: [1, 2], werkstatt: [1] } };

// ---------- Sensoren und Frühwarnung (Nr. 38) ----------
// Ein Ausfall wird vorab gewürfelt (Game.wear) und kommt min…max Tage später – so lange steht das Gerät in „Fällt bald aus“.
export const SENS = { min: 3, max: 7 };

// ---------- Fensterabluft (Nr. 8) ----------
// Fensterplätze: Fenster in der Rückwand (z = 0) von x0 bis x1 (src/world/rooms.js). Die Abluft muss mit der Mitte vor einem Fenster stehen,
// höchstens d Meter von der Wand weg, und mit dem Schlauch zur Wand zeigen (Drehung 0).
export const WIN = { d: 1.0, sites: { kinder: [[1.0, 2.0]], keller: [[1.2, 2.2], [3.6, 4.6]] } };

// ---------- Hydro-Kühlkreislauf (Nr. 39) ----------
// Ein Trockenkühler mit Verteiler versorgt slots frei stehende Hydro-Miner am Standort. Die Wärme geht übers Wasser nach draußen
// (heat: Anteil, der im Raum bleibt), Pumpen und Lüfter brauchen pump × Leistung der Miner – wie im Container.
export const HYDRO = { slots: 12, heat: 0.03, pump: 1.06 };

export const STROM_PLACEABLES = [
  { id: 'winvent', kind: 'cooling', cat: 'cool', skill: 'abluft', name: T`Fensterabluft`, release: '2000-01', price: 35, watt: 30, cool: 900, size: [0.5, 0.5], minTier: 0, maxTier: 1, winOnly: true,
    desc: T`Ventilator mit Schlauch: bläst die warme Luft direkt aus dem Fenster. Geht nur an Fensterplätzen.` },
  { id: 'drycool', kind: 'cooling', cat: 'cool', skill: 'hydro', name: T`Trockenkühler und Verteiler`, release: '2024-06', price: 18000, watt: 0, cool: 0, size: [2.0, 1.0], minTier: 3, hydroSlots: HYDRO.slots,
    desc: T`Kühlwasser für ${HYDRO.slots} Hydro-Miner am Standort. Die stehen dann frei, ohne Rack oder Container.` },
];
