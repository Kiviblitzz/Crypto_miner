import { FACILITY } from '../data/world.js';
import { PLACEABLE } from '../data/hardware.js';
import { T } from '../i18n/index.js';

// Rechenfehler von wenigen Maschinen-Epsilon an glatten Prozentgrenzen ausgleichen.
export function loadRatio(load, cap) {
  const r = load / cap, rounded = Math.round(r * 100) / 100;
  return Math.abs(r - rounded) <= 4 * Number.EPSILON * Math.abs(r) ? rounded : r;
}

export function hoursToTrip(h, r) {
  if (r <= 1.13) return Infinity;
  if (r > 2) return 0;
  return (1 - h) / (r > 1.45 ? 1 : (r - 1) * 1.2);
}
export function breakerHeat(h, r, hours) {
  if (r <= 1) return Math.max(0, h - 0.5 * hours);
  if (r <= 1.13) return Math.min(h, 0.5);
  if (r > 2) return 1;
  const next = h + hours * (r > 1.45 ? 1 : (r - 1) * 1.2);
  return next >= 1 - 1e-10 ? 1 : next;
}
export function zoneOf(x, width, n) {
  return Math.max(0, Math.min(n - 1, Math.floor(x * n / width)));
}
export const STROMKREIS_METHODS = {
  circuitOf(o, id = this.facOf(o.uid)) {
    const fd = FACILITY[id]; if (!fd) return null;
    const n = fd.circuits[this.s.fac[id].power], zone = zoneOf(o.x, fd.w, n);
    return Number.isInteger(o.ck) && o.ck >= 0 && o.ck < n && Math.abs(o.ck - zone) <= 1 ? o.ck : zone;
  },
  circuitList(id) {
    const f = this.s.fac[id], fd = FACILITY[id], n = fd.circuits[f.power];
    const cap = fd.power[f.power].kw * this.fx('cap', id) * 1250 / n;
    const states = f.breakers ||= [];
    return Array.from({ length: n }, (_, i) => {
      const state = states[i] ||= { h: 0, tripped: false, away: 0 };
      return { i, name: String.fromCharCode(65 + i), cap, watt: 0, r: 0, h: state.h, tripped: state.tripped };
    });
  },
  plugInto(uid, i) {
    const o = this.findObj(uid), id = this.facOf(uid); if (!o || !Number.isInteger(i)) return false;
    const fd = FACILITY[id], n = fd.circuits[this.s.fac[id].power], zone = zoneOf(o.x, fd.w, n);
    if (i < 0 || i >= n || Math.abs(zone - i) > 1) return false;
    if (i === zone) delete o.ck; else o.ck = i;
    this.dayUpdate(true); this.emit('objects', id); return true;
  },
  placeInfo(id, type, x, z, rot = 0) {
    const d = PLACEABLE[type], sm = this.summary?.[id] ?? this.facSummary(id);
    const ck = this.circuitOf({ x, z, rot }, id), c = sm.circuits[ck];
    return { ck, r: loadRatio(c.watt + (d?.watt || 0), c.cap) };
  },
  resetBreaker(id, i) {
    const b = this.s.fac[id]?.breakers?.[i]; if (!b?.tripped) return false;
    b.tripped = false; b.h = 0.6; b.away = 0;
    this.finishIncident?.('breaker', id, i);
    this.dayUpdate(true); this.emit('objects', id); return true;
  },
  // Geschaltete Verbraucher schon vor Rentabilität und Thermostat herausnehmen.
  circuitSupply(o, circuit, shed) {
    if (circuit.tripped) return T`Schalter raus`;
    if (shed?.has(o.uid)) return T`Lastwächter pausiert`;
    if (o.hotOff) return T`Kühlt ab`;
    return '';
  },
  shedLoads(per, circuits) {
    const shed = new Set();
    for (const c of circuits) {
      if (c.r <= 1.13) continue;
      let watt = c.watt;
      const loads = [...per.entries()].filter(([, a]) => a.ck === c.i && a.watt > 0)
        .sort(([, a], [, b]) => Number(!!a.cool) - Number(!!b.cool) || b.watt - a.watt);
      for (const [uid, a] of loads) {
        shed.add(uid); watt -= a.watt; if (loadRatio(watt, c.cap) <= 1) break;
      }
    }
    return shed;
  },
};
