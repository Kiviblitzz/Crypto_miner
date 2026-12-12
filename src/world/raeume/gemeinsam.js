import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TEX, M, mat, textTexture } from '../materials.js';
import { box, cyl, instance, rod, X } from '../models.js';
import { furniture } from '../furniture.js';
import { lightShafts } from '../gfx/lightshafts.js';

export function wallMat(key, tex) { return mat('wall_' + key, { map: tex, roughness: 0.9, vertexColors: true }); }

// Viele gleiche Kleinteile (Tischbeine, Profile, Leuchten) als ein Mesh: ein Draw-Call
export function merged(parent, geos, material, shadow = true) {
  const m = new THREE.Mesh(mergeGeometries(geos), material); geos.forEach((g) => g.dispose()); m.castShadow = m.receiveShadow = shadow; parent.add(m); return m;
}
export const boxGeo = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z); // y = Unterkante wie box()

export function colored(geo, hex) {
  const color = new THREE.Color(hex), rgb = new Float32Array(geo.attributes.position.count * 3);
  for (let i=0; i<rgb.length; i+=3) color.toArray(rgb, i);
  geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  return geo;
}

// Pro Oberfläche ein Mesh. Die Stückzahl bleibt für den Rundgang erhalten.
export function dekobatch(B, parent, material, geos, shadow = false) {
  const mesh = merged(parent, geos, material, shadow);
  mesh.receiveShadow = true;
  mesh.userData.dekoteile = geos.length;
  mesh.userData.raumReich = true;
  B.decor.push(mesh);
  return mesh;
}
export const lackGeo = (w, d, x, z, y = .005) => new THREE.PlaneGeometry(w, d)
  .rotateX(-Math.PI / 2).translate(x, y, z);
export const rohrGeo = (r, len, x, y, z, quer = false) => new THREE.CylinderGeometry(r, r, len, 12)
  .rotateZ(quer ? Math.PI / 2 : 0).rotateX(quer ? 0 : Math.PI / 2).translate(x, y, z);

export function raumschild(B, parent, text, w, h, x, y, z, yaw = 0, neigung = 0) {
  const font = `bold ${Math.min(72, Math.floor(745 / text.length))}px Arial`;
  const tex = textTexture([{ text, font, color: '#edf2f2' }], { w: 512, h: 96, bg: '#364956' });
  const mesh = poster(parent, tex, w, h, x, y, z);
  mesh.rotation.set(neigung, yaw, 0, 'YXZ');
  mesh.userData.raumReich = true;
  B.decor.push(mesh);
  return mesh;
}

// Boden, Rückwand und Laibung einer Nische. Die Öffnung liegt lokal bei z = 0.
export function techniknische(B, parent, material, w, h, tiefe, x, z, yaw) {
  const group = new THREE.Group();
  group.position.set(x, 0, z); group.rotation.y = yaw; parent.add(group);
  const parts = [
    boxGeo(w, .14, tiefe, 0, -.14, -tiefe / 2),
    boxGeo(w, h, .14, 0, 0, -tiefe),
    boxGeo(w, .14, tiefe, 0, h, -tiefe / 2),
    ...[-1, 1].map(s => boxGeo(.14, h, tiefe, s * w / 2, 0, -tiefe / 2)),
  ];
  if (material.map?.userData.surface === 'brick') {
    for (const geo of parts) {
      const { position, normal, uv } = geo.attributes;
      for (let i=0; i<uv.count; i++) {
        const side = Math.abs(normal.getX(i)) > .5, flat = Math.abs(normal.getY(i)) > .5;
        uv.setXY(i, side ? position.getZ(i) : position.getX(i), (flat ? position.getZ(i) : position.getY(i)) / .6);
      }
    }
  }
  return dekobatch(B, group, material, parts);
}

// Verlegte Kabel als ein Mesh: list = [[punkte], radius]
export function cables(parent, list, material = M.cable()) {
  const geos = list.map(([pts, r]) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))); return new THREE.TubeGeometry(c, Math.min(160, Math.max(8, Math.ceil(c.getLength() / 0.025))), r, 5); });
  const m = merged(parent, geos, material, false); m.raycast = () => {}; return m;
}
// Zarge und Drücker (1,05 m) für eine Tür: lokal liegt die Tür in der x-y-Ebene, Raumseite +z; zf = Wandfläche, zd = Vorderseite des Türblatts, side = Schlossseite
export function doorTrim(parent, cx, w, h, zf, zd, frame, side = 1, metal = X.chrome()) {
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
  const geos = segs.map(([a, b, y0, y1]) => {
    const xs = [a,b], ys = [y0,y1];
    if (material.vertexColors) {
      for (const x of [.25,len-.25]) if (x>a && x<b) xs.push(x);
      if (y0<.25 && y1>.25) ys.push(.25);
      xs.sort((a,b) => a-b); ys.sort((a,b) => a-b);
    }
    const geo = new THREE.BoxGeometry(1,1,thick,xs.length-1,ys.length-1);
    const {position,uv} = geo.attributes;
    const rgb = new Float32Array(position.count*3);
    for (let i=0; i<position.count; i++) {
      const x = xs[Math.round((position.getX(i)+.5)*(xs.length-1))];
      const y = ys[Math.round((position.getY(i)+.5)*(ys.length-1))];
      position.setXY(i,x,y); uv.setXY(i,x/len,y/h);
      const shade = 1-.18*Math.max(0,1-Math.min(x,len-x,y)/.25);
      rgb.fill(shade,i*3,i*3+3);
    }
    if (material.vertexColors) geo.setAttribute('color', new THREE.BufferAttribute(rgb,3));
    return geo;
  });
  merged(group, geos, material);
}

function windowGlass() {
  return mat('hofGlass', { color: 0xcbd6dc, emissiveIntensity: 0, roughness: .12,
    transparent: true, opacity: .04, depthWrite: false });
}

// Punktlichter im Innenraum würden auf diesen Scheiben wie Lichtquellen im Freien aussehen.
function mattePane(name, color, opacity) {
  const m = new THREE.MeshLambertMaterial({ name, color, opacity, transparent: true, depthWrite: false });
  m.userData.shared = true;
  return m;
}
export const hofPane = mattePane('hofGlass', 0xcbd6dc, .04), fjordPane = mattePane('fjordGlass', 0xa8d0f0, .18);

export function windowFrame(group, from, to, y0, y1, thick, frameMat = M.white(), glass = windowGlass()) {
  const w = to - from, h = y1 - y0, cx = (from + to) / 2, cy = (y0 + y1) / 2;
  const f = 0.05;
  for (const [x, y, ww, hh] of [[cx, y0 + f / 2, w, f], [cx, y1 - f / 2, w, f], [from + f / 2, cy, f, h], [to - f / 2, cy, f, h], [cx, cy, f * 0.6, h]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(ww, hh, thick + 0.02), frameMat); m.position.set(x, y, 0); m.castShadow = true; group.add(m);
  }
  const g = new THREE.Mesh(new THREE.PlaneGeometry(w - f, h - f), glass); g.position.set(cx, cy, 0); group.add(g);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.03, thick + 0.15), frameMat); sill.position.set(cx, y0 - 0.015, 0.06); group.add(sill);
}

export function gewerbefenster(parent, { from, to, y0, y1 }) {
  const group = new THREE.Group(), w = to - from, h = y1 - y0, x = (from + to) / 2;
  group.userData.raum42c = true;
  parent.add(group);
  merged(group, [
    ...[y0, y1 - .045].map(y => boxGeo(w, .045, .12, x, y, 0)),
    ...[from + .023, x, to - .023].map(x => boxGeo(.045, h, .12, x, y0, 0)),
  ], M.steel(), false);
  const glas = new THREE.Mesh(new THREE.PlaneGeometry(w - .045, h - .045),
    windowGlass());
  glas.position.set(x, (y0 + y1) / 2, 0);
  group.add(glas);
  return group;
}

// Die Wannen bleiben an den Anschlusspunkten aus World.syncDevCables.
export function trays(parent, list, h, { alongZ = false, walls = [], columns = {}, material = M.steel() } = {}) {
  const geos = [], teile = [], halter = [];
  const add = (art, w, height, d, x, y, z) => {
    geos.push(boxGeo(w, height, d, x, y, z));
    const [breite, , laenge] = [w, height, d].sort((a, b) => a - b);
    teile.push({ art, breite, laenge, oben: y + height });
  };
  for (const t of list) {
    const { x0, x1, y, z } = t, len = x1 - x0, cx = (x0 + x1) / 2;
    add('Wanne', len, .035, .30, cx, y - .023, z);
    for (const side of [-1, 1]) add('Wannenrand', len, .05, .035, cx, y, z + side * .1325);

    const [links, rechts] = walls;
    const ecken = [
      links == null ? { x: x0 + .6 } : { x: x0 + .03, wand: links },
      ...(columns[z] ?? []).map(x => ({ x: x + .42, wand: x + .11 })),
      rechts == null ? { x: x1 - .6 } : { x: x1 - .03, wand: rechts },
    ];
    const punkte = [ecken[0]];
    for (let i = 1; i < ecken.length; i++) {
      const start = ecken[i - 1].x, ende = ecken[i];
      const abschnitte = Math.ceil((ende.x - start - 1e-8) / 6);
      for (let j = 1; j < abschnitte; j++) punkte.push({ x: start + (ende.x - start) * j / abschnitte });
      punkte.push(ende);
    }
    halter.push(punkte.map(({ x, wand }) => ({ x, art: wand == null ? 'Abhänger' : 'Konsole' })));
    const profil = h - y > 5 ? .10 : h - y > 1 ? .06 : .04;
    for (const { x, wand } of punkte) {
      add('Querjoch', profil, .048, .43, x, y - .069, z);
      for (const side of [-1, 1]) add('Bügel', profil, .105, .04, x, y - .059, z + side * .19);
      if (wand == null) {
        add('Abhänger', profil, h - y + .02, profil * 1.25, x, y - .02, z + .18);
        add('Deckenanker', profil + .055, .04, profil + .07, x, h - .04, z + .18);
      } else {
        add('Konsole', Math.abs(x - wand) + .08, .055, .15, (x + wand) / 2, y - .066, z);
        add('Wandplatte', .065, .18, .24, wand, y - .066, z);
      }
    }
  }
  if (alongZ) for (const geo of geos) geo.rotateY(-Math.PI / 2);
  const mesh = merged(parent, geos, material, false);
  mesh.userData.haengeteile = teile;
  mesh.userData.trassenhalter = halter;
  return list;
}

// Notausgang-Schild (grün, hinterleuchtet, eigener Akku: leuchtet immer) und dazu ein Notlicht, das nur bei Stromausfall angeht
// (Licht-Art 'emerg', World.updateDaylight). n: Blickrichtung des Schilds in den Raum
export function exitSign(B, parent, x, y, z, n, neuesSchild, text = 'NOTAUSGANG') {
  const yaw = Math.atan2(n[0], n[2]);
  const modell = neuesSchild('exit_sign', x + n[0] * .06, y - .073, z + n[2] * .06, yaw);
  if (!modell) {
    const fig = (g) => { g.strokeStyle = g.fillStyle = '#f4fff6'; g.lineWidth = 8; g.strokeRect(20, 30, 72, 140); g.beginPath(); g.arc(128, 58, 14, 0, 7); g.fill(); g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(124, 76); g.lineTo(112, 118); g.lineTo(134, 160); g.moveTo(112, 118); g.lineTo(92, 154); g.moveTo(122, 86); g.lineTo(100, 100); g.moveTo(122, 86); g.lineTo(146, 106); g.stroke(); }; // Tür und laufendes Männchen
    const tex = textTexture([{ text: '    ' + text + ' \u2192', font: 'bold 54px Arial', color: '#f4fff6' }], { w: 640, h: 200, bg: '#0f9a3c', deco: fig });
    const face = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.85, roughness: 0.4 }); face.name = 'exitSign';
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw; parent.add(g);
    box(g, 0.4, 0.15, 0.04, M.white(), 0, -0.075, 0.02, 0, 0.006);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.37, 0.12), face); f.position.set(0, 0, 0.0405); g.add(f);
  }
  B.lights.push({ pos: [x + n[0] * 0.5, y - 0.25, z + n[2] * 0.5], color: 0xc8ffd8, intensity: 1.6, dist: 7, kind: 'emerg' });
  B.exit = { pos: [x, y, z], n };
}
export function poster(group, tex, w, h, x, y, z = 0.01) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 })); // eigenes Material: wird mit dem Raum freigegeben
  m.position.set(x, y, z); group.add(m); return m;
}

// Raum-Grundgerüst: Boden + 4 Wände
function shell(def, { floorMat, floorGeo, wallMatA, wallMatB, frontMat = wallMatB, thick = 0.15, holes = {}, baseboard = M.white() }) {
  const root = new THREE.Group();
  const { w, d, h } = def;
  const floor = new THREE.Mesh(floorGeo ?? new THREE.BoxGeometry(w, 0.1, d), floorMat); floor.position.set(w / 2, -0.05, d / 2); floor.receiveShadow = true; root.add(floor);
  const walls = [];
  const mk = (name, len, material, pos, rotY, outward, hl) => {
    const g = new THREE.Group(); g.position.copy(pos); g.rotation.y = rotY; root.add(g);
    wall(g, len, h, thick, material, hl || []);
    const trim = [boxGeo(len, .1, .02, len/2, 0, thick/2+.01)];
    if (def.style === 'bedroom' || def.style === 'datacenter')
      trim.push(boxGeo(len, .02, .026, len/2, h-.02, thick/2+.013));
    merged(g, trim, baseboard, false);
    walls.push({ name, group: g, outward });
    return g;
  };
  // back (z=0) – Innenseite zeigt +Z
  const back = mk('back', w, wallMatA, new THREE.Vector3(0, 0, -thick / 2), 0, new THREE.Vector3(0, 0, -1), holes.back);
  // front (z=d)
  const front = mk('front', w, frontMat, new THREE.Vector3(w, 0, d + thick / 2), Math.PI, new THREE.Vector3(0, 0, 1), holes.front);
  // left (x=0) – Innenseite zeigt +X
  const left = mk('left', d, wallMatB, new THREE.Vector3(-thick / 2, 0, d), Math.PI / 2, new THREE.Vector3(-1, 0, 0), holes.left);
  // right (x=w)
  const right = mk('right', d, wallMatB, new THREE.Vector3(w + thick / 2, 0, 0), -Math.PI / 2, new THREE.Vector3(1, 0, 0), holes.right);
  // Decke (nur im Rundgang sichtbar)
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat('ceiling', { color: 0xf2efe8, roughness: 1, side: THREE.DoubleSide }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(w / 2, h, d / 2); ceil.castShadow = (def.tier ?? 0) <= 2; root.add(ceil); // Sonne nur durchs Fenster
  return { root, walls, back, front, left, right, ceil, floor };
}

export const blk = (x0, z0, x1, z1, n) => (n ? { x0, z0, x1, z1, n } : { x0, z0, x1, z1 }); // n: wovor der Platzier-Geist warnt („Zu nah am Schreibtisch“, World.placeReason)

export function beginneRaum(def) {
  const B = { blocked: [], lights: [], screens: [], spins: [], decor: [], figureBlocked: [] };
  let S;
  const { w, d, h } = def;
  const quarter = Math.PI / 2;
  const modelle = [], sammlung = new THREE.Group();
  function huelle(optionen) {
    S = shell(def, optionen);
    return S;
  }
  const modell = (asset, x, y, z, yaw = 0, solid = false, pitch = 0, laenge = 1) => {
    const f = furniture(asset);
    if (!f.userData.asset) return false;
    f.position.set(x, y, z); f.rotation.set(pitch, yaw, 0, 'YXZ'); f.scale.x = laenge;
    sammlung.add(f);
    let flaeche;
    if (solid) {
      const { min, max } = new THREE.Box3().setFromObject(f, true);
      flaeche = blk(min.x, min.z, max.x, max.z);
      B.blocked.push({ ...flaeche, decor: true });
      B.figureBlocked.push(flaeche);
    }
    modelle.push({ asset, flaeche });
    return true;
  };
  const nische42b = (...args) => {
    const mesh = techniknische(B, S.root, ...args);
    mesh.userData.raum42b = true;
  };
  const kameras = (a, b) => {
    for (const [x, y, z, yaw] of [a, b]) modell('cctv_camera', x, y, z, yaw);
  };
  const decor = (type, x, z, { y = 0, yaw = 0, scale, overhead = false, solid = false, shadow = !overhead, schluessel = type, vorlage = () => furniture(type) } = {}) => {
    const f = instance('furn:' + schluessel, vorlage);
    f.position.set(x, y, z); f.rotation.y = yaw;
    if (scale) f.scale.set(...scale);
    if (!shadow) f.traverse(m => { if (m.isMesh) m.castShadow = false; });
    if (overhead) {
      f.updateMatrix();
      const bounds = f.userData.bbox.clone().applyMatrix4(f.matrix);
      if (!bounds.isEmpty()) {
        const [breite, , laenge] = bounds.getSize(new THREE.Vector3()).toArray().sort((a, b) => a - b);
        f.userData.haengeteile = [{ art: type, breite, laenge, oben: bounds.max.y }];
      }
      if (type === 'lamp_highbay') {
        // Das Pendel getrennt vom breiten Lampenschirm messen.
        const pendel = new THREE.Box3(), punkt = new THREE.Vector3();
        f.levels[0].object.traverse(m => {
          if (!m.isMesh || m.material !== M.steel()) return;
          const p = m.geometry.attributes.position;
          for (let i = 0; i < p.count; i++) {
            punkt.fromBufferAttribute(p, i);
            if (punkt.y >= -1.10 && Math.hypot(punkt.x, punkt.z) < .045) pendel.expandByPoint(punkt);
          }
        });
        if (!pendel.isEmpty()) {
          pendel.applyMatrix4(f.matrix);
          const { x, y: laenge, z } = pendel.getSize(punkt);
          f.userData.haengeteile.push({ art: 'Lampenpendel', breite: Math.min(x, z), laenge, oben: pendel.max.y });
        }
      }
    }
    S.root.add(f); B.decor.push(f);
    if (!overhead || solid) {
      f.updateMatrix();
      const { min, max } = f.userData.bbox.clone().applyMatrix4(f.matrix);
      if (!overhead && max.y > .05 && min.y < 1.8) B.figureBlocked.push(blk(min.x, min.z, max.x, max.z));
      if (solid && !f.userData.bbox.isEmpty()) B.blocked.push({ ...blk(min.x, min.z, max.x, max.z), decor: true });
    }
    return f;
  };
  const neu = (type, x, z, options = {}) => {
    const f = decor(type, x, z, { ...options, shadow: false });
    f.userData.raumReich = true;
    return f;
  };
  const wohnlich = (type, x, y, z, { yaw = 0, teil, scale, solid = false } = {}) => {
    const f = furniture(type, teil);
    if (!f.userData.asset) return false;
    f.position.set(x, y, z); f.rotation.y = yaw;
    if (scale) f.scale.set(...scale);
    if (type === 'light_well') {
      f.getObjectByName('Fensterglas').material = windowGlass();
      f.getObjectByName('Schachtbeton').material = mat('kellerSchachtbeton', {
        color: 0xb9b7ac, map: TEX.concrete([1,1], 230), roughness: .94, vertexColors: true });
    }
    if (type === 'ceiling_fan') f.position.y -= new THREE.Box3().setFromObject(f, true).max.y - y;
    f.traverse(mesh => { if (mesh.isMesh) mesh.castShadow = false; });
    let flaeche;
    if (solid) {
      const { min, max } = new THREE.Box3().setFromObject(f, true);
      flaeche = blk(min.x, min.z, max.x, max.z);
      B.blocked.push({ ...flaeche, decor: true });
      B.figureBlocked.push(flaeche);
    }
    // Das Modell bleibt samt Motiv oder Rotor einzeln greifbar.
    delete f.userData.asset;
    Object.assign(f.userData, { raum42c: true, modelle42c: [{ asset: type, flaeche }] });
    S.root.add(f); B.decor.push(f);
    return true;
  };

  function abschliessen() {
    if (modelle.length) {
      // Ein statischer Satz je Raum. Die Vorlage fasst gleiche Materialien zusammen.
      const key = 'raum42b:' + def.id + ':' + modelle.map(m => m.asset).join(',');
      const gruppe = instance(key, () => sammlung, { lod: false });
      gruppe.traverse(mesh => { if (mesh.isMesh) mesh.castShadow = false; });
      Object.assign(gruppe.userData, { raum42b: true, modelle42b: modelle, dekoteile: modelle.length });
      S.root.add(gruppe); B.decor.push(gruppe);
    }
    // Alle fünf Materialien in der bisherigen Reihenfolge für den Cache erzeugen.
    const ceilMat = { bedroom: mat('ceilBed', { color: 0xf3f0ea, roughness: 1, side: THREE.DoubleSide }), basement: mat('ceilBase', { map: TEX.fineConcrete([7, 5], 150), roughness: 1, side: THREE.DoubleSide }), workshop: mat('ceilWork', { map: TEX.concrete([4, 3], 120), roughness: 1, side: THREE.DoubleSide }), warehouse: mat('ceilWh', { map: TEX.corrugated([10, 6], '#6f7780'), roughness: 0.8, side: THREE.DoubleSide }), datacenter: mat('ceilDc', { map: TEX.tiles([w / 1.2, d / 1.2]), roughness: 0.9, side: THREE.DoubleSide }) }[def.style];
    if (ceilMat) S.ceil.material = ceilMat;
    B.shafts = lightShafts(def, B.lights);
    if (B.shafts) S.root.add(B.shafts);
    S.root.userData.walls = S.walls;
    return Object.assign(B, { root: S.root, walls: S.walls, ceil: S.ceil, floor: S.floor });
  }

  return { B, w, d, h, quarter, huelle, modell, nische42b, kameras, decor, neu, wohnlich, abschliessen };
}

let _stain = null;
// Wasserfleck: unregelmäßige braune Ränder, nach außen ausgefranst
export function stainTex() {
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

export const nightMats = [];
export const nightGround = [];
// Fassade mit Fensterraster; nachts gehen zufällig Fenster an (emissiveMap)
let fseed = 0x5bd1e995;
export const frand = () => { fseed |= 0; fseed = (fseed + 0x6d2b79f5) | 0; let t = Math.imul(fseed ^ (fseed >>> 15), 1 | fseed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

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
