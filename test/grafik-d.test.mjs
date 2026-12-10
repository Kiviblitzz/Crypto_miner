import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Group, PerspectiveCamera, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { makePerson, syncPeople, updatePeople } from '../src/world/figuren.js';
import { ViewModel } from '../src/world/viewmodel.js';

function mockDocument(t) {
  const document = globalThis.document;
  globalThis.document = { createElement: () => ({}), body: { classList: { contains: () => false } } };
  t.after(() => {
    if (document === undefined) delete globalThis.document;
    else globalThis.document = document;
  });
}

test('Familie arbeitet nur mit erreichbarem Arbeitsplatz vor sich', () => {
  const objects = [];
  const world = {
    scene: new Group(), facId: 'keller', def: { tier: 1 }, room: { props: [] },
    game: { s: { flags: {}, fac: { keller: { power: 1 } } }, facObjects: () => objects },
    makePerson: (...args) => makePerson(null, [], ...args),
    rectOf: ({ x, z }) => ({ x0: x - .25, x1: x + .25, z0: z - .25, z1: z + .25 }),
  };
  syncPeople(world);
  const { opa } = world.people.userData;
  const vor = Math.sign(Math.cos(opa.rotation.y));
  const rig = { uid: 1, type: 'tower', x: opa.position.x, z: opa.position.z + vor * 1.051 };
  assert.equal(opa.userData.work, false);
  objects.push(rig);
  syncPeople(world);
  assert.equal(opa.userData.work, false);
  rig.z = opa.position.z + vor * 1.049;
  syncPeople(world);
  assert.equal(opa.userData.work, true);
  rig.z = opa.position.z - vor * .5;
  syncPeople(world);
  assert.equal(opa.userData.work, false);
  rig.z = opa.position.z;
  rig.x += .6;
  syncPeople(world);
  assert.equal(opa.userData.work, false);
  rig.x = opa.position.x;
  rig.z = opa.position.z + vor * .5;
  world.placing = { moveUid: rig.uid };
  syncPeople(world);
  assert.equal(opa.userData.work, false);

  const werkstatt = {
    ...world, scene: new Group(), people: null, placing: null, facId: 'werkstatt', def: { tier: 2 },
    room: { props: [{ c: [1.6, 1, .4], s: [2.6, .3, .8], action: 'techs' }] },
    player: { pos: new Vector3(), forward: () => new Vector3(0, 0, 1) },
    personSpace: () => false, randomFloorPoint: () => null,
  };
  syncPeople(werkstatt);
  assert.equal(werkstatt.people.userData.papa.userData.work, true);
});

test('Figur hat eine matte Haut, ein Nasenprofil und eigene Altersfalten', async t => {
  const file = await readFile(new URL('../src/assets/models/person.glb', import.meta.url));
  const data = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
  const { scene, animations } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data, '');
  const skin = scene.getObjectByName('koerper').children.find(mesh => mesh.material?.name === 'figur_haut');
  assert.ok(skin.material.roughness >= .55 && skin.material.roughness <= .65);
  const { position } = skin.geometry.attributes;
  let tip = 0;
  for (let i = 0; i < position.count; i++) {
    if (Math.abs(position.getX(i)) < .001 && Math.abs(position.getY(i) - 1.618) < .007) {
      tip = Math.max(tip, position.getZ(i));
    }
  }
  assert.ok(tip >= .126 && tip <= .133, 'vorderster Punkt der Nase: ' + tip);
  const falten = scene.getObjectByName('hautfalten');
  assert.equal(falten?.parent.name, 'head');

  const figure = makePerson(scene, animations, 0x5b6b4a, false, 0xc99773, 0xbfbfbf);
  const joint = name => figure.getObjectByName(name).getWorldPosition(new Vector3());
  for (const side of ['_l', '_r']) {
    const shoulder = joint('upper_arm' + side), hand = joint('hand' + side);
    assert.ok(shoulder.y - hand.y > .45 && Math.abs(hand.x - shoulder.x) < .16);
  }
  mockDocument(t);
  figure.userData.static = true;
  const prop = { who: 'opa' };
  figure.userData.hit = { userData: { prop } };
  const camera = new PerspectiveCamera(60);
  camera.position.set(0, 1.5, 4);
  const world = {
    camera, quality: 'medium', people: new Group().add(figure),
    game: { s: { frac: .5 } }, player: { pos: camera.position },
  };
  for (const [quality, visible] of [['low', false], ['medium', false], ['high', true], ['ultra', true]]) {
    world.quality = quality;
    updatePeople(world, .016);
    assert.equal(falten.visible, visible, quality);
    assert.equal(falten.castShadow, false);
  }
  prop.who = 'papa';
  updatePeople(world, .016);
  assert.equal(falten.visible, false);
});

test('Sichtmodell folgt beim Tragen der Last und behält seine Lichtanzahl', t => {
  mockDocument(t);
  const camera = new PerspectiveCamera(60, 16 / 9);
  const vm = new ViewModel(camera);
  const lightCount = () => vm.scene.children.filter(node => node.isLight).length;
  const input = { visible: true, moving: false, bob: 0, placing: false, uiOpen: false };
  const load = new Group();
  vm.setCarry(load, [.36, .20, .30]);
  vm.update(.32, input);
  assert.equal(vm.right.visible, false);
  vm.setDetail(true);
  assert.equal(vm.right.visible, true);
  assert.equal(vm.left.visible, true);
  const old = vm.right.position.clone();
  vm.update(.1, { ...input, moving: true, bob: 2 });
  vm.setDetail(true);
  assert.ok(old.distanceTo(vm.right.position) > .001);
  vm.root.updateMatrixWorld(true);
  const skin = vm.right.children.find(mesh => mesh.material === vm.mats.skin);
  const { position } = skin.geometry.attributes;
  const point = new Vector3();
  let visibleSkin = 0;
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).applyMatrix4(skin.matrixWorld).project(camera);
    if (Math.abs(point.x) < 1 && point.y > -.87 && point.y < 0) visibleSkin++;
  }
  assert.ok(visibleSkin > 100, 'Die Hand bleibt oberhalb des unteren Bildrands sichtbar');
  assert.equal(vm.right.children.length, 4);
  assert.ok(vm.right.children.reduce((sum, mesh) => sum + mesh.geometry.attributes.position.count / 3, 0) <= 3200);
  vm.setDetail(false);
  assert.equal(vm.right.visible, false);
  vm.setCleaning(true);
  vm.update(.1, input);
  vm.setDetail(false);
  assert.equal(vm.right.visible, true);
  assert.equal(vm.left.visible, false);
  assert.equal(lightCount(), 2);
  assert.equal(vm.camera.children.filter(node => node.isLight).length, 1);
});
