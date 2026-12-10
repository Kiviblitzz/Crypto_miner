import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { toDay } from '../src/data/history.js';
import { PLACEABLE, PART } from '../src/data/hardware.js';

function market(site = 'werkstatt', seed = 42) {
  const g = new Game(), s = g.s;
  s.chapter = 2; s.unlocked.push(site); s.current = site;
  s.day = toDay('2017-03-06'); s.cash = 100000; s.ek.seed = seed;
  s.sk.known.gebraucht = s.day; g.dayUpdate(true);
  return g;
}

test('Wochenangebote haben feste Verkäufer, Zustandsbänder und eine zum Modell passende Laufzeit', () => {
  const g = market(), classes = new Set(), sellers = new Set(), runtimes = new Set();
  for (let week = 0; week < 30; week++, g.s.day += 7) {
    const offers = g.usedOffers();
    assert.deepEqual(offers, g.usedGen(g.usedWeek()));
    for (const x of offers) {
      classes.add(x.cond); sellers.add(x.seller);
      const [lo, hi, d0, d1] = { A: [85, 95, 0, 0.1], B: [35, 80, 0.2, 0.6], C: [0, 0, 0.4, 0.8] }[x.cond];
      assert.ok(x.hp >= lo && x.hp <= hi && x.dust >= d0 && x.dust <= d1);
      const years = g.usedRunYears(x);
      runtimes.add(years);
      assert.ok(Number.isInteger(years) && years >= 0 && years * 365 <= x.age);
      const release = Math.max(PLACEABLE[x.type].releaseDay, PART[x.parts?.gpus[0]]?.releaseDay ?? 0);
      assert.ok(years * 365 <= g.s.day - release);
    }
  }
  assert.deepEqual(classes, new Set(['A', 'B', 'C']));
  assert.ok(runtimes.has(0) && runtimes.has(1) && runtimes.has(2));
  assert.deepEqual(sellers, new Set(['Mining-Micha', 'Frau Kowalczyk', 'rig_ralf', 'Kellerkind_88', 'Hashbert', 'Svenja K.', 'BTC_Bernd', 'Gerda (Enkel hilft)', 'Dr. Blockzeit', 'Olli aus Lindental']));
});

test('Kaufen und Aufstellen übernimmt Zustand und Staub und macht den schleifenden Lüfter reparierbar', () => {
  const g = market('werkstatt', 2);
  const x = g.usedOffers().find(x => x.cond === 'B' && x.hp < 40);
  assert.ok(x);
  assert.ok(g.usedBuy(x.oid));
  const stock = g.s.unpacked.at(-1), o = g.placeStock(stock.sid, 'werkstatt', 4, 4, 0);
  assert.ok(o); assert.equal(o.hp, x.hp); assert.equal(o.dust, x.dust);
  assert.equal(g.summary.werkstatt.per.get(o.uid).st, 'fan');
  assert.ok(g.canReplaceFan(o));
});

test('Gebrauchte C-Ware behält ihren Defekt und Staub über Paketlieferung und Neuladen', () => {
  const g = market('keller', 2), x = g.usedOffers().find(x => x.cond === 'C');
  assert.ok(g.usedBuy(x.oid));
  const copy = new Game();
  assert.ok(copy.load(JSON.stringify(g.s)));
  const [parcel] = copy.deliverDue(copy.s.day + 1);
  assert.ok(copy.pickupParcel(parcel.id));
  const stock = copy.s.unpacked.at(-1), o = copy.placeStock(stock.sid, 'keller', 4, 4, 0);
  assert.ok(o.broken && o.wreck); assert.equal(o.hp, 0); assert.equal(o.dust, x.dust);
});

test('Mängel bringen genau einen Nachlass, nur mit Fähigkeit und höchstens bis zur Händlergrenze', () => {
  for (const [cond, hp, dust, atFloor] of [['B', 62, 0.40, false], ['B', 39, 0.20, false], ['C', 0, 0.75, true]]) {
    const g = market(), x = g.usedOffers()[0], floor = g.usedFloor(x);
    Object.assign(x, { cond, hp, dust, price: atFloor ? floor + 1 : 1000 });
    const price = x.price;
    assert.equal(g.usedHaggle(x), null); assert.equal(x.price, price);
    g.s.sk.known.feilschen = g.s.day;
    assert.equal(g.usedHaggle(x), 'Na gut, 10 % runter.');
    const agreed = atFloor ? floor : 900;
    assert.equal(x.price, agreed);
    assert.equal(g.usedHaggle(x), null);
    const cash = g.s.cash; assert.ok(g.usedBuy(x.oid)); assert.equal(g.s.cash, cash - agreed);
  }
});

test('Ohne Mangel bleibt die Antwort je Angebot fest, Absagen entfernen nur diese Karte', () => {
  const g = market(), results = new Set();
  for (let week = 0; week < 25 && results.size < 3; week++, g.s.day += 7) {
    const x = g.usedOffers()[0];
    Object.assign(x, { cond: 'B', hp: 40, dust: 0.39, price: 10 * g.usedFloor(x) });
    const snapshot = JSON.stringify(g.s), ids = g.usedOffers().map(o => o.oid), price = x.price;
    const attempt = (game, offer) => {
      game.s.sk.known.feilschen = game.s.day;
      const msg = game.usedHaggle(offer);
      assert.equal(game.usedHaggle(offer), null);
      if (msg === 'Dann eben nicht.') {
        assert.deepEqual(game.usedOffers().map(o => o.oid), ids.slice(1));
        assert.equal(game.usedBuy(offer.oid), null);
      } else {
        assert.equal(offer.price, msg === 'Okay, 5 % runter.' ? Math.round(price * 0.95) : price);
        assert.equal(game.usedFind(offer.oid), offer);
      }
      return msg;
    };
    const msg = attempt(g, x), copy = new Game();
    assert.ok(copy.load(snapshot)); assert.equal(attempt(copy, copy.usedFind(x.oid)), msg);
    assert.ok(copy.load(JSON.stringify(g.s))); copy.s.sk.known.feilschen = copy.s.day;
    const after = copy.usedFind(x.oid);
    if (msg === 'Dann eben nicht.') assert.equal(after, null);
    else assert.equal(copy.usedHaggle(after), null);
    results.add(msg);
  }
  assert.deepEqual(results, new Set(['Okay, 5 % runter.', 'Preis steht.', 'Dann eben nicht.']));
});

test('Alter Spielstand ergänzt laufende Angebote und behält Preise und verkaufte Karten', () => {
  const g = market(), original = g.usedOffers();
  original[0].sold = 1;
  const save = structuredClone(g.s);
  for (const x of save.ek.used.list) {
    delete x.hp; delete x.dust; delete x.seller;
  }
  const copy = new Game(); assert.ok(copy.load(save));
  assert.deepEqual(copy.usedOffers(), original);
  assert.ok(copy.usedOffers().every(x => Number.isFinite(x.hp) && Number.isFinite(x.dust) && x.seller));
  copy.s.sk.known.feilschen = copy.s.day;
  assert.equal(copy.usedHaggle(copy.usedOffers()[0]), null);
});

test('Laden vor dem ersten Marktbesuch ergibt dieselben Angebote, auch bei alter leerer Saat', () => {
  const old = market(); old.s.ek.seed = 0;
  const save = JSON.stringify(old.s), a = new Game(), b = new Game();
  assert.ok(a.load(save)); assert.ok(b.load(save));
  assert.ok(a.usedOffers().length > 0);
  assert.deepEqual(a.usedOffers(), b.usedOffers());
});
