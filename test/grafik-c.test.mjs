import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { preloadAssets } from '../src/world/assets.js';
import { buildDecor, disposeTree, farmModel, objectModel, updateRackLights } from '../src/world/models.js';
import { DeviceLights } from '../src/world/gfx/device-light.js';
import { FloorReflection } from '../src/world/gfx/reflection.js';
import { farmOverview } from '../src/world/instanzen.js';

const manifest = {};
for (const name of ['rack_19', 'asic_s9', 'arcade']) {
  const file = await readFile(new URL('../src/assets/models/' + name + '.glb', import.meta.url));
  manifest[name + '.glb'] = 'data:model/gltf-binary;base64,' + file.toString('base64');
}
const progress = globalThis.ProgressEvent;
globalThis.ProgressEvent ??= class extends Event {};
try { await preloadAssets(null, manifest); }
finally { if (!progress) delete globalThis.ProgressEvent; }

const rack = { type: 'rack', items: Array.from({ length: 12 }, () => ({ id: 's19' })) };
const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-5, x + ' ≠ ' + y);

test('Die Rack-Ferninstanz enthält genau zwei leuchtende Dreiecke an der Front', () => {
  const { mid, far, bbox } = farmModel(rack);
  const { position, emis } = far.attributes, led = new THREE.Box3();
  let vertices = 0;
  for (let i = 0; i < emis.count; i++) if (emis.getX(i) < 0) {
    led.expandByPoint(new THREE.Vector3().fromBufferAttribute(position, i));
    vertices++;
  }
  assert.equal(vertices, 6);
  const size = led.getSize(new THREE.Vector3());
  close(size.x, .015); close(size.y, 1.8); close(size.z, 0);
  assert.ok(led.min.z > bbox.max.z - .1);
  mid.dispose(); far.dispose();
});

test('Ein einzelnes Rack zeigt in 20 m Entfernung den Betriebszustand mit einem Rechteck', () => {
  const model = objectModel(rack), camera = new THREE.PerspectiveCamera();
  camera.position.z = 20; camera.updateMatrixWorld(); model.update(camera);
  const lamp = model.rackLamps;
  const visible = () => {
    lamp.onBeforeRender();
    const g = lamp.geometry, r = g.drawRange;
    assert.equal(r.count, 6);
    return new THREE.Color().fromBufferAttribute(g.attributes.emis, g.index.getX(r.start));
  };
  const green = new THREE.Color(0x3ddc84).multiplyScalar(6);
  close(visible().g, green.g);
  const geometry = lamp.geometry, strip = new THREE.Box3();
  for (let i=geometry.drawRange.start; i<geometry.index.count; i++) {
    strip.expandByPoint(new THREE.Vector3().fromBufferAttribute(geometry.attributes.position, geometry.index.getX(i)));
  }
  const target = strip.getCenter(new THREE.Vector3()), eye = new THREE.Vector3(22-5,1.62,14-4);
  const ray = new THREE.Raycaster(eye,target.clone().sub(eye).normalize(),0,eye.distanceTo(target)-.0001);
  model.updateMatrixWorld(true);
  assert.equal(ray.intersectObject(model.levels[2].object).length, 0, 'Tür vor dem Leuchtstreifen');
  updateRackLights(model, rack, { watt: 0, status: 'idle' });
  assert.ok(visible().r > visible().g);
  updateRackLights(model, rack, null, true);
  assert.equal(visible().getHex(), 0);
  disposeTree(model);
});

test('18 Racks teilen einen Draw-Call und zeigen ihren eigenen Status auch nach Stromausfall', () => {
  const objects = Array.from({ length: 18 }, (_, i) => ({ ...rack, uid: i, x: (i%6)*1.2, z: Math.floor(i/6)*3 }));
  objects[1].mode = 'off'; objects[2].broken = true; objects[3].hotOff = true;
  const per = new Map(objects.map(o => [o.uid, { watt: 36000, ck: 0, units: [{ type: 's19', n: 12 }] }]));
  for (const tripped of [false,true]) {
    const root = new THREE.Group();
    farmOverview(root,objects,() => 'rack',{ per, circuits: [{ tripped }] });
    assert.equal(root.children.length, 1);
    const mesh = root.children[0];
    assert.ok(mesh.isInstancedMesh); assert.equal(mesh.count, 18);
    const color = new THREE.Color();
    const states = objects.map((_,i) => { mesh.getColorAt(i,color); return color.g; });
    assert.deepEqual(states.slice(0,4),tripped ? [0,0,0,0] : [1,0,3,2]);
    mesh.dispose(); disposeTree(root);
  }
});

test('Status-LEDs des ASIC erreichen am Nahmodell 12 mm und Stärke 6', () => {
  const model = objectModel({ type: 's19' });
  const light = model.levels[0].object.children.find(m => m.material?.name === 'ledGreen');
  light.geometry.computeBoundingBox();
  const size = light.geometry.boundingBox.getSize(new THREE.Vector3());
  assert.ok(size.x >= .01199 && size.y >= .01199);
  assert.equal(light.material.emissiveIntensity, 6);
  disposeTree(model);
});

test('Jeder Miner im Fernstapel braucht nur zwei Dreiecke für seine Statusfläche', () => {
  const { mid, far } = farmModel({ type: 's19' });
  for (const g of [mid,far]) {
    const { emis, position } = g.attributes, box = new THREE.Box3();
    let count = 0;
    for (let i=0; i<emis.count; i++) if (emis.getX(i) === 1 && emis.getY(i) === 1 && emis.getZ(i) === 1) {
      count++; box.expandByPoint(new THREE.Vector3().fromBufferAttribute(position,i));
    }
    assert.equal(count,6);
    const size = box.getSize(new THREE.Vector3());
    close(size.x,.012); close(size.y,.012); close(size.z,0);
    g.dispose();
  }
});

test('Geräteschein folgt der gedrehten LED-Seite und wird mittags auf ein Fünftel gedimmt', () => {
  const lights = new DeviceLights(), group = objectModel({ type: 's19' });
  group.position.set(3, 0, 5); group.rotation.y = -Math.PI / 2;
  const e = { obj: { uid: 7, type: 's19', x: 3, z: 5, rot: 1 }, group, running: true };
  const sm = { per: new Map([[7, { watt: 100, tDev: 30 }]]), circuits: {} };
  const pool = Array.from({ length: 4 }, () => new THREE.PointLight());
  const w = { scene: new THREE.Scene(), entries: new Map([[7, e]]), camera: group, towerLights: pool };
  w.scene.add(...pool);
  lights.sync(w, sm);
  for (const [sun, k] of [[0, 1], [.5, .6], [1, .2]]) {
    w.sunUp = sun; lights.neighbors(w, w.entries, sm);
    close(pool[0].distance, .5); close(pool[0].intensity, .065 * k);
    close(lights.spillMat.uniforms.dayScale.value, k);
    assert.ok(pool[0].position.x < 3 && Math.abs(pool[0].position.z - 5) < .02);
    assert.ok(pool.slice(1).every(l => l.intensity === 0));
    assert.deepEqual(w.scene.children.filter(n => n.isLight), pool);
    assert.ok(pool.every(l => !l.castShadow));
  }
  lights.dispose(); disposeTree(group);
});

test('Das Ganglicht eines einzelnen Racks erreicht den Boden an der unteren LED', () => {
  const lights = new DeviceLights(), group = objectModel(rack), light = new THREE.PointLight();
  const e = { obj: { ...rack, uid: 3 }, group, running: true };
  lights.neighbors({ camera: group, towerLights: [light] }, new Map([[3,e]]),
    { per: new Map([[3,{ watt: 36000 }]]), circuits: {} });
  close(light.position.x,-.16); close(light.position.y,.205);
  assert.ok(light.position.z > .65 && light.position.y < light.distance);
  lights.dispose(); disposeTree(group);
});

test('Im Hallen- und RZ-Spiegel erscheinen Leuchten ohne künstlich helle Glasflächen', () => {
  const root = new THREE.Group(), room = { root };
  for (const name of ['tube', 'window', 'officeContGlass', 'hofGlass', 'screen']) {
    const material = new THREE.MeshStandardMaterial({ emissive: name === 'tube' || name === 'screen' ? 0xffffff : 0 });
    material.name = name;
    root.add(new THREE.Mesh(new THREE.PlaneGeometry(1, .5), material));
  }
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(2, 1));
  pane.userData.dayPane = true; root.add(pane);
  for (const id of ['halle', 'rz']) {
    const mirror = new FloorReflection(); mirror.prepare(room, id);
    assert.equal(mirror.parts[0].geometry.drawRange.count, 6);
    assert.equal(mirror.parts[1].geometry.drawRange.count, 0);
    mirror.dispose();
  }
});

test('Am GLB-Automaten liegt die Oberkante der Leinwand oben, links bleibt links', t => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'document');
  t.after(() => old ? Object.defineProperty(globalThis, 'document', old) : delete globalThis.document);
  globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, fillText() {} }) }) };
  const model = buildDecor('arcade'), screen = model.getObjectByName('screen');
  model.updateMatrixWorld(true);
  const { position, uv } = screen.geometry.attributes, map = screen.material.map;
  map.updateMatrix();
  for (let i = 0; i < position.count; i++) {
    const p = new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(screen.matrixWorld);
    const texel = map.transformUv(new THREE.Vector2().fromBufferAttribute(uv, i));
    close(texel.x, p.x < 0 ? 0 : 1); close(texel.y, p.y > 1.26 ? 0 : 1);
  }
  assert.equal(screen.material.emissiveMap, map);
  disposeTree(model);
});
