import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { Box3, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { checkPrimitives } from '../scripts/assets/manifest.mjs';

// Vor dem Neubau an dekodierten LOD0-Vertices einschließlich gemeinsamer Leuchten gemessen.
// Reihenfolge in Spielkoordinaten: min X/Y/Z, max X/Y/Z, jeweils in Metern.
const aussenmasse = {
  bed: [-1.000082, -0.000028, -0.47502, 1.000406, 0.500094, 0.475054],
  desk: [-0.700195, -0.000074, -0.350098, 0.700195, 0.740893, 0.350098],
  desk_lamp: [-0.136963, -0.000207, -0.136963, 0.137207, 0.435096, 0.239258],
  chair_office: [-0.300049, -0.000046, -0.300049, 0.300049, 1.098953, 0.300049],
  sofa: [-0.750094, 0.00001, -0.425207, 0.749906, 0.800395, 0.424891],
  wardrobe: [-0.500207, -0.000098, -0.275, 0.499793, 1.899805, 0.275293],
  bookshelf: [-0.40023, 0.000098, -0.149902, 0.400063, 1.799902, 0.149902],
  wall_shelf_books: [-0.5, 0.000035, -0.142926, 0.5, 0.326939, 0.142963],
  ceiling_lamp: [-0.175049, -0.25, -0.175049, 0.174805, 0.000043, 0.175049],
  floor_lamp: [-0.150391, 0, -0.150391, 0.150391, 1.599609, 0.150391],
  rug: [-0.799805, 0, -0.549805, 0.799805, 0.015137, 0.549805],
  plant: [-0.175293, 0, -0.175293, 0.175049, 0.901367, 0.175049],
  poster_set: [-0.84, 0, -0.01416, 0.84, 0.700195, 0.01416],
  wall_clock: [-0.150024, -0.000024, 0, 0.149902, 0.300024, 0.038086],
  neon_sign: [-0.478027, -0.00002, -0.149048, 0.478027, 1.338359, 0.149048],
  stool: [-0.174976, -0.000088, -0.175049, 0.175083, 0.599992, 0.175049],
  aquarium: [-0.500055, -0.00002, -0.200148, 0.499945, 1.100078, 0.200242],
  arcade: [-0.249512, 0, -0.237039, 0.249512, 1.700195, 0.236846],
  kitchenette: [-0.600098, 0.000125, -0.299766, 0.600098, 2.000125, 0.299844],
  fridge_drinks: [-0.250002, 0.000007, -0.250029, 0.250059, 0.849891, 0.250215],
  coffee_machine: [-0.125, 0.000022, -0.175049, 0.133789, 0.349998, 0.175049],
  pizza_boxes: [-0.168091, 0.000037, -0.169067, 0.171997, 0.148109, 0.171143],
  drinks_crate: [-0.199951, 0.000037, -0.150146, 0.199951, 0.300086, 0.150146],
  trash_bin: [-0.139893, -0.000207, -0.139893, 0.140137, 0.349891, 0.139893],
  washing_machine: [-0.300049, 0.000041, -0.299926, 0.300049, 0.849895, 0.298951],
  drying_rack: [-0.899764, -0.000228, -0.275016, 0.899956, 0.949723, 0.274789],
  shelf_cellar: [-0.499949, 0.000098, -0.204348, 0.500051, 1.799902, 0.202513],
  bicycle: [-0.892593, 0.000036, -0.363381, 0.895798, 1.043377, 0.181386],
  box_cardboard: [-0.200052, -0.00002, -0.150024, 0.199973, 0.299053, 0.152954],
  box_cardboard_open: [-0.214822, 0.000051, -0.168457, 0.219748, 0.441945, 0.201904],
  dust_bunny: [-0.245539, 0, -0.12573, 0.202215, 0.026489, 0.158449],
};

const stufen = name => [name, name + '_lod1', name + '_lod2'];

// Weltposition, Quaternion und Skalierung. Gleiche Bezugssysteme sind zusammengefasst.
const bezugspunkte = {
  bed: [
    [stufen('Gehäuse'), [-0.941, 0.129, 0.42]],
    [stufen('bed'), [0, 0, 0]],
  ],
  desk: [
    [stufen('Gehäuse'), [0, 0.726, 0]],
    [stufen('desk'), [0, 0, 0]],
  ],
  desk_lamp: [
    [stufen('Gehäuse'), [0, 0.012, 0]],
    [stufen('desk_lamp'), [0, 0, 0]],
    [['led_bulb'], [0, 0.365, 0.167]],
  ],
  chair_office: [
    [stufen('Gehäuse'), [0, 0.097, 0]],
    [stufen('chair_office'), [0, 0, 0]],
  ],
  sofa: [
    [stufen('Gehäuse'), [-0.629, 0.046, 0.337]],
    [stufen('sofa'), [0, 0, 0]],
  ],
  wardrobe: [
    [stufen('Gehäuse'), [-0.488, 0.975, -0.025]],
    [stufen('wardrobe'), [0, 0, 0]],
  ],
  bookshelf: [
    [stufen('Gehäuse'), [-0.389, 0.9, 0]],
    [stufen('bookshelf'), [0, 0, 0]],
  ],
  wall_shelf_books: [
    [stufen('Gehäuse'), [0, 0.064, 0.006]],
    [stufen('wall_shelf_books'), [0, 0, 0]],
  ],
  ceiling_lamp: [
    [stufen('Gehäuse'), [0, -0.019, 0]],
    [['Glasschirm', ...stufen('ceiling_lamp'), 'Glasschirm.001', 'Glasschirm.002'], [0, 0, 0]],
    [stufen('led_bulb'), [0, -0.227, 0]],
  ],
  floor_lamp: [
    [[...stufen('Gehäuse'), ...stufen('floor_lamp')], [0, 0, 0]],
    [stufen('led_bulb'), [0, 1.368, 0]],
  ],
  rug: [
    [[...stufen('Gehäuse'), ...stufen('rug')], [0, 0, 0]],
  ],
  plant: [
    [[...stufen('Gehäuse'), ...stufen('plant')], [0, 0, 0]],
  ],
  poster_set: [
    [stufen('poster_a'), [-0.59, 0, 0]],
    [[...stufen('poster_b'), ...stufen('poster_set')], [0, 0, 0]],
    [stufen('poster_c'), [0.59, 0, 0]],
  ],
  wall_clock: [
    [stufen('Gehäuse'), [0, 0.15, 0], [0.707107, 0, 0, 0.707107]],
    [['Zeigerblatt', ...stufen('hand_h'), 'Zeigerblatt.002', 'Zeigerblatt.004'], [0, 0.15, 0.026]],
    [['Zeigerblatt.001', ...stufen('hand_m'), 'Zeigerblatt.003', 'Zeigerblatt.005'], [0, 0.15, 0.03]],
    [['Uhrglas', 'Uhrglas.001', 'Uhrglas.002'], [0, 0.15, 0.035], [0.707107, 0, 0, 0.707107]],
    [stufen('wall_clock'), [0, 0, 0]],
  ],
  neon_sign: [
    [stufen('Gehäuse'), [0, 0.02, 0]],
    [[...stufen('led_blau'), ...stufen('led_gelb'), ...stufen('neon_sign')], [0, 0, 0]],
  ],
  stool: [
    [stufen('Gehäuse'), [0.0925, 0.1935, 0], [0, 0, 0.159328, 0.987226]],
    [['Runder Polstersitz', ...stufen('spin_seat'), 'Runder Polstersitz.001', 'Runder Polstersitz.002'], [0, 0.571, 0]],
    [['Sitzteller', 'Sitzteller.001', 'Sitzteller.002'], [0, 0.55, 0]],
    [['Umlaufender Keder', 'Umlaufender Keder.001'], [0, 0.57, 0]],
    [stufen('stool'), [0, 0, 0]],
  ],
  aquarium: [
    [stufen('Gehäuse'), [-0.419, 0.02, 0.127]],
    [stufen('led_light'), [0, 1.042, -0.021]],
    [['Längsscheibe', 'Längsscheibe.002', 'Längsscheibe.004'], [0, 0.857, 0.193]],
    [['Längsscheibe.001', 'Längsscheibe.003', 'Längsscheibe.005'], [0, 0.857, -0.193]],
    [['Seitenscheibe', 'Seitenscheibe.002', 'Seitenscheibe.004'], [-0.488, 0.857, 0]],
    [['Seitenscheibe.001', 'Seitenscheibe.003', 'Seitenscheibe.005'], [0.488, 0.857, 0]],
    [['Wasserspiegel', 'Wasserspiegel.001', 'Wasserspiegel.002'], [0, 1.019, 0]],
    [stufen('aquarium'), [0, 0, 0]],
  ],
  arcade: [
    [[...stufen('Gehäuse'), ...stufen('arcade')], [0, 0, 0], [0, 0, 0, 1], [1, 1, 0.79]],
    [stufen('led_marquee'), [0, 1.569, 0.16827], [0, 0, 0, 1], [1, 1, 0.79]],
    [['screen', 'Bildfläche_1', 'Bildfläche_2'], [0, 1.269, 0.12798], [-0.057974, 0, 0, 0.998229], [1, 0.997607, 0.793019]],
  ],
  kitchenette: [
    [stufen('Gehäuse'), [0, 0.047, -0.04]],
    [stufen('kitchenette'), [0, 0, 0]],
  ],
  fridge_drinks: [
    [stufen('Gehäuse'), [-0.185, 0.012, 0.155]],
    [stufen('led_light'), [0, 0.785, 0.167]],
    [['Türglas', 'Türglas.001', 'Türglas.002'], [0, 0.455, 0.217]],
    [stufen('fridge_drinks'), [0, 0, 0]],
  ],
  coffee_machine: [
    [stufen('Gehäuse'), [0, 0.027, 0]],
    [['Glaskanne', 'Glaskanne.001', 'Glaskanne.002'], [0, 0, 0.061]],
    [stufen('led_on'), [-0.082, 0.029, 0.174]],
    [['Wasserstand', 'Wasserstand.001'], [-0.103, 0.199, -0.112]],
    [stufen('coffee_machine'), [0, 0, 0]],
  ],
  pizza_boxes: [
    [['Dampfprägung'], [-0.071, 0.093818, -0.077638], [-0.11723, 0, 0, 0.993105]],
    [['Dampfprägung.001'], [0, 0.093818, -0.077638], [-0.11723, 0, 0, 0.993105]],
    [['Dampfprägung.002'], [0.071, 0.093818, -0.077638], [-0.11723, 0, 0, 0.993105]],
    [['Geprägter Rahmen', 'Geprägter Rahmen.004'], [-0.142, 0.110854, -0.005625], [-0.11723, 0, 0, 0.993105]],
    [['Geprägter Rahmen.001', 'Geprägter Rahmen.005'], [0.142, 0.110854, -0.005625], [-0.11723, 0, 0, 0.993105]],
    [['Geprägter Rahmen.002', 'Geprägter Rahmen.006'], [0, 0.079421, -0.136915], [-0.11723, 0, 0, 0.993105]],
    [['Geprägter Rahmen.003', 'Geprägter Rahmen.007'], [0, 0.142288, 0.125664], [-0.11723, 0, 0, 0.993105]],
    [['Geöffneter Deckel', 'Geöffneter Deckel.001', 'Geöffneter Deckel.002'], [0, 0.108131, -0.004973], [-0.11723, 0, 0, 0.993105]],
    [['Randlasche', 'Randlasche.002', 'Randlasche.004'], [-0.162, 0.100118, -0.004083], [-0.11723, 0, 0, 0.993105]],
    [['Randlasche.001', 'Randlasche.003', 'Randlasche.005'], [0.162, 0.100118, -0.004083], [-0.11723, 0, 0, 0.993105]],
    [['Unterseite der Lasche'], [0, 0.134415, 0.156341], [-0.11723, 0, 0, 0.993105]],
    [['Vorderlasche', 'Vorderlasche.001', 'Vorderlasche.002'], [0, 0.139044, 0.154204], [-0.11723, 0, 0, 0.993105]],
    [['Deckelfalz oben', 'Deckelfalz oben.001', 'Deckelfalz oben.002'], [0, 0.068, -0.164], [-0.11723, 0, 0, 0.993105]],
    [stufen('Gehäuse'), [0, 0.012, 0]],
    [stufen('pizza_boxes'), [0, 0, 0]],
  ],
  drinks_crate: [
    [['Flaschenglas', 'Flaschenglas.001'], [-0.142, 0.023, 0.096]],
    [stufen('Gehäuse'), [0, 0.012, 0]],
    [stufen('drinks_crate'), [0, 0, 0]],
  ],
  trash_bin: [
    [stufen('Gehäuse'), [0, 0.012, 0]],
    [stufen('trash_bin'), [0, 0, 0]],
  ],
  washing_machine: [
    [['Bullauge', 'Bullauge.001', 'Bullauge.002'], [0, 0.442, 0.287], [0.707107, 0, 0, 0.707107]],
    [stufen('Gehäuse'), [0, 0.408, -0.026]],
    [['Trommel', 'Trommel.001', 'Trommel.002'], [0, 0.442, 0.263], [0.707107, 0, 0, 0.707107]],
    [stufen('spin_drum'), [0, 0.442, 0.255], [0.707107, 0, 0, 0.707107]],
    [stufen('washing_machine'), [0, 0, 0]],
  ],
  drying_rack: [
    [stufen('Gehäuse'), [-0.6655, 0.8815, 0.266], [0, 0, -0.791856, 0.610707]],
    [stufen('drying_rack'), [0, 0, 0]],
  ],
  shelf_cellar: [
    [stufen('Gehäuse'), [-0.477, 0.9, 0.177]],
    [stufen('shelf_cellar'), [0, 0, 0]],
  ],
  bicycle: [
    [['Fahrradrahmen', 'Fahrradrahmen.001', 'Fahrradrahmen.002'], [-0.21, 0.53612, -0.029783], [-0.068939, 0.010648, 0.152271, 0.985874]],
    [['Laufrad', ...stufen('spin_front'), 'Laufrad.002', 'Laufrad.004'], [0.55, 0.324203, 0], [0.656059, 0, 0, 0.75471]],
    [['Laufrad.001', ...stufen('spin_rear'), 'Laufrad.003', 'Laufrad.005'], [-0.55, 0.324203, 0], [0.656059, 0, 0, 0.75471]],
    [['Geneigtes Fahrrad', 'Geneigtes Fahrrad.001', 'Geneigtes Fahrrad.002'], [0, 0.002366, 0.045231], [-0.069756, 0, 0, 0.997564]],
    [stufen('bicycle'), [0, 0, 0]],
  ],
  box_cardboard: [
    [stufen('Gehäuse'), [-0.197, 0.145, 0]],
    [stufen('box_cardboard'), [0, 0, 0]],
  ],
  box_cardboard_open: [
    [stufen('Gehäuse'), [-0.197, 0.148, 0]],
    [stufen('box_cardboard_open'), [0, 0, 0]],
  ],
  dust_bunny: [
    [stufen('Gehäuse'), [-0.143, 0, 0.073]],
    [stufen('dust_bunny'), [0, 0, 0]],
  ],
};

const materialien = new Set(`
  blech_schwarz blech_weiss alu stahl kunststoff_schwarz kunststoff_grau kunststoff_weiss
  gummi glas pcb_gruen pcb_schwarz kupfer gold holz stoff karton led_gruen led_rot led_gelb
  led_blau bildschirm blatt lack_rot lack_blau lack_gelb lack_gruen lack_orange lack_grau
  edelstahl chrom messing gusseisen zink holz_hell holz_dunkel spanplatte kunststoff_rot
  kunststoff_blau kunststoff_gelb kunststoff_beige stoff_blau stoff_rot stoff_beige
  leder_schwarz papier keramik beton schaumstoff glas_dunkel folie figur_haut figur_haar
  figur_oberteil figur_hose figur_schuh figur_weste figur_helm figur_streifen pvc_lamelle
`.trim().split(/\s+/));
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

function nahe(ist, soll, toleranz, hinweis) {
  ist.forEach((wert, achse) => assert.ok(Math.abs(wert - soll[achse]) <= toleranz,
    `${hinweis}[${achse}] ist ${wert}, erwartet ${soll[achse]} ± ${toleranz}`));
}

for (const [name, soll] of Object.entries(aussenmasse)) {
  test(name + ' wahrt Materialvertrag, Außenflächen und Bezugssysteme aller Spielknoten', async () => {
    const datei = await readFile(new URL(`../src/assets/models/${name}.glb`, import.meta.url));
    assert.equal(datei.toString('ascii', 0, 4), 'glTF');
    const { scene, parser } = await loader.parseAsync(
      datei.buffer.slice(datei.byteOffset, datei.byteOffset + datei.byteLength), '');
    const gltf = parser.json;
    checkPrimitives(gltf, name, materialien);
    assert.equal(gltf.images?.length ?? 0, 0);
    assert.equal(gltf.textures?.length ?? 0, 0);
    for (const mesh of gltf.meshes) {
      for (const { attributes } of mesh.primitives) assert.ok('TEXCOORD_0' in attributes, mesh.name);
    }
    scene.traverse(teil => {
      if (!teil.isMesh) return;
      const ao = teil.geometry.getAttribute('color');
      let minimum = 1, maximum = 0;
      for (let i = 0; i < ao.count; i++) {
        const grau = ao.getX(i);
        assert.ok(grau === ao.getY(i) && grau === ao.getZ(i), teil.name + ' AO-Farbkanäle');
        minimum = Math.min(minimum, grau);
        maximum = Math.max(maximum, grau);
      }
      assert.ok(minimum >= .345 && maximum <= 1, teil.name + ' AO-Wertebereich');
      if (name === 'poster_set') {
        const druck = teil.geometry.getAttribute('color_1');
        assert.equal(druck?.count, ao.count, teil.name + ' Druckfarbe fehlt');
      }
    });

    scene.updateMatrixWorld(true);
    const box = new Box3();
    for (const teil of scene.children) {
      if (!/_lod[12]$/.test(teil.name)) box.expandByObject(teil, true);
    }
    const toleranz = ['dust_bunny', 'poster_set'].includes(name) ? .02 : .002;
    nahe([...box.min.toArray(), ...box.max.toArray()], soll, toleranz, name + ' Außenfläche');

    const ids = new Map(gltf.nodes.map((knoten, i) => [knoten.name, i]));
    for (const [namen, ort, drehung = [0, 0, 0, 1], faktor = [1, 1, 1]] of bezugspunkte[name]) {
      for (const schluessel of namen) {
        assert.ok(ids.has(schluessel), 'Knoten fehlt: ' + schluessel);
        const knoten = await parser.getDependency('node', ids.get(schluessel));
        const lage = new Vector3(), rotation = new Quaternion(), skala = new Vector3();
        knoten.matrixWorld.decompose(lage, rotation, skala);
        nahe(lage.toArray(), ort, .0001, schluessel + ' Lage');
        const q = rotation.toArray();
        const vorzeichen = rotation.dot(new Quaternion(...drehung)) < 0 ? -1 : 1;
        nahe(q.map(wert => wert * vorzeichen), drehung, .0001, schluessel + ' Achse');
        nahe(skala.toArray(), faktor, .0001, schluessel + ' Skalierung');
      }
    }
  });
}
