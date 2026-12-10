import { readFile } from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { checkAssets } from '../scripts/assets/manifest.mjs';

// Breite, Höhe, Tiefe in glTF-Koordinaten.
const masse = {
  forklift: [1.1, 2.1, 2.4],
  pallet_rack: [2.7, 4.5, 1.1],
  barrel_set: [1.64, 1.02, 1.35],
  floor_vent_tile: [.6, .035, .6],
  pdu_cabinet: [.8, 2, .4],
  exit_sign: [.37, .25, .055],
  cctv_camera: [.18, .24, .33],
  hof_fassade: [12, 9, 2.6],
  pipe_bundle: [2, .27, .45],
  safety_board: [1.2, .9, .18],
};

let bericht;
test.before(async () => { bericht = await checkAssets(); });

for (const [name, erwartet] of Object.entries(masse)) {
  test(name + ' hält Maße, Standpunkt und LOD-Budgets ein', async () => {
    const modell = bericht.find(modell => modell.name === name);
    assert.ok(modell, name + ' fehlt');
    assert.ok(modell.bytes <= 400000, 'Dateibudget');
    const [nah, mittel, fern] = modell.triangles;
    assert.ok(nah > mittel && mittel > fern && fern > 0, 'Drei abgestufte LODs');
    assert.ok(nah <= (name === 'hof_fassade' ? 8000 : 6000), 'Dreiecksbudget LOD0');
    assert.ok(mittel <= 4000 && fern <= 600, 'Dreiecksbudgets LOD1 und LOD2');
    const { min, max } = modell.bounds;
    assert.ok(Math.abs(min[1]) < .001, 'Unterkante am Ursprung');
    for (const achse of [0, 2]) {
      assert.ok(Math.abs(min[achse] + max[achse]) < .004, 'Mittiger Ursprung');
    }
    erwartet.forEach((soll, achse) => {
      const ist = max[achse] - min[achse];
      assert.ok(Math.abs(ist - soll) <= soll * .12, 'Maß ' + achse + ': ' + ist + ' m');
    });

    const png = await readFile(new URL('../docs/img/umbau/modelle/' + name + '.png', import.meta.url));
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'PNG-Vorschau');
    assert.ok(png.readUInt32BE(16) >= 600 && png.readUInt32BE(20) >= 450);
  });
}

const glb = name => readFile(new URL('../src/assets/models/' + name + '.glb', import.meta.url));

test('Hoffassade hat je Detailstufe eine Materialgruppe mit Vertexfarben', async () => {
  const file = await glb('hof_fassade');
  const modell = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
  assert.equal(modell.meshes.length, 3);
  for (const mesh of modell.meshes) {
    assert.equal(mesh.primitives.length, 1);
    assert.ok(mesh.primitives[0].attributes.COLOR_1 !== undefined, 'Hoffarben');
  }
});

test('Doppelbodenplatte ist nur im Nahmodell tatsächlich durchbrochen', async () => {
  const file = await glb('floor_vent_tile');
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), '');
  scene.updateMatrixWorld(true);
  const trifft = (name, x) => {
    const ray = new Raycaster(new Vector3(x, 1, 0), new Vector3(0, -1, 0));
    const stufe = scene.getObjectByName(name);
    assert.ok(stufe, name);
    return ray.intersectObject(stufe, true).length > 0;
  };
  assert.equal(trifft('floor_vent_tile', 0), false);
  assert.equal(trifft('floor_vent_tile', .029), true);
  assert.equal(trifft('floor_vent_tile_lod1', 0), true);
  assert.equal(trifft('floor_vent_tile_lod2', 0), true);
});
