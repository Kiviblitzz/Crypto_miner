import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as T from 'three';
import { FACILITY } from '../src/data/world.js';
import { assignLamps, createLamps, shadowQuality } from '../src/world/gfx/shadows.js';
import { lightShafts } from '../src/world/gfx/lightshafts.js';
import { buildRoom } from '../src/world/rooms.js';
import { preloadAssets } from '../src/world/assets.js';
import { disposeTree, objectModel, updateRackLights } from '../src/world/models.js';
import { rackLichtstand } from '../scripts/playtest/scenarios-modelle.mjs';

test('Alle sechs Standorte behalten je Stufe dieselben Raumlichter, auch nach dem Umzug', () => {
  for (const quality of ['low', 'medium', 'high', 'ultra']) {
    const scene = new T.Scene(), mesh = new T.Mesh(new T.PlaneGeometry(.49, .285));
    const w = { scene, quality, camera: new T.PerspectiveCamera(), suns: [new T.DirectionalLight()],
      roomLights: createLamps(scene, 7), facilityLights: [] };
    let pool, umgezogen = false;
    for (const facId of ['kinder','keller','werkstatt','halle','rz','fjord','werkstatt','kinder']) {
      w.facId = facId; w.def = FACILITY[facId];
      const mitPC = facId === 'kinder' || (facId === 'werkstatt' && umgezogen);
      w.room = { screens: mitPC ? [{ kind: 'pc', mesh }] : [] };
      if (facId === 'werkstatt') umgezogen = true;
      shadowQuality(w); assignLamps(w);
      const lights = scene.children.filter(l => l.isLight);
      pool ??= lights.map(l => l.id);
      assert.deepEqual(lights.map(l => l.id), pool, quality + ' · ' + facId);
      assert.ok(lights.every((l,i) => l.visible && (w.lightSpecs[i] || l.intensity === 0)));
    }
  }
});

test('Hallenoberlichter und Wohnungsfenster teilen die Ultra-Programme für Strahl und Staub', () => {
  const halle = lightShafts(FACILITY.halle, [], true), wohnung = lightShafts(FACILITY.kinder, [], true);
  for (const [i, node] of wohnung.children.entries()) {
    assert.equal(halle.children[i].material.vertexShader, node.material.vertexShader);
    assert.equal(halle.children[i].material.fragmentShader, node.material.fragmentShader);
  }
  disposeTree(halle); disposeTree(wohnung);
});

test('Rackmessung zählt nur den gezeichneten LOD und erkennt Restlicht auch in verdeckten Einschüben', async t => {
  const manifest = {};
  for (const name of ['rack_19','asic_s9']) {
    const data = await readFile(new URL('../src/assets/models/' + name + '.glb', import.meta.url));
    manifest[name+'.glb'] = 'data:model/gltf-binary;base64,' + data.toString('base64');
  }
  const progress = globalThis.ProgressEvent;
  globalThis.ProgressEvent ??= class extends Event {};
  try { await preloadAssets(null, manifest); } finally { if (!progress) delete globalThis.ProgressEvent; }
  const rack = { type:'rack', items:Array.from({ length:12 }, () => ({ id:'s19' })) };
  const group = objectModel(rack), camera = new T.PerspectiveCamera();
  t.after(() => disposeTree(group));
  const summary = { rz:{ watt:39000 } }, world = { entries:new Map([[1,{ group }]]) };
  const messen = z => {
    camera.position.z = z; camera.updateMatrixWorld(); group.update(camera); group.rackLamps.onBeforeRender();
    return rackLichtstand([1], { game:{ summary }, world });
  };
  assert.deepEqual(messen(3), { racks:1, green:12, blue:1, strips:0, lit:1, watt:39000 });
  assert.deepEqual(messen(20), { racks:1, green:0, blue:0, strips:1, lit:1, watt:39000 });
  rack.mode = 'off'; summary.rz.watt = 0; updateRackLights(group, rack, { status:'off', watt:0 });
  assert.deepEqual(messen(20), { racks:1, green:0, blue:0, strips:0, lit:0, watt:0 });
  group.rackLamps.geometry.attributes.emis.setY(1, .01);
  assert.equal(messen(20).lit, 1);
});

test('Alle sechs RZ-Trassen haben tragende Profile bis an Decke oder Massivwand im selben Mesh', t => {
  const gradient = () => ({ addColorStop() {} });
  const ctx = new Proxy({ createLinearGradient: gradient, createRadialGradient: gradient,
    measureText: text => ({ width: text.length * 10 }),
    getImageData: (_x,_y,w,h) => ({ data: new Uint8ClampedArray(w*h*4) }),
  }, { get: (o,k) => o[k] ?? (() => {}) });
  const doc = globalThis.document, img = globalThis.ImageData;
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  globalThis.ImageData ??= class { constructor(data,width,height) { Object.assign(this,{data,width,height}); } };
  t.after(() => {
    if (doc) globalThis.document = doc; else delete globalThis.document;
    if (!img) delete globalThis.ImageData;
  });
  const def = FACILITY.rz, room = buildRoom(def);
  t.after(() => disposeTree(room.root));
  const meshes = room.root.children.filter(o => o.material?.name === 'rzGlasfasertrasse');
  assert.equal(meshes.length, 1);
  const mesh = meshes[0], rows = mesh.userData.trassenhalter;
  assert.equal(rows?.length, 6);
  const hit = (x,y,z,dx,dy,dz) => new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz))
    .intersectObject(mesh, false)[0]?.point;
  let konsolen = 0;
  for (const [i, row] of rows.entries()) {
    const { z, x0, x1, y } = room.trays[i];
    assert.ok(row[0].x - x0 <= .3 && x1 - row.at(-1).x <= .3);
    for (const [j, { x, art }] of row.entries()) {
      if (j) assert.ok(x > row[j-1].x && x - row[j-1].x <= 6);
      if (art === 'Konsole') {
        konsolen++;
        assert.ok(z < 6 || z > 18, 'Massivwand außerhalb der Klimanische');
        assert.ok(hit(def.w+.2,y-.025,z,-1,0,0)?.x >= def.w-.15);
      } else {
        assert.ok(Math.abs(hit(x,def.h+1,z+.14,0,-1,0)?.y - def.h) < .001);
        assert.ok(Math.abs(hit(x+.5,(y+def.h)/2,z+.14,-1,0,0)?.x - (x+.03)) < .001);
      }
      assert.ok(hit(x,y-.2,z,0,1,0)?.y < y, 'Querjoch trägt beide Holme');
    }
  }
  assert.ok(konsolen > 0);
});
