import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { needsCleaning } from '../src/sim/zustand.js';
import { CHAPTERS } from '../src/data/world.js';
import { toDay } from '../src/data/history.js';
import { PLACEABLE } from '../src/data/hardware.js';
import { SKILLS, SKILL, SKILL_CAT, TREE } from '../src/data/skills.js';

function farm(site = 'werkstatt') {
  const g = new Game(), s = g.s;
  s.chapter = 1; s.current = site; s.flags.sk2 = 1; s.opsHours = 0; s.frac = 0;
  s.unlocked.push(...['keller', 'werkstatt', 'halle'].slice(0, ['keller', 'werkstatt', 'halle'].indexOf(site) + 1));
  s.cash = 100000; g.dayUpdate(true); return g;
}
const learn = (g, id) => { g.givePoints(4); assert.equal(g.startLearn(id), ''); };

test('Baum hat Lernwege, gültige Voraussetzungen und sechs spielbare Betriebsknoten', () => {
  assert.equal(new Set(SKILLS.map(k => k.id)).size, SKILLS.length);
  for (const k of SKILLS) {
    assert.ok(SKILL_CAT[k.cat] && k.learn.length, k.id);
    assert.ok(k.learn.every(w => w.via === 'msg' || (w.via === 'pts' && w.n > 0)), k.id);
    assert.ok((k.needs || []).every(id => SKILL[id]), k.id);
  }
  const branch = TREE.filter(k => k.cat === 'betrieb');
  assert.equal(branch.length, 6);
  assert.ok(branch.every(k => k.can && !/\d|%/.test(k.can) && !k.desc.includes('%')));
});

test('Lastwächter wirkt erst aufgestellt, je Standort bis zum Verkauf des letzten Geräts', () => {
  const g = farm('halle'), s = g.s, d = PLACEABLE.lastwaechter;
  assert.ok(!g.shopList(d.cat, 'keller').includes(d) && g.shopList(d.cat, 'werkstatt').includes(d));
  const buy = id => g.addObject(id, d.id, 4, 3, 0);
  assert.equal(buy('werkstatt'), null); learn(g, d.skill);
  assert.equal(buy('keller'), null);
  const cash = s.cash; assert.ok(g.orderPlace(d.id));
  assert.equal(s.cash, cash - g.itemPrice(d)); assert.equal(s.fac.werkstatt.lastw, false);
  g.deliverDue(s.day + 1); g.pickupParcel(s.parcels[0].id);
  const guard = g.placeStock(s.unpacked[0].sid, 'werkstatt', 1, 3, 0);
  assert.ok(guard && s.fac.werkstatt.lastw);
  const other = buy('werkstatt'); assert.ok(g.moveObject(guard.uid, 'halle'));
  assert.ok(s.fac.werkstatt.lastw && s.fac.halle.lastw);
  g.removeObject(other.uid); assert.equal(s.fac.werkstatt.lastw, false);
  const saved = structuredClone(s); delete saved.fac.halle.lastw; saved.fac.werkstatt.lastw = true;
  assert.ok(g.load(saved)); assert.equal(g.s.fac.werkstatt.lastw, false); assert.ok(g.s.fac.halle.lastw);
  g.removeObject(guard.uid); assert.equal(g.s.fac.halle.lastw, false);
});

test('Vorhänge schließen die Lücken zwischen Racks und kühlen die zweite Reihe', t => {
  const g = farm('halle'), backs = [];
  g.s.day = toDay('2014-08-01');
  const curtain = PLACEABLE.vorhang;
  assert.ok(!g.shopList(curtain.cat, 'werkstatt').includes(curtain) && g.shopList(curtain.cat, 'halle').includes(curtain));
  learn(g, 'kaltgang');
  for (let i = 0; i < 10; i++) {
    const o = g.addObject('halle', 'rack', 6.5 + (i % 5) * 2, i < 5 ? 5.75 : 8.75, i < 5 ? 2 : 0, null, true);
    o.items = Array.from({ length: 4 }, () => ({ id: 's9', b: 0 })); o.mode = 'on';
    if (i >= 5) backs.push(o);
  }
  g.addObject('halle', 'indfan', 5.5, 7.25, 1, null, true);
  const inlet = () => backs.reduce((sum, o) => sum + g.summary.halle.per.get(o.uid).tIn, 0) / backs.length;
  const open = inlet(), watts = g.summary.halle.watt, curtains = [];
  curtains.push(g.addObject('halle', 'vorhang', 7.5, 9.05, 0));
  const single = inlet();
  for (let i = 1; i < 4; i++) curtains.push(g.addObject('halle', 'vorhang', 7.5 + i * 2, 9.05, 0));
  const closed = inlet();
  t.diagnostic(`Zweite Reihe offen / ein Segment / dicht: ${[open, single, closed].map(v => v.toFixed(2)).join(' / ')} °C`);
  assert.ok(open - closed >= 3, String(open - closed));
  assert.ok(open > single && single - closed >= (open - closed) / 2);
  assert.equal(g.summary.halle.watt, watts);
  for (const o of curtains) o.rot = 1;
  g.dayUpdate(true); assert.ok(inlet() - closed > 0.25);
  for (const o of curtains) g.removeObject(o.uid);
  assert.equal(inlet(), open);
});

test('Von Hand ein Einschub, mit Druckluft alle, auch nach Speichern mitten beim Putzen', () => {
  const g = farm(), o = g.addObject('werkstatt', 'shelf', 3, 2, 0, null, true);
  o.items = Array.from({ length: 4 }, () => ({ id: 's3', b: 0 })); o.dust = 1;
  assert.ok(g.cleanDevice(o.uid)); assert.equal(o.dust, 0.75);
  assert.ok(g.load(JSON.stringify(g.s))); assert.ok(g.cleanDevice(o.uid));
  assert.equal(g.findObj(o.uid).dust, 0.5);
  assert.ok(needsCleaning({ type: 'shelf', dust: 0.125, items: [{ dust: 1 }] }));
  learn(g, 'druckluft'); assert.ok(g.cleanDevice(o.uid)); assert.equal(g.findObj(o.uid).dust, 0);
  assert.equal(g.cleanDevice(o.uid), false);
});

test('Lüftertausch selbst mit Fähigkeit oder gegen Geld beim Dienst', () => {
  const g = farm(), o = g.addObject('werkstatt', 's3', 3, 2, 0, null, true); o.hp = 19;
  assert.equal(g.replaceFan(o.uid, { ok: true }), false);
  const c = g.repairCost(o), cash = g.s.cash;
  assert.ok(c > 0 && g.repair(o.uid)); assert.equal(g.s.cash, cash - c); assert.equal(o.hp, 70);
  learn(g, 'lueftertausch'); o.hp = 39;
  assert.ok(g.repairSelf(o.uid, { kind: 'luefter', ok: true })); assert.equal(o.hp, 70); assert.equal(g.s.cash, cash - c);
});

test('Robi legt nur mit Fähigkeit und Strom Schalter um und verbraucht eine Fahrt', () => {
  const g = farm(), f = g.s.fac.werkstatt;
  const bot = g.addObject('werkstatt', 'robi', 1, 3, 0, null, true);
  const targets = Array.from({ length: g.roboJobs(bot) }, () => g.addObject('werkstatt', 's3', 6, 4, 0, null, true));
  f.breakers[1].tripped = true; g.dayUpdate(true); g.robotDay(); assert.ok(f.breakers[1].tripped);
  g.learnSkill('robo_usb', 'msg'); learn(g, 'robo_schalter');
  bot.mode = 'off'; g.dayUpdate(true); g.robotDay(); assert.ok(f.breakers[1].tripped);
  bot.mode = 'auto'; g.dayUpdate(true); learn(g, 'druckluft'); learn(g, 'robo_putzt');
  const rides = []; g.on('robo', (...args) => rides.push(args));
  targets.forEach(o => { o.dust = 1; }); g.robotDay();
  assert.equal(f.breakers[1].tripped, false); assert.equal(f.lastw, false);
  assert.deepEqual(rides[0], ['werkstatt', bot.uid, null, 'breaker', 1]);
  assert.equal(rides.length, g.roboJobs(bot)); assert.equal(targets.filter(o => o.dust > 0).length, 1);
});

test('Schalterwoche zählt sieben saubere Tage nach dem letzten Ausfall und zahlt einmal', () => {
  const g = farm('keller'), f = g.s.fac.keller, rewards = [];
  g.on('bonus', b => rewards.push(b.id));
  for (let i = 0; i < 3; i++) g.advanceDay();
  assert.equal(g.s.streak.b2schalter, 3);
  const m = g.addObject('keller', 's19', 1, 1, 0, null, true); m.mode = 'on';
  g.dayUpdate(true); g.opsStep(6); assert.ok(f.breakers[0].tripped);
  g.removeObject(m.uid); g.resetBreaker('keller', 0); g.advanceDay();
  assert.equal(g.s.streak.b2schalter, 0);
  for (let i = 0; i < 6; i++) g.advanceDay();
  assert.ok(!g.s.bonus.b2schalter); const ep = g.s.sk.ep;
  g.advanceDay(); assert.equal(g.s.sk.ep, ep + 30);
  g.advanceDay(); assert.deepEqual(rewards.filter(id => id === 'b2schalter'), ['b2schalter']);
});

test('Einlassbonus braucht laufende Last und kühle Einlässe am selben Standort', () => {
  const g = farm('halle'), s = g.s, rewards = [];
  g.on('bonus', b => rewards.push(b.id));
  assert.equal(g.bonusCh(), CHAPTERS[1]);
  const miners = Array.from({ length: 5 }, (_, i) => {
    const o = g.addObject('halle', 's19', 1 + 4 * i, 3, 0, null, true); o.mode = 'off'; return o;
  });
  s.flags.opsGrace = 0; s.opsHours = 15;
  g.dayUpdate(true); assert.ok(!s.bonus.b3einlass);
  s.mods.push({ key: 'cool', fac: 'halle', mult: 0.15, until: s.day + 2 });
  for (const m of miners) m.mode = 'on';
  g.dayUpdate(true); assert.ok(g.summary.halle.tMax > 32); assert.ok(!s.bonus.b3einlass);
  miners[0].mode = 'off'; s.mods.pop(); g.dayUpdate(true);
  assert.ok(g.summary.halle.watt < 15000); assert.ok(!s.bonus.b3einlass);
  const ep = s.sk.ep; miners[0].mode = 'on'; g.dayUpdate(true); g.checkBonus();
  assert.ok(s.bonus.b3einlass); assert.equal(s.sk.ep, ep + 50);
  assert.deepEqual(rewards.filter(id => id === 'b3einlass'), ['b3einlass']);
});

test('Pflegebonus prüft am Monatsende auch abgestellte Geräte und einzelne defekte Einschübe', () => {
  const g = farm('keller'), s = g.s, b = CHAPTERS[1].bonus.find(b => b.id === 'b2pflege');
  const o = g.addObject('keller', 'shelf', 3, 3, 0, null, true);
  o.items = [{ id: 's3', b: 0 }]; o.mode = 'off'; o.hp = 80;
  s.day = toDay('2011-01-31'); g.advanceDay(); assert.ok(!s.bonus[b.id]);
  o.hp = 81; g.checkBonus(); assert.ok(!s.bonus[b.id]);
  o.items[0].b = 1; s.day = toDay('2011-02-28'); g.advanceDay(); assert.ok(!s.bonus[b.id]);
  o.items[0].b = 0; s.day = toDay('2011-03-31'); const ep = s.sk.ep;
  g.advanceDay(); assert.equal(s.bonus[b.id], s.day); assert.equal(s.sk.ep - ep, 25);
});

test('Alle Extras bleiben ab Kapitel zwei offen und der Kapitelwechsel geht auch ohne sie', () => {
  const ids = ['b2schalter', 'b3einlass', 'b2pflege'];
  for (const [i, ch] of CHAPTERS.entries()) for (const id of ids) {
    assert.equal(ch.bonus.filter(b => b.id === id).length, Number(i >= 1));
    assert.ok(!ch.goals.some(goal => goal.id === id));
  }
  const g = farm('keller');
  for (const goal of CHAPTERS[1].goals) g.s.goals[goal.id] = true;
  g.checkGoals(); assert.equal(g.s.chapter, 2); assert.ok(ids.every(id => !g.s.bonus[id]));
});

test('Schwierigkeit skaliert Staub und Zustandsverlust am laufenden Gerät', () => {
  for (const [diff, factor] of [['easy', 0.5], ['normal', 1], ['hard', 1.3]]) {
    const g = farm(); g.s.diff = diff;
    const o = g.addObject('werkstatt', 's3', 1, 2, 0, null, true);
    o.mode = 'on'; g.dayUpdate(true); g.opsStep(12);
    assert.ok(Math.abs(o.dust - 0.004 * 1.2 * factor / 2) < 1e-8);
    assert.ok(Math.abs(o.hp - (100 - 0.02 * factor / 2)) < 1e-8);
  }
});
