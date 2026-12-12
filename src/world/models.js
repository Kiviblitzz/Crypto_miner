// Prozedurale 3D-Modelle – "von Hand modelliert": abgerundete Kanten und Fasen, gebogene Lüfterflügel,
// Lamellen-Kühler, Heatpipes, verlegte Kabel, Schrauben, Etiketten. Danach nach Material zusammengeführt
// (wenige Draw-Calls) und mit einer vereinfachten Fern-Stufe (LOD) versehen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { M, mat, libMaterial } from './materials.js';
import { PLACEABLE, PART } from '../data/hardware.js';
import { stromModel } from './models_strom.js'; // Fensterabluft und Trockenkühler (Fähigkeiten Nr. 8 und 39)
import { assetScene, hasAsset, setMaterialResolver } from './assets.js';
import { assetFor, RIG_MOUNTS, RACK_SCALE } from './modelmap.js';
import { compactGeometry } from './gfx/lod.js';

// Detailstufe beim Bauen (lo = Fernansicht: einfache Quader, keine Schrauben)
export const Q = { lo: false, mid: false };
setMaterialResolver(libMaterial);

function fitsFootprint(bounds, [w, d], eps = .00001) {
  const { min, max } = bounds;
  return !bounds.isEmpty() && min.x >= -w / 2 - eps && max.x <= w / 2 + eps
    && min.z >= -d / 2 - eps && max.z <= d / 2 + eps;
}

export function glbModel(kind, type, look) {
  return glbAt(kind, type, look, Q.lo ? 2 : Q.mid ? 1 : 0);
}
function glbAt(kind, type, look, level) {
  const name = assetFor(kind, type, look);
  if (!name || !hasAsset(name)) return null;
  const root = assetScene(name, { lod: level });
  if (!root) return null;
  const size = PLACEABLE[type]?.size ?? (kind === 'device' ? [.5, .5] : null);
  if (size) {
    const bounds = new THREE.Box3().setFromObject(root, true);
    // Beim GLB-Export können Kanten um Bruchteile eines Millimeters verrutschen.
    if (!fitsFootprint(bounds, size, .0005)) return null;
    if (!fitsFootprint(bounds, size)) {
      const { min, max } = bounds;
      root.scale.setScalar(Math.min(size[0] / (2 * Math.max(-min.x, max.x)), size[1] / (2 * Math.max(-min.z, max.z))));
    }
  }
  root.userData.asset = name;
  root.traverse(node => {
    if (!node.isMesh) return;
    if (node.name === 'led_bulb') node.material = M.ledWhite();
    // Auch ein Originalmaterial aus dem Lader hängt an mehreren Klonen.
    for (const material of [].concat(node.material)) material.userData.shared = true;
    node.castShadow = !Q.mid && !Q.lo && !node.material.transparent;
    node.receiveShadow = true;
  });
  return root;
}

const gcache = new Map();
const cached = (k, fn) => { const key = k + (Q.lo ? '|lo' : Q.mid ? '|mid' : ''); let g = gcache.get(key); if (!g) { g = fn(); g.userData.shared = true; gcache.set(key, g); } return g; }; // shared: beim Aufräumen nicht freigeben
const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

// ---------- Zusatz-Materialien ----------
export const X = {
  gold: () => mat('gold', { color: 0xd8a640, roughness: 0.28, metalness: 1 }),
  caseBlack: () => mat('caseBlack', { color: 0x4a3c33, roughness: 0.5, metalness: 0.12 }),
  wire: () => mat('grillWire', { color: 0xc4c8ce, roughness: 0.3, metalness: 0.9 }),
  wireDark: () => mat('grillWireDark', { color: 0x2a2c31, roughness: 0.45, metalness: 0.6 }),
  ram: () => mat('ramSpreader', { color: 0x8d1c26, roughness: 0.35, metalness: 0.7 }),
  chrome: () => mat('chrome', { color: 0xe3e6ea, roughness: 0.14, metalness: 1 }),
  plastic: () => mat('plasticGrey', { color: 0x8a8f96, roughness: 0.55 }),
  profile: () => mat('aluProfile', { color: 0xb7bdc5, roughness: 0.36, metalness: 0.85 }),
  rack: () => mat('rackBlack', { color: 0x1d2025, roughness: 0.5, metalness: 0.55 }),
  groove: () => mat('groove', { color: 0x4a4f57, roughness: 0.5, metalness: 0.7 }),
  cap: () => mat('capacitor', { color: 0x2b2f3a, roughness: 0.35, metalness: 0.6 }),
  brass: () => mat('brass', { color: 0xc9a24a, roughness: 0.3, metalness: 0.95 }),
  wood: () => mat('woodbar', { color: 0x9b6b3a, roughness: 0.8 }),
  orange: () => mat('beamOrange', { color: 0xe8701c, roughness: 0.5, metalness: 0.4 }),
  blueUp: () => mat('shelfBlue', { color: 0x2b5fa8, roughness: 0.5, metalness: 0.5 }),
  leaf: () => mat('leaf2', { color: 0x3f8f3c, roughness: 0.65, side: THREE.DoubleSide }),
  leafDark: () => mat('leaf3', { color: 0x2c6b2f, roughness: 0.7, side: THREE.DoubleSide }),
  soil: () => mat('soil', { color: 0x3b2a1d, roughness: 1 }),
  terracotta: () => mat('pot', { color: 0xb5643c, roughness: 0.8 }),
  acrylic: () => mat('acryl', { color: 0xdfe8f0, roughness: 0.1, transparent: true, opacity: 0.45, depthWrite: false }),
  glassTank: () => mat('glassTank', { color: 0xcfe6ef, roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false }),
  sand: () => mat('sand', { color: 0xd8c08a, roughness: 1 }),
  stone: () => mat('stone', { color: 0x777a7f, roughness: 0.9 }),
};

// ---------- Geometrie-Helfer ----------
function boxGeo(w, h, d, r = -1) {
  return cached(`box|${w}|${h}|${d}|${r}`, () => {
    const mn = Math.min(w, h, d), mx = Math.max(w, h, d);
    const rad = r >= 0 ? Math.min(r, mn / 2 - 1e-4) : Math.min(mn * 0.22, 0.01 + mx * 0.012, 0.04);
    if (Q.lo || rad < 0.0012) return new THREE.BoxGeometry(w, h, d);
    const seg = r >= 0 ? (rad >= 0.03 ? 4 : rad >= 0.012 ? 3 : rad >= 0.006 ? 2 : 1) : mx > 0.25 ? 2 : 1;
    return new RoundedBoxGeometry(w, h, d, seg, rad);
  });
}
const cylGeo = (rt, rb, h, seg) => cached(`cyl|${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, Q.lo ? Math.max(6, seg >> 1) : seg));
const torusGeo = (R, r, seg = 32, rs = 6) => cached(`tor|${R}|${r}|${seg}|${rs}`, () => new THREE.TorusGeometry(R, r, Q.lo ? 3 : rs, Q.lo ? Math.max(8, seg >> 1) : seg));
const sphGeo = (r, ws = 16, hs = 12) => cached(`sph|${r}|${ws}|${hs}`, () => new THREE.SphereGeometry(r, Q.lo ? Math.max(6, ws >> 1) : ws, Q.lo ? Math.max(4, hs >> 1) : hs));
const planeGeo = (w, h) => cached(`pl|${w}|${h}`, () => new THREE.PlaneGeometry(w, h));

// Quader (Unterkante auf y) mit automatisch abgerundeten Kanten; r>=0 = eigener Radius ("weich")
export function box(parent, w, h, d, material, x = 0, y = 0, z = 0, ry = 0, r = -1) {
  const m = new THREE.Mesh(boxGeo(w, h, d, r), material); m.position.set(x, y + h / 2, z); m.rotation.y = ry; parent.add(m); return m;
}
export function boxC(parent, w, h, d, material, x = 0, y = 0, z = 0, r = -1) { const m = new THREE.Mesh(boxGeo(w, h, d, r), material); m.position.set(x, y, z); parent.add(m); return m; }
export function soft(parent, w, h, d, material, x, y, z, r, ry = 0) { return box(parent, w, h, d, material, x, y, z, ry, r); }
export function cyl(parent, rt, rb, h, material, x = 0, y = 0, z = 0, seg = 20, axis = 'y') {
  const m = new THREE.Mesh(cylGeo(rt, rb, h, seg), material);
  m.position.set(x, y, z);
  if (axis === 'z') m.rotation.x = Math.PI / 2; if (axis === 'x') m.rotation.z = Math.PI / 2;
  parent.add(m); return m;
}
export function sph(parent, r, material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, ws = 16, hs = 12) { const m = new THREE.Mesh(sphGeo(r, ws, hs), material); m.position.set(x, y, z); m.scale.set(sx, sy, sz); parent.add(m); return m; }
// Drehkörper: Profil [[radius, höhe], ...] gegen den Uhrzeigersinn (unten → außen → oben)
export function lathe(parent, pts, material, x = 0, y = 0, z = 0, seg = 28) {
  const g = cached('lathe|' + pts.join(';') + '|' + seg, () => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), Q.lo ? Math.max(8, seg >> 1) : seg));
  const m = new THREE.Mesh(g, material); m.position.set(x, y, z); parent.add(m); return m;
}
// Verlegtes Kabel / Schlauch entlang Stützpunkten
export function tube(parent, pts, r, material, seg = 20, radial = 7) {
  const curve = new THREE.CatmullRomCurve3(pts.map(V3));
  const sides = Q.lo ? 4 : Q.mid ? 6 : Math.max(8, radial);
  const rings = Q.lo ? Math.max(3, seg >> 2) : Q.mid ? Math.max(4, seg >> 1) : seg;
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, rings, r, sides), material);
  parent.add(m); return m;
}

// Die ersten und letzten Millimeter bilden die angespritzte Zugentlastung.
function fittedLead(parent, points, radius, material) {
  const cable = tube(parent, points, radius, material, 18);
  cable.name = 'Kabelmantel';
  const path = cable.geometry.parameters.path, length = path.getLength();
  for (const end of [0, 1]) {
    const h = Math.min(radius * 4, length * .12);
    const collar = lathe(parent, [[0, 0], [1.85 * radius, 0], [1.85 * radius, h * .50],
      [1.45 * radius, h * .62], [1.4 * radius, h * .85], [radius, h]], material, 0, 0, 0, 10);
    collar.name = 'Steckertülle';
    collar.position.copy(path.getPointAt(end));
    const tangent = path.getTangentAt(end).multiplyScalar(end ? -1 : 1);
    collar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
  }
}
// Stab zwischen zwei Punkten
export function rod(parent, a, b, r, material, seg = 8) {
  const A = V3(a), B = V3(b), dir = B.clone().sub(A); const len = dir.length();
  const m = new THREE.Mesh(cylGeo(r, r, len, seg), material); m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()); parent.add(m); return m;
}
export function plane(parent, w, h, material, x, y, z, rx = 0, ry = 0) { const m = new THREE.Mesh(planeGeo(w, h), material); m.position.set(x, y, z); m.rotation.order = 'YXZ'; m.rotation.set(rx, ry, 0); parent.add(m); return m; }
function disc(parent, r, material, x, y, z, axis = 'z') { const m = new THREE.Mesh(cached(`disc|${r}`, () => new THREE.CircleGeometry(r, Q.lo ? 12 : 28)), material); m.position.set(x, y, z); if (axis === 'y') m.rotation.x = -Math.PI / 2; if (axis === '-z') m.rotation.y = Math.PI; if (axis === 'x') m.rotation.y = Math.PI / 2; if (axis === '-x') m.rotation.y = -Math.PI / 2; parent.add(m); return m; }
// Schraube (Linsenkopf) – nur in der Nahansicht
export function screw(parent, x, y, z, axis = 'z', r = 0.0035) {
  if (Q.lo || Q.mid) return;
  const m = new THREE.Mesh(cached(`screw|${r}`, () => { const g = new THREE.SphereGeometry(r, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.45, 1); return g; }), X.chrome());
  m.position.set(x, y, z);
  const rot = { z: [Math.PI / 2, 0, 0], '-z': [-Math.PI / 2, 0, 0], x: [0, 0, -Math.PI / 2], '-x': [0, 0, Math.PI / 2], y: [0, 0, 0], '-y': [Math.PI, 0, 0] }[axis];
  m.rotation.set(...rot); parent.add(m);
}
// Lamellen-Kühler (dünne Bleche entlang einer Achse)
function finStack(parent, w, h, d, n, material, x, y, z, axis = 'x') {
  if (Q.lo) { boxC(parent, w, h, d, M.fins(), x, y, z); return; }
  const len = axis === 'x' ? w : axis === 'y' ? h : d, t = Math.min(0.0012, (len / n) * 0.35);
  for (let i = 0; i < n; i++) {
    const o = -len / 2 + (i + 0.5) * (len / n);
    if (axis === 'x') boxC(parent, t, h, d, material, x + o, y, z, 0);
    else if (axis === 'y') boxC(parent, w, t, d, material, x, y + o, z, 0);
    else boxC(parent, w, h, t, material, x, y, z + o, 0);
  }
}
// Etiketten / Aufkleber (Canvas)
const _lbl = new Map();
function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
export function labelMat(key, w, h, draw, emissive = 0) {
  if (_lbl.has(key)) return _lbl.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h, rng(key.length * 977 + 13));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, ...(emissive ? { emissive: 0xffffff, emissiveMap: t, emissiveIntensity: emissive } : {}) });
  m.name = 'lbl_' + key; m.userData.shared = t.userData.shared = true; _lbl.set(key, m); return m;
}
function barcode(g, x, y, w, h, r) { g.fillStyle = '#111'; let px = x; while (px < x + w) { const bw = 1 + Math.floor(r() * 3); if (r() > 0.4) g.fillRect(px, y, bw, h); px += bw + 1; } }
function qr(g, x, y, s, r) { const n = 13, c = s / n; g.fillStyle = '#111'; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (r() > 0.5) g.fillRect(x + i * c, y + j * c, c, c); for (const [a, b] of [[0, 0], [n - 4, 0], [0, n - 4]]) { g.fillRect(x + a * c, y + b * c, 4 * c, 4 * c); g.fillStyle = '#fff'; g.fillRect(x + (a + 0.7) * c, y + (b + 0.7) * c, 2.6 * c, 2.6 * c); g.fillStyle = '#111'; g.fillRect(x + (a + 1.3) * c, y + (b + 1.3) * c, 1.4 * c, 1.4 * c); } }
const stickerMat = (key, title, sub, color = '#1b1d22') => labelMat(key, 256, 128, (g, w, h, r) => {
  g.fillStyle = '#f1f1ec'; g.fillRect(0, 0, w, h); g.fillStyle = color; g.fillRect(0, 0, w, 30);
  g.fillStyle = '#fff'; g.font = 'bold 22px Arial'; g.fillText(title, 10, 23);
  g.fillStyle = '#222'; g.font = '15px Arial'; String(sub).split('|').forEach((l, i) => g.fillText(l, 10, 52 + i * 18));
  barcode(g, 10, 96, 150, 24, r); qr(g, 180, 44, 66, r);
});

// ---------- Lüfter ----------
function ringGeo(rIn, rOut, depth) {
  return cached(`ring|${rIn}|${rOut}|${depth}`, () => {
    const h = depth / 2, b = Math.min((rOut - rIn) * 0.35, h * 0.5);
    const g = new THREE.LatheGeometry([[rIn, -h], [rOut - b, -h], [rOut, -h + b], [rOut, h - b], [rOut - b, h], [rIn, h], [rIn, -h]].map(([a, c]) => new THREE.Vector2(a, c)), Q.lo ? 12 : 28);
    g.rotateX(Math.PI / 2); return g;
  });
}
function hubGeo(hr, depth) {
  return cached(`hub|${hr}|${depth}`, () => {
    const h = depth * 0.5, bz = Math.min(depth * 0.3, hr * 0.35);
    const g = new THREE.LatheGeometry([[0, -h], [hr, -h], [hr, h], [hr * 0.93, h + bz * 0.55], [hr * 0.62, h + bz * 0.92], [0, h + bz]].map(([a, c]) => new THREE.Vector2(a, c)), Q.lo ? 8 : 16);
    g.rotateX(Math.PI / 2); return g;
  });
}
// Gebogene, verdrehte Flügel (alle n Flügel in einer Geometrie)
function bladeGeo(r, n, depth, hubR, wide = 1) {
  return cached(`blade|${r}|${n}|${depth}|${hubR}|${wide}`, () => {
    const U = Q.lo ? 2 : r < 0.04 ? 4 : 6, Vn = Q.lo ? 1 : r < 0.04 ? 2 : 3, tip = r * 0.96;
    const pos = [], idx = [];
    for (let b = 0; b < n; b++) {
      const a0 = (b / n) * Math.PI * 2, base = pos.length / 3;
      for (let i = 0; i <= U; i++) {
        const u = i / U;
        const span = (Math.PI * 2 / n) * (0.46 + 0.3 * Math.sin(u * Math.PI * 0.8)) * wide;
        const sweep = 0.5 * u * u;
        for (let j = 0; j <= Vn; j++) {
          const v = j / Vn - 0.5;
          const rad = hubR + (tip - hubR) * u * (1 - 0.14 * (4 * v * v) * Math.pow(u, 5));
          const th = a0 + sweep + v * span;
          const z = -v * depth * 0.85 * (1 - 0.35 * u) + (0.25 - v * v) * depth * 0.35;
          pos.push(Math.cos(th) * rad, Math.sin(th) * rad, z);
        }
      }
      for (let i = 0; i < U; i++) for (let j = 0; j < Vn; j++) { const a = base + i * (Vn + 1) + j, c = a + Vn + 1; idx.push(a, c, a + 1, c, c + 1, a + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  });
}
function squareFrameGeo(s, r, depth) {
  return cached(`sqf|${s}|${r}|${depth}`, () => {
    const h = s / 2, c = s * 0.12, sh = new THREE.Shape();
    sh.moveTo(-h + c, -h); sh.lineTo(h - c, -h); sh.quadraticCurveTo(h, -h, h, -h + c); sh.lineTo(h, h - c); sh.quadraticCurveTo(h, h, h - c, h);
    sh.lineTo(-h + c, h); sh.quadraticCurveTo(-h, h, -h, h - c); sh.lineTo(-h, -h + c); sh.quadraticCurveTo(-h, -h, -h + c, -h);
    const hole = new THREE.Path(); hole.absarc(0, 0, r, 0, Math.PI * 2, true); sh.holes.push(hole);
    const bev = Math.min(depth * 0.15, s * 0.015), dd = Math.max(0.0005, depth - bev * 2);
    const g = new THREE.ExtrudeGeometry(sh, { depth: dd, bevelEnabled: !Q.lo, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 1, curveSegments: Q.lo || s < 0.09 ? 6 : 10 });
    g.translate(0, 0, -dd / 2); return g;
  });
}
function addGrill(g, r, z, material = X.wire()) {
  if (Q.lo) { const gm = new THREE.Mesh(cached(`gc|${r}`, () => new THREE.CircleGeometry(r, 16)), M.grill()); gm.position.z = z; g.add(gm); return; }
  const wr = Math.max(0.0009, r * 0.016);
  for (const f of r < 0.04 ? [0.5, 0.95] : [0.36, 0.66, 0.95]) { const t = new THREE.Mesh(torusGeo(r * f, wr, r < 0.04 ? 16 : 26, 3), material); t.position.z = z; g.add(t); }
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(cylGeo(wr, wr, r * 1.9, 5), material); b.rotation.z = (i * Math.PI) / 4; b.position.z = z; g.add(b); }
  const c = new THREE.Mesh(cylGeo(r * 0.2, r * 0.2, wr * 2, 12), material); c.rotation.x = Math.PI / 2; c.position.z = z; g.add(c);
}
// Lüfter: Achse = lokale Z. Gibt Gruppe zurück; Rotor ist als spin markiert
export function fan(parent, r, { blade = M.fanBlade(), frame = M.black(), n = 7, square = false, grill = false, depth = 0.012, frameless = false, wide = 1, hub = null } = {}) {
  const g = new THREE.Group(); parent.add(g);
  const hubR = r * 0.34;
  if (Q.lo || Q.mid) {
    // Fernansicht: Rahmen-Fläche + Gitter-Scheibe
    if (square) { const pl = new THREE.Mesh(planeGeo(r * 2.15, r * 2.15), frame); pl.position.z = -depth * 0.3; g.add(pl); }
    const d = new THREE.Mesh(cached(`gc|${r}`, () => new THREE.CircleGeometry(r, 12)), grill ? M.grill() : blade); d.position.z = depth * 0.3; g.add(d);
    return g;
  }
  if (square) {
    const s = r * 2.15;
    g.add(new THREE.Mesh(squareFrameGeo(s, r * 1.03, depth), frame));
    if (!Q.lo) {
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4, r0 = hubR * 0.8, r1 = r * 1.3, len = r1 - r0;
        const b = new THREE.Mesh(boxGeo(len, r * 0.07, depth * 0.16, 0), frame); b.position.set(Math.cos(a) * (r0 + len / 2), Math.sin(a) * (r0 + len / 2), -depth * 0.42); b.rotation.z = a; g.add(b);
      }
    }
  } else if (!frameless) g.add(new THREE.Mesh(ringGeo(r * 1.02, r * 1.1, depth), frame));
  if (!Q.lo) { const mh = new THREE.Mesh(cylGeo(hubR * 0.9, hubR * 0.9, depth * 0.2, 20), frame); mh.rotation.x = Math.PI / 2; mh.position.z = -depth * 0.42; g.add(mh); }
  const rotor = new THREE.Group(); rotor.userData.spin = true; g.add(rotor);
  rotor.add(new THREE.Mesh(hubGeo(hubR, depth * 0.8), hub || frame));
  rotor.add(new THREE.Mesh(bladeGeo(r, n, depth * 0.85, hubR * 0.9, wide), blade));
  if (grill) addGrill(g, r * 1.02, depth * 0.5 + 0.0015, grill === 'dark' ? X.wireDark() : X.wire());
  return g;
}

// ---------- Grafikkarte (Länge entlang X, Höhe Y, Lüfter zeigen nach +Z) ----------
function gpuFaceGeo(L, H, n, r) {
  return cached(`gpuface|${L}|${H}|${n}|${r}`, () => {
    const x0 = 0.004, x1 = L - 0.002, y0 = 0.004, y1 = H - 0.002, c = 0.01, sh = new THREE.Shape();
    sh.moveTo(x0 + c, y0); sh.lineTo(x1 - c * 2, y0); sh.lineTo(x1, y0 + c * 2); sh.lineTo(x1, y1 - c); sh.quadraticCurveTo(x1, y1, x1 - c, y1);
    sh.lineTo(x0 + c, y1); sh.quadraticCurveTo(x0, y1, x0, y1 - c); sh.lineTo(x0, y0 + c); sh.quadraticCurveTo(x0, y0, x0 + c, y0);
    for (let i = 0; i < n; i++) { const p = new THREE.Path(); p.absarc((L / n) * (i + 0.5), H / 2 + 0.002, r * 1.06, 0, Math.PI * 2, true); sh.holes.push(p); }
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.004, bevelEnabled: !Q.lo, bevelThickness: 0.0012, bevelSize: 0.001, bevelSegments: 1, curveSegments: Q.lo ? 6 : 14 });
    g.translate(0, 0, -0.0052); return g;
  });
}
function accentGeo(w, h, slant) {
  return cached(`acc|${w}|${h}|${slant}`, () => {
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(w, 0); sh.lineTo(w + slant, h); sh.lineTo(slant, h); sh.lineTo(0, 0);
    return new THREE.ExtrudeGeometry(sh, { depth: 0.0012, bevelEnabled: false });
  });
}
export function gpuModel(parent, look) {
  const g = new THREE.Group(); parent.add(g);
  const L = look.len, H = 0.112, T = 0.016 + 0.016 * look.slot;
  const red = look.brand === 'crimson';
  const shroud = red ? M.shroudDark() : (L > 0.28 ? M.shroudSilver() : M.shroudDark());
  const accent = red ? M.crimson() : M.verdant();
  const n = look.fans, r = Math.min(H * 0.42, (L / n) * 0.44), zF = T / 2 - 0.001;
  // Platine, Goldkontakte, Backplate
  boxC(g, L - 0.004, H - 0.004, 0.0016, M.pcbGreen(), L / 2, H / 2, -T / 2 + 0.0035);
  boxC(g, 0.072, 0.009, 0.0018, X.gold(), L * 0.36, -0.0025, -T / 2 + 0.0035);
  boxC(g, L * 0.985, H * 0.95, 0.002, M.darkMetal(), L / 2, H / 2, -T / 2 + 0.001);
  if (!Q.lo) for (const [sx, sy] of [[0.12, 0.2], [0.12, 0.8], [0.6, 0.2], [0.6, 0.8], [0.92, 0.5]]) screw(g, L * sx, H * sy, -T / 2, '-z', 0.0025);
  // Kühlblock hinter den Lüftern
  boxC(g, L - 0.012, H - 0.016, 0.002, M.darkMetal(), L / 2, H / 2, -T / 2 + 0.006);
  finStack(g, L - 0.014, H - 0.018, T - 0.016, Math.round(L / 0.0055), M.alu(), L / 2, H / 2, -0.0015, 'x');
  // Lüfterabdeckung mit Öffnungen + Akzente
  const face = new THREE.Mesh(gpuFaceGeo(L, H, n, r), shroud); face.position.z = zF; g.add(face);
  const accG = accentGeo(0.006, H * 0.5, 0.012);
  for (let i = 1; i < n; i++) { const a = new THREE.Mesh(accG, accent); a.position.set((L / n) * i - 0.009, H * 0.25, zF + 0.0002); g.add(a); }
  boxC(g, L * 0.55, 0.003, 0.0015, accent, L * 0.42, 0.009, zF + 0.0006, 0);
  for (let i = 0; i < n; i++) {
    const cx = (L / n) * (i + 0.5), cy = H / 2 + 0.002;
    const f = fan(g, r, { n: 9, depth: 0.008, frameless: true, wide: 1.15 }); f.position.set(cx, cy, zF - 0.007);
    const ring = new THREE.Mesh(torusGeo(r * 1.06, 0.0012, 28, 3), accent); ring.position.set(cx, cy, zF + 0.0002); g.add(ring);
  }
  // Oberkante: Logo-Leiste, Heatpipes, Stromstecker
  boxC(g, L * 0.62, 0.005, T * 0.4, shroud, L * 0.62, H - 0.0005, zF - T * 0.2);
  g.userData.logo = plane(g, L * 0.3, T * 0.3, labelMat(red ? 'gpuLogoC' : 'gpuLogoV', 256, 48, (c, w, h) => { c.fillStyle = '#0b0b0d'; c.fillRect(0, 0, w, h); c.fillStyle = red ? '#ff2a40' : '#7dff3a'; c.font = 'bold 34px Arial'; c.textAlign = 'center'; c.fillText(red ? 'CRIMSON' : 'VERDANT', w / 2, 36); }, 1.4), L * 0.6, H + 0.0021, zF - T * 0.2, -Math.PI / 2);
  for (let k = 0; k < 3; k++) {
    const z = -T / 2 + 0.006 + k * ((T - 0.014) / 2), x0 = L * 0.08 + k * 0.006;
    tube(g, [[x0, H - 0.012, z], [x0 + 0.006, H + 0.003, z], [x0 + 0.03, H + 0.005, z], [L * 0.28 + k * 0.01, H - 0.012, z]], 0.0026, M.copper(), 12, 6);
  }
  const pins = L > 0.26 ? 2 : 1;
  for (let k = 0; k < pins; k++) { boxC(g, 0.022, 0.01, 0.008, M.black(), L - 0.04 - k * 0.026, H + 0.004, -T / 2 + 0.008, 0.0008); if (!Q.lo) for (let p = 0; p < 4; p++) boxC(g, 0.0035, 0.002, 0.003, X.gold(), L - 0.049 - k * 0.026 + p * 0.0055, H + 0.009, -T / 2 + 0.008, 0); }
  // Slotblech mit Anschlüssen und Lüftungsschlitzen
  boxC(g, 0.0015, H + 0.016, T + 0.006, X.chrome(), -0.001, H / 2 + 0.005, 0, 0);
  boxC(g, 0.012, 0.0015, T + 0.006, X.chrome(), -0.006, H + 0.0125, 0, 0);
  for (let k = 0; k < 3; k++) boxC(g, 0.003, 0.014, 0.006, M.black(), -0.0025, 0.02 + k * 0.02, -T / 2 + 0.008, 0);
  boxC(g, 0.003, 0.016, 0.006, M.black(), -0.0025, 0.082, -T / 2 + 0.008, 0);
  if (!Q.lo) for (let k = 0; k < 6; k++) boxC(g, 0.0025, 0.012, 0.0022, M.black(), -0.0022, 0.02 + k * 0.014, T / 2 - 0.002, 0);
  boxC(g, L * 0.6, 0.004, 0.0015, M.rgb(), L / 2, H - 0.012, zF + 0.0008, 0);
  return g;
}

// ---------- Mainboard, CPU-Kühler, Netzteil ----------
function mobo(parent, w, d, x, y, z, vertical = false) {
  const g = new THREE.Group(); parent.add(g);
  boxC(g, w, 0.0025, d, M.pcbBlack(), 0, 0, 0);
  const sx = -w * 0.2, sz = -d * 0.15;
  boxC(g, 0.05, 0.004, 0.05, M.alu(), sx, 0.003, sz);
  // Spannungswandler-Kühler
  box(g, 0.016, 0.022, 0.075, M.darkMetal(), sx - 0.042, 0.001, sz + 0.005); box(g, 0.075, 0.022, 0.016, M.darkMetal(), sx + 0.005, 0.001, sz - 0.042);
  if (!Q.lo) for (let i = 0; i < 5; i++) { boxC(g, 0.017, 0.0015, 0.07, X.groove(), sx - 0.042, 0.006 + i * 0.0035, sz + 0.005, 0); }
  // RAM-Sticks
  for (let i = 0; i < 4; i++) { boxC(g, 0.006, 0.008, d * 0.56, M.black(), w * 0.06 + i * 0.012, 0.005, -d * 0.1, 0); box(g, 0.0045, 0.03, d * 0.52, i % 2 ? X.ram() : M.darkMetal(), w * 0.06 + i * 0.012, 0.006, -d * 0.1); }
  // Chipsatz, PCIe, Batterie, Kondensatoren, Stecker
  box(g, 0.036, 0.008, 0.036, M.darkMetal(), w * 0.15, 0.001, d * 0.26);
  if (vertical) { for (let i = 0; i < 2; i++) boxC(g, 0.007, 0.008, 0.085, i ? M.black() : M.alu(), 0.047 + i * 0.07, 0.005, -0.037, 0.001); }
  else for (let i = 0; i < 2; i++) boxC(g, w * 0.5, 0.008, 0.007, i === 0 ? M.alu() : M.black(), -w * 0.1, 0.005, d * 0.08 + i * 0.06, 0.001);
  cyl(g, 0.01, 0.01, 0.003, X.chrome(), w * 0.32, 0.003, d * 0.18, 18);
  if (!Q.lo) for (let i = 0; i < 8; i++) cyl(g, 0.0035, 0.0035, 0.009, X.cap(), sx - 0.03 + i * 0.009, 0.006, sz + 0.038, 10);
  box(g, 0.012, 0.012, 0.034, M.black(), w * 0.45, 0.001, -d * 0.1);
  box(g, 0.04, 0.032, 0.06, M.darkMetal(), -w * 0.44, 0.001, -d * 0.32);
  g.position.set(x, y, z); if (vertical) g.rotation.z = Math.PI / 2; return g;
}
function cpuCooler(parent, x, y, z, rotX = 0) {
  const g = new THREE.Group(); parent.add(g);
  box(g, 0.045, 0.012, 0.045, M.copper(), 0, 0, 0);
  for (let i = 0; i < 4; i++) { const px = -0.018 + i * 0.012; cyl(g, 0.003, 0.003, 0.03, M.copper(), px, 0.026, 0, 10); if (!Q.lo) cyl(g, 0.0032, 0.0032, 0.004, M.copper(), px, 0.141, 0, 10); }
  finStack(g, 0.1, 0.1, 0.05, 26, M.alu(), 0, 0.088, 0, 'y');
  box(g, 0.102, 0.004, 0.052, M.darkMetal(), 0, 0.138, 0);
  const f = fan(g, 0.045, { square: true, n: 7 }); f.position.set(0, 0.088, 0.033);
  g.position.set(x, y, z); g.rotation.x = rotX; return g;
}
function psuBox(parent, x, y, z, w = 0.15, h = 0.086, d = 0.16, cap = 750) {
  box(parent, w, h, d, X.caseBlack(), x, y, z);
  const f = fan(parent, 0.05, { n: 9, grill: 'dark' }); f.position.set(x, y + h + 0.001, z); f.rotation.x = -Math.PI / 2;
  plane(parent, d * 0.6, h * 0.6, stickerMat('psuLbl' + cap, `VOLTAR ${cap} W`, `${cap >= 650 ? '80+ BRONZE' : 'STANDARD'} · 230V~|12V ⎓ ${Math.round(cap * 0.85 / 12)}A`), x + w / 2 + 0.0012, y + h / 2, z, 0, Math.PI / 2);
  for (let i = 0; i < 6; i++) box(parent, 0.016, 0.01, 0.004, M.black(), x - w / 2 + 0.025 + (i % 3) * 0.022, y + 0.02 + Math.floor(i / 3) * 0.018, z + d / 2);
  box(parent, 0.026, 0.018, 0.004, M.black(), x - w / 2 + 0.03, y + h * 0.35, z - d / 2 - 0.002);
  box(parent, 0.008, 0.012, 0.004, M.ledRed(), x - w / 2 + 0.06, y + h * 0.4, z - d / 2 - 0.002);
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) screw(parent, x + a * (w / 2 - 0.008), y + h / 2 + b * (h / 2 - 0.008), z - d / 2, '-z');
}

// ---------- Rigs ----------
function riser(root, x, y, z, gx, gy, gz) {
  box(root, 0.03, 0.003, 0.02, M.pcbBlue(), x, y, z);
  box(root, 0.012, 0.007, 0.01, M.alu(), x - 0.006, y + 0.003, z);
  box(root, 0.026, 0.008, 0.006, M.black(), x, y + 0.003, z + 0.007);
  tube(root, [[x - 0.006, y + 0.008, z], [x - 0.01, y + 0.05, z + 0.02], [gx, (y + gy) / 2, gz - 0.03], [gx, gy - 0.03, gz]], 0.0025, M.cableBlue(), 16, 5);
}
function glbGpu(look, level = Q.lo ? 2 : Q.mid ? 1 : 0) {
  const part = glbAt('part', 'gpu', look, level);
  if (part && look) {
    const accent = libMaterial(look.brand === 'crimson' ? 'lack_rot' : 'lack_gruen');
    part.traverse(node => {
      if (node.isMesh && /^lack_(rot|blau|gruen)$/.test(node.material.name)) node.material = accent;
    });
  }
  return part;
}

function rigWiring(frame, type, mounted) {
  const supplies = mounted.filter(e => e.kind === 'psu');
  const outlets = new Map();
  const point = (part, x, y, z) => frame.worldToLocal(part.localToWorld(new THREE.Vector3(x, y, z)));
  const tower = type === 'tower';
  if (supplies.length) {
    const psu = supplies[0].part, iec = point(psu,.046,.055,.079);
    if (tower) {
      // Rückwanddurchführung bis an den Kaltgerätestecker der Welt.
      box(frame,.034,.024,.038,M.black(),-.050,.059,-.218,0,.002);
    } else if (type !== 'crate') {
      const x = (PLACEABLE[type].size[0]-.08)/2-.165;
      box(frame,.038,.025,.018,M.black(),x,.153,-.118,0,.002);
      box(frame,.042,.016,.002,M.steel(),x,.140,-.110,0,0);
      if (!Q.lo) fittedLead(frame,[iec.toArray(),[iec.x,iec.y,-.204],[iec.x,.158,-.198],
        [x,.174,-.145],[x,.171,-.118]],.0043,M.cable());
    } else if (!Q.lo) {
      fittedLead(frame,[iec.toArray(),[iec.x,.076,-.155],[.084,.055,-.157],[.014,.042,-.104],[.005,.044,-.066]],.0042,M.cable());
    }
  }
  for (const { kind, part } of mounted) {
    if (kind !== 'gpu' && kind !== 'mobo') continue;
    const card = kind === 'gpu';
    if (card && !tower) {
      const tongue = point(part, -.049, .007, .053);
      // Der Ausleger liegt hinten auf der Querstrebe, das PCIe-Gehäuse fasst die Zunge.
      const rear = type === 'crate' ? -.133 : -.105;
      box(frame, .028, .003, tongue.z - rear + .055, M.pcbBlue(), tongue.x, tongue.y - .011, (tongue.z + rear + .045) / 2);
      box(frame, .009, .011, .092, M.black(), tongue.x, tongue.y - .008, tongue.z).name = 'PCIe-Riser';
      if (type !== 'crate') {
        const bottom = tongue.y-.011, rail = part.parent.position.y-.040;
        // Abgehängter Einschub: die Karte sitzt zwischen Netzteilwanne und Querprofil.
        box(frame,.004,rail-bottom,.019,M.steel(),tongue.x-.012,bottom,rear,0,0);
        box(frame,.004,rail-bottom+.023,.014,M.steel(),tongue.x-.012,bottom,.155,0,0);
        box(frame,.026,.004,.087,M.steel(),tongue.x-.007,bottom-.003,.120,0,0);
      }
    }
    if (!supplies.length || Q.lo) continue;
    if (card && part.userData.asset === 'gpu_blower') continue;
    const dual = part.userData.asset === 'gpu_dual';
    const end = card ? point(part, dual ? .099 : .093, .023, -.043) : point(part,.138,.018,-.013);
    // Jede Rahmenhälfte wird vom nächstgelegenen Netzteil gespeist.
    const psu = supplies.length === 2 && end.x < 0 ? supplies[1].part : supplies[0].part;
    const lane = outlets.get(psu) || 0;
    outlets.set(psu,lane+1);
    const start = point(psu, -.046 + lane*.010, .041, -.057);
    const trunk = tower ? .150 : type === 'crate' ? -.164 : -.181;
    const path = [start.toArray(), [start.x, start.y, start.z + .025],
      [start.x, start.y + .027, tower ? trunk : .054],
      [end.x, start.y + .018 + lane*.004, trunk + lane*.004], [end.x, end.y + .022, trunk],
      [end.x, end.y + .022, end.z], end.toArray()];
    fittedLead(frame, path, card ? .0032 : .0046, M.cable());
  }
}

function glbRig(type, parts, gpus, only) {
  const rules = RIG_MOUNTS[type];
  if (!rules || gpus.length > rules.gpuSlots) return null;
  const level = Q.lo ? 2 : Q.mid ? 1 : 0;
  const crowded = gpus.length > 4 || (gpus.length > 0 && rules.secondPsu);
  const frame = glbAt('rig',type,null,Math.max(level,crowded ? 1 : 0));
  if (!frame) return null;
  // Die Nahkamera für den Einbau steht rechts. Die GLB-Front bleibt bei +Z.
  if (type === 'tower') frame.scale.x *= -1;
  const getSlot = name => frame.getObjectByName('slot_' + name);
  if (type !== 'tower' && !only) {
    const rail = getSlot('gpu0');
    if (!rail) return null;
    box(frame, .013, .008, .004, M.ledGreen(), rail.position.x - .028, rail.position.y - .021, rail.position.z + .017);
  }
  const partsToMount = [];
  const mount = (kind, slot, look) => {
    if (!slot) return false;
    // Bei dicht bestückten Rahmen bleiben Außenbleche und Kartenkonturen sichtbar.
    const inside = only ? level : gpus.length > 6 ? 2 : Math.min(2,level + (kind === 'gpu' && gpus.length <= 2 ? 0 : 1));
    const part = kind === 'gpu' ? glbGpu(look,inside) : glbAt('part',kind,null,inside);
    if (!part) return false;
    const rule = rules[kind];
    if (rule?.rotation) part.rotation.set(...rule.rotation, 'YXZ');
    if (kind === 'psu') part.rotation.y = Math.PI;
    if (rule?.position) part.position.set(...rule.position);
    if (rule?.scale) part.scale.set(...rule.scale);
    if (type === 'tower' && kind === 'gpu') part.position.y += Number(slot.name.slice(8))*.002;
    // Bei stehenden Karten sitzt das Slotblech an derselben Schiene.
    if (type !== 'tower' && part.userData.asset === 'gpu_triple') part.position.z -= .015;
    slot.userData.mount = true;
    slot.add(part);
    partsToMount.push({ kind, part });
    return true;
  };

  // Platinen und Netzteil der Milchkisten-Vorschau sind mit dem Gehäuse exportiert.
  const integrated = type === 'crate'
    ? ['pcb_gruen', 'pcb_schwarz', 'blech_schwarz', 'blech_weiss', 'alu', 'kunststoff_schwarz']
    : type === 'tower' ? ['pcb_gruen'] : [];
  const materials = integrated.map(libMaterial);
  const remove = [];
  if (materials.length) frame.traverse(node => { if (node.isMesh && materials.includes(node.material)) remove.push(node); });
  for (const node of remove) node.removeFromParent();

  const board = getSlot('mobo');
  if (parts?.mobo && !mount('mobo', board)) return null;
  if (parts?.psu && (!mount('psu', getSlot('psu')) || (rules.secondPsu && !mount('psu', getSlot('psu1'))))) return null;
  if (parts?.cpu) {
    let cpu = getSlot('cpu');
    if (!cpu && type !== 'tower' && board) {
      const socket = (board.children[0] ?? glbModel('part', 'mobo'))?.getObjectByName('slot_cpu');
      if (!socket) return null;
      cpu = new THREE.Group();
      cpu.name = 'slot_cpu';
      cpu.position.copy(board.position).add(socket.position);
      board.parent.add(cpu);
    }
    if (!mount('cpu', cpu)) return null;
  }
  for (let i = 0; i < gpus.length; i++) {
    if (!mount('gpu', getSlot('gpu' + i), gpus[i].look)) return null;
  }
  if (!only) rigWiring(frame, type, partsToMount);
  if (!fitsFootprint(new THREE.Box3().setFromObject(frame, true), PLACEABLE[type].size)) return null;
  if (!only) {
    if (!Q.mid && !Q.lo) for (const { kind, part } of partsToMount) {
      if (kind !== 'gpu') continue;
      const { min, max } = new THREE.Box3().setFromObject(part, true);
      part.userData.mountBounds = [min.toArray(), max.toArray()];
    }
    return frame;
  }
  const result = new THREE.Group();
  const selected = partsToMount.filter(entry => entry.kind === only);
  for (const { part } of only === 'gpu' ? selected.slice(-1) : selected) result.attach(part);
  return result;
}

export function buildRig(type, parts, only = null) {
  const root = new THREE.Group();
  const gpus = (parts?.gpus || []).map((id) => PART[id]).filter(Boolean);
  const asset = glbRig(type, parts, gpus, only);
  if (asset) return asset;
  if (type === 'tower') {
    const W = 0.22, H = 0.47, D = 0.46, y0 = 0.02, sh = X.caseBlack();
    if (!only) {
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) cyl(root, 0.017, 0.02, y0, M.rubber(), a * (W / 2 - 0.03), y0 / 2, b * (D / 2 - 0.05), 18);
    box(root, W, 0.012, D, sh, 0, y0, 0);
    box(root, W, 0.012, D, sh, 0, y0 + H - 0.012, 0);
    box(root, 0.01, H, D, sh, -W / 2 + 0.005, y0, 0);
    box(root, W, H, 0.01, sh, 0, y0, -D / 2 + 0.005);
    // Front: Rahmen + Mesh + RGB
    box(root, W + 0.006, H + 0.004, 0.024, M.blackGloss(), 0, y0 - 0.002, D / 2 + 0.002);
    boxC(root, W - 0.05, H - 0.08, 0.004, M.perforated(), 0, y0 + H / 2, D / 2 + 0.0145, 0);
    for (const s of [-1, 1]) boxC(root, 0.005, H - 0.06, 0.004, M.rgb(), s * (W / 2 - 0.011), y0 + H / 2, D / 2 + 0.0145, 0);
    // Deckel: Staubfilter, Taster, USB
    boxC(root, W - 0.05, 0.003, D * 0.55, M.perforated(), 0, y0 + H + 0.001, -0.04, 0);
    cyl(root, 0.012, 0.012, 0.004, M.ledBlue(), W / 2 - 0.045, y0 + H + 0.001, D / 2 - 0.035, 24);
    cyl(root, 0.0105, 0.0105, 0.006, X.chrome(), W / 2 - 0.045, y0 + H + 0.003, D / 2 - 0.035, 24);
    for (let i = 0; i < 2; i++) boxC(root, 0.014, 0.004, 0.006, M.black(), -0.03 + i * 0.022, y0 + H + 0.001, D / 2 - 0.035, 0);
    // Glasseite mit Rahmen und Rändelschrauben
    boxC(root, 0.004, H - 0.03, D - 0.05, M.glass(), W / 2, y0 + H / 2, -0.005, 0);
    boxC(root, 0.008, 0.016, D - 0.02, sh, W / 2, y0 + H - 0.008, -0.005); boxC(root, 0.008, 0.016, D - 0.02, sh, W / 2, y0 + 0.008, -0.005);
    boxC(root, 0.008, H, 0.016, sh, W / 2, y0 + H / 2, -D / 2 + 0.008); boxC(root, 0.008, H, 0.014, sh, W / 2, y0 + H / 2, D / 2 - 0.017);
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) cyl(root, 0.007, 0.007, 0.01, X.chrome(), W / 2 + 0.006, y0 + H / 2 + a * (H / 2 - 0.03), -0.005 + b * (D / 2 - 0.04), 14, 'x');
    // Rückseite: Lüfter, I/O-Blende, Slotbleche, Netzteil-Buchse
    const fb = fan(root, 0.055, { n: 7, square: true }); fb.position.set(0.02, y0 + H * 0.8, -D / 2 - 0.004); fb.rotation.y = Math.PI;
    const fr = fan(root, 0.06, { n: 7, square: true }); fr.position.set(0, y0 + H * 0.62, D / 2 - 0.02);
    const fr2 = fan(root, 0.06, { n: 7, square: true }); fr2.position.set(0, y0 + H * 0.34, D / 2 - 0.02);
    boxC(root, 0.05, 0.13, 0.003, X.chrome(), -W / 2 + 0.04, y0 + H * 0.78, -D / 2 - 0.0005, 0);
    if (!Q.lo) for (let i = 0; i < 6; i++) boxC(root, 0.014, 0.008, 0.004, i % 3 ? M.black() : M.cableBlue(), -W / 2 + 0.04, y0 + H * 0.72 + i * 0.018, -D / 2 - 0.002, 0);
    for (let i = (parts?.gpus?.length ? 1 : 0); i < 5; i++) boxC(root, W * 0.55, 0.012, 0.003, X.chrome(), 0.0, y0 + H * 0.52 - i * 0.022, -D / 2 - 0.0005, 0);
    box(root, 0.03, 0.022, 0.006, M.black(), 0.05, y0 + 0.04, -D / 2 - 0.003);
    box(root, 0.008, 0.008, 0.004, M.ledBlue(), W / 2 - 0.04, y0 + H - 0.04, D / 2 + 0.014);
    }
    const want = (t) => !only || only === t;
    if (parts?.mobo && want('mobo')) mobo(root, 0.3, 0.24, -W / 2 + 0.012, y0 + H * 0.6, -0.095, true).rotation.set(0, 0, -Math.PI / 2);
    if (parts?.cpu && want('cpu')) cpuCooler(root, -W / 2 + 0.016, y0 + H * 0.78, -0.095, 0).rotation.set(0, 0, -Math.PI / 2);
    if (parts?.psu && want('psu')) { psuBox(root, 0, y0 + 0.012, -0.1, 0.15, 0.086, 0.16, PART[parts.psu]?.cap); const cab = mat('cable2', { color: 0x1d1a18, roughness: 0.7 }); boxC(root, 0.022, 0.016, 0.008, M.black(), -0.045, y0 + 0.07, -0.016); tube(root, [[-0.045, y0 + 0.07, -0.014], [-0.05, y0 + 0.09, 0.02], [-0.072, y0 + 0.16, 0.01], [-0.086, y0 + 0.2, -0.005]], 0.004, cab, 18, 8); if (parts?.mobo) boxC(root, 0.014, 0.032, 0.02, M.black(), -0.09, y0 + 0.205, -0.005); }
    if (want('gpu')) gpus.forEach((gp, i) => {
      if (only && i !== gpus.length - 1) return;
      const m = gpuModel(root, gp.look); m.position.set(-W / 2 + 0.014, y0 + H * 0.5 - i * 0.07, -D / 2 + 0.012);
      m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0))); if (m.userData.logo) m.userData.logo.rotation.z += Math.PI;
      const gy = y0 + H * 0.5 - i * 0.07, zc = -D / 2 + 0.03 + gp.look.len - 0.04;
      if (parts?.psu) { const cab = mat('cable2', { color: 0x1d1a18, roughness: 0.7 }); boxC(root, 0.016, 0.014, 0.008, M.black(), 0.03 - i * 0.022, y0 + 0.07, -0.016); tube(root, [[0.03 - i * 0.022, y0 + 0.07, -0.014], [0.03 - i * 0.022, y0 + 0.08, 0.03], [0.045, gy - 0.04, zc + 0.03], [0.03, gy - 0.004, zc]], 0.003, cab, 16, 6); boxC(root, 0.014, 0.012, 0.018, M.black(), 0.026, gy - 0.004, zc - 0.006); }
    });
  } else if (type === 'crate') {
    // Milchkiste mit Griffmulden und Rand
    const S = 0.36, Hc = 0.28;
    box(root, S, 0.014, S, M.crate(), 0, 0, 0);
    for (const [x, z, w, d] of [[0, S / 2 - 0.006, S, 0.012], [0, -S / 2 + 0.006, S, 0.012], [S / 2 - 0.006, 0, 0.012, S], [-S / 2 + 0.006, 0, 0.012, S]]) box(root, w, Hc, d, M.crate(), x, 0, z);
    for (const [x, z, w, d] of [[0, S / 2 - 0.008, S + 0.004, 0.02], [0, -S / 2 + 0.008, S + 0.004, 0.02], [S / 2 - 0.008, 0, 0.02, S], [-S / 2 + 0.008, 0, 0.02, S]]) box(root, w, 0.022, d, mat('crateRim', { color: 0x2a6cc8, roughness: 0.55 }), x, Hc - 0.02, z);
    for (const s of [-1, 1]) box(root, 0.1, 0.03, 0.016, mat('crateHole', { color: 0x07152b, roughness: 1 }), 0, Hc - 0.06, s * (S / 2 - 0.006));
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) box(root, 0.03, 0.012, 0.03, mat('crateRim', { color: 0x2a6cc8, roughness: 0.55 }), a * (S / 2 - 0.02), -0.006, b * (S / 2 - 0.02));
    if (parts?.mobo) mobo(root, 0.3, 0.3, 0, Hc + 0.005, 0);
    if (parts?.cpu) cpuCooler(root, -0.05, Hc + 0.008, 0.02);
    if (parts?.psu) psuBox(root, 0.05, 0.014, 0.02, 0.15, 0.086, 0.16, PART[parts.psu]?.cap);
    // Holzlatte für die GPUs (angeschraubt)
    const by = Hc + 0.18;
    box(root, S + 0.06, 0.022, 0.032, X.wood(), 0, by, -0.1);
    for (const s of [-1, 1]) { box(root, 0.022, by - Hc + 0.02, 0.022, X.wood(), s * (S / 2 + 0.012), Hc - 0.02, -0.1); screw(root, s * (S / 2 + 0.012), by + 0.011, -0.084, 'z', 0.004); }
    gpus.forEach((gp, i) => { const n = Math.max(gpus.length, 1); const m = gpuModel(root, gp.look); const gx = -S / 2 + 0.04 + i * (S / Math.max(n - 0.5, 1)); m.position.set(gx, Hc + 0.06, 0.12); m.rotation.set(0, Math.PI / 2, 0); riser(root, gx + 0.02, Hc + 0.008, -0.02, gx, Hc + 0.06, 0.12 - gp.look.len * 0.36); });
  } else {
    // Open-Air-Rahmen aus Alu-Strebenprofil
    const def = PLACEABLE[type]; const Wd = def.size[0] - 0.08, D = 0.42, Hf = 0.52;
    const pr = X.profile();
    for (const x of [-Wd / 2, Wd / 2]) for (const z of [-D / 2, D / 2]) { beam(root, Hf, 'y', x, Hf / 2, z, pr); if (!Q.lo) cyl(root, 0.014, 0.016, 0.012, M.rubber(), x, -0.004, z, 14); }
    for (const y of [0.12, Hf - 0.0125]) { beam(root, Wd, 'x', 0, y, D / 2, pr); beam(root, Wd, 'x', 0, y, -D / 2, pr); }
    for (const x of [-Wd / 2, Wd / 2]) beam(root, D, 'z', x, 0.12, 0, pr);
    beam(root, Wd, 'x', 0, Hf - 0.0125, 0, pr);
    if (!Q.lo) for (const x of [-Wd / 2, Wd / 2]) for (const z of [-D / 2, D / 2]) for (const y of [0.12, Hf - 0.0125]) box(root, 0.03, 0.03, 0.03, M.darkMetal(), x, y - 0.015, z, 0, 0.004);
    box(root, Wd, 0.005, D, M.aluDark(), 0, 0.133, 0);
    // Einschalter
    box(root, 0.02, 0.012, 0.014, M.black(), -Wd / 2 + 0.05, 0.138, D / 2 - 0.02); cyl(root, 0.004, 0.004, 0.006, M.ledRed(), -Wd / 2 + 0.05, 0.153, D / 2 - 0.02, 10);
    if (parts?.mobo) mobo(root, 0.3, 0.25, -Wd / 2 + 0.2, 0.14, -0.02);
    if (parts?.cpu) cpuCooler(root, -Wd / 2 + 0.15, 0.142, -0.02);
    const psus = [];
    if (parts?.psu) { psuBox(root, Wd / 2 - 0.12, 0.136, -0.04); psus.push([Wd / 2 - 0.12, 0.136 + 0.09, 0.02]); if (def.maxGpu >= 8) { psuBox(root, Wd / 2 - 0.3, 0.136, -0.04); psus.push([Wd / 2 - 0.3, 0.136 + 0.09, 0.02]); } }
    const n = Math.max(1, def.maxGpu), sp = Wd / n;
    gpus.forEach((gp, i) => {
      const gx = -Wd / 2 + sp * (i + 0.5) - 0.02, L = gp.look.len;
      const m = gpuModel(root, gp.look); m.position.set(gx, Hf - 0.01, L / 2); m.rotation.set(0, Math.PI / 2, 0);
      riser(root, gx + 0.02, 0.136, 0.1, gx, Hf - 0.01, L / 2 - L * 0.36);
      const p = psus[i % Math.max(1, psus.length)];
      if (p) tube(root, [p, [p[0] + (gx - p[0]) * 0.3, Hf + 0.06, 0.05], [gx, Hf + 0.17, -L / 2 + 0.06], [gx + 0.004, Hf + 0.105, -L / 2 + 0.045]], 0.0035, M.black(), 18, 5);
    });
  }
  return root;
}
// Alu-Strebenprofil 20×20 mit Nuten
function profileGeo(len) {
  return cached(`prof|${len}`, () => {
    if (Q.lo) return new THREE.BoxGeometry(0.025, 0.025, len);
    const s = 0.0125, nW = 0.0035, nD = 0.004, c = 0.002, sh = new THREE.Shape();
    const pts = [];
    for (let k = 0; k < 4; k++) {
      const rot = (p) => { const a = (k * Math.PI) / 2, [x, y] = p; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };
      for (const p of [[s, -s + c], [s, -nW], [s - nD, -nW], [s - nD, nW], [s, nW], [s, s - c]]) pts.push(rot(p));
    }
    sh.moveTo(...pts[0]); for (const p of pts.slice(1)) sh.lineTo(...p); sh.lineTo(...pts[0]);
    const g = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2); return g;
  });
}
function beam(parent, len, axis, x, y, z, material) {
  const m = new THREE.Mesh(profileGeo(len), material); m.position.set(x, y, z);
  if (axis === 'x') m.rotation.y = Math.PI / 2; if (axis === 'y') m.rotation.x = Math.PI / 2;
  parent.add(m); return m;
}

// Das freistehende Hashboard erhält eine Stromversorgung am vorhandenen Netzkabelaustritt.
// Im Rack speist die PDU die Einschübe; dort bleibt die volle Einschubhöhe frei.
function equipDevice(miner, look, level = Q.lo ? 2 : Q.mid ? 1 : 0) {
  if (look === 'whirl') {
    box(miner, .027, .019, .027, M.black(), .03, .034, -.2225).name = 'Netzeingang';
    return miner;
  }
  if (look !== 'asic' && look !== 'asic_old') return miner;
  const old = look === 'asic_old';
  const psu = assetScene('psu_atx', { lod: Math.max(1,level) });
  if (!psu) return miner;
  psu.name = 'Aufsatznetzteil';
  psu.scale.set(old ? -.75 : .75, .86, -.82);
  psu.position.set(old ? -.025 : 0, (old ? .211 : .225) - .055 * .86, (old ? -.070 : -.142) + .079 * .82);
  miner.add(psu);
  for (const sign of [-1, 1]) {
    const bottom = old ? .159 : .132;
    box(miner, .012, psu.position.y - bottom, old ? .272 : .131, M.alu(), sign * .048, bottom, old ? -.011 : psu.position.z, 0, .001);
  }
  if (level < 2) {
    const x = psu.position.x + psu.scale.x * -.053, y = psu.position.y + .032, z = psu.position.z + .051;
    const sink = old ? [-.044, .148, -.100] : [.048, .152, .092];
    fittedLead(miner, [[x, y, z], [x, y, z + .018], [.062, y - .018, z + .023],
      [.069, sink[1] + .013, sink[2]], sink], .0035, M.cable());
  }
  return miner;
}

// ---------- Einzelgeräte ----------
export function buildDevice(look, parent = null) {
  const standalone = !parent;
  parent ??= new THREE.Group();
  const asset = glbModel('device', null, look);
  if (asset) { parent.add(asset); return standalone ? equipDevice(asset, look) : asset; }
  const g = new THREE.Group(); parent.add(g);
  if (look === 'asic' || look === 'whirl') {
    const wh = look === 'whirl';
    const W = wh ? 0.15 : 0.16, H = wh ? 0.22 : 0.195, D = wh ? 0.42 : 0.36;
    const body = wh ? mat('whirlBody', { color: 0x3a3f47, roughness: 0.4, metalness: 0.7 }) : M.alu();
    box(g, W, H, D, body, 0, 0, 0);
    if (!Q.lo) for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) boxC(g, 0.002, 0.005, D * 0.84, X.groove(), sx * (W / 2 + 0.0004), H * (0.14 + i * 0.145), 0, 0);
    const r = W / 2.2, s = r * 2.15, fy = H / 2;
    for (const zs of [1, -1]) {
      const zc = zs * (D / 2 + 0.013);
      if (!(wh && zs < 0)) {
        const f = fan(g, r, { n: 7, square: true, grill: true, depth: 0.026 }); f.position.set(0, fy, zc); if (zs < 0) f.rotation.y = Math.PI;
        boxC(g, W * 0.94, H * 0.94, 0.002, M.fins(), 0, H / 2, zs * (D / 2 + 0.0012), 0);
        const fill = (H - s) / 2; if (fill > 0.002) { boxC(g, W, fill, 0.026, M.black(), 0, H - fill / 2, zc); boxC(g, W, fill, 0.026, M.black(), 0, fill / 2, zc); }
      } else {
        // Whirl: Rückseite mit Netzteil-Anschlüssen
        boxC(g, W, H, 0.02, body, 0, H / 2, zs * (D / 2 + 0.01));
        box(g, 0.03, 0.024, 0.006, M.black(), -0.03, H * 0.2, zs * (D / 2 + 0.022)); box(g, 0.03, 0.024, 0.006, M.black(), 0.03, H * 0.2, zs * (D / 2 + 0.022));
        finStack(g, W * 0.8, H * 0.4, 0.006, 16, M.alu(), 0, H * 0.65, zs * (D / 2 + 0.023), 'x');
      }
    }
    const back = -(D / 2 + 0.027);
    box(g, 0.006, 0.006, 0.004, M.ledGreen(), -0.04, H - 0.012, back);
    box(g, 0.006, 0.006, 0.004, M.ledRed(), -0.028, H - 0.012, back);
    box(g, 0.016, 0.012, 0.004, M.ledAmber(), 0.04, H - 0.014, back);
    if (!wh) {
      // Netzteil oben, Stromkabel zu den Hashboards
      box(g, W * 0.86, 0.064, D * 0.62, M.darkMetal(), 0, H, -0.03);
      if (!Q.lo) for (let i = 0; i < 5; i++) boxC(g, W * 0.86 + 0.001, 0.003, 0.006, X.groove(), 0, H + 0.012 + i * 0.01, -0.03 + D * 0.31 - 0.012, 0);
      const pf = fan(g, 0.026, { n: 7, square: true, grill: true, depth: 0.01 }); pf.position.set(0, H + 0.032, -0.03 - D * 0.31 - 0.005); pf.rotation.y = Math.PI;
      plane(g, W * 0.6, D * 0.3, stickerMat('apwLbl', 'SWARM PSU', 'APW · 220-277V~|Output 12V'), 0, H + 0.0645, 0.0, -Math.PI / 2);
      for (const x of [-0.04, 0, 0.04]) { box(g, 0.016, 0.01, 0.014, M.black(), x, H, 0.145); tube(g, [[x * 0.6, H + 0.03, 0.08], [x * 0.8, H + 0.06, 0.115], [x, H + 0.012, 0.145]], 0.0045, M.black(), 10, 6); }
      plane(g, D * 0.42, H * 0.42, stickerMat('asicLbl', 'SWARM MINER', 'SHA-256 · 1x Ethernet|Made in Hashland'), W / 2 + 0.0012, H * 0.55, -0.06, 0, Math.PI / 2);
      box(g, 0.016, 0.012, 0.006, M.black(), 0.02, H - 0.016, back);
    } else {
      // Tragegriff + Typenschild
      if (!Q.lo) { rod(g, [-0.035, H, -0.1], [-0.035, H + 0.025, -0.1], 0.004, M.black()); rod(g, [-0.035, H + 0.025, -0.1], [-0.035, H + 0.025, 0.1], 0.004, M.black()); rod(g, [-0.035, H + 0.025, 0.1], [-0.035, H, 0.1], 0.004, M.black()); }
      plane(g, D * 0.42, H * 0.42, stickerMat('whirlLbl', 'WHIRL MINER', 'SHA-256 · 3400W|IP20 · Do not cover', '#3a6fd6'), W / 2 + 0.0012, H * 0.55, 0.0, 0, Math.PI / 2);
    }
  } else if (look === 'asic_old') {
    const W = 0.2, H = 0.2, D = 0.3;
    for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) box(g, 0.012, H, 0.012, M.alu(), x, 0, z);
    box(g, W + 0.012, 0.01, D + 0.012, M.alu(), 0, 0, 0); box(g, W + 0.012, 0.01, D + 0.012, M.alu(), 0, H - 0.01, 0);
    for (let i = 0; i < 4; i++) {
      const y = 0.03 + i * 0.042;
      boxC(g, W - 0.02, 0.0025, D - 0.02, M.pcbBlue(), 0, y, 0);
      finStack(g, W * 0.7, 0.022, D * 0.6, 12, M.alu(), 0, y + 0.0125, 0, 'x');
      box(g, 0.014, 0.008, 0.02, M.black(), W / 2 - 0.03, y + 0.001, -D / 2 + 0.03);
    }
    const f = fan(g, 0.06, { n: 7, square: true, grill: true, depth: 0.025 }); f.position.set(0, H / 2, D / 2 + 0.014);
    box(g, 0.08, 0.004, 0.06, M.pcbGreen(), 0, H, -0.08); box(g, 0.016, 0.012, 0.018, X.chrome(), 0.02, H + 0.004, -0.1);
    box(g, 0.006, 0.006, 0.004, M.ledGreen2(), 0.07, H - 0.03, D / 2 + 0.028);
    box(g, 0.02, 0.014, 0.02, M.black(), -0.06, H + 0.004, -0.06); // Strombuchse: das Kabel zur Wand legt World.syncDevCables
  } else if (look === 'hydro') {
    const W = 0.44, H = 0.09, D = 0.56;
    box(g, W, H, D, M.alu(), 0, 0, 0);
    if (!Q.lo) for (let i = 0; i < 8; i++) boxC(g, W * 0.86, 0.002, 0.006, X.groove(), 0, H + 0.0005, -D * 0.38 + i * D * 0.1, 0);
    plane(g, 0.16, 0.08, stickerMat('hydLbl', 'SWARM HYDRO', 'Kühlwasser 40-55°C|max. 8 bar'), W * 0.25, H + 0.0012, 0.12, -Math.PI / 2);
    for (const [x, m] of [[-0.1, M.hose()], [0.1, M.hoseRed()]]) {
      cyl(g, 0.016, 0.016, 0.03, X.brass(), x, H / 2, -D / 2 - 0.015, 16, 'z');
      tube(g, [[x, H / 2, -D / 2 - 0.03], [x, H / 2, -D / 2 - 0.1], [x * 1.2, H * 0.1, -D / 2 - 0.16], [x * 1.3, -0.1, -D / 2 - 0.16]], 0.012, m, 14, 8);
    }
    box(g, 0.006, 0.006, 0.004, M.ledGreen(), 0.18, H * 0.6, D / 2 + 0.003);
    box(g, 0.016, 0.012, 0.006, M.black(), 0.14, H * 0.5, D / 2 + 0.002);
  } else if (look === 'fpga') {
    box(g, 0.2, 0.06, 0.16, X.acrylic(), 0, 0, 0);
    boxC(g, 0.18, 0.003, 0.14, M.pcbGreen(), 0, 0.062, 0, 0);
    for (let i = 0; i < 4; i++) { box(g, 0.03, 0.004, 0.03, M.black(), -0.06 + i * 0.04, 0.0635, -0.03); finStack(g, 0.026, 0.008, 0.026, 7, M.alu(), -0.06 + i * 0.04, 0.0715, -0.03, 'x'); }
    for (let i = 0; i < 6; i++) cyl(g, 0.0035, 0.0035, 0.008, X.cap(), -0.07 + i * 0.012, 0.067, 0.04, 10);
    const f = fan(g, 0.025, { n: 7, square: true }); f.position.set(0.045, 0.072, 0.035); f.rotation.x = -Math.PI / 2;
    box(g, 0.012, 0.008, 0.016, X.chrome(), -0.095, 0.0635, 0.03);
    box(g, 0.005, 0.005, 0.005, M.ledGreen2(), 0.07, 0.066, 0.06);
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) screw(g, a * 0.09, 0.06, b * 0.07, 'y', 0.004);
  } else if (look === 'usb') {
    box(g, 0.3, 0.024, 0.06, X.caseBlack(), 0, 0, 0);
    for (let i = 0; i < 10; i++) {
      const x = -0.135 + i * 0.03;
      box(g, 0.012, 0.012, 0.005, X.chrome(), x, 0.024, 0.0);
      box(g, 0.018, 0.05, 0.009, M.aluDark(), x, 0.034, 0.0);
      finStack(g, 0.018, 0.034, 0.003, 6, M.alu(), x, 0.06, 0.0055, 'y');
      box(g, 0.01, 0.004, 0.0095, M.ledBlue(), x, 0.084, 0);
    }
    tube(g, [[0.15, 0.012, 0], [0.2, 0.01, 0.02], [0.24, 0.004, 0.08], [0.3, 0.004, 0.1]], 0.004, M.cable(), 12, 6);
  }
  return g;
}

// ---------- Halter ----------
const SHELF_LEVELS = [.13, .70, 1.27, 1.84];
const shelfX = i => i % 2 ? .232 : -.232;

function insertMiner(look, slot, count) {
  const stage = Q.lo || Q.mid || count > 4 ? 2 : count > 1 ? 1 : 0;
  const asset = glbAt('device',null,look,stage);
  if (!asset) return buildDevice(look,slot);
  slot.add(asset);
  return asset;
}

function shelfContent(root, items) {
  const { x, z } = new THREE.Box3().setFromObject(root, true).getSize(new THREE.Vector3());
  const [w, d] = PLACEABLE.shelf.size;
  root.scale.x *= w / x; root.scale.z *= d / z;
  const feeds = new Set();
  items.slice(0, PLACEABLE.shelf.slots).forEach((it, i) => {
    const look = PLACEABLE[it.id]?.look;
    if (!look) return;
    const anchor = root.getObjectByName('slot_' + i);
    const slot = new THREE.Group(); slot.userData = { shelfSlot: i, mount: true };
    if (anchor) slot.position.copy(root.worldToLocal(anchor.getWorldPosition(new THREE.Vector3())));
    else slot.position.set(shelfX(i), SHELF_LEVELS[Math.floor(i / 2)], 0);
    const miner = insertMiner(look,slot,items.length);
    if (miner.userData.asset) equipDevice(miner, look, items.length>4 || Q.lo ? 2 : 1);
    const size = new THREE.Box3().setFromObject(miner, true).getSize(new THREE.Vector3());
    miner.scale.multiplyScalar(Math.min(1, .41 / size.x, .405 / size.z));
    root.add(slot);
    const psu = miner.getObjectByName('Aufsatznetzteil'), socket = miner.getObjectByName('Netzeingang');
    if ((!psu && !socket) || Q.lo) return;
    const row = Math.floor(i/2), y = slot.position.y;
    if (!feeds.has(row)) {
      feeds.add(row);
      box(root,.14,.030,.057,M.black(),0,y,-.190,0,.002).name = 'Regalsteckleiste';
    }
    const end = psu ? new THREE.Vector3(.046,.055,.079) : new THREE.Vector3(0,.01,-.0135);
    root.worldToLocal((psu || socket).localToWorld(end));
    const x = i%2 ? .043 : -.043;
    fittedLead(root,[end.toArray(),[end.x,end.y,Math.min(end.z-.012,-.205)],[end.x*.73,y+.050,-.213],
      [x,y+.045,-.202],[x,y+.030,-.194]],.0036,M.cable());
  });
  if (feeds.size) box(root,.022,.041+Math.max(...feeds)*.57,.013,M.black(),0,.131,-.224,0,0);
  return root;
}

function rackDark(root) {
  root.traverse(n => {
    if (n.isMesh && (n.userData.led || n.material?.emissive?.getHex())) {
      n.material = M.black(); delete n.userData.led;
    }
  });
}

function rackMiner(look, slot, count) {
  const miner = insertMiner(look,slot,count);
  miner.scale.multiplyScalar(RACK_SCALE[look] ?? 1);
  rackDark(miner);
  return miner;
}

function glbHolder(type, items) {
  const asset = glbModel('holder', type);
  if (!asset) return null;
  if (type === 'shelf') return shelfContent(asset, items);
  if (type === 'container') {
    const hydro = asset.getObjectByName('hydro');
    if (!items.some(it => PLACEABLE[it.id]?.hydro)) hydro?.removeFromParent();
    else if (!hydro) return null;
    const beacon = asset.getObjectByName('led_warn');
    beacon?.traverse(n => { if (n.isMesh) n.material = items.length ? M.ledGreen() : M.ledAmber(); });
    return asset;
  }
  rackDark(asset);
  if (items.length) {
    // Schmale Statusplatine an der geöffneten Tür, hinter den einzelnen Lichtleitern.
    box(asset,.031,1.67,.010,M.black(),-.16,.18,.641,0,.001);
    for (const y of [.197,1.82]) box(asset,.026,.008,.047,M.steel(),-.16,y,.663,0,0);
  }
  const liquid = items.some(item => PLACEABLE[item.id]?.hydro);
  if (liquid) for (const sign of [-1,1]) {
    cyl(asset,.014,.014,1.66,M.steel(),sign*.215,1.00,.142,12);
    cyl(asset,.017,.017,.020,sign<0 ? M.hose() : M.hoseRed(),sign*.215,1.825,.142,12);
  }
  for (const [i, item] of items.entries()) {
    const look = PLACEABLE[item.id]?.look, slot = asset.getObjectByName('slot_' + i);
    if (!slot || !look) return null;
    const miner = rackMiner(look, slot, items.length);
    const y = slot.position.y;
    box(asset, liquid ? .390 : .482, .004, 1.040, M.steel(), 0, y-.004, -.102, 0, 0).name = 'Einschubboden';
    if (liquid) box(asset,.49,.010,.025,M.steel(),0,y-.014,-.611,0,0);
    box(asset, .482, .049, .007, M.darkMetal(), 0, y-.004, .415, 0, .001);
    if (!Q.lo) {
      const rear = new THREE.Box3().setFromObject(miner, true).min.z;
      fittedLead(asset, [[.028,y+.056,rear],[.028,y+.056,rear-.025],
        [.112,y+.020,rear-.083],[.168,y+.026,-.588],[.168,y+.044,-.648]], .0045, M.cable());
      if (look === 'hydro') for (const sign of [-1,1]) {
        const x = sign*.044*miner.scale.x, portY = y+.098*miner.scale.y;
        const portZ = slot.position.z+.205*miner.scale.z;
        fittedLead(asset,[[x,portY,portZ],[x,portY,portZ+.025],
          [sign*.105,portY-.033,.110],[sign*.178,portY-.011,.142],[sign*.212,portY,.142]],
        .0075,sign<0 ? M.hose() : M.hoseRed());
      }
    }
  }
  return fitsFootprint(new THREE.Box3().setFromObject(asset, true), PLACEABLE[type].size) ? asset : null;
}

export function buildHolder(type, items = []) {
  const asset = glbHolder(type, items);
  if (asset) return asset;
  const root = new THREE.Group();
  if (type === 'shelf') {
    const W = 0.96, D = 0.46, H = 2, up = X.blueUp();
    for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) { box(root, 0.032, H, 0.032, up, x, 0, z); if (!Q.lo) box(root, 0.05, 0.008, 0.05, M.darkMetal(), x, 0, z); }
    for (const top of SHELF_LEVELS) { const y = top - .022; box(root, W, 0.022, D, mat('shelfBoard', { color: 0xc8b896, roughness: 0.8 }), 0, y, 0); box(root, W + 0.03, 0.04, 0.012, X.orange(), 0, y - 0.015, D / 2 + 0.012); box(root, W + 0.03, 0.04, 0.012, X.orange(), 0, y - 0.015, -D / 2 - 0.012); }
    if (!Q.lo) { rod(root, [-W / 2, 0.1, -D / 2], [W / 2, 1.38, -D / 2], 0.004, M.steel()); rod(root, [W / 2, 0.1, -D / 2], [-W / 2, 1.38, -D / 2], 0.004, M.steel()); }
    return shelfContent(root, items);
  } else if (type === 'rack') {
    // Offenes Mining-Rack: Pfosten mit Lochraster, Böden, PDU, Switch, Kabel
    const W = 0.62, D = 1.1, H = 2.0, rk = X.rack();
    box(root, W, 0.06, D, rk, 0, 0.02, 0);
    if (!Q.lo) for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { cyl(root, 0.022, 0.022, 0.02, M.rubber(), a * (W / 2 - 0.05), 0.012, b * (D / 2 - 0.06), 14, 'x'); box(root, 0.02, 0.012, 0.03, M.steel(), a * (W / 2 - 0.05), 0.01, b * (D / 2 - 0.06)); }
    box(root, W, 0.03, D, rk, 0, H - 0.03, 0);
    for (const x of [-W / 2 + 0.018, W / 2 - 0.018]) for (const z of [-D / 2 + 0.02, D / 2 - 0.02]) { box(root, 0.036, H, 0.04, rk, x, 0, z); boxC(root, 0.002, H - 0.12, 0.022, M.perforated(), x + (x > 0 ? -0.019 : 0.019), H / 2, z, 0); }
    for (const x of [-W / 2 + 0.018, W / 2 - 0.018]) for (const y of [0.4, 1.2]) box(root, 0.03, 0.03, D - 0.06, rk, x, y, 0);
    const levels = Array.from({ length: 12 }, (_, i) => .166 + i * .145);
    for (const y of levels) box(root, W - 0.05, 0.012, D - 0.05, rk, 0, y - 0.015, 0);
    for (const x of [-.22, -.11, 0, .11, .22]) box(root, .014, 1.91, .016, rk, x, .06, .48);
    for (let i = 0; i < 13; i++) box(root, .54, .011, .018, rk, 0, .085 + i * .145, .48);
    // Switch oben
    box(root, W - 0.08, 0.044, 0.3, X.caseBlack(), 0, H - 0.075, -0.33);
    if (!Q.lo) for (let i = 0; i < 12; i++) box(root, 0.014, 0.012, 0.004, M.black(), -0.2 + i * 0.036, H - 0.06, -0.482);
    // PDU an der Rückseite
    box(root, 0.06, H - 0.3, 0.05, X.caseBlack(), W / 2 - 0.07, 0.15, -D / 2 + 0.06);
    if (!Q.lo) for (let i = 0; i < 12; i++) box(root, 0.04, 0.03, 0.004, M.black(), W / 2 - 0.07, 0.25 + i * 0.13, -D / 2 + 0.086);
    items.slice(0, levels.length).forEach((it, i) => {
      const look = PLACEABLE[it.id]?.look;
      if (look) rackMiner(look, root,items.length).position.set(0, levels[i], -.1);
    });
  } else if (type === 'container') {
    const L = 12.2, W = 2.44, H = 2.9;
    const shell = mat('containerShell', { color: 0x2f6f73, roughness: 0.55, metalness: 0.5 });
    const corr = mat('containerCorr', { color: 0x2b6669, roughness: 0.5, metalness: 0.5 });
    box(root, L, H, W, shell, 0, 0.1, 0);
    // Wellblech-Rippen
    for (let x = -L / 2 + 0.2; x < L / 2 - 0.1; x += 0.3) { box(root, 0.12, H - 0.25, 0.04, corr, x, 0.22, W / 2, 0, 0); box(root, 0.12, H - 0.25, 0.04, corr, x, 0.22, -W / 2, 0, 0); }
    for (let z = -W / 2 + 0.25; z < W / 2 - 0.15; z += 0.3) box(root, 0.04, H - 0.25, 0.12, corr, -L / 2, 0.22, z, 0, 0);
    // Rahmen + Eckbeschläge mit Langlöchern
    for (const z of [-W / 2, W / 2]) { box(root, L, 0.16, 0.12, M.darkMetal(), 0, 0.02, z); box(root, L, 0.12, 0.12, M.darkMetal(), 0, H - 0.04, z); }
    for (const x of [-L / 2 + 0.1, L / 2 - 0.1]) for (const z of [-W / 2 + 0.08, W / 2 - 0.08]) for (const y of [0, H - 0.08]) {
      box(root, 0.2, 0.18, 0.2, M.darkMetal(), x, y, z);
      if (!Q.lo) box(root, 0.09, 0.05, 0.01, M.black(), x, y + 0.065, z + (z > 0 ? 0.1 : -0.1));
    }
    const hydro = items.some((it) => PLACEABLE[it.id]?.hydro);
    if (!hydro) for (let i = 0; i < 10; i++) { const f = fan(root, 0.28, { n: 7, square: true, frame: M.darkMetal(), depth: 0.06, grill: 'dark' }); f.position.set(-L / 2 + 0.9 + i * 1.15, 1.6, W / 2 + 0.06); }
    else {
      // Trockenkühler auf dem Dach
      box(root, L * 0.8, 0.6, W * 0.9, M.darkMetal(), 0, H + 0.1, 0);
      finStack(root, L * 0.78, 0.4, 0.02, 120, M.alu(), 0, H + 0.4, W * 0.45 + 0.012, 'x');
      for (let i = 0; i < 6; i++) { const f = fan(root, 0.38, { n: 7, frame: M.black(), depth: 0.06, grill: 'dark' }); f.position.set(-L * 0.33 + i * (L * 0.66 / 5), H + 0.72, 0); f.rotation.x = -Math.PI / 2; }
      for (const [dx, m] of [[0.6, M.hose()], [0.9, M.hoseRed()]]) tube(root, [[L / 2 - dx, 0.3, W / 2 + 0.1], [L / 2 - dx, H * 0.6, W / 2 + 0.16], [L / 2 - dx, H + 0.2, W / 2 + 0.1], [L / 2 - dx, H + 0.3, W * 0.3]], 0.08, m, 16, 10);
    }
    // Doppeltür mit Verriegelungsstangen
    for (const zz of [-W / 4, W / 4]) {
      box(root, 0.05, H - 0.3, W / 2 - 0.06, M.darkMetal(), L / 2 + 0.03, 0.2, zz);
      for (const dz of [-0.3, 0.3]) {
        cyl(root, 0.022, 0.022, H - 0.4, M.steel(), L / 2 + 0.08, H / 2 + 0.05, zz + dz, 12);
        if (!Q.lo) { box(root, 0.04, 0.06, 0.06, M.steel(), L / 2 + 0.07, 0.25, zz + dz); box(root, 0.04, 0.06, 0.06, M.steel(), L / 2 + 0.07, H - 0.2, zz + dz); }
        box(root, 0.04, 0.03, 0.3, X.orange(), L / 2 + 0.11, 1.05, zz + dz + 0.13);
      }
    }
    // Status-Leiste, Typenschild, Treppe
    box(root, L * 0.9, 0.06, 0.02, items.length ? M.ledGreen() : M.ledAmber(), 0, H - 0.25, W / 2 + 0.05);
    plane(root, 2.0, 0.5, labelMat('contLbl', 512, 128, (c, w, h) => { c.fillStyle = '#f2f2f2'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffb000'; c.fillRect(0, 0, 18, h); c.fillStyle = '#1b1d22'; c.font = 'bold 64px Arial'; c.fillText('HASHWERK', 40, 70); c.font = '26px Arial'; c.fillText('HWKU 204471 · 45G1 · MAX GROSS 30.480 KG', 40, 110); }), L / 2 - 1.6, H - 0.5, -W / 2 - 0.022, 0, Math.PI);
    for (let i = 0; i < 3; i++) box(root, 0.3, 0.06, 0.9, M.perforated(), L / 2 + 0.3 + i * 0.25, i * 0.18 + 0.12, 0);
    for (const s of [-1, 1]) rod(root, [L / 2 + 0.25, 0, s * 0.45], [L / 2 + 0.9, 0.5, s * 0.45], 0.02, M.steel());
  }
  return root;
}

// ---------- Kühlung & Deko ----------
export function buildCooling(type) {
  const asset = glbModel('cooling', type);
  if (asset) {
    if (type === 'splitac' && !asset.getObjectByName('led_ok')) {
      const diode = cyl(asset, .004, .0045, .003, M.ledGreen(), .382, .513, .206, 10, 'z');
      diode.name = 'led_ok';
    }
    return asset;
  }
  const root = new THREE.Group();
  if (type === 'fan') {
    // Standventilator: gedrehter Fuß, Teleskop-Stange, Motorgehäuse, Drahtkorb
    lathe(root, [[0, 0], [0.19, 0], [0.19, 0.012], [0.17, 0.03], [0.06, 0.05], [0.03, 0.06], [0, 0.06]], M.white(), 0, 0, 0, 40);
    for (let i = 0; i < 3; i++) box(root, 0.022, 0.008, 0.016, i === 1 ? M.ledBlue() : M.offwhite(), -0.03 + i * 0.03, 0.04, 0.12, 0, 0.003);
    cyl(root, 0.016, 0.016, 0.6, M.white(), 0, 0.36, 0, 16);
    cyl(root, 0.011, 0.011, 0.42, X.chrome(), 0, 0.84, 0, 14);
    cyl(root, 0.02, 0.02, 0.03, M.offwhite(), 0, 0.66, 0, 16);
    const head = new THREE.Group(); head.position.set(0, 1.05, 0.04); root.add(head);
    const mot = lathe(head, [[0, -0.11], [0.05, -0.1], [0.065, -0.06], [0.065, -0.02], [0.04, 0], [0, 0]], M.white(), 0, 0, 0, 28); mot.rotation.x = Math.PI / 2; mot.position.z = -0.01;
    box(head, 0.03, 0.06, 0.04, M.white(), 0, -0.09, -0.06);
    head.add(new THREE.Mesh(ringGeo(0.2, 0.215, 0.05), M.white()));
    addGrill(head, 0.205, 0.03, M.white()); addGrill(head, 0.205, -0.03, M.white());
    fan(head, 0.18, { n: 5, blade: M.fanBladeWhite(), frame: M.white(), depth: 0.025, frameless: true, wide: 1.5, hub: M.offwhite() });
  } else if (type === 'mobileac') {
    box(root, 0.45, 0.76, 0.36, M.white(), 0, 0.03, 0, 0, 0.04);
    for (let i = 0; i < 6; i++) { const s = box(root, 0.36, 0.008, 0.03, M.offwhite(), 0, 0.52 + i * 0.035, 0.175, 0, 0.003); s.rotation.x = -0.4; }
    box(root, 0.38, 0.24, 0.01, mat('acPanel', { color: 0xd5d8dc, roughness: 0.5 }), 0, 0.15, 0.18, 0, 0.004);
    box(root, 0.14, 0.05, 0.006, M.screen(), 0.08, 0.68, 0.18, 0, 0.002);
    for (let i = 0; i < 3; i++) cyl(root, 0.009, 0.009, 0.006, M.offwhite(), -0.12 + i * 0.03, 0.705, 0.182, 14, 'z');
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { cyl(root, 0.025, 0.025, 0.02, M.rubber(), a * 0.17, 0.025, b * 0.13, 16, 'x'); box(root, 0.03, 0.01, 0.04, M.offwhite(), a * 0.17, 0.045, b * 0.13); }
    const hm = mat('hoseGrey', { color: 0xbfc3c7, roughness: 0.7 });
    cyl(root, 0.075, 0.075, 0.04, hm, 0, 0.6, -0.2, 20, 'z');
    tube(root, [[0, 0.6, -0.2], [0, 0.66, -0.35], [0, 0.95, -0.42], [0, 1.25, -0.45]], 0.065, hm, 24, 14);
    if (!Q.lo) { const cv = new THREE.CatmullRomCurve3([[0, 0.6, -0.2], [0, 0.66, -0.35], [0, 0.95, -0.42], [0, 1.25, -0.45]].map(V3)); for (let i = 1; i < 16; i++) { const k = i / 16, t = new THREE.Mesh(torusGeo(0.066, 0.006, 24, 4), hm); t.position.copy(cv.getPointAt(k)); t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), cv.getTangentAt(k)); root.add(t); } }
  } else if (type === 'splitac') {
    box(root, 0.9, 0.08, 0.36, M.offwhite(), 0, 0, 0, 0, 0.02);
    box(root, 0.9, 1.62, 0.36, M.white(), 0, 0.08, 0, 0, 0.05);
    for (let i = 0; i < 12; i++) { const s = box(root, 0.78, 0.01, 0.04, M.offwhite(), 0, 0.98 + i * 0.045, 0.175, 0, 0.004); s.rotation.x = -0.35; }
    box(root, 0.7, 0.55, 0.012, mat('acGrid', { map: M.perforated().map, color: 0xffffff, roughness: 0.6 }), 0, 0.2, 0.18, 0, 0.004);
    box(root, 0.2, 0.07, 0.006, M.screen(), 0, 0.82, 0.181, 0, 0.003);
    box(root, 0.02, 0.02, 0.006, M.ledGreen(), 0.16, 0.84, 0.182, 0, 0.002);
  } else if (type === 'indfan') {
    const fr = M.darkMetal();
    box(root, 0.95, 0.06, 0.45, fr, 0, 0, 0);
    for (const s of [-1, 1]) { box(root, 0.06, 0.6, 0.08, fr, s * 0.47, 0.04, 0); cyl(root, 0.03, 0.03, 0.06, M.steel(), s * 0.45, 0.55, 0, 16, 'x'); for (const z of [-0.18, 0.18]) cyl(root, 0.035, 0.035, 0.03, M.rubber(), s * 0.4, 0.015, z, 16); }
    const f = fan(root, 0.42, { n: 5, square: true, frame: fr, depth: 0.3, grill: 'dark', wide: 1.3, blade: mat('indBlade', { color: 0x8d949c, roughness: 0.4, metalness: 0.8, side: THREE.DoubleSide }) });
    f.position.set(0, 0.55, 0);
    addGrill(f, 0.43, -0.152, X.wireDark());
    box(root, 0.12, 0.08, 0.06, M.black(), 0.3, 0.06, 0.2); cyl(root, 0.02, 0.02, 0.02, M.ledRed(), 0.3, 0.1, 0.235, 14, 'z');
  } else if (type === 'evap') {
    const body = mat('evapBody', { color: 0xd9dcd2, roughness: 0.6 }), pad = mat('evapPad', { color: 0xc7a86a, roughness: 0.9 });
    box(root, 1.4, 1.5, 0.9, body, 0, 0.06, 0, 0, 0.05);
    for (const [x, z] of [[0, 0.455], [0, -0.455]]) { box(root, 1.2, 1.1, 0.02, pad, x, 0.24, z, 0, 0.005); if (!Q.lo) for (let i = 0; i < 9; i++) box(root, 0.012, 1.1, 0.025, body, -0.56 + i * 0.14, 0.24, z, 0, 0.004); }
    box(root, 0.02, 1.1, 0.7, pad, 0.705, 0.24, 0, 0, 0.005);
    const f = fan(root, 0.4, { n: 6, frame: M.darkMetal(), depth: 0.1, grill: 'dark' }); f.position.set(0, 1.6, 0); f.rotation.x = -Math.PI / 2;
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) cyl(root, 0.035, 0.035, 0.03, M.rubber(), a * 0.62, 0.035, b * 0.38, 16, 'x');
    box(root, 0.06, 0.3, 0.01, mat('evapGauge', { color: 0x6fb7e8, roughness: 0.2, transparent: true, opacity: 0.7 }), -0.6, 0.3, 0.462, 0, 0.003);
  } else if (type === 'crac') {
    const body = mat('cracBody', { color: 0xcfd3d8, roughness: 0.45, metalness: 0.3 });
    box(root, 1.9, 0.08, 0.9, M.darkMetal(), 0, 0, 0, 0, 0.01);
    box(root, 1.9, 1.92, 0.9, body, 0, 0.08, 0, 0, 0.02);
    for (let i = 0; i < 3; i++) {
      const x = -0.62 + i * 0.62;
      box(root, 0.58, 1.5, 0.012, M.perforated(), x, 0.16, 0.452, 0, 0.004);
      box(root, 0.02, 0.18, 0.03, X.chrome(), x + 0.24, 0.9, 0.465, 0, 0.006);
    }
    box(root, 0.3, 0.18, 0.01, M.screen(), 0.6, 1.72, 0.456, 0, 0.004);
    box(root, 0.04, 0.04, 0.01, M.ledGreen(), -0.7, 1.75, 0.456, 0, 0.004);
    plane(root, 0.36, 0.12, stickerMat('cracLbl', 'POLARIS CRAC', 'Kälteleistung 45 kW|R-32 · 400V 3~', '#2a6fd6'), -0.3, 1.78, 0.457);
  }
  return root;
}
function leafGeo(len, wid) {
  return cached(`leaf|${len}|${wid}`, () => {
    const g = new THREE.PlaneGeometry(wid, len, 2, Q.lo ? 3 : 8); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) + len / 2, t = y / len; const taper = Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.95)) * 0.9 + 0.1; p.setXYZ(i, x * taper, y * (1 - t * 0.15), -t * t * len * 0.45 + Math.abs(x * taper) * 0.35); }
    g.computeVertexNormals(); return g;
  });
}
// Die Welt setzt den Roboter getrennt von der Ladestation ein.
function buildRobi(root) {
  const body = mat('robiBody', { color: 0xf2b134, roughness: 0.5, metalness: 0.1 }), dark = mat('robiDark', { color: 0x2b2f36, roughness: 0.7 }), glow = mat('robiEye', { color: 0x7fe3ff, emissive: 0x3ab8ff, emissiveIntensity: 1.2 });
  box(root, 0.5, 0.42, 0.44, dark, -0.24, 0.21, 0); // Garage
  box(root, 0.5, 0.03, 0.46, body, -0.24, 0.435, 0);
  for (let i = 0; i < 4; i++) box(root, 0.06, 0.012, 0.012, body, -0.4 + i * 0.1, 0.36, 0.225);
  box(root, 0.07, 0.07, 0.01, glow, -0.04, 0.33, 0.225); // Ladeanzeige
  box(root, 0.46, 0.012, 0.4, mat('robiPad', { color: 0x3a3f48, roughness: 0.9 }), 0.24, 0.006, 0); // Ladefläche – der Roboter selbst ist ein eigenes Teil (buildRobiBot), damit die Welt ihn fahren lassen kann
}
export function buildRobiBot() {
  const asset = glbModel('robot', 'robi');
  const bot = asset?.getObjectByName('bot');
  if (bot) {
    bot.removeFromParent();
    bot.position.set(0, 0, 0);
    bot.userData.asset = asset.userData.asset;
    return bot;
  }
  const body = mat('robiBody', { color: 0xf2b134, roughness: 0.5, metalness: 0.1 }), dark = mat('robiDark', { color: 0x2b2f36, roughness: 0.7 }), glow = mat('robiEye', { color: 0x7fe3ff, emissive: 0x3ab8ff, emissiveIntensity: 1.2 });
  const r = new THREE.Group(); r.name = 'robo';
  cyl(r, 0.13, 0.14, 0.16, body, 0, 0.13, 0, 24);
  sph(r, 0.11, mat('robiDome', { color: 0xd8e6f0, roughness: 0.2, metalness: 0.3 }), 0, 0.22, 0, 1, 0.75, 1);
  for (const x of [-0.05, 0.05]) sph(r, 0.018, glow, x, 0.24, 0.095);
  for (const z of [-0.11, 0.11]) cyl(r, 0.05, 0.05, 0.03, dark, 0, 0.05, z, 16, 'z');
  rod(r, [0.1, 0.17, 0], [0.18, 0.2, 0.06], 0.012, dark); box(r, 0.04, 0.025, 0.06, body, 0.19, 0.2, 0.07); // Arm mit USB-Stick
  cyl(r, 0.005, 0.005, 0.12, dark, 0, 0.33, -0.04, 6); sph(r, 0.015, glow, 0, 0.395, -0.04);
  return r;
}
function arcadeScreen(glb = false) {
  const screen = labelMat(glb ? 'arcadeScrGLB' : 'arcadeScr', 256, 220, (g, w, h) => {
    g.fillStyle = '#05050f'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.font = 'bold 60px Arial';
    g.fillStyle = '#ffd400'; g.fillText('BLOCK', w / 2, 80);
    g.fillStyle = '#ff3d7f'; g.fillText('BUSTER', w / 2, 150);
    g.fillStyle = '#5dff9c'; g.font = '18px Arial'; g.fillText('INSERT COIN', w / 2, 200);
    g.fillStyle = 'rgba(0,0,0,.19)'; for (let y = 1; y < h; y += 3) g.fillRect(0,y,w,1);
  }, 1.2);
  // Im GLB liegt V=0 an der Oberkante, bei der prozeduralen Plane unten.
  screen.map.flipY = !glb;
  screen.vertexColors = glb;
  screen.defaultAttributeValues = { color: [1,1,1] };
  return screen;
}
export function buildDecor(type) {
  const asset = glbModel(type === 'robi' ? 'robot' : PLACEABLE[type]?.kind === 'betrieb' ? 'betrieb' : 'decor', type);
  if (asset) {
    if (type === 'robi') asset.getObjectByName('bot')?.removeFromParent();
    if (type === 'arcade') asset.traverse(node => {
      if (node.isMesh && node.material.name === 'bildschirm') node.material = arcadeScreen(true);
    });
    return asset;
  }
  const root = new THREE.Group();
  if (type === 'robi') { buildRobi(root); return root; }
  if (type === 'plant') {
    lathe(root, [[0, 0], [0.095, 0], [0.1, 0.01], [0.128, 0.23], [0.142, 0.235], [0.142, 0.27], [0.12, 0.27], [0.116, 0.24], [0, 0.24]], X.terracotta(), 0, 0, 0, 32);
    disc(root, 0.117, X.soil(), 0, 0.245, 0, 'y');
    for (let i = 0; i < 16; i++) {
      const a = i * 2.39996, big = i < 10;
      const l = new THREE.Mesh(leafGeo(big ? 0.5 + (i % 3) * 0.08 : 0.34, big ? 0.075 : 0.06), i % 3 ? X.leaf() : X.leafDark());
      l.position.set(Math.cos(a) * 0.03, 0.24, Math.sin(a) * 0.03); l.rotation.order = 'YXZ'; l.rotation.set(-(0.2 + (i % 4) * 0.14), -a - Math.PI / 2, 0); root.add(l);
    }
  } else if (type === 'lamp') {
    lathe(root, [[0, 0], [0.15, 0], [0.15, 0.012], [0.12, 0.03], [0.02, 0.04], [0, 0.04]], M.black(), 0, 0, 0, 36);
    cyl(root, 0.011, 0.011, 1.4, M.black(), 0, 0.74, 0, 12);
    cyl(root, 0.02, 0.02, 0.05, X.brass(), 0, 1.44, 0, 16);
    sph(root, 0.04, M.ledWhite(), 0, 1.5, 0, 1, 1.3, 1);
    lathe(root, [[0.205, 1.42], [0.2, 1.43], [0.125, 1.67], [0.12, 1.68]], M.lampShade(), 0, 0, 0, 40);
    const tr = new THREE.Mesh(torusGeo(0.205, 0.005, 40, 5), X.brass()); tr.rotation.x = Math.PI / 2; tr.position.y = 1.42; root.add(tr);
  } else if (type === 'sofa') {
    const fab = mat('sofaFab', { color: 0x3a3f5c, roughness: 0.95 }), cush = mat('cushion', { color: 0x5560a0, roughness: 0.95 });
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) cyl(root, 0.022, 0.016, 0.08, mat('sofaFoot', { color: 0x6b4a2b, roughness: 0.6 }), a * 0.62, 0.04, b * 0.34, 12);
    soft(root, 1.4, 0.26, 0.85, fab, 0, 0.08, 0, 0.06);
    soft(root, 1.4, 0.5, 0.22, fab, 0, 0.28, -0.32, 0.08);
    for (const s of [-1, 1]) soft(root, 0.2, 0.32, 0.85, fab, s * 0.6, 0.28, 0, 0.08);
    for (const s of [-1, 1]) { soft(root, 0.5, 0.14, 0.62, cush, s * 0.26, 0.33, 0.06, 0.06); const b = soft(root, 0.5, 0.42, 0.14, cush, s * 0.26, 0.42, -0.2, 0.065); b.rotation.x = -0.18; }
    const p = soft(root, 0.3, 0.3, 0.1, mat('pillowYel', { color: 0xe8b23c, roughness: 0.95 }), 0.42, 0.45, -0.1, 0.045); p.rotation.set(-0.3, -0.3, 0.15);
  } else if (type === 'neon') {
    box(root, 0.5, 0.04, 0.3, M.black(), 0, 0, 0, 0, 0.012); cyl(root, 0.02, 0.02, 0.88, M.black(), 0, 0.46, 0, 12);
    const t = labelMat('neonHodl', 512, 220, (g, w, h) => { g.fillStyle = '#08020a'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#ff3df0'; g.shadowBlur = 30; g.strokeStyle = '#ff9bf7'; g.lineWidth = 10; g.font = 'bold 150px Arial'; g.strokeText('HODL', w / 2, h / 2); g.shadowBlur = 0; g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeText('HODL', w / 2, h / 2); }, 2.2);
    plane(root, 0.9, 0.38, t, 0, 1.12, 0.012);
    box(root, 0.94, 0.42, 0.024, X.acrylic(), 0, 0.91, 0, 0, 0.01);
    box(root, 0.96, 0.44, 0.012, M.black(), 0, 0.9, -0.016, 0, 0.005);
  } else if (type === 'aquarium') {
    const cab = mat('aqCab', { color: 0x2b2b2b, roughness: 0.6 });
    box(root, 0.95, 0.7, 0.42, cab, 0, 0, 0);
    for (const s of [-1, 1]) { box(root, 0.45, 0.6, 0.01, mat('aqDoor', { color: 0x333333, roughness: 0.4 }), s * 0.235, 0.05, 0.212, 0, 0.004); box(root, 0.012, 0.1, 0.02, X.chrome(), s * 0.03, 0.36, 0.22, 0, 0.004); }
    box(root, 0.9, 0.5, 0.38, X.glassTank(), 0, 0.71, 0, 0, 0.004);
    box(root, 0.88, 0.42, 0.36, M.water(), 0, 0.75, 0, 0, 0.002);
    box(root, 0.92, 0.025, 0.4, M.black(), 0, 0.7, 0, 0, 0.006);
    box(root, 0.94, 0.05, 0.41, M.black(), 0, 1.2, 0, 0, 0.01);
    box(root, 0.86, 0.04, 0.34, X.sand(), 0, 0.725, 0, 0, 0.01);
    box(root, 0.8, 0.02, 0.02, M.ledBlue(), 0, 1.19, 0.17);
    for (let i = 0; i < 4; i++) sph(root, 0.04 + (i % 2) * 0.02, X.stone(), -0.3 + i * 0.2, 0.77, -0.08 + (i % 3) * 0.05, 1.3, 0.7, 1);
    for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(leafGeo(0.25 + (i % 3) * 0.05, 0.03), X.leaf()); l.position.set(-0.36 + i * 0.13, 0.75, -0.12); l.rotation.set(-0.15, i * 1.3, 0); root.add(l); }
    for (let i = 0; i < 5; i++) {
      const fm = mat('fish' + (i % 2), { color: i % 2 ? 0xff8a00 : 0xffd400, emissive: i % 2 ? 0x552200 : 0x554400 });
      const fx = -0.3 + i * 0.15, fy = 0.85 + (i % 3) * 0.1, fz = (i % 2 - 0.5) * 0.15;
      sph(root, 0.03, fm, fx, fy, fz, 1.8, 1, 0.55);
      const tail = new THREE.Mesh(cached('fishTail', () => new THREE.ConeGeometry(0.022, 0.035, 8)), fm); tail.position.set(fx - 0.06, fy, fz); tail.rotation.z = Math.PI / 2; tail.scale.set(1, 1, 0.3); root.add(tail);
    }
    box(root, 0.08, 0.16, 0.05, M.black(), 0.38, 0.8, -0.15, 0, 0.008);
  } else if (type === 'fridge') {
    const red = mat('fridgeBody', { color: 0xc8102e, roughness: 0.4, metalness: 0.3 });
    box(root, 0.5, 1.45, 0.45, red, 0, 0.04, 0, 0, 0.03);
    box(root, 0.5, 0.04, 0.42, M.black(), 0, 0, 0);
    box(root, 0.44, 1.18, 0.02, M.black(), 0, 0.12, 0.225, 0, 0.012);
    box(root, 0.4, 1.12, 0.01, mat('fridgeGlass', { color: 0x223344, emissive: 0x9fd8ff, emissiveIntensity: 0.6, transparent: true, opacity: 0.6, depthWrite: false }), 0, 0.15, 0.236, 0, 0.004);
    tube(root, [[0.2, 0.4, 0.25], [0.215, 0.42, 0.27], [0.215, 1.1, 0.27], [0.2, 1.12, 0.25]], 0.009, X.chrome(), 12, 8);
    plane(root, 0.42, 0.13, labelMat('fridgeLogo', 256, 80, (c, w, h) => { c.fillStyle = '#c8102e'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = 'italic bold 52px Arial'; c.textAlign = 'center'; c.fillText('Kühl!', w / 2, 58); }, 0.6), 0, 1.38, 0.227);
    for (let r = 0; r < 4; r++) {
      box(root, 0.4, 0.006, 0.36, X.wire(), 0, 0.26 + r * 0.29, 0.0, 0, 0);
      for (let c = 0; c < 4; c++) lathe(root, [[0, 0], [0.021, 0], [0.025, 0.01], [0.025, 0.105], [0.019, 0.12], [0, 0.12]], mat('can' + ((r + c) % 3), { color: [0x22aa44, 0x2266dd, 0xeeeeee][(r + c) % 3], metalness: 0.7, roughness: 0.3 }), -0.13 + c * 0.087, 0.27 + r * 0.29, 0.06, 14);
    }
  } else if (type === 'arcade') {
    // Klassischer Automat mit geschwungenen Seitenwangen
    const side = mat('arcadeBody', { color: 0x2a1a5e, roughness: 0.5 }), trim = mat('arcadeTrim', { color: 0xffd400, roughness: 0.4, emissive: 0x332200 });
    const prof = [[-0.3, 0], [0.3, 0], [0.3, 0.84], [0.36, 0.9], [0.18, 1.0], [0.22, 1.52], [0.3, 1.6], [0.3, 1.75], [-0.3, 1.75]];
    const sg = cached('arcSide', () => { const s = new THREE.Shape(); s.moveTo(...prof[0]); for (const p of prof.slice(1)) s.lineTo(...p); s.lineTo(...prof[0]); const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: !Q.lo, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 }); g.rotateY(-Math.PI / 2); return g; });
    for (const x of [-0.27, 0.3]) { const m = new THREE.Mesh(sg, side); m.position.x = x; root.add(m); }
    box(root, 0.54, 1.75, 0.5, side, 0, 0, -0.05, 0, 0.01);
    box(root, 0.54, 0.84, 0.02, side, 0, 0, 0.29, 0, 0.005); box(root, 0.54, 0.15, 0.1, M.black(), 0, 1.6, 0.25, 0, 0.008);
    const sc = plane(root, 0.46, 0.4, arcadeScreen(), 0, 1.25, 0.2, -0.08); sc.rotation.x = -0.08;
    const cp = box(root, 0.58, 0.05, 0.22, M.black(), 0, 0.9, 0.28, 0, 0.01); cp.rotation.x = 0.25;
    cyl(root, 0.007, 0.007, 0.06, X.chrome(), -0.13, 0.98, 0.3, 10); sph(root, 0.02, M.ledRed(), -0.13, 1.02, 0.3);
    for (let i = 0; i < 3; i++) cyl(root, 0.022, 0.022, 0.016, [M.ledRed(), M.ledBlue(), M.ledGreen2()][i], 0.03 + i * 0.065, 0.965, 0.31 - i * 0.004, 16);
    plane(root, 0.5, 0.12, labelMat('arcadeMarq', 256, 64, (g, w, h) => { g.fillStyle = '#1a0838'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff3df0'; g.font = 'bold 40px Arial'; g.textAlign = 'center'; g.fillText('ARCADE', w / 2, 46); }, 2), 0, 1.66, 0.305);
    box(root, 0.14, 0.2, 0.01, M.black(), 0, 0.35, 0.305, 0, 0.004);
    for (const s of [-1, 1]) box(root, 0.018, 0.04, 0.006, M.ledRed(), s * 0.03, 0.47, 0.31, 0, 0.002);
    box(root, 0.6, 0.012, 0.52, trim, 0, 1.75, -0.05, 0, 0.004);
  }
  return root;
}

// ---------- Baking & Instanzen (mit LOD) ----------
const templates = new Map();
const LOD_DIST = 5;
// Fern-Stufen (mid/lo): alles Undurchsichtige wird zu EINEM Mesh mit Farbe, Leuchten, Rauheit und Metall je Ecke
// (ein Draw-Call statt einem pro Material). Lüfter stehen dort still. In mid bleiben Etiketten (Textur) und blinkende LEDs
// eigene Meshes, in lo nehmen Etiketten ihre Durchschnittsfarbe an. Durchsichtiges und Doppelseitiges bleibt immer einzeln.
const BLINK = new Set(['ledGreen', 'ledGreen2', 'ledAmber', 'rgb']); // werden in World.update animiert
const statusMaterials = new Map();
const statusPeak = { ledGreen: 3.5, ledGreen2: 3, ledAmber: 2.7, ledRed: 4, ledBlue: 3 };
const statusNames=Object.keys(statusPeak);
const lightNames=[...statusNames,'rgb','ledWhite','lampShade','tube','screen'];
// Je Material ein Eintrag. Geräte-LEDs haben die eigene Spitzenhelligkeit sechs.
const lightSlots=[...lightNames,...statusNames];
function deviceLedMaterial(base) {
  if (!statusMaterials.has(base)) {
    const led = base.clone();
    led.emissiveIntensity = 6;
    led.userData.deviceLed = true;
    const peak = statusPeak[base.name];
    led.onBeforeRender = () => { led.emissiveIntensity = 6 * Math.min(1, base.emissiveIntensity / peak); };
    statusMaterials.set(base, led);
  }
  return statusMaterials.get(base);
}
const rackEmission = [[0, 0, 0], ...[0x3ddc84, 0xffc53d, 0xff4d4f].map(hex =>
  new THREE.Color(hex).multiplyScalar(6).toArray()), [.013, .045, .18]];
const rackRGB = rackEmission.map(rgb => 'vec3(' + rgb.map(c => c.toFixed(7)).join(',') + ')');
export const LOD_U = { power: { value: 1 }, time: { value: 0 } };
let _lodMat = null;
export function lodMat() {
  if (_lodMat) return _lodMat;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 });
  const lights=lightSlots.map(name=>M[name]()), values=new Float32Array(lights.length*4);
  const liveLights={get value() {
    for (let i=0;i<lights.length;i++) {
      const {emissive,emissiveIntensity}=lights[i];
      const duty=Math.min(1,emissiveIntensity/(statusPeak[lightSlots[i]]??1));
      const strength=i<lightNames.length?emissiveIntensity:6*duty;
      values[4*i]=emissive.r*strength; values[4*i+1]=emissive.g*strength;
      values[4*i+2]=emissive.b*strength; values[4*i+3]=duty;
    }
    return values;
  }};
  m.name = 'lodVC'; m.userData.shared = true;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPower = LOD_U.power;
    sh.uniforms.uRotorTime = LOD_U.time;
    sh.uniforms.uLiveLights=liveLights;
    // Bei Geräteinstanzen trägt instanceColor nur die Betriebsfarbe der Leuchtflächen.
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vRotor; uniform float uRotorTime;
      uniform float uPower; uniform vec4 uLiveLights[${lights.length}];
      attribute vec3 emis; attribute vec3 rm; varying vec3 vEmis; varying vec2 vRm;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vEmis = emis; vRm = rm.xy; vRotor = vec3(0.);
      #ifdef USE_INSTANCING_COLOR
        vColor.xyz = color.rgb;
        if (rm.z < 0.) {
          float phase = dot(instanceMatrix[3].xz, vec2(.71,.39));
          float running = float(instanceColor.g > .48 && instanceColor.r < .20 && uPower > .01);
          vRotor = vec3(rm.xy, 2. + mod(phase + running * uRotorTime * 9., 6.2831853));
          vRm = vec2(.54, .08);
        }
        if (emis.r < 0.0) {
          float slot = -emis.r - 1.0;
          float state = slot == 13.0 ? instanceColor.g : mod(floor(instanceColor.r / exp2(slot * 2.0)), 4.0);
          vEmis = vec3(0.0);
          if (slot == 12.0) vEmis = ${rackRGB[4]} * float(instanceColor.g == 1.0);
          else if (state == 1.0) vEmis = ${rackRGB[1]} * uLiveLights[${lightNames.indexOf('ledGreen')}].a;
          else if (state == 2.0) vEmis = ${rackRGB[2]} * uLiveLights[${lightNames.indexOf('ledAmber')}].a;
          else if (state == 3.0) vEmis = ${rackRGB[3]};
          vColor.xyz = color.rgb + vEmis * .13;
        } else if (dot(emis, emis) > 0.001) {
          vColor.xyz = instanceColor * 0.4;
          vEmis = instanceColor * 6.0 * float(max(instanceColor.r,instanceColor.g) > .05);
          if (instanceColor.g > .4) vEmis *= instanceColor.r > .85 ?
            uLiveLights[${lightNames.indexOf('ledAmber')}].a : uLiveLights[${lightNames.indexOf('ledGreen')}].a;
        }
        vEmis *= uPower;
      #else
        if (rm.z > 0.0) vEmis = uLiveLights[int(rm.z)-1].rgb;
        else vEmis *= uPower;
      #endif
    `);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vEmis;\nvarying vec2 vRm;\nvarying vec3 vRotor;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vRotor.z > 1.) {
          float r = dot(vRotor.xy, vRotor.xy);
          float angle = atan(vRotor.y, vRotor.x + .00001);
          float blade = .5 + .5 * cos(7. * angle + 4. * r + 3. * vRotor.z);
          float annulus = smoothstep(.055,.105,r) * (1.-smoothstep(.76,.97,r));
          diffuseColor.rgb *= .64 + 2.6 * blade * annulus;
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vRm.x;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vRm.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = vEmis;');
  };
  m.customProgramCacheKey = () => 'lodVC-Rotor';
  return (_lodMat = m);
}
// Durchschnittsfarbe einer Canvas-Textur (linear), einmal je Textur
const _avg = new WeakMap();
function texAvg(t) {
  if (_avg.has(t)) return _avg.get(t);
  const c = new THREE.Color(1, 1, 1), img = t.image;
  if (img?.data) {
    let r=0, g=0, b=0;
    for (let y=0;y<8;y++) for (let x=0;x<8;x++) {
      const p=4*(Math.floor((y+.5)*img.height/8)*img.width+Math.floor((x+.5)*img.width/8));
      r+=img.data[p]; g+=img.data[p+1]; b+=img.data[p+2];
    }
    c.setRGB(r/(64*255),g/(64*255),b/(64*255),t.colorSpace);
  } else try {
    if (img && img.width) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 8; const g = cv.getContext('2d'); g.drawImage(img, 0, 0, 8, 8);
      const d = g.getImageData(0, 0, 8, 8).data; let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; r += d[i] * a; gg += d[i + 1] * a; b += d[i + 2] * a; n += a; }
      if (n > 0) { c.setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace); }
    }
  } catch (e) { /* ohne Bilddaten: weiß */ }
  _avg.set(t, c); return c;
}
// Darf das Material in die Ein-Mesh-Fernstufe?
function mergeable(m, far) {
  if (!m || Array.isArray(m) || !m.isMeshStandardMaterial || m.visible === false || m.transparent || m.side !== THREE.FrontSide || m.alphaMap) return false;
  if (far === 'lo') return true;
  return !m.map && !m.emissiveMap && !BLINK.has(m.name);
}
// Blender darf Farben und Normalen normiert und verschachtelt speichern.
// mergeGeometries verlangt identische Typen und Kanäle in einem Materialstapel.
function mergeParts(parts) {
  const colored=parts.some(g=>g.hasAttribute('color'));
  for (const g of parts) {
    if (colored && !g.hasAttribute('color')) {
      g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(1),3));
    }
    for (const [name,attr] of Object.entries(g.attributes)) {
      const size=name==='color'?3:attr.itemSize;
      if (!attr.isInterleavedBufferAttribute && attr.array instanceof Float32Array && !attr.normalized && attr.itemSize===size) continue;
      const values=new Float32Array(attr.count*size);
      for (let i=0;i<attr.count;i++) for (let j=0;j<size;j++) values[i*size+j]=attr.getComponent(i,j);
      g.setAttribute(name,new THREE.BufferAttribute(values,size));
    }
  }
  return mergeGeometries(parts,false);
}
// Farbe/Leuchten/Rauheit/Metall des Materials als Ecken-Attribute an die Geometrie hängen
function paint(g, m) {
  const n = g.attributes.position.count, col = new Float32Array(n * 3), em = new Float32Array(n * 3), rm = new Float32Array(n * 3);
  const c = m.color.clone(); if (m.map) c.multiply(texAvg(m.map));
  const e = m.emissive?.clone().multiplyScalar(m.userData.deviceLed ? 6 : m.emissiveIntensity ?? 1) || new THREE.Color(0); if (m.emissiveMap) e.multiply(texAvg(m.emissiveMap));
  const ao=m.vertexColors && g.attributes.color;
  const light=(m.userData.deviceLed ? lightSlots.lastIndexOf(m.name) : lightNames.indexOf(m.name))+1;
  for (let i=0;i<n;i++) {
    col[i*3]=c.r*(ao?ao.getX(i):1); col[i*3+1]=c.g*(ao?ao.getY(i):1); col[i*3+2]=c.b*(ao?ao.getZ(i):1);
    e.toArray(em,i*3); rm[i*3]=m.roughness??.6; rm[i*3+1]=m.metalness??0; rm[i*3+2]=light;
  }
  g.deleteAttribute('uv');
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('emis', new THREE.BufferAttribute(em, 3)); g.setAttribute('rm', new THREE.BufferAttribute(rm, 3));
}
function ensureIndex(g) {
  if (g.index) return;
  const n = g.attributes.position.count, ix = n > 65535 ? new Uint32Array(n) : new Uint16Array(n);
  for (let i=0;i<n;i++) ix[i]=i;
  g.setIndex(new THREE.BufferAttribute(ix,1));
}
// Die Welt liefert bereits kollisionsgeprüfte und gedrehte Trassenstücke.
// Die Fassung bleibt auf der vorhandenen Mittellinie, auch nach einer Weltdrehung.
function cableSleeve(g) {
  const { tubularSegments: steps, radialSegments: sides, radius } = g.parameters;
  const p = g.attributes.position, centers = [], axes = [], lengths = [0];
  for (let j = 0; j <= steps; j++) {
    const start = j * (sides+1), c = new THREE.Vector3();
    for (let i = 0; i < sides; i++) {
      c.x += p.getX(start+i); c.y += p.getY(start+i); c.z += p.getZ(start+i);
    }
    c.divideScalar(sides); centers.push(c);
    axes.push(new THREE.Vector3().fromBufferAttribute(p,start).sub(c).normalize());
    if (j) lengths.push(lengths[j-1] + c.distanceTo(centers[j-1]));
  }
  const length = lengths[steps], h = Math.min(radius * 4, length * .18);
  if (h < 1e-5) return g.clone();
  const at = [...lengths, h*.44, h*.58, h, length-h, length-h*.58, length-h*.44].sort((a,b) => a-b);
  const radial = sides === 4 ? 4 : Math.max(8, sides);
  const pos = [], norm = [], indices = [];
  const c = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), tangent = new THREE.Vector3();
  let j = 0;
  for (let ring = 0; ring < at.length; ring++) {
    const d = at[ring];
    while (j < steps-1 && lengths[j+1] < d) j++;
    const t = (d-lengths[j]) / Math.max(1e-8, lengths[j+1]-lengths[j]);
    c.lerpVectors(centers[j], centers[j+1], t);
    tangent.subVectors(centers[j+1], centers[j]).normalize();
    right.lerpVectors(axes[j], axes[j+1], t);
    up.crossVectors(tangent, right).normalize(); right.crossVectors(up,tangent).normalize();
    const end = Math.min(d, length-d) / h;
    const r = radius * (end <= .45 ? 1.65 : end < .60 ? 1.32 : 1);
    for (let i = 0; i < radial; i++) {
      const a = i * 2*Math.PI/radial, ca = Math.cos(a), sa = Math.sin(a);
      const x = right.x*ca + up.x*sa, y = right.y*ca + up.y*sa, z = right.z*ca + up.z*sa;
      norm.push(x,y,z); pos.push(c.x+r*x,c.y+r*y,c.z+r*z);
      if (!ring) continue;
      const u = (ring-1)*radial+i, v = (ring-1)*radial+(i+1)%radial;
      indices.push(u,v,u+radial,v,v+radial,u+radial);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  out.setAttribute('normal',new THREE.Float32BufferAttribute(norm,3)); out.setIndex(indices);
  return out;
}

// Mehrere Teile mit verschiedenen Materialien als EIN Mesh (Material: lodMat), z. B. Kabel samt Steckdose. list: [[geometrie, material], …]
// Alle Teile mit Index: Index bleibt (Kabel-Röhren haben sonst fünfmal so viele Ecken)
export function vcGeometry(list) {
  const idx = list.every(([g]) => g.index);
  const gs=list.map(([g,m])=>{
    let q;
    if (m.name === 'powerCable' && g.type === 'TubeGeometry') {
      q = cableSleeve(g);
      if (!idx) { const indexed = q; q = indexed.toNonIndexed(); indexed.dispose(); }
    } else q = g.index && !idx ? g.toNonIndexed() : g.clone();
    const baked=m===_lodMat && q.hasAttribute('emis') && q.hasAttribute('rm');
    for (const k of Object.keys(q.attributes)) {
      if (!['position','normal','color'].includes(k) && !(baked && (k==='emis'||k==='rm'))) q.deleteAttribute(k);
    }
    if (!q.attributes.normal) q.computeVertexNormals();
    if (!baked) paint(q,m);
    return q;
  });
  const out=mergeParts(gs); gs.forEach(g=>g.dispose()); out.computeBoundingSphere(); return out;
}
// far: null (Nahstufe, Lüfter drehen sich) | 'mid' | 'lo'
function bake(root, far = null, key = '') {
  root.updateMatrixWorld(true);
  const asset = root.userData.asset;
  const bbox = new THREE.Box3().setFromObject(root, !!asset);
  const buckets = new Map(); const spins = [], mounts = [], vc = [];
  const device = /^(dev|rig|cool):/.test(key);
  const dustSites = [];
  if (!far && (device || key.startsWith('hold:'))) {
    const ray = new THREE.Raycaster(), hits = [], normal = new THREE.Vector3();
    ray.ray.direction.set(0,-1,0);
    for (const [x,z] of [[.38,.36],[.62,.45],[.49,.71]]) {
      ray.ray.origin.set(THREE.MathUtils.lerp(bbox.min.x,bbox.max.x,x),bbox.max.y+.01,THREE.MathUtils.lerp(bbox.min.z,bbox.max.z,z));
      hits.length = 0; ray.intersectObject(root,true,hits);
      const hit = hits[0];
      if (hit && normal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).y > .94) dustSites.push(hit.point);
    }
  }
  let ledPosition;
  const visit = (o, mounted = false) => {
    const mount = !far && o.userData.mount && !mounted;
    if (o.userData.spin && !far) {
      // Lokale Scheibenebene, auch bei gedrehten und gespiegelten Einbauplätzen.
      const bounds = new THREE.Box3(), inverse = o.matrixWorld.clone().invert();
      o.traverse(child => {
        if (!child.isMesh) return;
        const geo = child.geometry;
        if (!geo.boundingBox) geo.computeBoundingBox();
        bounds.union(geo.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, child.matrixWorld)));
      });
      if (!bounds.isEmpty()) o.userData.disc = [Math.min(bounds.max.x - bounds.min.x, bounds.max.y - bounds.min.y), bounds.max.z + .0004];
      if (mounted) return o.clone(true);
      spins.push({ obj: o, m: o.matrixWorld.clone() }); return;
    }
    if (o.isMesh) {
      const g = o.geometry.clone();
      const baked=o.material===_lodMat && g.hasAttribute('emis') && g.hasAttribute('rm');
      for (const k of Object.keys(g.attributes)) {
        if (!['position','normal','uv','color'].includes(k) && !(baked && (k==='emis'||k==='rm'))) g.deleteAttribute(k);
      }
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      ensureIndex(g);
      g.applyMatrix4(o.matrixWorld);
      if (device && Object.hasOwn(statusPeak, o.material.name)) {
        g.computeBoundingBox();
        const center = g.boundingBox.getCenter(new THREE.Vector3()), size = g.boundingBox.getSize(new THREE.Vector3());
        if (!ledPosition || o.material.name === 'ledGreen') ledPosition = center;
        // Flache LEDs behalten ihre Tiefe; runde Statuspunkte wachsen in allen Richtungen.
        const face = [size.x,size.y,size.z].sort((a,b) => b-a)[1];
        const factor = new THREE.Vector3(1,1,1);
        for (const axis of ['x','y','z']) if (size[axis] > 0 && size[axis] >= face*.8) factor[axis] = Math.max(1,.012 / size[axis]);
        g.applyMatrix4(new THREE.Matrix4().makeScale(factor.x,factor.y,factor.z)
          .setPosition(center.x*(1-factor.x), center.y*(1-factor.y), center.z*(1-factor.z)));
        o.material = deviceLedMaterial(o.material);
      }
      if (o.matrixWorld.determinant() < 0) {
        const index = g.index.array;
        for (let i = 0; i < index.length; i += 3) {
          const b = index[i + 1]; index[i + 1] = index[i + 2]; index[i + 2] = b;
        }
      }
      if (baked) { g.deleteAttribute('uv'); vc.push(g); }
      else if (far && mergeable(o.material, far)) { paint(g, o.material); vc.push(g); }
      else { if (!buckets.has(o.material)) buckets.set(o.material, []); buckets.get(o.material).push(g); }
    }
    const kept = [];
    for (const c of o.children) {
      const child = visit(c, mounted || mount);
      if (child) kept.push(child);
    }
    // Starre Bauteile kommen in dieselben Materialgruppen wie der Rahmen.
    // Einbauplätze und Rotoren behalten ihre lokalen Transformationen.
    if (!mount && (!mounted || (!kept.length && !o.userData.asset))) return;
    const obj = new THREE.Group();
    obj.name = o.name;
    obj.userData = { ...o.userData };
    obj.position.copy(o.position); obj.quaternion.copy(o.quaternion); obj.scale.copy(o.scale);
    if (kept.length) obj.add(...kept);
    if (!mount) return obj;
    mounts.push({ obj, m: o.matrixWorld.clone() });
  };
  visit(root);
  const meshes = [];
  if (far && vc.length && (device || key.startsWith('hold:'))) {
    const limit = far === 'mid' ? 4000 : 600;
    const count = parts => parts.reduce((sum,g) => sum + g.index.count/3,0);
    let remaining = limit;
    for (const list of buckets.values()) remaining -= count(list);
    if (count(vc) > remaining) {
      const body = [], lights = [];
      for (const g of vc) (g.attributes.rm.getZ(0) > 0 ? lights : body).push(g);
      if (body.length) {
        const merged = mergeParts(body), reduced = compactGeometry(merged, Math.max(24,remaining-count(lights)));
        ensureIndex(reduced);
        if (reduced !== merged) merged.dispose();
        for (const g of body) g.dispose();
        vc.length = 0; vc.push(reduced,...lights);
      }
    }
  }
  if (vc.length) { const merged = mergeParts(vc); merged.computeBoundingSphere(); merged.userData.shared = true; meshes.push({ geom: merged, mat: lodMat() }); vc.forEach((g) => g.dispose()); }
  for (const [m,gs] of buckets) {
    const merged=mergeParts(gs); merged.computeBoundingSphere(); merged.userData.shared=true;
    meshes.push({geom:merged,mat:m}); gs.forEach(g=>g.dispose());
  }
  const spinT = spins.map(({ obj, m }) => { obj.parent?.remove(obj); obj.position.set(0, 0, 0); obj.rotation.set(0, 0, 0); obj.scale.set(1, 1, 1); obj.updateMatrix(); obj.traverse((c) => { if (c.geometry) c.geometry.userData.shared = true; }); return { obj, m }; });
  return { asset, meshes, spins: spinT, mounts, bbox, far, ledPosition, dustSites };
}
// Fern-Stufen werfen keine Schatten (der Schattenpass zeichnet sonst jedes Gerät im Raum, auch außer Sicht)
function fromTemplate(t) {
  const g = new THREE.Group();
  if (t.asset) g.userData.asset = t.asset;
  for (const { geom, mat: m } of t.meshes) { const mesh = new THREE.Mesh(geom, m); mesh.castShadow = !t.far && !m.transparent; mesh.receiveShadow = true; g.add(mesh); }
  g.userData.fans = [];
  for (const { obj, m } of t.spins) { const c = obj.clone(true); m.decompose(c.position, c.quaternion, c.scale); g.add(c); g.userData.fans.push(c); }
  for (const { obj, m } of t.mounts) {
    const c = obj.clone(true);
    m.decompose(c.position, c.quaternion, c.scale);
    g.add(c);
    c.traverse(node => { if (node.userData.spin) g.userData.fans.push(node); });
  }
  return g;
}
export function instance(key, builder, { lod = true, dist = LOD_DIST } = {}) {
  let t = templates.get(key);
  if (!t) {
    Q.lo = Q.mid = false; const hi = bake(builder(), null, key);
    let lo = null, mid = null;
    if (lod) { try { Q.mid = true; mid = bake(builder(), 'mid', key); Q.mid = false; Q.lo = true; lo = bake(builder(), 'lo', key); } finally { Q.lo = Q.mid = false; } }
    t = { hi, mid, lo, uses: 0 }; templates.set(key, t);
  }
  t.uses++;
  const hi = fromTemplate(t.hi);
  if (!t.lo) { hi.userData.bbox = t.hi.bbox; hi.userData.tkey = key; return hi; }
  const mid = fromTemplate(t.mid), lo = fromTemplate(t.lo);
  const l = new THREE.LOD(); l.addLevel(hi, 0); l.addLevel(mid, dist); l.addLevel(lo, dist * 2.8);
  if (t.hi.asset) l.userData.asset = t.hi.asset;
  l.userData.ledPosition = t.hi.ledPosition;
  l.userData.dustSites = t.hi.dustSites;
  l.userData.fans = hi.userData.fans; l.userData.bbox = t.hi.bbox; l.userData.tkey = key; // nur die Nahstufe hat drehende Lüfter
  return l;
}
// Modell abmelden: Vorlagen mit wechselnder Bestückung (Rigs, Regale, Racks) werden freigegeben, sobald sie niemand mehr nutzt
// Die zuletzt freigegebenen bleiben eine Weile liegen (SPARE): zurück in die volle Halle heißt dann nicht alle Racks neu backen
const spare = [], SPARE = 24;
export function releaseModel(root) {
  const key = root?.userData?.tkey, t = key && templates.get(key); if (!t) return;
  root.userData.tkey = null; t.uses--;
  if (t.uses > 0 || !/^(rig|hold):/.test(key)) return;
  const i = spare.indexOf(key); if (i >= 0) spare.splice(i, 1);
  spare.push(key);
  while (spare.length > SPARE) {
    const k = spare.shift(), s = templates.get(k); if (!s || s.uses > 0) continue;
    templates.delete(k);
    // Nur die von dieser Vorlage gebackenen Geometrien gehören ihr.
    for (const b of [s.hi, s.mid, s.lo]) if (b) for (const { geom } of b.meshes) geom.dispose();
  }
}
// Teilbaum freigeben (GPU-Speicher): Geometrien, Materialien, Texturen – außer geteilten aus Caches (userData.shared);
// Modell-Vorlagen werden nur abgemeldet (releaseModel)
const TEX_KEYS = ['map', 'emissiveMap', 'alphaMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'bumpMap', 'lightMap', 'displacementMap', 'specularMap'];
export function disposeTree(root) {
  if (!root) return;
  root.traverse((o) => {
    if (o.userData.tkey) releaseModel(o);
    if (o.geometry && !o.geometry.userData.shared && !o.isSprite) o.geometry.dispose(); // Sprites teilen sich eine Geometrie in three.js
    for (const m of [].concat(o.material || [])) {
      if (m.userData.shared) continue;
      for (const k of TEX_KEYS) if (m[k]?.isTexture && !m[k].userData.shared) m[k].dispose();
      m.dispose();
    }
    if (o.isInstancedMesh || o.isLight) o.dispose();
  });
}

// Einzelteil im Kellerregal (Start: Deniz' alte Teile) – so verpackt, wie man sie aufhebt: Mainboard in der Antistatik-Tüte, CPU in der Schachtel
export function loosePartModel(type, id) {
  const root = new THREE.Group(), part = PART[id];
  if (type === 'mobo') {
    const board = glbModel('part','mobo');
    if (board) { board.position.y=.003; root.add(board); }
    else mobo(root, 0.3, 0.24, 0, 0.003, 0);
    const height = board ? new THREE.Box3().setFromObject(board,true).max.y+.002 : .032;
    box(root, 0.335, height, 0.285, libMaterial('folie'), 0, 0, 0.012, 0, 0.008);
    box(root, 0.335, 0.004, 0.07, libMaterial('folie'), 0, height, -0.1, 0, 0.002);
    const st = labelMat('esdSticker', 128, 96, (c, w, h) => { c.fillStyle = '#f2c21b'; c.fillRect(0, 0, w, h); c.strokeStyle = '#111'; c.lineWidth = 7; c.lineJoin = 'round'; c.beginPath(); c.moveTo(w / 2, 12); c.lineTo(w - 26, h - 14); c.lineTo(26, h - 14); c.closePath(); c.stroke(); c.fillStyle = '#111'; c.font = 'bold 22px Arial'; c.textAlign = 'center'; c.fillText('ESD', w / 2, h - 26); });
    box(root, 0.06, 0.002, 0.045, st, 0.115, height, 0.095, 0, 0);
  } else if (type === 'cpu') { // Boxed-Prozessor: blaue Schachtel mit Kühler drin
    const [brand, ...rest] = String(part?.name || 'CPU').split(' ');
    const lbl = labelMat('cpuBox_' + id, 256, 256, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#2a6fc4'); gr.addColorStop(1, '#0d356f'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 9; c.beginPath(); c.ellipse(w * 0.52, h * 0.58, w * 0.6, h * 0.15, -0.28, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = 'bold 46px Arial'; c.fillText(brand.toUpperCase(), w / 2, h * 0.36); c.font = 'bold 28px Arial'; c.fillText(rest.join(' '), w / 2, h * 0.6);
      c.fillStyle = 'rgba(255,255,255,.85)'; c.font = 'bold 19px Arial'; c.fillText('BOXED · MIT KÜHLER', w / 2, h * 0.88);
    });
    box(root, 0.13, 0.092, 0.13, lbl, 0, 0, 0, 0, 0.004);
  }
  else if (type === 'gpu') {
    const asset = glbGpu(part.look);
    if (asset) return asset;
    const m = gpuModel(root, part.look), L = part.look.len, T = 0.016 + 0.016 * part.look.slot;
    m.rotation.x = -Math.PI / 2; m.position.set(-L / 2, T / 2, 0.056);
  }
    else if (type === 'psu') {
      const supply = glbModel('part','psu');
      if (supply) return supply;
      psuBox(root, 0, 0, 0, 0.15, 0.086, 0.16, part.cap);
    }
  return root;
}
// Fundstücke (Erinnerungsstücke): kleine, liebevolle Einzelstücke; Unterkante y=0, Vorderseite +Z.
// display=true kippt flache Dinge zur Kamera (für das Bild auf der Fundkarte).
export function keepsakeModel(id, display = false) {
  const root = new THREE.Group(), inner = new THREE.Group(); root.add(inner); const g = inner;
  if (id === 'gameboy') {
    const shell = mat('kpGbShell', { color: 0xc9c5ba, roughness: 0.55 }), dark = mat('kpGbDark', { color: 0x3b3d4c, roughness: 0.45 }), pad = mat('kpGbPad', { color: 0x232328, roughness: 0.5 }), btn = mat('kpGbBtn', { color: 0x9b2556, roughness: 0.35 });
    box(g, 0.09, 0.026, 0.148, shell, 0, 0, 0, 0, 0.009);
    box(g, 0.074, 0.003, 0.066, dark, 0, 0.025, -0.032, 0, 0.004);
    const scr = labelMat('kpGbScreen', 128, 112, (c, w, h) => {
      c.fillStyle = '#9fae3e'; c.fillRect(0, 0, w, h); c.fillStyle = '#4a5a22';
      c.fillRect(0, 86, w, 26); for (let x = 0; x < w; x += 16) c.fillRect(x + 4, 80, 8, 6);
      c.fillRect(50, 56, 14, 24); c.fillRect(46, 50, 22, 8); c.fillRect(54, 44, 6, 6); // kleine Figur
      for (const [x, y] of [[92, 30], [104, 22], [20, 26]]) c.fillRect(x, y, 6, 6);
      c.font = 'bold 16px monospace'; c.fillText('HI 09999', 8, 18);
    }, 0.25);
    plane(g, 0.048, 0.042, scr, 0, 0.0286, -0.032, -Math.PI / 2);
    box(g, 0.026, 0.005, 0.0085, pad, -0.022, 0.0255, 0.03, 0, 0.002); box(g, 0.0085, 0.005, 0.026, pad, -0.022, 0.0255, 0.03, 0, 0.002);
    for (const [x, z] of [[0.033, 0.024], [0.019, 0.034]]) cyl(g, 0.0063, 0.0063, 0.006, btn, x, 0.027, z, 16);
    for (const x of [-0.009, 0.006]) box(g, 0.012, 0.0025, 0.0038, pad, x, 0.0255, 0.058, 0.45, 0.0015);
    for (let i = 0; i < 5; i++) box(g, 0.0022, 0.0012, 0.016, dark, 0.02 + i * 0.0045, 0.0257, 0.06, 0.5, 0);
    box(g, 0.058, 0.018, 0.014, mat('kpGbCart', { color: 0x5a5d64, roughness: 0.6 }), 0, 0.004, -0.079, 0, 0.003);
    box(g, 0.04, 0.0008, 0.01, mat('kpGbCartLbl', { color: 0xc2362f, roughness: 0.6 }), 0, 0.022, -0.079, 0, 0);
    if (display) inner.rotation.x = 0.95;
  } else if (id === 'radio') {
    const wood = mat('kpRadioWood', { color: 0x6b4226, roughness: 0.42, metalness: 0.05 }), ivory = mat('kpIvory', { color: 0xeadfc6, roughness: 0.32 }), foot = mat('kpRadioFoot', { color: 0x2a1c12, roughness: 0.6 });
    const cloth = labelMat('kpRadioCloth', 128, 96, (c, w, h) => { c.fillStyle = '#c9b48c'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 3) { c.fillStyle = y % 6 ? 'rgba(120,90,50,.18)' : 'rgba(255,240,210,.15)'; c.fillRect(0, y, w, 1.5); } c.strokeStyle = 'rgba(90,60,30,.35)'; c.lineWidth = 3; for (let x = 18; x < w; x += 23) { c.beginPath(); c.moveTo(x, 4); c.lineTo(x, h - 4); c.stroke(); } });
    const dial = labelMat('kpRadioDial', 192, 96, (c, w, h) => { c.fillStyle = '#f1e6c8'; c.fillRect(0, 0, w, h); c.fillStyle = '#5a4630'; c.font = 'bold 13px Nunito, sans-serif'; ['Oslo', 'Wien', 'Hamburg', 'Lindental'].forEach((t, i) => c.fillText(t, 8 + (i % 2) * 92, 26 + Math.floor(i / 2) * 30)); c.fillStyle = '#7a6a50'; for (let x = 8; x < w - 8; x += 8) c.fillRect(x, h - 22, 1.5, x % 32 ? 6 : 11); c.fillStyle = '#c0392b'; c.fillRect(118, 6, 3, h - 12); c.font = 'bold 11px Nunito, sans-serif'; c.fillStyle = '#5a4630'; c.fillText('UKW · MW · KW', 54, h - 4); });
    box(g, 0.3, 0.18, 0.14, wood, 0, 0.012, 0, 0, 0.02);
    for (const [x, z] of [[-0.12, -0.05], [0.12, -0.05], [-0.12, 0.05], [0.12, 0.05]]) cyl(g, 0.008, 0.011, 0.012, foot, x, 0.006, z, 12);
    plane(g, 0.15, 0.118, cloth, -0.058, 0.102, 0.0705);
    plane(g, 0.106, 0.054, dial, 0.083, 0.135, 0.0705);
    box(g, 0.112, 0.004, 0.006, X.brass(), 0.083, 0.106, 0.069, 0, 0.001); box(g, 0.112, 0.004, 0.006, X.brass(), 0.083, 0.162, 0.069, 0, 0.001);
    box(g, 0.29, 0.005, 0.004, X.brass(), 0, 0.176, 0.069, 0, 0.001);
    for (const x of [0.058, 0.108]) { cyl(g, 0.0145, 0.0145, 0.014, ivory, x, 0.062, 0.076, 22, 'z'); cyl(g, 0.009, 0.0115, 0.006, ivory, x, 0.062, 0.085, 18, 'z'); }
    cyl(g, 0.0085, 0.0085, 0.004, mat('kpMagicEye', { color: 0x3cff9a, emissive: 0x29e07c, emissiveIntensity: 1.4, roughness: 0.3 }), 0.083, 0.088, 0.0715, 18, 'z');
  } else if (id === 'loetkolben') {
    const wood = mat('kpSolderWood', { color: 0x5c3a22, roughness: 0.62 }), burnt = mat('kpSolderBurnt', { color: 0x22160e, roughness: 0.85 }), steel = X.chrome(), copper = mat('kpCopperTip', { color: 0xb8733e, roughness: 0.35, metalness: 0.9 });
    const y = 0.013;
    cyl(g, 0.0125, 0.0115, 0.11, wood, -0.03, y, 0, 18, 'x');
    for (const x of [-0.07, -0.058, -0.046]) cyl(g, 0.0129, 0.0129, 0.003, burnt, x, y, 0, 18, 'x');
    cyl(g, 0.0132, 0.0132, 0.016, burnt, 0.018, y, 0, 18, 'x');
    cyl(g, 0.0095, 0.011, 0.02, steel, 0.035, y, 0, 16, 'x');
    cyl(g, 0.0042, 0.0042, 0.085, steel, 0.087, y, 0, 10, 'x');
    cyl(g, 0.0046, 0.0006, 0.024, copper, 0.141, y, 0, 10, 'x');
    tube(g, [[-0.086, y, 0], [-0.11, 0.007, 0.012], [-0.15, 0.0045, 0.045], [-0.19, 0.0045, 0.036], [-0.215, 0.0045, -0.006], [-0.235, 0.0045, -0.03]], 0.0042, mat('kpCloth', { color: 0x6a2e24, roughness: 0.9 }), 28, 6);
    if (display) inner.rotation.x = 0.35;
  } else if (id === 'pruefer') {
    const yel = mat('kpTesterYel', { color: 0xf0bf1c, roughness: 0.42 }), blk = mat('kpTesterBlk', { color: 0x1e1f23, roughness: 0.5 }), steel = X.chrome();
    const disp = labelMat('kpTesterDisp', 160, 64, (c, w, h) => { c.fillStyle = '#20242a'; c.fillRect(0, 0, w, h); ['12', '24', '50', '120', '230', '400'].forEach((t, i) => { c.fillStyle = i === 4 ? '#ff5a3c' : '#5d6a52'; c.beginPath(); c.arc(14 + i * 26, 20, 7, 0, 7); c.fill(); c.fillStyle = '#d9d4c4'; c.font = 'bold 13px Arial'; c.textAlign = 'center'; c.fillText(t, 14 + i * 26, 50); }); }, 0.35);
    const scratch = labelMat('kpTesterName', 256, 48, (c, w, h) => { c.fillStyle = '#f0bf1c'; c.fillRect(0, 0, w, h); c.fillStyle = '#3a2c08'; c.font = 'italic bold 22px Nunito, sans-serif'; c.fillText('H. Brandt, Elektromeister', 6, 32); });
    box(g, 0.2, 0.026, 0.042, yel, 0, 0, 0, 0, 0.012);
    box(g, 0.074, 0.003, 0.03, blk, 0.035, 0.0245, 0, 0, 0.002);
    plane(g, 0.068, 0.025, disp, 0.035, 0.0279, 0, -Math.PI / 2);
    plane(g, 0.09, 0.016, scratch, -0.05, 0.0262, 0, -Math.PI / 2);
    cyl(g, 0.0065, 0.0075, 0.03, blk, 0.114, 0.013, 0, 12, 'x'); cyl(g, 0.0018, 0.0018, 0.026, steel, 0.141, 0.013, 0, 8, 'x');
    const g2 = new THREE.Group(); g2.position.set(0.03, 0, 0.085); g2.rotation.y = 0.32; g.add(g2);
    box(g2, 0.11, 0.022, 0.032, yel, 0, 0, 0, 0, 0.01); cyl(g2, 0.0055, 0.0065, 0.026, blk, 0.066, 0.011, 0, 12, 'x'); cyl(g2, 0.0016, 0.0016, 0.022, steel, 0.09, 0.011, 0, 8, 'x');
    tube(g, [[-0.1, 0.012, 0], [-0.13, 0.008, 0.03], [-0.12, 0.006, 0.09], [-0.07, 0.006, 0.12], [-0.03, 0.01, 0.1]], 0.0035, blk, 26, 6);
    if (display) inner.rotation.x = 0.6;
  } else if (id === 'usbstick') {
    const body = mat('kpUsbBody', { color: 0x1d1e23, roughness: 0.42 });
    const tape = labelMat('kpUsbTape', 256, 112, (c, w, h) => { c.fillStyle = '#efe9d6'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d3f8f'; c.font = 'bold 40px "Comic Sans MS", Nunito, sans-serif'; c.fillText('BTC 2011', 12, 46); c.font = 'bold 24px "Comic Sans MS", Nunito, sans-serif'; c.fillText('NICHT LÖSCHEN!', 12, 90); });
    g.scale.setScalar(1.3);
    box(g, 0.052, 0.009, 0.02, body, 0, 0, 0, 0, 0.004);
    box(g, 0.013, 0.0045, 0.0122, X.chrome(), 0.0325, 0.0022, 0, 0, 0.0005);
    plane(g, 0.032, 0.0155, tape, -0.004, 0.0092, 0, -Math.PI / 2);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0014, 6, 20), X.chrome()); ring.rotation.x = Math.PI / 2; ring.position.set(-0.035, 0.0016, 0); g.add(ring);
    if (display) inner.rotation.x = 0.75;
  } else if (id === 'polarfoto') {
    const photo = labelMat('kpAurora', 256, 300, (c, w, h) => {
      c.fillStyle = '#ece2c6'; c.fillRect(0, 0, w, h);
      const iw = w - 28, ih = 228, x0 = 14, y0 = 14;
      const sky = c.createLinearGradient(0, y0, 0, y0 + ih); sky.addColorStop(0, '#061424'); sky.addColorStop(0.6, '#0d2b3b'); sky.addColorStop(1, '#123a44'); c.fillStyle = sky; c.fillRect(x0, y0, iw, ih);
      c.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 40; i++) c.fillRect(x0 + ((i * 53) % iw), y0 + ((i * 37) % 110), 1.5, 1.5);
      for (let k = 0; k < 3; k++) { const gr = c.createLinearGradient(0, y0 + 20, 0, y0 + 150); gr.addColorStop(0, 'rgba(120,255,170,0)'); gr.addColorStop(0.55, `rgba(90,255,160,${0.5 - k * 0.12})`); gr.addColorStop(1, 'rgba(60,200,140,0)'); c.fillStyle = gr; c.beginPath(); c.moveTo(x0, y0 + 60 + k * 18); c.bezierCurveTo(x0 + 60, y0 + 10 + k * 25, x0 + 140, y0 + 120 - k * 20, x0 + iw, y0 + 40 + k * 14); c.lineTo(x0 + iw, y0 + 150); c.bezierCurveTo(x0 + 150, y0 + 170, x0 + 80, y0 + 110, x0, y0 + 160); c.closePath(); c.fill(); }
      c.fillStyle = '#05090c'; c.beginPath(); c.moveTo(x0, y0 + 170); c.lineTo(x0 + 40, y0 + 120); c.lineTo(x0 + 80, y0 + 150); c.lineTo(x0 + 130, y0 + 100); c.lineTo(x0 + 190, y0 + 155); c.lineTo(x0 + iw, y0 + 125); c.lineTo(x0 + iw, y0 + 180); c.lineTo(x0, y0 + 180); c.fill();
      const wat = c.createLinearGradient(0, y0 + 180, 0, y0 + ih); wat.addColorStop(0, '#0e3330'); wat.addColorStop(1, '#071a1c'); c.fillStyle = wat; c.fillRect(x0, y0 + 180, iw, ih - 180);
      c.fillStyle = 'rgba(110,255,170,.25)'; for (let i = 0; i < 6; i++) c.fillRect(x0 + 30 + i * 30, y0 + 190 + (i % 3) * 9, 22, 2);
      c.fillStyle = 'rgba(120,90,40,.12)'; c.fillRect(0, 0, w, h); // vergilbt
      c.fillStyle = '#4a3a28'; c.font = 'italic 24px "Segoe Script", "Comic Sans MS", cursive'; c.fillText('Sogn, 1989', 24, h - 22);
    });
    const ph = new THREE.Group(); ph.rotation.y = 0.08; g.add(ph);
    box(ph, 0.11, 0.0012, 0.129, mat('kpPhotoBack', { color: 0xe3d8bb, roughness: 0.8 }), 0, 0, 0, 0, 0);
    plane(ph, 0.108, 0.127, photo, 0, 0.0014, 0, -Math.PI / 2);
    if (display) inner.rotation.x = 1.05;
  }
  return root;
}
// Einzelnes Bauteil (für die Einbau-Animation), nicht zusammengefügt
export function rigPartModel(o, only) { return buildRig(o.type, o.parts || {}, only); }

// Modell für ein Spielobjekt bauen
function modelSpec(o) {
  const def = PLACEABLE[o.type];
  if (def.kind === 'rig') { const p = o.parts || {}; return { key: `rig:${o.type}:${p.mobo}:${p.cpu}:${p.psu}:${(p.gpus || []).join(',')}`, build: () => buildRig(o.type, p) }; }
  if (def.kind === 'device') return { key: `dev:${def.look}`, build: () => buildDevice(def.look) };
  if (def.kind === 'holder') { const items = o.items || []; return { key: `hold:${o.type}:${o.type === 'container' ? (items.length ? (items.some(it => PLACEABLE[it.id]?.hydro) ? 'h' : 'a') : 'e') : items.map((i) => i.id).join(',')}`, build: () => buildHolder(o.type, items), opt: { dist: o.type === 'container' ? 12 : 4 } }; }
  if (def.kind === 'cooling') return stromModel(o, def) || { key: `cool:${o.type}`, build: () => buildCooling(o.type) }; // Fensterabluft, Trockenkühler: src/world/models_strom.js
  return { key: `decor:${o.type}`, build: () => buildDecor(o.type) };
}
const RACK_SLOTS = PLACEABLE.rack.slots;

export function rackStates(o, a, noPower = false, signal = M.ledGreen()) {
  const states = (o.items || []).slice(0, RACK_SLOTS);
  const running = a && new Map((a.units || []).filter(u => !u.dual).map(u => [u.type, u.idle ? 0 : Math.round((u.n ?? 1) * (u.part ?? 1))]));
  return states.map(it => {
    if (noPower || o.mode === 'off' || a?.status === 'off' && !o.hotOff || signal === M.black()) return 0;
    if (o.broken || it.b) return 3;
    if (o.hotOff || a && !a.watt || signal !== M.ledGreen()) return 2;
    if (!a) return 1;
    const n = running.get(it.id) || 0;
    if (n > 0) running.set(it.id, n - 1);
    return n > 0 ? 1 : 2;
  });
}

function rackLampGeometry(count, glb, bbox, level) {
  const [x, z] = glb ? [-.16, .65] : [-.266, .534];
  const parts = [];
  if (level !== 'far') {
    for (let i=0; i<count; i++) parts.push([
      new THREE.BoxGeometry(.024, .012, .008).translate(x, .205 + i * .145, z), M.black(),
    ]);
    parts.push([new THREE.BoxGeometry(.014, 1.67, .10).translate(-.218, 1.02, .27), M.black()]);
  }
  if (level !== 'mid') {
    // Die geöffnete Tür überragt die Einschübe; ihr äußerer Holm bleibt aus dem Gang sichtbar.
    parts.push([new THREE.PlaneGeometry(.015,1.8).translate(glb ? -.22 : x,1.04,bbox.max.z+.002), M.black()]);
  }
  const geo = vcGeometry(parts);
  geo.userData.ledPosition = new THREE.Vector3(x, .205, z);
  for (const [g] of parts) g.dispose();
  const em = geo.attributes.emis;
  for (let i = 0; i < em.count; i++) {
    // Ein Würfel hat 24 Vertices. Negative Werte markieren den Einschub für die Instanzfarbe.
    const slot = Math.floor(i / 24);
    if (level === 'far' || slot > count) em.setX(i, -RACK_SLOTS - 2);
    else em.setX(i, slot < count ? -slot - 1 : -RACK_SLOTS - 1);
  }
  return geo;
}

let rackLampMat;
export function updateRackLights(group, o, a, noPower) {
  const lamps = group.rackLamps;
  if (!lamps) return;
  if (a || noPower !== undefined) lamps.rackStatusBound = true;
  const states = rackStates(o, a, noPower, a ? M.ledGreen() : lamps.rackSignal.material);
  const key = states.join('');
  if (key === lamps.userData.key) return;
  lamps.userData.key = key;
  const em = lamps.geometry.attributes.emis, glow = states.includes(1) ? 4 : 0;
  const row = glow ? 1 : Math.max(0,...states);
  for (let i = 0; i < em.count; i++) {
    const state = i >= em.count-4 ? row : states[Math.floor(i / 24)] ?? glow;
    em.setXYZ(i, ...rackEmission[state]);
  }
  em.needsUpdate = true;
}

export function objectModel(o) {
  const sp = modelSpec(o), group = instance(sp.key, sp.build, sp.opt);
  if (o.type === 'rack' && o.items?.length) {
    if (!rackLampMat) {
      const base = lodMat();
      rackLampMat = base.clone(); rackLampMat.name = 'Rackleuchten'; rackLampMat.userData.shared = true;
      rackLampMat.onBeforeCompile = base.onBeforeCompile; rackLampMat.customProgramCacheKey = base.customProgramCacheKey;
    }
    const geometry = rackLampGeometry(Math.min(o.items.length, RACK_SLOTS), group.userData.asset === 'rack_19', group.userData.bbox);
    group.userData.ledPosition = geometry.userData.ledPosition;
    const lamps = new THREE.Mesh(geometry, rackLampMat);
    lamps.name = 'Rackleuchten'; lamps.raycast = () => {};
    // Das Betriebsmodell schaltet dieses Material wie die übrigen Status-LEDs.
    const signal = new THREE.Mesh(new THREE.BufferGeometry(), M.ledGreen());
    signal.visible = false; lamps.add(signal); lamps.rackSignal = signal;
    group.rackLamps = lamps; group.add(lamps);
    const nearCount = lamps.geometry.index.count - 6;
    lamps.geometry.setDrawRange(0,nearCount);
    lamps.onBeforeRender = () => {
      const far = group.levels[2].object.visible;
      lamps.geometry.setDrawRange(far ? nearCount : 0, far ? 6 : nearCount);
      if (!lamps.rackStatusBound) updateRackLights(group, o);
    };
    updateRackLights(group, o);
  }
  return group;
}

// shortcut: Der Fernlüfter ist eine flache Scheibe. Für Einblicke in große Lüfterkanäle eine Tiefenstufe ergänzen.
function farmIntakes(look, bbox) {
  const old = look === 'asic_old', whirl = look === 'whirl';
  const panels = [];
  for (const sign of old ? [1] : [1, -1]) {
    const side = whirl ? .126 : .12;
    const g = new THREE.PlaneGeometry(side, side);
    if (sign < 0) g.rotateY(Math.PI);
    // Beim Whirl reicht der Netzstecker weiter nach hinten als das Lüftergitter.
    const z = sign > 0 ? bbox.max.z + .0005 : -(whirl ? .211 : .174);
    g.translate(0, whirl ? .083 : old ? .075 : .073, z);
    const panel = vcGeometry([[g, M.black()]]);
    const rm = panel.attributes.rm, uv = g.attributes.uv;
    for (let i = 0; i < rm.count; i++) rm.setXYZ(i, uv.getX(i) * 2 - 1, uv.getY(i) * 2 - 1, -1);
    panels.push(panel); g.dispose();
  }
  const out = mergeGeometries(panels);
  for (const g of panels) g.dispose();
  return out;
}

// Eine bestückte Fernvorlage je Bauform. Auch nach dem Verdichten bleibt eine Statusleuchte sichtbar.
export function farmModel(o) {
  const shelf = o.type === 'shelf', rack = o.type === 'rack';
  const spec = modelSpec(shelf ? { ...o, items: [] } : o);
  const cached = templates.get(spec.key)?.lo;
  let template = cached;
  if (!template) {
    try { Q.lo = true; template = bake(spec.build(), 'lo', spec.key); } finally { Q.lo = false; }
  }
  const opaque = template.meshes.filter(({ mat }) => mat.visible && (!mat.transparent || mat.opacity >= .5));
  const parts = (opaque.length ? opaque : template.meshes).map(({ geom, mat }) => {
    if (mat === lodMat()) return cached ? geom.clone() : geom;
    return vcGeometry([[geom, mat]]);
  });
  const base = parts.length === 1 ? parts[0] : mergeGeometries(parts, false);
  const { bbox } = template;
  let lit, strip;
  if (rack && o.items?.length) {
    const count = Math.min(o.items.length, RACK_SLOTS), glb = template.asset === 'rack_19';
    lit = rackLampGeometry(count, glb, bbox, 'mid');
    const g = rackLampGeometry(count, glb, bbox, 'far');
    strip = g.toNonIndexed(); g.dispose();
  } else if (shelf && o.items?.length) {
    const contents = spec.build();
    shelfContent(contents, o.items);
    contents.updateMatrixWorld(true);
    const distant = [];
    const parts = contents.children.filter(n => n.userData.shelfSlot != null).flatMap(slot => {
      const bounds = new THREE.Box3().setFromObject(slot, true), size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      const body = new THREE.BoxGeometry(size.x, size.y, size.z).translate(center.x,center.y,center.z);
      const led = new THREE.PlaneGeometry(.012,.012).translate(center.x+size.x*.22,bounds.max.y-.013,bounds.max.z+.002);
      for (const sign of [-1,1]) {
        const face = new THREE.PlaneGeometry(size.x,size.y).rotateY(sign>0 ? 0 : Math.PI);
        distant.push([face.translate(center.x,center.y,center.z+sign*size.z*.5),M.aluDark()]);
      }
      distant.push([led,M.ledGreen()]);
      return [[body, M.aluDark()],[led,M.ledGreen()]];
    });
    if (parts.length) lit = vcGeometry(parts);
    if (distant.length) {
      const facade = vcGeometry(distant); strip = facade.toNonIndexed(); facade.dispose();
    }
    for (const g of new Set([...parts,...distant].map(([g])=>g))) g.dispose();
  } else if (!rack && !shelf) {
    const led = template.ledPosition;
    const front = !led || led.z >= (bbox.min.z + bbox.max.z) / 2;
    const lamp = new THREE.PlaneGeometry(.012,.012);
    if (!front) lamp.rotateY(Math.PI);
    lamp.translate(led?.x ?? (bbox.min.x + bbox.max.x) / 2, led?.y ?? bbox.max.y,
      front ? bbox.max.z + .002 : bbox.min.z - .002);
    lit = vcGeometry([[lamp, M.ledGreen()]]);
    lit.attributes.emis.array.fill(1);
    lamp.dispose();
  }
  // Körper und Leuchte brauchen fürs Zusammenfügen dieselbe Indexierung.
  const look = PLACEABLE[o.type]?.look;
  const fanFaces = ['asic', 'asic_old', 'whirl'].includes(look) ? farmIntakes(look, bbox) : null;
  const accents = fanFaces ? mergeGeometries([lit, fanFaces]) : lit;
  const light = accents?.toNonIndexed();
  const level = (limit, lamps) => {
    const reduced = compactGeometry(base, limit);
    const body = reduced.index ? reduced.toNonIndexed() : reduced;
    const out = lamps ? mergeGeometries([body, lamps], false) : body.clone();
    out.computeBoundingSphere(); out.userData.shared = true;
    if (body !== base) body.dispose();
    if (reduced !== body && reduced !== base) reduced.dispose();
    return out;
  };
  const mid = level(fanFaces ? 112 : 240, light), far = level(fanFaces ? 28 : 36, strip || light);
  const owned = cached ? [] : template.meshes.map(m => m.geom);
  for (const g of new Set([base, lit, light, strip, fanFaces, accents, ...parts, ...owned])) g?.dispose();
  return { mid, far, bbox, asset: template.asset, ledPosition: template.ledPosition };
}
// Nur die Nahstufe, ohne LOD und ohne neue Vorlage (Vorschaubilder im Shop): vorhandene Vorlage weiterbenutzen, sonst einfach bauen
export function previewModel(o) {
  const sp = modelSpec(o), t = templates.get(sp.key);
  Q.lo = Q.mid = false;
  const root = t ? fromTemplate(t.hi) : sp.build();
  if (o.type === 'robi') {
    const bot = buildRobiBot();
    bot.position.x = .24;
    root.add(bot);
  }
  return root;
}
