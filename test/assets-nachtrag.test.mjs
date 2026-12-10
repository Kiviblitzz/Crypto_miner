import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { checkAssets } from '../scripts/assets/manifest.mjs';

async function gltf(name) {
  const file = await readFile(new URL('../src/assets/models/' + name + '.glb', import.meta.url));
  return JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
}

function descendants(nodes, root) {
  return [root, ...(root.children ?? []).flatMap(index => descendants(nodes, nodes[index]))];
}

function checkLods(nodes, root, names) {
  assert.ok(root, 'Wurzelast vorhanden');
  for (const suffix of ['', '_lod1', '_lod2']) {
    const stage = root.children.map(index => nodes[index]).find(node =>
      (/_lod[12]$/.exec(node.name)?.[0] ?? '') === suffix);
    assert.ok(stage, `Stufe ${suffix || 'LOD0'} vorhanden`);
    const actual = descendants(nodes, stage).map(node => node.name.replace(/_lod[12]$/, ''));
    for (const name of names) assert.ok(actual.includes(name), `${stage.name}: ${name} fehlt`);
  }
}

test('Tower hat drei getrennte, leere GPU-Einbauplätze', async () => {
  const { nodes } = await gltf('pc_tower');
  const slots = [0, 1, 2].map(i => nodes.find(node => node.name === 'slot_gpu' + i));
  for (const slot of slots) assert.ok(slot && slot.mesh === undefined && !slot.children?.length);
  for (let i = 1; i < slots.length; i++) {
    assert.ok(slots[i - 1].translation[1] - slots[i].translation[1] > .04);
  }
});

test('Dachkühlung und Robi behalten ihre getrennten Äste auf allen Stufen', async () => {
  const box = await gltf('container_40');
  checkLods(box.nodes, box.nodes.find(node => node.name === 'hydro'),
    Array.from({ length: 6 }, (_, index) => 'spin_r' + index));
  const robi = await gltf('robi');
  const roots = robi.scenes[robi.scene ?? 0].nodes.map(index => robi.nodes[index]);
  checkLods(robi.nodes, roots.find(node => node.name === 'bot'),
    ['spin_wheel_l', 'spin_wheel_r', 'arm', 'led_eye']);
  checkLods(robi.nodes, roots.find(node => node.name === 'dock'), ['led_dock']);
});

test('Arcade, Neon und GPU-Familien halten Maße und Modellbudget ein', async () => {
  const assets = new Map((await checkAssets()).map(asset => [asset.name, asset]));
  const arcade = assets.get('arcade').bounds, neon = assets.get('neon_sign').bounds;
  assert.ok(arcade.max[2] - arcade.min[2] <= .48);
  assert.ok([arcade.min[0], arcade.max[0]].every(x => Math.abs(x) <= .25));
  assert.ok(neon.max[0] - neon.min[0] <= .96 && neon.max[2] - neon.min[2] <= .30);
  for (const [asset, length, names] of [
    ['neon_sign', .96, ['led_blau', 'led_gelb']],
    ['gpu_triple', .30, ['spin_f0', 'spin_f1', 'spin_f2']],
    ['gpu_blower', .27, ['spin_f0']],
  ]) {
    const { nodes, scene, scenes } = await gltf(asset);
    checkLods(nodes, { children: scenes[scene ?? 0].nodes }, names);
    if (asset.startsWith('gpu_')) {
      const { min, max } = assets.get(asset).bounds;
      assert.ok(Math.abs(max[0] - min[0] - length) < .00001);
      assert.ok(max[1] - min[1] < .041);
    }
  }
});
