import test from 'node:test';
import assert from 'node:assert/strict';
import { holdAction, holdProgress, carryKg, writeHeatPixels, sourceState } from '../src/world/betrieb3d.js';

test('Putzen beginnt über der Staubschwelle und gilt für das ganze Regal', () => {
  const o = { uid: 4, type: 'tower', dust: 0.15 }, aim = { uid: 4 };
  assert.equal(holdAction(aim, o), null);
  o.dust = 0.16;
  assert.equal(holdAction(aim, o).seconds, 1.2);
  o.type = 'shelf';
  assert.equal(holdAction(aim, o).seconds, 2.5);
  assert.equal(holdAction({ uid: 5 }, o), null);
});

test('Kasten wählt nur den ersten gefallenen Schalter', () => {
  const aim = { prop: { action: 'breaker' } };
  assert.equal(holdAction(aim, null, [{ i: 0, tripped: false }]), null);
  const action = holdAction(aim, null, [{ i: 0 }, { i: 1, tripped: true }, { i: 2, tripped: true }]);
  assert.equal(action.ck, 1);
  assert.equal(action.seconds, 0.8);
});

test('Ring bleibt zwischen leer und voll, auch bei einem langen Bild', () => {
  assert.equal(holdProgress(0.6, 1.2), 0.5);
  assert.equal(holdProgress(3, 2.5), 1);
  assert.equal(holdProgress(-0.2, 0.8), 0);
});

test('Traglast unterscheidet bestückte Geräte und ortsfeste Hardware', () => {
  const tower = { type: 'tower' }, kg = carryKg(tower);
  assert.ok(kg > 0 && kg <= 25);
  assert.ok(carryKg({ ...tower, parts: { gpus: ['a', 'b'] } }) > kg);
  for (const type of ['fan', 's9', 'crate']) assert.ok(carryKg({ type }) > 0 && carryKg({ type }) <= 25);
  for (const type of ['shelf', 'rack', 'crac', 'container']) assert.equal(carryKg({ type }), 0);
});

test('Wärmetextur behält die Rasterreihenfolge und sättigt bei zwölf Kelvin', () => {
  const pixels = new Uint8Array(20);
  writeHeatPixels(new Float32Array([0, 3, 6, 12, 20]), pixels);
  assert.deepEqual([...pixels.slice(0, 4)], [43, 108, 255, 255]);
  assert.ok(pixels[4] > 43 && pixels[4] < 255);
  assert.deepEqual([...pixels.slice(8, 12)], [255, 197, 61, 255]);
  assert.deepEqual([...pixels.slice(12)], [255, 59, 31, 255, 255, 59, 31, 255]);
});

test('Abschaltung hat Vorrang vor kratzendem Lüfter und Staub', () => {
  const a = { watt: 30, st: 'fan', dust: 0.8 };
  assert.equal(sourceState(a, false), 'fanbad');
  assert.equal(sourceState(a, true), 'off');
  assert.equal(sourceState({ ...a, watt: 0 }, false), 'off');
  assert.equal(sourceState({ ...a, st: 'unstable' }, false), 'unstable');
});
