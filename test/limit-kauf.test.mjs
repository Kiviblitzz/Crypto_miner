import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { toDay } from '../src/data/history.js';

function market() {
  const g = new Game(), s = g.s;
  s.day = toDay('2013-12-04');
  s.feat.buycoins = s.sk.known.limitkauf = s.day;
  s.cash = 1000;
  g.dayUpdate(true);
  return g;
}

for (const [fall, mark] of [['auf der Marke', 1024], ['unter der Marke', 1030]]) {
  test(`Limit-Kauf ${fall} bucht zum echten Tageskurs genau einmal`, () => {
    const g = market(), s = g.s, day = s.day + 1, p = g.price('BTC', day);
    const before = s.wallet.BTC.ex, toasts = [];
    g.on('toast', (msg) => toasts.push(msg));
    assert.equal(p, 1024);
    assert.ok(g.limitBuyAdd('BTC', s.cash / 2, mark));
    assert.equal(s.cash, 1000);
    g.limitDay(s.day); // 1.132 $: noch über der Marke
    assert.equal(s.wallet.BTC.ex, before);
    assert.deepEqual(s.trades, []);
    assert.equal(s.limitBuys.BTC.usd, 500);

    s.cash = 502.51; // reicht genau: 500 $ für Coins, Rest Limit-Gebühr
    g.limitDay(day);
    g.limitDay(day);
    assert.equal(s.cash, 0);
    assert.equal(s.wallet.BTC.ex, before + 500 / p);
    assert.deepEqual(s.trades, [{ d: day, coin: 'BTC', side: 'limitbuy', n: 500 / p, p, usd: 502.51 }]);
    assert.equal(s.limitBuys.BTC, undefined);
    assert.equal(toasts.filter(msg => msg.startsWith('Limit-Kauf ausgeführt:')).length, 1);
  });
}

test('Ein Cent zu wenig für die Gebühr: Auftrag verfällt ohne Teilkauf', () => {
  const g = market(), s = g.s, coins = s.wallet.BTC.ex, toasts = [];
  g.on('toast', (msg) => toasts.push(msg));
  assert.ok(g.limitBuyAdd('BTC', 500, 1030));
  s.cash = 502.50;
  g.limitDay(s.day + 1);
  assert.equal(s.cash, 502.50);
  assert.equal(s.wallet.BTC.ex, coins);
  assert.equal(s.limitBuys.BTC, undefined);
  assert.deepEqual(s.trades, []);
  assert.ok(toasts.includes('Limit-Kauf geplatzt: zu wenig Geld.'));
});

test('Centgenaues Restguthaben reicht, auch bei kleinem Einsatz', () => {
  const g = market(), s = g.s, day = s.day + 1;
  assert.ok(g.limitBuyAdd('BTC', 1.12, 1030));
  s.cash = 1.13;
  g.limitDay(day);
  assert.equal(s.cash, 0);
  assert.equal(s.trades[0].usd, 1.13);
  assert.equal(s.trades[0].n, 1.12 / g.price('BTC', day));
});

test('Ein Auftrag je Coin: neu setzen ersetzt ihn, Streichen betrifft nur diesen Coin', () => {
  const g = market(), s = g.s;
  assert.ok(g.limitBuyAdd('BTC', 100, 1030));
  assert.ok(g.limitBuyAdd('LTC', 250, 1));
  assert.ok(g.limitBuyAdd('BTC', 500, 1000));
  assert.deepEqual(s.limitBuys, { BTC: { usd: 500, p: 1000 }, LTC: { usd: 250, p: 1 } });
  assert.ok(g.limitBuyCancel('BTC'));
  g.limitDay(s.day + 2);
  assert.deepEqual(s.limitBuys, { LTC: { usd: 250, p: 1 } });
  assert.equal(s.cash, 1000);
  assert.deepEqual(s.trades, []);
});

test('Alter Stand lädt, ein gespeicherter Kauf nutzt am Tageswechsel die aktuelle Gebührenstufe', () => {
  const g = market(), old = structuredClone(g.s);
  delete old.limitBuys;
  assert.ok(g.load(old));
  g.s.sk.known.limitkauf = g.s.day;
  g.limitDay(g.s.day);
  assert.ok(g.limitBuyAdd('BTC', 500, 1030));
  assert.ok(g.load(JSON.stringify(g.s)));
  g.s.sk.known.limitkauf = g.s.day;
  g.s.diff = 'hard';
  g.advanceDay();
  assert.deepEqual(g.s.trades, [{ d: old.day + 1, coin: 'BTC', side: 'limitbuy', n: 500 / 1024, p: 1024, usd: 503.36 }]);
});

test('Setzen braucht sowohl die Kauf-Freigabe als auch die Fähigkeit', () => {
  const g = market(), s = g.s;
  delete s.feat.buycoins;
  assert.equal(g.limitBuyAdd('BTC', 100, 1000), false);
  s.feat.buycoins = s.day;
  delete s.sk.known.limitkauf;
  assert.equal(g.limitBuyAdd('BTC', 100, 1000), false);
  assert.equal(s.limitBuys?.BTC, undefined);
  assert.equal(s.cash, 1000);
});
