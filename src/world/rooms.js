// Räume / Standorte – Böden, Wände (mit Ausblendung zur Kamera), Möbel, Licht
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TEX, M, mat, fairyGlow, fairyGlowSize, textTexture, screenSurface } from './materials.js';
import { box, cyl, fan, instance, rod, X } from './models.js';
import { furniture } from './furniture.js';
import { assetScene, hasAsset } from './assets.js';
import { lightShafts } from './gfx/lightshafts.js';
import { buildHof } from './house.js';

function brickWall(width, height) {
  return wallMat('brick' + width + 'x' + height, TEX.brick([width, height / .6]));
}

function wallMat(key, tex) { return mat('wall_' + key, { map: tex, roughness: 0.9, vertexColors: true }); }

// Viele gleiche Kleinteile (Tischbeine, Profile, Leuchten) als ein Mesh: ein Draw-Call
function merged(parent, geos, material, shadow = true) {
  const m = new THREE.Mesh(mergeGeometries(geos), material); geos.forEach((g) => g.dispose()); m.castShadow = m.receiveShadow = shadow; parent.add(m); return m;
}
const boxGeo = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z); // y = Unterkante wie box()

function colored(geo, hex) {
  const color = new THREE.Color(hex), rgb = new Float32Array(geo.attributes.position.count * 3);
  for (let i=0; i<rgb.length; i+=3) color.toArray(rgb, i);
  geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  return geo;
}

// Pro Oberfläche ein Mesh. Die Stückzahl bleibt für den Rundgang erhalten.
function dekobatch(B, parent, material, geos, shadow = false) {
  const mesh = merged(parent, geos, material, shadow);
  mesh.receiveShadow = true;
  mesh.userData.dekoteile = geos.length;
  mesh.userData.raumReich = true;
  B.decor.push(mesh);
  return mesh;
}
const lackGeo = (w, d, x, z, y = .005) => new THREE.PlaneGeometry(w, d)
  .rotateX(-Math.PI / 2).translate(x, y, z);
const rohrGeo = (r, len, x, y, z, quer = false) => new THREE.CylinderGeometry(r, r, len, 12)
  .rotateZ(quer ? Math.PI / 2 : 0).rotateX(quer ? 0 : Math.PI / 2).translate(x, y, z);

function hallenpalette() {
  const palette = furniture('pallet_boxes');
  const ladung = palette.getObjectByName('load');
  if (ladung) ladung.traverse(o => {
    if (o.isMesh && o.material.name === 'holz') {
      o.material = mat('whKartonband', { color: 0xc8a878, roughness: .89 });
    }
  });
  return palette;
}

function raumschild(B, parent, text, w, h, x, y, z, yaw = 0, neigung = 0) {
  const font = `bold ${Math.min(72, Math.floor(745 / text.length))}px Arial`;
  const tex = textTexture([{ text, font, color: '#edf2f2' }], { w: 512, h: 96, bg: '#364956' });
  const mesh = poster(parent, tex, w, h, x, y, z);
  mesh.rotation.set(neigung, yaw, 0, 'YXZ');
  mesh.userData.raumReich = true;
  B.decor.push(mesh);
  return mesh;
}

// Boden, Rückwand und Laibung einer Nische. Die Öffnung liegt lokal bei z = 0.
function techniknische(B, parent, material, w, h, tiefe, x, z, yaw) {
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

// Die Mitte jeder Reihe sitzt auf dem 60-cm-Raster des Doppelbodens.
const kaltgaenge = [6.9, 11.1, 15.3, 18.9, 23.1];
function rzBoden(w, d) {
  const geos = [];
  const flaeche = (x0, x1, z0, z1) => geos.push(new THREE.PlaneGeometry(x1 - x0, z1 - z0)
    .rotateX(-Math.PI / 2).translate((x0 + x1 - w) / 2, .05, (z0 + z1 - d) / 2));
  flaeche(0, 11.4, 0, d);
  flaeche(w - 1.8, w, 0, d);
  let z0 = 0;
  for (const z of kaltgaenge) {
    flaeche(11.4, w - 1.8, z0, z - .3);
    z0 = z + .3;
  }
  flaeche(11.4, w - 1.8, z0, d);
  const geo = mergeGeometries(geos), { position, uv } = geo.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / w + .5, .5 - position.getZ(i) / d);
  geos.forEach(g => g.dispose());
  return geo;
}

function kaltgangplatten(w) {
  const posen = kaltgaenge.flatMap(z =>
    Array.from({ length: Math.round((w - 13.2) / .6) }, (_, i) => new THREE.Vector3(11.7 + i * .6, -.035, z)));
  const root = new THREE.LOD(), gruppe = new THREE.Group();
  root.addLevel(gruppe, 0);
  Object.assign(root.userData, { raum42b: true, modelle42b: [{ asset: 'floor_vent_tile', anzahl: posen.length }], dekoteile: posen.length });
  // Die 16 nächsten Platten teilen sich zwei Instanz-Meshes.
  const limit = 16, matrix = new THREE.Matrix4(), auge = new THREE.Vector3();
  const letztesAuge = new THREE.Vector3(Infinity, 0, 0);
  const grob = mat('perforiertFern', { map: TEX.perfTile([2, 2]), roughness: .55, metalness: .12 });
  const baue = (lod, max) => {
    const vorlage = assetScene('floor_vent_tile', { lod });
    vorlage.updateMatrixWorld(true);
    const meshes = [];
    vorlage.traverse(o => {
      if (!o.isMesh) return;
      let geometry = o.geometry;
      if (lod === 0 && o.name === 'Durchbrochene_Lochplatte') {
        // Nur die Oberseite ist begehbar. Vier Lochfelder behalten so das Dreiecksbudget eines Vollmodells.
        const top = geometry.clone(), p = top.attributes.position, indices = [];
        top.computeBoundingBox();
        const level = top.boundingBox.max.y-.0005, index = top.index;
        for (let i=0; i<index.count; i+=3) {
          const a=index.getX(i), b=index.getX(i+1), c=index.getX(i+2);
          if (p.getY(a)>level && p.getY(b)>level && p.getY(c)>level) indices.push(a,b,c);
        }
        top.setIndex(indices); top.scale(.5,1,.5);
        const fields = [-.135,.135].flatMap(x => [-.135,.135].map(z => top.clone().translate(x,0,z)));
        geometry = mergeGeometries(fields);
        fields.forEach(field => field.dispose()); top.dispose();
      }
      const mesh = new THREE.InstancedMesh(geometry, lod === 2 ? grob : o.material, max);
      mesh.material.userData.shared = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      meshes.push([mesh, o.matrixWorld]); gruppe.add(mesh);
    });
    return meshes;
  };
  const nah = baue(0, limit), fern = baue(2, posen.length);
  const schreibe = (meshes, platten) => {
    for (const [mesh, basis] of meshes) {
      mesh.count = platten.length;
      platten.forEach((p, i) => mesh.setMatrixAt(i, matrix.makeTranslation(p.x, p.y, p.z).multiply(basis)));
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
  const verteile = () => {
    const abstand = p => (p.x - auge.x) ** 2 + (p.z - auge.z) ** 2;
    const sichtbar = posen.filter(p => abstand(p) < 9).sort((a, b) => abstand(a) - abstand(b)).slice(0, limit);
    const details = new Set(sichtbar);
    schreibe(nah, sichtbar);
    schreibe(fern, posen.filter(p => !details.has(p)));
  };
  auge.set(18, 0, kaltgaenge[0]); verteile();
  root.update = camera => {
    auge.setFromMatrixPosition(camera.matrixWorld);
    root.worldToLocal(auge);
    auge.y = 0;
    if (auge.distanceToSquared(letztesAuge) < .15 ** 2) return;
    letztesAuge.copy(auge); verteile();
  };
  return root;
}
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
const hofPane = mattePane('hofGlass', 0xcbd6dc, .04), fjordPane = mattePane('fjordGlass', 0xa8d0f0, .18);

function windowFrame(group, from, to, y0, y1, thick, frameMat = M.white(), glass = windowGlass()) {
  const w = to - from, h = y1 - y0, cx = (from + to) / 2, cy = (y0 + y1) / 2;
  const f = 0.05;
  for (const [x, y, ww, hh] of [[cx, y0 + f / 2, w, f], [cx, y1 - f / 2, w, f], [from + f / 2, cy, f, h], [to - f / 2, cy, f, h], [cx, cy, f * 0.6, h]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(ww, hh, thick + 0.02), frameMat); m.position.set(x, y, 0); m.castShadow = true; group.add(m);
  }
  const g = new THREE.Mesh(new THREE.PlaneGeometry(w - f, h - f), glass); g.position.set(cx, cy, 0); group.add(g);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.03, thick + 0.15), frameMat); sill.position.set(cx, y0 - 0.015, 0.06); group.add(sill);
}

function gewerbefenster(parent, { from, to, y0, y1 }) {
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
function trays(parent, list, h, { alongZ = false, walls = [], columns = {}, material = M.steel() } = {}) {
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

// Lackstreifen teilen Geometrie, UVs und Draw-Call mit der Betonplatte.
function fjordBoden(w, d) {
  const platte = new THREE.BoxGeometry(w, .1, d);
  const index = Array.from(platte.index.array);
  const oben = platte.groups[2];
  index.splice(oben.start, oben.count);
  platte.setIndex(index);
  platte.clearGroups();
  const beton = new THREE.Color(0xe5f0ff), gelb = new THREE.Color(0xffdb29).multiplyScalar(1.7);
  const faerben = (geo, farbe) => {
    const rgb = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < rgb.length; i += 3) farbe.toArray(rgb, i);
    geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    return geo;
  };
  const geos = [faerben(platte, beton)], fahrspuren = [];
  const streifen = (x0, x1, z0, z1, farbe) => {
    const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    geo.rotateX(-Math.PI / 2).translate((x0 + x1 - w) / 2, .05, (z0 + z1 - d) / 2);
    const { position: p, uv } = geo.attributes;
    for (let i = 0; i < p.count; i++) uv.setXY(i, .5 + p.getX(i) / w, .5 - p.getZ(i) / d);
    geos.push(faerben(geo, farbe));
  };
  let z0 = 0;
  for (let z = 4; z < d; z += 8) {
    streifen(0, w, z0, z - .07, beton);
    streifen(0, 1, z - .07, z + .07, beton);
    streifen(1, w - 1, z - .07, z + .07, gelb);
    streifen(w - 1, w, z - .07, z + .07, beton);
    fahrspuren.push(z);
    z0 = z + .07;
  }
  streifen(0, w, z0, d, beton);
  const boden = mergeGeometries(geos);
  geos.forEach(geo => geo.dispose());
  boden.userData.fahrspuren = fahrspuren;
  return boden;
}
// Notausgang-Schild (grün, hinterleuchtet, eigener Akku: leuchtet immer) und dazu ein Notlicht, das nur bei Stromausfall angeht
// (Licht-Art 'emerg', World.updateDaylight). n: Blickrichtung des Schilds in den Raum
function exitSign(B, parent, x, y, z, n, neuesSchild, text = 'NOTAUSGANG') {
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
function poster(group, tex, w, h, x, y, z = 0.01) {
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

const blk = (x0, z0, x1, z1, n) => (n ? { x0, z0, x1, z1, n } : { x0, z0, x1, z1 }); // n: wovor der Platzier-Geist warnt („Zu nah am Schreibtisch“, World.placeReason)

export function buildRoom(def, opt = {}) { // opt.home: Werkstatt nach dem Umzug (Papas Ecke mit Feldbett und Schreibtisch)
  const B = { blocked: [], lights: [], screens: [], spins: [], decor: [], figureBlocked: [] };
  let S;
  const { w, d, h } = def;
  const quarter = Math.PI / 2;
  const modelle = [], sammlung = new THREE.Group();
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
  const decor = (type, x, z, { y = 0, yaw = 0, scale, overhead = false, solid = false, shadow = !overhead } = {}) => {
    const palette = type === 'pallet_boxes' && def.style === 'warehouse';
    const f = palette ? instance('furn:hallenpalette', hallenpalette) : instance('furn:' + type, () => furniture(type));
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

  if (def.style === 'bedroom') {
    // Kleine Einzimmerwohnung im Altbau-Hinterhaus (Hochparterre): vergilbte Raufaser, Wasserfleck, Matratze auf dem Boden.
    // Fenster hinten (Hof), Wohnungstür rechts zum Treppenhaus (Türblatt und Flur: house.js)
    S = shell(def, {
      floorMat: mat('floorLam', { floorSize: [w, d], map: TEX.laminate([2, 2]), color: 0xe7d9c8, roughness: 0.72 }),
      wallMatA: mat('wall_aptA', { vertexColors: true, map: TEX.plaster([2, 1.5], '#e6dfd0'), roughness: 0.96 }), wallMatB: mat('wall_aptB', { vertexColors: true, map: TEX.plaster([2, 1.5], '#e6dfd0'), color: 0xfaf5eb, roughness: 0.96 }),
      holes: { back: [{ from: 1.0, to: 2.0, y0: 0.9, y1: 2.15 }], right: [{ from: 2.6, to: 3.45, y0: 0, y1: 2.05 }] },
      baseboard: mat('baseOld', { color: 0xd2c8b2, roughness: 0.6 }),
    });
    windowFrame(S.back, 1.0, 2.0, 0.9, 2.15, 0.15, mat('winFrameOld', { color: 0xe6dcc6, roughness: 0.55 }), hofPane);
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
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.49, 0.285), screenSurface(scr)); sm.position.set(2.6, 0.74 + 0.32, 0.152); g.add(sm); scrE.mesh = sm;
    B.blocked.push(blk(2.0, 0, 3.5, 0.5, 'am Schreibtisch'));
    put('chair', 3.3, 0.95, 0.42 + 0.45); scrE.seat = { eye: 1.18, d: 0.72, dx: 0.06 }; // am Monitor setzt man sich erst (monitor.js): Augen auf Sitzhöhe, 72 cm vor dem Bildschirm
    B.blocked.push(blk(3.05, 0.7, 3.55, 1.2, 'am Stuhl'));
    put('movingboxes', 3.74, 0.22);
    B.blocked.push(blk(3.5, 0, 4.0, 0.5, 'an den Kartons'));
    // Neu gegenüber dem alten Kinderzimmer: steht in alten Spielständen dort schon ein Gerät, bleibt das Teil weg (World.updateOptional)
    B.optional = [];
    const opt = (o, r, block = true) => { B.optional.push({ o, r }); if (block) B.blocked.push(r); return o; };
    opt(put('openbox', 3.76, 0.64, -0.2), blk(3.52, 0.46, 4.0, 0.84, 'an den Kartons'));
    const kitchen = blk(1.85, 2.94, 2.95, 3.5, 'an der Küchenzeile');
    opt(put('kitchenette', 2.4, 3.22, Math.PI), kitchen);
    opt(decor('coffee_machine', 2.35, 3.31, { y: .9, yaw: Math.PI, scale: [.87, .87, .87] }), kitchen, false);
    const crates = { ...blk(1.0, 3.05, 1.44, 3.5), walk: true };
    opt(decor('drinks_crate', 1.22, 3.4, { scale: [.9, .9, .6], solid: true }), crates);
    opt(decor('pizza_boxes', 1.22, 3.36, { y: .272, yaw: .16, scale: [.69, .69, .55] }), crates, false);
    box(g, 0.08, 0.08, 0.012, M.white(), 1.3, 0.195, 3.494, 0, 0.004); // Wanddose hinter dem Bierkasten (Handy-Ladekabel)
    decor('rug', 2.70, .247, { y: .002, scale: [.82, 1, .43], overhead: true });
    decor('trash_bin', 3.28, .23, { solid: true });
    decor('bookshelf', .163, 2.93, { y: .39, yaw: quarter });
    wohnlich('poster_set', .025, 1.18, 1.47, { yaw: quarter, teil: 'poster_a' });
    wohnlich('poster_set', 3.64, 1.24, .025, { teil: 'poster_c' });
    wohnlich('wall_shelf_books', .88, 1.94, d - .14, { yaw: Math.PI });
    wohnlich('ceiling_fan', .83, h, 2.73);
    neu('plant', 1.71, .12, { y: .90, scale: [.42, .42, .42] });
    const warmholz = mat('aptRahmen', { map: TEX.wood([1, 1]), color: 0x9b775a, roughness: .67 });
    dekobatch(B, g, warmholz, [boxGeo(.31, .038, .86, .166, .353, 2.93)]);
    dekobatch(B, S.front, warmholz, [[.69, .36, .34, 1.63], [1.22, .43, .29, 1.53]].map(([x, w, h, y]) =>
      boxGeo(w, h, .038, x, y, .090)));
    dekobatch(B, S.front, M.offwhite(), [
      boxGeo(.31, .29, .005, .69, 1.655, .112), boxGeo(.38, .24, .005, 1.22, 1.555, .112),
    ]);
    dekobatch(B, S.front, mat('aptBild', { color: 0x657961, roughness: .84 }), [
      boxGeo(.26, .09, .003, .69, 1.68, .117), boxGeo(.32, .068, .003, 1.22, 1.581, .117),
    ]);
    dekobatch(B, S.front, mat('aptBildHimmel', { color: 0xb9c6c5, roughness: .82 }), [
      boxGeo(.26, .093, .003, .69, 1.77, .117), boxGeo(.32, .112, .003, 1.22, 1.649, .117),
    ]);
    dekobatch(B, S.right, M.offwhite(), [
      boxGeo(.084, .087, .016, 2.46, 1.005, .083), boxGeo(.086, .088, .016, 1.32, .256, .083),
    ]);
    dekobatch(B, S.right, M.white(), [boxGeo(.042, .054, .009, 2.46, 1.021, .095)]);
    dekobatch(B, S.right, M.darkMetal(), [-.012, .012].map(dx => boxGeo(.005, .008, .004, 1.32 + dx, .293, .094)));
    dekobatch(B, g, mat('aptHeft', { color: 0x675a73, roughness: .86 }), [
      boxGeo(.148, .023, .10, 3.27, .740, .112), boxGeo(.148, .003, .102, 3.27, .761, .112),
    ]);
    dekobatch(B, g, M.offwhite(), [boxGeo(.139, .016, .096, 3.27, .744, .112), boxGeo(.071, .003, .065, 2.96, .741, .11)]);
    dekobatch(B, g, mat('aptBleis', { color: 0xb19a63, roughness: .57 }), [boxGeo(.125, .007, .007, 2.97, .745, .135)]);
    dekobatch(B, g, mat('aptLaufteppich', { color: 0x74605e, roughness: .92 }), [
      lackGeo(.48, 1.32, 1.26, 2.13, .004),
    ]);
    dekobatch(B, g, mat('aptTeppichKante', { color: 0xb69b87, roughness: .9 }), [
      ...[1.04, 1.48].map(x => lackGeo(.025, 1.25, x, 2.13, .005)),
      ...[1.51, 2.75].map(z => lackGeo(.445, .024, 1.26, z, .005)),
    ]);
    decor('wall_clock', 3.17, .02, { y: 2.03, overhead: true });
    decor('ceiling_lamp', 2.0, 1.8, { y: h, overhead: true });
    put('desklamp', 2.12, 0.12).position.y = 0.74;
    put('fairy', 2.0, 0.09).position.y = 2.42;
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(...fairyGlowSize), fairyGlow());
    glow.position.set(2, 2.348, .079);
    glow.onBeforeRender = () => {
      const { x: strom, y: tag } = B.shafts.userData.lightUniforms.light.value;
      glow.material.opacity = strom * (.008 + .332 * (1 - tag) ** 2);
    };
    S.back.add(glow);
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
    { const cm = mat('curtainOld', { color: 0xebe3c9, roughness: 0.9, side: THREE.DoubleSide, transparent: true, opacity: 0.55 });
      const panel = (x0, x1, y0, y1, folds) => { const geo = new THREE.PlaneGeometry(x1 - x0, y1 - y0, 28, 1), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const u = (p.getX(i) + (x1 - x0) / 2) / (x1 - x0); p.setZ(i, Math.sin(u * Math.PI * folds) * 0.022 + 0.01); } geo.computeVertexNormals(); const m = new THREE.Mesh(geo, cm); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0.11); m.castShadow = true; S.back.add(m); return m; };
      panel(0.82, 1.32, 0.82, 2.3, 7); const r2 = panel(1.86, 2.16, 1.35, 2.3, 4); r2.rotation.z = -0.05;
      const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.75, 2.33, 0.11], [1.5, 2.29, 0.11], [2.25, 2.33, 0.11]].map((p) => new THREE.Vector3(...p))), 12, 0.003, 5), X.chrome()); S.back.add(wire); }
    B.lights.push({ pos: [2.0, 2.05, 1.8], color: 0xffc98a, intensity: 2.4, dist: 8 });
    B.lights.push({ pos: [2.22, 0.98, 0.34], shadow: true, aim: [2.4, 0.75, 0.56], color: 0xffc98a, intensity: 1.25, dist: 2 }); // Schreibtischlampe
    B.lights.push({ pos: [0.88, 2.8, -1.4], aim: [2.3, 0.10, 2.1], angle: 0.52, shadow: true, color: 0xffeed4, intensity: 21, dist: 8, kind: 'window' });
    B.outside = 'hof';
    B.doors = [{ c: [3.98, 1.0, 3.025], s: [0.14, 2.0, 0.8], label: 'Wohnungstür', auto: 'apt' }];
    B.spawn = { x: 3.2, z: 2.7, look: [1.6, 0.9] };
    B.wake = { lie: [0.5, 0.36, 3.08], lieYaw: -0.5, stand: [1.4, 2.5], look: [1.9, 0.55] }; // Aufwachen auf der Matratze (World.wakeUp)
    B.props = [{ c: [2.6, 1.08, 0.13], s: [0.55, 0.4, 0.12], label: 'PC-Monitor', hint: 'Börse', action: 'market' }, { c: [0.5, 0.25, 2.5], s: [0.95, 0.4, 2.0], label: 'Matratze', hint: 'Schlafen', action: 'sleep' }];
    B.props.push({ c: [3.89, 1.52, 2.18], s: [0.21, 0.56, 0.4], turn: -Math.PI / 2, scale: .75, label: 'Sicherungskasten', hint: 'Kasten öffnen', action: 'breaker' });
    B.unpack = [{ c: [2.75, 1.0, 0.27], s: [1.5, 0.6, 0.56], label: 'Schreibtisch' }]; // Paket tragen: am Schreibtisch auspacken (World.unpackCarry; der PC selbst zählt auch)
    B.letterSpots = { deniz: [2.6, 0.776, 0.34, 0.06], papa: [3.3, 0.742, 0.4, -0.3] }; // Start ohne Handy: Deniz' Zettel auf der Tastatur, Papas Umschlag neben dem Mauspad (letters.js)
  } else if (def.style === 'basement') {
    S = shell(def, {
      floorMat: mat('floorBase', { floorSize: [w, d], map: TEX.fineConcrete([w, d], 118), roughness: .93 }),
      wallMatA: wallMat('baseA', TEX.plaster([3, 1], '#bdb8ad')), wallMatB: wallMat('baseB', TEX.plaster([3, 1], '#c7c2b6')), baseboard: M.steel(),
      holes: { back: [{ from: 1.2, to: 2.2, y0: 1.75, y1: 2.2 }, { from: 3.6, to: 4.6, y0: 1.75, y1: 2.2 }], right: [{ from: 3.4, to: 4.3, y0: 0, y1: 2.05 }] },
    });
    const lichtschacht = hasAsset('light_well');
    for (const x of [1.7, 4.1]) {
      if (lichtschacht) wohnlich('light_well', x, 1.75, -.24, { scale: [1.25, .9, 1.9] });
      else windowFrame(S.back, x - .5, x + .5, 1.75, 2.2, .15, M.steel());
    }
    // Tür zum Kellergang (rechte Wand, Türblatt im Treppenhaus-Modul): Zarge auf der Raumseite
    { const fr = mat('kDoorFrame', { color: 0x5d6a5b, roughness: 0.7 }); for (const x of [3.37, 4.33]) box(S.right, 0.06, 2.1, 0.03, fr, x, 0, 0.09, 0, 0.004); box(S.right, 1.02, 0.06, 0.03, fr, 3.85, 2.05, 0.09, 0, 0.004); }
    const g = S.root;
    for (const z of [.6, 1.3]) decor('washing_machine', .3, z, { yaw: quarter });
    B.blocked.push(blk(0, 0.3, 0.6, 1.6, 'an der Waschmaschine'));
    // Zusammengeklappt über der Waschmaschine.
    decor('drying_rack', .073, .965, { y: 1.27, yaw: quarter, scale: [.69, .67, .22] });
    decor('boiler', .35, 4.4, { yaw: quarter });
    B.blocked.push(blk(0, 4.0, 0.7, 5.0, 'am Heizkessel'));
    decor('trash_bin', .2, 4.85);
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
    const bundle = hasAsset('pipe_bundle');
    const seitenrohre = bundle
      ? [[.167,h-.182,.039], [.31,h-.185,.052], [.438,h-.198,.073]]
      : [[.21,h-.18,.039], [.39,h-.28,.033]];
    if (bundle) {
      for (const [von, bis] of [[-.03, 2.5], [2.5, 4.5], [4.5, w + .03]])
        modell('pipe_bundle', (von + bis) / 2, h - .016, .34, 0, false, Math.PI, (bis - von) / 2);
      modell('pipe_bundle', .31, h - .016, 1.65, quarter, false, Math.PI);
      modell('pipe_bundle', .31, h - .016, (2.65 + d + .03) / 2, quarter, false, Math.PI, (d + .03 - 2.65) / 2);
    } else {
      cyl(g, .05, .05, w+.06, mat('pipe', { color: 0x9aa0a6, roughness: .4, metalness: .6 }), w/2, h-.15, .3, 10, 'x');
      cyl(g, .035, .035, w+.06, mat('pipeCopperOld', { color: 0x8a5a3c, roughness: .6, metalness: .5 }), w/2, h-.25, .45, 10, 'x');
    }
    const halter = [];
    if (bundle) {
      // Die Anschraubplatten der umgedrehten Wandkonsolen brauchen ein Gegenlager an der Decke.
      for (const x of [1.235, 3.5, (4.5+w+.03)/2]) halter.push(boxGeo(.16,.15,.06,x,h-.14,.54));
      for (const z of [1.65, (2.65+d+.03)/2]) halter.push(boxGeo(.06,.15,.16,.51,h-.14,z));
    } else {
      for (const [y,z,r] of [[h-.15,.30,.061],[h-.25,.45,.046]]) for (const x of [.55,1.45,2.85,4.9,6.35])
        halter.push(rohrGeo(r,.042,x,y,z,true), boxGeo(.028,h-y,.027,x,y,z));
      for (const [x,y,r] of seitenrohre) {
        halter.push(rohrGeo(r,d+.03-.65,x,y,(d+.03+.65)/2));
        for (const z of [1.99,3.89]) halter.push(boxGeo(.028,h-y,.027,x,y,z));
      }
    }
    // Der Versprung führt unter dem kreuzenden Strang hindurch in die Fensterwand.
    const kappen = [];
    for (const [x,y,r] of seitenrohre) {
      const weg = [[x,y,.66],[x,y-.025,.61],[x,y-.24,.51],[x,y-.27,.43],[x,y-.27,-.035]];
      halter.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(weg.map(v => new THREE.Vector3(...v))),16,r,12,false));
      kappen.push(rohrGeo(r+.014,.041,x,y-.27,.008));
    }
    dekobatch(B, g, M.steel(), halter);
    dekobatch(B, g, M.darkMetal(), kappen);
    if (!lichtschacht) {
      const gitter = [], schaechte = [];
      for (const x of [1.7, 4.1]) {
        for (let i = -3; i <= 3; i++) gitter.push(boxGeo(.016, .41, .020, x + .126 * i, 1.77, -.102));
        gitter.push(boxGeo(.92, .025, .02, x, 1.963, -.105));
        schaechte.push(boxGeo(1.07, .065, .62, x, 1.68, -.42), boxGeo(1.14, .72, .065, x, 1.68, -.73));
        for (const s of [-1, 1]) schaechte.push(boxGeo(.065, .62, .62, x + s * .54, 1.68, -.42));
      }
      dekobatch(B, g, M.darkMetal(), gitter);
      dekobatch(B, g, mat('kellerLichtschacht', { map: TEX.concrete([1, 1], 125), roughness: .88 }), schaechte);
    }
    const welle = [[.025, 2.14, 1.69], [1.45, 2.05, 1.69], [2.8, 2.14, 1.69]];
    const leine = cables(g, [[welle, .004]], M.offwhite()); leine.userData.raumReich = true; B.decor.push(leine);
    dekobatch(B, g, M.steel(), [
      boxGeo(.05,.07,.07,0,2.105,1.69), boxGeo(.018,h-2.14,.018,2.8,2.14,1.69),
      boxGeo(.10,.024,.10,2.8,h-.022,1.69), boxGeo(.09,.048,1.03,.04,1.82,.965),
    ]);
    const waesche = mat('kellerWaesche', { color: 0x9a8f7b, roughness: .94 });
    dekobatch(B, g, waesche, [
      boxGeo(.31, .24, .024, .79, 1.846, 1.69), boxGeo(.34, .18, .018, 1.35, 1.874, 1.69),
    ]);
    dekobatch(B, g, mat('kellerKlammer', { color: 0x9d7752, roughness: .74 }),
      [.66, .91, 1.20, 1.49].map(x => boxGeo(.021, .064, .027, x, 2.02, 1.69)));
    neu('movingboxes', .31, .61, { y: .85, yaw: quarter, scale: [.63, .34, .72] });
    neu('drinks_crate', .31, 1.31, { y: .85, yaw: quarter, scale: [.90, .90, .90] });
    neu('openbox', 3.25, .21, { y: 1.575, scale: [.76, .60, .75] });
    dekobatch(B, g, mat('kellerRegalkram', { color: 0x97866e, roughness: .84 }), [
      boxGeo(.29, .20, .29, 2.76, 1.575, .19), boxGeo(.33, .10, .27, 3.25, 1.075, .19),
    ]);
    const feucht = mat('kellerFeuchte', { map: stainTex(), color: 0x85816d, transparent: true, depthWrite: false, roughness: .90 });
    const feuchtwand = (w, h, x, y) => new THREE.PlaneGeometry(w, h).translate(x, y, .079);
    dekobatch(B, S.front, feucht, [feuchtwand(2.8, .91, 6.03, .48), feuchtwand(1.10, 1.42, 5.86, .73)]);
    dekobatch(B, S.back, feucht, [feuchtwand(1.95, .76, 1.66, 1.42), feuchtwand(1.35, .63, 4.08, 1.51)]);
    B.bulbs = [];
    const bulbMat = mat('basementBulb', { color: 0x5d564d, roughness: .48, emissive: 0xfff0de, emissiveIntensity: .82 });
    for (const x of [2, 5]) { const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), bulbMat); bulb.position.set(x, h - 0.2, 2.5); bulb.userData.bulb = B.bulbs.length; g.add(bulb); B.bulbs.push(bulb); cyl(g, 0.022, 0.022, 0.05, mat('bulbSocket', { color: 0x2a2622, roughness: 0.5 }), x, h - 0.13, 2.5, 14); cyl(g, 0.004, 0.004, 0.11, M.black(), x, h - 0.055, 2.5, 6); B.lights.push({ pos: [x, h - 0.7, 2.5], shadow: true, color: x === 2 ? 0xffddbc : 0xd3e2f5, intensity: x === 2 ? 3.2 : 2.4, dist: 7 }); }
    for (const x of [1.7, 4.1]) B.lights.push({ pos: [x, 1.98, 0.24], color: 0xfff1dc, intensity: 2.0, dist: 4, kind: 'window' });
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
    decor('bicycle', 6.62, 1.55, { yaw: -quarter, scale: [.88, .95, .95] });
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
    decor('drinks_crate', 4.6, 4.75, { y: 1.08 });
    B.blocked.push(blk(4.3, 4.5, 5.0, 5.0, 'an den Kisten'));
    B.outside = 'hof';
    B.doors = [{ c: [6.98, 1.0, 3.85], s: [0.14, 2.0, 0.84], label: 'Kellertür', auto: 'keller' }];
    // Neben der Zarge bleibt die Dose auch bei aufgeschwenktem Türblatt frei.
    B.cableOutlets = [[w, 0.3, 3.12], [w, 0.3, 4.65]];
    B.cableBlocked = [blk(w - .95, 3.34, w, 4.37)];
    B.spawn = { x: 6.05, z: 3.35, look: [2.4, 2.4] };
    // Alte PC-Teile im verstaubten Keller (Start)
    B.looseSpots = { mobo: [2.76, 0.578, 0.2, 0.04, 'im Kellerregal'], cpu: [3.25, 0.578, 0.2, -0.14, 'im Kellerregal'], psu: [3.25, 1.078, 0.2, 0.12, 'im Kellerregal'], gpu: [2.76, 1.322, 0.2, 0.06, 'im Kellerregal'] }; // alles im Regal, nichts auf dem Boden
    { const fb = new THREE.Group(); fb.position.set(5.3, 1.3, 0.09); S.back.add(fb); box(fb, 0.5, 0.7, 0.12, mat('fusebox', { color: 0xd8d4c8, roughness: 0.6 }), 0, 0, 0); for (let i = 0; i < 6; i++) box(fb, 0.05, 0.1, 0.02, M.black(), -0.15 + i * 0.06, 0.45, 0.07); box(fb, 0.03, 0.03, 0.01, M.ledGreen(), 0.18, 0.6, 0.07); }
    B.props = [{ c: [6.88, 1.52, 2.98], s: [0.25, 0.72, 0.54], turn: -Math.PI / 2, label: 'Sicherungskasten', hint: 'Kasten öffnen', action: 'breaker' }];
    B.unpack = [{ c: [3.0, 0.95, 0.27], s: [1.0, 1.7, 0.56], label: 'Kellerregal' }]; // Paket tragen: am Regal auspacken (Rigs im Keller zählen auch)
  } else if (def.style === 'workshop') {
    const ausblick = hasAsset('gewerbe_panorama');
    const fenster = { from: 6.24, to: 7.8, y0: 1.08, y1: 2.48 };
    S = shell(def, {
      floorMat: mat('floorWork', { floorSize: [w, d], map: TEX.concrete([w/2, d/2], 132), roughness: 0.85 }),
      wallMatA: brickWall(w, h), frontMat: brickWall(w, h), wallMatB: brickWall(d, h), baseboard: M.steel(),
      holes: { right: [{ from: 2.5, to: 6.0, y0: 0, y1: 3.0 }, ...(ausblick ? [fenster] : [])], back: [{ from: 8.0, to: 9.0, y0: 0, y1: 2.1 }],
        left: [{ from: d - 4.85, to: d - 2.25, y0: 0, y1: 2.42 }],
        front: hasAsset('barrel_set') ? [{ from: w - 5.7, to: w - 3.7, y0: 0, y1: 1.65 }] : [] },
    });
    // Das Rolltor bleibt geschlossen. Die obere Reihe ist verglast.
    const torblech = mat('rolltor', { map: TEX.corrugated([1, 1], '#8e9aa6'), roughness: .5, side: THREE.DoubleSide });
    torblech.metalness = .6; // Der Lack soll auch abseits des Fensterreflexes Licht streuen.
    const tor = ausblick ? gewerbefenster(S.right, { from: 2.5, to: 6, y0: 2.14, y1: 2.81 }) : S.right;
    const lamellen = [];
    for (const [unten, oben] of ausblick ? [[0, 2.14], [2.81, 3]] : [[0, 3]]) {
      const lagen = Math.max(1, Math.round((oben-unten)/.12));
      const geo = new THREE.PlaneGeometry(3.5, oben-unten, 1, lagen*3);
      const { position, uv } = geo.attributes;
      for (let i=0; i<position.count; i++) {
        const row = Math.floor(i/2);
        position.setZ(i, row%3 === 1 ? .022 : .002);
        uv.setXY(i, uv.getY(i)*lagen/12, position.getX(i));
      }
      geo.computeVertexNormals();
      lamellen.push(geo.translate(4.25, (unten+oben)/2, 0));
    }
    merged(tor, lamellen, torblech, false);
    if (ausblick) {
      B.decor.push(tor, gewerbefenster(S.right, fenster));
      B.lights.push({ pos: [w - .14, 2.23, 7.0], color: 0xfff1dc, intensity: 3, dist: 5, kind: 'window' });
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.1, 0.05), mat('shopDoor', { color: 0x5a6b48, roughness: 0.6 })); door.position.set(8.5, 1.05, 0.0); S.back.add(door);
    doorTrim(S.back, 8.5, 1.0, 2.1, 0.075, 0.025, mat('shopDoorFrame', { color: 0x46523a, roughness: 0.55 }), -1);
    // Kleines Emailschild über der Tür zum Laden (das große Ladenschild hängt vorne an der Straße, nicht in der Werkstatt)
    const sign = textTexture([{ text: 'LADEN', font: 'bold 92px Arial', color: '#fff' }, { text: 'Elektro Brandt · seit 1985', font: '34px Arial', color: '#ffd' }], { w: 1024, h: 256, bg: '#1b4d8f' });
    poster(S.back, sign, 1.2, 0.3, 8.5, 2.60, 0.085);
    const g = S.root;
    // Tischplatte bleibt auf 0,91 m für Fernseher und Papas Miner.
    decor('workbench', 1.6, .4, { scale: [1.3, .91 / .9, 1] });
    decor('solder_station', 1.51, .47, { y: .91 });
    decor('parts_drawers', 1.59, .15, { y: .91 });
    decor('coffee_machine', 2.75, .21, { y: .91, scale: [.8, .8, .8] });
    decor('wall_clock', 2.83, .02, { y: 2.02, overhead: true });
    decor('fire_extinguisher', .02, .22, { y: .95, yaw: quarter });
    decor('ladder', .18, .66, { yaw: quarter, scale: [.65, 1, .28] });
    decor('stool', 2.55, .91, { solid: true });
    decor('tool_trolley', .68, .874, { scale: [.8, .82, .54] });
    box(g, 0.45, 0.35, 0.35, M.black(), 0.9, 0.91, 0.35); box(g, 0.4, 0.28, 0.01, M.screen(), 0.9, 0.95, 0.53);
    B.blocked.push(blk(0, 0, 3.0, 1.0, 'an der Werkbank'));
    decor('tool_cabinet', .5, 7.73, { yaw: Math.PI, scale: [.94, 1, 1] });
    B.blocked.push(blk(0, 7.0, 1.0, 8.0, 'am Werkzeugschrank'));
    // Pausenecke in der gemauerten Wandnische. Vorn bleibt Platz vor Papas Tisch.
    const nischenziegel = mat('workNischenziegel', { map: TEX.brick([1,1]), roughness: .9 });
    techniknische(B, g, nischenziegel, 2.60, 2.42, 1.28, 0, 3.55, quarter);
    neu('sofa', -.70, 3.42, { yaw: quarter, solid: true });
    wohnlich('wall_shelf_books', -1.07, 1.67, 3.28, { yaw: quarter });
    wohnlich('poster_set', 3.30, 1.29, d - .025, { yaw: Math.PI, teil: 'poster_b' });
    wohnlich('whiteboard', 6.70, 1.06, d - .11, { yaw: Math.PI });
    wohnlich('ceiling_fan', 3.50, h, 3.45);
    neu('shelf_cellar', -.65, 4.52, { yaw: quarter, scale: [.53, 1, 1], solid: true });
    neu('extension_reel', 2.23, .36, { yaw: -.12, solid: true });
    neu('movingboxes', .53, 7.72, { y: 1.901, yaw: Math.PI, scale: [.84, .61, .85] });
    const schrankbox = mat('workLagerkarton', { color: 0x9b8060, roughness: .88 });
    const fugenband = mat('workPackband', { color: 0xc3ac84, roughness: .65 });
    dekobatch(B, g, schrankbox, [
      boxGeo(.25, .20, .22, -.65, .154, 4.50), boxGeo(.27, .16, .21, -.66, .668, 4.51),
      boxGeo(.24, .24, .36 * .53, -.64, 1.18, 4.52), boxGeo(.23, .15, .20, -.65, 1.708, 4.52),
      boxGeo(.21, .12, .23, .29, 1.901, 7.74),
    ]);
    dekobatch(B, g, fugenband, [
      boxGeo(.251, .004, .03, -.65, .354, 4.50), boxGeo(.271, .004, .03, -.66, .828, 4.51),
      boxGeo(.241, .004, .03, -.64, 1.42, 4.52), boxGeo(.231, .004, .03, -.65, 1.858, 4.52),
    ]);
    const kalender = textTexture([{ text: 'Elektro Brandt', font: 'bold 33px Arial', color: '#ded8c4' }],
      { w: 240, h: 320, bg: '#364956', deco: c => {
        c.fillStyle = '#e0d9c6'; c.fillRect(12, 118, 216, 190);
        c.fillStyle = '#6e4b40'; c.font = 'bold 21px Arial'; c.fillText('OKTOBER', 24, 152);
        for (let i = 0; i < 31; i++) c.fillText(String(i + 1), 22 + i % 7 * 29, 183 + Math.floor(i / 7) * 26);
      } });
    const blatt = poster(S.back, kalender, .3, .40, 3.36, 1.79, .085);
    blatt.userData.raumReich = true; B.decor.push(blatt);
    raumschild(B, S.back, 'ANNAHME · REPARATUR', 1.48, .27, 4.55, 2.31, .088);
    for (let x = 2; x < w; x += 3) { box(g, 1.5, 0.05, 0.12, M.tube(), x, h - 0.3, d / 2); B.lights.push({ pos: [x, h - 0.5, d / 2], shadow: x < 6, color: 0xffddaa, intensity: 5.5, dist: 9 }); }
    B.trays = trays(g, [2.4, 5.6].map((z) => ({ z, x0: 0.4, x1: w - 0.4, y: h - 0.4 })), h, { walls: [0, w] });
    B.walkways = [{ x0: 0.5, x1: w - 0.5, z0: 1.18, z1: 1.42 }]; // gelbe Linie: kein Kabel darüber
    B.windowless = true; // Bei Stromausfall bleibt das Tageslicht auf die Fensterzone begrenzt.
    B.blocked.push(blk(0, 1.0, 3.0, 1.7, 'vor Papas Werkbank')); // Papa muss an seinen Tisch kommen
    exitSign(B, g, 8.5, 2.25, 0, [0, 0, 1], modell); // über der Tür zum Laden
    modell('exit_sign', w - .03, 3.10, 4.25, -quarter);
    modell('safety_board', 5.6, 1.18, .09);
    if (modell('barrel_set', 4.7, 0, d + .80, Math.PI, true))
      nische42b(nischenziegel, 2, 1.65, 1.54, 4.7, d, Math.PI);
    const floorLine = new THREE.Mesh(new THREE.PlaneGeometry(w - 1, 0.08), mat('lineYellow', { color: 0xe6c200, roughness: 0.6 })); floorLine.rotation.x = -Math.PI / 2; floorLine.position.set(w / 2, 0.004, 1.3); g.add(floorLine);
    B.outside = 'yard';
    B.doors = [{ c: [8.5, 1.05, 0.06], s: [1.0, 2.1, 0.16], label: 'Ausgang durch den Laden' }, { c: [9.95, 1.5, 4.25], s: [0.16, 3.0, 3.5], label: 'Rolltor' }];
    B.spawn = { x: 8.5, z: 1.4, look: [1.6, .4], pitch: -.075 };
    B.props = [{ c: [1.6, 1.0, 0.4], s: [2.6, 0.3, 0.8], label: 'Werkbank', hint: 'Fähigkeiten', action: 'techs' }, { c: [0.9, 1.1, 0.35], s: [0.45, 0.35, 0.35], label: 'Alter Fernseher', hint: 'Börse', action: 'market' }];
    B.props.push({ c: [7.43, 1.52, 0.12], s: [0.54, 0.72, 0.25], label: 'Sicherungskasten', hint: 'Kasten öffnen', action: 'breaker' });
    if (opt.home) { // Nach dem Umzug: Papas Ecke hinten links – Feldbett an der Wand, dein Schreibtisch aus der Wohnung mit Monitor (Bereiche: HOME_RECTS in data/papa.js)
      const put = (type, x, z, ry = 0, parent = g) => { const f = instance('furn:' + type, () => furniture(type), { lod: false }); f.position.set(x, 0, z); f.rotation.y = ry; parent.add(f); return f; };
      put('cot', 0.47, 5.95);
      const dk = new THREE.Group(); dk.position.set(2.15, 0, 7.75); dk.rotation.y = Math.PI; g.add(dk); // Schreibtisch mit dem Rücken zur Wand
      put('desk', 0, 0, 0, dk).traverse((m) => { if (m.isMesh && m.material?.name === 'darkMetal') m.userData.focusHide = true; });
      put('monitor', -0.15, -0.11, 0, dk).position.y = 0.74;
      const scrC = document.createElement('canvas'); scrC.width = 1024; scrC.height = 576; const scr = new THREE.CanvasTexture(scrC); scr.colorSpace = THREE.SRGBColorSpace; scr.anisotropy = 8;
      const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.49, 0.285), screenSurface(scr)); sm.position.set(-0.15, 0.74 + 0.32, -0.098); dk.add(sm);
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
    const ausblick = hasAsset('gewerbe_panorama');
    const fenster = [{ from: 10.6, to: 13.45, y0: 3.02, y1: 4.28 }, { from: 18.7, to: 21.55, y0: 3.02, y1: 4.28 }];
    S = shell(def, {
      floorMat: mat('floorEpoxy', { floorSize: [w, d], map: TEX.epoxy([8, 6]), roughness: .88 }),
      wallMatA: wallMat('whA', TEX.corrugated([10, 3], '#a9b1b9')), wallMatB: wallMat('whB', TEX.corrugated([8, 3], '#b3bac1')), baseboard: mat('kick', { color: 0x3d4148 }), thick: 0.25,
      holes: { back: [{ from: 6, to: 10, y0: 0, y1: 4.5 }, { from: 14, to: 18, y0: 0, y1: 4.5 },
        ...(ausblick ? fenster : []),
        ...(hasAsset('pdu_cabinet') ? [{ from: 3.7, to: 4.9, y0: 0, y1: 2.45 }] : [])],
        left: hasAsset('forklift') ? [{ from: d - 3.3, to: d - .3, y0: 0, y1: 2.65 }] : [],
        front: [{ from: 5, to: 17, y0: 0, y1: 4.65 }] },
    });
    // Die Torblätter bleiben in den Wandöffnungen hinter den vorhandenen Türzielen.
    for (const x of [8, 16]) decor('roller_door', x, -.25, { scale: [4 / 3, 4.5 / 3.201, .98] });
    const g = S.root;
    if (ausblick) for (const f of fenster) {
      const x = (f.from + f.to) / 2;
      B.decor.push(gewerbefenster(S.back, f));
      B.lights.push({ pos: [x, 3.65, .18], color: 0xfff1dc, intensity: 5, dist: 7, kind: 'window' });
    }
    const col = mat('steelBeam', { color: 0x2f5f9a, roughness: 0.5, metalness: 0.6 });
    const stuetzen = [], fuesse = [];
    for (const x of [6,12,18]) for (const z of [5.5,10.5]) {
      stuetzen.push(new RoundedBoxGeometry(.22,h-.215,.22,1,.005).translate(x,(h+.215)/2,z));
      fuesse.push(colored(boxGeo(.30,.015,.30,x,0,z),0x51575e),
        colored(boxGeo(.22,.20,.22,x,.015,z),0x283e51));
      for (const side of [-1,1]) {
        const kratzer = new THREE.PlaneGeometry(.063,.006).rotateZ(side*.17);
        if (side < 0) kratzer.rotateY(Math.PI);
        fuesse.push(colored(kratzer.translate(x+.016,.094,z+side*.1105),0x6a7074));
      }
      for (const dx of [-.126,.126]) for (const dz of [-.126,.126])
        fuesse.push(colored(new THREE.CylinderGeometry(.013,.013,.009,6).translate(x+dx,.0195,z+dz),0x959b9d));
      B.blocked.push(blk(x-.5,z-.5,x+.5,z+.5,'an der Säule'));
    }
    merged(g, stuetzen, col, false);
    merged(g, fuesse, mat('whStuetzenfuss', { vertexColors: true, roughness: .69 }), false);
    box(g, w, 0.4, 0.25, col, w / 2, h - 0.5, 0.3);
    dekobatch(B, g, col, [4, 12, 20].map(x => boxGeo(.24, .26, d, x, h - .26, d / 2)));
    const rahmen = [], warnband = [];
    for (const x of [8, 16]) {
      rahmen.push(boxGeo(4.32, .20, .14, x, 4.5, .04));
      for (const seite of [-1, 1]) {
        rahmen.push(boxGeo(.18, 4.5, .14, x + seite * 2.08, 0, .04));
        warnband.push(boxGeo(.14, 2.15, .02, x + seite * 2.08, 0, .12));
      }
      raumschild(B, g, x === 8 ? 'TOR 1 · WARENEINGANG' : 'TOR 2 · ABHOLUNG', 3.2, .5, x, 5.12, .15);
      modell('exit_sign', x, 4.62, .15);
    }
    dekobatch(B, g, M.darkMetal(), rahmen);
    dekobatch(B, g, mat('whTorschutz', { color: 0xd7ac39, roughness: .64 }), warnband);
    const streifen = new THREE.PlaneGeometry(.14, .12);
    const punkte = streifen.attributes.position;
    for (let i = 0; i < punkte.count; i++) punkte.setY(i, punkte.getY(i) + punkte.getX(i) * .34);
    dekobatch(B, g, M.black(), [5.92, 10.08, 13.92, 18.08].flatMap(x =>
      Array.from({ length: 7 }, (_, i) => streifen.clone().translate(x, .16 + i * .29, .131))));
    streifen.dispose();
    // Servicenische an der Rückwand. Die Fläche hinter der Markierung gehört zum Lager.
    techniknische(B, g, mat('whNische', { map: TEX.corrugated([4, 2], '#858e96'), roughness: .7 }), 12, 4.65, 2.6, 13, d, Math.PI);
    const kartons = [];
    const karton = (x,y,z,breite,hoehe,tiefe) => {
      kartons.push(colored(new RoundedBoxGeometry(breite,hoehe,tiefe,1,.005)
        .translate(x,y+hoehe/2,z),0xa48964));
      const oben = y+hoehe;
      const streifen = (b,h,d,px,py,pz,farbe) =>
        kartons.push(colored(boxGeo(b,h,d,px,py,pz).toNonIndexed(),farbe));
      streifen(.004,.001,tiefe-.012,x,oben,z,0x63533f);
      streifen(breite-.008,.002,.048,x,oben+.001,z,0xc8a878);
      streifen(.002,.067,.048,x+breite/2,oben-.067,z,0xc8a878);
    };
    if (hasAsset('pallet_rack')) {
      for (const x of [8.65, 11.45]) modell('pallet_rack', x, 0, d + 1.94, Math.PI, true);
      karton(15.15,0,d+1.98,.49,.32,.38);
      karton(15.17,.32,d+1.98,.37,.24,.31);
    } else {
      for (const x of [8.6, 9.7, 10.8]) {
        neu('shelf_heavy', x, d + 2.28, { yaw: Math.PI, solid: true });
        karton(x-.23,.13,d+2.26,.37,.28,.34);
        karton(x+.21,.70,d+2.27,.37,.25,.31);
        karton(x-.09,1.27,d+2.27,.47,.28,.33);
        karton(x+.28,1.27,d+2.23,.25,.20,.26);
      }
    }
    dekobatch(B,g,mat('whKarton', { vertexColors: true, roughness: .89 }),kartons);
    modell('barrel_set', 13.45, 0, d + 1.77, Math.PI, true);
    const nischenblech = mat('whNische', { map: TEX.corrugated([4, 2], '#858e96'), roughness: .7 });
    if (modell('forklift', -.71, 0, 1.8, Math.PI, true))
      nische42b(nischenblech, 3, 2.65, 1.39, 0, 1.8, quarter);
    if (modell('pdu_cabinet', 4.3, 0, -.33, 0, true))
      nische42b(nischenblech, 1.2, 2.45, .62, 4.3, 0, 0);
    kameras([.65, 4.15, .16, 0], [w - .65, 4.15, d - .16, Math.PI]);
    modell('safety_board', 2.95, 1.16, .09);
    for (const x of [1, 3, 5, 7, 9, 11]) modell('pipe_bundle', x, 4.4, d - .032, Math.PI, false, quarter);
    neu('workbench', 15.32, d + 2.03, { yaw: Math.PI, solid: true });
    neu('tool_cabinet', 16.85, d + 2.28, { yaw: Math.PI, solid: true });
    if (!wohnlich('vending_machine', 17.83, 0, d + 2.16, { yaw: Math.PI, solid: true }))
      neu('fridge_drinks', 17.65, d + 2.24, { yaw: Math.PI, solid: true });
    neu('trash_bin', 18.52, d + 2.22, { solid: true });
    neu('pallet_boxes', 18.24, d + .96, { yaw: Math.PI, solid: true });
    dekobatch(B, g, M.tube(), [9.5, 14.4, 17.7].map(x => boxGeo(1.52, .035, .12, x, 4.57, d + 1.23)));
    dekobatch(B, g, M.steel(), [5.60, 6.11].flatMap(y => [
      rohrGeo(.105, w - .6, w / 2, y, d - .28, true),
      ...[1, 4, 8, 12, 16, 20, 23].map(x => rohrGeo(.14, .105, x, y, d - .28, true)),
    ]));
    // Büro-Container
    const siding = mat('officeCont', { map: TEX.corrugated([2.5, 1], '#7a868a'), roughness: .55 });
    const trim = mat('officeContTrim', { color: 0x38434a, roughness: .45, metalness: .3 });
    box(g, 5, 2.6, 3, siding, 2.5, 0, d - 1.5);
    for (const y of [.04, 2.51]) box(g, 5.04, .09, 3.04, trim, 2.5, y, d - 1.5);
    const glass = mat('officeContGlass', { color: 0x354752, roughness: .23, metalness: .35 });
    for (const x of [1.5, 3.5]) {
      box(g, 1.28, .88, .036, trim, x, 1.16, d - 3.018);
      box(g, 1.2, .8, .014, glass, x, 1.2, d - 3.04);
      box(g, .032, .8, .018, trim, x, 1.2, d - 3.046);
    }
    { const dg = new THREE.Group(); dg.position.set(5.0, 0, d - 1.4); dg.rotation.y = Math.PI / 2; g.add(dg); // Tür zur Halle (lokal: Raumseite +z = Halle)
      box(dg, 0.9, 2.0, 0.03, mat('contDoor', { color: 0x9aa3ad, roughness: 0.5, metalness: 0.3 }), 0, 0, 0.015, 0, 0.005);
      doorTrim(dg, 0, 0.9, 2.0, 0, 0.03, mat('contFrame', { color: 0x5c636b, roughness: 0.5, metalness: 0.5 }), 1); }
    const logo = textTexture([{ text: 'HASHWERK', font: 'bold 110px Arial', color: '#ffb000' }, { text: 'MINING GmbH', font: 'bold 44px Arial', color: '#fff' }], { w: 1024, h: 320, bg: '#16181d' });
    poster(S.left, logo, 4, 1.27, d - 10.4, 2.7, 0.15);
    B.blocked.push(blk(0, d - 3, 5, d));
    // Lagergut im vorhandenen Randstreifen.
    for (const z of [14.55, 15.51]) decor('pallet_boxes', w - .66, z, { scale: [.93, 1, 1], solid: true });
    decor('pallet_jack', 22.35, 14.7, { scale: [1, 1, .95], solid: true });
    decor('locker', 23.71, 12.35, { yaw: -quarter, solid: true });
    decor('tool_trolley', 23.3, 11.76, { solid: true });
    decor('ladder', 22.4, 12.25, { yaw: quarter, scale: [1, 1, .62], solid: true });
    decor('traffic_cone', 23.2, 13, { solid: true });
    decor('barrier_post', 22.24, 13, { solid: true });
    for (const x of [6, 12, 18]) decor('fire_extinguisher', x, 5.612, { y: 1.15 });
    B.blocked.push({ ...blk(w - 2, d - 4.5, w, d), walk: true });
    // Bodenmarkierung
    const ln = mat('lineYellow', { color: 0xe6c200, roughness: 0.6 });
    for (const z of [3.0, 8.0, 13.0]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(w - 2, 0.12), ln); l.rotation.x = -Math.PI / 2; l.position.set(w / 2, 0.004, z); g.add(l); }
    const raster = [];
    for (const z of [5.5, 10.5]) for (let x = 1; x < w - 2; x += 2) {
      for (const s of [-1, 1]) {
        raster.push(lackGeo(.23, .048, x + s * .72, z - .86), lackGeo(.045, .18, x + s * .82, z - .78));
        raster.push(lackGeo(.23, .048, x + s * .72, z + .86), lackGeo(.045, .18, x + s * .82, z + .78));
      }
    }
    const fahrweg = [];
    for (const x of [7, 9, 15, 17]) for (let z = .8; z < 3; z += .58) fahrweg.push(lackGeo(.07, .35, x, z));
    dekobatch(B, g, mat('whStellraster', { color: 0xc3cdd0, roughness: .65 }), raster);
    dekobatch(B, g, ln, fahrweg);
    for (let x = 4; x < w; x += 8) for (let z = 4; z < d; z += 8) {
      decor('lamp_highbay', x, z, { y: h, scale: [1, .55, 1], overhead: true });
      B.lights.push({ pos: [x, h - 1, z], shadow: true, color: 0xdcebff, intensity: 18, dist: 16 });
    }
    decor('cable_tray', 18, 2.5, { y: h, yaw: quarter, scale: [.46, 1, 1], overhead: true });
    const trassenblech = mat('whTrasse', { color: 0x7f8993, roughness: .7 });
    trays(g, [{ z: -18, x0: 2.93, x1: d - .6, y: h - .7 }], h,
      { alongZ: true, walls: [null, d], columns: { '-18': [5.5, 10.5] }, material: trassenblech });
    for (let z = 2; z < d; z += 2) decor('duct_segment', 22, z, { y: h, yaw: quarter, overhead: true });
    B.trays = trays(g, [2.6, 5.5, 8.0, 10.5, 13.4].map(z => ({ z, x0: .6, x1: w - .6, y: 3.8 })), h,
      { walls: [0, w], columns: { 5.5: [6, 12, 18], 10.5: [6, 12, 18] }, material: trassenblech });
    const lagertrasse = B.trays.at(-1);
    raumschild(B, g, 'LAGER · WARTUNG', 3.0, .40, 8.25, lagertrasse.y - .22, lagertrasse.z, Math.PI);
    B.walkways = [3.0, 8.0, 13.0].map((z) => ({ x0: 1, x1: w - 1, z0: z - 0.15, z1: z + 0.15 })); // gelbe Linien
    B.windowless = true; // Bei Stromausfall bleiben Fensterlicht und ggf. Oberlichter.
    exitSign(B, g, 5.0, 2.15, d - 1.4, [1, 0, 0], modell); // über der Container-Tür
    B.outside = 'industrial';
    B.doors = [{ c: [8, 2.25, 0.1], s: [4, 4.5, 0.2], label: 'Rolltor' }, { c: [16, 2.25, 0.1], s: [4, 4.5, 0.2], label: 'Rolltor' }];
    B.spawn = { x: 8, z: 1.6, look: [11.5, 12.5] };
    B.props = [{ c: [2.5, 1.3, d - 1.5], s: [5, 2.6, 3], label: 'Büro-Container', hint: 'Firma', action: 'company' }];
    B.props.push({ c: [5.49, 1.52, 0.12], s: [0.54, 0.72, 0.25], label: 'Sicherungskasten', hint: 'Kasten öffnen', action: 'breaker' });
  } else if (def.style === 'datacenter') {
    S = shell(def, {
      floorMat: mat('floorRaised', { floorSize: [w, d], map: TEX.tiles([w / 0.6, d / 0.6]), roughness: .80 }),
      floorGeo: hasAsset('floor_vent_tile') ? rzBoden(w, d) : undefined,
      wallMatA: wallMat('dcA', TEX.plaster([w/2, h/2], '#e9edf1')), wallMatB: wallMat('dcB', TEX.plaster([d/2, h/2], '#dfe4ea')), baseboard: mat('dcKick', { color: 0x30353d }), thick: 0.3,
      holes: { left: [{ from: d - 21.46, to: d - 21.16, y0: .89, y1: 1.60 },
        ...(hasAsset('pdu_cabinet') ? [{ from: d - 18.33, to: d - 17.13, y0: 0, y1: 2.45 }] : [])],
        right: [{ from: 6, to: 18, y0: 0, y1: 3.15 }] },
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
    wohnlich('whiteboard', 3.65, 1.16, .13);
    wohnlich('vending_machine', 7.12, 0, .45, { solid: true });
    B.funnels = [{ x: 8, z: 3.75 }]; // Türzug an der NOC-Glastür (World.doorAssist)
    modell('exit_sign', 8.08, 2.17, 3.75, quarter);
    if (modell('pdu_cabinet', -.33, 0, 17.73, quarter, true))
      nische42b(M.steel(), 1.2, 2.45, .62, 0, 17.73, quarter);
    modell('pdu_cabinet', 18.36, 0, .35, 0, true);
    modell('safety_board', .11, 1.17, 22.65, quarter);
    kameras([.68, 3.85, .16, 0], [w - .68, 3.85, d - .16, Math.PI]);
    // Großer Status-Bildschirm
    const scr = document.createElement('canvas'); scr.width = 1024; scr.height = 512; const sTex = new THREE.CanvasTexture(scr); sTex.colorSpace = THREE.SRGBColorSpace;
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 2.7), screenSurface(sTex)); sm.position.set(18, 3.6, 0.2); S.back.add(sm); // Unterkante 2,25 m: über den Racks (2,0 m)
    B.blocked.push(blk(15, 0, 21, 1.6, 'unter dem NOC-Bildschirm'));
    for (const x of [15.85, 16.65, 17.45]) decor('ups_cabinet', x, .48, { solid: true });
    decor('gas_cylinders', 19.8, .26, { solid: true });
    decor('barrier_post', 20.72, 1.40, { solid: true });
    neu('cooler_crac', .51, 1.12, { yaw: quarter, solid: true });
    techniknische(B, g, M.steel(), 12, 3.15, 1.3, w, 12, -quarter);
    for (const z of [8, 14]) neu('cooler_crac', w + .68, z, { yaw: -quarter, solid: true });
    const paneel = mat('dcPaneel', { vertexColors: true, roughness: .48, metalness: .22 });
    const sockel = mat('dcSockel', { color: 0x455664, roughness: .52, metalness: .35 });
    for (const [wand, len, abschnitte] of [
      [S.back, w, [[0, w]]], [S.front, w, [[0, w]]],
      [S.left, d, hasAsset('pdu_cabinet') ? [[0, 2.45], [4.65, d - 18.33], [d - 17.13, d]] : [[0, 2.45], [4.65, d]]],
      [S.right, d, [[0, 6], [18, d]]],
    ]) {
      const flaechen = [];
      for (const [a,b] of abschnitte) for (let x=a; x<b-.025;) {
        const ende = Math.min(b,(Math.floor(x/1.2+.0001)+1)*1.2);
        const breite = ende-x;
        for (const [unten,oben,farbe] of [[.23,1.1,0xa9b8c5],[1.1,1.3,0xf18a32],[1.3,2.4,0xa9b8c5],
          [2.4,3.6,0xa9b8c5],[3.6,4.8,0xa9b8c5],[4.8,h,0xa9b8c5]]) {
          const hh = oben-unten;
          flaechen.push(colored(new THREE.PlaneGeometry(breite-.012,hh-.008)
            .translate((x+ende)/2,(unten+oben)/2,.167),farbe));
        }
        x = ende;
      }
      dekobatch(B, wand, paneel, flaechen);
      dekobatch(B, wand, sockel, abschnitte.map(([a, b]) => boxGeo(b - a, .18, .04, (a + b) / 2, .04, .16)));
    }
    dekobatch(B, g, M.steel(), [
      ...[0, 3, 6, 8].map(x => boxGeo(.06, 3, .075, x, 0, 4.5)),
      ...[.04, 1.04, 2.96].map(y => boxGeo(8, .06, .075, 4, y, 4.5)),
      boxGeo(.075, .06, 4.5, 8, 2.96, 2.25),
    ]);
    dekobatch(B, g, M.offwhite(), [1.5, 3.7, 5.9].flatMap(x => [
      boxGeo(.42, .015, .13, x - .24, .78, 2.34), boxGeo(.20, .012, .15, x + .55, .78, 2.27),
    ]));
    // Feuerlöscher in der Wandnische neben dem Ausgang.
    box(g, .04, .71, .30, M.steel(), -.24, .89, 21.31);
    decor('fire_extinguisher', -.211, 21.31, { y: .95, yaw: quarter });
    B.screens.push({ canvas: scr, tex: sTex, kind: 'dc' });
    const gitter = [], teile = [], halter = [];
    B.trays = [6,9.5,13,16.5,20,23].map(z => ({ z, x0: 7.4, x1: w-.6, y: 2.6 }));
    for (const {z,x0,x1,y} of B.trays) {
      const rail = (art,width,height,depth,x,base,offset,color) => {
        gitter.push(colored(boxGeo(width,height,depth,x,base,z+offset),color));
        teile.push({ art, breite: Math.min(width,height,depth), laenge: Math.max(width,height,depth), oben: base+height });
      };
      for (const dz of [-.14,.14]) {
        rail('Gitterholm',x1-x0,.065,.02,(x0+x1)/2,y,dz,0xd7ae39);
      }
      for (let x=x0; x<=x1; x+=.40) {
        const sprosse = new THREE.PlaneGeometry(.025,.30).rotateX(Math.PI/2).translate(x,y+.008,z);
        gitter.push(colored(sprosse,0x88939c));
      }
      const reihe = [], felder = Math.ceil((x1-x0-.4)/6);
      for (let i=0; i<=felder; i++) {
        const x = x0+.2 + (x1-x0-.4)*i/felder;
        // Vor der offenen Klimanische hängt auch das Trassenende an der Decke.
        const wand = i === felder && (z < 6 || z > 18);
        reihe.push({ x, art: wand ? 'Konsole' : 'Abhänger' });
        rail('Querjoch',.06,.06,.36,x,y-.06,0,0x788591);
        if (wand) {
          rail('Konsole',w-.14-x,.06,.14,(x+w-.14)/2,y-.06,0,0x788591);
          rail('Wandplatte',.06,.20,.18,w-.15,y-.10,0,0x88939c);
        } else {
          rail('Abhänger',.06,h-y,.06,x,y,.14,0x88939c);
          rail('Deckenanker',.14,.04,.14,x,h-.04,.14,0x788591);
        }
      }
      halter.push(reihe);
    }
    const trasse = merged(g,gitter,mat('rzGlasfasertrasse', { vertexColors: true, roughness: .72 }),false);
    trasse.userData.haengeteile = teile;
    trasse.userData.trassenhalter = halter;
    for (let x = 4; x < w; x += 6) for (let z = 3; z < d; z += 6) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), M.tube()); p.rotation.x = Math.PI / 2; p.position.set(x, h - 0.02, z); g.add(p); }
    for (let x = 6; x < w; x += 12) for (let z = 8; z < d; z += 10) B.lights.push({ pos: [x, h - 0.6, z], shadow: true, color: 0xdcebff, intensity: 11, dist: 14 });
    // gelochte Bodenplatten-Reihen (Kaltgänge)
    B.windowless = true; B.raisedFloor = true; // Doppelboden: Gerätekabel gehen nach unten (World.syncDevCables)
    const lochbleche = [], streifen = [];
    for (const [i, z] of kaltgaenge.entries()) {
      if (!hasAsset('floor_vent_tile'))
        for (let x = 11.7; x < w - 1.8; x += .6) lochbleche.push(lackGeo(.59, .59, x, z, .003));
      for (const dz of [-.40, .40]) streifen.push(lackGeo(w - 12, .055, w / 2 + 5.2, z + dz));
      for (const x of [10.6, w - .8]) raumschild(B, g, String.fromCharCode(65 + i), .83, .20, x, .006, z, x < 12 ? quarter : -quarter, -quarter);
    }
    if (lochbleche.length)
      dekobatch(B, g, mat('perfTile', { map: TEX.perfTile([2, 2]), roughness: .5 }), lochbleche);
    else {
      const platten = kaltgangplatten(w);
      g.add(platten); B.decor.push(platten);
      const luft = dekobatch(B, g, M.darkMetal(), kaltgaenge.map(z =>
        lackGeo(w - 13.2, .6, (11.4 + w - 1.8) / 2, z, -.038)));
      luft.userData.raum42b = true;
    }
    dekobatch(B, g, mat('dcGangblau', { color: 0x39779c, roughness: .58 }), streifen);
    raumschild(B, S.right, 'PRÄZISIONSKLIMA · KALTGÄNGE A–E', 6.3, .38, 12, 3.44, .18);
    B.outside = 'city';
    { const dr = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.2, 0.06), mat('dcDoor', { color: 0x8a939e, roughness: 0.4, metalness: 0.5 })); dr.position.set(d - 20, 1.1, 0.16); S.left.add(dr); exitSign(B, g, 0, 2.45, 20, [1, 0, 0], modell, 'AUSGANG');
      doorTrim(S.left, d - 20, 1.0, 2.2, 0.15, 0.19, mat('dcDoorFrame', { color: 0x5f6873, roughness: 0.4, metalness: 0.5 }), 1); }
    B.doors = [{ c: [0.08, 1.1, 20], s: [0.16, 2.2, 1.0], label: 'Ausgang' }];
    B.spawn = { x: 1.3, z: 20, look: [18, 9.5], pitch: .025 };
    B.props = [{ c: [18, 3.6, 0.3], s: [5.4, 2.7, 0.3], label: 'NOC-Großbildschirm', hint: 'Rangliste', action: 'ranking' }, { c: [3.7, 1.1, 2.1], s: [6.2, 0.75, 0.9], label: 'NOC-Arbeitsplätze', hint: 'Börse', action: 'market' }];
    B.props.push({ c: [0.12, 1.52, 18.86], s: [0.25, 0.72, 0.54], turn: Math.PI / 2, label: 'Sicherungskasten', hint: 'Kasten öffnen', action: 'breaker', markPower: true });
  } else if (def.style === 'fjord') {
    S = shell(def, {
      floorMat: mat('floorFjord', { floorSize: [w, d], map: TEX.epoxy([w / 3, d / 3]), roughness: .82, vertexColors: true }),
      floorGeo: fjordBoden(w, d),
      wallMatA: fjordPane,
      wallMatB: wallMat('fjB', TEX.corrugated([d/2, h/2], '#56606b')), baseboard: mat('kick', { color: 0x3d4148 }), thick: 0.3,
      holes: { left: [{ from: d - 16, to: d - 7, y0: 0, y1: 4.15 },
        ...(hasAsset('pdu_cabinet') ? [{ from: d - 17.95, to: d - 16.75, y0: 0, y1: 2.45 }] : [])],
        right: [{ from: 13, to: 23, y0: 0, y1: 4.25 },
          ...(hasAsset('pallet_rack') ? [{ from: 24.5, to: 27.7, y0: 0, y1: 4.7 }] : [])] },
    });
    const g = S.root;
    const frame = mat('fjFrame', { color: 0x2b2f36, roughness: 0.5, metalness: 0.7 });
    S.ceil.material = mat('ceilFj', { map: TEX.corrugated([w / 2, d / 2], '#424d58'), roughness: .46, side: THREE.DoubleSide });
    for (let x = 0; x <= w; x += 8) { box(g, 0.4, h, 0.4, frame, x, 0, 0); box(g, 0.4, h, 0.4, frame, x, 0, d); B.blocked.push(blk(x - 0.5, 0, x + 0.5, 0.5)); B.blocked.push(blk(x - 0.5, d - 0.5, x + 0.5, d)); }
    for (let x = 0; x <= w; x += 8) box(g, 0.3, 0.6, d, frame, x, h - 0.6, d / 2);
    box(g, w, 0.4, 0.3, frame, w / 2, h - 0.4, 0); box(g, w, 0.3, 0.3, frame, w / 2, 3.0, 0);
    const logo = textTexture([{ text: 'HASHWERK NORD', font: 'bold 110px Arial', color: '#7fe3ff' }, { text: '100 % Wasserkraft', font: 'bold 50px Arial', color: '#fff' }], { w: 1024, h: 320, bg: '#101418' });
    poster(S.left, logo, 12, 3.8, 20, 8, 0.16);
    for (let x = 8; x < w; x += 16) for (let z = 8; z < d; z += 12) {
      decor('lamp_highbay', x, z, { y: h - .6, scale: [1, .4, 1], overhead: true });
      B.lights.push({ pos: [x, h - 1.3, z], shadow: true, color: 0xdcebff, intensity: 60, dist: 30 });
    }
    trays(g, [{ z: -3.1, x0: 6, x1: 22, y: h - .7 }], h, { alongZ: true });
    // Techniknische an der Längswand, hinter der Raumgrenze.
    const bayWall = mat('fjordBay', { color: 0x53616b, roughness: .8 });
    box(g, 3, .18, 9, bayWall, -1.5, -.18, 11.5);
    box(g, .16, 4.15, 9, bayWall, -3.08, 0, 11.5);
    for (const z of [6.94, 16.06]) box(g, 3, 4.15, .12, bayWall, -1.5, 0, z);
    box(g, 3, .12, 9, bayWall, -1.5, 4.15, 11.5);
    box(g, .10, .13, 9, frame, -.13, 0, 11.5);
    for (const z of [7.05, 10, 13, 15.95]) box(g, .06, 1.04, .06, frame, -.13, .13, z);
    for (const y of [.60, 1.13]) box(g, .05, .05, 9, frame, -.13, y, 11.5);
    decor('turbine_housing', -1.48, 8.44, { yaw: quarter, solid: true });
    decor('pipe_valve', -2.52, 10.74, { yaw: quarter, solid: true });
    if (!modell('barrel_set', -1.04, 0, 14.92, quarter, true))
      decor('pallet_boxes', -1.09, 15.08, { yaw: quarter, solid: true });
    decor('roller_door', -2.99, 14.05, { yaw: quarter });
    modell('exit_sign', -2.70, 3.23, 14.05, quarter);
    neu('tool_trolley', -1.07, 12.32, { yaw: quarter, solid: true });
    techniknische(B, g, bayWall, 10, 4.25, 2.0, w, 18, -quarter);
    if (modell('pallet_rack', w + .69, 0, 26.1, -quarter, true))
      nische42b(bayWall, 3.2, 4.7, 1.37, w, 26.1, -quarter);
    if (modell('pdu_cabinet', -.33, 0, 17.35, quarter, true))
      nische42b(bayWall, 1.2, 2.45, .62, 0, 17.35, quarter);
    modell('safety_board', .09, 1.15, 22.25, quarter);
    kameras([.17, 3.78, .85, quarter], [w - .17, 3.78, d - .85, -quarter]);
    for (const [von,bis] of [[12.95,15.5],[15.5,17.5],[17.5,19.5],[19.5,23.05]])
      modell('pipe_bundle', w - .03, 4.13, (von+bis)/2, -quarter, false, quarter, (bis-von)/2);
    for (const z of [14.5, 21.3]) neu('drycooler', w + 1.02, z, { yaw: -quarter, solid: true });
    neu('pipe_valve', w + 1.08, 18, { yaw: -quarter, solid: true });
    raumschild(B, S.right, 'KJØLEVANN · RÜCKKÜHLUNG', 6.1, .49, 18, 4.66, .175);
    raumschild(B, g, 'TURBINROM', 1.75, .32, -2.97, 3.17, 8.5, quarter);
    const fjRohre = [mat('fjordVorlauf', { color: 0x506f78, roughness: .48, metalness: .45 }),
      mat('fjordRuecklauf', { color: 0x806854, roughness: .51, metalness: .35 })];
    for (const [i, material] of fjRohre.entries()) {
      const y = 5.2 + i * .83, z = d - .64 - i * .60, x = w - .57 - i * .66;
      const start = -.045, abzweig = 14.5;
      const f = [], leitungen = [
        rohrGeo(.23, w+.045-start, (w+.045+start)/2, y, z, true),
        rohrGeo(.23, d+.045-abzweig, x, y, (d+.045+abzweig)/2),
        new THREE.SphereGeometry(.23, 12, 8).translate(x, y, abzweig),
      ];
      for (let xx = 4; xx < w - 3; xx += 4) {
        f.push(rohrGeo(.28, .10, xx, y, z, true), boxGeo(.08, .38, d - z, xx, y - .39, (z + d) / 2));
      }
      f.push(rohrGeo(.28, .10, x, y, abzweig));
      // Wandflansche machen die Durchführungen hinter der Rohrkreuzung sichtbar.
      f.push(rohrGeo(.35, .12, w - .045, y, z, true), rohrGeo(.35, .12, x, y, d - .045));
      for (let zz = 18; zz < d - 2; zz += 4) {
        f.push(rohrGeo(.28, .10, x, y, zz), boxGeo(w - x, .37, .08, (x + w) / 2, y - .39, zz));
      }
      for (const zz of [14.5, 21.3]) {
        leitungen.push(new THREE.CylinderGeometry(.17, .17, y - 1.39, 12).translate(w + 1.19 + i * .40, (y + 1.39) / 2, zz));
        leitungen.push(rohrGeo(.17, 1.19 + i * .40 + w - x, (w + 1.19 + i * .40 + x) / 2, y, zz, true));
      }
      dekobatch(B, g, material, leitungen);
      dekobatch(B, g, M.steel(), f);
    }
    // Wartungssteg auf Wandkonsolen, oberhalb der Geräte.
    const steig = [], steg = [];
    if (hasAsset('pipe_bundle')) for (const z of [12.92,23.08])
      steig.push(boxGeo(.36,.52,.15,w-.12,3.90,z));
    for (let x = 25; x < 58; x += 2) {
      steg.push(boxGeo(1.97, .085, 1.10, x, 3.22, d - .55), boxGeo(.085, .28, 1.20, x, 2.94, d - .50), boxGeo(.21,.43,.075,x,2.83,d-.012));
      steig.push(boxGeo(.045, 1.10, .045, x, 3.305, d - 1.07));
    }
    for (const y of [3.39, 3.84, 4.365]) steig.push(boxGeo(34, .042, .05, 41, y, d - 1.07));
    for (const x of [55.78, 56.22]) steig.push(boxGeo(.045, 3.22, .05, x, 0, d - .21));
    for (let y = .23; y < 3.22; y += .28) steig.push(boxGeo(.42, .036, .045, 56, y, d - .21));
    dekobatch(B, g, M.steel(), steg);
    dekobatch(B, g, mat('fjordGelaender', { color: 0xa99965, roughness: .54, metalness: .22 }), steig);
    const holz = mat('fjordKistenholz', { map: TEX.wood([1, 1]), color: 0x92745a, roughness: .81 });
    const kisten = [];
    for (const [x, z] of [[-2.36, 7.63], [-2.30, 12.25]]) {
      kisten.push(boxGeo(.58, .50, .58, x, 0, z));
      for (const dz of [-.25, 0, .25]) kisten.push(boxGeo(.63, .035, .066, x, .50, z + dz));
      B.blocked.push({ ...blk(x - .32, z - .29, x + .32, z + .29), decor: true });
    }
    dekobatch(B, g, holz, kisten);
    const ring = new THREE.TorusGeometry(.24, .068, 10, 48);
    ring.rotateY(quarter).translate(.025, 1.56, 16.56);
    dekobatch(B, g, mat('fjordRettungsring', { color: 0xb86140, roughness: .65 }), [ring]);
    dekobatch(B, g, M.offwhite(), [.45, 2.02, 3.59, 5.16].map(a =>
      new THREE.TorusGeometry(.24, .070, 10, 7, .31).rotateZ(a).rotateY(quarter).translate(.025, 1.56, 16.56)));
    decor('fire_extinguisher', 8, .204, { y: 1.04 });
    B.trays = trays(g, [4, 8, 12, 16, 20, 24, 28, 32, 36].map((z) => ({ z, x0: 0.6, x1: w - 0.6, y: 4.2 })), h, { walls: [0, w] });
    B.outside = 'fjord';
    { const dr = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.4, 0.06), mat('fjDoor', { color: 0x3b4450, roughness: 0.4, metalness: 0.6 })); dr.position.set(d - 20, 1.2, 0.165); S.left.add(dr);
      if (!modell('exit_sign', .06, 2.52, 20, quarter)) {
        const pl = textTexture([{ text: 'UTGANG · AUSGANG', font: 'bold 40px Arial', color: '#fff' }], { w: 512, h: 96, bg: '#1a8f3a' });
        poster(S.left, pl, 1.2, .22, d - 20, 2.7, .155);
      }
      doorTrim(S.left, d - 20, 1.2, 2.4, 0.15, 0.195, frame, 1); }
    B.doors = [{ c: [0.1, 1.2, 20], s: [0.2, 2.4, 1.2], label: 'Ausgang' }];
    B.spawn = { x: 1.6, z: 20, look: [52, 18] };
    B.props = [{ c: [0.2, 8, 20], s: [0.3, 3.8, 12], label: 'HASHWERK NORD', hint: 'Rangliste', action: 'ranking' }];
    B.props.push({ c: [0.12, 1.52, 18.79], s: [0.25, 0.72, 0.54], turn: Math.PI / 2, label: 'Sicherungskasten', hint: 'Kasten öffnen', action: 'breaker', markPower: true });
  }
  if (modelle.length) {
    // Ein statischer Satz je Raum. Die Vorlage fasst gleiche Materialien zusammen.
    const key = 'raum42b:' + def.id + ':' + modelle.map(m => m.asset).join(',');
    const gruppe = instance(key, () => sammlung, { lod: false });
    gruppe.traverse(mesh => { if (mesh.isMesh) mesh.castShadow = false; });
    Object.assign(gruppe.userData, { raum42b: true, modelle42b: modelle, dekoteile: modelle.length });
    S.root.add(gruppe); B.decor.push(gruppe);
  }
  // Decken-Material passend zum Raum
  const ceilMat = { bedroom: mat('ceilBed', { color: 0xf3f0ea, roughness: 1, side: THREE.DoubleSide }), basement: mat('ceilBase', { map: TEX.fineConcrete([7, 5], 150), roughness: 1, side: THREE.DoubleSide }), workshop: mat('ceilWork', { map: TEX.concrete([4, 3], 120), roughness: 1, side: THREE.DoubleSide }), warehouse: mat('ceilWh', { map: TEX.corrugated([10, 6], '#6f7780'), roughness: 0.8, side: THREE.DoubleSide }), datacenter: mat('ceilDc', { map: TEX.tiles([w / 1.2, d / 1.2]), roughness: 0.9, side: THREE.DoubleSide }) }[def.style];
  if (ceilMat) S.ceil.material = ceilMat;
  B.shafts = lightShafts(def, B.lights);
  if (B.shafts) S.root.add(B.shafts);
  S.root.userData.walls = S.walls;
  return Object.assign(B, { root: S.root, walls: S.walls, ceil: S.ceil, floor: S.floor });
}

let _stain = null;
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
// Auch die gekachelten Kopien im Hof bekommen das lineare Außenlicht derselben Tageszeit.
const hofHimmel = { value: new THREE.Color() };
class HofFassade extends THREE.MeshStandardMaterial {
  onBeforeRender(renderer, scene) {
    if (scene.background?.isColor) hofHimmel.value = scene.background;
  }
  onBeforeCompile(shader) {
    shader.uniforms.hofHimmel = hofHimmel;
    shader.fragmentShader = 'uniform vec3 hofHimmel;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 skylight = mix(vec3(dot(hofHimmel, vec3(.2126,.7152,.0722))), hofHimmel, .18);
      outgoingLight += diffuseColor.rgb * skylight * 3.2;
      #include <opaque_fragment>`);
  }
}
function facadeMat(col, rand = frand) {
  const key = 'facade' + col; if (facadeCache.has(key)) return facadeCache.get(key);
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const gg = c.getContext('2d'); gg.fillStyle = col; gg.fillRect(0, 0, 256, 256);
  const e = document.createElement('canvas'); e.width = 256; e.height = 256; const ge = e.getContext('2d'); ge.fillStyle = '#000'; ge.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) { const px = 22 + x * 58, py = 30 + y * 74; gg.fillStyle = '#acbfcb'; gg.fillRect(px, py, 34, 44); gg.fillStyle = '#f4efe6'; gg.fillRect(px - 3, py + 44, 40, 5); gg.fillRect(px + 15, py, 4, 44); if (rand() < 0.45) { ge.fillStyle = rand() < 0.5 ? '#ffcf7a' : '#ffb35c'; ge.fillRect(px, py, 34, 44); } }
  const t = new THREE.CanvasTexture(c), te = new THREE.CanvasTexture(e); t.colorSpace = te.colorSpace = THREE.SRGBColorSpace;
  const m = new HofFassade({ map: t, emissive: 0xffffff, emissiveMap: te, emissiveIntensity: 0, roughness: 0.9 }); m.userData.shared = t.userData.shared = te.userData.shared = true; facadeCache.set(key, m); nightMats.push(m); return m;
}
export function buildOutside(kind, def, off = null) {
  const g = new THREE.Group();
  if (kind === 'hof') { // Hinterhof des Altbaus (Wohnung und Keller): in Haus-Koordinaten gebaut, in die Szene verschoben
    const hof = buildHof(nightMats, nightGround, facadeMat);
    if (off) hof.position.set(-off[0], -off[1], -off[2]);
    g.add(hof);
    if (def.style === 'bedroom') {
      const panorama = furniture('hof_fassade');
      if (panorama.userData.asset) {
        const farben = mat('hofPanorama', { color: 0xffffff, vertexColors: true, roughness: .88 });
        farben.userData.day ??= farben.color.clone();
        farben.userData.night ??= new THREE.Color(0x171d37);
        if (!nightGround.includes(farben)) nightGround.push(farben);
        panorama.traverse(mesh => {
          if (!mesh.isMesh) return;
          const color = mesh.geometry.getAttribute('color_1');
          if (color) mesh.geometry.setAttribute('color', color);
          mesh.material = farben;
          mesh.castShadow = mesh.receiveShadow = false;
        });
        panorama.position.set(4.05, -1.11, -9.45);
        panorama.userData.raum42b = true;
        g.add(panorama);
      }
    }
    return g;
  }
  const { w, d } = def;
  const grass = mat('grass', { color: 0x5d8a44, roughness: 1 }); grass.userData.day ??= grass.color.clone(); grass.userData.night ??= new THREE.Color(0x1d2a1f); if (!nightGround.includes(grass)) nightGround.push(grass);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, kind === 'fjord' ? 300 : 600), kind === 'city' || kind === 'industrial' ? mat('asphalt', { map: TEX.concrete([60, 60], 70), roughness: 1 }) : grass);
  ground.rotation.x = -Math.PI / 2; ground.position.set(w / 2, -0.12, kind === 'fjord' ? 130 : d / 2); ground.receiveShadow = true; g.add(ground);
  if (kind === 'yard' || kind === 'industrial') {
    const panorama = furniture('gewerbe_panorama');
    if (panorama.userData.asset) {
      panorama.traverse(mesh => {
        if (!mesh.isMesh) return;
        const m = mesh.material;
        m.userData.day ??= m.color.clone();
        m.userData.night ??= new THREE.Color(0x171d37);
        if (!nightGround.includes(m)) nightGround.push(m);
        mesh.castShadow = mesh.receiveShadow = false;
      });
      if (kind === 'yard') {
        panorama.position.set(w + 6, -.118, 5.2);
        panorama.rotation.y = -Math.PI / 2;
      } else panorama.position.set(14.55, -.118, -8.6);
      panorama.userData.raum42c = true;
      g.add(panorama);
    }
  }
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
    const panorama = furniture('fjord_panorama');
    if (panorama.userData.asset) {
      // Das GLB bündelt die Landschaft in Vertex-Farben. Schatten bleiben in der Halle.
      const land = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .88 });
      const lights = mat('fjordPanoramaLights', { color: 0xffffff, emissive: 0xffc98a, emissiveIntensity: 0, roughness: .55 });
      if (!nightMats.includes(lights)) nightMats.push(lights);
      panorama.traverse(node => {
        if (!node.isMesh) return;
        // Blenders Export ohne Bilder schreibt die gemalten Farben in COLOR_1.
        const colors = node.geometry.getAttribute('color_1');
        if (colors) node.geometry.setAttribute('color', colors);
        node.material = node.userData.led ? lights : land;
        node.castShadow = node.receiveShadow = false;
      });
      panorama.position.x = w / 2;
      g.add(panorama);
      return g;
    }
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
