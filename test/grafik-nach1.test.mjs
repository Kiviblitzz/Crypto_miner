import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { FACILITY } from '../src/data/world.js';
import { World } from '../src/world/world.js';
import { assignLamps, createLamps, shadowQuality } from '../src/world/gfx/shadows.js';

function world(id, quality = 'ultra') {
  const scene = new T.Scene(), sun = new T.DirectionalLight();
  return Object.assign(Object.create(World.prototype), {
    def: FACILITY[id], facId: id, scene, quality, sun, suns: [sun], moon: new T.DirectionalLight(),
    hemi: new T.HemisphereLight(), fill: new T.AmbientLight(), renderer: {}, camera: new T.PerspectiveCamera(60),
    roomLights: createLamps(scene, 7), facilityLights: [], lightSpecs: [], buildQueue: [],
    room: { root: new T.Group(), screens: [], blocked: [] }, amb: { hemi: 1, sun: 1, moon: 1, env: 1 },
    lk: { room: 1, hall: 0 }, game: { s: { feat: true, flags: { miningStarted: true } }, summary: {} },
  });
}

test('Reihenzuleitungen erreichen die Wand über die Trasse, ohne starres Profil im Gang', () => {
  for (const id of ['werkstatt', 'halle', 'fjord']) {
    const w = world(id), y = { werkstatt: 3.2, halle: 3.8, fjord: 4.2 }[id];
    w.room.trays = [{ x0: .6, x1: w.def.w - .6, y, z: 4 }];
    const objects = Array.from({ length: 5 }, (_, i) => ({ type: 's19', uid: i + 1, x: 3 + i, z: 4, rot: 0 }));
    const boxes = [], leads = [];
    w.cableMesh = parts => {
      for (const [g] of parts) {
        if (g.type === 'TubeGeometry' && g.parameters.radius === .008) leads.push(g.parameters.path);
        if (g.type === 'BoxGeometry') {
          g.computeBoundingBox(); boxes.push(g.boundingBox);
        }
      }
      return World.prototype.cableMesh.call(w, parts);
    };
    w.syncDevCables(objects);
    assert.deepEqual(w.devCableMesh.userData.rowSizes, [5], id);
    assert.deepEqual(w.room.root.children, [w.devCableMesh]);
    assert.equal(leads.length, 1, id);
    const [curve] = leads, chord = curve.v0.clone().lerp(curve.v2, .5);
    const sag = curve.getPoint(.5).distanceTo(chord) / curve.v0.distanceTo(curve.v2);
    assert.ok(sag >= .06 && sag <= .10 && curve.v2.y < y - .1, id);
    assert.ok(boxes.some(b => b.containsPoint(curve.v2) && b.max.y >= y - .023), id);
    assert.ok(boxes.every(b => b.max.y - b.min.y < 1 || b.min.x < .05 || b.max.x > w.def.w - .05), id);
    const left = boxes.filter(b => b.min.x < .05 && b.max.x >= .6 && b.min.y > y - .2);
    const right = boxes.filter(b => b.max.x > w.def.w - .05 && b.min.x <= w.def.w - .6 && b.min.y > y - .2);
    assert.equal(left.length + right.length, 1, id);
    assert.equal(right.length, id === 'werkstatt' ? 1 : 0, id);
    const triangles = w.devCableMesh.geometry.index.count / 3;
    for (const quality of ['low', 'medium', 'high']) {
      w.quality = quality; w.syncDevCables(objects);
      assert.deepEqual(w.room.root.children, [w.devCableMesh]);
      const count = w.devCableMesh.geometry.index.count / 3;
      assert.ok(quality === 'high' ? count === triangles : count < triangles);
    }
  }
});

test('Wohnung und Keller führen zur Wanddose, im RZ endet das Kabel im Doppelboden', () => {
  for (const id of ['kinder', 'keller', 'rz']) {
    const w = world(id), device = { type: 's19', uid: 1, x: 2, z: 1, rot: 0 };
    const entry = { group: new T.Group() };
    w.entries = new Map([[1, entry]]);
    if (id === 'rz') {
      w.room.raisedFloor = true;
      w.room.trays = [{ x0: 7.4, x1: 35.4, z: 6, y: 2.6 }];
    }
    w.syncDevCables([device]);
    const mesh = w.devCableMesh || entry.devCable;
    const box = new T.Box3().setFromObject(mesh);
    assert.ok(box.max.y < .5, id);
    if (id === 'rz') {
      assert.equal(mesh.userData.byUid[1].art, 'boden');
      assert.ok(box.min.y < 0);
    } else {
      assert.ok(mesh.userData.sock && box.min.z < .04, id);
    }
  }
});

test('Vor einer Fjord-Wandöffnung erreicht die Einführung den Sturz über der Trasse', () => {
  const w = world('fjord'), side = new T.Group();
  const lintel = new T.Mesh(new T.BoxGeometry(.3, 1, 10));
  lintel.position.set(64.15, 4.75, 20); side.add(lintel);
  w.room.walls = [{ name: 'right', group: side }];
  const parts = w.trayWallFeed({ x0: .6, x1: 63.4, z: 20, y: 4.2 }, false);
  assert.equal(parts.length, 2);
  const [upright] = parts[1]; upright.computeBoundingBox();
  assert.ok(upright.boundingBox.min.y <= 4.217 && upright.boundingBox.max.y >= 4.25);
});

test('Containerlack und Nischenblech reflektieren auch diffuses Hallenlicht', () => {
  const w = world('halle'), names = ['officeCont', 'whNische', 'steelBeam'];
  const meshes = names.map(name => new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial({ name, metalness: 1 })));
  w.room.root.add(...meshes); w.roomLook(w.room, 'halle');
  assert.deepEqual(meshes.map(m => m.material.metalness), [.25, .25, 1]);
});

test('Nachtprofile halten das Lichtbudget aller Standorte und Stufen auch beim Zurückschalten', () => {
  for (const id of Object.keys(FACILITY)) for (const quality of ['low', 'medium', 'high', 'ultra']) {
    const w = world(id, quality), lamp = { kind: 'room', pos: [2, w.def.h - .55, 2], shadow: true,
      color: 0xffddaa, dist: 8, intensity: 3 };
    w.facilityLights = [lamp];
    shadowQuality(w); assignLamps(w);
    const ids = w.scene.children.filter(l => l.isLight).map(l => l.uuid);
    const state = () => [w.renderer.toneMappingExposure, w.hemi.intensity, w.scene.environmentIntensity,
      w.moon.intensity, w.roomLights[0].intensity, w.roomLights[0].distance];
    w.updateDaylight(.5);
    const day = state();
    for (let i = 0; i < 2; i++) {
      w.updateDaylight(23 / 24);
      const night = state();
      if (id === 'kinder' || id === 'werkstatt') {
        assert.ok(night[0] < day[0] * .86 && night[1] >= .12, id);
        assert.ok(night[5] < day[5] * .8, id);
      }
      if (id === 'halle') assert.ok(night[1] >= .30 && night[2] >= .4);
      w.updateDaylight(.5);
      assert.deepEqual(state(), day);
      assert.deepEqual(w.scene.children.filter(l => l.isLight).map(l => l.uuid), ids);
    }
  }
});

test('Der Monitorschein erreicht nachts die Vorderfläche der Tischkante und die Tastatur', () => {
  const w = world('kinder'), screen = new T.Mesh(new T.PlaneGeometry(.49, .285));
  screen.position.set(2.6, 1.06, .152);
  w.room.screens.push({ kind: 'pc', mesh: screen });
  shadowQuality(w); assignLamps(w); w.updateDaylight(22 / 24);
  const lamp = w.roomLights[w.lightSpecs.findIndex(s => s?.kind === 'monitor')];
  for (const [point, normal] of [
    [[2.6, .77, .33], [0, 1, 0]], [[2.6, .72, .5], [0, 0, 1]],
  ]) {
    const delta = lamp.position.clone().sub(new T.Vector3(...point));
    assert.ok(delta.length() < lamp.distance && delta.normalize().dot(new T.Vector3(...normal)) > .1);
  }
  assert.ok(lamp.intensity >= 1 && lamp.color.b > 3 * lamp.color.r);
  w.updateDaylight(.5); assert.equal(lamp.intensity, 0);
});

test('Titelfahrt hält Tisch, Monitor und Stuhl in allen drei Bildformaten vollständig im Bild', () => {
  const w = world('kinder'); w.controls = { target: new T.Vector3() };
  for (const aspect of [4 / 3, 16 / 9, 21 / 9]) {
    w.camera.aspect = aspect; w.camera.updateProjectionMatrix();
    for (let t = 0; t < 20 * Math.PI; t += .2) {
      w.controls.target.set(2.35 + .4 * Math.sin(t), 1 + .1 * Math.sin(.7 * t), .4 + .25 * Math.cos(t));
      w.updateTitleCamera(); w.camera.updateMatrixWorld();
      for (const [xs, ys, zs] of [
        [[1.99, 3.51], [-.001, .80], [-.001, .53]], [[2.34, 2.86], [.69, 1.22], [.02, .20]],
        [[2.9, 3.7], [-.001, 1.10], [.55, 1.35]],
      ]) for (const x of xs) for (const y of ys) for (const z of zs) {
        const p = new T.Vector3(x, y, z).project(w.camera);
        assert.ok(Math.max(Math.abs(p.x), Math.abs(p.y)) <= .97, `${aspect} / ${x},${y},${z}`);
      }
    }
  }
});
