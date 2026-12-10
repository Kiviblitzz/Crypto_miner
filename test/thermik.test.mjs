import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { PLACEABLE } from '../src/data/hardware.js';
import { toDay } from '../src/data/history.js';
import { FACILITY } from '../src/data/world.js';
import * as thermik from '../src/sim/thermik.js';

const rig = (x, z, rot = 0, heat = 750) => ({ type: 'tower', x, z, rot, heat });
const rows = (apart) => Array.from({ length: 20 }, (_, i) =>
  rig(0.5 + i % 10, i < 10 ? 3 : 4.5, i < 10 && apart ? 2 : 0));
function field(objects, opt = {}) {
  return thermik.solveField({ w: 10, d: 8, cell: 0.5, baseCool: 5000, objects, ...opt });
}
const inlet = (f, o) => f.dT[thermik.inletCell(f, o)];
const vent = { type: 'indfan', x: 9.5, z: 3.75, rot: 1, cool: 12000, heat: 400 };
const average = values => values.reduce((sum, t) => sum + t, 0) / values.length;
const summerHall = () => {
  const g = new Game();
  g.s.speed = 1; g.s.day = toDay('2014-08-01'); g.s.unlocked.push('halle'); g.dayUpdate(true);
  return g;
};
test('Halle – fremde Abluft gegen Warmgang bei gleicher Last', t => {
  const meanRise = [];
  for (const [rot, spacing, pitch] of [[0, 1.5, 1], [1, 1, 1], [2, 2, 1.5], [3, 1.75, 0.5]]) {
    const g = summerHall();
    const [dx, dz] = [[0, 1], [-1, 0], [0, -1], [1, 0]][rot];
    const miners = Array.from({ length: 12 }, (_, i) => {
      const along = (i % 6 - 3) * pitch, across = 0.75 + (i < 6 ? 0 : spacing);
      const o = g.addObject('halle', 's9', 12 + dz * along + dx * across, 8 + dx * along + dz * across, rot, null, true);
      o.mode = 'on'; return o;
    });
    const rows = () => {
      const sm = g.facSummary('halle');
      assert.equal(sm.watt, 12 * PLACEABLE.s9.watt);
      assert.ok(Math.abs(average(sm.fieldTarget.dT) - 12 * sm.heat / sm.cool) < 0.001);
      return [miners.slice(0, 6), miners.slice(6)].map(row => average(row.map(o => sm.per.get(o.uid).tInTarget)));
    };
    const chain = rows(), bad = chain[0]; // Die zweite Reihe bläst in den Einlass der ersten.
    for (const o of miners.slice(0, 6)) o.rot = (rot + 2) % 4;
    const warm = rows(), good = Math.max(...warm);
    meanRise.push(average([...chain, ...warm]) - g.summary.halle.ambient);
    t.diagnostic(`${spacing - PLACEABLE.s9.size[1]} m freier Gang: ${bad.toFixed(2)} / ${good.toFixed(2)} °C`);
    assert.ok(bad - good >= 6, String(bad - good));
    assert.ok(good <= g.summary.halle.ambient + 12 * miners.length * PLACEABLE.s9.watt / FACILITY.halle.baseCool);
  }
  t.diagnostic(`Mittlerer Einlass über alle Aufstellungen: vorher +4,59 K, jetzt +${average(meanRise).toFixed(2)} K`);
  assert.ok(average(meanRise) <= 4.60); // Vorher +4,592 K bei denselben Positionen.
});
test('Halle – Abluft kühlt die nahen Einlässe stärker als die fernen', t => {
  const { w, d, h, baseCool } = FACILITY.halle, { field: { cell }, ambient } = summerHall().summary.halle;
  const miners = Array.from({ length: 12 }, (_, i) => ({
    type: 's9', heat: PLACEABLE.s9.watt, rot: 0, z: 6.25 + (i % 6) * 0.5,
    x: i < 6 ? 2.25 : w - 2.25,
  }));
  // Gleiche Verbraucher und Motorwärme, einmal mit geschlossenem Abluftweg.
  const motor = { type: 'indfan', x: 0.5, z: 8, rot: 1, heat: PLACEABLE.indfan.watt * 0.05 };
  const temps = cool => {
    const f = field([...miners, { ...motor, cool }], { w, d, h, baseCool, cell });
    return [miners.slice(0, 6), miners.slice(6)].map(row => ambient + average(row.map(o => inlet(f, o))));
  };
  const off = temps(0), on = temps(PLACEABLE.indfan.cool);
  const [near, far] = off.map((v, i) => v - on[i]);
  t.diagnostic(`Nah −${near.toFixed(2)} K, fern −${far.toFixed(2)} K`);
  assert.ok(near >= 2 * far && near >= 1 && far >= 0);
});
test('Halle – frei stehender S9 hält seine bisherige Einlasstemperatur', t => {
  const g = summerHall(), o = g.addObject('halle', 's9', 12.25, 8.25, 0, null, true);
  o.mode = 'on';
  const before = 25.3464, now = g.facSummary('halle').per.get(o.uid).tInTarget; // Gemessen vor der Umstellung.
  t.diagnostic(`${before.toFixed(2)} → ${now.toFixed(2)} °C`);
  assert.ok(Math.abs(now - before) <= 1);
});
test('Halle – vier S19 mit fünf Metern Abstand bleiben im bisherigen Temperaturbereich', () => {
  const g = summerHall(), before = [28.1682, 28.2349, 28.2407, 28.1839];
  const miners = before.map((_, i) => {
    const o = g.addObject('halle', 's19', 4.25 + 5 * i, 8.25, 0, null, true);
    o.mode = 'on'; return o;
  });
  const sm = g.facSummary('halle');
  miners.forEach((o, i) => assert.ok(Math.abs(sm.per.get(o.uid).tInTarget - before[i]) <= 1));
});
test('Halle – thermalField bei voller Belegung frisch berechnet', t => {
  const g = summerHall(), fac = g.s.fac.halle;
  fac.power = 2; fac.objects = Array.from({ length: FACILITY.halle.slots }, (_, i) => ({
    type: 'rack', x: 1 + (i % 10) * 2, z: 1 + Math.floor(i / 10) * 2.5,
    rot: 0, uid: i + 2, mode: 'on', items: Array.from({ length: 12 }, () => ({ id: 's9' })),
  }));
  assert.equal(g.facSummary('halle').heat, fac.objects.length * 12 * PLACEABLE.s9.watt);
  delete g.summary.halle;
  const run = () => { fac.objects[0].rot ^= 2; return g.thermalField('halle'); };
  for (let i = 0; i < 30; i++) run();
  assert.notEqual(run(), run());
  const start = performance.now(), count = 100;
  for (let i = 0; i < count; i++) run();
  const ms = (performance.now() - start) / count;
  t.diagnostic(`60 volle Racks, ${ms.toFixed(3)} ms im Mittel (Ziel 2 ms)`);
  assert.ok(ms < 5, String(ms)); // Spielraum für geteilte Testrechner.
});
test('R1 – Feldmittel bei verteilter Last, Wärmenest und Abluft', () => {
  for (const objects of [rows(true), [rig(0.5, 0.5, 1, 2000)], [...rows(true), vent]]) {
    const f = field(objects), mean = f.dT.reduce((n, t) => n + t, 0) / f.dT.length;
    const old = 12 * objects.reduce((n, o) => n + o.heat, 0) / (5000 + objects.reduce((n, o) => n + (o.cool || 0), 0));
    assert.ok(Math.abs(mean / old - 1) <= 0.1, String(mean));
  }
});
test('R2 – Start-PC mit CPU und später mit GPU im bisherigen Temperaturbereich', () => {
  for (const w of [120, 235]) {
    const pc = rig(1.75, 0.75, 0, w), f = field([pc], { w: 4, d: 3.5, baseCool: 600 });
    assert.ok(Math.abs(inlet(f, pc) - 12 * w / 600) <= 1.5);
  }
});
test('R3 – Warmgang entlastet den Einlass gegenüber Aufstellung in Blasrichtung', () => {
  const warm = rows(true), f = field([...warm, vent]);
  const mean = warm.reduce((n, o) => n + inlet(f, o), 0) / warm.length;
  assert.ok(mean <= 12 * 15400 / 17000, String(mean));
  const chain = Array.from({ length: 20 }, (_, i) => rig(0.25 + i * 0.5, 2.25, 1));
  const hot = field([...chain, vent]);
  assert.ok(inlet(hot, chain.at(-1)) >= mean + 4, JSON.stringify([inlet(hot, chain.at(-1)), mean]));
});
test('Drei laufende PCs in der Wohnung melden den Kühlbedarf auch am Rand des Raums', () => {
  // Aufstellung vom 25.11.2010 im Langlauf. Zwei weitere Tower pausieren wegen Hitze.
  const pcs = [rig(1.75, 0.75, 0, 341), rig(3.75, 2.75, 0, 341), rig(3.25, 3.25, 3, 423),
    rig(3.75, 3.25, 0, 0), rig(1.75, 1.75, 2, 0)];
  const f = field(pcs, { w: 4, d: 3.5, baseCool: 600 });
  const rise = pcs.reduce((sum, o) => sum + inlet(f, o) * o.heat, 0) / 1105;
  assert.ok(Math.abs(rise - 12 * 1105 / 600) < 4, 'Mittlere Einlass-Erwärmung ' + rise);
});
test('R4 – Drehung verändert den Einlass des Nachbarn', () => {
  const a = rig(3, 4), b = rig(3, 3);
  const before = inlet(field([a, b]), b);
  assert.ok(Math.abs(before - inlet(field([{ ...a, rot: 2 }, b]), b)) > 0.1);
});
test('Gemischtes Rack hat einen Einlass, Hydro leitet seine Wärme nach draußen', () => {
  const g = new Game(); g.s.unlocked.push('halle');
  const rack = g.addObject('halle', 'rack', 4, 4, 0, null, true);
  rack.items = [{ id: 's3' }, { id: 's21hyd' }]; rack.mode = 'on'; g.dayUpdate(true);
  const a = g.summary.halle.per.get(rack.uid);
  assert.ok(Math.abs(a.heat - (340 + 5676 * 0.03)) < 0.01);
  assert.ok(Math.abs(a.watt - (340 + 5676 * 1.06)) < 0.01);
  assert.ok(Math.abs(g.summary.halle.tempTarget - a.tDevTarget) < 1e-10); // Rundung beim Watt-Mittel.
});
test('R5 – 200 Racks im RZ, Feld und Cache innerhalb des Zeitbudgets', () => {
  const objects = Array.from({ length: 200 }, (_, i) => ({ type: 'rack', x: 0.75 + i % 24 * 1.5, z: 1 + Math.floor(i / 24) * 2.5, rot: 0, heat: 12000 }));
  const run = () => field(objects, { ...FACILITY.rz, cell: 0.5 });
  run();
  const times = Array.from({ length: 5 }, () => { const start = performance.now(); run(); return performance.now() - start; });
  assert.ok(times.sort((a, b) => a - b)[2] < 30, String(times));
  const g = new Game(); g.s.unlocked.push('rz');
  g.s.fac.rz.objects = objects.map((o, uid) => ({ ...o, uid: uid + 2, items: [{ id: 's9' }], mode: 'on', coin: 'BTC' }));
  g.dayUpdate(true); const ref = g.thermalField('rz'), now = performance.now();
  for (let i = 0; i < 1000; i++) assert.equal(g.thermalField('rz'), ref);
  assert.ok((performance.now() - now) / 1000 < 0.1);
  g.dayUpdate(true); assert.equal(g.thermalField('rz'), ref);
});
test('R6 – automatische Platzwahl hält die Einlässe bei typischer Belegung kühl', () => {
  const g = new Game(); g.s.unlocked.push('werkstatt'); g.s.fac.werkstatt.power = 2;
  for (let i = 0; i < 14; i++) {
    const pos = g.freeSpot('werkstatt', PLACEABLE.s3);
    g.addObject('werkstatt', 's3', pos.x, pos.z, pos.rot, null, true).mode = 'on';
    g.dayUpdate(true);
  }
  const sm = g.summary.werkstatt;
  assert.ok(sm.tMax <= sm.ambient + 12 * sm.heat / sm.cool + 2, JSON.stringify([sm.tMax, sm.ambient]));
});
test('R6 – Halle mit 30 Minern und zwei Verdunstungskühlern', () => {
  const g = new Game(); g.s.unlocked.push('halle');
  for (const type of ['evap', 'evap', ...Array(30).fill('s9')]) {
    const p = g.freeSpot('halle', PLACEABLE[type]);
    g.addObject('halle', type, p.x, p.z, p.rot, null, true).mode = 'on'; g.dayUpdate(true);
  }
  const s = g.summary.halle;
  assert.ok(s.tMax <= s.ambient + 12 * s.heat / s.cool + 2);
});

test('Sommertag mit 20 S3: gepflegter Warmgang, freie Platzwahl und verstaubte Reihe', () => {
  const hashes = {};
  for (const layout of ['Warmgang', 'Platzwahl', 'Reihe']) {
    const g = new Game(), s = g.s, id = 'werkstatt', miner = PLACEABLE.s3;
    s.day = toDay('2014-08-01'); s.unlocked.push(id); s.current = id;
    s.chapter = 2; s.opsHours = s.frac = 0; g.dayUpdate(true);
    for (let i = 0; i < 20; i++) {
      let pos;
      if (layout === 'Platzwahl') pos = g.freeSpot(id, miner);
      else if (layout === 'Warmgang') pos = { x: 0.5 + i % 10, z: i < 10 ? 3 : 4.5, rot: i < 10 ? 2 : 0 };
      else pos = { x: 0.25 + 0.5 * i, z: 2.25, rot: 1 };
      const o = g.addObject(id, miner.id, pos.x, pos.z, pos.rot, null, true);
      o.mode = 'on'; o.dust = layout === 'Reihe' ? 1 : 0.004 * 1.2 * 30;
      g.dayUpdate(true);
    }
    const sm = g.summary[id], oldTemp = sm.ambient + 12 * sm.heat / sm.cool;
    const basis = 24 * 20 * miner.hash * thermik.heatThrottle(oldTemp);
    let total = 0;
    for (let h = 0; h < 24; h++) {
      total += g.summary[id].hashByAlgo.sha256 || 0;
      g.opsStep(1);
    }
    hashes[layout] = total / basis;
  }
  assert.ok(Math.abs(hashes.Warmgang - 1) <= 0.1, String(hashes.Warmgang));
  assert.ok(hashes.Platzwahl >= 1 && hashes.Platzwahl <= 1.11, String(hashes.Platzwahl));
  assert.ok(hashes.Reihe < 0.85, String(hashes.Reihe));
});
