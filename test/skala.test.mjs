import test from 'node:test';
import assert from 'node:assert/strict';
import { skalaFaktor, skalaStufen } from '../src/ui/skala.js';

test('Automatische Anzeige rundet auf Zehntel und bleibt zwischen 1 und 2', () => {
  for (const [hoehe, faktor] of [[600, 1], [768, 1], [806, 1], [807, 1.1], [1080, 1.4], [1440, 1.9], [1536, 2], [2160, 2]]) {
    assert.equal(skalaFaktor(hoehe), faktor, `${hoehe} px`);
  }
});

test('Feste Anzeigenstufen gelten unabhängig von der Fensterhöhe', () => {
  assert.deepEqual(skalaStufen, [80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200]);
  for (const stufe of skalaStufen) assert.equal(skalaFaktor(1440, stufe), stufe / 100);
  for (const ungueltig of [null, 70, 125, 210, '120']) assert.equal(skalaFaktor(1440, ungueltig), 1.9);
});
