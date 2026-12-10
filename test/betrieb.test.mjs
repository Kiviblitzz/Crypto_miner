import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { SaveStore } from '../src/sim/saves.js';

function loadedCellar() {
  const g = new Game(), s = g.s; s.frac = 0; s.opsHours = 0;
  s.current = 'keller'; s.unlocked.push('keller'); s.flags.miningStarted = true;
  s.mods.push({ key: 'cool', fac: 'keller', mult: 10, until: s.day + 30 });
  // Kreis A ist überlastet, der Hauptanschluss hat noch Luft.
  for (const [type, x] of [['s19', 1], ['s3', 2], ['s3', 2.5]]) {
    g.addObject('keller', type, x, 2, 0, null, true).mode = 'on';
  }
  g.dayUpdate(true); return g;
}
test('Schalter bleibt bis zum Handgriff offen, Hausmeister braucht sechs Stunden', () => {
  const g = loadedCellar(), s = g.s, events = [];
  g.on('incident', (e) => events.push(e)); g.opsStep(5);
  const b = s.fac.keller.breakers[0]; assert.ok(b.tripped);
  assert.ok(events.some((e) => e.kind === 'breaker' && e.open));
  g.opsStep(6); assert.ok(b.tripped);
  s.current = 'kinder'; g.opsStep(5); assert.ok(b.tripped);
  g.opsStep(1); assert.equal(b.tripped, false);
  assert.equal(s.inc.find((e) => e.kind === 'breaker').open, false);
});
test('Lastwächter entlastet den Kreis und legt vorhandene Schalter zurück', () => {
  const g = loadedCellar(), f = g.s.fac.keller; g.addObject('keller', 'lastwaechter', 3, 3, 0, null, true);
  assert.ok(g.summary.keller.circuits[0].r <= 1.13);
  g.opsStep(5); assert.equal(f.breakers[0].tripped, false);
  f.breakers[0].tripped = true; g.dayUpdate(true); g.opsStep(1);
  assert.equal(f.breakers[0].tripped, false); assert.ok(g.summary.keller.watt > 0);
});
test('Tagesabschluss ergänzt Stunden genau einmal, auch nach Speichern mitten am Tag', () => {
  const g = loadedCellar(); g.opsStep(1.5);
  const text = JSON.stringify(g.s), copy = new Game(); assert.ok(copy.load(text));
  const events = []; copy.on('incident', (e) => events.push(e));
  copy.opsStep(22.5); copy.advanceDay(); g.advanceDay();
  assert.equal(copy.s.opsHours, 0); assert.equal(g.s.opsHours, 0);
  assert.deepEqual(copy.s.fac.keller.breakers, g.s.fac.keller.breakers);
  assert.deepEqual(copy.s.inc, g.s.inc);
  assert.equal(events.filter((e) => e.kind === 'breaker').length, 1);
});
test('Selbstabschaltung ab 46 Grad, Wiederanlauf nach zwei kühlen Stunden', () => {
  const g = new Game(); g.s.opsHours = 0; g.s.unlocked.push('werkstatt'); g.s.fac.werkstatt.power = 2;
  const o = g.addObject('werkstatt', 'rack', 3, 3, 0, null, true);
  const rear = g.addObject('werkstatt', 'rack', 3, 5, 0, null, true);
  for (const rack of [o, rear]) { rack.items = Array.from({ length: 6 }, () => ({ id: 's9' })); rack.mode = 'on'; }
  o.dust = 1; g.s.opsHours = 14; g.dayUpdate(true);
  g.opsStep(1); assert.ok(o.hotOff); assert.equal(g.summary.werkstatt.per.get(o.uid).watt, 0);
  rear.mode = 'off'; g.dayUpdate(true); g.opsStep(1); assert.ok(o.hotOff);
  g.opsStep(1); assert.ok(!o.hotOff); assert.ok(g.summary.werkstatt.watt > 0);
});
test('Startwohnung mit laufendem PC bleibt 30 Tage ohne Vorfall', () => {
  const g = new Game(); g.startTutor(); g.readLetter('deniz'); g.readLetter('papa');
  for (const k of Object.keys(g.s.loose)) g.pickUp(k);
  for (const k of ['mobo', 'cpu', 'psu']) g.installLoose(1, k);
  assert.ok(g.startMining(1)); for (let d = 0; d < 30; d++) g.advanceDay();
  assert.equal(g.s.inc.length, 0);
});

test('Aufträge zählen den ganzen Tag, auch nach Zurücklegen oder Umstellen', () => {
  const g = loadedCellar(), j = { site: 'keller', kind: 'noTrip' };
  g.opsStep(5); assert.ok(g.resetBreaker('keller', 0));
  assert.equal(g.jobDayOk(j), false);
  const { tMax } = g.summary.keller;
  assert.equal(g.jobDayOk({ site: 'keller', kind: 'cool', arg: tMax - 0.1 }), false);
  const o = g.s.fac.keller.objects[0]; g.s.chapter = 2; o.hp = 0.0001; g.opsStep(1);
  assert.ok(o.broken); g.s.cash = 1e6; assert.ok(g.repair(o.uid));
  assert.equal(g.jobDayOk({ site: 'keller', kind: 'intact' }), false);
});
test('Ertrag und Strom vor dem Auslösen bleiben beim Tagesabschluss erhalten', () => {
  const g = loadedCellar(), rate = g.dayRates(), kw = g.summary.keller.watt / 1000;
  g.advanceDay();
  const at = g.s.inc.find((e) => e.kind === 'breaker').hour;
  assert.ok(at >= 2 && at <= 6);
  assert.ok(Math.abs(g.s.bills.acc.fac.keller.kwh - kw * at) < 1e-6);
  assert.ok(Math.abs(g.s.stats.coins.BTC - rate.r.BTC * at / 24) < 1e-6);
});

test('Vorfall bleibt über Laden offen und schließt genau einmal am Schalter', () => {
  const g = loadedCellar(); g.opsStep(5);
  const files = new Map(), copy = new Game();
  g.store = new SaveStore({ platform: {
    read: (name) => files.get(name) ?? null,
    write(name, data) { files.set(name, data); return true; },
  } });
  assert.ok(g.save('manuell'));
  assert.ok(g.store.loadInto(copy, g.store.cur).ok);
  const e = copy.s.inc.find((v) => v.kind === 'breaker');
  assert.ok(e.open); assert.ok(copy.summary.keller.circuits[e.ck].tripped);
  let count = 0; copy.on('incidentDone', () => count++);
  assert.ok(copy.resetBreaker(e.fac, e.ck)); assert.equal(copy.resetBreaker(e.fac, e.ck), false);
  assert.equal(e.open, false); assert.equal(count, 1);
});
test('Ein direkter Betriebsaufruf verliert am Tageswechsel keine Stunden', () => {
  const g = loadedCellar(), day = g.s.day; g.s.opsHours = 22;
  g.opsStep(5);
  assert.equal(g.s.day, day + 1); assert.equal(g.s.opsHours, 3);
  assert.ok(g.s.fac.keller.breakers[0].tripped);
});
test('Ein verkaufter Miner hinterlässt keinen offenen Gerätemarker', () => {
  const g = loadedCellar(), o = g.s.fac.keller.objects[0]; g.s.chapter = 2;
  o.hp = 40.00001; g.opsStep(1); const e = g.s.inc.find((i) => i.kind === 'fan');
  assert.ok(e?.open); g.removeObject(o.uid); assert.equal(e.open, false);
});
test('Das Vorfallbuch behält höchstens zwanzig Einträge, der Ausfallzähler läuft weiter', () => {
  const g = loadedCellar();
  for (let i = 0; i < 25; i++) {
    g.opsStep(4); assert.ok(g.resetBreaker('keller', 0));
  }
  assert.equal(g.s.inc.length, 20); assert.equal(g.s.stats.incidents.breaker, 25);
  assert.ok(g.s.inc.every((e) => !e.open));
});
