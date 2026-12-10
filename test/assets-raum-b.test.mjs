import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Matrix4, Quaternion, Vector3 } from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

await MeshoptDecoder.ready;

// Breite, Tiefe, Höhe in Metern. Bei der Heizung zählt das Abgasrohr mit.
const modelle = {
  washing_machine: [[.6, .6, .85], ['spin_drum']],
  boiler: [[.6, .6, 2.3], ['led_on']],
  bookshelf: [[.8, .3, 1.8]],
  rug: [[1.6, 1.1, .015]],
  trash_bin: [[.28, .28, .35]],
  pizza_boxes: [[.34, .34, .15]],
  drinks_crate: [[.4, .3, .3]],
  bicycle: [[1.75, .55, 1.05], ['spin_front', 'spin_rear']],
  drying_rack: [[1.8, .55, .95]],
  tool_cabinet: [[1, .45, 1.9]],
  solder_station: [[.45, .3, .3], ['led_on']],
  parts_drawers: [[.6, .16, .4], [], 'wand'],
  stool: [[.35, .35, .6], ['spin_seat']],
  coffee_machine: [[.25, .35, .35], ['led_on']],
  wall_clock: [[.3, null, .3], ['hand_h', 'hand_m'], 'wand'],
  ceiling_lamp: [[.35, .35, .25], ['led_bulb'], 'decke'],
};

function messen(gltf, binaer, id, parent, bounds, knoten) {
  const { name, matrix, translation, rotation, scale, mesh, children } = gltf.nodes[id];
  const lokal = matrix ? new Matrix4().fromArray(matrix) : new Matrix4().compose(
    new Vector3(...translation ?? [0, 0, 0]),
    new Quaternion(...rotation ?? [0, 0, 0, 1]),
    new Vector3(...scale ?? [1, 1, 1]),
  );
  const welt = new Matrix4().multiplyMatrices(parent, lokal);
  let dreiecke = 0;
  for (const primitive of gltf.meshes?.[mesh]?.primitives ?? []) {
    const position = gltf.accessors[primitive.attributes.POSITION];
    assert.ok(primitive.attributes.TEXCOORD_0 !== undefined, name + ' braucht UVs');
    assert.equal(primitive.mode ?? 4, 4);
    dreiecke += (gltf.accessors[primitive.indices]?.count ?? position.count) / 3;
    // Eine gedrehte AABB würde bei Rädern und schrägen Holmen zu groß.
    const view = gltf.bufferViews[position.bufferView];
    const komprimiert = view.extensions?.EXT_meshopt_compression;
    const stride = komprimiert?.byteStride ?? view.byteStride ?? 12;
    let bytes = binaer.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
    if (komprimiert) {
      const { byteOffset, byteLength, count, mode, filter } = komprimiert;
      bytes = Buffer.alloc(view.byteLength);
      MeshoptDecoder.decodeGltfBuffer(bytes, count, stride, binaer.subarray(byteOffset, byteOffset + byteLength),
        mode, filter);
    }
    assert.equal(position.componentType, 5126, 'Positionen in Metern');
    const punkt = new Vector3();
    for (let i = 0; i < position.count; i++) {
      const offset = (position.byteOffset ?? 0) + i * stride;
      punkt.set(bytes.readFloatLE(offset), bytes.readFloatLE(offset + 4), bytes.readFloatLE(offset + 8));
      bounds.expandByPoint(punkt.applyMatrix4(welt));
    }
  }
  for (const kind of children ?? []) dreiecke += messen(gltf, binaer, kind, welt, bounds, knoten);
  knoten.set(name, { welt, dreiecke });
  return dreiecke;
}

for (const [name, [[breite, tiefe, hoehe], pflicht = [], montage]] of Object.entries(modelle)) {
  test(name + ' hält Maße, LODs und benannte Spielknoten ein', () => {
    const datei = readFileSync(new URL('../src/assets/models/' + name + '.glb', import.meta.url));
    assert.ok(datei.length <= 400000, 'Dateibudget');
    assert.equal(datei.toString('ascii', 0, 4), 'glTF');
    assert.equal(datei.readUInt32LE(4), 2);
    assert.equal(datei.readUInt32LE(8), datei.length);
    const jsonEnde = 20 + datei.readUInt32LE(12);
    const gltf = JSON.parse(datei.toString('utf8', 20, jsonEnde));
    const binaer = datei.subarray(jsonEnde + 8);
    assert.ok(!gltf.images?.length && !gltf.textures?.length);
    const wurzeln = gltf.scenes[gltf.scene ?? 0].nodes;
    const zahlen = ['', '_lod1', '_lod2'].map((suffix, lod) => {
      const id = wurzeln.find(index => gltf.nodes[index].name === name + suffix);
      assert.notEqual(id, undefined, 'LOD ' + lod + ' fehlt');
      const bounds = new Box3();
      const knoten = new Map();
      const count = messen(gltf, binaer, id, new Matrix4(), bounds, knoten);
      assert.ok(count > 0 && count <= [8000, 4000, 600][lod], 'Dreiecksbudget LOD ' + lod);
      const [x, y, z] = bounds.getSize(new Vector3()).toArray();
      for (const [achse, ist, soll] of [['Breite', x, breite], ['Höhe', y, hoehe], ['Tiefe', z, tiefe]]) {
        if (soll !== null) assert.ok(Math.abs(ist - soll) <= soll * .05, achse + ' LOD ' + lod + ': ' + ist);
      }
      const auflage = montage === 'decke' ? bounds.max.y : bounds.min.y;
      assert.ok(Math.abs(auflage) < .001, 'Auflage LOD ' + lod + ': ' + auflage);
      if (montage === 'wand') assert.ok(Math.abs(bounds.min.z) < .001, 'Rückseite am Ursprung');
      for (const schluessel of pflicht) {
        const teil = knoten.get(schluessel + suffix);
        assert.ok(teil?.dreiecke > 0, 'Sichtbarer Knoten fehlt: ' + schluessel + suffix);
        // Der Asset-Loader stellt spin_* von der glTF-Y-Achse auf seine Z-Achse um.
        const achse = new Vector3(0, 1, 0).transformDirection(teil.welt);
        if (schluessel === 'spin_drum') assert.ok(achse.z > .999);
        if (schluessel === 'spin_seat') assert.ok(achse.y > .999);
        if (schluessel.startsWith('hand_')) {
          const nabe = new Vector3().setFromMatrixPosition(teil.welt);
          assert.ok(Math.abs(nabe.x) < .001 && Math.abs(nabe.y - .15) < .001);
          assert.ok(new Vector3(0, 0, 1).transformDirection(teil.welt).z > .999);
        }
        if (name === 'bicycle') assert.ok(achse.z > .98 && Math.abs(achse.y - Math.sin(Math.PI * 8 / 180)) < .001);
      }
      return count;
    });
    assert.ok(zahlen[0] > zahlen[1] && zahlen[1] > zahlen[2], 'LOD-Stufen sparen Geometrie');
  });
}
