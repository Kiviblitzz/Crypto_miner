import test from 'node:test';
import assert from 'node:assert/strict';
import { TIPP, TIPP_PRIO, TIPP_THEMEN } from '../src/data/tipps.js';

const ids = ['kreise', 'schalter', 'kreisvoll', 'einlass', 'staub', 'luefter', 'instabil', 'abschaltung', 'bremse', 'schonfrist', 'ducken', 'tragen'];
const c = {
  g: { knows: () => false },
  s: { day: 16000, flags: { opsGrace: 16014 }, stats: {} }, did: {},
  kreise: [{ i: 0, r: 1.2 }, { i: 1, r: 0.4, tripped: true }],
  geraete: 3, kreisvoll: 0, einlassMax: 33, staubMax: 0.6,
  stufenZustand: new Set(['fan', 'unstable']), offen: (kind) => kind === 'hot',
  unten: true, tragbar: true, taste: () => true, has: (aktion) => aktion === 'heat',
  k: (aktion) => `<kbd>${aktion}</kbd>`, datum: () => '01.01.2014',
};

test('Staubtipp erklärt Handarbeit und ganzes Rack je nach Druckluft-Fähigkeit', () => {
  const mitDruckluft = { ...c, g: { knows: id => id === 'druckluft' } };
  for (const feld of ['text', 'hilfe']) {
    assert.match(TIPP.staub[feld](c), /einen Einschub/);
    assert.match(TIPP.staub[feld](mitDruckluft), /Rack.*am Stück/);
  }
});

for (const id of ids) {
  test(`Betriebstipp ${id} hat alle Felder und kurze Texte`, () => {
    const t = TIPP[id];
    assert.ok(t, 'Tipp vorhanden');
    assert.equal(t.id, id);
    assert.ok(TIPP_THEMEN.some(([thema]) => thema === t.thema));
    assert.equal(TIPP_PRIO.filter((key) => key === id).length, 1);
    assert.ok(t.titel);
    assert.ok(Number.isFinite(t.halten) && t.halten > 0);
    for (const feld of ['text', 'wann', 'kennt', 'hilfe']) assert.equal(typeof t[feld], 'function', feld);
    for (const feld of ['text', 'hilfe']) {
      const text = t[feld](c).replace(/<[^>]*>/g, '');
      assert.ok(text.length > 0 && text.length <= 240, text);
      assert.ok((text.match(/[.!?](?=\s|$)/g) || []).length <= 3, text);
    }
    assert.doesNotThrow(() => t.wann({ s: {} }));
    assert.doesNotThrow(() => t.kennt({ s: {} }));
  });
}

test('Betriebstipps reagieren auf ihre jeweilige Situation', () => {
  for (const id of ids) assert.ok(TIPP[id].wann({ ...c, did: { braked: 1 }, offen: () => id === 'abschaltung' }), id);
  assert.ok(!TIPP.kreise.wann({ ...c, geraete: 2 }));
  assert.ok(!TIPP.kreise.wann({ ...c, kreise: c.kreise.slice(0, 1) }));
  assert.ok(!TIPP.einlass.wann({ ...c, einlassMax: 32 }));
  assert.ok(!TIPP.einlass.wann(c), 'Bei einer Abschaltung erklärt deren Karte die Luftführung');
  assert.ok(!TIPP.staub.wann({ ...c, staubMax: 0.4 }));
  assert.ok(!TIPP.bremse.wann(c));
  assert.ok(!TIPP.schonfrist.wann({ s: { day: 16014, flags: { opsGrace: 16014 } } }));
  assert.match(TIPP.einlass.text(c), /<kbd>heat<\/kbd>/);
  assert.match(TIPP.staub.text(c), /<kbd>use<\/kbd>/);
});

test('Schalter, Ducken, Tragen und Wartung gelten nach dem ersten Handgriff als bekannt', () => {
  const geuebt = { s: {}, did: { resetBreaker: 1, crouch: 1, carry: 1 }, gewartet: true };
  assert.ok(TIPP.schalter.kennt(geuebt));
  assert.ok(TIPP.ducken.kennt(geuebt));
  assert.ok(TIPP.tragen.kennt(geuebt));
  assert.ok(TIPP.instabil.kennt(geuebt));
});

test('Tragen bleibt ohne belegte Aktion aus Karte und Hilfe', () => {
  const ohneTaste = { ...c, taste: () => false, k: () => assert.fail('fehlende Trageaktion abgefragt') };
  assert.equal(TIPP.tragen.wann(ohneTaste), false);
  assert.equal(TIPP.tragen.text(ohneTaste), '');
  assert.equal(TIPP.tragen.hilfe(ohneTaste), '');
  assert.equal(TIPP.tragen.wann({ ...c, lesson: 'speed2' }), false);
});
