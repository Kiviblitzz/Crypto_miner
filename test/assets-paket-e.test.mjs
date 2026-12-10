import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Box3, Raycaster, Vector3 } from 'three';
import { assetScene, preloadAssets } from '../src/world/assets.js';
import { furniture } from '../src/world/furniture.js';

const modelle = {
  boiler: [[-.3, 0, -.3], [.3, 2.3, .302], [1499, 1396, 508]],
  ac_mobile: [[-.235, 0, -.235], [.235, .8, .235], [1499, 1732, 428]],
  ac_split: [[-.485, 0, -.235], [.485, .7, .235], [1144, 932, 292]],
  cooler_crac: [[-.985, 0, -.485], [.985, 2, .485], [1499, 1396, 392]],
  rack_19: [[-.3002, 0, -.734], [.3002, 2.1, .7338], [1499, 800, 476]],
  roller_door: [[-1.5, 0, 0], [1.5, 3.2, .2505], [1499, 696, 268]],
};

const dateien = {};
for (const name of [...Object.keys(modelle), 'box_cardboard', 'box_cardboard_open']) {
  const bytes = await readFile(new URL(`../src/assets/models/${name}.glb`, import.meta.url));
  dateien[name + '.glb'] = 'data:model/gltf-binary;base64,' + bytes.toString('base64');
}
const progress = globalThis.ProgressEvent;
globalThis.ProgressEvent ??= class extends Event {};
try { await preloadAssets(null, dateien); } finally { if (!progress) delete globalThis.ProgressEvent; }

test('Paket E hält Einbaumaße und Dreiecksbudgets ein', () => {
  for (const [name, [min, max, budget]] of Object.entries(modelle)) {
    for (const [lod, limit] of budget.entries()) {
      const asset = assetScene(name, { lod });
      assert.ok(asset, name + ' fehlt');
      let dreiecke = 0;
      asset.traverse(mesh => {
        if (mesh.isMesh) dreiecke += (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
      });
      assert.ok(dreiecke > 0 && dreiecke <= limit, `${name}: LOD${lod} hat ${dreiecke} statt höchstens ${limit} Dreiecke`);
      const bounds = new Box3().setFromObject(asset, true);
      const obergrenze = name === 'boiler' && lod === 2 ? [.3, 2.3, .3] : max;
      for (const [grenze, erwartet] of [['min', min], ['max', obergrenze]]) {
        bounds[grenze].toArray().forEach((wert, achse) => {
          assert.ok(Math.abs(wert - erwartet[achse]) < .001, `${name} LOD${lod}: ${grenze}[${achse}] = ${wert} m`);
        });
      }
    }
  }
});

test('Das Rack hat eine Rücktür in jeder Stufe und sichtbare Sicken aus der Nähe', () => {
  for (let lod = 0; lod < 3; lod++) {
    const rack = assetScene('rack_19', { lod });
    rack.updateMatrixWorld(true);
    const hinten = new Raycaster(new Vector3(0, 1, -.9), new Vector3(0, 0, 1));
    const hit = hinten.intersectObject(rack)[0];
    assert.ok(hit?.point.z < -.72, 'Rücktür fehlt in LOD' + lod);
    if (lod === 0) {
      const seite = new Raycaster(new Vector3(.5, 1, -.115), new Vector3(-1, 0, 0));
      const sicke = seite.intersectObject(rack)[0].point.x;
      seite.ray.origin.z = -.026;
      const blech = seite.intersectObject(rack)[0].point.x;
      assert.ok(Math.abs(sicke - blech - .004) < .001, 'Sicke hat keine 4 mm Tiefe');
    }
  }
});

test('Gestapelte und offene Blender-Kartons verwenden mattes Klebeband', () => {
  for (const [typ, anzahl, asset] of [['movingboxes', 3, 'box_cardboard'], ['openbox', 1, 'box_cardboard_open']]) {
    const kartons = furniture(typ);
    assert.equal(kartons.userData.asset, asset);
    assert.equal(kartons.children.length, anzahl);
    for (const karton of kartons.children) {
      const band = [];
      karton.traverse(teil => {
        if (teil.isMesh && teil.material.color?.getHex() === 0xc8a878) band.push(teil);
      });
      assert.ok(band.length, typ + ': Klebeband fehlt');
      assert.ok(band.every(teil => teil.material.roughness === .89));
    }
  }
});
