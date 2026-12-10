import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { GPUS, PLACEABLES } from '../src/data/hardware.js';
import { assetFor, RIG_MOUNTS, FURNITURE_PLACEMENT } from '../src/world/modelmap.js';

test('Modellnamen folgen Spieltyp und Geräte-Look', () => {
  assert.equal(assetFor('rig', 'tower'), 'pc_tower');
  assert.equal(assetFor('rig', 'frame8'), 'rig_frame8');
  assert.equal(assetFor('device', 's9', 'asic'), 'asic_s9');
  assert.equal(assetFor('device', 'm20', 'whirl'), 'asic_whirl');
  assert.equal(assetFor('device', 's21hyd', 'hydro'), 'asic_hydro');
  assert.equal(assetFor('holder', 'rack'), 'rack_19');
  assert.equal(assetFor('cooling', 'drycool'), 'drycooler');
  assert.equal(assetFor('furniture', 'chair'), 'chair_office');
  assert.equal(assetFor('furniture', 'openbox'), 'box_cardboard_open');
});

test('Zuordnungen zeigen auf vorhandene GLBs und unbekannte Typen bleiben beim alten Modell', () => {
  const names = PLACEABLES.map(({ kind, id, look }) => assetFor(kind, id, look));
  names.push(...Object.keys(FURNITURE_PLACEMENT).map(type => assetFor('furniture', type)));
  for (const name of new Set(names.filter(Boolean))) {
    assert.ok(existsSync(new URL('../src/assets/models/' + name + '.glb', import.meta.url)), name);
  }
  assert.equal(assetFor('decor', 'neon'), 'neon_sign');
  assert.equal(assetFor('robot', 'robi'), 'robi');
  assert.equal(assetFor('furniture', 'monitor'), null);
  assert.equal(assetFor('device', 's9', 'toString'), null);
  assert.equal(assetFor('constructor', 'prototype'), null);
});

test('Jedes Gehäuse hat Plätze für seine volle Bestückung', () => {
  for (const def of PLACEABLES.filter(d => d.kind === 'rig')) {
    assert.equal(RIG_MOUNTS[def.id].gpuSlots, def.maxGpu);
  }
});

test('Raumausstattung ist über den Möbeltyp als GLB verfügbar', () => {
  const types = [
    'pallet_boxes', 'pallet_jack', 'fire_extinguisher', 'lamp_highbay', 'cable_tray', 'duct_segment',
    'locker', 'tool_trolley', 'ladder', 'traffic_cone', 'barrier_post', 'ups_cabinet', 'gas_cylinders',
    'pipe_valve', 'turbine_housing', 'roller_door', 'washing_machine', 'boiler', 'bookshelf', 'rug',
    'trash_bin', 'pizza_boxes', 'drinks_crate', 'bicycle', 'drying_rack', 'tool_cabinet', 'solder_station',
    'parts_drawers', 'stool', 'coffee_machine', 'wall_clock', 'ceiling_lamp', 'workbench', 'shelf_cellar',
  ];
  for (const type of types) {
    assert.equal(assetFor('furniture', type), type);
    assert.ok(existsSync(new URL('../src/assets/models/' + type + '.glb', import.meta.url)), type);
  }
});

test('Jede Karte im Katalog hat ein Modell für ihre Lüfterzahl', () => {
  const expected = ['gpu_blower', 'gpu_dual', 'gpu_triple'];
  for (const { id, look } of GPUS) {
    const name = assetFor('part', 'gpu', look);
    assert.equal(name, expected[look.fans - 1], id);
    assert.ok(existsSync(new URL('../src/assets/models/' + name + '.glb', import.meta.url)), id);
  }
  assert.equal(assetFor('part', 'gpu'), 'gpu_dual');
});
