import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { checkAssets } from '../scripts/assets/manifest.mjs';

const masse = {
  desk: [1.4, .74, .7],
  chair_office: [.6, 1.1, .6],
  bed: [2, .5, .95],
  wardrobe: [1, 1.9, .55],
  shelf_cellar: [1, 1.8, .4],
  monitor_lcd: [.5, .4, .18],
  keyboard_mouse: null,
  radiator: [1, .6, .12],
  desk_lamp: null,
  kitchenette: [1.2, 2, .6],
  sofa: [1.5, .8, .85],
  workbench: [2, 1.8, .7],
  box_cardboard: [.4, .3, .3],
  box_cardboard_open: null,
};

async function gltf(name) {
  const file = await readFile(new URL('../src/assets/models/' + name + '.glb', import.meta.url));
  return JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
}

test('Wohnungsmöbel passen auf ihre Stellfläche und in die LOD-Budgets', async () => {
  const models = await checkAssets();
  for (const [name, dimensions] of Object.entries(masse)) {
    const model = models.find(model => model.name === name);
    assert.ok(model, name + ': GLB fehlt');
    const [nah, mittel, fern] = model.triangles;
    assert.ok(8000 >= nah && nah > mittel && mittel > fern && fern > 0, name + ': LODs');
    assert.ok(model.bytes <= 400000, name + ': Dateigröße');
    const { min, max } = model.bounds;
    assert.ok(Math.abs(min[1]) < .001, name + ': Boden');
    if (name !== 'desk_lamp' && name !== 'box_cardboard_open') {
      for (const axis of [0, 2]) {
        assert.ok(Math.abs(min[axis] + max[axis]) < .015, name + ': Mitte der Standfläche');
      }
    }
    for (const [axis, dimension] of (dimensions ?? []).entries()) {
      if (dimension !== null) {
        assert.ok(Math.abs(max[axis] - min[axis] - dimension) < .015,
          name + ': Abmessung ' + axis);
      }
    }
  }
});

test('LCD hat in jeder LOD einen eigenen Bildschirm mit frontseitigen UVs von 0 bis 1', async () => {
  const doc = await gltf('monitor_lcd');
  const index = doc.nodes.findIndex(node => node.name === 'screen');
  assert.ok(doc.scenes[doc.scene ?? 0].nodes.includes(index), 'Bildfläche bleibt beim LOD-Wechsel');
  const { primitives: [plane] } = doc.meshes[doc.nodes[index].mesh];
  assert.equal(doc.materials[plane.material].name, 'bildschirm');
  const file = await readFile(new URL('../src/assets/models/monitor_lcd.glb', import.meta.url));
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.parseAsync(file.buffer.slice(file.byteOffset,
    file.byteOffset + file.byteLength), '');
  const { uv, normal } = scene.getObjectByName('screen').geometry.attributes;
  const corners = Array.from({ length: uv.count }, (_, i) => uv.getX(i) + ',' + uv.getY(i));
  assert.deepEqual(corners.sort(), ['0,0', '0,1', '1,0', '1,1']);
  assert.ok(normal.getZ(0) > .999, 'Frontnormale zeigt nach +Z');
  const pos = doc.accessors[plane.attributes.POSITION];
  assert.equal(pos.min[2], pos.max[2], 'Ebene parallel zur Front');
  assert.ok(doc.nodes[index].translation[2] > 0, 'Vorderseite in Three.js');
});

test('Schreibtischlampe behält die Birne beim LOD-Wechsel', async () => {
  const doc = await gltf('desk_lamp');
  const index = doc.nodes.findIndex(node => node.name === 'led_bulb');
  assert.ok(doc.scenes[doc.scene ?? 0].nodes.includes(index));
  assert.ok(Number.isInteger(doc.nodes[index].mesh));
});
