import { FACILITY } from '../data/world.js';
import { PLACEABLE } from '../data/hardware.js';

// Ansaugseite: Modellfront +Z. Die Welt dreht um -rot * π/2, also +Z, -X, -Z, +X.
// Die Abluft und der Pfeil für die Blasrichtung zeigen genau entgegengesetzt.
const FRONT = [[0, 1], [-1, 0], [0, -1], [1, 0]];
export const hourOffset = (hour) => 2.5 * Math.cos((hour - 15) * Math.PI / 12);
const clamp = (x, hi) => Math.max(0, Math.min(hi, x));
function index(f, x, z) {
  return clamp(Math.floor((x - f.ox) / f.cell), f.nx - 1) + f.nx * clamp(Math.floor((z - f.oz) / f.cell), f.nz - 1);
}
function face(f, o, sign) {
  const [dx, dz] = FRONT[(o.rot || 0) & 3], depth = PLACEABLE[o.type]?.size[1] ?? f.cell;
  const step = sign * (depth / 2 + f.cell / 2 - 1e-6);
  const end = index(f, o.x + dx * step, o.z + dz * step);
  if (!f.walls) return end;
  // Steht der Vorhang direkt am Gehäuse, bleiben Einlass und Auslass davor.
  let i = index(f, o.x, o.z);
  const stride = sign * (dx + dz * f.nx);
  while ((end - i) * stride > 0) {
    const next = i + stride;
    if (f.walls[Math.min(i, next)] & (dx ? 1 : 2)) break;
    i = next;
  }
  return i;
}
function curtainEdges(f, o) {
  const alongZ = (o.rot || 0) & 1, { cell, nx, nz } = f;
  const edge = Math.round((alongZ ? o.x : o.z) / cell);
  if (edge <= 0 || edge >= (alongZ ? nx : nz)) return;
  const count = Math.max(1, Math.round(PLACEABLE.vorhang.size[0] / cell));
  const start = Math.round((alongZ ? o.z : o.x) / cell - count / 2);
  const walls = f.walls ||= new Uint8Array(nx * nz);
  for (let j = Math.max(0, start); j < Math.min(start + count, alongZ ? nz : nx); j++) {
    if (alongZ) walls[j * nx + edge - 1] |= 1;
    else walls[(edge - 1) * nx + j] |= 2;
  }
}
// Beim Aufstellen auch die Einlässe der Nachbarn frei halten.
export function placementScore(f, o, intakes) {
  const front = face(f, o, 1), back = face(f, o, -1);
  return f.dT[front] + intakes[back];
}
export function intakeMap(f, objects) {
  const risk = new Float32Array(f.dT.length);
  for (const o of objects) {
    if (!['rig', 'device', 'holder'].includes(PLACEABLE[o.type]?.kind)) continue;
    const i = face(f, o, 1), x = i % f.nx;
    risk[i] += 8;
    if (x > 0) risk[i - 1] += 2;
    if (x + 1 < f.nx) risk[i + 1] += 2;
    if (i >= f.nx) risk[i - f.nx] += 2;
    if (i + f.nx < risk.length) risk[i + f.nx] += 2;
  }
  return risk;
}
export const inletCell = (f, o) => face(f, o, 1);
export const heatThrottle = (t) => Math.max(0.35, 1 - 0.05 * Math.max(0, t - 38));

// Maße in Metern, heat in Watt, baseCool und cool in den Kühlwerten des Katalogs.
export function solveField({ w, d, cell, baseCool, objects }) {
  const nx = Math.ceil(w / cell), nz = Math.ceil(d / cell), n = nx * nz;
  const t = new Float32Array(n), f = { cell, nx, nz, ox: 0, oz: 0, dT: t };
  const q = new Float64Array(n), g = new Float64Array(n), solid = new Uint8Array(n);
  const east = new Float64Array(n), south = new Float64Array(n);
  const jets = Array(n);
  let heat = 0, cool = baseCool;
  for (const o of objects) {
    if (o.type === 'vorhang') { curtainEdges(f, o); continue; }
    heat += o.heat || 0; cool += (o.cool || 0) * (o.type === 'fan' ? 0.3 : 1);
    const size = PLACEABLE[o.type]?.size || [cell, cell], sw = size[(o.rot || 0) & 1], sd = size[1 - ((o.rot || 0) & 1)];
    for (let z = Math.max(0, Math.ceil((o.z - sd / 2) / cell - 0.5)); z < nz && (z + 0.5) * cell < o.z + sd / 2; z++)
      for (let x = Math.max(0, Math.ceil((o.x - sw / 2) / cell - 0.5)); x < nx && (x + 0.5) * cell < o.x + sw / 2; x++) solid[z * nx + x] = 1;
  }
  if (!heat) return f;
  const mean = 12 * heat / Math.max(1, cool), wall = n - Math.max(0, nx - 2) * Math.max(0, nz - 2);
  // Luft über den Gehäusen mischt mit, der direkte Strahl endet am Hindernis.
  const mix = Math.max(18, baseCool / (8 * Math.sqrt(n)), heat / (2 * n));
  for (let i = 0; i < n; i++) {
    const x = i % nx, z = Math.floor(i / nx);
    g[i] = baseCool / 24 * (1 / n + ((x === 0 || x === nx - 1 || z === 0 || z === nz - 1) ? 1 / wall : 0));
    if (x + 1 < nx && !(f.walls?.[i] & 1)) east[i] = mix * (solid[i] || solid[i + 1] ? 0.45 : 1);
    if (z + 1 < nz && !(f.walls?.[i] & 2)) south[i] = mix * (solid[i] || solid[i + nx] ? 0.45 : 1);
  }
  function ray(i, dx, dz, steps, flow, sink) {
    const cells = [i];
    for (let j = 0; j < steps; j++) {
      const x = i % nx + dx, z = Math.floor(i / nx) + dz, k = z * nx + x;
      if (x < 0 || x >= nx || z < 0 || z >= nz || solid[k]) break;
      const edges = dx ? east : south, edge = Math.min(i, k);
      if (!edges[edge]) break;
      edges[edge] += flow / (1 + j);
      i = k; cells.push(i);
    }
    if (sink) for (const k of cells) g[k] += sink / cells.length;
  }
  for (const o of objects) {
    const [dx, dz] = FRONT[(o.rot || 0) & 3], center = index(f, o.x, o.z);
    if (o.cool) {
      const k = o.cool / 12;
      if (o.type === 'fan') { g[center] += k * 0.3; ray(center, dx, dz, Math.ceil(3 / cell), k * 0.7, 0); }
      else if (o.type === 'winvent' || o.type === 'indfan') g[center] += k;
      else ray(center, dx, dz, 2, k, k);
      q[center] += o.heat || 0;
    } else if (o.heat) {
      const out = face(f, o, -1); q[out] += o.heat;
      ray(out, -dx, -dz, 2, o.heat / 12, 0);
      // Der Gerätelüfter transportiert auch die angesaugte Wärme nach hinten.
      const inlet = inletCell(f, o), flow = o.heat / 12;
      if (inlet !== out) { g[inlet] += flow; (jets[out] ||= []).push([inlet, flow]); }
    }
  }
  // Raumanteil aus der Gesamtbilanz, lokale Differenzen per Gauss-Seidel.
  // Feste Zahl von Durchläufen hält auch ein dichtes RZ im Zeitbudget.
  t.fill(mean);
  for (let pass = 0; pass < 24; pass++) {
    for (let i = 0; i < n; i++) {
      const l = i % nx ? east[i - 1] : 0, r = east[i], u = i >= nx ? south[i - nx] : 0, b = south[i];
      let source = q[i];
      if (jets[i]) for (const [inlet, flow] of jets[i]) source += flow * t[inlet];
      t[i] = (source + (l ? l * t[i - 1] : 0) + (r ? r * t[i + 1] : 0) + (u ? u * t[i - nx] : 0) + (b ? b * t[i + nx] : 0)) / (g[i] + l + r + u + b);
    }
  }
  // Fünf Teile durchmischte Raumluft, ein Teil lokaler Luftstrom.
  // So bleiben auch Einlässe am Rand an die Wärmebilanz des Raums gekoppelt.
  const scale = mean * n / t.reduce((a, v) => a + v, 0);
  for (let i = 0; i < n; i++) t[i] = mean + (t[i] * scale - mean) / 6;
  return f;
}

export const THERMIK_METHODS = {
  fieldFor(id, per, baseCool, mul) {
    const fd = FACILITY[id], objs = this.s.fac[id].objects;
    let key = baseCool + '/' + mul;
    for (const o of objs) {
      const a = per.get(o.uid);
      key += '|' + [o.type, o.x, o.z, o.rot, a.heat, a.cool].join(',');
    }
    const cache = this.cache.thermal ||= {};
    if (cache[id]?.key === key) return cache[id].field;
    const cell = fd.tier < 3 ? 0.5 : fd.tier < 5 ? 1 : 2;
    const objects = objs.map((o) => ({ type: o.type, x: o.x, z: o.z, rot: o.rot, heat: per.get(o.uid).heat, cool: per.get(o.uid).cool * mul }));
    const field = solveField({ w: fd.w, d: fd.d, cell, baseCool, objects });
    cache[id] = { key, field }; return field;
  },
  thermalField(id) { return this.summary?.[id]?.field ?? this.facSummary(id).field; },
  // Aktuelle Gerätetemperatur. In per steht das Tagesmittel für die Abrechnung.
  devTemp(uid, hour = this.s.opsHours) {
    const a = this.summary?.[this.facOf(uid)]?.per.get(uid);
    return a ? a.tDev + hourOffset(hour) : undefined;
  },
};
