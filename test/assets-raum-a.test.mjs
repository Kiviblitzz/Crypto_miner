import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Box3, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// Maße in Blender-Reihenfolge: Breite, Tiefe, Höhe. Bei Deckenteilen inklusive Aufhängung.
const modelle = {
  pallet_boxes: [[1.2, .8, 1.1], 'Boden', ['pallet', 'load']],
  pallet_jack: [[.55, 1.6, 1.2], 'Boden',
    ['spin_load_l0', 'spin_load_l1', 'spin_load_r0', 'spin_load_r1', 'spin_steer_l', 'spin_steer_r']],
  fire_extinguisher: [[.2, .18, .6], 'Wand'],
  lamp_highbay: [[.45, .45, 1.5], 'Decke', ['led_bulb']],
  cable_tray: [[2, .3, .7], 'Decke'],
  duct_segment: [[2, .5, .5], 'Decke'],
  locker: [[.6, .5, 1.8], 'Boden'],
  tool_trolley: [[.7, .45, .95], 'Boden', ['spin_front_l', 'spin_front_r', 'spin_rear_l', 'spin_rear_r']],
  ladder: [[.5, 1.1, 1.9], 'Boden'],
  traffic_cone: [[.3, .3, .5], 'Boden'],
  barrier_post: [[.35, .35, 1], 'Boden'],
  ups_cabinet: [[.6, .9, 2], 'Boden', ['screen', 'led_ok', 'led_warn']],
  gas_cylinders: [[1, .35, 1.7], 'Boden'],
  pipe_valve: [[2, .5, .7], 'Boden', ['spin_wheel']],
  turbine_housing: [[2.2, 1.6, 1.5], 'Boden'],
  roller_door: [[3, .25, 3.2], 'Wand', ['door']],
};

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const tolerant = (ist, soll, achse) =>
  assert.ok(Math.abs(ist - soll) <= soll * .05, achse + ' hat ' + ist + ' m, erwartet ' + soll + ' m');

function waehleStufe(wurzel, suffix) {
  const fernstufe = /_lod[12]$/;
  const varianten = new Set(wurzel.children.filter(obj => fernstufe.test(obj.name))
    .map(obj => obj.name.replace(fernstufe, '')));
  for (const kind of [...wurzel.children]) {
    const basis = kind.name.replace(fernstufe, '');
    if (varianten.has(basis) && kind.name !== basis + suffix) wurzel.remove(kind);
    else waehleStufe(kind, suffix);
  }
}

for (const [name, [masse, montage, knoten = []]] of Object.entries(modelle)) {
  test(name + ' hat gültige Maße, LODs und Knoten', async () => {
    const file = await readFile(new URL('../src/assets/models/' + name + '.glb', import.meta.url));
    assert.equal(file.toString('ascii', 0, 4), 'glTF');
    assert.ok(file.length <= 400000, 'Dateigröße');
    const { scene, parser } = await loader.parseAsync(
      file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), '',
    );
    assert.equal(parser.json.images?.length ?? 0, 0, 'Keine Bildtexturen');
    const [breite, tiefe, hoehe] = masse;
    let vorher = Infinity;
    for (const [lod, budget] of [20000, 4000, 600].entries()) {
      const suffix = lod ? '_lod' + lod : '';
      const stufe = scene.clone();
      waehleStufe(stufe, suffix);
      let dreiecke = 0;
      stufe.traverse(obj => {
        if (obj.isMesh) {
          assert.ok(obj.geometry.attributes.uv, obj.name + ' hat keine UVs');
          dreiecke += (obj.geometry.index?.count ?? obj.geometry.attributes.position.count) / 3;
        }
      });
      assert.ok(dreiecke > 0 && dreiecke <= budget && dreiecke < vorher, 'LOD' + lod + ' Dreiecke');
      vorher = dreiecke;
      const bounds = new Box3().setFromObject(stufe, true);
      const size = bounds.getSize(new Vector3());
      tolerant(size.x, breite, 'Breite');
      tolerant(size.y, hoehe, 'Höhe');
      tolerant(size.z, tiefe, 'Tiefe');
      assert.ok(Math.abs(bounds.min.x + size.x / 2) < breite * .05, 'Breitenmitte');
      const ankerY = montage === 'Decke' ? bounds.max.y : bounds.min.y;
      assert.ok(Math.abs(ankerY) < .005, 'Montagehöhe');
      const ankerZ = montage === 'Wand' ? bounds.min.z : bounds.min.z + size.z / 2;
      assert.ok(Math.abs(ankerZ) < tiefe * .05, 'Montagetiefe');
      for (const knotenname of knoten) {
        const node = stufe.getObjectByName(knotenname + suffix) ?? stufe.getObjectByName(knotenname);
        assert.ok(node, knotenname + ' fehlt in LOD' + lod);
        assert.ok(!new Box3().setFromObject(node, true).isEmpty(), knotenname + ' hat keine Geometrie');
        if (knotenname.startsWith('spin_')) {
          // Blender-Z liegt im glTF entlang der lokalen Y-Achse.
          const achse = new Vector3(0, 1, 0).applyQuaternion(node.quaternion);
          const erwartet = knotenname === 'spin_wheel' ? achse.y : Math.abs(achse.x);
          assert.ok(erwartet > .999, knotenname + ' hat eine falsche Drehachse');
        }
        if (knotenname === 'screen') {
          assert.equal(node.material.name, 'bildschirm');
          const { uv, normal } = node.geometry.attributes;
          const ecken = Array.from({ length: uv.count }, (_, i) => uv.getX(i) + ',' + uv.getY(i));
          assert.deepEqual(ecken.sort(), ['0,0', '0,1', '1,0', '1,1']);
          assert.ok(normal.getZ(0) > .999, 'Frontnormale des Displays');
        }
      }
      if (name === 'pallet_boxes') {
        const palette = new Box3().setFromObject(stufe.getObjectByName('pallet'), true);
        const ladung = new Box3().setFromObject(stufe.getObjectByName('load'), true);
        assert.ok(ladung.min.y >= palette.max.y - .002, 'Palette und Ladung sind separate Bauteile');
      }
    }
  });
}
