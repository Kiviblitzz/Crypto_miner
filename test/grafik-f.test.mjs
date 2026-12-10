import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Color, DirectionalLight, Group, HemisphereLight, PerspectiveCamera, Raycaster, Scene, Vector2, Vector3 } from 'three';
import { FACILITY } from '../src/data/world.js';
import { assetScene, preloadAssets } from '../src/world/assets.js';
import { disposeTree, Q } from '../src/world/models.js';
import { buildOutside, buildRoom, nightGround, nightMats } from '../src/world/rooms.js';
import { World } from '../src/world/world.js';

const namen = ['hof_fassade', 'gewerbe_panorama', 'fjord_panorama', 'light_well'];
test.before(async () => {
  const dateien = await Promise.all(namen.map(async name => {
    const glb = await readFile(new URL('../src/assets/models/' + name + '.glb', import.meta.url));
    return [name + '.glb', 'data:model/gltf-binary;base64,' + glb.toString('base64')];
  }));
  const progress = globalThis.ProgressEvent;
  globalThis.ProgressEvent ??= class extends Event {};
  try { await preloadAssets(null, Object.fromEntries(dateien)); }
  finally { if (!progress) delete globalThis.ProgressEvent; }
});

function mitCanvas(run) {
  const doc = globalThis.document, imageData = globalThis.ImageData;
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    measureText: text => ({ width: text.length * 10 }),
    getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
  }, { get: (o, key) => o[key] ?? (() => {}) });
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  try { run(); }
  finally {
    if (doc) globalThis.document = doc;
    else delete globalThis.document;
    if (!imageData) delete globalThis.ImageData;
  }
}

function tageslicht(def) {
  return {
    def, facId: def.id, scene: new Scene(), sky: new Group(), stars: { position: new Vector3(), material: {} },
    skyU: { top: { value: new Color() }, horizon: { value: new Color() }, time: {}, day: {}, sunDir: { value: new Vector3() } },
    sun: new DirectionalLight(), moon: new DirectionalLight(), hemi: new HemisphereLight(), fill: {},
    renderer: {}, amb: { sun: 1, moon: 1, hemi: 1, env: 1 },
  };
}

test('Nachtfenster und Laterne teilen das Hofmaterial in jeder Stufe', () => mitCanvas(() => {
  const def = FACILITY.kinder;
  const world = tageslicht(def);
  const materialien = new Set();
  for (const [lo, mid] of [[true, false], [false, true], [false, false], [false, false]]) {
    Q.lo = lo; Q.mid = mid;
    const aussen = buildOutside('hof', def);
    try {
      const fassade = aussen.getObjectByName('hof_fassade' + (lo ? '_lod2' : mid ? '_lod1' : ''));
      const m = fassade.material;
      materialien.add(m);
      assert.equal(nightMats.filter(mat => mat === m).length, 1);
      assert.equal(nightGround.filter(mat => mat === m).length, 1);
      assert.equal(m.emissive.getHex(), 0xffa346);
      assert.deepEqual([m.emissiveMap.image.width, m.emissiveMap.image.height], [128, 64]);
      assert.equal(m.emissiveMap.channel, 1);
      const { index, attributes: { uv1 } } = fassade.geometry;
      const warm = z => uv1.getY(index.getX(z)) < .5 && uv1.getX(index.getX(z)) > .26;
      let leuchtend = 0;
      for (let i = 0; i < index.count; i += 3) {
        assert.equal(warm(i), warm(i + 1));
        assert.equal(warm(i), warm(i + 2));
        leuchtend += Number(warm(i));
      }
      assert.equal(leuchtend, 2 * (4 + 1), 'Vier Fensterscheiben und eine Laterne');
      assert.equal(fassade.castShadow, false);
      assert.equal(aussen.getObjectsByProperty('isLight', true).length, 0);
      for (const hour of [7, 12, 19]) {
        World.prototype.updateDaylight.call(world, hour / 24);
        assert.equal(m.emissiveIntensity, 0);
      }
      World.prototype.updateDaylight.call(world, 22 / 24);
      const { data, width } = m.emissiveMap.image;
      assert.ok(Math.abs(data[(28 * width + width - 1) * 4] / 255 * m.emissiveIntensity - .816) < .003);
    } finally { disposeTree(aussen); Q.lo = Q.mid = false; }
  }
  assert.equal(materialien.size, 1);
}));

test('Die Abnahmekamera hat freie Sicht auf mindestens drei warme Fenster', () => mitCanvas(() => {
  const def = FACILITY.kinder;
  const room = buildRoom(def);
  const aussen = buildOutside('hof', def);
  try {
    room.root.updateMatrixWorld(true);
    aussen.updateMatrixWorld(true);
    const cam = new PerspectiveCamera(60, 16 / 9, .05, 2500);
    cam.position.set(1.6, 1.62, 1.2);
    cam.lookAt(.9, 1.62 + Math.hypot(.7, 2.6) * Math.tan(.12), -1.4);
    cam.updateMatrixWorld(true);
    const ray = new Raycaster();
    const sichtbar = new Set();
    for (let y = -.6; y <= .6; y += .036) for (let x = -.5; x <= .5; x += .028) {
      ray.setFromCamera(new Vector2(x, y), cam);
      const hit = ray.intersectObjects([room.root, aussen]).find(({ object }) => !object.material.transparent);
      if (hit?.object.material.name !== 'hofPanorama' || !(hit.uv1?.x > .26 && hit.uv1.y > .2 && hit.uv1.y < .5)) continue;
      if (hit.point.z < -9.93) sichtbar.add(Math.round((hit.point.x + .59) / 2.29) + ':' + Math.round((hit.point.y - .9) / 2.6));
    }
    assert.ok(sichtbar.size >= 3, [...sichtbar].join(', '));
  } finally { disposeTree(room.root); disposeTree(aussen); }
}));

test('Lichtschacht hat in jeder Detailstufe eine Rostfläche über der Öffnung', () => {
  for (const lod of [0, 1, 2]) {
    const schacht = assetScene('light_well', { lod });
    schacht.updateMatrixWorld(true);
    const ray = new Raycaster(new Vector3(0, 1, 0), new Vector3(0, -1, 0));
    const hit = ray.intersectObject(schacht)[0];
    assert.equal(hit?.object.material.name, 'steel');
    assert.ok(Math.abs(hit.point.y - .481) < .001);
    ray.ray.origin.x = .04;
    assert.ok(ray.intersectObject(schacht)[0].point.y < .1, 'Offene Fuge');
    disposeTree(schacht);
  }
});

test('Gewerbehof und Fjord bleiben in allen Detailstufen gebündelt und ohne Szenenlicht', () => mitCanvas(() => {
  for (const [lo, mid] of [[true, false], [false, true], [false, false]]) {
    Q.lo = lo; Q.mid = mid;
    try {
      for (const [kind, id, name] of [
        ['yard', 'werkstatt', 'gewerbe_panorama'], ['industrial', 'halle', 'gewerbe_panorama'], ['fjord', 'fjord', 'fjord_panorama'],
      ]) {
        const aussen = buildOutside(kind, FACILITY[id]);
        try {
          const kulisse = aussen.getObjectsByProperty('isMesh', true).filter(o => o.name.startsWith(name));
          assert.equal(kulisse.length, 1);
          assert.equal(kulisse[0].geometry.groups.length, 0);
          assert.equal(kulisse[0].castShadow, false);
          assert.equal(aussen.getObjectsByProperty('isLight', true).length, 0);
        } finally { disposeTree(aussen); }
      }
    } finally { Q.lo = Q.mid = false; }
  }
}));
