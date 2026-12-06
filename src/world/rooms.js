// Räume / Standorte – Böden, Wände (mit Ausblendung zur Kamera), Möbel, Licht
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TEX, M, mat, textTexture } from './materials.js';
import { box, cyl, fan, instance, rod, X } from './models.js';
import { furniture } from './furniture.js';
import { buildHof } from './house.js';

function wallMat(key, tex) { return mat('wall_' + key, { map: tex, roughness: 0.9 }); }

// Viele gleiche Kleinteile (Tischbeine, Gewindestangen, Leuchten) als ein Mesh: ein Draw-Call
function merged(parent, geos, material, shadow = true) {
  const m = new THREE.Mesh(mergeGeometries(geos), material); geos.forEach((g) => g.dispose()); m.castShadow = m.receiveShadow = shadow; parent.add(m); return m;
}
const boxGeo = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z); // y = Unterkante wie box()
// Verlegte Kabel als ein Mesh: list = [[punkte], radius]
function cables(parent, list, material = M.cable()) {
  const geos = list.map(([pts, r]) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))); return new THREE.TubeGeometry(c, Math.min(160, Math.max(8, Math.ceil(c.getLength() / 0.025))), r, 5); });
  const m = merged(parent, geos, material, false); m.raycast = () => {}; return m;
}
// Zarge und Drücker (1,05 m) für eine Tür: lokal liegt die Tür in der x-y-Ebene, Raumseite +z; zf = Wandfläche, zd = Vorderseite des Türblatts, side = Schlossseite
function doorTrim(parent, cx, w, h, zf, zd, frame, side = 1, metal = X.chrome()) {
  const z0 = zf - 0.03, z1 = Math.max(zf, zd) + 0.02, zc = (z0 + z1) / 2, dz = z1 - z0;
  for (const s of [-1, 1]) box(parent, 0.06, h + 0.06, dz, frame, cx + s * (w / 2 + 0.03), 0, zc, 0, 0.006);
  box(parent, w + 0.12, 0.06, dz, frame, cx, h, zc, 0, 0.006);
  const hx = cx + side * (w / 2 - 0.08);
  box(parent, 0.034, 0.2, 0.01, metal, hx, 0.95, zd + 0.005, 0, 0.004); // Langschild
  rod(parent, [hx, 1.05, zd + 0.008], [hx, 1.05, zd + 0.06], 0.009, metal); // Hals
  rod(parent, [hx + side * 0.008, 1.05, zd + 0.06], [hx - side * 0.12, 1.05, zd + 0.06], 0.009, metal); // Drücker zur Türmitte
}

// Wand mit optionalen Öffnungen (Fenster/Türen) entlang einer Achse
function wall(group, len, h, thick, material, holes = []) {
  // holes: [{from, to, y0, y1}]
  const segs = [];
  let x = 0;
  const hs = [...holes].sort((a, b) => a.from - b.from);
  for (const ho of hs) {
    if (ho.from > x) segs.push([x, ho.from, 0, h]);
    if (ho.y0 > 0) segs.push([ho.from, ho.to, 0, ho.y0]);
    if (ho.y1 < h) segs.push([ho.from, ho.to, ho.y1, h]);
    x = ho.to;
  }
  if (x < len) segs.push([x, len, 0, h]);
  for (const [a, b, y0, y1] of segs) {
    const geo = new THREE.BoxGeometry(b - a, y1 - y0, thick), P = geo.attributes.position, U = geo.attributes.uv;
    for (let i = 0; i < P.count; i++) U.setXY(i, (P.getX(i) + (a + b) / 2) / len, (P.getY(i) + (y0 + y1) / 2) / h); // Textur läuft über alle Wandstücke durch (Ziegel über der Tür im selben Maßstab wie daneben)
    const m = new THREE.Mesh(geo, material);
    m.position.set((a + b) / 2, (y0 + y1) / 2, 0); m.castShadow = true; m.receiveShadow = true; group.add(m);
  }
}

function windowFrame(group, from, to, y0, y1, thick, frameMat = M.white()) {
  const w = to - from, h = y1 - y0, cx = (from + to) / 2, cy = (y0 + y1) / 2;
  const f = 0.05;
  for (const [x, y, ww, hh] of [[cx, y0 + f / 2, w, f], [cx, y1 - f / 2, w, f], [from + f / 2, cy, f, h], [to - f / 2, cy, f, h], [cx, cy, f * 0.6, h]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(ww, hh, thick + 0.02), frameMat); m.position.set(x, y, 0); group.add(m);
  }
  const g = new THREE.Mesh(new THREE.PlaneGeometry(w - f, h - f), M.window()); g.position.set(cx, cy, 0); group.add(g);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.03, thick + 0.15), frameMat); sill.position.set(cx, y0 - 0.015, 0.06); group.add(sill);
}

// Kabeltrassen unter der Decke (Stromkabel frei stehender Geräte laufen hoch und hinein, World.syncDevCables): list = [{ z, x0, x1, y }], h = Raumhöhe
// Blech-Wanne mit Rand, alle 2 m an Gewindestangen von der Decke: zusammen zwei Draw-Calls je Raum
function trays(parent, list, h) {
  const pan = [], rods = [];
  for (const t of list) {
    const L = t.x1 - t.x0, cx = (t.x0 + t.x1) / 2;
    pan.push(boxGeo(L, 0.012, 0.3, cx, t.y, t.z), boxGeo(L, 0.05, 0.01, cx, t.y, t.z - 0.145), boxGeo(L, 0.05, 0.01, cx, t.y, t.z + 0.145));
    for (let x = t.x0 + 0.3; x < t.x1; x += 2) { pan.push(boxGeo(0.04, 0.03, 0.36, x, t.y - 0.03, t.z)); for (const s of [-1, 1]) rods.push(new THREE.CylinderGeometry(0.006, 0.006, h - t.y, 6).translate(x, (h + t.y) / 2, t.z + s * 0.17)); }
  }
  merged(parent, pan, M.steel(), false); merged(parent, rods, M.steel(), false);
  return list;
}
// Notausgang-Schild (grün, hinterleuchtet, eigener Akku: leuchtet immer) und dazu ein Notlicht, das nur bei Stromausfall angeht
// (Licht-Art 'emerg', World.updateDaylight). n: Blickrichtung des Schilds in den Raum
function exitSign(B, parent, x, y, z, n, text = 'NOTAUSGANG') {
  const fig = (g) => { g.strokeStyle = g.fillStyle = '#f4fff6'; g.lineWidth = 8; g.strokeRect(20, 30, 72, 140); g.beginPath(); g.arc(128, 58, 14, 0, 7); g.fill(); g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(124, 76); g.lineTo(112, 118); g.lineTo(134, 160); g.moveTo(112, 118); g.lineTo(92, 154); g.moveTo(122, 86); g.lineTo(100, 100); g.moveTo(122, 86); g.lineTo(146, 106); g.stroke(); }; // Tür und laufendes Männchen
  const tex = textTexture([{ text: '    ' + text + ' \u2192', font: 'bold 54px Arial', color: '#f4fff6' }], { w: 640, h: 200, bg: '#0f9a3c', deco: fig });
  const face = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.85, roughness: 0.4 }); face.name = 'exitSign';
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.atan2(n[0], n[2]); parent.add(g);
  box(g, 0.4, 0.15, 0.04, M.white(), 0, -0.075, 0.02, 0, 0.006);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(0.37, 0.12), face); f.position.set(0, 0, 0.0405); g.add(f);
  B.lights.push({ pos: [x + n[0] * 0.5, y - 0.25, z + n[2] * 0.5], color: 0xc8ffd8, intensity: 1.6, dist: 7, kind: 'emerg' });
  B.exit = { pos: [x, y, z], n };
}
function poster(group, tex, w, h, x, y, z = 0.01) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 })); // eigenes Material: wird mit dem Raum freigegeben
  m.position.set(x, y, z); group.add(m); return m;
}

// Raum-Grundgerüst: Boden + 4 Wände
function shell(def, { floorMat, wallMatA, wallMatB, thick = 0.15, holes = {}, baseboard = M.white() }) {
  const root = new THREE.Group();
  const { w, d, h } = def;
  const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), floorMat); floor.position.set(w / 2, -0.05, d / 2); floor.receiveShadow = true; root.add(floor);
  const walls = [];
  const mk = (name, len, material, pos, rotY, outward, hl) => {
    const g = new THREE.Group(); g.position.copy(pos); g.rotation.y = rotY; root.add(g);
    wall(g, len, h, thick, material, hl || []);
    const bb = new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, 0.02), baseboard); bb.position.set(len / 2, 0.05, thick / 2 + 0.01); g.add(bb);
    walls.push({ name, group: g, outward });
    return g;
  };
  // back (z=0) – Innenseite zeigt +Z
  const back = mk('back', w, wallMatA, new THREE.Vector3(0, 0, -thick / 2), 0, new THREE.Vector3(0, 0, -1), holes.back);
  // front (z=d)
  const front = mk('front', w, wallMatB, new THREE.Vector3(w, 0, d + thick / 2), Math.PI, new THREE.Vector3(0, 0, 1), holes.front);
  // left (x=0) – Innenseite zeigt +X
  const left = mk('left', d, wallMatB, new THREE.Vector3(-thick / 2, 0, d), Math.PI / 2, new THREE.Vector3(-1, 0, 0), holes.left);
  // right (x=w)
  const right = mk('right', d, wallMatB, new THREE.Vector3(w + thick / 2, 0, 0), -Math.PI / 2, new THREE.Vector3(1, 0, 0), holes.right);
  // Decke (nur im Rundgang sichtbar)
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat('ceiling', { color: 0xf2efe8, roughness: 1, side: THREE.DoubleSide }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(w / 2, h, d / 2); ceil.castShadow = (def.tier ?? 0) <= 2; root.add(ceil); // Sonne nur durchs Fenster
  return { root, walls, back, front, left, right, ceil };
}

const blk = (x0, z0, x1, z1, n) => (n ? { x0, z0, x1, z1, n } : { x0, z0, x1, z1 }); // n: wovor der Platzier-Geist warnt („Zu nah am Schreibtisch“, World.placeReason)

export function buildRoom(def, opt = {}) { // opt.home: Werkstatt nach dem Umzug (Papas Ecke mit Feldbett und Schreibtisch)
  const B = { blocked: [], lights: [], screens: [], spins: [] };
  let S;
  const { w, d, h } = def;

  if (def.style === 'bedroom') {
    // Kleine Einzimmerwohnung im Altbau-Hinterhaus (Hochparterre): vergilbte Raufaser, Wasserfleck, Matratze auf dem Boden.
    // Fenster hinten (Hof), Wohnungstür rechts zum Treppenhaus (Türblatt und Flur: house.js)
    S = shell(def, {
      floorMat: mat('floorLam', { map: TEX.wood([3, 3]), color: 0xa08c74, roughness: 0.72 }),
      wallMatA: mat('wall_aptA', { map: wallpaperTex(), roughness: 0.96 }), wallMatB: mat('wall_aptB', { map: wallpaperTex(), color: 0xf4efe4, roughness: 0.96 }),
      holes: { back: [{ from: 1.0, to: 2.0, y0: 0.9, y1: 2.15 }], right: [{ from: 2.6, to: 3.45, y0: 0, y1: 2.05 }] },
      baseboard: mat('baseOld', { color: 0xd2c8b2, roughness: 0.6 }),
    });
    windowFrame(S.back, 1.0, 2.0, 0.9, 2.15, 0.15, mat('winFrameOld', { color: 0xe6dcc6, roughness: 0.55 }));
    // Türrahmen auf der Zimmerseite (Türblatt hängt im Treppenhaus-Modul und geht auf, wenn man davorsteht)
    for (const x of [2.575, 3.475]) box(S.right, 0.06, 2.042, 0.075, mat('doorFrame', { color: 0xf6f1e6, roughness: 0.45 }), x, 0, 0.0375, 0, 0.004);
    box(S.right, 0.96, 0.07, 0.075, mat('doorFrame', { color: 0xf6f1e6, roughness: 0.45 }), 3.025, 2.042, 0.0375, 0, 0.004);
    // Konzertposter, schief mit Klebestreifen
    { const c = document.createElement('canvas'); c.width = 360; c.height = 512; const g2 = c.getContext('2d');
      const gr = g2.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#3b2a4a'); gr.addColorStop(1, '#1f1a2e'); g2.fillStyle = gr; g2.fillRect(0, 0, 360, 512);
      g2.fillStyle = '#e9a65a'; g2.beginPath(); g2.arc(180, 250, 110, 0, Math.PI * 2); g2.fill(); g2.fillStyle = '#3b2a4a'; for (let k = 0; k < 7; k++) g2.fillRect(70, 200 + k * 16, 220, 6);
      g2.fillStyle = '#2a2236'; g2.beginPath(); g2.moveTo(40, 360); g2.lineTo(110, 300); g2.lineTo(170, 345); g2.lineTo(240, 285); g2.lineTo(320, 360); g2.lineTo(320, 380); g2.lineTo(40, 380); g2.fill();
      g2.fillStyle = '#f3d9a0'; g2.font = '700 64px Fredoka, Arial'; g2.textAlign = 'center'; g2.fillText('SUBNET', 180, 100); g2.font = '500 22px Fredoka, Arial'; g2.fillStyle = '#e9a65a'; g2.fillText('LIVE · TOUR 2010', 180, 440); g2.fillStyle = 'rgba(243,217,160,.5)'; g2.font = '500 16px Arial'; g2.fillText('Lindental · Stadthalle', 180, 470);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const ps = poster(S.left, t, 0.5, 0.71, 1.5, 1.6, 0.085); ps.rotation.z = 0.035;
      const tape = mat('tapeClear', { color: 0xf2ecd6, roughness: 0.3, transparent: true, opacity: 0.7 });
      for (const [tx, ty, tr] of [[1.27, 1.95, 0.7], [1.73, 1.93, -0.6], [1.29, 1.25, -0.7]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.025), tape); p.position.set(tx, ty, 0.087); p.rotation.z = tr; S.left.add(p); } }
    // Pinnwand mit Zetteln und Polaroid (frisch eingezogen, noch ohne Plan: Bitcoin kommt erst mit Deniz)
    { const c = document.createElement('canvas'); c.width = 600; c.height = 400; const g2 = c.getContext('2d');
      g2.fillStyle = '#b98a5a'; g2.fillRect(0, 0, 600, 400); for (let k = 0; k < 2600; k++) { g2.fillStyle = Math.random() < 0.5 ? 'rgba(90,55,25,.25)' : 'rgba(230,190,140,.22)'; g2.fillRect(Math.random() * 600, Math.random() * 400, 2, 2); }
      g2.strokeStyle = '#8a6440'; g2.lineWidth = 16; g2.strokeRect(8, 8, 584, 384);
      const note = (x, y, w, h, rot, col, txt, sz = 26) => { g2.save(); g2.translate(x, y); g2.rotate(rot); g2.fillStyle = 'rgba(0,0,0,.18)'; g2.fillRect(4, 5, w, h); g2.fillStyle = col; g2.fillRect(0, 0, w, h); g2.fillStyle = '#3a3226'; g2.font = `600 ${sz}px Fredoka, Arial`; txt.split('|').forEach((l, i) => g2.fillText(l, 12, 38 + i * (sz + 6))); g2.fillStyle = '#d94b4b'; g2.beginPath(); g2.arc(w / 2, 8, 7, 0, 7); g2.fill(); g2.restore(); };
      note(40, 40, 150, 120, -0.06, '#fff2a8', 'Miete|am 1.!', 30); note(220, 30, 140, 110, 0.05, '#bfe3c4', 'Heizung|tropft!'); note(400, 60, 150, 120, -0.03, '#f7c6c0', 'Deniz|anrufen!'); note(70, 220, 140, 110, 0.07, '#c9dcf5', 'Pfand|wegbringen');
      g2.save(); g2.translate(270, 190); g2.rotate(-0.05); g2.fillStyle = 'rgba(0,0,0,.2)'; g2.fillRect(5, 6, 150, 170); g2.fillStyle = '#f7f4ee'; g2.fillRect(0, 0, 150, 170); const sky = g2.createLinearGradient(0, 12, 0, 120); sky.addColorStop(0, '#7fb2e5'); sky.addColorStop(1, '#f6d8a8'); g2.fillStyle = sky; g2.fillRect(12, 12, 126, 110); g2.fillStyle = '#3d6f8f'; g2.fillRect(12, 92, 126, 30); g2.fillStyle = '#2a2a2a'; for (const px of [50, 72, 96]) { g2.beginPath(); g2.arc(px, 82, 7, 0, 7); g2.fill(); g2.fillRect(px - 5, 86, 10, 22); } g2.fillStyle = '#d94b4b'; g2.beginPath(); g2.arc(75, 6, 7, 0, 7); g2.fill(); g2.restore();
      note(450, 230, 120, 110, 0.04, '#fff2a8', 'Wäsche|zu Mama', 24);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; poster(S.back, t, 0.9, 0.6, 2.75, 1.85, 0.085); }
    // Wasserfleck an Decke und Wand (vorne links), abblätternde Tapete darüber
    { const stain = new THREE.MeshStandardMaterial({ map: stainTex(), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 });
      const c1 = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.0), stain); c1.rotation.x = Math.PI / 2; c1.position.set(0.62, h - 0.004, 3.0); c1.raycast = () => {}; S.root.add(c1);
      const w1 = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.75), stain); w1.position.set(0.55, h - 0.3, 0.078); w1.raycast = () => {}; S.left.add(w1);
      const back = mat('wpBack', { color: 0xf1ede2, roughness: 0.95, side: THREE.DoubleSide }), bare = mat('wpBare', { color: 0xb9b2a2, roughness: 1 });
      const patch = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.62), bare); patch.position.set(3.55, h - 0.36, 0.0765); S.front.add(patch);
      const pg = new THREE.PlaneGeometry(0.3, 0.6, 1, 10), pp = pg.attributes.position;
      for (let i = 0; i < pp.count; i++) { const t = (0.3 - pp.getY(i)) / 0.6, a = Math.max(0, t - 0.25) / 0.75; pp.setZ(i, Math.sin(a * 2.4) * 0.11 * a); pp.setY(i, pp.getY(i) + (1 - Math.cos(a * 2.4)) * 0.08 * a); pp.setX(i, pp.getX(i) * (1 - 0.15 * a) + 0.02 * a); }
      pg.computeVertexNormals(); const peel = new THREE.Mesh(pg, back); peel.position.set(3.53, h - 0.31, 0.079); peel.castShadow = true; S.front.add(peel); }
    // Möbel (modelliert, gebacken)
    const g = S.root;
    const put = (type, x, z, ry = 0) => { const f = instance('furn:' + type, () => furniture(type), { lod: false }); f.position.set(x, 0, z); f.rotation.y = ry; g.add(f); return f; };
    put('mattress', 0.5, 2.48);
    B.blocked.push(blk(0, 1.5, 1.0, 3.5, 'an der Matratze'));
    put('clothesrail', 0.3, 0.52);
    B.blocked.push(blk(0, 0, 0.6, 1.0, 'am Kleiderständer'));
    put('desk', 2.75, 0.25).traverse((m) => { if (m.isMesh && m.material?.name === 'darkMetal') m.userData.focusHide = true; }); // Tischbeine stören die Nahansicht
    // Monitor: Börse im Kleinen (World.drawScreens → monitor.js), mit E fährt die Kamera heran und die Seite liegt als HTML darauf
    const scrC = document.createElement('canvas'); scrC.width = 1024; scrC.height = 576; const scr = new THREE.CanvasTexture(scrC); scr.colorSpace = THREE.SRGBColorSpace; scr.anisotropy = 8;
    const scrE = { canvas: scrC, tex: scr, kind: 'pc' }; B.screens.push(scrE);
    put('monitor', 2.6, 0.14).position.y = 0.74;
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.49, 0.285), new THREE.MeshStandardMaterial({ map: scr, emissive: 0xffffff, emissiveMap: scr, emissiveIntensity: 0.9, roughness: 0.95 })); sm.position.set(2.6, 0.74 + 0.32, 0.152); g.add(sm); scrE.mesh = sm;
    B.blocked.push(blk(2.0, 0, 3.5, 0.5, 'am Schreibtisch'));
    put('chair', 3.3, 0.95, 0.42 + 0.45); scrE.seat = { eye: 1.18, d: 0.72, dx: 0.06 }; // am Monitor setzt man sich erst (monitor.js): Augen auf Sitzhöhe, 72 cm vor dem Bildschirm
    B.blocked.push(blk(3.05, 0.7, 3.55, 1.2, 'am Stuhl'));
    put('movingboxes', 3.74, 0.22);
    B.blocked.push(blk(3.5, 0, 4.0, 0.5, 'an den Kartons'));
    // Neu gegenüber dem alten Kinderzimmer: steht in alten Spielständen dort schon ein Gerät, bleibt das Teil weg (World.updateOptional)
    B.optional = [];
    const opt = (o, r, block = true) => { B.optional.push({ o, r }); if (block) B.blocked.push(r); return o; };
    opt(put('openbox', 3.76, 0.64, -0.2), blk(3.52, 0.46, 4.0, 0.84, 'an den Kartons'));
    opt(put('kitchenette', 2.4, 3.22, Math.PI), blk(1.85, 2.94, 2.95, 3.5, 'an der Küchenzeile'));
    opt(put('beercrate', 1.22, 3.27, 0.1), blk(1.0, 3.05, 1.44, 3.5, 'am Bierkasten'));
    box(g, 0.08, 0.08, 0.012, M.white(), 1.3, 0.195, 3.494, 0, 0.004); // Wanddose hinter dem Bierkasten (Handy-Ladekabel)
    opt(put('pizzabox', 1.32, 2.02, 0.4), blk(1.1, 1.8, 1.55, 2.25), false);
    // abgetretener Läufer
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.9), mat('rugOld', { map: TEX.carpet([1, 1], 24), color: 0xb7a48c, roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.rotation.z = 0.06; rug.position.set(2.15, 0.005, 2.05); rug.receiveShadow = true; g.add(rug);
    put('barebulb', 2.0, 1.8).position.y = h;
    put('desklamp', 2.12, 0.12).position.y = 0.74;
    put('fairy', 2.0, 0.09).position.y = 2.42;
    cyl(g, 0.004, 0.004, 0.09, M.darkMetal(), 0.35, 2.428, 0.045, 6, 'z'); // Nagel am linken Ende der Lichterkette
    // Heizkörper (stört die PC-Nahansicht); Sperrfläche: kein PC im Heizkörper. Steht in alten Ständen dort schon ein Gerät, bleibt er weg
    { const rad = put('radiator', 1.5, 0.1); rad.position.y = 0.12; rad.traverse((m) => { if (m.isMesh) m.userData.focusHide = true; }); opt(rad, blk(1.0, 0, 2.05, 0.2, 'am Heizkörper')); }
    // Doppelsteckdose an der Wand unter dem Tisch, Steckdosenleiste flach davor an der Fußleiste (Buchsen: Monitor, Lampe, PC, Lichterkette; Schalter rechts)
    { const SX = 2.32, SY = 0.22, LZ = 0.055;
      box(g, 0.15, 0.08, 0.012, M.white(), SX, SY - 0.04, 0.006, 0, 0.004);
      for (const dx of [-0.037, 0.037]) cyl(g, 0.024, 0.024, 0.006, M.offwhite(), SX + dx, SY, 0.013, 20, 'z');
      box(g, 0.034, 0.036, 0.024, M.black(), SX - 0.037, SY - 0.018, 0.026, 0, 0.004); // Stecker der Leiste
      box(g, 0.28, 0.04, 0.06, M.white(), 2.62, 0, LZ, 0, 0.008);
      const sock = [2.525, 2.58, 2.635, 2.69];
      merged(g, sock.map((x) => boxGeo(0.03, 0.002, 0.03, x, 0.04, LZ)), mat('stripHole', { color: 0x3a3c40, roughness: 0.7 }), false);
      merged(g, [0, 1, 3].map((i) => boxGeo(0.026, 0.026, 0.03, sock[i], 0.041, LZ)), M.black(), false); // Stecker; der vom PC kommt mit seinem Kabel (World.syncPcCable)
      box(g, 0.022, 0.012, 0.03, mat('stripSwitch', { color: 0xc8352a, roughness: 0.4 }), 2.738, 0.04, LZ, 0, 0.003); box(g, 0.006, 0.004, 0.006, M.ledRed(), 2.738, 0.052, 0.045, 0, 0);
      const tail = (x, s = -1) => [[x + s * 0.03, 0.006, 0.12], [x + s * 0.004, 0.03, 0.1], [x, 0.056, 0.082], [x, 0.054, 0.066]]; // vom Boden vorne in den Stecker
      cables(g, [
        [[[2.48, 0.018, LZ], [2.455, 0.01, 0.046], [2.4, 0.006, 0.034], [2.32, 0.006, 0.026], [2.292, 0.04, 0.026], [2.284, 0.12, 0.026], [2.283, 0.205, 0.026]], 0.0035], // Leiste → Wandsteckdose
        [[[2.11, 0.745, 0.052], [2.05, 0.744, 0.032], [2.008, 0.741, 0.03], [1.994, 0.725, 0.03], [1.99, 0.66, 0.03], [1.99, 0.2, 0.03], [1.995, 0.03, 0.045], [2.04, 0.006, 0.09], [2.25, 0.006, 0.11], [2.45, 0.006, 0.12], ...tail(sock[1])], 0.0025], // Schreibtischlampe: über die Tischkante, am Tischbein runter
        [[[2.42, 0.69, 0.05], [2.42, 0.62, 0.052], [2.425, 0.3, 0.06], [2.44, 0.14, 0.075], [2.48, 0.1, 0.085], [2.512, 0.07, 0.084], [2.525, 0.058, 0.074], [2.525, 0.054, 0.066]], 0.003], // Monitor: durch den Kabeldurchlass im Tisch
        [[[3.65, 2.42, 0.09], [3.658, 2.4, 0.06], [3.664, 2.34, 0.02], [3.665, 2.2, 0.013], [3.665, 0.4, 0.013], [3.664, 0.14, 0.012], [3.645, 0.108, 0.011], [3.6, 0.104, 0.011], [2.92, 0.104, 0.011], [2.86, 0.09, 0.03], [2.81, 0.03, 0.085], [2.76, 0.006, 0.115], ...tail(sock[3], 1)], 0.002], // Lichterkette: hinter den Kartons runter, auf der Fußleiste zur Leiste
      ]);
      B.strip = { plug: [sock[2], 0.041, LZ], via: [2.5, 0.006, 0.2] }; // PC-Kabel: Stecker in Buchse 3, Anfahrt über den Boden vor der Leiste
    }
    // Billige Gardine, halb zugezogen, auf einem durchhängenden Spanndraht
    { const cm = mat('curtainOld', { color: 0xebe3c9, roughness: 0.9, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
      const panel = (x0, x1, y0, y1, folds) => { const geo = new THREE.PlaneGeometry(x1 - x0, y1 - y0, 28, 1), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const u = (p.getX(i) + (x1 - x0) / 2) / (x1 - x0); p.setZ(i, Math.sin(u * Math.PI * folds) * 0.022 + 0.01); } geo.computeVertexNormals(); const m = new THREE.Mesh(geo, cm); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0.11); m.castShadow = true; S.back.add(m); return m; };
      panel(0.82, 1.32, 0.82, 2.3, 7); const r2 = panel(1.86, 2.16, 1.35, 2.3, 4); r2.rotation.z = -0.05;
      const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.75, 2.33, 0.11], [1.5, 2.29, 0.11], [2.25, 2.33, 0.11]].map((p) => new THREE.Vector3(...p))), 12, 0.003, 5), X.chrome()); S.back.add(wire); }
    B.lights.push({ pos: [2.0, 2.05, 1.8], color: 0xffcf8e, intensity: 0.42, dist: 8 }); // nackte Glühbirne
    B.lights.push({ pos: [2.22, 0.98, 0.34], color: 0xffb46b, intensity: 0.7, dist: 1.8 }); // Schreibtischlampe
    B.lights.push({ pos: [1.85, 1.25, 0.55], color: 0xcfe0ff, intensity: 0.75, dist: 4, kind: 'window' }); // kühles Fensterlicht auf Tisch und PC: folgt dem Tag (World.updateDaylight), nachts fast aus
    B.outside = 'hof';
    B.doors = [{ c: [3.98, 1.0, 3.025], s: [0.14, 2.0, 0.8], label: 'Wohnungstür', auto: 'apt' }];
    B.spawn = { x: 3.2, z: 2.7, look: [1.6, 0.9] };
    B.wake = { lie: [0.5, 0.36, 3.08], lieYaw: -0.5, stand: [1.4, 2.5], look: [1.9, 0.55] }; // Aufwachen auf der Matratze (World.wakeUp)
    B.props = [{ c: [2.6, 1.08, 0.13], s: [0.55, 0.4, 0.12], label: 'PC-Monitor', hint: 'Börse', action: 'market' }, { c: [0.5, 0.25, 2.5], s: [0.95, 0.4, 2.0], label: 'Matratze', hint: 'Schlafen', action: 'sleep' }];
    B.unpack = [{ c: [2.75, 1.0, 0.27], s: [1.5, 0.6, 0.56], label: 'Schreibtisch' }]; // Paket tragen: am Schreibtisch auspacken (World.unpackCarry; der PC selbst zählt auch)
    B.letterSpots = { deniz: [2.6, 0.776, 0.34, 0.06], papa: [3.3, 0.742, 0.4, -0.3] }; // Start ohne Handy: Deniz' Zettel auf der Tastatur, Papas Umschlag neben dem Mauspad (letters.js)
  } else if (def.style === 'basement') {
    S = shell(def, {
      floorMat: mat('floorBase', { map: TEX.concrete([3, 2], 118), roughness: 0.9 }),
      wallMatA: wallMat('baseA', TEX.plaster([3, 1], '#bdb8ad')), wallMatB: wallMat('baseB', TEX.plaster([3, 1], '#c7c2b6')), baseboard: M.steel(),
      holes: { back: [{ from: 1.2, to: 2.2, y0: 1.75, y1: 2.2 }, { from: 3.6, to: 4.6, y0: 1.75, y1: 2.2 }], right: [{ from: 3.4, to: 4.3, y0: 0, y1: 2.05 }] },
    });
    windowFrame(S.back, 1.2, 2.2, 1.75, 2.2, 0.15, M.steel()); windowFrame(S.back, 3.6, 4.6, 1.75, 2.2, 0.15, M.steel());
    // Tür zum Kellergang (rechte Wand, Türblatt im Treppenhaus-Modul): Zarge auf der Raumseite
    { const fr = mat('kDoorFrame', { color: 0x5d6a5b, roughness: 0.7 }); for (const x of [3.37, 4.33]) box(S.right, 0.06, 2.1, 0.03, fr, x, 0, 0.09, 0, 0.004); box(S.right, 1.02, 0.06, 0.03, fr, 3.85, 2.05, 0.09, 0, 0.004); }
    const g = S.root;
    // Waschmaschine & Trockner
    for (const z of [0.6, 1.3]) { box(g, 0.6, 0.85, 0.6, M.white(), 0.3, 0, z); const dr = new THREE.Mesh(new THREE.CircleGeometry(0.18, 24), mat('wmDoor', { color: 0x8aa5b8, roughness: 0.1, metalness: 0.5 })); dr.rotation.y = Math.PI / 2; dr.position.set(0.61, 0.42, z); g.add(dr); }
    for (const z of [0.6, 1.3]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.025, 10, 32), M.alu()); ring.rotation.y = Math.PI / 2; ring.position.set(0.61, 0.42, z); g.add(ring); cyl(g, 0.03, 0.03, 0.03, M.offwhite(), 0.6, 0.76, z + 0.18, 20, 'x'); box(g, 0.02, 0.06, 0.18, M.offwhite(), 0.6, 0.73, z - 0.12); box(g, 0.01, 0.02, 0.05, M.ledGreen(), 0.61, 0.77, z + 0.05); }
    B.blocked.push(blk(0, 0.3, 0.6, 1.6, 'an der Waschmaschine'));
    // Heizkessel
    box(g, 0.7, 1.6, 0.6, mat('boiler', { color: 0xd9d3c6, roughness: 0.6, metalness: 0.08 }), 0.35, 0, 4.4, 0, 0.02);
    cyl(g, 0.05, 0.05, 0.9, M.copper(), 0.3, 1.95, 4.4, 10);
    {
      const fx = 0.702, dark = mat('boilerDark', { color: 0x2c2a28, roughness: 0.5 }), seam = mat('boilerSeam', { color: 0x3a3631, roughness: 0.8 });
      box(g, 0.02, 0.22, 0.52, dark, fx, 1.24, 4.4, 0, 0.006);
      const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.045), new THREE.MeshBasicMaterial({ map: textTexture([{ text: '58 °C', font: 'bold 52px monospace', color: '#7dffb0' }], { w: 192, h: 88, bg: '#0d1a12' }) }));
      disp.rotation.y = Math.PI / 2; disp.position.set(fx + 0.012, 1.37, 4.26); g.add(disp);
      for (const z of [4.46, 4.56]) { cyl(g, 0.022, 0.022, 0.025, M.black(), fx + 0.02, 1.35, z, 16, 'x'); box(g, 0.006, 0.02, 0.004, M.white(), fx + 0.034, 1.36, z, 0, 0); }
      cyl(g, 0.045, 0.045, 0.03, X.chrome(), fx + 0.012, 0.98, 4.25, 24, 'x');
      const gauge = new THREE.Mesh(new THREE.CircleGeometry(0.037, 24), new THREE.MeshStandardMaterial({ map: textTexture([{ text: '1,5 bar', font: 'bold 24px Nunito, sans-serif', color: '#333' }], { w: 128, h: 128, bg: '#f4f1ea' }), roughness: 0.4 }));
      gauge.rotation.y = Math.PI / 2; gauge.position.set(fx + 0.029, 0.98, 4.25); g.add(gauge);
      for (const [y, h2, z, d2] of [[0.12, 0.003, 4.4, 0.5], [1.12, 0.003, 4.4, 0.5]]) box(g, 0.004, h2, d2, seam, fx, y, z, 0, 0);
      for (const z of [4.15, 4.65]) box(g, 0.004, 1.0, 0.003, seam, fx, 0.12, z, 0, 0);
      const brand = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.05), new THREE.MeshStandardMaterial({ map: textTexture([{ text: 'THERMOLUX', font: 'bold 34px Nunito, sans-serif', color: '#8a2f24' }], { w: 256, h: 64, bg: '#e9e4d8' }), roughness: 0.6 }));
      brand.rotation.y = Math.PI / 2; brand.position.set(fx + 0.003, 0.84, 4.4); g.add(brand);
      for (const [z, col] of [[4.25, 0xc0392b], [4.55, 0x2f6fb3]]) { cyl(g, 0.018, 0.018, 0.12, M.copper(), fx + 0.06, 0.25, z, 12, 'x'); cyl(g, 0.018, 0.018, 0.25, M.copper(), fx + 0.12, 0.125, z, 12); cyl(g, 0.034, 0.034, 0.025, mat('valve' + col, { color: col, roughness: 0.5 }), fx + 0.06, 0.3, z, 16); }
    }
    B.blocked.push(blk(0, 4.0, 0.7, 5.0, 'am Heizkessel'));
    // (Die Treppe ist jetzt echt: Kellergang und Treppenhaus in house.js)
    if (false) {
      const N = 10, rise = h / N, run = 0.22, z0 = N * run, x0 = 5.8, W = 1.2;
      const prof = new THREE.Shape(); prof.moveTo(-z0, 0);
      for (let i = 0; i < N; i++) { const zf = z0 - i * run; prof.lineTo(-zf, (i + 1) * rise); prof.lineTo(-(zf - run), (i + 1) * rise); }
      prof.lineTo(0, 0); prof.lineTo(-z0, 0);
      const body = new THREE.Mesh(new THREE.ExtrudeGeometry(prof, { depth: W, bevelEnabled: false }), mat('stairConcrete', { map: TEX.concrete([1, 1], 77), color: 0xb4ab9c, roughness: 0.95 }));
      body.rotation.y = Math.PI / 2; body.position.set(x0, 0, 0); body.castShadow = body.receiveShadow = true; g.add(body);
      const tread = mat('stairTread', { map: TEX.wood([1, 0.3]), color: 0xa27a52, roughness: 0.7 }), nose = mat('stairNose', { color: 0x6e5236, roughness: 0.6 });
      for (let i = 0; i < N; i++) {
        const zf = z0 - i * run, y = (i + 1) * rise;
        const t = new THREE.Mesh(new THREE.BoxGeometry(W - 0.04, 0.03, run + 0.02), tread); t.position.set(x0 + W / 2 + 0.02, y + 0.015, zf - run / 2 + 0.01); t.castShadow = t.receiveShadow = true; g.add(t);
        const n = new THREE.Mesh(new THREE.BoxGeometry(W - 0.04, 0.032, 0.025), nose); n.position.set(x0 + W / 2 + 0.02, y + 0.014, zf + 0.012); g.add(n);
      }
      // Geländer an der offenen Seite: Pfosten, Stäbe, Handlauf 85 cm über den Stufenkanten
      const rail = mat('stairRail', { color: 0x5a4130, roughness: 0.55 }), bal = mat('stairBal', { color: 0x2b2622, roughness: 0.5, metalness: 0.4 });
      const xr = x0 + 0.04, yAt = (z) => (z0 - z) / run * rise + 0.85;
      const post = (z, top) => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, top, 0.06), rail); p.position.set(xr, top / 2, z); p.castShadow = true; g.add(p); };
      const zA = z0 - 0.05, zB = z0 - 6.2 * run; post(zA, yAt(zA) + 0.05); post(zB, Math.min(h - 0.02, yAt(zB) + 0.05));
      const pA = new THREE.Vector3(xr, yAt(zA), zA), pB = new THREE.Vector3(xr, yAt(zB), zB), len = pA.distanceTo(pB);
      const hr = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, len, 12), rail); hr.position.copy(pA).lerp(pB, 0.5); hr.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pB.clone().sub(pA).normalize()); hr.castShadow = true; g.add(hr);
      for (let i = 1; i < 6; i++) { const z = z0 - (i + 0.5) * run, y0 = (i + 1) * rise + 0.03, y1 = yAt(z) - 0.02; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, y1 - y0, 8), bal); b.position.set(xr, (y0 + y1) / 2, z); g.add(b); }
      // Treppenloch in der Decke
      const hole = new THREE.Mesh(new THREE.PlaneGeometry(W, 1.3), new THREE.MeshBasicMaterial({ color: 0x3a2c20 })); hole.rotation.x = Math.PI / 2; hole.position.set(x0 + W / 2, h - 0.004, 0.65); g.add(hole);
    }
    // Kellerregal aus verzinktem Metall: unten Kartons („Alte Spiele“), in der Mitte Deniz' alte PC-Teile (looseSpots), darüber sein Karton „PC-Kram“
    { // vier Lochpfosten, vier Böden mit Kantblech
      const post = mat('shelfPost', { color: 0x6f747a, roughness: 0.45, metalness: 0.6 }), board = mat('shelfBoardMetal', { color: 0xaab0b5, roughness: 0.42, metalness: 0.55 }), lip = mat('shelfLip', { color: 0x8e9399, roughness: 0.4, metalness: 0.6 }), hole = mat('shelfHole', { color: 0x2c2f33, roughness: 0.8 });
      for (const x of [2.515, 3.485]) for (const z of [0.03, 0.37]) { box(g, 0.03, 1.62, 0.03, post, x, 0, z, 0, 0.004); if (z > 0.2) for (let y = 0.15; y < 1.6; y += 0.1) box(g, 0.008, 0.022, 0.002, hole, x, y, z + 0.016, 0, 0); }
      for (const y of [0.05, 0.55, 1.05, 1.55]) { box(g, 1.0, 0.025, 0.4, board, 3.0, y, 0.2, 0, 0.004); box(g, 1.0, 0.04, 0.012, lip, 3.0, y - 0.012, 0.396, 0, 0.002); }
      const carton = mat('cartonDusty', { color: 0xa88a62, roughness: 0.95 }), tape = mat('cartonTape', { color: 0xcdb98e, roughness: 0.7 });
      for (const [x, y, w2, h2, ry, z] of [[2.7, 0.075, 0.34, 0.3, 0.04, 0.19], [3.12, 0.075, 0.4, 0.26, -0.03, 0.22]]) { const b = box(g, w2, h2, 0.3, carton, x, y, z, ry, 0.01); b.castShadow = b.receiveShadow = true; box(g, w2 * 1.003, 0.004, 0.06, tape, x, y + h2, z, ry, 0); }
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.06), new THREE.MeshStandardMaterial({ map: textTexture([{ text: 'Alte Spiele', font: 'bold 30px Nunito, sans-serif', color: '#2a2a2a' }], { w: 256, h: 96, bg: '#efe6cf' }), roughness: 0.9 }));
      lab.position.set(3.12, 0.22, 0.372); lab.rotation.y = -0.03; g.add(lab);
      // Deniz' Karton „PC-Kram“ (offen, Kabel schauen raus), mit Edding beschriftet
      const kb = box(g, 0.36, 0.24, 0.3, carton, 2.76, 1.075, 0.2, 0.03, 0.01); kb.castShadow = kb.receiveShadow = true;
      for (const [y, z, rx] of [[1.262, 0.377, 1.1], [1.373, 0.066, -1.3]]) { const f = box(g, 0.35, 0.006, 0.12, carton, 0, 0, 0, 0, 0); f.position.set(2.76, y, z); f.rotation.set(rx, 0.03, 0); } // Deckel offen: vorne heruntergeklappt, hinten hochgestellt
      const pk = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.1), new THREE.MeshStandardMaterial({ map: textTexture([{ text: 'PC-Kram', font: 'italic bold 58px "Comic Sans MS", "Segoe Print", Nunito, sans-serif', color: '#1d1d24' }, { text: '– Deniz', font: 'italic bold 30px "Comic Sans MS", Nunito, sans-serif', color: '#1d1d24' }], { w: 320, h: 128, bg: '#a88a62' }), roughness: 0.95 }));
      pk.position.set(2.765, 1.155, 0.354); pk.rotation.y = 0.03; g.add(pk);
      const cab = mat('oldCable', { color: 0x1c1c1e, roughness: 0.6 }), cabG = mat('oldCableGrey', { color: 0x9a9da2, roughness: 0.6 });
      for (const [m, pts] of [[cab, [[2.68, 1.25, 0.2], [2.69, 1.38, 0.24], [2.74, 1.36, 0.33], [2.75, 1.22, 0.375]]], [cabG, [[2.84, 1.26, 0.18], [2.86, 1.4, 0.16], [2.95, 1.37, 0.1], [3.0, 1.3, 0.09]]]]) { const c = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 16, 0.007, 6), m); c.castShadow = true; g.add(c); }
    }
    B.blocked.push(blk(2.5, 0, 3.5, 0.5, 'am Regal'));
    // Rohre an der Decke
    cyl(g, 0.05, 0.05, w, mat('pipe', { color: 0x9aa0a6, roughness: 0.4, metalness: 0.6 }), w / 2, h - 0.15, 0.3, 10, 'x');
    cyl(g, 0.035, 0.035, w, mat('pipeCopperOld', { color: 0x8a5a3c, roughness: 0.6, metalness: 0.5 }), w / 2, h - 0.25, 0.45, 10, 'x');
    B.bulbs = [];
    for (const x of [2, 5]) { const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), M.ledWhite()); bulb.position.set(x, h - 0.2, 2.5); bulb.userData.bulb = B.bulbs.length; g.add(bulb); B.bulbs.push(bulb); cyl(g, 0.022, 0.022, 0.05, mat('bulbSocket', { color: 0x2a2622, roughness: 0.5 }), x, h - 0.13, 2.5, 14); cyl(g, 0.004, 0.004, 0.11, M.black(), x, h - 0.055, 2.5, 6); B.lights.push({ pos: [x, h - 0.7, 2.5], color: 0xffe2b0, intensity: 3.2, dist: 7 }); }
    { // gerahmtes Urlaubsfoto
      const c = document.createElement('canvas'); c.width = 320; c.height = 256; const x = c.getContext('2d');
      const sky = x.createLinearGradient(0, 0, 0, 130); sky.addColorStop(0, '#7fb6d8'); sky.addColorStop(1, '#d9ecf2'); x.fillStyle = sky; x.fillRect(0, 0, 320, 130);
      x.fillStyle = '#f2c14e'; x.beginPath(); x.arc(240, 52, 22, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#3d7fa6'; x.fillRect(0, 118, 320, 44); x.fillStyle = '#e8d3a4'; x.fillRect(0, 158, 320, 54);
      x.fillStyle = '#2a2a2a'; for (const [px, hh] of [[110, 44], [134, 52], [156, 30]]) { x.beginPath(); x.arc(px, 182 - hh, 7, 0, Math.PI * 2); x.fill(); x.fillRect(px - 6, 186 - hh, 12, hh - 6); }
      x.fillStyle = '#f5efe0'; x.fillRect(0, 210, 320, 46); x.fillStyle = '#4a3a2c'; x.font = 'bold 22px Nunito, sans-serif'; x.textAlign = 'center'; x.fillText('Urlaub 1998', 160, 242);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      poster(S.left, t, 0.4, 0.32, 2.5, 1.5, 0.09);
      box(S.left, 1.0, 0.04, 0.22, mat('wallShelf', { map: TEX.wood([1, 0.3]), color: 0x8c6a48, roughness: 0.75 }), 2.5, 1.13, 0.11, 0, 0.006);
      for (const [px, r, hh, col] of [[2.15, 0.05, 0.12, 0x7d8c94], [2.82, 0.065, 0.18, 0x9c4a3a], [2.98, 0.04, 0.1, 0xc9b98f]]) cyl(S.left, r, r, hh, mat('wallCan' + col, { color: col, roughness: 0.55, metalness: col === 0x7d8c94 ? 0.6 : 0.1 }), px, 1.17 + hh / 2, 0.11, 16);
      const fr = mat('photoFrame', { color: 0x4a3222, roughness: 0.6 });
      for (const [w2, h2, px, py] of [[0.46, 0.03, 2.5, 1.66], [0.46, 0.03, 2.5, 1.34], [0.03, 0.35, 2.285, 1.5], [0.03, 0.35, 2.715, 1.5]]) box(S.left, w2, h2, 0.025, fr, px, py - h2 / 2, 0.085, 0, 0.004);
    }
    // Dartscheibe, altes Fahrrad, Weihnachtskisten
    const dart = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24), mat('dart', { map: textTexture([{ text: '◎', font: 'bold 220px Arial', color: '#c22' }], { w: 256, h: 256, bg: '#1a1a1a' }), roughness: 0.8 })); dart.position.set(6.35, 1.73, 0.085); S.back.add(dart); // freie Wand rechts vom Sicherungskasten, Mitte auf Wettkampfhöhe
    const bike = new THREE.Group(); bike.position.set(6.86, 0, 1.55); bike.rotation.order = 'YXZ'; bike.rotation.set(0.12, Math.PI / 2, 0); g.add(bike); // an die Wand gelehnt
    for (const x of [-0.5, 0.5]) { const wh = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.025, 8, 24), M.rubber()); wh.position.set(x, 0.35, 0); bike.add(wh); }
    const fr = mat('bikeFrame', { color: 0x2266aa, roughness: 0.4, metalness: 0.6 });
    for (const [x, y, rz, l] of [[-0.12, 0.55, 0.9, 0.75], [0.25, 0.55, -0.6, 0.6], [0.05, 0.75, 0, 0.7]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, l, 6), fr); b.position.set(x, y, 0); b.rotation.z = rz + Math.PI / 2 * (rz === 0 ? 1 : 0); bike.add(b); }
    B.blocked.push(blk(6.2, 0.75, 7.0, 2.35, 'am Fahrrad'));
    // Aufbewahrungsboxen mit Deckel und beschriftetem Etikett
    const labels = ['Weihnachten', 'Fotos', 'Kabel'];
    for (let i = 0; i < 3; i++) {
      const x = 4.6 + (i % 2) * 0.1, y = i * 0.36;
      box(g, 0.55, 0.32, 0.4, mat('storeBox' + i, { color: [0x8c4a3e, 0x55705a, 0xa08850][i], roughness: 0.6 }), x, y, 4.75, 0, 0.02);
      box(g, 0.58, 0.04, 0.43, mat('storeLid' + i, { color: [0x6e382f, 0x405745, 0x806b3e][i], roughness: 0.55 }), x, y + 0.32, 4.75, 0, 0.012);
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.08), new THREE.MeshStandardMaterial({ map: textTexture([{ text: labels[i], font: 'bold 34px Nunito, sans-serif', color: '#2a2a2a' }], { w: 320, h: 96, bg: '#efe6cf' }), roughness: 0.9 }));
      lab.position.set(x, y + 0.17, 4.75 - 0.202); lab.rotation.y = Math.PI; g.add(lab);
    }
    B.blocked.push(blk(4.3, 4.5, 5.0, 5.0, 'an den Kisten'));
    B.outside = 'hof';
    B.doors = [{ c: [6.98, 1.0, 3.85], s: [0.14, 2.0, 0.84], label: 'Kellertür', auto: 'keller' }];
    B.spawn = { x: 6.05, z: 3.35, look: [2.4, 2.4] };
    // Alte PC-Teile im verstaubten Keller (Start)
    B.looseSpots = { mobo: [2.76, 0.578, 0.2, 0.04, 'im Kellerregal'], cpu: [3.25, 0.578, 0.2, -0.14, 'im Kellerregal'], psu: [3.25, 1.078, 0.2, 0.12, 'im Kellerregal'], gpu: [2.76, 1.322, 0.2, 0.06, 'im Kellerregal'] }; // alles im Regal, nichts auf dem Boden
    { const fb = new THREE.Group(); fb.position.set(5.3, 1.3, 0.09); S.back.add(fb); box(fb, 0.5, 0.7, 0.12, mat('fusebox', { color: 0xd8d4c8, roughness: 0.6 }), 0, 0, 0); for (let i = 0; i < 6; i++) box(fb, 0.05, 0.1, 0.02, M.black(), -0.15 + i * 0.06, 0.45, 0.07); box(fb, 0.03, 0.03, 0.01, M.ledGreen(), 0.18, 0.6, 0.07); }
    B.props = [{ c: [5.3, 1.65, 0.15], s: [0.55, 0.75, 0.2], label: 'Sicherungskasten', hint: 'Meine Bude', action: 'company' }]; // Hinweis folgt dem Fensternamen (World.updateAim)
    B.unpack = [{ c: [3.0, 0.95, 0.27], s: [1.0, 1.7, 0.56], label: 'Kellerregal' }]; // Paket tragen: am Regal auspacken (Rigs im Keller zählen auch)
  } else if (def.style === 'workshop') {
    S = shell(def, {
      floorMat: mat('floorWork', { map: TEX.concrete([4, 3], 132), roughness: 0.85 }),
      wallMatA: wallMat('workA', TEX.brick([4, 2])), wallMatB: wallMat('workB', TEX.brick([4, 2])), baseboard: M.steel(),
      holes: { right: [{ from: 2.5, to: 6.0, y0: 0, y1: 3.0 }], back: [{ from: 8.0, to: 9.0, y0: 0, y1: 2.1 }] },
    });
    // Rolltor
    const rt = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 3.0), mat('rolltor', { map: TEX.corrugated([1, 6], '#8e9aa6'), roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide }));
    rt.rotation.z = Math.PI / 2; rt.position.set(4.25, 1.5, 0.0); rt.rotation.set(0, 0, 0); S.right.add(rt);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.1, 0.05), mat('shopDoor', { color: 0x5a6b48, roughness: 0.6 })); door.position.set(8.5, 1.05, 0.0); S.back.add(door);
    doorTrim(S.back, 8.5, 1.0, 2.1, 0.075, 0.025, mat('shopDoorFrame', { color: 0x46523a, roughness: 0.55 }), -1);
    // Kleines Emailschild über der Tür zum Laden (das große Ladenschild hängt vorne an der Straße, nicht in der Werkstatt)
    const sign = textTexture([{ text: 'LADEN', font: 'bold 92px Arial', color: '#fff' }, { text: 'Elektro Brandt · seit 1985', font: '34px Arial', color: '#ffd' }], { w: 1024, h: 256, bg: '#1b4d8f' });
    poster(S.back, sign, 1.2, 0.3, 8.5, 2.48, 0.085);
    const g = S.root;
    const wb = mat('workbench', { color: 0x7a5a3a, roughness: 0.8 });
    box(g, 2.6, 0.06, 0.8, wb, 1.6, 0.85, 0.4); for (const x of [0.4, 2.8]) box(g, 0.06, 0.85, 0.7, M.steel(), x, 0, 0.4);
    const peg = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.0), mat('pegboardHf', { map: TEX.pegboard([12, 5]), roughness: 0.85 })); peg.position.set(1.6, 1.6, 0.09); S.back.add(peg); // Hartfaser-Lochwand (Löcher alle 2,5 cm)
    for (let i = 0; i < 6; i++) box(g, 0.04, 0.25, 0.02, M.steel(), 0.6 + i * 0.35, 1.3, 0.1);
    box(g, 0.45, 0.35, 0.35, M.black(), 0.9, 0.91, 0.35); box(g, 0.4, 0.28, 0.01, M.screen(), 0.9, 0.95, 0.53);
    B.blocked.push(blk(0, 0, 3.0, 1.0, 'an der Werkbank'));
    // Kartons "Elektro Brandt"
    for (let i = 0; i < 6; i++) box(g, 0.5, 0.4, 0.5, mat('carton', { color: 0xb08a5a, roughness: 0.9 }), 0.35 + (i % 2) * 0.55, Math.floor(i / 2) * 0.4, 7.3);
    B.blocked.push(blk(0, 7.0, 1.0, 8.0, 'an den Kartons'));
    for (let x = 2; x < w; x += 3) { box(g, 1.5, 0.05, 0.12, M.tube(), x, h - 0.3, d / 2); B.lights.push({ pos: [x, h - 0.5, d / 2], color: 0xf4f8ff, intensity: 4.5, dist: 9 }); }
    B.trays = trays(g, [2.4, 5.6].map((z) => ({ z, x0: 0.4, x1: w - 0.4, y: h - 0.4 })), h); // Kabeltrassen: Miner-Kabel gehen hoch statt quer über den Boden
    B.walkways = [{ x0: 0.5, x1: w - 0.5, z0: 1.18, z1: 1.42 }]; // gelbe Linie: kein Kabel darüber
    B.windowless = true; // kein Fenster: bei Stromausfall auch tagsüber dunkel (World.updateDaylight)
    B.blocked.push(blk(0, 1.0, 3.0, 1.7, 'vor Papas Werkbank')); // Papa muss an seinen Tisch kommen
    exitSign(B, g, 8.5, 2.25, 0, [0, 0, 1]); // über der Tür zum Laden
    const floorLine = new THREE.Mesh(new THREE.PlaneGeometry(w - 1, 0.08), mat('lineYellow', { color: 0xe6c200, roughness: 0.6 })); floorLine.rotation.x = -Math.PI / 2; floorLine.position.set(w / 2, 0.004, 1.3); g.add(floorLine);
    B.outside = 'yard';
    B.doors = [{ c: [8.5, 1.05, 0.06], s: [1.0, 2.1, 0.16], label: 'Ausgang durch den Laden' }, { c: [9.95, 1.5, 4.25], s: [0.16, 3.0, 3.5], label: 'Rolltor' }];
    B.spawn = { x: 8.5, z: 1.4, look: [4.5, 5.0] };
    B.props = [{ c: [1.6, 1.0, 0.4], s: [2.6, 0.3, 0.8], label: 'Werkbank', hint: 'Fähigkeiten', action: 'techs' }, { c: [0.9, 1.1, 0.35], s: [0.45, 0.35, 0.35], label: 'Alter Fernseher', hint: 'Börse', action: 'market' }];
    if (opt.home) { // Nach dem Umzug: Papas Ecke hinten links – Feldbett an der Wand, dein Schreibtisch aus der Wohnung mit Monitor (Bereiche: HOME_RECTS in data/papa.js)
      const put = (type, x, z, ry = 0, parent = g) => { const f = instance('furn:' + type, () => furniture(type), { lod: false }); f.position.set(x, 0, z); f.rotation.y = ry; parent.add(f); return f; };
      put('cot', 0.47, 5.95);
      const dk = new THREE.Group(); dk.position.set(2.15, 0, 7.75); dk.rotation.y = Math.PI; g.add(dk); // Schreibtisch mit dem Rücken zur Wand
      put('desk', 0, 0, 0, dk).traverse((m) => { if (m.isMesh && m.material?.name === 'darkMetal') m.userData.focusHide = true; });
      put('monitor', -0.15, -0.11, 0, dk).position.y = 0.74;
      const scrC = document.createElement('canvas'); scrC.width = 1024; scrC.height = 576; const scr = new THREE.CanvasTexture(scrC); scr.colorSpace = THREE.SRGBColorSpace; scr.anisotropy = 8;
      const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.49, 0.285), new THREE.MeshStandardMaterial({ map: scr, emissive: 0xffffff, emissiveMap: scr, emissiveIntensity: 0.9, roughness: 0.95 })); sm.position.set(-0.15, 0.74 + 0.32, -0.098); dk.add(sm);
      B.screens.push({ canvas: scrC, tex: scr, kind: 'pc', mesh: sm, seat: { eye: 1.18, d: 0.72, dx: 0.06 } });
      put('chair', 0.35, 0.75, 0.5, dk);
      put('desklamp', 0.55, -0.12, 0, dk).position.y = 0.74;
      { // Alter Büro-PC unterm Tisch: der Monitor läuft nicht ohne Rechner (Netzkabel hinten in die Wanddose)
        const beige = mat('officePc', { color: 0xd8d2c0, roughness: 0.55 }), px = -0.42;
        box(dk, 0.18, 0.4, 0.4, beige, px, 0.015, 0.0, 0, 0.008);
        box(dk, 0.14, 0.03, 0.006, M.black(), px, 0.3, 0.203, 0, 0.002); box(dk, 0.012, 0.012, 0.006, M.ledGreen(), px + 0.05, 0.08, 0.203, 0, 0);
        cyl(dk, 0.011, 0.011, 0.006, M.offwhite(), px, 0.08, 0.203, 16, 'z');
        box(dk, 0.08, 0.08, 0.012, M.white(), px + 0.16, 0.26, -0.244, 0, 0.004);
        box(dk, 0.03, 0.035, 0.02, M.black(), px + 0.16, 0.282, -0.228, 0, 0.003);
        cables(dk, [[[[px + 0.04, 0.33, -0.2], [px + 0.05, 0.3, -0.222], [px + 0.09, 0.17, -0.226], [px + 0.14, 0.2, -0.226], [px + 0.16, 0.27, -0.225], [px + 0.16, 0.285, -0.222]], 0.0035]]);
      }
      B.blocked.push(blk(0, 4.9, 0.95, 7.0, 'am Feldbett'), blk(1.3, 6.7, 3.0, 8.0, 'am Schreibtisch'));
      B.props.push({ c: [0.47, 0.25, 5.95], s: [0.8, 0.5, 1.95], label: 'Feldbett', hint: 'Schlafen', action: 'sleep' }, { c: [2.3, 1.08, 7.85], s: [0.55, 0.4, 0.12], label: 'PC-Monitor', hint: 'Börse', action: 'market', home: true });
      B.lights.push({ pos: [2.2, 1.0, 7.6], color: 0xffb46b, intensity: 0.5, dist: 1.8 }); // Schreibtischlampe
      B.bedSpawn = { x: 1.25, z: 5.9, look: [5, 4] }; // Aufwachen am Feldbett
    }
  } else if (def.style === 'warehouse') {
    S = shell(def, {
      floorMat: mat('floorEpoxy', { map: TEX.epoxy([8, 6]), roughness: 0.35, metalness: 0.1 }),
      wallMatA: wallMat('whA', TEX.corrugated([10, 3], '#a9b1b9')), wallMatB: wallMat('whB', TEX.corrugated([8, 3], '#b3bac1')), baseboard: mat('kick', { color: 0x3d4148 }), thick: 0.25,
      holes: { back: [{ from: 6, to: 10, y0: 0, y1: 4.5 }, { from: 14, to: 18, y0: 0, y1: 4.5 }] },
    });
    for (const x of [8, 16]) { const rt = new THREE.Mesh(new THREE.PlaneGeometry(4, 4.5), mat('rolltorW', { map: TEX.corrugated([1, 8], '#6e7b88'), roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide })); rt.position.set(x, 2.25, 0); S.back.add(rt); }
    const g = S.root;
    const col = mat('steelBeam', { color: 0x2f5f9a, roughness: 0.5, metalness: 0.6 });
    for (const x of [6, 12, 18]) for (const z of [5.5, 10.5]) { box(g, 0.35, h, 0.35, col, x, 0, z); B.blocked.push(blk(x - 0.5, z - 0.5, x + 0.5, z + 0.5, 'an der Säule')); }
    box(g, w, 0.4, 0.25, col, w / 2, h - 0.5, 0.3);
    // Büro-Container
    box(g, 5, 2.6, 3, mat('officeCont', { color: 0xe7e9ec, roughness: 0.6 }), 2.5, 0, d - 1.5);
    box(g, 1.2, 0.8, 0.02, M.window(), 1.5, 1.2, d - 3.01); box(g, 1.2, 0.8, 0.02, M.window(), 3.5, 1.2, d - 3.01);
    { const dg = new THREE.Group(); dg.position.set(5.0, 0, d - 1.4); dg.rotation.y = Math.PI / 2; g.add(dg); // Tür zur Halle (lokal: Raumseite +z = Halle)
      box(dg, 0.9, 2.0, 0.03, mat('contDoor', { color: 0x9aa3ad, roughness: 0.5, metalness: 0.3 }), 0, 0, 0.015, 0, 0.005);
      doorTrim(dg, 0, 0.9, 2.0, 0, 0.03, mat('contFrame', { color: 0x5c636b, roughness: 0.5, metalness: 0.5 }), 1); }
    const logo = textTexture([{ text: 'HASHWERK', font: 'bold 110px Arial', color: '#ffb000' }, { text: 'MINING GmbH', font: 'bold 44px Arial', color: '#fff' }], { w: 1024, h: 320, bg: '#16181d' });
    poster(S.left, logo, 6, 1.9, 8, 4.5, 0.14);
    B.blocked.push(blk(0, d - 3, 5, d));
    // Paletten
    for (let i = 0; i < 3; i++) { box(g, 1.2, 0.15, 1.0, mat('pallet', { color: 0xb59263, roughness: 0.9 }), w - 1.2, 0, d - 1 - i * 1.3); box(g, 1.1, 0.9, 0.9, mat('carton', { color: 0xb08a5a, roughness: 0.9 }), w - 1.2, 0.15, d - 1 - i * 1.3); }
    B.blocked.push(blk(w - 2, d - 4.5, w, d));
    // Bodenmarkierung
    const ln = mat('lineYellow', { color: 0xe6c200, roughness: 0.6 });
    for (const z of [3.0, 8.0, 13.0]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(w - 2, 0.12), ln); l.rotation.x = -Math.PI / 2; l.position.set(w / 2, 0.004, z); g.add(l); }
    for (let x = 4; x < w; x += 8) for (let z = 4; z < d; z += 8) { const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.25, 16), M.darkMetal()); lamp.position.set(x, h - 0.6, z); g.add(lamp); const lg = new THREE.Mesh(new THREE.CircleGeometry(0.38, 16), M.tube()); lg.rotation.x = Math.PI / 2; lg.position.set(x, h - 0.74, z); g.add(lg); B.lights.push({ pos: [x, h - 1, z], color: 0xf6f8ff, intensity: 18, dist: 16 }); }
    B.trays = trays(g, [2.6, 5.5, 8.0, 10.5, 13.4].map((z) => ({ z, x0: 0.6, x1: w - 0.6, y: 3.8 })), h); // Kabeltrassen über den Säulenreihen und dazwischen
    B.walkways = [3.0, 8.0, 13.0].map((z) => ({ x0: 1, x1: w - 1, z0: z - 0.15, z1: z + 0.15 })); // gelbe Linien
    B.windowless = true; // Rolltore zu, nur die Container-Fenster
    exitSign(B, g, 5.0, 2.15, d - 1.4, [1, 0, 0]); // über der Container-Tür
    B.outside = 'industrial';
    B.doors = [{ c: [8, 2.25, 0.1], s: [4, 4.5, 0.2], label: 'Rolltor' }, { c: [16, 2.25, 0.1], s: [4, 4.5, 0.2], label: 'Rolltor' }];
    B.spawn = { x: 8, z: 1.6, look: [12, 10] };
    B.props = [{ c: [2.5, 1.3, d - 1.5], s: [5, 2.6, 3], label: 'Büro-Container', hint: 'Firma', action: 'company' }];
  } else if (def.style === 'datacenter') {
    S = shell(def, {
      floorMat: mat('floorRaised', { map: TEX.tiles([w / 0.6, d / 0.6]), roughness: 0.5, metalness: 0.05 }),
      wallMatA: wallMat('dcA', TEX.plaster([6, 2], '#e9edf1')), wallMatB: wallMat('dcB', TEX.plaster([6, 2], '#dfe4ea')), baseboard: mat('dcKick', { color: 0x30353d }), thick: 0.3,
    });
    const g = S.root;
    // NOC-Glasraum: Glaswand vorne, seitlich mit Tür (z 3.35–4.15); drinnen drei Arbeitsplätze mit Monitor auf Fuß und Stuhl
    { const gl = M.window(), fr = mat('dcFrame', { color: 0x30353d, roughness: 0.45, metalness: 0.6 });
      box(g, 8, 3, 0.05, gl, 4, 0, 4.5); box(g, 0.05, 3, 3.3, gl, 8, 0, 1.65); box(g, 0.05, 3, 0.3, gl, 8, 0, 4.35); box(g, 0.05, 0.9, 0.9, gl, 8, 2.1, 3.75);
      merged(g, [boxGeo(0.08, 2.1, 0.05, 8, 0, 3.325), boxGeo(0.08, 2.1, 0.05, 8, 0, 4.175), boxGeo(0.08, 0.06, 0.9, 8, 2.07, 3.75)], fr); // Türrahmen
      const legs = [], stands = [];
      for (let i = 0; i < 3; i++) {
        const x = 1.5 + i * 2.2;
        box(g, 1.6, 0.04, 0.7, mat('nocDesk', { color: 0xf2f2f2, roughness: 0.4 }), x, 0.74, 2.2); box(g, 1.2, 0.5, 0.04, M.screen(), x, 0.92, 1.95);
        for (const sx of [-0.74, 0.74]) for (const sz of [-0.3, 0.3]) legs.push(boxGeo(0.04, 0.74, 0.04, x + sx, 0, 2.2 + sz));
        stands.push(boxGeo(0.36, 0.015, 0.2, x, 0.78, 1.97), boxGeo(0.07, 0.16, 0.03, x, 0.795, 1.915)); // Monitorfuß und Hals
        const ch = instance('furn:chair', () => furniture('chair'), { lod: false }); ch.position.set(x, 0, 2.95); ch.rotation.y = (i - 1) * 0.12; g.add(ch); // zum Tisch gedreht
        B.blocked.push(blk(x - 0.82, 1.83, x + 0.82, 2.57), blk(x - 0.28, 2.68, x + 0.28, 3.24));
      }
      merged(g, legs, M.darkMetal()); merged(g, stands, M.darkMetal()); }
    B.blocked.push({ ...blk(0, 0, 8.5, 5.0), walk: true }); // NOC: begehbar, aber kein Stellplatz (World.collides)
    B.blocked.push(blk(0, 4.44, 8.06, 4.56), blk(7.94, 0, 8.06, 3.35), blk(7.94, 4.15, 8.06, 4.56)); // Glaswände
    B.funnels = [{ x: 8, z: 3.75 }]; // Türzug an der NOC-Glastür (World.doorAssist)
    // Großer Status-Bildschirm
    const scr = document.createElement('canvas'); scr.width = 1024; scr.height = 512; const sTex = new THREE.CanvasTexture(scr); sTex.colorSpace = THREE.SRGBColorSpace;
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 2.7), new THREE.MeshStandardMaterial({ map: sTex, emissive: 0xffffff, emissiveMap: sTex, emissiveIntensity: 1, roughness: 0.3 })); sm.position.set(18, 3.6, 0.2); S.back.add(sm); // Unterkante 2,25 m: über den Racks (2,0 m)
    B.blocked.push(blk(15, 0, 21, 1.6, 'unter dem NOC-Bildschirm'));
    B.screens.push({ canvas: scr, tex: sTex, kind: 'dc' });
    // Kabeltrassen
    { const rods = [], bars = [], yel = [];
      B.trays = [];
      for (let z = 7; z < d; z += 8) { B.trays.push({ z, x0: 11.2, x1: w - 1.2, y: h - 0.37 }); // Kabel der Geräte gehen hier in den Doppelboden; Trassen als Reserve
        bars.push(boxGeo(w - 12, 0.06, 0.3, w / 2 + 5, h - 0.4, z)); for (let x = 11.35; x < w - 1.2; x += 0.9) yel.push(boxGeo(0.04, 0.04, 0.26, x, h - 0.34, z)); // Trasse läuft von x 11 bis w − 1: Kabel nur darauf
        for (let x = 11.6; x < w - 1; x += 1.8) { for (const s of [-1, 1]) rods.push(new THREE.CylinderGeometry(0.006, 0.006, 0.43, 6).translate(x, h - 0.215, z + s * 0.19)); bars.push(boxGeo(0.04, 0.03, 0.44, x, h - 0.43, z)); } // Gewindestangen zur Decke, Querträger unter der Trasse
      }
      merged(g, rods, M.steel(), false); merged(g, bars, M.steel()); merged(g, yel, M.cableYellow(), false); }
    for (let x = 4; x < w; x += 6) for (let z = 3; z < d; z += 6) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), M.tube()); p.rotation.x = Math.PI / 2; p.position.set(x, h - 0.02, z); g.add(p); }
    for (let x = 6; x < w; x += 12) for (let z = 8; z < d; z += 10) B.lights.push({ pos: [x, h - 0.6, z], color: 0xf0f6ff, intensity: 11, dist: 14 });
    // gelochte Bodenplatten-Reihen (Kaltgänge)
    B.windowless = true; B.raisedFloor = true; // Doppelboden: Gerätekabel gehen nach unten (World.syncDevCables)
    const pm = mat('perfTile', { map: TEX.perfTile([1, 1]), roughness: 0.5 });
    for (let z = 7; z < d - 1; z += 4) { const l = new THREE.Mesh(new THREE.PlaneGeometry(w - 10, 0.6), pm); l.rotation.x = -Math.PI / 2; l.position.set(w / 2 + 4, 0.003, z); g.add(l); }
    B.outside = 'city';
    { const dr = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.2, 0.06), mat('dcDoor', { color: 0x8a939e, roughness: 0.4, metalness: 0.5 })); dr.position.set(d - 20, 1.1, 0.16); S.left.add(dr); exitSign(B, g, 0, 2.45, 20, [1, 0, 0], 'AUSGANG');
      doorTrim(S.left, d - 20, 1.0, 2.2, 0.15, 0.19, mat('dcDoorFrame', { color: 0x5f6873, roughness: 0.4, metalness: 0.5 }), 1); }
    B.doors = [{ c: [0.08, 1.1, 20], s: [0.16, 2.2, 1.0], label: 'Ausgang' }];
    B.spawn = { x: 1.3, z: 20, look: [18, 13] };
    B.props = [{ c: [18, 3.6, 0.3], s: [5.4, 2.7, 0.3], label: 'NOC-Großbildschirm', hint: 'Rangliste', action: 'ranking' }, { c: [3.7, 1.1, 2.1], s: [6.2, 0.75, 0.9], label: 'NOC-Arbeitsplätze', hint: 'Börse', action: 'market' }];
  } else if (def.style === 'fjord') {
    S = shell(def, {
      floorMat: mat('floorFjord', { map: TEX.concrete([16, 10], 140), roughness: 0.8 }),
      wallMatA: mat('fjordGlass', { color: 0xa8d0f0, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.18, depthWrite: false }),
      wallMatB: wallMat('fjB', TEX.corrugated([16, 4], '#56606b')), baseboard: mat('kick', { color: 0x3d4148 }), thick: 0.3,
    });
    const g = S.root;
    const frame = mat('fjFrame', { color: 0x2b2f36, roughness: 0.5, metalness: 0.7 });
    for (let x = 0; x <= w; x += 8) { box(g, 0.4, h, 0.4, frame, x, 0, 0); box(g, 0.4, h, 0.4, frame, x, 0, d); B.blocked.push(blk(x - 0.5, 0, x + 0.5, 0.5)); B.blocked.push(blk(x - 0.5, d - 0.5, x + 0.5, d)); }
    for (let x = 0; x <= w; x += 8) box(g, 0.3, 0.6, d, frame, x, h - 0.6, d / 2);
    box(g, w, 0.4, 0.3, frame, w / 2, h - 0.4, 0); box(g, w, 0.3, 0.3, frame, w / 2, 3.0, 0);
    const logo = textTexture([{ text: 'HASHWERK NORD', font: 'bold 110px Arial', color: '#7fe3ff' }, { text: '100 % Wasserkraft', font: 'bold 50px Arial', color: '#fff' }], { w: 1024, h: 320, bg: '#101418' });
    poster(S.left, logo, 12, 3.8, 20, 8, 0.16);
    { const hs = [], ds = [], rs = []; // Hallenstrahler an Pendelstangen unter den Dachträgern (x = 8, 24, … liegt unter einem Träger)
      for (let x = 8; x < w; x += 16) for (let z = 8; z < d; z += 12) {
        hs.push(new THREE.CylinderGeometry(0.4, 0.5, 0.25, 16).translate(x, h - 1.0, z)); ds.push(new THREE.CircleGeometry(0.38, 16).rotateX(Math.PI / 2).translate(x, h - 1.13, z)); rs.push(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 6).translate(x, h - 0.735, z));
        B.lights.push({ pos: [x, h - 1.3, z], color: 0xeaf4ff, intensity: 60, dist: 30 });
      }
      merged(g, hs, M.darkMetal(), false); merged(g, ds, M.tube(), false); merged(g, rs, M.steel(), false); }
    B.trays = trays(g, [4, 8, 12, 16, 20, 24, 28, 32, 36].map((z) => ({ z, x0: 0.6, x1: w - 0.6, y: 4.2 })), h); // Kabeltrassen alle 4 m
    B.outside = 'fjord';
    { const dr = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.4, 0.06), mat('fjDoor', { color: 0x3b4450, roughness: 0.4, metalness: 0.6 })); dr.position.set(d - 20, 1.2, 0.165); S.left.add(dr); const pl = textTexture([{ text: 'UTGANG · AUSGANG', font: 'bold 40px Arial', color: '#fff' }], { w: 512, h: 96, bg: '#1a8f3a' }); poster(S.left, pl, 1.2, 0.22, d - 20, 2.7, 0.155);
      doorTrim(S.left, d - 20, 1.2, 2.4, 0.15, 0.195, frame, 1); }
    B.doors = [{ c: [0.1, 1.2, 20], s: [0.2, 2.4, 1.2], label: 'Ausgang' }];
    B.spawn = { x: 1.6, z: 20, look: [32, 20] };
    B.props = [{ c: [0.2, 8, 20], s: [0.3, 3.8, 12], label: 'HASHWERK NORD', hint: 'Rangliste', action: 'ranking' }];
  }
  // Decken-Material passend zum Raum
  const ceilMat = { bedroom: mat('ceilBed', { color: 0xf3f0ea, roughness: 1, side: THREE.DoubleSide }), basement: mat('ceilBase', { map: TEX.concrete([3, 2], 150), roughness: 1, side: THREE.DoubleSide }), workshop: mat('ceilWork', { map: TEX.concrete([4, 3], 120), roughness: 1, side: THREE.DoubleSide }), warehouse: mat('ceilWh', { map: TEX.corrugated([10, 6], '#6f7780'), roughness: 0.8, side: THREE.DoubleSide }), datacenter: mat('ceilDc', { map: TEX.tiles([w / 1.2, d / 1.2]), roughness: 0.9, side: THREE.DoubleSide }), fjord: mat('ceilFj', { color: 0x1e252d, roughness: 0.6, metalness: 0.4, transparent: true, opacity: 0.55, side: THREE.DoubleSide }) }[def.style];
  if (ceilMat) S.ceil.material = ceilMat;
  S.root.userData.walls = S.walls;
  return { ...B, root: S.root, walls: S.walls, ceil: S.ceil };
}

// Tapete der Wohnung: vergilbte Raufaser mit Schmutzschleiern (pro Wand 3 × 2 Kacheln)
let _wp = null, _stain = null;
function wallpaperTex() {
  if (_wp) return _wp;
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#ddd3b8'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { const x = Math.random() * 512, y = Math.random() * 512, r = 0.5 + Math.random() * 1.1; g.fillStyle = Math.random() < 0.5 ? 'rgba(255,250,235,.22)' : 'rgba(120,100,70,.09)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  for (let i = 0; i < 8; i++) { const x = Math.random() * 512, y = Math.random() * 512, r = 60 + Math.random() * 140; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(150,125,80,.06)'); gr.addColorStop(1, 'rgba(150,125,80,0)'); g.fillStyle = gr; g.fillRect(0, 0, 512, 512); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1.5); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.shared = true; return (_wp = t);
}
// Wasserfleck: unregelmäßige braune Ränder, nach außen ausgefranst
function stainTex() {
  if (_stain) return _stain;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.filter = 'blur(3px)';
  for (let ring = 0; ring < 4; ring++) {
    const R = 50 + ring * 20; g.beginPath();
    for (let a = 0; a <= 64; a++) { const t = (a / 64) * Math.PI * 2, r = R * (0.82 + 0.18 * Math.sin(t * 3 + ring) + 0.08 * Math.sin(t * 7 + ring * 2)); const x = 128 + Math.cos(t) * r, y = 128 + Math.sin(t) * r * 0.8; a ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.closePath(); g.fillStyle = `rgba(125,95,50,${0.1 - ring * 0.018})`; g.fill(); g.strokeStyle = `rgba(110,78,36,${0.16 - ring * 0.03})`; g.lineWidth = 4 + ring * 2; g.stroke();
  }
  g.filter = 'none';
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 120); gr.addColorStop(0, 'rgba(140,110,60,.12)'); gr.addColorStop(1, 'rgba(140,110,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.shared = true; return (_stain = t);
}

// Umgebung außerhalb des Raums
const facadeCache = new Map();
export const nightMats = [];
export const nightGround = [];
// Fassade mit Fensterraster; nachts gehen zufällig Fenster an (emissiveMap)
let fseed = 0x5bd1e995;
const frand = () => { fseed |= 0; fseed = (fseed + 0x6d2b79f5) | 0; let t = Math.imul(fseed ^ (fseed >>> 15), 1 | fseed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function facadeMat(col, rand = frand) {
  const key = 'facade' + col; if (facadeCache.has(key)) return facadeCache.get(key);
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const gg = c.getContext('2d'); gg.fillStyle = col; gg.fillRect(0, 0, 256, 256);
  const e = document.createElement('canvas'); e.width = 256; e.height = 256; const ge = e.getContext('2d'); ge.fillStyle = '#000'; ge.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) { const px = 22 + x * 58, py = 30 + y * 74; gg.fillStyle = '#5b6b78'; gg.fillRect(px, py, 34, 44); gg.fillStyle = '#f4efe6'; gg.fillRect(px - 3, py + 44, 40, 5); gg.fillRect(px + 15, py, 4, 44); if (rand() < 0.45) { ge.fillStyle = rand() < 0.5 ? '#ffcf7a' : '#ffb35c'; ge.fillRect(px, py, 34, 44); } }
  const t = new THREE.CanvasTexture(c), te = new THREE.CanvasTexture(e); t.colorSpace = te.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: te, emissiveIntensity: 0, roughness: 0.9 }); m.userData.shared = t.userData.shared = te.userData.shared = true; facadeCache.set(key, m); nightMats.push(m); return m;
}
export function buildOutside(kind, def, off = null) {
  const g = new THREE.Group();
  if (kind === 'hof') { // Hinterhof des Altbaus (Wohnung und Keller): in Haus-Koordinaten gebaut, in die Szene verschoben
    const hof = buildHof(nightMats, nightGround, facadeMat);
    if (off) hof.position.set(-off[0], -off[1], -off[2]);
    g.add(hof); return g;
  }
  const { w, d } = def;
  const grass = mat('grass', { color: 0x5d8a44, roughness: 1 }); grass.userData.day ??= grass.color.clone(); grass.userData.night ??= new THREE.Color(0x1d2a1f); if (!nightGround.includes(grass)) nightGround.push(grass);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, kind === 'fjord' ? 300 : 600), kind === 'city' || kind === 'industrial' ? mat('asphalt', { map: TEX.concrete([60, 60], 70), roughness: 1 }) : grass);
  ground.rotation.x = -Math.PI / 2; ground.position.set(w / 2, -0.12, kind === 'fjord' ? 130 : d / 2); ground.receiveShadow = true; g.add(ground);
  if (kind === 'fjord') { const quay = new THREE.Mesh(new THREE.BoxGeometry(600, 2, 6), mat('quay', { color: 0x6f747a, roughness: 0.9 })); quay.position.set(w / 2, -1.1, -23); g.add(quay); }
  // Fester Seed: jedes Mal dieselbe Kulisse
  let seed = 0x9e3779b9 ^ (kind.length * 977 + (def.style || '').length * 131);
  const rand = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const rnd = (a, b) => a + rand() * (b - a);
  // Blickachse aus dem Fenster (Schlafzimmer: Rückwand, Richtung −z) freihalten
  const view = def.style === 'bedroom' ? -Math.PI / 2 : null, inView = (a, deg) => view != null && Math.abs(Math.atan2(Math.sin(a - view), Math.cos(a - view))) < THREE.MathUtils.degToRad(deg);
  if (kind === 'town' || kind === 'garden' || kind === 'yard') {
    // Nachbarhäuser & Bäume
    const roofM = mat('roof', { color: 0x8f3b2a, roughness: 0.8 }); roofM.userData.day ??= roofM.color.clone(); roofM.userData.night ??= new THREE.Color(0x2e1a1c); if (!nightGround.includes(roofM)) nightGround.push(roofM);
    // Fassaden mit Fensterraster; nachts gehen zufällig Fenster an (emissiveMap)
    const facade = (col) => facadeMat(col, rand);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + rnd(-0.1, 0.1), front = inView(a, 80); let r = rnd(16, 30); if (front) r = rnd(40, 48);
      const x = w / 2 + Math.cos(a) * r, z = d / 2 + Math.sin(a) * r;
      const hw = rnd(6, 9), hd = rnd(6, 8); let hh = rnd(5, 8); if (front) hh = rnd(4.6, 5.6);
      const house = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, hd), facade(['#ece2cc', '#dccaa8', '#cfd8dc', '#e8d2c0'][i % 4])); house.position.set(x, hh / 2, z); house.lookAt(w / 2, hh / 2, d / 2); house.castShadow = true; g.add(house);
      // Satteldach (Dreiecksprisma)
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(hw * 0.62, hw * 0.62, hd + 0.6, 3, 1), roofM);
      roof.position.set(x, hh + hw * 0.18, z); roof.scale.set(1, 1, 0.55); roof.quaternion.copy(house.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0))); roof.castShadow = true; g.add(roof);
      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.6, 0.6), mat('chimney', { color: 0x8a5a48, roughness: 0.9 })); chim.position.set(x + rnd(-1.5, 1.5), hh + 1.6, z + rnd(-1, 1)); g.add(chim);
    }
    if (def.style === 'bedroom') {
      // Ferne Häuserzeile vor dem Fenster: niedrige Silhouetten mit warmen Fenstern
      for (let k = 0; k < 7; k++) {
        const a = view + THREE.MathUtils.degToRad(-58 + k * 15 + rnd(-3, 3)), r = rnd(34, 44), hw = rnd(5, 8), hd = rnd(5, 7), hh = rnd(4.2, 5.4);
        const x = w / 2 + Math.cos(a) * r, z = d / 2 + Math.sin(a) * r;
        const house = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, hd), facade(['#e8d2c0', '#dccaa8', '#ece2cc'][k % 3])); house.position.set(x, hh / 2, z); house.lookAt(w / 2, hh / 2, d / 2); g.add(house);
        const roof = new THREE.Mesh(new THREE.CylinderGeometry(hw * 0.62, hw * 0.62, hd + 0.6, 3, 1), roofM); roof.position.set(x, hh + hw * 0.18, z); roof.scale.set(1, 1, 0.55); roof.quaternion.copy(house.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0))); g.add(roof);
      }
      // Dachgeschoss: das eigene Haus steht darunter, man blickt über die Dächer
      g.position.y = -4.6;
      const own = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 4.4, d + 0.4), facade('#e8dcc4')); own.position.set(w / 2, 2.2, d / 2); g.add(own); // endet unter dem Zimmerboden (kein Z-Fighting)
    }
    for (let i = 0; i < 24; i++) { const a = rand() * Math.PI * 2, r = inView(a, 80) ? rnd(16, 38) : rnd(10, 40); const t = new THREE.Group(); t.position.set(w / 2 + Math.cos(a) * r, 0, d / 2 + Math.sin(a) * r); cyl(t, 0.15, 0.2, 2, mat('trunk', { color: 0x5b3b24 }), 0, 1, 0, 8); const c = new THREE.Mesh(new THREE.SphereGeometry(rnd(1.2, 2), 10, 8), mat('treeTop', { color: 0x3f7a36, roughness: 0.9 })); c.position.y = 2.8; c.castShadow = true; t.add(c); g.add(t); }
  } else if (kind === 'industrial' || kind === 'city') {
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = rnd(45, 80); const bw = rnd(10, 25), bh = kind === 'city' ? rnd(15, 60) : rnd(6, 14), bd = rnd(10, 25); const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat('bld' + (i % 3), { color: [0x9aa3ad, 0x7f8a96, 0xb5bcc4][i % 3], roughness: 0.8 })); b.position.set(w / 2 + Math.cos(a) * r, bh / 2, d / 2 + Math.sin(a) * r); g.add(b); }
  } else if (kind === 'fjord') {
    const water = new THREE.Mesh(new THREE.PlaneGeometry(1200, 500), mat('fjordWater', { color: 0x1f4f6e, roughness: 0.08, metalness: 0.6 }));
    water.rotation.x = -Math.PI / 2; water.position.set(w / 2, -1.6, -270); g.add(water);
    const rock = mat('rock', { color: 0x4a5058, roughness: 1, flatShading: true });
    const snow = mat('snow', { color: 0xf4f7fb, roughness: 0.8, flatShading: true });
    for (let i = 0; i < 18; i++) {
      const side = i % 2 ? 1 : -1; const x = w / 2 + side * rnd(60, 320), z = -rnd(80, 480), hh = rnd(90, 220), r = rnd(70, 140);
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, hh, 7), rock); m.position.set(x, hh / 2 - 2, z); g.add(m);
      const s = new THREE.Mesh(new THREE.ConeGeometry(r * 0.32, hh * 0.32, 7), snow); s.position.set(x, hh * 0.84 - 2, z); g.add(s);
    }
    // Wasserkraftwerk: zwei Druckrohre vom Fels hinter der Halle hinunter ins Krafthaus am Kai (unten y ≈ −0.6, z ≈ −26; oben im Fels)
    for (let i = 0; i < 2; i++) cyl(g, 1.2, 1.2, 160, mat('penstock', { color: 0x6b737d, metalness: 0.7, roughness: 0.4 }), w + 30 + i * 4, 44, 40, 12).rotation.set(0.98, 0, 0);
    const ph = new THREE.Mesh(new THREE.BoxGeometry(14, 9, 10), mat('powerhouse', { map: TEX.concrete([4, 2], 112), roughness: 0.9 })); ph.position.set(w + 32, 2.9, -24); g.add(ph);
    const phRoof = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.4, 10.6), mat('powerhouseRoof', { color: 0x3a4048, roughness: 0.7, metalness: 0.4 })); phRoof.position.set(w + 32, 7.6, -24); g.add(phRoof);
    const hill = new THREE.Mesh(new THREE.ConeGeometry(80, 170, 7), rock); hill.position.set(w + 32, 83, 140); g.add(hill); // Fels, in dem die Rohre oben verschwinden
  }
  return g;
}


// ---------- Verstaubter Keller (bevor er zum Hobbykeller wird) ----------
function webTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.strokeStyle = 'rgba(235,230,220,.55)'; g.lineWidth = 1.4;
  for (let a = 0; a <= 8; a++) { const t = (a / 8) * Math.PI / 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(t) * 250, Math.sin(t) * 250); g.stroke(); }
  for (let r = 22; r < 250; r += 22 + r * 0.08) { g.beginPath(); for (let a = 0; a <= 8; a++) { const t = (a / 8) * Math.PI / 2, rr = r * (0.92 + 0.08 * Math.sin(a * 2.3)); const x = Math.cos(t) * rr, y = Math.sin(t) * rr; if (a) g.quadraticCurveTo(Math.cos(t - 0.1) * rr * 0.93, Math.sin(t - 0.1) * rr * 0.93, x, y); else g.moveTo(x, y); } g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Tuch über einem alten Sessel: Höhenfeld aus Sitz, Armlehnen und Lehne, weich geglättet,
// mit Falten an den Seiten und einem welligen Saum am Boden
function drapedSheet() {
  const R = 72, SX = 0.92, SZ = 0.86, Hf = new Float32Array((R + 1) * (R + 1));
  const chairH = (x, z) => {
    const ax = Math.abs(x); if (ax > 0.42 || z < -0.4 || z > 0.37) return 0;
    if (z < -0.2) return 0.98 - (ax > 0.3 ? (ax - 0.3) * 0.9 : 0) + (z + 0.2) * 0.4;
    if (ax > 0.29) return 0.64;
    return 0.47 - (z > 0.25 ? (z - 0.25) * 0.5 : 0);
  };
  for (let j = 0; j <= R; j++) for (let i = 0; i <= R; i++) Hf[j * (R + 1) + i] = chairH((i / R - 0.5) * SX, (j / R - 0.5) * SZ);
  const tmp = new Float32Array(Hf.length);
  for (let it = 0; it < 4; it++) {
    for (let j = 0; j <= R; j++) for (let i = 0; i <= R; i++) { let s = 0, n = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a > R || b > R) continue; s += Hf[b * (R + 1) + a]; n++; } tmp[j * (R + 1) + i] = s / n; }
    for (let k = 0; k < Hf.length; k++) Hf[k] = Math.max(tmp[k], it < 2 ? 0 : Hf[k] * 0.98);
  }
  const geo = new THREE.PlaneGeometry(SX, SZ, R, R); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, cols = new Float32Array(pos.count * 3);
  for (let k = 0; k < pos.count; k++) {
    const i = k % (R + 1), j = Math.floor(k / (R + 1)), x = pos.getX(k), z = pos.getZ(k), hgt = Hf[j * (R + 1) + i];
    const ang = Math.atan2(z, x), slope = Math.min(1, Math.max(0, hgt) * 3) * (hgt < 0.4 ? 1 : 0.35);
    const fold = (Math.sin(ang * 13 + 1.3) * 0.6 + Math.sin(ang * 7 - 0.4) * 0.4) * 0.035 * slope;
    const r = Math.hypot(x, z), push = hgt < 0.005 ? -0.02 : 0;
    const k2 = 1 + (fold + push) / Math.max(0.2, r);
    pos.setXYZ(k, x * k2, Math.max(0.006, hgt + Math.sin(x * 23 + z * 17) * 0.006), z * k2);
    const tt = Math.min(1, Math.max(0, hgt / 0.3)), sm = tt * tt * (3 - 2 * tt), cv = 0.55 + 0.45 * sm; cols[k * 3] = cols[k * 3 + 1] = cols[k * 3 + 2] = cv;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return geo;
}
export function buildDustyClutter(def) {
  const g = new THREE.Group(), blocked = [], h = def.h;
  const carton = mat('cartonDusty', { color: 0xa88a62, roughness: 0.95 }), tape = mat('cartonTape', { color: 0xcdb98e, roughness: 0.7 });
  const wood = mat('crateWood', { color: 0x8a6a48, roughness: 0.9 }), sheet = mat('dustSheet', { color: 0xcfc7b8, roughness: 1, side: THREE.DoubleSide, vertexColors: true });
  const box3 = (w, hh, d, m, x, y, z, ry = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m); b.position.set(x, y + hh / 2, z); b.rotation.y = ry; b.castShadow = b.receiveShadow = true; g.add(b); return b; };
  const kart = (x, z, w, hh, d, ry = 0, y = 0) => { box3(w, hh, d, carton, x, y, z, ry); box3(w * 1.002, 0.004, 0.06, tape, x, y + hh, z, ry); blocked.push(blk(x - w / 2 - 0.05, z - d / 2 - 0.05, x + w / 2 + 0.05, z + d / 2 + 0.05)); };
  // Kartons, ein Stapel am Regal
  kart(2.0, 3.6, 0.5, 0.4, 0.4, 0.15); kart(2.6, 3.8, 0.44, 0.32, 0.38, -0.3); kart(1.5, 3.9, 0.4, 0.55, 0.42, 0.1);
  kart(3.95, 0.32, 0.5, 0.36, 0.42, 0.05); box3(0.42, 0.3, 0.36, carton, 3.95, 0.36, 0.32, -0.12);
  // Holzkiste
  box3(0.55, 0.3, 0.42, wood, 1.3, 0, 4.45, 0.08); for (const dy of [0.08, 0.2]) box3(0.56, 0.03, 0.43, mat('crateSlat', { color: 0x6f5238, roughness: 0.9 }), 1.3, dy, 4.45, 0.08);
  blocked.push(blk(0.95, 4.15, 1.65, 4.75));
  // Abgedeckter alter Sessel
  const chair = new THREE.Group(); chair.position.set(3.35, 0, 4.3); chair.rotation.y = 2.5; g.add(chair);
  chair.add(new THREE.Mesh(drapedSheet(), sheet));
  chair.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } });
  blocked.push(blk(2.85, 3.8, 3.85, 4.75));
  { // Wäschekorb neben den Maschinen
    const basket = new THREE.Group(); basket.position.set(1.0, 0, 1.95); g.add(basket);
    const bm = mat('basket', { color: 0x6d93ad, roughness: 0.55, side: THREE.DoubleSide });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.21, 0.3, 24, 1, true), bm); wall.position.y = 0.15; basket.add(wall);
    const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.21, 24), bm); bottom.rotation.x = -Math.PI / 2; bottom.position.y = 0.01; basket.add(bottom);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.012, 8, 32), bm); rim.rotation.x = Math.PI / 2; rim.position.y = 0.3; basket.add(rim);
    for (const [x, z, c, s2] of [[-0.06, 0.03, 0xd8d0c0, 0.16], [0.08, -0.05, 0x8c5a6a, 0.13], [0.02, 0.09, 0x5a6f8c, 0.12]]) { const cl = new THREE.Mesh(new THREE.SphereGeometry(s2, 12, 8), mat('laundry' + c, { color: c, roughness: 1 })); cl.scale.set(1, 0.55, 1); cl.position.set(x, 0.24, z); basket.add(cl); }
    basket.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    blocked.push(blk(0.72, 1.67, 1.28, 2.23));
    // zusammengeklappter Wäscheständer an der Wand
    const rack = new THREE.Group(); rack.position.set(1.15, 0, 0.19); rack.rotation.x = -0.14; g.add(rack); // Fuß 19 cm vor der Wand, oben lehnt er an
    const rm = mat('rackWhite', { color: 0xe8e4dc, roughness: 0.4, metalness: 0.3 });
    for (const x of [-0.28, 0.28]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.25, 8), rm); p.position.set(x, 0.625, 0); rack.add(p); }
    for (let i = 0; i < 9; i++) { const r2 = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.56, 6), rm); r2.rotation.z = Math.PI / 2; r2.position.set(0, 0.35 + i * 0.1, 0); rack.add(r2); }
    blocked.push(blk(0.85, 0, 1.45, 0.3));
    // abgetretener Läufer am Treppenfuß
    const runner = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.6), mat('runner', { map: TEX.carpet([1, 1], 27), color: 0x9a6a54, roughness: 1 }));
    runner.rotation.x = -Math.PI / 2; runner.rotation.z = Math.PI / 2; runner.position.set(6.45, 0.007, 3.85); runner.receiveShadow = true; runner.raycast = () => {}; g.add(runner);
  }
  // Schmutzschleier unten an den Wänden und staubige Flecken am Boden
  const grime = (() => { const c = document.createElement('canvas'); c.width = 8; c.height = 128; const x = c.getContext('2d'); const gr = x.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(40,30,20,0)'); gr.addColorStop(1, 'rgba(40,30,20,.55)'); x.fillStyle = gr; x.fillRect(0, 0, 8, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }); })();
  for (const [x, z, w, ry] of [[def.w / 2, 0.012, def.w, 0], [0.012, def.d / 2, def.d, Math.PI / 2], [def.w - 0.012, def.d / 2, def.d, -Math.PI / 2], [def.w / 2, def.d - 0.012, def.w, Math.PI]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.9), grime); p.position.set(x, 0.45, z); p.rotation.y = ry; p.raycast = () => {}; g.add(p); }
  const dustFloor = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); for (let i = 0; i < 70; i++) { const px = Math.random() * 256, py = Math.random() * 256, r = 10 + Math.random() * 46; const gr = x.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, 'rgba(150,138,118,.16)'); gr.addColorStop(1, 'rgba(150,138,118,0)'); x.fillStyle = gr; x.fillRect(0, 0, 256, 256); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); })();
  { const f = new THREE.Mesh(new THREE.PlaneGeometry(def.w, def.d), dustFloor); f.rotation.x = -Math.PI / 2; f.position.set(def.w / 2, 0.003, def.d / 2); f.raycast = () => {}; g.add(f); }
  // Altes Zeug auf dem Regal: Farbdosen, Gläser, ein altes Radio
  const can = mat('paintCan', { color: 0x8a8f94, roughness: 0.5, metalness: 0.6 });
  for (const [x, y, z, r, hh, c] of [[2.65, 1.575, 0.2, 0.08, 0.18, can], [2.85, 1.575, 0.22, 0.07, 0.15, mat('paintCan2', { color: 0x9c3b2e, roughness: 0.6 })], [3.3, 1.575, 0.2, 0.05, 0.12, mat('jar', { color: 0xc9d6c8, roughness: 0.15, transparent: true, opacity: 0.6 })]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, hh, 16), c); m.position.set(x, y + hh / 2, z); m.castShadow = true; g.add(m); }
  box3(0.3, 0.16, 0.14, mat('oldRadio', { color: 0x6b4a32, roughness: 0.7 }), 3.1, 1.575, 0.22);
  { const sp = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.1), mat('radioSpeaker', { color: 0x2a221c, roughness: 0.9 })); sp.position.set(3.03, 1.655, 0.2915); g.add(sp); for (const y of [1.69, 1.625]) cyl(g, 0.015, 0.015, 0.014, mat('radioKnob', { color: 0xd9cdb4, roughness: 0.4 }), 3.19, y, 0.297, 14, 'z'); }
  // Ums Kellerregal: Farbeimer (einer mit Deckel drauf), Weihnachtsdeko auf dem Kartonstapel, alte Kabel am Pfosten
  { const bucket = mat('paintBucket', { color: 0xeeeeea, roughness: 0.55 }), lidM = mat('paintLid', { color: 0xd8d8d2, roughness: 0.5 });
    for (const [x, z, col, lid] of [[2.2, 0.24, 0x3f7fc0, true], [1.93, 0.33, 0xd9a43a, false]]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.11, 0.24, 20), bucket); b.position.set(x, 0.12, z); b.castShadow = b.receiveShadow = true; g.add(b);
      const drip = new THREE.Mesh(new THREE.CylinderGeometry(0.1265, 0.124, 0.05, 20, 1, true), mat('paintDrip' + col, { color: col, roughness: 0.4 })); drip.position.set(x, 0.215, z); g.add(drip);
      if (lid) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.018, 20), lidM); l.position.set(x, 0.249, z); g.add(l); cyl(g, 0.004, 0.004, 0.2, M.alu(), x, 0.262, z, 6, 'x'); }
      else { const p = new THREE.Mesh(new THREE.CircleGeometry(0.105, 20), mat('paintIn' + col, { color: col, roughness: 0.25 })); p.rotation.x = -Math.PI / 2; p.position.set(x, 0.2415, z); g.add(p); } // Farbrest oben (knapp über dem Deckel des Eimer-Körpers)
    }
    blocked.push(blk(1.75, 0, 2.45, 0.55));
    // Weihnachtsdeko: Lametta-Girlande über dem Kartonstapel, ein paar Kugeln, ein Stern
    const gar = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[3.72, 0.67, 0.2], [3.85, 0.7, 0.45], [4.02, 0.69, 0.5], [4.18, 0.67, 0.36], [4.12, 0.5, 0.55], [4.0, 0.32, 0.56]].map((p) => new THREE.Vector3(...p))), 40, 0.017, 6), mat('garland', { color: 0x2c8a3e, roughness: 0.35, metalness: 0.55, emissive: 0x0a2a10, emissiveIntensity: 0.25 })); gar.castShadow = true; g.add(gar); // Lametta-Girlande, glänzend
    for (const [x, y, z, c] of [[3.86, 0.705, 0.28, 0xc0392b], [3.98, 0.7, 0.2, 0xd4a017], [4.06, 0.7, 0.32, 0x2c5fa8], [3.9, 0.7, 0.4, 0xd4a017]]) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 10), mat('bauble' + c, { color: c, roughness: 0.15, metalness: 0.7 })); k.position.set(x, y, z); k.castShadow = true; g.add(k); }
    { const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? 0.035 : 0.08; if (i) star.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else star.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      const st = new THREE.Mesh(new THREE.ExtrudeGeometry(star, { depth: 0.012, bevelEnabled: false }), mat('xmasStar', { color: 0xe6c04a, roughness: 0.3, metalness: 0.8 })); st.rotation.set(-Math.PI / 2 + 0.15, 0, 0.4); st.position.set(4.08, 0.675, 0.2); g.add(st); }
    // alte Kabel: zwei Rollen am linken Pfosten, ein Verlängerungskabel unten im Regal
    for (const [y, c, r0] of [[1.28, 0x1c1c1e, 0.085], [1.05, 0x8e9196, 0.07]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r0, 0.012, 8, 28), mat('cableCoil' + c, { color: c, roughness: 0.6 })); t.position.set(2.47, y - r0, 0.425); t.rotation.set(0.1, 0.25, 0); t.castShadow = true; g.add(t); }
    box3(0.26, 0.045, 0.06, mat('powerStrip', { color: 0xe4e1da, roughness: 0.5 }), 3.15, 0.337, 0.26, 0.3); // auf dem unteren Karton
  }
  // Spinnweben in den Ecken
  const web = new THREE.MeshBasicMaterial({ map: webTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.85 });
  for (const [x, z, ry] of [[0.02, 0.02, 0], [def.w - 0.02, 0.02, -Math.PI / 2], [0.02, def.d - 0.02, Math.PI / 2], [3.4, 0.02, 0]]) {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), web); pl.position.set(x + (ry === 0 ? 0.3 : ry < 0 ? -0.0 : 0), h - 0.3, z + (ry === 0 ? 0 : 0.3)); pl.rotation.y = ry; pl.raycast = () => {}; g.add(pl);
  }
  // Schwebender Staub
  const n = 150, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) pos.set([0.3 + Math.random() * (def.w - 0.6), 0.2 + Math.random() * (h - 0.4), 0.3 + Math.random() * (def.d - 0.6)], i * 3);
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dc = document.createElement('canvas'); dc.width = dc.height = 32; const dg2 = dc.getContext('2d'); const rg = dg2.createRadialGradient(16, 16, 0, 16, 16, 16); rg.addColorStop(0, 'rgba(255,240,215,1)'); rg.addColorStop(1, 'rgba(255,240,215,0)'); dg2.fillStyle = rg; dg2.fillRect(0, 0, 32, 32);
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dc), color: 0xffe4c0, size: 0.01, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }));
  dust.raycast = () => {}; g.add(dust); g.userData.dust = dust;
  return { group: g, blocked };
}
