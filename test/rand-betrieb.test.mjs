import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { SaveStore } from '../src/sim/saves.js';
import { PLACEABLE } from '../src/data/hardware.js';
import { BTC_REWARD, toDay } from '../src/data/history.js';
import { breakerHeat, hoursToTrip } from '../src/sim/stromkreis.js';

function farm(speed, datum = '2017-04-12') {
  const g = new Game(), s = g.s;
  Object.assign(s, { speed, day: toDay(datum), frac: 0, opsHours: 0, cash: 100000, chapter: 1, current: 'keller' });
  s.flags.miningStarted = true;
  s.unlocked.push('keller', 'werkstatt', 'halle');
  g.dayUpdate(true);
  return g;
}
function stellen(g, type, x, id = 'keller', mode = 'on') {
  const o = g.addObject(id, type, x, 2.25, 0, null, true);
  o.mode = mode; g.dayUpdate(true); return o;
}
function kopie(g) {
  const neu = new Game(), dateien = new Map();
  g.store = new SaveStore({ platform: {
    read: name => dateien.get(name) ?? null,
    write(name, data) { dateien.set(name, data); return true; },
  } });
  assert.ok(g.save('manuell')); assert.ok(g.store.loadInto(neu, g.store.cur).ok);
  return neu;
}
function ueberlast() {
  const g = farm(3);
  g.s.mods.push({ key: 'cool', fac: 'keller', mult: 10, until: g.s.day + 40 });
  for (const [type, x] of [['s19', 1], ['s3', 2], ['s3', 2.5]]) stellen(g, type, x);
  assert.ok(g.summary.keller.circuits[0].r > 1.13 && !g.summary.keller.mainTrip);
  return g;
}
function heizkeller() {
  const g = farm(2, '2017-04-28');
  g.s.fac.keller.power = 1;
  for (const x of [1.25, 2.25, 3.25, 5.25]) stellen(g, 's9', x, 'keller', 'auto');
  assert.equal(g.summary.keller.heatPauseSoon, 2);
  return g;
}
function schritt(g, stunden) {
  // Wie die Spielschleife: den Tagesbruchteil vor dem Betriebsaufruf setzen.
  g.s.frac = (g.s.opsHours + stunden) / 24;
  g.opsStep(stunden);
}
const nah = (ist, soll, toleranz = 1e-8) => assert.ok(Math.abs(ist - soll) <= toleranz, `${ist} / ${soll}`);
const status = (g, o) => g.summary[g.facOf(o.uid)].per.get(o.uid);
const kwh = (g, id) => g.s.bills.acc.fac[id]?.kwh || 0;
const offen = (g, art) => g.s.inc.filter(e => e.open && e.kind === art);

test('Tageswechsel berechnet den frisch freigeschalteten Keller ohne vorheriges dayUpdate', () => {
  const g = new Game(), s = g.s, tag = s.day;
  s.unlocked.push('keller');
  assert.equal(g.summary.keller, undefined);
  g.advanceDay();
  assert.equal(s.day, tag + 1);
  assert.equal(g.summary.keller.tripped, false);
  assert.ok(g.summary.keller.circuits.length > 0);
});

test('34 Tage Solo ab Tagesanfang buchen ganze Blöcke mit genau einem Jubel an jedem Block-Tag', t => {
  t.mock.method(Math, 'random', () => 0.5);
  const g = new Game(), s = g.s, pc = s.fac.kinder.objects.find(o => o.type === 'tower');
  s.day = toDay('2010-11-20'); s.frac = 0; s.cash = 1e6;
  s.flags.miningStarted = true; s.sk.known.pool = s.day; s.feat.autosell = s.day; s.autoSell.BTC = 0;
  Object.assign(pc, { parts: { mobo: 'h55', cpu: 'phx6', psu: 'psu650', gpus: ['rhd5870'] }, os: 'linux', mode: 'on' });
  g.dayUpdate(true); assert.ok(g.setSolo(pc.uid, true));

  const jubel = [], blocktage = [];
  g.on('milestone', titel => { if (titel === 'Block gefunden!') jubel.push(s.day); });
  assert.equal(g.pendingToday('BTC'), 0);
  for (let i = 0; i < 34; i++) {
    g.opsStep(6); assert.equal(g.pendingToday('BTC'), 0);
    const vorher = s.wallet.BTC.ex;
    g.advanceDay();
    const btc = s.wallet.BTC.ex - vorher;
    assert.ok(Number.isInteger(btc / BTC_REWARD(s.day)) && btc >= 0);
    assert.equal(s.wallet.BTC.ex, s.stats.coins.BTC || 0);
    if (btc > 0) blocktage.push(s.day);
  }
  assert.ok(blocktage.length > 0 && blocktage.length < 34);
  assert.deepEqual(jubel, blocktage);
});

test('Rundreise erhält Schalter, Nachbarstecker, Vorhangfeld, Lastwächter, Gerätezustand und offene Bonuswoche', () => {
  const g = ueberlast(), f = g.s.fac.keller;
  const o = stellen(g, 's3', 2);
  assert.ok(g.plugInto(o.uid, 1));
  const rack = stellen(g, 'rack', 6.5, 'halle');
  rack.items = [{ id: 's9', dust: 0.9 }, { id: 's9', dust: 0.1 }]; rack.hp = 39;
  stellen(g, 'vorhang', 7.5, 'halle'); stellen(g, 'lastwaechter', 5, 'halle');
  g.s.streak.b2schalter = 4;
  schritt(g, 5);
  assert.ok(f.breakers[0].tripped && g.summary.halle.lastw);
  assert.ok(g.thermalField('halle').walls.some(Boolean));
  g.dayUpdate(true);
  const neu = kopie(g);
  assert.deepEqual(neu.summary, g.summary);
  assert.deepEqual(neu.s.inc, g.s.inc);
  assert.equal(neu.s.streak.b2schalter, 4);
  assert.ok(neu.bonusOpen(neu.bonusCh(), neu.bonusCh().bonus.find(b => b.id === 'b2schalter')));
  assert.equal(status(neu, o).ck, 1);
  assert.deepEqual(neu.findObj(rack.uid).items, rack.items);
  neu.opsStep(1); assert.equal(offen(neu, 'breaker').length, 1);
});

test('Rundreise bei aktiver Hitze-Pause erhält am Gleichgewicht jeden laufenden Einschub und den Vorfall', () => {
  const g = heizkeller();
  g.s.chapter = 0; schritt(g, 3);
  const neu = kopie(g);
  assert.equal(g.summary.keller.heatPaused, 2);
  for (const id of g.s.unlocked) {
    const a = g.summary[id], b = neu.summary[id];
    for (const key of ['watt', 'heatPaused', 'heatPauseSoon', 'temp', 'tempTarget', 'tMax', 'rev'])
      nah(b[key], a[key]);
    assert.deepEqual(b.circuits, a.circuits);
    for (const [uid, v] of a.per) assert.deepEqual(b.per.get(uid).units, v.units);
  }
  neu.opsStep(1); assert.deepEqual(neu.s.inc, g.s.inc);
});

test('Laden bei 36 °C erhält die Wiederanlaufsperre der zuvor pausierten Miner', () => {
  const g = heizkeller(); schritt(g, 0.5);
  const [aus, an] = g.s.fac.keller.objects;
  aus.mode = 'off'; an.dust = 1; an.hp = 35; g.dayUpdate(true);
  schritt(g, 3);
  const sm = g.summary.keller;
  assert.ok(sm.heatRestart && sm.temp > 35 && sm.temp < 38);
  nah(sm.temp, sm.tempTarget, 1e-4);
  const neu = kopie(g);
  assert.equal(neu.summary.keller.watt, sm.watt);
  assert.deepEqual(offen(neu, 'heatPause'), offen(g, 'heatPause'));
  neu.opsStep(0.1);
  assert.equal(neu.summary.keller.watt, sm.watt);
  assert.ok(neu.cleanDevice(an.uid)); neu.opsStep(1);
  assert.ok(neu.summary.keller.watt > sm.watt);
  assert.equal(kopie(neu).summary.keller.watt, neu.summary.keller.watt);
});

test('Altstand ohne Betriebsfelder schützt auch verpackte Geräte und endet genau nach 14 Tagen', () => {
  const g = ueberlast(), s = structuredClone(g.s), tag = s.day;
  for (const k of ['opsVersion', 'opsHours', 'inc']) delete s[k];
  for (const f of Object.values(s.fac)) {
    delete f.breakers; delete f.lastw;
    for (const o of f.objects) { delete o.dust; delete o.hp; }
  }
  s.unpacked = [{ sid: 'u1', type: 's3', moved: { type: 's3', mode: 'off' } }];
  const neu = new Game(); assert.ok(neu.load(s));
  assert.equal(neu.s.flags.opsGrace, tag + 14);
  assert.equal(neu.s.unpacked[0].moved.dust, 0.2); assert.equal(neu.s.unpacked[0].moved.hp, 90);
  for (let d = 0; d < 14; d++) neu.advanceDay();
  assert.equal(neu.s.inc.length, 0);
  for (const o of neu.s.fac.keller.objects) { assert.equal(o.hp, 90); assert.equal(o.dust, 0.2); }
  const wieder = kopie(neu); wieder.opsStep(6);
  assert.equal(offen(wieder, 'breaker').length, 1);
  assert.equal(wieder.s.messages.filter(m => m.id === 'opsDeniz').length, 1);
});

test('Rundreise mit teilweise pausiertem Regal startet keinen weiteren Einschub', () => {
  const g = farm(2, '2017-04-28'); g.s.fac.keller.power = 1;
  const einzeln = stellen(g, 's9', 4);
  const regal = stellen(g, 'shelf', 1.25, 'keller', 'auto');
  assert.equal(g.holderAdd(regal.uid, 's9', 3), 3);
  schritt(g, 0.5); assert.equal(offen(g, 'heatPause')[0].count, 2);
  einzeln.mode = 'off'; regal.dust = 1; regal.hp = 35; g.dayUpdate(true); schritt(g, 3);
  nah(status(g, regal).units[0].part, 1 / 3);
  assert.ok(g.summary.keller.heatRestart);
  const neu = kopie(g); nah(status(neu, regal).units[0].part, 1 / 3);
  assert.equal(neu.summary.keller.heatPaused, 2);
  assert.ok(neu.cleanDevice(regal.uid)); neu.opsStep(1);
  nah(status(neu, regal).units[0].part, 2 / 3);
});

test('Umstecken am gefallenen Schalter versorgt nur das umgesteckte Gerät', () => {
  const g = ueberlast(), [o, nachbar] = g.s.fac.keller.objects;
  schritt(g, 5); assert.equal(status(g, o).watt, 0);
  assert.ok(g.plugInto(o.uid, 1)); assert.equal(status(g, o).watt, PLACEABLE.s19.watt);
  assert.equal(status(g, nachbar).watt, 0); assert.equal(offen(g, 'breaker').length, 1);
});

test('Umzug aus gefallenem Kreis nimmt den Gerätezustand mit und lässt den Schalter am Kasten', () => {
  const g = ueberlast(), o = g.s.fac.keller.objects[0]; schritt(g, 5);
  const { hp, dust } = o;
  assert.ok(g.moveObject(o.uid, 'werkstatt', { x: 8, z: 2 }));
  assert.equal(g.facOf(o.uid), 'werkstatt'); assert.equal(status(g, o).ck, 3);
  assert.equal(status(g, o).watt, PLACEABLE.s19.watt);
  assert.deepEqual([o.hp, o.dust], [hp, dust]); assert.equal(offen(g, 'breaker')[0].fac, 'keller');
});

test('Ein Gerätemarker folgt dem Umzug, dem Steckerwechsel und endet beim Verkauf', () => {
  const g = farm(3), o = stellen(g, 's3', 1);
  o.hp = 40.00001; g.dayUpdate(true); schritt(g, 1);
  const [e] = offen(g, 'fan'); assert.equal(e.uid, o.uid);
  assert.ok(g.moveObject(o.uid, 'werkstatt')); assert.equal(e.fac, 'werkstatt');
  assert.ok(g.plugInto(o.uid, status(g, o).ck === 0 ? 1 : status(g, o).ck - 1));
  assert.equal(offen(g, 'fan').length, 1);
  g.removeObject(o.uid); assert.equal(e.open, false); assert.equal(g.s.stats.incidents.fan, 1);
});

test('Letztes Gerät eines gefallenen Kreises verkaufen lässt einen leeren, rückstellbaren Standort', () => {
  const g = ueberlast(); schritt(g, 5);
  for (const o of [...g.s.fac.keller.objects]) g.removeObject(o.uid);
  const sm = g.summary.keller;
  assert.equal(sm.per.size, 0); assert.equal(sm.watt, 0); assert.equal(sm.rev, 0);
  assert.equal(sm.tempTarget, sm.ambient); assert.ok(sm.circuits[0].tripped);
  assert.ok(g.resetBreaker('keller', 0)); g.opsStep(4); assert.equal(offen(g, 'breaker').length, 0);
});

test('Kündigung der Wohnung schließt auch einen offenen Kasten-Vorfall sofort', () => {
  const g = farm(3), f = g.s.fac.kinder;
  f.breakers[0].tripped = true; g.dayUpdate(true);
  const e = g.startIncident('breaker', 'kinder', 0);
  assert.ok(g.moveHome()); assert.ok(g.siteGone('kinder'));
  assert.equal(e.open, false); assert.equal(g.incidentNeedsHand(e), false);
  assert.equal(kopie(g).summary.kinder.tripped, false);
});

test('Ein älterer Stand mit gekündigter Wohnung räumt einen zurückgebliebenen Schalteralarm auf', () => {
  const g = farm(3); assert.ok(g.moveHome());
  const s = structuredClone(g.s);
  s.fac.kinder.breakers[0].tripped = true;
  s.inc.push({ kind: 'breaker', fac: 'kinder', ck: 0, uid: null, day: s.day, hour: 0, open: true });
  const neu = new Game(); assert.ok(neu.load(s));
  assert.equal(offen(neu, 'breaker').length, 0); assert.equal(neu.summary.kinder.tripped, false);
});

test('Eine volle Vorfallliste behält alle offenen Handgriffe auch nach Speichern und Laden', () => {
  const g = farm(3), miner = [];
  for (let i = 0; i < 21; i++) {
    const o = stellen(g, 's3', 1 + i, 'halle');
    o.dust = 0.79999; miner.push(o.uid);
  }
  g.dayUpdate(true); schritt(g, 1);
  assert.deepEqual(offen(g, 'dust').map(e => e.uid), miner);
  const neu = kopie(g); assert.deepEqual(offen(neu, 'dust').map(e => e.uid), miner);
  for (const uid of miner) assert.ok(neu.cleanDevice(uid));
  assert.equal(offen(neu, 'dust').length, 0); assert.ok(neu.s.inc.length <= 20);
});

for (const quelle of ['Kauf', 'Paket', 'Spedition']) test(`${quelle} ins staubige Regal: der neue Einschub kommt sauber an`, () => {
  const g = farm(3), o = stellen(g, 'shelf', 3, 'werkstatt');
  o.items = [{ id: 's3', b: 0 }]; o.dust = 0.8; g.dayUpdate(true);
  if (quelle === 'Kauf') assert.equal(g.holderAdd(o.uid, 's3', 1), 1);
  else if (quelle === 'Paket') {
    g.s.parcels = [{ id: 'p1', items: [{ k: 'dev', id: 's3', holder: o.uid, n: 1 }] }];
    assert.equal(g.pickupParcel('p1').dev, 1);
  } else {
    g.s.ws = { deliv: [{ id: 's3', n: 1, fac: 'werkstatt', day: g.s.day }] };
    g.wsDay(g.s.day);
  }
  assert.equal(o.dust, 0.4);
  g.holderRemove(o.uid, 0); assert.equal(o.dust, 0);
});

test('Verkauft man den letzten staubigen Einschub, endet sein Vorfall am leeren Regal', () => {
  const g = farm(3), o = stellen(g, 'shelf', 3, 'werkstatt');
  o.items = [{ id: 's3' }]; o.dust = 0.79999; g.dayUpdate(true); schritt(g, 1);
  const [e] = offen(g, 'dust'); assert.equal(e.uid, o.uid);
  g.holderSellAll(o.uid); assert.equal(o.dust, 0); assert.equal(e.open, false);
  assert.equal(kopie(g).summary.werkstatt.per.get(o.uid).watt, 0);
});

for (const aktion of ['tragen', 'umstecken', 'verkaufen']) test(`Während der Hitze-Pause ${aktion} hinterlässt korrekte Last und Vorfallzahl`, () => {
  const g = heizkeller(); schritt(g, 0.5);
  const o = g.s.fac.keller.objects.find(o => status(g, o).limit === 'heat');
  assert.ok(o && !status(g, o).watt);
  if (aktion === 'tragen') {
    assert.ok(g.moveObject(o.uid, 'werkstatt')); assert.equal(status(g, o).watt, PLACEABLE.s9.watt);
  } else if (aktion === 'verkaufen') {
    g.removeObject(o.uid); assert.equal(g.findObj(o.uid), null);
  } else {
    assert.ok(g.plugInto(o.uid, status(g, o).ck ? 0 : 1)); assert.equal(status(g, o).watt, 0);
  }
  assert.equal(g.summary.keller.heatPaused, aktion === 'umstecken' ? 2 : 1);
  assert.equal(offen(g, 'heatPause').length, 1);
  assert.equal(g.s.stats.incidents.heatPause, 1);
});

function endlicheWerte(wert) {
  if (typeof wert === 'number') assert.ok(Number.isFinite(wert), String(wert));
  else if (wert && typeof wert === 'object')
    for (const v of wert instanceof Map ? wert.values() : Object.values(wert)) endlicheWerte(v);
}
for (const [name, dt] of [['Nullschritt', 0], ['Millisekunde', 1 / 3600000], ['Spielminute', 1 / 60]]) {
  test(`${name} erhält endliche Betriebswerte und bewegt die Spieluhr exakt`, () => {
    const g = heizkeller(), start = g.summary.keller.temp, ziel = g.summary.keller.tempTarget;
    schritt(g, dt); nah(g.s.opsHours, dt, 1e-12); endlicheWerte(g.summary);
    const sm = g.summary.keller;
    assert.ok(sm.temp >= start && sm.temp <= ziel && sm.temp < 60);
    if (dt) assert.ok(sm.temp > start); else assert.equal(sm.temp, start);
    assert.equal(sm.heatPauseSoon, 2); assert.equal(g.s.inc.length, 0);
  });
}

test('30 Tage am Stück entsprechen 720 Stunden, mit endlicher Thermik und gleicher Kasse', t => {
  let seed;
  t.mock.method(Math, 'random', () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  function lauf(gross) {
    seed = 134; const g = ueberlast(), tag = g.s.day;
    schritt(g, 0.25);
    if (gross) g.opsStep(720); else for (let i = 0; i < 720; i++) g.opsStep(1);
    assert.equal(g.s.day, tag + 30); nah(g.s.opsHours, 0.25); endlicheWerte(g.summary);
    assert.ok(g.summary.keller.temp > 0 && g.summary.keller.temp < 50);
    return [g.s.cash, g.s.stats.minedUSD, g.s.stats.elec, g.s.stats.incidents.breaker, g.summary.keller.temp];
  }
  const a = lauf(true), b = lauf(false);
  a.forEach((v, i) => nah(v, b[i])); assert.ok(a[1] > 0 && a[2] > 0);
});

test('Zeitraffer und Minutenbilder buchen denselben Anheizbetrieb und lösen dieselbe Hitze-Pause aus', () => {
  function lauf(klein) {
    const g = heizkeller();
    if (klein) for (let i = 0; i < 180; i++) schritt(g, 1 / 60);
    else schritt(g, 3);
    const sm = g.summary.keller, [alarm] = offen(g, 'heatPause');
    assert.equal(alarm.count, 2);
    const ergebnis = [alarm.hour, sm.temp, sm.watt];
    g.advanceDay(); return [...ergebnis, g.s.stats.minedUSD, g.s.stats.elec];
  }
  const a = lauf(true), b = lauf(false);
  for (let i = 0; i < a.length; i++) nah(a[i], b[i], i >= 3 ? 0.01 * b[i] : 1e-6);
  assert.ok(a[3] > 0 && a[4] > 0);
});

for (const [last, h] of [[1, 0], [1.13, 0.5]]) test(`Bei exakt ${Math.round(last * 100)} % hält der warme Schalter dauerhaft`, () => {
  assert.equal(hoursToTrip(0.9, last), Infinity);
  assert.equal(breakerHeat(0.9, last, 720), h);
  assert.ok(Number.isFinite(hoursToTrip(0.5, 1.130001)));
});

for (const [type, r, h] of [['s19', 1, 0], ['s15', 1.13, 0.5]]) test(`Reale Watt und Anschlussfaktor an der ${Math.round(r * 100)}-Prozent-Grenze`, () => {
  const g = farm(3), s = g.s;
  s.mods.push({ key: 'cap', fac: 'keller', mult: PLACEABLE[type].watt / (2812.5 * r), until: s.day + 2 },
    { key: 'cool', fac: 'keller', mult: 10, until: s.day + 2 });
  stellen(g, type, 1);
  const b = s.fac.keller.breakers[0]; b.h = 0.9; g.dayUpdate(true);
  schritt(g, 3); assert.equal(b.tripped, false); nah(b.h, h);
  assert.equal(offen(g, 'breaker').length, 0);
});

for (const mode of ['on', 'auto']) test(`Genau volle Hauptleitung versorgt den Miner im Modus ${mode}`, () => {
  const g = farm(3, '2015-11-12'), s = g.s, watt = PLACEABLE.s7.watt;
  s.mods.push({ key: 'cap', fac: 'keller', mult: watt / 4500, until: s.day + 2 });
  const o = stellen(g, 's7', 1, 'keller', mode);
  assert.equal(g.summary.keller.mainTrip, false); assert.equal(status(g, o).watt, watt);
  assert.ok(g.summary.keller.rev > 0);
});

test('Hauptsicherung zuerst: der stromlose Zweig sammelt weder Wärme noch einen zweiten Ausfall', () => {
  const g = ueberlast(), extra = stellen(g, 's19', 5);
  assert.ok(g.summary.keller.mainTrip && g.summary.keller.circuits[0].r > 1.13);
  schritt(g, 5); assert.equal(g.s.fac.keller.breakers[0].h, 0);
  assert.equal(g.summary.keller.rev, 0); assert.equal(g.dayRates().e.keller, undefined);
  g.removeObject(extra.uid); schritt(g, 5);
  assert.equal(offen(g, 'breaker').length, 1); assert.equal(g.summary.keller.mainTrip, false);
});

test('Erneute Überlast löst mit Restwärme früher aus und bucht nur die wirklich versorgte Zeit', () => {
  const g = ueberlast(), kw = g.summary.keller.watt / 1000;
  schritt(g, 5); const [eins] = offen(g, 'breaker');
  assert.ok(g.resetBreaker('keller', 0)); schritt(g, 3);
  const [zwei] = offen(g, 'breaker');
  assert.ok(zwei !== eins && !eins.open); nah(zwei.hour - 5, eins.hour * 0.4);
  g.advanceDay(); nah(kwh(g, 'keller'), kw * (eins.hour + zwei.hour - 5));
});

test('Lastwächter, Hitze-Pause und feste Spielermodi zählen jeden Verbraucher einmal', () => {
  const g = heizkeller(), objs = g.s.fac.keller.objects;
  // Auf demselben Kreis passen drei S9 beim Anheizen, im warmen Raum nur zwei.
  objs.forEach((o, i) => { o.x = 1.25; o.z = 1 + i; });
  const manuell = objs[3], aus = stellen(g, 's9', 1.75, 'keller', 'off');
  manuell.mode = 'on'; stellen(g, 'lastwaechter', 4);
  assert.equal(g.summary.keller.watt, 3 * PLACEABLE.s9.watt);
  assert.equal(g.summary.keller.heatPauseSoon, 1);
  assert.equal([...g.summary.keller.per.values()].filter(a => a.limit === 'full').length, 1);
  schritt(g, 2);
  const sm = g.summary.keller;
  assert.equal(status(g, aus).watt, 0); assert.equal(status(g, manuell).watt, PLACEABLE.s9.watt);
  assert.equal(manuell.mode, 'on'); assert.equal(aus.mode, 'off');
  assert.equal(sm.heatPaused, 2); assert.equal(offen(g, 'heatPause').length, 1);
  assert.equal(offen(g, 'heatPause')[0].count, 1);
  assert.equal(sm.watt, 2 * PLACEABLE.s9.watt);
  assert.equal(sm.watt, sm.circuits.reduce((w, c) => w + c.watt, 0));
});

const abrechnungOffen = { skip: 'Die Balance ist auf den Geräteplan und die Ereignisfaktoren des Folgetags geeicht.' };
for (const mode of ['auto', 'on']) test(`Endet eine Anschlussbeschränkung um Mitternacht, bleibt der stromlose Vortag ohne Gutschrift (${mode})`, abrechnungOffen, () => {
  const g = farm(3); g.s.mods.push({ key: 'cap', fac: 'keller', mult: 0.01, until: g.s.day + 1 });
  stellen(g, 's9', 1, 'keller', mode);
  assert.equal(g.summary.keller.rev, 0); assert.ok(!g.dayRates().e.keller?.[0]);
  g.advanceDay();
  assert.equal(g.s.stats.minedUSD, 0); assert.equal(kwh(g, 'keller'), 0); assert.equal(g.s.stats.elec, 0);
  assert.ok(g.summary.keller.rev > 0);
});

test('Nur der Thermostat läuft: tatsächliche Lüfterleistung wird genau einmal berechnet', () => {
  const g = farm(3); stellen(g, 's3', 1, 'keller', 'off'); stellen(g, 'fan', 4);
  const last = 45 * 0.05; nah(g.summary.keller.watt, last);
  g.advanceDay(); nah(kwh(g, 'keller'), last * 24 / 1000); assert.equal(g.s.stats.minedUSD, 0);
});

test('Verkauf nach sechs direkt simulierten Stunden rechnet genau bis zum Verkauf ab', () => {
  const g = farm(3), o = stellen(g, 's3', 1);
  g.s.autoSell.BTC = 0;
  const rate = g.dayRates().r.BTC;
  g.opsStep(6); nah(g.pendingToday('BTC'), rate / 4);
  g.removeObject(o.uid); g.advanceDay();
  nah(kwh(g, 'keller'), 6 * 0.340); nah(g.s.stats.coins.BTC, rate / 4);
});

test('Endet eine Hash-Drossel um Mitternacht, gilt die Drossel für alle schon gelaufenen Stunden', abrechnungOffen, () => {
  const g = farm(3); g.s.mods.push({ key: 'hash', fac: 'keller', mult: 0.4, until: g.s.day + 1 });
  stellen(g, 's3', 1); const vorher = g.dayRates().r.BTC;
  assert.ok(vorher > 0); g.advanceDay(); nah(g.s.stats.coins.BTC, vorher);
});

test('Abgelaufener Ertragsfaktor ändert die Coins der abgeschlossenen Schicht nicht', abrechnungOffen, () => {
  const g = farm(3); g.s.mods.push({ key: 'rev', mult: 0.6, until: g.s.day + 1 });
  stellen(g, 's3', 1); const vorher = g.dayRates().r.BTC;
  assert.ok(vorher > 0); g.advanceDay(); nah(g.s.stats.coins.BTC, vorher);
});

test('Abkühlen bei offenem Hauptanschluss entlädt auch einen zuvor warmen Kreisschalter', () => {
  const g = ueberlast(), f = g.s.fac.keller; schritt(g, 1);
  assert.ok(f.breakers[0].h > 0);
  const extra = stellen(g, 's19', 5); assert.ok(g.summary.keller.mainTrip);
  schritt(g, 3); g.removeObject(extra.uid);
  assert.equal(g.summary.keller.circuits[0].h, 0);
});

test('Eine begonnene Abkühlzeit endet bei Stundentempo auch zwischen zwei vollen Stunden', () => {
  const g = farm(3), o = stellen(g, 's3', 1);
  o.hotOff = true; o.coolHours = 1.75; g.dayUpdate(true);
  const e = g.startIncident('hot', 'keller', o.uid), klein = kopie(g);
  const ende = [];
  for (const spiel of [g, klein]) spiel.on('incidentDone', v => { if (v.kind === 'hot') ende.push(spiel.s.opsHours); });
  schritt(g, 1);
  for (let m = 0; m < 60; m++) schritt(klein, 1 / 60);
  assert.equal(e.open, false); assert.equal(ende.length, 2);
  for (const h of ende) nah(h, 0.25);
  g.advanceDay(); klein.advanceDay();
  nah(kwh(g, 'keller'), 0.340 * 23.75); nah(kwh(klein, 'keller'), kwh(g, 'keller'));
});

test('Auch beim Pauschalstrom zählt der Zähler nur die eingeschalteten Lüfterstunden', () => {
  const g = farm(3, '2010-10-12'), o = stellen(g, 'fan', 1, 'kinder');
  assert.equal(g.summary.kinder.elec, 0);
  schritt(g, 4); o.mode = 'off'; g.dayUpdate(true); g.advanceDay();
  nah(kwh(g, 'kinder'), 45 * 0.05 * 4 / 1000);
  assert.equal(g.s.stats.elec, 0); assert.equal(g.s.stats.minedUSD, 0);
});

for (const [defekt, anteil] of [[false, 0.5], [true, 0.2]]) test(`Verkauf eines staubigen ${defekt ? 'defekten' : 'intakten'} Miners zahlt ${anteil * 100} % des Tagespreises`, () => {
  const g = farm(3), o = stellen(g, 's3', 1);
  o.dust = 1; o.hp = defekt ? 0 : 50; o.broken = defekt;
  const cash = g.s.cash, preis = g.itemPrice(PLACEABLE.s3);
  g.removeObject(o.uid); assert.equal(g.s.cash - cash, Math.round(preis * anteil));
});

test('Beim Komplettverkauf erhält jeder defekte Rack-Einschub denselben Preis wie einzeln', () => {
  const g = farm(3), o = stellen(g, 'rack', 1, 'werkstatt');
  o.items = [{ id: 's9', b: 1 }, { id: 's3', b: 1 }]; o.hp = 0; o.broken = true;
  const soll = Math.round(0.2 * (g.itemPrice(PLACEABLE.rack) + g.itemPrice(PLACEABLE.s9) + g.itemPrice(PLACEABLE.s3)));
  const cash = g.s.cash; g.removeObject(o.uid); assert.equal(g.s.cash - cash, soll);
});

for (const [diff, faktor] of [['easy', 0.5], ['normal', 1], ['hard', 1.3]]) test(`${diff}: Staub- und Lüftervorfälle folgen der Verschleißrate, der Schalter der elektrischen Last`, () => {
  const g = farm(3), s = g.s; s.diff = diff;
  const o = stellen(g, 's3', 4, 'werkstatt');
  o.hp = 40.0099; o.dust = 0.79762; g.dayUpdate(true); schritt(g, 24);
  assert.equal(offen(g, 'dust').length, 1); assert.equal(offen(g, 'fan').length, 1);
  const stunde = Math.ceil(0.0099 * 24 / (0.02 * faktor));
  assert.equal(offen(g, 'fan')[0].hour, stunde); assert.equal(offen(g, 'dust')[0].hour, stunde);
  const ue = ueberlast(); ue.s.diff = diff; ue.dayUpdate(true);
  const r = ue.summary.keller.circuits[0].r; ue.opsStep(6);
  nah(offen(ue, 'breaker')[0].hour, 1 / ((r - 1) * 1.2));
});

test('Derselbe Ausfallwurf trifft auf Schwer häufiger und auf Entspannt seltener', t => {
  let wurf = 1;
  t.mock.method(Math, 'random', () => wurf);
  for (const [wert, defekte] of [[0.00015, [false, true, true]], [0.00024, [false, false, true]]]) {
    const ergebnis = ['easy', 'normal', 'hard'].map(diff => {
      wurf = 0.4;
      const g = farm(3); g.s.diff = diff;
      const o = stellen(g, 's3', 4, 'werkstatt');
      wurf = wert; schritt(g, 24); return o.broken;
    });
    assert.deepEqual(ergebnis, defekte);
  }
});
