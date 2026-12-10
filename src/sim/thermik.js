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
  const step = sign * (depth / 2 + f.cell / 2);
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
export const HEAT_LIMIT = 38, HEAT_RESTART = HEAT_LIMIT - 3;
export const heatThrottle = (t) => Math.max(0.35, 1 - 0.05 * Math.max(0, t - HEAT_LIMIT));
export const chipTemp = (inlet, dust, hp) => inlet + 6 * dust ** 2 + (hp < 40 ? 3 : 0);

const ROOM_MINUTES = [8, 10, 15, 20, 25, 30], DEVICE_MINUTES = 2;
// Nach zwölf Zeitkonstanten bleiben sechs Millionstel des Sprungs.
const SETTLED = Math.exp(-12) * (1 + 1e-9);

// Das Wärmebild liest nur viermal pro Sekunde. Erst beim Abruf das Raster mischen.
function mixedField(target, start, rest) {
  let cells;
  return { ...target, get dT() {
    return cells ??= Float64Array.from(target.dT, (t, i) => t + (start[i] - t) * rest);
  } };
}

export function stepThermal(sm, id, hours, steady) {
  if (!sm.fieldRest) return;
  const tau = ROOM_MINUTES[FACILITY[id].tier], minutes = hours * 60;
  let room = steady ? 0 : Math.exp(-minutes / tau);
  sm.fieldRest *= room;
  if (sm.fieldRest <= SETTLED) { room = sm.fieldRest = 0; sm.fieldStart = sm.fieldTarget.dT; }
  const device = room ? Math.exp(-minutes / DEVICE_MINUTES) : 0;
  // Exakte Lösung für einen Einlass, dessen Umgebung selbst exponentiell folgt.
  const carry = tau / (tau - DEVICE_MINUTES) * (room - device);
  sm.temp = sm.tempTarget + (sm.temp - sm.tempTarget) * room;
  sm.ambient = sm.ambientTarget + (sm.ambient - sm.ambientTarget) * room;
  if (sm.field !== sm.fieldTarget) {
    sm.field = room ? mixedField(sm.fieldTarget, sm.fieldStart, sm.fieldRest) : sm.fieldTarget;
  }
  sm.tMax = sm.ambient;
  for (const a of sm.per.values()) {
    const gap = a.air - a.tInTarget;
    a.tIn = a.tInTarget + (a.tIn - a.tInTarget) * device + gap * carry;
    a.tDev = a.tDevTarget + (a.tDev - a.tDevTarget) * device + gap * carry;
    a.air = a.tInTarget + gap * room;
    if (!sm.tripped && a.watt > 0 && a.units.length) sm.tMax = Math.max(sm.tMax, a.tIn);
  }
  // Während des Schritts wächst der Staub. Sein Wärmeziel steigt annähernd linear.
  if (room) return {
    room: 1 + Math.expm1(-minutes / tau) * tau / minutes,
    device: 1 + Math.expm1(-minutes / DEVICE_MINUTES) * DEVICE_MINUTES / minutes,
  };
}

// Nur Ertragsgrößen ändern sich beim Drosseln. Die Watt im Feld bleiben gleich.
export function throttleDevice(sm, a, thr) {
  const ratio = thr / a.thr;
  for (const u of a.units) {
    const h = u.h, rev = u.rev;
    u.h *= ratio; u.rev *= ratio;
    if (u.rent) u.thr *= ratio;
    if (u.algo) sm.hashByAlgo[u.algo] += u.h - h;
    sm.rev += u.rev - rev;
  }
  a.thr = thr;
}

// Maße in Metern, heat in Watt, baseCool und cool in den Kühlwerten des Katalogs.
export function solveField({ w, d, h = 3, cell, baseCool, objects }) {
  const nx = Math.ceil(w / cell), nz = Math.ceil(d / cell), n = nx * nz;
  const t = new Float32Array(n), f = { cell, nx, nz, ox: 0, oz: 0, dT: t };
  const q = new Float64Array(n), g = new Float64Array(n), solid = new Uint8Array(n);
  const east = new Float64Array(n), south = new Float64Array(n);
  const jets = Array(n);
  let heat = 0, cool = baseCool, ceilingHeat = 0;
  for (const o of objects) {
    if (o.type === 'vorhang') { curtainEdges(f, o); continue; }
    heat += o.heat || 0; cool += (o.cool || 0) * (o.type === 'fan' ? 0.3 : 1);
    const size = PLACEABLE[o.type]?.size || [cell, cell], sw = size[(o.rot || 0) & 1], sd = size[1 - ((o.rot || 0) & 1)];
    // Gehäusekanten und Luftzellen auf dieselbe Rasterkante runden, auch bei einer halben Zelle Versatz.
    const x0 = Math.max(0, Math.round((o.x - sw / 2) / cell)), x1 = Math.min(nx, Math.round((o.x + sw / 2) / cell));
    const z0 = Math.max(0, Math.round((o.z - sd / 2) / cell)), z1 = Math.min(nz, Math.round((o.z + sd / 2) / cell));
    for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) solid[z * nx + x] = 1;
  }
  if (!heat) return f;
  const mean = 12 * heat / Math.max(1, cool), wall = n - Math.max(0, nx - 2) * Math.max(0, nz - 2);
  // Luft über den Gehäusen mischt mit, der direkte Strahl endet am Hindernis.
  // In hohen Hallen steigt die Abluft über den Racks auf. Am Boden mischt sie sich langsamer.
  const hall = h >= 5;
  const mix = Math.max(18, baseCool / (8 * Math.sqrt(n)), heat / (2 * n)) / (hall ? 12 : 1);
  const bypass = hall ? 0.15 : 0.45;
  for (let i = 0; i < n; i++) {
    const x = i % nx, z = Math.floor(i / nx);
    g[i] = baseCool / 24 * (1 / n + ((x === 0 || x === nx - 1 || z === 0 || z === nz - 1) ? 1 / wall : 0));
    if (x + 1 < nx && !(f.walls?.[i] & 1)) east[i] = mix * (solid[i] || solid[i + 1] ? bypass : 1);
    if (z + 1 < nz && !(f.walls?.[i] & 2)) south[i] = mix * (solid[i] || solid[i + nx] ? bypass : 1);
  }
  function ray(i, dx, dz, steps, flow, sink = 0, directed = false) {
    const cells = sink ? [i] : null;
    for (let j = 0; j < steps; j++) {
      const x = i % nx + dx, z = Math.floor(i / nx) + dz, k = z * nx + x;
      if (x < 0 || x >= nx || z < 0 || z >= nz || solid[k]) break;
      const edges = dx ? east : south, edge = Math.min(i, k);
      if (!edges[edge]) break;
      const carry = flow / (1 + j);
      if (directed) { g[i] += carry; (jets[k] ||= []).push([i, carry]); }
      else edges[edge] += carry;
      i = k; cells?.push(i);
    }
    if (sink) for (const k of cells) g[k] += sink / cells.length;
    return i;
  }
  // Die Abluft erfasst Luft auf offenen Wegen bis 3 m um den Lüfter.
  function extract(center, conductance) {
    const cells = [center], weights = [1], seen = new Uint8Array(n);
    seen[center] = 1;
    let first = 0, end = 1, total = 1;
    for (let step = 1; step * cell <= 3 && first < end; step++) {
      const weight = 1 - step * cell / (3 + cell);
      for (; first < end; first++) {
        const i = cells[first];
        if (solid[i] && i !== center) continue;
        for (const [dx, dz] of FRONT) {
          const next = i + dx + dz * nx;
          if (next < 0 || next >= n || seen[next]) continue;
          if (!(dx ? east : south)[Math.min(i, next)]) continue;
          seen[next] = 1; cells.push(next); weights.push(weight); total += weight;
        }
      }
      end = cells.length;
    }
    for (let j = 0; j < cells.length; j++) g[cells[j]] += conductance * weights[j] / total;
  }
  // Entlang der beiden Rackseiten kann Abluft durch offene Lücken zurück zum Einlass strömen.
  function rackGaps(o, out, inlet, dx, dz, flow) {
    const across = dz ? o.x : o.z, column = Math.floor(across / cell);
    const width = PLACEABLE[o.type].size[0], length = Math.abs((inlet - out) / (dx + dz * nx));
    for (const sign of [-1, 1]) {
      const boundary = Math.round((across + sign * width / 2) / cell);
      const side = sign < 0 ? column - boundary + 1 : boundary - column;
      const sx = dz ? sign : 0, sz = dx ? sign : 0;
      ray(inlet, sx, sz, side, flow);
      const edge = ray(out, sx, sz, side, flow);
      if (edge === out + side * (sx + sz * nx)) ray(edge, dx, dz, length, flow);
    }
  }
  for (const o of objects) {
    const [dx, dz] = FRONT[(o.rot || 0) & 3], center = index(f, o.x, o.z);
    if (o.cool || PLACEABLE[o.type]?.kind === 'cooling') {
      const k = (o.cool || 0) / 12;
      if (o.type === 'fan') { g[center] += k * 0.3; ray(center, dx, dz, Math.ceil(3 / cell), k * 0.7, 0); }
      else if (o.type === 'winvent' || o.type === 'indfan') {
        if (hall && k) extract(center, k); else g[center] += k;
      } else ray(center, dx, dz, 2, k, k);
      q[center] += o.heat || 0;
    } else if (o.heat) {
      const out = face(f, o, -1); q[out] += o.heat;
      // Der Gerätelüfter transportiert auch die angesaugte Wärme nach hinten.
      const inlet = inletCell(f, o), flow = o.heat / 12;
      if (hall) {
        const steps = Math.ceil(1.5 / cell), end = ray(out, -dx, -dz, steps, flow, 0, true);
        if (end === out - steps * (dx + dz * nx)) {
          // Freier Ausblasweg: Drei Viertel der Wärme verteilen sich über den Geräten.
          const mixed = o.heat * 0.75;
          q[out] -= mixed; ceilingHeat += mixed;
        }
        g[end] += flow; // Am Strahlende steigt die warme Luft zur Decke.
        if (PLACEABLE[o.type]?.kind === 'holder') rackGaps(o, out, inlet, dx, dz, flow);
      } else ray(out, -dx, -dz, 2, flow);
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
  // Übersteigt der Raumanstieg die 12 K eines Lüfterdurchgangs, wird auch die Zuluft warm.
  const local = hall ? (1 - ceilingHeat / heat) * Math.min(1, 12 / mean) : 1 / 6;
  const scale = mean * n / t.reduce((a, v) => a + v, 0);
  for (let i = 0; i < n; i++) t[i] = mean + (t[i] * scale - mean) * local;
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
    const cell = fd.tier < 5 ? 0.5 : 2;
    const objects = objs.map((o) => ({ type: o.type, x: o.x, z: o.z, rot: o.rot, heat: per.get(o.uid).heat, cool: per.get(o.uid).cool * mul }));
    const field = solveField({ w: fd.w, d: fd.d, h: fd.h, cell, baseCool, objects });
    cache[id] = { key, field }; return field;
  },
  thermalField(id) { return this.summary?.[id]?.field ?? this.facSummary(id).field; },
  // Schutztemperatur zur Spielstunde. Die per-Werte beziehen sich auf das Tagesmittel der Umgebung.
  devTemp(uid, hour = this.s.opsHours) {
    const a = this.summary?.[this.facOf(uid)]?.per.get(uid);
    return a ? a.tDev + hourOffset(hour) : undefined;
  },
};
