// Szenarien des Fixers „Daten“ (Runde 2 und 3): Ziele, Robi-Ausweg, Schlagzeilen, Umzugs-Texte, Kleinkram in den Daten;
// Runde 3: Schwer, Kapitel-1-Ausweg über Papa, neue Zwischenziele, ASIC-Ankündigung, Fork-Auszahlung, Chronik beim Umzug.
// Meist reine Daten-Prüfungen in Node; wo Spiel-Logik nötig ist, über window.__hw (mit t.note gesagt).
import { toDay } from '../../src/data/history.js';
import { CHAPTERS, NEWS, FACILITY, UPGRADES, MESSAGES, DIFFICULTY, FEATURES } from '../../src/data/world.js';
import { EVENT } from '../../src/data/events.js';
import { HOME_EVENTS } from '../../src/data/papa.js';
import { BANK_EVENTS } from '../../src/data/events_bank.js';
import { ENDLESS_GOALS } from '../../src/data/endless.js';
import { PLACEABLE } from '../../src/data/hardware.js';
import { SKILL } from '../../src/data/skills.js';
import { Game } from '../../src/sim/game.js';
import { kralCall, epilog } from '../../src/data/finale.js';

const words = (s) => (s || '').split(/\s+/).filter(Boolean).length;
const ids = (ch) => ch.goals.map((g) => g.id);
// Runde 3: Spiel in Node (ohne Browser) – Anlernen aus, Ereignis-Schlange leer
const prep = (diff = 'normal') => { const g = new Game(); g.newGame(diff); const s = g.s; s.flags.miningStarted = true; s.flags.tutor = 0; s.ev.open = null; s.ev.later = []; return g; };
const unlock = (s, list) => { for (const id of list) if (!s.unlocked.includes(id)) s.unlocked.push(id); };
const msgs = (s) => s.messages.map((m) => m.id);
const goal = (i, id) => CHAPTERS[i].goals.find((x) => x.id === id);
const K1 = ['settle', 'collect', 'pcbuild', 'look', 'gpuorder', 'gpu', 'sell', 'fill1']; // Kapitel 1 ohne rig2/papa1

export const SCENARIOS_DATEN = [
  {
    name: 'daten-ziele-r2', title: 'Daten: Zwischenziele Werkstatt/RZ, Robi-Ziel ohne Tagesabschluss, „Bitcoin verkaufen“ mit Ausweg',
    async run(t) {
      const [c1, , c3, c4, c5] = CHAPTERS;
      t.check(!!c1.goals.find((g) => g.id === 'sell')?.orDate, 'Kapitel 1: „Bitcoin verkaufen“ hat ein orDate (Halter hängen nicht fest)');
      t.check(ids(c3)[0] === 'wrigs' && ['asic', 'miners20', 'gmbh'].every((id) => ids(c3).includes(id)) && ids(c3).includes('wy14'), `Werkstatt: wrigs vorn, alte IDs da, wy14 hinten (${ids(c3).join(',')})`);
      t.check(['wrigs', 'wy14'].every((id) => typeof c3.goals.find((g) => g.id === id).orDate === 'string'), 'Werkstatt: neue Ziele blockieren nie (orDate)');
      const tech = c4.goals.find((g) => g.id === 'tech');
      t.check(!tech.eod && typeof tech.orDate === 'string', `Halle: Robi-Ziel ohne eod, mit Notfall-Datum (${tech.orDate})`);
      t.check(['fill5', 'mw6'].every((id) => ids(c5).includes(id)) && ids(c5).indexOf('fill5') < ids(c5).indexOf('mw6'), `RZ: erst füllen, dann ausbauen (${ids(c5).join(',')})`);
      const mw6 = c5.goals.find((g) => g.id === 'mw6');
      t.check(mw6.skip && mw6.progress && c5.hard, 'RZ: Ausbau erscheint erst ab etwa 70 % Füllstand (skip + Füllstand, hart: kein vorzeitiger Umzug)');
      t.check(typeof c4.goals.find((g) => g.id === 'rzhalv')?.orDate === 'string' && !ids(c5).includes('rzhalv'), `Halving-Ziel seit Runde 3 in der Halle, mit Datum (Halle: ${ids(c4).join(',')})`);
      t.check(['rzboom', 'rzfw', 'rzy19'].every((id) => typeof c5.goals.find((g) => g.id === id)?.orDate === 'string'), 'RZ: drei Zwischenziele mit Datum (Boom 2017, Firmware, Jahr 2019)');
      for (const ch of CHAPTERS) for (const g of ch.goals) t.warn(words(g.text) <= 6, `Ziel kurz: „${g.text}“`);
      // alle Ziel-IDs eindeutig (Spielstände merken sich IDs)
      const all = CHAPTERS.flatMap(ids); t.check(new Set(all).size === all.length, 'Ziel-IDs eindeutig');
    },
  },
  {
    name: 'daten-ziele-alte-staende', title: 'Daten: Alter Stand in der Werkstatt (2014, alles erledigt) – neues Zwischenziel blockiert nicht (Abkürzung)',
    async run(t) {
      await t.newGame('normal');
      t.note('Kapitel, Datum und erledigte Ziele per window.__hw gesetzt (wie ein alter Spielstand von vor dem Update).');
      const r = await t.hw((d) => {
        const { game: g } = window.__hw; const s = g.s;
        s.flags.miningStarted = true; s.flags.tutor = 0; s.chapter = 2; s.day = d; for (const id of ['keller', 'werkstatt']) if (!s.unlocked.includes(id)) s.unlocked.push(id);
        Object.assign(s.goals, { asic: true, miners20: true, gmbh: true }); s.flags.boughtAsic = 1; s.flags.gmbh = 1;
        g.checkGoals(true); return { wrigs: s.goals.wrigs, wfpga: s.goals.wfpga, wcold: s.goals.wcold, wy14: s.goals.wy14, chapter: s.chapter };
      }, toDay('2014-03-01'));
      t.check(r.wrigs === 'date', `wrigs still erledigt (${r.wrigs})`);
      t.check(r.wfpga === 'date' && r.wcold === 'date', `Runde 3: FPGA- und Cold-Wallet-Ziel still erledigt (wfpga=${r.wfpga}, wcold=${r.wcold})`);
      t.check(!r.wy14 && r.chapter === 2, `wy14 noch offen bis zum Jahresabschluss 2014 (${r.wy14}, Kapitel ${r.chapter})`);
      const r2 = await t.hw((d) => { const { game: g } = window.__hw; const s = g.s; s.day = d; g.checkGoals(true); return { wy14: s.goals.wy14, chapter: s.chapter }; }, toDay('2015-06-02'));
      t.check(!!r2.wy14 && r2.chapter === 3, `Juni 2015: Werkstatt-Kapitel fertig, weiter zur Halle (wy14=${r2.wy14}, Kapitel ${r2.chapter})`);
    },
  },
  {
    name: 'daten-robi-gebraucht', title: 'Halle ohne Robi-Punkte: Deniz bietet ab Oktober 2017 einen gebrauchten Robi an (Abkürzung)',
    async run(t) {
      const ev = EVENT.robigebraucht;
      if (!t.check(!!ev, 'Ereignis robigebraucht vorhanden')) return;
      const last = ev.choices[ev.choices.length - 1];
      t.check(!last.cost && !last.need, 'Letzte Antwort ohne Kosten und ohne need (Notausgang)');
      await t.newGame('normal');
      t.note('Halle, Oktober 2017, kein Robi, Ereignis-Schlange leer – per window.__hw.');
      const r = await t.hw((d) => {
        const { game: g } = window.__hw; const s = g.s;
        s.flags.miningStarted = true; s.flags.tutor = 0; s.chapter = 3; s.day = d; s.cash = 50000; s.ev.open = null; s.ev.later = [];
        for (const id of ['keller', 'werkstatt', 'halle']) if (!s.unlocked.includes(id)) s.unlocked.push(id);
        let n = 0; while (s.ev.open?.id !== 'robigebraucht' && n++ < 40) { if (s.ev.open) s.ev.open = null; g.checkEvents(); if (s.ev.open?.id !== 'robigebraucht') { s.ev.open = null; s.day++; } }
        const open = s.ev.open?.id || null; const before = s.cash;
        if (open) g.chooseEvent(0);
        return { open, paid: before - s.cash, stock: (s.unpacked || []).some((e) => e.type === 'robi'), knows: g.knows('robo_usb') };
      }, toDay('2017-10-01'));
      t.check(r.open === 'robigebraucht', `Angebot kommt (${r.open})`);
      t.check(r.stock && r.knows && r.paid === 1500, `Robi im Bestand, Einweisung gelernt, 1.500 $ bezahlt (Bestand ${r.stock}, gelernt ${r.knows}, bezahlt ${r.paid})`);
    },
  },
  {
    name: 'daten-schlagzeilen', title: 'Schlagzeilen mit Bitcoin-Kurs passen zu den Tageskursen im Spiel (Daten unverändert)',
    async run(t) {
      const g = new Game(), num = (x) => +x.replace(/\./g, '').replace(',', '.');
      let n = 0;
      for (const it of NEWS) {
        if (!/Bitcoin/.test(it.text)) continue;
        const m = it.text.match(/(\d[\d.]*(?:,\d+)?) \$/); if (!m) continue;
        const v = num(m[1]), p = g.price('BTC', it.day); let mx = 0; for (let d = it.day - 3; d <= it.day; d++) mx = Math.max(mx, g.price('BTC', d));
        const ok = Math.abs(v - p) / p <= 0.06 || Math.abs(v - mx) / mx <= 0.01; n++;
        t.check(ok, `${new Date(it.day * 864e5).toISOString().slice(0, 10)} „${it.text}“ – Spielkurs ${p}, Hoch der letzten Tage ${mx}`);
      }
      t.check(n >= 10, `${n} Schlagzeilen mit Kurs geprüft`);
      t.check(/67\.540/.test(NEWS.find((x) => x.day === toDay('2021-11-10')).text), 'Allzeithoch 2021 = höchster Tageskurs im Spiel (67.540 $)');
      const m4 = MESSAGES.find((m) => m.id === 'm4'); t.check(/0,40 \$/.test(m4.text) && Math.abs(g.price('BTC', toDay('2010-11-06')) - 0.4) < 0.005, `Deniz' 0,40 $ am 06.11.2010 (${m4.text})`);
    },
  },
  {
    name: 'daten-texte-umzug-kleinkram', title: 'Daten: Umzugs-Angebot spricht von Ersparnis, Keller umzugsfest, LTC-Start, allplus, Steckdosenleiste, Tower-PC',
    async run(t) {
      const yes = HOME_EVENTS[0].choices[0], hint = yes.hint({ s: { fac: { kinder: { objects: [1, 2] } }, day: toDay('2012-06-20') }, stockNext: () => toDay('2012-07-01') });
      t.check(/^Spart 260 \$ Miete im Monat ab Juli 2012/.test(hint) && !/−/.test(hint), `Umzug: „${hint}“`);
      t.check(!/deines Hauses/.test(FACILITY.keller.place + FACILITY.keller.desc), `Keller ohne „deines Hauses“ („${FACILITY.keller.place}“)`);
      t.check(!/ASIC-Ära/.test(FACILITY.werkstatt.desc), `Werkstatt verspricht keine ASICs („${FACILITY.werkstatt.desc}“)`);
      const ltc = EVENT.ltcstart.cond;
      t.check(!!ltc && !ltc({ chapter: 0, flags: {} }) && ltc({ chapter: 0, flags: { boughtGpu: 1 } }) && ltc({ chapter: 1, flags: {} }), 'ltcstart erst mit Grafikkarte bzw. ab Kapitel 2');
      const ap = ENDLESS_GOALS.find((x) => x.id === 'allplus'), fake = (un) => ({ s: { unlocked: un }, siteRent: () => 100, summary: {} });
      t.check(!ap.ready({}, fake(['kinder', 'keller', 'werkstatt'])) && ap.ready({}, fake(['kinder', 'keller', 'werkstatt', 'halle'])), 'allplus zählt Wohnung und Keller nicht mit');
      const strip = UPGRADES.kinder.find((u) => u.id === 'strip');
      t.check(strip && !strip.fx?.hash && strip.fx?.fail < 1 && !/%/.test(strip.eff), `Steckdosenleiste ohne Hashrate-Prozent („${strip?.eff}“, ${strip?.cost} $)`);
      t.check(PLACEABLE.tower.name === 'Tower-PC', `Shop-Name „${PLACEABLE.tower.name}“`);
      t.check(!SKILL.wasser.from, 'Ast „Kühlung & Strom“: Wasserkühlung ohne Wartedatum (Ast nicht leer)');
    },
  },
  {
    name: 'daten-ziel-zeile', title: 'Ziel-Zeile: Werkstatt 2012 „Drei Rigs“, dann das FPGA-Board; Halle 2015 erst „Erstes Rack aufstellen“, später die Halving-Wartezeile (Abkürzung)',
    async run(t) {
      await t.newGame('normal');
      t.note('Kapitel, Datum und erledigte Ziele per window.__hw, dann die Ziel-Zeile neu gezeichnet.');
      const line = (d, ch, un, done = []) => t.hw(([d, ch, un, done]) => { const { game: g, ui } = window.__hw; const s = g.s; s.flags.miningStarted = true; s.flags.tutor = 0; s.chapter = ch; s.day = d; for (const id of un) if (!s.unlocked.includes(id)) s.unlocked.push(id); for (const id of done) s.goals[id] = true; g.checkGoals(); ui.goals(); return document.querySelector('#goals')?.textContent.trim() || ''; }, [d, ch, un, done]);
      const w = await line(toDay('2012-07-01'), 2, ['keller', 'werkstatt']);
      t.check(/Drei Rigs in der Werkstatt/.test(w) && /0 \/ 3/.test(w), `Werkstatt Juli 2012: „${w}“`);
      await t.shot('werkstatt-ziel');
      const f = await line(toDay('2012-08-01'), 2, ['keller', 'werkstatt'], ['wrigs']);
      t.check(/FPGA-Board in Betrieb nehmen|FPGA-Fähigkeit lernen/.test(f), `Werkstatt August 2012, drei Rigs stehen: „${f}“`);
      const r = await line(toDay('2015-08-01'), 3, ['keller', 'werkstatt', 'halle']);
      t.check(/Erstes Rack aufstellen/.test(r), `Halle August 2015 (leer): „${r}“`);
      await t.shot('halle-ziel');
      const hv = await line(toDay('2015-09-01'), 3, ['keller', 'werkstatt', 'halle'], ['rack1', 'rack12', 'tech']);
      t.check(/Halving im Juli 2016 abwarten/.test(hv) && !/RZ sofort/.test(hv), `Halle September 2015, Rack voll, Robi da, Halle halb leer: „${hv}“`);
    },
  },
  {
    name: 'daten-r3-schwer', title: 'Schwer: Strom ×1,2, Börsen-Pech ×1,5, Gebühr ×4/3, Kredit auf Coins ×0,6, Umzüge 30 Tage später; Entspannt/Normal unverändert',
    async run(t) {
      const { easy, normal, hard } = DIFFICULTY;
      t.check(hard.elec === 1.2 && hard.exLoss === 1.5 && Math.abs(hard.fee - 4 / 3) < 1e-9 && hard.loanCoin === 0.6 && hard.moveDays === 30, `Schwer-Werte (elec ${hard.elec}, exLoss ${hard.exLoss}, fee ${hard.fee}, loanCoin ${hard.loanCoin}, moveDays ${hard.moveDays})`);
      t.check(easy.elec === 0.85 && easy.cash === 1200 && easy.exLoss === 0.5 && !('fee' in easy) && !('moveDays' in easy) && !('loanCoin' in easy), 'Entspannt unverändert');
      t.check(normal.cash === 1000 && normal.exLoss === 1 && !('elec' in normal) && !('fee' in normal) && !('moveDays' in normal) && !('loanCoin' in normal), 'Normal unverändert');
      t.warn(words(hard.desc) <= 12 && !/Fixer|Runde|Faktor/.test(hard.desc), `Beschreibung kurz („${hard.desc}“)`);
      const gn = prep('normal'), gh = prep('hard');
      t.check(Math.abs(gh.tradeFee() / gn.tradeFee() - 4 / 3) < 1e-6, `Börsengebühr Schwer ${gh.tradeFee()} gegen Normal ${gn.tradeFee()}`);
      t.check(gh.diffAdd('moveDays') === 30 && gn.diffAdd('moveDays') === 0, `moveDays: Schwer ${gh.diffAdd('moveDays')}, Normal ${gn.diffAdd('moveDays')}`);
      // Titelbild: Auswahl der Schwierigkeit – passt der längere Text?
      await t.page.click('#btn-new');
      await t.page.waitForSelector('[data-diff="hard"]', { state: 'visible', timeout: 10000 });
      const b = await t.hw(() => [...document.querySelectorAll('[data-diff]')].map((x) => { const r = x.getBoundingClientRect(), sm = x.querySelector('small'); return { id: x.dataset.diff, txt: sm?.textContent || '', w: r.width, h: r.height, over: x.scrollWidth > x.clientWidth + 1 || (sm && sm.scrollWidth > sm.clientWidth + 1) }; }));
      const bh = b.find((x) => x.id === 'hard');
      t.check(bh?.txt === hard.desc, `Knopf zeigt die neue Beschreibung („${bh?.txt}“)`);
      t.check(b.every((x) => !x.over), `Kein Text läuft über (${b.map((x) => `${x.id} ${Math.round(x.w)}×${Math.round(x.h)}`).join(', ')})`);
      await t.shot('schwierigkeit');
    },
  },
  {
    name: 'daten-r3-kapitel1-ausweg', title: 'Kapitel 1 ohne Einkommen: ab Juni 2011 geht es weiter, Papa legt die Strom-Nachzahlung aus („zurückzahlen kannst du später“)',
    async run(t) {
      const ev = EVENT.papakeller;
      if (!t.check(!!ev, 'Ereignis papakeller vorhanden')) return;
      const last = ev.choices[ev.choices.length - 1];
      t.check(!last.cost && !last.need, 'Letzte Antwort ohne Kosten und ohne need (Notausgang)');
      t.check(/Komm einfach, zurückzahlen kannst du später\./.test(ev.text), `Papas Satz steht drin („${ev.text}“)`);
      t.check(goal(0, 'rig2')?.orDate === '2011-06-01' && goal(0, 'papa1')?.orDate === '2011-06-01', 'rig2 und papa1: Ausweg-Datum 1. Juni 2011');
      // normaler Weg: wer selbst zahlt, bekommt kein Papa-Ereignis
      { const g = prep(), s = g.s; s.day = toDay('2011-03-01'); s.flags.papa1 = true; s.goals.papa1 = true; t.check(!ev.cond(s), 'Selbst bezahlt: kein Papa-Ereignis'); }
      // Schwer: 30 Tage später
      { const g = prep('hard'), s = g.s; for (const id of K1) s.goals[id] = true; s.cash = 5;
        s.day = toDay('2011-06-15'); g.checkGoals(true); const a = s.goals.papa1;
        s.day = toDay('2011-07-01'); g.checkGoals(true);
        t.check(!a && s.goals.papa1 === 'date' && s.chapter === 1, `Schwer: Mitte Juni noch offen, im Juli weiter (Kapitel ${s.chapter + 1})`); }
      // im Spiel (Browser): pleite in der Wohnung, Juni 2011
      await t.newGame('normal');
      t.note('Briefe gelesen, Kapitel-1-Ziele bis auf rig2/papa1, Datum und Konto per window.__hw; andere Ereignisse als erledigt markiert.');
      const others = Object.keys(EVENT).filter((id) => id !== 'papakeller');
      const r = await t.hw(([K1, others, d0, d1]) => {
        const { game: g, ui } = window.__hw; const s = g.s; const out = {};
        g.readLetter('deniz'); g.readLetter('papa'); s.flags.miningStarted = true; s.flags.tutor = 0; s.ev.open = null; s.ev.later = []; for (const id of K1) s.goals[id] = true; s.cash = 5;
        s.day = d0; g.checkGoals(true); out.may = { ch: s.chapter, rig2: s.goals.rig2 || null, papa1: s.goals.papa1 || null };
        s.day = d1; g.checkGoals(true); out.jun = { ch: s.chapter, rig2: s.goals.rig2 || null, papa1: s.goals.papa1 || null };
        out.krause = s.messages.some((m) => m.id === 'mKrause');
        for (const id of others) s.ev.done[id] = 1; s.ev.open = null; g.checkEvents(); out.open = s.ev.open?.id || null;
        ui.renderAll?.(); return out;
      }, [K1, others, toDay('2011-05-31'), toDay('2011-06-01')]);
      t.check(r.may.ch === 0 && !r.may.rig2 && !r.may.papa1, `Mai 2011: noch Kapitel 1 (${JSON.stringify(r.may)})`);
      t.check(r.jun.ch === 1 && r.jun.rig2 === 'date' && r.jun.papa1 === 'date', `1. Juni 2011: weiter zu Kapitel 2 (${JSON.stringify(r.jun)})`);
      t.check(!r.krause, 'Kein „zwei Rechner“-Text von Herrn Krause, wenn rig2 per Datum fiel');
      t.check(r.open === 'papakeller', `Papa meldet sich (${r.open})`);
      await t.advance(400); await t.shot('papa-regelt-das');
      const left0 = await t.hw(() => window.__hw.game.s.papaLoan?.left || 0);
      const btn = t.page.locator('button', { hasText: 'Danke, Papa' }).first();
      if (await btn.isVisible().catch(() => false)) { await btn.click(); await t.advance(300); } else { t.note('Knopf „Danke, Papa“ nicht sichtbar – Antwort per window.__hw'); await t.hw(() => window.__hw.game.chooseEvent(1)); }
      const r2 = await t.hw((left) => {
        const { game: g, ui } = window.__hw; const s = g.s; for (let i = 0; i < 3; i++) g.checkMessages();
        ui.goals(); return { dl: (s.papaLoan?.left || 0) - left, flag: !!s.flags.papaKeller, papa1: !!s.flags.papa1, respekt: s.messages.some((m) => m.id === 'm5' || m.id === 'm5w'), keller: g.canUnlock('keller'), line: document.querySelector('#goals')?.textContent.trim() || '', log: s.ev.log.slice(-2).map((e) => e.t) };
      }, left0);
      t.note(`Chronik: ${JSON.stringify(r2.log)}`);
      t.check(r2.dl === 2000 && r2.flag && !r2.papa1, `„Danke, Papa“: 2.000 $ mehr auf Papas Darlehen (+${r2.dl})`);
      t.check(!r2.respekt, 'Kein „Respekt“ von Herrn Krause, wenn Papa zahlt');
      t.check(r2.keller && /Keller/.test(r2.line), `Keller frei, Ziel-Zeile führt hin („${r2.line}“)`);
      await t.shot('keller-frei');
    },
  },
  {
    name: 'daten-r3-zwischenziele', title: 'Neue Zwischenziele: FPGA, Cold-Wallet vor GoxBank, erstes Rack, Halving in der Halle, Firmware, 100/250/500 Mio., China-Bann (Bonus)',
    async run(t) {
      // jedes neue Ziel mit Ausweg (orDate) oder ohne zusätzliches Muss
      for (const [i, id] of [[2, 'wfpga'], [2, 'wcold'], [3, 'rzhalv'], [4, 'rzfw']]) t.check(typeof goal(i, id)?.orDate === 'string', `${id}: Ausweg-Datum ${goal(i, id)?.orDate}`);
      t.check(ids(CHAPTERS[3]).join() === 'rack1,rack12,tech,fill4,rzhalv', `Halle: ${ids(CHAPTERS[3]).join(',')}`);
      t.check(ids(CHAPTERS[2]).indexOf('wfpga') === ids(CHAPTERS[2]).indexOf('wrigs') + 1 && ids(CHAPTERS[2]).indexOf('wcold') > ids(CHAPTERS[2]).indexOf('gmbh'), `Werkstatt: ${ids(CHAPTERS[2]).join(',')}`);
      t.check(ids(CHAPTERS[5]).join() === 'nw100,nw250,nw500,bn1', `Fjordhalle: ${ids(CHAPTERS[5]).join(',')}`);
      t.check(!/Juni 2017/.test(CHAPTERS[3].waitText) && /Oktober 2017/.test(CHAPTERS[3].waitText) && CHAPTERS[3].minDate === goal(3, 'fill4').orDate, `Halle-Wartetext stimmt für beide Wege („${CHAPTERS[3].waitText}“)`);
      // FPGA
      { const g = prep(), s = g.s; unlock(s, ['keller', 'werkstatt']); s.chapter = 2; s.day = toDay('2012-03-01'); s.goals.wrigs = true; s.flags.sk2 = 1;
        const o = g.addObject('werkstatt', 'fpga1', 5, 4, 0, null, true); g.checkGoals(true); const before = s.goals.wfpga;
        o.bit = 1; g.checkGoals(true);
        t.check(!!o && !before && s.goals.wfpga === true, `FPGA zählt erst mit Bitstream (vorher ${before}, nachher ${s.goals.wfpga})`);
        const g2 = prep(), s2 = g2.s; unlock(s2, ['keller', 'werkstatt']); s2.chapter = 2; s2.day = toDay('2013-02-01'); s2.goals.wrigs = true; g2.checkGoals(true);
        t.check(s2.goals.wfpga === 'date', `Februar 2013 ohne FPGA: still erledigt (${s2.goals.wfpga})`); }
      // Cold-Wallet vor der GoxBank-Pleite
      { const g = prep(), s = g.s; unlock(s, ['keller', 'werkstatt']); s.chapter = 2; s.day = toDay('2013-08-01'); Object.assign(s.goals, { wrigs: true, wfpga: true, asic: true, miners20: true, gmbh: true }); s.flags.gmbh = 1;
        s.wallet.BTC.ex = 50; s.wallet.BTC.cold = 0; g.checkGoals(true); g.checkMessages(); const warn = msgs(s).includes('mGox'), open = !s.goals.wcold;
        g.transfer('BTC', true); g.checkGoals(true);
        t.check(warn && open && s.goals.wcold === true, `Deniz warnt vor GoxBank, Umbuchen erledigt das Ziel (Warnung ${warn}, wcold ${s.goals.wcold})`);
        const g2 = prep(), s2 = g2.s; unlock(s2, ['keller', 'werkstatt']); s2.chapter = 2; s2.day = toDay('2014-02-24'); Object.assign(s2.goals, { wrigs: true, wfpga: true, asic: true, miners20: true, gmbh: true }); s2.wallet.BTC.ex = 5; g2.checkGoals(true);
        t.check(s2.goals.wcold === 'date', `Am Pleite-Tag still erledigt (${s2.goals.wcold})`); }
      // Halle: Rack und Halving
      { const g = prep(), s = g.s; unlock(s, ['keller', 'werkstatt', 'halle']); s.chapter = 3; s.day = toDay('2015-07-01'); g.checkGoals(true); const a = s.goals.rack1;
        g.addObject('halle', 'rack', 5, 5, 0, null, true); g.checkGoals(true);
        t.check(!a && s.goals.rack1 === true, `Erstes Rack: erledigt, sobald es steht (${s.goals.rack1})`);
        const pr = goal(3, 'rack12').progress(s, g.helpers(), g); t.check(pr[0] === 0 && pr[1] === 12, `Rack bestücken zeigt ${pr[0]} / ${pr[1]}`);
        const toasts = []; const g2 = prep(), s2 = g2.s; g2.on('toast', (x) => toasts.push(x)); unlock(s2, ['keller', 'werkstatt', 'halle']); s2.chapter = 3; s2.day = toDay('2016-02-01'); Object.assign(s2.goals, { rack1: true, rack12: true, tech: true });
        g2.facUse = () => 0.8; g2.checkGoals(true);
        t.check(s2.goals.rzhalv === true && !toasts.some((x) => /Halving/.test(x)), `Volle Halle vor dem Halving: still erledigt, blockiert den Umzug nicht (${s2.goals.rzhalv})`);
        const rz = goal(3, 'rzhalv'), fg = (net) => ({ dailyProfit: () => ({ net }) }), fh = (use) => ({ use: () => use });
        t.check(rz.check({ day: toDay('2016-08-01') }, fh(0.2), fg(5)) === true && /Halving/.test(rz.doneText), `Nach dem Halving im Plus: mit Meldung („${rz.doneText}“)`);
        t.check(rz.check({ day: toDay('2016-08-01') }, fh(0.2), fg(-5)) === false, 'Nach dem Halving im Minus: offen bis Neujahr 2017');
        const g3 = prep(), s3 = g3.s; unlock(s3, ['keller', 'werkstatt', 'halle']); s3.chapter = 3; s3.day = toDay('2017-01-01'); g3.checkGoals(true);
        t.check(s3.goals.rzhalv === 'date', `Neujahr 2017: still erledigt (${s3.goals.rzhalv})`); }
      // RZ: Firmware
      { const g = prep(), s = g.s; unlock(s, ['keller', 'werkstatt', 'halle', 'rz']); s.chapter = 4; s.day = toDay('2018-04-01'); s.goals.rzboom = 'date'; g.checkGoals(true); g.checkMessages();
        const tip = msgs(s).includes('t_fw18'), open = !s.goals.rzfw; const o = g.addObject('rz', 's9', 5, 5, 0, null, true); if (o) o.fw = 1; g.checkGoals(true);
        t.check(tip && open && s.goals.rzfw === true, `Deniz' Firmware-Tipp, geflashter Miner erledigt das Ziel (Tipp ${tip}, rzfw ${s.goals.rzfw})`);
        t.check(goal(4, 'rzfw').orDate < CHAPTERS[4].minDate, `Firmware-Ausweg (${goal(4, 'rzfw').orDate}) vor dem Fjord-Datum (${CHAPTERS[4].minDate})`); }
      // Fjordhalle: Stufen, Sieg unverändert
      { const g = prep(), s = g.s; unlock(s, ['keller', 'werkstatt', 'halle', 'rz', 'fjord']); s.chapter = 5; s.day = toDay('2021-03-01');
        let nw = 1.2e8; g.netWorth = () => nw; g.checkGoals(true); g.checkMessages();
        t.check(s.goals.nw100 && !s.goals.nw250 && msgs(s).includes('mNw100'), '100 Mio.: erledigt, Papa meldet sich');
        nw = 1.1e9; g.checkGoals(true); g.checkMessages();
        t.check(s.goals.nw250 && s.goals.nw500 && s.goals.bn1 && !!s.flags.won, `Milliarde auf einen Schlag: alle Stufen und Sieg am selben Tag (won ${s.flags.won})`);
        t.check(!msgs(s).includes('mNw250') && !msgs(s).includes('mNw500'), 'Bei der Milliarde keine Stufen-Nachrichten hinterher'); }
      { const b = CHAPTERS[5].bonus.find((x) => x.id === 'b6china');
        t.check(!!b && !b.from({ day: toDay('2021-05-20') }) && b.from({ day: toDay('2021-05-21') }) && b.until === '2021-12-31', 'China-Bann: Bonus ab 21.05.2021 bis Jahresende (Überraschung, kein Muss)');
        const fh = (own) => ({ algoHash: () => own }), fg = { netHash: () => 99e18 };
        t.check(b.check({}, fh(1.01e18), fg) && !b.check({}, fh(0.9e18), fg), '1 % der Hashrate = eigene / (Netz + eigene)'); }
      for (const id of ['wfpga', 'wcold', 'rack1', 'rzfw', 'nw100', 'nw250', 'nw500']) { const x = CHAPTERS.flatMap((c) => c.goals).find((y) => y.id === id); t.warn(words(x.text) <= 6, `Ziel kurz: „${x.text}“`); }
    },
  },
  {
    name: 'daten-r3-nachrichten', title: 'ASIC-Ankündigung Dezember 2012 (nicht auf Schwer), Fork 2017 zahlt auf den Bestand beim Eintreffen, ein Chronik-Eintrag beim Umzug',
    async run(t) {
      const m = MESSAGES.find((x) => x.id === 'mAsic');
      if (t.check(!!m, 'Nachricht mAsic vorhanden')) {
        t.check(m.from === 'Deniz' && /Spezialchips/.test(m.text) && /Leg was zurück/.test(m.text), `Deniz: „${m.text}“`);
        const g = prep(), gh = prep('hard'), ge = prep('easy'); g.s.day = gh.s.day = ge.s.day = toDay('2012-12-10'); g.checkMessages(); gh.checkMessages(); ge.checkMessages();
        t.check(msgs(g.s).includes('mAsic') && msgs(ge.s).includes('mAsic') && !msgs(gh.s).includes('mAsic'), 'Kommt im Dezember 2012 auf Normal und Entspannt, nicht auf Schwer');
        const g2 = prep(); g2.s.day = toDay('2012-11-20'); g2.checkMessages(); t.check(!msgs(g2.s).includes('mAsic'), 'Nicht schon im November');
      }
      // Fork 2017: wer nach der Nachricht Coins umbucht, bekommt nicht den Cold-Wallet-Satz für alles
      { const g = prep(), s = g.s; s.day = toDay('2017-08-01'); s.wallet.BTC.ex = 100; s.wallet.BTC.cold = 0; for (const e of Object.keys(EVENT)) if (e !== 'fork17') s.ev.done[e] = 1;
        g.checkEvents(); const open = s.ev.open?.id; g.transfer('BTC', true); const c0 = s.cash; g.chooseEvent(0);
        t.check(open === 'fork17' && Math.abs(s.cash - c0 - 100 * 150) < 1e-6, `Fork: 100 BTC lagen an der Börse → ${s.cash - c0} $ (soll 15.000 $, nicht 30.000 $)`);
        const g2 = prep(), s2 = g2.s; s2.wallet.BTC.ex = 10; s2.wallet.BTC.cold = 20; delete s2.ev.fork17; const hint = EVENT.fork17.choices[0].hint; const htxt = typeof hint === 'function' ? hint(g2, s2) : hint;
        t.check(/7\.500/.test(String(htxt)), `Alter Stand ohne Merker: rechnet mit dem aktuellen Bestand („${htxt}“)`); }
      // Umzug in die Werkstatt: ein Eintrag in der Chronik, ehrlicher Text
      { const g = prep(), s = g.s; unlock(s, ['keller', 'werkstatt']); s.chapter = 2; s.day = toDay('2012-08-01'); s.ev.open = { id: 'umzug', key: 'umzug:1', day: s.day, until: s.day + 14 };
        g.chooseEvent(0); const today = s.ev.log.filter((e) => e.d === s.day).map((e) => e.t);
        t.check(today.length === 1 && /Umzug in die Werkstatt/.test(today[0]), `Chronik am Umzugstag: ${JSON.stringify(today)}`);
        t.check(!!s.home?.out, 'Umzug passiert'); }
    },
  },
  {
    name: 'daten-r3-nachtrag', title: 'Bank-Hinweise nennen den Pfändungsschutz, Limit-Gebühr ohne feste Zahl, Wartetexte stimmen auch auf Schwer',
    async run(t) {
      const bank = BANK_EVENTS[0], sale = bank.choices.find((c) => /Notverkauf/.test(c.label)), ins = bank.choices.find((c) => /Insolvenz/.test(c.label));
      const g = prep(), s = g.s; unlock(s, ['keller', 'werkstatt']); s.chapter = 2; s.day = toDay('2013-06-01');
      t.check(/die Wohnung bleibt/.test(ins.hint(g)), `Ohne Miner: „${ins.hint(g)}“`);
      for (let i = 0; i < 6; i++) g.addObject('werkstatt', 'gla1', 2 + i, 3, 0, null, true);
      g.dayUpdate(true); s.cash = -5000;
      const sh = sale.hint(g), ih = ins.hint(g);
      t.check(/deine drei besten Miner bleiben/.test(sh), `Notverkauf: „${sh}“`);
      t.check(/deine drei besten Miner bleiben/.test(ih) && /Konto auf null/.test(ih) && !/Kasse|Mieten ruhen/.test(ih), `Insolvenz: „${ih}“`); // R4: kürzer, die Miete nennt die Bank-Nachricht danach
      t.check(!/\d,\d %/.test(SKILL.limit.desc) && /Drittel/.test(SKILL.limit.desc), `Limit-Orders: „${SKILL.limit.desc}“`);
      const gn = prep('normal'), gh = prep('hard');
      t.check([gn, gh].every((x) => Math.abs(x.tradeFee(true) / x.tradeFee() - 1 / 3) < 1e-9), `Ein Drittel stimmt auf Normal (${gn.tradeFee(true)}) und Schwer (${gh.tradeFee(true).toFixed(5)})`);
      const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
      for (const ch of CHAPTERS) {
        const named = MON.filter((m) => new RegExp(`(^|\\s)${m}(\\s|$|[ .,])`).test(ch.waitText || ''));
        const bad = [gn, gh].filter((x) => { const d = x.chMinDate(ch); return named.some((m) => m !== MON[+d.slice(5, 7) - 1]); }).map((x) => `${x.s.diff} ${x.chMinDate(ch)}`);
        t.check(!bad.length, `${ch.title}: Wartetext passt zum Umzugsdatum${bad.length ? ` – nicht bei ${bad.join(', ')}` : ''} („${ch.waitText}“)`);
      }
      for (const id of ['m12w', 'm12']) t.check(!/Juni 2012/.test(MESSAGES.find((x) => x.id === id).text), `${id}: kein fester Umzugsmonat`);
    },
  },
  {
    name: 'daten-r3-gruenderkredit', title: 'Werkstatt ohne 25.000 $ für die GmbH: ab Juni 2015 bietet die Bank einen Gründerkredit an (Zinsen ehrlich genannt), Ablehnen kostet nichts und das Angebot kommt wieder',
    async run(t) {
      const ev = EVENT.gruenderkredit;
      if (!t.check(!!ev, 'Ereignis gruenderkredit vorhanden')) return;
      const last = ev.choices[ev.choices.length - 1];
      t.check(!last.cost && !last.need && ev.fallback === ev.choices.length - 1, 'Ohne Antwort und als letzte Antwort: selbst sparen, kostet nichts');
      // Stand: Kapitel 3, Juni 2015, 3.000 $, 20 ASIC-Miner, keine Coins, GmbH offen
      const setup = (diff = 'normal', day = '2015-06-01', cash = 3000) => {
        const g = prep(diff), s = g.s; unlock(s, ['keller', 'werkstatt']); s.chapter = 2; s.chDay = toDay('2012-06-01');
        Object.assign(s.goals, { wrigs: 'date', wfpga: 'date', asic: true, miners20: true, wcold: 'date', wy14: 'date' }); s.flags.boughtAsic = 1;
        for (const c of Object.keys(s.wallet)) { s.wallet[c].ex = 0; s.wallet[c].cold = 0; } s.limits = [];
        for (let i = 0; i < 20; i++) g.addObject('werkstatt', i % 2 ? 's1' : 'gla1', 1 + (i % 8) * 1.1, 1 + Math.floor(i / 8) * 1.5, 0, null, true);
        s.day = toDay(day); s.cash = cash; s.papaLoan.left = 0; g.dayUpdate(true);
        for (const e of Object.keys(EVENT)) if (e !== 'gruenderkredit') s.ev.done[e] = 1;
        return { g, s };
      };
      const tick = (g, s) => { const last = s.ev.last; g.checkEvents(); if (s.ev.open?.id === 'gruenderkredit') return true; if (s.ev.open) { s.ev.open = null; s.ev.last = last; } return false; }; // fremde Zufalls-Ereignisse zählen nicht (sie sperren sonst 21 Tage)
      const offer = (g, s, days = 14) => { for (let i = 0; i < days; i++) { if (tick(g, s)) return true; s.day++; } return false; };
      { const { g, s } = setup('normal', '2015-05-15'); t.check(!offer(g, s, 14), 'Mai 2015: noch kein Angebot'); }
      { const { g, s } = setup(); const cash0 = s.cash;
        t.check(offer(g, s), 'Juni 2015 mit 3.000 $ und 20 ASICs: die Bank meldet sich');
        const txt = ev.text(s, g.helpers(), g), hint = g.evChoices(ev)[0].hint;
        t.check(/Gründerkredit/.test(txt) && /Zinsen/.test(hint) && /Tilgung/.test(hint), `Ehrlich zu Zinsen und Tilgung („${hint}“)`);
        g.chooseEvent(0); g.checkGoals(true);
        t.check(!!s.flags.gmbh && s.goals.gmbh && Math.abs(s.loan + (cash0 - s.cash) - 25000) < 1 && s.cash > 0, `Annehmen: GmbH gegründet, Kredit ${s.loan} $ + ${Math.round(cash0 - s.cash)} $ vom Konto, Rest ${Math.round(s.cash)} $ für die nächste Abrechnung`);
        t.check(s.chapter === 3 && g.canUnlock('halle'), `Kapitel ${s.chapter + 1}: Halle wird frei (kostet ${FACILITY.halle.cost} $)`);
        t.check(g.loanRate() > 0.06, `Normaler Bankkredit mit Zins (${(g.loanRate() * 100).toFixed(1)} %)`); }
      { const { g, s } = setup(); t.check(offer(g, s), 'Angebot für den Ablehnen-Test da'); g.chooseEvent(1); const d0 = s.day; let again = 0;
        for (let i = 0; i < 130 && !again; i++) { s.day++; if (tick(g, s)) again = s.day - d0; }
        t.check(!s.flags.gmbh && !s.loan && again >= 90 && again <= 125, `Ablehnen: keine Schulden, Angebot nach ${again} Tagen wieder`); }
      { const { g, s } = setup('normal', '2015-06-01', 30000); t.check(!offer(g, s), 'Mit 30.000 $: kein Angebot (selbst gründen)'); }
      { const { g, s } = setup('hard'); const a = offer(g, s, 25); s.day = toDay('2015-07-01'); t.check(!a && offer(g, s), 'Schwer: erst ab Juli 2015 (Umzug 30 Tage später)'); }
      // im Spiel: das Angebot im Ereignis-Fenster ansehen
      await t.newGame('normal');
      t.note('Werkstatt Juni 2015, 3.000 $, 20 ASICs per window.__hw; andere Ereignisse als erledigt markiert.');
      const others = Object.keys(EVENT).filter((id) => id !== 'gruenderkredit');
      const open = await t.hw(([others, d]) => {
        const { game: g } = window.__hw, s = g.s; g.readLetter('deniz'); g.readLetter('papa');
        s.flags.miningStarted = true; s.flags.tutor = 0; s.ev.open = null; s.ev.later = []; for (const id of ['keller', 'werkstatt']) if (!s.unlocked.includes(id)) s.unlocked.push(id);
        s.chapter = 2; s.chDay = d - 1000; Object.assign(s.goals, { wrigs: 'date', wfpga: 'date', asic: true, miners20: true, wcold: 'date', wy14: 'date' }); s.flags.boughtAsic = 1;
        for (const c of Object.keys(s.wallet)) { s.wallet[c].ex = 0; s.wallet[c].cold = 0; } s.limits = [];
        for (let i = 0; i < 20; i++) g.addObject('werkstatt', i % 2 ? 's1' : 'gla1', 1 + (i % 8) * 1.1, 1 + Math.floor(i / 8) * 1.5, 0, null, true);
        s.day = d; s.cash = 3000; s.papaLoan.left = 0; g.dayUpdate(true); for (const id of others) s.ev.done[id] = 1;
        for (let i = 0; i < 14; i++) { g.checkEvents(); if (s.ev.open?.id === 'gruenderkredit') break; s.ev.open = null; s.day++; }
        return s.ev.open?.id || null;
      }, [others, toDay('2015-06-01')]);
      t.check(open === 'gruenderkredit', `Im Spiel: Angebot offen (${open})`);
      await t.advance(400); await t.shot('gruenderkredit');
      // Nebenbei (UI-Wunsch): Deniz' Einbau-Nachricht stimmt auch, wenn man sie erst nach dem Einbau liest
      const im = FEATURES.install.msg(); t.check(!/Karte da\?/.test(im) && /goldenen Kontakte/.test(im), `Einbau-Nachricht als Anleitung („${im}“)`);
    },
  },
  {
    name: 'story-r4', title: 'Story R4: Zwangsverkauf ist kein „Bitcoin verkauft“, Schwer-Stichtage, Boni nach dem Sieg, Deniz-Anteil, Kral-Erstkontakt',
    async run(t) {
      t.note('Reine Node-Prüfung (Game ohne Browser).');
      { const g = prep(), s = g.s, toasts = []; g.toast = (m) => toasts.push(m); s.day = toDay('2010-12-01'); Object.assign(s.goals, { settle: true, collect: true, pcbuild: true, look: true, gpuorder: true, gpu: true }); s.flags.boughtGpu = true;
        s.wallet.BTC.ex = 500; s.cash = 5; g.raiseCash(100, 'Rechnung'); g.checkGoals();
        t.check(!s.goals.sell && s.stats.sold === 0 && s.stats.soldAuto > 0 && !toasts.some((x) => /verkauft/.test(x)), `Zwangsverkauf (raiseCash) hakt „Bitcoin verkaufen“ nicht ab (sell=${s.goals.sell}, soldAuto=${Math.round(s.stats.soldAuto)} $)`);
        s.wallet.BTC.ex = 500; s.cash = -20; g.exCover(); g.checkGoals(); t.check(!s.goals.sell && s.cash > 0, `Minus-Ausgleich (exCover) auch nicht (sell=${s.goals.sell})`);
        g.sell('BTC', 0.1); g.checkGoals(); t.check(s.goals.sell === true && toasts.includes('Erste Bitcoin verkauft!'), `Eigener Verkauf: Ziel und Glückwunsch (${s.goals.sell})`); }
      { const g = prep('hard'), s = g.s, [, , c3, c4, c5] = CHAPTERS; s.chapter = 2; Object.assign(s.goals, { wrigs: true, wfpga: true, asic: true, miners20: true, gmbh: true, wcold: true });
        s.stats.y = { 2014: { nw1: 1, rev: 100, elec: 500, fix: 0 } }; s.day = toDay('2015-01-02'); g.checkGoals(true);
        t.check(!!s.goals.wy14, `Schwer: „2014 mit Gewinn“ am 2. Januar 2015 erledigt (${s.goals.wy14})`);
        const fix = [[c3, 'wcold'], [c3, 'wy14'], [c4, 'rzhalv'], [c5, 'rzboom'], [c5, 'rzy19']].filter(([c, id]) => g.orDate(c, goal(CHAPTERS.indexOf(c), id)) !== goal(CHAPTERS.indexOf(c), id).orDate).map(([, id]) => id);
        t.check(!fix.length, `Schwer: Stichtag-Ziele ohne +30 Tage (${fix.join(', ') || 'alle'})`);
        t.check(g.orDate(c3, goal(2, 'wrigs')) === '2013-03-03', `Schwer: Umzugs-Auswege weiter +30 Tage (wrigs ${g.orDate(c3, goal(2, 'wrigs'))})`); }
      { const g = prep(), s = g.s; let n = 0; g.on('bonus', () => n++); s.day = toDay('2021-06-01'); s.chapter = CHAPTERS.length; s.flags.won = true; s.techs = { ...(s.techs || {}), heatsale: true };
        g.checkGoals(true); g.checkBonus(); g.checkGoals(true); g.bonusStreaks();
        t.check(!!s.bonus.b6heat && n === 1 && s.chapter === CHAPTERS.length, `Kapitel-6-Bonus auch nach dem Sieg, einmal, kein Kapitelwechsel (${s.bonus.b6heat}, ${n}×, Kapitel ${s.chapter})`); }
      { const g = prep(), s = g.s, e = EVENT.poach; s.flags.gmbh = 1; s.flags.denizAnteil = 1; s.chapter = 4; s.day = toDay('2018-11-12'); for (const id of Object.keys(EVENT)) if (id !== 'poach') s.ev.done[id] = 1; g.checkEvents();
        const l0 = g.evChoices(e)[0].label; t.check(s.ev.open?.id === 'poach' && /aufstocken/.test(l0) && /8\.000/.test(g.evText(e)), `Deniz schon Teilhaber: „${l0}“ statt zweiter Teilhaber-Szene`);
        const r = g.chooseEvent(0); t.check(!!s.flags.denizPartner && kralCall(s, 'won').some((x) => /Teilhaber/.test(x)), `Aufgestockt: ${r}`);
        const g2 = prep(); g2.s.flags.gmbh = 1; t.check(/^10 % Firmenanteile/.test(g2.evChoices(e)[0].label), 'Ohne Anteil: Angebot wie bisher');
        const s3 = prep().s; s3.flags.denizAnteil = 1; s3.rel.deniz = 5; t.check(epilog(s3, 'won').some((x) => /Teilhaber, CTO/.test(x.text)), 'Abschluss: „Teilhaber, CTO“ auch über den Anteil von 2017'); }
      { const g = prep(), s = g.s, has = () => s.messages.some((m) => m.id === 'm17'); unlock(s, ['keller', 'werkstatt']); s.day = toDay('2014-03-12'); g.checkMessages();
        t.check(!has(), 'Kral: keine Nachricht vor der Visitenkarte');
        for (const id of Object.keys(EVENT)) if (id !== 'kralcard') s.ev.done[id] = 1; s.day = toDay('2014-03-14'); g.checkEvents(); t.check(s.ev.open?.id === 'kralcard', 'Visitenkarte im Laden = Erstkontakt'); g.chooseEvent(0);
        s.day += 3; g.checkMessages(); const m = s.messages.find((x) => x.id === 'm17'); t.check(!!m && !/^Viktor Kral, MONOLITH/.test(m.text), `Nachtrag drei Tage später: „${m?.text}“`); }
      for (const left of [false, true]) { const g = prep(), s = g.s; s.flags.denizLeft = left; s.day = toDay('2021-05-21'); g.checkMessages(); const m = s.messages.find((x) => x.id === 'm26');
        t.check(!!m && (left ? !/für uns/.test(m.text) && /Kral/.test(m.text) : /für uns/.test(m.text)), `Deniz ${left ? 'bei MONOLITH' : 'im Team'}: „${m?.text}“`); }
    },
  },
];
