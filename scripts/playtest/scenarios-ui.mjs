// Oberflächen-Szenarien (Ziel-Zeile, Lektionskarten, HUD, Fenster) – werden in scenarios.mjs an SCENARIOS angehängt.
// Abkürzungen über window.__hw stehen jeweils per t.note() dabei.

const words = (s) => (s || '').split(/\s+/).filter(Boolean).length;
const goalText = () => document.getElementById('goals').textContent.replace(/\s+/g, ' ').trim();

// Klick auf HUD-Teile (Pille, ✕ der Tipp-Karte): Mit echt gefangener Maus (PLAYTEST_ECHT) landet jeder Klick im Spiel – ein Spieler
// erreicht sie nur mit freier Maus. Dann wird der Klick per DOM ausgelöst und vermerkt, sonst echter Mausklick.
const clickHud = async (t, sel) => {
  if (await t.page.evaluate(() => !!document.pointerLockElement && window.__hwRealLock === 'chrome')) { t.note(`Echter Mausfang: ${sel} per DOM geklickt.`); await t.page.evaluate((q) => document.querySelector(q)?.click(), sel); }
  else await t.page.click(sel);
};

export const UI_SCENARIOS = [
  {
    name: 'lektion-karten', title: 'Lektionskarten nur mit echter Taste (kein E-Kärtchen beim Brief/Keller)',
    async run(t) {
      await t.newGame('normal');
      const r0 = await t.hw(() => ({ lesson: window.__hw.game.lesson(), cards: document.getElementById('featcards')?.textContent.trim() || '' }));
      t.check(!r0.cards, `Am Anfang (Brief) keine Lektionskarte („${r0.cards}“, Lektion ${r0.lesson})`);
      t.note('Brief, Teile und PC per window.__hw.');
      const r1 = await t.hw(() => {
        const { game: g, ui } = window.__hw; g.readLetter('deniz');
        const walk = document.getElementById('featcards')?.textContent.trim() || '';
        for (const k of Object.keys(g.s.loose || {})) g.pickUp(k); const o = g.facObjects('kinder').find((x) => x.type === 'tower'); for (const k of [...g.s.inv]) g.installLoose(o.uid, k); g.startMining(o.uid); ui.goals();
        return { walk, cards: document.getElementById('featcards')?.textContent.trim() || '', lesson: g.lesson() };
      });
      t.check(!r1.walk, `„Runter in den Keller“ ohne Karte („${r1.walk}“)`);
      await t.advance(1500); await t.wait(1500); await t.advance(100); // die Karte kommt über einen Echtzeit-Timer (UI.featureCard)
      const r2 = await t.hw(() => ({ lesson: window.__hw.game.lesson(), cards: document.getElementById('featcards')?.textContent.trim() || '' }));
      t.check(!/\bE\b/.test(r2.cards), `Keine Karte mit „E“ („${r2.cards}“)`);
      if (r2.lesson === 'market') t.check(/Börse/.test(r2.cards), `Börse-Lektion hat ihre Karte („${r2.cards}“)`);
      await t.shot('lektion');
    },
  },
  {
    name: 'ziel-nie-leer', title: 'Ziel-Zeile nie leer und kurz (nach dem ersten Verkauf, Wartezeiten, Endlosziele)',
    async run(t) {
      await t.newGame('normal');
      t.note('Anlernen, Karte, Verkauf und Kapitel per window.__hw.');
      const r = await t.hw(() => {
        const { game: g, ui } = window.__hw, s = g.s, D = (iso) => Math.round(Date.parse(iso + 'T00:00:00Z') / 864e5), out = {};
        const txt = () => { ui.goals(); return document.getElementById('goals').textContent.replace(/\s+/g, ' ').trim(); };
        g.readLetter('deniz'); g.readLetter('papa'); for (const k of Object.keys(s.loose || {})) g.pickUp(k); const o = g.facObjects('kinder').find((x) => x.type === 'tower'); for (const k of [...s.inv]) g.installLoose(o.uid, k); g.startMining(o.uid);
        const gpu = g.partList('gpu').filter((p) => g.available(p)).sort((a, b) => g.itemPrice(a) - g.itemPrice(b))[0]; g.buyPart(gpu.id, 1); g.installPart(o.uid, gpu.id);
        for (let i = 0; i < 2; i++) g.advanceDay(); g.sell('BTC', 1); out.afterSell = txt();
        s.chapter = 3; s.day = D('2017-07-15'); for (const id of ['keller', 'werkstatt', 'halle']) if (!s.unlocked.includes(id)) s.unlocked.push(id); s.goals.tech = s.goals.rack12 = true; s.goals.rack1 = s.goals.rzhalv = true; delete s.goals.fill4; out.halle = txt();
        s.chapter = 2; s.day = D('2012-08-01'); s.goals.wrigs = true; s.goals.wfpga = true; delete s.goals.asic; delete s.goals.miners20; delete s.goals.gmbh; s.flags.boughtAsic = false; s.unlocked = s.unlocked.filter((x) => x !== 'halle'); out.asic = txt();
        return out;
      });
      t.check(!!r.afterSell, `Nach dem ersten Verkauf steht etwas da („${r.afterSell}“)`);
      t.check(!!r.halle && /Oktober 2017/.test(r.halle), `Lagerhalle Juli 2017: Wartezeile mit dem echten Datum („${r.halle}“)`);
      t.check(/Noch keine ASICs im Handel/.test(r.asic) && !/2013/.test(r.asic), `Werkstatt 2012: „Noch keine ASICs im Handel“ ohne Datum vorab (Paket 23: „hinweis dann wenn es sie gibt“) statt ASIC-Ziel („${r.asic}“)`);
      for (const [k, v] of Object.entries(r)) t.warn(words(v) <= 6, `${k}: Zeile höchstens 6 Wörter („${v}“, ${words(v)})`);
    },
  },
  {
    name: 'hindernis-zeile', title: 'Hindernis ersetzt die Ziel-Zeile (Papas Umschlag), roter Punkt, Marker am Umschlag',
    async run(t) {
      await t.newGame('normal');
      t.note('Anlernen per window.__hw, Umschlag bleibt zu.');
      const r = await t.hw(() => {
        const { game: g, ui } = window.__hw, s = g.s;
        g.readLetter('deniz'); for (const k of Object.keys(s.loose || {})) g.pickUp(k); const o = g.facObjects('kinder').find((x) => x.type === 'tower'); for (const k of [...s.inv]) g.installLoose(o.uid, k); g.startMining(o.uid);
        ui.goals(); const el = document.querySelector('#goals .goal');
        return { blk: g.blocker?.()?.kind || '', n: document.querySelectorAll('#goals .goal').length, cls: el?.className || '', txt: el?.textContent.trim() || '' };
      });
      if (r.blk === 'envelope') {
        t.check(r.n === 1 && /block/.test(r.cls), `Nur eine Zeile, als Hindernis markiert (${r.n}, „${r.cls}“)`);
        t.check(/Umschlag/.test(r.txt), `Text nennt den Umschlag („${r.txt}“)`);
      } else t.note(`Kein Umschlag-Hindernis (blocker: „${r.blk}“) – Szenario übersprungen`);
      await t.shot('hindernis');
    },
  },
  {
    name: 'bett-abends', title: 'Ins Bett ab 20 Uhr Spielzeit (nicht nach dem geglätteten Licht)',
    async run(t) {
      await t.newGame('normal');
      t.note('Anlernen per window.__hw, Uhrzeit gesetzt, Licht künstlich zurückgestellt.');
      const r = await t.hw(() => {
        const { game: g, ui, world: w } = window.__hw, s = g.s;
        g.readLetter('deniz'); g.readLetter('papa'); for (const k of Object.keys(s.loose || {})) g.pickUp(k); const o = g.facObjects('kinder').find((x) => x.type === 'tower'); for (const k of [...s.inv]) g.installLoose(o.uid, k); g.startMining(o.uid);
        s.frac = 20.5 / 24; w.visFrac = 0.7; const bed = w.room?.props?.find((p) => p.action === 'sleep'); if (bed) ui.useProp(bed); return { bed: !!bed, sleeping: !!ui.sleeping };
      });
      t.check(r.bed && r.sleeping, `Um 20:30 schläft man ein (Bett gefunden: ${r.bed}, schläft: ${r.sleeping})`);
    },
  },
  {
    name: 'pause-schild', title: 'Taste 0 vor dem Zeitraffer wirkungslos, danach „Pausiert“-Schild',
    async run(t) {
      await t.newGame('normal');
      let st = await t.state('Start');
      if (st.screen !== 'play') { await t.press('Escape'); await t.wait(300); }
      await t.press('Digit0');
      const a = await t.hw(() => ({ speed: window.__hw.game.s.speed, tag: !!document.querySelector('#pausetag:not(.hidden)') }));
      t.check(a.speed > 0 && !a.tag, `Vor dem Zeitraffer: Taste 0 pausiert nicht (Tempo ${a.speed})`);
      t.note('Zeitraffer per window.__hw freigeschaltet (30 Spieltage).');
      await t.hw(() => { const { game: g } = window.__hw, s = g.s; g.readLetter('deniz'); g.readLetter('papa'); for (const k of Object.keys(s.loose || {})) g.pickUp(k); const o = g.facObjects('kinder').find((x) => x.type === 'tower'); for (const k of [...s.inv]) g.installLoose(o.uid, k); g.startMining(o.uid); for (let i = 0; i < 30; i++) g.advanceDay(); });
      await t.advance(300); await t.press('Digit0'); await t.advance(100);
      const b = await t.hw(() => ({ max: window.__hw.ui.speedMax(), speed: window.__hw.game.s.speed, tag: !!document.querySelector('#pausetag:not(.hidden)') }));
      if (b.max > 1) t.check(b.speed === 0 && b.tag, `Mit Zeitraffer: Pause und Schild „Pausiert“ (Tempo ${b.speed}, Schild ${b.tag})`);
      else t.note('Zeitraffer noch nicht frei – zweiter Teil übersprungen');
      await t.shot('pausiert');
    },
  },
  {
    name: 'pc-einbau-ein-klick', title: 'PC-Fenster: „Steckplatz 1 · frei“, ein passendes Teil = ein Klick, kein Übervorschlag',
    async run(t) {
      await t.newGame('normal');
      t.note('Anlernen und eine Karte im Lager per window.__hw.');
      const r = await t.hw(() => {
        const { game: g, ui } = window.__hw, s = g.s;
        g.readLetter('deniz'); g.readLetter('papa'); for (const k of Object.keys(s.loose || {})) g.pickUp(k); const o = g.facObjects('kinder').find((x) => x.type === 'tower'); for (const k of [...s.inv]) g.installLoose(o.uid, k); g.startMining(o.uid);
        const gpu = g.partList('gpu').filter((p) => g.available(p)).sort((a, b) => g.itemPrice(a) - g.itemPrice(b))[0]; g.buyPart(gpu.id, 1); ui.inspect(o.uid);
        const txt = document.getElementById('inspector').textContent, quick = document.querySelector('#inspector .rb-quick')?.textContent || '';
        const btn = [...document.querySelectorAll('#inspector .pcb-step.free button')][0]; btn?.click();
        return { txt, quick, gpus: o.parts.gpus.length, bag: g.bagList('gpu').length };
      });
      t.check(/Steckplatz 1 · frei/.test(r.txt), 'Freier Platz heißt „Steckplatz 1 · frei“');
      t.check(!/bestellen|kaufen/.test(r.quick), `Karte im Lager: kein Vorschlag, mehr Karten zu bestellen („${r.quick}“)`);
      t.check(r.gpus === 1 && r.bag === 0, `Ein Klick baut die einzige passende Karte ein (Karten ${r.gpus}, Lager ${r.bag})`);
      await t.shot('einbau');
    },
  },
  {
    name: 'monitor-meldungen', title: 'Am PC-Monitor verdecken Meldungen weder Datum noch Tempo',
    async run(t) {
      await t.newGame('normal');
      t.note('Anlernen per window.__hw, Monitor per ui.useProp.');
      await t.hw(() => { const { game: g, ui, world: w } = window.__hw, s = g.s; g.readLetter('deniz'); g.readLetter('papa'); for (const k of Object.keys(s.loose || {})) g.pickUp(k); const o = g.facObjects('kinder').find((x) => x.type === 'tower'); for (const k of [...s.inv]) g.installLoose(o.uid, k); g.startMining(o.uid); ui.useProp(w.room.props.find((p) => p.label === 'PC-Monitor')); });
      await t.advance(1500);
      const r = await t.hw(() => {
        window.__hw.ui.toast('Prüfmeldung', 'info', 5000);
        const tr = document.querySelector('#toasts .toast:last-child, #toasts > *:last-child')?.getBoundingClientRect(), dr = document.getElementById('date')?.getBoundingClientRect();
        const hit = tr && dr && !(tr.right < dr.left || tr.left > dr.right || tr.bottom < dr.top || tr.top > dr.bottom);
        return { at: document.body.classList.contains('at-monitor'), hit: !!hit };
      });
      if (r.at) t.check(!r.hit, 'Meldung liegt nicht über dem Datum'); else t.note('Kein Monitor-Zoom (kleines Fenster?) – übersprungen');
      await t.shot('monitor');
    },
  },
  {
    name: 'speicher-liste', title: 'Speicherliste: Schwierigkeit sichtbar, Kopie verständlich',
    async run(t) {
      await t.newGame('hard');
      await t.press('Escape'); await t.wait(300);
      let st = await t.state('Pause?'); if (!st.paused) { await t.press('Escape'); await t.wait(300); }
      await t.page.click('#pause-save'); await t.wait(300);
      const txt = await t.page.textContent('#svwin');
      t.check(/Schwer/.test(txt), 'Schwierigkeit „Schwer“ steht am Platz');
      t.check(/Kopie/.test(txt), 'Fußzeile erklärt die Kopie auf einem anderen Platz');
      await t.shot('speichern');
      await t.press('Escape'); await t.wait(200);
      const open = await t.hw(() => !!document.getElementById('svwin')?.isConnected);
      t.check(!open, 'Esc schließt die Liste zuerst');
    },
  },
  {
    name: 'umschlag-einstecken', title: 'Papas Geld kommt erst beim Einstecken (Fenster zu), nicht schon beim Öffnen',
    async run(t) {
      await t.newGame('normal');
      t.note('Umschlag-Fenster per window.__hw.ui.letterCard geöffnet und mit closeModal geschlossen (wie Knopf/E/Esc).');
      const r = await t.hw(() => {
        const { game: g, ui } = window.__hw, s = g.s, c0 = s.cash, e0 = s.envelope;
        ui.letterCard('papa'); const open = { cash: s.cash, env: s.envelope, modal: ui.modalKind };
        ui.closeModal(); return { c0, e0, open, cash: s.cash, env: s.envelope };
      });
      t.check(r.e0 > 0 && r.open.modal === 'letter', `Umschlag offen, Geld noch drin (${r.e0} $)`);
      t.check(r.open.cash === r.c0 && r.open.env === r.e0, `Beim Öffnen kein Geld (${r.c0} → ${r.open.cash})`);
      t.check(r.cash >= r.c0 + r.e0 - 0.01 && !r.env, `Beim Einstecken: Geld auf dem Konto (${r.c0} → ${r.cash})`);
    },
  },
  {
    name: 'tempo-aus-pause', title: 'Leertaste aus der Pause: zurück aufs Tempo davor (nicht auf 60×)',
    async run(t) {
      await t.newGame('normal');
      t.note('Zeitraffer per window.__hw freigeschaltet.');
      const r = await t.hw(() => {
        const { game: g, ui } = window.__hw, s = g.s; s.feat ||= {}; for (const f of ['speed2', 'speed3']) s.feat[f] ||= 1;
        const max = ui.speedMax(); if (max < 3) return { max };
        ui.setSpeed(3); ui.setSpeed(0); ui.speedNext(); return { max, speed: s.speed };
      });
      if (r.max >= 3) t.check(r.speed === 3, `Pause → Leertaste → Tempo 3 (ist ${r.speed})`);
      else t.note(`Zeitraffer nicht frei (max ${r.max}) – übersprungen`);
    },
  },
];

// ---------- Runde 2, Fixer „Bedienung“ ----------
const startPc2 = () => { const { game: g } = window.__hw, s = g.s; g.readLetter('deniz'); g.readLetter('papa'); for (const k of Object.keys(s.loose || {})) g.pickUp(k); const o = g.facObjects('kinder').find((x) => x.type === 'tower'); for (const k of [...s.inv]) g.installLoose(o.uid, k); g.startMining(o.uid); return o.uid; };
const D2 = (iso) => Math.round(Date.parse(iso + 'T00:00:00Z') / 864e5);
const jump2 = (t, { ci, sites, day, cash = 5e6, cur }) => t.hw(({ ci, sites, day, cash, cur }) => {
  const { game, ui } = window.__hw, s = game.s;
  s.flags.miningStarted = true; s.flags.idea = true; s.flags.gmbh = true; s.flags.boughtAsic = true; s.loose = {}; s.flags.tutor = 0; s.feat = undefined; // Anlernen aus: alle Fenster offen
  for (const id of sites) if (!s.unlocked.includes(id)) s.unlocked.push(id);
  s.chapter = ci; for (const g of game.chapter().goals) s.goals[g.id] = true;
  s.day = day; s.cash = cash; if (cur) ui.switchSite(cur); return s.chapter;
}, { ci, sites, day, cash, cur });
const drain2 = (t) => t.hw(async () => { const { ui } = window.__hw; for (let i = 0; i < 40; i++) { if (!ui.modalKind) { await new Promise((r) => setTimeout(r, 600)); if (!ui.modalKind) break; } if (['story', 'travel', 'move'].includes(ui.modalKind)) break; const bs = [...document.querySelectorAll('#modal button')].filter((b) => b.offsetParent && !b.classList.contains('modal-x') && !b.disabled); if (!bs.length) break; bs[bs.length - 1].click(); await new Promise((r) => setTimeout(r, 350)); } return ui.modalKind; });

UI_SCENARIOS.push(
  {
    name: 'installer-erst-mit-board', title: 'Installer erst, wenn Board, CPU und Netzteil drin sind (Text „der PC“)',
    async run(t) {
      await t.newGame('normal');
      t.note('Start-PC per window.__hw, leeres Tower-Gehäuse per addObject (Abkürzung).');
      await t.hw(startPc2);
      const r = await t.hw(() => {
        const { game: g, ui } = window.__hw; g.s.flags.boughtGpu = 1; g.s.feat ||= {}; g.s.feat.rigs ||= 1; g.s.feat.build ||= 1;
        const o = g.addObject('kinder', 'tower', 2.25, 0.75, 0, { mobo: null, cpu: null, psu: null, gpus: [] }, true); if (!o) return { err: 'kein Platz' };
        o.os = null; g.dayUpdate(true); ui.inspect(o.uid); const empty = document.getElementById('inspector')?.innerText || '';
        Object.assign(o.parts, { mobo: 'h55', cpu: 'cel33', psu: 'psu400' }); ui.inspect(o.uid); const full = document.getElementById('inspector')?.innerText || '';
        return { empty, full, os: g.osNeed?.(o) };
      });
      t.check(!r.err, r.err || 'Gehäuse steht');
      t.check(!/Installer starten/.test(r.empty), 'Leeres Gehäuse bietet keinen Installer an');
      if (r.os) { t.check(/Installer starten/.test(r.full), 'Mit Board, CPU und Netzteil kommt der Installer'); t.check(/schürft der PC nicht/.test(r.full), 'Text sagt „der PC“'); }
      else t.note('Fähigkeiten noch aus – kein System nötig, zweiter Teil übersprungen');
      await t.shot('installer');
    },
  },
  {
    name: 'sicherung-inspektor', title: 'Sicherung raus: Inspektor und Fadenkreuz zeigen „Kein Strom“ statt Ertrag',
    async run(t) {
      await t.newGame('normal');
      t.note('Juli 2013, Keller, acht Glacier A1 auf „Immer an“ per window.__hw (Abkürzung).');
      await t.hw(startPc2);
      const uid = await t.hw(() => {
        const { game: g, ui } = window.__hw, s = g.s; s.day = Math.round(Date.UTC(2013, 6, 1) / 864e5); s.chapter = 1; s.flags.tutor = 0; s.feat = undefined; if (!s.unlocked.includes('keller')) s.unlocked.push('keller'); ui.switchSite('keller');
        let last = null; for (const [x, z] of [[1.25, 0.75], [1.75, 0.75], [2.25, 0.75], [2.75, 0.75], [3.25, 0.75], [3.75, 0.75], [4.25, 2.75], [4.25, 3.75]]) last = g.addObject('keller', 'gla1', x, z, 0, undefined, true) || last;
        for (const o of g.facObjects('keller')) o.mode = 'on'; g.dayUpdate(true); return last?.uid;
      });
      await t.advance(1200);
      const r = await t.hw((u) => { const { ui, game: g } = window.__hw; ui.inspect(u); const txt = document.getElementById('inspector')?.innerText || ''; return { txt, tripped: !!g.summary.keller?.tripped }; }, uid);
      t.check(r.tripped, 'Keller-Sicherung ist raus');
      t.check(/Kein Strom – Last \d+,\d von 4,5 kW/.test(r.txt), `Inspektor: „Kein Strom – Last … von 4,5 kW“ („${r.txt.replace(/\s+/g, ' ').slice(0, 140)}“)`);
      t.check(!/Gewinn \/ Tag/.test(r.txt), 'Kein Gewinn pro Tag, solange kein Strom da ist');
      t.check(/Gerät ausschalten/.test(r.txt), 'Nächster Schritt steht da');
      await t.shot('sicherung');
    },
  },
  {
    name: 'baum-robi-doppelklick', title: 'Fähigkeiten: Doppelklick kauft nur eine Robi-Stufe, danach „✓ Gelernt“',
    async run(t) {
      await t.newGame('normal');
      await jump2(t, { ci: 3, sites: ['keller', 'werkstatt', 'halle'], day: D2('2016-07-02'), cur: 'halle' });
      await t.hw(() => { const { game } = window.__hw, s = game.s; s.sk.ep += 6000; s.sk.known.windows ||= s.day; s.sk.known.linux = s.day; s.sk.known.image = s.day; game.dayUpdate(true); });
      t.note('Abkürzung: Halle Juli 2016, 6.000 Erfahrung, Linux und USB-Image gelernt');
      await t.hw(() => window.__hw.ui.skills()); await t.advance(600);
      await t.hw(() => { const { ui } = window.__hw, v = ui.skView, T = ui.skTree, n = T?.L.N.robo; if (!n) return; v.tx = T.view.clientWidth / 2 - n.x * v.k; v.ty = T.view.clientHeight / 2 - n.y * v.k; T.apply(); }); // Robi in die Mitte
      const rect = (sel) => t.hw((q) => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
      const tipOf = () => t.hw(() => document.querySelector('.skt-tip')?.innerText || '');
      const r = {}; const n = await rect('.skn[data-sk="robo"]');
      if (!n) r.err = 'kein Robi-Knoten';
      else {
        await t.page.mouse.click(n.x, n.y); await t.wait(300);
        const b = await t.hw(() => { const x = [...document.querySelectorAll('.skt-tip button')].find((e) => /Freischalten/.test(e.innerText)); if (!x || x.disabled) return null; const q = x.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; });
        if (!b) { r.err = 'kein Kaufknopf'; r.tip = await tipOf(); }
        else {
          await t.page.mouse.dblclick(b.x, b.y); await t.wait(400); r.after = await tipOf();
          r.known = await t.hw(() => Object.keys(window.__hw.game.s.sk.known).filter((k) => k.startsWith('robo_')));
          const n2 = await rect('.skn[data-sk="robo"]');
          await t.page.mouse.click(n2.x, n2.y); await t.wait(300); r.again = await tipOf();
        }
      }
      t.check(!r.err, r.err ? `${r.err} (${r.tip || ''})` : 'Robi-Knoten da');
      t.check(r.known && r.known.length === 1, `Nur eine Stufe gelernt (${JSON.stringify(r.known)})`);
      t.check(/Gelernt/.test(r.after || ''), `Nach dem Kauf „✓ Gelernt“ („${(r.after || '').replace(/\s+/g, ' ').slice(0, 100)}“)`);
      t.check(/Stufe 2/.test(r.again || ''), `Erneut antippen zeigt Stufe 2 („${(r.again || '').replace(/\s+/g, ' ').slice(0, 100)}“)`);
      await t.shot('robi');
    },
  },
  {
    name: 'baum-gesperrt-grund', title: 'Fähigkeiten: gesperrter Knopf sagt immer, warum',
    async run(t) {
      await t.newGame('normal');
      await jump2(t, { ci: 3, sites: ['keller', 'werkstatt', 'halle'], day: D2('2016-07-02'), cur: 'halle' });
      await t.hw(() => { const { game } = window.__hw, s = game.s; for (const k of ['windows', 'linux', 'image', 'robo_usb', 'robo_steck']) s.sk.known[k] = s.day; s.sk.ep += 3000; game.dayUpdate(true); });
      await t.hw(() => window.__hw.ui.skills()); await t.advance(600);
      const tip = await t.hw(async () => { const { ui } = window.__hw; ui.skView.just = null; const n = ui.skTree?.L.N.robo; if (!n) return { txt: '', dis: false }; ui.skView.tip = null; document.querySelector('.skn[data-sk="robo"]')?.dispatchEvent(new FocusEvent('focus')); await new Promise((r) => setTimeout(r, 300)); const el = document.querySelector('.skt-tip'); const b = el?.querySelector('button[disabled]'); return { txt: el?.innerText || '', dis: !!b }; });
      t.check(tip.dis, `Lötkopf gesperrt (${tip.txt.replace(/\s+/g, ' ').slice(0, 100)})`);
      t.check(/2017/.test(tip.txt) && /Löten/.test(tip.txt), `Grund mit Datum und Vorgänger („${tip.txt.replace(/\s+/g, ' ').slice(0, 140)}“)`);
    },
  },
  {
    name: 'reise-karte-miete', title: 'Tür-Dialog: Miete auf der Karte, „Mieten“, Kapazität in Geräten, MW',
    async run(t) {
      await t.newGame('normal');
      await jump2(t, { ci: 3, sites: ['keller', 'werkstatt'], day: D2('2015-05-31'), cur: 'werkstatt' });
      await t.hw(() => window.__hw.game.advanceDay()); await t.advance(500); await drain2(t);
      t.note('Abkürzung: Kapitel 3 erledigt, 31.05.2015 → Halle frei');
      const r = await t.hw(() => { const { ui } = window.__hw; ui.goals(); const goal = document.getElementById('goals').innerText.replace(/\s+/g, ' ').trim(); ui.closeModal(); ui.travel({ kind: 'rolltor', label: 'Rolltor' }); return { goal, txt: document.getElementById('modal').innerText.replace(/\s+/g, ' ') }; });
      t.check(/Lagerhalle/.test(r.txt), 'Lagerhalle steht im Dialog');
      t.check(/Miete 2\.000 \$\/Monat/.test(r.txt), `Miete steht vor dem Klick da („${r.txt.slice(-260)}“)`);
      t.check(/Mieten/.test(r.txt) && !/Einziehen|Übernehmen/.test(r.txt), 'Knopf heißt „Mieten“');
      t.check(/720 Miner/.test(r.txt), 'Kapazität in Geräten (60 Racks × 12)');
      t.check(/zum Rolltor/.test(r.goal), `Ziel-Zeile nennt die Tür („${r.goal}“)`);
      await t.shot('reise-halle');
    },
  },
  {
    name: 'story-stellplaetze', title: 'Freischalt-Karte: kein „48 statt 200“, ehrliche Faktoren, MW',
    async run(t) {
      await t.newGame('normal');
      await jump2(t, { ci: 5, sites: ['keller', 'werkstatt', 'halle', 'rz'], day: D2('2020-06-02'), cash: 1e7, cur: 'rz' });
      await t.hw(() => window.__hw.ui.unlock('fjord')); await t.advance(800);
      const fj = ((await t.page.textContent('#modal')) || '').replace(/\s+/g, ' ');
      t.check(!/Stellplätze statt/.test(fj), `Kein Stellplatz-Vergleich („${fj.slice(-220)}“)`);
      t.check(/30 MW/.test(fj) && !/30\.000 kW/.test(fj), 'Anschluss in MW');
      t.check(/9\.600/.test(fj), 'Kapazität in Geräten (48 Container × 200)');
    },
  },
  {
    name: 'marker-neuer-standort', title: 'Neuer Standort frei: Marker am Rolltor, nicht an Papas Miner',
    async run(t) {
      await t.newGame('normal');
      await jump2(t, { ci: 3, sites: ['keller', 'werkstatt'], day: D2('2015-05-31'), cur: 'werkstatt' });
      await t.hw(() => window.__hw.game.advanceDay()); await t.advance(500); await drain2(t); await t.advance(300);
      const r = await t.hw(() => { const { ui } = window.__hw; ui.goals(); ui.objMarker(); return { goal: ui.goalLine, mark: document.querySelector('#objmark .om-t')?.textContent || '', hidden: document.getElementById('objmark').classList.contains('hidden') }; });
      t.check(/Halle frei · zum Rolltor/.test(r.goal), `Ziel nennt die Halle und das Rolltor („${r.goal}“)`);
      t.check(r.hidden || !/Papas Miner/.test(r.mark), `Marker nicht an Papas Miner („${r.mark}“)`);
    },
  },
  {
    name: 'inspektor-reparatur-oben', title: 'Kaputtes Rig: Reparatur-Knöpfe ohne Scrollen sichtbar (1366×768)',
    async run(t) {
      await t.newGame('normal');
      await t.page.setViewportSize({ width: 1366, height: 768 });
      await jump2(t, { ci: 1, sites: ['keller'], day: D2('2011-02-01'), cash: 5000, cur: 'keller' });
      const uid = await t.hw(() => { const { game } = window.__hw; const o = game.addObject('keller', 'crate', 3.2, 2.5, 0, { mobo: 'h55', cpu: 'cel33', psu: 'psu650', gpus: ['rhd5770', 'rhd5770'] }, true); if (!o) return null; o.os = 'linux'; o.broken = true; o.defect = 'loet'; game.dayUpdate(true); return o.uid; });
      t.check(!!uid, 'Rig steht');
      await t.hw((u) => window.__hw.ui.inspect(u), uid); await t.advance(300);
      const r = await t.hw(() => [...document.querySelectorAll('#inspector button')].filter((b) => /Reparieren lassen|Selbst löten|Fehler suchen/.test(b.innerText)).map((b) => ({ t: b.innerText, bottom: Math.round(b.getBoundingClientRect().bottom) })));
      t.check(r.length >= 1 && r.every((b) => b.bottom <= 768), `Reparatur-Knöpfe im Bild (${JSON.stringify(r)})`);
      await t.shot('reparatur');
    },
  },
  {
    name: 'konfig-netzteil', title: 'Konfigurator: Netzteil stuft zurück, „Kein Netzteil schafft das“, System-Zeile',
    async run(t) {
      await t.newGame('normal');
      await jump2(t, { ci: 1, sites: ['keller'], day: D2('2011-06-01'), cash: 50000, cur: 'keller' });
      t.note('Abkürzung: Keller Juni 2011, 50.000 $, Konfigurator per ui.configurator');
      const r = await t.hw(() => {
        const { ui, game: g } = window.__hw;
        ui.configurator('tower', { type: 'tower', mobo: 'h55', cpu: 'cel33', psu: 'psu400', gpu: 'rhd5770', n: 1 });
        const sel = (lab) => [...document.querySelectorAll('.cfgr .cf-r')].find((x) => x.querySelector('span')?.textContent.startsWith(lab))?.querySelector('select');
        const psuName = () => { const r = [...document.querySelectorAll('.cfgr .cf-r')].find((x) => x.querySelector('span')?.textContent.startsWith('Netzteil')); return r?.querySelector('select')?.value || r?.querySelector('b')?.textContent || ''; };
        const p0 = psuName(); const gs = sel('Grafikkarte'); const big = [...(gs?.options || [])].find((o) => o.value === 'rhd6990') ? 'rhd6990' : 'rhd5970';
        if (gs) { gs.value = big; gs.dispatchEvent(new Event('change')); }
        const ns = sel('Anzahl'); if (ns) { ns.value = String(ns.options.length); ns.dispatchEvent(new Event('change')); }
        const p1 = psuName(), why1 = document.querySelector('.cfgr')?.innerText || '';
        if (gs) { const g2 = sel('Grafikkarte'); g2.value = 'rhd5770'; g2.dispatchEvent(new Event('change')); }
        const ns2 = sel('Anzahl'); if (ns2) { ns2.value = '1'; ns2.dispatchEvent(new Event('change')); }
        const p2 = psuName(), txt = document.querySelector('.cfgr')?.innerText || ''; ui.closeModal();
        return { p0, p1, p2, why1, txt, sk: !!g.skOn?.() };
      });
      t.check(r.p0 === 'psu400' && r.p2 === 'psu400', `Netzteil wieder klein, wenn die Karten kleiner werden (${r.p0} → ${r.p1} → ${r.p2})`);
      t.warn(r.p1 !== 'psu400', `Bei großen Karten automatisch stärker (${r.p1} · ${r.why1.replace(/\s+/g, ' ').slice(0, 260)})`);
      if (/Netzteil zu schwach|Kein Netzteil/.test(r.why1)) t.check(/Kein Netzteil schafft das/.test(r.why1), 'Reicht keins: „Kein Netzteil schafft das – weniger Karten“');
      if (r.sk) t.check(/System/.test(r.txt) && /Windows/.test(r.txt), 'System-Zeile mit Windows-Lizenz');
    },
  },
  {
    name: 'ziel-gehaeuse-aufstellen', title: 'Ausgepackter Bausatz: Ziel-Zeile „Gehäuse aufstellen“ mit Knopf, der den Platzier-Modus startet',
    async run(t) {
      await t.newGame('normal');
      t.note('Start-PC per window.__hw, Anlernen aus, Bausatz direkt ins „Ausgepackt“ (Game.stockAdd).');
      await t.hw(startPc2);
      const r = await t.hw(() => {
        const { game: g, ui } = window.__hw, s = g.s; s.feat = undefined; s.flags.tutor = 0; s.flags.boughtGpu = true; s.envelope = 0;
        const ch = g.chapter(); for (const go of ch.goals) { if (go.id === 'rig2') break; s.goals[go.id] = true; }
        g.stockAdd({ type: 'tower', kit: true, coin: 'auto', parts: { mobo: null, cpu: null, psu: null, gpus: [] } });
        ui.goals(); const line = ui.goalLine, btn = [...document.querySelectorAll('#goals button')].find((b) => /Aufstellen/.test(b.innerText));
        btn?.click(); return { line, btn: !!btn, placing: !!window.__hw.world.placing };
      });
      t.check(r.line === 'Gehäuse aufstellen', `Ziel-Zeile „Gehäuse aufstellen“ („${r.line}“)`);
      t.check(r.btn, 'Knopf „Aufstellen“ an der Ziel-Zeile');
      t.check(r.placing, 'Knopf startet den Platzier-Modus');
      await t.shot('gehaeuse');
      await t.press('Escape');
    },
  },
  {
    name: 'umzugskiste-toast', title: 'Umzugskiste auspacken: „Wieder aufgestellt“ statt „jetzt bestücken“',
    async run(t) {
      await t.newGame('normal');
      await jump2(t, { ci: 2, sites: ['keller', 'werkstatt'], day: D2('2012-06-10'), cash: 20000, cur: 'werkstatt' });
      const ok = await t.hw(() => { const { game } = window.__hw, pc = game.s.fac.kinder.objects.find((o) => o.type === 'tower'); Object.assign(pc.parts, { mobo: 'h55', cpu: 'cel33', psu: 'psu400' }); if (!game.moveHome) return false; game.moveHome(); return true; });
      if (!ok) { t.note('Game.moveHome fehlt – übersprungen'); return; }
      t.note('Abkürzung: Umzug ins Zimmer über dem Laden direkt (Game.moveHome)');
      await t.advance(6000); await drain2(t);
      const r = await t.hw(() => {
        const { game: g, ui } = window.__hw, e = g.moveCrates()[0]; if (!e) return { err: 'keine Kiste' };
        const def = window.__hw.world.placing; const key = g.stockKey(e); ui.placeFromStock(e.sid);
        const w = window.__hw.world; const sp = (() => { for (let x = 1; x < 9; x += 0.5) for (let z = 1; z < 7; z += 0.5) if (w.canPlace(window.__hw.world.placing?.def || { size: [0.5, 0.5] }, x, z, 0)) return [x, z]; return null; })();
        return { key, sp, placing: !!w.placing, def: !!def };
      });
      t.check(!r.err, r.err || 'Kiste da');
      if (r.err || !r.placing || !r.sp) { t.note(`Aufstellen nicht nachstellbar (${JSON.stringify(r)})`); return; }
      const got = await t.hw((sp) => { const { game: g, ui } = window.__hw, e = g.moveCrates()[0] || g.stockGroups()[0]?.e; const o = g.placeStock ? g.placeStock(e.sid, 'werkstatt', sp[0], sp[1], 0) : null; if (!o) return { err: 'placeStock ging nicht' }; ui.placedAgain(o, { template: { stock: g.stockKey({ ...e }) } }); return { toasts: [...document.querySelectorAll('#toasts .toast')].map((x) => x.innerText) }; }, r.sp);
      if (got.err) { t.note(got.err); return; }
      t.check(got.toasts.some((x) => /Wieder aufgestellt/.test(x)) && !got.toasts.some((x) => /bestücken/.test(x)), `Toast „Wieder aufgestellt“ (${got.toasts.join(' | ')})`);
    },
  },
);

// ---------- Runde 3, Fixer „UI“ (Spielgefühl und Genre-Vergleich) ----------
// Start wie ein Spieler bis zum laufenden PC, aber per window.__hw (Brief, Teile, Einbau); mining = gleich einschalten
const start3 = (t, mining = true) => t.hw((on) => { const { game: g } = window.__hw, s = g.s; g.readLetter('deniz'); g.readLetter('papa'); for (const k of Object.keys(s.loose || {})) g.pickUp(k); const o = g.facObjects('kinder').find((x) => x.type === 'tower'); for (const k of [...s.inv]) g.installLoose(o.uid, k); if (on) g.startMining(o.uid); return o.uid; }, mining);
const num3 = (s) => parseFloat(String(s || '').replace(/[^\d,]/g, '').replace(',', '.'));
const play3 = async (t) => { const st = await t.state(); if (st.screen !== 'play') { await t.press('Escape'); await t.wait(400); } };

UI_SCENARIOS.push(
  {
    name: 'gefuehl-erstes-schuerfen', title: 'Erstes Schürfen: kurzes Hochfahren, dann läuft im PC-Fenster sofort eine Zahl (nicht 4 Minuten „Miner startet …“)',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: Brief, Teile und Einbau per window.__hw; „PC einschalten“ echt angeklickt.');
      const uid = await start3(t, false);
      await t.hw((u) => window.__hw.ui.inspect(u), uid); await t.advance(300);
      await t.page.click('#inspector button:has-text("PC einschalten")'); await t.advance(200);
      const boot = await t.hw(() => { window.__hw.ui.liveWallet(); return { txt: document.getElementById('pcb-live')?.textContent || '', bar: !!document.querySelector('.pcb-live.booting .pcb-boot') }; });
      t.check(/Fährt hoch/.test(boot.txt) && boot.bar, `Erst kurz hochfahren mit Balken („${boot.txt}“)`);
      const scr = await t.hw(() => { const w = window.__hw.world; w.drawScreens(); const sc = w.room?.screens?.find((x) => x.kind === 'pc'); if (!sc) return null; const d = sc.canvas.getContext('2d').getImageData(Math.round(sc.canvas.width * 0.6), 5, 1, 1).data; return { px: [d[0], d[1], d[2]], drawn: sc.drawn || null }; });
      const stxt = (scr?.drawn?.texts || []).join(' | '); // Runde 4 (Fixer monitor): keine alte Konsole mehr, der Monitor zeigt die echte Seite wie beim Hinsetzen
      t.check(!!scr && scr.px.every((v) => v < 24) && !!scr.drawn?.tab && !/miner v0|Starte Miner/.test(stxt), `3D-Monitor beim Hochfahren: echte Seite mit Reiterleiste („${scr?.drawn?.tab}“), keine Konsole (Pixel ${scr?.px})`);
      if (scr?.drawn?.tab === 'Börse') t.check(/Fährt hoch/.test(stxt) && scr.drawn.boot, `Kasten „Dein PC schürft“ wie im PC-Fenster: „${scr.drawn.rate}“`); else t.note(`Monitor zeigt beim Hochfahren den Reiter „${scr?.drawn?.tab || '–'}“`);
      await t.shot('hochfahren');
      await t.wait(2800); await t.advance(500);
      const a = await t.hw(() => { window.__hw.ui.liveWallet(); return document.getElementById('pcb-live')?.textContent || ''; });
      await t.wait(400); await t.advance(8000);
      const b = await t.hw(() => { window.__hw.ui.liveWallet(); return document.getElementById('pcb-live')?.textContent || ''; });
      t.check(/^₿ /.test(a) && num3(a) > 0, `Nach dem Hochfahren steht eine Zahl („${a}“)`);
      t.check(a !== b && num3(b) > num3(a), `„Schon geschürft“ zählt hoch („${a}“ → „${b}“)`);
      t.check(!/startet/.test(b), `kein „Miner startet …“ mehr („${b}“)`);
      await t.shot('erstes-schuerfen');
    },
  },
  {
    name: 'gefuehl-ertrag-gleich', title: 'Ertrag/Tag: PC-Fenster (vorher und nachher) und Bitcoin-Bestand oben zeigen dieselbe Zahl',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: Start per window.__hw.');
      const uid = await start3(t, false);
      const pre = await t.hw((u) => { const { ui } = window.__hw; ui.inspect(u); return [...document.querySelectorAll('#inspector .pcb-sum .v')].map((e) => e.textContent).find((x) => /BTC/.test(x)) || ''; }, uid);
      await t.hw((u) => { const { game: g, ui } = window.__hw; g.startMining(u); ui.closeInspector(); }, uid);
      await t.advance(1500);
      const r = await t.hw((u) => { const { ui } = window.__hw; ui.inspect(u); ui.liveWallet(); const insp = [...document.querySelectorAll('#insp-stats .v')].map((e) => e.textContent).find((x) => /BTC/.test(x)) || ''; return { insp, hud: document.querySelector('#st-wallet .wrate')?.textContent || '' }; }, uid);
      const a = num3(r.insp), b = num3(r.hud), c = num3(pre);
      t.check(a > 0 && b > 0 && Math.abs(a - b) / b < 0.005, `PC-Fenster „${r.insp}“ und oben „${r.hud}“ gleich (±0,5 %)`);
      t.check(c > 0 && Math.abs(c - b) / b < 0.01, `Vorschau vor dem Einschalten „${pre}“ passt zu oben „${r.hud}“ (±1 %)`);
    },
  },
  {
    name: 'gefuehl-hud-aufleuchten', title: 'HUD: Geld leuchtet kurz auf und hört wieder auf, überdeckt nicht „Abrechnung in … Tagen“',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: Start per window.__hw, Datum auf den 28. gestellt (Abrechnungs-Hinweis), Kontostand 88 $.');
      await start3(t);
      await t.hw(() => { const { game: g } = window.__hw, s = g.s; s.day = Math.round(Date.UTC(2010, 9, 28) / 864e5); s.cash = 88; g.dayUpdate(true); });
      await t.advance(400);
      await t.hw(() => window.__hw.ui.flashCash(10)); await t.advance(60); await t.wait(200);
      const o = await t.hw(() => { const c = document.querySelector('#st-cash .cv'), b = document.querySelector('#st-cash .bill-due'); if (!c || !b || !b.textContent) return null; const a = c.getBoundingClientRect(), d = b.getBoundingClientRect(); return { overlap: a.right > d.left + 1 && a.left < d.right && a.bottom > d.top && a.top < d.bottom, a: [Math.round(a.left), Math.round(a.right)], d: [Math.round(d.left), Math.round(d.right)], bill: b.textContent }; });
      await t.shot('aufleuchten');
      if (!o) t.note('Kein Abrechnungs-Hinweis zu sehen – Überlappung nicht prüfbar');
      else t.check(!o.overlap, `Geld ${JSON.stringify(o.a)} und „${o.bill}“ ${JSON.stringify(o.d)} überlappen nicht`);
      await t.wait(1200); await t.advance(300);
      const done = await t.hw(() => { const c = document.querySelector('#st-cash .cv'); return { flash: document.getElementById('st-cash').classList.contains('flash'), tf: c ? getComputedStyle(c).transform : '' }; });
      t.check(!done.flash && (done.tf === 'none' || done.tf === 'matrix(1, 0, 0, 1, 0, 0)'), `Aufleuchten ist vorbei (flash ${done.flash}, transform ${done.tf})`);
    },
  },
  {
    name: 'gefuehl-erste-karte', title: 'Erste Grafikkarte: Sprung wird gefeiert (schwebende Zahl, Ertrag oben pulsiert, „×… so schnell!“)',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: Start und eine Karte im Lager per window.__hw; Einbau echt angeklickt.');
      const uid = await start3(t);
      await t.hw((u) => { const { game: g, ui } = window.__hw; const gpu = g.partList('gpu').filter((p) => g.available(p)).sort((a, b) => g.itemPrice(a) - g.itemPrice(b))[0]; g.buyPart(gpu.id, 1); ui.inspect(u); }, uid);
      await t.advance(300);
      await t.page.locator('#inspector .pcb-step.free button').first().click(); await t.advance(120);
      const r = await t.hw(() => ({ toasts: [...document.querySelectorAll('#toasts .toast')].map((e) => e.innerText.trim()), fly: document.querySelector('.jumpfly')?.textContent || '', rise: document.getElementById('st-wallet')?.classList.contains('rise') }));
      await t.shot('sprung');
      t.check(/^\+[\d.,]+ BTC\/Tag$/.test(r.fly), `Schwebende Zahl („${r.fly}“)`);
      t.check(r.rise, 'Ertrag oben pulsiert');
      t.check(r.toasts.some((x) => /× so schnell!/.test(x)), `Toast nennt den Sprung („${r.toasts.join(' | ')}“)`);
      t.check(!r.toasts.some((x) => /eingebaut/.test(x) && !/so schnell/.test(x)), 'Einbau-Meldung steckt im Sprung-Toast (keine zweite Meldung)');
      const r2 = await t.hw((u) => { const { game: g, ui } = window.__hw; const o = g.findObj(u); g.removePart(u, 'gpu', 0); ui.inspectStats(); ui.inputAt = performance.now(); const id = g.bagList('gpu')[0]?.id; g.installPart(u, id, null); return [...document.querySelectorAll('#toasts .toast')].filter((e) => /so schnell/.test(e.innerText)).length + ':' + o.parts.gpus.length; }, uid);
      t.check(r2.startsWith('1:'), `Aus- und wieder Einbauen derselben Karte feiert nicht noch mal (${r2})`);
    },
  },
  {
    name: 'gefuehl-neue-klasse', title: 'Erstes Gerät einer Klasse (ASIC): einmal eine kleine Karte „Neu: ASIC · … · so viel wie … Grafikkarten“',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: Start, Karte, Datum 2013 und ASICs per window.__hw aufgestellt; „gerade geklickt“ per ui.inputAt gesetzt.');
      const uid = await start3(t);
      let r = await t.hw((u) => {
        const { game: g, ui } = window.__hw, s = g.s; const gpu = g.partList('gpu').filter((p) => g.available(p)).sort((a, b) => g.itemPrice(a) - g.itemPrice(b))[0]; g.buyPart(gpu.id, 1); g.installPart(u, gpu.id, null);
        s.day = Math.round(Date.UTC(2013, 3, 1) / 864e5); g.dayUpdate(true); ui.jumpBase();
        const sp = g.freeSpot('kinder', { size: [0.5, 0.5] }); ui.inputAt = performance.now(); g.addObject('kinder', 'gla1', sp.x, sp.z, 0, null, true);
        return document.getElementById('jumpcard')?.innerText.replace(/\s+/g, ' ') || '';
      }, uid);
      await t.advance(60); await t.shot('neue-klasse');
      const c2 = await t.hw(() => { const { game: g, ui } = window.__hw; document.getElementById('jumpcard')?.remove(); const sp2 = g.freeSpot('kinder', { size: [0.5, 0.5] }); ui.inputAt = performance.now(); g.addObject('kinder', 'gla1', sp2.x, sp2.z, 0, null, true); return document.getElementById('jumpcard')?.innerText || ''; });
      r = { c1: r, c2 };
      t.check(/Neu/.test(r.c1) && /ASIC/.test(r.c1) && /Grafikkarten/.test(r.c1), `Karte zum ersten ASIC („${r.c1}“)`);
      t.check(!r.c2, `Zweiter ASIC: keine Karte mehr („${r.c2}“)`);
    },
  },
  {
    name: 'gefuehl-morgenkarte', title: 'Morgenkarte nach dem Schlafen: höchstens 3 Zeilen, Esc schließt nur die Karte, abschaltbar in der Pause',
    async run(t) {
      await t.newGame('normal'); await play3(t);
      t.note('Abkürzung: Start per window.__hw, Uhr auf 21 Uhr, Schlafen über ui.useProp(Bett).');
      await start3(t);
      await t.hw(() => { try { localStorage.removeItem('hashwerk_morning'); } catch (e) { /* egal */ } const { game: g, ui, world: w } = window.__hw; g.s.frac = 21 / 24; ui.useProp(w.room.props.find((p) => p.action === 'sleep')); });
      await t.wait(4200); await t.advance(200);
      const r = await t.hw(() => { const el = document.getElementById('morning'); return el ? { lines: el.querySelectorAll('.hc-l').length, txt: el.innerText.replace(/\s+/g, ' ') } : null; });
      await t.shot('morgenkarte');
      t.check(!!r, 'Morgenkarte ist da');
      if (r) { t.check(r.lines >= 1 && r.lines <= 3, `1–3 Zeilen (${r.lines}: „${r.txt}“)`); t.check(/Nachts geschürft/.test(r.txt), 'Zeile „Nachts geschürft“'); }
      await t.page.keyboard.press('Escape'); await t.advance(700);
      const st = await t.hw(() => ({ card: !!document.querySelector('#morning:not(.out)'), paused: !!window.__hw.ui.paused }));
      t.check(!st.card && !st.paused, `Esc schließt nur die Karte (Karte ${st.card}, Pause ${st.paused})`);
      await t.press('Escape'); await t.wait(400);
      const p = await t.hw(() => { const b = document.getElementById('ps-morning'); if (!b) return null; const before = b.textContent; b.click(); return { before, after: b.textContent, on: window.__hw.ui.morningOn() }; });
      t.check(p && /Tagesbilanz an/.test(p.before) && /Tagesbilanz aus/.test(p.after) && p.on === false, `Pause: Schalter „Tagesbilanz“ (${JSON.stringify(p)})`);
      await t.hw(() => { document.getElementById('ps-morning')?.click(); });
    },
  },
  {
    name: 'gefuehl-jahresrueckblick', title: 'Jahresrückblick: kein Prozent bei negativem Vermögen; wartet, solange die Börse offen ist und gerade getippt wurde',
    async run(t) {
      await t.newGame('normal'); await play3(t);
      t.note('Abkürzung: Jahreswerte 2010 per window.__hw gesetzt (98 $ → −644 $), Rückblick über die Warteschlange.');
      await start3(t);
      await t.hw(() => { const { game: g, ui } = window.__hw, s = g.s; s.stats.y ||= {}; s.stats.y[2010] = { nw0: 98, nw1: -644, rev: 12, elec: 0, fix: 30, h0: 5e6, a0: 'sha256', h1: 2e8, a1: 'sha256', d0: Math.round(Date.UTC(2010, 9, 20) / 864e5), p0: 0.06, p1: 0.3 }; s.feat && (s.feat.market ||= s.day); g.grant?.('market'); ui.market(); (ui.yearQ ||= []).push(2010); });
      await t.wait(1600); await t.advance(100);
      const a = await t.hw(() => ({ kind: window.__hw.ui.modalKind, mk: window.__hw.ui.mk?.where || null }));
      t.check(a.kind !== 'year' && a.mk === 'win', `Börse bleibt offen, Rückblick wartet (${JSON.stringify(a)})`);
      await t.press('Escape'); await t.wait(2600); await t.advance(100);
      const b = await t.hw(() => ({ kind: window.__hw.ui.modalKind, txt: document.getElementById('modal').innerText.replace(/\s+/g, ' ') }));
      await t.shot('rueckblick');
      t.check(b.kind === 'year', `Nach dem Schließen kommt der Rückblick (${b.kind})`);
      t.check(/−644/.test(b.txt) && !/−644[^%]{0,6}%/.test(b.txt), `Vermögen ohne Prozent („${(b.txt.match(/Vermögen[^A-Z]{0,40}/) || [''])[0]}“)`);
    },
  },
  {
    name: 'gefuehl-verlust-zeile', title: 'HUD: negativer Tagesgewinn steht auch ohne Auto-Verkauf als rote Zeile da',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: Start und Börse per window.__hw, Auto-Verkauf aus.');
      await start3(t);
      await t.advance(400);
      const r = await t.hw(() => { const { game: g, ui } = window.__hw, s = g.s; g.grant?.('market'); for (const k of Object.keys(s.autoSell || {})) s.autoSell[k] = 0; ui.top(); const p = g.dailyProfit(), el = document.getElementById('st-profit'); return { net: p.net, shown: el.style.display !== 'none', neg: !!el.querySelector('.v.neg'), txt: el.innerText.replace(/\s+/g, ' ') }; });
      if (r.net < 0) { t.check(r.shown && r.neg, `Netto ${r.net.toFixed(2)} $/Tag: rote Zeile oben („${r.txt}“)`); await t.shot('verlust'); }
      else t.note(`Kein Verlust am Anfang (netto ${r.net.toFixed(2)} $/Tag) – Zeile darf fehlen (${r.shown})`);
    },
  },
  {
    name: 'gefuehl-shop-kredit', title: 'Shop: bei „Dir fehlen …“ steht „Bankkredit bis …“, wenn der Kredit reicht',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: Werkstatt 2013 mit Kredit und Firma per window.__hw, Coins in der Cold-Wallet als Sicherheit.');
      await jump2(t, { ci: 2, sites: ['keller', 'werkstatt'], day: D2('2013-04-01'), cash: 300, cur: 'werkstatt' });
      const r = await t.hw(() => { const { game: g, ui } = window.__hw, s = g.s; for (const f of ['loan', 'company', 'build', 'market']) g.grant?.(f); s.wallet.BTC.cold = 2000; g.dayUpdate(true); ui.toggleBuild(); ui.buildAfford(); const m = [...document.querySelectorAll('#build .item .miss')].map((e) => e.textContent).filter(Boolean); return { lim: g.loanLimit(), m: m.slice(0, 4) }; });
      await t.advance(200); await t.shot('shop-kredit');
      t.check(r.m.some((x) => /Dir fehlen/.test(x) && /\nBankkredit bis [\d.]+ \$ \(/.test(x)), `Zweite Zeile mit dem Kredit (Rahmen ${r.lim}: ${JSON.stringify(r.m)})`);
    },
  },
  {
    name: 'rangliste-2013-voll', title: 'Logbuch-Rangliste: in jedem Jahr mindestens 4 andere Miner (2013 nicht „Platz 2 von 2“)',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: Datum per window.__hw, Rangliste über ui.rankEntries().');
      const r = await t.hw(() => { const { game: g } = window.__hw, s = g.s, d0 = s.day, out = {}; for (let y = 2011; y <= 2025; y++) { s.day = Math.round(Date.UTC(y, 4, 1) / 864e5); out[y] = window.__hw.ui.rankEntries().filter((e) => !e.me).length; } s.day = d0; return out; });
      const bad = Object.entries(r).filter(([, n]) => n < 4);
      t.check(!bad.length, `Mindestens 4 Konkurrenten je Jahr (${JSON.stringify(r)})`);
      await t.hw(() => { const { game: g, ui } = window.__hw; g.s.day = Math.round(Date.UTC(2013, 4, 1) / 864e5); g.grant?.('ranking'); ui.ranking('rank'); });
      await t.advance(300); await t.shot('rangliste-2013');
      const txt = await t.hw(() => document.getElementById('modal').innerText);
      const m = /Platz\s+(\d+)\s+von\s+(\d+)/.exec(txt); t.check(m && +m[2] >= 5, `Logbuch zeigt „Platz … von ≥ 5“ (${m ? m[0] : 'nichts'})`);
    },
  },
  {
    name: 'paket-pfeil-nah', title: 'Paket direkt neben der Tür: Randpfeil bleibt, wenn es nicht im Blick ist',
    async run(t) {
      await t.newGame('normal'); await play3(t);
      t.note('Abkürzung: Start per window.__hw, Paket angelegt, Spieler vor die Wohnungstür gesetzt (Blick weg vom Paket).');
      await start3(t);
      await t.hw(() => { const { game, world } = window.__hw; game.s.parcels = [{ id: 'pz1', label: 'Grafikkarte', items: [{ k: 'part', id: 'rhd5770', n: 1 }], day: 1 }]; world.parcelKey = null; world.syncParcels(); });
      await t.hw(() => { const w = window.__hw.world, P = w.player; P.setPose(4.55, 3.0, 0, 0); const dx = 4.52 - 4.55, dz = 4.1 - 3.0; P.yaw = Math.atan2(-dx, -dz) + Math.PI; P.pitch = -0.05; P.apply(); });
      await t.advance(300);
      const st = await t.hw(() => { const el = document.getElementById('objmark'); return { where: window.__hw.world.houseWhere?.(), mark: !el.classList.contains('hidden'), edge: el.classList.contains('edge'), txt: el.textContent.trim() }; });
      await t.shot('paket-nah');
      t.check(st.mark && st.edge && /Paket/.test(st.txt), `Paket hinter mir, 1 m weg: Randpfeil (${JSON.stringify(st)})`);
      await t.hw(() => { const w = window.__hw.world, P = w.player; const dx = 4.52 - 4.55, dz = 4.1 - 3.0, dy = 0.2 - (P.pos.y + P.eye); P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(dy, Math.hypot(dx, dz)); P.apply(); });
      await t.advance(300);
      const st2 = await t.hw(() => ({ mark: !document.getElementById('objmark').classList.contains('hidden') }));
      t.check(!st2.mark, 'Paket im Blick und nah: kein Marker darüber');
    },
  },
  {
    name: 'gefuehl-fenster-oben', title: 'Fensterleiste nicht nur „Menü“; Börse: feste Oberkante; Meldungen nicht über Verkaufen',
    async run(t) {
      await t.newGame('normal');
      await t.hw(() => window.__hw.world.room.props && window.__hw.ui.letterCard('deniz')); await t.advance(300);
      const d = await t.hw(() => { const el = document.getElementById('dock'); return { n: el.childElementCount, vis: getComputedStyle(el).display !== 'none' }; });
      t.check(!(d.n <= 1 && d.vis), `Am Anfang (Brief offen) keine Leiste mit nur „Menü“ (${JSON.stringify(d)})`);
      await t.hw(() => window.__hw.ui.closeModal());
      t.note('Abkürzung: Start, Börse und Tempo-Stufen per window.__hw.');
      await start3(t);
      const a = await t.hw(() => { const { game: g, ui } = window.__hw; g.grant?.('market'); g.grant?.('speed2'); ui.speedBar(); ui.market(); return Math.round(document.querySelector('#mkwin .mkw-card').getBoundingClientRect().top); });
      await t.advance(200);
      const b = await t.hw(() => { const bt = [...document.querySelectorAll('#mkwin button')].find((x) => x.textContent.trim() === 'Alles'); bt?.click(); window.__hw.ui.toast('Prüfmeldung für die Börse', 'good', 5000); return { top: Math.round(document.querySelector('#mkwin .mkw-card').getBoundingClientRect().top), speed: getComputedStyle(document.getElementById('speed')).display }; });
      await t.advance(200);
      const tr = await t.hw(() => { const r = document.querySelector('#toasts .toast:last-child')?.getBoundingClientRect(), bar = document.querySelector('#mkwin .mkb-bar')?.getBoundingClientRect(), tabs = [...document.querySelectorAll('#mkwin .mkb-tab')].map((e) => e.getBoundingClientRect()); if (!r || !bar) return null; return { inBar: r.top >= bar.top - 2 && r.bottom <= bar.bottom + 14, hitTab: tabs.some((q) => r.left < q.right && r.right > q.left && r.top < q.bottom && r.bottom > q.top), r: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], bar: [Math.round(bar.top), Math.round(bar.bottom)] }; });
      await t.shot('boerse-meldung');
      t.check(a === b.top, `Oberkante gleich nach „Alles“ (${a} → ${b.top}), Tempo-Knöpfe im Fenster weg (${b.speed})`);
      t.check(tr && tr.inBar && !tr.hitTab, `Meldung oben in der Reiterleiste, nicht über Reitern oder Verkaufen (${JSON.stringify(tr)})`);
    },
  },
  {
    name: 'ziel-fpga-schritte', title: 'Ziel-Zeile FPGA: „FPGAs gibt es ab …“, „FPGA-Fähigkeit lernen“, „Bitstream laden“; Firmware-Ziel ohne Fähigkeit',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: Kapitel, Datum, Fähigkeiten und FPGA-Board per window.__hw; Zeile über ui.goalStep().');
      const r = await t.hw(() => {
        const { game: g, ui } = window.__hw, s = g.s, D = (iso) => Math.round(Date.parse(iso + 'T00:00:00Z') / 864e5), out = {};
        s.flags.sk2 = true; s.sk ||= {}; s.sk.known ||= {}; if (!s.unlocked.includes('werkstatt')) s.unlocked.push('werkstatt');
        s.chapter = 2; const wf = g.chapter().goals.find((x) => x.id === 'wfpga'); if (!wf) return null;
        s.day = D('2011-03-01'); out.early = ui.goalStep(wf);
        s.day = D('2012-01-10'); delete s.sk.known.fpga; out.skill = ui.goalStep(wf);
        s.sk.known.fpga = true; const sp = g.freeSpot('werkstatt', { size: [0.5, 0.5] }); g.addObject('werkstatt', 'fpga1', sp.x, sp.z, 0, null, true); out.bit = ui.goalStep(wf);
        s.chapter = 4; const fw = g.chapter().goals.find((x) => x.id === 'rzfw'); delete s.sk.known.firmware; out.fw = fw ? ui.goalStep(fw) : '(kein rzfw)';
        return out;
      });
      t.check(!!r, 'Ziel wfpga gefunden');
      if (!r) return;
      t.check(/FPGAs gibt es ab Juli 2011/.test(r.early), `März 2011: Wartezeile („${r.early}“)`);
      t.check(r.skill === 'FPGA-Fähigkeit lernen', `Ohne Fähigkeit: „${r.skill}“`);
      t.check(r.bit === 'Bitstream laden', `Board ohne Bitstream: „${r.bit}“`);
      t.check(r.fw === 'Firmware-Fähigkeit lernen', `Firmware-Ziel ohne Fähigkeit: „${r.fw}“`);
    },
  },
  {
    name: 'ziel-kapitel-sperre', title: 'Ziel-Zeile und Umzugs-Hinweis: Wartedatum mit der Kapitel-Sperre (höchstens ein Wechsel pro 30 Tage)',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: Werkstatt-Kapitel, alle Ziele erledigt, Kapitelwechsel vor 5 Tagen – per window.__hw.');
      await jump2(t, { ci: 2, sites: ['keller', 'werkstatt'], day: D2('2016-03-10'), cur: 'werkstatt' });
      const r = await t.hw(() => { const { game: g, ui } = window.__hw, s = g.s; for (const go of g.chapter().goals) s.goals[go.id] = true; s.envelope = 0; s.chDay = s.day - 5; ui.goals(); return { line: document.getElementById('goals').textContent.replace(/\s+/g, ' ').trim(), step: ui.nextSiteStep('werkstatt').replace(/<[^>]+>/g, ''), ready: g.chReadyDay?.(g.chapter()) - s.day }; });
      t.check(r.ready === 25, `Bereit in 25 Tagen (${r.ready})`);
      t.check(/ab April 2016/.test(r.line), `Ziel-Zeile nennt April 2016 („${r.line}“)`);
      t.check(/ab April 2016/.test(r.step), `Umzugs-Hinweis nennt April 2016 („${r.step}“)`);
      t.check(!/Sommer 2015/.test(r.step), 'Kein alter Wartegrund („wird erst im Sommer 2015 frei“) neben dem späteren Datum');
    },
  },
  {
    name: 'rechnung-limit-orders', title: 'Rechnung: Knopf „Coins verkaufen und zahlen“ sagt, wenn er Limit-Orders auflöst oder an die Cold-Wallet geht',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: offene Rechnung, Kontostand, Coins und Limit-Order per window.__hw; Knopftext über ui.billMsg().');
      await start3(t);
      const r = await t.hw(() => {
        const { game: g, ui } = window.__hw, s = g.s, p = g.price('BTC'), w = s.wallet.BTC, btn = () => [...(ui.billMsg()?.querySelectorAll('button') || [])].map((b) => b.textContent).join(' | ');
        s.bills = { ...(s.bills || {}), open: { amt: 300, fee: 0, stage: 0, due: s.day + 5, who: ['Stadtwerke'], sites: ['kinder'] } }; s.cash = 0;
        w.ex = 0; w.cold = 0; s.limits = [{ id: 'tl1', coin: 'BTC', n: 400 / p, price: p * 3, day: s.day }]; const a = btn();
        s.limits = [{ id: 'tl1', coin: 'BTC', n: 100 / p, price: p * 3, day: s.day }]; w.cold = 400 / p; const b = btn();
        s.limits = []; const c = btn();
        s.bills.open = null; s.limits = []; return { a, b, c };
      });
      t.check(/löst Limit-Orders auf/.test(r.a), `Nur Limit-Order reicht: „${r.a}“`);
      t.check(/Limit-Orders und Cold-Wallet/.test(r.b), `Limit-Order und Cold-Wallet: „${r.b}“`);
      t.check(/auch aus der Cold-Wallet/.test(r.c), `Nur Cold-Wallet: „${r.c}“`);
    },
  },
  {
    name: 'gefuehl-vermoegen-achse', title: 'Vermögenskurve „Meine Bude“: Achse mit runden Zehnerpotenzen',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: Verlauf per window.__hw erzeugt, Beschriftung über ein Test-Canvas mitgelesen.');
      const r = await t.hw(() => { const { game: g, ui } = window.__hw, s = g.s, d0 = s.day; s.stats.history = Array.from({ length: 40 }, (_, i) => ({ d: d0 + i * 30, n: Math.round(1.3 * Math.pow(1.35, i)), h: 1e6 * Math.pow(1.4, i) })); const cv = document.createElement('canvas'); cv.width = 1100; cv.height = 260; const ctx = cv.getContext('2d'), L = [], f = ctx.fillText.bind(ctx); ctx.fillText = (txt, x, y) => { L.push(String(txt)); f(txt, x, y); }; ui.nwChart(cv); return L; });
      const axis = r.filter((x) => /\$$/.test(x));
      t.check(axis.length >= 2 && axis.every((x) => /^(1|10|100|1\.000|10\.000|100\.000|1 Mio\.|10 Mio\.|100 Mio\.|1 Mrd\.)( \$|\s\$)$/.test(x) || /^[125](0*|\.000)* \$$/.test(x) || /^\d+ (Mio|Mrd)\. \$$/.test(x)), `Runde Achsenwerte (${axis.join(' · ')})`);
    },
  },
);

// Runde 4 (ui): aufgeschobene Entscheidung im HUD, leere Tagesbilanz, Abrechnungs-Zeile, Geräteklassen-Karte, Rangliste, Einstellungen → Spiel
UI_SCENARIOS.push(
  {
    name: 'esc-ereignis-morgen', title: 'Esc schiebt Ereignis auf → Pille „… wartet auf Antwort“ (Klick/G öffnet, verschwindet nach Antwort); leere Tagesbilanz wird Toast; Abrechnungs-Zeile wie im HUD',
    async run(t) {
      await t.newGame('normal'); await play3(t);
      t.note('Abkürzung: Ereignis „kemal“ per window.__hw geöffnet (Kapitel 1, ohne Handy); Schlafen über ui.sleepScene(true).');
      await t.hw(() => { const { game: g, ui } = window.__hw; g.s.ev.open = { id: 'kemal', key: 'kemal', day: g.s.day, until: g.s.day + 14 }; ui.eventCard(); });
      await t.wait(300); await t.press('Escape'); await t.wait(200);
      const r1 = await t.hw(() => { const { ui, game: g } = window.__hw; const p = document.getElementById('evwait'), r = p?.getBoundingClientRect(); return { m: ui.modalKind, p: !!ui.paused, snooze: ui.evSnooze, phone: g.has('phone'), pill: p?.innerText.replace(/\s+/g, ' ').trim() || '', vis: !!r && r.width > 0 && r.height > 0 && getComputedStyle(p).visibility !== 'hidden' }; });
      t.check(!r1.m && !r1.p && r1.snooze === 'kemal', `Esc schließt nur das Ereignis (${JSON.stringify({ m: r1.m, p: r1.p, s: r1.snooze })})`);
      t.check(r1.vis && /Deniz wartet auf Antwort/.test(r1.pill) && /noch 14 Tage/.test(r1.pill), `HUD-Pille sichtbar, auch ohne Handy (${r1.phone ? 'mit' : 'ohne'} Handy): „${r1.pill}“`);
      await t.shot('pille');
      const r1b = await t.hw(() => { window.__hw.ui.goals(); return document.getElementById('evwait')?.innerText.replace(/\s+/g, ' ').trim() || ''; });
      t.check(/wartet auf Antwort/.test(r1b), `Pille bleibt nach dem Neuzeichnen der Ziele („${r1b}“)`);
      await clickHud(t, '#evwait'); await t.wait(200); // die Taste G wird unten echt gedrückt
      const r2 = await t.hw(() => ({ m: window.__hw.ui.modalKind, pill: !!document.getElementById('evwait') }));
      t.check(r2.m === 'event' && !r2.pill, `Klick auf die Pille öffnet das Ereignis wieder, Pille weg (${JSON.stringify(r2)})`);
      await t.press('Escape'); await t.wait(200);
      const kG = await t.hw(() => document.querySelector('#evwait kbd')?.textContent || '');
      await t.press('KeyG'); await t.wait(200);
      const r3 = await t.hw(() => window.__hw.ui.modalKind);
      t.check(kG === 'G' && r3 === 'event', `Ziel-Taste (${kG || '–'}) öffnet das Ereignis wieder (${r3})`);
      await t.hw(() => document.querySelector('#modal .ev-c:not([disabled])')?.click()); await t.wait(300);
      const r4 = await t.hw(() => ({ open: !!window.__hw.game.s.ev?.open, pill: !!document.getElementById('evwait') }));
      t.check(!r4.open && !r4.pill, `Nach der Antwort keine Pille mehr (${JSON.stringify(r4)})`);
      await t.hw(() => { const { game: g, ui } = window.__hw; g.s.ev.open = { id: 'kemal', key: 'kemal2', day: g.s.day, until: g.s.day + 14 }; ui.eventCard(); });
      await t.wait(300); await t.press('Escape'); await t.wait(200);
      await t.hw(() => { window.__hw.game.s.ev.open = null; }); await t.wait(1300); await t.advance(300); // echtes Fenster ohne Grafikkarte: wenige Bilder pro Sekunde
      t.check(!(await t.hw(() => !!document.getElementById('evwait'))), 'Abgelaufenes Ereignis: Pille verschwindet');
      // Tagesbilanz ohne Inhalt (nichts geschürft, keine Börse, keine Rechnung) → nur der Toast
      await t.hw(() => window.__hw.ui.sleepScene(true)); await t.wait(3900);
      const r5 = await t.hw(() => ({ card: !!document.querySelector('#morning:not(.out)'), toast: [...document.querySelectorAll('#toasts .toast')].map((e) => e.innerText.trim()).join(' | ') }));
      t.check(!r5.card && /Guten Morgen/.test(r5.toast), `Leere Tagesbilanz: keine Karte, nur Toast („${r5.toast}“)`);
      // Abrechnungs-Zeile: gleiches Format wie im HUD
      await start3(t);
      const r6 = await t.hw(() => { const { game: g, ui } = window.__hw, s = g.s; let n = 0; while ((g.nextBillDay() - s.day) > 1 && n++ < 60) g.advanceDay(); s.bills && (s.bills.open = null); s.parcels = []; ui.morningCard('Mo., 31. Jan.', 0); const el = document.getElementById('morning'); const txt = el?.innerText.replace(/\s+/g, ' ') || ''; ui.morningOff?.(); return { txt, dl: g.nextBillDay() - s.day, est: g.billEstimate?.() || 0 }; });
      t.check(!/Heute: Abrechnung/.test(r6.txt), `Keine „Heute: Abrechnung …“ (${r6.txt})`);
      t.warn(r6.est < 1 || /Abrechnung (heute|morgen|in \d+ Tagen): ~/.test(r6.txt), `„Abrechnung morgen: ~… $“ wie im HUD („${r6.txt}“, Schätzung ${r6.est})`);
    },
  },
  {
    name: 'klassenkarte-pause', title: 'Geräteklassen-Karte: verständlicher Name („ASIC-Miner“), wartet unsichtbar, solange die Pause offen ist',
    async run(t) {
      await t.newGame('normal'); await play3(t);
      t.note('Abkürzung: Start, Karte, Datum 2013 und ASIC per window.__hw; „gerade geklickt“ per ui.inputAt; Pause per ui.pause(true).');
      const uid = await start3(t);
      const c1 = await t.hw((u) => {
        const { game: g, ui } = window.__hw, s = g.s; const gpu = g.partList('gpu').filter((p) => g.available(p)).sort((a, b) => g.itemPrice(a) - g.itemPrice(b))[0]; g.buyPart(gpu.id, 1); g.installPart(u, gpu.id, null);
        s.day = Math.round(Date.UTC(2013, 3, 1) / 864e5); g.dayUpdate(true); ui.jumpBase();
        const sp = g.freeSpot('kinder', { size: [0.5, 0.5] }); ui.inputAt = performance.now(); g.addObject('kinder', 'gla1', sp.x, sp.z, 0, null, true); ui.pause(true);
        return document.getElementById('jumpcard')?.querySelector('.hc-t')?.textContent || '';
      }, uid);
      t.check(c1 === 'ASIC-Miner', `Titel „ASIC-Miner“ („${c1}“)`);
      await t.wait(6200);
      const r1 = await t.hw(() => { const el = document.getElementById('jumpcard'); return { there: !!el && !el.classList.contains('out'), hidden: !!el && getComputedStyle(el).visibility === 'hidden' }; });
      t.check(r1.there && r1.hidden, `Nach 6 s Pause noch da und unsichtbar (${JSON.stringify(r1)})`);
      await t.hw(() => window.__hw.ui.resume()); await t.wait(600);
      const r2 = await t.hw(() => { const el = document.getElementById('jumpcard'); return { there: !!el && !el.classList.contains('out'), vis: !!el && getComputedStyle(el).visibility !== 'hidden' }; });
      t.check(r2.there && r2.vis, `Nach der Pause sichtbar (${JSON.stringify(r2)})`);
      await t.shot('klassenkarte');
      await t.wait(5600);
      t.check(!(await t.hw(() => !!document.querySelector('#jumpcard:not(.out)'))), 'Danach nach gut 5 s weg');
    },
  },
  {
    name: 'rangliste-namen', title: 'Rangliste: erfundene Namen, Länder einheitlich als ISO-Kürzel (US statt USA), keine Anden in Paraguay',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: Spieltag per window.__hw durch 2010–2024 geschoben, Namen aus ui.rankEntries().');
      const names = await t.hw(() => { const { game: g, ui } = window.__hw, s = g.s, d0 = s.day, all = new Set(); for (let d = d0; d < Math.round(Date.UTC(2024, 0, 1) / 864e5); d += 60) { s.day = d; try { for (const e of ui.rankEntries()) all.add(e.name); } catch (e) { /* Tage ohne Netzdaten */ } } s.day = d0; return [...all]; });
      const bad = names.filter((n) => /Giga ?Watt|\(USA\)|Andes|Pjotr|Sibir Energo/i.test(n));
      const codes = names.map((n) => (n.match(/\(([^)]+)\)$/) || [])[1]).filter((c) => c && c !== 'Du');
      t.check(names.length >= 15, `Genug Namen gesehen (${names.length})`);
      t.check(!bad.length, `Keine Namen mit echtem Vorbild oder falschem Land (${bad.join(', ') || '–'})`);
      t.check(codes.every((c) => /^[A-Z]{2}$/.test(c)), `Länder als zwei Buchstaben (${[...new Set(codes)].join(' ')})`);
    },
  },
  {
    name: 'einstellungen-spiel', title: 'Einstellungen → Spiel: „Tagesbilanz nach dem Schlafen“ und Jahresrückblick; Pause-Kurzschalter zieht nach; alter Browser-Wert wird einmal übernommen',
    async run(t) {
      await t.newGame('normal'); await play3(t);
      await t.press('Escape'); await t.wait(400);
      await t.page.click('#pause-settings'); await t.wait(300);
      const h0 = await t.hw(() => Math.round(document.querySelector('#settings .set-card').getBoundingClientRect().height));
      await t.page.click('.set-tab[data-t="game"]'); await t.wait(200);
      const r1 = await t.hw(() => ({ txt: document.querySelector('#settings .set-body').innerText.replace(/\s+/g, ' '), h: Math.round(document.querySelector('#settings .set-card').getBoundingClientRect().height), tab: document.querySelector('.set-tab[data-t="game"]')?.textContent }));
      t.check(r1.tab === 'Spiel' && /Tagesbilanz nach dem Schlafen/.test(r1.txt) && /Jahresrückblick/.test(r1.txt), `Reiter „Spiel“ mit beiden Schaltern („${r1.txt.slice(0, 120)}“)`);
      t.check(r1.h === h0, `Karte gleich hoch wie bei Grafik (${h0} / ${r1.h} px)`);
      await t.shot('einstellungen-spiel');
      await t.hw(() => document.querySelector('#settings .set-body .set-row .set-tg')?.click()); await t.wait(150);
      const r2 = await t.hw(() => ({ on: window.__hw.ui.morningOn() }));
      t.check(r2.on === false, 'Schalter aus → keine Tagesbilanz');
      await t.press('Escape'); await t.wait(250);
      const r3 = await t.hw(() => ({ paused: !!window.__hw.ui.paused, btn: document.getElementById('ps-morning')?.textContent || '' }));
      t.check(r3.paused && /Tagesbilanz aus/.test(r3.btn), `Esc zurück in die Pause, Kurzschalter zeigt „aus“ (${JSON.stringify(r3)})`);
      await t.shot('pause');
      await t.hw(() => document.getElementById('ps-morning')?.click());
      t.check(await t.hw(() => window.__hw.ui.morningOn() === true), 'Kurzschalter schaltet wieder an');
      // alter Wert aus dem Browser-Speicher: beim nächsten Start einmal übernehmen, dann gelöscht
      await t.hw(() => localStorage.setItem('hashwerk_morning', '0'));
      await t.reload();
      const r4 = await t.hw(() => ({ on: window.__hw.ui.morningOn(), ls: localStorage.getItem('hashwerk_morning') }));
      t.check(r4.on === false && r4.ls === null, `Alter Wert übernommen und gelöscht (${JSON.stringify(r4)})`);
      await t.hw(() => window.__hw.ui.setMorning(true));
    },
  },
);

// Runde 4 (ui), Funde aus „Erste Stunde“: Jubel vor Nachrichten-Toast, Minus mit Grund, Marker = Ziel-Zeile, Teilenamen, Hochfahren, Tagesbilanz-Tempo
UI_SCENARIOS.push(
  {
    name: 'erste-stunde-ui', title: 'Erste Stunde: Jubel bleibt sichtbar (Nachricht wartet), „· Miete“ am Minus, Marker folgt der Ziel-Zeile, „Mainboard/Prozessor“, „Gleich geht’s los“, Tagesbilanz bremst die Zeit',
    async run(t) {
      await t.newGame('normal'); await play3(t);
      t.note('Abkürzungen: Brief/Teile/Einbau, Kartenkauf, Börse und Standort per window.__hw; Einbau der Grafikkarte echt im PC-Fenster.');
      // E: Ziel-Chips im Keller-Ziel
      await t.hw(() => { const { game: g, ui } = window.__hw; g.readLetter('deniz'); g.readLetter('papa'); ui.goals(); });
      const chips = await t.hw(() => [...document.querySelectorAll('#goals .bag em')].map((e) => e.textContent));
      t.check(chips.includes('Mainboard') && chips.includes('Prozessor') && !chips.includes('Board') && !chips.includes('CPU'), `Ziel-Chips mit ganzen Namen (${chips.join(' · ')})`);
      const fit = await t.hw(() => { const b = document.querySelector('#goals .bag')?.getBoundingClientRect(); return b ? Math.round(b.right) : 0; });
      t.check(fit > 0 && fit < 460, `Chips passen in die Zeile (rechter Rand ${fit} px)`);
      await t.shot('chips');
      // F: Hochfahren
      const uid = await start3(t, false);
      await t.hw((u) => window.__hw.ui.inspect(u), uid); await t.advance(300);
      await t.page.click('#inspector button:has-text("PC einschalten")'); await t.advance(200);
      const lab = await t.hw(() => { window.__hw.ui.liveWallet(); return document.querySelector('.pcb-live .lab')?.textContent || ''; });
      t.check(!/Schon geschürft/.test(lab) && /los/.test(lab), `Beim Hochfahren oben „Gleich geht’s los“ („${lab}“)`);
      await t.wait(2900); await t.advance(300);
      const lab2 = await t.hw(() => { window.__hw.ui.liveWallet(); return document.querySelector('.pcb-live .lab')?.textContent || ''; });
      t.check(/Schon geschürft/.test(lab2), `Danach „Schon geschürft“ („${lab2}“)`);
      // A: Jubel bei offenem PC-Fenster, Nachricht kommt gleichzeitig
      await t.hw((u) => { const { game: g, ui } = window.__hw; const gpu = g.partList('gpu').filter((p) => g.available(p)).sort((a, b) => g.itemPrice(a) - g.itemPrice(b))[0]; g.buyPart(gpu.id, 1); ui.resume(); ui.inspect(u); }, uid);
      await t.advance(300);
      await t.page.locator('#inspector .pcb-step.free button').first().click({ force: true, timeout: 8000 }); const tIns = Date.now(); await t.advance(60);
      await t.hw(() => { const { ui } = window.__hw; ui.pcMsgAt = 0; ui.pcMsg(); });
      await t.wait(800); await t.advance(30);
      const vis = await t.hw(() => ({ t: [...document.querySelectorAll('#toasts .toast')].filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.innerText.replace(/\s+/g, ' ').trim()), fly: !!document.querySelector('.jumpfly'), mode: document.body.dataset.mode }));
      await t.shot('jubel');
      t.check(vis.t.some((x) => /so schnell/.test(x)) && !vis.t.some((x) => /Neue Nachricht am PC/.test(x)), `Jubel sichtbar, Nachricht wartet (${vis.mode}: „${vis.t.join(' | ')}“)`);
      t.warn(vis.fly, 'Schwebende Zahl bei offenem PC-Fenster da');
      let later = '', at = 0; for (let i = 0; i < 30 && !/Neue Nachricht am PC/.test(later); i++) { await t.wait(400); at = Date.now() - tIns; later = await t.hw(() => [...document.querySelectorAll('#toasts .toast')].map((e) => e.innerText.trim()).join(' | ')); }
      t.check(/Neue Nachricht am PC/.test(later) && at > 4500, `Nachrichten-Toast kommt erst nach dem Jubel (${at} ms nach dem Einbau: „${later}“)`);
      await t.hw(() => window.__hw.ui.resume()); await t.advance(100);
      // B: Minus mit Grund (nur CPU-Ertrag gegen Miete; Börse frei, damit die Zeile erscheint)
      const why = await t.hw((u) => { const { game: g, ui } = window.__hw, s = g.s; const o = g.findObj(u); g.removePart(u, 'gpu', 0); s.feat && (s.feat.market ||= s.day); g.grant?.('market'); g.dayUpdate(true); ui.top(); const v = document.querySelector('#st-profit .v'); const r = { net: g.dailyProfit().net, why: v?.dataset.why || '', after: v ? getComputedStyle(v, '::after').content : '', shown: getComputedStyle(document.getElementById('st-profit')).display !== 'none' }; return r; }, uid);
      t.check(why.net >= 0 || (/Miete/.test(why.why) && /Miete/.test(why.after)), `Minus mit Grund: ${JSON.stringify(why)}`);
      await t.shot('minus-miete');
      // D/C: Marker folgt der Ziel-Zeile
      const d = await t.hw(() => { const { game: g, ui } = window.__hw; ui.goals(); ui.objMarker(); return { line: ui.goalLine, les: ui.goalLesson, prompt: document.querySelector('#objmark:not(.hidden) .om-t')?.textContent || '' }; });
      t.check(!(d.les && d.prompt === 'Nachricht'), `Ziel „${d.line}“ (Lektion ${d.les || '–'}) – Marker nicht „Nachricht“ („${d.prompt}“)`);
      await t.hw(() => { const { ui, world: w } = window.__hw; ui.resume(); w.focusObject?.(null); }); await t.advance(800); // Kamerafahrt vom PC-Fenster zurück abwarten
      const c = await t.hw(async (u) => {
        const { game: g, ui, world: w } = window.__hw; const gpu = g.partList('gpu').filter((p) => g.available(p)).sort((a, b) => g.itemPrice(a) - g.itemPrice(b))[0]; if (!g.bagList('gpu').length) g.buyPart(gpu.id, 1); g.s.flags.boughtGpu = 0; delete g.s.goals.gpu; ui.goals();
        const out = { line: ui.goalLine };
        const P = w.house?.points, o = w.hoff; if (P?.parcels && o) { w.player.setPose(P.parcels[0] - o[0], P.parcels[2] - o[2] - 0.3, w.player.yaw, w.player.pitch, w.player.pos.y); w.player.apply?.(); }
        out.where = w.houseWhere?.(); out.mode = w.mode; const pc = g.findObj(u); w.player.lookAtPoint(pc.x, pc.z); w.player.apply?.(); w.aim = null; ui.objMarker(); out.prompt = document.querySelector('#objmark:not(.hidden) .om-t')?.textContent || ''; out.label = ui.objTarget?.label || '';
        return out;
      }, uid);
      await t.advance(60); const c2 = await t.hw(() => document.querySelector('#objmark:not(.hidden) .om-t')?.textContent || '');
      if (c.where === 'up' && c.line === 'Grafikkarte einbauen') t.check(/Dein PC/.test(c2 || c.prompt), `Im Flur: Marker „Dein PC“ bei „Grafikkarte einbauen“ („${c2 || c.prompt}“)`);
      else t.warn(false, `Flur nicht erreicht (${JSON.stringify(c)}) – Marker im Flur nicht geprüft`);
      await t.shot('marker-flur');
      // G: Tagesbilanz bremst die Zeit und nimmt die Prozente wie das HUD
      const g0 = await t.hw(() => { const { game: g, ui } = window.__hw, s = g.s; ui.speedMax = () => 4; ui.setSpeed(3); s.frac = 21 / 24; ui.sleepScene(true); return s.speed; });
      await t.wait(3900);
      const g1 = await t.hw(() => { const { game: g } = window.__hw; const el = document.getElementById('morning'); const pc = (el?.innerText.match(/([\d,]+) %/) || [])[1] || ''; const hud = (document.querySelector('#st-btc small')?.textContent.match(/([\d,]+) %/) || [])[1] || ''; return { card: !!el, speed: g.s.speed, pc, hud }; });
      t.check(g1.card && g0 === 3 && g1.speed === 1, `Karte da, Tempo beim Lesen 1× (vorher ${g0}, jetzt ${g1.speed})`);
      t.check(!g1.pc || !g1.hud || g1.pc === g1.hud, `Prozent wie im HUD (Karte ${g1.pc || '–'}, HUD ${g1.hud || '–'})`);
      await t.shot('tagesbilanz');
      await t.wait(450); await t.press('Escape'); await t.wait(300);
      t.check(await t.hw(() => window.__hw.game.s.speed === 3), 'Nach der Karte wieder das alte Tempo');
    },
  },
);

UI_SCENARIOS.push(
  {
    name: 'speicherplatz-live', title: 'Laden-Liste: Der laufende Platz zeigt die Werte von jetzt und „zuletzt gespeichert …“',
    async run(t) {
      await t.newGame('normal'); await play3(t);
      t.note('Abkürzung: Speichern per game.save(), danach 12.345 $ per window.__hw aufs Konto.');
      await t.hw(() => { const { game: g } = window.__hw; g.save('test'); g.s.cash = 12345; });
      await t.press('Escape'); await t.wait(400);
      await t.page.click('#pause-load'); await t.wait(300);
      const r = await t.hw(() => { const row = document.querySelector('.sv-row.cur'); return row ? { i: row.querySelector('.sv-i')?.textContent || '', d: row.querySelector('.sv-d')?.textContent || '' } : null; });
      await t.shot('laden');
      t.check(!!r && /12\.345/.test(r.i) && /zuletzt gespeichert/.test(r.d), `Laufender Platz live (${JSON.stringify(r)})`);
      await t.press('Escape'); await t.wait(300);
    },
  },
);

// ---------- Runde 4, Fixer „monitor“: der Monitor aus dem Zimmer zeigt denselben Bildschirm wie beim Hinsetzen ----------
UI_SCENARIOS.push(
  {
    name: 'monitor-echter-bildschirm', title: 'PC-Monitor aus dem Zimmer = Bildschirm beim Hinsetzen (Reiterleiste, Seite, Zahlen), keine Konsole',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: Brief, Teile, Einbau und Einschalten per window.__hw; Kamera per player-Pose 1,5 m vor den Monitor; Hinsetzen per ui.useProp (wie E).');
      await start3(t, true); await play3(t); await t.advance(6000);
      const tex = async () => t.hw(() => {
        const { world: w, game: g } = window.__hw; w.drawScreens(); const sc = w.room.screens.find((x) => x.kind === 'pc' && x.mesh), cv = sc.canvas, c = cv.getContext('2d');
        const px = (x, y) => [...c.getImageData(Math.round(x * cv.width), Math.round(y * cv.height), 1, 1).data].slice(0, 3);
        return { drawn: sc.drawn || {}, bar: px(0.6, 0.01), body: px(0.5, 0.6), day: g.s.day };
      });
      // im Sitzen, im selben Frame: Textur neu zeichnen (sonst ruht sie, solange die echte Seite darüber liegt) und mit der echten Reiterleiste vergleichen
      const same = async () => t.hw(() => {
        const { world: w } = window.__hw, sc = w.room.screens.find((x) => x.kind === 'pc' && x.mesh); sc.sig = ''; w.drawScreens();
        const tabs = [...document.querySelectorAll('#mon3d .mkb-tab')].map((b) => b.querySelector('span').textContent + (b.querySelector('.mkb-n') ? ` (${b.querySelector('.mkb-n').textContent})` : '')).join(' | ');
        const badges = [...document.querySelectorAll('#mon3d .mkb-tab .mkb-n')].map((e) => e.textContent), texts = sc.drawn?.texts || [];
        return { tex: sc.drawn?.tabs || '', dom: tabs, badgesDrawn: badges.every((x) => texts.includes(x)), tab: sc.drawn?.tab, domTab: document.querySelector('#mon3d .mkb-tab.on span')?.textContent || '' };
      });
      const d = await t.hw(() => {
        const { world: w } = window.__hw, P = w.player, m = w.room.screens.find((x) => x.kind === 'pc' && x.mesh).mesh, V = m.position.constructor; m.updateWorldMatrix(true, false);
        const c = new V().setFromMatrixPosition(m.matrixWorld), n = new V(0, 0, 1).transformDirection(m.matrixWorld); n.y = 0; n.normalize();
        P.pos.x = c.x + n.x * 1.5; P.pos.z = c.z + n.z * 1.5; const dx = c.x - P.pos.x, dz = c.z - P.pos.z; P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(c.y - (P.pos.y + P.eye), Math.hypot(dx, dz)); P.apply(); w.screensDirty = true;
        return +Math.hypot(dx, dz).toFixed(2);
      });
      await t.advance(1200);
      const a = await tex();
      await t.shot('zimmer');
      const txt = (a.drawn.texts || []).join(' | ');
      t.check(a.bar.every((v) => v < 24) && Math.abs(a.bar[0] - a.bar[2]) < 6, `Monitor-Textur oben: dunkle Reiterleiste wie am PC (Pixel ${a.bar}, Abstand ${d} m)`);
      t.check(!!a.drawn.tab && txt.includes(a.drawn.tab), `Reiter „${a.drawn.tab}“ ist auf der Textur gezeichnet`);
      t.check(!/miner v0|Starte Miner|neue Nachricht/.test(txt), 'Keine alte Konsole, kein grüner Nachrichten-Balken');
      if (a.drawn.tab === 'Börse') t.check(!!a.drawn.px && txt.includes(a.drawn.px) && txt.includes(a.drawn.have) && txt.includes(a.drawn.rate), `Kurs „${a.drawn.px}“, Bestand „${a.drawn.have}“, Ertrag „${a.drawn.rate}“ gezeichnet`);
      await t.hw(() => { const { ui, world: w } = window.__hw; ui.useProp(w.room.props.find((p) => p.label === 'PC-Monitor')); });
      await t.advance(1800);
      const b = await t.hw(() => { const q = (s, i = 0) => document.querySelectorAll(s)[i]?.textContent || ''; return { at: document.body.classList.contains('at-monitor'), tab: q('#mon3d .mkb-tab.on span'), tabs: [...document.querySelectorAll('#mon3d .mkb-tab span')].map((e) => e.textContent).join(' | '), px: q('#mon3d .mkb-mk .mkp-px'), have: q('#mon3d .mkp-fact b'), rate: q('#mon3d .mkp-fact b', 1), chats: document.querySelectorAll('#mon3d .ch-row').length, day: window.__hw.game.s.day }; });
      await t.shot('sitzend');
      if (!b.at) { t.note('Kein Monitor-Zoom (kleines Fenster?) – Vergleich übersprungen'); return; }
      const s1 = await same();
      t.check(s1.tex === s1.dom && s1.badgesDrawn, `Reiterleiste mit Zählern im selben Frame gleich (Textur „${s1.tex}“, sitzend „${s1.dom}“)`);
      if (a.drawn.tabs !== s1.dom) t.note(`Vor dem Hinsetzen stand „${a.drawn.tabs}“ auf dem Monitor – das Hinsetzen selbst ändert die Reiter (Anlernen, neue Nachricht)`);
      if (b.tab === 'Shop' && a.drawn.tab !== 'Shop') t.warn(`Sitzend Shop, aus dem Zimmer „${a.drawn.tab}“ (Shop-Seite fehlt auf der Textur)`);
      else t.check(a.drawn.tab === b.tab, `Gleiche Seite (Zimmer „${a.drawn.tab}“, sitzend „${b.tab}“)`);
      if (b.tab === 'Börse' && a.day === b.day) t.check(a.drawn.px === b.px && a.drawn.have === b.have && a.drawn.rate === b.rate, `Gleiche Zahlen (Kurs ${a.drawn.px} / ${b.px}, Bestand ${a.drawn.have} / ${b.have}, Ertrag ${a.drawn.rate} / ${b.rate})`);
      else if (b.tab === 'Nachrichten') t.check(a.drawn.chats === b.chats, `Gleich viele Chats (${a.drawn.chats} / ${b.chats})`);
      else t.note(`Zahlen nicht verglichen (Tag ${a.day} → ${b.day}, Reiter ${b.tab})`);
      // Teil 2: Nachrichten gelesen → beim Hinsetzen käme die Börse (Anlernen „Börse ansehen“); auch die muss gleich aussehen
      t.note('Abkürzung: alle Nachrichten per window.__hw als gelesen markiert.');
      await t.hw(() => { for (const m of window.__hw.game.s.messages || []) m.read = true; });
      await t.press('Escape'); await t.advance(1600);
      await t.hw(() => { const w = window.__hw.world, P = w.player, m = w.room.screens.find((x) => x.kind === 'pc' && x.mesh).mesh, V = m.position.constructor, c = new V().setFromMatrixPosition(m.matrixWorld), n = new V(0, 0, 1).transformDirection(m.matrixWorld); n.y = 0; n.normalize(); P.pos.x = c.x + n.x * 1.5; P.pos.z = c.z + n.z * 1.5; const dx = c.x - P.pos.x, dz = c.z - P.pos.z; P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(c.y - (P.pos.y + P.eye), Math.hypot(dx, dz)); P.apply(); w.screensDirty = true; });
      await t.advance(800);
      const c = await tex(), ctxt = (c.drawn.texts || []).join(' | ');
      t.check(c.bar.every((v) => v < 24) && !!c.drawn.tab, `Nach dem Aufstehen wieder die Seite auf dem Monitor („${c.drawn.tab}“)`);
      await t.shot('zimmer-boerse');
      await t.hw(() => { const sc = window.__hw.world.room.screens.find((x) => x.kind === 'pc' && x.mesh), im = document.createElement('img'); im.id = 'pt-tex'; im.src = sc.canvas.toDataURL(); im.style.cssText = 'position:fixed;inset:0;margin:auto;width:96vw;z-index:99999;background:#000'; document.body.append(im); });
      await t.advance(100); await t.shot('textur-boerse'); await t.hw(() => document.getElementById('pt-tex')?.remove());
      await t.hw(() => { const { ui, world: w } = window.__hw; ui.useProp(w.room.props.find((p) => p.label === 'PC-Monitor')); });
      await t.advance(1800);
      const e = await t.hw(() => { const q = (s, i = 0) => document.querySelectorAll(s)[i]?.textContent || ''; return { tab: q('#mon3d .mkb-tab.on span'), px: q('#mon3d .mkb-mk .mkp-px'), have: q('#mon3d .mkp-fact b'), rate: q('#mon3d .mkp-fact b', 1), day: window.__hw.game.s.day }; });
      await t.shot('sitzend-boerse');
      const s2 = await same();
      t.check(s2.tex === s2.dom && s2.badgesDrawn && s2.tab === s2.domTab, `Börse: Reiterleiste mit Zählern im selben Frame gleich (Textur „${s2.tex}“, sitzend „${s2.dom}“)`);
      if (c.drawn.tabs !== s2.dom) t.note(`Vor dem Hinsetzen stand „${c.drawn.tabs}“ auf dem Monitor – das Hinsetzen selbst ändert die Reiter (Anlernen, neue Nachricht)`);
      t.check(c.drawn.tab === e.tab, `Gleiche Seite nach dem Lesen (Zimmer „${c.drawn.tab}“, sitzend „${e.tab}“)`);
      const near = (x, y) => Math.abs(num3(x) - num3(y)) <= Math.max(num3(x), num3(y)) * 0.05; // Bestand tickt beim Schürfen weiter (zwischen den Bildern vergehen ein paar Sekunden)
      if (e.tab === 'Börse' && c.day === e.day) t.check(c.drawn.px === e.px && near(c.drawn.have, e.have) && c.drawn.rate === e.rate && ctxt.includes(c.drawn.px) && ctxt.includes(c.drawn.have) && ctxt.includes(c.drawn.rate), `Börse: gleiche Zahlen auf der Textur (Kurs ${c.drawn.px} / ${e.px}, Bestand ${c.drawn.have} / ${e.have}, Ertrag ${c.drawn.rate} / ${e.rate})`);
      else t.note(`Börse nicht verglichen (Tag ${c.day} → ${e.day}, Reiter ${e.tab})`);
      await t.press('Escape'); await t.advance(1600);
      const f = await t.hw(() => { const { world: w, ui } = window.__hw, sc = w.room.screens.find((x) => x.kind === 'pc' && x.mesh); w.drawScreens(); const mk = ui.mk, tabs = mk.tabs('pc', w.room.props.find((p) => p.label === 'PC-Monitor')), bar = document.createElement('div'); bar.innerHTML = mk.tabHtml(tabs, '').join(''); return { tex: sc.drawn?.tabs || '', exp: [...bar.querySelectorAll('.mkb-tab')].map((b) => b.querySelector('span').textContent + (b.querySelector('.mkb-n') ? ` (${b.querySelector('.mkb-n').textContent})` : '')).join(' | ') }; });
      t.check(f.tex === f.exp, `Nach dem Aufstehen: Monitor-Reiter wie renderTabs (Textur „${f.tex}“, erwartet „${f.exp}“)`);
    },
  },
);

// ---------- Tipps beim ersten Mal, Hilfe in der Pause, HUD-Erklärungen, Aufträge (ui/tipps.js, ui/jobs.js) ----------
// Gemeinsamer Start: PC läuft, Grafikkarte bestellt (Paket kommt morgen) – das erste echte Warten im Spiel
const tippStart = (t) => t.hw(() => {
  const { game: g, ui } = window.__hw, s = g.s;
  g.readLetter('deniz'); g.readLetter('papa'); for (const k of Object.keys(s.loose || {})) g.pickUp(k); const o = g.facObjects('kinder').find((x) => x.type === 'tower'); for (const k of [...s.inv]) g.installLoose(o.uid, k); g.startMining(o.uid);
  g.learned('market'); const gpu = g.partList('gpu').filter((p) => g.available(p)).sort((a, b) => g.itemPrice(a) - g.itemPrice(b))[0];
  g.orderAdd([{ k: 'part', id: gpu.id, n: 1 }], g.itemPrice(gpu)); g.dayUpdate(); ui.goals();
  return { lesson: g.lesson(), orders: s.orders.length, max: ui.speedMax() };
});
const tipCard = (t) => t.hw(() => { const c = document.querySelector('#tipcard:not(.out)'); return c ? { id: c.dataset.tip, html: c.querySelector('.tc-b').innerHTML, vis: getComputedStyle(c).visibility, r: c.getBoundingClientRect().toJSON() } : null; });
const escState = (t) => t.hw(() => ({ paused: !!window.__hw.ui.paused, lock: !!document.pointerLockElement, card: !!document.querySelector('#tipcard:not(.out)'), mode: window.__hw.world.mode }));
const clickGame = async (t) => { await t.page.mouse.click(683, 380); await t.wait(150); await t.advance(50); };
// Pause öffnen wie ein Spieler (Esc); steht noch etwas davor (Brief, Lektionskarte), schließt das erste Esc das – dann noch einmal
const openPause = async (t) => { for (let i = 0; i < 3; i++) { if (await t.hw(() => !!window.__hw.ui.paused)) return true; await t.page.keyboard.press('Escape'); await t.wait(450); await t.advance(50); } return t.hw(() => !!window.__hw.ui.paused); };

UI_SCENARIOS.push(
  {
    name: 'tipp-vorspulen', title: 'Tipp „Vorspulen“ kommt beim ersten Warten (Paket morgen), nicht während der Tempo-Lektion, mit den echten Tasten – auch nach dem Umbelegen',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: Briefe, Teile, PC an, Grafikkarte bestellt per window.__hw (orderAdd wie der Shop).');
      const st = await tippStart(t);
      t.check(st.orders === 1 && st.lesson === 'speed2', `Warten aufs Paket, Lektion „Tempo“ läuft (Lektion ${st.lesson}, Bestellungen ${st.orders})`);
      await t.wait(9000); await t.advance(50);
      t.check(!(await tipCard(t)), 'Während die Tempo-Lektion läuft: keine Tipp-Karte (das Anlernen erklärt die Leertaste)');
      await clickGame(t); await t.press('Space');
      const sp = await t.hw(() => ({ speed: window.__hw.game.s.speed, lesson: window.__hw.game.lesson(), max: window.__hw.ui.speedMax() }));
      t.check(sp.speed === 2 && sp.lesson !== 'speed2', `Leertaste: 60×, Lektion erledigt (Tempo ${sp.speed}, Lektion ${sp.lesson})`);
      await t.wait(13500); await t.advance(50);
      const c = await tipCard(t);
      t.check(c?.id === 'vorspulen', `Nach 12 s Warten mit 60× kommt der Tipp „Vorspulen“ (Karte: ${c?.id || 'keine'})`);
      if (c) {
        t.check(c.html.includes('<kbd>Leertaste</kbd>') && c.html.includes('<kbd>1</kbd>') && c.html.includes(`<kbd>${sp.max}</kbd>`) && c.html.includes('<kbd>0</kbd>'), `Echte Tasten im Text: Leertaste, 1 bis ${sp.max}, 0 („${c.html.replace(/<[^>]+>/g, '')}“)`);
        t.check(/Paket/.test(c.html) && /60×/.test(c.html), 'Sagt, warum (Paket kommt morgen) und welche Stufen es gibt');
        t.check(c.r.left >= 0 && c.r.bottom <= 768 && c.r.left < 400 && c.r.top > 400, `Karte unten links im Bild (${Math.round(c.r.left)},${Math.round(c.r.top)}–${Math.round(c.r.right)},${Math.round(c.r.bottom)})`);
        const cover = await t.hw(() => { const a = document.getElementById('tipcard').getBoundingClientRect(), hit = []; for (const s of ['#goals', '#sites', '#st-wallet', '#st-cash', '#featcards .featcard', '#keys', '#objmark .om-in']) for (const e of document.querySelectorAll(s)) { const b = e.getBoundingClientRect(); if (!b.width || getComputedStyle(e).visibility === 'hidden' || getComputedStyle(e).display === 'none') continue; if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) hit.push(s); } return hit; });
        t.check(!cover.length, `Karte deckt nichts zu (${cover.join(', ') || 'frei'})`);
        await t.shot('karte');
      }
      const sv = await t.hw(() => window.__hw.game.s.tipps?.seen?.vorspulen);
      t.check(sv > 0, `Im Spielstand als gesehen gemerkt (s.tipps.seen.vorspulen = ${sv})`);
      await t.press('Enter');
      t.check(!(await tipCard(t)), 'Enter (Aktion „Tipp wegklicken“) schließt die Karte');
      // Umbelegen über die Einstellungen: Leertaste → V, der Tipp zeigt danach V
      if (await openPause(t)) {
        await t.page.click('#pause-settings'); await t.wait(200);
        await t.page.click('.set-tab[data-t="keys"]'); await t.wait(150);
        await t.page.click('.set-key[data-a="speed"] .kb[data-s="0"]'); await t.wait(100);
        await t.page.keyboard.press('KeyV'); await t.wait(150);
        await t.page.keyboard.press('Escape'); await t.wait(150); await t.page.keyboard.press('Escape'); await t.wait(400); await t.advance(50);
        await t.hw(() => window.__hw.ui.tipps.show('vorspulen')); await t.advance(50);
        const c2 = await tipCard(t);
        t.check(!!c2 && c2.html.includes('<kbd>V</kbd>') && !c2.html.includes('Leertaste'), `Nach dem Umbelegen steht die neue Taste im Tipp („${(c2?.html || '').replace(/<[^>]+>/g, '')}“)`);
        await t.hw(() => window.__hw.ui.tipps.closeCard(true));
      } else t.check(false, 'Pause ging nicht auf – Umbelegen nicht geprüft');
    },
  },
  {
    name: 'tipp-esc', title: 'Tipp-Karte: Esc schließt erst die Karte, dann kommt die Pause – mit gefangener und mit freier Maus; Fenster gehen vor',
    async run(t) {
      await t.newGame('normal');
      await tippStart(t); await t.hw(() => { window.__hw.game.learned('speed2'); window.__hw.ui.setSpeed(2); });
      t.note('Karte per ui.tipps.show() (Testhaken), sonst echte Tasten und Mausfang-Nachbildung (lib.mjs).');
      // a) Maus gefangen: Chrome schluckt Esc, gibt nur die Maus frei → die Karte geht zu, keine Pause
      await clickGame(t);
      let s0 = await escState(t); t.check(s0.lock, 'Vorher: Maus gefangen');
      await t.hw(() => window.__hw.ui.tipps.show('vorspulen')); await t.wait(400); await t.advance(50);
      await t.page.keyboard.press('Escape'); await t.wait(250); await t.advance(100);
      let s1 = await escState(t);
      t.check(!s1.card && !s1.paused, `Gefangene Maus: erstes Esc schließt nur die Karte (Karte ${s1.card}, Pause ${s1.paused})`);
      // b) Maus frei (gerade freigegeben): Karte → Esc schließt sie, das nächste Esc pausiert
      await t.hw(() => window.__hw.ui.tipps.show('nacht')); await t.wait(300); await t.advance(50);
      s1 = await escState(t); t.check(s1.card && !s1.lock && s1.mode === 'play', `Freie Maus, Karte offen (Karte ${s1.card}, Maus ${s1.lock ? 'gefangen' : 'frei'})`);
      await t.page.keyboard.press('Escape'); await t.wait(250); await t.advance(100);
      let s2 = await escState(t); t.check(!s2.card && !s2.paused, `Freie Maus: Esc schließt die Karte, keine Pause (Karte ${s2.card}, Pause ${s2.paused})`);
      await t.wait(400); await t.page.keyboard.press('Escape'); await t.wait(250); await t.advance(100);
      s2 = await escState(t); t.check(s2.paused, 'Das nächste Esc öffnet die Pause');
      const hid = await t.hw(() => { const c = document.getElementById('tipcard'); return !c || getComputedStyle(c).visibility === 'hidden'; });
      t.check(hid, 'In der Pause ist keine Tipp-Karte zu sehen');
      await t.page.keyboard.press('Escape'); await t.wait(400); await t.advance(100);
      // c) Fenster geht vor: Karte offen, Börse auf → Karte unsichtbar, Esc schließt die Börse, die Karte wartet
      await clickGame(t);
      await t.hw(() => window.__hw.ui.tipps.show('zahlen')); await t.wait(300); await t.advance(50);
      await t.press('KeyM'); await t.wait(250); await t.advance(100);
      const w = await t.hw(() => ({ open: !!window.__hw.ui.mk?.where || window.__hw.ui.anyPanelOpen(), vis: getComputedStyle(document.getElementById('tipcard')).visibility }));
      t.check(w.open && w.vis === 'hidden', `Börse offen: Karte versteckt (offen ${w.open}, Karte ${w.vis})`);
      await t.wait(5400); await t.page.keyboard.press('Escape'); await t.wait(300); await t.advance(100);
      const w2 = await t.hw(() => ({ open: !!window.__hw.ui.mk?.where || window.__hw.ui.anyPanelOpen(), paused: !!window.__hw.ui.paused, card: !!document.querySelector('#tipcard:not(.out)') }));
      t.check(!w2.open && !w2.paused && w2.card, `Esc schließt zuerst die Börse, die Karte bleibt (offen ${w2.open}, Pause ${w2.paused}, Karte ${w2.card})`);
      await t.shot('karte-nach-fenster');
      // d) ✕ mit der Maus
      await clickHud(t, '#tipcard .tc-x'); await t.wait(100); await t.advance(50);
      t.check(!(await tipCard(t)), '✕ schließt die Karte');
    },
  },
  {
    name: 'tipp-aus', title: '„Tipps“ aus (Einstellungen → Spiel): keine Karte mehr, der Tipp landet trotzdem in der Hilfe; Schalter bleibt nach dem Neuladen aus',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: Warten aufs Paket wie in tipp-vorspulen, Tempo-Lektion per learned() erledigt.');
      await tippStart(t); await t.hw(() => { window.__hw.game.learned('speed2'); window.__hw.ui.setSpeed(2); });
      t.check(await openPause(t), 'Esc öffnet die Pause');
      await t.page.click('#pause-settings'); await t.wait(200); await t.page.click('.set-tab[data-t="game"]'); await t.wait(150);
      const row = await t.hw(() => { const r = [...document.querySelectorAll('#settings .set-row')].find((x) => /Tipps/.test(x.querySelector('b')?.textContent || '')); return r ? { txt: r.textContent.replace(/\s+/g, ' ').trim(), on: r.querySelector('.set-tg')?.classList.contains('on') } : null; });
      t.check(!!row && row.on, `Einstellungen → Spiel: Schalter „Tipps“, an („${row?.txt || 'fehlt'}“)`);
      await t.shot('einstellungen');
      await t.hw(() => [...document.querySelectorAll('#settings .set-row')].find((x) => /Tipps/.test(x.querySelector('b')?.textContent || ''))?.querySelector('.set-tg')?.click());
      const off = await t.hw(() => ({ on: window.__hw.ui.tipps.on(), file: localStorage.getItem('hashwerk_f_tipps') }));
      t.check(!off.on && /"off":true/.test(off.file || ''), `Ausgeschaltet und fürs Gerät gemerkt (Datei: ${off.file})`);
      await t.page.keyboard.press('Escape'); await t.wait(150); await t.page.keyboard.press('Escape'); await t.wait(400); await t.advance(50);
      await clickGame(t); await t.wait(14500); await t.advance(50);
      const r = await t.hw(() => ({ card: !!document.querySelector('#tipcard'), seen: window.__hw.game.s.tipps?.seen?.vorspulen }));
      t.check(!r.card, 'Tipps aus: keine Karte');
      t.check(r.seen > 0, `Der Tipp ist trotzdem still freigeschaltet (seen ${r.seen})`);
      t.check(await openPause(t), 'Esc öffnet die Pause'); await t.page.click('#pause-help'); await t.wait(200);
      const h = await t.hw(() => ({ tips: [...document.querySelectorAll('#hilfe .hl-tip')].map((e) => e.dataset.tip), tg: document.querySelector('#hilfe .set-tg')?.textContent.trim() }));
      t.check(h.tips.includes('vorspulen') && h.tg === 'Aus', `Hilfe zeigt ihn und den Schalter auf „Aus“ (${h.tips.join(', ')}, Schalter ${h.tg})`);
      await t.reload();
      t.check(await t.hw(() => window.__hw.ui.tipps.on() === false), 'Nach dem Neuladen: Tipps bleiben aus');
    },
  },
  {
    name: 'tipp-hilfe', title: 'Pause → Hilfe: nur gesehene Tipps, nach Themen; Esc zurück in die Pause; Pausenkarte passt ins Bild; alte Spielstände übernehmen Bekanntes still',
    async run(t) {
      await t.newGame('normal');
      await tippStart(t);
      await t.hw(() => { const s = window.__hw.game.s; s.tipps.seen.vorspulen = s.day; s.tipps.seen.hitze = s.day; s.tipps.seen.auftraege = -s.day; });
      t.note('Gesehen-Stand per window.__hw gesetzt (vorspulen, hitze, auftraege still).');
      t.check(await openPause(t), 'Esc öffnet die Pause');
      const pc = await t.hw(() => { const r = document.querySelector('#pause .pause-card').getBoundingClientRect(), b = document.getElementById('pause-help').getBoundingClientRect(), st = document.getElementById('pause-settings'); return { top: r.top, bottom: r.bottom, help: b.width > 0, setW: st.scrollWidth <= st.clientWidth + 1, setTxt: st.querySelector('.bt').scrollWidth <= st.querySelector('.bt').clientWidth + 1 }; });
      t.check(pc.help && pc.top >= 0 && pc.bottom <= 768, `Pause: Knopf „Hilfe“, Karte passt ins Bild (${Math.round(pc.top)}–${Math.round(pc.bottom)})`);
      t.check(pc.setTxt, '„Einstellungen“ passt neben „Hilfe“ (nicht abgeschnitten)');
      await t.shot('pause');
      await t.page.click('#pause-help'); await t.wait(250);
      const h = await t.hw(() => ({ secs: [...document.querySelectorAll('#hilfe .hl-sec h3')].map((e) => e.textContent), tips: [...document.querySelectorAll('#hilfe .hl-tip')].map((e) => e.dataset.tip), txt: document.querySelector('#hilfe .hl-body').textContent }));
      t.check(h.tips.length === 3 && ['vorspulen', 'hitze', 'auftraege'].every((x) => h.tips.includes(x)), `Genau die gesehenen Tipps (${h.tips.join(', ')})`);
      t.check(h.secs.join('|') === 'Zeit & Schlafen|Strom & Hitze|Standorte & Aufträge', `Nach Themen gruppiert (${h.secs.join(' | ')})`);
      t.check(!/undefined|NaN|null/.test(h.txt), 'Texte ohne Lücken (Hilfe-Fassung ohne die Lage von eben)');
      t.check(/38 °C/.test(h.txt) && /Leertaste/.test(h.txt), 'Hitze erklärt 38 °C, Vorspulen nennt die Taste');
      await t.shot('hilfe');
      await t.page.keyboard.press('Escape'); await t.wait(250);
      const a = await t.hw(() => ({ help: !!document.getElementById('hilfe'), paused: !!window.__hw.ui.paused, card: getComputedStyle(document.querySelector('#pause .pause-card')).visibility }));
      t.check(!a.help && a.paused && a.card === 'visible', `Esc schließt nur die Hilfe, Pause bleibt (Hilfe ${a.help}, Pause ${a.paused})`);
      await t.page.click('#pause-help'); await t.wait(200); await t.hw(() => window.__hw.ui.resume()); await t.advance(50);
      t.check(await t.hw(() => !document.getElementById('hilfe') && !window.__hw.ui.paused), 'Weiterspielen schließt auch die Hilfe');
      // alter Spielstand ohne Tipp-Stand: Bekanntes still als gesehen
      const m = await t.hw(async () => {
        const { game: g } = window.__hw, st = JSON.parse(JSON.stringify(g.s)); delete st.tipps; st.day += 200; st.stats.sold = 3; g.load(st);
        await new Promise((r) => setTimeout(r, 1300)); return g.s.tipps;
      });
      t.check(!!m && m.seen.zahlen < 0 && m.seen.vorspulen < 0 && m.seen.nacht < 0 && m.seen.gebuehr == null, `Alter Stand: Zahlen, Vorspulen, Schlafen still übernommen, Rest offen (${JSON.stringify(m?.seen)})`);
    },
  },
  {
    name: 'auftraege-zeile', title: 'Aufträge: Zeilen unterm Ziel = game.jobs() (Absender, Fortschritt, Tage), Logbuch-Reiter „Aufträge“; ohne Aufträge nichts davon',
    async run(t) {
      await t.newGame('normal');
      await tippStart(t); await t.hw(() => { const s = window.__hw.game.s; for (const k of ['vorspulen', 'zahlen', 'auftraege', 'nacht', 'abrechnung']) s.tipps.seen[k] = s.day; });
      t.note('game.jobs per window.__hw überschrieben (die Simulation liefert die Schnittstelle).');
      const JOBS = [
        { id: 'j1', from: 'Herr Krause', title: 'Keller warm halten', goal: 'Halte den Keller bis Freitag über 18 °C', progress: 0.4, progressText: '2 / 5 Tage', daysLeft: 3, reward: 50 },
        { id: 'j2', from: 'Deniz', title: '0,1 BTC schürfen', goal: 'Schürf 0,1 BTC', progress: 0.75, progressText: '0,075 / 0,1', daysLeft: 1, reward: 'Grafikkarte' },
        null, { id: 'kaputt' }, { id: 'j3', title: 'Ohne Absender', progress: 7, daysLeft: null },
      ];
      const r = await t.hw((J) => {
        const { game: g, ui } = window.__hw; g.jobs = () => J; ui.goals();
        const rows = [...document.querySelectorAll('#jobrows .jobrow:not(.jr-more)')].map((e) => ({ id: e.dataset.job, txt: e.textContent.replace(/\s+/g, ' ').trim(), w: parseFloat(e.querySelector('.jr-bar i')?.style.width) }));
        const g0 = document.querySelector('#goals .goal'), jr = document.getElementById('jobrows');
        return { rows, order: !!g0 && !!jr && (g0.compareDocumentPosition(jr) & 4) > 0 };
      }, JOBS);
      t.check(r.rows.length === 3, `Drei gültige Aufträge, drei Zeilen (Unfug wird übersprungen) (${r.rows.length})`);
      t.check(r.order, 'Zeilen stehen unter dem Ziel');
      const r1 = r.rows.find((x) => x.id === 'j1'), r2 = r.rows.find((x) => x.id === 'j2'), r3 = r.rows.find((x) => x.id === 'j3');
      t.check(/Herr Krause/.test(r1?.txt) && /Keller warm halten/.test(r1?.txt) && /2 \/ 5 Tage/.test(r1?.txt) && /noch 3 Tage/.test(r1?.txt) && r1?.w === 40, `Zeile 1 = jobs()[0] („${r1?.txt}“, Balken ${r1?.w})`);
      t.check(/noch 1 Tag\b/.test(r2?.txt) && r2?.w === 75, `Zeile 2: „noch 1 Tag“, 75 % („${r2?.txt}“)`);
      t.check(r3?.w === 100 && !/Tag/.test(r3?.txt), `Fortschritt über 1 wird gedeckelt, ohne Frist keine Tage („${r3?.txt}“)`);
      await t.advance(1100); await t.wait(1100);
      const keep = await t.hw(() => document.querySelectorAll('#jobrows .jobrow').length);
      t.check(keep === 3, `Bleibt nach dem Sekunden-Takt stehen (${keep})`);
      await t.shot('zeilen');
      // Logbuch
      const lb = await t.hw(() => { const { ui } = window.__hw; ui.ranking('jobs'); const tabs = [...document.querySelectorAll('.lb-tab')].map((e) => e.textContent.trim()), cards = [...document.querySelectorAll('.lb-jobs .jobcard')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()); return { tabs, cards, on: document.querySelector('.lb-tab.on')?.textContent.trim() }; });
      t.check(/^Aufträge/.test(lb.tabs[0] || '') && /^Aufträge/.test(lb.on || ''), `Logbuch: Reiter „Aufträge“ vorne und offen (${lb.tabs.join(' | ')})`);
      t.check(lb.cards.length === 3 && /Belohnung: 50(,00)? \$/.test(lb.cards[0]) && /Belohnung: Grafikkarte/.test(lb.cards[1]) && /von Herr Krause/.test(lb.cards[0]), `Karten mit Absender und Belohnung (${lb.cards.join(' / ')})`);
      await t.shot('logbuch');
      const none = await t.hw(() => { const { game: g, ui } = window.__hw; ui.resume(); g.jobs = () => []; ui.goals(); const rows = document.querySelectorAll('#jobrows').length; ui.ranking('jobs'); const tabs = [...document.querySelectorAll('.lb-tab')].map((e) => e.textContent.trim()); ui.resume(); delete g.jobs; ui.goals(); return { rows, tabs, after: document.querySelectorAll('#jobrows').length }; });
      t.check(!none.rows && !none.tabs.some((x) => /Aufträge/.test(x)) && /Rangliste/.test(none.tabs[0]), `Ohne Aufträge: keine Zeilen, kein Reiter (${none.tabs.join(' | ')})`);
      t.check(!none.after, 'Ohne jobs() (Simulation noch ohne Aufträge): nichts, kein Fehler');
    },
  },
  {
    name: 'hud-tooltip', title: 'Maus auf die Zahlen oben (bei offenem Fenster): Erklärung mit Aufschlüsselung; Gewinn-Zeile = HUD-Zahl; keine doppelten Browser-Tooltips',
    async run(t) {
      await t.newGame('normal');
      await tippStart(t); await t.hw(() => { const s = window.__hw.game.s; for (const k of ['vorspulen', 'zahlen', 'nacht', 'abrechnung']) s.tipps.seen[k] = s.day; });
      await t.advance(400); await t.press('KeyM'); await t.wait(300); await t.advance(100);
      const out = {};
      for (const id of ['st-cash', 'st-profit', 'st-wallet', 'st-btc', 'date']) {
        const vis = await t.hw((i) => { const e = document.getElementById(i); return !!e && e.style.display !== 'none' && e.getBoundingClientRect().width > 0; }, id);
        if (!vis) { t.note(`#${id} gerade nicht zu sehen – übersprungen`); continue; }
        await t.page.hover('#' + id); await t.wait(150);
        out[id] = await t.hw(() => { const b = document.getElementById('hudtip'); return b && !b.classList.contains('hidden') ? { h: b.querySelector('.ht-h')?.textContent, txt: b.textContent.replace(/\s+/g, ' '), r: b.getBoundingClientRect().toJSON(), sum: b.querySelector('.ht-r.sum b')?.textContent } : null; });
        t.check(!!out[id]?.h, `#${id}: Erklärung erscheint („${out[id]?.h || 'nichts'}“)`);
        if (out[id]) t.check(out[id].r.left >= 0 && out[id].r.right <= 1366 && out[id].r.bottom <= 768, `#${id}: Erklärung ganz im Bild`);
        if (id === 'st-profit' && out[id]) await t.shot('gewinn');
      }
      const hud = await t.hw(() => document.querySelector('#st-profit .v')?.textContent.trim());
      if (out['st-profit']) t.check(!!out['st-profit'].sum && hud?.replace(/\s/g, '').includes(out['st-profit'].sum.replace(/[−\s]/g, '').replace(/^\+/, '')), `Gewinn-Zeile im Tooltip = HUD (${out['st-profit'].sum} / ${hud})`);
      if (out['st-profit']) t.check(/Miete/.test(out['st-profit'].txt) && /Geschürft/.test(out['st-profit'].txt), 'Gewinn: Geschürft und Miete einzeln');
      if (out.date) t.check(/Leertaste/.test(out.date.txt), `Datum: nennt Tempo und Tasten („${out.date.txt}“)`);
      const titles = await t.hw(() => ['st-cash', 'st-nw', 'st-profit', 'st-wallet'].filter((i) => document.getElementById(i)?.title));
      t.check(!titles.length, `Keine Browser-Tooltips zusätzlich (${titles.join(', ') || 'keine'})`);
      await t.page.mouse.move(683, 500); await t.wait(150);
      t.check(await t.hw(() => document.getElementById('hudtip')?.classList.contains('hidden')), 'Maus weg: Erklärung weg');
    },
  },
  {
    name: 'tipp-ansicht-1080', viewport: { width: 1920, height: 1080 }, title: 'Ansicht 1920×1080: Tipp-Karte, Auftragszeilen, Erklärung, Hilfe – nichts überlappt',
    async run(t) {
      await t.newGame('normal');
      await tippStart(t); await t.hw(() => { const { game: g, ui } = window.__hw, s = g.s; for (const k of ['zahlen', 'nacht', 'abrechnung', 'auftraege']) s.tipps.seen[k] = s.day; g.learned('speed2'); ui.setSpeed(2); g.jobs = () => [{ id: 'a', from: 'Herr Krause', title: 'Keller warm halten', progress: 0.4, progressText: '2 / 5 Tage', daysLeft: 3, reward: 50 }]; ui.goals(); });
      await t.page.mouse.click(960, 520); await t.wait(150); await t.advance(50);
      await t.hw(() => window.__hw.ui.tipps.show('vorspulen')); await t.advance(300);
      const c = await t.hw(() => { const a = document.getElementById('tipcard').getBoundingClientRect(), hit = []; for (const s of ['#goals', '#jobrows', '#sites', '#st-wallet', '#featcards .featcard', '#keys']) for (const e of document.querySelectorAll(s)) { const b = e.getBoundingClientRect(); if (!b.width || getComputedStyle(e).visibility === 'hidden') continue; if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) hit.push(s); } return { hit, r: a.toJSON() }; });
      t.check(!c.hit.length, `Karte deckt nichts zu (${c.hit.join(', ') || 'frei'})`);
      await t.shot('karte-zeilen');
      await t.press('KeyM'); await t.wait(250); await t.advance(100); await t.page.hover('#st-profit'); await t.wait(150); await t.shot('erklaerung');
      await t.page.keyboard.press('Escape'); await t.wait(300); await t.advance(100);
      t.check(await openPause(t), 'Esc öffnet die Pause');
      await t.page.click('#pause-help'); await t.wait(250); await t.shot('hilfe');
    },
  },
);

// Im echten Chrome gefunden (07.12.): Lag die Maus beim Öffnen auf einem Knoten, schloss das erste Esc nur dessen Tooltip – der Baum blieb offen
UI_SCENARIOS.push({
  name: 'baum-esc-hover', title: 'Fähigkeiten-Baum: Tooltip unter der Maus → Esc schließt den Baum; selbst angeklickte Karte → erstes Esc nur die Karte, zweites den Baum, nie Pause',
  async run(t) {
    await t.newGame('normal');
    t.note('Abkürzung: Briefe gelesen und alles freigeschaltet per window.__hw, sonst echte Tasten und Maus.');
    await t.hw(() => { const { game: g, ui } = window.__hw; g.readLetter?.('deniz'); g.readLetter?.('papa'); g.s.feat = null; ui.closeModal?.(); ui.resume?.(); });
    await t.advance(100);
    const node = () => t.hw(() => { const v = document.querySelector('.skt-view')?.getBoundingClientRect(); const ok = (e) => { const r = e.getBoundingClientRect(); return r.width > 4 && v && r.x > v.x && r.y > v.y && r.right < v.right && r.bottom < v.bottom; }; const e = [...document.querySelectorAll('.skt [data-sk]')].find((x) => x.dataset.sk === 'start' && ok(x)) || [...document.querySelectorAll('.skt [data-sk]')].find(ok); const r = e?.getBoundingClientRect(); return r ? { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), id: e.dataset.sk } : null; });
    const st = () => t.hw(() => { const { ui } = window.__hw; return { kind: ui.modalKind || '', tip: !!ui.skView?.tip, paused: !!ui.paused }; });
    // a) Maus liegt auf einem Knoten → Tooltip; Esc schließt den ganzen Baum
    await t.press('KeyT'); await t.wait(400); await t.advance(100);
    let n = await node(); let s = await st();
    t.check(s.kind === 'skills' && !!n, `Taste T öffnet den Baum (${s.kind || '–'}), Knoten sichtbar (${n?.id || '–'})`);
    if (!n) return;
    await t.page.mouse.move(n.x - 40, n.y - 40); await t.page.mouse.move(n.x, n.y, { steps: 4 }); await t.wait(400); await t.advance(50);
    s = await st(); t.check(s.tip, `Maus auf „${n.id}“: Tooltip da`);
    await t.press('Escape'); await t.wait(400); await t.advance(100);
    s = await st(); t.check(s.kind !== 'skills' && !s.paused, `Esc mit Tooltip unter der Maus: Baum zu, keine Pause (${JSON.stringify(s)})`);
    // b) Knoten angeklickt (Karte festgehalten) → erstes Esc nur die Karte, zweites den Baum
    await t.page.mouse.move(5, 5); await t.press('KeyT'); await t.wait(400); await t.advance(100);
    n = await node(); if (!n) { t.check(false, 'Baum nach erneutem T nicht da'); return; }
    await t.page.mouse.click(n.x, n.y); await t.wait(300); await t.advance(50);
    s = await st(); t.check(s.kind === 'skills' && s.tip, `Klick auf „${n.id}“: Karte offen (${JSON.stringify(s)})`);
    await t.press('Escape'); await t.wait(400); await t.advance(100);
    s = await st(); t.check(s.kind === 'skills' && !s.tip && !s.paused, `Erstes Esc: nur die angeklickte Karte zu (${JSON.stringify(s)})`);
    await t.press('Escape'); await t.wait(400); await t.advance(100);
    s = await st(); t.check(s.kind !== 'skills' && !s.paused, `Zweites Esc: Baum zu, keine Pause (${JSON.stringify(s)})`);
  },
});
