import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { Box3, Matrix4, Quaternion, Vector3 } from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

await MeshoptDecoder.ready;

// Breite, Höhe und Tiefe nach dem Export nach Three.js.
const masse = {
  plant: [.35, .9, .35],
  floor_lamp: [.3, 1.6, .3],
  breaker_box: [.5, .7, .14],
  load_guard: [.5, 1.1, .5],
  air_can: [.065, .22, null],
  aisle_curtain: [1, 2.2, .1],
  power_strip: [null, .04, null],
  extension_reel: [.3, .35, .2],
  dust_bunny: [null, null, null],
  fridge_drinks: [.5, .85, .5],
  aquarium: [1, 1.1, .4],
  arcade: [.5, 1.7, .474], // flacher: passt an die Wand (Brief 13)
};
const melder = {
  floor_lamp: ['led_bulb'],
  load_guard: ['led_ok', 'led_warn', 'led_err'],
  power_strip: ['led_on'],
  fridge_drinks: ['led_light'],
  aquarium: ['led_light'],
  arcade: ['led_marquee'],
};

function glb(name) {
  const file = new URL(`../src/assets/models/${name}.glb`, import.meta.url);
  assert.ok(existsSync(file), `${name}.glb fehlt`);
  const buffer = readFileSync(file);
  assert.equal(buffer.toString('ascii', 0, 4), 'glTF');
  const end = 20 + buffer.readUInt32LE(12);
  return { buffer, data: JSON.parse(buffer.toString('utf8', 20, end)), binary: end + 8 };
}

function flaeche(asset, node, material) {
  const { data, buffer, binary } = asset;
  const [primitive] = data.meshes[node.mesh].primitives;
  assert.equal(data.materials[primitive.material].name, material);
  const uv = data.accessors[primitive.attributes.TEXCOORD_0];
  const view = data.bufferViews[uv.bufferView];
  const compressed = view.extensions?.EXT_meshopt_compression;
  const stride = compressed?.byteStride ?? view.byteStride ?? 8;
  let bytes = buffer.subarray(binary + (view.byteOffset ?? 0), binary + (view.byteOffset ?? 0) + view.byteLength);
  if (compressed) {
    const start = binary + compressed.byteOffset;
    const source = buffer.subarray(start, start + compressed.byteLength);
    bytes = Buffer.alloc(view.byteLength);
    MeshoptDecoder.decodeGltfBuffer(bytes, compressed.count, stride, source, compressed.mode, compressed.filter);
  }
  assert.equal(uv.componentType, 5126);
  const ecken = new Set();
  for (let i = 0; i < uv.count; i++) {
    const offset = (uv.byteOffset ?? 0) + i * stride;
    ecken.add([bytes.readFloatLE(offset), bytes.readFloatLE(offset + 4)].join(','));
  }
  assert.deepEqual(ecken, new Set(['0,0', '0,1', '1,0', '1,1']));
}

for (const [name, dimensions] of Object.entries(masse)) {
  test(`${name} hat drei LODs, Metermaße und die benannten Spielknoten`, () => {
    const asset = glb(name);
    const { data, buffer } = asset;
    assert.ok(buffer.length <= 400000);
    assert.ok(!data.images?.length && !data.textures?.length);
    const roots = data.scenes[data.scene ?? 0].nodes;
    const bounds = new Box3();
    const nodes = new Map(data.nodes.map(node => [node.name, node]));
    function walk(index, parent, bounds) {
      const { translation, rotation, scale, matrix, mesh, children } = data.nodes[index];
      const local = matrix ? new Matrix4().fromArray(matrix) : new Matrix4().compose(
        new Vector3(...translation ?? [0, 0, 0]), new Quaternion(...rotation ?? [0, 0, 0, 1]),
        new Vector3(...scale ?? [1, 1, 1]),
      );
      const transform = parent.clone().multiply(local);
      let triangles = 0;
      for (const primitive of data.meshes?.[mesh]?.primitives ?? []) {
        const position = data.accessors[primitive.attributes.POSITION];
        triangles += (data.accessors[primitive.indices]?.count ?? position.count) / 3;
        bounds?.union(new Box3(new Vector3(...position.min), new Vector3(...position.max)).applyMatrix4(transform));
      }
      for (const child of children ?? []) triangles += walk(child, transform, bounds);
      return triangles;
    }
    const counts = ['', '_lod1', '_lod2'].map((suffix, level) => {
      const index = roots.find(id => data.nodes[id].name === name + suffix);
      assert.notEqual(index, undefined);
      return walk(index, new Matrix4(), level === 0 ? bounds : null);
    });
    counts.forEach((count, level) => assert.ok(count > 0 && count <= [8000, 4000, 600][level]));
    assert.ok(counts[0] > counts[1] && counts[1] > counts[2]);
    assert.ok(Math.abs(bounds.min.y) < .001);
    bounds.getSize(new Vector3()).toArray().forEach((size, axis) => {
      if (dimensions[axis]) assert.ok(Math.abs(size - dimensions[axis]) <= .008, `Achse ${axis}: ${size}`);
    });
    for (const led of melder[name] ?? []) assert.ok(nodes.has(led), led);
    if (name === 'load_guard' || name === 'arcade') flaeche(asset, nodes.get('screen'), 'bildschirm');
    if (name === 'air_can') assert.ok(nodes.has('trigger'));
    if (name === 'plant') assert.ok(data.materials.some(mat => mat.name === 'blatt'));
    if (name === 'aisle_curtain') {
      assert.equal(data.nodes.filter(node => /^Streifen_\d$/.test(node.name) && node.mesh !== undefined).length, 8);
    }
    if (name !== 'breaker_box') return;
    const door = nodes.get('door');
    assert.ok(door.translation[0] < -.22);
    assert.ok(Math.abs(bounds.min.z) < .001);
    assert.ok(nodes.has('main'));
    for (let i = 0; i < 12; i++) {
      const breaker = nodes.get(`breaker_${i}`);
      const lever = breaker.children.map(id => data.nodes[id]).find(node => node.name === `lever_${i}`);
      assert.ok(lever?.children.length, `Hebel ${i} braucht einen Drehpunkt und ein sichtbares Teil`);
      assert.ok(nodes.has(`led_${i}`));
      flaeche(asset, nodes.get(`label_${i}`), 'kunststoff_weiss');
    }
  });
}
