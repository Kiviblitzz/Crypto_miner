import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TEX, M, mat, textTexture } from '../materials.js';
import { hasAsset } from '../assets.js';
import { druckrohr, hallenlicht, kavernenbau, schleusentor } from './fjord_teile.js';
import {
  wallMat, boxGeo, dekobatch, merged, rohrGeo, raumschild, techniknische, doorTrim, fjordPane, trays,
  poster, blk, beginneRaum,
} from './gemeinsam.js';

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

export function baueFjord(def, opt = {}) {
  const { B, w, d, h, quarter, huelle, modell, nische42b, kameras, decor, neu, abschliessen } = beginneRaum(def);
  const S = huelle({
    floorMat: mat('floorFjord', { floorSize: [w, d], map: TEX.epoxy([w / 3, d / 3]), roughness: .82, vertexColors: true }),
    floorGeo: fjordBoden(w, d),
    wallMatA: fjordPane,
    wallMatB: wallMat('fjB', TEX.concrete([d/2, h/2], 178)), baseboard: mat('kick', { color: 0x3d4148 }), thick: 0.3,
    holes: { left: [{ from: d - 16, to: d - 7, y0: 0, y1: 4.15 },
      ...(hasAsset('pdu_cabinet') ? [{ from: d - 17.95, to: d - 16.75, y0: 0, y1: 2.45 }] : [])],
      right: [{ from: 13, to: 23, y0: 0, y1: 4.25 },
        ...(hasAsset('pallet_rack') ? [{ from: 24.5, to: 27.7, y0: 0, y1: 4.7 }] : [])] },
  });
  const g = S.root;
  const frame = mat('fjFrame', { color: 0x2b2f36, roughness: 0.5, metalness: 0.7 });
  S.ceil.material = mat('ceilFj', { map: TEX.corrugated([w / 2, d / 2], '#99a5a9'), roughness: .66, side: THREE.DoubleSide });
  kavernenbau(S,w,d,h,frame);
  for (let x=0;x<=w;x+=8) B.blocked.push(blk(x-.5,0,x+.5,.5),blk(x-.5,d-.5,x+.5,d));
  const logo = textTexture([{ text: 'HASHWERK NORD', font: 'bold 110px Arial', color: '#7fe3ff' }, { text: '100 % Wasserkraft', font: 'bold 50px Arial', color: '#fff' }], { w: 1024, h: 320, bg: '#101418' });
  poster(S.left, logo, 12, 3.8, 20, 8, 0.16);
  hallenlicht(B,S,w,d,h,decor);
  trays(g, [{ z: -3.1, x0: 6, x1: 22, y: h - .7 }], h, { alongZ: true });
  // Techniknische an der Längswand, hinter der Raumgrenze.
  const bayWall = mat('fjordBay', { color: 0x53616b, roughness: .8 });
  merged(g,[boxGeo(3,.18,9,-1.5,-.18,11.5),boxGeo(.16,4.15,9,-3.08,0,11.5),
    boxGeo(3,.12,9,-1.5,4.15,11.5),...[6.94,16.06].map(z=>boxGeo(3,4.15,.12,-1.5,0,z))],bayWall,false);
  merged(g,[boxGeo(.10,.13,9,-.13,0,11.5),...[7.05,10,13,15.95].map(z=>boxGeo(.06,1.04,.06,-.13,.13,z)),
    ...[.60,1.13].map(y=>boxGeo(.05,.05,9,-.13,y,11.5))],frame,false);
  schleusentor(S);
  druckrohr(S);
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
  return abschliessen();
}
