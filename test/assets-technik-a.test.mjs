import { readFile } from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkAssets } from '../scripts/assets/manifest.mjs';

const gpu = count => Array.from({ length: count }, (_, i) => 'slot_gpu' + i);
const models = {
  rig_frame6: { grid: [1, .5], nodes: ['slot_mobo', 'slot_psu', ...gpu(6)], pitch: .14 },
  rig_frame8: { grid: [1, .5], nodes: ['slot_mobo', 'slot_psu', 'slot_psu1', ...gpu(8)], pitch: .11 },
  rig_frame12: { grid: [1.5, .5], nodes: ['slot_mobo', 'slot_psu', 'slot_psu1', ...gpu(12), 'spin_f0', 'spin_f1', 'spin_f2', 'spin_f3'] },
  rig_crate: { grid: [.5, .5], nodes: ['slot_mobo', 'slot_psu', ...gpu(4)] },
  psu_atx: { size: [.15, .086, .16], nodes: ['spin_fan'], hand: true },
  mainboard_atx: { size: [.305, null, .244], nodes: ['slot_cpu'], hand: true },
  cpu_cooler: { size: [.12, .16, .08], nodes: ['spin_fan'], hand: true },
  asic_whirl: { grid: [.5, .5], size: [.15, .22, .42], nodes: ['spin_in', 'spin_out', 'led_ok', 'led_err'] },
  asic_old: { size: [.14, .16, .30], nodes: ['spin_in'] },
  asic_hydro: { size: [.17, .21, .41], nodes: ['led_ok'] },
  fpga_board: { grid: [.5, .5], nodes: ['spin_fan'] },
  usb_hub: { grid: [.5, .5], nodes: ['spin_fan'] },
};

let report;
test.before(async () => { report = await checkAssets(); });

function near(actual, expected, label) {
  assert.ok(Math.abs(actual - expected) < .0001, label + ': ' + actual + ' statt ' + expected);
}

for (const [name, { grid, size, nodes, pitch, hand }] of Object.entries(models)) {
  test(name + ' hält Maße, LODs und Knotenvertrag ein', async () => {
    const model = report.find(model => model.name === name);
    assert.ok(model, name + ': GLB fehlt');
    const [nearTriangles, middle, far] = model.triangles;
    assert.ok(nearTriangles > middle && middle > far, 'LOD-Abstufung');
    if (hand) assert.ok(nearTriangles <= 15000, 'Handbudget');
    const { min, max } = model.bounds;
    near(min[1], 0, 'Boden');
    for (const axis of [0, 2]) near(min[axis] + max[axis], 0, 'Standflächenmitte');
    const dimensions = max.map((value, i) => value - min[i]);
    size?.forEach((value, axis) => {
      if (value !== null) near(dimensions[axis], value, 'Maß ' + axis);
    });
    if (grid) {
      assert.ok(dimensions[0] <= grid[0] - .02 + .0001, 'Breite im Raster');
      assert.ok(dimensions[2] <= grid[1] - .02 + .0001, 'Tiefe im Raster');
    }

    const glb = await readFile(new URL('../src/assets/models/' + name + '.glb', import.meta.url));
    const gltf = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
    const byName = new Map(gltf.nodes.map(node => [node.name, node]));
    const exported = [...byName.keys()].filter(key => /^(spin|led|slot)_/.test(key) && !/_lod[12]$/.test(key));
    assert.deepEqual(exported.sort(), [...nodes].sort(), 'Anschluss- und Animationsknoten');
    for (const key of nodes) {
      const { mesh, children } = byName.get(key);
      if (key.startsWith('slot_')) assert.ok(mesh === undefined && !children?.length, key + ' ist leer');
      if (key.startsWith('spin_')) assert.ok(children?.length, key + ' hat Rotor');
      if (key.startsWith('led_')) assert.ok(mesh !== undefined, key + ' hat Geometrie');
    }
    if (pitch) {
      const positions = nodes.filter(key => key.startsWith('slot_gpu'))
        .map(key => byName.get(key).translation[0]);
      positions.slice(1).forEach((x, i) => near(x - positions[i], pitch, 'GPU-Abstand'));
    }
  });
}
