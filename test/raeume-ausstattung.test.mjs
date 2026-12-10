import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { Box3, PerspectiveCamera, Raycaster, Vector3 } from 'three';
import { FACILITIES } from '../src/data/world.js';
import { hasAsset, preloadAssets } from '../src/world/assets.js';
import { furniture } from '../src/world/furniture.js';
import { disposeTree } from '../src/world/models.js';
import { buildOutside, buildRoom, nightGround } from '../src/world/rooms.js';
import { World } from '../src/world/world.js';
import { raumDeko, raumWege } from '../scripts/playtest/scenarios-modelle.mjs';

const dir = new URL('../src/assets/models/', import.meta.url);
const names = (await readdir(dir)).filter(n => n.endsWith('.glb'));
const files = Object.fromEntries(await Promise.all(names.map(async n =>
  [n, 'data:model/gltf-binary;base64,' + (await readFile(new URL(n, dir))).toString('base64')])));
const progress = globalThis.ProgressEvent;
globalThis.ProgressEvent ??= class extends Event {};
try { await preloadAssets(null, files); } finally { if (!progress) delete globalThis.ProgressEvent; }
for (const name of ['workbench', 'plant', 'shelf_heavy', 'extension_reel', 'sofa', 'cooler_crac', 'drycooler', 'fridge_drinks'])
  assert.ok(hasAsset(name), name);

function withCanvas(run) {
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    measureText: text => ({ width: text.length * 10 }),
    getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
  }, { get: (o, key) => o[key] ?? (() => {}) });
  const doc = globalThis.document, imageData = globalThis.ImageData;
  globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  try { return run(); } finally {
    if (!imageData) delete globalThis.ImageData;
    if (doc) globalThis.document = doc;
    else delete globalThis.document;
  }
}

function renderCost(root, vor42b = false, vor42c = vor42b) {
  const stats = { calls: 0, triangles: 0 };
  function visit(o) {
    if (!o.visible || (vor42b && o.userData?.raum42b) || (vor42c && o.userData?.raum42c)) return;
    if (o.isMesh) {
      const n = o.isInstancedMesh ? o.count : 1;
      stats.calls += Array.isArray(o.material) ? o.geometry.groups.length : 1;
      stats.triangles += n * (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
    }
    for (const child of o.isLOD ? [o.levels[0].object] : o.children) visit(child);
  }
  visit(root);
  return stats;
}
const basis = {
  kinder: [8, 27, 149, 55612],
  keller: [7, 116, 181, 34566],
  werkstatt: [10, 292, 107, 33688],
  halle: [27, 1416, 180, 72930],
  rz: [6, 3238, 124, 26508],
  fjord: [17, 10208, 138, 56218],
};
// Farbpass direkt vor Brief 42b, alle statischen Meshes in der Nahstufe.
const budget42 = {
  kinder: [161, 58898], keller: [200, 47080], werkstatt: [122, 49380],
  halle: [230, 109852], rz: [167, 37506], fjord: [184, 85226],
};
const modelle42b = {
  kinder: { hof_fassade: 1 },
  keller: { pipe_bundle: 5 },
  werkstatt: { barrel_set: 1, exit_sign: 2, safety_board: 1 },
  halle: { forklift: 1, pallet_rack: 2, barrel_set: 1, pdu_cabinet: 1, exit_sign: 3, cctv_camera: 2, pipe_bundle: 6, safety_board: 1 },
  rz: { floor_vent_tile: 190, pdu_cabinet: 2, exit_sign: 2, cctv_camera: 2, safety_board: 1 },
  fjord: { pallet_rack: 1, barrel_set: 1, pdu_cabinet: 1, exit_sign: 2, cctv_camera: 2, pipe_bundle: 4, safety_board: 1 },
};
const modelle42c = {
  kinder: { poster_set: 2, wall_shelf_books: 1, ceiling_fan: 1 },
  keller: { light_well: 2 },
  werkstatt: { gewerbe_panorama: 1, poster_set: 1, wall_shelf_books: 1, ceiling_fan: 1, whiteboard: 1 },
  halle: { gewerbe_panorama: 1, vending_machine: 1 },
  rz: { whiteboard: 1, vending_machine: 1 },
  fjord: {},
};

function erreichbarkeit(def, room) {
  return raumWege({
    def, room, player: { radius: .28, pos: { y: 0 } },
    collides: World.prototype.collides, deviceObstacle: () => false, drops: new Map(),
  });
}

for (const def of FACILITIES) test(def.id + ' behält das Raster und den Platz für mehr Ausstattung', t => withCanvas(() => {
  const room = buildRoom(def);
  try {
    const [decor, cells, calls, triangles] = basis[def.id];
    const cost = renderCost(room.root, true);
    const teile = room.decor.reduce((n, o) => n + (o.userData.dekoteile ?? 1), 0);
    const zusatz = renderCost({ visible: true, children: room.decor.filter(o => o.userData.raumReich) }, true);
    t.diagnostic(`${decor} → ${teile} Dekoteile, ${cells} Felder, ${cost.calls - calls} Draw-Calls, ${cost.triangles - triangles} Dreiecke`);
    assert.ok(cost.calls <= calls + 60);
    assert.ok(cost.triangles <= triangles + 250000);
    assert.ok(zusatz.calls <= 60 && zusatz.triangles <= 250000);
    assert.ok(teile >= decor * 1.5);
    const deko = raumDeko({ def, room, player: { radius: .28 } });
    assert.deepEqual(deko.grid, [], 'Stellraster');
    assert.deepEqual(deko.paths, [], 'Korridore ab Start');
    assert.deepEqual(deko.kollision, [], 'Bodenkollisionen');
    assert.deepEqual(deko.shadow, [], 'Schatten der Deckenmodelle');
    const weg = erreichbarkeit(def, room);
    assert.equal(weg.felder, cells);
    for (const ziel of weg.ziele) assert.ok(ziel.erreichbar, ziel.label);
    assert.equal(weg.erreichbar, weg.reihen);
  } finally { disposeTree(room.root); }
}));

test('Kellerlichtschächte ersetzen die Fenster am vorhandenen Tageslicht', () => withCanvas(() => {
  const room = buildRoom(FACILITIES.find(f => f.id === 'keller'));
  try {
    const fenster = room.decor.filter(o => o.userData.modelle42c?.[0].asset === 'light_well');
    assert.deepEqual(fenster.map(o => o.position.x), [1.7, 4.1]);
    assert.deepEqual(room.lights.filter(l => l.kind === 'window').map(l => l.pos[0]), [1.7, 4.1]);
    for (const o of fenster) {
      assert.ok(o.getObjectByName('Fensterglas').material.transparent);
      assert.ok(o.getObjectByName('Schachtbeton').material.vertexColors);
    }
  } finally { disposeTree(room.root); }
}));

test('Die Warenleiste behält ihre Emission beim Zusammenfassen des Automaten', () => {
  const automat = furniture('vending_machine');
  try {
    assert.ok(automat.getObjectByName('Sicherheitsglas').material.transparent);
    const { material } = automat.getObjectByName('led_warenauslage');
    assert.ok(material.emissiveIntensity > 0 && material.emissive.getHex() > 0);
  } finally { disposeTree(automat); }
});

for (const def of FACILITIES) test(def.id + ' zeigt die Modelle aus Brief 42b und 42c im Budget', t => withCanvas(() => {
  const room = buildRoom(def);
  const outside = buildOutside(room.outside, def);
  try {
    const { modelle } = raumDeko({ def, room, outside, player: { radius: .28 } });
    assert.deepEqual(modelle, { ...modelle42b[def.id], ...modelle42c[def.id] });
    const teile42c = [...room.decor, ...outside.children].filter(o => o.userData.raum42c);
    const neu = renderCost({ visible: true, children: teile42c });
    t.diagnostic(`42c: ${neu.calls} Draw-Calls, ${neu.triangles} Dreiecke`);
    assert.ok(neu.calls <= 20 && neu.triangles <= 60000);
    const cost = renderCost(room.root, false, true);
    for (const o of outside.children) if (o.userData.raum42b) {
      const { calls, triangles } = renderCost(o);
      cost.calls += calls;
      cost.triangles += triangles;
    }
    const [calls, triangles] = budget42[def.id];
    t.diagnostic(`${cost.calls - calls} Draw-Calls, ${cost.triangles - triangles} Dreiecke`);
    assert.ok(cost.calls <= calls + 40);
    assert.ok(cost.triangles <= triangles + 150000);
  } finally { disposeTree(room.root); disposeTree(outside); }
}));

test('RZ tauscht nahe und ferne Instanzen bündig im Boden aus', () => withCanvas(() => {
  const def = FACILITIES.find(f => f.id === 'rz'), room = buildRoom(def);
  try {
    const platten = room.decor.find(o => o.userData.modelle42b?.[0].asset === 'floor_vent_tile');
    const meshes = platten.children[0].children;
    assert.ok(meshes.every(m => m.isInstancedMesh && !m.castShadow));
    const fern = meshes.find(m => m.material.name === 'perforiertFern');
    const camera = new PerspectiveCamera();
    const blick = (x, z) => {
      camera.position.set(x, 1.62, z); camera.updateMatrixWorld();
      platten.update(camera);
    };
    blick(3, 5);
    assert.equal(fern.count, 190, 'Alle Platten aus der Ferne grob');
    blick(18, 9);
    const nah = meshes.filter(m => m !== fern);
    assert.ok(nah[0].count > 0 && nah[0].count === nah[1].count);
    assert.equal(nah[0].count + fern.count, 190, 'Jede Platte ist genau einmal belegt');
    assert.ok(nah[0].count <= 16);
    room.root.updateMatrixWorld(true);
    fern.computeBoundingBox();
    assert.ok(Math.abs(new Box3().setFromObject(fern).max.y) < .00001);
    const strahl = new Raycaster(new Vector3(11.7, .1, 6.9), new Vector3(0, -1, 0));
    assert.equal(strahl.intersectObject(room.root.children[0]).length, 0, 'Der Boden verdeckt die Öffnung nicht');
    const cost = renderCost(room.root);
    assert.ok(cost.triangles <= budget42.rz[1] + 150000);
  } finally { disposeTree(room.root); }
}));

test('Wohnungsfenster hat freie Sicht auf die eingefärbte Hoffassade', () => withCanvas(() => {
  const def = FACILITIES.find(f => f.id === 'kinder'), room = buildRoom(def);
  const outside = buildOutside(room.outside, def);
  try {
    room.root.updateMatrixWorld(true); outside.updateMatrixWorld(true);
    const auge = new Vector3(1.72, 1.62, .58);
    const strahl = new Raycaster(auge, new Vector3(1.45, 1.62, -9.45).sub(auge).normalize());
    const { object } = strahl.intersectObjects([room.root, outside]).find(h => !h.object.material.transparent);
    assert.equal(object.material.name, 'hofPanorama');
    assert.ok(object.geometry.hasAttribute('color'));
    assert.ok(nightGround.includes(object.material));
    const { day, night } = object.material.userData;
    assert.ok(night.r + night.g + night.b < (day.r + day.g + day.b) * .3);
  } finally { disposeTree(room.root); disposeTree(outside); }
}));

test('Werkstatt bleibt nach dem Einzug begehbar', () => withCanvas(() => {
  const def = FACILITIES.find(f => f.id === 'werkstatt');
  const room = buildRoom(def, { home: true });
  try {
    const weg = erreichbarkeit(def, room);
    for (const ziel of weg.ziele) assert.ok(ziel.erreichbar, ziel.label);
    assert.equal(weg.erreichbar, weg.reihen);
    assert.ok(room.bedSpawn);
  } finally { disposeTree(room.root); }
}));

test('Die drei Poster lassen sich am eigenen Ursprung einzeln aufhängen', () => {
  for (const name of ['poster_a', 'poster_b', 'poster_c']) {
    const bild = furniture('poster_set', name);
    try {
      const { min, max } = new Box3().setFromObject(bild, true);
      assert.ok(Math.abs(min.x + max.x) < .001, name);
      assert.ok(max.x - min.x > .49 && max.x - min.x < .51, name);
      const mesh = bild.getObjectByName(name);
      assert.ok(mesh?.material.vertexColors && mesh.geometry.hasAttribute('color'), name);
    } finally { disposeTree(bild); }
  }
});

for (const [id, blicke] of Object.entries({
  werkstatt: [[8.9, 1.62, 7.05, 0, 0], [8.4, 1.62, 4.12, .5, 0]],
  halle: [[11.7, 1.62, 8, .22, -1]],
})) test(id + ' hat freie Sicht auf den Gewerbehof', () => withCanvas(() => {
  const def = FACILITIES.find(f => f.id === id), room = buildRoom(def);
  const outside = buildOutside(room.outside, def);
  try {
    room.root.updateMatrixWorld(true); outside.updateMatrixWorld(true);
    for (const [x, y, z, dy, dz] of blicke) {
      const strahl = new Raycaster(new Vector3(x, y, z), new Vector3(dz === 0 ? 1 : 0, dy, dz).normalize());
      const treffer = strahl.intersectObjects([room.root, outside]).find(h => !h.object.material.transparent);
      const material = treffer?.object.material;
      assert.equal(material?.name, 'gewerbePanorama');
      assert.ok(nightGround.includes(material) && material.vertexColors);
      const { day, night } = material.userData;
      assert.ok(night.r + night.g + night.b < (day.r + day.g + day.b) * .3);
    }
  } finally { disposeTree(room.root); disposeTree(outside); }
}));
