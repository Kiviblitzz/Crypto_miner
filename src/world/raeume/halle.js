import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TEX, M, mat, textTexture } from '../materials.js';
import { box } from '../models.js';
import { furniture } from '../furniture.js';
import { hasAsset } from '../assets.js';
import { containerfront, hallenausbau, deckenmodelle, palettenpaar } from './halle_teile.js';
import { beschlaegeBuendeln, gewerbezarge } from './werkstatt_teile.js';
import {
  wallMat, merged, boxGeo, colored, dekobatch, lackGeo, rohrGeo, raumschild, techniknische,
  gewerbefenster, trays, exitSign, poster, blk, beginneRaum,
} from './gemeinsam.js';

function hallenpalette() {
  const palette = furniture('pallet_boxes');
  const ladung = palette.getObjectByName('load');
  if (ladung) ladung.traverse(o => {
    if (o.isMesh && ['holz','holz_hell'].includes(o.material.name)) {
      o.material = mat('whKartonband', { color: 0xc8a878, roughness: .89 });
    }
  });
  return palette;
}

export function baueHalle(def, opt = {}) {
  const { B, w, d, h, quarter, huelle, modell, nische42b, kameras, decor, neu, wohnlich, abschliessen } = beginneRaum(def);
  const ausblick = hasAsset('gewerbe_panorama');
  const fenster = [{ from: 10.6, to: 13.45, y0: 3.02, y1: 4.28 }, { from: 18.7, to: 21.55, y0: 3.02, y1: 4.28 }];
  const S = huelle({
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
  const col = mat('steelBeam', { finish: 'painted', color: 0x405e75, roughness: .56 });
  const stuetzen = [], fuesse = [];
  for (const x of [6,12,18]) for (const z of [5.5,10.5]) {
    for (const dz of [-.095,.095]) stuetzen.push(boxGeo(.22,h-.389,.030,x,.215,z+dz));
    stuetzen.push(boxGeo(.032,h-.389,.16,x,.215,z), boxGeo(.36,.028,.33,x,h-.202,z));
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
  neu('pallet_boxes', 18.24, d + .96, { schluessel: 'hallenpalette', vorlage: hallenpalette, yaw: Math.PI, solid: true });
  dekobatch(B, g, M.tube(), [9.5, 14.4, 17.7].map(x => boxGeo(1.52, .035, .12, x, 4.57, d + 1.23)));
  dekobatch(B, g, M.steel(), [5.60, 6.11].flatMap(y => [
    rohrGeo(.105, w - .6, w / 2, y, d - .28, true),
    ...[1, 4, 8, 12, 16, 20, 23].map(x => rohrGeo(.14, .105, x, y, d - .28, true)),
  ]));
  // Büro-Container
  const siding = mat('officeCont', { map: TEX.corrugated([2.5, 1], '#7a868a'), roughness: .55 });
  const trim = mat('officeContTrim', { color: 0x38434a, roughness: .45, metalness: .3 });
  containerfront(B, S, d, siding, trim);
  { const dg = new THREE.Group(); dg.position.set(5.0, 0, d - 1.4); dg.rotation.y = Math.PI / 2; g.add(dg); // Tür zur Halle (lokal: Raumseite +z = Halle)
    box(dg, 0.9, 2.0, 0.03, mat('contDoor', { color: 0x9aa3ad, roughness: 0.5, metalness: 0.3 }), 0, 0, 0.015, 0, 0.005);
    gewerbezarge(dg, 0, .9, 2, 0, .03, mat('contFrame', { color: 0x5c636b, roughness: .5, metalness: .5 }), 1); }
  const logo = textTexture([{ text: 'HASHWERK', font: 'bold 110px Arial', color: '#ffb000' }, { text: 'MINING GmbH', font: 'bold 44px Arial', color: '#fff' }], { w: 1024, h: 320, bg: '#16181d' });
  poster(S.left, logo, 4, 1.27, d - 10.4, 2.7, 0.15);
  B.blocked.push(blk(0, d - 3, 5, d));
  // Lagergut im vorhandenen Randstreifen.
  const randpaletten = [14.55, 15.51].map(z => decor('pallet_boxes', w - .66, z,
    { schluessel: 'hallenpalette', vorlage: hallenpalette, scale: [.93, 1, 1], solid: true }));
  palettenpaar(B, ...randpaletten);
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
  const raster = [];
  const fugen = [6,12,18].map(x => lackGeo(.013,d,x,d/2,.001));
  for (const z of [4,8,12]) fugen.push(lackGeo(w,.013,w/2,z,.0012));
  merged(g, fugen, mat('halleBodenfuge', { finish:'rubber', color:0x57595a, roughness:.84 }), false).receiveShadow = true;
  for (const z of [5.5, 10.5]) for (let x = 1; x < w - 2; x += 2) {
    for (const s of [-1, 1]) {
      raster.push(lackGeo(.23, .048, x + s * .72, z - .86), lackGeo(.045, .18, x + s * .82, z - .78));
      raster.push(lackGeo(.23, .048, x + s * .72, z + .86), lackGeo(.045, .18, x + s * .82, z + .78));
    }
  }
  const fahrweg = [3, 8, 13].map(z => lackGeo(w - 2, .12, w / 2, z, .004));
  for (const x of [7, 9, 15, 17]) for (let z = .8; z < 3; z += .58) fahrweg.push(lackGeo(.07, .35, x, z));
  dekobatch(B, g, mat('whStellraster', { color: 0xc3cdd0, roughness: .65 }), raster);
  dekobatch(B, g, ln, fahrweg);
  const strahler = [], rohre = [];
  for (let x = 4; x < w; x += 8) for (let z = 4; z < d; z += 8) {
    strahler.push([x, h, z]);
    B.lights.push({ pos: [x, h - .84, z], shadow: true, color: 0xdcebff, intensity: 18, dist: 16 });
  }
  if (!deckenmodelle(B, S, 'lamp_highbay', strahler))
    for (const [x,y,z] of strahler) decor('lamp_highbay', x, z, { y, scale: [1,.55,1], overhead:true });
  decor('cable_tray', 18, 2.5, { y: h, yaw: quarter, scale: [.46, 1, 1], overhead: true });
  const trassenblech = mat('whTrasse', { color: 0x7f8993, roughness: .7 });
  trays(g, [{ z: -18, x0: 2.93, x1: d - .6, y: h - .7 }], h,
    { alongZ: true, walls: [null, d], columns: { '-18': [5.5, 10.5] }, material: trassenblech });
  for (let z = 2; z < d; z += 2) rohre.push([22,h,z,quarter]);
  if (!deckenmodelle(B, S, 'duct_segment', rohre))
    for (const [x,y,z,yaw] of rohre) decor('duct_segment', x, z, { y, yaw, overhead:true });
  hallenausbau(B, S, def, hasAsset('pdu_cabinet'), hasAsset('forklift'), ausblick ? fenster : []);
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
  beschlaegeBuendeln(B.decor);
  return abschliessen();
}
