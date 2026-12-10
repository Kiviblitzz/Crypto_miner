// Szenarien zu den Funden des kritischen Code-Prüfers nach Runde 6b (14 neue Fähigkeiten). Nur Logik in Node, kein Browser.
// Je Fund eine Prüfung: Gebrauchtmarkt ohne Geld aus dem Nichts, Solo nur bei Bitcoin, Rückkehr von den Nachbarn keine Umzugskiste,
// Vorbestellen belegt Platz, Reparatur räumt C-Markierung und alte Vorwarnung ab, Dual-Mining nur mit genug Netzteil, Wärme bei Auto-Pause anteilig.
import { toDay } from '../../src/data/history.js';
import { Game } from '../../src/sim/game.js';

const prep = (d) => { const g = new Game(); g.newGame('normal'); const s = g.s; s.flags.miningStarted = true; s.flags.tutor = 0; s.ev.open = null; s.ev.later = []; s.day = toDay(d); s.cash = 1e6; s.frac = 0; delete s.mineAcc; return g; };
const unlock = (s, l) => { for (const id of l) if (!s.unlocked.includes(id)) s.unlocked.push(id); };
const learn = (g, l) => { for (const k of l) g.s.sk.known[k] = g.s.day; };
const rigAt = (g, x, psu, gpus, extra = {}) => { const o = g.addObject('werkstatt', 'frame6', x, 3, 0, { mobo: 'b250_8', cpu: 'zen1800', psu, gpus }, true); Object.assign(o, { os: 'linux', mode: 'on' }, extra); g.dayUpdate(true); return o; };

export const SCENARIOS_PRUEFER6B = [
  {
    name: 'pruefer-6b', title: 'Prüfer-Funde Runde 6b: kein Gewinn mit Gebrauchtware, Solo nur Bitcoin, Nachbarn ≠ Umzugskiste, Vorbestellung belegt Platz, Reparatur räumt auf, Dual braucht Netzteil, Wärme anteilig',
    async run(t) {
      // 1. Gebrauchtmarkt: kein Angebot unter dem Wiederverkaufswert – über ein Jahr, auch in den Schwemmen 2015, 2018 und nach dem Merge
      for (const d of ['2015-06-01', '2016-06-01', '2018-10-01', '2021-04-01', '2022-10-01']) {
        const g = prep(d); unlock(g.s, ['keller', 'werkstatt', 'halle']); learn(g, ['gebraucht']);
        const all = []; for (let w = 0; w < 52; w++) all.push(...g.usedGen(g.usedWeek() + w));
        const val = (x) => g.objectValue(x.k === 'rig' ? { type: x.type, parts: x.parts } : { type: x.type }), bad = all.filter((x) => !(x.price > val(x)));
        t.check(all.length > 100 && !bad.length, `${d}: ${all.length} Angebote, keins unter dem Wiederverkaufswert (${bad.slice(0, 2).map((x) => `${x.type} ${x.cond} ${x.price} $ ≤ ${val(x)} $`).join(', ') || 'ok'})`);
      }
      // 2. Solo nur bei Bitcoin: Litecoin-Miner bekommt keinen Solo-Schalter, Bitcoin-Miner schon
      { const g = prep('2018-03-01'); unlock(g.s, ['keller', 'werkstatt']); learn(g, ['pool']);
        const l3 = g.addObject('werkstatt', 'l3', 3, 3, 0, null, true), s9 = g.addObject('werkstatt', 's9', 5, 3, 0, null, true); g.dayUpdate(true);
        t.check(!g.soloBtc(l3) && !g.setSolo(l3.uid, true) && !l3.solo, 'L3+ (Litecoin): Solo lässt sich nicht einschalten');
        t.check(g.soloBtc(s9) && g.setSolo(s9.uid, true) && s9.solo === 1, 'S9 (Bitcoin): Solo geht'); }
      // 3. Von den Nachbarn zurück: normales Gerät im Bestand, keine „Umzugskisten auspacken“-Zeile
      { const g = prep('2023-04-02'); unlock(g.s, ['keller', 'werkstatt']);
        g.stockAdd({ type: 's9', coin: 'auto', moved: { type: 's9', bought: g.s.day - 2000 }, from: 'nachbarn' });
        t.check(g.moveCrates().length === 0, 'Zurück von den Nachbarn zählt nicht als Umzugskiste');
        g.stockAdd({ type: 's9', coin: 'auto', moved: { type: 's9' } }); t.check(g.moveCrates().length === 1, 'Echte Umzugskiste zählt weiter'); }
      // 4. Offene Vorbestellungen belegen Stellplätze (sonst ist am Liefertag alles übervoll)
      { const g = prep('2013-03-01'); unlock(g.s, ['keller']); learn(g, ['vorbestellen']); const e = g.ekS();
        const n0 = g.pendingSlots(); e.pre.push({ id: 'gla1', n: 3, day: g.s.day, due: g.s.day + 60, price: 1, late: 0 });
        t.check(g.pendingSlots() === n0 + 3, `3 vorbestellte Miner belegen 3 Plätze (${n0} → ${g.pendingSlots()})`); }
      // 5. Reparatur räumt C-Markierung und alte Sensor-Vorwarnung ab
      { const g = prep('2019-01-10'); unlock(g.s, ['keller', 'werkstatt']);
        const o = g.addObject('werkstatt', 's9', 3, 3, 0, null, true); Object.assign(o, { broken: true, wreck: 1, fa: g.s.day + 5, far: g.s.day });
        t.check(g.repair(o.uid) && !o.broken && !o.wreck && o.fa == null && o.far == null, 'Reparieren lassen: kaputt, C-Markierung und Vorwarnung weg'); }
      // 6. Dual-Mining nur, wenn das Netzteil die +12 % schafft
      { const g = prep('2018-02-01'); unlock(g.s, ['keller', 'werkstatt']); learn(g, ['linux', 'takt', 'dual']);
        const weak = rigAt(g, 3, 'psu1200', ['r9290x', 'r9290x', 'r9290x', 'r9290x'], { coin: 'ETH' }), ok = rigAt(g, 6, 'psu2400', ['r9290x', 'r9290x', 'r9290x', 'r9290x'], { coin: 'ETH' });
        const ow = g.dualOptions(weak), oo = g.dualOptions(ok);
        t.check(ow.length > 0 && ow.every((p) => p.psu && !p.ok), `Netzteil 1200 W zu schwach: kein zweiter Coin (${ow.map((p) => `${p.coin} psu=${p.psu}`).join(', ')})`);
        t.check(oo.some((p) => p.ok && !p.psu), `Netzteil 2400 W: zweiter Coin geht (${oo.map((p) => `${p.coin} ok=${p.ok}`).join(', ')})`);
        weak.dual = 'XMR'; g.dayUpdate(true); const a = g.summary.werkstatt.per.get(weak.uid);
        t.check(!a.units.some((u) => u.dual) && a.watt <= g.psuCap(weak), `Schwaches Netzteil mit gesetztem Dual: kein Zweit-Coin, ${a.watt} W ≤ ${g.psuCap(weak)} W`); }
      // 7. Auto-Pause eines Teils: Wärme anteilig (Wasserkühlung bleibt wirksam)
      { const g = prep('2018-02-01'); unlock(g.s, ['keller', 'werkstatt']); learn(g, ['linux', 'takt', 'dual']);
        const o = rigAt(g, 3, 'psu2400', ['r9290x', 'r9290x'], { coin: 'ETH', wk: 1, dual: 'XMR', mode: 'auto' });
        const a = g.analyze(o, g.s.day, 1e6, 'werkstatt'); // Strom absurd teuer: alles pausiert → keine Wärme
        const b = g.analyze(o, g.s.day, null, 'werkstatt'); // ohne Strompreis: alles läuft
        t.check(a.heat === 0 || a.heat <= a.watt * 0.31 + 1, `Auto-Pause: Wärme ${Math.round(a.heat)} W bei ${Math.round(a.watt)} W (Wasserkühlung 30 %)`);
        t.check(b.heat <= b.watt * 0.31 + 1, `Läuft: Wärme ${Math.round(b.heat)} W bei ${Math.round(b.watt)} W (Wasserkühlung 30 %)`); }
    },
  },
];
