import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as rooms from '../src/world/rooms.js';

const standorte = {
  kinder: 'baueKinder',
  keller: 'baueKeller',
  werkstatt: 'baueWerkstatt',
  halle: 'baueHalle',
  rz: 'baueRZ',
  fjord: 'baueFjord',
};

for (const [datei, name] of Object.entries(standorte)) {
  test(`${datei} exportiert seine eigene Bau-Funktion`, async () => {
    const modul = await import(`../src/world/raeume/${datei}.js`);
    assert.equal(typeof modul[name], 'function');
  });
}

test('rooms.js behält die öffentliche Schnittstelle', () => {
  assert.deepEqual(Object.keys(rooms).sort(), ['buildDustyClutter', 'buildOutside', 'buildRoom', 'nightGround', 'nightMats']);
  for (const name of ['buildRoom', 'buildOutside', 'buildDustyClutter']) assert.equal(typeof rooms[name], 'function');
  assert.ok(Array.isArray(rooms.nightMats) && Array.isArray(rooms.nightGround));
});

test('rooms.js delegiert ohne Standort-Zweige und bleibt unter 150 Zeilen', async () => {
  const quelle = await readFile(new URL('../src/world/rooms.js', import.meta.url), 'utf8');
  assert.ok(quelle.trimEnd().split('\n').length < 150);
  assert.doesNotMatch(quelle.replace(/\/\/[^\n]*/g, ''), /\b(?:if|switch)\s*\(|\?(?![?.])/);
});
