import * as THREE from 'three';
import { TEX, M, mat, textTexture } from '../materials.js';
import { box, cyl } from '../models.js';
import { hasAsset } from '../assets.js';
import { kappendecke, verschlag, waschkueche, geschirrtuch } from './keller_teile.js';
import { moebeldeko, tuersockel, kleinteile, leisten } from './kinder_teile.js';
import { boxGeo, dekobatch, rohrGeo, cables, windowFrame, poster, blk, stainTex, beginneRaum } from './gemeinsam.js';

export function baueKeller(def, opt = {}) {
  const { B, w, d, h, quarter, huelle, modell, decor: einzeldeko, neu: neueDeko, wohnlich, abschliessen } = beginneRaum(def);
  const decor=moebeldeko(einzeldeko), neu=moebeldeko(neueDeko);
  const kalk = (key,len,farbe) => mat(key, { map:TEX.plaster([len,h],farbe), finish:'whiteBrick', roughness:.92 });
  const sockel = mat('kellerSockel', { finish:'concrete', color:0x72746c, roughness:.87 });
  const S = huelle({
    floorMat: mat('floorBase', { floorSize: [w, d], map: TEX.fineConcrete([w, d], 157), color: 0xe7e5df, roughness: .82 }),
    wallMatA: kalk('wall_KalkStirn', w, '#c6c6b8'), wallMatB: kalk('wall_KalkFlanke', d, '#bec2b7'),
    frontMat: kalk('wall_KalkStirn', w, '#c6c6b8'), baseboard: sockel,
    holes: { front: [{ from:1.72,to:3.08,y0:.08,y1:2.22 }], back: [{ from: 1.2, to: 2.2, y0: 1.75, y1: 2.2 }, { from: 3.6, to: 4.6, y0: 1.75, y1: 2.2 }], right: [{ from: 3.4, to: 4.3, y0: 0, y1: 2.05 }] },
  });
  tuersockel(S.right,d,3.37,4.33);
  const bundle = hasAsset('pipe_bundle');
  kappendecke(S,w,d); verschlag(S); waschkueche(S,w,d,h,bundle);
  const lichtschacht = hasAsset('light_well');
  for (const x of [1.7, 4.1]) {
    if (lichtschacht) {
      wohnlich('light_well', x, 1.75, -.24, { scale: [1.25, .9, 1.9] });
      kleinteile(B.decor.at(-1), m=>m.name!=='Schachtbeton' && m.name!=='Fensterglas');
    }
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
  // Kellerregal aus verzinktem Metall: unten Kartons („Alte Spiele“), in der Mitte Deniz' alte PC-Teile (looseSpots), darüber sein Karton „PC-Kram“
  { // vier Lochpfosten, vier Böden mit Kantblech
    const post = mat('shelfPost', { color: 0x6f747a, roughness: 0.45, metalness: 0.6 }), board = mat('shelfBoardMetal', { color: 0xaab0b5, roughness: 0.42, metalness: 0.55 }), lip = mat('shelfLip', { color: 0x8e9399, roughness: 0.4, metalness: 0.6 }), hole = mat('shelfHole', { color: 0x2c2f33, roughness: 0.8 });
    const regal=new THREE.Group(); g.add(regal);
    for (const x of [2.515,3.485]) for (const z of [.03,.37])
      box(regal,.03,1.62,.03,post,x,0,z,0,.004);
    leisten(regal,[.008,.022,.002],[2.515,3.485].flatMap(x=>
      Array.from({length:15},(_,i)=>[x,.161+i*.1,.386])),hole);
    for (const y of [.05,.55,1.05,1.55]) {
      box(regal,1,.025,.4,board,3,y,.2,0,.004);
      box(regal,1,.04,.012,lip,3,y-.012,.396,0,.002);
    }
    // Wandbord über dem Regal. Der oberste Regalboden bleibt für Radio und Farbdosen im Startkeller frei.
    for (const x of [2.62,3.38]) {
      box(regal,.026,.13,.021,lip,x,1.64,.014);
      box(regal,.026,.022,.34,lip,x,1.748,.18);
    }
    box(regal,1,.025,.38,board,3,1.77,.19,0,.004);
    const carton = mat('cartonDusty', { color: 0xa88a62, roughness: 0.95 }), tape = mat('cartonTape', { color: 0xcdb98e, roughness: 0.7 });
    for (const [x, y, w2, h2, ry, z] of [[2.7, 0.075, 0.34, 0.3, 0.04, 0.19], [3.12, 0.075, 0.4, 0.26, -0.03, 0.22]]) { const b = box(regal, w2, h2, 0.3, carton, x, y, z, ry, 0.01); b.castShadow = b.receiveShadow = true; box(regal, w2 * 1.003, 0.004, 0.06, tape, x, y + h2, z, ry, 0); }
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.06), new THREE.MeshStandardMaterial({ map: textTexture([{ text: 'Alte Spiele', font: 'bold 30px Nunito, sans-serif', color: '#2a2a2a' }], { w: 256, h: 96, bg: '#efe6cf' }), roughness: 0.9 }));
    lab.position.set(3.12, 0.22, 0.372); lab.rotation.y = -0.03; regal.add(lab);
    // Deniz' Karton „PC-Kram“ (offen, Kabel schauen raus), mit Edding beschriftet
    const kb = box(regal, 0.36, 0.24, 0.3, carton, 2.76, 1.075, 0.2, 0.03, 0.01); kb.castShadow = kb.receiveShadow = true;
    for (const [y, z, rx] of [[1.262, 0.377, 1.1], [1.373, 0.066, -1.3]]) { const f = box(regal, 0.35, 0.006, 0.12, carton, 0, 0, 0, 0, 0); f.position.set(2.76, y, z); f.rotation.set(rx, 0.03, 0); } // Deckel offen: vorne heruntergeklappt, hinten hochgestellt
    const pk = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.1), new THREE.MeshStandardMaterial({ map: textTexture([{ text: 'PC-Kram', font: 'italic bold 58px "Comic Sans MS", "Segoe Print", Nunito, sans-serif', color: '#1d1d24' }, { text: '– Deniz', font: 'italic bold 30px "Comic Sans MS", Nunito, sans-serif', color: '#1d1d24' }], { w: 320, h: 128, bg: '#a88a62' }), roughness: 0.95 }));
    pk.position.set(2.765, 1.155, 0.354); pk.rotation.y = 0.03; regal.add(pk);
    const cab = mat('oldCable', { color: 0x1c1c1e, roughness: 0.6 }), cabG = mat('oldCableGrey', { color: 0x9a9da2, roughness: 0.6 });
    for (const [m, pts] of [[cab, [[2.68, 1.25, 0.2], [2.69, 1.38, 0.24], [2.74, 1.36, 0.33], [2.75, 1.22, 0.375]]], [cabG, [[2.84, 1.26, 0.18], [2.86, 1.4, 0.16], [2.95, 1.37, 0.1], [3.0, 1.3, 0.09]]]]) { const c = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 16, 0.007, 6), m); c.castShadow = true; regal.add(c); }
    kleinteile(regal,m=>!m.material.map);
  }
  B.blocked.push(blk(2.5, 0, 3.5, 0.5, 'am Regal'));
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
  const waesche = mat('kellerWaesche', { finish:'fabric', roughness:.94, side:THREE.DoubleSide });
  dekobatch(B, g, waesche, [
    geschirrtuch(.79,.31,.24,0x597c86), geschirrtuch(1.35,.34,.18,0xa26b58),
  ]);
  dekobatch(B, g, mat('kellerKlammer', { color: 0x9d7752, roughness: .74 }),
    [.66, .91, 1.20, 1.49].map(x => boxGeo(.021, .064, .027, x, 2.02, 1.69)));
  neu('movingboxes', .31, .61, { y: .85, yaw: quarter, scale: [.63, .34, .72] });
  neu('drinks_crate', .31, 1.31, { y: .85, yaw: quarter, scale: [.90, .90, .90] });
  neu('openbox', 3.25, .21, { y: 1.795, scale: [.76, .60, .75] });
  dekobatch(B, g, mat('kellerRegalkram', { color: 0x97866e, roughness: .84 }), [
    boxGeo(.29, .20, .29, 2.76, 1.795, .19),
  ]);
  const feucht = mat('kellerFeuchte', { map: stainTex(), color: 0x85816d, transparent: true, depthWrite: false, roughness: .90 });
  const feuchtwand = (w, h, x, y) => new THREE.PlaneGeometry(w, h).translate(x, y, .079);
  dekobatch(B, S.front, feucht, [feuchtwand(2.8, .91, 5.57, .48), feuchtwand(1.10, 1.42, 5.86, .73)]);
  dekobatch(B, S.back, feucht, [feuchtwand(1.95, .76, 1.66, 1.34), feuchtwand(1.35, .63, 4.08, 1.42)]);
  B.bulbs = [];
  const bulbMat = mat('basementBulb', { color: 0x5d564d, roughness: .48, emissive: 0xfff0de, emissiveIntensity: .82 });
  // Eine Porzellanfassung am Stoffpendel. Die erste Lichtposition treibt auch das Flackern vor dem Ausbau.
  const bx=3.10, bz=2.48, by=h-.37;
  const bulb=new THREE.Mesh(new THREE.SphereGeometry(.06,16,12),bulbMat);
  bulb.position.set(bx,by,bz); bulb.userData.bulb=0; g.add(bulb); B.bulbs.push(bulb);
  const fassung=new THREE.Group(); g.add(fassung);
  cyl(fassung,.075,.061,.038,M.offwhite(),bx,h-.027,bz,20);
  cyl(fassung,.006,.006,.20,M.cable(),bx,h-.145,bz,8);
  cyl(fassung,.032,.027,.077,M.offwhite(),bx,h-.276,bz,16);
  cyl(fassung,.027,.030,.026,M.aluDark(),bx,h-.322,bz,16);
  kleinteile(fassung,()=>true);
  B.lights.push({ pos:[bx,by-.075,bz], shadow:true, angle:1.30, color:0xffc98a, intensity:4.15, dist:8 });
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
  kleinteile(S.left, m=>m.material.name.startsWith('wallCan') || m.material.name==='photoFrame');
  // Dartscheibe, altes Fahrrad, Weihnachtskisten
  const dart = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24), mat('dart', { map: textTexture([{ text: '◎', font: 'bold 220px Arial', color: '#c22' }], { w: 256, h: 256, bg: '#1a1a1a' }), roughness: 0.8 })); dart.position.set(6.35, 1.73, 0.085); S.back.add(dart); // freie Wand rechts vom Sicherungskasten, Mitte auf Wettkampfhöhe
  decor('bicycle', 6.62, 1.55, { yaw: -quarter, scale: [.88, .95, .95] });
  B.blocked.push(blk(6.2, 0.75, 7.0, 2.35, 'am Fahrrad'));
  // Aufbewahrungsboxen mit Deckel und beschriftetem Etikett
  const stapel=new THREE.Group(); g.add(stapel);
  const labels = ['Weihnachten', 'Fotos', 'Kabel'];
  for (let i = 0; i < 3; i++) {
    const x = 4.6 + (i % 2) * 0.1, y = i * 0.36;
    box(stapel, 0.55, 0.32, 0.4, mat('storeBox' + i, { color: [0x8c4a3e, 0x55705a, 0xa08850][i], roughness: 0.6 }), x, y, 4.75, 0, 0.02);
    box(stapel, 0.58, 0.04, 0.43, mat('storeLid' + i, { color: [0x6e382f, 0x405745, 0x806b3e][i], roughness: 0.55 }), x, y + 0.32, 4.75, 0, 0.012);
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.08), new THREE.MeshStandardMaterial({ map: textTexture([{ text: labels[i], font: 'bold 34px Nunito, sans-serif', color: '#2a2a2a' }], { w: 320, h: 96, bg: '#efe6cf' }), roughness: 0.9 }));
    lab.position.set(x, y + 0.17, 4.75 - 0.202); lab.rotation.y = Math.PI; stapel.add(lab);
  }
  kleinteile(stapel, m=>!m.material.map);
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
  B.props = [{ c: [6.88, 1.52, 2.98], s: [0.25, 0.72, 0.54], turn: -Math.PI / 2, label: 'Sicherungskasten', hint: 'Kasten öffnen', action: 'breaker' }];
  B.unpack = [{ c: [3.0, 0.95, 0.27], s: [1.0, 1.7, 0.56], label: 'Kellerregal' }]; // Paket tragen: am Regal auspacken (Rigs im Keller zählen auch)
  return abschliessen();
}
