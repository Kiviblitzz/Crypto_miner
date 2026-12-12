import * as THREE from 'three';
import { TEX, M, mat, textTexture, screenSurface } from '../materials.js';
import { box, cyl, instance } from '../models.js';
import { furniture } from '../furniture.js';
import { hasAsset } from '../assets.js';
import { werkstattausbau, papasWohnplatz, beschlaegeBuendeln, gewerbezarge } from './werkstatt_teile.js';
import {
  wallMat, merged, boxGeo, dekobatch, raumschild, techniknische, cables,
  gewerbefenster, trays, exitSign, poster, blk, beginneRaum,
} from './gemeinsam.js';

function brickWall(width, height) {
  return wallMat('brick' + width + 'x' + height, TEX.brick([width, height / .6]));
}

export function baueWerkstatt(def, opt = {}) {
  const { B, w, d, h, quarter, huelle, modell, nische42b, decor, neu, wohnlich, abschliessen } = beginneRaum(def);
  const ausblick = hasAsset('gewerbe_panorama');
  const fenster = { from: 6.24, to: 7.8, y0: 1.08, y1: 2.48 };
  const S = huelle({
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
  gewerbezarge(S.back, 8.5, 1.0, 2.1, .075, .025, mat('shopDoorFrame', { color: 0x46523a, roughness: .55 }), -1);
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
  werkstattausbau(B, S, def, fenster, ausblick, hasAsset('barrel_set'));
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
    const lampe = put('desklamp', 0.55, -0.12, 0, dk);
    lampe.position.y = .74;
    papasWohnplatz(B, S);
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
    // Knapp unter dem geöffneten Schirm, in Weltkoordinaten.
    const lichtpunkt = lampe.localToWorld(new THREE.Vector3(.18, .31, 0));
    B.lights.push({ pos: lichtpunkt.toArray(), color: 0xffc98a, intensity: .5, dist: 1.8 });
    B.bedSpawn = { x: 1.25, z: 5.9, look: [5, 4] }; // Aufwachen am Feldbett
  }
  beschlaegeBuendeln(B.decor);
  return abschliessen();
}
