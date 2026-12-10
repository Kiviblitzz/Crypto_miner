import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { toDay } from '../src/data/history.js';

function market() {
  const g = new Game(), s = g.s;
  s.day = toDay('2013-11-26');
  s.feat.buycoins = s.day;
  s.sk.known.limit = s.day;
  s.wallet.BTC.ex = 12;
  s.cash = 1234.56;
  g.dayUpdate(true);
  return g;
}

test('Kauf und Verkauf protokollieren die gebuchten Beträge auch im alten Spielstand', () => {
  const g = market(), saved = structuredClone(g.s);
  delete saved.trades;
  assert.ok(g.load(saved));
  const s = g.s, p = g.price('BTC'), fee = g.tradeFee(), cash = s.cash, coins = s.wallet.BTC.ex;
  const sold = coins * 0.25, earned = sold * p * (1 - fee);
  assert.equal(g.sell('BTC', 0.25), earned);
  assert.equal(s.cash, cash + earned);
  assert.equal(s.wallet.BTC.ex, coins - sold);
  const spent = 132.45, bought = spent * (1 - fee) / p;
  assert.equal(g.buy('BTC', spent), spent);
  assert.equal(s.cash, cash + earned - spent);
  assert.equal(s.wallet.BTC.ex, coins - sold + bought);
  assert.deepEqual(s.trades, [
    { d: s.day, coin: 'BTC', side: 'sell', n: sold, p, usd: earned },
    { d: s.day, coin: 'BTC', side: 'buy', n: bought, p, usd: spent },
  ]);
  assert.ok(g.load(structuredClone(s)));
  assert.deepEqual(g.s.trades, s.trades);
});

test('Nur ausgeführte Limits erscheinen, mit Ausführungstag, Tageskurs und Limit-Gebühr', () => {
  const g = market(), s = g.s, cash = s.cash, d = s.day + 1, p = g.price('BTC', d);
  assert.ok(g.limitAdd('BTC', 1, p * 2));
  g.limitDay(d);
  assert.ok(g.limitCancel(s.limits[0].id));
  for (const n of [2, 3]) assert.ok(g.limitAdd('BTC', n, p * 0.9));
  assert.equal(s.trades?.length || 0, 0);
  const fills = [2, 3].map(n => ({ d, coin: 'BTC', side: 'limit', n, p, usd: n * p * (1 - g.tradeFee(true)) }));
  g.limitDay(d);
  g.limitDay(d);
  assert.deepEqual(s.trades, fills);
  assert.equal(s.cash, cash + fills[0].usd + fills[1].usd);
  assert.equal(s.wallet.BTC.ex, 7);
});

test('Von 70 Trades bleiben die neuesten 60 in Buchungsreihenfolge', () => {
  const g = market();
  for (let i = 1; i <= 70; i++) assert.equal(g.buy('BTC', i / 10), i / 10);
  assert.deepEqual(g.s.trades.map(t => t.usd), Array.from({ length: 60 }, (_, i) => (i + 11) / 10));
});

test('Der tägliche Auto-Verkauf bringt Geld ein und lässt den Verlauf leer', () => {
  const g = new Game(), s = g.s;
  for (const k of Object.keys(s.loose)) g.pickUp(k);
  for (const k of ['mobo', 'cpu', 'psu']) g.installLoose(1, k);
  assert.ok(g.startMining(1));
  s.autoSell.BTC = 1;
  g.advanceDay();
  assert.ok(s.stats.sold > 0);
  assert.deepEqual(s.trades, []);
});
