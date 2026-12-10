// Szenarien des Fixers „Sim“ (Runde 3): Pfändungsschutz, Limit-Orders bei Rechnungen und Insolvenz, Strom wieder an mit Coins,
// Ruhe nach der Umschuldung, Erfolge sofort, Schwer (Gebühr, Kreditrahmen, Umzug später), Kapitel-Abstand, Vermögen beim Einbau, Sicherung ohne Ertrag.
// Spiel-Logik über window.__hw (mit t.note gesagt); sichtbar geprüft wird das Erfolgs-Banner. Format wie scenarios.mjs.
import { toDay } from '../../src/data/history.js';
import { PLACEABLE } from '../../src/data/hardware.js';

// Abkürzung: Tutorial überspringen, PC läuft (Keller und Einbau über window.__hw)
const quickStart = async (t, diff = 'normal') => {
  await t.newGame(diff);
  await t.hw(() => { const g = window.__hw.game, s = g.s; for (const k of Object.keys(s.loose || {})) g.pickUp(k); ['mobo', 'cpu', 'psu'].forEach((k) => g.installLoose(1, k)); g.startMining(1); if (s.letters) { s.letters.deniz = 1; s.letters.papa = 1; } s.flags.tutor = 0; s.envelope = 0; s.ev.open = null; s.ev.later = []; });
  t.note('Teile, Einbau und Einschalten über window.__hw (nicht Thema dieses Tests)');
};
// Firma in der Krise: Februar 2019, Keller und Werkstatt mit Minern (window.__hw; Größen aus hardware.js, aufgestellt ohne Kosten)
const MINERS = ['s15', 's9j', 's7', 's9', 's5'];
const crisis = (t, cheap = false) => t.hw(([d, size, miners, cheap]) => {
  const g = window.__hw.game, s = g.s; s.day = d; s.chapter = 3; s.flags.tutor = 0; s.ev.open = null; s.ev.later = [];
  for (const f of ['market', 'build', 'coins', 'cold', 'loan']) s.feat[f] ||= d;
  for (const id of ['keller', 'werkstatt']) if (!s.unlocked.includes(id)) { s.unlocked.push(id); (s.since ||= {})[id] = d - 900; }
  const put = (fac, type, n = 1) => { const out = []; for (let i = 0; i < n; i++) { const sp = g.freeSpot(fac, { size: size[type] }); const o = sp && g.addObject(fac, type, sp.x, sp.z, sp.rot || 0, undefined, true); if (o) out.push(o); } return out; };
  put('werkstatt', 's15', 3); put('werkstatt', 's9j', 2); put('werkstatt', 's7', 2); put('keller', 's9', 2); put('keller', 's5', 2);
  const sh = put('werkstatt', 'shelf', 1)[0]; if (sh) for (let i = 0; i < 4; i++) sh.items.push({ id: 's9', b: 0 });
  for (const id of ['keller', 'werkstatt']) for (const o of s.fac[id].objects) if (miners.includes(o.type)) o.mode = 'auto';
  if (cheap) for (const fac of ['keller', 'werkstatt']) s.mods.push({ key: 'elec', mult: 0.3, fac, until: 1e9 }, { key: 'rent', mult: 0.1, fac, until: 1e9 }); // Testhaken: billiger Strom und kaum Miete, damit sich die Miner rechnen
  s.cash = -40000; s.loan = 0; g.dayUpdate(true);
  let n = 0; for (const id of ['keller', 'werkstatt']) for (const o of s.fac[id].objects) { if (miners.includes(o.type)) n++; else if (o.items) n += o.items.length; }
  return { n };
}, [toDay('2019-02-01'), Object.fromEntries([...MINERS, 'shelf'].map((id) => [id, PLACEABLE[id].size])), MINERS, cheap]);
// Notverkauf, dann Insolvenz (Opa hat schon geholfen, Sparprogramm läuft – dann bleibt nur sie); was danach übrig ist
const goBroke = (t) => t.hw((miners) => {
  const g = window.__hw.game, s = g.s;
  const left = () => { const out = []; for (const id of ['keller', 'werkstatt']) for (const o of s.fac[id].objects) { if (miners.includes(o.type)) out.push(id + ':' + o.type); else if (o.items) for (const it of o.items) out.push(id + ':' + it.id); } return out; };
  const bank = () => s.messages.filter((m) => m.from === 'Lindentaler Bank').pop()?.text || '';
  g.bankFireSale(); const l1 = left(), firstPc = s.fac.kinder.objects.some((o) => o.uid === 1), msg1 = bank();
  s.flags.opaBank = s.day; g.bankSaving(); const okIns = g.insolvencyOk(); g.bankInsolvency();
  const l2 = left(), site = l2[0]?.split(':')[0]; g.dayUpdate(true); const sm = g.summary[site];
  return { left: l1, firstPc, msg1, okIns, after: l2, site, moth: site ? s.fac[site].mothball : 1, rent: site ? g.siteRent(site) : -1, cash: s.cash, loan: s.loan, watt: sm?.watt || 0, msg2: bank(), papa: s.messages.filter((m) => m.from === 'Papa').pop()?.text || '', ins: s.flags.insolvent, idle: s.flags.idleSite || '' };
}, MINERS);

export const SCENARIOS_SIM = [
  {
    name: 'sim-pfaendungsschutz', title: 'Pleite ist keine Sackgasse: Notverkauf und Insolvenz lassen die drei besten Miner laufen',
    async run(t) {
      await quickStart(t); const c = await crisis(t); t.note(`Krise Februar 2019 über window.__hw: ${c.n} Miner in Keller und Werkstatt, Konto −40.000 $`);
      t.check(c.n >= 10, `Ausgangslage: genug Miner aufgestellt (${c.n})`);
      const r = await goBroke(t);
      t.check(r.left.length === 3, `Notverkauf: genau drei Miner bleiben (${r.left.join(', ')})`);
      t.check(new Set(r.left.map((x) => x.split(':')[0])).size === 1, 'die drei stehen an einem Standort');
      t.check(r.firstPc, 'der erste PC bleibt in der Wohnung');
      t.check(/drei besten Miner/.test(r.msg1) && /weitermachen/.test(r.msg1), `ehrliche Nachricht der Bank: „${r.msg1}“`);
      t.check(r.okIns, 'danach ist die Insolvenz möglich (nichts anderes mehr zu verkaufen)');
      t.check(r.after.length === 3 && r.ins === 1 && r.cash === 0 && r.loan === 0, `Insolvenz: Schulden weg, drei Miner noch da (${r.after.join(', ')})`);
      t.note('Februar 2019: S15 kosten an Strom mehr, als sie bringen (echte Kurse) – Standort soll ruhen, ohne Miete');
      t.check(r.moth && r.rent === 0 && r.idle === r.site, `${r.site} ruht ohne Miete (Miete ${r.rent} $)`);
      t.check(/eingemottet/.test(r.msg2) && /Miete ruht/.test(r.msg2), `Bank sagt es ehrlich: „${r.msg2}“`);
      const h = await t.hw((site) => { const g = window.__hw.game, s = g.s; const n0 = s.mods.length; s.mods.push({ key: 'elec', mult: 0.3, fac: site, until: 1e9 }, { key: 'rent', mult: 0.1, fac: site, until: 1e9 }); const d = s.day; g.idleSiteDay(d + 7 - (d % 7)); s.mods.length = n0; return { msg: s.messages.filter((m) => m.from === 'Deniz').pop()?.text || '', idle: s.flags.idleSite || '' }; }, r.site);
      t.check(/wieder rechnen/.test(h.msg) && !h.idle, `lohnt es sich wieder, sagt Deniz Bescheid: „${h.msg}“`);
      await t.shot('nach-insolvenz');
    },
  },
  {
    name: 'sim-pfaendung-laeuft', title: 'Insolvenz mit Minern, die sich rechnen: ihr Standort läuft gleich wieder',
    async run(t) {
      await quickStart(t); const c = await crisis(t, true); t.note(`Krise Februar 2019 mit billigem Strom und kaum Miete (Testhaken), ${c.n} Miner`);
      const r = await goBroke(t);
      t.check(r.after.length === 3 && r.ins === 1, `drei Miner nach der Insolvenz (${r.after.join(', ')})`);
      t.check(!r.moth && r.watt > 0 && !r.idle, `ihr Standort läuft wieder (${r.site}, ${Math.round(r.watt)} W)`);
      t.check(/weitermachen/.test(r.msg2), `Bank: „${r.msg2}“`);
      if (r.papa) t.note(`Papa: „${r.papa}“`);
    },
  },
  {
    name: 'sim-limit-rechnung', title: 'Coins in Limit-Orders: zählen bei Rechnungen und Papas Notfallhilfe, Insolvenz löst sie auf',
    async run(t) {
      await quickStart(t);
      const r = await t.hw((d) => {
        const g = window.__hw.game, s = g.s; s.day = d; s.chapter = 1; s.cash = 5; s.wallet.BTC.ex = 0; s.wallet.BTC.cold = 0; for (const f of ['market', 'build', 'coins']) s.feat[f] ||= d;
        s.limits = [{ id: 901, coin: 'BTC', n: 400, p: 1e6, day: d }];
        s.bills.open = { amt: 300, fee: 5, since: d - 20, stage: 2, due: d + 30, sites: ['kinder'], months: ['2011-09'], who: ['Herr Krause'] }; g.dayUpdate(true);
        const coinOk = g.billCoinOk(), rescue = g.papaRescue();
        const paid = g.payBills(true);
        const r1 = { coinOk, rescue, paid, open: !!s.bills.open, limits: s.limits.length, ex: s.wallet.BTC.ex };
        // Insolvenz mit offener Limit-Order: die Coins gehen mit
        s.chapter = 3; s.limits = [{ id: 902, coin: 'BTC', n: 50, p: 1e6, day: d }]; s.cash = -90000; g.bankInsolvency();
        return { ...r1, limits2: s.limits.length, ex2: s.wallet.BTC.ex };
      }, toDay('2011-10-03'));
      t.note('Rechnung, Limit-Order und Insolvenz über window.__hw');
      t.check(r.coinOk && !r.rescue, `Coins in der Limit-Order reichen für die Rechnung (billCoinOk=${r.coinOk}), Papas Notfallhilfe nicht nötig (${r.rescue})`);
      t.check(r.paid && !r.open && r.limits === 0 && r.ex > 0 && r.ex < 400, `„Coins verkaufen und bezahlen“ löst die Order auf und zahlt (Rest ${r.ex.toFixed(1)} BTC auf der Börse)`);
      t.check(r.limits2 === 0 && r.ex2 === 0, 'Insolvenz: keine Limit-Order übrig, Börse leer (keine Coins durch die Pleite gerettet)');
    },
  },
  {
    name: 'sim-strom-coins', title: 'Strom aus, Coins reichen später: am nächsten Tag bezahlt und Strom wieder an (außer nach „Später zahlen“)',
    async run(t) {
      await quickStart(t);
      const r = await t.hw((d) => {
        const g = window.__hw.game, s = g.s; s.day = d; s.chapter = 1; s.cash = 5; s.wallet.BTC.ex = 0; s.wallet.BTC.cold = 0; s.ev.open = null;
        s.bills.open = { amt: 300, fee: 45, since: d - 40, stage: 3, due: d + 25, sites: ['kinder'], months: ['2011-08'], who: ['Herr Krause'] }; s.fac.kinder.cut = d; g.dayUpdate(true);
        g.advanceDay(); const still = !!s.bills.open && !!s.fac.kinder.cut;
        s.wallet.BTC.cold = 2000; s.ev.open = null; g.advanceDay(); const fixed = !s.bills.open && !s.fac.kinder.cut;
        // selbst „Später zahlen“ gewählt: bleibt aus bis zur nächsten Erinnerung
        const cut = (m) => { s.wallet.BTC.cold = 0; s.bills.open = { amt: 300, fee: 45, since: s.day - 40, stage: 3, due: s.day + 25, sites: ['kinder'], months: [m], who: ['Herr Krause'], ask: 1 }; s.fac.kinder.cut = s.day; s.ev.open = null; g.billsDay(s.day); return s.ev.open?.id === 'mahnung'; };
        // Mahnung offen, keine Coins: „Später zahlen“ ist dann keine echte Wahl – kommen Coins rein, wird bezahlt
        const o1 = cut('2011-09'); g.chooseEvent(3); const later1 = !!s.bills.open?.later; s.wallet.BTC.cold = 2000; g.advanceDay(); const paid1 = !s.bills.open && !s.fac.kinder.cut;
        // Coins kommen, während die Mahnung offen ist, und man wählt trotzdem „Später zahlen“: bleibt aus bis zur nächsten Erinnerung
        const o2 = cut('2011-10'); s.wallet.BTC.cold = 2000; g.chooseEvent(3); const later2 = !!s.bills.open?.later; g.advanceDay(); const kept2 = !!s.bills.open && !!s.fac.kinder.cut;
        return { still, fixed, o1, later1, paid1, o2, later2, kept2 };
      }, toDay('2011-09-20'));
      t.note('Rechnung und Sperre über window.__hw; „Später zahlen“ über chooseEvent');
      t.check(r.still, 'ohne Coins bleibt der Strom aus');
      t.check(r.fixed, 'Coins da: am nächsten Tag bezahlt, Strom wieder an');
      t.check(r.o1 && !r.later1 && r.paid1, '„Später zahlen“ ohne Coins, Coins kommen später: am nächsten Tag bezahlt');
      t.check(r.o2 && r.later2 && r.kept2, '„Später zahlen“ gewählt, obwohl die Coins reichen: nicht automatisch bezahlt');
    },
  },
  {
    name: 'sim-bank-ruhe', title: 'Nach einer Umschuldung meldet sich die Bank 60 Tage nicht',
    async run(t) {
      await quickStart(t);
      const r = await t.hw((d) => {
        const g = window.__hw.game, s = g.s; s.day = d; s.chapter = 3; s.feat.loan ||= d; s.ev.open = null; s.cash = -20000; g.bankReschedule(); s.cash = -20000;
        let talks = 0; const o0 = g.openEvent.bind(g); g.openEvent = (e, k) => { if (e.id === 'bank') talks++; return o0(e, k); };
        try { for (let i = 0; i < 59; i++) { s.day++; s.ev.open = null; g.dispoDay(s.day); } const quiet = talks; for (let i = 0; i < 20; i++) { s.day++; s.ev.open = null; g.dispoDay(s.day); } return { quiet, after: talks }; } finally { g.openEvent = o0; s.ev.open = null; }
      }, toDay('2016-03-01'));
      t.note('Umschuldung und Dispo-Tage über window.__hw');
      t.check(r.quiet === 0, `59 Tage nach der Umschuldung kein Bankgespräch (${r.quiet})`);
      t.check(r.after >= 1, `danach wieder (${r.after})`);
    },
  },
  {
    name: 'sim-erfolg-sofort', title: 'Erfolg „Hallo Welt“ kommt gleich nach dem ersten Verkauf, nicht erst Tage später',
    async run(t) {
      await quickStart(t);
      await t.hw(() => { const g = window.__hw.game, s = g.s; s.feat.market ||= s.day; s.wallet.BTC.ex = 25; g.dayUpdate(true); window.__achSeen = []; g.on('achievement', (id) => window.__achSeen.push(id)); });
      const r = await t.hw(() => { const g = window.__hw.game; g.sell('BTC', 1); return { seen: [...window.__achSeen], ach: !!g.s.ach.firstsale }; });
      await t.wait(900); await t.advance(600); // Banner kommt 600 ms nach dem Erfolg (echte Zeit)
      const txt = await t.hw(() => document.body.innerText);
      t.check(r.ach && r.seen.includes('firstsale'), `Erfolg sofort eingetragen (${r.seen.join(', ') || '–'})`);
      t.check(/Hallo Welt/.test(txt), 'Banner „Hallo Welt“ ist zu sehen');
      await t.shot('erfolg');
      // Spielstand laden: kein Banner-Regen für schon Erreichtes
      const r2 = await t.hw(() => { const g = window.__hw.game, s = g.s; const raw = JSON.parse(JSON.stringify(s)); raw.ach = {}; const n0 = window.__achSeen.length; g.load(JSON.stringify(raw)); return { n: window.__achSeen.length - n0, ach: !!g.s.ach.firstsale }; });
      t.check(r2.ach && r2.n === 0, `alter Stand geladen: still nachgetragen, kein Banner (${r2.n})`);
    },
  },
  {
    name: 'sim-schwer', title: 'Schwer: Börsengebühr 2 %, Kreditrahmen aus Coins kleiner, Umzüge und Ausweich-Daten 30 Tage später',
    async run(t) {
      await quickStart(t, 'hard');
      const r = await t.hw(() => {
        const g = window.__hw.game; return { fee: g.tradeFee(), lim: g.tradeFee(true), kF: g.diff('fee'), kL: g.diff('loanCoin'), md: g.diffAdd('moveDays'), elec: g.diff('elec'), ex: g.diff('exLoss') };
      });
      t.note(`DIFFICULTY.hard laut Spiel: fee ${r.kF}, loanCoin ${r.kL}, moveDays ${r.md}, elec ${r.elec}, exLoss ${r.ex}`);
      t.check(Math.abs(r.fee - 0.015 * r.kF) < 1e-9 && Math.abs(r.lim - 0.005 * r.kF) < 1e-9, `Gebühr folgt dem Faktor (${(r.fee * 100).toFixed(2)} % / Limit ${(r.lim * 100).toFixed(3)} %)`);
      t.check(Math.abs(r.fee - 0.02) < 1e-6, `Schwer: Sofortverkauf 2,0 % (${(r.fee * 100).toFixed(2)} %)`);
      t.check(Math.abs(r.kL - 0.6) < 1e-9 && r.md === 30, `Schwer: Coin-Anteil im Kreditrahmen ×0,6, Umzug +30 Tage (${r.kL}, ${r.md})`);
      const d = await t.hw(() => {
        const g = window.__hw.game, s = g.s, CH = [0, 1, 2, 3, 4, 5].map((i) => { const c0 = s.chapter; s.chapter = i; const c = g.chapter(); s.chapter = c0; return c; });
        const k2 = g.chMinDate(CH[1]), fin = g.chMinDate(CH[5]) === CH[5].minDate, f4 = g.orDate(CH[3], CH[3].goals.find((x) => x.id === 'fill4'));
        s.chapter = 2; if (!s.unlocked.includes('werkstatt')) s.unlocked.push('werkstatt'); s.since = { ...(s.since || {}), werkstatt: s.day }; s.home = {}; s.day += 10; const early = g.homeOfferDue(1); s.day += 25; const late = g.homeOfferDue(1);
        return { k2, fin, f4, early, late };
      });
      t.check(d.k2 === '2012-07-01', `Werkstatt ab ${d.k2} statt 2012-06-01`);
      t.check(d.fin, 'Sieg ab 2021 bleibt');
      t.check(d.f4 === '2017-10-31', `„Lagerhalle auslasten“ sonst ab ${d.f4}`);
      t.check(!d.early && d.late, 'Papas Zimmer-Angebot erst einen Monat nach der Werkstatt');
    },
  },
  {
    name: 'sim-kapitel-abstand', title: 'Höchstens ein Kapitelwechsel in 30 Tagen; volle Halle bringt das RZ früher, sonst ab Oktober 2017',
    async run(t) {
      await quickStart(t);
      const r = await t.hw((d) => {
        const g = window.__hw.game, s = g.s; s.flags.miningStarted = true; s.flags.tutor = 0; s.ev.open = null;
        for (const id of ['keller', 'werkstatt']) if (!s.unlocked.includes(id)) s.unlocked.push(id);
        s.chapter = 1; s.day = d; s.chDay = d - 5; for (const go of g.chapter().goals) s.goals[go.id] = true; g.checkGoals(true); const stay = s.chapter, gap = g.chGap(g.chapter()), wait = g.inWait(g.chapter()), ready = g.chReadyDay(g.chapter());
        s.day = s.chDay + 30; g.checkGoals(true); const moved = s.chapter, chDay = s.chDay === s.day;
        return { stay, gap, wait, ready, want: d - 5 + 30, moved, chDay };
      }, toDay('2013-04-01'));
      t.note('Kapitel und Ziele über window.__hw');
      t.check(r.stay === 1 && r.gap === 25 && r.wait && r.ready === r.want, `fünf Tage nach dem letzten Wechsel: bleibt (Rest ${r.gap} Tage, weiter am Tag ${r.ready})`);
      t.check(r.moved === 2 && r.chDay, 'nach 30 Tagen weiter');
      const k4 = await t.hw((d) => {
        const g = window.__hw.game, s = g.s; if (!s.unlocked.includes('halle')) s.unlocked.push('halle'); s.chapter = 3; s.chDay = d; s.day = d; const ch = g.chapter();
        for (const go of ch.goals) if (go.id !== 'fill4') s.goals[go.id] = true; delete s.goals.fill4;
        g.checkGoals(true); const noFull = s.chapter; const wd = g.orDate(ch, ch.goals.find((x) => x.id === 'fill4'));
        s.goals.fill4 = true; s.day = d + 10; g.checkGoals(true); const full10 = s.chapter; s.day = d + 30; g.checkGoals(true); const full30 = s.chapter;
        return { noFull, wd, full10, full30 };
      }, toDay('2015-07-01'));
      t.check(k4.noFull === 3 && k4.wd === '2017-10-01', `Halle nicht voll: RZ erst ab ${k4.wd}`);
      t.check(k4.full10 === 3 && k4.full30 === 4, 'Halle voll: RZ nach dem Kapitel-Abstand (30 Tage), nicht erst Oktober 2017');
    },
  },
  {
    name: 'sim-vermoegen-strom', title: 'Vermögen ändert sich beim Einbau der Startteile nicht; Sicherung raus: Ertrag überall 0',
    async run(t) {
      await t.newGame('normal');
      const r = await t.hw(() => {
        const g = window.__hw.game, s = g.s, nw = [Math.round(g.netWorth())], pc = s.fac.kinder.objects.find((o) => o.uid === 1);
        for (const k of Object.keys(s.loose || {})) { g.pickUp(k); nw.push(Math.round(g.netWorth())); g.installLoose(pc.uid, k); nw.push(Math.round(g.netWorth())); }
        g.startMining(1); pc.os = pc.os || 'linux'; pc.mode = 'on'; g.dayUpdate(true); const r0 = g.summary.kinder.rev;
        s.mods.push({ key: 'cap', mult: 1e-6, fac: 'kinder', until: 1e9 }); g.dayUpdate(true); const sm = g.summary.kinder;
        const any = [...sm.per.values()].some((a) => (a.units || []).some((u) => u.rev > 0)); s.mods = s.mods.filter((m) => m.key !== 'cap'); g.dayUpdate(true);
        return { nw, r0, tripped: sm.tripped, rev: sm.rev, any };
      });
      t.note('Startteile über window.__hw eingebaut; Sicherung über einen Testhaken (Anschluss fast 0)');
      t.check(Math.max(...r.nw) - Math.min(...r.nw) <= 2, `Vermögen gleich beim Aufheben und Einbauen (${r.nw.join(' → ')} $)`);
      t.check(r.r0 > 0 && r.tripped && r.rev === 0 && !r.any, `Sicherung raus: Standort und Geräte ohne Ertrag (vorher ${r.r0.toFixed(3)} $/Tag)`);
    },
  },
];
