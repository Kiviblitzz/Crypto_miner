import test from 'node:test';
import assert from 'node:assert/strict';

test('Referenzmodelle erfüllen GLB-Budgets und Modellvertrag', async () => {
  const { checkAssets } = await import('../scripts/assets/manifest.mjs');
  const models = await checkAssets();
  for (const [name, dimensions] of Object.entries({
    pc_tower: [0.20, 0.45, 0.45],
    gpu_dual: [0.27, 0.04, 0.11],
    asic_s9: [0.135, 0.16, 0.35],
  })) {
    const model = models.find(model => model.name === name);
    assert.ok(model, name);
    assert.ok(model.triangles[0] > model.triangles[1] && model.triangles[1] > model.triangles[2], name);
    assert.ok(Math.abs(model.bounds.min[1]) < 0.0001, name + ': Boden');
    for (const axis of [0, 2]) {
      assert.ok(Math.abs(model.bounds.min[axis] + model.bounds.max[axis]) < 0.0001,
        name + ': Mitte der Standfläche');
    }
    for (const [axis, dimension] of dimensions.entries()) {
      assert.ok(Math.abs(model.bounds.max[axis] - model.bounds.min[axis] - dimension) < 0.0001,
        name + ': Abmessung ' + axis);
    }
  }
});
