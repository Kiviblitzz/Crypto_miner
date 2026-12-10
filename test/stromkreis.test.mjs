import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { breakerHeat } from '../src/sim/stromkreis.js';

test('Kennlinie hält 1,1 dauerhaft, löst bei 1,3 nach drei Stunden und bei 1,5 in einer aus', () => {
  for (const [r, hours] of [[1.1, Infinity], [1.3, 3], [1.5, 1], [2.01, 0.1]]) {
    let h = 0, at = Infinity;
    for (let i = 1; i <= 240; i++) { h = breakerHeat(h, r, 0.1); if (h >= 1) { at = i / 10; break; } }
    if (r === 1.3) assert.ok(at >= 2 && at <= 6); else assert.equal(at, hours);
  }
  assert.ok(Math.abs(breakerHeat(0.6, 0.9, 1) - 0.1) < 1e-10); // mit Restwärme zurückgelegt
});
function cellar() {
  const g = new Game(); g.s.unlocked.push('keller'); g.s.current = 'keller';
  for (const x of [1, 2, 3, 5]) {
    const o = g.addObject('keller', 'a6', x, 2.25, 0, null, true); o.mode = 'on';
  }
  g.dayUpdate(true); return g;
}
test('Zonen, Vorschau, Nachbarstecker und ein Kreis in jeder Wohnungsstufe', () => {
  const g = cellar(), o = g.s.fac.keller.objects[0]; g.s.fac.kinder.power = 1;
  assert.equal(g.facSummary('kinder').circuits.length, 1);
  assert.equal(g.circuitOf(o), 0); assert.equal(g.plugInto(o.uid, 2), false);
  const p = g.placeInfo('keller', 'a6', 5, 2, 0);
  assert.equal(p.ck, 1); assert.ok(Math.abs(p.r - 2100 / 2812.5) < 1e-8);
  assert.equal(g.plugInto(o.uid, 1), true); assert.equal(g.circuitOf(o), 1);
  assert.equal(g.summary.keller.circuits[0].watt, 2100);
});
test('Gefallener Kreis ist kalt und stromlos, anderer Kreis schürft weiter', () => {
  const g = cellar(), f = g.s.fac.keller; f.breakers[0].tripped = true; g.dayUpdate(true);
  const sm = g.summary.keller;
  assert.equal(sm.watt, 1050); assert.equal(sm.heat, 1050); assert.ok(sm.rev > 0);
  assert.equal(sm.per.get(f.objects[0].uid).watt, 0);
  assert.ok(g.resetBreaker('keller', 0)); assert.equal(g.summary.keller.circuits[0].h, 0.6);
});

test('Kurzschluss und Lastwächter reagieren auch zwischen zwei vollen Stunden', () => {
  const g = cellar(), s = g.s; s.opsHours = 0; s.current = 'werkstatt'; s.unlocked.push('werkstatt');
  for (let i = 0; i < 6; i++) g.addObject('werkstatt', 's19', 1, i + 1, 0, null, true).mode = 'on';
  g.dayUpdate(true); assert.ok(g.summary.werkstatt.circuits[0].r > 2);
  g.opsStep(0.01); assert.ok(s.fac.werkstatt.breakers[0].tripped);
  assert.equal(s.inc.find((e) => e.fac === 'werkstatt').hour, 0);
  g.addObject('werkstatt', 'lastwaechter', 5, 5, 0, null, true); g.opsStep(0.01); assert.ok(!s.fac.werkstatt.breakers[0].tripped);
  assert.ok(g.summary.werkstatt.circuits[0].r <= 1.13);
});
test('Der Wärmespeicher integriert auch kurze Lastwechsel', () => {
  const g = cellar(), s = g.s; s.opsHours = 0;
  const extra = g.addObject('keller', 's3', 1.25, 4, 0, null, true); extra.mode = 'on';
  s.fac.keller.objects[3].mode = 'off'; g.dayUpdate(true);
  const c = g.summary.keller.circuits[0]; assert.ok(c.r > 1.13 && c.r < 1.45);
  g.opsStep(0.5); assert.ok(Math.abs(c.h - 0.6 * (c.r - 1)) < 1e-8);
});
test('Ein soeben aktivierter Lastwächter fängt die Überlast vor dem Auslösen ab', () => {
  const g = cellar(), f = g.s.fac.keller; g.s.opsHours = 0;
  f.objects[3].x = 2.75; g.dayUpdate(true);
  assert.ok(g.summary.keller.circuits[0].r > 1.45);
  g.addObject('keller', 'lastwaechter', 3, 3, 0, null, true); g.opsStep(2);
  assert.ok(!g.s.inc.some((v) => v.kind === 'breaker'));
  assert.ok(g.summary.keller.circuits[0].r <= 1.13);
});
