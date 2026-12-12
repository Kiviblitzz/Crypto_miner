import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { Box3, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { checkPrimitives } from '../scripts/assets/manifest.mjs';

// Alte GLBs, aus den dekodierten Eckpunkten in Spielkoordinaten gemessen.
// Untere und obere Ecke prüfen auch Wandabstand, Aufhängehöhe und Ursprung.
const grenzen = {
  workbench: [-1, .00023, -.3501, 1, 1.80004, .3501],
  tool_cabinet: [-.5, .00008, -.22511, .5, 1.90047, .23795],
  tool_trolley: [-.34006, 0, -.22494, .36502, .95005, .23002],
  parts_drawers: [-.30005, .00005, -.00008, .30005, .39995, .15995],
  solder_station: [-.22503, -.00003, -.14904, .22492, .30008, .15394],
  locker: [-.30005, 0, -.24028, .30005, 1.79956, .28343],
  ladder: [-.25012, -.0004, -.55051, .25006, 1.90037, .55025],
  whiteboard: [-.8999, -.00023, -.08968, .8999, .99977, .08952],
  ceiling_fan: [-.6001, .00001, -.6001, .6001, .35401, .6001],
  vending_machine: [-.4502, .0002, -.3999, .45068, 1.84981, .40088],
  pallet_rack: [-1.35078, 0, -.54992, 1.35039, 4.5, .54969],
  pallet_boxes: [-.6001, -.00023, -.40012, .6001, 1.10547, .40018],
  pallet_jack: [-.27508, -.00002, -.76581, .27521, 1.19963, .80011],
  forklift: [-.5498, -.00023, -1.20012, .5498, 2.10035, 1.20027],
  barrel_set: [-.8201, -.00014, -.67461, .81955, 1.01988, .675],
  gas_cylinders: [-.49979, .00008, -.17504, .50021, 1.6993, .16651],
  roller_door: [-1.49952, -.00023, -.00048, 1.50048, 3.20094, .2505],
  lamp_highbay: [-.22461, -1.50035, -.22461, .22461, .00014, .22461],
  load_guard: [-.25, .00001, -.25, .25, 1.09998, .25],
  barrier_post: [-.17505, .00002, -.17505, .17505, .99977, .17505],
  traffic_cone: [-.15002, .00001, -.15002, .15002, .49989, .15002],
  fire_extinguisher: [-.1001, .00006, -.00003, .1001, .60003, .17856],
  exit_sign: [-.18506, 0, -.02795, .18506, .25, .02802],
  safety_board: [-.6001, -.0002, -.09016, .6001, .9002, .09002],
  cctv_camera: [-.09003, .00003, -.16497, .09003, .25705, .1626],
};

// Lokale Position und gegebenenfalls Rotation des statischen Hauptmeshs.
const koerper = {
  workbench: [[0, .864, 0]],
  tool_cabinet: [[0, .045, -.084]],
  tool_trolley: [[-.03, .473, -.014]],
  parts_drawers: [[0, .2, .007]],
  solder_station: [[-.122, .064, -.036]],
  locker: [[0, .073, -.002]],
  ladder: [[-.197, .9395, .2915], [.0057, .99124, -.12378, .04565]],
  whiteboard: [[0, .511, .007]],
  ceiling_fan: [[0, .292, 0]],
  vending_machine: [[0, .946, -.375]],
  pallet_rack: [[-1.3, 2.25, .495]],
  pallet_boxes: [[0, .011, .345]],
  pallet_jack: [[-.195, .101, .242]],
  forklift: [[0, .24, -.33]],
  barrel_set: [[-.741, .015, .175]],
  gas_cylinders: [[-.47, .795, -.156]],
  roller_door: [[-1.396, 1.49, .063]],
  lamp_highbay: [[0, -.015, 0]],
  load_guard: [[0, .016, 0]],
  barrier_post: [[0, .032, 0]],
  traffic_cone: [[0, .016, 0]],
  fire_extinguisher: [[0, .216, .009]],
  exit_sign: [[0, .073, 0]],
  safety_board: [[0, .45, -.076]],
  cctv_camera: [[0, .082, -.156]],
};

const stufen = (name, ende = '') => ['', '_lod1', '_lod2'].map(suffix => name + suffix + ende);
const nummern = (name, ...indizes) => indizes.map(i => i ? name + '.' + String(i).padStart(3, '0') : name);
const bauteile = {
  tool_cabinet: [
    [nummern('Türblech', 0, 1, 2), [-.235, 0, 0]],
    [nummern('Offener Türflügel', 0, 1, 2), [.483, .989, .061], [0, .16505, 0, .98629]],
  ],
  tool_trolley: [
    [nummern('Laufrolle', 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11)],
    [nummern('Rollenachse', 0, 1, 2, 3, 4, 5, 6, 7)],
    [stufen('spin_front_l'), [-.258, .052, .151], [0, 0, .70711, .70711]],
    [stufen('spin_front_r'), [.2, .052, .151], [0, 0, -.70711, .70711]],
    [stufen('spin_rear_l'), [-.258, .052, -.151], [0, 0, .70711, .70711]],
    [stufen('spin_rear_r'), [.2, .052, -.151], [0, 0, -.70711, .70711]],
  ],
  parts_drawers: [
    [nummern('Schubladenglas', 0, 1), [-.235, .061, .146]],
    [['Schubladenglas.002']],
  ],
  solder_station: [
    [stufen('led_on'), [-.193, .036, .087], [.70711, 0, 0, .70711]],
    [nummern('Lupenglas', 0, 1, 2), [.129, .289, .031]],
  ],
  locker: [
    [nummern('Spindtür', 0, 2, 4), [.136, .936, 0]],
    [nummern('Türscharnier', 0, 2, 4), [-.278, 0, .207]],
    [nummern('Spindtür', 1, 3, 5), [-.136, .936, 0]],
    [nummern('Türscharnier', 1, 3, 5), [.278, 0, .207], [0, .10978, 0, .99396]],
  ],
  ceiling_fan: [
    [stufen('blades'), [0, .131, 0]],
    [stufen('spin_fluegel')],
  ],
  vending_machine: [
    [stufen('led_warenauslage'), [-.105, 1.543, .328]],
    [nummern('Sicherheitsglas', 0, 1, 2), [-.105, 1.024, .38]],
  ],
  pallet_boxes: [
    [stufen('Gehäuse', '.001'), [-.263, .307, .177]],
    [nummern('Wickelfolie', 0, 1, 2, 3, 4, 5)],
    [stufen('load_basis')],
    [['load']],
    [stufen('pallet_basis')],
    [['pallet']],
  ],
  pallet_jack: [
    [nummern('Lastrolle', 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11)],
    [stufen('spin_load_l0'), [-.195, .041, .654], [0, 0, .70711, .70711]],
    [stufen('spin_load_l1'), [-.195, .041, .548], [0, 0, .70711, .70711]],
    [stufen('spin_load_r0'), [.195, .041, .654], [0, 0, -.70711, .70711]],
    [stufen('spin_load_r1'), [.195, .041, .548], [0, 0, -.70711, .70711]],
    [nummern('Lenkrad', 0, 1, 2, 3, 4, 5)],
    [nummern('Lenkradnabe', 0, 1, 2, 3), [0, .038, 0]],
    [stufen('spin_steer_l'), [-.107, .093, -.511], [0, 0, .70711, .70711]],
    [stufen('spin_steer_r'), [.107, .093, -.511], [0, 0, -.70711, .70711]],
  ],
  roller_door: [
    [stufen('Gehäuse', '.001')],
    [stufen('door_basis')],
    [['door'], [0, 2.91, .065]],
  ],
  lamp_highbay: [
    [stufen('led_bulb'), [0, -1.461, 0], [-.70711, 0, .70711, 0]],
  ],
  load_guard: [
    [stufen('led_err'), [.071, .838, .195], [.70711, 0, 0, .70711]],
    [stufen('led_ok'), [-.071, .838, .195], [.70711, 0, 0, .70711]],
    [stufen('led_warn'), [0, .838, .195], [.70711, 0, 0, .70711]],
    [['screen'], [0, .941, .191]],
  ],
};

const materialien = new Set(`blech_schwarz blech_weiss alu stahl kunststoff_schwarz kunststoff_grau
  kunststoff_weiss gummi glas pcb_gruen pcb_schwarz kupfer gold holz stoff karton led_gruen led_rot
  led_gelb led_blau bildschirm blatt lack_rot lack_blau lack_gelb lack_gruen lack_orange lack_grau
  edelstahl chrom messing gusseisen zink holz_hell holz_dunkel spanplatte kunststoff_rot kunststoff_blau
  kunststoff_gelb kunststoff_beige stoff_blau stoff_rot stoff_beige leder_schwarz papier keramik beton
  schaumstoff glas_dunkel folie pvc_lamelle figur_haut figur_haar figur_oberteil figur_hose figur_schuh figur_weste
  figur_helm figur_streifen`.split(/\s+/));
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const wanddeko = new Set(['whiteboard', 'safety_board', 'exit_sign']);

for (const [name, erwartet] of Object.entries(grenzen)) {
  test(name + ' wahrt Einbaulage, Modellknoten und Materialvertrag', async () => {
    const file = await readFile(new URL('../src/assets/models/' + name + '.glb', import.meta.url));
    const { scene, parser } = await loader.parseAsync(
      file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), '',
    );
    const gltf = parser.json;
    checkPrimitives(gltf, name, materialien);
    assert.ok(!gltf.images?.length && !gltf.textures?.length);
    assert.ok(file.length <= 400000, name + ' überschreitet das Dateibudget');
    for (const mat of gltf.materials) {
      if (mat.emissiveFactor?.some(v => v > 0)) {
        assert.match(mat.name, /^(led_.+|bildschirm)$/, mat.name + ' darf nicht leuchten');
      }
    }
    for (const mesh of gltf.meshes) {
      for (const { attributes } of mesh.primitives) {
        assert.ok(Number.isInteger(attributes.TEXCOORD_0), mesh.name + ' braucht UVs');
      }
    }
    const objekte = await parser.getDependencies('node');
    const knoten = new Map(gltf.nodes.map((node, i) => [node.name, objekte[i]]));
    if (name === 'ceiling_fan') {
      for (const suffix of ['', '_lod1', '_lod2']) {
        const rotor = knoten.get('spin_fluegel' + suffix);
        assert.equal(rotor?.parent, knoten.get('blades' + suffix));
        assert.ok(new Box3().setFromObject(rotor, true).getSize(new Vector3()).x > 1.19);
      }
    }
    const gruppen = [...(bauteile[name] ?? [])];
    if (name !== 'pallet_boxes') gruppen.push([stufen(name)]);
    for (const [lod, id] of stufen('Gehäuse').entries()) {
      // Der ferne Fässersatz ist um den Palettenklotz zentriert.
      const pose = name === 'barrel_set' && lod === 2 ? [[-.42, .07, .175]] : koerper[name];
      gruppen.push([[id], ...pose]);
    }
    for (const [namen, ort = [0, 0, 0], drehung = [0, 0, 0, 1]] of gruppen) {
      const position = new Vector3(...ort);
      const ausrichtung = new Quaternion(...drehung).normalize();
      for (const id of namen) {
        const node = knoten.get(id);
        assert.ok(node, 'Knoten fehlt: ' + id);
        assert.ok(node.position.distanceTo(position) < .0001, id + ' Drehpunkt');
        assert.ok(node.quaternion.clone().normalize().angleTo(ausrichtung) < .0001, id + ' Achse');
      }
    }
    for (const obj of scene.getObjectsByProperty('isObject3D', true)) {
      if (/_lod[12]$/.test(obj.name)) obj.removeFromParent();
    }
    const box = new Box3().setFromObject(scene, true);
    const toleranz = wanddeko.has(name) ? .02 : .002;
    [...box.min.toArray(), ...box.max.toArray()].forEach((wert, i) => {
      assert.ok(Math.abs(wert - erwartet[i]) <= toleranz, `${name} Grenze ${i}: ${wert} m, Soll ${erwartet[i]} m`);
    });
  });
}
