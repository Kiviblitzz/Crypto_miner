import { loadRatio } from '../sim/stromkreis.js';
import { T } from '../i18n/index.js';

export const circuitWarning = circuit => T`Kreis ${circuit.name} wäre überlastet. Anderer Platz oder Strom ausbauen.`;

export function shopForecast(g, fac, def, watt) {
  const sm = g.summary?.[fac]; if (!sm) return null;
  const temp = sm.temp + (12 * watt) / Math.max(1, sm.cool);
  let circuit = null;
  if (sm.circuits?.length > 1) {
    const spot = g.freeSpot(fac, def);
    const c = spot && sm.circuits[g.circuitOf(spot, fac)];
    if (c) {
      const after = loadRatio(c.watt + watt, c.cap);
      circuit = { name: c.name, before: Math.round(loadRatio(c.watt, c.cap) * 100), after: Math.round(after * 100), overload: after > 1 };
    }
  }
  return { temp, hot: temp >= 38, circuit };
}
