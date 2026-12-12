// GLB-Namen und Einbaumaße. Diese Tabelle braucht kein Three.js.
const ROOM_FURNITURE = [
  'pallet_boxes', 'pallet_jack', 'fire_extinguisher', 'lamp_highbay', 'cable_tray', 'duct_segment',
  'locker', 'tool_trolley', 'ladder', 'traffic_cone', 'barrier_post', 'ups_cabinet', 'gas_cylinders',
  'pipe_valve', 'turbine_housing', 'roller_door', 'washing_machine', 'boiler', 'bookshelf', 'rug',
  'trash_bin', 'pizza_boxes', 'drinks_crate', 'bicycle', 'drying_rack', 'tool_cabinet', 'solder_station',
  'parts_drawers', 'stool', 'coffee_machine', 'wall_clock', 'ceiling_lamp',
  'cooler_crac', 'drycooler', 'fridge_drinks', 'plant', 'shelf_heavy', 'extension_reel', 'sofa',
  'forklift', 'pallet_rack', 'barrel_set', 'floor_vent_tile', 'pdu_cabinet',
  'exit_sign', 'cctv_camera', 'hof_fassade', 'pipe_bundle', 'safety_board',
  'gewerbe_panorama', 'poster_set', 'wall_shelf_books', 'ceiling_fan', 'whiteboard',
  'vending_machine', 'light_well',
];
const MODELS = {
  rig: { tower: 'pc_tower', crate: 'rig_crate', frame6: 'rig_frame6', frame8: 'rig_frame8', frame12: 'rig_frame12' },
  device: { asic: 'asic_s9', asic_old: 'asic_old', whirl: 'asic_whirl', hydro: 'asic_hydro', fpga: 'fpga_board', usb: 'usb_hub' },
  holder: { shelf: 'shelf_heavy', rack: 'rack_19', container: 'container_40' },
  cooling: {
    fan: 'fan_stand', mobileac: 'ac_mobile', splitac: 'ac_split', indfan: 'fan_industrial',
    evap: 'cooler_evap', crac: 'cooler_crac', winvent: 'winvent', drycool: 'drycooler',
  },
  decor: { plant: 'plant', lamp: 'floor_lamp', sofa: 'sofa', aquarium: 'aquarium', fridge: 'fridge_drinks', arcade: 'arcade', neon: 'neon_sign' },
  robot: { robi: 'robi' },
  betrieb: { lastwaechter: 'load_guard', vorhang: 'aisle_curtain' },
  furniture: {
    ...Object.fromEntries(ROOM_FURNITURE.map(type => [type, type])),
    fjord_panorama: 'fjord_panorama',
    desk: 'desk', chair: 'chair_office', bed: 'bed', wardrobe: 'wardrobe', desklamp: 'desk_lamp',
    radiator: 'radiator', kitchenette: 'kitchenette', movingboxes: 'box_cardboard', openbox: 'box_cardboard_open',
    workbench: 'workbench', shelf_cellar: 'shelf_cellar', keyboard_mouse: 'keyboard_mouse',
  },
  part: { gpu: 'gpu_dual', mobo: 'mainboard_atx', psu: 'psu_atx', cpu: 'cpu_cooler' },
};
const GPU_MODELS = { 1: 'gpu_blower', 2: 'gpu_dual', 3: 'gpu_triple' };

export function assetFor(kind, type, look) {
  if (kind === 'part' && type === 'gpu' && Object.hasOwn(GPU_MODELS, look?.fans)) return GPU_MODELS[look.fans];
  if (!Object.hasOwn(MODELS, kind)) return null;
  const table = MODELS[kind], key = kind === 'device' ? look ?? type : type;
  return Object.hasOwn(table, key) ? table[key] : null;
}

const quarter = Math.PI / 2;
// Unterkante der Kontaktzunge liegt 54 mm unter der Kartenmitte.
const uprightGpu = { rotation: [quarter, quarter, 0], position: [0, -.116, -.13] };
export const RIG_MOUNTS = {
  tower: {
    // Das Gehäuse ist zur Einbaukamera gespiegelt. Die Karte behält ihre Händigkeit.
    gpuSlots: 3, gpu: { rotation: [Math.PI, -quarter, 0], position: [-.012, -.006, .020], scale: [1,-1,1] },
    mobo: { rotation: [0, 0, quarter] },
    cpu: { rotation: [0, 0, quarter] },
    psu: { position: [0, -.043, 0] },
  },
  crate: { gpuSlots: 4, gpu: { ...uprightGpu, position: [0, .047, -.13] }, psu: { position: [.013, 0, 0], scale: [.80, 1, 1] } },
  frame6: { gpuSlots: 6, gpu: uprightGpu },
  frame8: { gpuSlots: 8, gpu: uprightGpu, secondPsu: true },
  frame12: { gpuSlots: 12, gpu: uprightGpu, secondPsu: true },
};

// 14,5 cm Abstand im Rack. ASICs mit hohem Gehäuse brauchen Luft zum nächsten Einschub.
export const RACK_SCALE = { asic: .85, asic_old: .85, whirl: .61, hydro: .64 };

export const FURNITURE_PLACEMENT = {
  desk: { scale: [1.5 / 1.4, 1, .5 / .7] },
  chair: { yaw: Math.PI },
  bed: { yaw: -quarter },
  wardrobe: { yaw: quarter },
  desklamp: { yaw: quarter },
  radiator: {},
  kitchenette: { scale: [1.1 / 1.2, 1, .55 / .6] },
  movingboxes: {},
  openbox: {},
  workbench: {},
  shelf_cellar: {},
  keyboard_mouse: {},
};
