import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assetFor } from '../src/world/modelmap.js';

function panorama() {
  const file = readFileSync(new URL('../src/assets/models/fjord_panorama.glb', import.meta.url));
  assert.equal(file.toString('ascii', 0, 4), 'glTF');
  assert.ok(file.length <= 400000, 'Dateibudget');
  return JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
}

test('Fjord-Panorama ist über die Möbelmodelle erreichbar', () => {
  assert.equal(assetFor('furniture', 'fjord_panorama'), 'fjord_panorama');
});

test('Fjord-Panorama bündelt drei Detailstufen und Nachtlichter', () => {
  const gltf = panorama();
  assert.ok(!gltf.textures?.length && !gltf.images?.length);
  assert.ok(!gltf.extensionsUsed?.includes('KHR_draco_mesh_compression'));
  const teile = name => {
    const node = gltf.nodes.find(n => n.name === name);
    assert.ok(node, name);
    return gltf.meshes[node.mesh].primitives;
  };
  const lichter = teile('led_fjord');
  assert.equal(lichter.length, 1);
  assert.equal(gltf.materials[lichter[0].material].name, 'led_gelb');
  const dreiecke = prim => (gltf.accessors[prim.indices]?.count
    ?? gltf.accessors[prim.attributes.POSITION].count) / 3;
  const counts = ['', '_lod1', '_lod2'].map((suffix, lod) => {
    const szene = teile('fjord_panorama' + suffix);
    assert.ok(szene.every(({ attributes }) => attributes.COLOR_1 !== undefined), 'Vertex-Farben');
    assert.ok(szene.length + lichter.length <= 6, 'Draw-Calls');
    const count = [...szene, ...lichter].reduce((sum, prim) => sum + dreiecke(prim), 0);
    assert.ok(count <= [8000, 4000, 600][lod], 'Dreiecksbudget LOD ' + lod);
    const { min, max } = gltf.accessors[szene[0].attributes.POSITION];
    assert.ok(min[0] < -55 && max[0] > 65 && max[1] > 65 && min[2] < -350);
    assert.ok(max[2] <= -19.9, 'Alles liegt am Kai oder dahinter');
    return count;
  });
  assert.ok(counts[0] > counts[1] && counts[1] > counts[2]);
});
