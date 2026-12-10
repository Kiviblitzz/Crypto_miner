import test from 'node:test';
import assert from 'node:assert/strict';
import { TIPP, TIPPS, TIPP_PRIO, TIPP_THEMEN } from '../src/data/tipps.js';

const ids = ['kreise', 'schalter', 'kreisvoll', 'einlass', 'staub', 'luefter', 'instabil', 'abschaltung', 'bremse', 'schonfrist', 'ducken', 'tragen'];
const c = {
  g: { knows: () => false },
  s: { day: 16000, flags: { opsGrace: 16014 }, stats: {} }, did: {},
  kreise: [{ i: 0, name: 'A', r: 1.2 }, { i: 1, name: 'B', r: 0.4, tripped: true }],
  geraete: 3, kreisvoll: 0, einlassMax: 33, staubMax: 0.6,
  stufenZustand: new Set(['fan', 'unstable']), offen: (kind) => kind === 'hot',
  unten: true, tragbar: true, taste: () => true, has: (aktion) => aktion === 'heat' || aktion === 'company',
  load: { id: 'werkstatt', kw: 24, cap: 25 }, walletShown: true, lossShown: true,
  facIn: () => 'In der Werkstatt', bude: 'Meine Bude', num: (v, d) => v.toFixed(d).replace('.', ','),
  k: (aktion) => `<kbd>${aktion}</kbd>`, datum: () => '01.01.2014',
};

test('Staubtipp erklärt Handarbeit und ganzes Rack je nach Druckluft-Fähigkeit', () => {
  const mitDruckluft = { ...c, g: { knows: id => id === 'druckluft' } };
  for (const feld of ['text', 'hilfe']) {
    assert.match(TIPP.staub[feld](c), /einen Einschub/);
    assert.match(TIPP.staub[feld](mitDruckluft), /Rack.*am Stück/);
  }
});

const kurzeTipps = new Set([...ids, 'zahlen', 'anschluss', 'standorte',
  ...TIPPS.filter(t => t.thema === 'strom' || t.thema === 'betrieb').map(t => t.id)]);
for (const id of kurzeTipps) {
  test(`Betriebstipp ${id} hat alle Felder und kurze Texte`, () => {
    const t = TIPP[id];
    assert.ok(t, 'Tipp vorhanden');
    assert.equal(t.id, id);
    assert.ok(TIPP_THEMEN.some(([thema]) => thema === t.thema));
    assert.equal(TIPP_PRIO.filter((key) => key === id).length, 1);
    assert.ok(t.titel);
    assert.ok(Number.isFinite(t.halten) && t.halten > 0);
    for (const feld of ['text', 'wann']) assert.equal(typeof t[feld], 'function', feld);
    const satz = new Intl.Segmenter('de', { granularity: 'sentence' });
    for (const ctx of [c, { ...c, has: () => false, lossShown: false }]) {
      for (const variante of [t.text, t.hilfe || t.text]) {
        const text = variante(ctx).replace(/<[^>]*>/g, '');
        assert.ok(text.length > 0 && text.length <= 160, text);
        assert.ok([...satz.segment(text)].length <= 2, text);
      }
    }
    assert.doesNotThrow(() => t.wann({ s: {} }));
    assert.doesNotThrow(() => t.kennt?.({ s: {} }));
  });
}

test('Stromkreis am Limit warnt nur über 100 % bei eingelegtem Schalter', () => {
  const [a] = c.kreise;
  assert.ok(TIPP.kreisvoll.wann(c));
  assert.equal(TIPP.kreisvoll.halten, 1, 'Warnung bei der ersten passenden Prüfung');
  assert.ok(!TIPP.kreisvoll.wann({ ...c, kreise: [{ ...a, r: 1 }] }));
  assert.ok(!TIPP.kreisvoll.wann({ ...c, kreise: [{ ...a, tripped: true }] }));
  assert.ok(!TIPP.kreisvoll.wann({ ...c, kreisvoll: null }));
});

test('Hitzestopp steht bei Strom & Hitze und der Schaltertipp nennt den Kreis', () => {
  assert.equal(TIPP.abschaltung.thema, 'strom');
  assert.match(TIPP.schalter.text(c), /Schalter B raus/);
  assert.match(TIPP.anschluss.hilfe(c), /Hauptsicherung raus/);
});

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

test('Standort-Tipp bleibt auch mit freier Karte kurz', () => {
  const text = TIPP.standorte.text({ ...c, has: (aktion) => aktion === 'map' }).replace(/<[^>]*>/g, '');
  assert.ok(text.length <= 105, text);
  assert.match(text, /map/);
});
