import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { checkAssets } from '../scripts/assets/manifest.mjs';

const numbered = (prefix, count) => Array.from({ length: count }, (_, i) => prefix + i);
const models = {
  shelf_heavy: [[1, .5], 2, numbered('slot_', 8)],
  rack_19: [[null, 1.5], 2.1, [...numbered('slot_', 12), 'led_pdu', ...numbered('led_sw', 4)]],
  container_40: [[12.5, 3], 3.2925, [...numbered('spin_e', 8), 'led_warn']],
  fan_stand: [[.5, .5], null, ['spin_blades']],
  ac_mobile: [[.5, .5], .8, []],
  ac_split: [[1, .5], .7, ['slot_flap']],
  fan_industrial: [[1, .5], 1.1, ['spin_blades']],
  cooler_evap: [[1.5, 1], 1.9, ['spin_blades']],
  cooler_crac: [[2, 1], 2, ['led_ok', 'led_err']],
  winvent: [[.5, .5], null, ['spin_blades']],
  drycooler: [[2, 1], 1.5, ['spin_f0', 'spin_f1']],
};

function worldMatrix(nodes, node) {
  const index = nodes.indexOf(node);
  const parent = nodes.find(candidate => candidate.children?.includes(index));
  const local = node.matrix ? new Matrix4().fromArray(node.matrix) : new Matrix4().compose(
    new Vector3().fromArray(node.translation ?? [0, 0, 0]),
    new Quaternion().fromArray(node.rotation ?? [0, 0, 0, 1]),
    new Vector3().fromArray(node.scale ?? [1, 1, 1]),
  );
  return parent ? worldMatrix(nodes, parent).multiply(local) : local;
}

test('Technik B hält Raster, LODs und benannte Knoten ein', async () => {
  const measured = await checkAssets();
  for (const [name, [footprint, height, required]] of Object.entries(models)) {
    const model = measured.find(model => model.name === name);
    assert.ok(model, name + ': GLB fehlt');
    const { min, max } = model.bounds;
    assert.ok(Math.abs(min[1]) < .001, name + ': Boden');
    if (height) assert.ok(Math.abs(max[1] - height) < .001, name + ': Höhe');
    for (const axis of [0, 2]) {
      assert.ok(Math.abs(min[axis] + max[axis]) < .01, name + ': Standflächenmitte');
      const cell = footprint[axis / 2];
      const size = max[axis] - min[axis];
      if (cell) {
        const clearance = cell - size;
        assert.ok(clearance > .019 && clearance < .041, name + ': Rasterluft ' + clearance);
      } else {
        assert.ok(Math.abs(size - .6) < .001, name + ': Rackbreite');
      }
    }

    const [near, mid, far] = model.triangles;
    assert.ok(near > mid && mid > far, name + ': LOD-Reihenfolge');
    if (name === 'shelf_heavy') assert.ok(near <= 8000, name + ': Möbelbudget');
    const file = await readFile(new URL('../src/assets/models/' + name + '.glb', import.meta.url));
    const { nodes, materials } = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
    if (name === 'cooler_crac') assert.ok(materials.some(({ name }) => name === 'bildschirm'));
    for (const key of required) {
      const versions = nodes.filter(({ name }) => name.replace(/_lod[12]$/, '') === key);
      if (/^slot_\d+$/.test(key)) {
        assert.equal(versions.length, 1, name + ': ' + key);
        assert.equal(versions[0].mesh, undefined, name + ': ' + key + ' ist eine Markierung');
        assert.ok(!versions[0].children?.length, name + ': ' + key + ' bleibt leer');
      } else {
        for (const suffix of ['', '_lod1', '_lod2']) {
          const node = versions.find(node => node.name === key + suffix);
          assert.ok(node, name + ': ' + key + suffix);
          assert.ok(node.mesh !== undefined || node.children?.length, name + ': ' + node.name + ' ohne Geometrie');
          if (key.startsWith('spin_')) {
            const matrix = worldMatrix(nodes, node);
            // Blender-Z ist im Export die lokale Y-Achse des Rotors.
            const axis = new Vector3(0, 1, 0).transformDirection(matrix);
            if (name === 'container_40') {
              assert.ok(axis.z < -.999 && matrix.elements[14] < -1.4, name + ': Abluft hinten');
            } else if (name === 'drycooler') {
              assert.ok(axis.y > .999 && matrix.elements[13] > 1.4, name + ': Abluft oben');
            } else {
              assert.ok(axis.z > .999, name + ': Lüfterachse nach vorn');
            }
          }
        }
      }
    }
  }
});
