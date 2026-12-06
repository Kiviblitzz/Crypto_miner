// Szenarien des Fixers „Daten“ (Runde 2): Ziele, Robi-Ausweg, Schlagzeilen, Umzugs-Texte, Kleinkram in den Daten.
// Meist reine Daten-Prüfungen in Node; wo Spiel-Logik nötig ist, über window.__hw (mit t.note gesagt).
import { toDay } from '../../src/data/history.js';
import { CHAPTERS, NEWS, FACILITY, UPGRADES, MESSAGES } from '../../src/data/world.js';
import { EVENT } from '../../src/data/events.js';
import { HOME_EVENTS } from '../../src/data/papa.js';
import { ENDLESS_GOALS } from '../../src/data/endless.js';
import { PLACEABLE } from '../../src/data/hardware.js';
import { SKILL } from '../../src/data/skills.js';
import { Game } from '../../src/sim/game.js';

const words = (s) => (s || '').split(/\s+/).filter(Boolean).length;
const ids = (ch) => ch.goals.map((g) => g.id);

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
      t.check(['rzhalv', 'rzboom', 'rzy19'].every((id) => typeof c5.goals.find((g) => g.id === id)?.orDate === 'string'), 'RZ: drei Zwischenziele mit Datum (Halving 2016, Boom 2017, Jahr 2019)');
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
        g.checkGoals(true); return { wrigs: s.goals.wrigs, wy14: s.goals.wy14, chapter: s.chapter };
      }, toDay('2014-03-01'));
      t.check(r.wrigs === 'date', `wrigs still erledigt (${r.wrigs})`);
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
    name: 'daten-ziel-zeile', title: 'Ziel-Zeile: Werkstatt 2012 zeigt „Drei Rigs in der Werkstatt“, RZ 2015 erst das Halving-Ziel (Abkürzung)',
    async run(t) {
      await t.newGame('normal');
      t.note('Kapitel und Datum per window.__hw, dann die Ziel-Zeile neu gezeichnet.');
      const line = (d, ch, un) => t.hw(([d, ch, un]) => { const { game: g, ui } = window.__hw; const s = g.s; s.flags.miningStarted = true; s.flags.tutor = 0; s.chapter = ch; s.day = d; for (const id of un) if (!s.unlocked.includes(id)) s.unlocked.push(id); g.checkGoals(); ui.goals(); return document.querySelector('#goals')?.textContent.trim() || ''; }, [d, ch, un]);
      const w = await line(toDay('2012-07-01'), 2, ['keller', 'werkstatt']);
      t.check(/Drei Rigs in der Werkstatt/.test(w) && /0 \/ 3/.test(w), `Werkstatt Juli 2012: „${w}“`);
      await t.shot('werkstatt-ziel');
      const r = await line(toDay('2015-08-01'), 4, ['keller', 'werkstatt', 'halle', 'rz']);
      t.check(/Halving (2016|im Juli 2016)/.test(r) && !/6 MW/.test(r), `RZ August 2015 (leer): „${r}“`);
      await t.shot('rz-ziel');
    },
  },
];
