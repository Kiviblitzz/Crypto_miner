import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Box3, Matrix4, Quaternion, Vector3 } from 'three';
import { checkPrimitives } from '../scripts/assets/manifest.mjs';

// Weltkoordinaten der ausgelieferten GLBs vor dem Neubau, in Metern (Y oben).
// Jede Gruppe teilt Ursprung und Drehung in Vierteldrehungen um X.
const reference = {
  asic_s9: {
    bounds: [-0.0675, 0, -0.175, 0.0675, 0.16, 0.175],
    groups: [
      [[0, 0, 0], 0, 'asic_s9|asic_s9_lod1|asic_s9_lod2'],
      [[0, 0.073, 0], 0, 'Gehäuse|Gehäuse_lod1|Gehäuse_lod2'],
      [[0, 0.073, 0.161], 1, 'Halter_in|spin_in|Rotor|Halter_in.001|spin_in_lod1|Rotor.002|Halter_in.002|Lüfterrahmen.004|spin_in_lod2|Nabe'],
      [[0, 0.073, 0.17425], 1, 'Lüfterrahmen|Lüfterrahmen.002'],
      [[0, 0.073, -0.161], -1, 'Halter_out|spin_out|Rotor.001|Halter_out.001|spin_out_lod1|Rotor.003|Halter_out.002|Lüfterrahmen.005|spin_out_lod2|Nabe.001'],
      [[0, 0.073, -0.17425], -1, 'Lüfterrahmen.001|Lüfterrahmen.003'],
      [[0.018, 0.152, 0.024], 1, 'led_err|led_err_lod1|led_err_lod2'],
      [[0.002, 0.152, 0.024], 1, 'led_ok|led_ok_lod1|led_ok_lod2'],
    ],
  },
  asic_old: {
    bounds: [-0.07, 0, -0.15, 0.07, 0.16, 0.15],
    groups: [
      [[0, 0, 0], 0, 'asic_old|asic_old_lod1|asic_old_lod2'],
      [[-0.052, 0.005, 0], 0, 'Gehäuse|Gehäuse_lod1|Gehäuse_lod2'],
      [[0, 0.075, 0.133], 1, 'Halter_in|spin_in|Rotor|Halter_in.001|spin_in_lod1|Rotor.001|Halter_in.002|Lüfterrahmen.002|spin_in_lod2|Nabe'],
      [[0, 0.075, 0.14675], 1, 'Lüfterrahmen|Lüfterrahmen.001'],
    ],
  },
  asic_whirl: {
    bounds: [-0.075, 0, -0.21, 0.075, 0.22, 0.21],
    groups: [
      [[0, 0, 0], 0, 'asic_whirl|asic_whirl_lod1|asic_whirl_lod2'],
      [[-0.058, 0.006, 0], 0, 'Gehäuse|Gehäuse_lod1|Gehäuse_lod2'],
      [[0, 0.083, 0.195], 1, 'Halter_in|spin_in|Rotor|Halter_in.001|spin_in_lod1|Rotor.002|Halter_in.002|Lüfterrahmen.004|spin_in_lod2|Nabe'],
      [[0, 0.083, 0.20875], 1, 'Lüfterrahmen|Lüfterrahmen.002'],
      [[0, 0.083, -0.195], -1, 'Halter_out|spin_out|Rotor.001|Halter_out.001|spin_out_lod1|Rotor.003|Halter_out.002|Lüfterrahmen.005|spin_out_lod2|Nabe.001'],
      [[0, 0.083, -0.20875], -1, 'Lüfterrahmen.001|Lüfterrahmen.003'],
      [[0, 0.186, 0.208], 1, 'led_err|led_err_lod1|led_err_lod2'],
      [[-0.014, 0.186, 0.208], 1, 'led_ok|led_ok_lod1|led_ok_lod2'],
    ],
  },
  asic_hydro: {
    bounds: [-0.085, 0, -0.205, 0.085, 0.21, 0.205],
    groups: [
      [[0, 0, 0], 0, 'asic_hydro|asic_hydro_lod1|asic_hydro_lod2'],
      [[-0.062, 0.007, 0.016], 0, 'Gehäuse|Gehäuse_lod1|Gehäuse_lod2'],
      [[-0.022, 0.166, 0.2038], 1, 'led_ok|led_ok_lod1|led_ok_lod2'],
    ],
  },
  gpu_dual: {
    bounds: [-0.135, 0, -0.055, 0.135, 0.04, 0.055],
    groups: [
      [[0, 0, 0], 0, 'gpu_dual|gpu_dual_lod1|gpu_dual_lod2'],
      [[0.004, 0.003, -0.001], 0, 'Gehäuse|Gehäuse_lod1|Gehäuse_lod2'],
      [[-0.051, 0.033, 0], 0, 'Halter_fan0|spin_fan0|Rotor|Halter_fan0.001|spin_fan0_lod1|Rotor.002|Halter_fan0.002|spin_fan0_lod2|Nabe'],
      [[-0.086945, 0.033, 0.035945], 0, 'Lüfterrahmen|Lüfterrahmen.002'],
      [[0.067, 0.033, 0], 0, 'Halter_fan1|spin_fan1|Rotor.001|Halter_fan1.001|spin_fan1_lod1|Rotor.003|Halter_fan1.002|spin_fan1_lod2|Nabe.001'],
      [[0.031055, 0.033, 0.035945], 0, 'Lüfterrahmen.001|Lüfterrahmen.003'],
    ],
  },
  gpu_triple: {
    bounds: [-0.15, 0, -0.055, 0.15, 0.04, 0.055],
    groups: [
      [[0, 0, 0], 0, 'gpu_triple|gpu_triple_lod1|gpu_triple_lod2'],
      [[0.002, 0.003, 0], 0, 'Gehäuse|Gehäuse_lod1|Gehäuse_lod2'],
      [[-0.089, 0.033, 0], 0, 'Halter_f0|spin_f0|Rotor|Halter_f0.001|spin_f0_lod1|Rotor.003|Halter_f0.002|spin_f0_lod2|Nabe'],
      [[-0.124945, 0.033, 0.035945], 0, 'Lüfterrahmen|Lüfterrahmen.003'],
      [[0.004, 0.033, 0], 0, 'Halter_f1|spin_f1|Rotor.001|Halter_f1.001|spin_f1_lod1|Rotor.004|Halter_f1.002|spin_f1_lod2|Nabe.001'],
      [[-0.031945, 0.033, 0.035945], 0, 'Lüfterrahmen.001|Lüfterrahmen.004'],
      [[0.097, 0.033, 0], 0, 'Halter_f2|spin_f2|Rotor.002|Halter_f2.001|spin_f2_lod1|Rotor.005|Halter_f2.002|spin_f2_lod2|Nabe.002'],
      [[0.061055, 0.033, 0.035945], 0, 'Lüfterrahmen.002|Lüfterrahmen.005'],
    ],
  },
  gpu_blower: {
    bounds: [-0.135, 0, -0.055, 0.135, 0.04, 0.055],
    groups: [
      [[0, 0, 0], 0, 'gpu_blower|gpu_blower_lod1|gpu_blower_lod2'],
      [[0.002, 0.003, 0], 0, 'Gehäuse|Gehäuse_lod1|Gehäuse_lod2'],
      [[0.09, 0.027, 0], 0, 'spin_f0|Radiallüfternabe|Radialschaufeln|spin_f0_lod1|Radiallüfternabe.001|Radialschaufeln.001|spin_f0_lod2|Radiallüfternabe.002'],
    ],
  },
  cpu_cooler: {
    bounds: [-0.06, 0, -0.04, 0.06, 0.16, 0.04],
    groups: [
      [[0, 0, 0], 0, 'cpu_cooler|cpu_cooler_lod1|cpu_cooler_lod2'],
      [[0, 0.004, -0.012], 0, 'Gehäuse|Gehäuse_lod1|Gehäuse_lod2'],
      [[0, 0.092, 0.0256], 1, 'Halter_fan|spin_fan|Rotor|Halter_fan.001|spin_fan_lod1|Rotor.001|Halter_fan.002|Lüfterrahmen.002|spin_fan_lod2|Nabe'],
      [[-0.0474, 0.0446, 0.0256], 1, 'Lüfterrahmen|Lüfterrahmen.001'],
    ],
  },
  mainboard_atx: {
    bounds: [-0.1525, 0, -0.122, 0.1525, 0.034, 0.122],
    groups: [
      [[0, 0, 0], 0, 'mainboard_atx|mainboard_atx_lod1|mainboard_atx_lod2'],
      [[0, 0.0012, 0], 0, 'Gehäuse|Gehäuse_lod1|Gehäuse_lod2'],
      [[0.04, 0.014, -0.028], 0, 'slot_cpu'],
    ],
  },
  psu_atx: {
    bounds: [-0.075, 0, -0.08, 0.075, 0.086, 0.08],
    groups: [
      [[0, 0, 0], 0, 'psu_atx|psu_atx_lod1|psu_atx_lod2'],
      [[0, 0.003, 0], 0, 'Gehäuse|Gehäuse_lod1|Gehäuse_lod2'],
      [[0, 0.074, 0], 0, 'Halter_fan|spin_fan|Rotor|Halter_fan.001|spin_fan_lod1|Rotor.001|Halter_fan.002|Lüfterrahmen.002|spin_fan_lod2|Nabe'],
      [[0, 0.08375, 0], 0, 'Lüfterrahmen|Lüfterrahmen.001'],
    ],
  },
  fpga_board: {
    bounds: [-0.15, 0, -0.091, 0.15, 0.0554, 0.090978],
    groups: [
      [[0, 0, 0], 0, 'fpga_board|fpga_board_lod1|fpga_board_lod2'],
      [[0, 0.012, 0], 0, 'Gehäuse|Gehäuse_lod1|Gehäuse_lod2'],
      [[-0.014, 0.048, -0.012], 0, 'Halter_fan|spin_fan|Rotor|Halter_fan.001|spin_fan_lod1|Rotor.001|Halter_fan.002|Lüfterrahmen.002|spin_fan_lod2|Nabe'],
      [[-0.03217, 0.048, 0.00617], 0, 'Lüfterrahmen|Lüfterrahmen.001'],
    ],
  },
  usb_hub: {
    bounds: [-0.127, 0, -0.1305, 0.127, 0.119, 0.1305],
    groups: [
      [[0, 0, 0], 0, 'usb_hub|usb_hub_lod1|usb_hub_lod2'],
      [[0, 0.022, -0.065], 0, 'Gehäuse|Gehäuse_lod1|Gehäuse_lod2'],
      [[0, 0.066, 0.091], 1, 'Halter_fan|spin_fan|Rotor|Halter_fan.001|spin_fan_lod1|Rotor.001|Halter_fan.002|Lüfterrahmen.002|spin_fan_lod2|Nabe'],
      [[0, 0.066, 0.10175], 1, 'Lüfterrahmen|Lüfterrahmen.001'],
    ],
  },
  pc_tower: {
    bounds: [-0.1, 0, -0.225, 0.1, 0.45, 0.225],
    groups: [
      [[0, 0, 0], 0, 'pc_tower|pc_tower_lod1|pc_tower_lod2'],
      [[0, 0.446, 0], 0, 'Gehäuse|Gehäuse_lod1|Gehäuse_lod2'],
      [[-0.098, 0.246, 0.001], 0, 'Glas links|Glas links.001|Glas links.002'],
      [[0, 0.202, 0.192], 1, 'Halter_front|spin_front|Rotor|Halter_front.001|spin_front_lod1|Rotor.002|Halter_front.002|Lüfterrahmen.004|spin_front_lod2|Nabe'],
      [[-0.0474, 0.1546, 0.192], 1, 'Lüfterrahmen|Lüfterrahmen.002'],
      [[-0.01, 0.348, -0.209], -1, 'Halter_rear|spin_rear|Rotor.001|Halter_rear.001|spin_rear_lod1|Rotor.003|Halter_rear.002|Lüfterrahmen.005|spin_rear_lod2|Nabe.001'],
      [[-0.01, 0.348, -0.22225], -1, 'Lüfterrahmen.001|Lüfterrahmen.003'],
      [[-0.01, 0.416, 0.2243], 1, 'led_power|led_power_lod1|led_power_lod2'],
      [[0.066, 0.316, -0.095], 0, 'slot_cpu'],
      [[0.028, 0.215, -0.077], 0, 'slot_gpu0'],
      [[0.028, 0.171, -0.077], 0, 'slot_gpu1'],
      [[0.028, 0.127, -0.077], 0, 'slot_gpu2'],
      [[0.078, 0.264, -0.064], 0, 'slot_mobo'],
      [[0.006, 0.061, -0.119], 0, 'slot_psu'],
    ],
  },
  monitor_lcd: {
    bounds: [-0.25, 0, -0.09, 0.25, 0.4, 0.09],
    groups: [
      [[0, 0, 0], 0, 'monitor_lcd|monitor_lcd_lod1|monitor_lcd_lod2'],
      [[0, 0.011, 0], 0, 'Gehäuse|Gehäuse_lod1|Gehäuse_lod2'],
      [[0, 0.258, 0.059], 0, 'screen'],
    ],
  },
  keyboard_mouse: {
    bounds: [-0.323, 0, -0.090248, 0.323, 0.056, 0.083],
    groups: [
      [[0, 0, 0], 0, 'keyboard_mouse|keyboard_mouse_lod1|keyboard_mouse_lod2'],
      [[-0.103, 0.011, 0], 0, 'Gehäuse|Gehäuse_lod1|Gehäuse_lod2'],
    ],
  },
  rig_frame6: {
    bounds: [-0.48, 0, -0.23, 0.48, 0.365, 0.23],
    groups: [
      [[0, 0, 0], 0, 'rig_frame6|rig_frame6_lod1|rig_frame6_lod2'],
      [[-0.458, 0.009, 0.208], 0, 'Gehäuse|Gehäuse_lod1|Gehäuse_lod2'],
      [[-0.35, 0.33, 0.162], 0, 'slot_gpu0'],
      [[-0.21, 0.33, 0.162], 0, 'slot_gpu1'],
      [[-0.07, 0.33, 0.162], 0, 'slot_gpu2'],
      [[0.07, 0.33, 0.162], 0, 'slot_gpu3'],
      [[0.21, 0.33, 0.162], 0, 'slot_gpu4'],
      [[0.35, 0.33, 0.162], 0, 'slot_gpu5'],
      [[-0.08, 0.07, -0.018], 0, 'slot_mobo'],
      [[0.325, 0.057, -0.103], 0, 'slot_psu'],
    ],
  },
  rig_frame8: {
    bounds: [-0.48, 0, -0.23, 0.48, 0.405, 0.23],
    groups: [
      [[0, 0, 0], 0, 'rig_frame8|rig_frame8_lod1|rig_frame8_lod2'],
      [[-0.458, 0.009, 0.208], 0, 'Gehäuse|Gehäuse_lod1|Gehäuse_lod2'],
      [[-0.385, 0.37, 0.162], 0, 'slot_gpu0'],
      [[-0.275, 0.37, 0.162], 0, 'slot_gpu1'],
      [[-0.165, 0.37, 0.162], 0, 'slot_gpu2'],
      [[-0.055, 0.37, 0.162], 0, 'slot_gpu3'],
      [[0.055, 0.37, 0.162], 0, 'slot_gpu4'],
      [[0.165, 0.37, 0.162], 0, 'slot_gpu5'],
      [[0.275, 0.37, 0.162], 0, 'slot_gpu6'],
      [[0.385, 0.37, 0.162], 0, 'slot_gpu7'],
      [[0, 0.07, -0.018], 0, 'slot_mobo'],
      [[0.325, 0.057, -0.103], 0, 'slot_psu'],
      [[-0.325, 0.057, -0.103], 0, 'slot_psu1'],
    ],
  },
  rig_frame12: {
    bounds: [-0.73, 0, -0.23, 0.73, 0.425, 0.23],
    groups: [
      [[0, 0, 0], 0, 'rig_frame12|rig_frame12_lod1|rig_frame12_lod2'],
      [[-0.708, 0.009, 0.208], 0, 'Gehäuse|Gehäuse_lod1|Gehäuse_lod2'],
      [[-0.504, 0.175, 0.197], 1, 'Halter_f0|spin_f0|Rotor|Halter_f0.001|spin_f0_lod1|Rotor.004|Halter_f0.002|spin_f0_lod2|Nabe'],
      [[-0.504, 0.175, 0.21075], 1, 'Lüfterrahmen|Lüfterrahmen.004'],
      [[-0.168, 0.175, 0.197], 1, 'Halter_f1|spin_f1|Rotor.001|Halter_f1.001|spin_f1_lod1|Rotor.005|Halter_f1.002|spin_f1_lod2|Nabe.001'],
      [[-0.168, 0.175, 0.21075], 1, 'Lüfterrahmen.001|Lüfterrahmen.005'],
      [[0.168, 0.175, 0.197], 1, 'Halter_f2|spin_f2|Rotor.002|Halter_f2.001|spin_f2_lod1|Rotor.006|Halter_f2.002|spin_f2_lod2|Nabe.002'],
      [[0.168, 0.175, 0.21075], 1, 'Lüfterrahmen.002|Lüfterrahmen.006'],
      [[0.504, 0.175, 0.197], 1, 'Halter_f3|spin_f3|Rotor.003|Halter_f3.001|spin_f3_lod1|Rotor.007|Halter_f3.002|spin_f3_lod2|Nabe.003'],
      [[0.504, 0.175, 0.21075], 1, 'Lüfterrahmen.003|Lüfterrahmen.007'],
      [[-0.66, 0.39, 0.162], 0, 'slot_gpu0'],
      [[-0.54, 0.39, 0.162], 0, 'slot_gpu1'],
      [[-0.42, 0.39, 0.162], 0, 'slot_gpu2'],
      [[-0.3, 0.39, 0.162], 0, 'slot_gpu3'],
      [[-0.18, 0.39, 0.162], 0, 'slot_gpu4'],
      [[-0.06, 0.39, 0.162], 0, 'slot_gpu5'],
      [[0.06, 0.39, 0.162], 0, 'slot_gpu6'],
      [[0.18, 0.39, 0.162], 0, 'slot_gpu7'],
      [[0.3, 0.39, 0.162], 0, 'slot_gpu8'],
      [[0.42, 0.39, 0.162], 0, 'slot_gpu9'],
      [[0.54, 0.39, 0.162], 0, 'slot_gpu10'],
      [[0.66, 0.39, 0.162], 0, 'slot_gpu11'],
      [[0, 0.07, -0.018], 0, 'slot_mobo'],
      [[0.575, 0.057, -0.103], 0, 'slot_psu'],
      [[-0.575, 0.057, -0.103], 0, 'slot_psu1'],
    ],
  },
  rig_crate: {
    bounds: [-0.233, 0, -0.233, 0.233, 0.281, 0.233],
    groups: [
      [[0, 0, 0], 0, 'rig_crate|rig_crate_lod1|rig_crate_lod2'],
      [[0, 0.012, 0], 0, 'Gehäuse|Gehäuse_lod1|Gehäuse_lod2'],
      [[-0.153, 0.278, 0.136], 0, 'slot_gpu0'],
      [[-0.051, 0.278, 0.136], 0, 'slot_gpu1'],
      [[0.051, 0.278, 0.136], 0, 'slot_gpu2'],
      [[0.153, 0.278, 0.136], 0, 'slot_gpu3'],
      [[-0.051, 0.034, -0.007], 0, 'slot_mobo'],
      [[0.148, 0.02, -0.049], 0, 'slot_psu'],
    ],
  },
  power_strip: {
    bounds: [-0.726739, 0, -0.142729, 0.2, 0.04, 0.044565],
    groups: [
      [[0, 0, 0], 0, 'power_strip|power_strip_lod1|power_strip_lod2'],
      [[0, 0.009, 0], 0, 'Gehäuse|Gehäuse_lod1|Gehäuse_lod2'],
      [[0.166, 0.039, 0], 0, 'led_on|led_on_lod1|led_on_lod2'],
    ],
  },
  extension_reel: {
    bounds: [-0.15, 0, -0.1, 0.15, 0.35, 0.1],
    groups: [
      [[0, 0, 0], 0, 'extension_reel|extension_reel_lod1|extension_reel_lod2'],
      [[-0.139, 0.011, 0], 0, 'Gehäuse|Gehäuse_lod1|Gehäuse_lod2'],
    ],
  },
  air_can: {
    bounds: [-0.0327, 0, -0.0327, 0.0327, 0.22, 0.132023],
    groups: [
      [[0, 0, 0], 0, 'air_can|Gehäuse|air_can_lod1|Gehäuse_lod1|air_can_lod2|Gehäuse_lod2'],
      [[0, 0.2, 0.013], 0, 'trigger'],
      [[0, 0.193, 0.02], 0, 'Abzug'],
    ],
  },
};

const materials = new Set(`
  blech_schwarz blech_weiss alu stahl kunststoff_schwarz kunststoff_grau kunststoff_weiss gummi glas
  pcb_gruen pcb_schwarz kupfer gold holz stoff karton led_gruen led_rot led_gelb led_blau bildschirm blatt
  figur_haut figur_haar figur_oberteil figur_hose figur_schuh figur_weste figur_helm figur_streifen
  lack_rot lack_blau lack_gelb lack_gruen lack_orange lack_grau edelstahl chrom messing gusseisen zink
  holz_hell holz_dunkel spanplatte kunststoff_rot kunststoff_blau kunststoff_gelb kunststoff_beige
  stoff_blau stoff_rot stoff_beige leder_schwarz papier keramik beton schaumstoff glas_dunkel folie
`.trim().split(/\s+/));

function inspect(doc) {
  const transforms = new Map();
  const bounds = new Box3();

  function walk(index, parent, near) {
    const node = doc.nodes[index];
    near &&= !/_lod[12]$/.test(node.name);
    const local = node.matrix ? new Matrix4().fromArray(node.matrix) : new Matrix4().compose(
      new Vector3(...node.translation ?? [0, 0, 0]), new Quaternion(...node.rotation ?? [0, 0, 0, 1]),
      new Vector3(...node.scale ?? [1, 1, 1]));
    const world = parent.clone().multiply(local);
    assert.ok(!transforms.has(node.name), node.name + ' doppelt vergeben');
    transforms.set(node.name, world);
    if (node.name.startsWith('spin_')) {
      assert.ok(node.children?.some(child => doc.nodes[child].mesh !== undefined),
        node.name + ' hat kein separat drehbares Laufrad');
    }
    if (node.name.startsWith('slot_')) {
      assert.ok(node.mesh === undefined && !node.children?.length, node.name + ' ist belegt');
    }
    if (node.name.startsWith('led_')) {
      const led = doc.meshes[node.mesh];
      assert.ok(led?.primitives.length && led.primitives.every(p =>
        doc.materials[p.material].name.startsWith('led_')), node.name + ' ohne Leuchtmaterial');
    }
    for (const primitive of doc.meshes[node.mesh]?.primitives ?? []) {
      assert.ok(primitive.attributes.TEXCOORD_0 !== undefined, node.name + ' ohne UVs');
      if (near) {
        const { min, max } = doc.accessors[primitive.attributes.POSITION];
        bounds.union(new Box3(new Vector3(...min), new Vector3(...max)).applyMatrix4(world));
      }
    }
    for (const child of node.children ?? []) walk(child, world, near);
  }
  for (const root of doc.scenes[doc.scene ?? 0].nodes) walk(root, new Matrix4(), true);
  return { transforms, bounds: [...bounds.min.toArray(), ...bounds.max.toArray()] };
}

for (const [name, expected] of Object.entries(reference)) {
  test(name + ' behält Hülle, Knotenachsen und Materialvertrag', async () => {
    const file = await readFile(new URL('../src/assets/models/' + name + '.glb', import.meta.url));
    assert.equal(file.toString('ascii', 0, 4), 'glTF');
    assert.equal(file.readUInt32LE(8), file.length);
    const doc = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
    checkPrimitives(doc, name, materials);
    assert.equal(doc.images?.length ?? 0, 0);
    assert.equal(doc.textures?.length ?? 0, 0);
    const { bounds, transforms } = inspect(doc);
    bounds.forEach((v, i) => assert.ok(Math.abs(v - expected.bounds[i]) <= .002001,
      `Hüllgrenze ${i} bei ${v} m, Soll ${expected.bounds[i]} m`));
    for (const [position, turns, names] of expected.groups) {
      const expectedMatrix = new Matrix4().makeRotationX(turns * Math.PI / 2)
        .setPosition(...position);
      for (const key of names.split('|')) {
        const actual = transforms.get(key);
        assert.ok(actual, key + ' fehlt');
        assert.ok(actual.elements.every((v, i) => Math.abs(v - expectedMatrix.elements[i]) < .00001),
          key + ' hat seinen Ursprung oder seine Achsen verschoben');
      }
    }
  });
}
