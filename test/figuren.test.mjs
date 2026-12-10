import test from 'node:test';
import assert from 'node:assert/strict';
import { figurClip, figurVariante, figurImBild } from '../src/world/figuren.js';

test('Figur wählt Stand, Arbeit, Gang und einmalige Begrüßung', () => {
  assert.equal(figurClip({}), 'idle');
  assert.equal(figurClip({ work: true }), 'work');
  assert.equal(figurClip({ work: true, speed: 1.2 }), 'walk');
  assert.equal(figurClip({ work: true, speed: 1.2, wave: true }), 'wave');
  assert.equal(figurClip({ work: true }), 'work');
});

test('Niedrige Grafik verwendet nur Stand und Arbeit', () => {
  assert.equal(figurClip({ low: true, speed: 1.2, wave: true }), 'idle');
  assert.equal(figurClip({ low: true, work: true, wave: true }), 'work');
});

test('Farbvarianten unterscheiden Weste, Haut und Haare', () => {
  const key = figurVariante(0x123456, 0xabcdef, 0x222222);
  assert.equal(figurVariante(0x123456, 0xabcdef, 0x222222), key);
  assert.notEqual(figurVariante(0x654321, 0xabcdef, 0x222222), key);
  assert.notEqual(figurVariante(0x123456, 0xfedcba, 0x222222), key);
  assert.notEqual(figurVariante(0x123456, 0xabcdef, 0x333333), key);
});

test('Mixer läuft nur unter 25 Metern und im Kamerabild', () => {
  assert.equal(figurImBild(24.99 ** 2, true), true);
  assert.equal(figurImBild(25 ** 2, true), false);
  assert.equal(figurImBild(25.01 ** 2, true), false);
  assert.equal(figurImBild(2 ** 2, false), false);
});
