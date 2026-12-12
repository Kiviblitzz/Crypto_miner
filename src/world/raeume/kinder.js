import * as THREE from 'three';
import { TEX, M, mat, fairyGlow, fairyGlowSize, screenSurface } from '../materials.js';
import { box, cyl, instance } from '../models.js';
import { fensterplatz, schreibtischwand, kleinteile, wohnmoebel, moebeldeko, tuersockel } from './kinder_teile.js';
import { seeded } from '../gfx/pbr.js';
import {
  merged, boxGeo, dekobatch, lackGeo, cables, colored, poster, blk, stainTex,
  beginneRaum,
} from './gemeinsam.js';

export function baueKinder(def, opt = {}) {
  const { B, w, d, h, quarter, huelle, decor: einzeldeko, neu: neueDeko, wohnlich, abschliessen } = beginneRaum(def);
  const decor = moebeldeko(einzeldeko), neu = moebeldeko(neueDeko);
  // Kleine Einzimmerwohnung im Altbau-Hinterhaus (Hochparterre): vergilbte Raufaser, Wasserfleck, Matratze auf dem Boden.
  // Fenster hinten (Hof), Wohnungstür rechts zum Treppenhaus (Türblatt und Flur: house.js)
  const S = huelle({
    floorMat: mat('floorLam', { floorSize: [w, d], map: TEX.laminate([2, 1.5]), color: 0xf2e5d0, roughness: 0.65 }),
    wallMatA: mat('wall_aptA', { vertexColors: true, map: TEX.plaster([2, 1.5], '#e6dfd0'), roughness: 0.96 }), wallMatB: mat('wall_aptB', { vertexColors: true, map: TEX.plaster([2, 1.5], '#e6dfd0'), color: 0xfaf5eb, roughness: 0.96 }),
    holes: { back: [{ from: 1.0, to: 2.0, y0: 0.9, y1: 2.15 }], right: [{ from: 2.6, to: 3.45, y0: 0, y1: 2.05 }] },
    baseboard: mat('baseOld', { color: 0xd2c8b2, roughness: 0.6 }),
  });
  // Die gestrichene Wand fasst Schlafplatz und Kleiderstange zusammen.
  S.left.children[0].material = mat('wall_aptSchlafplatz', { finish: 'wallpaper',
    map: TEX.plaster([3,2], '#93a5a0'), roughness: .91 });
  tuersockel(S.right, d, 2.55, 3.50, h);
  fensterplatz(S, w, d, h);
  schreibtischwand(S);
  // Türrahmen auf der Zimmerseite (Türblatt hängt im Treppenhaus-Modul und geht auf, wenn man davorsteht)
  merged(S.right, [...[2.575,3.475].map(x=>boxGeo(.06,2.042,.075,x,0,.082)),
    boxGeo(.96,.07,.075,3.025,2.042,.082)], mat('doorFrame', {finish:'painted', color:0xf6f1e6, roughness:.45}),false);
  // Konzertposter, schief mit Klebestreifen
  { const c = document.createElement('canvas'); c.width = 360; c.height = 512; const g2 = c.getContext('2d');
    const gr = g2.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#3b2a4a'); gr.addColorStop(1, '#1f1a2e'); g2.fillStyle = gr; g2.fillRect(0, 0, 360, 512);
    g2.fillStyle = '#e9a65a'; g2.beginPath(); g2.arc(180, 250, 110, 0, Math.PI * 2); g2.fill(); g2.fillStyle = '#3b2a4a'; for (let k = 0; k < 7; k++) g2.fillRect(70, 200 + k * 16, 220, 6);
    g2.fillStyle = '#2a2236'; g2.beginPath(); g2.moveTo(40, 360); g2.lineTo(110, 300); g2.lineTo(170, 345); g2.lineTo(240, 285); g2.lineTo(320, 360); g2.lineTo(320, 380); g2.lineTo(40, 380); g2.fill();
    g2.fillStyle = '#f3d9a0'; g2.font = '700 64px Fredoka, Arial'; g2.textAlign = 'center'; g2.fillText('SUBNET', 180, 100); g2.font = '500 22px Fredoka, Arial'; g2.fillStyle = '#e9a65a'; g2.fillText('LIVE · TOUR 2010', 180, 440); g2.fillStyle = 'rgba(243,217,160,.5)'; g2.font = '500 16px Arial'; g2.fillText('Lindental · Stadthalle', 180, 470);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const ps = poster(S.left, t, 0.5, 0.71, 1.5, 1.6, 0.085); ps.rotation.z = 0.035;
    const tape = mat('wohnKrepp', { color: 0xdac99e, finish: 'paper', roughness: .84 });
    for (const [tx, ty, tr] of [[1.27, 1.95, 0.7], [1.73, 1.93, -0.6], [1.29, 1.25, -0.7]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.025), tape); p.position.set(tx, ty, 0.087); p.rotation.z = tr; S.left.add(p); } }
  // Pinnwand mit Zetteln und Polaroid (frisch eingezogen, noch ohne Plan: Bitcoin kommt erst mit Deniz)
  { const c = document.createElement('canvas'); c.width = 600; c.height = 400; const g2 = c.getContext('2d');
    g2.fillStyle = '#b98a5a'; g2.fillRect(0, 0, 600, 400); const zufall = seeded('Pinnwand'); for (let k = 0; k < 2600; k++) { g2.fillStyle = zufall() < 0.5 ? 'rgba(90,55,25,.25)' : 'rgba(230,190,140,.22)'; g2.fillRect(zufall() * 600, zufall() * 400, 2, 2); }
    g2.strokeStyle = '#8a6440'; g2.lineWidth = 16; g2.strokeRect(8, 8, 584, 384);
    const note = (x, y, w, h, rot, col, txt, sz = 26) => { g2.save(); g2.translate(x, y); g2.rotate(rot); g2.fillStyle = 'rgba(0,0,0,.18)'; g2.fillRect(4, 5, w, h); g2.fillStyle = col; g2.fillRect(0, 0, w, h); g2.fillStyle = '#3a3226'; g2.font = `600 ${sz}px Fredoka, Arial`; txt.split('|').forEach((l, i) => g2.fillText(l, 12, 38 + i * (sz + 6))); g2.fillStyle = '#d94b4b'; g2.beginPath(); g2.arc(w / 2, 8, 7, 0, 7); g2.fill(); g2.restore(); };
    note(40, 40, 150, 120, -0.06, '#fff2a8', 'Miete|am 1.!', 30); note(220, 30, 140, 110, 0.05, '#bfe3c4', 'Heizung|tropft!'); note(400, 60, 150, 120, -0.03, '#f7c6c0', 'Deniz|anrufen!'); note(70, 220, 140, 110, 0.07, '#c9dcf5', 'Pfand|wegbringen');
    g2.save(); g2.translate(270, 190); g2.rotate(-0.05); g2.fillStyle = 'rgba(0,0,0,.2)'; g2.fillRect(5, 6, 150, 170); g2.fillStyle = '#f7f4ee'; g2.fillRect(0, 0, 150, 170); const sky = g2.createLinearGradient(0, 12, 0, 120); sky.addColorStop(0, '#7fb2e5'); sky.addColorStop(1, '#f6d8a8'); g2.fillStyle = sky; g2.fillRect(12, 12, 126, 110); g2.fillStyle = '#3d6f8f'; g2.fillRect(12, 92, 126, 30); g2.fillStyle = '#2a2a2a'; for (const px of [50, 72, 96]) { g2.beginPath(); g2.arc(px, 82, 7, 0, 7); g2.fill(); g2.fillRect(px - 5, 86, 10, 22); } g2.fillStyle = '#d94b4b'; g2.beginPath(); g2.arc(75, 6, 7, 0, 7); g2.fill(); g2.restore();
    note(450, 230, 120, 110, 0.04, '#fff2a8', 'Wäsche|zu Mama', 24);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; poster(S.back, t, .9, .6, 2.75, 1.85, .105);
    merged(S.back, [boxGeo(.925,.625,.027,2.75,1.538,.089)], mat('wohnKorkrahmen',
      { color: 0x896448, finish: 'timber', roughness: .71 }), false); }
  // Wasserfleck an Decke und Wand (vorne links), abblätternde Tapete darüber
  { const stain = mat('wohnWasserrand', { map: stainTex(), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 });
    const c1 = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.0), stain); c1.rotation.x = Math.PI / 2; c1.position.set(0.62, h - 0.004, 3.0); c1.raycast = () => {}; S.root.add(c1);
    const w1 = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.75), stain); w1.position.set(0.55, h - 0.3, 0.078); w1.raycast = () => {}; S.left.add(w1);
    const back = mat('wpBack', { color: 0xf1ede2, roughness: 0.95, side: THREE.DoubleSide }), bare = mat('wpBare', { color: 0xb9b2a2, roughness: 1 });
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.62), bare); patch.position.set(3.55, h - 0.36, 0.0765); S.front.add(patch);
    const pg = new THREE.PlaneGeometry(0.3, 0.6, 1, 10), pp = pg.attributes.position;
    for (let i = 0; i < pp.count; i++) { const t = (0.3 - pp.getY(i)) / 0.6, a = Math.max(0, t - 0.25) / 0.75; pp.setZ(i, Math.sin(a * 2.4) * 0.11 * a); pp.setY(i, pp.getY(i) + (1 - Math.cos(a * 2.4)) * 0.08 * a); pp.setX(i, pp.getX(i) * (1 - 0.15 * a) + 0.02 * a); }
    pg.computeVertexNormals(); const peel = new THREE.Mesh(pg, back); peel.position.set(3.53, h - 0.31, 0.079); peel.castShadow = true; S.front.add(peel); }
  // Möbel (modelliert, gebacken)
  const g = S.root;
  const put = (type, x, z, ry = 0) => { const f = instance('altbau:' + type, () => wohnmoebel(type), { lod: false }); f.position.set(x, 0, z); f.rotation.y = ry; g.add(f); return f; };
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
  const optional = (o, r, block = true) => { B.optional.push({ o, r }); if (block) B.blocked.push(r); return o; };
  optional(put('openbox', 3.76, 0.64, -0.2), blk(3.52, 0.46, 4.0, 0.84, 'an den Kartons'));
  const kitchen = blk(1.85, 2.94, 2.95, 3.5, 'an der Küchenzeile');
  optional(put('kitchenette', 2.4, 3.22, Math.PI), kitchen);
  optional(decor('coffee_machine', 2.35, 3.31, { y: .9, yaw: Math.PI, scale: [.87, .87, .87] }), kitchen, false);
  const crates = { ...blk(1.0, 3.05, 1.44, 3.5), walk: true };
  optional(decor('drinks_crate', 1.22, 3.4, { scale: [.9, .9, .6], solid: true }), crates);
  optional(decor('pizza_boxes', 1.22, 3.36, { y: .272, yaw: .16, scale: [.69, .69, .55] }), crates, false);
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
  // Fliesenspiegel mit abgesetzter Bordüre hinter der Pantry.
  const kueche = B.optional.find(e => e.r === kitchen).o;
  const fliesen = mat('wohnFliesenspiegel', { map: TEX.tiles([8,3]), color: 0xdbd8bd, roughness: .36 });
  const spiegel = new THREE.Mesh(new THREE.PlaneGeometry(1.11,.42), fliesen);
  spiegel.position.set(0,1.12,-.264); kueche.add(spiegel);
  merged(kueche,[boxGeo(1.11,.023,.009,0,1.29,-.256)],mat('wohnBorduere',
    { finish:'ceramic', color:0x658383, roughness:.38 }),false);
  const kleinkram=mat('wohnKleinkram', { color:0xffffff, finish:'plastic', roughness:.62 });
  dekobatch(B,S.right,kleinkram,[
    colored(boxGeo(.084,.087,.016,2.46,1.005,.083),0xdfd7c6),
    colored(boxGeo(.086,.088,.016,1.32,.256,.083),0xdfd7c6),
    colored(boxGeo(.042,.054,.009,2.46,1.021,.095),0xf3eddf),
    ...[-.012,.012].map(dx=>colored(boxGeo(.005,.008,.004,1.32+dx,.293,.094),0x383531)),
  ]);
  dekobatch(B,g,mat('wohnSchreibzeug',{ finish:'paper',roughness:.82 }),[
    ...[.740,.761].map(y=>colored(boxGeo(.148,.003,.102,3.27,y,.112),0x675a73)),
    colored(boxGeo(.139,.016,.096,3.27,.744,.112),0xebe6d7),
    colored(boxGeo(.071,.003,.065,2.96,.741,.11),0xeee7b1),
    colored(boxGeo(.125,.007,.007,2.97,.745,.135),0xb19a63),
  ]);
  dekobatch(B, g, mat('aptLaufteppich', { map: TEX.carpet([1.3,3.8],22), color: 0xcdab98, roughness: .95 }), [
    lackGeo(.48, 1.32, 1.26, 2.13, .004),
  ]);
  dekobatch(B, g, mat('aptTeppichKante', { color: 0xb69b87, roughness: .9 }), [
    ...[1.04, 1.48].map(x => lackGeo(.025, 1.25, x, 2.13, .005)),
    ...[1.51,1.56,1.59,2.67,2.70,2.75].map(z => lackGeo(.445, .014, 1.26, z, .005)),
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
  { const rad = put('radiator', 1.5, 0.1); rad.position.y = 0.12; rad.traverse((m) => { if (m.isMesh) m.userData.focusHide = true; }); optional(rad, blk(1.0, 0, 2.05, 0.2, 'am Heizkörper')); }
  // Doppelsteckdose an der Wand unter dem Tisch, Steckdosenleiste flach davor an der Fußleiste (Buchsen: Monitor, Lampe, PC, Lichterkette; Schalter rechts)
  { const steckleiste = new THREE.Group(); g.add(steckleiste);
    const SX = 2.32, SY = 0.22, LZ = 0.055;
    box(steckleiste, 0.15, 0.08, 0.012, M.white(), SX, SY - 0.04, 0.006, 0, 0.004);
    for (const dx of [-0.037, 0.037]) cyl(steckleiste, 0.024, 0.024, 0.006, M.offwhite(), SX + dx, SY, 0.013, 20, 'z');
    box(steckleiste, 0.034, 0.036, 0.024, M.black(), SX - 0.037, SY - 0.018, 0.026, 0, 0.004); // Stecker der Leiste
    box(steckleiste, 0.28, 0.04, 0.06, M.white(), 2.62, 0, LZ, 0, 0.008);
    const sock = [2.525, 2.58, 2.635, 2.69];
    merged(steckleiste, sock.map((x) => boxGeo(0.03, 0.002, 0.03, x, 0.04, LZ)), mat('stripHole', { color: 0x3a3c40, roughness: 0.7 }), false);
    merged(steckleiste, [0, 1, 3].map((i) => boxGeo(0.026, 0.026, 0.03, sock[i], 0.041, LZ)), M.black(), false); // Stecker; der vom PC kommt mit seinem Kabel (World.syncPcCable)
    box(steckleiste, 0.022, 0.012, 0.03, mat('stripSwitch', { color: 0xc8352a, roughness: 0.4 }), 2.738, 0.04, LZ, 0, 0.003); box(steckleiste, 0.006, 0.004, 0.006, M.ledRed(), 2.738, 0.052, 0.045, 0, 0);
    const tail = (x, s = -1) => [[x + s * 0.03, 0.006, 0.12], [x + s * 0.004, 0.03, 0.1], [x, 0.056, 0.082], [x, 0.054, 0.066]]; // vom Boden vorne in den Stecker
    cables(steckleiste, [
      [[[2.48, 0.018, LZ], [2.455, 0.01, 0.046], [2.4, 0.006, 0.034], [2.32, 0.006, 0.026], [2.292, 0.04, 0.026], [2.284, 0.12, 0.026], [2.283, 0.205, 0.026]], 0.0035], // Leiste → Wandsteckdose
      [[[2.11, 0.745, 0.052], [2.05, 0.744, 0.032], [2.008, 0.741, 0.03], [1.994, 0.725, 0.03], [1.99, 0.66, 0.03], [1.99, 0.2, 0.03], [1.995, 0.03, 0.045], [2.04, 0.006, 0.09], [2.25, 0.006, 0.11], [2.45, 0.006, 0.12], ...tail(sock[1])], 0.0025], // Schreibtischlampe: über die Tischkante, am Tischbein runter
      [[[2.42, 0.69, 0.05], [2.42, 0.62, 0.052], [2.425, 0.3, 0.06], [2.44, 0.14, 0.075], [2.48, 0.1, 0.085], [2.512, 0.07, 0.084], [2.525, 0.058, 0.074], [2.525, 0.054, 0.066]], 0.003], // Monitor: durch den Kabeldurchlass im Tisch
      [[[3.65, 2.42, 0.09], [3.658, 2.4, 0.06], [3.664, 2.34, 0.02], [3.665, 2.2, 0.013], [3.665, 0.4, 0.013], [3.664, 0.14, 0.012], [3.645, 0.108, 0.011], [3.6, 0.104, 0.011], [2.92, 0.104, 0.011], [2.86, 0.09, 0.03], [2.81, 0.03, 0.085], [2.76, 0.006, 0.115], ...tail(sock[3], 1)], 0.002], // Lichterkette: hinter den Kartons runter, auf der Fußleiste zur Leiste
    ]);
    kleinteile(steckleiste, () => true);
    B.strip = { plug: [sock[2], 0.041, LZ], via: [2.5, 0.006, 0.2] }; // PC-Kabel: Stecker in Buchse 3, Anfahrt über den Boden vor der Leiste
  }
  B.lights.push({ pos: [2, h-.28, 1.8], color: 0xffc98a, intensity: 2.65, dist: 8 });
  B.lights.push({ pos: [2.29, 1.08, .15], shadow: true, aim: [2.52, .75, .41], color: 0xffcb93, intensity: 1.25, dist: 2 });
  B.lights.push({ pos: [.88, 2.8, -1.4], aim: [2.3,.10,2.1], angle: .52, shadow: true, color: 0xfff1dc, intensity: 21, dist: 8, kind: 'window' });
  B.outside = 'hof';
  B.doors = [{ c: [3.98, 1.0, 3.025], s: [0.14, 2.0, 0.8], label: 'Wohnungstür', auto: 'apt' }];
  B.spawn = { x: 3.2, z: 2.7, look: [1.6, 0.9] };
  B.wake = { lie: [0.5, 0.36, 3.08], lieYaw: -0.5, stand: [1.4, 2.5], look: [1.9, 0.55] }; // Aufwachen auf der Matratze (World.wakeUp)
  B.props = [{ c: [2.6, 1.08, 0.13], s: [0.55, 0.4, 0.12], label: 'PC-Monitor', hint: 'Börse', action: 'market' }, { c: [0.5, 0.25, 2.5], s: [0.95, 0.4, 2.0], label: 'Matratze', hint: 'Schlafen', action: 'sleep' }];
  B.props.push({ c: [3.89, 1.52, 2.18], s: [0.21, 0.56, 0.4], turn: -Math.PI / 2, scale: .75, label: 'Sicherungskasten', hint: 'Kasten öffnen', action: 'breaker' });
  B.unpack = [{ c: [2.75, 1.0, 0.27], s: [1.5, 0.6, 0.56], label: 'Schreibtisch' }]; // Paket tragen: am Schreibtisch auspacken (World.unpackCarry; der PC selbst zählt auch)
  B.letterSpots = { deniz: [2.6, 0.776, 0.34, 0.06], papa: [3.3, 0.742, 0.4, -0.3] }; // Start ohne Handy: Deniz' Zettel auf der Tastatur, Papas Umschlag neben dem Mauspad (letters.js)
  return abschliessen();
}
