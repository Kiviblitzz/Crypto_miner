import test from 'node:test';
import assert from 'node:assert/strict';
import * as audio from '../src/ui/audio.js';

const listener = { x: 0, y: 0, z: 0 };
const source = (id, x, level = 1, state = 'ok') => ({ id, x, y: 0, z: 0, kind: 'rig', level, state });

test('Zwölf Geräte gewinnen nach hörbarem Pegel und Abstand', () => {
  assert.equal(typeof audio.selectSources, 'function');
  const devices = Array.from({ length: 12 }, (_, i) => source(i, i + 1));
  devices.push(source('leise', 0, 0.02), source('fern', 40), source('aus', 0, 1, 'off'), source('still', 0, 0));
  const { near, overflow } = audio.selectSources(devices, listener);
  assert.deepEqual(near.map(({ id }) => id), Array.from({ length: 12 }, (_, i) => i));
  assert.ok(overflow > 0 && overflow < 1);
});

test('Ein Standortwechsel ändert die Auswahl, leere und ausgeschaltete Quellen bleiben still', () => {
  assert.equal(typeof audio.selectSources, 'function');
  const devices = Array.from({ length: 13 }, (_, i) => source(i, 0, 0.5));
  devices.push(source('am Ziel', 15));
  assert.equal(audio.selectSources(devices, listener).near[0].id, 0);
  assert.equal(audio.selectSources(devices, { x: 15, y: 0, z: 0 }).near[0].id, 'am Ziel');
  assert.deepEqual(audio.selectSources([source('aus', 0, 1, 'off')], listener), { near: [], overflow: 0 });
  assert.equal(audio.selectSources(devices.slice(0, 12), listener).overflow, 0);
});

test('Alle sieben Gerätegruppen haben eigene Syntheseparameter', () => {
  assert.equal(typeof audio.sourceProfile, 'function');
  const kinds = ['rig', 'asic', 'rack', 'fan', 'ac', 'container', 'robi'];
  const profiles = kinds.map((kind) => audio.sourceProfile(kind, 'ok'));
  assert.equal(new Set(profiles.map(({ hz }) => hz)).size, kinds.length);
  assert.ok(audio.sourceProfile('asic').hz > audio.sourceProfile('rig').hz);
  assert.ok(audio.sourceProfile('ac').hz < audio.sourceProfile('rig').hz);
});

test('Staub dämpft Höhen, Lüfterschäden kratzen und instabile Geräte setzen aus', () => {
  assert.equal(typeof audio.sourceProfile, 'function');
  const ok = audio.sourceProfile('rig', 'ok'), dusty = audio.sourceProfile('rig', 'dusty');
  assert.ok(dusty.cutoff < ok.cutoff && dusty.gain > ok.gain);
  assert.ok(audio.sourceProfile('rig', 'fanbad').scratch > ok.scratch);
  assert.ok(audio.sourceProfile('rig', 'unstable').drop > ok.drop);
  assert.equal(audio.sourceProfile('rig', 'off').gain, 0);
});

test('Sechs Raumprofile unterscheiden Nachhall und Färbung', () => {
  assert.equal(typeof audio.roomProfile, 'function');
  const profiles = ['bedroom', 'basement', 'workshop', 'warehouse', 'datacenter', 'fjord'].map(audio.roomProfile);
  assert.equal(new Set(profiles.map(({ seconds }) => seconds)).size, 6);
  const [bedroom, basement, , warehouse, , fjord] = profiles;
  assert.ok(bedroom.wet < basement.wet && basement.color > bedroom.color);
  assert.ok(basement.seconds < warehouse.seconds && fjord.wet < warehouse.wet);
});
