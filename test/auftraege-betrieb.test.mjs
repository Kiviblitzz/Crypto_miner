import test from 'node:test';
import assert from 'node:assert/strict';
import { JOB } from '../src/data/auftraege.js';
import { Game } from '../src/sim/game.js';
import { jobEventId, JOB_EVENTS } from '../src/sim/jobs.js';

function setup(chapter = 1) {
  const g = new Game();
  g.s.chapter = chapter;
  g.s.unlocked.push('keller', 'werkstatt');
  g.s.stats.trips = 1;
  return g;
}

function nextDay(g) { g.jobsDay(++g.s.day); }

test('Staubauftrag ab 30 % Staub, erledigt mit höchstens 15 % an allen Geräten', () => {
  const g = setup(), j = JOB.opa_staub;
  assert.ok(j);
  const pc = g.addObject('kinder', 'tower', 1, 1, 0, null, true);
  const rack = g.addObject('kinder', 'rack', 2, 1, 0, null, true);
  rack.items = [{ id: 's3', dust: 0.299 }];
  assert.equal(g.jobOk(j), false);
  rack.items[0].dust = 0.3;
  assert.equal(g.jobOk(j), true);
  assert.ok(g.jobAccept(j.id));
  pc.dust = 0.15; rack.items[0].dust = 0.151;
  nextDay(g);
  assert.equal(g.jobs()[0].progress, 0);
  rack.items[0].dust = 0.15;
  nextDay(g);
  assert.equal(g.s.jobs.done[j.id], g.s.day);
  assert.equal(g.s.rel.opa, 1);
});

test('Pflegeauftrag bei unter 70 % Zustand, erledigt mit allen Geräten über 70 %', () => {
  const g = setup(2), j = JOB.papa_pflege;
  assert.ok(j);
  const a = g.addObject('werkstatt', 's3', 1, 1, 0, null, true);
  const b = g.addObject('werkstatt', 's3', 2, 1, 0, null, true);
  a.hp = 70;
  assert.equal(g.jobOk(j), false);
  a.hp = 69;
  assert.equal(g.jobOk(j), true);
  g.jobAccept(j.id);
  a.hp = 70; b.hp = 90;
  nextDay(g);
  assert.equal(g.jobs()[0].progress, 0);
  a.hp = 71; b.broken = true;
  nextDay(g);
  assert.equal(g.jobs()[0].progress, 0);
  b.broken = false;
  nextDay(g);
  assert.equal(g.s.jobs.done[j.id], g.s.day);
});

test('Kreisauftrag zählt in Folge, Überlast und zurückgelegter Schalter brechen die Serie', () => {
  const g = setup(), j = JOB.papa_kreis;
  assert.ok(j);
  g.dayUpdate(true);
  const [a, b] = g.summary.keller.circuits;
  g.jobAccept(j.id);
  a.r = 1; b.r = 0;
  nextDay(g);
  assert.equal(g.jobs()[0].progressText, '1/14 Tage');
  b.r = 1.01;
  nextDay(g);
  assert.equal(g.jobs()[0].progressText, '0/14 Tage');
  b.r = 1;
  nextDay(g);
  assert.equal(g.jobs()[0].progressText, '1/14 Tage');
  b.tripped = true;
  nextDay(g);
  assert.equal(g.jobs()[0].progressText, '0/14 Tage');
  b.tripped = false;
  nextDay(g);
  g.s.fac.keller.opsDay = { day: g.s.day, trip: true };
  g.advanceDay();
  assert.equal(g.jobs()[0].progressText, '0/14 Tage');
  for (let d = 1; d < j.n; d++) nextDay(g);
  assert.equal(g.jobs()[0].progressText, '13/14 Tage');
  nextDay(g);
  assert.equal(g.s.jobs.done[j.id], g.s.day);
});

for (const [kind, id, same, other, chapter] of [
  ['clean', 'opa_staub', 'opa_leitung', 'papa_kreis', 1],
  ['fit', 'papa_pflege', 'papa_licht', 'jonas_warmgang', 2],
  ['load', 'papa_kreis', 'papa_licht', 'jonas_warmgang', 2],
]) {
  test(`${kind}: Fristablauf sperrt nur den Absender für 60 Tage`, () => {
    const g = setup(chapter), s = g.s, j = JOB[id], toasts = [];
    assert.ok(j);
    s.contacts.jonas = { met: s.day };
    const pc = g.addObject('kinder', 'tower', 1, 1, 0, null, true);
    pc.dust = 0.3;
    g.dayUpdate(true);
    g.summary.keller.circuits[0].r = 1.01;
    assert.ok(g.jobOk(JOB[same]));
    assert.ok(g.jobOk(JOB[other]));
    g.on('toast', (text) => toasts.push(text));
    g.jobAccept(id);
    const [{ until }] = s.jobs.on, cash = s.cash, rel = { ...s.rel };
    s.day = until - 1;
    g.jobsDay();
    assert.equal(s.jobs.on.length, 1);
    assert.deepEqual(s.jobs.mute, {});
    nextDay(g);
    assert.equal(s.jobs.done[id], 'miss');
    assert.equal(s.jobs.on.length, 0);
    assert.deepEqual(s.jobs.mute, { [j.who || j.contact]: until + 60 });
    assert.equal(s.cash, cash);
    assert.deepEqual(s.rel, rel);
    assert.ok(s.messages.some((m) => m.from === j.from && m.text === j.miss));
    assert.deepEqual(toasts, [`Auftrag geplatzt: ${j.title}. ${j.from} meldet sich erst mal nicht.`]);
    assert.equal(g.jobOk(JOB[same]), false);
    assert.equal(g.jobOk(JOB[other]), true);
    s.day = until + 59;
    assert.equal(g.jobOk(JOB[same]), false);
    s.day++;
    assert.equal(g.jobOk(JOB[same]), true);
  });
}

test('Alter Spielstand ohne Funkstille lädt, „Keine Zeit“ sperrt den Absender nicht', () => {
  const saved = setup();
  delete saved.s.jobs.mute;
  const g = new Game(), id = 'papa_kreis';
  assert.ok(g.load(JSON.stringify(saved.s)));
  assert.deepEqual(g.s.jobs.mute, {});
  const event = JOB_EVENTS.find((e) => e.id === jobEventId(id));
  assert.ok(event);
  assert.equal(g.evChoices(event)[0].hint, 'Belohnung: 200 $ · Papa +1 · Geplatzt: 2 Monate Funkstille');
  g.openEvent(event, event.id + ':' + g.s.day);
  g.chooseEvent(1);
  g.advanceDay();
  assert.equal(g.s.jobs.done[id], 'no');
  assert.deepEqual(g.s.jobs.mute, {});
});

test('Funkstille eines Geschäftskontakts bleibt im Spielstand erhalten', () => {
  const g = setup(3), s = g.s, j = JOB.lq_besuch;
  s.unlocked.push('halle');
  g.addObject('halle', 's3', 1, 1, 0, null, true).hp = 75;
  assert.equal(g.jobOk(j), false);
  s.contacts.lindqvist = { met: s.day };
  assert.equal(g.jobOk(j), true);
  assert.equal(g.jobOk(JOB.lq_katalog), true);
  g.openEvent(JOB_EVENTS.find((e) => e.job === j.id), jobEventId(j.id) + ':' + s.day);
  g.chooseEvent(0);
  s.day = s.jobs.on[0].until;
  g.jobsDay();
  const copy = new Game();
  assert.ok(copy.load(JSON.stringify(s)));
  assert.deepEqual(copy.s.jobs.mute, { lindqvist: s.day + 60 });
  assert.equal(copy.jobOk(JOB.lq_katalog), false);
  assert.equal(copy.jobOk(JOB.opa_kreise), true);
});
