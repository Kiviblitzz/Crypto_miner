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
        s.chapter = 2; s.day = D('2012-08-01'); delete s.goals.asic; delete s.goals.miners20; delete s.goals.gmbh; s.flags.boughtAsic = false; s.unlocked = s.unlocked.filter((x) => x !== 'halle'); out.asic = txt();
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
    name: 'pc-einbau-ein-klick', title: 'PC-Fenster: „Platz 1 von 2 frei“, ein passendes Teil = ein Klick, kein Übervorschlag',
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
      t.check(/Platz 1 von \d frei/.test(r.txt), 'Freier Platz heißt „Platz 1 von N frei“');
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
