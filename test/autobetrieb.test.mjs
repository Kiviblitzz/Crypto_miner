import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { toDay } from '../src/data/history.js';

function keller(power = 1, speed = 1, datum = '2017-04-28', anzahl = 4) {
  const g = new Game(), s = g.s;
  s.day = toDay(datum); s.speed = speed; s.opsHours = 7; s.frac = 7 / 24;
  s.unlocked.push('keller'); s.current = 'keller'; s.fac.keller.power = power;
  g.dayUpdate(true);
  for (const x of [1.25, 2.25, 3.25, 5.25].slice(0, anzahl)) g.addObject('keller', 's9', x, 2.25, 0, null, true);
  return g;
}
const miner = g => [...g.summary.keller.per.values()];
const laufen = g => miner(g).filter(a => a.watt > 0).length;

for (const speed of [1, 2]) test(`Vier S9 heizen kalt an und pausieren bei 38 °C genau einmal (Tempo ${speed})`, () => {
  const g = keller(1, speed), start = g.summary.keller.temp, alarme = [];
  g.on('incident', e => alarme.push({ ...e, temp: g.summary.keller.temp, aktiv: laufen(g) }));
  assert.ok(start < 20);
  assert.equal(laufen(g), 4);
  assert.equal(g.summary.keller.heatPauseSoon, 2);
  assert.equal(miner(g).filter(a => a.willPause && !a.note && !a.limit).length, 2);
  g.opsStep(1 / 60);
  assert.ok(g.summary.keller.temp > start && g.summary.keller.temp < 38);
  assert.equal(laufen(g), 4);
  const wechsel = [0, 0, 0, 0];
  let vorher = miner(g).map(a => a.watt > 0);
  g.on('objects', id => {
    if (id !== 'keller') return;
    const jetzt = miner(g).map(a => a.watt > 0);
    jetzt.forEach((an, i) => { if (an !== vorher[i]) wechsel[i]++; });
    vorher = jetzt;
  });
  for (let m = 0; m < 120; m++) {
    g.opsStep(1 / 60);
    if (m > 20) assert.ok(g.summary.keller.temp < 38);
  }
  assert.deepEqual(wechsel, [0, 0, 1, 1]);
  assert.equal(g.summary.keller.heatPauseSoon, 0);
  assert.equal(miner(g).filter(a => a.limit === 'heat' && a.note === 'Pausiert: Raum zu heiß').length, 2);
  assert.equal(alarme.length, 1);
  const [e] = alarme;
  assert.deepEqual([e.kind, e.fac, e.count, e.aktiv], ['heatPause', 'keller', 2, 2]);
  assert.ok(e.temp >= 38 && e.temp < 38.05);
  assert.equal(g.incidentNeedsHand(e), false);
  g.dayUpdate(true); assert.equal(laufen(g), 2);
  assert.ok(g.load(JSON.stringify(g.s)));
  assert.equal(laufen(g), 2); assert.equal(g.s.inc.filter(e => e.kind === 'heatPause').length, 1);
});

test('Freigegebene Miner warten bis 35 °C, dann starten sie ohne weiteren Handgriff', () => {
  const g = keller(), f = g.s.fac.keller;
  g.opsStep(0.5);
  assert.equal(laufen(g), 2); assert.ok(g.summary.keller.temp > 35);
  for (const o of f.objects.slice(0, 2)) o.mode = 'off';
  g.dayUpdate(true);
  assert.equal(laufen(g), 0);
  const e = g.s.inc.find(e => e.kind === 'heatPause');
  for (let n = 0; n < 180 && !laufen(g); n++) {
    assert.ok(g.summary.keller.temp > 35);
    g.opsStep(1 / 3600);
  }
  assert.equal(laufen(g), 2); assert.ok(g.summary.keller.temp <= 35);
  assert.equal(e.open, false);
});

test('Am 4,5-kW-Anschluss laufen kalt drei S9 und nur einer pausiert zusätzlich bei Hitze', () => {
  const g = keller(0);
  assert.equal(laufen(g), 3); assert.equal(g.summary.keller.mainTrip, false);
  assert.equal(miner(g).filter(a => a.note === 'Pausiert: Anschluss voll').length, 1);
  assert.equal(g.summary.keller.heatPauseSoon, 1);
  g.opsStep(1);
  assert.equal(laufen(g), 2); assert.equal(g.s.inc.find(e => e.kind === 'heatPause')?.count, 1);
  assert.ok(miner(g).every(a => a.limit !== 'full')); // Jetzt ist am Anschluss wieder Platz für einen S9.
});

test('Jeder neue Eingriff zählt nur die gerade pausierten Geräte', () => {
  const g = keller(), alarme = [];
  g.on('incident', e => alarme.push(e.count));
  g.opsStep(1);
  g.addObject('keller', 's9', 5.25, 3.25, 0, null, true);
  assert.equal(laufen(g), 3); assert.equal(g.summary.keller.heatPauseSoon, 1);
  g.opsStep(1);
  assert.deepEqual(alarme, [2, 1]);
  assert.equal(g.s.inc.filter(e => e.kind === 'heatPause' && e.open).length, 1);
});

test('Im Regal zählt jeder S9 einzeln und bleibt auch unter 35 °C bis zur Planfreigabe aus', () => {
  const g = keller(1, 2, '2017-01-15', 0), s = g.s;
  const o = g.addObject('keller', 'shelf', 1.25, 2.25, 0, null, true);
  s.cash = 100000; assert.equal(g.holderAdd(o.uid, 's9', 4), 4);
  assert.equal(g.summary.keller.heatPauseSoon, 2);
  assert.equal(g.summary.keller.per.get(o.uid).note, '');
  g.opsStep(2);
  assert.ok(g.summary.keller.temp < 35); g.dayUpdate(true);
  assert.equal(g.summary.keller.watt, 2646);
  assert.equal(g.summary.keller.per.get(o.uid).note, 'Teilweise pausiert: Raum zu heiß');
  assert.deepEqual(s.inc.map(e => e.count), [2]);
});

test('„Immer an“ läuft durch, die übrigen Auto-Miner warten auf die gemessene Hitze', () => {
  const g = keller(), o = g.s.fac.keller.objects.at(-1);
  o.mode = 'on'; g.dayUpdate(true);
  assert.equal(laufen(g), 4); assert.ok(!g.summary.keller.per.get(o.uid).willPause);
  g.opsStep(2);
  assert.equal(laufen(g), 2); assert.equal(g.summary.keller.per.get(o.uid).watt, 1323);
  const zweiter = g.s.fac.keller.objects.find(o => g.summary.keller.per.get(o.uid).limit === 'heat');
  zweiter.mode = 'on'; g.dayUpdate(true);
  assert.equal(laufen(g), 3); assert.equal(g.summary.keller.heatPauseSoon, 1);
  g.opsStep(1);
  assert.equal(laufen(g), 2);
  for (const an of [o, zweiter]) assert.equal(g.summary.keller.per.get(an.uid).watt, 1323);
});

test('Stundentempo und übersprungener Tagesrest wenden den Gleichgewichtsplan sofort an', () => {
  for (const sprung of ['stunde', 'tag']) {
    const g = keller();
    assert.equal(laufen(g), 4);
    if (sprung === 'tag') g.advanceDay();
    else { g.s.speed = 3; g.opsStep(1 / 3600); }
    const sm = g.summary.keller;
    assert.equal(laufen(g), 2); assert.equal(sm.watt, 2646);
    assert.equal(sm.temp, sm.tempTarget); assert.equal(sm.heatPauseSoon, 0);
    assert.ok(!g.s.inc.some(e => e.kind === 'heatPause' || e.kind === 'hot'));
  }
});

test('Ein stationärer Schritt über Mitternacht rechnet auch nach Ende eines Kühlereignisses stationär', () => {
  const g = keller(), s = g.s;
  s.opsHours = 23; s.frac = 23 / 24;
  s.mods.push({ key: 'cool', fac: 'keller', mult: 4, until: s.day + 1 });
  g.dayUpdate(true);
  assert.equal(laufen(g), 4); assert.equal(g.summary.keller.heatPauseSoon, 0);
  g.opsStep(2, true);
  assert.equal(s.opsHours, 1); assert.equal(laufen(g), 2);
  assert.equal(g.summary.keller.temp, g.summary.keller.tempTarget);
  assert.ok(!s.inc.some(e => e.kind === 'heatPause' || e.kind === 'hot'));
});
