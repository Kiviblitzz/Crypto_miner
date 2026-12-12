// 3D-Welt in Ego-Perspektive: Renderer, Spieler, Standorte, Interaktion per Fadenkreuz, Bauen, Tag/Nacht, Karte
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Player } from './player.js';
import { codeOf, is as keyIs } from '../keys.js';
import { get as getPrefs, set as setPrefs } from '../prefs.js';
import { platform } from '../platform.js';
import { autoQuality, DisplayClock, FrameWatch, FrameHistory, JOB } from './gfx/quality.js';
import { FloorReflection } from './gfx/reflection.js';
import { DeviceLights } from './gfx/device-light.js';
import { floorView } from './gfx/surfaces.js';
import { lightShafts, roofWindows, roomFog } from './gfx/lightshafts.js';
import { ViewModel } from './viewmodel.js';
import { Weltbetrieb } from './betrieb3d.js';
import { hasAsset, assetScene, assetClips } from './assets.js';
import { makePerson, syncPeople, updatePeople, disposePeople, begruessePerson } from './figuren.js';
import { RoomProbes } from './gfx/envprobe.js';
import { setupSun, shadowQuality, updateShadows, nextShadow, deviceShadows, createLamps, assignLamps } from './gfx/shadows.js';
import { GradeShader, LOOK, setGradeLook, skyFragment, protectScreen, DirectGrade, sceneAntialias } from './gfx/post.js';
import { setTextureQuality } from './gfx/pbr.js';
import { farQuality } from './gfx/lod.js';
import { FarmInstanzen, batchDevice, farmOverview } from './instanzen.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutlinePass } from 'three/examples/jsm/postprocessing/OutlinePass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

import { buildRoom, buildOutside, buildDustyClutter } from './rooms.js';
import { buildHouse, HOUSE_OFF, PAKET_TIEFE, parcelModel, openParcelModel } from './house.js';
import { Ziellicht, ZIELLICHT_LAYER, zielhilfe } from './ziellicht.js';
// Raumlicht-Profile je Aufenthaltsort (Himmel, Sonne, Mond, Umgebung); fließend überblendet, unabhängig von der geladenen Szene
const AMB = { room: { hemi: 1, sun: 1, moon: 1, env: 1 }, dusty: { hemi: 0.22, sun: 0.25, moon: 0.4, env: 0.2 }, hall: { hemi: 0.3, sun: 0.6, moon: 0.3, env: 0.32 } };
const NIGHT_ROOM = {
  kinder:    { exposure: .80, hemi: .16, env: .16, lamp: .50, halo: .25 },
  werkstatt: { exposure: .77, hemi: .14, env: .17, lamp: .60, halo: .32 },
};
const ROOM_LIGHTS = 3, TOWER_LIGHTS = 4; // feste Lichtzahl in Wohnung und Keller: beim nahtlosen Wechsel werden keine Shader neu übersetzt
import { objectModel, previewModel, rigPartModel, loosePartModel, buildRobiBot, disposeTree, vcGeometry, lodMat, LOD_U } from './models.js';
import { keepsakeModel } from './models.js';
import { keepsakesAt } from '../data/story.js';
import { syncLetters } from './letters.js';
import { syncPapa, updatePapa, papaInstall } from './papa.js'; // Papas Miner, Umzugskisten (Werkstatt)
import { nightMats, nightGround } from './rooms.js';
const NIGHT_GRASS = new THREE.Color(0x1d2a1f), NIGHT_FACADE = new THREE.Color(0x4a5068);
const INDOOR_FOG = { basement: new THREE.Color(0x8f8f8c), workshop: new THREE.Color(0x9a938a),
  warehouse: new THREE.Color(0x8fa0b0), datacenter: new THREE.Color(0x8fa0b0) };
import { LIB, M, mat, setSurfaceQuality } from './materials.js';
import { FACILITY } from '../data/world.js';
import { PLACEABLE, PART } from '../data/hardware.js';
import { fmtHash, fmtUSD, fmtDate, fmtCoin } from '../sim/game.js';
import { MonitorOverlay, monitorPose, drawPcScreen, pcScreenState } from './monitor.js';

const tmpV = new THREE.Vector3(), tmpM = new THREE.Matrix4(), crosshair = new THREE.Vector2();
const SKY_NIGHT = new THREE.Color(0x0b1226), SKY_DAY = new THREE.Color(0x8fbbe8), SKY_FJORD = new THREE.Color(0x9cc2e6);
const DUSK = new THREE.Color(0xe7925a), TOP_DUSK = new THREE.Color(0x51618f), TOP_NIGHT = new THREE.Color(0x070b18);
const HORIZON_DUSK = new THREE.Color(0xf2a66a), HORIZON_NIGHT = new THREE.Color(0x1b2340), WINDOW_NIGHT = new THREE.Color(0x101a33);
const smooth = x => x*x*(3-2*x);
const smoothRange = (a,b,x) => smooth(THREE.MathUtils.clamp((x-a)/(b-a),0,1));
const EMPTY = Object.freeze([]);
const aimKey = a => a ? a.uid || (a.loose && 'loose:' + a.loose) || (a.keep && 'keep:' + a.keep) ||
  (a.letter && 'letter:' + a.letter) || (a.parcel != null && 'parcel:' + a.parcel) || (a.door || a.prop)?.label : null;
const UNPACK = { label: 'Auspacken', hint: 'Auspacken', action: 'unpack' }; // Fadenkreuz mit Karton in der Hand (UI.prompt zeigt „E Auspacken“)

// Teilbaum freigeben: disposeTree (models.js) – Geometrien, Materialien, Texturen außer geteilten, Vorlagen nur abmelden

// Status-Symbole: gezeichnete Abzeichen (keine Betriebssystem-Emoji)
function iconTexture(kind, ring) {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 16; g.shadowOffsetY = 4;
  g.fillStyle = ring; g.beginPath(); g.arc(S / 2, S / 2, 84, 0, Math.PI * 2); g.fill();
  g.shadowColor = 'transparent'; g.lineWidth = 10; g.strokeStyle = 'rgba(42,22,6,0.85)'; g.stroke();
  g.fillStyle = '#fff8ec'; g.strokeStyle = 'rgba(42,22,6,0.85)'; g.lineWidth = 8; g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (kind === 'power') { g.beginPath(); g.moveTo(140, 62); g.lineTo(96, 136); g.lineTo(126, 136); g.lineTo(112, 196); g.lineTo(162, 112); g.lineTo(130, 112); g.closePath(); g.stroke(); g.fill(); }
  else { const txt = { broken: '!', warn: '!', empty: '+', sleep: 'Zz' }[kind] || '?'; g.font = (kind === 'sleep' ? '700 86px' : '700 120px') + ' Fredoka, Nunito, Arial'; g.strokeText(txt, S / 2, S / 2 + 6); g.fillText(txt, S / 2, S / 2 + 6); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.shared = true; return t;
}

// Sichtbar samt aller Eltern? (unsichtbare Trefferflächen haben visible = true und nur ein unsichtbares Material – die zählen)
const shownTree = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
const byDistance = (a,b) => a.distance - b.distance;
// Ausgeblendete Modellstufen überspringen. Unsichtbare Materialien an Trefferboxen bleiben greifbar.
function aimHits(node, ray, hits) {
  if (!node.visible) return;
  if (!node.isSprite && node.layers.test(ray.layers) && node.raycast(ray,hits) === false) return;
  for (const child of node.children) aimHits(child,ray,hits);
}
const powerCable = () => mat('powerCable', { color: 0x2b2d30, roughness: .6 });
const cableSides = quality => quality === 'low' || quality === 'medium' ? 4 : 6;
// Kabel-Austritt an Geräten (lokal, Rückseite = −z): erster Punkt am Stecker, letzter liegt hinter dem Gerät auf dem Boden (World.syncDevCables)
const DEV_EXIT = {
  asic: [[0.035, 0.225, -0.142], [0.035, 0.226, -0.17], [0.035, 0.2, -0.214], [0.035, 0.1, -0.226], [0.035, 0.03, -0.232], [0.035, 0.006, -0.26]],
  asic_old: [[-0.06, 0.211, -0.07], [-0.06, 0.232, -0.11], [-0.06, 0.205, -0.168], [-0.06, 0.1, -0.176], [-0.06, 0.03, -0.18], [-0.06, 0.006, -0.21]],
  whirl: [[0.03, 0.044, -0.236], [0.03, 0.044, -0.258], [0.03, 0.022, -0.276], [0.03, 0.006, -0.3]],
  tower: [[0.05, 0.071, -0.26], [0.05, 0.066, -0.29], [0.05, 0.03, -0.315], [0.05, 0.006, -0.34]], // wie syncPcCable
  crate: [[0.005, 0.044, -0.066], [0.0, 0.1, -0.12], [0.0, 0.22, -0.165], [0.0, 0.225, -0.2], [0.0, 0.12, -0.212], [0.0, 0.03, -0.218], [0.0, 0.006, -0.25]], // durch die Griffmulde hinten
  fan: [[0, 0.03, -0.165], [0, 0.022, -0.2], [0, 0.006, -0.25]], // aus dem Fuß
  mobileac: [[0.15, 0.12, -0.18], [0.15, 0.1, -0.2], [0.15, 0.03, -0.214], [0.15, 0.006, -0.25]],
  splitac: [[0.35, 0.15, -0.18], [0.35, 0.12, -0.2], [0.35, 0.03, -0.214], [0.35, 0.006, -0.25]],
  indfan: [[0.3, 0.1, 0.17], [0.3, 0.068, 0.1], [0.3, 0.066, -0.18], [0.3, 0.05, -0.23], [0.3, 0.02, -0.25], [0.3, 0.006, -0.29]], // vom Schaltkasten über die Bodenplatte nach hinten
};

// Grundriss-Prüfung für die kurzen, geraden Kabelstücke und die Schiene.
function clearCable(a, b, rects, bounds, margin, own) {
  const x0 = Math.min(a[0], b[0]) - margin, x1 = Math.max(a[0], b[0]) + margin;
  const z0 = Math.min(a[2], b[2]) - margin, z1 = Math.max(a[2], b[2]) + margin;
  return x0 >= bounds.x0 && x1 <= bounds.x1 && z0 >= bounds.z0 && z1 <= bounds.z1
    && !rects.some(r => r !== own && x0 < r.x1 && x1 > r.x0 && z0 < r.z1 && z1 > r.z0);
}

function clearFloorCable(a, b, route, context, margin) {
  if (Math.abs(a[0] - b[0]) + Math.abs(a[2] - b[2]) < 1e-5) return true;
  const start = a[0] === route.f[0] && a[2] === route.f[2];
  // Am Kabelausgang darf der Kanal am Gehäuse ansetzen. Zur Front darf er nicht durch den Miner laufen.
  if (start && route.toL(b)[2] > route.toL(a)[2] + 1e-5) return false;
  return clearCable(a, b, context.obstacles, context.bounds, margin, start ? route.rect : undefined);
}

// Erst quer zur Gerätefront gruppieren. Für Reihen in Längsrichtung liegt die Schiene seitlich.
export function planCableRows(devices, rects, bounds) {
  const rows = [], used = new Set(), coord = ['x', '', 'z'];
  const makeRow = (group, axis, rot) => {
    const side = 2 - axis, k = coord[side];
    const rear = axis === (rot % 2 ? 2 : 0);
    const nearer = Math.sign(group.reduce((sum, d) => sum + d.f[side] - d.o[k], 0)) || 1;
    const directions = rear ? [rot === 1 || rot === 2 ? 1 : -1] : [nearer, -nearer];
    for (const dir of directions) {
      const edge = k + (dir < 0 ? '0' : '1');
      const offset = dir * (Math.max(...group.map(d => dir * d.rect[edge])) + .09);
      const taps = new Map(group.map(d => {
        const p = [...d.f]; p[side] = offset; p[1] = .02;
        return [d, p];
      }));
      const start = [...taps.get(group[0])], end = [...taps.get(group.at(-1))];
      const positions = [...taps.values()].map(p => p[axis]);
      start[axis] = Math.min(...positions) - .06; end[axis] = Math.max(...positions) + .06;
      if (!clearCable(start, end, rects, bounds, .04)) continue;
      if ([...taps].some(([d, p]) => Math.abs(p[side] - d.f[side]) > .4
        || !clearCable(d.f, p, rects, bounds, .008, d.rect))) continue;
      return { start, end, taps };
    }
    return null;
  };
  for (const across of [true, false]) for (let rot = 0; rot < 4; rot++) {
    const axis = across === (rot % 2 === 0) ? 0 : 2, key = coord[axis], side = coord[2 - axis];
    const sorted = devices.filter(d => !used.has(d) && (d.o.rot || 0) === rot)
      .sort((a, b) => a.o[side] - b.o[side]);
    for (let i = 0; i < sorted.length;) {
      let end = i + 1;
      while (end < sorted.length && sorted[end].o[side] - sorted[i].o[side] <= .03) end++;
      const line = sorted.slice(i, end).sort((a, b) => a.o[key] - b.o[key]);
      i = end;
      for (let j = 0; j < line.length;) {
        let last = j + 1;
        while (last < Math.min(line.length, j + 10) && line[last].o[key] - line[last - 1].o[key] <= 1.31) last++;
        if (last === j + 10 && line[last] && line[last].o[key] - line[last - 1].o[key] <= 1.31) {
          if (!line[last + 1] || line[last + 1].o[key] - line[last].o[key] > 1.31) last -= 2;
          else if (!line[last + 2] || line[last + 2].o[key] - line[last + 1].o[key] > 1.31) last--;
        }
        let row;
        while (last >= j + 3 && !(row = makeRow(line.slice(j, last), axis, rot))) last--;
        if (row) {
          rows.push(row);
          for (const d of row.taps.keys()) used.add(d);
        }
        j = row ? last : j + 1;
      }
    }
  }
  return rows;
}

export class World {
  constructor(canvas, game, displayClock = new DisplayClock()) {
    this.game = game; this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.displayClock = displayClock;
    this.history = new FrameHistory(r.getContext());
    this.jobFlags = 0;
    this.collidePlayer = (x,z,r) => this.collides(x,z,r);
    this.playerGround = (x,z,y) => this.groundAt(x,z,y);
    this.handState = {};
    r.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = LOOK.kinder.exposure;
    r.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.probes = new RoomProbes(r);
    this.scene.environmentIntensity = 0.45;
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.05, 2500);
    // Orbit-Steuerung nur für Titelbild und Karte (Imperium)
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true; this.controls.dampingFactor = 0.08;
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    this.controls.maxPolarAngle = 1.42; this.controls.enabled = false;
    // Ego-Spieler
    this.player = new Player(this.camera, canvas);
    this.mode = 'title';
    this.zielzeichen = new Ziellicht(window.matchMedia?.('(prefers-reduced-motion: reduce)'));
    this.scene.add(this.zielzeichen);
    this.touchMode = window.matchMedia?.('(pointer: coarse)').matches || false;
    // Esc-Regel „ein Druck, eine Handlung“ (Auftraggeber 06.12., Video: Esc am PC → aufgestanden UND Pause):
    // Schließt ein Esc ein Fenster, fängt das Spiel die Maus wieder ein. Passierte das noch während Esc gedrückt ist, gab der echte Browser
    // die Maus beim Loslassen gleich wieder frei, und das Spiel hielt das für ein zweites Esc (Pause). Deshalb:
    // (1) Maus erst nach dem Loslassen von Esc wieder fangen (requestLock wartet), (2) wurde sie trotzdem gefangen, während Esc noch unten war
    // (z. B. Klick bei gehaltenem Esc), gehört die Freigabe beim Loslassen noch zum selben Druck: keine Pause, nur „Klicken zum Spielen“.
    this.escHeld = false; this.escSeenAt = -1e9; this.lockAfterEsc = false;
    const escUp = () => { this.escHeld = false; if (!this.lockAfterEsc) return; this.lockAfterEsc = false; setTimeout(() => { if (this.mode === 'play' && !this.paused) this.requestLock(); }, 60); };
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape') { this.escHeld = true; if (!e.repeat) this.escSeenAt = performance.now(); } }, true);
    window.addEventListener('keyup', (e) => { if (e.key === 'Escape') escUp(); }, true);
    window.addEventListener('blur', () => { if (this.escHeld) escUp(); });
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === canvas, wasLocked = !!this.player.locked; // nur ein echter Wechsel zählt (manche Browser melden auch Freigaben ohne vorherigen Fang)
      const inEsc0 = !!this.lockInEsc;
      this.player.locked = locked; if (locked) { this.player.lockAt = performance.now(); this.lockFailed = false; this.lockInEsc = this.escHeld && performance.now() - this.escSeenAt < 3000; }
      const escTail = !locked && wasLocked && inEsc0; // gefangen, während Esc noch unten war, und wieder frei: das ist das Loslassen desselben Drucks (der Browser schluckt dabei das keyup)
      if (escTail && !this.expectUnlock) { this.lockInEsc = false; this.escHeld = false; this.onLockChange?.(false); return; }
      if (!locked && wasLocked && this.mode === 'play' && !this.expectUnlock) { if (this.placing || this.betrieb?.hold || performance.now() - (this.escPlaceAt || 0) < 400) { this.betrieb.cancelHold(); this.cancelPlacement(); this.escPlaceAt = performance.now(); } else this.onPause?.(); } // Esc beim Aufstellen bricht nur das Aufstellen ab, erst das nächste pausiert
      else if (!locked && wasLocked && this.mode === 'ui' && !this.expectUnlock) this.onUiEsc?.(); // Fenster offen, aber die Maus war noch gefangen: Chromes Esc gibt nur die Maus frei – dann schließt dieses Esc das Fenster
      this.expectUnlock = false;
      // Wettlauf: die Maus wurde erst eingefangen, nachdem schon ein Fenster aufging – sofort wieder freigeben
      if (locked && (this.mode !== 'play' || this.paused)) { this.expectUnlock = true; document.exitPointerLock(); }
      this.onLockChange?.(locked);
    });
    // Ohne Promise-API (alte Browser) bleibt nur das Ereignis; sonst entscheidet requestLock anhand des Fehlers
    document.addEventListener('pointerlockerror', () => { if (!this.lockPromise) this.lockFailed = true; this.onLockChange?.(false); });
    this.doorGroup = new THREE.Group(); this.scene.add(this.doorGroup);
    this.scene.add(this.camera); this.vm = new ViewModel(this.camera); this.vm.disposeFn = disposeTree;
    this.carry = null; this.drops = new Map(); this.dropGroup = new THREE.Group(); this.dropGroup.name = 'drops'; this.scene.add(this.dropGroup); // Paket tragen: Karton in der Hand, abgestellte Kartons (syncParcels)
    this.aim = null;

    // Licht
    this.hemi = new THREE.HemisphereLight(0xfff0dc, 0xcbb9a2, 0.5); this.scene.add(this.hemi);
    this.moon = new THREE.DirectionalLight(0x9db4ff, 0); this.scene.add(this.moon); this.scene.add(this.moon.target);
    this.sun = new THREE.DirectionalLight(0xfff1dc, 2.5); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun, this.sun.target); this.suns = setupSun(this.scene, this.sun);
    this.roomLights = createLamps(this.scene, ROOM_LIGHTS + 4);
    this.fill = new THREE.AmbientLight(0xffe6cc, 0.22); this.scene.add(this.fill);
    // Himmelskuppel mit Verlauf und Sonnenscheibe, dazu Sterne
    this.skyU = { time: { value: 0 }, day: { value: 1 }, top: { value: new THREE.Color(0x6fa3dc) }, horizon: { value: new THREE.Color(0xdfe9f2) }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color(0xfff2d0) } };
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({ uniforms: this.skyU, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: skyFragment }));
    this.sky.renderOrder = -10; this.scene.add(this.sky);
    { const n = 700, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2, y = Math.abs(u) * 0.9 + 0.08, r = Math.sqrt(1 - y * y); pos.set([Math.cos(t) * r * 380, y * 380, Math.sin(t) * r * 380], i * 3); }
      const gs = new THREE.BufferGeometry(); gs.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.stars = new THREE.Points(gs, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false })); this.scene.add(this.stars);
      // Mond: tief am Himmel in Fensterrichtung
      const mc = document.createElement('canvas'); mc.width = mc.height = 128; const mg = mc.getContext('2d');
      const halo = mg.createRadialGradient(64, 64, 18, 64, 64, 64); halo.addColorStop(0, 'rgba(255,244,214,.55)'); halo.addColorStop(1, 'rgba(255,244,214,0)'); mg.fillStyle = halo; mg.fillRect(0, 0, 128, 128);
      const disc = mg.createRadialGradient(56, 56, 4, 64, 64, 26); disc.addColorStop(0, '#fffaf0'); disc.addColorStop(1, '#efe2c4'); mg.fillStyle = disc; mg.beginPath(); mg.arc(64, 64, 26, 0, 7); mg.fill();
      mg.fillStyle = 'rgba(190,170,140,.35)'; for (const [cx, cy, cr] of [[56, 58, 6], [72, 70, 4], [68, 52, 3.5], [54, 74, 3]]) { mg.beginPath(); mg.arc(cx, cy, cr, 0, 7); mg.fill(); }
      const mt = new THREE.CanvasTexture(mc); mt.colorSpace = THREE.SRGBColorSpace;
      this.moonSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mt, transparent: true, opacity: 0, depthWrite: false, fog: false })); this.moonSp.scale.set(30, 30, 1);
      this.moonSp.position.copy(new THREE.Vector3(-0.5, 0.1, -1).normalize().multiplyScalar(360)); this.moonSp.renderOrder = -9; this.stars.add(this.moonSp); }

    // Postprocessing
    // Ultra glättet die Geometrie im ersten Ziel, SMAA anschließend das fertige Bild.
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(1,1,THREE.UnsignedIntType) });
    this.composer = new EffectComposer(r, rt);
    const scenePass = new RenderPass(this.scene, this.camera);
    const renderScene = scenePass.render.bind(scenePass);
    scenePass.render = (renderer,write,read,dt,mask) => {
      this.gtao.sceneTarget = this.gtao.enabled ? this.msaaScene : null;
      this.renderZiellicht(renderScene,renderer,write,this.gtao.sceneTarget || read,dt,mask);
    };
    this.renderDirect = () => r.render(this.scene,this.camera);
    this.composer.addPass(scenePass);
    // Kontaktschatten auf halber Auflösung.
    this.gtao = new GTAOPass(this.scene, this.camera, 1280, 720);
    this.gtao.updateGtaoMaterial({ radius: 0.38, distanceExponent: 1.2, thickness: 1.0, scale: 1.0, samples: 12 });
    this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6 });
    this.gtao.blendIntensity = 0.75;
    this.composer.addPass(this.gtao);
    // Weiche Kontur um das anvisierte Objekt
    this.outline = new OutlinePass(new THREE.Vector2(1280, 720), this.scene, this.camera);
    Object.assign(this.outline, { edgeStrength: 1.15, edgeGlow: 0, edgeThickness: 1, pulsePeriod: 0 });
    this.outline.visibleEdgeColor.set(0xffdaa0); this.outline.hiddenEdgeColor.set(0x4a4030);
    this.composer.addPass(this.outline);
    // Leuchten für herumliegende Teile (nur am Anfang aktiv)
    this.glow = new OutlinePass(new THREE.Vector2(1280, 720), this.scene, this.camera);
    Object.assign(this.glow, { edgeStrength: 0.9, edgeGlow: 0.2, edgeThickness: 1.0, pulsePeriod: 2.6, enabled: false });
    this.glow.visibleEdgeColor.set(0xffb547); this.glow.hiddenEdgeColor.set(0x5a3a10);
    this.composer.addPass(this.glow);
    this.fov = 60; this.vmCam = new THREE.PerspectiveCamera(60, 1, 0.05, 50); // Hände: festes Sichtfeld, auch wenn die Welt breiter wird (Einstellungen)
    { const vp = this.handPass = new RenderPass(this.vm.scene, this.vmCam); vp.clear = false; vp.clearDepth = true; this.composer.addPass(vp); }
    this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.35, 0.55, 1.0);
    this.composer.addPass(this.bloom);
    const output = new OutputPass(); this.composer.addPass(output);
    this.grade = new ShaderPass(GradeShader); this.composer.addPass(this.grade);
    this.smaa = new SMAAPass(1,1); this.composer.addPass(this.smaa);
    protectScreen(this.gtao, [this.outline,this.glow], this.bloom, output, this.smaa);
    this.directGrade = new DirectGrade(); this.trauma = 0;
    this.quality = null; this.initGfx(); // Grafikstufe: automatisch bzw. gemerkt

    // Feste Lichter: Glimmen in laufenden Tower-PCs (Pool statt Licht pro Gerät) und das Licht der Nahansicht
    this.towerLights = []; for (let i = 0; i < TOWER_LIGHTS; i++) { const l = new THREE.PointLight(0xffa860, 0, 0.7, 2); this.scene.add(l); this.towerLights.push(l); }
    this.focusLight = new THREE.PointLight(0xfff2df, 0, 0.75, 1.6); this.scene.add(this.focusLight);
    this.lightSpecs = []; this.roomCache = new Map();
    this.amb = { ...AMB.room }; this.lk = { room: 1, hall: 0 };
    this.objGroup = new THREE.Group(); this.scene.add(this.objGroup);
    this.entries = new Map(); // uid -> {group, key, sprite}
    this.icons = { broken: iconTexture('broken', '#ff6b5e'), warn: iconTexture('warn', '#ffb000'), power: iconTexture('power', '#a08a74'), empty: iconTexture('empty', '#ffa867'), sleep: iconTexture('sleep', '#b08a62') };
    this.raycaster = new THREE.Raycaster(); this.mouse = new THREE.Vector2(); this.floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.keys = {}; this.placing = null; this.selected = null; this.hoverUid = null;
    this.selBox = new THREE.Box3Helper(new THREE.Box3(), 0xffffff); this.selBox.material.transparent = true; this.selBox.material.opacity = 0.18; this.selBox.material.depthWrite = false; this.selBox.visible = false; this.scene.add(this.selBox);
    this.ghostOk = new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.35, emissive: 0x6fb8ff, emissiveIntensity: 0.25, depthWrite: false });
    this.ghostBad = new THREE.MeshStandardMaterial({ color: 0xff7a72, transparent: true, opacity: 0.38, emissive: 0xff4a40, emissiveIntensity: 0.2, depthWrite: false });
    this.ghostOk.userData.shared = this.ghostBad.userData.shared = true;
    this.placeWhy = null; // Grund für einen roten Platz (setPlaceWhy → onPlaceWhy)
    this.footprint = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.2, depthWrite: false }));
    this.footprint.rotation.x = -Math.PI / 2; this.footprint.visible = false; this.scene.add(this.footprint);
    this.gridHelper = null;
    this.clock = new THREE.Clock(); this.t = 0; this.transition = null;
    this.betrieb = new Weltbetrieb(this, hasAsset('breaker_box') && assetScene('breaker_box', { lod: 0 }));
    this.bindInput();
    window.addEventListener('resize', () => { this.resetTiming(); this.resize(); }); this.resize();
    window.addEventListener('focus', () => this.resetTiming());
    document.addEventListener('visibilitychange', () => this.resetTiming());
    game.on('objects', (fac) => { if (fac === this.facId) this.syncObjects(4); });
    game.layoutOf = (id) => this.roomLayout(id); // freie Flecken für Umzüge (Game.freeSpot) – Möbel, Türen, Startpunkt
    game.on('loose', () => this.syncLoose());
    game.on('robo', (fac, bot, target) => this.roboJob(fac, bot, target)); // Robi fährt zum Gerät (Fähigkeiten: Roboter)
    game.on('keep', () => this.syncKeep()); game.on('objects', () => this.syncKeep());
    game.on('letters', () => syncLetters(this)); // Briefe auf dem Schreibtisch (Start ohne Handy)
    for (const ev of ['papa', 'unpacked', 'home']) game.on(ev, () => syncPapa(this)); // Papas Miner, Umzugskisten
    game.on('update', () => this.spawnIncome());
  }

  // Hier wechseln Schatten, Texturdichte und Nachbearbeitung gemeinsam die Stufe.
  setQuality(q) {
    const changed = this.quality !== q;
    const cableDetailChanged = cableSides(this.quality) !== cableSides(q);
    this.quality = q; this.warmRoom = true;
    const r = this.renderer, ultra = q === 'ultra', hi = ultra || q === 'high', lo = q === 'low';
    setTextureQuality(ultra ? 'high' : q); setSurfaceQuality(q);
    if (ultra) {
      this.floorReflection ||= new FloorReflection();
      this.deviceLights ||= new DeviceLights();
      if (!this.deviceLights.spill) this.deviceLights.allocate(this,16);
      this.msaaScene ||= sceneAntialias(r);
      this.grade.material.defines.HW_SHARPEN = '';
      this.gtao.copyMaterial.defines.HW_EXHAUST = '';
      if (this.room) this.deviceLights.sync(this,this.game.summary[this.facId]);
    } else {
      this.floorReflection?.dispose(); this.floorReflection = null;
      if (this.deviceLights) for (const l of this.towerLights) { l.color.set(0xffa860); l.distance=.7; l.intensity=0; }
      this.deviceLights?.dispose(); this.deviceLights = null;
      this.msaaScene?.dispose(); this.msaaScene = this.gtao.sceneTarget = null;
      delete this.grade.material.defines.HW_SHARPEN;
      delete this.gtao.copyMaterial.defines.HW_EXHAUST;
    }
    setGradeLook(lo ? this.directGrade.pass : this.grade, this.facId, q);
    this.grade.material.needsUpdate = true;
    this.gtao.copyMaterial.needsUpdate = true;
    shadowQuality(this);
    if (this.facilityLights) {
      assignLamps(this);
      if (this.empire) for (const l of this.roomLights) l.intensity = 0;
    }
    for (const e of (this.farm?.details || this.entries)?.values() || []) farQuality(e.group,lo);
    for (const stash of Object.values(this.entryStash || {})) for (const e of stash.values()) farQuality(e.group,lo);
    r.shadowMap.enabled = !lo; r.shadowMap.type = hi ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.pixelBase = Math.min(window.devicePixelRatio, hi ? 1.5 : 1) * (lo ? 0.7 : 1);
    r.setPixelRatio(this.pixelBase * (this.rscale || 1));
    this.composer.setPixelRatio(lo ? 1 : r.getPixelRatio());
    this.bloom.enabled = !lo; this.gtao.enabled = hi && !this.empire;
    if (this.room) {
      this.roomLook(this.room,this.facId); roomFog(this);
      if (cableDetailChanged && this.room.trays?.length && !this.room.raisedFloor) {
        this.cablesLeft = true;
        this.pendingCables = null;
        if (this.farm) this.farm.cablesDirty = true;
      }
      this.floorReflection?.prepare(this.room,this.facId);
      if (this.deviceLights && this.game.summary[this.facId]) this.updateDetailStatus(this.game.summary[this.facId]);
    }
    if (this.dustPts) this.dustPts.visible = !lo;
    document.body.classList.toggle('lowfx', lo);
    this.resize();
    if (changed && !lo) {
      // Im Sitzen ist Grade der letzte Pass. Beide Ziele verwenden eine Szene ohne Raumlicht.
      const oldTarget = r.getRenderTarget(), quad = new THREE.Mesh(new THREE.BufferGeometry(), this.grade.material);
      try {
        r.setRenderTarget(null); r.compile(quad, this.camera);
        r.setRenderTarget(this.composer.readBuffer); r.compile(quad, this.camera);
        if (hi) { quad.material = this.gtao.copyMaterial; r.compile(quad, this.camera); }
      } finally { r.setRenderTarget(oldTarget); quad.geometry.dispose(); }
    }
    if (changed && this.room && !this.empire) this.startLoading();
  }
  // Einstellung pro Gerät: 'auto' (Standard) oder eine feste Stufe. Automatisch: ohne Grafikkarte (Software-Rendering) gleich niedrig,
  // sonst wird die Bildrate gemessen und bei Ruckeln eine Stufe heruntergeschaltet; die gefundene Stufe gilt auch beim nächsten Start
  // Gespeichert in den Einstellungen (prefs.js, früher localStorage „hashwerk_gfx“)
  gfxLoad() {
    const gfx = { ...getPrefs().gfx };
    if (gfx.mode === 'auto' && platform.read('gfx_ultra') === 'true') gfx.mode = 'ultra';
    return gfx;
  }
  gfxSave() {
    setPrefs({ gfx: this.gfx });
    platform.remove('gfx_ultra');
  }
  softGL() {
    try { const gl = this.renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); const n = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); this.glName = n; this.glSoft = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(n); this.glInfo = n.replace(/^ANGLE \((.*)\)$/, '$1').replace(/\s*\(0x[0-9a-f]+\)/gi, '').replace(/,\s*(D3D|Vulkan|OpenGL)[^,]*$/i, '').slice(0, 80); return this.glSoft; } catch (e) { return false; }
  }
  initGfx() {
    this.gfx = this.gfxLoad(); const mode = this.gfx.mode || 'auto';
    // Automatisierte Tests (Playwright) laufen bewusst in voller Qualität
    const auto = mode === 'auto' && !navigator.webdriver;
    const soft = this.softGL();
    const q = auto ? autoQuality(this.glName, this.gfx.auto, soft) : mode === 'auto' ? 'high' : mode;
    this.fpsMon = auto ? new FrameWatch(performance.now() + 5000) : null;
    if (q !== this.quality) this.setQuality(q);
  }
  setGfxMode(mode) {
    this.gfx ||= {}; this.gfx.mode = mode;
    this.fpsMon = mode === 'auto' ? new FrameWatch(performance.now() + 3000) : null;
    this.setQuality(mode === 'auto' ? autoQuality(this.glName, this.gfx.auto, this.glSoft) : mode);
    this.gfxSave();
  }
  // Einstellungen: Render-Auflösung (Anteil der Pixel), Sichtfeld, Bildraten-Grenze (0 = keine)
  setRenderScale(v) { this.rscale = v; this.renderer.setPixelRatio((this.pixelBase || 1) * v); this.composer.setPixelRatio(this.quality === 'low' ? 1 : this.renderer.getPixelRatio()); this.resize(); }
  get fovAdd() { return this._fovAdd ?? (this.mode === 'play' ? this.player.fovAdd : 0) ?? 0; }
  set fovAdd(value) { this._fovAdd = value; }
  shake(staerke) {
    if (this.mode === 'play' && !this.fc?.seat) this.trauma = THREE.MathUtils.clamp(this.trauma + staerke, 0, 1);
  }
  setFov(v) { this.fov = v; if (!this.empire) { this.camera.fov = v; this.camera.updateProjectionMatrix(); } }
  setFpsLimit(n) {
    this.fpsLimit = n || 0; this.capMs = n ? 1000 / n : 0;
    this.nextDraw = NaN; this.fpsMon?.reset(performance.now());
  }
  resetTiming() {
    this.displayClock.reset(); this.nextDraw = NaN;
    this.fpsMon?.reset(performance.now() + 1000);
  }
  sampleDisplay(now) {
    // Auch beim Verschieben zwischen gleich großen Monitoren kommt nicht immer ein resize.
    if (!(now < this.checkWindowAt)) {
      if (this.windowX !== undefined && (window.screenX !== this.windowX || window.screenY !== this.windowY))
        this.resetTiming();
      this.windowX = window.screenX; this.windowY = window.screenY; this.checkWindowAt = now + 500;
    }
    const recent = this.history.get(this.history.sequence - 9);
    this.displayClock.tick(now, Math.max(this.previousWork || 0, recent?.gpuMs || 0));
  }
  // Fester Termin auf der rAF-Zeitachse. Bruchteile eines Takts bleiben bis zum nächsten Bild erhalten.
  frameGate(now, iv) {
    if (iv !== this.gatePeriod) { this.gatePeriod = iv; this.nextDraw = this.lastDraw = NaN; }
    const period = this.displayClock?.period, ticks = iv / period, nearest = Math.round(ticks);
    if (!iv || ticks <= 1.005) { this.lastDraw = now; return true; }
    if (nearest >= 2 && Math.abs(ticks - nearest) < .02) {
      if (now - this.lastDraw < (nearest - .5) * period) return false;
      this.lastDraw = now; this.nextDraw = now + iv; return true;
    }
    if (!Number.isFinite(this.nextDraw)) this.nextDraw = now;
    const late = now - this.nextDraw;
    if (late < (period ? -.5 : -1)) return false;
    this.nextDraw += (1 + Math.max(0, Math.floor(late / iv))) * iv;
    this.lastDraw = now;
    return true;
  }
  fpsTick(now, interval, work, budget) {
    const m = this.fpsMon; if (!m) return;
    const down = m.sample(now, interval, work, budget); this.fpsNow = m.fps;
    if (!down) return;
    const next = { ultra:'high', high:'medium', medium:'low' }[this.quality]; if (!next) { this.fpsMon = null; return; }
    this.setQuality(next); this.gfx.auto = next; this.gfxSave(); m.reset(performance.now() + 3000);
    this.onGfxAuto?.(next);
  }

  perf(action) {
    if (action === 'reset') this.history.reset();
    return { refreshMs:this.displayClock.period || null, frames:this.history.snapshot() };
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    const lo = this.quality === 'low', size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.msaaScene?.setSize(size.x,size.y);
    if (this.msaaScene) this.renderer.initRenderTarget(this.msaaScene);
    if (this.floorReflection) {
      this.floorReflection.resize(size.x,size.y);
      this.renderer.initRenderTarget(this.floorReflection.target);
    }
    this.composer.setSize(lo ? 1 : w, lo ? 1 : h);
    if (lo) this.directGrade.resize(size.x, size.y);
    else {
      this.directGrade.release();
      const scale = this.quality === 'medium' ? 0.5 : 1;
      this.bloom.setSize(Math.max(1,size.x*scale), Math.max(1,size.y*scale));
      this.gtao.setSize(Math.max(1,Math.floor(size.x/2)), Math.max(1,Math.floor(size.y/2)));
    }
    for (const pass of [this.grade,this.directGrade.pass]) pass.uniforms.pixel.value.set(1/size.x,1/size.y);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.vmCam) { this.vmCam.aspect = w / h; this.vmCam.updateProjectionMatrix(); }
  }

  // ---------- Standort ----------
  // opt.pose: Spielerpose in Haus-Koordinaten (nahtloser Wechsel Wohnung ↔ Keller), opt.at: 'haustuer' (Ankunft von woanders)
  loadFacility(id, opt = {}) {
    const t0 = performance.now();
    if (this.loadingStage) this.finishLoading();
    this.fpsMon?.reset(t0 + 2500);
    if (!opt.pose) this.startLoading();
    this.cancelPlacement(); this.select(null); this.onHover?.(null);
    this.zielLicht(null); this.zielObjekt(null);
    this.clearCableBatch();
    this.farm?.dispose(); this.farm = null; this.buildQueue = []; this.cablesLeft = false;
    if (this.room) {
      this.scene.remove(this.room.root, this.outside);
      if (!this.room.cached) {
        disposeTree(this.room.root);
        if (this.outside !== this.fjordOutside) disposeTree(this.outside);
      }
    }
    // Geräte: Wohnung und Keller behalten ihre Modelle (Wechsel auf der Treppe baut nichts neu), sonst freigeben
    const prevFac = this.facId; this.entryStash ||= {};
    if (HOUSE_OFF[prevFac] && HOUSE_OFF[id]) { for (const e of this.entries.values()) this.objGroup.remove(e.group); this.entryStash[prevFac] = this.entries; this.entries = new Map(); }
    else { for (const e of this.entries.values()) { this.objGroup.remove(e.group); disposeTree(e.group); } this.entries = new Map(); if (!HOUSE_OFF[id]) this.dropStash(); }
    const def = this.def = FACILITY[id]; this.facId = id;
    setGradeLook(this.quality === 'low' ? this.directGrade.pass : this.grade, id, this.quality);
    floorView.roomSize.value.set(def.w,def.d); floorView.mirrorOn.value = 0;
    if (this.entryStash[id]) { this.entries = this.entryStash[id]; delete this.entryStash[id]; for (const e of this.entries.values()) this.objGroup.add(e.group); }
    if (this.gtao) this.gtao.enabled = this.quality === 'high' || this.quality === 'ultra';
    // Verstaubter Keller, solange er noch nicht ausgebaut ist: Gerümpel, Spinnweben, Staub, schwaches Flackerlicht
    const dusty = (this.dusty = id === 'keller' && !!this.game.s?.feat && !this.game.s.unlocked.includes('keller'));
    const off = (this.hoff = HOUSE_OFF[id] || null);
    // Wohnung und Keller bleiben gebaut (Zwischenspeicher): der Wechsel auf der Treppe kostet dann kaum Zeit
    const built = this.buildFacRoom(id, dusty);
    this.room = built.room; this.outside = built.outside; this.scene.add(this.room.root); this.screensDirty = true;
    this.betrieb.load();
    this.dustBulb = dusty ? this.room.dustBulb || null : null; this.dustPts = dusty ? this.room.dustPts || null : null;
    this.syncLoose();
    this.syncKeep(); syncLetters(this); this._layouts = {}; this.papaKey = null; this.papaAnim = null; syncPapa(this); // Raster neu (Umzug: Papas Ecke)
    this.scene.add(this.outside);
    this.scene.environment = this.probes.rooms.get(id)?.target.texture || (opt.pose ? this.scene.environment : null);
    // Treppenhaus (bleibt in der Szene, wird nur verschoben)
    if (off) {
      const h = this.ensureHouse(); h.root.visible = true; h.root.position.set(-off[0], -off[1], -off[2]);
      const sh = (r) => ({ ...r, x0: r.x0 - off[0], x1: r.x1 - off[0], z0: r.z0 - off[2], z1: r.z1 - off[2], ...(r.y != null ? { y: r.y - off[1] } : {}), ...(r.y0 != null ? { y0: r.y0 - off[1], y1: r.y1 - off[1] } : {}), ...(r.ramp ? { ramp: [r.ramp[0] - off[2], r.ramp[1] - off[1], r.ramp[2] - off[2], r.ramp[3] - off[1]] } : {}) });
      this.hwalk = [{ x0: 0, x1: def.w, z0: 0, z1: def.d, y: 0, room: true }, ...h.walk.map(sh)];
      this.hsolid = h.solid.map(sh);
    } else { if (this.house) this.house.root.visible = false; this.hwalk = this.hsolid = null; }
    // Festes Lichtbudget für Raum und Treppenhaus.
    const specs = this.room.lights.map((L) => ({ ...L, kind: L.kind || 'room' })); // kind 'window': Tageslicht durchs Fenster (updateDaylight)
    if (off) for (const L of this.house.lights) specs.push({ ...L, pos: [L.pos[0] - off[0], L.pos[1] - off[1], L.pos[2] - off[2]], kind: 'hall' });
    this.facilityLights = specs; this.warmRoom = this.room.warmQuality !== this.quality;
    shadowQuality(this);
    this.roomLook(this.room,id);
    this.floorReflection?.prepare(this.room,id);
    if (this.dustPts) this.dustPts.visible = this.quality !== 'low';
    for (const l of this.towerLights) l.intensity = 0;
    if (this.gridHelper) { this.scene.remove(this.gridHelper); disposeTree(this.gridHelper); }
    const gpts = []; const step = def.w * def.d > 600 ? 1 : def.grid;
    for (let x = 0; x <= def.w + 1e-6; x += step) gpts.push(x, 0, 0, x, 0, def.d);
    for (let z = 0; z <= def.d + 1e-6; z += step) gpts.push(0, 0, z, def.w, 0, z);
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gpts, 3));
    this.gridHelper = new THREE.LineSegments(gg, new THREE.LineBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.12 }));
    this.gridHelper.position.y = 0.006;
    this.gridHelper.visible = false; this.scene.add(this.gridHelper);
    // Schatten-Kamera an Raumgröße anpassen (mit Treppenhaus: ganzes Haus, sonst fällt Sonne durch die Wände)
    let s = Math.max(def.w, def.d) * 0.75 + 2;
    if (off) { s = 0; for (const x of [-3.2, 7.1]) for (const y of [-3.0, 5.9]) for (const z of [-2.5, 7.9]) s = Math.max(s, Math.hypot(x - off[0] - def.w / 2, y - off[1], z - off[2] - def.d / 2)); s += 0.5; }
    this.shadowSpan = s;
    const sc = this.sun.shadow.camera; sc.left = -s; sc.right = s; sc.top = s; sc.bottom = -s; sc.near = 0.5; sc.far = s * 6; sc.updateProjectionMatrix();
    // Spieler an der Tür absetzen, Blick in den Raum
    const span = Math.max(def.w, def.d);
    let sp = this.room.spawn || { x: def.w / 2, z: def.d - 1, look: [def.w / 2, def.d / 2] };
    if (opt.pose && off) { const p = opt.pose; this.player.pos.set(p.x - off[0], p.y - off[1], p.z - off[2]); this.player.yaw = p.yaw; this.player.pitch = p.pitch; this.player.apply(); }
    else if (opt.at === 'bed' && this.room.bedSpawn) { const b = this.room.bedSpawn; this.player.setPose(b.x, b.z, 0); this.player.lookAtPoint(b.look[0], b.look[1]); this.player.apply(); } // Aufwachen am Feldbett (Werkstatt nach dem Umzug)
    else if (opt.at === 'haustuer' && off) { const hs = this.house.points.haustuerSpawn; sp = { x: hs.x - off[0], z: hs.z - off[2], look: [hs.look[0] - off[0], hs.look[1] - off[2]] }; this.player.setPose(sp.x, sp.z, 0, -0.08, hs.y - off[1]); this.player.lookAtPoint(sp.look[0], sp.look[1]); this.player.apply(); }
    else { this.player.setPose(sp.x, sp.z, 0, sp.pitch ?? 0); this.player.lookAtPoint(sp.look[0], sp.look[1]); this.player.apply(); }
    assignLamps(this);
    this.transition = null;
    this.controls.target.set(def.w / 2, 0, def.d / 2);
    this.camera.near = 0.05; this.camera.updateProjectionMatrix();
    // Türen als Interaktionsflächen
    disposeTree(this.doorGroup); this.doorGroup.clear();
    for (const d of this.room.doors || []) { if (d.auto) continue; const m = new THREE.Mesh(new THREE.BoxGeometry(...d.s), new THREE.MeshBasicMaterial({ visible: false })); m.position.set(...d.c); m.userData.door = d; this.doorGroup.add(m); } // auto: Haustüren im Treppenhaus gehen von selbst auf
    for (const p of this.room.props || []) { const m = new THREE.Mesh(new THREE.BoxGeometry(...p.s), new THREE.MeshBasicMaterial({ visible: false })); m.position.set(...p.c); m.userData.prop = p; this.doorGroup.add(m); }
    for (const u of this.room.unpack || []) { const m = new THREE.Mesh(new THREE.BoxGeometry(...u.s), new THREE.MeshBasicMaterial({ visible: false })); m.position.set(...u.c); m.userData.unpack = u; this.doorGroup.add(m); } // Auspacken (Schreibtisch, Kellerregal): nur mit Karton in der Hand greifbar
    // Freien Platz zum Erscheinen suchen (falls dort inzwischen etwas steht)
    if (!opt.pose && this.collides(this.player.pos.x, this.player.pos.z, this.player.radius)) {
      outer: for (let r = 0.5; r < span; r += 0.5) for (let a = 0; a < 16; a++) { const x = sp.x + Math.cos(a / 16 * Math.PI * 2) * r, z = sp.z + Math.sin(a / 16 * Math.PI * 2) * r; if (!this.collides(x, z, this.player.radius)) { this.player.pos.set(x, this.player.pos.y, z); break outer; } }
      if (!opt.at) this.player.lookAtPoint(sp.look[0], sp.look[1]);
      this.player.apply();
    }
    for (const wl of this.room.walls) wl.group.visible = true;
    this.room.ceil.visible = true;
    if (this.people) { disposePeople(this.people); this.people = null; }
    this.popups?.forEach((p) => (p.visible = false));
    if (this.xmas) { this.scene.remove(this.xmas); disposeTree(this.xmas); this.xmas = null; }
    this.buildWeather();
    this.scene.fog = def.style === 'fjord' ? new THREE.Fog(0xb8c8d8, 250, 900)
      : new THREE.Fog(INDOOR_FOG[def.style] ?? 0x9fb8d0, 60 + span * 3, 260 + span * 6);
    roomFog(this);
    this.syncObjects(4);
    this.syncParcels();
    this.roomLods = [];
    const trackLod = node => { if (node.isLOD) this.roomLods.push(node); };
    this.room.root.traverse(trackLod); this.outside.traverse(trackLod);
    if (off) this.house.root.traverse(trackLod);
    this.lastLoadMs = performance.now() - t0; // Messung: Szenenwechsel auf der Treppe
  }
  startLoading() {
    if (this.loadingStage) this.finishLoading();
    this.loadingStage = 'build';
    this.loadFade = document.getElementById('fade');
    if (this.loadFade) { this.loadFade.style.animationName = 'none'; this.loadFade.style.opacity = '1'; }
  }
  finishLoading() {
    this.loadingStage = null;
    this.uploads = this.warmTextures = null;
    if (this.loadFence) { this.renderer.getContext().deleteSync(this.loadFence); this.loadFence = null; }
    if (this.loadFade) {
      this.loadFade.style.opacity = ''; this.loadFade.style.animationName = ''; this.loadFade = null;
    }
    this.fpsMon?.reset(performance.now() + 500);
  }
  prepareFrame() {
    if (this.empire && this.loadingStage) this.finishLoading();
    if (this.jobFlags & (JOB.pumpBuild | JOB.cables | JOB.thumbnail | JOB.status)) return;
    if (!this.empire && (this.loadingStage || !this.builtLastFrame)) {
      this.builtLastFrame = this.pumpBuild();
      if (this.builtLastFrame) return;
    } else this.builtLastFrame = false;
    if (!this.loadingStage) {
      if (this.thumbPixelsReady || (!this.thumbBusy && this.thumbQ?.length)) this.thumbStep();
      return;
    }
    switch (this.loadingStage) {
      case 'build':
        this.updatePower(0); this.updateDaylight(this.visFrac ?? this.game.s.frac);
        this.probes.prime(this);
        this.shadowPasses = this.suns.length + this.roomLights.filter(l => l.castShadow).length;
        this.jobFlags |= JOB.warmup; this.loadingStage = 'shadows'; break;
      case 'shadows': {
        const r = this.renderer, target = r.getRenderTarget();
        deviceShadows(this);
        if (updateShadows(this)) {
          try {
            r.setRenderTarget(this.probes.cube,0); r.render(this.scene,this.camera);
          } finally { r.setRenderTarget(target); }
          this.jobFlags |= JOB.shadow;
          if (--this.shadowPasses > 0) break;
        }
        this.loadingStage = 'probe'; break;
      }
      case 'probe':
        if (this.probes.update(this, true)) this.jobFlags |= JOB.probe;
        else this.loadingStage = 'compile';
        break;
      case 'compile':
        this.warmTextures = new Set();
        if (this.hoff) this.prewarmHouse();
        else this.compileRoom(this.scene);
        this.room.warmQuality = this.quality; this.warmRoom = false;
        this.prepThumbs();
        this.uploads = this.warmTextures.values();
        this.jobFlags |= JOB.warmup; this.loadingStage = 'textures'; break;
      case 'textures': {
        const end = performance.now() + 4;
        do {
          const item = this.uploads.next();
          if (item.done) {
            this.uploads = this.warmTextures = null; this.loadingStage = 'previews'; break;
          }
          this.renderer.initTexture(item.value);
        } while (performance.now() < end);
        this.jobFlags |= JOB.warmup; break;
      }
      case 'previews':
        if (this.thumbBusy || this.thumbQ?.length) { this.thumbStep(); break; }
        if (this.renderer.info.programs.every(p => p.isReady())) {
          if (this.floorReflection?.render(this)) this.jobFlags |= JOB.reflection;
          this.loadingStage = 'passes';
        }
        break;
      case 'passes': {
        const selected = this.outline.selectedObjects, gl = this.renderer.getContext();
        this.outline.selectedObjects = [this.room.ceil]; this.jobFlags |= JOB.warmup;
        try { this.renderFrame(); } finally { this.outline.selectedObjects = selected; }
        this.loadFence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0); gl.flush();
        this.loadingStage = 'ready'; break;
      }
      case 'ready': {
        const gl = this.renderer.getContext();
        if (!this.loadFence || gl.clientWaitSync(this.loadFence,0,0) !== gl.TIMEOUT_EXPIRED) this.loadingStage = 'present';
        break;
      }
    }
  }
  roomLook(room,id) {
    const ultra = this.quality === 'ultra';
    // Lackierte Sicken brauchen einen diffusen Anteil, auch abseits der Hallenstrahler.
    if (id === 'halle') room.root.traverse(({ material }) => {
      if (material?.name === 'officeCont' || material?.name === 'whNische') material.metalness = .25;
    });
    roofWindows(room,FACILITY[id],ultra);
    if (room.shafts) {
      room.baseShafts ||= room.shafts;
      if (ultra && !room.dayShafts) {
        room.dayShafts = lightShafts(FACILITY[id],room.lights,true);
        room.root.add(room.dayShafts);
      }
      if (room.dayShafts) room.dayShafts.visible = ultra;
      room.baseShafts.visible = !ultra && this.quality !== 'low';
      room.shafts = ultra ? room.dayShafts : room.baseShafts;
    }
    for (const glow of room.bulbGlows || []) {
      const bulb = glow.parent;
      if (!bulb.userData.glass) {
        const glass=bulb.userData.glass=bulb.material;
        if (!glass.userData.shared) bulb.geometry.addEventListener('dispose',()=>{
          if (bulb.material!==glass) glass.dispose();
        });
      }
      bulb.material = ultra ? mat('basementBulbUltra', { color:0x40342b, emissive:0xffddaa, emissiveIntensity:.82, roughness:.38 }) : bulb.userData.glass;
      glow.visible = !ultra;
    }
    this.lampFac = null;
  }
  // Wohnung und Keller bleiben für den nahtlosen Wechsel im Zwischenspeicher.
  buildFacRoom(id, dusty) {
    const def = FACILITY[id], off = HOUSE_OFF[id] || null, ck = off ? id + (dusty ? ':dusty' : '') : null;
    let built = ck && this.roomCache.get(ck);
    if (built) return built;
    const room = buildRoom(def, this.roomOpt(id));
    if (id === 'keller') room.root.traverse(m => { if (m.material?.name === 'fusebox') m.parent.visible = false; });
    if (dusty) { const dc = buildDustyClutter(def); room.root.add(dc.group); room.blocked.push(...dc.blocked); room.dustPts = dc.group.userData.dust; for (const L of room.lights) { L.intensity *= 0.3; L.dist = 3.6; L.color = 0xffc98a; } room.lights.splice(1); room.lights.push({ pos: [6.45, 1.9, 3.85], color: 0xffd9a8, intensity: 0.35, dist: 3.2 }); const bl = room.bulbs || []; if (bl[1]) bl[1].material = mat('bulbDead', { color: 0x4a443c, roughness: 0.3 }); if (bl[0]) { bl[0].material = bl[0].material.clone(); bl[0].material.userData.shared = false; room.dustBulb = bl[0]; } room.props = room.props.filter(p => p.action === 'breaker'); }
    room.bulbGlows = (room.bulbs || []).slice(0, dusty ? 1 : 2).map(bulb => {
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.haloTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .46,
      }));
      glow.name = 'Lampenschein'; glow.scale.set(.30, .30, 1);
      glow.raycast = () => {}; bulb.add(glow); return glow;
    });
    // Das feste Fjordpanorama behält sein Vertexfarben-Material auch zwischen Besuchen.
    const outside = (id === 'fjord' && this.fjordOutside) || buildOutside(room.outside, def, off);
    if (id === 'fjord') this.fjordOutside = outside;
    built = { room, outside };
    if (ck) {
      room.cached = true; this.roomCache.set(ck, built);
      const sk = id + (dusty ? '' : ':dusty'), stale = this.roomCache.get(sk); // anderer Zustand desselben Kellers (z. B. nach dem Ausräumen): freigeben
      if (stale) { disposeTree(stale.room.root); disposeTree(stale.outside); this.roomCache.delete(sk); } // steht nicht (mehr) in der Szene
    }
    return built;
  }
  // Modell + Status-Symbol für ein Gerät
  statusMaterial(icon) {
    const cache = this.statusMaterials ||= {};
    if (!cache[icon]) {
      const m = new THREE.SpriteMaterial({ map:this.icons[icon], depthTest:false, transparent:true });
      m.userData.shared = true; cache[icon] = m;
    }
    return cache[icon];
  }
  makeEntry(o, oldSp = null) {
    const g = objectModel(o); farQuality(g,this.quality === 'low'); g.traverse((m) => { m.userData.uid = o.uid; });
    const sp = oldSp || new THREE.Sprite(this.statusMaterial('warn')); sp.visible = false; sp.renderOrder = 10;
    g.add(sp); g.position.set(o.x, 0, o.z); g.rotation.y = -o.rot * Math.PI / 2;
    return { group: g, key: this.objKey(o), sprite: sp, obj: o };
  }
  dropStash() { for (const [k, m] of Object.entries(this.entryStash || {})) { for (const e of m.values()) disposeTree(e.group); delete this.entryStash[k]; } }
  compileRoom(root) {
    const r = this.renderer, oldTarget = r.getRenderTarget(), low = this.quality === 'low';
    const geo = new THREE.BufferGeometry(), lod = lodMat();
    // compile braucht keine Dreiecke. Die Instanzfarbe schaltet den Shader für die Betriebsleuchte ein.
    const batch = new THREE.InstancedMesh(geo, low ? lod : [lod, this.outline.depthMaterial], 1);
    batch.setColorAt(0, new THREE.Color());
    // Beim Anvisieren trägt das Einzelmodell die Kontur. Die übrigen Geräte füllen deren Tiefenpuffer.
    batch.add(new THREE.Mesh(geo, low ? lod : [lod, this.outline.depthMaterial, this.outline.prepareMaskMaterial]));
    root.add(batch);
    try {
      r.setRenderTarget(low ? null : this.composer.readBuffer);
      const materials = r.compile(root, this.camera, this.scene);
      if (this.warmTextures) {
        const hands = r.compile(this.vm.scene, this.vmCam);
        for (const material of [...materials, ...hands, ...Object.values(LIB)]) {
          for (const value of Object.values(material)) {
            if (value?.isTexture && !value.isRenderTargetTexture) this.warmTextures.add(value);
          }
          for (const u of Object.values(material.uniforms || {})) {
            if (u.value?.isTexture && !u.value.isRenderTargetTexture && !u.value.isDepthTexture) this.warmTextures.add(u.value);
          }
        }
        for (const texture of Object.values(this.icons)) this.warmTextures.add(texture);
      }
      if (this.deviceLights?.spill) {
        r.compile(this.deviceLights.spill,this.camera,this.scene);
        const mirror = this.floorReflection;
        r.setRenderTarget(mirror.target);
        r.compile(mirror.scene,mirror.camera);
        r.compile(this.deviceLights.reflected,mirror.camera,mirror.scene);
      }
      if (low) {
        // Die Raumaufnahme nutzt auch auf „niedrig“ ein lineares Zwischenziel.
        r.setRenderTarget(this.probes.cube); r.compile(batch, this.camera, this.scene);
      }
    } finally { root.remove(batch); batch.dispose(); geo.dispose(); r.setRenderTarget(oldTarget); }
  }
  // Andere Hälfte des Hauses vorbereiten: Raum bauen, Geräte modellieren, Shader übersetzen (gleiche Lichtzahl) –
  // so ruckelt der Wechsel mitten auf der Treppe später nicht
  prewarmHouse() {
    const other = this.facId === 'kinder' ? 'keller' : this.facId === 'keller' ? 'kinder' : null; if (!other || !this.hoff) return;
    const t0 = performance.now(), s = this.game.s, o1 = this.hoff, o2 = HOUSE_OFF[other];
    const built = this.buildFacRoom(other, other === 'keller' && !!s?.feat && !s.unlocked.includes('keller'));
    let st = this.entryStash[other];
    if (!st) { st = new Map(); for (const o of this.game.facObjects(other)) st.set(o.uid, this.makeEntry(o)); this.entryStash[other] = st; }
    if (built.room.looseSpots && s?.loose && Object.keys(s.loose).length) { const cur = this.room; this.room = built.room; this.syncLoose(); this.room = cur; this.syncLoose(); } // Teile im Keller schon modellieren (bleiben ausgeblendet)
    this.roomLook(built.room,other);
    this.floorReflection?.prepare(built.room,other);
    const tmp = new THREE.Group(); tmp.position.set(o2[0] - o1[0], o2[1] - o1[1], o2[2] - o1[2]);
    const parts = [built.room.root, built.outside, ...[...st.values()].map((e) => e.group)];
    for (const p of parts) tmp.add(p);
    this.scene.add(tmp);
    // Shader so übersetzen, wie sie später gebraucht werden: Szene in den Zwischenpuffer des Composers (ohne Tonemapping),
    // dazu einmal komplett rendern (Schattenkarte, Leuchtrand der Teile, Umgebungsverdeckung)
    const r = this.renderer, prevRT = r.getRenderTarget(), glow = { on: this.glow.enabled, sel: this.glow.selectedObjects };
    const shadowUpdate = r.shadowMap.autoUpdate, needsShadow = r.shadowMap.needsUpdate;
    try {
      this.compileRoom(this.scene);
      r.shadowMap.autoUpdate = r.shadowMap.needsUpdate = false;
      this.glow.enabled = true; this.glow.selectedObjects = [built.room.root];
      if (this.quality === 'low') { r.render(this.scene, this.camera); this.directGrade.render(r); } else this.composer.render();
    } finally {
      r.shadowMap.autoUpdate = shadowUpdate; r.shadowMap.needsUpdate = needsShadow; r.setRenderTarget(prevRT);
      this.glow.enabled = glow.on; this.glow.selectedObjects = glow.sel;
      this.scene.remove(tmp); for (const p of parts) tmp.remove(p);
    }
    if (this.scene.environment) built.room.warmQuality = this.quality;
    this.warmRoom = !this.scene.environment || !!this.buildQueue?.length || !!this.cablesLeft;
    if (!this.warmRoom) this.room.warmQuality = this.quality;
    this.prewarmMs = performance.now() - t0;
  }

  // ---------- Haus: Treppenhaus zwischen Wohnung und Keller ----------
  ensureHouse() {
    if (this.house) return this.house;
    const h = (this.house = buildHouse()); this.scene.add(h.root);
    // grobe, unsichtbare Verdecker (Wände) für Zielstrahl und Taschenlampe – statt der Detail-Geometrie
    const occ = new THREE.Group(), om = new THREE.MeshBasicMaterial({ visible: false });
    for (const s of [...h.solid, ...h.slabs]) { const y0 = Math.max(s.y0, -3.2), y1 = Math.min(s.y1, 6); if (y1 <= y0) continue; const m = new THREE.Mesh(new THREE.BoxGeometry(s.x1 - s.x0, y1 - y0, s.z1 - s.z0), om); m.position.set((s.x0 + s.x1) / 2, (y0 + y1) / 2, (s.z0 + s.z1) / 2); m.userData.occ = true; occ.add(m); }
    h.root.add(occ); h.occ = occ;
    h.aimables = [occ, h.parcels, ...h.root.children.filter((c) => c.userData.hit), ...Object.values(h.doors).map((d) => d.pivot)];
    return h;
  }
  // Szene neu aufbauen, Spieler bleibt stehen (z. B. Keller gerade freigeschaltet: Gerümpel weg)
  reloadHere() { if (!this.hoff) { this.loadFacility(this.facId); return; } const [x, y, z] = this.houseXYZ(); this.loadFacility(this.facId, { pose: { x, y, z, yaw: this.player.yaw, pitch: this.player.pitch } }); }
  // Spielerposition in Haus-Koordinaten
  houseXYZ(out = []) {
    const p = this.player.pos, o = this.hoff;
    out[0] = p.x + (o?.[0] || 0); out[1] = p.y + (o?.[1] || 0); out[2] = p.z + (o?.[2] || 0);
    return out;
  }
  playerInRoom() { const P = this.player.pos; return P.x > 0 && P.z > 0 && P.x < this.def.w && P.z < this.def.d && Math.abs(P.y) < 0.6; }
  // Wo im Haus? 'apt' (Wohnung), 'up' (Podest, Halbtreppe, Eingang), 'low' (Kellertreppe, Kellergang), 'kel' (Kellerraum)
  houseWhere() {
    if (!this.hoff) return null;
    if (this.playerInRoom()) return this.facId === 'kinder' ? 'apt' : 'kel';
    return this.player.pos.y + this.hoff[1] > -1.0 ? 'up' : 'low';
  }
  locationName(id = this.facId) {
    return id === this.facId && this.hoff && !this.playerInRoom() ? 'Treppenhaus' : FACILITY[id]?.short;
  }
  // Nächster Wegpunkt (Szenen-Koordinaten) zu einem Ziel im Haus: 'keller' | 'kinder' | 'haustuer' | 'parcels'
  houseRoute(target) {
    const where = this.houseWhere(); if (!where || !this.house) return null;
    const P = this.house.points, o = this.hoff, L = (p) => [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
    const [hx, , z] = this.houseXYZ(), inNiche = where === 'low' && hx < 5.5 && z > 3.3; // Nische vor der Kellertür (Gang x > 5,65)
    // Kellergang: erst zum Nischeneingang, die Kellertür sieht man nur von z ≈ 3,35 bis 4,4 (sonst schwebt der Marker an der Mauer)
    if (target === 'keller') return where === 'kel' ? null : where === 'apt' ? L(P.aptDoor) : where === 'up' ? L(P.stairTop) : L(inNiche || (z >= 3.35 && z <= 4.4) ? P.kellerDoor : P.kellerNiche);
    const up = () => L(inNiche ? P.kellerNiche : z > 2.7 ? P.stairBottom : P.stairTop); // aus der Nische erst in den Gang, dann zur Treppe
    if (target === 'kinder') return where === 'apt' ? null : where === 'kel' ? L(P.kellerDoor) : where === 'low' ? up() : L(P.aptDoor);
    const dst = target === 'haustuer' ? L(P.haustuer) : this.parcelPos() ?? L([P.parcels[0], P.parcels[1] + .45, P.parcels[2]]);
    return where === 'apt' ? L(P.aptDoor) : where === 'kel' ? L(P.kellerDoor) : where === 'low' ? up() : dst;
  }
  // Teile-Suche am Anfang: Kapitel 0, Teile liegen noch im verstaubten Keller
  searchActive() { const s = this.game.s; return !!(s?.feat && !s.unlocked.includes('keller') && !s.flags.miningStarted && Object.keys(s.loose || {}).length); }
  kellerOpenable() { const s = this.game.s; if (!s) return false; return s.unlocked.includes('keller') || this.searchActive() || (this.facId === 'keller' && this.playerInRoom()); }
  // Begehbarer Boden unter (x,z) nahe der Höhe yRef (null = kein Boden)
  groundAt(x, z, yRef, unterZiel = false) {
    let best = null, bd = unterZiel ? Infinity : 0.6;
    for (const w of this.hwalk || []) {
      if (x < w.x0 || x > w.x1 || z < w.z0 || z > w.z1) continue;
      if (w.door && !unterZiel && !(this.house.doors[w.door].t > 0.8)) continue;
      let y = w.y; if (w.ramp) { const [za, ya, zb, yb] = w.ramp, t = Math.max(0, Math.min(1, (z - za) / (zb - za))); y = ya + (yb - ya) * t; }
      if (unterZiel && y > yRef + .08) continue;
      const d = Math.abs(y - yRef); if (d < bd) { bd = d; best = y; }
    }
    return best;
  }
  zielHoehe([x, y, z]) {
    const imRaum = x >= 0 && x <= this.def.w && z >= 0 && z <= this.def.d && y >= -.08;
    const boden = this.groundAt(x, z, y, true) ?? (imRaum ? 0 : y);
    const delta = boden - this.player.pos.y;
    return delta < -1.2 ? -1 : delta > 1.2 ? 1 : 0;
  }
  canStand(x, z, r, yRef) {
    const g = this.groundAt(x, z, yRef); if (g == null) return false;
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, h = this.groundAt(x + Math.cos(a) * r, z + Math.sin(a) * r, g); if (h == null || Math.abs(h - g) > 0.45) return false; }
    return true;
  }
  // Wohnungs- und Kellertür: gehen auf, wenn man darauf zugeht, und hinter einem wieder zu
  updateHouseDoors(dt) {
    const h = this.house; if (!h || !this.hoff) return;
    const [hx, hy, hz] = this.houseXYZ(this.housePoint ||= []), wish = this.player.wish, ws = wish ? Math.hypot(wish.x,wish.z) : 0;
    for (const key in h.doors) {
      const d = h.doors[key];
      const dx = d.c[0] - hx, dz = d.c[2] - hz, dist = Math.hypot(dx, dz), level = Math.abs(hy + 1.0 - d.c[1]) < 1.0;
      const toward = ws > 0.3 && (dx * wish.x + dz * wish.z) / (dist * ws + 1e-6) > 0.55;
      let want = level && !this.cine && (dist < 1.2 || (dist < 2.4 && toward) || (d.t > 0.05 && dist < 1.9));
      if (key === 'apt') { want = want && this.facId === 'kinder' && !this.game.siteGone?.('kinder'); if (level && dist < 1.1 && toward && this.game.siteGone?.('kinder') && this.t - (this.aptNoteT || -99) > 20) { this.aptNoteT = this.t; this.onAptLocked?.(); } } // gekündigt: da wohnt jetzt jemand anders
      if (key === 'keller') { // abgeschlossen, außer Keller frei / Teile-Suche – wer drin war, kommt aber auch wieder raus
        const ok = this.facId === 'keller' && this.kellerOpenable(); if (ok) d.hold = true; else if (dist >= 1.7) d.hold = false;
        want = want && this.facId === 'keller' && (ok || (d.hold && d.t > 0));
      }
      const prev = d.t; d.t = Math.max(0, Math.min(1, d.t + (want ? dt / 0.45 : -dt / 0.7)));
      if (prev !== d.t) this.shadowMotion = true;
      if (prev === 0 && d.t > 0) this.onDoorSound?.(key, true); else if (prev > 0 && d.t === 0) this.onDoorSound?.(key, false);
      const k = d.t * d.t * (3 - 2 * d.t); d.pivot.rotation.y = d.open * k;
    }
  }
  // Türtrichter: wer auf eine offene Tür zuläuft, wird sanft zur Mitte gelenkt (Durchgang 0,78 m)
  doorAssist(dt) {
    const w = this.player.wish; if (!w || Math.hypot(w.x, w.z) < 0.3) return;
    // Durchgänge ohne Türblatt im Raum (NOC-Glastür im RZ): gleicher Zug zur Mitte, quer zur Wand x
    for (const f of this.room?.funnels || []) {
      const P = this.player.pos, dx = P.x - f.x, dz = f.z - P.z; if (Math.abs(dx) > 0.95 || Math.abs(dz) > 0.75) continue;
      if (Math.abs(w.x) < Math.abs(w.z) * (this.player.blocked ? 0.12 : 0.5) || Math.sign(w.x) === Math.sign(dx)) continue;
      const nz = P.z + dz * Math.min(1, dt * 7); if (!this.collides(P.x, nz, this.player.radius)) P.z = nz;
    }
    const h = this.house; if (!h || !this.hoff) return;
    const [hx, hy, hz] = this.houseXYZ(this.housePoint), P = this.player.pos;
    for (const key in h.doors) {
      const d = h.doors[key];
      if (d.t < 0.6 || Math.abs(hy + 1.0 - d.c[1]) > 0.6) continue;
      const dx = hx - d.c[0], dz = d.c[2] - hz; if (Math.abs(dx) > 0.95 || Math.abs(dz) > 0.75) continue;
      if (Math.abs(w.x) < Math.abs(w.z) * (this.player.blocked ? 0.12 : 0.5) || Math.sign(w.x) === Math.sign(dx)) continue; // nur beim Durchgehen (eher quer zur Wand, auf die Tür zu; hängt man an der Zarge, auch schräg)
      const nz = P.z + dz * Math.min(1, dt * 7); if (!this.collides(P.x, nz, this.player.radius)) P.z = nz;
    }
  }
  // Wechsel der Szene mitten auf der Kellertreppe: gleiche Haus-Pose, andere Szene (mit Abstand zwischen Hin- und Rückweg)
  checkHouseSwitch() {
    const h = this.house; if (!h || !this.hoff || this.cine) return;
    const hy = this.player.pos.y + this.hoff[1];
    const to = this.facId === 'kinder' && hy < h.switchDown ? 'keller' : this.facId === 'keller' && hy > h.switchUp ? 'kinder' : null;
    if (!to) return;
    const [x, y, z] = this.houseXYZ(), keep = { bob: this.player.bob, stepDist: this.player.stepDist };
    this.loadFacility(to, { pose: { x, y, z, yaw: this.player.yaw, pitch: this.player.pitch } });
    Object.assign(this.player, keep);
    this.onHouseMove?.(to);
  }
  // Licht nach Aufenthaltsort: Raum- und Treppenhauslicht nur, wo man sie sehen kann (Punktlichter haben keine Schatten
  // und würden durch die Wände scheinen) – an der Wechselstelle auf der Treppe in beiden Szenen gleich
  updateZone(dt) {
    const inRoom = !this.hoff || this.playerInRoom(), tgt = this.empire || this.mode === 'title' ? AMB.room : !inRoom ? AMB.hall : this.dusty ? AMB.dusty : AMB.room;
    const where = this.hoff ? this.houseWhere() : null;
    const zone = where || this.facId;
    if (zone !== this._zone) {
      this._zone = zone;
      const litRoom = this.facId !== 'keller' && !this.game.summary[this.facId]?.tripped;
      if (this.vm?.lampOn && (where === 'up' || (inRoom && litRoom))) {
        const on = this.vm.toggleLamp(); this.onLamp?.(on);
      }
      if (where) this.onZone?.(where);
    }
    const k = 1 - Math.exp(-dt * 2.2); for (const key in this.amb) this.amb[key] += (tgt[key] - this.amb[key]) * k;
    if (!this.hoff || !this.house) { this.lk.room = 1; this.lk.hall = 0; return; }
    const d = this.house.doors[this.facId === 'kinder' ? 'apt' : 'keller'], hy = this.player.pos.y + this.hoff[1];
    const roomOn = inRoom || (d.t > 0.02 && (this.facId === 'kinder' ? hy > -0.5 : hy < -2.45)), hallOn = !inRoom || d.t > 0.02;
    const kk = 1 - Math.exp(-dt * 8); this.lk.room += ((roomOn ? 1 : 0) - this.lk.room) * kk; this.lk.hall += ((hallOn ? 1 : 0) - this.lk.hall) * kk;
    for (const [m, base] of this.house.lampMats) m.emissiveIntensity = base * (0.06 + 0.94 * this.lk.hall);
  }
  // ---------- Pakete vor der Wohnungstür (game.s.parcels: [{id, label, items}]) ----------
  // Tragen (Paket 23): Aufheben nimmt den Karton in die Hände (this.carry, ViewModel zeigt ihn vorne unten). Erst Auspacken am PC, Schreibtisch,
  // Kellerregal, an einer Werkbank oder einem Rig bucht die Teile – über denselben Weg wie früher das Aufheben (onParcel → UI.pickParcel →
  // Game.pickupParcel). Bis dahin bleibt das Paket in game.s.parcels: Speichern mit Karton in der Hand oder abgestellt verliert nichts, nach dem
  // Laden liegt es wieder vor der Tür (carry und drops gehören zum Spielstand carryS). Abstellen (Taste „drop“): Karton steht vor einem auf dem
  // Boden (this.drops; im Haus Haus-Koordinaten, sonst Raum-Koordinaten) und lässt sich wieder aufheben. Man trägt immer nur einen.
  parcelSeed(id) { return typeof id === 'number' ? id : [...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7); } // gleiche Kartongröße vor der Tür, in der Hand und abgestellt
  parcelOf(id) { return (this.game.s?.parcels || []).find((p) => p.id === id) || null; }
  parcelMesh(p, vorDerTuer = false) { const g = parcelModel(p.label, this.parcelSeed(p.id), this.parcelKind(p.items), vorDerTuer); g.userData.pid = p.id; g.traverse((m) => { m.userData.parcel = p.id; m.userData.parcelLabel = p.label; }); return g; }
  carrying() { return this.carry ? { id: this.carry.id, label: this.carry.label } : null; } // für die Oberfläche (Ziel-Zeile, Marker, Tastenleiste)
  syncParcels() {
    const s = this.game.s, list = Array.isArray(s?.parcels) ? s.parcels : [];
    if (this.carryS !== s) { this.carryS = s; this.setCarry(null, 'now'); for (const id of [...this.drops.keys()]) this.removeDrop(id); this.parcelKey = null; } // neuer oder geladener Stand: alles liegt wieder vor der Tür
    const ids = new Set(list.map((p) => p.id));
    if (this.carry && !ids.has(this.carry.id)) this.setCarry(null, 'now'); // anders erledigt (z. B. Stand ohne das Paket)
    for (const id of [...this.drops.keys()]) if (!ids.has(id)) this.removeDrop(id);
    const h = this.house; if (!h) return;
    const pile = list.filter((p) => p.id !== this.carry?.id && !this.drops.has(p.id)); // Stapel vor der Tür: ohne Karton in der Hand und abgestellte
    const key = pile.map((p) => p.id + ':' + (p.label || '')).join('|'); if (key === this.parcelKey) return; this.parcelKey = key;
    const want = new Set(pile.map((p) => p.id));
    for (const g of [...h.parcels.children]) if (!want.has(g.userData.pid)) { h.parcels.remove(g); disposeTree(g); }
    const have = new Map(h.parcels.children.map((g) => [g.userData.pid, g]));
    const [x, boden, mitte] = h.points.parcels;
    const spalten = [0, .52, -.52, 1.04, -1.04].map(dz => ({ z: mitte + dz, hoehe: 0, kartons: [] }));
    const kartons = pile.map(p => {
      let g = have.get(p.id);
      if (!g) { g = this.parcelMesh(p, true); h.parcels.add(g); }
      return g;
    }).sort((a, b) => b.userData.size[0] - a.userData.size[0] || b.userData.size[1] - a.userData.size[1]);
    for (const g of kartons) {
      const hh = g.userData.size[1];
      const passend = spalten.find(s => s.hoehe + hh <= 1.42);
      const spalte = passend ?? spalten.reduce((a, b) => a.hoehe <= b.hoehe ? a : b);
      spalte.kartons.push(g); spalte.hoehe += hh;
    }
    h.parcelSolid = []; h.parcelTop = null;
    for (const { z, hoehe, kartons } of spalten) {
      if (!kartons.length) continue;
      // shortcut: übervolle Stapel werden flacher dargestellt, bei Lieferlager mit eigener Fläche entfällt das.
      const skala = Math.min(1, 2.15 / hoehe), breite = kartons[0].userData.size[0] / 2;
      let y = boden;
      for (const g of kartons) {
        g.position.set(x, y, z); g.rotation.y = Math.PI / 2; g.scale.y = skala;
        y += g.userData.size[1] * skala;
      }
      if (!h.parcelTop || y > h.parcelTop[1]) h.parcelTop = [x, y, z];
      h.parcelSolid.push({ x0: x - PAKET_TIEFE / 2, x1: x + PAKET_TIEFE / 2, y0: boden, y1: y, z0: z - breite, z1: z + breite });
    }
  }
  // Kartongröße nach Inhalt: Gehäuse kommt im hohen Karton (mit Teilen: zweiter Karton obendrauf), Miner und viele Teile im großen
  parcelKind(items) {
    if (!Array.isArray(items) || !items.length) return null;
    let place = 0, dev = 0, mid = 0, n = 0;
    for (const it of items) {
      const k = it.n || 1; n += it.k === 'place' ? 1 : k;
      if (it.k === 'place') { const d = PLACEABLE[it.type]; if (d?.kind === 'rig' || d?.kind === 'holder') place++; else dev++; if (it.kit && Object.values(it.kit).some((v) => (Array.isArray(v) ? v.length : v))) n++; } // Bausatz: Teile liegen im eigenen Karton bei
      else if (it.k === 'dev') dev += k;
      else if (it.k === 'part' && ['gpu', 'psu', 'mobo'].includes(PART[it.id]?.type)) mid += k;
    }
    if (place) return n > 1 ? 'kit' : 'xl';
    if (dev || n >= 4) return 'l';
    return mid ? 'm' : 's';
  }
  // Paket aufheben (Fadenkreuz, oder E am Marker ohne Ziel: UI.onNoAim mit dem ersten Paket der Liste). Ist das gewünschte schon in der Hand
  // oder außer Reichweite, nimmt man das nächste erreichbare vom Stapel – aufgehoben wird nie aus der Ferne
  pickParcel(id) {
    const cand = [id, ...(this.house?.parcels.children || []).map((g) => g.userData.pid)];
    for (const c of cand) { if (c === this.carry?.id || !this.parcelOf(c)) continue; const g = this.parcelGroup(c); if (g && this.inReach(g)) return this.takeParcel(c); }
    return false;
  }
  parcelGroup(id) { const d = this.drops.get(id); if (d) return this.dropHere(d) ? d.g : null; return this.house && this.hoff ? this.house.parcels.children.find((g) => g.userData.pid === id) || null : null; }
  inReach(g) { g.getWorldPosition(tmpV); const c = this.camera.position; return Math.hypot(tmpV.x - c.x, tmpV.z - c.z) < 2.6 && Math.abs(tmpV.y - c.y) < 2.2; }
  // In die Hände nehmen. Trägt man schon einen, wird getauscht: der alte kommt dahin, wo der neue lag (vom Stapel: zurück auf den Stapel)
  takeParcel(id) {
    const p = this.parcelOf(id); if (!p || this.carry?.id === id) return false;
    const old = this.carry, spot = this.drops.get(id) || null;
    this.removeDrop(id);
    if (old) { this.setCarry(null, 'now'); if (spot) this.addDrop(old.id, { ...spot }); }
    this.setCarry(p);
    this.aimLockUntil = this.t + 0.3; if (this.aim) { this.aim = null; this.onAim?.(null); }
    this.parcelKey = null; this.syncParcels();
    this.onSnap?.(); // kurzer Klack (UI: Einbau-Geräusch)
    return true;
  }
  setCarry(p, how = 'drop') {
    if (!p) { if (!this.carry) return; this.carry = null; this.vm.setCarry(null, null, how); this.onCarry?.(null); return; }
    const g = this.parcelMesh(p); this.carry = { id: p.id, label: p.label, size: g.userData.size };
    this.vm.setCarry(g, g.userData.size); this.onCarry?.(this.carrying());
  }
  // Auspacken: nur in einem Raum (nicht im Treppenhaus). Der Karton geht in der Hand auf und verschwindet, die Teile kommen ins Lager
  unpackOk() { return !!this.carry && (!this.hoff || this.playerInRoom()); }
  unpackCarry() {
    const c = this.carry; if (!c || !this.unpackOk()) return false;
    this.carry = null; this.vm.unpack(openParcelModel(c.size));
    this.aimLockUntil = this.t + 0.5; if (this.aim) { this.aim = null; this.onAim?.(null); }
    const r = this.onParcel?.(c.id); // derselbe Weg wie früher beim Aufheben (Teile ins Lager, Geräusch, Meldung „Ausgepackt: …“)
    const back = !r && this.parcelOf(c.id); if (back) this.setCarry(back); else this.onCarry?.(null); // nicht angenommen: wieder in der Hand
    this.parcelKey = null; this.syncParcels();
    return !!r;
  }
  // E ohne Ziel mit Karton: steht man direkt vor PC, Schreibtisch, Regal oder Werkbank (Blick ungefähr hin), wird dort ausgepackt
  unpackNear() {
    if (!this.unpackOk() || !this.room) return false;
    const P = this.player.pos, f = this.player.forward(new THREE.Vector3()), boxes = [...(this.room.unpack || []), ...(this.room.props || []).filter((p) => p.action === 'market' || p.action === 'techs')];
    for (const o of this.game.facObjects(this.facId)) if (PLACEABLE[o.type]?.kind === 'rig') { const r = this.rectOf(o); boxes.push({ c: [(r.x0 + r.x1) / 2, 0, (r.z0 + r.z1) / 2], s: [r.x1 - r.x0, 1, r.z1 - r.z0] }); }
    for (const b of boxes) {
      const x0 = b.c[0] - b.s[0] / 2, x1 = b.c[0] + b.s[0] / 2, z0 = b.c[2] - b.s[2] / 2, z1 = b.c[2] + b.s[2] / 2;
      const near = Math.hypot(Math.max(x0, Math.min(P.x, x1)) - P.x, Math.max(z0, Math.min(P.z, z1)) - P.z), dx = b.c[0] - P.x, dz = b.c[2] - P.z, dl = Math.hypot(dx, dz) || 1;
      if (near < 0.85 && (dx * f.x + dz * f.z) / dl > 0.3) return this.unpackCarry();
    }
    return false;
  }
  // Abstellen: vor einem auf den Boden (eben, frei, nicht in Türen und nicht auf Stufen); am Stapel vor der Wohnungstür zurück auf den Stapel
  dropCarry() {
    const c = this.carry; if (!c || this.cine || this.placing) return false;
    const spot = this.dropSpot(c.size);
    if (!spot) { this.vm.nudge(); this.onCarryNote?.('Hier ist kein Platz für den Karton.'); return false; }
    this.setCarry(null, 'drop'); if (!spot.pile) this.addDrop(c.id, spot);
    this.parcelKey = null; this.syncParcels(); this.onSnap?.();
    return true;
  }
  dropSpot([w, , d]) {
    const P = this.player.pos, yaw = this.player.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), ry = yaw + Math.PI, o = this.hoff || [0, 0, 0];
    const ca = Math.abs(Math.cos(ry)), sa = Math.abs(Math.sin(ry)), hx = (ca * w + sa * d) / 2, hz = (sa * w + ca * d) / 2, rr = Math.hypot(hx, hz);
    const inRoom = !this.hoff || this.playerInRoom(), fac = inRoom ? this.facId : null;
    if (!inRoom && this.house) { const [ax, ay, az] = this.houseXYZ(), pp = this.house.points.parcels; if (Math.abs(ay - pp[1]) < 0.3 && Math.hypot(ax - pp[0], az - pp[2]) < 1.6) return { pile: true }; }
    const d0 = Math.max(0.62, rr + this.player.radius + 0.06);
    for (const dist of [d0, d0 + 0.2]) {
      const x = P.x + fx * dist, z = P.z + fz * dist, r = { x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz }, near = (a, m) => r.x1 > a.x0 - m && r.x0 < a.x1 + m && r.z1 > a.z0 - m && r.z0 < a.z1 + m;
      let y = P.y;
      if (inRoom) {
        if (r.x0 < 0.02 || r.z0 < 0.02 || r.x1 > this.def.w - 0.02 || r.z1 > this.def.d - 0.02) continue;
        if ((this.room.doors || []).some((dr) => near({ x0: dr.c[0] - dr.s[0] / 2, x1: dr.c[0] + dr.s[0] / 2, z0: dr.c[2] - dr.s[2] / 2, z1: dr.c[2] + dr.s[2] / 2 }, 0.45))) continue; // nicht vor die Tür
      } else {
        const g0 = this.groundAt(x, z, P.y); if (g0 == null) continue; y = g0;
        if ([[r.x0, r.z0], [r.x1, r.z0], [r.x0, r.z1], [r.x1, r.z1]].some(([a, b]) => { const g = this.groundAt(a, b, g0); return g == null || Math.abs(g - g0) > 0.01; })) continue; // Stufe oder Kante
        if ((this.hwalk || []).some((wk) => wk.door && near(wk, 0.3))) continue; // nicht in den Türdurchgang
      }
      if (Math.abs(y - P.y) > 0.05 || this.collides(x, z, rr)) continue;
      return { x: x + (this.hoff ? o[0] : 0), y: y + (this.hoff ? o[1] : 0), z: z + (this.hoff ? o[2] : 0), ry, hx, hz, fac, house: !!this.hoff };
    }
    return null;
  }
  addDrop(id, spot) {
    const p = this.parcelOf(id); if (!p) return;
    const g = this.parcelMesh(p); g.rotation.y = spot.ry; this.dropGroup.add(g);
    this.drops.set(id, { ...spot, g }); this.updateDrops();
  }
  removeDrop(id) { const d = this.drops.get(id); if (!d) return; this.drops.delete(id); this.dropGroup.remove(d.g); disposeTree(d.g); }
  // Abgestellte Kartons: nur in der passenden Szene (Wohnung bzw. Keller nur dort, Treppenhaus in beiden, andere Standorte nur dort)
  dropHere(d) { return d.house ? !!this.hoff && (!d.fac || d.fac === this.facId) : !this.hoff && d.fac === this.facId; }
  dropPos(d) { const o = d.house && this.hoff ? this.hoff : [0, 0, 0]; return [d.x - o[0], d.y - o[1], d.z - o[2]]; }
  updateDrops() {
    this.dropGroup.visible = this.mode !== 'map' && this.mode !== 'title';
    for (const d of this.drops.values()) { const on = this.dropHere(d); d.g.visible = on; if (on) d.g.position.set(...this.dropPos(d)); }
  }
  dropRects() { const out = []; for (const d of this.drops.values()) { if (!this.dropHere(d)) continue; const [x, y, z] = this.dropPos(d); out.push({ x0: x - d.hx, x1: x + d.hx, z0: z - d.hz, z1: z + d.hz, y }); } return out; } // Kollision und Aufstellen
  updateParcels() {
    if (this.carryS !== this.game.s) this.syncParcels(); // neuer oder geladener Stand
    if (this.drops.size) this.updateDrops();
  }
  parcelsLying() { return this.house?.parcels.children.length || 0; } // Stapel vor der Wohnungstür (ohne Karton in der Hand, ohne abgestellte)
  parcelPos() {
    const p = this.house?.parcelTop, o = this.hoff;
    return p && o ? [p[0] - o[0], p[1] + .05 - o[1], p[2] - o[2]] : null;
  }
  // Für Marker der Oberfläche: abgestellte Kartons in dieser Szene ({ id, pos: Oberkante in Szenen-Koordinaten }), nächster zuerst
  dropMarks() {
    const out = [], c = this.camera.position;
    for (const [id, d] of this.drops) { if (!this.dropHere(d)) continue; const [x, y, z] = this.dropPos(d); out.push({ id, pos: [x, y + (d.g.userData.size?.[1] || 0.3) + 0.05, z], dist: Math.hypot(x - c.x, z - c.z) }); }
    return out.sort((a, b) => a.dist - b.dist);
  }
  // ---------- Aufwachen (neues Spiel): auf der Matratze liegen, Augen auf, blinzeln, aufsetzen, aufstehen ----------
  wakeUp(cb) {
    const wk = this.room?.wake;
    if (this.cine || this.facId !== 'kinder' || !wk) { cb?.(); return; }
    this.visFrac = this.game.s?.frac ?? this.visFrac;
    this.updatePower(0); this.updateDaylight(this.visFrac);
    let ov = document.getElementById('wake');
    if (!ov) { ov = document.createElement('div'); ov.id = 'wake'; ov.innerHTML = '<div class="lid top"></div><div class="lid bot"></div>'; document.body.append(ov); }
    ov.classList.remove('hidden'); document.body.classList.add('cine'); this.player.keys = {}; this.player.touch.x = this.player.touch.y = 0;
    this.cine = { t: 0, dur: 3.3, wk, cb, ov, euler: new THREE.Euler(0, 0, 0, 'YXZ') };
    this.aim = null; this.onAim?.(null); this.updateCine(0);
  }
  updateCine(dt) {
    const c = this.cine; c.t += dt; const t = c.t, wk = c.wk;
    const ss = smoothRange;
    // Augen: langsam auf, einmal zu (Blinzeln), dann ganz auf
    const open = Math.max(0, Math.min(1, t < 0.75 ? ss(0.1, 0.75, t) * 0.6 : t < 1.0 ? 0.6 - ss(0.75, 0.88, t) * 0.55 + ss(0.88, 1.0, t) * 0.25 : 0.3 + ss(1.0, 1.4, t) * 0.7));
    const lidH = (1 - open) * 52; for (const el of c.ov.children) el.style.height = lidH + 'vh';
    c.ov.style.opacity = t > c.dur - 0.2 ? String(Math.max(0, (c.dur - t) / 0.2)) : '1';
    this.canvas.style.filter = t < 1.6 ? `blur(${((1 - ss(0.2, 1.6, t)) * 5).toFixed(2)}px)` : '';
    // Pose: liegen → aufsetzen (Blick zum Fenster) → Beine raus, aufstehen, Blick zum PC
    const [lx, ly, lz] = wk.lie, [sx, sz] = wk.stand, yawEnd = Math.atan2(-(wk.look[0] - sx), -(wk.look[1] - sz));
    const sit = ss(1.15, 2.0, t), up = ss(2.0, 3.1, t);
    this.camera.position.set(lx + 0.06 * sit + (sx - lx - 0.06) * up, ly + (0.88 - ly) * sit + (this.player.eye - 0.88) * up, lz - 0.22 * sit + (sz - lz + 0.22) * up);
    const yaw = (wk.lieYaw || 0) * (1 - sit) * (1 - up) - 0.55 * up * (1 - up) * 2 + yawEnd * up, pitch = 1.45 * (1 - sit) - 0.22 * sit * (1 - up) - 0.08 * up;
    const roll = 0.12 * (1 - sit) + Math.sin(t * 1.7) * 0.01 * (1 - up);
    c.euler.set(pitch, yaw, roll); this.camera.quaternion.setFromEuler(c.euler);
    if (t >= c.dur) {
      this.cine = null; c.ov.classList.add('hidden'); document.body.classList.remove('cine'); this.canvas.style.filter = '';
      this.player.setPose(sx, sz, yawEnd, -0.08); this.player.keys = {};
      if (this.collides(sx, sz, this.player.radius)) { const sp = this.room.spawn; this.player.setPose(sp.x, sp.z, 0); this.player.lookAtPoint(sp.look[0], sp.look[1]); this.player.apply(); }
      c.cb?.();
    }
  }

  // ---------- Objekte ----------
  objKey(o) { return JSON.stringify([o.type, o.parts, o.items?.map((i) => i.id), PLACEABLE[o.type]?.winOnly ? o.z : 0]); } // Fensterabluft: Schlauchlänge hängt am Abstand zur Wand
  // budget (ms): neue Geräte nur so lange bauen, Rest kommt in buildQueue und wird Bild für Bild nachgebaut (pumpBuild) –
  // volle Hallen frieren beim Betreten sonst über eine Sekunde ein. Nächste Geräte zuerst.
  syncObjects(budget = Infinity) {
    this.shadowDirty = true;
    const objs = this.game.facObjects(this.facId);
    if (objs.length > 256 && !this.hoff) {
      const deadline = performance.now() + Math.min(budget, 4);
      this.farm ||= new FarmInstanzen(this);
      this.queueFarm(objs);
      this.pumpFarm(Math.max(0, deadline - performance.now()));
      return;
    }
    if (this.farm) {
      this.farm.dispose(); this.farm = null; this.clearCableBatch();
      if (this.selected && !objs.some(o => o.uid === this.selected)) this.select(null);
      budget = Math.min(budget, 4);
    }
    const seen = new Set(), t0 = performance.now(), p = this.player.pos;
    const order = budget < Infinity ? objs.map((o) => [o, (o.x - p.x) ** 2 + (o.z - p.z) ** 2]).sort((a, b) => a[1] - b[1]).map((a) => a[0]) : objs;
    this.buildQueue = [];
    for (const o of order) {
      seen.add(o.uid);
      let e = this.entries.get(o.uid);
      const key = this.objKey(o);
      if (e && e.key === '__anim' && this.install?.uid === o.uid) { e.obj = o; continue; }
      let oldSp = null; // Status-Symbol beim Neuaufbau weiterverwenden (kein neues Material pro Umbau)
      if (e && e.key !== key) { this.objGroup.remove(e.group); oldSp = e.sprite; e.group.remove(oldSp); disposeTree(e.group); e = null; }
      if (!e && performance.now() - t0 > budget) { this.entries.delete(o.uid); this.buildQueue.push(o); continue; }
      if (!e) {
        this.jobFlags |= JOB.pumpBuild;
        e = this.makeEntry(o, oldSp); this.entries.set(o.uid, e); this.objGroup.add(e.group);
      }
      e.group.position.set(o.x, 0, o.z); e.group.rotation.y = -o.rot * Math.PI / 2;
      e.obj = o;
      if (this.placing?.moveUid === o.uid) e.group.visible = false;
      this.addRobot(e);
    }
    for (const [uid, e] of this.entries) if (!seen.has(uid)) { this.objGroup.remove(e.group); disposeTree(e.group); this.entries.delete(uid); if (this.selected === uid) this.select(null); }
    // Deko, die es im alten Kinderzimmer noch nicht gab: weglassen, wo ein Gerät aus einem alten Spielstand steht
    for (const d of this.room.optional || []) { const r = d.r; d.o.visible = !objs.some((o) => { const a = this.rectOf(o); return a.x0 < r.x1 && a.x1 > r.x0 && a.z0 < r.z1 && a.z1 > r.z0; }); }
    this.buildQueue.reverse();
    this.pendingCables = this.cablePlan(objs, order); this.pcCablePending = this.cablesLeft = true;
    if (budget === Infinity) {
      this.pcCablePending = false; this.syncPcCable(objs); this.pumpCables(this.pendingCables,budget);
    }
    this.updateStatus(); if (this.ghostSpec && !this.ghost?.parent?.parent) this.applyGhost();
  }
  addRobot(e) {
    if (e.obj.type !== 'robi' || e.bot) return;
    e.bot = buildRobiBot(); e.bot.position.x = .24;
    e.bot.traverse(m => { m.userData.uid = e.obj.uid; }); e.group.add(e.bot);
  }
  // Nachbauen, was syncObjects aus Zeitgründen liegen gelassen hat (pro Bild ein paar Millisekunden)
  pumpBuild() {
    if (this.farm) {
      const f = this.farm, p = this.camera.position;
      if (!this.buildQueue.length && !f.dirty && !f.statusPending && !this.cablesLeft && !f.cablesDirty &&
        f.last.distanceToSquared(p) < .20 ** 2 && f.cableAnchor?.distanceToSquared(p) <= 2.25) return false;
      this.pumpFarm(4); return true;
    }
    if (this.buildQueue?.length) {
      this.jobFlags |= JOB.pumpBuild;
      const end = performance.now() + 4;
      do {
        const o = this.buildQueue.pop(), e = this.makeEntry(o);
        this.entries.set(o.uid,e); this.objGroup.add(e.group); this.addRobot(e);
        if (this.placing?.moveUid === o.uid) e.group.visible = false;
      } while (this.buildQueue.length && performance.now() < end);
      if (!this.buildQueue.length) {
        this.updateStatus(); if (this.ghostSpec) this.applyGhost();
      }
      return true;
    }
    if (!this.cablesLeft) return false;
    if (this.pcCablePending) {
      this.pcCablePending = false; this.syncPcCable(this.game.facObjects(this.facId));
    } else {
      this.pendingCables ??= this.cablePlan(this.game.facObjects(this.facId), this.game.facObjects(this.facId));
      this.pumpCables(this.pendingCables, 4);
    }
    this.jobFlags |= JOB.cables; return true;
  }
  queueFarm(objs) {
    const farm = this.farm, p = this.camera.position, seen = new Set(), counts = new Map(), queue = [], near = [];
    const keys = objs.map(o => this.objKey(o));
    for (const key of keys) counts.set(key, (counts.get(key) || 0) + 1);
    for (let i = 0; i < objs.length; i++) {
      const o = objs[i], key = keys[i], batch = batchDevice(o, counts.get(key));
      const e = this.entries.get(o.uid), record = farm.records.get(o.uid);
      seen.add(o.uid);
      if (e && (e.key === '__anim' && this.install?.uid === o.uid ||
          e.key === key && batch === !!record && e.group.position.x === o.x && e.group.position.z === o.z &&
          e.group.rotation.y === -(o.rot || 0) * Math.PI / 2)) {
        e.obj = o; if (record) record.obj = o;
        continue;
      }
      const list = (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < 64 ? near : queue;
      list.push({ o, key, batch });
    }
    queue.push(...near);
    for (const uid of this.entries.keys()) if (!seen.has(uid)) queue.push({ uid });
    this.buildQueue = queue;
    if (queue.length) farm.cablesDirty = true;
    farm.statusPending = true;
  }
  pumpFarm(ms) {
    const farm = this.farm, queue = this.buildQueue, deadline = performance.now() + ms;
    const building = queue.length > 0;
    if (building) this.jobFlags |= JOB.pumpBuild;
    while (queue.length && performance.now() < deadline) {
      const { o, key, uid, batch } = queue.pop(), id = o?.uid ?? uid;
      let e = this.entries.get(id);
      const record = farm.records.get(id);
      if (record) {
        farm.remove(record); e = null;
      } else if (e && (!o || batch || e.key !== key)) {
        e.group.removeFromParent(); disposeTree(e.group); this.entries.delete(id); farm.details.delete(id); e = null;
      }
      if (!o) { if (this.selected === id) this.select(null); continue; }
      if (batch) {
        farm.add(o, key);
        if (id === this.selected || id === this.placing?.moveUid) this.detailFor(id).group.visible = id !== this.placing?.moveUid;
        continue;
      }
      if (!e) {
        e = this.makeEntry(o); this.objGroup.add(e.group); this.entries.set(id, e); farm.details.set(id, e);
        this.addRobot(e);
      }
      e.obj = o; e.group.position.set(o.x, 0, o.z); e.group.rotation.y = -(o.rot || 0) * Math.PI / 2;
      e.group.visible = this.placing?.moveUid !== id;
    }
    if (building) return;
    if (this.updateFarmDetails(deadline) || farm.dirty) return;
    if (farm.statusPending) {
      farm.statusPending = false; this.updateStatus();
      if (this.ghostSpec && !this.ghost?.parent?.parent) this.applyGhost();
      return;
    }
    if (this.empire) return;
    const p = this.camera.position;
    if (farm.cablesDirty || !farm.cableAnchor || farm.cableAnchor.distanceToSquared(p) > 2.25) {
      farm.cablesDirty = false; (farm.cableAnchor ||= new THREE.Vector3()).copy(p);
      // Auch die nächste Reihe sperrt den Kabelweg, selbst wenn ihre dünnen Kabel schon ausgeblendet sind.
      const trays = this.room.trays?.length;
      const objects = [...this.nearObjects(p.x, p.z, trays ? 8 : 14)];
      const order = [...this.nearObjects(p.x, p.z, 5)].filter(o => trays || farm.details.has(o.uid));
      farm.cablePlan = this.cablePlan(objects, order);
      this.cablesLeft = true;
    }
    if (this.cablesLeft) { this.jobFlags |= JOB.cables; this.pumpCables(farm.cablePlan, Math.max(0, deadline - performance.now())); }
  }
  updateFarmDetails(deadline) {
    const farm = this.farm;
    if (!farm || this.empire) return;
    const updating = farm.dirty || farm.last.distanceToSquared(this.camera.position) >= .20 ** 2;
    farm.update(deadline);
    if (updating) for (const b of farm.batches.values()) {
      if (b.drawnGeometry && b.drawnGeometry !== b.mesh.geometry) this.jobFlags |= JOB.lod;
      b.drawnGeometry = b.mesh.geometry;
    }
    if (!farm.detailsChanged) return;
    farm.detailsChanged = false; this.shadowDirty = true;
    this.jobFlags |= JOB.lod;
    if (!this.room.trays?.length) farm.cablesDirty = true;
    const sm = this.game.summary[this.facId];
    if (sm) this.updateDetailStatus(sm);
    return true;
  }
  // Netzkabel vom Start-PC (Netzteil hinten) zur Steckdosenleiste unterm Schreibtisch: nur mit Netzteil und solange der Turm
  // nahe am Tisch steht und mit der Rückseite dorthin zeigt (sonst lieber kein Kabel als eins quer durch den Raum)
  syncPcCable(objs) {
    const old = this.pcCable; if (old) { old.parent?.remove(old); old.geometry.dispose(); this.pcCable = null; }
    const S = this.room?.strip, o = S && objs.find((q) => q.uid === 1 && q.type === 'tower'), e = o && this.entries.get(o.uid);
    if (!o?.parts?.psu || !e || e.key === '__anim') return;
    const a = -(o.rot || 0) * Math.PI / 2, c = Math.cos(a), sn = Math.sin(a);
    const toW = ([x, y, z]) => [o.x + x * c + z * sn, y, o.z - x * sn + z * c], toL = ([x, y, z]) => { const dx = x - o.x, dz = z - o.z; return [dx * c - dz * sn, y, dx * sn + dz * c]; };
    const local = [[0.05, 0.071, -0.26], [0.05, 0.066, -0.29], [0.05, 0.03, -0.315], [0.05, 0.006, -0.34]]; // aus dem Stecker an der Netzteilbuchse nach hinten auf den Boden
    const f = toW(local[3]), v = S.via, dx = v[0] - f[0], dz = v[2] - f[2], dist = Math.hypot(dx, dz), back = [-sn, -c]; // Rückseite des Turms zeigt nach (−sin a, −cos a)
    if (dist > 1.4 || (back[0] * dx + back[1] * dz) < -0.15 * dist) return;
    const p = S.plug, floor = [];
    for (let i = 1; i <= 3; i++) { const t = i / 4, q = [f[0] + dx * t, 0.006, f[2] + dz * t]; if (objs.some((u) => u !== o && (() => { const r = this.rectOf(u); return q[0] > r.x0 && q[0] < r.x1 && q[2] > r.z0 && q[2] < r.z1; })())) return; floor.push(q); }
    const world = [...floor, v, [p[0] - 0.035, 0.006, 0.13], [p[0] - 0.004, 0.03, 0.1], [p[0], 0.056, 0.082], [p[0], 0.054, p[2] + 0.011]];
    const pts = [...local, ...world.map(toL)].map((q) => new THREE.Vector3(...q)), curve = new THREE.CatmullRomCurve3(pts);
    const geo = mergeGeometries([new THREE.TubeGeometry(curve, Math.min(100, Math.ceil(curve.getLength() / 0.04)), 0.0065, 8), new THREE.BoxGeometry(0.026, 0.018, 0.024).translate(0.05, 0.071, -0.248), new THREE.BoxGeometry(0.026, 0.026, 0.03).translate(...toL([p[0], p[1] + 0.013, p[2]]))]);
    const m = new THREE.Mesh(geo, powerCable()); m.raycast = () => {}; m.receiveShadow = true; e.group.add(m); this.pcCable = m; // beide Stecker gehören zum Kabel
  }
  // Stromkabel frei stehender Geräte treten hinten aus. Laufwege und Türbereiche bleiben frei.
  devExit(o) {
    const def = PLACEABLE[o.type]; if (!def) return null;
    if (def.kind === 'device') return DEV_EXIT[def.look] ? { pts: DEV_EXIT[def.look] } : null;
    if (def.kind === 'rig') {
      if (!o.parts?.psu) return null; // ohne Netzteil kein Netzkabel
      if (o.type === 'tower') return { pts: DEV_EXIT.tower, plug: [0.05, 0.071, -0.248] };
      if (o.type === 'crate') return { pts: DEV_EXIT.crate };
      const px = (def.size[0] - 0.08) / 2 - 0.165; // Kaltgerätebuchse hinten am (ersten) Netzteil des Rahmens
      return { pts: [[px, 0.166, -0.124], [px, 0.168, -0.15], [px, 0.17, -0.2], [px, 0.14, -0.232], [px, 0.07, -0.242], [px, 0.03, -0.246], [px, 0.006, -0.28]], plug: [px, 0.166, -0.13] };
    }
    if (def.kind === 'cooling') return DEV_EXIT[o.type] ? { pts: DEV_EXIT[o.type] } : null;
    return null;
  }
  syncDevCables(objs, budget = Infinity, order = objs) {
    this.pumpCables(this.cablePlan(objs, order), budget);
  }
  cablePlan(objs, order) {
    let key = this.facId + '|' + objs.map(o => `${o.uid}:${o.type}:${o.x}:${o.z}:${o.rot}:${o.parts?.psu ? 1 : 0}`).join(',');
    if (this.farm) key += '|' + order.map(o => o.uid).join(',');
    const trays = this.room.trays;
    if (trays?.length && !this.room.raisedFloor) key += '|' + cableSides(this.quality);
    const rects = new Map(objs.map(o => [o, this.rectOf(o)]));
    const blocked = this.room.blocked.filter(b => !b.walk), walks = this.room.walkways || [];
    const context = { trays, rects, blocked, walks, bounds: { x0: 0, x1: this.def.w, z0: 0, z1: this.def.d } };
    if (!trays?.length) context.obstacles = [...rects.values(), ...blocked, ...walks, ...(this.room.cableBlocked || [])];
    return { key, order, context };
  }
  pumpCables({ key, order, context }, budget) {
    const t0 = performance.now();
    this.cablesLeft = false;
    if (context.trays?.length) {
      this.syncCableBatch(key, order, context, t0 + budget);
      return;
    }
    for (const o of order) {
      const e = this.entries.get(o.uid);
      if (!e || e.key === '__anim' || e.devCableKey === key) continue;
      const ex0 = this.devExit(o);
      const needsCable = ex0 && this.pcCable?.parent !== e.group;
      if (needsCable && performance.now() - t0 > budget) { this.cablesLeft = true; break; }
      if (e.devCable) e.detachCable();
      e.devCableKey = key;
      if (!needsCable) continue;
      const route = this.devCableRoute(o, ex0, context);
      const { all, sock } = this.devCableParts(route, null, context);
      const mesh = this.cableMesh(all);
      if (mesh) {
        mesh.userData.sock = sock;
        mesh.applyMatrix4(route.matrix);
        this.room.root.add(mesh); e.devCable = mesh;
        const group = e.group;
        e.detachCable = () => {
          group.removeEventListener('removed', e.detachCable);
          mesh.removeFromParent(); mesh.geometry.dispose(); e.devCable = null; e.devCableKey = null;
        };
        group.addEventListener('removed', e.detachCable);
        e.devCableKey = key;
      }
    }
  }

  clearCableBatch(keepMesh = false) {
    if (this.devCableMesh && !keepMesh) {
      this.devCableMesh.removeFromParent();
      disposeTree(this.devCableMesh);
      this.devCableMesh = null;
    }
    for (const mesh of this.cableBatch?.segments || []) disposeTree(mesh);
    for (const [g] of this.cableBatch?.parts || []) g.dispose();
    this.cableBatch = null;
  }

  syncCableBatch(key, order, context, deadline) {
    const omit = this.placing?.moveUid, install = this.install?.uid;
    key += `|${omit ?? ''}|${install ?? ''}`;
    if (this.cableBatch?.key !== key) this.clearCableBatch(!!this.farm && !omit && !install);
    if (this.cableBatch?.done || this.buildQueue.length) return;
    if (performance.now() > deadline) { this.cablesLeft = true; return; }
    if (!this.cableBatch) {
      const batch = this.cableBatch = { key, parts: [], risers: 0, rowSizes: [], byUid: {}, rails: [], done: false };
      batch.steps = this.buildCableBatch(order, context, batch, omit, install);
    }
    const batch = this.cableBatch;
    while (performance.now() < deadline) {
      const done = batch.steps.next().done;
      if (this.farm && batch.parts.length && (done || batch.parts.length >= 24)) {
        (batch.segments ||= []).push(this.cableMesh(batch.parts));
        batch.parts = [];
      }
      if (!done) continue;
      let mesh = this.cableMesh(batch.parts);
      if (batch.segments) { mesh = new THREE.Group().add(...batch.segments); batch.segments = null; }
      if (this.devCableMesh) { this.devCableMesh.removeFromParent(); disposeTree(this.devCableMesh); }
      this.devCableMesh = mesh;
      batch.parts = []; batch.steps = null; batch.done = true;
      if (mesh) {
        mesh.name = 'Gerätekabel';
        mesh.userData.risers = batch.risers;
        mesh.userData.rowSizes = batch.rowSizes;
        mesh.userData.byUid = batch.byUid;
        mesh.userData.rails = batch.rails;
        this.room.root.add(mesh);
      }
      return;
    }
    this.cablesLeft = true;
  }

  *buildCableBatch(order, context, batch, omit, install) {
    const routes = [], { rects, bounds, blocked, walks } = context;
    const bodyRects = new Map();
    for (const [o, footprint] of rects) {
      if (o.uid === omit) continue;
      const group = this.entries?.get(o.uid)?.group, bbox = group?.userData.bbox;
      if (bbox) {
        group.updateMatrix();
        const { min, max } = bbox.clone().applyMatrix4(group.matrix);
        bodyRects.set(o, { x0: min.x, x1: max.x, z0: min.z, z1: max.z });
      } else bodyRects.set(o, footprint);
    }
    const obstacles = [...bodyRects.values(), ...blocked, ...walks];
    Object.assign(context, { obstacles, bodyRects });
    for (const o of order) {
      if (o.uid === omit || o.uid === install) continue;
      const ex0 = this.devExit(o);
      if (ex0) routes.push(this.devCableRoute(o, ex0, context));
      yield;
    }
    const taps = new Map();
    if (!this.room.raisedFloor) {
      const candidates = routes.filter(r => !r.path && r.exitClear);
      for (const { start, end, taps: connections } of planCableRows(candidates, obstacles, bounds)) {
        const dx = Math.abs(start[0] - end[0]), dz = Math.abs(start[2] - end[2]);
        const rail = new THREE.BoxGeometry(dx || .08, .04, dz || .08);
        rail.translate((start[0] + end[0]) / 2, .02, (start[2] + end[2]) / 2);
        rail.computeBoundingBox();
        const { min, max } = rail.boundingBox;
        batch.rails.push({ x0: min.x, x1: max.x, z0: min.z, z1: max.z });
        batch.parts.push([rail, M.steel()]);
        batch.parts.push(...this.trayRiser(end, .008, context.trays, context));
        batch.risers++;
        batch.rowSizes.push(connections.size);
        for (const [route, tap] of connections) taps.set(route, tap);
        yield;
      }
    }
    for (const route of routes) {
      const tap = taps.get(route);
      const { all, riser, sock, art: kind } = this.devCableParts(route, tap, context);
      const art = kind || (riser ? 'steig' : tap ? 'schiene' : !route.exitClear ? null
        : this.room.raisedFloor ? 'boden' : sock ? 'dose' : null);
      const floor = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
      for (const [g, material] of all) {
        g.applyMatrix4(route.matrix);
        batch.parts.push([g, material]);
        // Nur den bodennahen Teil messen, auch bei einer Steigleitung.
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) if (p.getY(i) < 1.5) {
          const x = p.getX(i), z = p.getZ(i);
          floor.x0 = Math.min(floor.x0, x); floor.x1 = Math.max(floor.x1, x);
          floor.z0 = Math.min(floor.z0, z); floor.z1 = Math.max(floor.z1, z);
        }
      }
      batch.byUid[route.o.uid] = { art, floor: Number.isFinite(floor.x0) ? floor : null };
      batch.risers += riser;
      yield;
    }
  }

  cableMesh(parts) {
    if (!parts.length) return null;
    const mesh = new THREE.Mesh(vcGeometry(parts), lodMat());
    for (const [g] of parts) g.dispose();
    mesh.raycast = () => {}; mesh.receiveShadow = true;
    return mesh;
  }

  devCableRoute(o, ex0, context) {
    const { trays, rects, bodyRects, obstacles, bounds } = context;
    const ex = ex0.pts;
    const a = -(o.rot || 0) * Math.PI / 2, c = Math.cos(a), sn = Math.sin(a);
    const toW = ([x, y, z]) => [o.x + x * c + z * sn, y, o.z - x * sn + z * c];
    const toL = ([x, y, z]) => { const dx = x - o.x, dz = z - o.z; return [dx * c - dz * sn, y, dx * sn + dz * c]; };
    const f = toW(ex.at(-1)), rect = (bodyRects || rects).get(o);
    const matrix = new THREE.Matrix4().makeRotationY(a).setPosition(o.x, 0, o.z);
    const points = ex.map(toW);
    const stop = obstacles ? points.slice(1).findIndex((p, i) => !clearCable(points[i], p, obstacles, bounds, .005, rect)) : -1;
    const route = { o, ex0, f, toW, toL, rect, matrix, path: null, exitClear: stop < 0, points, stop };
    if (route.exitClear && !this.room.raisedFloor && this.def.h < 5) {
      route.path = this.wallCable(route, context, trays?.length ? 1.6 : 8);
    }
    return route;
  }

  wallCable(route, context, limit, margin = .009) {
    const { f } = route;
    const { w, d } = this.def;
    const doors = this.room.doors || [];
    const walls = [[0, 0, 1, d], [0, w, -1, d], [2, 0, 1, w], [2, d, -1, w]];
    walls.sort(([a, x], [b, z]) => Math.abs(f[a] - x) - Math.abs(f[b] - z));
    let best = null;
    for (const [axis, wall, inward, length] of walls) {
      const along = 2 - axis;
      const atWall = [...f];
      atWall[axis] = wall + inward * .04;
      const targets = this.room.cableOutlets?.filter(p => p[axis] === wall) || [];
      const slot = Math.floor(f[along] / 1.6) * 1.6 + .8;
      const coords = targets.length ? targets.map(p => p[along])
        : [slot, slot - 1.6, slot + 1.6].map(v => THREE.MathUtils.clamp(v, .16, length - .16));
      coords.sort((a, b) => Math.abs(a - f[along]) - Math.abs(b - f[along]));
      for (const v of coords) {
        const end = [...atWall]; end[along] = v;
        const span = Math.abs(f[axis] - atWall[axis]) + Math.abs(v - f[along]);
        if (span > limit || best && span >= best.span || doors.some(({ c, s }) => Math.abs(end[0] - c[0]) < s[0] / 2 + .19 && Math.abs(end[2] - c[2]) < s[2] / 2 + .19)) continue;
        if (!clearFloorCable(f, atWall, route, context, margin) || !clearFloorCable(atWall, end, route, context, margin)) continue;
        const socket = [...end]; socket[axis] = wall + inward * .013; socket[1] = .3;
        best = { pts: [atWall, end], socket, axis, span };
        if (margin < .03) return best;
      }
    }
    return best;
  }

  hallCable(route, context) {
    const { f } = route, { bounds, obstacles, blocked, trays } = context;
    const wall = this.wallCable(route, context, 8, .03);
    let path = wall;
    let fallback;
    // Die Stellplatzsperre reicht weiter als der Stahlpfosten, damit man daran vorbeikommt.
    const cols = blocked.filter(b => b.n === 'an der Säule' || this.facId === 'fjord'
      && b.x1 - b.x0 === 1 && b.z1 - b.z0 === .5 && (b.z0 === bounds.z0 || b.z1 === bounds.z1));
    const clear = (a, b) => clearFloorCable(a, b, route, context, .03);
    const elbow = end => {
      const a = [f[0], .006, end[2]], b = [end[0], .006, f[2]];
      return clear(f, a) && clear(a, end) ? a : clear(f, b) && clear(b, end) ? b : null;
    };
    for (const col of cols) {
      const x = (col.x0 + col.x1) / 2, z = (col.z0 + col.z1) / 2;
      const faces = this.facId === 'fjord' ? [[2, z < this.def.d / 2 ? 1 : -1]] : [[0, 1], [0, -1], [2, 1], [2, -1]];
      for (const [axis, dir] of faces) {
        const face = [x, .006, z]; face[axis] = col[(axis === 0 ? 'x' : 'z') + (dir > 0 ? '1' : '0')] + dir * .04;
        const inset = this.facId === 'fjord' ? .316 : .408;
        const span = Math.abs(f[0] - face[0]) + Math.abs(f[2] - face[2]) + inset;
        const corner = elbow(face);
        if (!corner) continue;
        const foot = [...face]; foot[axis] -= dir * inset;
        const socket = [...foot]; socket[axis] -= dir * .012; socket[1] = .3;
        const via = { pts: [corner, face, foot], socket, axis, span, foot };
        if (span <= 8 && (!path || span < path.span)) path = via;
        if (!fallback || span < fallback.span) fallback = via;
      }
    }
    // Bodentanks liegen in den freien Feldern zwischen den gelben Linien.
    const dz = this.facId === 'halle' ? 5 : 4, offset = this.facId === 'halle' ? 1.5 : 2;
    const gx = Math.floor(f[0] / 6) * 6 + 3, gz = Math.round((f[2] - offset) / dz) * dz + offset;
    for (const x of [gx, gx - 6, gx + 6]) for (const z of [gz, gz - dz, gz + dz]) {
      const tank = [x, .006, z], span = Math.abs(x - f[0]) + Math.abs(z - f[2]);
      if (span > 8 || path && span >= path.span || !clearCable(tank, tank, obstacles, bounds, .09)) continue;
      const corner = elbow(tank);
      if (corner) path = { pts: [corner, tank], tank, span };
    }
    if (!path) {
      if (!fallback) return null;
      const { pts, foot } = fallback;
      return { pts, riser: this.trayRiser(foot, .022, trays) };
    }
    return path;
  }

  devCableParts(route, tap, context) {
    const { o, ex0, toW, toL, rect, matrix, exitClear } = route;
    const { trays, bounds, obstacles } = context, H = this.def.h;
    const hall = H >= 5 && trays?.length && !this.room.raisedFloor;
    let ex = ex0.pts, f = route.f;
    if (hall && !tap) {
      let end = exitClear ? ex.length - 1 : route.stop;
      while (end >= 0 && !clearCable(route.points[end], route.points[end], obstacles, bounds, .03, rect)) end--;
      if (end >= 0 && end < ex.length - 1) {
        const [x, , z] = ex[end];
        ex = [...ex.slice(0, end + 1), [x, .006, z]];
        f = toW(ex.at(-1));
      }
    }
    const path = hall && (exitClear || ex !== ex0.pts) && !tap ? this.hallCable({ ...route, f }, context) : route.path;
    const geos = [], parts = [], local = ex.map((q) => new THREE.Vector3(...q));
    const inv = matrix.clone().invert();
    let riser = 0;
    const tightExit = trays?.length && !this.room.raisedFloor && !tap && !path
      && !clearCable(f, f, obstacles, bounds, .012, rect);
    if (!exitClear && !path || tightExit) {
      // Im engen Spalt direkt aufsteigen, bei Bedarf schon am Stecker.
      if (this.room.raisedFloor || hall || !trays?.length) return { all: [], riser };
      const radius = .007;
      for (let i = exitClear ? route.points.length - 1 : route.stop; i >= 0; i--) {
        const base = route.points[i];
        if (!clearCable(base, base, obstacles, bounds, radius)) continue;
        const all = this.trayRiser(base, radius, trays, context).map(([g, m]) => [g.applyMatrix4(inv), m]);
        if (i > 0) {
          const curve = new THREE.CatmullRomCurve3(local.slice(0, i + 1), false, 'centripetal');
          all.push([new THREE.TubeGeometry(curve, 12, radius, 5), powerCable()]);
        }
        if (ex0.plug) all.push([new THREE.BoxGeometry(.026, .018, .024).translate(...ex0.plug), powerCable()]);
        return { all, riser: 1 };
      }
      return { all: [], riser };
    }
    if (ex0.plug) geos.push(new THREE.BoxGeometry(0.026, 0.018, 0.024).translate(...ex0.plug).deleteAttribute('uv')); // Kaltgerätestecker am Netzteil
    if (tap) {
      const p = new THREE.Vector3(...toL(tap));
      // Nach dem Stecker in einem kurzen Bogen zur Schiene.
      const curve = new THREE.CurvePath();
      curve.add(new THREE.LineCurve3(local[0], local[1]));
      curve.add(new THREE.QuadraticBezierCurve3(local[1], local[2], p));
      geos.push(new THREE.TubeGeometry(curve, 12, .007, 5));
    } else if (path) {
      const { pts, socket, axis, tank } = path;
      if (hall) {
        const lead = new THREE.CatmullRomCurve3(local, false, 'centripetal');
        geos.push(new THREE.TubeGeometry(lead, 12, .0065, 8));
        let a = f, segment = 0;
        for (const b of pts) {
          const dx = Math.abs(b[0] - a[0]), dz = Math.abs(b[2] - a[2]);
          if (dx + dz > .001) {
            const h = .016 + segment++ * .0004;
            const channel = new THREE.BoxGeometry(dx + .06, h, dz + .06).translate((a[0] + b[0]) / 2, h / 2, (a[2] + b[2]) / 2);
            geos.push(channel.applyMatrix4(inv));
          }
          a = b;
        }
        if (tank) parts.push([new THREE.BoxGeometry(.16, .025, .14).translate(tank[0], .013, tank[2]).applyMatrix4(inv), M.darkMetal()]);
        if (path.riser) { riser = 1; parts.push(...path.riser.map(([g, m]) => [g.applyMatrix4(inv), m])); }
      } else {
        const tail = [...pts, [socket[0], .035, socket[2]], [socket[0], .13, socket[2]], [socket[0], .27, socket[2]]];
        local.at(-1).y = .009;
        const curve = new THREE.CatmullRomCurve3([...local, ...tail.map(([x, y, z]) => new THREE.Vector3(...toL([x, Math.max(.009, y), z])))], false, 'centripetal');
        geos.push(new THREE.TubeGeometry(curve, Math.min(100, Math.ceil(curve.getLength() / .055)), .0065, 8));
      }
      if (socket) {
        const sock = new THREE.BoxGeometry(axis === 0 ? .022 : .08, .08, axis === 0 ? .08 : .022);
        parts.push([sock.translate(...socket).applyMatrix4(inv), M.white()]);
        if (hall) {
          const end = pts.at(-1), drop = new THREE.BoxGeometry(.045, .28, .045).translate(end[0], .14, end[2]);
          geos.push(drop.applyMatrix4(inv));
        }
      }
    } else if (this.room.raisedFloor) { // RZ: durch eine Kabeldurchführung direkt hinterm Gerät in den Doppelboden (wie in echten Rechenzentren)
      const [x, , z] = ex.at(-1), drop = toW([x, -.02, z - .07]);
      const dz = clearCable(f, drop, obstacles, bounds, .06, rect) ? .07 : 0;
      const curve = new THREE.CatmullRomCurve3([...local, new THREE.Vector3(x, -.02, z - dz)]);
      geos.push(new THREE.TubeGeometry(curve, 24, .006, 5).deleteAttribute('uv'));
      if (dz || clearCable(f, f, obstacles, bounds, .06, rect)) {
        parts.push([new THREE.BoxGeometry(0.12, 0.008, 0.07).translate(x, 0.004, z - dz).deleteAttribute('uv'), M.black()]); // Bürstenleiste im Bodenfeld
      }
    } else if (trays?.length && !hall) { // Kurze Steigleitung unter der Werkstattdecke
      riser = 1;
      const p1 = ex[1], zb = ex.at(-1)[2], j = ((o.uid * 7919) % 9) * .011;
      const near = [...local.slice(0, 2), new THREE.Vector3(p1[0], p1[1] + 0.02, (p1[2] + zb) / 2), new THREE.Vector3(p1[0], p1[1] + 0.05, zb), new THREE.Vector3(p1[0], p1[1] + 0.3, zb)];
      geos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(near), 16, .007, 5));
      const base = toW(near.at(-1).toArray());
      parts.push(...this.trayRiser(base, .007, trays, context, j).map(([g, m]) => [g.applyMatrix4(inv), m]));
    } else { // keine freie Wand: Kabel endet als Rolle hinter dem Gerät
      local.at(-1).y = .009;
      const [x, , z] = ex.at(-1), curve = new THREE.CatmullRomCurve3([...local, new THREE.Vector3(x, .009, z - .12)]);
      geos.push(new THREE.TubeGeometry(curve, 24, .0065, 8), new THREE.TorusGeometry(.06, .0065, 8, 18).rotateX(Math.PI / 2).translate(x, .009, z - .18));
    }
    return { all: [...geos.map(g => [g, powerCable()]), ...parts], sock: !!path?.socket || parts.length > 0, riser,
      art: hall && path && !riser ? 'boden' : null };
  }

  trayRiser(base, radius, trays, context, offset = 0) {
    const [x, y, z] = base, channel = radius >= .02;
    const tray = trays.reduce((a, b) => Math.abs(z - a.z) <= Math.abs(z - b.z) ? a : b);
    const tx = THREE.MathUtils.clamp(x + offset, tray.x0 + .08, tray.x1 - .08);
    const cable = [], up = new THREE.Vector3(0, 1, 0);
    const steel = M.steel(), jacket = powerCable();
    if (!channel) {
      const start = new THREE.Vector3(...base), end = new THREE.Vector3(tx, tray.y - .12, tray.z);
      const clear = p => clearCable(base, p.toArray(), context.obstacles, context.bounds, radius);
      const seitlich = Math.hypot(tx - x, tray.z - z);
      const lotGrenze = (end.y - y) * Math.tan(Math.PI / 9);
      const abzweig = seitlich > lotGrenze || (context && !clear(end));
      if (abzweig) { end.x = x; end.z = z; }
      cable.push([new THREE.BoxGeometry(.14, .10, .12).translate(end.x, tray.y - .072, end.z), M.offwhite()]);
      if (abzweig) {
        // Der waagerechte Abzweig trägt die Dose über dem Geräteanschluss.
        const schiene = new THREE.BoxGeometry(seitlich + .06, .04, .055)
          .rotateY(-Math.atan2(tray.z - z, tx - x)).translate((x + tx) / 2, tray.y - .046, (z + tray.z) / 2);
        cable.push([schiene, steel]);
      }
      const quer = abzweig || seitlich < .001 ? new THREE.Vector3(x < this.def.w / 2 ? 1 : -1, 0, 0)
        : new THREE.Vector3(z - tray.z, 0, tx - x).divideScalar(seitlich);
      const auslenkung = Math.min(.04, Math.sqrt(Math.max(0, lotGrenze ** 2 - (abzweig ? 0 : seitlich ** 2))) / 4);
      const mitte = start.clone().lerp(end, .5), control = mitte.clone().addScaledVector(quer, 2 * auslenkung);
      // Gerade, wenn im Gerätespalt kein Platz für den Bogen ist.
      if (context && !clear(control)) control.copy(mitte);
      const sides = cableSides(this.quality);
      const curve = new THREE.QuadraticBezierCurve3(start, control, end);
      cable.push([new THREE.TubeGeometry(curve, abzweig && sides === 4 ? 4 : 6, radius, sides), jacket]);
      if (context) {
        // Die Leitung liegt in der Wanne. Nur das letzte Stück bis zur Wand ist sichtbar.
        const left = tx < this.def.w / 2, key = tray.z + '/' + left;
        const feeds = context.trayFeeds ||= new Set();
        if (!feeds.has(key)) {
          feeds.add(key);
          cable.push(...this.trayWallFeed(tray, left));
        }
      }
      return cable;
    }
    // Starres Schutzrohr nur am bereits ermittelten Säulenfuß.
    const runY = tray.y - .072;
    cable.push([new THREE.BoxGeometry(.14, .10, .12).translate(x, runY, z), M.offwhite()]);
    const points = [base, [x, runY, z], [tx, runY, z], [tx, runY, tray.z]];
    for (const t of [.18, .5, .82])
      cable.push([new THREE.BoxGeometry(.054, .022, .054).translate(x, y + (runY - y) * t, z), steel]);
    for (let i = 1; i < points.length; i++) {
      const a = new THREE.Vector3(...points[i - 1]), b = new THREE.Vector3(...points[i]);
      const axis = b.clone().sub(a), length = axis.length();
      if (length < 1e-4) continue;
      const q = new THREE.Quaternion().setFromUnitVectors(up, axis.normalize());
      const m = new THREE.Matrix4().makeRotationFromQuaternion(q).setPosition(a.lerp(b, .5));
      const geo = new THREE.BoxGeometry(2 * radius, length + radius, 2 * radius);
      cable.push([geo.applyMatrix4(m), M.darkMetal()]);
    }
    return cable;
  }

  trayWallFeed(tray, left) {
    const wall = left ? 0 : this.def.w, edge = left ? tray.x0 : tray.x1, y = tray.y + .017;
    const steel = M.steel();
    const parts = [[new THREE.BoxGeometry(Math.abs(edge - wall) + .044, .044, .044)
      .translate((edge + wall) / 2, y, tray.z), steel]];
    const side = this.room.walls?.find(w => w.name === (left ? 'left' : 'right'))?.group;
    if (side) {
      side.updateWorldMatrix(true, true);
      const ray = new THREE.Raycaster(new THREE.Vector3(edge, y, tray.z), new THREE.Vector3(left ? -1 : 1, 0, 0));
      if (!ray.intersectObject(side, true).length) {
        // In der Laibung bis an die Unterkante des Sturzes führen.
        ray.ray.origin.x = wall + (left ? -.012 : .012); ray.ray.direction.set(0, 1, 0);
        const lintel = ray.intersectObject(side, true)[0];
        if (lintel) parts.push([new THREE.BoxGeometry(.044, lintel.distance + .022, .044)
          .translate(ray.ray.origin.x, y + lintel.distance / 2, tray.z), steel]);
      }
    }
    return parts;
  }
  updateStatus() {
    const sm = this.game.summary[this.facId]; if (!sm) return;
    this.jobFlags |= JOB.status;
    this.deviceLights?.sync(this,sm);
    this.farm?.status(sm);
    this.updateDetailStatus(sm);
    if (this.selected) this.refreshSelBox();
    this.syncPeople();
    if (this.heatMode) this.updateHeat();
    this.updateSolar(); this.updateSeason();
    this.syncParcels();
    const now = performance.now(); if (now - (this._thumbAt || 0) > 2500) { this._thumbAt = now; this.prepThumbs(); }
  }
  updateDetailStatus(sm) {
    // Große Hallen: ein Symbol je 2,5-m-Feld, am Gerät mit dem schlimmsten Zustand (sonst schwebt über vollen Rack-Reihen eine Wolke aus Symbolen)
    const PRI = { power: 5, broken: 4, warn: 3, empty: 2, sleep: 1 }, cells = this.def.w * this.def.d > 150 ? new Map() : null;
    this.betrieb.syncBox(sm.circuits); this.betrieb.updateHotLights(sm);
    const details = this.farm?.details || this.entries;
    this.runningDevice = false;
    for (const [uid, e] of details) {
      const a = sm.per.get(uid); const def = PLACEABLE[e.obj.type];
      let icon = null;
      if (sm.tripped && def.kind !== 'decor') icon = 'power';
      else if (a?.status === 'broken' || a?.status === 'partial') icon = 'broken';
      else if (a?.status === 'incomplete' || a?.status === 'psu' || a?.status === 'noos' || a?.status === 'nobit' || a?.psuOff) icon = 'warn'; // noos/nobit: Betriebssystem bzw. Bitstream fehlt (Fähigkeiten)
      else if (a?.status === 'empty') icon = 'empty';
      else if (e.obj.type === 'tower' && e.obj.parts && !this.game.s.flags.miningStarted) icon = null; // dafür gibt es den Zielhinweis am Objekt
      else if (a?.status === 'off' && e.obj.parts && !this.game.pcReady(e.obj)) icon = 'empty';
      else if (a?.status === 'idle' || a?.status === 'full' || a?.status === 'off') icon = 'sleep';
      e.running = !sm.tripped && a && a.watt > 0;
      if (e.running) this.runningDevice = true;
      this.betrieb.status(e, a, sm);
      let show = !!icon && this.mode !== 'title' && !(this.focus && this.focusUid === uid);
      if (show && cells) { const k = Math.floor(e.obj.x / 2.5) + ',' + Math.floor(e.obj.z / 2.5), c = cells.get(k); if (!c || PRI[icon] > c.p) { if (c) c.e.statusVisible = false; cells.set(k, { e, p: PRI[icon] }); } else show = false; }
      e.statusVisible = show;
      if (icon) { e.sprite.material = this.statusMaterial(icon); const bb = e.group.userData.bbox; e.sprite.position.set(0, (bb ? bb.max.y : 1) + (e.obj.type === 'tower' ? 0.1 : 0.22), 0); }
    }
    this.betrieb.updateMarkers();
    // Glimmen in laufenden Tower-PCs (fester Pool, keine neuen Lichter pro Gerät)
    if (this.deviceLights) this.deviceLights.neighbors(this,details,sm);
    else { let i = 0; for (const e of details.values()) { if (i >= this.towerLights.length) break; if (e.obj.type !== 'tower' || !e.running) continue; const l = this.towerLights[i++]; l.position.set(e.group.position.x, 0.34, e.group.position.z); l.intensity = 0.35; } for (; i < this.towerLights.length; i++) this.towerLights[i].intensity = 0; }
  }

  // ---------- Auswahl ----------
  // Nahansicht beim PC-Zusammenbau: Kamera fährt an die Glasseite des Gehäuses
  focusObject(uid) {
    if (this.farm && uid !== this.focusUid) this.farm.dirty = true;
    this.detailFor(uid);
    const e = uid && (uid === 'papa' ? this.papaEntry : this.entries.get(uid)); // 'papa': Papas Miner auf der Werkbank (world/papa.js)
    this.focusUid = e ? uid : null;
    this.room?.root.traverse((m) => { if (m.userData.focusHide) m.visible = !e; });
    if (!e) { this.focus = null; this.updateStatus(); return; }
    const o = e.obj, rot = -(o.rot || 0) * Math.PI / 2, rotV = (x, y, z) => new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot).add(new THREE.Vector3(o.x, o.y || 0, o.z));
    const pos = rotV(0.62, 0.6, 0.45), look = rotV(0, 0.26, 0);
    const right = new THREE.Vector3().subVectors(look, pos).cross(new THREE.Vector3(0, 1, 0)).normalize();
    look.addScaledVector(right, 0.12);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, look, new THREE.Vector3(0, 1, 0)));
    this.focus = { pos, q, light: rotV(0.4, 0.55, 0.12) };
    if (!this.focusLight) { this.focusLight = new THREE.PointLight(0xfff2df, 0, 0.75, 1.6); this.scene.add(this.focusLight); }
    this.betrieb.updateMarkers();
  }
  // Einbau-Animation: das neue Teil gleitet von der offenen Seite ins Gehäuse und rastet ein
  animateInstall(uid, type) {
    this.detailFor(uid);
    const e = this.entries.get(uid), o = e?.obj; if (!e || !o?.parts) return;
    const p = o.parts, without = { ...p, gpus: [...(p.gpus || [])] };
    if (type === 'gpu') without.gpus.pop(); else without[type] = null;
    const base = objectModel({ ...o, parts: without }); base.traverse((m) => { m.userData.uid = uid; });
    const part = rigPartModel(o, type); part.traverse((m) => { m.castShadow = true; m.userData.uid = uid; });
    base.add(part); base.add(e.sprite);
    this.objGroup.remove(e.group); disposeTree(e.group); e.group = base; e.key = '__anim'; this.objGroup.add(base);
    base.position.set(o.x, 0, o.z); base.rotation.y = -o.rot * Math.PI / 2;
    this.install = { uid, part, t: 0 }; this.updateInstall(0);
    if (this.outline && this.selected === uid) this.outline.selectedObjects = [base];
  }
  updateInstall(dt) {
    const a = this.install; if (!a) return;
    a.t += dt; const k = Math.min(1, a.t / 0.58), c1 = 1.70158, c3 = c1 + 1, eb = 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
    a.part.position.set(Math.max(0, 1 - eb) * 0.24, (1 - k) * (1 - k) * 0.03, 0);
    const pk = Math.max(0, Math.min(1, (a.t - 0.46) / 0.2)); a.part.scale.setScalar(1 + 0.01 * Math.sin(pk * Math.PI));
    if (k >= 1 && !a.snapped) { a.snapped = true; this.onSnap?.(a.uid); }
    if (a.t > 0.76) { this.install = null; const e = this.entries.get(a.uid); if (e) e.key = null; this.syncObjects(); if (this.selected === a.uid) this.refreshSelBox(); this.onInstalled?.(a.uid); }
  }
  // Halbtransparente Vorschau: hier kommt das Teil hin
  papaInstall(type) { papaInstall(this, type); } // Netzteil gleitet in Papas Miner
  ghostPart(uid, type, id) { this.ghostSpec = uid && type && id ? { uid, type, id } : null; this.applyGhost(); }
  applyGhost() {
    if (this.ghost) { this.ghost.parent?.remove(this.ghost); disposeTree(this.ghost); this.ghost = null; } // Kanten-Geometrien freigeben
    const sp = this.ghostSpec, e = sp && this.entries.get(sp.uid); if (!e?.obj?.parts || e.key === '__anim') return;
    const p = e.obj.parts, parts = { ...p, gpus: [...(p.gpus || [])] };
    if (sp.type === 'gpu') parts.gpus.push(sp.id); else parts[sp.type] = sp.id;
    const g = rigPartModel({ ...e.obj, parts }, sp.type);
    if (!this.ghostMat) { this.ghostMat = new THREE.MeshBasicMaterial({ color: 0x9fe8bd, transparent: true, opacity: 0.14, depthWrite: false }); this.ghostMat.userData.shared = true; }
    if (!this.ghostLine) { this.ghostLine = new THREE.LineBasicMaterial({ color: 0x9fe8bd, transparent: true, opacity: 0.72, depthWrite: false }); this.ghostLine.userData.shared = true; }
    const edges = [];
    g.traverse((m) => { if (m.isMesh) { m.material = this.ghostMat; m.castShadow = false; m.raycast = () => {}; if (m.geometry.attributes.position.count < 4000) { const l = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 80), this.ghostLine); l.raycast = () => {}; edges.push([m, l]); } } });
    for (const [m, l] of edges) m.add(l);
    this.ghost = g; e.group.add(g);
  }
  // Weltpunkt → Bildschirmposition (für Hinweise am Objekt)
  toScreen(x, y, z, out = {}) {
    const cam = this.camera; cam.updateMatrixWorld(); tmpV.set(x,y,z);
    const dist = cam.position.distanceTo(tmpV);
    tmpV.applyMatrix4(cam.matrixWorldInverse);
    const front = tmpV.z < -.1, side = tmpV.x < 0 ? -1 : 1;
    tmpV.applyMatrix4(cam.projectionMatrix);
    const sx = (tmpV.x + 1) / 2 * innerWidth, sy = (1 - tmpV.y) / 2 * innerHeight;
    out.x = sx; out.y = sy; out.dist = dist; out.front = front; out.side = side;
    out.on = front && sx > 40 && sx < innerWidth-40 && sy > 60 && sy < innerHeight-40;
    return out;
  }
  // Taschenlampe passt sich der Entfernung an: nahe Wände überstrahlen nicht
  updateLamp(dt) {
    const vm = this.vm; if (!vm?.lampOn || !this.room) return;
    if (!this._lampRay) { this._lampRay = new THREE.Raycaster(); this._lampRay.far = 8; this._lampD = 3; this._lampN = 0; }
    if ((this._lampN = (this._lampN + 1) % 5) === 0) {
      this._lampRay.setFromCamera({ x: 0, y: 0 }, this.camera);
      const hit = this._lampRay.intersectObjects(this.hoff && this.house ? [this.room.root, this.house.occ] : [this.room.root], true).sort((a, b) => a.distance - b.distance).find((h) => h.object.visible && !h.object.isPoints && (h.object.material?.visible !== false || h.object.userData.occ));
      this._lampD = hit ? hit.distance : 6;
    }
    this._lampDs = (this._lampDs ?? this._lampD) + (this._lampD - (this._lampDs ?? this._lampD)) * Math.min(1, dt * 6);
    vm.lamp.intensity = 16 * Math.max(0.08, Math.min(1, Math.pow(this._lampDs / 3.2, 1.6)));
  }
  updateDusty(dt) {
    if (!this.dusty) return;
    // dunkler, staubiger Keller: weniger Umgebungslicht (updateZone: AMB.dusty), flackernde Birne
    const L = this.roomLights?.[0];
    if (L) {
      const f = Math.sin(this.t * 23) * Math.sin(this.t * 7.3) > .82 ? .3 : 1;
      L.intensity *= f;
      if (this.accentCount) this.roomLights[this.roomLights.length - this.accentCount].intensity *= f;
      if (this.dustBulb) this.dustBulb.material.emissiveIntensity = .82 * f * this.pw;
      this.room.bulbGlows[0].material.opacity = .46 * f * this.pw;
    }
    if (this.dustPts?.visible) { const a = this.dustPts.geometry.attributes.position, h = this.def.h; for (let i = 0; i < a.count; i++) { let y = a.getY(i) + Math.sin(this.t * 0.4 + i) * dt * 0.02 - dt * 0.006; if (y < 0.15) y = h - 0.3; a.setY(i, y); a.setX(i, a.getX(i) + Math.cos(this.t * 0.3 + i * 1.7) * dt * 0.01); } a.needsUpdate = true; }
  }
  // Herumliegende Teile im Zimmer (leuchten, bis man sie aufhebt)
  syncLoose() {
    if (!this.looseGroup) { this.looseGroup = new THREE.Group(); this.scene.add(this.looseGroup); }
    const s = this.game.s, spots = this.room?.looseSpots, want = spots && s?.loose ? Object.keys(s.loose).filter((t) => spots[t]) : [];
    this.looseItems ||= {};
    // Raum ohne Fundstellen (Wohnung beim Gang über die Treppe): Teile nur ausblenden, nicht neu modellieren
    if (!spots && this.hoff && s?.loose && Object.keys(s.loose).length) {
      this.looseGroup.visible = false; this.looseGlow = []; this.updateZielUmriss(); return;
    }
    for (const [t, g] of Object.entries(this.looseItems)) if (!want.includes(t) && !g.userData.flying) { this.looseGroup.remove(g); if (g.userData.haloMesh) { this.looseGroup.remove(g.userData.haloMesh); disposeTree(g.userData.haloMesh); } disposeTree(g); delete this.looseItems[t]; }
    for (const t of want) {
      if (this.looseItems[t]) continue;
      const [x, y, z, ry] = spots[t], g = loosePartModel(t, s.loose[t]);
      { const bb = new THREE.Box3().setFromObject(g), sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3()); // größere, unsichtbare Trefferfläche fürs Fadenkreuz
        const hit = new THREE.Mesh(new THREE.BoxGeometry(sz.x + 0.12, sz.y + 0.1, sz.z + 0.12), this.hitMat()); hit.position.copy(c); g.add(hit); g.userData.zielY = c.y; }
      g.position.set(x, y, z); g.rotation.y = ry; g.traverse((m) => { m.userData.loose = t; if (m.isMesh && m.material.visible) { m.castShadow = true; } });
      // Weicher Lichtfleck flach auf der Ablagefläche (kein zur Kamera gedrehtes Sprite mit harten Schnittkanten)
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: this.haloTex(), color: 0xffb547, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 }));
      halo.rotation.x = -Math.PI / 2; halo.position.set(x, y + 0.004, z); halo.raycast = () => {}; halo.renderOrder = 2; this.looseGroup.add(halo); g.userData.haloMesh = halo; g.userData.y0 = y;
      this.looseGroup.add(g); this.looseItems[t] = g;
    }
    this.looseGlow = Object.values(this.looseItems).filter((g) => !g.userData.flying);
    this.looseGroup.visible = this.mode !== 'title';
    this.updateZielUmriss();
  }
  hitMat() { if (!this._hitMat) { this._hitMat = new THREE.MeshBasicMaterial({ visible: false }); this._hitMat.userData.shared = true; } return this._hitMat; }
  haloTex() {
    if (this._halo) return this._halo; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,220,150,.9)'); gr.addColorStop(0.35, 'rgba(255,180,70,.35)'); gr.addColorStop(1, 'rgba(255,160,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    this._halo = new THREE.CanvasTexture(c); this._halo.colorSpace = THREE.SRGBColorSpace; this._halo.userData.shared = true; return this._halo;
  }
  // Aufheben: das Teil fliegt kurz zur Kamera und verschwindet
  pickupFx(t) {
    const g = this.looseItems?.[t]; if (!g) return; g.userData.flying = 0.001; g.traverse((m) => { if (m.isMesh) m.raycast = () => {}; }); this.aimLockUntil = this.t + 0.4; this.syncLoose();
  }
  updateLoose(dt) {
    if (!this.looseItems) return;
    for (const t in this.looseItems) {
      const g = this.looseItems[t];
      const h = g.userData.haloMesh; if (h) h.material.opacity = g.userData.flying ? 0 :  (t === this.markLoose ? 0.16 : 0.06) + (t === this.markLoose ? 0.03 : 0.02) * Math.sin(this.t * 2.4 + g.position.x * 3);
      if (g.userData.flying) {
        const f = (g.userData.flying += dt), k = Math.min(1, f / 0.42), tgt = this.camera.getWorldDirection(tmpV).multiplyScalar(.3).add(this.camera.position);
        tgt.y -= .45;
        g.position.lerp(tgt, k * 0.35); g.scale.setScalar(Math.max(0.001, 1 - 1.6 * k)); g.rotation.y += dt * 6;
        if (k >= 1) { this.looseGroup.remove(g); if (g.userData.haloMesh) { this.looseGroup.remove(g.userData.haloMesh); disposeTree(g.userData.haloMesh); } disposeTree(g); delete this.looseItems[t]; }
      }
    }
  }
  // ---------- Fundstücke (Erinnerungsstücke) ----------
  // Liegen dezent herum: schwacher Lichtfleck, ab und zu ein Funkeln – im Kegel der Taschenlampe deutlicher
  syncKeep() {
    if (!this.room || !this.game.s) return;
    if (!this.keepGroup) { this.keepGroup = new THREE.Group(); this.scene.add(this.keepGroup); }
    const list = keepsakesAt(this.game.s, this.facId), want = list.map((k) => k.id);
    this.keepItems ||= {};
    for (const [id, g] of Object.entries(this.keepItems)) if ((!want.includes(id) || g.userData.fac !== this.facId) && !g.userData.flying) this.dropKeep(id);
    for (const k of list) {
      if (this.keepItems[k.id]) continue;
      const [x, y, z, ry] = k.spot, g = keepsakeModel(k.id);
      // Trefferfläche etwas größer als das kleine Modell (unsichtbar)
      const bb = new THREE.Box3().setFromObject(g), sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
      const hit = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.22, sz.x + 0.08), Math.max(0.12, sz.y + 0.06), Math.max(0.22, sz.z + 0.08)), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.copy(c); g.add(hit);
      g.position.set(x, y, z); g.rotation.y = ry;
      g.traverse((m) => { m.userData.keep = k.id; if (m.isMesh && m !== hit) { m.castShadow = true; m.receiveShadow = true; } });
      // Jedes Fundstück pulsiert für sich. Beim nächsten Besuch bleiben seine beiden Shader warm.
      const cache = this.keepMaterials ||= {};
      const mats = cache[k.id] ||= {
        halo:new THREE.MeshBasicMaterial({ map:this.haloTex(), color:0xffe0a8, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, polygonOffset:true, polygonOffsetFactor:-4 }),
        glint:new THREE.SpriteMaterial({ map:this.glintTex(), color:0xfff3d6, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending }),
      };
      mats.halo.userData.shared = mats.glint.userData.shared = true;
      mats.halo.opacity = 0.03; mats.glint.opacity = 0;
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), mats.halo);
      halo.rotation.x = -Math.PI / 2; halo.position.set(x, y + 0.004, z); halo.raycast = () => {}; halo.renderOrder = 2;
      const glint = new THREE.Sprite(mats.glint);
      glint.position.set(x + Math.cos(ry) * sz.x * 0.25, y + sz.y + 0.02, z - Math.sin(ry) * sz.x * 0.25); glint.raycast = () => {}; glint.renderOrder = 3; glint.scale.set(0.05, 0.05, 1);
      Object.assign(g.userData, { fac: this.facId, halo, glint, phase: (x * 7.3 + z * 3.1) % 6.28, lit: 0 });
      this.keepGroup.add(g, halo, glint); this.keepItems[k.id] = g;
    }
  }
  dropKeep(id) { const g = this.keepItems?.[id]; if (!g) return; const { halo, glint } = g.userData; this.keepGroup.remove(g, halo, glint); disposeTree(g); disposeTree(halo); disposeTree(glint); delete this.keepItems[id]; } // samt Lichtfleck und Funkeln freigeben (sonst bleibt pro Standortwechsel Geometrie im GPU-Speicher)
  glintTex() {
    if (this._glint) return this._glint; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 12); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(255,248,225,.9)'; for (const [w, h] of [[30, 2.2], [2.2, 30]]) { g.beginPath(); g.ellipse(32, 32, w, h, 0, 0, 7); g.fill(); }
    this._glint = new THREE.CanvasTexture(c); this._glint.colorSpace = THREE.SRGBColorSpace; this._glint.userData.shared = true; return this._glint;
  }
  // Aufheben: wie die PC-Teile kurz zur Kamera fliegen lassen
  keepFx(id) {
    const g = this.keepItems?.[id]; if (!g) return; g.userData.flying = 0.001; g.traverse((m) => { if (m.isMesh) m.raycast = () => {}; }); this.aimLockUntil = this.t + 0.4;
    g.userData.halo.visible = g.userData.glint.visible = false;
  }
  updateKeep(dt) {
    if (!this.keepGroup) return;
    this.keepGroup.visible = this.mode !== 'title' && !this.empire;
    const cam = this.camera, fwd = cam.getWorldDirection(this._kf ||= new THREE.Vector3()), d = (this._kd ||= new THREE.Vector3()), lamp = !!this.vm?.lampOn;
    for (const id in this.keepItems) {
      const g = this.keepItems[id];
      const u = g.userData;
      if (u.flying) {
        const f = (u.flying += dt), k = Math.min(1, f / 0.42), tgt = tmpV.copy(cam.position).addScaledVector(fwd,.3);
        tgt.y -= .45;
        g.position.lerp(tgt, k * 0.35); g.scale.setScalar(Math.max(0.001, 1 - 1.6 * k)); g.rotation.y += dt * 6;
        if (k >= 1) this.dropKeep(id);
        continue;
      }
      let lit = 0;
      if (lamp) { d.subVectors(g.position, cam.position); const dist = d.length(), cos = d.normalize().dot(fwd); if (dist < 7 && cos > 0.94) lit = Math.min(1, (cos - 0.94) / 0.04) * Math.min(1, (7 - dist) / 2); }
      u.lit += (lit - u.lit) * Math.min(1, dt * 5);
      const aimed = this.aim?.keep === id, ph = this.t * (0.85 + 0.9 * u.lit) + u.phase, tw = Math.pow(Math.max(0, Math.sin(ph)), 16);
      u.halo.material.opacity = 0.022 + 0.01 * Math.sin(this.t * 1.7 + u.phase) + 0.07 * u.lit + (aimed ? 0.03 : 0);
      u.glint.material.opacity = Math.min(1, tw * (0.3 + 0.7 * u.lit) + (aimed ? 0.12 : 0)); u.glint.material.rotation = ph * 0.5;
      const sc = 0.035 + 0.05 * tw + 0.025 * u.lit; u.glint.scale.set(sc, sc, 1);
    }
  }
  keepThumb(id) { return this.thumbnail('keep:' + id, () => keepsakeModel(id, true)); }
  // Erstes Einschalten: Lüfter laufen hoch, der Monitor bootet den Miner
  powerOn(uid) {
    const e = this.entries.get(uid); if (e) e.spinK = 0;
    this.bootPending = true; this.powerT = this.t; this.screensDirty = true; this.pulse(uid); const e2 = this.entries.get(uid), bb = e2?.group.userData.bbox; if (e2 && !this.focus) this.coinBurst(new THREE.Vector3(e2.group.position.x, (bb ? bb.max.y : 0.5) + 0.1, e2.group.position.z), 6);
  }
  // Kamera zum Monitor (Miner bootet). opt.page: Börse auf dem Monitor (Market.atPc) – Bildschirm füllt die Sicht, die Seite liegt als HTML darauf
  focusMonitor(opt = null) {
    const pr = this.room?.props?.find((p) => p.action === 'market'); if (!pr) return null;
    if (opt?.page) {
      const P = monitorPose(this, opt.top || 0); if (!P) return null;
      this.focus = { pos: P.pos, q: P.q, look: P.look, page: true, sc: P.sc, seat: P.seat, light: P.look.clone().add(new THREE.Vector3(0.3, 0.25, 0.45)) }; this.focusUid = null;
      if (!this.focusLight) { this.focusLight = new THREE.PointLight(0xfff2df, 0, 0.75, 1.6); this.scene.add(this.focusLight); }
      return P;
    }
    const pos = new THREE.Vector3(pr.c[0] + 0.18, pr.c[1] + 0.05, pr.c[2] + 0.62), look = new THREE.Vector3(pr.c[0] + 0.05, pr.c[1], pr.c[2]);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, look, new THREE.Vector3(0, 1, 0)));
    this.focus = { pos, q, light: new THREE.Vector3(pr.c[0] + 0.4, pr.c[1] + 0.15, pr.c[2] + 0.5) }; this.focusUid = null;
    if (this.bootPending) { this.bootT = this.t; this.bootPending = false; this.screensDirty = true; }
    if (!this.focusLight) { this.focusLight = new THREE.PointLight(0xfff2df, 0, 0.75, 1.6); this.scene.add(this.focusLight); }
  }
  monitorPage(el, tick) { (this.monOverlay ||= new MonitorOverlay(this)).attach(el, tick); }
  select(uid) {
    if (this.farm && uid !== this.selected) this.farm.dirty = true;
    this.detailFor(uid);
    this.selected = uid; this.refreshSelBox();
    this.onSelect?.(uid);
  }
  refreshSelBox() {
    const e = this.selected && this.entries.get(this.selected);
    this.selBox.visible = false;
    if (this.outline) this.outline.selectedObjects = e ? [e.group] : [];
    if (!e) return;
  }

  // Raum-Hindernisse eines Standorts (auch nicht geladener): einmal bauen, merken, Meshes wieder freigeben
  roomOpt(id) { return { home: id === 'werkstatt' && !!this.game.homeOut?.() }; } // Werkstatt nach dem Umzug: Feldbett und Schreibtisch
  roomLayout(id) {
    const c = (this._layouts ||= {}); if (c[id]) return c[id];
    if (id === this.facId && this.room && !this.dusty) return (c[id] = { blocked: [...this.room.blocked], doors: this.room.doors || [], spawn: this.room.spawn });
    const room = buildRoom(FACILITY[id], this.roomOpt(id)); const L = { blocked: [...room.blocked], doors: room.doors || [], spawn: room.spawn }; disposeTree(room.root);
    return (c[id] = L);
  }

  // ---------- Bauen ----------
  startPlacement(type, moveUid = null, template = null) {
    this.cancelPlacement();
    this.detailFor(moveUid);
    const def = PLACEABLE[type];
    const src = moveUid ? this.game.findObj(moveUid) : template ? template : { type, parts: def.kind === 'rig' ? { mobo: null, cpu: null, psu: null, gpus: [] } : undefined, items: def.kind === 'holder' ? [] : undefined };
    const model = objectModel(src), ghost = this.betrieb.makeGhost(model); disposeTree(model);
    this.scene.add(ghost);
    this.vm.setTablet(moveUid ? 'Verschieben: ' + def.name : def.name);
    let rot = src.rot ?? 0;
    if (!moveUid && type === 'lastwaechter') rot = -Math.round(this.player.yaw / (Math.PI / 2)) & 3;
    this.placing = { type, def, ghost, rot, moveUid, template, valid: false, x: 0, z: 0 };
    if (moveUid) {
      const e = this.entries.get(moveUid); if (e) e.group.visible = false;
      if (this.room.trays?.length) this.cablesLeft = true;
      this.betrieb.updateMarkers();
    }
    this.gridHelper.visible = true; this.footprint.visible = true;
    this.updateAim();
    this.betrieb.beginPlacement(this.placing);
    this.onPlacing?.(true);
  }
  cancelPlacement() {
    if (!this.placing) return;
    this.scene.remove(this.placing.ghost); disposeTree(this.placing.ghost);
    if (this.placing.moveUid) {
      const e = this.entries.get(this.placing.moveUid); if (e) e.group.visible = true;
      if (this.room.trays?.length) this.cablesLeft = true;
      this.betrieb.updateMarkers();
    }
    const old = this.placing; this.placing = null; this.betrieb.endPlacement(old);
    if (this.farm && old.moveUid) this.farm.dirty = true;
    this.gridHelper.visible = false; this.footprint.visible = false;
    this.setPlaceWhy(null);
    this.onPlacing?.(false);
  }
  footprintOf(def, rot) { const [w, d] = def.size; return rot % 2 ? [d, w] : [w, d]; }
  rectOf(o) { const def = PLACEABLE[o.type]; const [w, d] = this.footprintOf(def, o.rot); return { x0: o.x - w / 2, x1: o.x + w / 2, z0: o.z - d / 2, z1: o.z + d / 2 }; }
  canPlace(def, x, z, rot, ignoreUid) { return !this.placeReason(def, x, z, rot, ignoreUid); }
  // Warum der Platz rot ist (null = frei): steht am Geist in der Hinweiszeile (UI über onPlaceWhy)
  placeReason(def, x, z, rot, ignoreUid) {
    const [w, d] = this.footprintOf(def, rot); const e = 0.001;
    if (this.hoff && (!this.playerInRoom() || this.game.s.current !== this.facId)) return 'Hier nicht'; // im Treppenhaus wird nicht gebaut
    const r = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 };
    if (r.x0 < -e || r.z0 < -e || r.x1 > this.def.w + e || r.z1 > this.def.d + e) return 'Hier nicht';
    const hit = (a) => a.x0 < r.x1 - e && a.x1 > r.x0 + e && a.z0 < r.z1 - e && a.z1 > r.z0 + e;
    if (this.deviceObstacle(x, z, Math.hypot(w, d) / 2, hit, ignoreUid)) return 'Belegt';
    const b = this.room.blocked.find(hit); if (b) return b.n && !b.walk ? 'Zu nah ' + b.n : 'Kein Stellplatz';
    if (this.drops.size && this.dropRects().some((q) => Math.abs(q.y) < 0.3 && hit(q))) return 'Da steht ein Karton'; // abgestellter Karton (Paket tragen)
    if (!this.placing?.template?.stock && this.game.crateRects?.(this.facId).some(hit)) return 'Zu nah an den Umzugskisten'; // Umzugskisten stehen im Weg (beim Auspacken nicht)
    return this.game.spotWhy?.(def, this.facId, r, rot, ignoreUid) || null; // Fensterabluft nur am Fenster, Hydro-Miner nur mit Kühlwasser (src/sim/skills_strom.js)
  }
  setPlaceWhy(why) { why ||= null; if (why === this.placeWhy) return; this.placeWhy = why; this.onPlaceWhy?.(why); }
  reach() { return Math.min(8, 3.2 + Math.max(this.def.w, this.def.d) * 0.06); }
  updatePlacement() {
    const p = this.placing; if (!p) return;
    const w = p.def.size[p.rot & 1], d = p.def.size[1 - (p.rot & 1)], g = this.def.grid;
    this.camera.updateMatrixWorld(); this.raycaster.setFromCamera(crosshair, this.camera);
    const maxD = this.reach() + Math.max(w, d) / 2;
    const pl = this.player.pos;
    let hit = this.raycaster.ray.intersectPlane(this.floorPlane, tmpV);
    if (!hit || Math.hypot(tmpV.x - pl.x, tmpV.z - pl.z) > maxD) { this.player.forward(tmpV).multiplyScalar(maxD).add(pl); tmpV.y = 0; }
    let x = Math.round((tmpV.x - w / 2) / g) * g + w / 2, z = Math.round((tmpV.z - d / 2) / g) * g + d / 2;
    x = Math.min(Math.max(x, w / 2), this.def.w - w / 2); z = Math.min(Math.max(z, d / 2), this.def.d - d / 2);
    p.x = x; p.z = z;
    const r = this.player.radius + 0.05, pr = this.player.pos;
    const cx = Math.max(x - w / 2, Math.min(pr.x, x + w / 2)), cz = Math.max(z - d / 2, Math.min(pr.z, z + d / 2));
    const why = this.placeReason(p.def, x, z, p.rot, p.moveUid) || (Math.hypot(pr.x - cx, pr.z - cz) > r ? null : 'Du stehst im Weg');
    p.valid = !why; this.setPlaceWhy(why);
    p.ghost.position.set(x, 0.002, z); p.ghost.rotation.y = -p.rot * Math.PI / 2;
    this.betrieb.placement(p);
    this.footprint.position.set(x, 0.028, z); this.footprint.scale.set(w, d, 1);
  }
  confirmPlacement() {
    const p = this.placing; if (!p) return;
    if (!p.valid) { if (this.placeWhy) this.onPlaceWhy?.(this.placeWhy, true); return; } // Klick auf roten Platz: nicht still nichts tun (UI darf toasten)
    if (p.moveUid) {
      const o = this.game.findObj(p.moveUid);
      if (o) { o.x = p.x; o.z = p.z; o.rot = p.rot; delete o.ck; }
      this.cancelPlacement(); if (o && !p.carried) this.game.refreshOpsSites([this.facId]); return;
    }
    const o = this.onPlace?.(p.type, p.x, p.z, p.rot, p.template); if (!o) return;
    const again = this.onPlaced?.(o, p) === true || !!(this.player.keys.ShiftLeft || this.player.keys.ShiftRight); // Rigs/Miner: gleich noch einen setzen, solange Geld und Platz reichen
    if (again) this.updatePlacement(); else this.cancelPlacement();
  }

  // ---------- Modi & Pointer Lock ----------
  zielLicht(pos, { klein = false } = {}) { this.zielzeichen.set(pos, klein, this.mode === 'play'); }
  zielObjekt(obj) { this.zielUmriss = obj; this.updateZielUmriss(); }
  updateZielUmriss() {
    const loose = this.looseGlow;
    let ziel = null;
    if (this.mode === 'play' && this.zielUmriss && !loose?.includes(this.zielUmriss)) {
      const obj = this.zielUmriss;
      for (let p = obj; p?.visible && !p.userData.flying; p = p.parent) if (p === this.scene) { ziel = obj; break; }
    }
    if (loose !== this.leuchtendeTeile || ziel !== this.leuchtendesZiel) {
      this.leuchtendeTeile = loose; this.leuchtendesZiel = ziel;
      this.glow.selectedObjects = ziel ? [...(loose || []), ziel] : loose || [];
    }
    this.glow.enabled = this.mode !== 'title' && this.glow.selectedObjects.length > 0;
    this.glow.pulsePeriod = this.zielzeichen.reduziert?.matches ? 0 : 2.6;
  }
  // Nur im Farbpass zeichnen, damit die Säule keine Konturen oder Kontaktschatten verdeckt.
  renderZiellicht(render, renderer, write, read, dt, mask) {
    if (!this.zielzeichen.visible) { render(renderer,write,read,dt,mask); return; }
    const layers = this.camera.layers;
    layers.enable(ZIELLICHT_LAYER);
    try { render(renderer,write,read,dt,mask); } finally { layers.disable(ZIELLICHT_LAYER); }
  }

  setMode(m) {
    this.mode = m;
    if (m !== 'play') this.betrieb?.cancelHold();
    this.player.enabled = m === 'play';
    this.controls.enabled = m === 'map';
    if (m === 'play') { clearTimeout(this.lockT); this.lockT = setTimeout(() => { if (this.mode === 'play' && !this.paused) this.requestLock(); }, 0); } // erst nach dem laufenden Tastendruck: öffnet der gleich ein Fenster (resume → openUI), wird die Maus gar nicht erst eingefangen
    else if (document.pointerLockElement) { this.expectUnlock = true; document.exitPointerLock(); }
    if (this.looseGroup) this.looseGroup.visible = m !== 'title' && !!this.room?.looseSpots;
    this.zielzeichen.visible = m === 'play' && this.zielzeichen.aktiv;
    this.updateZielUmriss();
    if (m !== 'play') { this.aim = null; this.onAim?.(null); if (!this.selected) this.selBox.visible = false; this.popups?.forEach((p) => (p.visible = false)); }
    this.onModeChange?.(m);
    if (m !== 'play') this.onLockChange?.(!!document.pointerLockElement); // Hinweis „Klicken zum Spielen“ hängt auch am Modus: Fenster auf, ohne dass sich der Mausfang ändert (Maus war schon frei) → Hinweis weg
  }
  requestLock() {
    if (this.touchMode || this.mode !== 'play' || document.pointerLockElement === this.canvas) return;
    if (this.escHeld && performance.now() - this.escSeenAt < 3000) { this.lockAfterEsc = true; return; } // Esc noch gedrückt: erst nach dem Loslassen fangen (sonst gibt der Browser die Maus beim Loslassen frei → Pause)
    // NotAllowed/Abort (z. B. zu kurz nach dem Verlassen, keine Nutzergeste) ist nur vorübergehend – nächster Klick versucht es erneut
    const fail = (err) => { if (err?.name !== 'NotAllowedError' && err?.name !== 'AbortError') this.lockFailed = true; this.onLockChange?.(false); };
    const plain = () => { if (this.mode !== 'play') return; try { const r = this.canvas.requestPointerLock(); this.lockPromise = !!(r && r.catch); if (this.lockPromise) r.catch(fail); } catch (e) { this.lockFailed = true; } };
    // Rohe Mausbewegung (ohne Beschleunigung) vermeidet Sprünge beim schnellen Drehen; ältere Browser fallen zurück
    if (this.noRawMouse) { plain(); return; }
    try { const r = this.canvas.requestPointerLock({ unadjustedMovement: true }); this.lockPromise = !!(r && r.catch); if (this.lockPromise) r.catch((err) => { if (err?.name === 'NotSupportedError') { this.noRawMouse = true; plain(); } else fail(err); }); } catch (e) { this.noRawMouse = true; plain(); }
  }
  // Kollision des Spielers mit Raum, Möbeln und Objekten – im Haus auch Treppenhaus (begehbare Flächen mit Höhe, Wände)
  collides(x, z, r) {
    const def = this.def, py = this.player.pos.y;
    const inRoom = x >= r && z >= r && x <= def.w - r && z <= def.d - r && Math.abs(py) < 0.5;
    if (!inRoom && (!this.hwalk || !this.canStand(x, z, r, py))) return true;
    const hitRect = (a) => { const cx = Math.max(a.x0, Math.min(x, a.x1)), cz = Math.max(a.z0, Math.min(z, a.z1)); return (x - cx) ** 2 + (z - cz) ** 2 < r * r; };
    if (Math.abs(py) < 1.2) {
      if (this.room.blocked.some((a) => !a.walk && hitRect(a))) return true; // walk: nur Stellplatz-Sperre (z. B. NOC-Glasraum im RZ), begehbar
      if (this.deviceObstacle(x, z, r, hitRect)) return true;
    }
    if (this.hsolid) {
      const y0 = py + 0.3, y1 = py + 1.75, o = this.hoff;
      for (const s of this.hsolid) if (s.y1 > y0 && s.y0 < y1 && hitRect(s)) return true;
      for (const ps of this.house.parcelSolid || []) if (ps.y1 - o[1] > y0 && ps.y0 - o[1] < y1 && hitRect({ x0: ps.x0 - o[0], x1: ps.x1 - o[0], z0: ps.z0 - o[2], z1: ps.z1 - o[2] })) return true;
    }
    if (this.drops.size) for (const q of this.dropRects()) if (Math.abs(q.y - py) < 0.6 && hitRect(q)) return true; // abgestellte Kartons
    return false;
  }

  // ---------- Eingabe ----------
  bindInput() {
    const c = this.canvas;
    c.addEventListener('pointerdown', (ev) => {
      if (this.cine) return; // Aufwachen: keine Eingabe
      if (this.mode === 'ui') { this.onCanvasClickInUI?.(); return; }
      if (this.mode !== 'play') return;
      if (!this.player.locked && !this.touchMode && !this.lockFailed) { this.requestLock(); return; }
      if (ev.button === 2) { if (this.placing) this.cancelPlacement(); return; }
      if (ev.button !== 0) return;
      if (this.touchMode) { this.touchDown = [ev.clientX, ev.clientY]; return; }
      this.primaryAction();
    });
    c.addEventListener('pointerup', (ev) => {
      if (!this.touchMode || !this.touchDown || this.mode !== 'play') return;
      const moved = Math.hypot(ev.clientX - this.touchDown[0], ev.clientY - this.touchDown[1]); this.touchDown = null;
      if (moved < 10) this.primaryAction();
    });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    // Tasten über die Belegung (keys.js); player.keys merkt sich gedrückte Tasten (code) fürs Laufen
    window.addEventListener('keydown', (e) => {
      const tg = e.target; if (tg?.isContentEditable || tg?.tagName === 'TEXTAREA' || (tg?.tagName === 'INPUT' && /^(text|search|number|email|password|url|tel)$/.test(tg.type || 'text'))) return; // nur echte Textfelder schlucken Tasten (Regler, Auswahlfelder nicht)
      const c = codeOf(e);
      if (this.cine) return; // Aufwachen: keine Eingabe
      if (c) this.player.keys[c] = true;
      if (this.mode !== 'play' || this.paused) return; // im Pausenmenü keine Spieltasten
      if (e.key === 'Escape' && (this.placing || this.betrieb.hold || performance.now() - (this.escPlaceAt || 0) < 400)) { this.betrieb.cancelHold(); this.cancelPlacement(); this.escPlaceAt = performance.now(); e.stopImmediatePropagation(); return; } // Esc beim Aufstellen: nur abbrechen (dasselbe Esc öffnet nicht noch die Pause)
      if (keyIs('rotate', e) && this.placing) { this.placing.rot = (this.placing.rot + 1) % 4; this.updatePlacement(); }
      if (keyIs('use', e) && !this.placing && !e.repeat && !this.betrieb.beginHold(this.aim)) this.primaryAction();
      if (keyIs('carry', e) && !e.repeat) this.betrieb.carry();
      if (keyIs('drop', e) && !this.placing && !e.repeat) this.dropCarry(); // Karton abstellen
      if (keyIs('cancel', e) && this.placing) this.cancelPlacement();
      if (keyIs('lamp', e)) { const on = this.vm.toggleLamp(); this.onLamp?.(on); }
    });
    window.addEventListener('keyup', (e) => { const c = codeOf(e); if (c) this.player.keys[c] = false; if (keyIs('use', e)) this.betrieb.releaseHold(); });
    window.addEventListener('blur', () => { this.player.keys = {}; this.betrieb.cancelHold(); });
  }
  primaryAction() {
    if (this.cine) return;
    if (this.placing) { this.confirmPlacement(); return; }
    const a = this.aim;
    if (a?.unpack) { this.unpackCarry(); return; } // Karton in der Hand, Blick auf PC, Schreibtisch, Regal, Werkbank
    if (a?.swap != null) { this.takeParcel(a.swap); return; } // anderen Karton nehmen, den getragenen dorthin
    if (!a) { if (this.carry && this.unpackNear()) return; this.onNoAim?.(); return; }
    if (a.keep) { this.onKeep?.(a.keep); return; }
    if (a.letter) { this.onLetter?.(a.letter); return; }
    if (a.parcel != null) { this.pickParcel(a.parcel); return; }
    if (a.loose) this.onLoose?.(a.loose);
    else if (a.door) this.onDoor?.(a.door);
    else if (a.prop) {
      if (a.prop.action === 'talk') begruessePerson(a.prop.npc);
      this.onProp?.(a.prop);
    }
    else if (a.uid) this.onInteract?.(a.uid);
  }
  // Was liegt unter dem Fadenkreuz?
  updateAim() {
    if (this.aimLockUntil && this.t < this.aimLockUntil) { if (this.aim) { this.aim = null; this.onAim?.(null); } return; }
    if (this.placing) { if (this.aim) { this.aim = null; this.onAim?.(null); } this.selBox.visible = false; this.outline.selectedObjects = []; return; }
    this.camera.updateMatrixWorld(); this.raycaster.setFromCamera(crosshair, this.camera);
    this.raycaster.far = this.reach() + 1.5;
    const ziele = this.aimObjects(this.aimTargets ||= []);
    ziele.push(...this.doorGroup.children, ...(this.looseGroup?.children || EMPTY), this.room.root);
    if (this.hoff && this.house) ziele.push(...this.house.aimables);
    if (this.drops.size) ziele.push(this.dropGroup);
    ziele.push(...(this.keepGroup?.children || EMPTY), ...(this.letterGroup?.children || EMPTY), ...(this.papaGroup?.children || EMPTY));
    for (const p of this.people?.children || EMPTY) if (p.userData.hit) ziele.push(p.userData.hit);
    const hits = this.aimHits ||= []; hits.length = 0;
    for (const obj of ziele) if (shownTree(obj)) aimHits(obj,this.raycaster,hits);
    hits.sort(byDistance);
    this.raycaster.far = Infinity;
    let aim = null, looseHit = false, keepHit = false, papaHit = false, count = 0;
    for (const hit of hits) {
      if (hit.object.isSprite || !shownTree(hit.object)) continue;
      hits[count++] = hit;
      const data = hit.object.userData;
      looseHit ||= !!data.loose; keepHit ||= !!data.keep; papaHit ||= !!data.prop?.papa;
    }
    hits.length = count;
    const carry = this.unpackOk();
    for (const h of hits) {
      const o = h.object;
      if (o.userData.unpack) { if (carry && h.distance < 2.2) { aim = { prop: UNPACK, unpack: true, dist: h.distance }; break; } continue; } // Auspack-Fläche: ohne Karton durchsichtig
      if (carry && h.distance < 2.2 && (o.userData.prop?.action === 'market' || o.userData.prop?.action === 'techs' || (o.userData.uid != null && PLACEABLE[this.game.findObj(o.userData.uid)?.type]?.kind === 'rig'))) { aim = { prop: UNPACK, unpack: true, unpackUid: o.userData.uid ?? null, dist: h.distance }; break; } // Monitor, Werkbank, PC/Rig
      if (o.userData.parcel != null && this.carry) { aim = { prop: { label: 'swap:' + o.userData.parcel, hint: 'Karton tauschen' }, swap: o.userData.parcel, dist: h.distance }; break; }
      if (o.userData.keep) { aim = { keep: o.userData.keep, dist: h.distance }; break; }
      if (o.userData.letter) { aim = { letter: o.userData.letter, dist: h.distance }; break; }
      if (o.userData.parcel != null) { aim = { parcel: o.userData.parcel, label: o.userData.parcelLabel, dist: h.distance }; break; }
      if (o.userData.door?.kind === 'kellertuer' && (this.facId !== 'keller' || this.kellerOpenable())) continue; // offen: nur das Türblatt zählt
      if (o.userData.prop && !o.userData.prop.who && keepHit) continue; // Fundstück unterm Bett hat Vorrang vor der Schlafen-Box
      if (o.userData.prop && looseHit) continue; // Teile auf dem Bett haben Vorrang vor der Schlafen-Box
      if (o.userData.prop?.action === 'techs' && papaHit) continue; // Papas Miner steht auf der Werkbank: er geht vor
      if (o.userData.prop?.action === 'sleep' && this.game.s.feat && !this.game.s.flags.miningStarted) continue; // vor dem ersten PC gibt es nichts zu verschlafen
      if (o.userData.loose) { aim = { loose: o.userData.loose, dist: h.distance }; break; }
      if (o.userData.door) { aim = { door: o.userData.door, dist: h.distance }; break; }
      if (o.userData.prop) { if (o.userData.prop.action === 'company') o.userData.prop.hint = this.game.s?.flags?.gmbh ? 'Firma' : 'Meine Bude'; aim = { prop: o.userData.prop, dist: h.distance }; if (o.userData.prop.action === 'market' && this.bootPending) { this.bootT = this.t; this.bootPending = false; this.screensDirty = true; } break; } // company: Hinweis = Fenstername (UI.budeName)
      if (o.userData.uid) { aim = { uid: o.userData.uid, dist: h.distance }; break; }
      if (o.isMesh && o.visible) break; // Wand/Möbel verdeckt
    }
    aim = this.zielhilfeAim(aim, ziele);
    const key = aimKey(aim), prev = aimKey(this.aim);
    this.aim = aim;
    if (this.farm && key !== prev) this.farm.dirty = true;
    if (key !== prev) this.onAim?.(aim);
    const e = this.detailFor(aim?.uid || aim?.unpackUid), lp = aim?.loose && this.looseItems?.[aim.loose], pid = aim?.parcel ?? aim?.swap, pp = pid != null && this.parcelGroup(pid);
    const selected = this.aimOutline ||= [];
    const target = this.keepItems?.[aim?.keep] || this.letterItems?.[aim?.letter] || aim?.prop?.npc || e?.group || lp || pp;
    if (target) selected[0] = target; else selected.length = 0;
    this.outline.selectedObjects = selected;
    if (!this.selected) this.selBox.visible = false;
  }
  zielhilfeAim(direkt, ziele) {
    const licht = this.zielzeichen;
    if (!licht.visible) return direkt;
    const { origin, direction } = this.raycaster.ray, pos = licht.position;
    const dist = zielhilfe(origin, direction, pos, licht.saeule.scale.y, direkt);
    if (dist == null) return direkt;

    // Positionsmarker einer vorhandenen Interaktion zuordnen. Wegpunkte bleiben Wegpunkte.
    let best = null, abstand = Infinity;
    const pruefe = (art, id, x, y, z, treffY, minY = y) => {
      const seitlich = (pos.x - x) ** 2 + (pos.z - z) ** 2, dy = Math.max(minY - pos.y, pos.y - y, 0);
      if (seitlich > .3 ** 2 || dy > .48 || seitlich + dy * dy >= abstand) return;
      abstand = seitlich + dy * dy; best = { art, id, x, y: treffY, z };
    };
    if (this.looseGroup?.visible) for (const id in this.looseItems) {
      const g = this.looseItems[id];
      if (g.userData.flying) continue;
      const { x, y, z } = g.position;
      pruefe('loose', id, x, y + .10, z, y + g.userData.zielY);
    }
    for (const id in this.letterItems) {
      const g = this.letterItems[id];
      const { x, y, z } = g.position;
      pruefe('letter', id, x, y + .06, z, y + .035);
    }
    for (const e of this.entries.values()) if (e.obj.type === 'tower' && e.group.visible) {
      const { x, y, z } = e.group.position;
      const bb = e.group.userData.bbox;
      pruefe('uid', e.obj.uid, x, y + .78, z, y + (bb ? (bb.min.y + bb.max.y) / 2 : .3), y);
    }
    const bett = this.room.props?.find(p => p.action === 'sleep');
    if (bett && (!this.game.s.feat || this.game.s.flags.miningStarted)) {
      const [x, y, z] = bett.c;
      pruefe('prop', bett, x, y + bett.s[1] / 2 + .35, z, y, y - bett.s[1] / 2);
    }
    if (this.hoff) for (const g of this.house.parcels.children) {
      const x = g.position.x - this.hoff[0], y = g.position.y - this.hoff[1], z = g.position.z - this.hoff[2];
      const h = g.userData.size[1] * g.scale.y;
      pruefe('parcel', g.userData.pid, x, y + h + .05, z, y + h / 2);
    }
    for (const [id, d] of this.drops) if (this.dropHere(d)) {
      const [x, y, z] = this.dropPos(d), h = d.g.userData.size[1];
      pruefe('parcel', id, x, y + h + .05, z, y + h / 2);
    }
    if (!best) return direkt;

    // Zweiter Strahl zur echten Trefferfläche: keine Interaktion durch Wände, Möbel oder geschlossene Türen.
    const sicht = this.zielRay ||= new THREE.Raycaster();
    sicht.camera = this.camera; // Sprites im Zielbaum brauchen die Kamera, sonst wirft ihr raycast
    sicht.ray.origin.copy(origin);
    sicht.ray.direction.set(best.x, best.y, best.z).sub(origin);
    sicht.far = sicht.ray.direction.length() + .04;
    sicht.ray.direction.normalize();
    const hits = this.zielHits ||= []; hits.length = 0;
    for (const obj of ziele) if (shownTree(obj)) aimHits(obj,sicht,hits);
    hits.sort(byDistance);
    for (const h of hits) {
      const o = h.object;
      if (!o.isMesh || !shownTree(o)) continue;
      if (o.userData[best.art] === best.id) {
        if (best.art !== 'parcel') {
          if (best.art === 'uid' && this.unpackOk()) return { prop: UNPACK, unpack: true, unpackUid: best.id, dist };
          return { [best.art]: best.id, dist };
        }
        return this.carry ? { prop: { label: 'swap:' + best.id, hint: 'Karton tauschen' }, swap: best.id, dist }
          : { parcel: best.id, label: o.userData.parcelLabel, dist };
      }
      const mat = Array.isArray(o.material) ? o.material[h.face?.materialIndex] : o.material;
      if (o.userData.occ || mat?.visible && !mat.transparent) break;
    }
    return direkt;
  }
  detailFor(uid) {
    const record = uid && this.farm?.records.get(uid);
    return record ? this.farm.promote(record) : this.entries.get(uid);
  }
  *nearObjects(x, z, radius) {
    for (const e of this.farm.around(x, z, radius)) yield e.obj;
    for (const [uid, e] of this.farm.details) {
      if (this.farm.records.has(uid)) continue;
      const o = e.obj, r = radius + Math.hypot(...PLACEABLE[o.type].size) / 2;
      if ((o.x - x) ** 2 + (o.z - z) ** 2 <= r * r) yield o;
    }
  }
  deviceObstacle(x, z, radius, hit, ignoreUid) {
    const objects = this.farm && !this.buildQueue.length ? this.nearObjects(x, z, radius) : this.game.facObjects(this.facId);
    for (const o of objects) if (o.uid !== ignoreUid && hit(this.rectOf(o))) return true;
    return false;
  }
  // Geräte in Reichweite des Zielstrahls, je Gerät nur die gerade sichtbare LOD-Stufe (statt alle drei Stufen aller Geräte)
  aimObjects(out = []) {
    out.length = 0;
    const cp = this.camera.position, far = this.raycaster.far;
    if (this.farm) for (const e of this.farm.around(cp.x, cp.z, far)) if (!e.detail) out.push(e.group);
    for (const g of this.objGroup.children) {
      if (g.isInstancedMesh) continue;
      const u = g.userData; if (u.rad == null) { const bb = u.bbox; u.rad = bb ? bb.min.distanceTo(bb.max) / 2 + bb.getCenter(tmpV).length() : 4; }
      const dx = g.position.x - cp.x, dz = g.position.z - cp.z, r = far + u.rad; if (dx * dx + dz * dz > r * r) continue;
      if (!g.isLOD) { out.push(g); continue; }
      const cur = g.levels[g.getCurrentLevel()]?.object;
      for (const c of g.children) if (c === cur || !g.levels.some((L) => L.object === c)) out.push(c); // Symbol, Roboter, Vorschau-Teil gehören dazu
    }
    return out;
  }
  pick() { return this.aim?.uid || null; }
  // Alte API (Rundgang) – Ego-Perspektive ist jetzt immer aktiv
  enterFP() { this.setMode('play'); }

  // ---------- Schwebende Ertrags-Einblendungen ----------
  spawnIncome() {
    if (this.empire || this.mode !== 'play' || this.focus || !this.game.s.speed || document.body.classList.contains('show-build')) return;
    const now = this.t; if (this.lastIncome && now - this.lastIncome < 3.0) return; this.lastIncome = now;
    const sm = this.game.summary[this.facId]; if (!sm || sm.tripped) return;
    this.popups ||= [];
    const cand = [];
    for (const [uid, e] of this.farm?.details || this.entries) { const a = sm.per.get(uid); if (!a || !a.units.length) continue; const rev = a.units.reduce((x, u) => x + u.rev, 0) * sm.throttle; const u0 = a.units.find((u) => u.coin && u.rev > 0); if (rev > 0.01) cand.push([e, rev, u0]); }
    cand.sort(() => Math.random() - 0.5);
    for (const [e, rev, u0] of cand.slice(0, 6)) {
      let p = this.popups.find((q) => !q.visible);
      if (!p) { if (this.popups.length >= 14) break; const c = document.createElement('canvas'); c.width = 256; c.height = 64; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; p = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })); p.renderOrder = 15; p.userData.c = c; this.scene.add(p); this.popups.push(p); }
      const c = p.userData.c, g = c.getContext('2d'); g.clearRect(0, 0, 256, 64); g.fillStyle = 'rgba(38,28,22,.86)'; g.beginPath(); g.roundRect(14, 6, 228, 52, 26); g.fill();
      g.font = '600 34px Fredoka, Nunito, Arial'; g.textAlign = 'center'; g.shadowColor = 'transparent'; const coin = u0?.coin || 'BTC', asCoin = !!u0 && !(this.game.s.autoSell?.[coin] > 0); const px = this.game.price(coin) || 1;
      const per = 3.0 / ([Infinity, 4.0, 1.6, 0.5, 0.12][this.game.s.speed] || 4); // Anteil eines Tages pro Einblendung
      const txt = asCoin ? `+${fmtCoin((rev / px) * per)} ${coin}` : '+' + fmtUSD(rev * per); g.fillStyle = asCoin ? '#ffc640' : '#6fdc9c'; g.fillText(txt, 128, 44, 210); g.shadowColor = 'transparent';
      p.material.map.needsUpdate = true;
      const bb = e.group.userData.bbox, sc = Math.min(0.38, Math.max(0.2, this.camera.position.distanceTo(e.group.position) * 0.2)); p.position.set(e.group.position.x, (bb ? bb.max.y : 0.6) + 0.28, e.group.position.z);
      p.scale.set(sc, sc / 4, 1); p.visible = true; p.userData.life = 0; p.userData.y0 = p.position.y; p.material.opacity = 1;
      this.coinBurst(new THREE.Vector3(e.group.position.x, (bb ? bb.max.y : 0.6) - 0.14, e.group.position.z), 3); this.onIncome?.();
    }
  }
  pulse(uid) { const e = this.entries.get(uid); if (!e || !this.outline) return; this.outline.selectedObjects = [e.group]; this.outline.pulsePeriod = 0.5; this.outline.visibleEdgeColor.set(0xffc23a); clearTimeout(this.pulseT); this.pulseT = setTimeout(() => { this.outline.pulsePeriod = 0; this.outline.visibleEdgeColor.set(0xffdda0); }, 1500); }
  // Vorschaubild für den Bau-Katalog: Modell im kleinen Fotostudio rendern (einmal pro Typ). Fehlt es noch, entsteht es sofort
  // (synchron); normalerweise liegt es aber schon bereit, weil prepThumbs die Bilder im Leerlauf vorbereitet
  thumbnail(type, build = null) {
    this.thumbs ||= new Map(); if (this.thumbs.has(type)) return this.thumbs.get(type);
    this.jobFlags |= JOB.thumbnail;
    const job = this.thumbRender(type, build), r = this.renderer;
    const px = new Uint8Array(job.W * job.H * 4); r.readRenderTargetPixels(this.thumbRT, 0, 0, job.W, job.H, px); r.setRenderTarget(job.prevT);
    return this.thumbFinish(type, px, job);
  }
  // Modell ins Fotostudio stellen und in den Zwischenpuffer rendern (Pixel liest der Aufrufer)
  thumbRender(type, build) {
    const W = 480, H = 320, r = this.renderer;
    if (!this.thumbScene) {
      const sc = (this.thumbScene = new THREE.Scene()); sc.environment = this.scene.environment;
      sc.add(new THREE.HemisphereLight(0xfff4e6, 0x3a3530, 0.7));
      const k = new THREE.DirectionalLight(0xffffff, 1.3); k.position.set(2, 3, 2.5); sc.add(k);
      this.thumbCam = new THREE.PerspectiveCamera(30, W / H, 0.01, 200);
      this.thumbRT = new THREE.WebGLRenderTarget(W, H, { samples: 4 });
      this.probes.preparePreview(this);
    }
    const def = PLACEABLE[type];
    const model = build ? build() : previewModel({ type, parts: def.kind === 'rig' ? { mobo: null, cpu: null, psu: null, gpus: [] } : undefined, items: def.kind === 'holder' ? [] : undefined, rot: 0 }); // nur die Nahstufe (kein LOD, keine neue Vorlage)
    this.thumbScene.add(model);
    const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const rad = size.length() / 2; let dist = rad / Math.sin(THREE.MathUtils.degToRad(15)) * 1.2;
    const dir = new THREE.Vector3(1, 0.62, 1.25).normalize(), cam = this.thumbCam, tgt = c.clone();
    const corners = []; for (let i = 0; i < 8; i++) corners.push(new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z));
    // Eng einrahmen: Objekt füllt ~70 % der Höhe bzw. ~84 % der Breite, steht unten auf einer gemeinsamen Standlinie (NDC y = −0,72)
    let ext = [0, 0, 0, 0];
    for (let it = 0; it < 6; it++) {
      cam.position.copy(tgt).addScaledVector(dir, dist); cam.lookAt(tgt); cam.near = dist / 50; cam.far = dist * 4; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const q of corners) { const v = q.clone().project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      ext = [x0, x1, y0, y1];
      const sx = (x1 - x0) / 2 / 0.84, sy = (y1 - y0) / 2 / 0.84, sc = Math.max(sx, sy);
      const want = new THREE.Vector3((x0 + x1) / 2, y0 + 0.74 * sc, 0.5);
      const off = want.unproject(cam).sub(new THREE.Vector3(0, 0, 0.5).unproject(cam));
      tgt.add(off); dist *= 0.35 + 0.65 * sc;
    }
    cam.position.copy(tgt).addScaledVector(dir, dist); cam.lookAt(tgt); cam.near = dist / 50; cam.far = dist * 4; cam.updateProjectionMatrix();
    const prevT = r.getRenderTarget(); r.setRenderTarget(this.thumbRT); r.setClearColor(0x000000, 0); r.clear(); r.render(this.thumbScene, this.thumbCam);
    this.thumbScene.remove(model); disposeTree(model);
    return { W, H, ext, prevT };
  }
  // Pixel → Bild: Tonkurve (Tabelle statt pow je Pixel), weicher Bodenschatten, PNG
  thumbFinish(type, px, { W, H, ext }, background = false) {
    if (!this.thumbLut) { this.thumbLut = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) { const v = i / 255, t = v / (1 + v * 0.6); this.thumbLut[i] = Math.min(255, Math.pow(t * 1.15, 1 / 2.2) * 255); } }
    const L = this.thumbLut, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), img = g.createImageData(W, H), d = img.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const si = ((H - 1 - y) * W + x) * 4, di = (y * W + x) * 4; d[di] = L[px[si]]; d[di + 1] = L[px[si + 1]]; d[di + 2] = L[px[si + 2]]; d[di + 3] = px[si + 3]; }
    g.putImageData(img, 0, 0);
    // Weicher Bodenschatten unter dem Objekt (hinter die Modellpixel gelegt)
    { const cx = W / 2, cy = H * 0.87, rx = Math.max(26, Math.min(W * 0.36, (ext[1] - ext[0]) / 2 * W / 2 * 0.95)), ry = rx * 0.2;
      g.save(); g.globalCompositeOperation = 'destination-over'; g.translate(cx, cy); g.scale(1, ry / rx); const sh = g.createRadialGradient(0, 0, 0, 0, 0, rx); sh.addColorStop(0, 'rgba(25,16,10,.55)'); sh.addColorStop(1, 'rgba(25,16,10,0)'); g.fillStyle = sh; g.beginPath(); g.arc(0, 0, rx, 0, 7); g.fill(); g.restore(); }
    if (background) {
      return new Promise((resolve,reject) => cv.toBlob(blob => {
        if (!blob) { reject(new Error('PNG-Vorschau fehlt')); return; }
        const reader = new FileReader();
        reader.onload = () => { this.thumbs.set(type,reader.result); resolve(); };
        reader.onerror = () => reject(reader.error); reader.readAsDataURL(blob);
      }, 'image/png'));
    }
    const url = cv.toDataURL('image/png'); this.thumbs.set(type, url); return url;
  }
  // Einmal je freigeschaltetem Artikel. Aufnahme und Pixelverarbeitung bekommen getrennte Bilder.
  prepThumbs() {
    const g = this.game, s = g.s; if (!s || this.mode === 'title') return;
    this.thumbs ||= new Map(); const fac = s.current, want = new Set();
    for (const c of ['rigs', 'asic', 'holder', 'cool', 'robo', 'decor']) for (const it of g.shopList(c, fac)) want.add(it.id);
    for (const gr of g.stockGroups?.() || []) want.add(gr.e.type);
    const q = (this.thumbQ ||= []); for (const id of want) if (id !== this.thumbBusy && !this.thumbs.has(id) && !q.includes(id) && PLACEABLE[id]) q.push(id);
  }
  thumbStep() {
    if (this.thumbPixelsReady) {
      const job = this.thumbPixelsReady, type = this.thumbBusy;
      this.thumbPixelsReady = null;
      if (this.thumbs.has(type)) { this.thumbBusy = false; return; }
      this.jobFlags |= JOB.thumbnail;
      try {
        this.thumbFinish(type,this.thumbPixels,job,true).catch(() => {}).finally(() => { this.thumbBusy = false; });
      } catch { this.thumbBusy = false; }
      return;
    }
    if (this.thumbBusy) return;
    const q = this.thumbQ; while (q.length && this.thumbs.has(q[0])) q.shift();
    const type = q.shift(); if (!type) return;
    this.jobFlags |= JOB.thumbnail;
    const r = this.renderer, target = r.getRenderTarget();
    try {
      const job = this.thumbRender(type, null), px = this.thumbPixels ||= new Uint8Array(job.W * job.H * 4);
      this.thumbBusy = type;
      if (r.capabilities.isWebGL2 && r.readRenderTargetPixelsAsync) {
        r.readRenderTargetPixelsAsync(this.thumbRT, 0, 0, job.W, job.H, px)
          .then(() => { this.thumbPixelsReady = job; }, () => { this.thumbBusy = false; });
      } else {
        r.readRenderTargetPixels(this.thumbRT, 0, 0, job.W, job.H, px); this.thumbPixelsReady = job;
      }
    } catch { this.thumbBusy = false; }
    finally { r.setRenderTarget(target); }
  }
  // Kleine Münzen springen aus dem Gerät (Rückmeldung für Einkommen)
  coinBurst(pos, n) {
    if (!this.coinTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(26, 24, 4, 32, 32, 30); gr.addColorStop(0, '#fff3b0'); gr.addColorStop(0.5, '#ffc93a'); gr.addColorStop(1, '#c98a00'); g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 28, 0, 7); g.fill(); g.strokeStyle = 'rgba(120,70,0,.6)'; g.lineWidth = 3; g.stroke(); g.fillStyle = 'rgba(120,70,0,.75)'; g.font = '700 34px Nunito, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('₿', 32, 34); this.coinTex = new THREE.CanvasTexture(c); this.coinTex.colorSpace = THREE.SRGBColorSpace; this.coins = []; }
    for (let i = 0; i < n; i++) {
      let k = this.coins.find((q) => !q.visible);
      if (!k) { if (this.coins.length >= 40) return; k = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.coinTex, transparent: true, depthWrite: false })); k.renderOrder = 9; this.scene.add(k); this.coins.push(k); }
      const a = Math.random() * Math.PI * 2, sp = 0.35 + Math.random() * 0.35;
      k.position.copy(pos); k.position.y -= 0.08; k.visible = true; k.scale.setScalar(0.07);
      k.userData = { v: new THREE.Vector3(Math.cos(a) * sp, 1.3 + Math.random() * 0.6, Math.sin(a) * sp), life: 0, spin: (Math.random() - 0.5) * 12 };
      k.material.opacity = 1;
    }
  }
  updatePopups(dt) {
    if (this.coins) for (const k of this.coins) { if (!k.visible) continue; const u = k.userData; u.life += dt; u.v.y -= 4.2 * dt; k.position.addScaledVector(u.v, dt); k.material.rotation += u.spin * dt; k.scale.setScalar(0.07 * (1 - Math.max(0, u.life - 0.6) * 1.5)); k.material.opacity = Math.max(0, 1 - Math.max(0, u.life - 0.55) * 2.2); if (u.life > 1.0) k.visible = false; }
    if (!this.popups) return;
    for (const p of this.popups) { if (!p.visible) continue; p.userData.life += dt; p.position.y = p.userData.y0 + p.userData.life * 0.16; p.material.opacity = Math.max(0, 1 - p.userData.life / 1.2); if (p.userData.life > 1.2) p.visible = false; }
  }

  // ---------- Jahreszeit: Weihnachtsbaum im Dezember ----------
  updateSeason() {
    const m = new Date(this.game.s.day * 86400000).getUTCMonth();
    const spots = { 0: [0.3, 1.25], 1: [6.6, 4.7], 2: [9.4, 7.4] };
    const want = m === 11 && spots[this.def.tier] && !this.empire;
    if (want && !this.xmas) {
      const g = (this.xmas = new THREE.Group()); const [x, z] = spots[this.def.tier]; g.position.set(x, 0, z);
      const green = mat('xmasGreen', { color: 0x1f6b2e, roughness: 0.8 });
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.18, 12), mat('pot', { color: 0xb5643c, roughness: 0.8 })); pot.position.y = 0.09; g.add(pot);
      [[0.32, 0.5, 0.42], [0.25, 0.42, 0.72], [0.17, 0.34, 0.98]].forEach(([r, h, y]) => { const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), green); c.position.y = y; c.castShadow = true; g.add(c); });
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), mat('xmasStar', { color: 0x332200, emissive: 0xffd400, emissiveIntensity: 3 })); star.position.y = 1.2; g.add(star);
      const cols = [M.ledRed(), M.ledBlue(), M.ledAmber(), M.ledGreen2()];
      for (let i = 0; i < 18; i++) { const a = i * 2.4, y = 0.35 + (i / 18) * 0.75, r = 0.3 * (1 - (y - 0.3) / 0.95) + 0.03; const b = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), cols[i % 4]); b.position.set(Math.cos(a) * r, y, Math.sin(a) * r); g.add(b); }
      this.scene.add(g);
    } else if (!want && this.xmas) { this.scene.remove(this.xmas); disposeTree(this.xmas); this.xmas = null; }
  }

  // ---------- Solarfeld neben dem Gebäude ----------
  updateSolar() {
    const kwp = this.game.s.fac[this.facId]?.solar || 0;
    if (this.solarKwp === kwp && this.solarFacId === this.facId) return;
    this.solarKwp = kwp; this.solarFacId = this.facId;
    if (this.solarMesh) { this.scene.remove(this.solarMesh); this.solarMesh.dispose(); this.solarMesh = null; } // Instanz-Puffer freigeben (Geometrie/Material bleiben)
    if (!kwp) return;
    const n = Math.min(600, Math.round(kwp / 0.4));
    if (!this.panelGeo) {
      const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
      g.fillStyle = '#14254a'; g.fillRect(0, 0, 64, 128); g.strokeStyle = '#6f87b8'; g.lineWidth = 1.5;
      for (let x = 0; x <= 64; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); }
      for (let y = 0; y <= 128; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(64, y); g.stroke(); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      this.panelMat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.25, metalness: 0.4 });
      this.panelGeo = new THREE.BoxGeometry(1.0, 0.04, 1.65); this.panelGeo.userData.shared = this.panelMat.userData.shared = true;
    }
    const im = new THREE.InstancedMesh(this.panelGeo, this.panelMat, n); im.castShadow = true;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0, 0)), sc = new THREE.Vector3(1, 1, 1);
    const perRow = Math.max(4, Math.floor((this.def.d + 4) / 1.15));
    for (let i = 0; i < n; i++) { const row = Math.floor(i / perRow), col = i % perRow; m4.compose(new THREE.Vector3(this.def.w + 3 + row * 2.6, 0.75, -1 + col * 1.15), q, sc); im.setMatrixAt(i, m4); }
    im.rotation.y = 0; this.solarMesh = im; this.scene.add(im);
  }

  // ---------- Wetter: Schnee & Polarlicht ----------
  buildWeather() {
    if (this.weather) { this.scene.remove(this.weather); disposeTree(this.weather); this.weather = null; }
    const def = this.def, g = (this.weather = new THREE.Group()); this.scene.add(g);
    const span = Math.max(def.w, def.d) + 40, n = def.style === 'fjord' ? 5000 : 1800;
    const pos = new Float32Array(n * 3), o = this.hoff, ex = o ? { x0: -4.2 - o[0], x1: 8.1 - o[0], z0: -3.4 - o[2], z1: 8.8 - o[2] } : { x0: -1, x1: def.w + 1, z0: -1, z1: def.d + 1 }; // nicht im Haus schneien lassen
    for (let i = 0; i < n; i++) {
      let x, z; do { x = def.w / 2 + (Math.random() - 0.5) * span * 1.6; z = def.d / 2 + (Math.random() - 0.5) * span * 1.6; } while (x > Math.min(-1, ex.x0) && x < Math.max(def.w + 1, ex.x1) && z > Math.min(-1, ex.z0) && z < Math.max(def.d + 1, ex.z1));
      pos[i * 3] = x; pos[i * 3 + 1] = Math.random() * 30; pos[i * 3 + 2] = z;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    if (!this.snowMaterial) {
      const c = document.createElement('canvas'); c.width = c.height = 32; const cx = c.getContext('2d'); const gr = cx.createRadialGradient(16, 16, 1, 16, 16, 15); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 32, 32);
      this.snowMaterial = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.9 });
      this.snowMaterial.userData.shared = this.snowMaterial.map.userData.shared = true;
    }
    this.snowMaterial.size = def.style === 'fjord' ? 0.35 : 0.12;
    this.snow = new THREE.Points(geo, this.snowMaterial);
    g.add(this.snow);
    if (def.style === 'fjord') {
      const mat = this.auroraMaterial ||= new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: { t: { value: 0 }, k: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `varying vec2 vUv; uniform float t; uniform float k;
          void main(){
            float x = vUv.x * 6.0;
            float band = sin(x * 1.3 + t * 0.25) * 0.12 + sin(x * 3.1 - t * 0.4) * 0.05 + 0.45;
            float d = abs(vUv.y - band);
            float a = (1.0 - smoothstep(0.0, 0.28, d)) * (0.55 + 0.45 * sin(x * 7.0 + t * 0.8));
            a *= smoothstep(0.0, 0.15, vUv.x) * (1.0 - smoothstep(0.85, 1.0, vUv.x));
            vec3 col = mix(vec3(0.1, 1.0, 0.55), vec3(0.6, 0.3, 1.0), smoothstep(band, band + 0.3, vUv.y));
            gl_FragColor = vec4(col * a * k, a * k);
          }`,
      });
      mat.userData.shared = true;
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(1100, 220, 1, 1), mat); pl.position.set(def.w / 2, 150, -600); pl.rotation.x = 0.2; pl.frustumCulled = false;
      g.add(pl); this.aurora = mat;
    } else this.aurora = null;
  }
  updateWeather(dt) {
    if (!this.weather) return;
    if (this.weatherDay !== this.game.s.day) {
      this.weatherDay = this.game.s.day; this.weatherMonth = new Date(this.weatherDay * 86400000).getUTCMonth();
    }
    const m = this.weatherMonth;
    const fj = this.def.style === 'fjord';
    const winter = fj ? (m >= 10 || m <= 3) : (m === 11 || m <= 1); // Sogn: am Fjord selbst schneit es meist erst ab November
    const snowing = winter && !this.empire && Math.sin(this.game.s.day * 0.7) > (fj ? -0.5 : 0.1); // nicht jeden Tag (Fjord: an etwa zwei von drei Tagen)
    this.snow.visible = snowing;
    if (snowing) {
      const p = this.snow.geometry.attributes.position, arr = p.array;
      for (let i = 0; i < arr.length; i += 3) { arr[i + 1] -= dt * (1.2 + (i % 7) * 0.1); if (arr[i + 1] < 0) arr[i + 1] = 30; }
      this.snow.position.x = Math.sin(this.t * 0.3) * 0.4;
      p.needsUpdate = true;
    }
    if (this.aurora) { const hour = this.game.s.frac * 24; const night = hour > 19.5 || hour < 5 ? 1 : hour > 18.5 ? hour - 18.5 : hour < 6 ? 6 - hour : 0; this.aurora.uniforms.t.value = this.t; this.aurora.uniforms.k.value = night * (this.empire ? 0 : 1); }
  }

  // ---------- Wärmebild (wie die Overlays im Vorbild) ----------
  toggleHeat(on = !this.heatMode) {
    this.heatMode = on;
    if (on) this.game.s.flags.heatSeen = true;
    this.updateHeat(); this.onHeat?.(); return on;
  }
  updateHeat() { this.betrieb.updateHeat(); }
  get heatGroup() { return this.heatMode && !this.empire && this.betrieb.heat?.visible ? this.betrieb.heat : null; }

  // ---------- Imperium-Ansicht: alle Standorte nebeneinander ----------
  showEmpire() {
    if (this.gtao) this.gtao.enabled = false; if (this.outline) this.outline.selectedObjects = [];
    if (this.empire) return;
    this.cancelPlacement(); this.select(null); this.onHover?.(null);
    this.betrieb.root.visible = false; this.betrieb.cancelHold();
    const vis = [this.room.root, this.outside, this.objGroup, this.people, this.solarMesh, this.hoff && this.house?.root].filter(Boolean);
    vis.forEach((o) => (o.visible = false)); this.roomLights.forEach((l) => (l.intensity = 0)); this.towerLights.forEach((l) => (l.intensity = 0));
    const g = (this.empire = new THREE.Group()); this.scene.add(g); this.empireHidden = vis;
    let x = 0; const ids = this.game.liveSites().sort((a, b) => FACILITY[a].tier - FACILITY[b].tier); // die gekündigte Wohnung nicht mehr
    let maxD = 0;
    for (const id of ids) {
      const def = FACILITY[id]; const room = buildRoom(def, this.roomOpt(id));
      if (room.shafts) room.shafts.visible = false;
      for (const wl of room.walls) wl.group.visible = wl.name === 'back' || wl.name === 'left';
      if (room.ceil) room.ceil.visible = false; // von oben: Decke weg, sonst sieht man nichts vom Inneren
      room.root.position.set(x, 0, -def.d / 2); g.add(room.root);
      const objects = this.game.facObjects(id);
      if (objects.length > 256) farmOverview(room.root, objects, o => this.objKey(o), this.game.summary[id]);
      else for (const o of objects) { const m = objectModel(o); m.position.set(x + o.x, 0, -def.d / 2 + o.z); m.rotation.y = -o.rot * Math.PI / 2; g.add(m); }
      // Schild
      const c = document.createElement('canvas'); c.width = 512; c.height = 128; const cx = c.getContext('2d');
      cx.fillStyle = 'rgba(38,28,22,0.88)'; cx.beginPath(); cx.roundRect(4, 4, 504, 120, 28); cx.fill(); cx.fillStyle = '#ffc23a'; cx.textAlign = 'center'; { let fs = 54; do cx.font = `700 ${fs}px Fredoka, Nunito, sans-serif`; while (cx.measureText(def.name).width > 470 && (fs -= 2) > 26); } cx.fillText(def.name, 256, 62); // lange Namen („Werkstatt hinterm Laden“) passen aufs Schild
      const sm = this.game.summary[id]; cx.fillStyle = '#f3e6d4'; cx.font = '600 26px Nunito, sans-serif';
      const sha = sm ? (sm.hashByAlgo.sha256 || 0) * sm.throttle : 0;
      const de = (v, n = 0) => v.toLocaleString('de-DE', { minimumFractionDigits: n, maximumFractionDigits: n }), kw = sm ? sm.watt / 1000 : 0;
      cx.fillText(`${de(def.w, def.w % 1 ? 1 : 0)} × ${de(def.d, def.d % 1 ? 1 : 0)} m · ${de(kw, kw && kw < 10 ? 2 : 0)} kW${sha ? ' · ' + fmtHash(sha) : ''}`, 256, 106);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, opacity: 0 })); const sc = Math.max(5, def.w * 0.3); // blendet erst während der Kamerafahrt ein (sonst hängt das Schild groß über der Geldanzeige)
      sp.userData.empireSign = true;
      sp.scale.set(sc, sc / 4, 1); sp.position.set(x + def.w / 2, def.h + sc * 0.25 + 1, -def.d / 2 - 0.5); sp.renderOrder = 20; g.add(sp);
      x += def.w + Math.max(3, def.w * 0.25); maxD = Math.max(maxD, def.d);
    }
    const total = x;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(total + 200, maxD + 200), mat('empireGround', { color: 0x4f7a3c, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(total / 2, -0.12, 0); ground.receiveShadow = true; g.add(ground);
    this.empireDef = { w: total, d: maxD, h: 10, tier: 9, grid: 1 };
    const sc2 = this.sun.shadow.camera; const sz = this.empireShadowSpan = total * 0.6 + 10; sc2.left = -sz; sc2.right = sz; sc2.top = sz; sc2.bottom = -sz; sc2.far = sz * 6; sc2.updateProjectionMatrix();
    this.savedPose = { x: this.player.pos.x, y: this.player.pos.y, z: this.player.pos.z, yaw: this.player.yaw, pitch: this.player.pitch };
    this.setMode('map'); this.camera.fov = 45; this.camera.updateProjectionMatrix();
    this.room.ceil.visible = false; if (this.weather) this.weather.visible = false; this.doorGroup.visible = false;
    this.def = { ...this.def, w: total, d: maxD, style: 'empire' };
    this.controls.maxDistance = total * 2 + 40; this.controls.minDistance = 2;
    this.controls.target.set(total / 2, 0, 0);
    const end = new THREE.Vector3(total / 2 + total * 0.08, total * 0.42 + 8, total * 0.62 + 10);
    const start = new THREE.Vector3(2.5, 3.2, 4.5);
    this.camera.position.copy(start); this.camera.near = 0.2; this.camera.updateProjectionMatrix();
    this.transition = { from: start, to: end, t: 0, dur: 4.5 };
    this.onEmpire?.(true);
  }
  hideEmpire(reload = true) {
    if (!this.empire) return;
    this.scene.remove(this.empire); disposeTree(this.empire); this.empire = null;
    this.empireHidden.forEach((o) => (o.visible = true)); this.roomLights.forEach((l) => (l.visible = true));
    this.camera.fov = this.fov || 60; this.camera.updateProjectionMatrix(); this.doorGroup.visible = true;
    if (reload) { this.loadFacility(this.facId); const sp = this.savedPose; if (sp) { this.player.setPose(sp.x, sp.z, sp.yaw, sp.pitch, sp.y || 0); } }
    this.onEmpire?.(false);
  }

  // ---------- Personal (NPCs) ----------
  makePerson(vest = 0xff8a00, hat = true, skin = 0xe0b394, hair = 0x2a1a10) {
    const model = hasAsset('person') ? assetScene('person') : null;
    return makePerson(model, model ? assetClips('person') : [], vest, hat, skin, hair);
  }
  syncPeople() { syncPeople(this); }
  updatePeople(dt) { updatePeople(this, dt); }
  personSpace(x, z) {
    const r = .3;
    const hit = a => a.x0 < x + r && a.x1 > x - r && a.z0 < z + r && a.z1 > z - r;
    return x >= r && x <= this.def.w - r && z >= r && z <= this.def.d - r
      && !this.room.blocked.some(a => !a.walk && hit(a))
      && !this.room.figureBlocked.some(hit)
      && !this.deviceObstacle(x, z, r * Math.SQRT2, hit)
      && !this.game.crateRects?.(this.facId).some(hit);
  }
  randomFloorPoint() {
    for (let i = 0; i < 30; i++) {
      const x = 0.5 + Math.random() * (this.def.w - 1), z = 0.5 + Math.random() * (this.def.d - 1);
      if (this.personSpace(x, z)) return new THREE.Vector3(x, 0, z);
    }
    return null;
  }
  // ---------- Rauch für defekte Geräte ----------
  updateSmoke(dt) {
    if (!this.smoke) {
      this.smoke = []; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
      const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(80,80,80,0.9)'); gr.addColorStop(1, 'rgba(80,80,80,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      this.smokeTex = new THREE.CanvasTexture(c);
      this.smokePool = Array.from({length:60}, () => new THREE.Sprite(new THREE.SpriteMaterial({
        map:this.smokeTex, transparent:true, depthWrite:false, opacity:.7,
      })));
      // Ein verdecktes Exemplar hält auch in einem Raum ohne Defekt das Rauchprogramm warm.
      this.smokeSample = this.smokePool[0].clone(); this.smokeSample.visible = false; this.scene.add(this.smokeSample);
    }
    for (const e of (this.farm?.details || this.entries).values()) {
      if (e.sprite.visible && e.sprite.material.map === this.icons.broken && Math.random() < dt * 3 && this.smoke.length < 60) {
        const sp = this.smokePool.pop(); sp.material.opacity = .7;
        const bb = e.group.userData.bbox; sp.position.set(e.group.position.x + (Math.random() - 0.5) * 0.2, (bb ? bb.max.y : 0.5) * 0.8, e.group.position.z + (Math.random() - 0.5) * 0.2);
        sp.scale.setScalar(0.15); sp.userData.life = 0; this.scene.add(sp); this.smoke.push(sp);
      }
    }
    for (let i = this.smoke.length - 1; i >= 0; i--) {
      const sp = this.smoke[i]; sp.userData.life += dt;
      sp.position.y += dt * 0.35; sp.scale.setScalar(0.15 + sp.userData.life * 0.35); sp.material.opacity = Math.max(0, 0.7 - sp.userData.life * 0.35);
      if (sp.userData.life > 2) {
        this.scene.remove(sp); this.smokePool.push(sp);
        const last = this.smoke.pop(); if (i < this.smoke.length) this.smoke[i] = last;
      }
    }
  }

  // ---------- Pro Frame ----------
  // Robi: Auftrag merken (höchstens drei in der Schlange – im Zeitraffer fährt er nicht jeden Handgriff einzeln vor)
  roboJob(fac, bot, target) { if (fac !== this.facId) return; const e = this.entries.get(bot); if (!e?.bot || !this.entries.get(target)) return; (e.botQ ||= []); if (e.botQ.length < 3) e.botQ.push(target); }
  // Fahrt: raus aus der Garage, zum Gerät, kurz arbeiten, zurück (kein Teleport; Phase 2: Weg um Hindernisse herum)
  updateRobots(dt) {
    for (const e of (this.farm?.details || this.entries).values()) {
      if (!e.bot) continue; const b = e.bot;
      if (!e.botJob && e.botQ?.length) { const t = this.entries.get(e.botQ.shift()); if (t) { const v = new THREE.Vector3(t.group.position.x, 0, t.group.position.z); e.group.updateMatrixWorld(true); e.group.worldToLocal(v); v.y = 0; const home = new THREE.Vector3(0.24, 0, 0), d = v.clone().sub(home); const len = d.length(); if (len > 0.6) v.copy(home).addScaledVector(d, (len - 0.5) / len); e.botJob = { ph: 'out', home, to: v, t: 0 }; } }
      const j = e.botJob; if (!j) continue;
      const goal = j.ph === 'back' ? j.home : j.to, d = tmpV.subVectors(goal,b.position); d.y = 0; const dist = d.length();
      if (j.ph === 'work') { j.t += dt; b.position.y = Math.abs(Math.sin(j.t * 9)) * 0.015; if (j.t > 1.3) { j.ph = 'back'; b.position.y = 0; } continue; }
      if (dist > 0.02) { b.rotation.y = Math.atan2(d.x, d.z); b.position.addScaledVector(d.normalize(), Math.min(dist, dt * 0.9)); continue; }
      if (j.ph === 'out') { j.ph = 'work'; j.t = 0; } else { e.botJob = null; b.rotation.y = 0; }
    }
  }
  updateTitleCamera() {
    this.camera.position.set(3.60, 1.26, 3.24);
    tmpV.set(2.02, .58, .28).lerp(this.controls.target, .16);
    this.camera.lookAt(tmpV);
  }
  update(dtFix) { // dtFix: fester Schritt aus den Tests (advanceTime), sonst Echtzeit
    const real = this.clock.getDelta(), dt = Math.min(0.05, dtFix ?? real); this.t += dt;
    this.updateRobots(dt);
    const s = this.game.s;
    // Kamera / Spieler
    if (this.mode === 'map') {
      if (this.transition) { const tr = this.transition; tr.t += dt / tr.dur; const k = tr.t >= 1 ? 1 : 1 - Math.pow(1 - tr.t, 3); this.camera.position.lerpVectors(tr.from, tr.to, k); this.camera.lookAt(this.controls.target); if (tr.t >= 1) this.transition = null; }
      else this.controls.update();
      if (this.empire) { const a = this.transition ? Math.min(1, Math.max(0, (this.transition.t - 0.15) / 0.25)) : 1; for (const c of this.empire.children) if (c.userData.empireSign) c.material.opacity = a; }
    } else if (this.mode === 'title') {
      this.updateTitleCamera();
    } else if (this.cine) {
      this.updateCine(dt);
    } else {
      if (this.mode === 'play' && !this.paused && !(this.fc?.seat && this.focusK > 0)) { // vom Monitor-Stuhl erst aufstehen, dann laufen
        const scale = this.def.tier >= 3 ? 1.6 : 1;
        this.player.update(dt, this.collidePlayer, scale, this.hoff ? this.playerGround : null);
        if (this.hoff || this.room?.funnels) { this.doorAssist(dt); this.player.apply(); if (this.hoff) this.checkHouseSwitch(); }
        if (this.placing) this.updatePlacement(); else this.updateAim();
      } else this.player.apply();
      // Weiche Fahrt zur Nahansicht und zurück
      this.focusK = Math.max(0, Math.min(1, (this.focusK || 0) + (this.focus && this.mode === 'ui' ? dt : -dt) / (this.focus?.seat || this.fc?.seat ? 0.9 : 0.6))); // mit Hinsetzen 0,9 s
      if (this.focusK > 0 && (this.focus || this.fc)) {
        const f = this.focus, k = this.focusK * this.focusK * (3 - 2 * this.focusK);
        if (f) { if (!this.fc) this.fc = { pos: f.pos.clone(), q: f.q.clone(), light: f.light.clone() }; const a = 1 - Math.exp(-dt * 3.2); this.fc.pos.lerp(f.pos, a); this.fc.q.slerp(f.q, a); this.fc.light.lerp(f.light, a); this.fc.page = !!f.page; this.fc.sc = f.sc; this.fc.look = f.look ? (this.fc.look || f.look.clone()).lerp(f.look, a) : null; this.fc.seat = f.seat ? (this.fc.seat || f.seat.clone()).copy(f.seat) : null; }
        if (this.fc.seat && this.fc.look) { // Monitor mit Stuhl: erst hinsetzen (Sitzhöhe, näher an den Tisch), dann an den Bildschirm – zurück genauso andersherum
          const K = this.focusK, A = 0.45, u = smooth(Math.min(1, K / A)), v = smooth(Math.max(0, (K - A) / (1 - A)));
          this._fq ||= new THREE.Quaternion();
          if (K < A) { this.camera.position.lerp(this.fc.seat, u); this._fq.setFromRotationMatrix(tmpM.lookAt(this.camera.position, this.fc.look, this.camera.up)); this.camera.quaternion.slerp(this._fq, u); }
          else { this.camera.position.copy(this.fc.seat).lerp(this.fc.pos, v); this.camera.quaternion.setFromRotationMatrix(tmpM.lookAt(this.camera.position, this.fc.look, this.camera.up)); }
        } else {
          this.camera.position.lerp(this.fc.pos, k);
          if (this.fc.look) { this._fq ||= new THREE.Quaternion(); this._fq.setFromRotationMatrix(tmpM.lookAt(this.camera.position, this.fc.look, this.camera.up)); this.camera.quaternion.slerp(this._fq, Math.min(1, k * 1.8)); } // Monitor: Bildschirm bleibt während der Fahrt mittig und ganz im Bild
          else this.camera.quaternion.slerp(this.fc.q, k);
        }
        if (this.focusLight) { this.focusLight.position.copy(this.fc.light); this.focusLight.intensity = 1.9 * k; }
        if (this.outline && !this.outline.pulsePeriod) this.outline.edgeStrength = 1.15 - 0.7 * k;
      } else { this.fc = null; if (this.focusLight) this.focusLight.intensity = 0; if (this.outline) this.outline.edgeStrength = 1.15; }
    }
    const monitor = this.focusK > 0 && !!(this.fc?.page || this.fc?.seat);
    this.fovAdd = this.mode === 'play' ? this.player.fovAdd : 0;
    const fov = this.mode === 'title' ? 60 : (this.empire ? 45 : this.fov) + (monitor ? 0 : this.fovAdd);
    if (this.camera.fov !== fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
    this.trauma = Math.max(0, this.trauma - dt * 2.5);
    if (this.trauma && this.mode === 'play' && !monitor && !this.cine) {
      const k = this.trauma ** 2 * 0.025;
      this.camera.rotateX(k * Math.sin(this.t*53)); this.camera.rotateZ(k * Math.sin(this.t*37));
    }
    this.betrieb.frame(dt, dtFix);
    const hands = this.handState;
    hands.moving = this.player.moving && this.mode === 'play'; hands.bob = this.player.bob;
    hands.placing = !!this.placing && !this.placing.carried;
    hands.visible = (this.mode === 'play' || this.mode === 'ui') && !this.cine;
    hands.uiOpen = this.mode === 'ui'; hands.focus = this.focusK > 0;
    this.vm.update(dt, hands);
    this.monOverlay?.update(); // Börsen-Seite auf dem Monitor folgt der Kamera
    this.updateHouseDoors(dt); this.updateZone(dt); this.updateParcels();
    // Tag/Nacht
    // Optik-Uhr: Licht folgt der Spielzeit weich, hängt aber nie mehr als eine Spielstunde hinterher; bei Tagen pro Sekunde
    // läuft es höchstens einen Tag in 4 s (kein Flackern). Neuer oder geladener Stand: sofort die Spielzeit
    if (this.mode === 'title' || this.visFrac == null || this.visS !== s) { this.visFrac = s.frac; this.visS = s; }
    else {
      const df = (s.frac - this.visFrac + 1) % 1, H = 1 / 24, fast = (s.speed || 0) >= 5;
      let step = df <= H ? Math.min(df, dt * Math.max(1 / 90, df * 3)) : Math.min(df, dt / 4);
      if (df > H && !fast) step = Math.max(step, df - H);
      this.visFrac = (this.visFrac + step) % 1;
    }
    this.updatePower(dt); this.updateDaylight(this.visFrac);
    this.updatePeople(dt); this.updateSmoke(dt); this.updateWeather(dt); this.updatePopups(dt); this.updateInstall(dt); this.updateLoose(dt); this.updateDusty(dt); this.updateLamp(dt); if (this.ghostMat) { this.ghostMat.opacity = 0.1; this.ghostLine.opacity = 0.52 + 0.04 * Math.sin(this.t * 4); }
    this.updateKeep(dt); updatePapa(this, dt);
    // Lüfter & LEDs
    const fanSpeed = 28 * dt;
    for (const e of (this.farm?.details || this.entries).values()) {
      const lv = e.group.isLOD ? e.group.getCurrentLevel() : 0; // LOD-Stufe aus dem letzten Bild (0 = nah)
      if (!e.group.userData.fans.length) continue;
      const def = PLACEABLE[e.obj.type];
      const run = e.running && !this.game.s.paused; e.spinK = run ? Math.min(1, (e.spinK ?? 1) + dt / 1.4) : Math.max(0, (e.spinK ?? 0) - dt / 2.5);
      if ((e.spinK > 0 || e.wobble) && lv === 0) {
        const spd = (def.kind === 'cooling' ? fanSpeed * .5 : fanSpeed) * e.spinK ** 2;
        const wobble = e.obj.hp < 40 ? Math.sin(this.t * 37) * .10 * e.spinK : 0;
        for (const f of e.group.userData.fans) { if (e.wobble) f.rotateX(-e.wobble); f.rotateZ(spd); if (wobble) f.rotateX(wobble); }
        e.wobble = wobble;
      }
    }
    const blink = (Math.sin(this.t * 7) > 0.2) ? 3.5 : 0.6, blink2 = (Math.sin(this.t * 5.3 + 1) > -0.3) ? 3 : 0.4;
    if (this.betrieb.hotLed) this.betrieb.hotLed.emissiveIntensity = blink;
    const pw = this.pw ?? 1, led = this.blinkMats ||= { green:M.ledGreen(), green2:M.ledGreen2(), amber:M.ledAmber(), rgb:M.rgb() };
    led.green.emissiveIntensity = blink * pw; led.green2.emissiveIntensity = blink2 * pw; led.amber.emissiveIntensity = blink2 * .9 * pw;
    led.rgb.emissive.setHSL(.07 + .05 * Math.sin(this.t * .6), .95, .55);
    const tgt = (this.runningDevice && this.mode !== 'title' ? 2.2 : this.mode === 'title' ? .6 : .15) * pw;
    led.rgb.emissiveIntensity += (tgt - led.rgb.emissiveIntensity) * Math.min(1, dt * 3);
  }
  draw(now, started, manual) {
    // Feste Testschritte treiben den Aufbau auch ohne Ausgabe voran.
    if (this.skipRender) { this.jobFlags = 0; this.prepareFrame(); return; }
    // Rendern: ist das Fenster nicht aktiv (z. B. der Chat daneben), reichen wenige Bilder pro Sekunde; hinter Menüs reichen 30
    const menu = !!document.body.dataset.modal || document.body.classList.contains('show-build') || !document.getElementById('modal')?.classList.contains('hidden') || this.paused || document.body.classList.contains('settings-open'); // auch Pause und Einstellungen
    const drive = this.focusK > 0 && this.focusK < 1; // Kamerafahrt zum Monitor: voll flüssig, sonst hinkt die Seite darauf hinterher
    const minMs = !document.hasFocus() ? 140 : menu && !drive ? 30 : 0; this.throttled = minMs > 0;
    this.frameMs = Math.max(minMs, this.capMs || 0); // dazu die Bildraten-Grenze aus den Einstellungen
    if (!manual && !this.frameGate(now, this.frameMs)) { this.previousWork = performance.now() - started; return; }
    const h = this.history, rendering = performance.now();
    // Ein externer Messlauf kann renderFrame mit einer eigenen Zeitabfrage umschließen.
    const external = this.renderFrame !== World.prototype.renderFrame;
    const query = !external && h.beginGpu();
    const info = this.renderer.info, autoReset = info.autoReset, loading = !!this.loadingStage;
    if (autoReset) { info.autoReset = false; info.reset(); }
    try {
      this.prepareFrame();
      if (!this.loadingStage || this.loadingStage === 'present') {
        this.frameActive = true;
        this.renderFrame();
        if (this.loadingStage === 'present') this.finishLoading();
      }
    } finally {
      this.frameActive = false;
      if (query) h.endGpu();
      info.autoReset = autoReset;
    }
    const end = performance.now(); this.previousWork = end - started;
    const latest = h.record(now, rendering - started, end - rendering, this.jobFlags, info, this.facId);
    latest.loading = loading; latest.throttled = this.throttled; latest.quality = this.quality;
    latest.budgetMs = this.displayClock.period && Math.max(this.displayClock.period, this.capMs || 0);
    this.jobFlags = 0;
    if (!this.fpsMon) return;
    if (manual || this.throttled || this.loadingStage || document.hidden) { this.fpsMon.reset(now + 500); return; }
    // Das nächste Bild zeigt die Verspätung. Der Treiber liefert die zugehörige GPU-Zeit einige Bilder später.
    const row = h.get(h.sequence - 10), next = h.get(h.sequence - 9);
    if (row && next && !row.loading && !next.loading && row.site === next.site)
      this.fpsTick(row.at, next.intervalMs, Math.max(row.tickMs + row.renderMs, row.gpuMs || 0), row.budgetMs);
  }

  updateBulbGlows() {
    const glows = this.room?.bulbGlows;
    if (!glows?.length) return;
    const camera = this.camera;
    camera.updateMatrixWorld();
    for (const glow of glows) {
      if (!glow.visible) continue;
      const depth = -glow.getWorldPosition(tmpV).applyMatrix4(camera.matrixWorldInverse).z;
      // Maximal 12 % der Bildhöhe, auch direkt unter der Lampe.
      const size = THREE.MathUtils.clamp(.24 * depth / camera.projectionMatrix.elements[5], 0, .30);
      glow.scale.set(size, size, 1);
    }
  }
  renderFrame() {
    if (!this.frameActive && !this.loadingStage) { this.jobFlags = 0; this.updateFarmDetails(); }
    this.updateBulbGlows();
    this.zielzeichen.update(this.t); this.updateZielUmriss();
    this.vmCam.position.copy(this.camera.position); this.vmCam.quaternion.copy(this.camera.quaternion);
    deviceShadows(this);
    if (this.deviceLights) {
      floorView.mirrorOn.value = 0;
      if (this.deviceLights.spill) this.deviceLights.spill.visible = !this.empire && !this.heatMode;
      this.deviceLights.spillMat.uniforms.power.value = this.pw ?? 1;
    }
    let busy = !!(this.jobFlags & (JOB.pumpBuild | JOB.cables | JOB.lod | JOB.thumbnail | JOB.warmup | JOB.status));
    updateShadows(this,false);
    if (!busy && this.warmRoom && this.scene.environment && !this.empire && !this.buildQueue?.length && !this.cablesLeft) {
      this.compileRoom(this.scene);
      this.room.warmQuality = this.quality; this.warmRoom = false;
      this.jobFlags |= JOB.warmup; busy = true;
    }
    // Jede fällige Aufnahme bekommt auch in Bewegung einen freien Bildtakt.
    const mirror = this.floorReflection;
    let job = 0;
    for (let i=0; !busy && !job && i<3; i++) {
      const turn = ((this.captureTurn || 0) + i) % 3;
      if (turn === 0 && this.probes.update(this,true)) job = JOB.probe;
      if (turn === 1 && nextShadow(this)) job = JOB.shadow;
      if (turn === 2 && mirror?.render(this)) job = JOB.reflection;
      if (job) this.captureTurn = (turn+1) % 3;
    }
    this.jobFlags |= job;
    if (job !== JOB.reflection) mirror?.render(this,false);
    for (const e of (this.farm?.details || this.entries).values()) if (e.devCable && e.group.isLOD) {
      // Dünne Gerätekabel auch im ersten Bild nach dem Wechsel nur in der Nähe zeigen.
      const far = e.group.levels[2].distance * this.camera.zoom;
      e.devCable.visible = e.group.visible && this.camera.position.distanceToSquared(e.group.position) < far * far;
    }
    const r = this.renderer, low = this.quality === 'low', pass = low ? this.directGrade.pass : this.grade;
    const monitor = this.focusK > 0 && !!(this.fc?.page || this.fc?.seat);
    const u = pass.uniforms;
    u.time.value = this.t;
    u.detail.value = low || monitor ? 0 : 1; u.vignette.value = monitor ? 0 : 0.14;
    u.maskOut.value = low || monitor ? 0 : 1;
    if (low) {
      this.renderZiellicht(this.renderDirect);
      if (this.vm.root.visible) { r.autoClear = false; r.clearDepth(); r.render(this.vm.scene,this.vmCam); r.autoClear = true; }
      this.directGrade.render(r);
    } else {
      this.handPass.enabled = this.vm.root.visible; this.smaa.enabled = !monitor;
      this.deviceLights?.exhaust(this,this.gtao.copyMaterial.uniforms);
      this.composer.render();
    }
    for (const e of (this.farm?.details || this.entries).values()) if (e.group.isLOD) {
      const level = e.group.getCurrentLevel();
      if (e.drawnLevel !== undefined && level !== e.drawnLevel) this.jobFlags |= JOB.lod;
      e.drawnLevel = level;
    }
    for (const lod of this.roomLods) {
      const level = lod.getCurrentLevel();
      if (lod.drawnLevel !== undefined && level !== lod.drawnLevel) this.jobFlags |= JOB.lod;
      lod.drawnLevel = level;
    }
  }

  // Sicherung raus (Strom des Standorts gekappt): Licht flackert kurz und geht aus, nur das Notlicht über dem Ausgang bleibt; LEDs, Bildschirme und
  // Lampen werden dunkel, Lüfter laufen aus (e.running). Wieder an: kurz flackern, dann volles Licht
  updatePower(dt) {
    const off = !!this.game.summary?.[this.facId]?.tripped && this.mode !== 'title' && !this.empire;
    if (off !== this.pwOff) { const first = this.pwOff == null || this.pwFac !== this.facId; this.pwOff = off; this.pwFac = this.facId; this.pwT = first ? 9 : 0; this.screensDirty = true; if (!first) this.onPowerChange?.(off); } // beim Betreten ohne Flackern; onPowerChange: Haken für den Ton (UI)
    const t = (this.pwT = (this.pwT || 0) + dt), EMERG = 0; // ganz aus: das Notlicht ist eine eigene Leuchte (Licht-Art 'emerg', rooms.js exitSign)
    let f;
    if (off) f = t < 0.75 ? (Math.sin(t * 57) * Math.sin(t * 19 + 1.3) > -0.15 ? 1 - t * 0.5 : 0.1) : EMERG;
    else f = t < 0.4 ? (Math.sin(t * 64 + 0.5) > -0.2 ? Math.min(1, 0.3 + t * 2) : EMERG) : 1;
    if (this.t < this.betrieb.flickerUntil && Math.sin(this.t * 71) > 0) f *= .18;
    if (f === this.pw && this.lampFac === this.room) return; this.pw = f;
    this.lampBase ||= new WeakMap();
    if (!this.lampMats || this.lampFac !== this.room) { // Lampen-Materialien des Raums (Röhren, Schirme, Glühbirnen) und Geräte-Leuchten
      this.lampFac = this.room; const set = new Set([M.tube(), M.lampShade(), M.ledWhite(), M.ledBlue(), M.ledRed(), M.screen()]);
      this.room?.root.traverse((o) => { for (const m of [].concat(o.material || [])) if (/^(bareBulb|fairyBulb|basementBulb|basementBulbUltra)$/.test(m.name)) set.add(m); });
      this.lampMats = [...set];
    }
    for (const m of this.lampMats) { if (!this.lampBase.has(m)) this.lampBase.set(m, m.emissiveIntensity); m.emissiveIntensity = this.lampBase.get(m) * f; }
    for (const glow of this.room?.bulbGlows || []) glow.material.opacity = .46 * f;
    LOD_U.power.value = f; // Leuchten der zusammengefügten Fern-Stufen
  }
  updateDaylight(frac) {
    const hour = this.mode === 'title' ? 20 : frac * 24;
    const elev = Math.sin(((hour - 6.5) / 13) * Math.PI); // >0 tagsüber
    const day = this.sunUp = Math.max(0, elev);
    const profile = NIGHT_ROOM[this.facId], warehouse = this.facId === 'halle';
    const nightMix = 1 - THREE.MathUtils.smoothstep(elev, -.48, -.13);
    const def = this.def, span = Math.max(def.w, def.d);
    const az = ((hour - 6) / 12) * Math.PI;
    this.sun.position.set(def.w / 2 + Math.cos(az) * span * 1.5, Math.max(0.3, elev) * span * 2 + 2, def.d / 2 - Math.sin(az) * span * 0.8 - span);
    if (this.hoff) { const v = tmpV.copy(this.sun.position); v.x -= def.w/2; v.z -= def.d/2; const L = v.length(), need = (this.shadowSpan || 8) * 1.6; if (L < need) this.sun.position.set(def.w / 2, 0, def.d / 2).addScaledVector(v, need / L); } // ganzes Haus vor der Schattenkamera
    this.sun.target.position.set(def.w / 2, 0, def.d / 2);
    const sunUp = THREE.MathUtils.smoothstep(elev, -0.05, 0.1);
    this.sun.intensity = sunUp * (0.12 + day * 1.7);
    this.moon.intensity = 0.22 * (1 - THREE.MathUtils.smoothstep(elev, -0.1, 0.1)); this.moon.position.set(def.w / 2 - span * 0.4, span * 2.2, def.d / 2 - span * 1.6); this.moon.target.position.set(def.w / 2, 0, def.d / 2);
    const warm = Math.max(0, 1 - Math.abs(elev) * 3);
    this.sun.color.setRGB(1, 0.92 - warm * 0.25, 0.85 - warm * 0.4);
    this.hemi.intensity = .22 + day * .38;
    if (profile || warehouse) {
      this.hemi.intensity = THREE.MathUtils.lerp(this.hemi.intensity, profile?.hemi ?? .34, nightMix);
      if (profile) this.moon.intensity *= 1 - .72 * nightMix;
    }
    if (day <= 0) this.sun.color.setRGB(0.55, 0.65, 1.0);
    const night = SKY_NIGHT, dayc = def.style === 'fjord' ? SKY_FJORD : SKY_DAY, dusk = DUSK;
    const sky = this.skyColor ||= new THREE.Color();
    sky.copy(night).lerp(dayc, Math.min(1, day * 1.6)).lerp(dusk, warm * 0.45 * (elev > -0.3 ? 1 : 0));
    this.scene.background = sky;
    if (this.scene.fog) {
      const fog = this.scene.fog.color, indoor = INDOOR_FOG[def.style];
      if (indoor) fog.copy(night).lerp(indoor, Math.min(1, day * 1.6)).lerp(dusk, warm * .45 * (elev > -.3 ? 1 : 0));
      else fog.copy(sky);
    }
    if (this.sky) {
      const nightT = 1 - Math.min(1, day * 2.2);
      this.skyU.top.value.set(0x6fa3dc).lerp(TOP_DUSK, warm * 0.6).lerp(TOP_NIGHT, nightT);
      this.skyU.horizon.value.set(def.style === 'fjord' ? 0xd6e6f2 : 0xdfe9f2).lerp(HORIZON_DUSK, warm * 0.8).lerp(HORIZON_NIGHT, nightT);
      this.skyU.time.value = this.t; this.skyU.day.value = sunUp;
      this.skyU.sunDir.value.copy(this.sun.position).sub(this.sun.target.position).normalize();
      this.sky.position.set(def.w / 2, 0, def.d / 2); this.stars.position.copy(this.sky.position);
      this.stars.material.opacity = Math.max(0, nightT - 0.2) * 0.9; if (this.moonSp) this.moonSp.material.opacity = Math.min(1, Math.max(0, nightT - 0.15) * 1.4);
      for (const m of nightGround) m.color.copy(m.userData.day).lerp(m.userData.night || NIGHT_GRASS, nightT * 0.85);
      for (const m of nightMats) {
        m.color.setRGB(1, 1, 1).lerp(NIGHT_FACADE, nightT * .8);
        const emission = m.userData.nightEmission;
        m.emissiveIntensity = emission == null ? nightT * 1.3 : nightMix * emission;
      }
      const windowMat = this.windowMat ||= M.window();
      windowMat.color.set(0xbfe2ff).lerp(WINDOW_NIGHT, nightT); windowMat.opacity = 0.35 - 0.22 * nightT;
    }
    this.scene.environmentIntensity = 0.25 + day * 0.2;
    if (profile || warehouse) this.scene.environmentIntensity = THREE.MathUtils.lerp(
      this.scene.environmentIntensity, profile?.env ?? .48, nightMix);
    // Aufenthaltsort (Raum, Treppenhaus, verstaubter Keller)
    { const a = this.amb; this.hemi.intensity *= a.hemi; this.sun.intensity *= a.sun; this.moon.intensity *= a.moon; this.scene.environmentIntensity *= a.env; }
    const pw = this.pw ?? 1, shut = !!this.room?.windowless && !this.room.openRoof?.visible; // Oberlichter bleiben auch bei Stromausfall hell
    // Dämmerungslicht für Decke und Wände, die von den nach unten gerichteten Leuchten wenig abbekommen.
    this.fill.intensity = def.style === 'workshop' ? .22 * sunUp * Math.max(0, 1 - day * 2) * pw : 0;
    if (def.style === 'basement') this.moon.intensity *= 1 - this.lk.room; // Das Mondlicht hat keine Schattenkarte.
    const dark = (1 - pw) * (shut ? 1 : 1 - Math.min(1, day * 2)); // abends fehlt auch das Streulicht der Lampen; ohne Fenster (Werkstatt, Halle, RZ) auch tagsüber
    this.hemi.intensity *= 1 - 0.7 * dark; this.scene.environmentIntensity *= 1 - 0.7 * dark;
    if (shut) { this.sun.intensity *= 1 - 0.85 * dark; this.moon.intensity *= 1 - 0.85 * dark; } // ohne Schatten (Stufe niedrig) schiene die Sonne sonst durchs Dach
    if (this.house) for (const m of this.house.glass) m.emissiveIntensity = 0.06 + day * 0.48;
    const lampK = 0.75 + (1 - day) * 0.6;
    const exposure = 1 + (1 - day) * .065;
    this.renderer.toneMappingExposure = (LOOK[this.facId] || LOOK.kinder).exposure *
      (profile ? THREE.MathUtils.lerp(exposure, profile.exposure, nightMix) : exposure);
    if (this.vm?.hemi) { this.vm.hemi.intensity = (0.45 + day * 0.95) * (1 - 0.6 * dark); this.vm.key.intensity = (0.35 + day * 1.25) * (1 - 0.6 * dark); this.vm.hemi.color.set(day > 0.2 ? 0xfff6ea : 0xffd8a8); }
    const winK = 0.04 + 0.86 * Math.min(1, day * 1.6); // Fensterlicht: tagsüber hell, nachts fast aus (die Lampen bleiben)
    const emerg = Math.max(0, 1 - pw * 2.5); // Notlicht über dem Ausgang: nur ohne Strom (Akku)
    if (this.room?.shafts?.visible) {
      const u = this.room.shafts.userData.lightUniforms; u.time.value = this.t; u.light.value.set(pw, day);
      if (this.room.shafts.userData.panes) {
        const sun=this.sun, height=def.h/Math.max(1,sun.position.y-sun.target.position.y);
        u.sunSlope.value.set(sun.target.position.x-sun.position.x,sun.target.position.z-sun.position.z)
          .multiplyScalar(height).clampLength(0,def.h*1.6);
        u.sunSlope.value.x-=1.25; u.sunSlope.value.y-=2.2;
      }
      const panes = this.room.shafts.userData.panes;
      if (panes) panes.color.setRGB(.055+2.5*day,.07+2.32*day,.10+2.05*day);
    }
    if (this.empire) return;
    if (this.trackLamps && Math.abs(this.camera.position.x-this.lampX) + Math.abs(this.camera.position.z-this.lampZ) > 2) assignLamps(this);
    for (let i=0; i<(this.roomLights?.length || 0); i++) {
      const l = this.roomLights[i], L = this.lightSpecs[i];
      if (!L) continue;
      if (L.kind === 'monitor') {
        l.intensity = pcScreenState(this) === 'an' ? L.intensity * pw * this.lk.room * nightMix : 0;
      } else if (L.kind === 'emerg') l.intensity = L.intensity * emerg;
      else l.intensity = l.userData.output * (L.kind === 'window' ? winK : lampK)
        * (L.kind === 'hall' ? this.lk.hall : this.lk.room) * (L.kind === 'room' ? pw : 1);
      if (profile && L.kind === 'room' && !L.aim && L.pos[1] >= def.h - 1.1) {
        l.intensity *= THREE.MathUtils.lerp(1, L.ceilingHalo ? profile.halo : profile.lamp, nightMix);
        l.distance = L.dist * (1 - nightMix * (L.ceilingHalo ? .5 : .32));
      }
    }
  }

  // Großer Bildschirm im Rechenzentrum
  drawScreens() {
    if (!this.room) return;
    for (const sc of this.room.screens) {
      const g = sc.canvas.getContext('2d'), W = sc.canvas.width, H = sc.canvas.height;
      if (sc.kind === 'pc') { if (drawPcScreen(this, sc) !== false) sc.tex.needsUpdate = true; continue; } // Monitor in der Wohnung: derselbe Bildschirm wie beim Hinsetzen (monitor.js), neu hochgeladen nur, wenn sich etwas geändert hat
      const s = this.game.s; g.fillStyle = '#04101c'; g.fillRect(0, 0, W, H);
      if (this.game.summary?.[this.facId]?.tripped) { g.fillStyle = '#010203'; g.fillRect(0, 0, W, H); sc.tex.needsUpdate = true; continue; } // Sicherung raus: NOC-Wand dunkel
      g.fillStyle = '#7fe3ff'; g.font = 'bold 54px Arial'; g.fillText('HASHWERK · NOC', 40, 80);
      g.font = '34px monospace'; g.fillStyle = '#cfe';
      const btcH = this.game.algoHash('sha256');
      const lines = [`Datum        ${fmtDate(s.day)}`, `Hashrate     ${fmtHash(btcH)}`, `BTC-Kurs     ${fmtUSD(this.game.price('BTC'))}`, `Netzanteil   ${(btcH / this.game.netHash('BTC') * 100).toLocaleString('de-DE', { minimumFractionDigits: 4, maximumFractionDigits: 4 })} %`, `Vermögen     ${fmtUSD(this.game.netWorth())}`];
      lines.forEach((l, i) => g.fillText(l, 40, 160 + i * 62));
      const hist = s.stats.history.slice(-120); if (hist.length > 2) { const mx = Math.max(...hist.map((x) => x.n)) || 1; g.strokeStyle = '#38f39a'; g.lineWidth = 4; g.beginPath(); hist.forEach((p, i) => { const x = 620 + (i / (hist.length - 1)) * 370, y = 460 - (p.n / mx) * 300; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); }
      sc.tex.needsUpdate = true;
    }
  }
}
