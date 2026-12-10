import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { conditionAfter } from '../src/sim/zustand.js';

test('365 Betriebstage – saubere, kühle Farm und vernachlässigter Keller', () => {
  let clean = { dust: 0, hp: 100 }, dirty = { ...clean };
  for (let d = 1; d <= 365; d++) {
    clean = conditionAfter(clean, 29 + 6 * clean.dust ** 2, 1, 1, 1);
    if (d % 30 === 0) clean.dust = 0;
    dirty = conditionAfter(dirty, 38 + 6 * dirty.dust ** 2, 1.4, 1, 1);
  }
  assert.ok(Math.abs(clean.hp - 92.7) < 0.001);
  assert.ok(clean.dust < 0.03); assert.equal(dirty.dust, 1); assert.ok(dirty.hp < 65);
});
function workshop() {
  const g = new Game(); g.s.chapter = 2; g.s.unlocked.push('werkstatt'); g.s.opsHours = 0;
  const o = g.addObject('werkstatt', 's3', 4.25, 4.25, 0, null, true);
  o.mode = 'on'; g.s.cash = 100000; g.dayUpdate(true); return [g, o];
}
test('Zustandsstufen, Druckluft, Lüftertausch, Wartung und Reparatur', () => {
  const [g, o] = workshop(), read = () => g.summary.werkstatt.per.get(o.uid);
  const h = read().units[0].h; o.hp = 19; o.dust = 1; g.dayUpdate(true);
  assert.equal(read().st, 'unstable'); assert.equal(read().tDev, read().tIn + 9);
  assert.ok(Math.abs(read().units[0].h / h - 0.85) < 1e-8);
  const xp = g.s.sk.ep; assert.ok(g.cleanDevice(o.uid)); assert.equal(o.dust, 0); assert.ok(g.s.sk.ep > xp);
  assert.equal(g.cleanDevice(o.uid), false);
  assert.equal(g.replaceFan(o.uid, { ok: true }), false);
  g.s.sk.known.lueftertausch = g.s.day;
  assert.equal(g.replaceFan(o.uid, { ok: false }), false);
  assert.ok(g.repairSelf(o.uid, { kind: 'luefter', ok: true })); assert.equal(o.hp, 70);
  g.s.sk.known.wartung = g.s.day; assert.ok(g.service(o.uid)); assert.equal(o.hp, 100);
  o.hp = 0.0001; g.opsStep(1); assert.ok(o.broken);
  assert.ok(g.repair(o.uid)); assert.equal(o.hp, 85); assert.ok(!o.broken);
});
test('Alter Spielstand erhält genau eine Nachricht und 14 Tage Schonfrist', () => {
  const [g, o] = workshop(), s = structuredClone(g.s); delete s.opsVersion;
  delete s.fac.werkstatt.objects[0].dust; delete s.fac.werkstatt.objects[0].hp;
  const originalDay = s.day; assert.ok(g.load(s)); const old = g.findObj(o.uid);
  assert.equal(old.dust, 0.2); assert.equal(old.hp, 90); assert.equal(g.s.flags.opsGrace, originalDay + 14);
  for (let i = 0; i < 14; i++) g.advanceDay();
  assert.equal(old.hp, 90); assert.equal(old.dust, 0.2);
  g.opsStep(1); assert.ok(old.hp < 90); assert.ok(old.dust > 0.2);
  assert.ok(g.load(JSON.stringify(g.s))); assert.equal(g.s.flags.opsGrace, originalDay + 14);
  assert.equal(g.s.messages.filter((m) => m.id === 'opsDeniz').length, 1);
});
test('Robi putzt ab Werkstatt mit seinem Fahrtenbudget', () => {
  const [g, o] = workshop(); const bot = g.addObject('werkstatt', 'robi', 1, 1, 0, null, true);
  const batch = [o]; for (let i = 0; i < g.roboJobs(bot) + 1; i++) batch.push(g.addObject('werkstatt', 's3', 2, 2, 0, null, true));
  batch.forEach((v) => { v.dust = 1; }); g.robotDay();
  assert.ok(batch.every((v) => v.dust === 1));
  g.s.sk.known.robo_putzt = g.s.day; g.robotDay();
  assert.equal(batch.filter((v) => !v.dust).length, g.roboJobs(bot));
});
test('Schonfrist schützt auch einen überlasteten Anschluss und einen heißen Einlass', () => {
  const [g, o] = workshop(), s = g.s; s.flags.opsGrace = s.day + 14;
  s.mods.push({ key: 'cap', mult: 0.001, fac: 'werkstatt', until: s.day + 30 });
  s.mods.push({ key: 'cool', mult: 0.001, fac: 'werkstatt', until: s.day + 30 });
  g.dayUpdate(true); assert.ok(!g.summary.werkstatt.tripped);
  g.opsStep(23); assert.equal(s.inc.length, 0); assert.equal(o.hp, 100);
});
test('Reparatur im Minispiel setzt auch den Halterzustand auf 85', () => {
  const [g] = workshop(); const rack = g.addObject('werkstatt', 'rack', 4, 2, 0, null, true);
  rack.items = [{ id: 's3', b: 1 }, { id: 's3', b: 1 }]; rack.hp = 0; rack.broken = true;
  g.s.sk.known.hashboard = g.s.day;
  assert.ok(g.repairSelf(rack.uid, { ok: true })); assert.equal(rack.hp, 85);
  assert.equal(rack.broken, false); assert.equal(rack.items.filter((it) => it.b).length, 1);
});

test('365 Tagesabschlüsse – monatlich geputzt läuft der Miner, heiß und verstaubt fällt er aus', (t) => {
  let seed;
  t.mock.method(Math, 'random', () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296));
  for (const dirty of [false, true]) {
    seed = 404;
    const [g, o] = workshop(); g.s.cash = 1e6;
    if (dirty) {
      // Bei 340 W liefert diese Raumkühlung zum Start einen Einlass von 38 °C.
      o.dust = 1; g.s.mods.push({ key: 'cool', fac: 'werkstatt', mult: 0.048, until: g.s.day + 370 });
    }
    g.dayUpdate(true);
    const inlet = g.summary.werkstatt.per.get(o.uid).tIn;
    assert.ok(dirty ? Math.abs(inlet - 38) < 1 : inlet < 30);
    for (let d = 1; d <= 365; d++) {
      g.advanceDay(); if (!dirty && d % 30 === 0) g.cleanDevice(o.uid);
    }
    assert.equal(o.broken, dirty);
    assert.equal(g.s.stats.failures || 0, dirty ? 1 : 0);
    if (dirty) assert.ok(g.s.stats.incidents.hot > 0);
    else assert.ok(o.hp > 92 && o.dust < 0.03);
  }
});
