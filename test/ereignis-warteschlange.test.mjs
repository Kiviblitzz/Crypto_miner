import test from 'node:test';
import assert from 'node:assert/strict';
import { EVENT } from '../src/data/events.js';
import { toDay } from '../src/data/history.js';
import { Game } from '../src/sim/game.js';
import { pack, unpack } from '../src/sim/saves.js';

const christmas = toDay('2010-12-23');

function calendarGame(day, ...ids) {
  const g = new Game();
  g.s.day = day;
  g.s.flags.miningStarted = true;
  for (const id of Object.keys(EVENT)) {
    if (!ids.includes(id)) g.s.ev.done[id] = day;
  }
  return g;
}

function openOffer(g) {
  g.openEvent(EVENT.auftrag_opa_leitung, 'auftrag_opa_leitung');
}

test('Weihnachten erscheint nach Opas Auftrag auch außerhalb des Kalenderfensters genau einmal', () => {
  const g = calendarGame(christmas - 1, 'xmas');
  openOffer(g);
  for (let day = christmas; day <= christmas + 6; day++) {
    g.s.day = day;
    g.checkEvents();
  }
  assert.equal(g.s.ev.open?.id, 'auftrag_opa_leitung');
  assert.equal(g.s.ev.done['xmas:2010'], christmas);

  g.chooseEvent(1);
  g.checkEvents();
  assert.equal(g.s.ev.open?.id, 'xmas');
  assert.equal(g.s.ev.open.key, 'xmas:2010');
  g.chooseEvent(1);
  g.checkEvents();
  assert.equal(g.s.ev.open, null);
});

test('Zwei Ereignisse mit demselben engen Kalenderfenster erscheinen nacheinander', t => {
  const e = EVENT.abi, when = e.when;
  e.when = { date: '2010-12-23', window: 0 };
  t.after(() => { e.when = when; });
  for (const withOffer of [false, true]) {
    const g = calendarGame(christmas, 'xmas', 'abi');
    if (withOffer) openOffer(g);
    g.checkEvents();
    assert.equal(g.s.ev.done.abi, christmas);
    g.s.day += 6;

    if (withOffer) {
      assert.equal(g.s.ev.open?.id, 'auftrag_opa_leitung');
      g.chooseEvent(1);
      g.checkEvents();
    }
    assert.equal(g.s.ev.open?.id, 'xmas');
    g.chooseEvent(1);
    g.checkEvents();
    assert.equal(g.s.ev.open?.id, 'abi');
  }
});

test('Vorgemerkte Ereignisse erscheinen bis Tag 14 und verfallen ab Tag 15 ohne Folgen', () => {
  const due = toDay(EVENT.festplatte.when.date);
  for (const delay of [14, 15]) {
    const g = calendarGame(due - 1, 'festplatte');
    g.s.wallet.BTC.ex = 2;
    openOffer(g);
    g.s.day = due;
    g.checkEvents();
    assert.equal(g.s.ev.done.festplatte, due);
    g.chooseEvent(1);

    g.s.day = due + delay;
    const before = structuredClone(g.s);
    const toasts = [];
    g.on('toast', text => toasts.push(text));
    g.checkEvents();
    assert.deepEqual(g.s.ev.later, []);
    if (delay === 14) assert.equal(g.s.ev.open?.id, 'festplatte');
    else {
      before.ev.later = [];
      assert.deepEqual(g.s, before);
      assert.deepEqual(toasts, []);
    }
  }
});

test('Laden erhält das vorgemerkte Weihnachtsereignis samt Jahrgang', () => {
  const g = calendarGame(christmas, 'xmas');
  openOffer(g);
  g.checkEvents();

  const save = unpack(pack(g.s).text);
  assert.equal(save.ok, true);
  const loaded = new Game();
  assert.equal(loaded.load(save.state), true);
  assert.equal(loaded.s.ev.open?.id, 'auftrag_opa_leitung');
  loaded.s.day = toDay('2011-01-02');
  loaded.chooseEvent(1);
  loaded.checkEvents();
  assert.equal(loaded.s.ev.open?.id, 'xmas');
  assert.match(loaded.evText(EVENT.xmas), /Dein erstes Weihnachten/);
});
