import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Color, Raycaster, Scene, SRGBColorSpace, Vector3 } from 'three';
import { FACILITY } from '../src/data/world.js';
import { preloadAssets, assetScene } from '../src/world/assets.js';
import { buildRoom } from '../src/world/rooms.js';
import { disposeTree } from '../src/world/models.js';
import { setSurfaceQuality } from '../src/world/materials.js';
import { DeviceLights } from '../src/world/gfx/device-light.js';
import { FloorReflection } from '../src/world/gfx/reflection.js';
import { surfacePixels } from '../src/world/gfx/pbr.js';

function raum(t, id) {
  const doc = globalThis.document, img = globalThis.ImageData;
  const gradient = () => ({ addColorStop() {} });
  const ctx = new Proxy({
    createLinearGradient: gradient, createRadialGradient: gradient,
    measureText: text => ({ width: text.length * 10 }),
    getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray(w*h*4) }),
  }, { get: (o, k) => o[k] ?? (() => {}) });
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  t.after(() => {
    setSurfaceQuality('low');
    if (doc) globalThis.document = doc; else delete globalThis.document;
    if (!img) delete globalThis.ImageData;
  });
  const room = buildRoom(FACILITY[id]);
  room.root.updateMatrixWorld(true);
  t.after(() => disposeTree(room.root));
  return room;
}

for (const id of ['halle', 'rz']) test(id + ' bleibt auch in den polierten Gebrauchsspuren matt', t => {
  const room = raum(t, id), mirror = new FloorReflection(), leds = new DeviceLights();
  t.after(() => { mirror.dispose(); leds.dispose(); });
  for (const q of ['low','medium','high','ultra']) {
    setSurfaceQuality(q);
    const data = room.floor.material.roughnessMap.image.data;
    for (let i=1; i<data.length; i+=4) assert.ok(data[i] > 127);
    assert.ok(!('HW_POLISHED' in room.floor.material.defines));
    mirror.prepare(room, id);
    assert.notEqual(mirror.roomKey, room.root.uuid);
  }
  const world = { scene: new Scene(), entries: new Map(), facId: id };
  leds.sync(world);
  assert.equal(leds.spillMat.visible, false);
  world.facId = 'werkstatt'; leds.sync(world);
  assert.equal(leds.spillMat.visible, true);
});

test('Wandschein folgt der aktiven Tageslichtstufe und der Stromversorgung', t => {
  const room = raum(t, 'kinder');
  const glow = room.root.getObjectsByProperty('isMesh', true).find(o => o.material.name === 'Lichterkettenschein');
  const fenster = room.root.getObjectsByProperty('isMesh', true).find(o => o.material.name === 'hofGlass');
  assert.ok(fenster.material.isMeshLambertMaterial);
  for (const q of ['high','ultra']) {
    setSurfaceQuality(q);
    for (const [strom, tag, erwartung] of [[1,1,.008], [1,0,.34], [0,0,0]]) {
      room.shafts.userData.lightUniforms.light.value.set(strom, tag);
      glow.onBeforeRender();
      assert.ok(Math.abs(glow.material.opacity - erwartung) < 1e-6);
    }
  }
});

test('Die graubeige Fuge ist dunkler als die hellsten Ziegel', () => {
  const { color } = surfacePixels('brick', 256);
  const leuchtdichte = (x,y) => {
    const i = (256*y+x)*4;
    const c = new Color().setRGB(color[i]/255, color[i+1]/255, color[i+2]/255, SRGBColorSpace);
    return .2126*c.r + .7152*c.g + .0722*c.b;
  };
  const steine = [];
  for (let y=16; y<256; y+=32) for (let x=16; x<256; x+=64) steine.push(leuchtdichte(x,y));
  assert.ok(leuchtdichte(40,0) < Math.max(...steine));
});

test('Kellerbeton hat metergroße Kacheln mit feinem Korn und gleichmäßigem Grund', t => {
  const { floor, ceil } = raum(t, 'keller');
  for (const q of ['low','medium','high','ultra']) {
    setSurfaceQuality(q);
    for (const { material } of [floor, ceil]) {
      assert.equal(material.map.userData.surface, 'fineConcrete');
      assert.deepEqual(material.map.repeat.toArray(), [7,5]);
    }
    assert.ok(!('HW_CEILING' in ceil.material.defines));
    assert.equal(floor.material.roughnessMap.name, 'floorBase-Patina');
  }
  const { color } = surfacePixels('fineConcrete', 256), mittel = [];
  let min = 255, max = 0;
  for (let y=0; y<256; y+=32) for (let x=0; x<256; x+=32) {
    let summe = 0;
    for (let j=0; j<32; j++) for (let i=0; i<32; i++) {
      const wert = color[((y+j)*256+x+i)*4];
      summe += wert; min = Math.min(min, wert); max = Math.max(max, wert);
    }
    mittel.push(summe/1024);
  }
  assert.ok(max-min > 15);
  assert.ok(Math.max(...mittel)-Math.min(...mittel) < 4);
});

test('Die Fjordscheibe im Fehlerpixel ist diffus und die Rohrdurchführungen tragen Wandflansche', t => {
  const room = raum(t, 'fjord');
  const eye = new Vector3(60,1.62,36), reflex = new Vector3(40,10.7,-8);
  const strahl = new Raycaster(eye, reflex.sub(eye).normalize());
  const hit = strahl.intersectObject(room.root)[0];
  assert.equal(hit.object.material.name, 'fjordGlass');
  assert.ok(hit.object.material.isMeshLambertMaterial && hit.object.material.transparent);
  for (const i of [0,1]) {
    const y = 5.2+i*.83, z = 40-.64-i*.60, x = 64-.57-i*.66;
    for (const [start, richtung] of [
      [[63.7,y+.29,z],[1,0,0]], [[x,y+.29,39.7],[0,0,1]],
    ]) {
      strahl.set(new Vector3(...start), new Vector3(...richtung));
      const treffer = strahl.intersectObject(room.root)[0];
      assert.equal(treffer.object.material.name, 'steel');
      assert.ok(treffer.distance < .3);
    }
  }
});

test('Alle Hof-LODs besitzen vier abgestufte Fenstermasken und eine hellere Laternenscheibe', async t => {
  const glb = await readFile(new URL('../src/assets/models/hof_fassade.glb', import.meta.url));
  const progress = globalThis.ProgressEvent;
  globalThis.ProgressEvent ??= class extends Event {};
  try { await preloadAssets(null, { 'hof_fassade.glb':'data:model/gltf-binary;base64,'+glb.toString('base64') }); }
  finally { if (!progress) delete globalThis.ProgressEvent; }
  for (const lod of [0,1,2]) {
    const hof = assetScene('hof_fassade', { lod });
    t.after(() => disposeTree(hof));
    const { position, uv1 } = hof.getObjectsByProperty('isMesh', true)[0].geometry.attributes;
    const fenster = new Map(), laterne = [];
    for (let i=0; i<position.count; i++) {
      const v = uv1.getY(i);
      if (v >= .5) continue;
      const licht = 2*(uv1.getX(i)-.25);
      if (licht < .01) continue;
      const x = position.getX(i), y = position.getY(i);
      if (Math.abs(x+1.6) < .12 && y > 2.59 && y < 2.93) { laterne.push(v); continue; }
      const key = Math.round((x+4.64)/2.29) + '/' + Math.floor((y-1.45)/2.56);
      if (!fenster.has(key)) fenster.set(key, []);
      fenster.get(key).push(licht);
    }
    assert.ok(laterne.length >= 4 && laterne.every(v => Math.abs(v - .1) < 1e-6));
    const spitzen = [...fenster.values()].map(werte => {
      assert.ok(Math.max(...werte) - Math.min(...werte) > .29);
      return Math.round(100*Math.max(...werte));
    });
    assert.deepEqual(spitzen.sort((a,b) => a-b), [52,62,72,90]);
  }
});
