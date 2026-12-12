import { baueKinder } from './raeume/kinder.js';
import { baueKeller } from './raeume/keller.js';
import { baueWerkstatt } from './raeume/werkstatt.js';
import { baueHalle } from './raeume/halle.js';
import { baueRZ } from './raeume/rz.js';
import { baueFjord } from './raeume/fjord.js';

export { buildOutside } from './raeume/aussen.js';
export { buildDustyClutter, nightMats, nightGround } from './raeume/gemeinsam.js';

const standorte = new Map([
  ['bedroom', baueKinder],
  ['basement', baueKeller],
  ['workshop', baueWerkstatt],
  ['warehouse', baueHalle],
  ['datacenter', baueRZ],
  ['fjord', baueFjord],
]);

export function buildRoom(def, opt = {}) { // opt.home: Werkstatt nach dem Umzug (Papas Ecke mit Feldbett und Schreibtisch)
  return standorte.get(def.style)(def, opt);
}
