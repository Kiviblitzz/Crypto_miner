import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { World } from '../src/world/world.js';
import { Ziellicht } from '../src/world/ziellicht.js';
import { preloadAssets, hasAsset } from '../src/world/assets.js';
import { buildHolder, farmModel, objectModel, updateRackLights, disposeTree } from '../src/world/models.js';
import { farmOverview } from '../src/world/instanzen.js';
import { FACILITY } from '../src/data/world.js';
import { PLACEABLE } from '../src/data/hardware.js';
import { assetFor } from '../src/world/modelmap.js';
import { Weltbetrieb } from '../src/world/betrieb3d.js';
import { Game } from '../src/sim/game.js';
import { grossfarmReihen } from '../scripts/playtest/scenarios-technik.mjs';

// Dieselben GLBs wie in Vite, aus dem Arbeitsverzeichnis statt vom Webserver.
const manifest = {};
const hardware = Object.values(PLACEABLE).filter(d => ['device', 'rig', 'holder', 'cooling'].includes(d.kind));
const names = new Set(hardware.map(d => assetFor(d.kind, d.id, d.look)).filter(Boolean));
for (const name of [...names, 'gpu_blower', 'gpu_dual', 'gpu_triple', 'mainboard_atx', 'cpu_cooler', 'psu_atx']) {
  const file = await readFile(new URL('../src/assets/models/' + name + '.glb', import.meta.url));
  manifest[name + '.glb'] = 'data:model/gltf-binary;base64,' + file.toString('base64');
}
const progress = globalThis.ProgressEvent;
globalThis.ProgressEvent ??= class extends Event {};
try { await preloadAssets(null, manifest); } finally { if (!progress) delete globalThis.ProgressEvent; }
assert.ok(hasAsset('asic_s9'));

test('Acht Miner belegen acht Regalfächer innerhalb der Stellfläche', () => {
  const shelf = buildHolder('shelf', Array.from({ length: 8 }, () => ({ id: 's19' })));
  const bays = shelf.children.filter(n => n.userData.shelfSlot != null);
  assert.equal(bays.length, 8);
  assert.equal(new Set(bays.map(n => n.position.toArray().join(','))).size, 8);
  const size = new THREE.Box3().setFromObject(shelf, true).getSize(new THREE.Vector3());
  assert.ok(Math.abs(size.x - 1) < .001 && Math.abs(size.z - .5) < .001);
  disposeTree(shelf);
});

test('Die Rack-Instanz bewahrt jeden belegten Leuchtplatz und die Innenfläche', () => {
  const { mid, far } = farmModel({ type: 'rack', items: Array.from({ length: 12 }, () => ({ id: 's19' })) });
  for (const g of [mid, far]) {
    const e = g.attributes.emis.array;
    assert.ok(e.every(v => v <= 0), 'Keine statisch leuchtenden GLB-Lampen');
    assert.deepEqual([...new Set(e.filter((v, i) => i % 3 === 0 && v < 0))], g === far ? [-14] : Array.from({ length: 13 }, (_, i) => -i - 1));
    g.dispose();
  }
});

test('Rack zeigt laufende, pausierte und defekte Einschübe gleichzeitig und wird ausgeschaltet dunkel', () => {
  const rack = { uid: 1, type: 'rack', x: 2, z: 2, mode: 'auto', items: [{ id: 's19' }, { id: 's19' }, { id: 's19', b: 1 }] };
  const a = { watt: 3250, status: 'partial', units: [{ type: 's19', n: 2, part: .5 }] };
  const model = objectModel(rack), lamps = model.getObjectByName('Rackleuchten');
  updateRackLights(model, rack, a);
  const em = lamps.geometry.attributes.emis;
  assert.ok(em.getY(0) > em.getX(0), 'grün');
  assert.ok(em.getX(24) > em.getY(24) && em.getY(24) > 1, 'gelb');
  assert.ok(em.getX(48) === 6 && em.getY(48) < .5, 'rot');
  assert.ok(em.getZ(72) > em.getY(72), 'blauer Innenschein');
  rack.mode = 'off'; updateRackLights(model, rack, a);
  assert.ok(em.array.every(n => n === 0));
  disposeTree(model);
});

function reihen(count) {
  const pillars = [];
  for (let x = 0; x <= 64; x += 8) for (const z of [0, 39.5]) pillars.push({ x0: x - .5, x1: x + .5, z0: z, z1: z + .5 });
  return grossfarmReihen(count, pillars).map((p, i) => ({ ...p, uid: i + 1, type: 's19', mode: 'on' }));
}

function eingang() {
  const cam = new THREE.PerspectiveCamera(60, 1366 / 768, .05, 700);
  cam.position.set(1.6, 1.62, 20); cam.lookAt(52, 1.62, 18); cam.updateMatrixWorld();
  return cam;
}

function zaehler(cam) {
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  const count = { meshes: 0, batches: 0, dreiecke: 0 };
  function visit(o) {
    if (!o.visible) return;
    if (o.isLOD) o.update(cam);
    if (o.isMesh && (!o.frustumCulled || frustum.intersectsObject(o))) {
      const n = o.isInstancedMesh ? o.count : 1;
      if (!n) return;
      count[o.isInstancedMesh ? 'batches' : 'meshes']++;
      count.dreiecke += n * (o.geometry.index || o.geometry.attributes.position).count / 3;
    }
    for (const child of o.children) visit(child);
  }
  return { count, visit };
}

function halle(objects, camera) {
  const per = new Map(objects.map(o => [o.uid, { watt: 3250, status: 'ok', ck: 0, units: [{ heatHeld: 0 }] }]));
  const game = new Game(); game.newGame(); game.s.fac.fjord.objects = objects;
  game.summary.fjord = { per, circuits: [{}] };
  const w = Object.assign(Object.create(World.prototype), {
    game, camera, facId: 'fjord', def: FACILITY.fjord, player: { pos: camera.position }, quality: 'high', mode: 'play',
    entries: new Map(), scene: new THREE.Scene(), objGroup: new THREE.Group(),
    room: { root: new THREE.Group(), blocked: [], props: [] }, icons: { warn: null, broken: null, sleep: null }, towerLights: [],
    // Der Zähler misst nur den Farbpass der Geräte. Raum, Kabel, HUD und Nachbearbeitung misst der Playtest.
    pumpCables() { this.cablesLeft = false; }, syncPeople() {}, updateSolar() {}, updateSeason() {}, syncParcels() {}, prepThumbs() {},
  });
  w.betrieb = new Weltbetrieb(w); w.betrieb.load();
  return w;
}

function fertig(w) {
  for (let n = 0; w.buildQueue?.length || w.cablesLeft || w.farm?.dirty || w.farm?.cablesDirty; n++) {
    assert.ok(n < 2000, 'Warteschlange läuft leer');
    w.pumpBuild();
  }
}

test('Vorwärmen erfasst Einzelmodell und farbigen Batch vor dem ersten Gerät', () => {
  const w = halle(reihen(300), eingang()), room = w.room.root;
  const vorher = {}, farbe = {}, aufnahme = {}, tiefe = new THREE.MeshDepthMaterial(), maske = new THREE.ShaderMaterial();
  w.composer = { readBuffer: farbe }; w.probes = { cube: aufnahme }; w.outline = { depthMaterial: tiefe, prepareMaskMaterial: maske };
  let ziel = vorher;
  const varianten = [];
  w.renderer = {
    getRenderTarget: () => ziel, setRenderTarget: rt => { ziel = rt; },
    compile(root, camera, scene) {
      assert.equal(camera, w.camera); assert.equal(scene, w.scene);
      root.traverse(o => {
        for (const mat of [].concat(o.material || [])) varianten.push({ mat, ziel, instanz: !!o.isInstancedMesh, farbig: !!o.instanceColor });
      });
    },
  };
  const stufen = ['high', 'medium', 'low'].map(q => {
    w.quality = q;
    w.compileRoom(room);
    assert.equal(ziel, vorher); assert.equal(room.children.length, 0);
    return [q, varianten.splice(0)];
  });
  w.syncObjects(); fertig(w);
  const rec = [...w.farm.records.values()].find(e => e.slot >= 0);
  const batch = rec.batch.mesh, detail = w.detailFor(rec.obj.uid).group;
  assert.ok(batch.instanceColor);
  const material = detail.levels[2].object.children.find(m => m.material === batch.material)?.material;
  assert.ok(material, 'Fernstufe am Einzelmodell und Batch teilen ihr Material');
  for (const [q, warm] of stufen) {
    for (const rt of q === 'low' ? [null, aufnahme] : [farbe]) {
      assert.ok(warm.some(v => v.ziel === rt && v.mat === material && !v.instanz), q + ' · Einzelmodell');
      assert.ok(warm.some(v => v.ziel === rt && v.mat === material && v.instanz && v.farbig), q + ' · Instanzfarbe');
    }
    if (q !== 'low') {
      assert.ok(warm.some(v => v.ziel === farbe && v.mat === tiefe && v.instanz && v.farbig));
      assert.ok(warm.some(v => v.ziel === farbe && v.mat === maske && !v.instanz));
    }
  }
  w.farm.dispose();
});

test('Fjord am Eingang: sichtbare Gerätemeshes, Instanz-Batches und Dreiecke', t => {
  const cam = eingang(), vorlage = objectModel({ type: 's19' });
  const rows = [];
  for (const n of [100, 1000, 3000, 7200]) {
    const objects = reihen(n), vorher = zaehler(cam), nachher = zaehler(cam);
    for (const o of objects) {
      vorlage.position.set(o.x, 0, o.z); vorlage.rotation.y = -o.rot * Math.PI / 2;
      vorlage.updateMatrixWorld(true); vorher.visit(vorlage);
    }
    const w = halle(objects, cam);
    w.syncObjects();
    fertig(w);
    w.objGroup.updateMatrixWorld(true); nachher.visit(w.objGroup);
    assert.equal(w.entries.size, n);
    rows.push({ n, vorher: vorher.count, nachher: nachher.count });
    t.diagnostic(JSON.stringify(rows.at(-1)));
    w.farm?.dispose(); disposeTree(w.objGroup);
  }
  disposeTree(vorlage);
  assert.deepEqual(rows[0].nachher, rows[0].vorher);
  for (const { nachher } of rows.slice(1)) {
    assert.ok(nachher.batches > 0, 'Gleiche Fernmodelle zusammen zeichnen');
    assert.ok(nachher.meshes + nachher.batches < 180);
    assert.ok(nachher.dreiecke < 560000);
  }
});

test('Zielstrahl trifft die einzelne Ferninstanz. Drehen und Abbau behalten die UID', () => {
  const objects = reihen(1000), cam = eingang(), w = halle(objects, cam);
  const o = objects.find(o => o.x === 32.25 && o.z === 19.25);
  w.syncObjects(); fertig(w);
  const rec = w.entries.get(o.uid);
  assert.ok(rec.slot >= 0);
  const y = rec.group.userData.bbox.getCenter(new THREE.Vector3()).y;
  cam.position.set(o.x, 1.62, o.z + 5.5); cam.lookAt(o.x, y, o.z); cam.updateMatrixWorld();
  Object.assign(w, { raycaster: new THREE.Raycaster(), zielzeichen: new Ziellicht(), outline: {}, selBox: {}, doorGroup: new THREE.Group(), drops: new Map(), unpackOk: () => false });
  w.updateAim();
  assert.equal(w.aim?.uid, o.uid);
  const d = w.entries.get(o.uid);
  assert.ok(d.group.isLOD && rec.slot < 0 && d.group.userData.fans.length > 0);
  assert.match(w.betrieb.prompt(w.aim, 'Ansehen'), /Swarm S19 Pro/);
  let inspected; w.onInteract = uid => { inspected = uid; }; w.primaryAction(); assert.equal(inspected, o.uid);
  o.dust = .84; assert.equal(w.betrieb.action(w.aim)?.kind, 'clean');
  cam.position.set(o.x, 1.62, 20); w.updateFarmDetails(); fertig(w);
  assert.equal(w.entries.get(o.uid), d);
  w.aim = null; cam.position.set(1.6, 1.62, 20); w.updateFarmDetails(); fertig(w);
  assert.equal(w.entries.get(o.uid), rec);
  o.x += 8; o.rot = 1; w.syncObjects(); fertig(w);
  const moved = w.entries.get(o.uid);
  const matrix = new THREE.Matrix4(); moved.batch.mesh.getMatrixAt(moved.slot, matrix);
  assert.ok(matrix.elements.every((v, i) => Math.abs(v - moved.group.matrix.elements[i]) < 1e-6));
  assert.equal(matrix.elements[12], o.x); assert.equal(matrix.elements[2], 1);
  w.game.s.fac.fjord.objects = objects.filter((_, i) => i % 2 === 0);
  w.syncObjects(); fertig(w);
  assert.equal(w.entries.size, 500);
  assert.equal(w.objGroup.children.reduce((n, m) => n + (m.isInstancedMesh ? m.count : 1), 0), 500);
  assert.ok(w.game.facObjects('fjord').every(o => w.entries.has(o.uid)));
  const batches = w.objGroup.children.filter(m => m.isInstancedMesh), disposed = new Set();
  const geometries = new Set([...w.farm.models.values()].flatMap(m => [m.mid, m.far]));
  for (const resource of [...batches, ...geometries]) resource.addEventListener('dispose', () => disposed.add(resource));
  w.game.s.fac.fjord.objects = [];
  w.syncObjects(); assert.equal(w.objGroup.children.length, 0); assert.equal(w.entries.size, 0);
  assert.equal(disposed.size, geometries.size + batches.length);
});

test('Vier Betriebsfarben am Instanzplatz, auch nach Vertauschen der Plätze', () => {
  const objects = reihen(1000), w = halle(objects, eingang());
  w.syncObjects(); fertig(w);
  const b = w.entries.get(objects.at(-1).uid).batch, e = b.slots.at(-1), o = e.obj, c = new THREE.Color();
  const color = () => { w.updateStatus(); e.batch.mesh.getColorAt(e.slot, c); return c.getHex(); };
  assert.equal(color(), 0x3ddc84);
  o.mode = 'off'; assert.equal(color(), 0x13181a);
  o.mode = 'on'; o.hotOff = true; assert.equal(color(), 0xff841a);
  o.hotOff = false; o.broken = true; assert.equal(color(), 0xff2444);
  const first = b.slots[0].obj;
  w.game.s.fac.fjord.objects = objects.filter(o => o !== first); w.syncObjects(); fertig(w);
  assert.equal(e.slot, 0); b.mesh.getColorAt(0, c); assert.equal(c.getHex(), 0xff2444);
  const sm = w.game.summary.fjord;
  o.broken = false; sm.circuits.push({ tripped: true }); sm.per.get(o.uid).ck = 1;
  assert.equal(color(), 0x13181a);
  sm.per.get(o.uid).ck = 0; assert.equal(color(), 0x3ddc84);
  w.farm.dispose();
});

test('Verkauf bis auf 100 Geräte räumt Instanzen und verkaufte Auswahl ab', () => {
  const objects = reihen(1000), w = halle(objects, eingang());
  w.selBox = {}; w.outline = {};
  w.syncObjects(); fertig(w); w.select(objects.at(-1).uid);
  w.game.s.fac.fjord.objects = objects.slice(0, 100);
  w.syncObjects(); fertig(w);
  assert.equal(w.selected, null);
  assert.equal(w.entries.size, 100);
  assert.ok(w.objGroup.children.every(m => m.isLOD));
  disposeTree(w.objGroup);
});

test('Nahmodell bleibt im Übergangsbereich stabil und lässt sich mit Z versetzen', () => {
  const objects = reihen(1000), cam = eingang(), w = halle(objects, cam), g = w.game;
  g.s.current = 'fjord'; g.s.unlocked.push('fjord'); g.s.feat = null; g.dayUpdate(true);
  g.on('objects', id => { if (id === 'fjord') w.syncObjects(); });
  const o = objects.find(o => o.x === 32.25 && o.z === 19.25);
  w.syncObjects(); fertig(w);
  const walk = dz => { cam.position.set(o.x, 1.62, o.z + dz); w.updateFarmDetails(); fertig(w); };
  walk(3.8); const d = w.entries.get(o.uid); assert.ok(d.group.isLOD);
  walk(4.4); assert.equal(w.entries.get(o.uid), d);
  walk(5.4); assert.ok(w.entries.get(o.uid).slot >= 0);
  walk(4.4); assert.ok(w.entries.get(o.uid).slot >= 0);
  walk(1);
  w.aim = { uid: o.uid };
  Object.assign(w, { raycaster: new THREE.Raycaster(), outline: {}, selBox: {}, drops: new Map(),
    vm: { setTablet() {}, carryDevice: () => new THREE.Group(), setCarry() {} },
    gridHelper: new THREE.Group(), footprint: new THREE.Mesh(), floorPlane: new THREE.Plane(new THREE.Vector3(0, 1, 0)),
    ghostOk: new THREE.MeshStandardMaterial(), ghostBad: new THREE.MeshStandardMaterial() });
  // Nur die Browser-Zeichenfläche für das Zonenbild ersetzen.
  w.betrieb.zones = new THREE.Group();
  w.betrieb.zoneCanvas = { width: 1, height: 1, getContext: () => ({ clearRect() {}, fillRect() {}, fillText() {} }) };
  w.betrieb.zones.material = { map: new THREE.Texture() };
  cam.position.set(33.75, 1.62, 20.25); cam.lookAt(32.25, 0, 20.25); cam.updateMatrixWorld();
  w.player.pos = new THREE.Vector3(33.75, 0, 20.25); w.player.radius = .2;
  w.betrieb.carry();
  assert.equal(w.placing.carried, o); assert.equal(w.entries.get(o.uid).group.visible, false);
  assert.equal(g.summary.fjord.per.get(o.uid).watt, 0);
  assert.ok(w.placing.valid); assert.equal(w.placing.z, 20.25);
  w.betrieb.carry(); fertig(w);
  assert.equal(w.placing, null); assert.equal(o.z, 20.25);
  assert.ok(g.summary.fjord.per.get(o.uid).watt > 0);
  assert.equal(w.entries.get(o.uid).group.visible, true);
  w.farm.dispose();
});

test('Die Übersicht zeichnet 3.000 S19 gemeinsam und gibt ihren Puffer frei', () => {
  const parent = new THREE.Group();
  farmOverview(parent, reihen(3000), World.prototype.objKey);
  const [mesh] = parent.children;
  assert.equal(parent.children.length, 1); assert.equal(mesh.count, 3000);
  let released = 0;
  for (const resource of [mesh, mesh.geometry]) resource.addEventListener('dispose', () => ++released);
  disposeTree(parent); assert.equal(released, 2);
});

test('Zweites Objektereignis während des Aufbaus behält erledigte Arbeit und verwirft verkaufte Geräte', () => {
  const objects = reihen(3000), w = halle(objects, eingang());
  w.syncObjects(0); w.pumpBuild();
  const pending = w.buildQueue.length;
  assert.ok(pending < objects.length);
  w.syncObjects(0); assert.ok(w.buildQueue.length <= pending);
  w.game.s.fac.fjord.objects = objects.filter(o => o.uid % 2 === 0);
  w.syncObjects(); fertig(w);
  assert.equal(w.entries.size, 1500);
  assert.ok([...w.entries.keys()].every(id => id % 2 === 0));
  w.farm.dispose();
});

test('3.000 S19 bauen Gerätemodelle und Kabel in einzelnen Bildern auf', t => {
  const w = halle(reihen(3000), eingang());
  delete w.pumpCables;
  w.room.trays = Array.from({ length: 9 }, (_, i) => ({ z: (i + 1) * 4, x0: .6, x1: 63.4, y: 4.2 }));
  const times = [];
  let start = performance.now(); w.syncObjects(); times.push(performance.now() - start);
  while (w.buildQueue.length || w.cablesLeft || w.farm.dirty || w.farm.cablesDirty) {
    assert.ok(times.length < 500);
    start = performance.now(); w.pumpBuild(); times.push(performance.now() - start);
  }
  assert.ok(times.length > 1);
  assert.equal(w.entries.size, 3000);
  const cables = Object.keys(w.devCableMesh.userData.byUid).length;
  assert.ok(cables > 10 && cables < 200, 'Nur Kabel im Umfeld des Eingangs');
  t.diagnostic(`${times.length} Aufbauschritte, längster ${Math.max(...times).toFixed(1)} ms, ${cables} verkabelte Geräte`);
  w.clearCableBatch(); w.farm.dispose(); assert.equal(w.room.root.children.length, 0);
});

test('Jede GLB-Bauform behält Abmessungen und Nahmodell, auch mit Einschüben und PC-Teilen', () => {
  const seen = new Set();
  for (const d of hardware) {
    const type = d.id, asset = assetFor(d.kind, type, d.look);
    if (!asset || seen.has(asset)) continue;
    seen.add(asset);
    assert.ok(hasAsset(asset), asset);
    const extra = d.kind === 'holder' ? { items: Array.from({ length: type === 'rack' ? 12 : 2 }, () => ({ id: 's19' })) }
      : d.kind === 'rig' ? { parts: { mobo: 'h55', cpu: 'cel33', psu: 'psu650', gpus: ['rhd5870'] } } : {};
    const objects = Array.from({ length: 270 }, (_, i) => ({ uid: i + 1, type, ...extra, x: 8 + i % 25 * 2, z: 2 + Math.floor(i / 25) * 2, rot: 1 }));
    const cam = eingang(); cam.position.set(-20, 1.62, 20);
    const w = halle(objects, cam); w.syncObjects(); fertig(w);
    const e = w.entries.get(1);
    assert.ok(e.slot >= 0); assert.equal(e.group.userData.asset, asset);
    const detail = w.detailFor(1);
    assert.equal(detail.group.userData.asset, asset); assert.ok(detail.group.isLOD);
    assert.ok(detail.group.userData.bbox.min.distanceTo(e.group.userData.bbox.min) < .04, type);
    assert.ok(detail.group.userData.bbox.max.distanceTo(e.group.userData.bbox.max) < .04, type);
    if (type === 'rack') assert.ok(detail.group.userData.fans.length >= 24);
    w.farm.dispose();
  }
});
