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
      t.note('Anlernen bis zum ersten Verkauf, Kapitel und erreichte Ziele per window.__hw.');
      const { sold, step } = await tippStart(t, { verkauft: true });
      const txt = () => t.page.locator('#goals .auftrag:not(.auftrag-fertig) .goal-text').textContent();
      const afterSell = await txt();
      t.check(sold > 0 && step === null && !!afterSell, `Nach dem ersten Verkauf steht ein Auftrag da („${afterSell}“, Schritt ${step})`);
      const r = await t.hw(() => {
        const { game: g, ui } = window.__hw, s = g.s, D = iso => Math.round(Date.parse(iso + 'T00:00:00Z') / 864e5);
        const txt = () => { ui.goals(); return ui.goalLine; };
        s.chapter = 3; s.day = D('2017-07-15'); for (const id of ['keller', 'werkstatt', 'halle']) if (!s.unlocked.includes(id)) s.unlocked.push(id); s.goals.tech = s.goals.rack12 = true; s.goals.rack1 = s.goals.rzhalv = true; delete s.goals.fill4;
        const halle = txt();
        s.chapter = 2; s.day = D('2012-08-01'); s.goals.wrigs = true; s.goals.wfpga = true; delete s.goals.asic; delete s.goals.miners20; delete s.goals.gmbh; s.flags.boughtAsic = false; s.unlocked = s.unlocked.filter(x => x !== 'halle');
        return { halle, asic: txt() };
      });
      t.check(!!r.halle && /Oktober 2017/.test(r.halle), `Lagerhalle Juli 2017: Wartezeile mit dem echten Datum („${r.halle}“)`);
      t.check(/Noch keine ASICs im Handel/.test(r.asic) && !/2013/.test(r.asic), `Werkstatt 2012: „Noch keine ASICs im Handel“ ohne Datum vorab (Paket 23: „hinweis dann wenn es sie gibt“) statt ASIC-Ziel („${r.asic}“)`);
      for (const [k, v] of Object.entries({ afterSell, ...r })) t.warn(words(v) <= 6, `${k}: Zeile höchstens 6 Wörter („${v}“, ${words(v)})`);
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
    name: 'tempo-aus-pause', title: 'Vorspulen startet bei angehaltener Spielzeit',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: PC gestartet, Grafikkarte bestellt und Vorspulen per window.__hw freigeschaltet.');
      await tippStart(t, { tempo: true });
      const r = await t.hw(() => {
        const { game: g, ui } = window.__hw, s = g.s;
        ui.setSpeed(0); const vorher = s.speed;
        const gestartet = ui.vorspulen();
        return { vorher, gestartet, speed: s.speed, ziel: ui.waitRun?.target.kind };
      });
      t.check(r.vorher === 0 && r.gestartet && r.speed === 3 && r.ziel === 'parcel', `Angehaltene Zeit → Vorspulen aufs Paket mit Tempo 3 (${JSON.stringify(r)})`);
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
const drain2 = (t) => t.hw(async () => { const { ui } = window.__hw; for (let i = 0; i < 40; i++) { if (!ui.modalKind) { await new Promise((r) => setTimeout(r, 600)); if (!ui.modalKind) break; } if (['story', 'event', 'travel', 'move'].includes(ui.modalKind)) break; const bs = [...document.querySelectorAll('#modal button')].filter((b) => b.offsetParent && !b.classList.contains('modal-x') && !b.disabled); if (!bs.length) break; bs[bs.length - 1].click(); await new Promise((r) => setTimeout(r, 350)); } return ui.modalKind; });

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
    name: 'baum-gesperrt-grund', title: 'Fähigkeiten: gesperrter Knoten zeigt den Grund ohne Kaufknopf',
    async run(t) {
      await t.newGame('normal');
      await jump2(t, { ci: 3, sites: ['keller', 'werkstatt', 'halle'], day: D2('2016-07-02'), cur: 'halle' });
      await t.hw(() => { const { game } = window.__hw, s = game.s; for (const k of ['windows', 'linux', 'image', 'robo_usb', 'robo_steck']) s.sk.known[k] = s.day; s.sk.ep += 3000; game.dayUpdate(true); });
      await t.hw(() => window.__hw.ui.skills()); await t.advance(600);
      const tip = await t.hw(async () => { const { ui } = window.__hw; ui.skView.just = null; const n = ui.skTree?.L.N.robo; if (!n) return { txt: '', dis: false }; ui.skView.tip = null; document.querySelector('.skn[data-sk="robo"]')?.dispatchEvent(new FocusEvent('focus')); await new Promise((r) => setTimeout(r, 300)); const el = document.querySelector('.skt-tip'); const reason = el?.querySelector('.sk-reason'); return { txt: reason?.innerText.trim() || '', dis: !!reason?.checkVisibility() && !el.querySelector('.tp-buy') }; });
      t.check(tip.dis && !!tip.txt, `Lötkopf gesperrt (${tip.txt.replace(/\s+/g, ' ').slice(0, 100)})`);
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
      await t.hw(() => {
        const { ui, game: g } = window.__hw;
        g.s.flags.sk2 = true;
        ui.configurator('tower', { type: 'tower', mobo: 'h55', cpu: 'cel33', psu: 'psu400', gpu: 'rhd5770', n: 1 });
      });
      const config = t.page.locator('#modal .cfgr');
      const gpu = config.locator('[data-cf-part="gpu"]');
      const pick = id => gpu.locator(`.cf-option[data-value="${id}"]`).click();
      const psu = () => config.locator('[data-cf-part="psu"] :is(.cf-choice, .cf-current)').getAttribute('data-value');
      const count = config.locator('.cf-count');
      const quantity = async () => Number(await count.locator('output').innerText());
      const p0 = await psu();
      await gpu.locator('.cf-choice').click();
      await pick('rhd6990');
      const max = Number(await count.getAttribute('data-max'));
      for (let n = await quantity(); n < max; n++) await count.locator('.cf-more').click();
      t.check(max > 1 && await quantity() === max, 'Grafikkartenanzahl bis zum Maximum erhöhen');
      const p1 = await psu(), why1 = await config.innerText();
      await gpu.locator('.cf-choice').click();
      await pick('rhd5770');
      for (let n = await quantity(); n > 1; n--) await count.locator('.cf-less').click();
      t.check(await quantity() === 1, 'Grafikkartenanzahl wieder auf eins senken');
      const p2 = await psu();
      await config.locator('[aria-describedby="cf-system"]').hover();
      const system = await config.locator('#cf-system:visible').innerText();
      t.check(p0 === 'psu400' && p2 === 'psu400', `Netzteil wieder klein, wenn die Karten kleiner werden (${p0} → ${p1} → ${p2})`);
      t.check(p1 === 'psu850', `Bei großen Karten stärkstes Netzteil gewählt (${p1})`);
      t.check(/Kein Netzteil schafft das/.test(why1), 'Reicht keins: „Kein Netzteil schafft das – weniger Karten“');
      t.check(/System: Windows 7 · [\d.,]+ \$/.test(system), `System-Tooltip mit Windows-Lizenz („${system}“)`);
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
      // Zwei gleiche Bausätze: nach dem ersten gesetzten heißt Esc „Fertig“ (das erste bleibt stehen), vorher „Abbrechen“
      await t.wait(500); await t.advance(50);
      const m = await t.hw(() => {
        const { game: g, ui, world: w } = window.__hw, kit = () => g.stockAdd({ type: 'tower', kit: true, coin: 'auto', parts: { mobo: null, cpu: null, psu: null, gpus: [] } });
        const gehaeuse = () => g.stockGroups().find((x) => x.e.type === 'tower' && x.e.kit);
        const fehlend = 2 - (gehaeuse()?.n ?? 0);
        for (let i = 0; i < fehlend; i++) kit();
        const grp = gehaeuse(); if (grp?.n !== 2) return { err: 'keine zwei Bausätze im Bestand' };
        ui.placeFromStock(grp.e.sid); const rd = (s) => (document.querySelector(s)?.innerText || '').replace(/\s+/g, ' ').trim(), before = { keys: rd('#keys'), hint: rd('#hint') };
        const p = w.placing, fs = p && g.freeSpot('kinder', p.def); if (!p || !fs) return { err: 'kein Platz', before };
        const n0 = g.facObjects('kinder').length; p.x = fs.x; p.z = fs.z; p.rot = 0; p.valid = w.canPlace(p.def, p.x, p.z, p.rot); w.confirmPlacement();
        const next = g.freeSpot('kinder', p.def);
        return { before, after: { keys: rd('#keys'), hint: rd('#hint') }, placing: !!w.placing, placed: g.facObjects('kinder').length - n0, next: next && w.canPlace(p.def, next.x, next.z, 0) };
      });
      if (m.err) t.check(false, `Mehrfach-Aufstellen fehlgeschlagen (${m.err})`);
      else {
        t.note('Abkürzung: zweiter Bausatz per Game.stockAdd, Platz per Game.freeSpot statt Zielen.');
        t.check(/Esc\s*Abbrechen/.test(m.before.keys) && m.before.hint === 'Klick setzen · R drehen', `Vor dem ersten Setzen: „Esc Abbrechen“ („${m.before.keys}“ · „${m.before.hint}“)`);
        t.check(m.next, 'Ein weiterer Stellplatz für das Gehäuse ist frei');
        t.check(m.placed === 1 && m.placing && /Esc\s*Fertig/.test(m.after.keys) && /(^|· )Noch eins \(1 übrig\) · R drehen$/.test(m.after.hint), `Nach dem ersten: noch eins möglich, „Esc Fertig“ in der Tastenleiste („${m.after.keys}“ · „${m.after.hint}“)`);
        await t.press('Escape'); await t.wait(200); await t.advance(50);
        const e = await t.hw(() => ({ placing: !!window.__hw.world.placing, paused: !!window.__hw.ui.paused, keys: (document.getElementById('keys')?.innerText || '').replace(/\s+/g, ' ').trim() }));
        t.check(!e.placing && !e.paused && /Esc\s*Menü/.test(e.keys), `Esc: fertig, keine Pause, Leiste wieder „Esc Menü“ (${JSON.stringify(e)})`);
        // B beim Aufstellen (steht in der Leiste, tut also etwas): Shop drüber; Esc schließt erst den Shop, dann das Aufstellen – nie Pause
        await t.wait(500);
        await t.hw(() => { const { game: g, ui } = window.__hw, grp = g.stockGroups().find((x) => x.e.kit); if (grp) ui.placeFromStock(grp.e.sid); });
        await t.advance(100); await t.press('KeyB'); await t.wait(250); await t.advance(100);
        const st = () => t.hw(() => ({ placing: !!window.__hw.world.placing, shop: window.__hw.ui.mk?.where || null, paused: !!window.__hw.ui.paused }));
        const b1 = await st();
        t.check(b1.placing && b1.shop === 'win', `B beim Aufstellen: Shop geht auf (${JSON.stringify(b1)})`);
        await t.press('Escape'); await t.wait(250); await t.advance(100);
        const b2 = await st();
        t.check(b2.placing && !b2.shop && !b2.paused, `Erstes Esc: nur der Shop zu, Aufstellen läuft weiter (${JSON.stringify(b2)})`);
        await t.press('Escape'); await t.wait(250); await t.advance(100);
        const b3 = await st();
        t.check(!b3.placing && !b3.shop && !b3.paused, `Zweites Esc: Aufstellen abgebrochen, keine Pause (${JSON.stringify(b3)})`);
      }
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
const monitorBarRgb = (t) => t.hw(() => {
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--glass-strong').trim();
  ctx.fillRect(0, 0, 1, 1);
  return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
});
const sameRgb = (sample, expected) => sample.every((value, i) => Math.abs(value - expected[i]) <= 2);
const walletRate = async (t) => {
  await t.page.locator('#st-wallet').hover();
  const rate = t.page.locator('#hudtip:visible .ht-r').filter({ has: t.page.getByText('Pro Tag', { exact: true }) });
  return rate.locator('b').innerText();
};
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
      const scr = await t.hw(() => { const w = window.__hw.world; w.drawScreens(); const sc = w.room?.screens?.find((x) => x.kind === 'pc'); if (!sc) return null; const d = sc.canvas.getContext('2d').getImageData(3, 5, 1, 1).data; return { px: [d[0], d[1], d[2]], drawn: sc.drawn || null }; });
      const stxt = (scr?.drawn?.texts || []).join(' | '); // Runde 4 (Fixer monitor): keine alte Konsole mehr, der Monitor zeigt die echte Seite wie beim Hinsetzen
      const barColor = await monitorBarRgb(t);
      t.check(!!scr && sameRgb(scr.px, barColor) && !!scr.drawn?.tab && !/miner v0|Starte Miner/.test(stxt), `3D-Monitor beim Hochfahren: echte Seite mit Reiterleiste („${scr?.drawn?.tab}“), keine Konsole (Pixel ${scr?.px})`);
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
      const insp = await t.hw((u) => { const { ui } = window.__hw; ui.inspect(u); ui.liveWallet(); return [...document.querySelectorAll('#insp-stats .v')].map((e) => e.textContent).find((x) => /BTC/.test(x)) || ''; }, uid);
      const hud = await walletRate(t);
      const a = num3(insp), b = num3(hud), c = num3(pre);
      t.check(a > 0 && b > 0 && Math.abs(a - b) / b < 0.005, `PC-Fenster „${insp}“ und oben „${hud}“ gleich (±0,5 %)`);
      t.check(c > 0 && Math.abs(c - b) / b < 0.01, `Vorschau vor dem Einschalten „${pre}“ passt zu oben „${hud}“ (±1 %)`);
    },
  },
  {
    name: 'hud-zahlen-frei', title: 'Jeweils eine Plus-Zahl rechts neben dem Kontostand', viewport: { width: 1366, height: 768 },
    async run(t) {
      await t.newGame('normal');
      const uid = await start3(t);
      t.note('Konto-Plus und Einbau einer Grafikkarte im selben Frame per window.__hw.');
      const r = await t.hw((uid) => {
        const { game: g, ui } = window.__hw;
        const gpu = g.partList('gpu').filter(p => g.available(p)).sort((a, b) => g.itemPrice(a) - g.itemPrice(b))[0];
        g.buyPart(gpu.id, 1); ui.top(); ui.liveWallet(); ui.goals();
        const check = () => {
          const numbers = [...document.querySelectorAll('.cashfly, .jumpfly')];
          const rects = ['#st-cash .cv', '#st-wallet', '#goals .goal']
            .map(sel => document.querySelector(sel)?.getBoundingClientRect());
          const slot = numbers[0]?.getBoundingClientRect();
          const overlap = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
          return { texts: numbers.map(el => el.textContent), free: !!slot?.width && rects.every(rect => rect?.width && rect.height)
            && [slot, ...rects].every((rect, i, all) => all.slice(i + 1).every(other => !overlap(rect, other))),
            right: !!slot && !!rects[0] && slot.left > rects[0].right && slot.top < rects[0].bottom && slot.bottom > rects[0].top };
        };
        ui.flashCash(1000);
        const cash = check();
        ui.inputAt = performance.now(); g.installPart(uid, gpu.id, null); ui.liveWallet();
        const btc = check();
        return { cash, btc };
      }, uid);
      t.check(r.cash.texts.length === 1 && r.cash.texts[0] === '+1.000 $' && r.cash.free && r.cash.right,
        `Geld-Plus steht frei rechts am Konto (${r.cash.texts.join(', ')})`);
      t.check(r.btc.texts.length === 1 && /^\+.+ BTC\/Tag$/.test(r.btc.texts[0]) && r.btc.free && r.btc.right,
        `BTC-Plus ersetzt Geld-Plus am selben Platz (${r.btc.texts.join(', ')})`);
      await t.wait(250);
      await t.shot('plus-am-konto');
      const rate = await walletRate(t);
      t.check(/^\+₿\s/.test(rate) && num3(rate) > 0, `Positive BTC-Tagesrate im Wallet-Tooltip („${rate}“)`);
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
      const o = await t.hw(() => { const c = document.querySelector('#st-cash .cv'), b = document.querySelector('#st-profit .bill-due'); if (!c || !b || !b.textContent) return null; const a = c.getBoundingClientRect(), d = b.getBoundingClientRect(); return { overlap: a.right > d.left + 1 && a.left < d.right && a.bottom > d.top && a.top < d.bottom, a: [Math.round(a.left), Math.round(a.right)], d: [Math.round(d.left), Math.round(d.right)], bill: b.textContent }; });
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
      const r = await t.hw(() => {
        const wallet = document.getElementById('st-wallet');
        return {
          toasts: [...document.querySelectorAll('#toasts .toast')].map(e => e.innerText.trim()),
          fly: document.querySelector('.jumpfly')?.textContent || '',
          rise: wallet.classList.contains('rise'),
          pulse: wallet.getAnimations({ subtree: true }).some(a => a.animationName === 'cashflash' &&
            a.effect.target.checkVisibility({ visibilityProperty: true })),
          reducedMotion: document.body.classList.contains('lowfx') || matchMedia('(prefers-reduced-motion: reduce)').matches,
        };
      });
      await t.shot('sprung');
      t.check(/^\+[\d.,]+ BTC\/Tag$/.test(r.fly), `Schwebende Zahl („${r.fly}“)`);
      t.check(r.rise && (r.reducedMotion || r.pulse), 'Ertrag oben pulsiert bei aktivierten Animationen');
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
      const vis = await t.hw(() => { const b = document.getElementById('ps-morning'); return !!b && getComputedStyle(b).display !== 'none' && b.getBoundingClientRect().height > 0; });
      t.check(vis, 'Nach der ersten Tagesbilanz steht der Kurzschalter in der Pause');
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
      t.note('Abkürzung: PC läuft, Deniz gelesen, Börse besucht und Paket geliefert per window.__hw. Spieler vor die Wohnungstür gesetzt (Blick weg vom Paket).');
      await start3(t);
      await t.hw(() => {
        const { game: g, world: w, ui } = window.__hw;
        g.nachrichtenLesen(g.s.messages.filter(m => m.id === 'm0' || m.id === 'm0b')); g.learned('market');
        g.orderPart('rhd5770', 1); g.advanceDay(); w.syncParcels(); ui.goals();
      });
      await t.hw(() => { const w = window.__hw.world, P = w.player; P.setPose(4.48, 3.6, 0, 0); const [x, , z] = w.parcelPos(), dx = x - P.pos.x, dz = z - P.pos.z; P.yaw = Math.atan2(-dx, -dz) + Math.PI; P.pitch = -0.05; P.apply(); });
      await t.wait(400); await t.advance(300);
      const st = await t.hw(() => { const el = document.getElementById('objmark'); return { step: window.__hw.game.schritt()?.id, where: window.__hw.world.houseWhere?.(), mark: !el.classList.contains('hidden'), edge: el.classList.contains('edge'), txt: el.textContent.trim() }; });
      await t.shot('paket-nah');
      t.check(st.step === 'parcel' && st.mark && st.edge && /Paket/.test(st.txt), `Paket auf der Matte hinter mir: Randpfeil (${JSON.stringify(st)})`);
      await t.hw(() => { const w = window.__hw.world, P = w.player; const [x, y, z] = w.parcelPos(), dx = x - P.pos.x, dz = z - P.pos.z, dy = y - (P.pos.y + P.eye); P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(dy, Math.hypot(dx, dz)); P.apply(); });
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
      await t.hw(() => { const { game: g, ui } = window.__hw; g.grant?.('market'); g.grant?.('build'); g.grant?.('speed2'); g.s.wallet.BTC.ex = 1000; ui.speedBar(); });
      const measureOpen = (tab) => t.hw(async (tab) => {
        const { ui } = window.__hw;
        ui.toast('Prüfmeldung beim Öffnen<br>Verschwindet während der Messung', 'info', 300);
        if (tab === 'market') ui.market(); else ui.toggleBuild();
        const card = document.querySelector('#mkwin .mkw-card');
        const start = performance.now(), tops = [];
        do {
          tops.push(card.getBoundingClientRect().top);
          await new Promise(requestAnimationFrame);
        } while (performance.now() - start < 600);
        const top = card.getBoundingClientRect().top;
        tops.push(top);
        return { min: Math.min(...tops), max: Math.max(...tops), top, tab: card.querySelector('.mkb').dataset.tab };
      }, tab);
      const a = await measureOpen('market');
      t.check(a.tab === 'market' && a.min > 0 && a.max - a.min <= 12, `Börse: Oberkante in den ersten 600 ms (${a.min}–${a.max} px)`);
      const range = (name) => t.page.locator('#mkwin .mkp-rng').getByRole('button', { name, exact: true });
      const top = () => t.hw(() => document.querySelector('#mkwin .mkw-card').getBoundingClientRect().top);
      await t.page.locator('#mkwin .mkp-rng [data-range="all"]').click();
      await t.hw(() => window.__hw.ui.toast('Prüfmeldung für die Börse', 'good', 5000));
      await t.wait(300);
      const all = await top();
      await range('30 Tage').click();
      await t.wait(200);
      const month = await top();
      const speed = await t.hw(() => getComputedStyle(document.getElementById('speed')).display);
      t.check(a.top === all && all === month && speed !== 'none', `Oberkante bei „Gesamt“ und „30 Tage“ gleich (${a.top} → ${all} → ${month}), Tempo-Knöpfe im Fenster sichtbar (${speed})`);
      const tr = await t.hw(() => {
        const toast = [...document.querySelectorAll('#toasts .toast')].find(e => e.innerText.includes('Prüfmeldung für die Börse'));
        const r = toast?.getBoundingClientRect(), bar = document.querySelector('#mkwin .mkb-bar')?.getBoundingClientRect();
        if (!r?.width || !r.height || !bar) return null;
        const sell = document.querySelector('#mkwin .mkp-act button.sell:not(.mkp-fetch)');
        const controls = [...document.querySelectorAll('#mkwin .mkb-tab'), sell].filter(Boolean);
        const hit = controls.some(e => {
          const q = e.getBoundingClientRect();
          return q.width && q.height && r.left < q.right && r.right > q.left && r.top < q.bottom && r.bottom > q.top;
        });
        return { inBar: r.bottom <= bar.top || r.top >= bar.bottom, sell: !!sell?.checkVisibility({ visibilityProperty: true }), hit, toast: [r.top, r.bottom], bar: [bar.top, bar.bottom] };
      });
      await t.shot('boerse-meldung');
      t.check(tr && tr.inBar && tr.sell && !tr.hit, `Meldung lässt Reiterleiste und Verkaufsknopf frei (${JSON.stringify(tr)})`);
      await t.hw(() => window.__hw.ui.resume());
      const shop = await measureOpen('shop');
      t.check(shop.tab === 'shop' && shop.min > 0 && shop.max - shop.min <= 12, `Shop: Oberkante in den ersten 600 ms (${shop.min}–${shop.max} px)`);
      const tab = (name) => t.page.locator('#mkwin .mkb-tab').filter({ hasText: name });
      await tab('Börse').click();
      await t.wait(200);
      const marketTop = await top();
      await tab('Shop').click();
      await t.wait(200);
      const shopTop = await top();
      t.check(shop.top === marketTop && marketTop === shopTop, `Oberkante bei Shop → Börse → Shop gleich (${shop.top} → ${marketTop} → ${shopTop})`);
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
    name: 'esc-ereignis-morgen', title: 'Ereignis wartet mit Frist (Klick/G öffnet den Chat, Esc stellt ihn zurück); leere Tagesbilanz wird Toast; Abrechnungs-Zeile wie im HUD',
    async run(t) {
      await t.newGame('normal'); await play3(t);
      t.note('Abkürzung: Angebot „kemal“ per window.__hw zugestellt (Kapitel 1, ohne Handy); Schlafen über ui.sleepScene(true).');
      const offer = () => t.hw(() => {
        const { game: g, ui } = window.__hw;
        g.s.ev.open = { id: 'kemal', key: 'kemal', day: g.s.day, until: g.s.day + 14 };
        ui.tryEvent();
      });
      const waiting = t.page.locator('#evwait');
      const thread = t.page.locator('#modal .ch-thread[data-ev="kemal"]');
      await offer();
      const inbox = await t.hw(() => ({ modal: window.__hw.ui.modalKind, paused: !!window.__hw.ui.paused, phone: window.__hw.game.has('phone') }));
      const pill = await waiting.innerText();
      t.check(!inbox.modal && !inbox.paused && !inbox.phone && await waiting.isVisible() && /Deniz wartet/.test(pill) && /noch 14 Tage/.test(pill),
        `Angebot wartet ohne Fenster und ohne Handy („${pill}“)`);
      await t.shot('pille');
      await t.hw(() => window.__hw.ui.goals());
      t.check(/Deniz wartet/.test(await waiting.innerText()), 'Wartet-Zeile bleibt nach dem Neuzeichnen der Ziele');
      await clickHud(t, '#evwait'); await t.wait(200);
      t.check(await thread.isVisible() && !await waiting.count(), 'Klick auf die Wartet-Zeile öffnet Deniz’ Gespräch, Zeile verschwindet');
      await t.press('Escape'); await t.wait(200);
      const state = await t.hw(() => ({ modal: window.__hw.ui.modalKind, paused: !!window.__hw.ui.paused }));
      t.check(!state.modal && !state.paused && await waiting.isVisible(), 'Esc schließt das Gespräch und stellt das Angebot zurück');
      const key = await waiting.locator('kbd').innerText();
      await t.press('KeyG'); await t.wait(200);
      t.check(key === 'G' && await thread.isVisible(), 'G öffnet dasselbe Gespräch erneut');
      await thread.locator('.ev-c:not([disabled])').first().click(); await t.wait(300);
      t.check(!await t.hw(() => window.__hw.game.s.ev?.open) && !await waiting.count(), 'Nach der Antwort verschwindet die Wartet-Zeile');
      await t.press('Escape');
      // Tagesbilanz ohne Inhalt (nichts geschürft, keine Börse, keine Rechnung) → nur der Toast
      await t.hw(() => window.__hw.ui.sleepScene(true)); await t.wait(3900);
      const r5 = await t.hw(() => ({ card: !!document.querySelector('#morning:not(.out)'), toast: [...document.querySelectorAll('#toasts .toast')].map((e) => e.innerText.trim()).join(' | ') }));
      t.check(!r5.card && /Guten Morgen/.test(r5.toast), `Leere Tagesbilanz: keine Karte, nur Toast („${r5.toast}“)`);
      // Abrechnungs-Zeile: gleiches Format wie im HUD
      await start3(t);
      const r6 = await t.hw(() => { const { game: g, ui } = window.__hw, s = g.s; let n = 0; while ((g.nextBillDay() - s.day) > 1 && n++ < 60) g.advanceDay(); s.bills && (s.bills.open = null); s.parcels = []; ui.morningCard('Mo., 31. Jan.', 0); const el = document.getElementById('morning'); const txt = el?.innerText.replace(/\s+/g, ' ') || ''; ui.morningOff?.(); return { txt, dl: g.nextBillDay() - s.day, est: g.billEstimate?.() || 0 }; });
      t.check(!/Heute: Abrechnung/.test(r6.txt), `Keine „Heute: Abrechnung …“ (${r6.txt})`);
      t.warn(r6.est < 1 || /Abrechnung (heute|morgen|in \d+ Tagen): ~/.test(r6.txt), `„Abrechnung morgen: ~… $“ wie im HUD („${r6.txt}“, Schätzung ${r6.est})`);
      // Der reguläre Fristablauf läuft erst nach dem Mining-Start.
      await offer();
      t.check(await waiting.isVisible(), 'Auch das zweite Angebot wartet im HUD');
      await t.hw(() => {
        const { game: g, ui } = window.__hw;
        g.s.day = g.s.ev.open.until + 1;
        g.checkEvents();
        ui.goals();
      });
      t.check(!await waiting.count(), 'Abgelaufenes Ereignis: Wartet-Zeile verschwindet');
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
      const shown = (id) => t.hw((i) => { const b = document.getElementById(i); return !!b && getComputedStyle(b).display !== 'none' && b.getBoundingClientRect().height > 0; }, id);
      const k0 = { morning: await shown('ps-morning'), year: await shown('ps-year') };
      t.check(!k0.morning && !k0.year, `Pause vor dem ersten Schlafen/Rückblick: keine Kurzschalter, beide gleich behandelt (${JSON.stringify(k0)})`);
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
      t.check(r3.paused && /Tagesbilanz aus/.test(r3.btn) && (await shown('ps-morning')), `Esc zurück in die Pause, Kurzschalter steht da und zeigt „aus“ (zum Wieder-Einschalten) (${JSON.stringify(r3)})`);
      await t.shot('pause');
      await t.page.click('#ps-morning'); await t.wait(100);
      t.check(await t.hw(() => window.__hw.ui.morningOn() === true), 'Kurzschalter schaltet wieder an');
      t.check(await shown('ps-morning'), 'Der Schalter bleibt stehen, solange die Pause offen ist (verschwindet nicht unter der Maus)');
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
    name: 'erste-stunde-ui', title: 'Erste Stunde: Jubel bleibt sichtbar (Nachricht wartet), Tageswert und Kosten-Tooltip, Marker folgt der Auftragskarte, „Mainboard/Prozessor“, „Gleich geht’s los“, Tagesbilanz bremst die Zeit',
    async run(t) {
      await t.newGame('normal'); await play3(t);
      t.note('Abkürzungen: Briefe, Teile, Einbau, Deniz gelesen, Börse besucht, Kartenkauf und Standort per window.__hw. Einbau der Grafikkarte echt im PC-Fenster.');
      // E: Ziel-Chips im Keller-Ziel
      await t.hw(() => { const { game: g, ui } = window.__hw; g.readLetter('deniz'); g.readLetter('papa'); ui.goals(); });
      const karte = t.page.locator('#goals .auftrag:not(.auftrag-fertig)');
      const titel = await karte.locator('.goal-text').textContent();
      const chips = await karte.locator('.bag em').allTextContents();
      t.check(titel === 'Hol deine PC-Teile aus dem Keller' && chips.includes('Mainboard') && chips.includes('Prozessor') && !chips.includes('Board') && !chips.includes('CPU'), `Ziel-Chips mit ganzen Namen (${titel}: ${chips.join(' · ')})`);
      const fit = await karte.evaluate(el => {
        const box = el.getBoundingClientRect(), chips = [...el.querySelectorAll('.bag i')].map(chip => chip.getBoundingClientRect());
        return chips.length > 0 && chips.every(chip => chip.width > 0 && chip.left >= box.left && chip.right <= box.right);
      });
      t.check(fit, 'Chips passen in die Auftragskarte');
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
      await t.hw(u => { const { game: g, ui } = window.__hw; g.nachrichtenLesen(g.s.messages.filter(m => m.id === 'm0' || m.id === 'm0b')); g.learned('market'); const gpu = g.partList('gpu').filter(p => g.available(p)).sort((a, b) => g.itemPrice(a) - g.itemPrice(b))[0]; g.buyPart(gpu.id, 1); ui.resume(); ui.inspect(u); }, uid);
      await t.advance(300);
      await t.page.locator('#inspector .pcb-step.free button').first().click({ force: true, timeout: 8000 }); const tIns = Date.now(); await t.advance(60);
      await t.hw(() => { const { ui } = window.__hw; ui.pcMsgAt = 0; ui.pcMsg(); });
      await t.wait(800); await t.advance(30);
      const vis = await t.hw(() => ({ t: [...document.querySelectorAll('#toasts .toast')].filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.innerText.replace(/\s+/g, ' ').trim()), fly: !!document.querySelector('.jumpfly'), mode: document.body.dataset.mode }));
      await t.shot('jubel');
      t.check(vis.t.some((x) => /so schnell/.test(x)) && !vis.t.some((x) => /Neue Nachricht am PC/.test(x)), `Jubel sichtbar, Nachricht wartet (${vis.mode}: „${vis.t.join(' | ')}“)`);
      t.warn(vis.fly, 'Schwebende Zahl bei offenem PC-Fenster da');
      await t.hw(() => window.__hw.ui.resume());
      let later = '', at = 0; for (let i = 0; i < 30 && !/Neue Nachricht am PC/.test(later); i++) { await t.wait(400); at = Date.now() - tIns; later = await t.hw(() => [...document.querySelectorAll('#toasts .toast')].map((e) => e.innerText.trim()).join(' | ')); }
      t.check(/Neue Nachricht am PC/.test(later) && at > 800, `Nachrichten-Toast kommt erst nach dem Jubel (${at} ms nach dem Einbau: „${later}“)`);
      await t.hw(() => window.__hw.ui.resume()); await t.advance(100);
      // B: Die Tageskosten bleiben auch ohne Grafikkarte sichtbar.
      const why = await t.hw((u) => { const { game: g, ui } = window.__hw; g.removePart(u, 'gpu', 0); g.grant?.('market'); g.dayUpdate(true); ui.top(); return document.querySelector('#st-profit').innerText; }, uid);
      t.check(why.includes('/ Tag'), 'Tageswert steht im HUD');
      await t.page.locator('#st-profit').hover();
      const costs = await t.page.locator('#hudtip:visible .ht-r.neg > span').allTextContents();
      t.check(costs.includes('Miete') && !costs.includes('Strom'),
        `Tooltip schlüsselt die Tageskosten auf: in der Wohnung ist Strom in der Miete enthalten (${costs.join(', ')})`);
      await t.page.mouse.move(683, 500);
      await t.shot('minus-miete');
      // D/C: Marker folgt der Ziel-Zeile
      const d = await t.hw(() => { const { game: g, ui } = window.__hw; ui.goals(); ui.objMarker(); return { line: ui.goalLine, step: g.schritt()?.id, prompt: document.querySelector('#objmark:not(.hidden) .om-t')?.textContent || '' }; });
      t.check(d.step === 'skill' && !/Nachricht/.test(d.prompt), `Nach Einbau: Auftrag „${d.line}“, Marker „${d.prompt}“`);
      await t.hw(() => { const { ui, world: w } = window.__hw; ui.resume(); w.focusObject?.(null); }); await t.advance(800); // Kamerafahrt vom PC-Fenster zurück abwarten
      const c = await t.hw(u => {
        const { game: g, ui, world: w } = window.__hw; const gpu = g.partList('gpu').filter((p) => g.available(p)).sort((a, b) => g.itemPrice(a) - g.itemPrice(b))[0]; if (!g.bagList('gpu').length) g.buyPart(gpu.id, 1); g.s.flags.boughtGpu = 0; delete g.s.goals.gpu; ui.goals();
        const out = { step: g.schritt()?.id };
        const P = w.house?.points, o = w.hoff; if (P?.parcels && o) { w.player.setPose(P.parcels[0] - o[0], P.parcels[2] - o[2] - 0.3, w.player.yaw, w.player.pitch, w.player.pos.y); w.player.apply?.(); }
        out.where = w.houseWhere?.(); out.mode = w.mode; const pc = g.findObj(u); w.player.lookAtPoint(pc.x, pc.z); w.player.apply?.(); w.aim = null; ui.objMarker(); out.prompt = document.querySelector('#objmark:not(.hidden) .om-t')?.textContent || ''; out.label = ui.objTarget?.label || '';
        return out;
      }, uid);
      await t.advance(60); const c2 = await t.hw(() => document.querySelector('#objmark:not(.hidden) .om-t')?.textContent || '');
      t.check(c.where === 'up' && c.step === 'install' && /Wohnung/.test(c2 || c.prompt), `Einbau-Auftrag im Flur: Marker „Wohnung“ („${c2 || c.prompt}“, ${JSON.stringify(c)})`);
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

// ---------- Menüs Teil A (Prüfer r2, 07.12.): Laden fragt beim laufenden Spiel nach, Listen statt Pausenkarte, Tastenliste ruhig und nur Freigeschaltetes, Autosave mit Platz ----------
// Neuladen, das das Spiel selbst auslöst (Laden im Spiel): warten, bis die neue Seite steht. false = es wurde gar nicht neu geladen
const gameReload = async (t, act) => {
  await t.hw(() => { window.__vorLaden = 1; });
  await act();
  for (let i = 0; i < 160; i++) { await t.wait(250); if (await t.page.evaluate(() => !window.__vorLaden && window.__hwBoot === 1).catch(() => false)) { await t.boot(); await t.advance(300); return true; } }
  return false;
};
const svState = (t) => t.hw(() => ({ ask: !!document.querySelector('.sv-ask'), list: !!document.getElementById('svwin')?.isConnected, paused: !!window.__hw.ui.paused, cash: Math.round(window.__hw.game.s.cash) }));
const cardVis = (t, sel) => t.hw((q) => { const e = document.querySelector(q); return e ? getComputedStyle(e).visibility : 'fehlt'; }, sel);
const keyList = (t) => t.hw(() => ({ acts: [...document.querySelectorAll('#settings .set-key[data-a]')].map((e) => e.dataset.a), names: [...document.querySelectorAll('#settings .set-key[data-a] .n')].map((e) => e.firstChild.textContent), reset: !!document.querySelector('#settings .set-act button') }));
UI_SCENARIOS.push(
  {
    name: 'laden-rueckfrage', title: 'Laden auf den laufenden Platz: Rückfrage „Zurück zum Stand von …?“, Esc geht genau eine Ebene zurück, „Laden“ springt zurück; ein anderes Spiel lädt ohne Frage und sichert das laufende',
    async run(t) {
      await t.newGame('normal'); await play3(t);
      t.note('Abkürzung: Speichern per game.save(), danach Geld per window.__hw geändert (Fortschritt seit dem Speichern).');
      const saved = await t.hw(() => { const { game: g } = window.__hw; g.save('test'); const c = Math.round(g.s.cash); g.s.cash = 12345; return c; });
      t.check(await openPause(t), 'Esc öffnet die Pause');
      await t.page.click('#pause-load'); await t.wait(300);
      await t.page.click('#svwin .sv-row.cur'); await t.wait(300);
      const a = await t.hw(() => { const q = document.querySelector('.sv-ask'); return q ? { h: q.querySelector('h3').textContent, p: q.querySelector('p').textContent, yes: q.querySelector('.sv-yes').textContent, list: !!document.getElementById('svwin')?.isConnected } : null; });
      await t.shot('rueckfrage');
      t.check(!!a && /^Zurück zum Stand (von \d\d:\d\d|vom .+)\?$/.test(a.h) && /Was seitdem passiert ist, ist weg\./.test(a.p), `Klick auf den laufenden Platz: Rückfrage statt still laden („${a?.h}“ / „${a?.p?.replace(/\n/g, ' · ')}“)`);
      t.check(!!a?.list && a?.yes === 'Laden', `Liste bleibt darunter, Knopf „Laden“ (${a?.yes})`);
      await t.press('Escape'); await t.wait(250);
      let s = await svState(t);
      t.check(!s.ask && s.list && s.paused && s.cash === 12345, `Esc: nur die Rückfrage zu – Liste und Pause bleiben, nichts geladen (${JSON.stringify(s)})`);
      await t.press('Escape'); await t.wait(250);
      s = await svState(t);
      t.check(!s.list && s.paused, `Noch ein Esc: Liste zu, Pause bleibt (${JSON.stringify(s)})`);
      await t.page.click('#pause-load'); await t.wait(300); await t.page.click('#svwin .sv-row.cur'); await t.wait(300);
      await t.page.click('.sv-ask .sv-no'); await t.wait(200);
      s = await svState(t);
      t.check(!s.ask && s.list && s.cash === 12345, `„Abbrechen“: zurück zur Liste, nichts geladen (${JSON.stringify(s)})`);
      await t.page.click('#svwin .sv-row.cur'); await t.wait(300);
      const re = await gameReload(t, () => t.page.click('.sv-ask .sv-yes'));
      const b = await t.hw(() => ({ cash: Math.round(window.__hw.game.s.cash), cur: window.__hw.store.cur, title: !document.getElementById('splash').classList.contains('hidden') }));
      t.check(re && !b.title && b.cash === saved && b.cur === 'slot1', `„Laden“: zurück zum gespeicherten Stand (${saved} $) auf Platz 1, im Spiel (${JSON.stringify(b)})`);
      // anderes Spiel (Kopie auf Platz 2): keine Rückfrage, das laufende wird vorher gesichert
      t.note('Kopie auf Platz 2 per store.saveTo (wie Pause → Speichern → Platz 2).');
      await t.hw(() => { const { game: g, store } = window.__hw; store.saveTo(g, 'slot2'); g.s.cash = 777; });
      t.check(await openPause(t), 'Esc öffnet die Pause (nach dem Laden)');
      await t.page.click('#pause-load'); await t.wait(300);
      const re2 = await gameReload(t, () => t.page.click('#svwin .sv-row[data-name="slot2"]'));
      const c = await t.hw(() => ({ cur: window.__hw.store.cur, slot1: window.__hw.store.entry('slot1').cash }));
      t.check(re2 && c.cur === 'slot2', `Kopie lädt ohne Rückfrage (Platz ${c.cur})`);
      t.check(c.slot1 === 777, `Das laufende Spiel wurde vorher gesichert (Platz 1: ${c.slot1} $)`);
    },
  },
  {
    name: 'liste-statt-pausekarte', title: 'Speichern- und Laden-Liste blenden die Pausenkarte aus (wie Einstellungen und Hilfe), im Titelbild die Knöpfe; Esc bringt sie zurück',
    async run(t) {
      await t.newGame('normal'); await play3(t);
      t.check(await openPause(t), 'Esc öffnet die Pause');
      t.check(await cardVis(t, '#pause .pause-card') === 'visible', 'Pausenkarte sichtbar');
      for (const [btn, name] of [['#pause-save', 'Speichern'], ['#pause-load', 'Laden'], ['#pause-settings', 'Einstellungen'], ['#pause-help', 'Hilfe']]) {
        await t.page.click(btn); await t.wait(300);
        const v = await cardVis(t, '#pause .pause-card');
        t.check(v === 'hidden', `${name} offen: Pausenkarte ausgeblendet (${v})`);
        if (name === 'Speichern') await t.shot('speichern');
        await t.press('Escape'); await t.wait(300);
        const back = { v: await cardVis(t, '#pause .pause-card'), paused: await t.hw(() => !!window.__hw.ui.paused) };
        t.check(back.v === 'visible' && back.paused, `Esc: ${name} zu, Pausenkarte wieder da (${JSON.stringify(back)})`);
      }
      // Rückfrage über der Liste: Karte bleibt aus, bis alles zu ist
      await t.hw(() => { const { game: g, store } = window.__hw; store.saveTo(g, 'slot2'); });
      await t.page.click('#pause-save'); await t.wait(300); await t.page.click('#svwin .sv-row[data-name="slot2"]'); await t.wait(250);
      const q = { ask: await t.hw(() => !!document.querySelector('.sv-ask')), v: await cardVis(t, '#pause .pause-card') };
      t.check(q.ask && q.v === 'hidden', `Rückfrage „überschreiben?“: Pausenkarte bleibt aus (${JSON.stringify(q)})`);
      await t.press('Escape'); await t.wait(200); await t.press('Escape'); await t.wait(250);
      t.check(await cardVis(t, '#pause .pause-card') === 'visible', 'Zwei Esc: Rückfrage und Liste zu, Pausenkarte wieder da');
      // Titelbild
      await t.hw(() => window.__hw.game.save('test')); await t.reload();
      await t.page.click('#btn-load'); await t.wait(300);
      const tv = await cardVis(t, '#splash .splash-inner');
      t.check(tv === 'hidden', `Titelbild → Laden: Knöpfe darunter ausgeblendet (${tv})`);
      await t.shot('titel-laden');
      await t.press('Escape'); await t.wait(300);
      t.check(await cardVis(t, '#splash .splash-inner') === 'visible', 'Esc: Liste zu, Titelbild wieder da');
    },
  },
  {
    name: 'tasten-fusszeile', title: 'Tasten belegen: „Taste für … drücken“ und Tausch-Hinweis stehen in der Fußzeile – nichts springt; „Standard wiederherstellen“ nur, wenn etwas geändert ist; G heißt „Ziel erledigen“',
    async run(t) {
      await t.page.click('#btn-settings'); await t.wait(300);
      await t.page.click('.set-tab[data-t="keys"]'); await t.wait(200);
      const geo = () => t.hw(() => { const k = document.querySelector('.set-key[data-a="heat"] .kb[data-s="0"]').getBoundingClientRect(), f = document.querySelector('#settings .set-foot'), c = document.querySelector('#settings .set-card'), b = document.querySelector('#settings .set-body'); return { y: Math.round(k.top), foot: Math.round(f.getBoundingClientRect().height), card: Math.round(c.getBoundingClientRect().height), body: Math.round(b.getBoundingClientRect().height), ft: f.textContent.replace(/\s+/g, ' ').trim(), reset: !!document.querySelector('#settings .set-act button') }; });
      const same = (a, b) => a.y === b.y && a.foot === b.foot && a.card === b.card && a.body === b.body;
      const lamp = t.page.locator('.set-key[data-a="lamp"] .kb[data-s="0"]');
      await lamp.scrollIntoViewIfNeeded();
      const g0 = await geo(), l0 = await keyList(t);
      t.check(!g0.reset, '„Standard wiederherstellen“ fehlt, solange alles Standard ist (nicht grau)');
      t.check(l0.names.includes('Ziel erledigen') && !l0.names.includes('Ziel bezahlen'), `G heißt „Ziel erledigen“ (${l0.names.filter((n) => /Ziel/.test(n)).join(', ')})`);
      const { ACTIONS } = await import('../../src/keys.js');
      t.check(l0.acts.length === ACTIONS.length, `Im Titelbild (noch kein Spiel) stehen alle Aktionen da (${l0.acts.length} von ${ACTIONS.length})`);
      await lamp.click(); await t.wait(150);
      const g1 = await geo();
      t.check(/Taste für „Taschenlampe“ drücken/.test(g1.ft) && /Taste entfernen/.test(g1.ft), `Fußzeile: „${g1.ft}“`);
      t.check(same(g0, g1), `Beim Belegen springt nichts (Taste y ${g0.y}→${g1.y}, Fußzeile ${g0.foot}→${g1.foot}, Liste ${g0.body}→${g1.body} px)`);
      await t.shot('belegen');
      await t.page.keyboard.press('KeyG'); await t.wait(150);
      const g2 = await geo();
      t.check(/G ist jetzt „Taschenlampe“/.test(g2.ft) && /„Ziel erledigen“ hat jetzt F/.test(g2.ft), `Tausch-Hinweis in der Fußzeile („${g2.ft}“)`);
      t.check(same(g0, g2), `Nach dem Tausch springt nichts (y ${g0.y}→${g2.y}, Fußzeile ${g0.foot}→${g2.foot}, Liste ${g0.body}→${g2.body} px)`);
      t.check(g2.reset, 'Jetzt steht „Standard wiederherstellen“ da');
      await t.shot('getauscht');
      const heat = t.page.locator('.set-key[data-a="heat"] .kb[data-s="0"]');
      await heat.scrollIntoViewIfNeeded();
      const beforeRemove = await geo();
      await heat.click(); await t.wait(150);
      await t.page.click('#settings .set-foot .btn'); await t.wait(150);
      const g3 = await geo();
      t.check(/„Wärmebild“ hat jetzt keine Taste/.test(g3.ft) && same(beforeRemove, g3), `„Taste entfernen“ aus der Fußzeile: Hinweis dort, nichts springt („${g3.ft}“, y ${g3.y})`);
      await t.page.click('#settings .set-act button'); await t.wait(150);
      const g4 = await geo();
      t.check(!g4.reset && /Alle Tasten wie am Anfang/.test(g4.ft), `„Standard wiederherstellen“: alles zurück, Knopf weg („${g4.ft}“)`);
      await t.page.click('.set-key[data-a="map"] .kb[data-s="0"]'); await t.wait(100); await t.page.keyboard.press('Escape'); await t.wait(150);
      const g5 = { ...(await geo()), open: await t.hw(() => window.__hw.ui.settings.isOpen()) };
      t.check(g5.open && !/drücken/.test(g5.ft) && g5.foot === g0.foot && g5.body === g0.body, `Esc beim Belegen bricht nur das Belegen ab (offen ${g5.open}, „${g5.ft}“)`); // y nicht: der Klick auf „Karte“ hat die Liste gescrollt
    },
  },
  {
    name: 'tasten-freigeschaltet', title: 'Aus der Pause: Tastenliste und Hilfe-Steuerung zeigen nur Freigeschaltetes (Tempo-Stufen wie die Knöpfe); Reiter „Sprache“ fehlt bei nur einer Sprache',
    async run(t) {
      await t.newGame('normal'); await play3(t);
      t.check(await openPause(t), 'Esc öffnet die Pause');
      await t.page.click('#pause-settings'); await t.wait(250);
      const tabs = await t.hw(() => [...document.querySelectorAll('#settings .set-tab')].map((b) => b.dataset.t));
      t.check(!tabs.includes('lang') && tabs.length === 5, `Reiter „Sprache“ fehlt, solange es nur Deutsch gibt (${tabs.join(', ')})`);
      await t.page.click('.set-tab[data-t="keys"]'); await t.wait(150);
      const a = await keyList(t);
      t.check(['fwd', 'back', 'left', 'right', 'sprint', 'use'].every((x) => a.acts.includes(x)), `Laufen und Benutzen stehen da (${a.acts.join(', ')})`);
      const later = ['heat', 'market', 'map', 'skills', 'company', 'ranking', 'phone', 'build', 'speed', 'halt', 'sp1', 'sp2', 'sp6', 'rotate', 'drop', 'goal'];
      t.check(later.every((x) => !a.acts.includes(x)), `Noch nicht Freigeschaltetes fehlt (da: ${a.acts.filter((x) => later.includes(x)).join(', ') || '–'})`);
      t.check(!a.reset, 'Kein „Standard wiederherstellen“ (alles Standard)');
      await t.shot('tasten-anfang');
      await t.press('Escape'); await t.wait(250);
      await t.page.click('#pause-help'); await t.wait(250);
      const h0 = await t.hw(() => { const b = document.querySelector('#hilfe .hl-body'), c = b.querySelector('.hl-ctl'); return { first: b.firstElementChild?.className, txt: c?.textContent.replace(/\s+/g, ' ') || '' }; });
      t.check(h0.first === 'hl-ctl' && /Steuerung/.test(h0.txt) && /WASD\s?Laufen/.test(h0.txt.replace(/ /g, '')) && /E ?Benutzen/.test(h0.txt) && /Esc ?Menü/.test(h0.txt), `Hilfe am Anfang nicht leer: oben „Steuerung“ mit der Belegung („${h0.txt}“)`);
      t.check(!/Börse|Shop|Karte|Wärmebild|Vorspulen|Handy/.test(h0.txt), 'Steuerung zeigt noch nichts, was es noch nicht gibt');
      await t.shot('hilfe-anfang');
      await t.press('Escape'); await t.wait(250); await t.press('Escape'); await t.wait(400);
      t.note('Freischalten per window.__hw: Shop, Börse, Wärmebild, Zeitraffer (wie nach dem ersten laufenden PC).');
      await t.hw(() => { const { game: g, ui } = window.__hw; for (const f of ['build', 'market', 'heat', 'speed2']) g.s.feat[f] ||= 1; ui.speedBar(); ui.dock(); });
      t.check(await openPause(t), 'Esc öffnet die Pause wieder');
      await t.page.click('#pause-settings'); await t.wait(250);
      await t.page.click('.set-tab[data-t="keys"]'); await t.wait(150);
      const b = await keyList(t), mx = await t.hw(() => window.__hw.ui.speedMax());
      const now = ['build', 'market', 'heat', 'speed', 'halt', ...Array.from({ length: mx }, (_, i) => 'sp' + (i + 1))];
      t.check(now.every((x) => b.acts.includes(x)), `Jetzt da: Shop, Börse, Wärmebild, Tempo bis Stufe ${mx} (${b.acts.filter((x) => now.includes(x)).join(', ')})`);
      t.check(!['sp6', 'map', 'skills', 'company', 'phone'].some((x) => b.acts.includes(x)), `Weiter nicht da: 8 Tage/s, Karte, Fähigkeiten, Bude, Handy (${b.acts.join(', ')})`);
      await t.shot('tasten-spaeter');
      await t.press('Escape'); await t.wait(250);
      await t.page.click('#pause-help'); await t.wait(250);
      const h1 = await t.hw(() => document.querySelector('#hilfe .hl-ctl')?.textContent.replace(/\s+/g, ' ') || '');
      t.check(/B ?Shop/.test(h1) && /M ?Börse/.test(h1) && /I ?Wärmebild/.test(h1) && /Leertaste ?Vorspulen/.test(h1) && !/Karte|Fähigkeiten/.test(h1), `Hilfe-Steuerung zieht mit („${h1}“)`);
    },
  },
  {
    name: 'laden-liste-autosave', title: 'Laden-Liste: „Autosave von Platz 1“ statt zweimal „Autosave“, keine freien Plätze (Speichern zeigt sie weiter); im Titelbild genauso',
    async run(t) {
      await t.newGame('normal'); await play3(t);
      t.note('Abkürzung: zwei Autosaves per game.save() (Uhr des Speichers 2 Minuten vorgestellt, damit die Rotation weiterzählt), Geld dazwischen geändert.');
      await t.hw(() => { const { game: g, store } = window.__hw; g.save('zeit'); g.s.cash += 50; const n0 = store.now; store.now = () => Date.now() + 120000; g.save('zeit'); store.now = n0; });
      const rows = () => t.hw(() => ({ rows: [...document.querySelectorAll('#svwin .sv-row')].map((e) => ({ n: e.dataset.name, t: e.querySelector('.sv-t b').textContent, i: e.querySelector('.sv-i').textContent })), secs: [...document.querySelectorAll('#svwin .sv-sec')].map((e) => e.textContent) }));
      t.check(await openPause(t), 'Esc öffnet die Pause');
      await t.page.click('#pause-load'); await t.wait(300);
      const r = await rows(), autos = r.rows.filter((x) => /^auto/.test(x.n));
      t.check(!r.rows.some((x) => x.i === 'Frei' || /^slot[23]$/.test(x.n)), `Laden: keine freien Plätze (${r.rows.map((x) => x.n).join(', ')})`);
      t.check(autos.length === 2 && autos.every((x) => x.t === 'Autosave von Platz 1'), `Autosaves sagen, von welchem Platz („${autos.map((x) => x.t).join('“, „')}“)`);
      t.check(r.secs.join('|') === 'Spielstände|Autosaves', `Abschnitte (${r.secs.join(' | ')})`);
      await t.shot('laden');
      await t.press('Escape'); await t.wait(250);
      await t.page.click('#pause-save'); await t.wait(300);
      const s = await rows();
      t.check(s.rows.filter((x) => x.i === 'Frei').length === 2, `Speichern zeigt die freien Plätze weiter (${s.rows.map((x) => `${x.n}:${x.i}`).join(', ')})`);
      await t.press('Escape'); await t.wait(250);
      await t.reload();
      await t.page.click('#btn-load'); await t.wait(300);
      const tr = await rows(), ta = tr.rows.filter((x) => /^auto/.test(x.n));
      t.check(!tr.rows.some((x) => x.i === 'Frei') && ta.length === 2 && ta.every((x) => x.t === 'Autosave von Platz 1'), `Titelbild → Laden genauso (${tr.rows.map((x) => `${x.n}:${x.t}`).join(', ')})`);
      await t.press('Escape'); await t.wait(250);
      await t.page.click('#btn-new'); await t.wait(300);
      const nw = await rows();
      t.check(nw.rows.filter((x) => x.i === 'Frei').length === 2, 'Neues Spiel → Platzwahl zeigt die freien Plätze');
    },
  },
  {
    name: 'vollbild-esc-taste', title: 'Browser-Vollbild: Esc wird per Keyboard Lock eine Spieltaste (beim Verlassen wieder frei); kommt Esc bei gefangener Maus an, pausiert es genau einmal',
    async run(t) {
      const has = await t.hw(() => { const kb = navigator.keyboard; if (!kb) return false; window.__kl = []; kb.lock = (k) => { window.__kl.push(['lock', [...(k || [])]]); return Promise.resolve(); }; kb.unlock = () => { window.__kl.push(['unlock']); }; return true; });
      t.note('navigator.keyboard.lock/unlock mitgeschrieben (headless gibt es keinen echten Keyboard Lock).');
      await t.page.click('#btn-settings'); await t.wait(300);
      const tg = await t.hw(() => [...document.querySelectorAll('#settings .set-row')].find((r) => /Vollbild/.test(r.textContent))?.querySelector('.set-tg') ? true : false);
      t.check(tg, 'Schalter „Vollbild“ da');
      await t.page.locator('#settings .set-row', { hasText: 'Vollbild' }).locator('.set-tg').click(); await t.wait(700);
      const on = await t.hw(() => ({ fs: !!document.fullscreenElement, kl: window.__kl || [] }));
      if (!has) t.note('Kein navigator.keyboard in diesem Browser: Keyboard Lock nicht prüfbar (das Spiel läuft dann wie bisher).');
      else if (!on.fs) t.note('Headless ging kein Vollbild auf – Keyboard Lock nicht prüfbar.');
      else t.check(on.kl.some((x) => x[0] === 'lock' && x[1].join() === 'Escape'), `Im Vollbild: keyboard.lock(['Escape']) (${JSON.stringify(on.kl)})`);
      if (on.fs) {
        await t.page.locator('#settings .set-row', { hasText: 'Vollbild' }).locator('.set-tg').click(); await t.wait(700);
        const off = await t.hw(() => ({ fs: !!document.fullscreenElement, kl: window.__kl || [] }));
        t.check(!off.fs && (!has || off.kl.some((x) => x[0] === 'unlock')), `Vollbild aus: keyboard.unlock() (${JSON.stringify(off.kl)})`);
      }
      await t.press('Escape'); await t.wait(250);
      // Im Spiel: Maus gefangen, Esc kommt trotzdem an (so liefert Chrome es mit Keyboard Lock) → Maus frei und Pause, genau einmal
      await t.newGame('normal'); await play3(t);
      await clickGame(t);
      const l0 = await t.hw(() => !!document.pointerLockElement);
      if (!l0) { t.note('Maus ließ sich nicht fangen (PLAYTEST_NOLOCK?) – Teil übersprungen.'); return; }
      t.note('Esc per dispatchEvent bei gefangener Maus (Nachbildung von Chrome mit Keyboard Lock: die Seite bekommt das Esc, die Maus bleibt gefangen).');
      await t.hw(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true })));
      await t.wait(150); await t.advance(50);
      await t.hw(() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', code: 'Escape', bubbles: true })));
      await t.wait(400); await t.advance(50);
      const p = await t.hw(() => ({ paused: !!window.__hw.ui.paused, lock: !!document.pointerLockElement, mode: window.__hw.world.mode }));
      t.check(p.paused && !p.lock, `Esc bei gefangener Maus: Pause auf, Maus frei (${JSON.stringify(p)})`);
      await t.press('Escape'); await t.wait(450); await t.advance(50);
      t.check(!(await t.hw(() => window.__hw.ui.paused)), 'Nächstes Esc: weiterspielen');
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
        return { drawn: sc.drawn || {}, bar: px(0.003, 0.01), body: px(0.5, 0.6), day: g.s.day };
      });
      // im Sitzen, im selben Frame: Textur neu zeichnen (sonst ruht sie, solange die echte Seite darüber liegt) und mit der echten Reiterleiste vergleichen
      const same = async () => t.hw(() => {
        const { world: w } = window.__hw, sc = w.room.screens.find((x) => x.kind === 'pc' && x.mesh); sc.sig = ''; w.drawScreens();
        const tabs = [...document.querySelectorAll('#mon3d .mkb-tab')].map((b) => b.querySelector('span').textContent + (b.querySelector('.mkb-n') ? ` (${b.querySelector('.mkb-n').textContent})` : '')).join(' | ');
        const badges = [...document.querySelectorAll('#mon3d .mkb-tab .mkb-n')].map((e) => e.textContent), texts = sc.drawn?.texts || [];
        return { tex: sc.drawn?.tabs || '', dom: tabs, badgesDrawn: badges.filter(Boolean).every((x) => texts.includes(x)), tab: sc.drawn?.tab, domTab: document.querySelector('#mon3d .mkb-tab.on span')?.textContent || '' };
      });
      const d = await t.hw(() => {
        const { world: w } = window.__hw, P = w.player, m = w.room.screens.find((x) => x.kind === 'pc' && x.mesh).mesh, V = m.position.constructor; m.updateWorldMatrix(true, false);
        const c = new V().setFromMatrixPosition(m.matrixWorld), n = new V(0, 0, 1).transformDirection(m.matrixWorld); n.y = 0; n.normalize();
        P.pos.x = c.x + n.x * 1.5; P.pos.z = c.z + n.z * 1.5; const dx = c.x - P.pos.x, dz = c.z - P.pos.z; P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(c.y - (P.pos.y + P.eye), Math.hypot(dx, dz)); P.apply(); w.screensDirty = true;
        return +Math.hypot(dx, dz).toFixed(2);
      });
      await t.advance(1200);
      const a = await tex(), barColor = await monitorBarRgb(t);
      await t.shot('zimmer');
      const txt = (a.drawn.texts || []).join(' | ');
      t.check(sameRgb(a.bar, barColor), `Monitor-Textur oben: Reiterleiste wie am PC (Pixel ${a.bar}, erwartet ${barColor}, Abstand ${d} m)`);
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
      t.check(a.drawn.tab === b.tab, `Gleiche Seite (Zimmer „${a.drawn.tab}“, sitzend „${b.tab}“)`); // auch Shop und Konto werden gemalt
      if (b.tab === 'Börse' && a.day === b.day) t.check(a.drawn.px === b.px && a.drawn.have === b.have && a.drawn.rate === b.rate, `Gleiche Zahlen (Kurs ${a.drawn.px} / ${b.px}, Bestand ${a.drawn.have} / ${b.have}, Ertrag ${a.drawn.rate} / ${b.rate})`);
      else if (b.tab === 'Nachrichten') t.check(a.drawn.chats === b.chats, `Gleich viele Chats (${a.drawn.chats} / ${b.chats})`);
      else t.note(`Zahlen nicht verglichen (Tag ${a.day} → ${b.day}, Reiter ${b.tab})`);
      // Teil 2: Börse auswählen und aus dem Zimmer mit dem zuletzt benutzten Reiter vergleichen.
      t.note('Abkürzung: alle Nachrichten per window.__hw als gelesen markiert; Börse wird über den Reiter geöffnet.');
      await t.hw(() => { const { game: g } = window.__hw; for (const m of g.s.messages || []) m.read = true; g.grant('market'); });
      const market = t.page.locator('#mon3d .mkb-tab[data-program="market"]');
      await market.click();
      const lastTab = (await market.locator('span').innerText()).trim();
      t.check(await market.getAttribute('aria-pressed') === 'true', 'Börse ist vor dem Aufstehen aktiv');
      await t.press('Escape'); await t.advance(1600);
      await t.hw(() => { const w = window.__hw.world, P = w.player, m = w.room.screens.find((x) => x.kind === 'pc' && x.mesh).mesh, V = m.position.constructor, c = new V().setFromMatrixPosition(m.matrixWorld), n = new V(0, 0, 1).transformDirection(m.matrixWorld); n.y = 0; n.normalize(); P.pos.x = c.x + n.x * 1.5; P.pos.z = c.z + n.z * 1.5; const dx = c.x - P.pos.x, dz = c.z - P.pos.z; P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(c.y - (P.pos.y + P.eye), Math.hypot(dx, dz)); P.apply(); w.screensDirty = true; });
      await t.advance(800);
      const c = await tex(), ctxt = (c.drawn.texts || []).join(' | ');
      t.check(sameRgb(c.bar, barColor) && !!c.drawn.tab, `Nach dem Aufstehen wieder die Seite auf dem Monitor („${c.drawn.tab}“)`);
      await t.shot('zimmer-boerse');
      await t.hw(() => { const sc = window.__hw.world.room.screens.find((x) => x.kind === 'pc' && x.mesh), im = document.createElement('img'); im.id = 'pt-tex'; im.src = sc.canvas.toDataURL(); im.style.cssText = 'position:fixed;inset:0;margin:auto;width:96vw;z-index:99999;background:#000'; document.body.append(im); });
      await t.advance(100); await t.shot('textur-boerse'); await t.hw(() => document.getElementById('pt-tex')?.remove());
      await t.hw(() => { const { ui, world: w } = window.__hw; ui.useProp(w.room.props.find((p) => p.label === 'PC-Monitor')); });
      await t.advance(1800);
      if (await market.getAttribute('aria-pressed') !== 'true') await market.click();
      const e = await t.hw(() => { const q = (s, i = 0) => document.querySelectorAll(s)[i]?.textContent || ''; return { tab: q('#mon3d .mkb-tab.on span'), px: q('#mon3d .mkb-mk .mkp-px'), have: q('#mon3d .mkp-fact b'), rate: q('#mon3d .mkp-fact b', 1), day: window.__hw.game.s.day }; });
      await t.shot('sitzend-boerse');
      const s2 = await same();
      t.check(s2.tex === s2.dom && s2.badgesDrawn && s2.tab === s2.domTab, `Börse: Reiterleiste mit Zählern im selben Frame gleich (Textur „${s2.tex}“, sitzend „${s2.dom}“)`);
      if (c.drawn.tabs !== s2.dom) t.note(`Vor dem Hinsetzen stand „${c.drawn.tabs}“ auf dem Monitor – das Hinsetzen selbst ändert die Reiter (Anlernen, neue Nachricht)`);
      t.check(c.drawn.tab === lastTab, `Nach dem Aufstehen bleibt der letzte PC-Reiter sichtbar („${lastTab}“ → „${c.drawn.tab}“)`);
      const near = (x, y) => Math.abs(num3(x) - num3(y)) <= Math.max(num3(x), num3(y)) * 0.05; // Bestand tickt beim Schürfen weiter (zwischen den Bildern vergehen ein paar Sekunden)
      if (c.day === e.day) t.check(e.tab === 'Börse' && c.drawn.px === e.px && near(c.drawn.have, e.have) && c.drawn.rate === e.rate && ctxt.includes(c.drawn.px) && ctxt.includes(c.drawn.have) && ctxt.includes(c.drawn.rate), `Börse: gleiche Zahlen auf der Textur (Kurs ${c.drawn.px} / ${e.px}, Bestand ${c.drawn.have} / ${e.have}, Ertrag ${c.drawn.rate} / ${e.rate})`);
      else t.note(`Börse nicht verglichen (Tag ${c.day} → ${e.day}, Reiter ${e.tab})`);
      await t.press('Escape'); await t.advance(1600);
      const f = await t.hw(() => { const { world: w, ui } = window.__hw, sc = w.room.screens.find((x) => x.kind === 'pc' && x.mesh); w.drawScreens(); const mk = ui.mk, tabs = mk.tabs('pc', w.room.props.find((p) => p.label === 'PC-Monitor')), bar = document.createElement('div'); bar.innerHTML = mk.tabHtml(tabs, '').join(''); return { tex: sc.drawn?.tabs || '', exp: [...bar.querySelectorAll('.mkb-tab')].map((b) => b.querySelector('span').textContent + (b.querySelector('.mkb-n') ? ` (${b.querySelector('.mkb-n').textContent})` : '')).join(' | ') }; });
      t.check(f.tex === f.exp, `Nach dem Aufstehen: Monitor-Reiter wie renderTabs (Textur „${f.tex}“, erwartet „${f.exp}“)`);
    },
  },
);

// ---------- Tipps beim ersten Mal, Hilfe in der Pause, HUD-Erklärungen, Aufträge (ui/tipps.js, ui/jobs.js) ----------
// Je nach Prüfung auf die erste Grafikkarte warten oder das Anlernen bis zum Verkauf abschließen.
const tippStart = (t, { tempo = false, verkauft = false } = {}) => t.hw(({ tempo, verkauft }) => {
  const { game: g, ui } = window.__hw, s = g.s;
  g.readLetter('deniz'); g.readLetter('papa'); for (const k of Object.keys(s.loose || {})) g.pickUp(k); const o = g.facObjects('kinder').find((x) => x.type === 'tower'); for (const k of [...s.inv]) g.installLoose(o.uid, k); g.startMining(o.uid);
  g.nachrichtenLesen(s.messages.filter(m => m.id === 'm0' || m.id === 'm0b')); g.learned('market');
  const gpu = g.partList('gpu').filter(p => g.available(p)).sort((a, b) => g.itemPrice(a) - g.itemPrice(b))[0];
  let sold = 0;
  if (verkauft) {
    g.buyPart(gpu.id, 1); g.installPart(o.uid, gpu.id); g.startLearn('abluft');
    g.advanceDay(); g.advanceDay(); sold = g.sell('BTC', 1);
  } else {
    g.orderPart(gpu.id, 1);
  }
  if (tempo && !g.has('speed2')) g.introduce('speed2');
  ui.goals();
  return { step: g.schritt()?.id ?? null, orders: s.orders.length, max: ui.speedMax(), sold };
}, { tempo, verkauft });
const tipCard = (t) => t.hw(() => { const c = document.querySelector('#tipcard:not(.out)'); return c ? { id: c.dataset.tip, html: c.querySelector('.tc-b').innerHTML, vis: getComputedStyle(c).visibility, r: c.getBoundingClientRect().toJSON() } : null; });
const escState = (t) => t.hw(() => ({ paused: !!window.__hw.ui.paused, lock: !!document.pointerLockElement, card: !!document.querySelector('#tipcard:not(.out)'), mode: window.__hw.world.mode }));
const clickGame = async (t) => { await t.page.mouse.click(683, 380); await t.wait(150); await t.advance(50); };
// Pause öffnen wie ein Spieler (Esc); steht noch etwas davor (Brief, Lektionskarte), schließt das erste Esc das – dann noch einmal
const openPause = async (t) => { for (let i = 0; i < 3; i++) { if (await t.hw(() => !!window.__hw.ui.paused)) return true; await t.page.keyboard.press('Escape'); await t.wait(450); await t.advance(50); } return t.hw(() => !!window.__hw.ui.paused); };

UI_SCENARIOS.push(
  {
    name: 'tipp-vorspulen', title: 'Leertaste spult mit sichtbarem Warteziel bis zur Paketlieferung um 07:00 vor',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: Briefe, Teile, PC an, Grafikkarte bestellt und Vorspulen per window.__hw freigeschaltet.');
      const st = await tippStart(t, { tempo: true });
      t.check(st.orders === 1 && st.max === 3, `Erste Lieferung ausstehend, Vorspulen verfügbar (${JSON.stringify(st)})`);
      await clickGame(t); await t.press('Space');
      const sp = await t.hw(() => {
        const { game, ui } = window.__hw, s = game.s, band = document.getElementById('wait-band');
        return { speed: s.speed, run: ui.spultVor(), due: s.orders[0]?.due,
          sichtbar: band.getClientRects().length > 0 && getComputedStyle(band).visibility === 'visible',
          ziel: band.querySelector('b + span')?.textContent, taste: band.querySelector('kbd')?.textContent };
      });
      t.check(sp.speed === 3 && sp.run, `Leertaste startet Vorspulen auf Stufe 3 (${JSON.stringify(sp)})`);
      t.check(sp.sichtbar && /bis das Paket kommt \(morgen früh\)/.test(sp.ziel) && sp.taste === 'Leertaste', `Warteband zeigt Paketlieferung und Stopptaste (${sp.ziel}, ${sp.taste})`);
      await t.shot('warteband');
      await t.advance(32000); // Stufe 3 schafft die höchstens 31 Spielstunden bis morgen um sieben.
      const ende = await t.hw(() => {
        const { game, ui } = window.__hw, s = game.s;
        return { day: s.day, minuten: Math.floor(s.frac * 1440 + 1e-6), speed: s.speed, pakete: s.parcels.length,
          run: ui.spultVor(), bandAus: document.getElementById('wait-band').classList.contains('hidden'),
          toast: [...document.querySelectorAll('#toasts .toast')].some(e => e.textContent.trim() === 'Paket ist da') };
      });
      t.check(ende.day === sp.due && ende.minuten === 420 && ende.pakete === 1, `Paket am Liefertag um 07:00 da (${JSON.stringify(ende)})`);
      t.check(!ende.run && ende.speed === 1 && ende.bandAus && ende.toast, `Automatisch zurück auf Stufe 1 mit „Paket ist da“ (${JSON.stringify(ende)})`);
      t.check((await tipCard(t))?.id !== 'vorspulen', 'Beim Vorspulen bis zur Lieferung erscheint keine Tempo-Tippkarte');
      // Umbelegen über die Einstellungen: Die neue Taste steht am Vorspulknopf.
      if (await openPause(t)) {
        await t.page.click('#pause-settings'); await t.wait(200);
        await t.page.click('.set-tab[data-t="keys"]'); await t.wait(150);
        await t.page.click('.set-key[data-a="speed"] .kb[data-s="0"]'); await t.wait(100);
        await t.page.keyboard.press('KeyU'); await t.wait(150);
        await t.page.keyboard.press('Escape'); await t.wait(150); await t.page.keyboard.press('Escape'); await t.wait(400); await t.advance(50);
        const taste = await t.hw(() => document.querySelector('#speed [aria-label="Vorspulen"] kbd')?.textContent);
        t.check(taste === 'U', `Nach dem Umbelegen steht U am Vorspulknopf (${taste})`);
      } else t.check(false, 'Pause ging nicht auf – Umbelegen nicht geprüft');
    },
  },
  {
    name: 'tipp-esc', title: 'Tipp-Karte: Esc schließt erst die Karte, dann kommt die Pause – mit gefangener und mit freier Maus; Fenster gehen vor',
    async run(t) {
      await t.newGame('normal');
      await tippStart(t, { verkauft: true });
      t.note('Anlernen bis zum ersten Verkauf per window.__hw. Tipp-Karte per ui.tipps.show(), sonst echte Tasten und Mausfang-Nachbildung (lib.mjs).');
      // a) Maus gefangen: Chrome schluckt Esc, gibt nur die Maus frei → die Karte geht zu, keine Pause
      await clickGame(t);
      let s0 = await escState(t); t.check(s0.lock, 'Vorher: Maus gefangen');
      await t.hw(() => window.__hw.ui.tipps.show('vorspulen')); await t.wait(400); await t.advance(50);
      t.check((await tipCard(t))?.id === 'vorspulen', 'Vorspul-Tipp ist geöffnet');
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
      const w = await t.hw(() => { const card = document.getElementById('tipcard'); return { open: !!window.__hw.ui.mk?.where || window.__hw.ui.anyPanelOpen(), vis: card && getComputedStyle(card).visibility }; });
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
      t.note('Abkürzung: Anlernen bis zum ersten Verkauf per window.__hw. Danach auf eine weitere Bestellung warten, damit der Vorspul-Tipp fällig wird.');
      await tippStart(t, { verkauft: true });
      t.check(await openPause(t), 'Esc öffnet die Pause');
      await t.page.click('#pause-settings'); await t.wait(200); await t.page.click('.set-tab[data-t="game"]'); await t.wait(150);
      const row = await t.hw(() => { const r = [...document.querySelectorAll('#settings .set-row')].find((x) => /Tipps/.test(x.querySelector('b')?.textContent || '')); return r ? { txt: r.textContent.replace(/\s+/g, ' ').trim(), on: r.querySelector('.set-tg')?.classList.contains('on') } : null; });
      t.check(!!row && row.on, `Einstellungen → Spiel: Schalter „Tipps“, an („${row?.txt || 'fehlt'}“)`);
      await t.shot('einstellungen');
      await t.hw(() => [...document.querySelectorAll('#settings .set-row')].find((x) => /Tipps/.test(x.querySelector('b')?.textContent || ''))?.querySelector('.set-tg')?.click());
      const off = await t.hw(() => ({ on: window.__hw.ui.tipps.on(), file: localStorage.getItem('hashwerk_f_tipps') }));
      t.check(!off.on && /"off":true/.test(off.file || ''), `Ausgeschaltet und fürs Gerät gemerkt (Datei: ${off.file})`);
      await t.page.keyboard.press('Escape'); await t.wait(150); await t.page.keyboard.press('Escape'); await t.wait(400); await t.advance(50);
      await t.hw(() => { const { game: g, ui } = window.__hw; g.orderPart('rhd5770', 1); ui.setSpeed(1); });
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
      const ctl = await t.hw(() => { const b = document.querySelector('#hilfe .hl-body'); return { first: b.firstElementChild?.className, txt: b.querySelector('.hl-ctl')?.textContent.replace(/\s+/g, ' ') || '' }; });
      t.check(ctl.first === 'hl-ctl' && /^Steuerung/.test(ctl.txt) && /Benutzen/.test(ctl.txt), `Oben immer „Steuerung“ mit der Belegung („${ctl.txt.slice(0, 90)}“)`);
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
        const rows = [...document.querySelectorAll('#jobrows .jobrow')].map((e) => ({ id: e.dataset.job, txt: e.textContent.replace(/\s+/g, ' ').trim(), w: parseFloat(e.querySelector('.jr-bar i')?.style.width) }));
        const g0 = document.querySelector('#goals .goal'), jr = document.getElementById('jobrows');
        return { rows, more: [...jr?.querySelectorAll('.jr-more') || []].map(e => e.innerText.trim()), order: !!g0 && !!jr && (g0.compareDocumentPosition(jr) & 4) > 0 };
      }, JOBS);
      t.check(r.rows.length === 2 && r.more.join(' ') === '+1', `Drei gültige Aufträge, zwei Zeilen und +1 (${r.rows.length}, ${r.more.join(' ')})`);
      t.check(r.order, 'Zeilen stehen unter dem Ziel');
      const r1 = r.rows.find((x) => x.id === 'j1'), r2 = r.rows.find((x) => x.id === 'j2');
      t.check(/Herr Krause/.test(r1?.txt) && /Keller warm halten/.test(r1?.txt) && /2 \/ 5 Tage/.test(r1?.txt) && /noch 3 Tage/.test(r1?.txt) && r1?.w === 40, `Zeile 1 = jobs()[0] („${r1?.txt}“, Balken ${r1?.w})`);
      t.check(/noch 1 Tag\b/.test(r2?.txt) && r2?.w === 75, `Zeile 2: „noch 1 Tag“, 75 % („${r2?.txt}“)`);
      await t.advance(1100); await t.wait(1100);
      const keep = await t.hw(() => ({ rows: document.querySelectorAll('#jobrows .jobrow').length, more: document.querySelector('#jobrows .jr-more')?.innerText.trim() }));
      t.check(keep.rows === 2 && keep.more === '+1', `Zwei Zeilen und +1 bleiben nach dem Sekunden-Takt stehen (${JSON.stringify(keep)})`);
      await t.shot('zeilen');
      // Logbuch
      const lb = await t.hw(() => { const { ui } = window.__hw; ui.ranking('jobs'); const tabs = [...document.querySelectorAll('.lb-tab')].map((e) => e.textContent.trim()), cards = [...document.querySelectorAll('.lb-jobs .jobcard')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()); return { tabs, cards, on: document.querySelector('.lb-tab.on')?.textContent.trim() }; });
      t.check(/^Aufträge/.test(lb.tabs[0] || '') && /^Aufträge/.test(lb.on || ''), `Logbuch: Reiter „Aufträge“ vorne und offen (${lb.tabs.join(' | ')})`);
      t.check(lb.cards.length === 3 && /Belohnung: 50(,00)? \$/.test(lb.cards[0]) && /Belohnung: Grafikkarte/.test(lb.cards[1]) && /von Herr Krause/.test(lb.cards[0]), `Karten mit Absender und Belohnung (${lb.cards.join(' / ')})`);
      const third = await t.hw(() => {
        const card = document.querySelector('.lb-jobs .jobcard[data-job="j3"]');
        return { width: parseFloat(card?.querySelector('.jc-bar i')?.style.width), date: !!card?.querySelector('.jc-d'), text: card?.innerText };
      });
      t.check(third.width === 100 && !third.date && /Ohne Absender/.test(third.text),
        `Dritter Auftrag im Logbuch: Fortschritt auf 100 % gedeckelt, ohne Frist keine Tage („${third.text}“)`);
      await t.shot('logbuch');
      const none = await t.hw(() => { const { game: g, ui } = window.__hw; ui.resume(); g.jobs = () => []; ui.goals(); const rows = document.querySelectorAll('#jobrows').length; ui.ranking('jobs'); const tabs = [...document.querySelectorAll('.lb-tab')].map((e) => e.textContent.trim()); ui.resume(); delete g.jobs; ui.goals(); return { rows, tabs, after: document.querySelectorAll('#jobrows').length }; });
      t.check(!none.rows && !none.tabs.some((x) => /Aufträge/.test(x)) && /Rangliste/.test(none.tabs[0]), `Ohne Aufträge: keine Zeilen, kein Reiter (${none.tabs.join(' | ')})`);
      t.check(!none.after, 'Ohne jobs() (Simulation noch ohne Aufträge): nichts, kein Fehler');
    },
  },
  {
    name: 'hud-tooltip', title: 'Maus auf die Zahlen oben: Kostenaufschlüsselung und keine doppelten Browser-Tooltips',
    async run(t) {
      await t.newGame('normal');
      await tippStart(t, { tempo: true }); await t.hw(() => { const s = window.__hw.game.s; for (const k of ['vorspulen', 'zahlen', 'nacht', 'abrechnung']) s.tipps.seen[k] = s.day; });
      await t.advance(400); await t.press('KeyM'); await t.wait(300); await t.advance(100);
      const out = {};
      for (const id of ['st-cash', 'st-profit', 'st-wallet', 'st-btc', 'date']) {
        const vis = await t.hw((i) => { const e = document.getElementById(i); return !!e && e.style.display !== 'none' && e.getBoundingClientRect().width > 0; }, id);
        if (!vis) { t.note(`#${id} gerade nicht zu sehen – übersprungen`); continue; }
        await t.page.hover('#' + id); await t.wait(150);
        out[id] = await t.hw(() => { const b = document.getElementById('hudtip'); return b && !b.classList.contains('hidden') ? { h: b.querySelector('.ht-h')?.textContent, txt: b.textContent.replace(/\s+/g, ' '), r: b.getBoundingClientRect().toJSON(), sum: b.querySelector('.ht-r.sum b')?.textContent, zeitTaste: b.querySelector('.ht-keys kbd')?.textContent } : null; });
        t.check(!!out[id]?.h, `#${id}: Erklärung erscheint („${out[id]?.h || 'nichts'}“)`);
        if (out[id]) t.check(out[id].r.left >= 0 && out[id].r.right <= 1366 && out[id].r.bottom <= 768, `#${id}: Erklärung ganz im Bild`);
        if (id === 'st-profit' && out[id]) await t.shot('gewinn');
      }
      if (out['st-profit']) t.check(!!out['st-profit'].sum && /Miete/.test(out['st-profit'].txt) && /Geschürft/.test(out['st-profit'].txt), 'Der Tooltip zeigt Miete, Ertrag und den Netto-Gewinn');
      if (out.date) t.check(out.date.zeitTaste === 'Leertaste' && /Vorspulen/.test(out.date.txt), `Datum: nennt Vorspulen und die Leertaste („${out.date.txt}“)`);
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
      t.note('Anlernen bis zum ersten Verkauf per window.__hw, ein Auftrag über game.jobs().');
      await tippStart(t, { verkauft: true }); await t.hw(() => { const { game: g, ui } = window.__hw, s = g.s; for (const k of ['zahlen', 'nacht', 'abrechnung', 'auftraege']) s.tipps.seen[k] = s.day; g.jobs = () => [{ id: 'a', from: 'Herr Krause', title: 'Keller warm halten', progress: 0.4, progressText: '2 / 5 Tage', daysLeft: 3, reward: 50 }]; ui.goals(); });
      await t.page.mouse.click(960, 520); await t.wait(150); await t.advance(50);
      await t.hw(() => window.__hw.ui.tipps.show('vorspulen')); await t.advance(300);
      const c = await t.hw(() => { const card = document.getElementById('tipcard'); if (!card) return null; const a = card.getBoundingClientRect(), hit = []; for (const s of ['#goals', '#jobrows', '#sites', '#st-wallet', '#featcards .featcard', '#keys']) for (const e of document.querySelectorAll(s)) { const b = e.getBoundingClientRect(); if (!b.width || getComputedStyle(e).visibility === 'hidden') continue; if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) hit.push(s); } return { hit, r: a.toJSON() }; });
      t.check(c && !c.hit.length, `Karte deckt nichts zu (${c ? c.hit.join(', ') || 'frei' : 'Karte fehlt'})`);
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

// Menü-Überarbeitung B (07.12.): Ging im echten Chrome die Grafik verloren (Treiber-Reset, Standby), wurde das Bild weiß, das HUD lief weiter, keine Meldung.
// Ohne WebGL stand beim Start nur eine rohe englische Zeile da („Error creating WebGL context“).
const glClock = () => { const { game: g, store } = window.__hw, s = g.s, e = store.cur ? store.entry(store.cur) : null; return { day: s.day, frac: s.frac, cash: s.cash, speed: s.speed, saved: e ? { day: e.day, cash: e.cash, at: e.savedAt } : null, cur: store.cur }; };
const glCard = () => { const el = document.getElementById('gfxlost'), b = el?.querySelector('.gl-go'); if (!el || el.classList.contains('hidden')) return null; const r = b.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { text: el.innerText.replace(/\s+/g, ' ').trim(), onTop: !!top?.closest('#gfxlost'), focus: document.activeElement === b, pause: !document.getElementById('pause').classList.contains('hidden'), paused: !!window.__hw.ui.paused, lock: !!document.pointerLockElement }; };
const glLose = (t) => t.hw(() => { const gl = window.__hw.world.renderer.getContext(); window.__hwGlExt = gl.getExtension('WEBGL_lose_context'); window.__hwGlT0 = Date.now(); window.__hwGlExt.loseContext(); return !!window.__hwGlExt; });
const glWaitCard = (t) => t.page.waitForFunction(() => !!document.querySelector('#gfxlost:not(.hidden)'), null, { timeout: 15000 }).then(() => true, () => false);
UI_SCENARIOS.push({
  name: 'grafik-verlust', title: 'Grafik weg (WebGL-Kontext verloren): Karte über allem, Spiel steht, Stand gesichert, Esc ändert nichts; „Grafik neu starten“ und Wiederherstellen laden genau diesen Stand',
  async run(t) {
    await t.newGame('normal');
    t.note('Abkürzung: erster PC per window.__hw eingebaut und gestartet, Tempo 3 (1 h/s) freigeschaltet. Der Verlust kommt über WEBGL_lose_context – so meldet der Browser auch einen Treiber-Reset.');
    await t.hw(startPc2);
    await t.hw(() => { const { game: g, ui } = window.__hw, s = g.s; s.feat ||= {}; for (const f of ['speed2', 'speed3']) s.feat[f] ||= 1; ui.closeModal?.(); ui.resume?.(); ui.setSpeed(3); });
    await t.advance(300);
    const c0 = await t.hw(glClock); await t.advance(1500); const c1 = await t.hw(glClock);
    t.check(c1.day + c1.frac > c0.day + c0.frac, `Vorher läuft die Zeit (Tempo ${c1.speed}, ${(c0.frac * 24).toFixed(2)} h → ${(c1.frac * 24).toFixed(2)} h)`);
    // 1) Verlust: Karte, gesichert, Zeit steht
    t.check(await glLose(t), 'WEBGL_lose_context vorhanden');
    t.check(await glWaitCard(t), 'Karte „Die Grafik ist kurz weg.“ erscheint');
    let card = await t.hw(glCard);
    t.check(/Die Grafik ist kurz weg/.test(card?.text) && /Dein Stand ist gespeichert/.test(card?.text) && /Grafik neu starten/.test(card?.text), `Text: „${card?.text}“`);
    t.check(card?.onTop && card?.focus, `Knopf ganz oben und fokussiert (oben ${card?.onTop}, Fokus ${card?.focus})`);
    const a = await t.state('Karte offen'), k0 = await t.hw(glClock);
    const t0 = await t.hw(() => window.__hwGlT0);
    t.check(a.gfxLost === true, 'render_game_to_text meldet gfxLost');
    t.check(k0.saved && k0.saved.at >= t0 && k0.saved.day === k0.day && Math.abs(k0.saved.cash - k0.cash) < 1, `Stand beim Verlust gesichert (${k0.cur}: Tag ${k0.saved?.day}/${k0.day}, ${k0.saved?.cash}/${Math.round(k0.cash)} $)`);
    await t.advance(3000); const k1 = await t.hw(glClock);
    t.check(k1.day === k0.day && k1.frac === k0.frac && k1.cash === k0.cash, `Spiel steht (${(k0.frac * 24).toFixed(2)} h → ${(k1.frac * 24).toFixed(2)} h)`);
    await t.shot('karte');
    // 2) Esc schaltet nichts weg und öffnet keine Pause
    await t.press('Escape'); await t.wait(300); await t.press('Escape'); await t.wait(300);
    card = await t.hw(glCard);
    t.check(!!card && !card.pause && !card.paused, `Zweimal Esc: Karte bleibt, keine Pause (${JSON.stringify(card && { pause: card.pause, paused: card.paused })})`);
    // 3) Selbst wenn die Pause aufginge (Browser gibt die Maus frei): Karte bleibt oben, die Maus bleibt frei
    await t.hw(() => window.__hw.ui.pause(true)); await t.wait(150);
    card = await t.hw(glCard); t.check(card?.onTop, 'Pause offen: Karte liegt trotzdem oben');
    await t.hw(() => window.__hw.ui.resume()); await t.wait(400);
    card = await t.hw(glCard); t.check(!!card && !card.lock, `Nach „Weiterspielen“ der Pause: Karte bleibt, Maus frei (Mausfang ${card?.lock})`);
    // 4) Knopf: Neuladen in genau diesen Stand. Mitgeschrieben wird der Stand im Moment des Starts (danach läuft die Echtzeit bis t.boot() kurz weiter)
    //    und jede Meldung (headless kommt das erste Bild erst nach Sekunden, dann ist der Toast schon weg).
    await t.page.addInitScript(() => {
      window.__hwToastLog = []; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.classList?.contains('toast')) window.__hwToastLog.push(n.textContent.trim()); }).observe(document, { childList: true, subtree: true });
      let b; Object.defineProperty(window, '__hwBoot', { configurable: true, get: () => b, set: (v) => { b = v; try { const s = window.__hw.game.s; window.__hwAtBoot = { day: s.day, frac: s.frac, cash: s.cash, title: !document.getElementById('splash').classList.contains('hidden') }; } catch (e) { /* egal */ } } });
    });
    await Promise.all([t.page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 120000 }), t.page.click('#gfxlost .gl-go')]);
    await t.boot(); await t.wait(300);
    let b = await t.state('nach „Grafik neu starten“'), z = await t.hw(() => window.__hwAtBoot);
    t.check(b.screen === 'play' || b.screen === 'ui', `Wieder im Spiel (screen=${b.screen}), kein Titelbild`);
    t.check(z && !z.title && z.day === k0.day && z.frac === k0.frac && Math.abs(z.cash - k0.cash) < 0.01, `Beim Start genau der Stand vom Verlust (Tag ${z?.day}/${k0.day}, ${(z?.frac * 24).toFixed(3)}/${(k0.frac * 24).toFixed(3)} h, ${z?.cash}/${k0.cash} $)`);
    t.check(b.date === a.date && Math.abs(b.cash - a.cash) < 1 && b.hour >= a.hour && b.hour - a.hour <= 1.5 && b.site === a.site, `Danach läuft es von dort weiter: ${a.date} ${a.hour} h ${a.cash} $ → ${b.date} ${b.hour} h ${b.cash} $`);
    const log = await t.hw(() => window.__hwToastLog || []);
    t.check(!b.gfxLost && !(await t.hw(glCard)) && log.some((x) => /Grafik läuft wieder/.test(x)), `Karte weg, Meldung „Grafik läuft wieder.“ (${log.join(' | ')})`);
    await t.shot('neu-gestartet');
    // 5) Grafik kommt von selbst zurück (webglcontextrestored): startet ebenfalls neu, im selben Stand
    await t.advance(1000);
    t.check(await glLose(t) && await glWaitCard(t), 'Zweiter Verlust: Karte wieder da');
    const a2 = await t.state('zweiter Verlust'), k2 = await t.hw(glClock);
    await Promise.all([t.page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 120000 }), t.hw(() => window.__hwGlExt.restoreContext())]);
    await t.boot(); await t.wait(300);
    b = await t.state('nach dem Wiederherstellen'); z = await t.hw(() => window.__hwAtBoot);
    t.check((b.screen === 'play' || b.screen === 'ui') && z && !z.title && z.day === k2.day && z.frac === k2.frac && Math.abs(z.cash - k2.cash) < 0.01, `Wiederhergestellt → neu gestartet, genau im Stand vom Verlust (${a2.date} ${(k2.frac * 24).toFixed(3)} h → ${(z?.frac * 24).toFixed(3)} h, screen=${b.screen})`);
  },
});
UI_SCENARIOS.push({
  name: 'grafik-startfehler', title: 'Ohne WebGL: Startmeldung auf Deutsch mit Abhilfe (Hardwarebeschleunigung), Technik-Zeile nur klein darunter',
  async run(t) {
    const dir = (await t.shot('titel')).replace(/[^/\\]+$/, '');
    t.note('Zweite Seite im selben Browser, in der getContext("webgl"/"webgl2") null liefert (wie bei abgeschalteter Hardwarebeschleunigung). Ihr Startfehler ist gewollt und zählt nicht als Spielfehler.');
    const p2 = await t.page.context().newPage(), errs = [];
    p2.on('pageerror', (e) => errs.push(e.message));
    await p2.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return /webgl/i.test(String(type)) ? null : g.call(this, type, ...rest); }; });
    await p2.goto(t.page.url(), { waitUntil: 'domcontentloaded', timeout: 180000 });
    const shown = await p2.waitForSelector('#bootfail', { timeout: 120000 }).then(() => true, () => false);
    t.check(shown, 'Startmeldung erscheint');
    const r = await p2.evaluate(() => { const d = document.getElementById('bootfail'); if (!d) return null; return { text: d.innerText.replace(/\s+/g, ' '), ps: [...d.querySelectorAll('p')].map((p) => ({ t: p.textContent, fs: parseFloat(getComputedStyle(p).fontSize) })), boot: window.__hwBoot || 0 }; });
    t.check(/Dein Browser kann gerade keine 3D-Grafik zeigen\./.test(r?.text), 'Satz „Dein Browser kann gerade keine 3D-Grafik zeigen.“');
    t.check(/Abhilfe: .*Hardwarebeschleunigung.*einschalten und den Browser neu starten\./.test(r?.text), 'Abhilfe mit Hardwarebeschleunigung und Neustart');
    t.check(/Spielstände sind sicher/.test(r?.text), '„Deine Spielstände sind sicher.“');
    const tech = r?.ps.find((p) => /WebGL/.test(p.t)), rest = (r?.ps || []).filter((p) => p !== tech);
    t.check(!!tech && tech.fs <= 13 && rest.every((p) => p.fs >= 15), `Technik-Zeile klein darunter (${tech?.fs} px: „${tech?.t}“), Rest groß`);
    t.check(!r?.boot && errs.some((e) => /WebGL/.test(e)), `Spiel startet nicht, Fehler ist der WebGL-Start (${errs.join(' | ').slice(0, 120)})`);
    const file = `${dir}grafik-startfehler-02-ohne-webgl.png`; await p2.screenshot({ path: file }); t.note(`Bild: ${file}`);
    await p2.close();
  },
});
// ---------- Menü-Überarbeitung Teil D (Shop, Konfigurator, Inspektor, Aufstellen) – Befunde des Prüfers r3 im echten Chrome ----------
// Start-PC wie startPc2, dazu Shop und Börse frei (ohne „Mehr PCs“), eine RHD 5770 eingebaut; gpuMore: volle Kartenauswahl
const startD = (t, { gpuMore = false, cash = 5000 } = {}) => t.hw(({ gpuMore, cash }) => {
  const { game: g, ui } = window.__hw, s = g.s; g.readLetter('deniz'); g.readLetter('papa'); for (const k of Object.keys(s.loose || {})) g.pickUp(k);
  const o = g.facObjects('kinder').find((x) => x.type === 'tower'); for (const k of [...s.inv]) g.installLoose(o.uid, k); g.startMining(o.uid);
  s.flags.tutor = 0; s.feat ||= {}; s.feat.build = 1; s.feat.market = 1; delete s.feat.rigs; s.flags.boughtGpu = true; s.flags.gpuMore = gpuMore; s.cash = cash;
  if (!o.parts.gpus.length) { g.buyPart('rhd5770', 1); g.installPart(o.uid, 'rhd5770', null); }
  s.flags.boughtGpu = false; delete s.feat.rigs; // ohne Anlernen schaltet die erste Karte sofort „Mehr PCs“ frei – hier soll der Stand davor bleiben
  g.dayUpdate(true); ui.closeModal?.(); ui.resume?.(); return { uid: o.uid, parts: JSON.parse(JSON.stringify(o.parts)), rigs: g.has('rigs') };
}, { gpuMore, cash });

UI_SCENARIOS.push(
  {
    name: 'konfig-shop-rahmen', title: 'Konfigurator aus dem Shop: kein Shop-Rahmen mit zweitem ✕ dahinter, Preis bricht nicht um, System-Zeile erklärt, Esc erst Konfigurator, dann Shop',
    async run(t) {
      await t.newGame('normal');
      await jump2(t, { ci: 1, sites: ['keller'], day: D2('2010-12-24'), cash: 4645, cur: 'kinder' });
      t.note('Abkürzung: Kapitel 1, Dezember 2010, 4.645 $, Kemal als Kontakt (fertig montiert) per window.__hw; Shop mit echter Taste B, Konfigurator per Klick auf „Selbst bauen“ der Tower-Karte.');
      await t.hw(() => { const { game: g } = window.__hw, c = g.readyBy('tower'); g.s.flags.sk2 = true; if (c) { g.s.contacts ||= {}; g.s.contacts[c] = { ...(g.s.contacts[c] || {}), met: true, on: true }; } });
      await t.advance(300); await play3(t);
      await t.press('KeyB'); await t.wait(300); await t.advance(100);
      await t.page.locator('#mkwin #build .cats button[data-cat="rigs"]').click();
      await t.page.locator('#mkwin #build .rigc[data-id="tower"]').getByRole('button', { name: 'Selbst bauen', exact: true }).click();
      const open = await t.hw(() => ({ where: window.__hw.ui.mk?.where, kind: window.__hw.ui.modalKind }));
      t.check(open.where === 'win' && open.kind === 'config', `B öffnet den Shop, „Selbst bauen“ den Konfigurator (${JSON.stringify(open)})`);
      if (open.kind !== 'config') return;
      await t.advance(400);
      const r = await t.hw(() => {
        const vis = (e) => { if (!e) return false; const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0 && q.right > 0 && q.left < innerWidth && q.bottom > 0 && q.top < innerHeight && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none'; }; // die unsichtbare Spiegel-Seite für den Monitor liegt weit links
        const xs = [...document.querySelectorAll('.modal-x, .mkb-x')].filter(vis).length;
        const lines = (el) => { const rg = document.createRange(); rg.selectNodeContents(el); return new Set([...rg.getClientRects()].filter((q) => q.width > 1).map((q) => Math.round(q.top))).size; };
        const btns = [...document.querySelectorAll('.cfgr .cf-go .cf-buy')].map((b) => ({ t: b.innerText.replace(/\s+/g, ' ').trim(), lines: lines(b) }));
        const cut = [], psuTxt = [];
        for (const field of document.querySelectorAll('.cfgr [data-cf-part]')) {
          const choice = field.querySelector('.cf-choice');
          choice?.click();
          const rows = field.querySelectorAll('.cf-choice, .cf-current, .cf-option');
          for (const row of rows) {
            const outside = [row, ...row.querySelectorAll('.cf-name > *, .number')]
              .some(el => !el.clientWidth || el.scrollWidth > el.clientWidth + 1);
            cut.push({ part: field.dataset.cfPart, name: row.querySelector('.cf-name b').textContent, outside });
            if (field.dataset.cfPart === 'psu') psuTxt.push(row.querySelector('.cf-name').innerText.replace(/\s+/g, ' ').trim());
          }
          choice?.click();
        }
        const md = document.getElementById('modal'), mc = md.querySelector('.modal-card').getBoundingClientRect();
        return { mkwin: getComputedStyle(document.getElementById('mkwin')).visibility, xs, btns, cut, psuTxt, modal: { cls: md.className, vis: getComputedStyle(md).visibility, op: getComputedStyle(md).opacity, card: [Math.round(mc.left), Math.round(mc.top), Math.round(mc.width), Math.round(mc.height)] } };
      });
      t.check(r.mkwin === 'hidden', `Shop-Rahmen ausgeblendet, solange der Konfigurator offen ist (#mkwin: ${r.mkwin})`);
      t.check(r.xs === 1, `Nur ein ✕ zu sehen (${r.xs} · ${JSON.stringify(r.modal)})`);
      t.check(r.btns.length === 2 && r.btns.every((b) => /^(Bausatz|Fertig) · [\d.]+ \$$/.test(b.t) && b.lines === 1), `Bausatz und Fertig: kurz und einzeilig, Preis nicht umgebrochen (${JSON.stringify(r.btns)})`);
      t.check(r.cut.some(row => row.part === 'gpu') && r.cut.every(row => !row.outside),
        `Keine Auswahl schneidet ab (${JSON.stringify(r.cut.filter(row => row.outside))})`);
      await t.page.locator('.cfgr [aria-describedby="cf-system"]').hover();
      const system = await t.page.locator('.cfgr #cf-system:visible').innerText();
      const license = await t.hw(() => window.__hw.ui.money(window.__hw.game.osPrice('win')));
      t.check(system === `System: Windows 7 · ${license} · beim Bausatz extra · fertig schon drauf`,
        `System-Tooltip erklärt die Lizenzkosten („${system}“)`);
      t.check(r.psuTxt.length > 0 && r.psuTxt.every(x => !/(\d+ W)(?: ·)? \1/.test(x)),
        `Netzteile ohne doppelte Wattangabe („${r.psuTxt.join(' | ')}“)`);
      await t.wait(300); await t.shot('konfigurator');
      await t.press('Escape'); await t.wait(250); await t.advance(100);
      const e1 = await t.hw(() => { const { ui } = window.__hw; return { kind: ui.modalKind, where: ui.mk?.where, tab: ui.mk?.tab, mkwin: getComputedStyle(document.getElementById('mkwin')).visibility, shop: document.body.classList.contains('show-build'), paused: !!ui.paused }; });
      t.check(!e1.kind && e1.where === 'win' && e1.tab === 'shop' && e1.mkwin === 'visible' && e1.shop && !e1.paused, `Erstes Esc: Konfigurator zu, Shop wieder da (${JSON.stringify(e1)})`);
      await t.press('Escape'); await t.wait(250); await t.advance(100);
      const e2 = await t.hw(() => { const { ui } = window.__hw; return { where: ui.mk?.where || null, paused: !!ui.paused, kind: ui.modalKind }; });
      t.check(!e2.where && !e2.paused && !e2.kind, `Zweites Esc: Shop zu, keine Pause (${JSON.stringify(e2)})`);
      // Am PC-Monitor (Kamera fährt heran): dort verschwinden Reiterleiste und ✕ der Seite, solange der Konfigurator offen ist
      await t.hw(() => { const { ui, world: w } = window.__hw; ui.useProp(w.room.props.find((p) => p.label === 'PC-Monitor')); });
      await t.advance(1600);
      const pc = await t.hw(() => { const { ui } = window.__hw, mk = ui.mk; if (mk?.where !== 'pc') return { where: mk?.where || null }; mk.setTab('shop'); ui.cat = 'rigs'; ui.build(true); const c = [...document.querySelectorAll('#build .item.rigc')].find((x) => x.dataset.id === 'tower') || document.querySelector('#build .item.rigc'); c?.querySelector('.rc-cfg')?.click(); const bar = document.querySelector('#mon3d .mkb-bar'); return { where: mk.where, kind: ui.modalKind, bar: bar ? getComputedStyle(bar).visibility : null }; });
      if (pc.where !== 'pc') t.note(`Kein Monitor-Zoom (${JSON.stringify(pc)}) – Teil übersprungen`);
      else {
        t.check(pc.kind === 'config' && pc.bar === 'hidden', `Am Monitor: Reiterleiste mit ✕ ausgeblendet (${JSON.stringify(pc)})`);
        await t.shot('konfigurator-monitor');
        await t.press('Escape'); await t.wait(250); await t.advance(100);
        const p1 = await t.hw(() => { const { ui } = window.__hw, bar = document.querySelector('#mon3d .mkb-bar'); return { kind: ui.modalKind, where: ui.mk?.where, tab: ui.mk?.tab, bar: bar ? getComputedStyle(bar).visibility : null, paused: !!ui.paused }; });
        t.check(!p1.kind && p1.where === 'pc' && p1.tab === 'shop' && p1.bar === 'visible' && !p1.paused, `Am Monitor: Esc schließt nur den Konfigurator, Reiter wieder da (${JSON.stringify(p1)})`);
        await t.press('Escape'); await t.wait(250); await t.advance(1200);
      }
    },
  },
  {
    name: 'monitor-aufstehen-taste', title: 'B/M direkt nach dem Aufstehen vom PC gehen nicht verloren: das Fenster kommt, sobald die Kamera zurück ist (Esc dazwischen: nichts)',
    async run(t) {
      await t.newGame('normal');
      await jump2(t, { ci: 1, sites: ['keller'], day: D2('2010-12-24'), cash: 4645, cur: 'kinder' });
      t.note('Abkürzung: Kapitel 1 per window.__hw, Hinsetzen per ui.useProp; Aufstehen und B/M mit echten Tasten.');
      await t.advance(300); await play3(t);
      const sit = async () => { await t.wait(700); await t.hw(() => { const { ui, world: w } = window.__hw; ui.useProp(w.room.props.find((p) => p.label === 'PC-Monitor')); }); await t.advance(1600); return t.hw(() => ({ where: window.__hw.ui.mk?.where || null, k: window.__hw.world.focusK, paused: !!window.__hw.ui.paused })); };
      // Das gemerkte B/M öffnet im nächsten gemalten Bild (requestAnimationFrame). Echtes Chrome ohne Grafikkarte malt teils nur alle paar Sekunden: bis 15 s warten, bis es abgearbeitet ist
      const settle = async () => { for (let i = 0; i < 60; i++) { if (!(await t.hw(() => window.__hw.ui.mk?.wantTab || null))) return i; await t.wait(250); } return -1; };
      let s0 = await sit();
      if (s0.where !== 'pc') { t.note(`Kein Monitor-Zoom (${JSON.stringify(s0)}) – übersprungen`); return; }
      await t.press('Escape'); await t.advance(50); await t.press('KeyB');
      const mid = await t.hw(() => ({ where: window.__hw.ui.mk?.where || null, k: +window.__hw.world.focusK.toFixed(2), want: window.__hw.ui.mk?.wantTab || null }));
      t.check(!mid.where && mid.k > 0 && mid.want === 'shop', `B während der Rückfahrt: gemerkt, noch nichts offen (${JSON.stringify(mid)})`);
      await t.advance(1400); await t.wait(400); await settle(); await t.advance(50);
      const done = await t.hw(() => ({ where: window.__hw.ui.mk?.where || null, tab: window.__hw.ui.mk?.tab, k: window.__hw.world.focusK, paused: !!window.__hw.ui.paused, want: window.__hw.ui.mk?.wantTab || null }));
      t.check(done.where === 'win' && done.tab === 'shop' && done.k === 0 && !done.paused, `Kamera zurück: Shop-Fenster geht auf (${JSON.stringify(done)})`);
      await t.shot('shop-nach-aufstehen');
      await t.press('Escape'); await t.wait(300); await t.advance(100);
      // M: Börse
      s0 = await sit(); t.check(s0.where === 'pc' && !s0.paused, `Wieder am PC (${JSON.stringify(s0)})`); await t.press('Escape'); await t.advance(50); await t.press('KeyM'); await t.advance(1400); await t.wait(400); await settle(); await t.advance(50);
      const m = await t.hw(() => ({ where: window.__hw.ui.mk?.where || null, tab: window.__hw.ui.mk?.tab, want: window.__hw.ui.mk?.wantTab || null }));
      t.check(m.where === 'win' && m.tab === 'market', `M nach dem Aufstehen: Börse (${JSON.stringify(m)})`);
      await t.press('Escape'); await t.wait(300); await t.advance(100);
      // B, dann Esc (Pause) während der Rückfahrt: kein Fenster hinter der Pause
      s0 = await sit(); t.check(s0.where === 'pc' && !s0.paused, `Noch mal am PC (${JSON.stringify(s0)})`);
      await t.press('Escape'); await t.advance(50); await t.press('KeyB'); await t.advance(50); await t.press('Escape'); await t.advance(1400); await t.wait(400); await settle(); await t.advance(50);
      const p = await t.hw(() => ({ where: window.__hw.ui.mk?.where || null, paused: !!window.__hw.ui.paused, want: window.__hw.ui.mk?.wantTab || null }));
      t.check(!p.where && !p.want && !p.paused, `B, dann Esc: Esc nimmt nur das B zurück – kein Fenster, keine Pause (${JSON.stringify(p)})`);
      if (p.paused) { await t.press('Escape'); await t.wait(400); }
    },
  },
  {
    name: 'teileauswahl-eingebaut', title: 'Teileauswahl (Inspektor → Ändern… → Alle Teile ansehen): die eingebaute Karte nur einmal, ohne graue Kaufzeile',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: Start-PC mit RHD 5770 per window.__hw; Inspektor, „Ändern…“ und „Alle Teile ansehen …“ per Klick im Fenster.');
      const run = async (gpuMore) => {
        const st = await startD(t, { gpuMore }); await t.advance(200);
        return t.hw((uid) => {
          const { ui } = window.__hw; ui.rbOpen = null; ui.inspect(uid); // rbOpen: offener Steckplatz vom letzten Mal, sonst klappt „Ändern…“ wieder zu
          const row = [...document.querySelectorAll('#inspector .pcb-step')].find((r) => /Grafikkarte/.test(r.querySelector('b')?.textContent || '') && r.classList.contains('done')); row?.querySelector('button')?.click();
          const more = [...document.querySelectorAll('#inspector .rb-more')][0]; more?.click();
          const rows = [...document.querySelectorAll('#modal .picker-row')].map((r) => ({ cur: r.classList.contains('cur'), name: r.querySelector('b')?.textContent, btn: r.querySelector('button')?.innerText.trim() }));
          return { kind: ui.modalKind, rows, none: document.querySelector('#modal .picker-none')?.textContent || '' };
        }, st.uid);
      };
      const a = await run(false);
      t.check(a.kind === 'parts', `Teileauswahl offen (${a.kind})`);
      t.check(a.rows.filter((r) => r.name === 'Crimson RHD 5770').length === 1 && a.rows[0]?.cur && !a.rows.some((r) => r.btn === 'Eingebaut'), `Nur eine Zeile für die eingebaute Karte, keine graue „Eingebaut“-Kaufzeile (${JSON.stringify(a.rows)})`);
      if (a.rows.length === 1) t.check(/Im Shop gibt’s gerade keine andere\./.test(a.none), `Sonst nichts im Shop: kurzer Satz statt leerer Liste („${a.none}“)`);
      await t.shot('teileauswahl');
      await t.press('Escape'); await t.wait(250); await t.advance(100);
      const e = await t.hw(() => ({ kind: window.__hw.ui.modalKind, insp: !!window.__hw.ui.inspUid && !document.getElementById('inspector').classList.contains('hidden'), paused: !!window.__hw.ui.paused }));
      t.check(!e.kind && e.insp && !e.paused, `Esc: zurück zum PC-Fenster (${JSON.stringify(e)})`);
      await t.press('Escape'); await t.wait(250); await t.advance(100);
      const b = await run(true);
      t.check(b.kind === 'parts' && b.rows.length > 2 && b.rows.filter((r) => r.name === 'Crimson RHD 5770').length === 1 && !b.rows.some((r) => r.btn === 'Eingebaut'), `Volle Auswahl: eingebaute Karte trotzdem nur oben (${b.rows.length} Zeilen: ${b.rows.map((r) => r.name).join(', ')})`);
    },
  },
  {
    name: 'shop-netzteil-hinweis', title: 'Vor „Mehr PCs“: „Netzteil zu schwach“ im Shop sagt, wo es ein stärkeres gibt – und beim Einbau gibt es das wirklich',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: Start-PC mit RHD 5770, volle Kartenauswahl, Shop/Börse frei, „Mehr PCs“ nicht – per window.__hw; Shop mit echter Taste B.');
      const st = await startD(t, { gpuMore: true, cash: 5000 });
      t.check(!st.rigs && st.parts.gpus.length === 1, `Ausgangslage: ohne „Mehr PCs“, eine Karte drin (${JSON.stringify(st)})`);
      await t.advance(200); await play3(t);
      await t.press('KeyB'); await t.wait(300); await t.advance(100);
      const r = await t.hw(() => { const { ui } = window.__hw; ui.cat = 'parts'; ui.partTab = 'gpu'; ui.build(true); return [...document.querySelectorAll('#build .item.part')].map((c) => ({ n: c.querySelector('.t span')?.firstChild?.textContent, s: c.querySelector('.s')?.innerText.replace(/\s+/g, ' ') })); });
      const weak = r.filter((c) => /Netzteil zu schwach/.test(c.s));
      t.check(weak.length >= 1, `Mindestens eine Karte mit „Netzteil zu schwach“ (${weak.length} von ${r.length})`);
      t.check(weak.every((c) => /Ein stärkeres gibt’s beim Einbau dazu/.test(c.s)), `Jede Warnung sagt, wo es ein stärkeres gibt (${JSON.stringify(weak.map((c) => c.s))})`);
      await t.shot('shop-netzteil');
      await t.press('Escape'); await t.wait(250); await t.advance(100);
      if (!weak.length) return;
      // Stimmt der Satz? Die stärkere Karte ins Lager, dann im PC-Fenster: „Netzteil kaufen/bestellen“ bzw. „… + Netzteil“
      const ins = await t.hw(({ uid, name }) => {
        const { game: g, ui } = window.__hw, id = window.__hw.game.partList('gpu').find((p) => p.name === name)?.id; g.buyPart(id, 1); ui.inspect(uid);
        const row = [...document.querySelectorAll('#inspector .pcb-step')].find((x) => x.classList.contains('free') && /Grafikkarte/.test(x.querySelector('b')?.textContent || '')); row?.querySelector('button')?.click();
        const fix = document.querySelector('#inspector .rb-fix'), fb = fix?.querySelector('button');
        const plus = [...document.querySelectorAll('#inspector .rb-opt button')].map((b) => b.innerText.trim()).filter((x) => /\+ Netzteil/.test(x));
        return { id, fix: fix?.innerText.replace(/\s+/g, ' ') || '', fixOk: !!fb && !fb.disabled, plus };
      }, { uid: st.uid, name: weak[0].n });
      t.check(ins.fixOk && /Netzteil (kaufen|bestellen)/.test(ins.fix), `Beim Einbau: passendes Netzteil per Knopf („${ins.fix}“; ${ins.plus.join(' | ') || 'keine „+ Netzteil“-Zeile'})`);
      await t.shot('einbau-netzteil');
      await t.press('Escape'); await t.wait(250);
    },
  },
  {
    name: 'fenster-unter-hud', title: '„Meine Bude“ (1366×768): Kontostand und BTC-Zeile ragen nicht ins Fenster; schmale Fenster bleiben, wie sie sind',
    async run(t) {
      await t.newGame('normal');
      await t.hw(startPc2); // der PC schürft: Bestand und Dollarwert erscheinen im HUD
      await jump2(t, { ci: 1, sites: ['keller'], day: D2('2010-12-24'), cash: 4645, cur: 'kinder' });
      await t.hw(() => { const { game: g, ui } = window.__hw; g.s.wallet.BTC.ex = 5501; g.dayUpdate(true); ui.closeModal?.(); ui.resume?.(); });
      t.note('Abkürzung: Start-PC läuft, Kapitel 1, 4.645 $ und 5.501 BTC per window.__hw; „Meine Bude“ mit echter Taste C.');
      await t.advance(300); await play3(t);
      await t.press('KeyC'); await t.wait(500); await t.advance(100);
      const over = () => t.hw(() => {
        const m = document.getElementById('modal'), c = m.querySelector('.modal-card'), q = c.getBoundingClientRect();
        const hits = [...document.querySelectorAll('#top .stat')].filter((e) => { const r = e.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(e).visibility === 'hidden' || getComputedStyle(e).display === 'none') return false; const tx = e.innerText.trim(); return tx && r.right > q.left && r.left < q.right && r.bottom > q.top && r.top < q.bottom; }).map((e) => e.id);
        const shown = [...document.querySelectorAll('#top .stat')].filter((e) => e.getBoundingClientRect().height && getComputedStyle(e).visibility !== 'hidden' && e.innerText.trim()).map((e) => e.id);
        const w = document.getElementById('st-wallet')?.getBoundingClientRect();
        return { kind: window.__hw.ui.modalKind, hits, shown, top: Math.round(q.top), bottom: Math.round(q.bottom), left: Math.round(q.left), wallet: w ? [Math.round(w.right), Math.round(w.bottom), document.getElementById('st-wallet').innerText.replace(/\s+/g, ' ')] : null, pad: m.style.paddingTop, off: document.body.classList.contains('modal-hud-off') };
      });
      const a = await over();
      t.check(a.kind === 'company', `C öffnet „Meine Bude“ (${a.kind})`);
      t.check(!a.hits.length && a.bottom <= 768, `Keine HUD-Zeile im Fenster (${JSON.stringify(a)})`);
      t.warn(a.shown.includes('st-cash'), `Kontostand bleibt sichtbar, das Fenster rutscht darunter (${a.shown.join(', ')})`);
      await t.shot('meine-bude');
      await t.press('Escape'); await t.wait(300); await t.advance(100);
      const z = await t.hw(() => ({ pad: document.getElementById('modal').style.paddingTop, off: document.body.classList.contains('modal-hud-off'), kind: window.__hw.ui.modalKind }));
      t.check(!z.kind && !z.pad && !z.off, `Zu: nichts bleibt verstellt (${JSON.stringify(z)})`);
      // Schmales Fenster (Konfigurator) bleibt in der Mitte, nichts verschoben
      const n = await t.hw(() => { const { ui } = window.__hw; ui.configurator('tower'); const m = document.getElementById('modal'); return { kind: ui.modalKind, pad: m.style.paddingTop, off: document.body.classList.contains('modal-hud-off') }; });
      t.check(n.kind === 'config' && !n.pad && !n.off, `Schmales Fenster: nicht verschoben (${JSON.stringify(n)})`);
      await t.press('Escape'); await t.wait(250);
      // Kleinerer Bildschirm (1280×720): weiterhin keine Überlappung
      await t.page.setViewportSize({ width: 1280, height: 720 }); await t.advance(200);
      await t.press('KeyC'); await t.wait(500); await t.advance(100);
      const b = await over();
      t.check(b.kind === 'company' && !b.hits.length && b.bottom <= 720, `1280×720: keine HUD-Zeile im Fenster (${JSON.stringify(b)})`);
      await t.shot('meine-bude-1280');
      await t.press('Escape'); await t.wait(250);
      // Auch bei 1100×560 bleibt die obere HUD-Zone für Geld und Kurs frei.
      await t.page.setViewportSize({ width: 1100, height: 560 }); await t.advance(200);
      await t.press('KeyC'); await t.wait(500); await t.advance(100);
      const c = await over();
      t.check(c.kind === 'company' && !c.hits.length && c.bottom <= 560 &&
        ['st-cash', 'st-wallet', 'st-profit', 'st-btc'].every(id => c.shown.includes(id)),
        `1100×560: Geld und Kurs sichtbar, keine HUD-Zeile im Fenster (${JSON.stringify(c)})`);
      await t.press('Escape'); await t.wait(250); await t.advance(50);
      const c2 = await t.hw(() => ({ off: document.body.classList.contains('modal-hud-off'), cash: getComputedStyle(document.getElementById('st-cash')).visibility }));
      t.check(!c2.off && c2.cash === 'visible', `Fenster zu: Kontostand wieder da (${JSON.stringify(c2)})`);
    },
  },
);

// Der Spieltag steht während der Eingabe. Die Frist und die Wirkung laufen über das echte Ereignis.
async function opaOffer(t, setup = false) {
  await t.hw(init => {
    const { game: g } = window.__hw, s = g.s;
    if (init) {
      s.feat.phone = s.day; s.flags.tutor = 0; s.flags.miningStarted = true;
      if (!s.unlocked.includes('keller')) s.unlocked.push('keller');
      s.chapter = 1; s.fac.keller.power = 0;
    }
    g.openEvent({ id: 'auftrag_opa_leitung', expire: 10 }, 'opa:' + s.day + ':' + s.messages.length);
  }, setup);
}

UI_SCENARIOS.push(
  {
    name: 'chat-eingang-ohne-fenster', title: 'Opas Angebot wartet sofort mit Gesicht, Frist und G',
    async run(t) {
      await t.newGame('normal'); await play3(t);
      t.note('Keller, Handy und Angebot von Opa per window.__hw. Zwei reale Abrufe von tryEvent prüfen doppelte Meldungen.');
      await opaOffer(t, true);
      await t.hw(() => { window.__hw.ui.tryEvent(); window.__hw.ui.tryEvent(); });
      await t.advance(200);
      const r = await t.hw(() => {
        const { ui, game: g } = window.__hw, p = document.querySelector('#evwait');
        const toast = [...document.querySelectorAll('#toasts .toast.msg')].filter(el => el.innerText.includes('Ordentlich Strom im Keller'));
        return { open: ui.modalKind, modal: document.querySelector('#modal').classList.contains('hidden'),
          seen: !!g.s.ev.open.seen, from: p?.innerText, key: p?.querySelector('kbd')?.textContent,
          avatar: p?.querySelector('.ch-av')?.innerHTML, toastAvatar: toast[0]?.querySelector('.ch-av')?.innerHTML, count: toast.length };
      });
      t.check(!r.open && r.modal && !r.seen, 'Angebot öffnet kein Fenster und bleibt ungelesen');
      t.check(/Opa Heinz wartet/.test(r.from) && /noch 10 Tage/.test(r.from) && r.key === 'G', 'Wartet-Zeile zeigt Opa, Frist und G');
      t.check(/Ordentlich Strom im Keller/.test(r.from), 'Beim Keller-Ziel bleibt der Betreff auch nach dem Toast sichtbar');
      t.check(r.count === 1 && r.avatar && r.avatar === r.toastAvatar, 'Genau ein Toast mit demselben Gesicht');
      await t.shot('opa-eingang');
    },
  },
  {
    name: 'chat-opa-antwort', title: 'G öffnet Opas Auftrag, Machen startet ihn direkt im Gespräch',
    async run(t) {
      await t.newGame('normal'); await play3(t);
      t.note('Keller und Opas Angebot per window.__hw. Alter des Angebots und Fristablauf werden über den Spieltag gesetzt.');
      await opaOffer(t, true); await t.press('KeyG');
      const thread = t.page.locator('#modal .ch-thread'), foot = thread.locator('.ch-foot');
      const accept = foot.locator('.ev-c').filter({ has: t.page.getByText('Machen', { exact: true }) });
      t.check(await thread.getAttribute('data-ev') === 'auftrag_opa_leitung' && await thread.locator('.ch-back').count() === 0, 'G zeigt direkt Opas Gespräch');
      t.check(await accept.evaluate(b => b === document.activeElement) &&
        /60 Tage Zeit/.test(await thread.locator('.ch-note').innerText()), 'Zettel und fokussiertes „Machen“ stehen sofort da');
      await t.shot('opa-angebot'); await t.press('Escape');
      t.check(await t.page.locator('#evwait').isVisible(), 'Esc lässt das Angebot offen');
      await t.hw(() => { const { game: g, ui } = window.__hw; g.s.day += 8; ui.onDay(); });
      t.check(/nur noch 2 Tage/.test(await t.page.locator('#evwait .warn').innerText()), 'Unter drei Tagen warnt die Zeile');
      await t.shot('opa-frist'); await t.press('KeyG');
      await accept.click();
      t.check((await thread.locator('.ch-b.me').last().innerText()).trim() === 'Machen' &&
        /Recht so\./.test(await thread.locator('.ch-log').innerText()), 'Eigene Zusage und Opas Reaktion sind im Verlauf');
      t.check(/Strom im Keller ausbauen.*noch 60 Tage/s.test(await thread.locator('.ch-job').innerText()) &&
        await t.hw(() => window.__hw.game.jobs().some(j => j.id === 'opa_leitung')), 'Auftrags-Streifen und Spielstand zeigen 60 Tage');
      t.check(await foot.locator('button').count() === 0 && await t.page.locator('#evwait').count() === 0, 'Antwortleiste und Wartet-Zeile sind leer');
      await t.shot('opa-zugesagt'); await t.press('Escape');
      await t.hw(() => { const { game: g } = window.__hw; g.s.fac.keller.power = 1; g.jobsDay(); });
      await t.press('KeyH'); await t.page.locator('#modal .ch-row[data-who="Opa Heinz"]').click();
      t.check(await thread.locator('.ch-job').count() === 0 && /Saubere Arbeit/.test(await thread.innerText()), 'Erledigung erscheint im selben Gespräch');
      await t.shot('opa-erledigt');
      await t.press('Escape'); await t.press('Escape');
      t.note('Für die zwei anderen Ausgänge wird dasselbe Angebot erneut zugestellt.');
      await opaOffer(t); await t.press('KeyG'); await t.press('Digit2');
      t.check((await thread.locator('.ch-b.me').last().innerText()).trim() === 'Keine Zeit' &&
        /Sag Bescheid, bevor’s brennt/.test(await thread.innerText()) && !await thread.locator('.ch-job').count(), 'Absage per Taste 2, Opas Reaktion, kein Auftrag');
      await t.shot('opa-abgesagt'); await t.press('Escape');
      await opaOffer(t);
      await t.hw(() => { const { game: g, ui } = window.__hw; g.s.day = g.s.ev.open.until + 1; g.checkEvents(); ui.goals(); });
      t.check(!await t.page.locator('#evwait').count(), 'Nach der Annahmefrist verschwindet die Wartet-Zeile');
      await t.press('KeyH'); await t.page.locator('#modal .ch-row[data-who="Opa Heinz"]').click();
      t.check(await thread.locator('.ch-expired').last().innerText() === 'Keine Antwort – Angebot verfallen.' &&
        await thread.locator('.ch-b.me').count() === 2, 'Fristablauf steht zwischen den Nachrichten, ohne eigene dritte Antwort');
      await t.shot('opa-verfallen');
    },
  },
);
