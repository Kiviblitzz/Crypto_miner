import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { Game } from '../src/sim/game.js';
import { FACILITY } from '../src/data/world.js';
import { Weltbetrieb, holdAction, holdProgress, carryKg, writeHeatPixels, sourceState } from '../src/world/betrieb3d.js';

test('Putzhinweis gilt auch bei Staub nur im Einschub', () => {
  const o = { uid: 4, type: 'tower', dust: 0.15 }, aim = { uid: 4 };
  assert.equal(holdAction(aim, o), null);
  o.dust = 0.16;
  assert.equal(holdAction(aim, o).seconds, 1.2);
  o.type = 'shelf';
  o.dust = 0.1; o.items = [{ dust: 0.16 }];
  assert.equal(holdAction(aim, o).seconds, 2.5);
  assert.equal(holdAction({ uid: 5 }, o), null);
  const w = cellar();
  w.entries.set(o.uid, { obj: o });
  w.betrieb.hold = { kind: 'clean', uid: o.uid };
  assert.ok(w.betrieb.matches(aim));
  o.items[0].dust = 0.15;
  assert.equal(w.betrieb.matches(aim), false);
  w.entries.delete(o.uid);
  assert.equal(w.betrieb.matches(aim), false);
});

test('Kasten wählt nur den ersten gefallenen Schalter', () => {
  const aim = { prop: { action: 'breaker' } };
  assert.equal(holdAction(aim, null, [{ i: 0, tripped: false }]), null);
  const action = holdAction(aim, null, [{ i: 0 }, { i: 1, tripped: true }, { i: 2, tripped: true }]);
  assert.equal(action.ck, 1);
  assert.equal(action.seconds, 0.8);
});

test('Ring bleibt zwischen leer und voll, auch bei einem langen Bild', () => {
  assert.equal(holdProgress(0.6, 1.2), 0.5);
  assert.equal(holdProgress(3, 2.5), 1);
  assert.equal(holdProgress(-0.2, 0.8), 0);
});

test('Traglast unterscheidet bestückte Geräte und ortsfeste Hardware', () => {
  const tower = { type: 'tower' }, kg = carryKg(tower);
  assert.ok(kg > 0 && kg <= 25);
  assert.ok(carryKg({ ...tower, parts: { gpus: ['a', 'b'] } }) > kg);
  for (const type of ['fan', 's9', 'crate']) assert.ok(carryKg({ type }) > 0 && carryKg({ type }) <= 25);
  for (const type of ['shelf', 'rack', 'crac', 'container']) assert.equal(carryKg({ type }), 0);
});

test('Wärmetextur verwendet feste Celsius-Farben mit fließenden Übergängen', () => {
  const pixels = new Uint8Array(24);
  assert.deepEqual(writeHeatPixels([18, 20, 24, 28, 35, 46], pixels), { min: 18, max: 46 });
  assert.deepEqual([...pixels], [
    43, 108, 255, 255, 43, 108, 255, 255, 114, 161, 160, 255,
    185, 214, 64, 255, 255, 138, 31, 255, 255, 59, 31, 255,
  ]);
  const zweiterRaum = new Uint8Array(12);
  writeHeatPixels([7, 4, 17], zweiterRaum, 21);
  assert.deepEqual(zweiterRaum.slice(0, 4), pixels.slice(12, 16));
});

test('Abschaltung hat Vorrang vor kratzendem Lüfter und Staub', () => {
  const a = { watt: 30, st: 'fan', dust: 0.8 };
  assert.equal(sourceState(a, false), 'fanbad');
  assert.equal(sourceState(a, true), 'off');
  assert.equal(sourceState({ ...a, watt: 0 }, false), 'off');
  assert.equal(sourceState({ ...a, st: 'unstable' }, false), 'unstable');
});

// Szene und Simulation ohne WebGL-Kontext. So lassen sich auch die gezeichneten Geometrien prüfen.
function cellar(model = new THREE.Group()) {
  const game = new Game(); game.newGame(); game.s.unlocked.push('keller');
  game.s.current = 'keller'; game.s.feat = null; game.s.chapter = 2; game.dayUpdate(true);
  const w = { game, facId: 'keller', def: FACILITY.keller, mode: 'play', t: 0, entries: new Map(),
    scene: new THREE.Scene(), icons: { warn: new THREE.Texture() }, player: { load: 0 },
    room: { props: [{ action: 'breaker', c: [6.88, 1.52, 2.98] }] } };
  w.betrieb = new Weltbetrieb(w, model); w.betrieb.load(); return w;
}

test('Kasten-GLB zeigt den echten Ausfall, Teilfortschritt und die Rückstellung', async () => {
  const data = await readFile(new URL('../src/assets/models/breaker_box.glb', import.meta.url));
  const glb = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '');
  const w = cellar(glb.scene.getObjectByName('breaker_box')), b = w.betrieb, g = w.game;
  for (const x of [1.25, 2.25]) g.addObject('keller', 's17', x, 2.25, 0, null, true).mode = 'on';
  g.refreshOpsSites(['keller']); g.s.fac.keller.breakers[0].h = .98; g.opsStep(.03);
  b.syncBox(g.summary.keller.circuits); b.updateMarkers();
  assert.ok(b.box.children.some(m => m.material.color.getHex() === 0xff4d4f));
  assert.equal(b.markers.count, 1);
  const tripped = b.hebel[0].rotation.x, aim = { prop: w.room.props[0] };
  let taps = 0, shake = 0; w.primaryAction = () => ++taps; w.shake = k => { shake = k; }; w.aim = aim;
  assert.ok(b.beginHold(aim)); b.advanceHold(.4, aim); assert.equal(b.hold.p, .5);
  b.releaseHold(); assert.equal(taps, 0); assert.ok(g.summary.keller.circuits[0].tripped);
  b.beginHold(aim); b.advanceHold(.8, aim); b.releaseHold();
  b.syncBox(g.summary.keller.circuits); b.updateMarkers();
  assert.equal(taps, 0); assert.equal(shake, .15); assert.equal(b.hold, null);
  assert.equal(b.markers.count, 0); assert.equal(g.s.inc[0].open, false);
  assert.notEqual(b.hebel[0].rotation.x, tripped);
  assert.ok(b.box.children.every(m => m.material.color.getHex() !== 0xff4d4f));
  b.syncBox(Array.from({ length: 12 }, (_, i) => ({ i, tripped: i % 2 === 0 })));
  assert.ok(b.box.children.length <= 10, 'auch zwölf Automaten werden nach Material zusammengefasst');
  for (const x of [1.25, 2.25, 4.25, 5.25]) g.addObject('keller', 's9', x, 3.25, 0, null, true).mode = 'on';
  const grip = b.boxModel.getObjectByName('Hauptschaltergriff'), y = grip.position.y;
  g.refreshOpsSites(['keller']); b.syncBox(g.summary.keller.circuits);
  assert.ok(g.summary.keller.mainTrip);
  assert.ok(grip.position.y < y, 'Haupthebel steht unten');
  for (const o of g.s.fac.keller.objects) o.mode = 'off';
  g.refreshOpsSites(['keller']); b.syncBox(g.summary.keller.circuits);
  assert.equal(grip.position.y, y);
});

test('Boden-UVs treffen die tatsächliche warme Abluftzelle in allen vier Drehungen', () => {
  const w = cellar(), b = w.betrieb, g = w.game;
  const o = g.addObject('keller', 's3', 3.25, 2.25, 0, null, true); o.mode = 'on';
  w.heatMode = true;
  for (const [rot, dx, dz] of [[0,0,1],[1,-1,0],[2,0,-1],[3,1,0]]) {
    o.rot = rot; g.refreshOpsSites(['keller']); w.t += .3; b.updateHeat();
    b.floor.updateMatrixWorld(true);
    const sample = sign => {
      const start = new THREE.Vector3(o.x + sign * .5 * dx, 1, o.z + sign * .5 * dz);
      const [hit] = new THREE.Raycaster(start, new THREE.Vector3(0,-1,0)).intersectObject(b.floor);
      const { width, height, data } = b.floor.material.map.image;
      const j = 4 * (Math.floor(hit.uv.x * width) + Math.floor(hit.uv.y * height) * width);
      return data[j] - data[j + 2];
    };
    assert.ok(sample(-1) > sample(1), 'Auslass wärmer bei rot=' + rot);
    const m = new THREE.Matrix4(); b.exhaust.getMatrixAt(0, m);
    const arrow = new THREE.Vector3().setFromMatrixPosition(m);
    assert.ok((arrow.x - o.x) * dx + (arrow.z - o.z) * dz < 0);
  }
});

test('Unterbrochener Hauptanschluss hat keine Abluft trotz angeforderter Leistung', () => {
  const w = cellar(), b = w.betrieb, g = w.game;
  for (const x of [1.25, 2.25, 4.25, 5.25]) g.addObject('keller', 's9', x, 2.25, 0, null, true).mode = 'on';
  g.refreshOpsSites(['keller']);
  const sm = g.summary.keller;
  assert.ok(sm.mainTrip && [...sm.per.values()].every(a => a.watt > 0));
  w.heatMode = true; b.updateHeat();
  assert.equal(b.exhaust.count, 0);
});

test('Temperaturschild weicht Statusblasen auch bei geneigter Kamera aus', () => {
  const w = cellar(), b = w.betrieb, camera = new THREE.PerspectiveCamera(70);
  const group = new THREE.Group(), sprite = new THREE.Sprite();
  sprite.scale.setScalar(.2); sprite.position.y = .72; group.add(sprite); w.scene.add(group);
  const o = { uid: 3, x: 0, z: 0 };
  w.entries.set(o.uid, { obj: o, group, sprite });
  b.hotList = [o]; b.temps = new THREE.InstancedMesh(new THREE.PlaneGeometry(.54, .20), new THREE.MeshBasicMaterial(), 1);
  for (const x of [0, 1]) {
    camera.position.set(x, 1.62, 2); camera.lookAt(0, .35, 0);
    b.layoutTemps(camera);
    const m = new THREE.Matrix4(); b.temps.getMatrixAt(0, m);
    const center = new THREE.Vector3().setFromMatrixPosition(m).applyMatrix4(camera.matrixWorldInverse);
    const status = sprite.getWorldPosition(new THREE.Vector3()).applyMatrix4(camera.matrixWorldInverse);
    const screenY = (p, dy) => p.clone().add(new THREE.Vector3(0, dy, 0)).applyMatrix4(camera.projectionMatrix).y;
    assert.ok(screenY(center, -.1) > screenY(status, .1));
  }
});

test('Tragen trennt den Strom, ein gespeicherter Tower behält Modus, Teile und Platz', () => {
  const w = cellar(), g = w.game, b = w.betrieb;
  const o = g.addObject('keller', 'tower', 2.25, 2.25, 0,
    { mobo: 'h55', cpu: 'cel33', psu: 'psu650', gpus: ['rhd5870'] }, true);
  o.mode = 'on'; o.os = 'xp'; g.refreshOpsSites(['keller']);
  const watts = () => g.summary.keller.per.get(o.uid).watt;
  assert.ok(watts() > 0);
  w.entries.set(o.uid, { obj: o }); w.aim = { uid: o.uid };
  w.vm = { carryDevice: () => new THREE.Group(), setCarry() {} };
  w.startPlacement = (type, moveUid) => { w.placing = { type, moveUid }; };
  w.updatePlacement = () => {}; b.placeArrows = new THREE.Group();
  b.carry(); assert.equal(w.placing.carried, o); assert.ok(w.player.load > 0); assert.equal(watts(), 0);
  const saved = JSON.parse(JSON.stringify(g.s)).fac.keller.objects.find(obj => obj.uid === o.uid);
  assert.equal(saved.mode, 'on'); assert.equal(saved.x, 2.25); assert.deepEqual(saved.parts, o.parts);
  const p = w.placing; w.placing = null; b.endPlacement(p);
  assert.ok(watts() > 0); assert.equal(w.player.load, 0); assert.equal(o.x, 2.25);
});

test('Geist meldet den Kreis beim Bewegen und warnt in zwei Laststufen', () => {
  const w = cellar(), b = w.betrieb, g = w.game, calls = [];
  g.addObject('keller', 's17', 5.25, 2.25, 0, null, true).mode = 'on'; g.refreshOpsSites(['keller']);
  w.ghostOk = new THREE.MeshStandardMaterial(); w.footprint = new THREE.Mesh();
  w.onPlaceInfo = info => calls.push(info); b.placeArrows = new THREE.Group();
  for (const [type, color] of [['s3', 0xbfe6ff], ['l3', 0xffc53d], ['s9', 0xff514a]]) {
    const p = { type, ghost: new THREE.Mesh(), x: 4.25, z: 2.25, rot: 0, valid: true };
    b.placement(p);
    assert.equal(p.info.ck, 1); assert.equal(p.info.name, 'B');
    assert.ok(p.info.r > g.summary.keller.circuits[1].r);
    assert.equal(p.ghost.material.color.getHex(), color);
    p.z += .5; b.placement(p); b.placement(p);
  }
  assert.equal(calls.length, 6);
});

test('Zielwechsel bricht Druckluft ab. Nur fertiges Putzen entfernt den Staubvorfall', () => {
  const w = cellar(), b = w.betrieb, g = w.game;
  const o = g.addObject('keller', 'shelf', 3.25, 2.25, 0, null, true); o.dust = .6;
  const group = new THREE.Group(); group.position.set(o.x, 0, o.z); w.entries.set(o.uid, { obj: o, group });
  g.startIncident('dust', 'keller', o.uid); w.quality = 'low'; w.aim = { uid: o.uid };
  const blast = []; w.vm = { setCleaning() {} }; b.audio = { airBlast: on => blast.push(on), holdTick() {}, holdDone() {}, dustPuff() {} };
  b.beginHold(w.aim); b.advanceHold(1.25, w.aim); assert.equal(b.hold.p, .5);
  b.advanceHold(.1, null); assert.equal(b.hold, null); assert.equal(o.dust, .6); assert.ok(g.s.inc[0].open);
  b.beginHold(w.aim); b.advanceHold(2.5, w.aim);
  assert.deepEqual(blast, [true, false, true, false]);
  assert.equal(o.dust, 0); assert.equal(g.s.inc[0].open, false); assert.equal(b.hold, null);
  assert.equal(b.puff.geometry.drawRange.count, 12); assert.ok(b.puff.visible);
});

test('Raumton folgt der Kamera pro Bild und meldet die Geräte höchstens fünfmal pro Sekunde', () => {
  const w = cellar(), b = w.betrieb, g = w.game, calls = [];
  const o = g.addObject('keller', 's3', 2.25, 2.25, 0, null, true); o.mode = 'on'; o.hp = 35;
  g.addObject('keller', 'fan', 3.25, 2.25, 0, null, true).mode = 'off'; g.refreshOpsSites(['keller']);
  let heard = 0; w.camera = new THREE.PerspectiveCamera();
  b.audio = { setListener: () => heard++, setSources: sources => calls.push(sources.map(s => ({ ...s }))) };
  for (let i = 0; i < 60; i++) { w.t = i / 60; b.frame(1/60, 1/60); }
  assert.equal(heard, 60); assert.equal(calls.length, 5);
  assert.deepEqual(calls[0].map(s => [s.kind, s.state]), [['asic','fanbad'], ['fan','off']]);
  assert.equal(calls[0][0].x, 2.25); assert.ok(calls[0][0].level > 0);
  w.empire = true; w.t = 1.2; b.frame(1/60, 1/60); assert.deepEqual(calls.at(-1), []);
});
