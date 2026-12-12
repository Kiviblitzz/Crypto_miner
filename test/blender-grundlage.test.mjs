import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { checkPrimitives } from '../scripts/assets/manifest.mjs';

const directory = new URL('../src/assets/models/', import.meta.url);

async function open(name) {
  const file = await readFile(new URL(name, directory));
  const end = 20 + file.readUInt32LE(12);
  return { gltf: JSON.parse(file.toString('utf8', 20, end)), binary: file.subarray(end + 8) };
}

test('Jedes Modell enthält auf allen Stufen lineare, achromatische AO im RGB8-Strom', async () => {
  await MeshoptDecoder.ready;
  for (const name of (await readdir(directory)).filter(name => name.endsWith('.glb'))) {
    const { gltf, binary } = await open(name);
    let min = 255, max = 0;
    for (const mesh of gltf.meshes) {
      for (const { attributes } of mesh.primitives) {
        const color = gltf.accessors[attributes.COLOR_0];
        assert.ok(color?.normalized && color.componentType === 5121 && color.type === 'VEC3', name);
        const view = gltf.bufferViews[color.bufferView];
        const { count, byteOffset = 0, byteLength, byteStride, mode, filter } = view.extensions.EXT_meshopt_compression;
        const source = binary.subarray(byteOffset, byteOffset + byteLength);
        const decoded = new Uint8Array(view.byteLength);
        MeshoptDecoder.decodeGltfBuffer(decoded, count, byteStride, source, mode, filter);
        for (let i = 0; i < decoded.length; i += view.byteStride) {
          const value = decoded[i];
          assert.ok(value >= 89 && decoded[i + 1] === value && decoded[i + 2] === value, name);
          min = Math.min(min, value);
          max = Math.max(max, value);
        }
      }
    }
    if (['desk.glb', 'sofa.glb', 'pallet_rack.glb'].includes(name)) {
      assert.ok(max - min > 60, name + ' hat räumlich abgestufte Verschattung');
    }
  }
});

test('Manifest verwirft fehlende AO, falsche Packung und fremde Materialien auch an unbenutzten Meshes', async () => {
  const { gltf } = await open('desk.glb');
  const allowed = new Set(gltf.materials.map(m => m.name));
  const primitive = structuredClone(gltf.meshes[0].primitives[0]);
  gltf.meshes.push({ name: 'Probe', primitives: [primitive] });
  checkPrimitives(gltf, 'desk', allowed);
  const index = primitive.attributes.COLOR_0;
  delete primitive.attributes.COLOR_0;
  assert.throws(() => checkPrimitives(gltf, 'desk', allowed), /COLOR_0/);
  primitive.attributes.COLOR_0 = index;
  const color = gltf.accessors[index];
  color.normalized = false;
  assert.throws(() => checkPrimitives(gltf, 'desk', allowed), /COLOR_0/);
  color.normalized = true;
  gltf.materials.push({ name: 'vertauscht' });
  assert.throws(() => checkPrimitives(gltf, 'desk', allowed), /Unbekanntes Material/);
});

test('Die Engine findet die Lochplatte unter dem Namen des ursprünglichen Mesh-Datenblocks', async () => {
  const { gltf } = await open('floor_vent_tile.glb');
  assert.ok(gltf.meshes.some(mesh => mesh.name === 'Durchbrochene Lochplatte'));
});

test('Der Lichtschacht behält seine Bemalung getrennt von der AO', async () => {
  const { gltf } = await open('light_well.glb');
  const painted = gltf.meshes.flatMap(m => m.primitives).filter(p => p.attributes.COLOR_1 !== undefined);
  assert.equal(painted.length, 3);
  for (const { material, attributes } of painted) {
    assert.equal(gltf.materials[material].name, 'blech_weiss');
    assert.notEqual(attributes.COLOR_0, attributes.COLOR_1);
  }
});
