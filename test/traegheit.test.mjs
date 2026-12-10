import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { heatThrottle, inletCell } from '../src/sim/thermik.js';

function keller(speed = 1) {
  const g = new Game(), s = g.s;
  s.speed = speed; s.opsHours = 12; s.frac = 0.5;
  s.current = 'keller'; s.unlocked.push('keller');
  s.fac.keller.power = 1;
  s.fac.keller.objects = [1.25, 3.25, 5.25].map(x => ({
    uid: s.nextUid++, type: 's9', mode: 'off', coin: 'BTC', x, z: 2.25, rot: 0,
  }));
  g.dayUpdate(true); return g;
}
function schalten(g, mode) {
  for (const o of g.s.fac.keller.objects) o.mode = mode;
  g.dayUpdate(true);
}
const nah = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} / ${b}`);
const geraet = g => g.summary.keller.per.get(g.s.fac.keller.objects[0].uid);

for (const speed of [1, 2]) test(`Drei S9 heizen Raum, Boden und Einlass stetig auf (Tempostufe ${speed})`, t => {
  const g = keller(speed), start = g.summary.keller.temp;
  g.s.flags.opsGrace = g.s.day + 1;
  schalten(g, 'on');
  const ziel = g.summary.keller.tempTarget;
  assert.ok(ziel > start + 10);
  assert.equal(g.summary.keller.temp, start);
  const o = g.s.fac.keller.objects[0], i = inletCell(g.thermalField('keller'), o);
  const loesen = t.mock.method(g, 'fieldFor');
  for (let m = 1; m <= 40; m++) {
    const alt = g.summary.keller.temp, einlass = geraet(g).tIn, feld = g.thermalField('keller');
    const zelle = feld.dT[i];
    g.opsStep(1 / 60);
    const sm = g.summary.keller, neu = g.thermalField('keller');
    assert.ok(sm.temp > alt && sm.temp <= ziel);
    assert.ok(neu !== feld && neu.dT[i] > zelle);
    assert.ok(geraet(g).tIn > einlass && geraet(g).tIn < sm.ambient + neu.dT[i]);
    if (m === 1) assert.ok(sm.temp - start <= (ziel - start) / 4);
  }
  assert.ok(g.summary.keller.temp - start >= (ziel - start) * 0.95);
  assert.equal(loesen.mock.callCount(), 0);
  const warm = g.summary.keller.temp, chip = g.devTemp(o.uid);
  schalten(g, 'off'); assert.equal(g.summary.keller.temp, warm);
  assert.equal(g.devTemp(o.uid), chip);
  g.opsStep(1 / 60);
  assert.ok(g.summary.keller.temp < warm && g.summary.keller.temp > start);
  g.opsStep(6);
  assert.equal(g.summary.keller.temp, start);
  assert.equal(geraet(g).tDev, geraet(g).tDevTarget);
  assert.ok(g.thermalField('keller').dT.every(t => t === 0));
});

test('In Halle und RZ heizt die Raumluft langsamer auf als im Keller', () => {
  for (const [id, tau] of [['halle', 20], ['rz', 25]]) {
    const g = keller(2), s = g.s;
    s.unlocked.push(id); s.current = id; g.dayUpdate(true);
    const start = g.summary[id].temp;
    const o = g.addObject(id, 's9', 4, 4, 0, null, true);
    o.mode = 'on'; g.dayUpdate(true);
    const weg = g.summary[id].tempTarget - start;
    assert.ok(weg > 0);
    g.opsStep(10 / 60);
    const anteil = (g.summary[id].temp - start) / weg;
    assert.ok(anteil > 0.30 && anteil < 0.40);
    g.opsStep((4 * tau - 10) / 60);
    assert.ok((g.summary[id].temp - start) / weg >= 0.95);
  }
});

test('60 Teilbilder und ein Schritt ergeben dieselben Raum-, Raster- und Gerätetemperaturen', () => {
  const a = keller(), b = keller();
  for (const g of [a, b]) schalten(g, 'on');
  for (let i = 0; i < 60; i++) a.opsStep(1 / 600);
  b.opsStep(0.1);
  nah(a.summary.keller.temp, b.facSummary('keller').temp);
  nah(geraet(a).tDev, geraet(b).tDev);
  assert.ok(geraet(b).tDev < geraet(b).tDevTarget);
  const fa = a.thermalField('keller'), fb = b.thermalField('keller');
  fa.dT.forEach((v, i) => nah(v, fb.dT[i]));
});

test('Pause, Standortwechsel und Zurücklegen des Schalters behalten die Restwärme', () => {
  const g = keller(); schalten(g, 'on'); g.opsStep(0.1);
  const mid = g.summary.keller.temp;
  assert.ok(mid < g.summary.keller.tempTarget);
  g.s.speed = 0; g.s.current = 'kinder'; g.dayUpdate(true); g.opsStep(0);
  g.s.current = 'keller'; g.dayUpdate(true);
  assert.equal(g.summary.keller.temp, mid);
  const breaker = g.s.fac.keller.breakers[0];
  breaker.tripped = true; g.refreshOpsSites(['keller']);
  const chip = geraet(g).tDev;
  assert.equal(g.summary.keller.temp, mid);
  assert.ok(g.resetBreaker('keller', 0));
  assert.equal(geraet(g).tDev, chip); assert.equal(g.summary.keller.temp, mid);
});

test('Laden startet am Gleichgewicht, der erste Zeitschritt hält die Temperatur', () => {
  const g = keller(); schalten(g, 'on'); g.opsStep(0.05);
  const ziel = g.summary.keller.tempTarget;
  assert.ok(g.summary.keller.temp < ziel);
  assert.ok(g.load(JSON.stringify(g.s)));
  assert.equal(g.summary.keller.temp, ziel);
  assert.equal(geraet(g).tIn, geraet(g).tInTarget);
  g.opsStep(1 / 3600); nah(g.summary.keller.temp, ziel);
});

test('Rechtzeitig ausschalten verhindert Drosselung, Hitze-Abschaltung und Alarm', () => {
  for (const eingriff of [true, false]) {
    const g = keller(), s = g.s, alarms = [];
    s.chapter = 1;
    s.mods.push({ key: 'cool', fac: 'keller', mult: 0.65, until: s.day + 1 });
    g.on('incident', e => { if (e.kind === 'hot') alarms.push(e); });
    schalten(g, 'on');
    assert.ok(geraet(g).tDevTarget > 46);
    g.opsStep(1 / 60); assert.equal(geraet(g).thr, 1);
    nah(s.fac.keller.objects[0].hp, 100 - 0.02 / 1440);
    const h = geraet(g).units[0].h;
    if (eingriff) schalten(g, 'off');
    let gedrosselt = false;
    for (let i = 0; i < 45 && !alarms.length; i++) {
      g.opsStep(1 / 60);
      const a = geraet(g);
      if (a.units.length && a.thr < 1) {
        nah(a.thr, heatThrottle(g.devTemp(s.fac.keller.objects[0].uid)));
        nah(a.units[0].h / h, a.thr);
        gedrosselt = true;
      }
    }
    assert.equal(gedrosselt, !eingriff);
    assert.equal(alarms.length > 0, !eingriff);
    assert.equal(s.fac.keller.objects.some(o => o.hotOff), !eingriff);
  }
});

test('Auch der Abschaltzeitpunkt und die Restwärme sind vom Bildtakt unabhängig', () => {
  const a = keller(2), b = keller(2);
  for (const g of [a, b]) {
    g.s.mods.push({ key: 'cool', fac: 'keller', mult: 0.65, until: g.s.day + 1 });
    schalten(g, 'on');
  }
  for (let i = 0; i < 60; i++) a.opsStep(0.5 / 60);
  b.opsStep(0.5);
  const stopps = g => g.s.inc.filter(e => e.kind === 'hot');
  assert.ok(stopps(a).length);
  assert.equal(stopps(a).length, stopps(b).length);
  stopps(a).forEach((e, i) => nah(e.hour, stopps(b)[i].hour));
  nah(a.summary.keller.temp, b.summary.keller.temp);
  nah(geraet(a).tDev, geraet(b).tDev);
});

test('Eine Stunde bei 60× folgt derselben Kurve in einem oder sechzig Schritten', () => {
  const a = keller(2), b = keller(2);
  for (const g of [a, b]) { g.s.flags.opsGrace = g.s.day + 1; schalten(g, 'on'); }
  for (let i = 0; i < 60; i++) a.opsStep(1 / 60);
  b.opsStep(1);
  nah(a.summary.keller.temp, b.summary.keller.temp);
  nah(geraet(a).tDev, geraet(b).tDev);
  for (let i = 0; i < 60; i++) a.opsStep(1 / 60);
  b.opsStep(1);
  for (const g of [a, b]) {
    assert.equal(g.summary.keller.temp, g.summary.keller.tempTarget);
    assert.equal(geraet(g).tDev, geraet(g).tDevTarget);
    assert.equal(g.thermalField('keller'), g.summary.keller.fieldTarget);
  }
});

test('Auch bei wachsender Staubschicht bleibt die Wärmekurve bildratenunabhängig', () => {
  const a = keller(), b = keller();
  for (const g of [a, b]) {
    g.s.chapter = 1;
    g.s.mods.push({ key: 'cool', fac: 'keller', mult: 4, until: g.s.day + 1 });
    for (const o of g.s.fac.keller.objects) o.dust = 0.8;
    schalten(g, 'on');
  }
  for (let i = 0; i < 60; i++) a.opsStep(1 / 60);
  b.opsStep(1);
  nah(a.summary.keller.temp, b.summary.keller.temp);
  nah(geraet(a).tDev, geraet(b).tDev);
});

test('Stunden- und Tagestempo erreichen das Gleichgewicht auch bei kurzen Bildschritten', () => {
  for (const speed of [3, 5]) {
    const g = keller(); schalten(g, 'on'); g.s.flags.opsGrace = g.s.day + 1;
    g.opsStep(0.01); g.s.speed = speed;
    const sm = g.summary.keller, a = geraet(g);
    g.opsStep(0.01);
    assert.equal(sm.temp, sm.tempTarget); assert.equal(sm.field, sm.fieldTarget);
    assert.equal(a.tDev, a.tDevTarget); assert.equal(a.thr, heatThrottle(a.tDev));
    assert.ok(a.thr < 1);
  }
});

test('Zwei Minuten Gerätezeit bei unveränderter Raumluft, ohne neue Feldberechnung', t => {
  const g = keller(), o = g.s.fac.keller.objects[0], vorher = geraet(g).tDev;
  o.dust = 1; g.dayUpdate(true);
  assert.equal(geraet(g).tDev, vorher); nah(geraet(g).tDevTarget, vorher + 6);
  const loesen = t.mock.method(g, 'fieldFor');
  for (let i = 0; i < 120; i++) g.opsStep(1 / 3600);
  nah(geraet(g).tDev - vorher, 3.792723353);
  assert.equal(loesen.mock.callCount(), 0);
});

test('Mitternacht erhält die Restwärme, ein übersprungener Tag endet am Gleichgewicht', () => {
  const g = keller(); g.s.opsHours = 24 - 1 / 60; schalten(g, 'on');
  g.opsStep(1 / 60); const vor = g.summary.keller.temp;
  assert.ok(vor < g.summary.keller.tempTarget);
  g.advanceDay(); nah(g.summary.keller.temp, vor);
  g.advanceDay(); assert.equal(g.summary.keller.temp, g.summary.keller.tempTarget);
  assert.equal(geraet(g).tDev, geraet(g).tDevTarget);
});

test('Ein versetzter Miner bringt seine Temperatur mit, die Prognose erwärmt keinen Standort', () => {
  const g = keller(), s = g.s, o = s.fac.keller.objects[0];
  s.unlocked.push('werkstatt'); s.cash = 100000;
  schalten(g, 'on'); g.opsStep(0.2);
  const chip = g.devTemp(o.uid), raum = g.summary.keller.temp;
  const feld = g.thermalField('keller');
  g.facSummary('keller', s.day + 3);
  assert.equal(g.thermalField('keller'), feld);
  assert.ok(g.moveObject(o.uid, 'werkstatt'));
  assert.equal(g.devTemp(o.uid), chip); assert.equal(g.summary.keller.temp, raum);
  g.opsStep(1 / 60); assert.ok(g.devTemp(o.uid) < chip);
});
