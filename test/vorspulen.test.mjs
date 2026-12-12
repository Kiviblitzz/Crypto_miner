import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { Game, DELIVERY_TIME, SEC_PER_DAY, waitSpeed } from '../src/sim/game.js';
import { CHAPTERS } from '../src/data/world.js';
import { TIPP } from '../src/data/tipps.js';
import { toDay } from '../src/data/history.js';

const hook = registerHooks({
  load(url, ctx, next) {
    return url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, ctx);
  },
});
let UI;
try { ({ UI } = await import('../src/ui/ui.js')); } finally { hook.deregister(); }

function controls(g) {
  const notices = [], events = [];
  g.on('vorspulen', (on, reason) => events.push([on, reason.kind]));
  return Object.assign(Object.create(UI.prototype), { g, notices, events,
    stickyModal: () => false, paintSpeed() {}, toast: (...args) => notices.push(args) });
}

function orderFirstGpu() {
  const g = new Game(), s = g.s;
  g.startTutor(true); g.schrittUmgebung(60, 1, true);
  g.readLetter('deniz'); g.readLetter('papa');
  for (const part of Object.keys(s.loose)) g.pickUp(part);
  const pc = g.facObjects('kinder')[0];
  for (const part of [...s.inv]) g.installLoose(pc.uid, part);
  assert.ok(g.startMining(pc.uid));
  for (const m of s.messages) m.read = true;
  g.checkFeatures(); g.learned('market');
  assert.equal(g.orderPart('rhd5770'), 1);
  return g;
}

test('Erste Bestellung: ein Tastendruck bis zur Zustellung um sieben', () => {
  const g = orderFirstGpu(), s = g.s, ui = controls(g);
  const target = g.waitTarget(), due = s.day + 1;
  assert.equal(g.schritt().id, 'ffwd');
  assert.equal(target.kind, 'parcel');
  assert.match(target.text, /^bis .*Paket.*morgen früh/);
  assert.equal(target.day, due + DELIVERY_TIME);
  assert.equal(target.done(s, g), false);
  assert.equal(ui.vorspulen(), true);
  assert.equal(s.speed, 3);
  assert.ok(s.flags.usedVorspulen);
  for (let hour = Math.ceil(s.frac * 24); hour <= 24; hour++) {
    g.stepClock(hour / 24); ui.checkVorspulen();
  }
  assert.equal(s.day, due);
  assert.equal(g.needsPlayer(), null);
  assert.match(ui.waitRun.target.text, /heute früh/);
  g.stepClock(DELIVERY_TIME - 1 / 1440); ui.checkVorspulen();
  assert.equal(s.parcels.length, 0);
  assert.ok(ui.spultVor());
  g.stepClock(DELIVERY_TIME); ui.checkVorspulen();
  assert.equal(target.done(s, g), true);
  assert.equal(s.parcels.length, 1);
  assert.equal(ui.spultVor(), false);
  assert.equal(s.speed, 1);
  assert.deepEqual(ui.events, [[true, 'parcel'], [false, 'parcel']]);
  assert.deepEqual(ui.notices.at(-1).slice(0, 2), ['Paket ist da', 'msg']);
  assert.equal(ui.vorspulen(true), false);
});

test('Sparziel für den Standort zählt Bargeld, Bezahlziel auch die verkaufbaren Coins', () => {
  const g = new Game(), s = g.s;
  s.flags.miningStarted = true;
  s.chapter = 3; s.unlocked.push('keller', 'werkstatt');
  s.cash = 19545;
  const site = g.waitTarget();
  assert.equal(site.kind, 'money');
  assert.match(site.text, /20\.000 \$/);
  assert.ok(!('day' in site));
  s.wallet.BTC.ex = 1e6;
  assert.equal(site.done(s, g), false);
  s.cash = 20000;
  assert.equal(site.done(s, g), true);
  s.chapter = 2; s.cash = 0; s.wallet.BTC.ex = 0;
  for (const go of CHAPTERS[2].goals) if (go.id !== 'gmbh') s.goals[go.id] = true;
  const pay = g.waitTarget();
  assert.equal(pay.kind, 'money');
  assert.match(pay.text, /25\.000 \$/);
  assert.equal(pay.done(s, g), false);
  s.wallet.BTC.cold = 1e7;
  assert.equal(pay.done(s, g), true);
  s.chapter = CHAPTERS.length - 1; s.unlocked.push('halle', 'rz', 'fjord');
  s.wallet.BTC.cold = 0;
  const wealth = g.waitTarget();
  assert.equal(wealth.kind, 'money');
  assert.match(wealth.text, /Vermögen/);
  assert.equal(wealth.done(s, g), false);
  s.cash += Math.ceil(1e8 - g.netWorth());
  assert.ok(wealth.done(s, g));
});

test('Kapitel-Wartedatum folgt Schwierigkeitsgrad und offenen Füllzielen', () => {
  for (const diff of ['normal', 'hard']) {
    const g = new Game(); g.newGame(diff);
    const s = g.s, ch = CHAPTERS[0];
    s.flags.miningStarted = true;
    for (const go of ch.goals) if (!go.skip) s.goals[go.id] = true;
    const target = g.waitTarget();
    assert.equal(target.kind, 'date');
    assert.equal(target.day, toDay(g.chMinDate(ch)));
    if (diff === 'normal') assert.equal(target.text, 'bis Januar 2011');
    assert.equal(target.done(s, g), false);
    s.day = target.day;
    assert.equal(target.done(s, g), true);
  }
});

test('Ohne laufenden PC kein Warteziel, danach Verkaufsschwelle oder Tagesabrechnung', () => {
  const g = new Game(), s = g.s;
  assert.equal(g.waitTarget(), null);
  s.flags.miningStarted = true;
  assert.equal(g.waitTarget().kind, 'mine');
  s.feat.market = 1;
  for (const go of CHAPTERS[0].goals) { if (go.id === 'sell') break; s.goals[go.id] = true; }
  const sell = g.waitTarget();
  assert.equal(sell.kind, 'sell');
  assert.equal(sell.done(s, g), false);
  s.wallet.BTC.ex = 1e4;
  assert.equal(sell.done(s, g), true);
});

test('Paket, Sicherung, Antwort, Auftrag und neuer Zielfortschritt brauchen den Spieler', () => {
  const g = new Game(), s = g.s;
  assert.equal(g.needsPlayer(), null);
  s.parcels.push({});
  assert.equal(g.needsPlayer().kind, 'parcel'); s.parcels.pop();
  s.fac.kinder.tripped = true;
  assert.equal(g.needsPlayer().kind, 'trip'); s.fac.kinder.tripped = false;
  s.ev.open = { id: 'bank' };
  assert.equal(g.needsPlayer().kind, 'event');
  s.ev.open = null;
  g.emit('vorspulen', true, g.waitTarget());
  s.jobs.on.push({ id: 'test' });
  assert.equal(g.needsPlayer().kind, 'job'); s.jobs.on.pop();
  s.goals.collect = true;
  assert.equal(g.needsPlayer().kind, 'goal');
  g.emit('vorspulen', false, g.needsPlayer());
  assert.equal(g.needsPlayer(), null);
  s.inc.push({ kind: 'fan', open: true, fac: 'kinder', uid: 1 });
  assert.equal(g.needsPlayer().kind, 'alarm');
});

test('Tempowahl berücksichtigt Wartedauer, Grafikkarte und Freischaltung', () => {
  assert.equal(waitSpeed(undefined, 6, false), 3);
  assert.equal(waitSpeed(undefined, 6, true), 4);
  assert.equal(waitSpeed(0.5, 6, true), 3);
  assert.equal(waitSpeed(3, 6, false), 4);
  for (const days of [0.5, 3, 14, 35]) {
    const seconds = days * SEC_PER_DAY[waitSpeed(days, 6, false)];
    assert.ok(seconds >= 5 && seconds <= 20);
  }
  for (const max of [1, 3, 4, 6]) for (const days of [undefined, 0.01, 2, 20, 31, 400]) {
    const speed = waitSpeed(days, max, true);
    assert.ok(speed <= max && speed !== 2);
    if (days > 30) assert.equal(speed, Math.min(5, max));
  }
});

test('Erreichtes Ziel stoppt ohne Unterbrechung, zweiter Tastendruck stoppt von Hand', () => {
  const g = new Game(), s = g.s, ui = controls(g);
  s.flags.miningStarted = true; s.feat.speed2 = 1;
  assert.equal(ui.vorspulen(true), true);
  assert.equal(ui.vorspulen(true), true);
  ui.checkVorspulen(); s.day++; ui.checkVorspulen();
  assert.equal(s.speed, 1);
  assert.deepEqual(ui.events, [[true, 'mine'], [false, 'mine']]);
  assert.ok(ui.vorspulen());
  assert.equal(ui.vorspulen(), false);
  assert.equal(ui.vorspulen(false), false);
  assert.deepEqual(ui.events.at(-1), [false, 'manual']);
});

test('Zu früh am Bett: Vorspulen hält um 20 Uhr zum Schlafengehen', () => {
  const g = new Game(), s = g.s, ui = controls(g);
  s.flags.miningStarted = true; s.feat.speed2 = 1; s.frac = 18 / 24;
  assert.equal(g.waitTarget().kind, 'mine');
  ui.useProp({ action: 'sleep' });
  assert.equal(g.waitTarget().kind, 'sleep');
  assert.ok(ui.vorspulen());
  s.frac = 20 / 24; ui.checkVorspulen();
  assert.equal(s.speed, 1);
  assert.deepEqual(ui.events.at(-1), [false, 'sleep']);
});

test('Manuelle Tempostufe beendet das Vorspulen und behält die gewählte Stufe', () => {
  const g = orderFirstGpu(), ui = controls(g);
  assert.ok(ui.vorspulen());
  ui.setSpeed(2);
  assert.equal(g.s.speed, 2);
  assert.equal(ui.spultVor(), false);
  assert.deepEqual(ui.events.at(-1), [false, 'manual']);
});

test('Ein neuer Hitzealarm beendet das Vorspulen beim nächsten Zeitschritt', () => {
  const g = orderFirstGpu(), ui = controls(g);
  assert.ok(ui.vorspulen());
  ui.brakeAlarm = { e: { kind: 'heating' }, state: g.s };
  ui.setSpeed(3);
  ui.checkVorspulen();
  assert.equal(g.s.speed, 1);
  assert.deepEqual(ui.events.at(-1), [false, 'alarm']);
});

test('„Die Uhr steht“ wartet auf echtes Vorspulen, direkte Tempostufen laden unverändert', () => {
  const g = new Game(), s = g.s;
  const c = { s, mining: true, has: () => true, closedLong: true, did: { fast: 1 } };
  assert.ok(!TIPP.fenster.wann(c));
  for (let speed = 0; speed <= 6; speed++) {
    assert.ok(g.load({ ...structuredClone(s), speed }));
    assert.equal(g.s.speed, speed);
    assert.ok(!g.s.flags.usedVorspulen);
  }
  c.s.flags.usedVorspulen = true;
  assert.ok(TIPP.fenster.wann(c));
});
