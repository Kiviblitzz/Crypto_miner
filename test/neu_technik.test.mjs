import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { Box3, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// Extrempunkte der dekodierten Altmodelle in glTF-Weltkoordinaten, in Metern.
const grenzen = {
  ac_mobile: [[-0.235107, 0.000018, -0.234908], [0.235107, 0.800066, 0.235063]],
  ac_split: [[-0.485107, 0.000051, -0.235107], [0.485107, 0.699758, 0.235107]],
  cooler_crac: [[-0.985352, 0.000223, -0.485352], [0.985352, 1.999734, 0.485352]],
  cooler_evap: [[-0.735039, -0.000156, -0.485352], [0.734688, 1.900234, 0.485352]],
  drycooler: [[-0.985184, -0.000273, -0.485098], [0.985031, 1.499727, 0.485117]],
  fan_industrial: [[-0.485022, -0.000053, -0.234985], [0.484766, 1.100289, 0.234985]],
  fan_stand: [[-0.234985, -0.000020, -0.234985], [0.234863, 1.429180, 0.234985]],
  winvent: [[-0.235107, 0.000027, -0.235107], [0.235107, 0.510037, 0.234985]],
  rack_19: [[-0.300781, -0.000176, -0.734117], [0.300781, 2.099922, 0.733783]],
  pdu_cabinet: [[-0.400391, -0.000096, -0.200453], [0.400391, 2.000148, 0.199938]],
  ups_cabinet: [[-0.299316, 0.000039, -0.447781], [0.299316, 2.000039, 0.453002]],
  breaker_box: [[-0.250000, -0.000098, -0.000104], [0.250000, 0.700098, 0.139963]],
  cable_tray: [[-0.999137, -0.700477, -0.150391], [0.999398, 0.000207, 0.150391]],
  duct_segment: [[-1.000000, -0.500000, -0.250000], [1.000000, 0.000000, 0.257080]],
  pipe_bundle: [[-1.000000, -0.000003, -0.224976], [1.000000, 0.264035, 0.224976]],
  pipe_valve: [[-1.008789, 0.000055, -0.250000], [1.008789, 0.687496, 0.250000]],
  floor_vent_tile: [[-0.300049, 0.000000, -0.300049], [0.300049, 0.035156, 0.300049]],
  aisle_curtain: [[-0.500391, -0.000010, -0.049988], [0.500098, 2.199453, 0.049988]],
  container_40: [[-6.241094, 0.000625, -1.488281], [6.234375, 3.292562, 1.488281]],
  turbine_housing: [[-1.099609, 0.000453, -0.799805], [1.099609, 1.500453, 0.799805]],
  radiator: [[-0.499889, -0.000019, -0.060059], [0.499379, 0.595928, 0.058594]],
  boiler: [[-0.300049, -0.000105, -0.300049], [0.300049, 2.300187, 0.302002]],
  shelf_heavy: [[-0.485020, -0.000184, -0.235195], [0.485195, 2.000305, 0.235020]],
};

const materialien = new Set(`
  blech_schwarz blech_weiss alu stahl kunststoff_schwarz kunststoff_grau kunststoff_weiss
  gummi glas pcb_gruen pcb_schwarz kupfer gold holz stoff karton led_gruen led_rot led_gelb
  led_blau bildschirm blatt lack_rot lack_blau lack_gelb lack_gruen lack_orange lack_grau
  edelstahl chrom messing gusseisen zink holz_hell holz_dunkel spanplatte kunststoff_rot
  kunststoff_blau kunststoff_gelb kunststoff_beige stoff_blau stoff_rot stoff_beige
  leder_schwarz papier keramik beton schaumstoff glas_dunkel folie pvc_lamelle figur_haut figur_haar
  figur_oberteil figur_hose figur_schuh figur_weste figur_helm figur_streifen
`.trim().split(/\s+/));

const reihe = (name, n) => Array.from({ length: n }, (_, i) => name + i);
const stufen = namen => namen.flatMap(name => ['', '_lod1', '_lod2'].map(endung => name + endung));
const pflicht = {
  ac_split: stufen(['slot_flap']),
  cooler_crac: stufen(['led_ok', 'led_err']),
  cooler_evap: stufen(['spin_blades']),
  drycooler: stufen(['spin_f0', 'spin_f1']),
  fan_industrial: stufen(['spin_blades']),
  fan_stand: stufen(['spin_blades']),
  winvent: stufen(['spin_blades']),
  rack_19: ['Türscharnier', ...reihe('slot_', 12), ...stufen(['led_pdu', ...reihe('led_sw', 4)])],
  pdu_cabinet: ['Sichtfenster'],
  ups_cabinet: ['screen', 'led_ok', 'led_warn'],
  breaker_box: ['door', 'main', 'Hauptschaltergriff', ...['breaker_', 'lever_', 'label_', 'led_'].flatMap(p => reihe(p, 12))],
  pipe_valve: stufen(['spin_wheel']),
  aisle_curtain: reihe('Streifen_', 8),
  container_40: ['hydro', ...stufen(['hydro_basis', 'led_warn', ...reihe('spin_e', 8), ...reihe('spin_r', 6)])],
  boiler: stufen(['led_on']),
  shelf_heavy: reihe('slot_', 8),
};

// Ein gedrehter Lüfter kann seine Hülle beibehalten, obwohl sein Drehpunkt verrutscht.
const rotorachsen = {
  cooler_evap: [['spin_blades', [0, 1.056, .397], [0, 0, 1]]],
  fan_industrial: [['spin_blades', [0, .588, .057], [0, 0, 1]]],
  fan_stand: [['spin_blades', [0, 1.208, .037], [0, 0, 1]]],
  winvent: [['spin_blades', [0, .273, .033], [0, 0, 1]]],
  drycooler: [-.466, .466].map((x, i) => ['spin_f' + i, [x, 1.445, 0], [0, 1, 0]]),
  container_40: [
    ...reihe('spin_e', 8).map((name, i) => [name, [(i - 3.5) * 1.45, 1.495, -1.448], [0, 0, -1],
      [(i - 3.5) * 1.45, 1.495, -1.424]]),
    ...[-3.71, -2.37, -1.03, 1.03, 2.37, 3.71].map((x, i) => ['spin_r' + i, [x, 3.27, 0], [0, 1, 0]]),
  ],
  pipe_valve: [['spin_wheel', [0, .66, 0], [0, 1, 0]]],
};

// Weltkoordinaten der bedienbaren Teile. Eine Drehangabe ist eine lokale X-Drehung.
const alleStufen = (knoten, ort, winkel = 0) => stufen([knoten]).map(n => [n, ort, winkel]);
const bedienteile = {
  ac_split: alleStufen('slot_flap', [0, .360, .196], .27),
  cooler_crac: [
    ...alleStufen('led_ok', [-.527, 1.443, .481], Math.PI / 2),
    ...alleStufen('led_err', [-.495, 1.443, .481], Math.PI / 2),
  ],
  rack_19: [
    ...alleStufen('led_pdu', [.168, 1.803, -.710], -Math.PI / 2),
    ...reihe('led_sw', 4).flatMap((n, i) => alleStufen(n, [-.169 + i * .019, 1.975, .402])),
  ],
  pdu_cabinet: [['Sichtfenster', [0, 1.229, .177]]],
  ups_cabinet: [['screen', [-.086, 1.665, .450]], ['led_ok', [.049, 1.691, .449], Math.PI / 2],
    ['led_warn', [.049, 1.652, .449], Math.PI / 2]],
  breaker_box: [['door', [-.232, .350, .124]], ['main', [-.148, .520, .055]],
    ['Hauptschaltergriff', [-.148, .534, .099]], ...reihe('breaker_', 12).flatMap((knoten, i) => {
      const x = (i - 5.5) * .034;
      return [[knoten, [x, .355, .055]], ['lever_' + i, [x, .357, .093]],
        ['label_' + i, [x, .296, .094]], ['led_' + i, [x, .334, .091], Math.PI / 2]];
    })],
  container_40: alleStufen('led_warn', [-5.85, 2.473, 1.419]),
  boiler: alleStufen('led_on', [.183, 1.368, .244], Math.PI / 2),
};

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const einbauorte = {
  rack_19: Array.from({ length: 12 }, (_, i) => [0, .166 + .145 * i, -.102]),
  shelf_heavy: [.130, .700, 1.270, 1.840].flatMap(y => [[-.232, y, 0], [.232, y, 0]]),
};

for (const [name, [min, max]] of Object.entries(grenzen)) {
  test(name + ' hält Hülle, Spielknoten und Materialvertrag ein', async () => {
    const bytes = await readFile(new URL('../src/assets/models/' + name + '.glb', import.meta.url));
    const { scene, parser } = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '');
    const gltf = parser.json;
    for (const mat of gltf.materials) assert.ok(materialien.has(mat.name), 'Material ' + mat.name);
    assert.ok(!gltf.images?.length && !gltf.textures?.length);
    for (const { primitives } of gltf.meshes) {
      for (const { attributes } of primitives) {
        const farbe = gltf.accessors[attributes.COLOR_0];
        assert.equal(farbe?.type, 'VEC3');
        assert.equal(farbe.componentType, 5121);
        assert.equal(farbe.normalized, true);
        assert.equal(farbe.count, gltf.accessors[attributes.POSITION].count);
        assert.notEqual(attributes.TEXCOORD_0, undefined);
      }
    }

    const geprueft = new Set();
    scene.traverse(obj => {
      if (!obj.isMesh || geprueft.has(obj.geometry)) return;
      geprueft.add(obj.geometry);
      const farbe = obj.geometry.getAttribute('color');
      for (let i = 0; i < farbe.count; i++) {
        const ao = farbe.getX(i);
        assert.ok(ao >= 89 / 255 && ao <= 1, obj.name + ' AO außerhalb des linearen Bereichs');
        assert.equal(ao, farbe.getY(i));
        assert.equal(ao, farbe.getZ(i));
      }
    });
    if (name === 'aisle_curtain') {
      for (const stufe of stufen([name])) {
        const bahnen = scene.getObjectByName(stufe).children.filter(o => o.material?.name === 'pvc_lamelle');
        assert.equal(bahnen.length, 8, stufe);
        for (const bahn of bahnen) {
          const normal = bahn.geometry.getAttribute('normal');
          const z = Array.from({ length: normal.count }, (_, i) => normal.getZ(i));
          assert.ok(Math.max(...z) > .9 && Math.min(...z) < -.9, bahn.name + ' braucht beide Sichtseiten');
          assert.ok(bahn.material.transparent && Math.abs(bahn.material.opacity - .55) < .001);
        }
      }
    }

    scene.updateMatrixWorld(true);
    for (const knoten of [...stufen([name]), ...(pflicht[name] ?? [])]) assert.ok(scene.getObjectByName(knoten), knoten);
    for (const [knoten, ort, winkel = 0] of bedienteile[name] ?? []) {
      const obj = scene.getObjectByName(knoten);
      const rotation = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), winkel);
      assert.ok(obj.getWorldPosition(new Vector3()).distanceTo(new Vector3(...ort)) < .002, knoten + ' Lage');
      assert.ok(obj.getWorldQuaternion(new Quaternion()).angleTo(rotation) < .0001, knoten + ' Drehung');
    }
    for (const [i, ort] of (einbauorte[name] ?? []).entries()) {
      const slot = scene.getObjectByName('slot_' + i);
      assert.equal(slot.children.length, 0, slot.name);
      assert.ok(slot.getWorldPosition(new Vector3()).distanceTo(new Vector3(...ort)) < .002, slot.name);
      assert.ok(slot.getWorldQuaternion(new Quaternion()).angleTo(new Quaternion()) < .0001, slot.name);
    }
    for (const [rotor, nah, achse, fern = nah] of rotorachsen[name] ?? []) {
      for (const variante of stufen([rotor])) {
        const obj = scene.getObjectByName(variante);
        const ort = variante === rotor ? nah : fern;
        assert.ok(obj.getWorldPosition(new Vector3()).distanceTo(new Vector3(...ort)) < .002, variante + ' Drehpunkt');
        const richtung = new Vector3(0, 1, 0).transformDirection(obj.matrixWorld);
        assert.ok(richtung.dot(new Vector3(...achse)) > .99999, variante + ' Achse');
      }
    }

    // Ferngruppen aus beiden Ästen entfernen, bevor Box3 die echten Vertexpositionen misst.
    const fern = [];
    scene.traverse(obj => { if (/_lod[12]$/.test(obj.name)) fern.push(obj); });
    for (const obj of fern) obj.removeFromParent();
    const box = new Box3().setFromObject(scene, true);
    for (const [ist, soll] of [[box.min.toArray(), min], [box.max.toArray(), max]]) {
      soll.forEach((v, i) => assert.ok(Math.abs(ist[i] - v) <= .002, `Achse ${i}: ${ist[i]} m, Soll ${v} m`));
    }
  });
}
