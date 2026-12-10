import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { AnimationMixer, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { checkAssets } from '../scripts/assets/manifest.mjs';

const knochen = ['hips', 'spine', 'chest', 'neck', 'head',
  ...['upper_arm', 'lower_arm', 'hand', 'upper_leg', 'lower_leg', 'foot']
    .flatMap(name => [name + '_l', name + '_r'])].sort();
const datei = new URL('../src/assets/models/person.glb', import.meta.url);

test('Figur hat drei Meshstufen, einen Skin und benannte Anbauteile', async () => {
  const file = await readFile(datei);
  const gltf = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
  assert.ok(file.length <= 400000, file.length + ' Bytes');
  assert.equal(gltf.skins.length, 1);
  assert.deepEqual(gltf.skins[0].joints.map(index => gltf.nodes[index].name).sort(), knochen);
  const node = name => gltf.nodes.find(n => n.name === name);
  for (const name of ['koerper', 'koerper_lod1', 'koerper_lod2']) {
    assert.equal(node(name)?.skin, 0, name);
  }
  for (const name of ['haare', 'helm', 'weste']) {
    for (const suffix of ['', '_lod1', '_lod2']) {
      assert.ok(Number.isInteger(node(name + suffix)?.mesh), name + suffix);
    }
  }
  const slot = node('slot_hand_r');
  assert.ok(slot && slot.mesh === undefined && !slot.children?.length);
  assert.ok(node('hand_r').children.includes(gltf.nodes.indexOf(slot)));
  assert.deepEqual(gltf.materials.map(m => m.name).sort(),
    ['haut', 'haar', 'oberteil', 'hose', 'schuh', 'weste', 'helm', 'streifen'].map(m => 'figur_' + m).sort());

  const person = (await checkAssets()).find(model => model.name === 'person');
  assert.ok(person);
  const { triangles, bounds } = person;
  assert.ok(triangles[0] <= 6000 && triangles[1] <= 2000, triangles.join(' / '));
  assert.ok(Math.abs(bounds.min[1]) < .0001, 'Boden');
  assert.ok(bounds.max[1] >= 1.70 && bounds.max[1] <= 1.80, 'Körperhöhe');
});

test('Figurenclips laufen nahtlos und die Beine schwingen gegengleich', async () => {
  const file = await readFile(datei);
  const data = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
  const { scene, animations } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data, '');
  const seconds = { idle: 4, walk: 1, work: 2, wave: 2 };
  assert.deepEqual(animations.map(clip => clip.name).sort(), Object.keys(seconds).sort());
  for (const clip of animations) {
    assert.ok(Math.abs(clip.duration - seconds[clip.name]) <= .05, clip.name);
    for (const track of clip.tracks) {
      const size = track.getValueSize();
      const first = track.values.slice(0, size);
      const last = track.values.slice(-size);
      assert.ok(first.every((v, i) => Math.abs(v - last[i]) < .0001),
        clip.name + ': ' + track.name);
    }
  }

  const mixer = new AnimationMixer(scene);
  mixer.clipAction(animations.find(clip => clip.name === 'walk')).play();
  const schwung = side => {
    const position = name => scene.getObjectByName(name + '_' + side).getWorldPosition(new Vector3()).z;
    return position('lower_leg') - position('upper_leg');
  };
  mixer.setTime(0);
  const left = schwung('l'), right = schwung('r');
  mixer.setTime(.5);
  assert.ok(left * right < 0 && Math.min(Math.abs(left), Math.abs(right)) > .10);
  assert.ok(Math.abs(left - schwung('r')) < .02 && Math.abs(right - schwung('l')) < .02);

  const shoes = scene.getObjectByName('koerper').children.find(mesh => mesh.material?.name === 'figur_schuh');
  assert.ok(shoes?.isSkinnedMesh);
  const point = new Vector3();
  for (const time of [0, .25, .5, .75]) {
    mixer.setTime(time);
    scene.updateMatrixWorld(true);
    let lowest = Infinity;
    for (let i = 0; i < shoes.geometry.attributes.position.count; i++) {
      shoes.getVertexPosition(i, point).applyMatrix4(shoes.matrixWorld);
      lowest = Math.min(lowest, point.y);
    }
    assert.ok(Math.abs(lowest) < .012, 'Bodenkontakt bei ' + time + ' s: ' + lowest);
  }
});
