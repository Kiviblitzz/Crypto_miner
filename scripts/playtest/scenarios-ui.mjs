// Oberflächen-Szenarien (Ziel-Zeile, Lektionskarten, HUD, Fenster) – werden in scenarios.mjs an SCENARIOS angehängt.
// Abkürzungen über window.__hw stehen jeweils per t.note() dabei.

const words = (s) => (s || '').split(/\s+/).filter(Boolean).length;
const goalText = () => document.getElementById('goals').textContent.replace(/\s+/g, ' ').trim();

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
        s.chapter = 3; s.day = D('2017-07-15'); for (const id of ['keller', 'werkstatt', 'halle']) if (!s.unlocked.includes(id)) s.unlocked.push(id); s.goals.tech = s.goals.rack12 = true; delete s.goals.fill4; out.halle = txt();
        s.chapter = 2; s.day = D('2012-08-01'); s.goals.wrigs = true; delete s.goals.asic; delete s.goals.miners20; delete s.goals.gmbh; s.flags.boughtAsic = false; s.unlocked = s.unlocked.filter((x) => x !== 'halle'); out.asic = txt();
        return out;
      });
      t.check(!!r.afterSell, `Nach dem ersten Verkauf steht etwas da („${r.afterSell}“)`);
      t.check(!!r.halle && /Oktober 2017/.test(r.halle), `Lagerhalle Juli 2017: Wartezeile mit dem echten Datum („${r.halle}“)`);
      t.check(/ASIC/.test(r.asic) && /2013/.test(r.asic), `Werkstatt 2012: „Erste ASICs ab …“ statt ASIC-Ziel („${r.asic}“)`);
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
