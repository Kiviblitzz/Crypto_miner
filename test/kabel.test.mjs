import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { Box3, Group, PerspectiveCamera, Sprite, Vector3 } from 'three';

// Vite liefert im Browser die GLB-Liste. Für die Geometrie-Tests ist sie leer.
const assets = new URL('../src/world/assets.js', import.meta.url).href;
const loader = String.raw`
  export async function load(url, context, next) {
    const result = await next(url, context);
    if (url === ${JSON.stringify(assets)}) result.source = result.source.toString().replace(/import\.meta\.glob\([^\n]+\)/, '{}');
    return result;
  }
`;
register('data:text/javascript,' + encodeURIComponent(loader), import.meta.url);
const { World, planCableRows } = await import('../src/world/world.js');

const bounds = { x0: 0, x1: 24, z0: 0, z1: 16 };
const miner = (x, z) => ({
  o: { x, z, rot: 0 },
  f: [x + .035, .006, z - .26],
  rect: { x0: x - .25, x1: x + .25, z0: z - .25, z1: z + .25 },
});
const row = (n, z) => Array.from({ length: n }, (_, i) => miner(i + 3, z));
const plan = (devices, obstacles = []) => planCableRows(devices, [...devices.map(d => d.rect), ...obstacles], bounds);

test('Zwei Zehnerreihen brauchen zwei Schienen, das Einzelgerät bleibt frei', () => {
  const devices = [...row(10, 4), ...row(10, 9), miner(20, 6)];
  const runs = plan(devices);
  assert.deepEqual(runs.map(r => r.taps.size), [10, 10]);
  assert.ok(runs.every(r => !r.taps.has(devices.at(-1))));
  for (const { start, end, taps } of runs) {
    assert.equal(start[2], end[2]);
    for (const [device, tap] of taps) {
      assert.equal(tap[0], device.f[0]);
      assert.ok(tap[2] < device.rect.z0 - .04);
    }
  }
});

test('Eine Zwölferreihe teilt sich ohne Zweierrest, eine Lücke über 1,3 m trennt', () => {
  const runs = plan([...row(12, 4), miner(15.5, 4), miner(16.5, 4)]);
  assert.deepEqual(runs.map(r => r.taps.size), [9, 3]);
});

test('Eine gelbe Linie oder ein anderes Gerät trennt auch eine enge Reihe', () => {
  const devices = row(4, 4);
  const obstacle = { x0: 4.4, x1: 4.6, z0: 3.2, z1: 4.2 };
  assert.deepEqual(plan(devices, [obstacle]).map(r => r.taps.size), []);
});

test('Eine Reihe in Geräte-Längsrichtung bekommt eine freie seitliche Schiene', () => {
  const devices = Array.from({ length: 5 }, (_, i) => miner(6, i + 4));
  const [run] = plan(devices);
  assert.equal(run.taps.size, 5);
  assert.equal(run.start[0], run.end[0]);
  assert.ok(run.start[0] < 5.71 || run.start[0] > 6.29);
});

test('Beide Lampenscheine bleiben auch aus der Nähe unter 12 Prozent der Bildhöhe', () => {
  const camera = new PerspectiveCamera(60, 16 / 9);
  const near = new Sprite(), far = new Sprite();
  near.position.set(.03, .04, -.2); far.position.set(1, .2, -4);
  const world = { camera, room: { bulbGlows: [near, far] } };
  World.prototype.updateBulbGlows.call(world);
  const height = sprite => sprite.scale.y * camera.projectionMatrix.elements[5] / (-2 * sprite.position.z);
  assert.ok(Math.abs(height(near) - .12) < 1e-8);
  assert.ok(height(far) > 0 && height(far) < .12);
});

test('Halle bündelt Kabel in einem Mesh mit zwei Steigleitungen und zwei Bodenanschlüssen', () => {
  const world = Object.assign(Object.create(World.prototype), {
    facId: 'halle', def: { w: 24, d: 16, h: 7 }, buildQueue: [],
    room: { root: new Group(), blocked: [], trays: [{ z: 5.5, x0: .6, x1: 23.4, y: 3.8 }] },
  });
  const devices = [...row(10, 4), ...row(10, 9), miner(20, 6), miner(1, 1)];
  const objects = devices.map(({ o }, i) => ({ ...o, type: 's19', uid: i + 1 }));
  world.syncDevCables(objects);
  const mesh = world.devCableMesh;
  assert.deepEqual(world.room.root.children, [mesh]);
  assert.deepEqual(mesh.userData.rowSizes, [10, 10]);
  assert.equal(mesh.userData.risers, 2);
  const { byUid, rails } = mesh.userData;
  assert.deepEqual(Object.values(byUid).map(c => c.art), [...Array(20).fill('schiene'), 'boden', 'boden']);
  assert.ok(byUid[1].floor.z1 - byUid[1].floor.z0 < .6, 'Der Anschluss an die Schiene bleibt kurz');
  assert.ok(byUid[21].floor.x1 - byUid[21].floor.x0 < 2, 'Der Anschluss zum Bodentank bleibt kurz');
  assert.ok(byUid[22].floor.z0 < .04, 'Die Bodenfläche reicht bis zur Wanddose');
  assert.equal(rails.length, 2);
  assert.ok(rails[0].z1 < 3.75 && rails[0].x1 - rails[0].x0 > 9, 'Die Schiene liegt über die ganze Reihenlänge dahinter');
  assert.equal(mesh.geometry.groups.length, 0);
  assert.ok(!Array.isArray(mesh.material));
  mesh.geometry.computeBoundingBox();
  assert.ok(mesh.geometry.boundingBox.min.z < .04, 'Die Wanddose erreicht die Wand');
  world.syncDevCables(objects.slice(0, 10));
  assert.deepEqual(world.room.root.children, [world.devCableMesh]);
  assert.notEqual(world.devCableMesh, mesh);
  assert.equal(world.devCableMesh.userData.risers, 1);
  assert.deepEqual(Object.keys(world.devCableMesh.userData.byUid), Object.keys(byUid).slice(0, 10));
});

test('Zwei ASIC-Reihen im Halbmeter-Raster nutzen den freien Platz zwischen den Gehäusen', () => {
  const world = Object.assign(Object.create(World.prototype), {
    facId: 'halle', def: { w: 24, d: 16, h: 7 }, buildQueue: [], entries: new Map(),
    room: { root: new Group(), blocked: [], trays: [{ z: 5.5, x0: .6, x1: 23.4, y: 3.8 }] },
  });
  const objects = [5, 5.5].flatMap((z, j) => Array.from({ length: 10 }, (_, i) => ({
    uid: j * 10 + i + 1, type: 's19', rot: 0, x: 4 + i * .5, z,
  })));
  for (const { uid, x, z } of objects) {
    const group = new Group();
    group.position.set(x, 0, z);
    group.userData.bbox = new Box3(new Vector3(-.07, 0, -.175), new Vector3(.07, .16, .175));
    world.entries.set(uid, { group });
  }
  world.syncDevCables(objects);
  assert.deepEqual(world.devCableMesh.userData.rowSizes, [10, 10]);
  assert.equal(world.devCableMesh.userData.risers, 2);
});

test('Ein einzelner Miner wird vor der gelben Linie zum Bodentank geführt', () => {
  const group = new Group();
  group.position.set(6, 0, 5);
  group.userData.bbox = new Box3(new Vector3(-.07, 0, -.175), new Vector3(.07, .16, .175));
  const world = Object.assign(Object.create(World.prototype), {
    facId: 'halle', def: { w: 24, d: 16, h: 7 }, buildQueue: [], entries: new Map([[1, { group }]]),
    room: { root: new Group(), blocked: [], walkways: [{ x0: 1, x1: 23, z0: 4.7, z1: 4.75 }],
      trays: [{ z: 3.5, x0: .6, x1: 23.4, y: 3.8 }] },
  });
  world.syncDevCables([{ uid: 1, type: 's19', rot: 0, x: 6, z: 5 }]);
  assert.equal(world.devCableMesh?.userData.risers, 0);
  assert.equal(world.devCableMesh?.userData.byUid[1].art, 'boden');
  const p = world.devCableMesh.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) assert.ok(p.getY(i) < 1 && p.getZ(i) > 4.75);
});

test('Ohne Bodentank oder Dose in Reichweite steigt das Schutzrohr an der Säule auf', () => {
  const blocked = [9, 15, 21].flatMap(x => [6.5, 11.5, 16.5].map(z => ({ x0: x - .12, x1: x + .12, z0: z - .12, z1: z + .12 })));
  blocked.push({ x0: 21.5, x1: 22.5, z0: 10.245, z1: 11.245, n: 'an der Säule' });
  const world = Object.assign(Object.create(World.prototype), {
    facId: 'halle', def: { w: 40, d: 24, h: 7 }, buildQueue: [],
    room: { root: new Group(), blocked, trays: [{ z: 10.745, x0: .6, x1: 39.4, y: 3.8 }] },
  });
  world.syncDevCables([{ uid: 1, type: 's19', rot: 0, x: 12, z: 11 }]);
  const mesh = world.devCableMesh;
  assert.equal(mesh.userData.risers, 1);
  assert.equal(mesh.userData.byUid[1].art, 'steig');
  const p = mesh.geometry.attributes.position, xs = [];
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 1 && p.getY(i) < 3.9) xs.push(p.getX(i));
  assert.ok(xs.length && Math.min(...xs) > 21.759 && Math.max(...xs) < 21.841);
  assert.ok(Math.max(...xs) - Math.min(...xs) >= .04);
});

test('Rahmen, ASIC und Tower steigen auch in einem engen Spalt zur Trasse auf', () => {
  const objects = [
    { uid: 1, type: 'frame6', x: 4.5, z: .25, parts: { psu: 'psu400' } },
    { uid: 2, type: 's9', x: 4.25, z: .75 },
    { uid: 3, type: 'tower', x: 4.75, z: .75, parts: { psu: 'psu400' } },
  ].map(o => ({ ...o, rot: 0 }));
  const halfSizes = [[.48, .23], [.068, .175], [.10, .225]];
  const entries = new Map(objects.map(({ uid, x, z }, i) => {
    const [w, d] = halfSizes[i], group = new Group();
    group.position.set(x, 0, z);
    group.userData.bbox = new Box3(new Vector3(-w, 0, -d), new Vector3(w, .2, d));
    return [uid, { group }];
  }));
  const world = Object.assign(Object.create(World.prototype), {
    facId: 'werkstatt', def: { w: 10, d: 8, h: 3 }, buildQueue: [], entries,
    room: { root: new Group(), blocked: [], trays: [{ z: 2.4, x0: .4, x1: 9.6, y: 2.6 }] },
  });
  world.syncDevCables(objects);
  assert.equal(world.devCableMesh?.userData.risers, 3);
  const { byUid } = world.devCableMesh.userData;
  assert.deepEqual(Object.values(byUid).map(c => c.art), ['steig', 'steig', 'steig']);
  assert.ok(byUid[1].floor.z0 > 0 && byUid[1].floor.z0 < .02);
  assert.ok(byUid[2].floor.z0 > .48 && byUid[2].floor.z0 < .575);
  assert.ok(byUid[3].floor.z0 > .48 && byUid[3].floor.z0 < .525);
});
