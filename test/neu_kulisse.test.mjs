import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Box3, Matrix4, Quaternion, Vector3 } from 'three';
import { checkPrimitives } from '../scripts/assets/manifest.mjs';

// Grenzen der bisherigen Nahmodelle im glTF-Weltraum, einschließlich beweglicher Anbauteile.
const reference = {
  person: [[-.546330, 0, -.143441], [.546330, 1.782, .184], .002],
  robi: [[-.466500, 0, -.197], [.403750, .334, .179], .002],
  light_well: [[-.4, 0, -.175], [.4, .5, .175], .002],
  hof_fassade: [[-6, 0, -1.3], [6, 9, 1.3], .020],
  gewerbe_panorama: [[-10, 0, -2.35], [10, 8, 2.35], .020],
  fjord_panorama: [[-445.057404, -3.2, -510], [252.714630, 191.797760, -19.950001], .020],
};
const suffixes = ['', '_lod1', '_lod2'];
const levels = names => names.flatMap(name => suffixes.map(end => name + end));
const figureMaterials = 'haut haar oberteil hose schuh weste helm streifen'.split(' ').map(m => 'figur_' + m);
const bones = ['hips', 'spine', 'chest', 'neck', 'head',
  ...'upper_arm lower_arm hand upper_leg lower_leg foot'.split(' ').flatMap(k => [k + '_l', k + '_r'])];
const nodes = {
  person: ['Skelett', 'hautfalten', 'slot_hand_r', ...bones, ...levels(['koerper', 'weste', 'helm', 'haare'])],
  robi: ['bot', 'dock', ...levels(['bot_basis', 'dock_basis', 'arm', 'spin_wheel_l',
    'spin_wheel_r', 'led_eye', 'led_dock'])],
  light_well: [...levels(['light_well', 'Schachtbeton', 'Gehäuse']), 'Fensterglas', 'Fensterglas.001', 'Fensterglas.002'],
  fjord_panorama: [...levels(['fjord_panorama']), 'led_fjord'],
  gewerbe_panorama: levels(['gewerbe_panorama']),
  hof_fassade: levels(['hof_fassade']),
};
const allowed = new Set([...figureMaterials, ...`blech_schwarz blech_weiss alu stahl kunststoff_schwarz
  kunststoff_grau kunststoff_weiss gummi glas pcb_gruen pcb_schwarz kupfer gold holz stoff karton led_gruen
  led_rot led_gelb led_blau bildschirm blatt lack_rot lack_blau lack_gelb lack_gruen lack_orange lack_grau
  edelstahl chrom messing gusseisen zink holz_hell holz_dunkel spanplatte kunststoff_rot kunststoff_blau
  kunststoff_gelb kunststoff_beige stoff_blau stoff_rot stoff_beige leder_schwarz papier keramik beton
  schaumstoff glas_dunkel folie`.split(/\s+/)]);

function near(actual, expected, tolerance, label) {
  expected.forEach((v, i) => assert.ok(Math.abs(actual[i] - v) <= tolerance,
    `${label}[${i}] = ${actual[i]}, Sollwert ${v} ± ${tolerance}`));
}

function measure(gltf) {
  const box = new Box3(), counts = [0, 0, 0];
  function visit(index, parent, level) {
    const node = gltf.nodes[index], match = /_lod([12])$/.exec(node.name);
    if (match) level = Number(match[1]);
    const matrix = node.matrix ? new Matrix4().fromArray(node.matrix) : new Matrix4().compose(
      new Vector3(...(node.translation ?? [0, 0, 0])), new Quaternion(...(node.rotation ?? [0, 0, 0, 1])),
      new Vector3(...(node.scale ?? [1, 1, 1])));
    matrix.premultiply(parent);
    for (const primitive of gltf.meshes[node.mesh]?.primitives ?? []) {
      const position = gltf.accessors[primitive.attributes.POSITION];
      assert.ok(Number.isInteger(primitive.attributes.TEXCOORD_0), node.name);
      counts[level] += (gltf.accessors[primitive.indices]?.count ?? position.count) / 3;
      if (level === 0) box.union(new Box3(new Vector3(...position.min),
        new Vector3(...position.max)).applyMatrix4(matrix));
    }
    for (const child of node.children ?? []) visit(child, matrix, level);
  }
  for (const root of gltf.scenes[gltf.scene].nodes) visit(root, new Matrix4(), 0);
  return { box, counts };
}

for (const [name, [min, max, tolerance]] of Object.entries(reference)) {
  test(name + ' hält Stellfläche, Ursprung, Material- und Knotenvertrag ein', async () => {
    const file = await readFile(new URL('../src/assets/models/' + name + '.glb', import.meta.url));
    assert.equal(file.toString('ascii', 0, 4), 'glTF');
    assert.equal(file.readUInt32LE(8), file.length);
    assert.ok(file.length <= 400000);
    const gltf = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
    checkPrimitives(gltf, name, allowed);
    assert.ok(!gltf.images?.length && !gltf.textures?.length);
    const byName = new Map(gltf.nodes.map(n => [n.name, n]));
    for (const required of nodes[name]) assert.ok(byName.has(required), required);
    const { box, counts } = measure(gltf);
    near(box.min.toArray(), min, tolerance, 'min');
    near(box.max.toArray(), max, tolerance, 'max');
    assert.ok(counts[0] > counts[1] && counts[1] > counts[2] && counts[2] > 0, counts.join(' / '));
    if (name === 'person') {
      assert.deepEqual(gltf.materials.map(m => m.name).sort(), [...figureMaterials].sort());
      assert.deepEqual(gltf.skins[0].joints.map(i => gltf.nodes[i].name).sort(), [...bones].sort());
      assert.deepEqual(gltf.animations.map(a => a.name).sort(), ['idle', 'walk', 'wave', 'work']);
      near(byName.get('slot_hand_r').translation, [0, .051662, 0], .00001, 'Hand-Slot');
    }
    if (name === 'robi') {
      near(byName.get('bot').translation, [.24, 0, 0], .00001, 'Fahrzeug');
      for (const end of suffixes) {
        near(byName.get('arm' + end).translation, [.098, .156, -.032], .00001, 'Schulter');
        near(byName.get('led_eye' + end).translation, [-.053, .291, .083], .00001, 'Kamera');
        near(byName.get('led_dock' + end).translation, [-.241, .174, .175], .00001, 'Ladeanzeige');
        for (const [side, sign] of [['l', -1], ['r', 1]]) {
          const hub = byName.get('spin_wheel_' + side + end);
          near(hub.translation, [sign * .134, .064, .038], .00001, 'Nabe');
          const axis = new Vector3(0, 1, 0).applyQuaternion(new Quaternion(...hub.rotation));
          near(axis.toArray(), [sign, 0, 0], .00001, 'Radachse');
        }
      }
    }
  });
}
