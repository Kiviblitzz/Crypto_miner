import assert from 'node:assert/strict';
import test from 'node:test';
import { CHAPTERS, ERSTE_SCHRITTE } from '../src/data/world.js';
import { DELIVERY_TIME, Game } from '../src/sim/game.js';

function bisBestellung(g, umschlagZuerst = false) {
  const { s } = g;
  const ist = id => assert.equal(g.schritt()?.id, id);
  g.startTutor(true);
  ist('look');
  g.schrittUmgebung(35, 3, true);
  ist('look');
  g.schrittUmgebung(-25, 1.6, true);
  ist('move');
  g.schrittUmgebung(0, 1.59, true);
  ist('letter');
  assert.ok(g.has('letter'));
  if (umschlagZuerst) { g.readLetter('papa'); ist('letter'); }
  g.readLetter('deniz');
  if (!umschlagZuerst) { ist('envelope'); g.readLetter('papa'); }
  ist('parts');
  const text = g.schritt().text;
  g.schrittUmgebung(0, Infinity, false);
  assert.equal(g.schritt().text, text);
  for (const [i, t] of g.firstNeed().entries()) {
    assert.ok(g.pickUp(t)); ist(i === 2 ? 'carry' : 'parts');
  }
  g.schrittUmgebung(0, Infinity, true);
  ist('build');
  for (const [i, t] of g.firstNeed().entries()) {
    assert.ok(g.installLoose(1, t)); ist(i === 2 ? 'power' : 'build');
  }
  assert.ok(g.startMining(1));
  ist('chat');
  assert.ok(!g.has('market') && !g.has('build'));
  g.nachrichtenLesen(s.messages.filter(m => m.id === 'm0'));
  ist('chat');
  g.nachrichtenLesen(s.messages.filter(m => m.id === 'm0b'));
  ist('market');
  assert.ok(g.has('market') && !g.has('build'));
  assert.ok(g.learned('market'));
  ist('order');
  assert.ok(g.has('build') && !g.has('speed2'));
  assert.equal(g.orderPart('rhd5770'), 1);
  ist('ffwd');
  assert.ok(g.has('speed2') && !g.has('skills'));
  assert.equal(g.lesson(), null);
}

test('Vom ersten Blick bis zum Verkauf durch echte Handgriffe, mit einmaligem Abschluss', () => {
  const g = new Game(), s = g.s, bonus = [];
  g.on('bonus', b => bonus.push(b));
  const ist = id => {
    assert.equal(g.schritt()?.id, id);
    assert.ok(s.messages.filter(m => !m.read).length <= 3);
  };
  bisBestellung(g);
  assert.equal(g.waitTarget().kind, 'parcel');
  g.stepClock(1);
  ist('ffwd');
  g.stepClock(DELIVERY_TIME);
  ist('parcel');
  const paket = s.parcels[0].id;
  g.paketTragen(paket);
  ist('unpack');
  g.paketTragen(null);
  ist('parcel');
  g.paketTragen(paket);
  assert.equal(g.pickupParcel(paket).parts, 1);
  ist('install');
  assert.ok(!g.has('skills'));
  assert.ok(g.installPart(1, 'rhd5770'));
  ist('skill');
  assert.ok(g.has('skills'));
  g.learned('skills');
  ist('skill');
  assert.equal(g.startLearn('wartung'), '');
  ist('wait');
  assert.equal(g.waitTarget().kind, 'sell');
  for (let h = 0; h < 168 && !g.sellWorth(); h++) g.stepClock(Math.min(1, s.frac + 1 / 24));
  ist('sell');
  const ep = s.sk.ep;
  g.creditPending('BTC', g.pendingToday('BTC'));
  const erloes = g.sell('BTC', .5);
  assert.ok(erloes > 0);
  assert.equal(g.schritt(), null);
  const handelsEp = erloes < 1 ? 0 : Math.round(Math.min(75, Math.max(2, erloes / 10)));
  assert.equal(s.sk.ep - ep - handelsEp, 25);
  g.sell('BTC', 1); g.checkFeatures();
  assert.deepEqual(bonus.map(b => b.id), ['ersteSchritte']);
  assert.equal(g.visibleGoal(CHAPTERS[0])?.id, 'rig2');
  const gespeichert = structuredClone(s);
  const epNachVerkauf = s.sk.ep;
  assert.ok(g.load(gespeichert));
  assert.equal(g.s.sk.ep, epNachVerkauf);
  assert.equal(g.schritt(), null);
  assert.equal(bonus.length, 1);
});

test('Umschlag vor Brief, Paket am Morgen auch ohne Vorspulen', () => {
  const g = new Game();
  bisBestellung(g, true);
  g.s.frac = 21 / 24;
  g.advanceDay(); // Derselbe Tageswechsel wie beim Schlafen am Abend.
  assert.equal(g.schritt().id, 'parcel');
  assert.ok(!g.s.flags.usedVorspulen);
  g.paketTragen(g.s.parcels[0].id);
  assert.equal(g.schritt().id, 'unpack');
  assert.ok(g.load(structuredClone(g.s)));
  assert.equal(g.schritt().id, 'parcel');
});

test('Auch beim langen Warten bleibt Platz für Deniz und die übrige Post kommt nach', () => {
  const g = new Game(), s = g.s;
  g.startTutor(true);
  for (let i = 0; i < 4; i++) g.pushMsg({ from: 'Papa', text: 'Brief ' + i });
  g.pcIdea();
  for (let i = 0; i < 38; i++) {
    g.advanceDay();
    assert.ok(s.messages.filter(m => !m.read).length <= 3);
  }
  assert.ok(['m0', 'm0b'].every(id => s.messages.some(m => !m.read && m.id === id)));
  g.nachrichtenLesen(s.messages);
  g.checkMessages();
  assert.deepEqual(s.messages.filter(m => m.from === 'Papa' && !m.read).map(m => m.text), ['Brief 1', 'Brief 2', 'Brief 3']);
});

test('Ohne Anlernen kein Schritt, ältere Stände steigen beim offenen Handgriff ein', () => {
  const g = new Game();
  assert.equal(g.schritt(), null);
  bisBestellung(g);
  const alt = structuredClone(g.s);
  alt.learn = { cur: 'speed2', day: alt.day, q: ['sleep', 'parcel'], done: {} };
  assert.ok(g.load(structuredClone(alt)));
  assert.equal(g.schritt().id, 'ffwd');
  assert.equal(g.lesson(), null);
  g.advanceDay(); g.pickupParcel(g.s.parcels[0].id);
  assert.equal(g.schritt().id, 'install');
  assert.ok(g.load(structuredClone(g.s)));
  assert.equal(g.schritt().id, 'install');
  const direktkauf = structuredClone(alt);
  direktkauf.flags.parcels = false; direktkauf.orders = []; direktkauf.parcels = [];
  direktkauf.messages = direktkauf.messages.filter(m => m.id !== 'm0b');
  assert.ok(g.load(direktkauf));
  assert.equal(g.schritt().id, 'chat');
  g.nachrichtenLesen(g.s.messages);
  assert.equal(g.schritt().id, 'order');
  g.buyPart('rhd5770');
  assert.equal(g.schritt().id, 'install');
  assert.ok(CHAPTERS.slice(0, 2).every(ch => ch.goals.every(go => go.how?.text)));
  assert.equal(new Set(ERSTE_SCHRITTE.map(step => step.id)).size, 18);
});
