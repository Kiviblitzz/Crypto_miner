import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as T from 'three';
import { FACILITY } from '../src/data/world.js';
import { World } from '../src/world/world.js';
import { assetScene, preloadAssets } from '../src/world/assets.js';
import { fairyGlow } from '../src/world/materials.js';
import { assignLamps, createLamps, shadowQuality } from '../src/world/gfx/shadows.js';
import { buildOutside } from '../src/world/rooms.js';
import { disposeTree } from '../src/world/models.js';

test('Die Lichterkette hat 29 getrennte warme Höfe ohne beschnittene Ränder', () => {
  const { map, color, fog } = fairyGlow();
  const { data, width, height } = map.image;
  const alpha = (x, y) => data[(y * width + x) * 4 + 3];
  const profil = Array.from({ length: width }, (_, x) => Math.max(...Array.from({ length: height }, (_, y) => alpha(x, y))));
  const spitzen = profil.filter((v, x) => v > 0 && v > profil[x - 1] && v >= profil[x + 1]);
  assert.equal(spitzen.length, 29);
  assert.ok(spitzen[0] < spitzen[2] && spitzen.at(-1) < spitzen.at(-3));
  assert.ok(profil.slice(0, 3).every(v => v === 0) && profil.slice(-3).every(v => v === 0));
  for (let x = 0; x < width; x++) assert.equal(alpha(x, 0) + alpha(x, height - 1), 0);
  assert.ok(profil.slice(width * .47, width * .49).some(v => v < 64));
  assert.ok(color.r > color.g && color.g > color.b);
  assert.equal(fog, false);
});

test('Der Monitor nutzt nachts seinen vorhandenen Lichtplatz vor der Tischkante', () => {
  for (const [id, def] of Object.entries(FACILITY)) for (const quality of ['low', 'medium', 'high', 'ultra']) {
    const scene = new T.Scene(), sun = new T.DirectionalLight();
    const mesh = new T.Object3D(); mesh.position.set(2.6, 1.06, .152);
    const screens = ['kinder', 'werkstatt'].includes(id) ? [{ kind: 'pc', mesh }] : [];
    const world = Object.assign(Object.create(World.prototype), {
      def, facId: id, scene, quality, sun, suns: [sun], moon: new T.DirectionalLight(),
      hemi: new T.HemisphereLight(), fill: new T.AmbientLight(), renderer: {}, camera: new T.PerspectiveCamera(),
      facilityLights: [], roomLights: createLamps(scene, 7), room: { screens },
      amb: { hemi: 1, sun: 1, moon: 1, env: 1 }, lk: { room: 1, hall: 0 },
      game: { s: { feat: true, flags: { miningStarted: true } }, summary: {} },
    });
    shadowQuality(world);
    assignLamps(world);
    const lights = scene.children.filter(l => l.isLight);
    const monitor = world.roomLights[world.lightSpecs.findIndex(l => l?.kind === 'monitor')];
    assert.equal(!!monitor, !!screens.length && ['high', 'ultra'].includes(quality));
    if (monitor) {
      assert.equal(monitor.castShadow, false);
      assert.ok(monitor.position.y < .94 && monitor.position.z > .50);
      assert.ok(monitor.color.b > monitor.color.g && monitor.distance < 1);
    }
    for (const [hour, pw, running, tripped] of [[22, 1, true, false], [12, 1, true, false], [22, 0, true, true], [22, 1, false, false]]) {
      world.pw = pw;
      world.game.s.flags.miningStarted = running;
      world.game.summary[id] = { tripped };
      world.updateDaylight(hour / 24);
      assert.deepEqual(scene.children.filter(l => l.isLight), lights);
      if (monitor) assert.equal(monitor.intensity, hour === 22 && running && !tripped ? 1.45 : 0);
    }
  }
});

test('Das Fassaden-GLB hat in jeder Detailstufe eine helle Laterne und einen begrenzten Hof', async t => {
  const file = await readFile(new URL('../src/assets/models/hof_fassade.glb', import.meta.url));
  const doc = globalThis.document, progress = globalThis.ProgressEvent, img = globalThis.ImageData;
  globalThis.ProgressEvent ??= class extends Event {};
  t.after(() => {
    if (doc) globalThis.document = doc; else delete globalThis.document;
    if (!progress) delete globalThis.ProgressEvent;
    if (!img) delete globalThis.ImageData;
  });
  await preloadAssets(null, { 'hof_fassade.glb': 'data:model/gltf-binary;base64,' + file.toString('base64') });
  const gradient = () => ({ addColorStop() {} });
  const ctx = new Proxy({ createLinearGradient: gradient, createRadialGradient: gradient }, { get: (o, k) => o[k] ?? (() => {}) });
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  const outside = buildOutside('hof', FACILITY.kinder);
  t.after(() => disposeTree(outside));
  const material = outside.getObjectsByProperty('isMesh', true).find(o => o.material.name === 'hofPanorama').material;
  const { data, width, height } = material.emissiveMap.image;
  const texel = (x, y) => data[(Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))) * 4] / 255;
  const sample = uv => {
    const u = uv.x * width - .5, v = uv.y * height - .5, x = Math.floor(u), y = Math.floor(v);
    const mix = T.MathUtils.lerp;
    return material.userData.nightEmission * mix(mix(texel(x, y), texel(x + 1, y), u - x),
      mix(texel(x, y + 1), texel(x + 1, y + 1), u - x), v - y);
  };
  for (const lod of [0, 1, 2]) {
    const model = assetScene('hof_fassade', { lod });
    t.after(() => disposeTree(model));
    model.updateMatrixWorld(true);
    const maske = (x, y) => {
      const ray = new T.Raycaster(new T.Vector3(x, y, 1), new T.Vector3(0, 0, -1));
      return sample(ray.intersectObject(model)[0].uv1);
    };
    assert.ok(maske(-1.54, 2.75) > 2.4);
    const nah = maske(-1.31, 2.74), rand = maske(-1.10, 2.74);
    assert.ok(nah > .10 && nah < .4 && rand > 0 && rand < nah);
    assert.equal(maske(-.82, 2.74), 0);
  }
});

test('Freie Trassenabgänge bleiben auch fern von der Haupttrasse unter 20 Grad', () => {
  for (const id of ['werkstatt', 'halle', 'fjord']) for (const quality of ['low', 'medium', 'high', 'ultra']) {
    const def = FACILITY[id];
    const world = Object.assign(Object.create(World.prototype), { def, facId: id, quality, room: {} });
    const trays = [{ x0: .6, x1: def.w - .6, z: 2.4, y: 3.2 }, { x0: .6, x1: def.w - .6, z: 5.6, y: 3.2 }];
    const context = { obstacles: [], bounds: { x0: 0, x1: def.w, z0: 0, z1: def.d } };
    for (const base of [[3, .3, 2], [3, .3, 4.9], [.2, .5, .15]]) {
      const parts = world.trayRiser(base, .007, trays, context);
      const dose = parts[0][0];
      const { path, radialSegments } = parts.find(([g]) => g.type === 'TubeGeometry')[0].parameters;
      dose.computeBoundingBox();
      const { x, z } = dose.boundingBox.getCenter(new T.Vector3());
      assert.ok(Math.hypot(path.v2.x - x, path.v2.z - z) < 1e-6);
      assert.ok(path.getPoint(.5).distanceTo(path.v0.clone().lerp(path.v2, .5)) <= .041);
      for (let i = 0; i <= 20; i++) {
        const { x, y, z } = path.getTangent(i / 20);
        assert.ok(Math.atan2(Math.hypot(x, z), y) <= T.MathUtils.degToRad(20.1), `${id} ${quality} ${base}`);
      }
      assert.equal(radialSegments, ['low', 'medium'].includes(quality) ? 4 : 6);
    }
  }
});
