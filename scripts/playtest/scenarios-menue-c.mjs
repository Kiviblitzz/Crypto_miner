// Menü-Überarbeitung Teil C (PC-Monitor, Handy, Meine Bude, Logbuch, Konto): Szenarien zu den Befunden des Prüfers r1 (07.12.2026).
// Abkürzungen über window.__hw sagt jedes Szenario mit t.note. Format wie scenarios.mjs.

// Brief, Teile, Einbau, Einschalten per window.__hw (nicht Thema dieser Tests)
const startPc = (t) => t.hw(() => { const { game: g } = window.__hw, s = g.s; g.readLetter('deniz'); g.readLetter('papa'); for (const k of Object.keys(s.loose || {})) g.pickUp(k); const o = g.facObjects('kinder').find((x) => x.type === 'tower'); for (const k of [...s.inv]) g.installLoose(o.uid, k); g.startMining(o.uid); return o.uid; });
const toPlay = async (t) => { const st = await t.state(); if (st.screen !== 'play') { await t.press('Escape'); await t.wait(400); } };
const readAll = (t) => t.hw(() => { for (const m of window.__hw.game.s.messages || []) m.read = true; window.__hw.ui.dock(); });
// 1,5 m vor den Monitor stellen und hinsehen (wie im Szenario monitor-echter-bildschirm)
const faceMonitor = (t) => t.hw(() => {
  const w = window.__hw.world, P = w.player, m = w.room.screens.find((x) => x.kind === 'pc' && x.mesh).mesh, V = m.position.constructor; m.updateWorldMatrix(true, false);
  const c = new V().setFromMatrixPosition(m.matrixWorld), n = new V(0, 0, 1).transformDirection(m.matrixWorld); n.y = 0; n.normalize();
  P.pos.x = c.x + n.x * 1.5; P.pos.z = c.z + n.z * 1.5; const dx = c.x - P.pos.x, dz = c.z - P.pos.z; P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(c.y - (P.pos.y + P.eye), Math.hypot(dx, dz)); P.apply(); w.screensDirty = true;
});
const texture = (t) => t.hw(() => { const { world: w } = window.__hw, sc = w.room.screens.find((x) => x.kind === 'pc' && x.mesh); sc.sig = ''; w.drawScreens(); return { drawn: sc.drawn || {}, builds: document.querySelectorAll('#build').length }; });
const sit = async (t) => { await t.hw(() => { const { ui, world: w } = window.__hw; ui.useProp(w.room.props.find((p) => p.label === 'PC-Monitor')); }); await t.advance(1800); };
const seated = (t) => t.hw(() => { const q = (s, i = 0) => document.querySelectorAll(s)[i]?.textContent || ''; return { at: document.body.classList.contains('at-monitor'), tab: q('#mon3d .mkb-tab.on span'), items: document.querySelectorAll('#mon3d .mkb-shop .item').length, item: q('#mon3d .mkb-shop .item .t span'), cash: q('#mon3d .mkb-bank .kt-head b') }; });
// Monitor-Textur in voller Auflösung als Bild über das Spiel legen, fotografieren, wieder weg (Nahaufnahme statt aus 2–3 m)
const texShot = async (t, name) => {
  await t.hw(() => { const sc = window.__hw.world.room.screens.find((x) => x.kind === 'pc' && x.mesh), im = document.createElement('img'); im.id = 'pt-tex'; im.src = sc.canvas.toDataURL(); im.style.cssText = 'position:fixed;inset:0;margin:auto;width:96vw;z-index:99999;background:#000'; document.body.append(im); });
  await t.advance(100); await t.shot(name); await t.hw(() => document.getElementById('pt-tex')?.remove());
};
const modalState = (t) => t.hw(() => { const { ui } = window.__hw; return { kind: ui.modalKind || '', tab: ui.phoneTab || '', paused: !!ui.paused, open: !document.getElementById('modal').classList.contains('hidden') }; });

export const SCENARIOS_MENUE_C = [
  {
    name: 'monitor-shop-konto', title: 'PC-Monitor aus dem Zimmer zeigt den Reiter vom Hinsetzen – auch Shop und Konto, nach dem Aufstehen den zuletzt benutzten',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: Brief, Teile, Einbau und Einschalten per window.__hw; Nachrichten als gelesen markiert; Kamera per Spieler-Pose 1,5 m vor den Monitor; Hinsetzen per ui.useProp (wie E).');
      await startPc(t); await toPlay(t); await t.advance(3000);
      const first = await t.hw(() => {
        const { game: g, ui, world: w } = window.__hw;
        const pc = w.room.props.find(p => p.label === 'PC-Monitor');
        return { step: g.schritt()?.id, tab: ui.mk.firstTab(ui.monitorUse(pc)) };
      });
      t.check(first.step === 'chat' && first.tab === 'msgs', `Zum ersten Mal am PC: Auftrag und Reiter „Nachrichten“ (${JSON.stringify(first)})`);
      await faceMonitor(t); await t.advance(1200);
      const chat = await texture(t);
      t.check(chat.drawn.tab === 'Nachrichten', `Monitor aus dem Zimmer zeigt „${chat.drawn.tab}“`);
      await sit(t);
      const chatPc = await seated(t);
      if (!chatPc.at) { t.note('Kein Monitor-Zoom (kleines Fenster?) – Vergleich übersprungen'); return; }
      t.check(chatPc.tab === 'Nachrichten', `Im Sitzen geht zuerst „${chatPc.tab}“ auf`);
      const pcTab = program => t.page.locator(`#mon3d [data-program="${program}"]`);
      await t.hw(() => {
        const { game: g, ui } = window.__hw;
        if (g.schritt()?.id === 'chat') ui.mk.el.querySelector('.ch-row[data-who="Deniz"]')?.click();
      });
      t.check(await t.hw(() => window.__hw.game.schritt()?.id === 'market'), 'Nach Deniz folgt die Börse');
      await pcTab('market').click();
      t.check(await t.hw(() => window.__hw.game.schritt()?.id === 'order'), 'Nach der Börse folgt die Grafikkarte im Shop');
      await pcTab('shop').click(); await t.advance(300);
      await t.press('Escape'); await t.advance(1600); await readAll(t);
      await faceMonitor(t); await t.advance(1200);
      const a = await texture(t), txt = (a.drawn.texts || []).join(' | ');
      await t.shot('zimmer-shop'); await texShot(t, 'textur-shop');
      t.check(a.drawn.tab === 'Shop', `Monitor aus dem Zimmer: Reiter „Shop“ (gezeichnet „${a.drawn.tab}“, Reiter „${a.drawn.tabs}“)`);
      t.check(a.drawn.items > 0 && !!a.drawn.item && txt.includes(a.drawn.item), `Katalog auf der Textur: ${a.drawn.items} Karten, erste „${a.drawn.item}“ gezeichnet`);
      t.check(a.builds === 1, `Nach dem Malen gibt es den Katalog (#build) nur einmal (${a.builds})`);
      await sit(t);
      const b = await seated(t); await t.shot('sitzend-shop');
      if (!b.at) { t.note('Kein Monitor-Zoom (kleines Fenster?) – Vergleich übersprungen'); return; }
      t.check(b.tab === a.drawn.tab, `Gleiche Seite (Zimmer „${a.drawn.tab}“, sitzend „${b.tab}“)`);
      t.check(b.items === a.drawn.items && b.item === a.drawn.item, `Gleicher Katalog (Karten ${a.drawn.items} / ${b.items}, erste „${a.drawn.item}“ / „${b.item}“)`);
      const s1 = await texture(t);
      t.check(s1.drawn.tab === 'Shop' && s1.drawn.items === b.items && s1.builds === 1, `Im Sitzen im selben Frame: Textur „${s1.drawn.tab}“ mit ${s1.drawn.items} Karten, #build einmal (${s1.builds})`);
      // Konto: Reiter erst ab der ersten Abrechnung; nach dem Bestellen der Karte gilt der zuletzt benutzte Reiter
      t.note('Abkürzung: erste Abrechnung und „Grafikkarte bestellt“ per window.__hw (Reiter Konto erscheint, der Shop-Vorrang am Anfang fällt weg).');
      await t.press('Escape'); await t.advance(1600);
      await t.hw(() => { const { game: g } = window.__hw, s = g.s; s.bills.hist.unshift({ m: '2010-11', day: s.day, items: [{ fac: 'kinder', rent: 320, elec: 0, kwh: 60, pausch: 1 }], other: {}, total: 320, st: 'ok' }); s.stats.bills = 1; s.flags.gpuOrdered = 1; s.goals.gpuorder = 1; });
      await readAll(t); await sit(t);
      const tabs = await t.hw(() => [...document.querySelectorAll('#mon3d .mkb-tab span')].map((e) => e.textContent));
      t.check(tabs.includes('Konto'), `Reiter „Konto“ ist da (${tabs.join(' | ')})`);
      await t.hw(() => [...document.querySelectorAll('#mon3d .mkb-tab')].find((b) => b.textContent.includes('Konto'))?.click()); await t.advance(300);
      const k1 = await seated(t); await t.shot('sitzend-konto');
      t.check(k1.tab === 'Konto' && !!k1.cash, `Am PC: Reiter Konto, Kontostand „${k1.cash}“`);
      await t.press('Escape'); await t.advance(1600); await faceMonitor(t); await t.advance(800);
      const c = await texture(t), ctxt = (c.drawn.texts || []).join(' | ');
      await texShot(t, 'textur-konto');
      t.check(c.drawn.tab === 'Konto', `Nach dem Aufstehen: Monitor zeigt den zuletzt benutzten Reiter „Konto“ (gezeichnet „${c.drawn.tab}“)`);
      t.check(!!c.drawn.cash && ctxt.includes(c.drawn.cash) && /Schulden|Monatskosten/i.test(ctxt), `Konto auf der Textur: Kontostand „${c.drawn.cash}“, Abschnitte gezeichnet`);
      await sit(t);
      const k2 = await seated(t);
      t.check(k2.tab === 'Konto' && k2.cash === c.drawn.cash, `Wieder hingesetzt: Konto wie auf dem Monitor (sitzend „${k2.tab}“ ${k2.cash}, Monitor ${c.drawn.cash})`);
      await t.press('Escape'); await t.advance(1600);
      const end = await t.hw(() => ({ builds: document.querySelectorAll('#build').length, mode: window.__hw.world.mode, paused: !!window.__hw.ui.paused }));
      t.check(end.builds === 1 && end.mode === 'play' && !end.paused, `Aufgestanden: ein #build, im Spiel, keine Pause (${JSON.stringify(end)})`);
    },
  },
  {
    name: 'bude-kredit-knoepfe', title: 'Meine Bude: keine ausgegrauten „0 $ leihen“/„Tilgen (0 $)“, Summen unter „Bisher“',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: PC läuft, Bude und Bankkredit freigeschaltet per window.__hw; Sicherheiten (Cold-Wallet) per window.__hw.');
      await startPc(t); await toPlay(t);
      const tab = (name) => t.page.locator('#modal .bude-tabs').getByRole('tab', { name, exact: true });
      const section = (name) => t.page.locator('#modal .bude-pane:visible .sec').filter({
        has: t.page.getByRole('heading', { name, exact: true }),
      });
      const credit = section('Bankkredit');
      const bude = async () => ({
        kind: await t.hw(() => window.__hw.ui.modalKind),
        btns: await credit.locator('button').evaluateAll(bs => bs.map(b => b.textContent + (b.disabled ? ' (aus)' : ''))),
        none: await credit.locator('.kr-none:visible').allTextContents().then(xs => xs.join(' ')),
        lim: await t.hw(() => window.__hw.game.loanLimit()),
      });
      await t.hw(() => { const { game: g, ui } = window.__hw, s = g.s; for (const f of ['company', 'loan', 'market', 'build']) s.feat[f] ||= s.day || 1; s.loan = 0; s.wallet.BTC.cold = 0; g.dayUpdate(true); ui.company(); });
      await t.advance(300);
      await tab('Kosten').click();
      const a = await bude();
      const sofar = (await section('Bisher').innerText()).replace(/\s+/g, ' ');
      await t.shot('ohne-rahmen');
      t.check(a.kind === 'company', `Bude offen (${a.kind})`);
      t.check(a.lim === 0 && !a.btns.length && !!a.none, `Ohne Rahmen: kein Knopf, eine Zeile („${a.none}“, Knöpfe ${JSON.stringify(a.btns)})`);
      t.check(!a.btns.some((x) => /\(aus\)/.test(x)), 'Kein ausgegrauter Knopf im Bankkredit');
      await tab('Überblick').click();
      const perDay = (await section('Bilanz pro Tag').innerText()).replace(/\s+/g, ' ');
      t.check(/Mining-Ertrag/i.test(perDay) && /Strom und Miete/i.test(perDay) &&
        !/Gesamt|bisher|geschürft|Stromkosten|investiert/i.test(perDay) &&
        /Geschürft/i.test(sofar) && /Stromkosten/i.test(sofar) && /In Hardware investiert/i.test(sofar),
        `„Bilanz pro Tag“ nur pro Tag („${perDay}“), Summen unter „Bisher“ („${sofar}“)`);
      await tab('Kosten').click();
      await t.hw(() => { const { game: g, ui } = window.__hw; g.s.wallet.BTC.cold = 200000; g.dayUpdate(true); ui.reCompany(); });
      await t.advance(200);
      const b = await bude();
      t.check(b.lim > 0 && b.btns.length >= 1 && b.btns.every((x) => /leihen$/.test(x)) && !b.none, `Mit Rahmen ${b.lim} $: nur „… leihen“, kein Tilgen (${JSON.stringify(b.btns)})`);
      await credit.getByRole('button', { name: /leihen$/ }).last().click();
      await t.advance(200);
      const c = await bude(); await t.shot('mit-kredit');
      t.check(c.btns.some((x) => /^Tilgen \([\d.]+ \$\)$/.test(x)) && !c.btns.some((x) => /\(aus\)/.test(x)), `Kredit offen: „Tilgen (… $)“ da, nichts ausgegraut (${JSON.stringify(c.btns)})`);
      await t.hw(() => { const { game: g, ui } = window.__hw; g.s.cash = -50; ui.reCompany(); });
      const d = await bude();
      t.check(!d.btns.some((x) => /Tilgen/.test(x)) && (d.btns.length || d.none), `Konto im Minus: kein „Tilgen (0 $)“ (${JSON.stringify(d.btns)} ${d.none})`);
    },
  },
  {
    name: 'bude-handy-esc', title: 'Meine Bude → „Abrechnungen im Handy“: Esc geht zurück in die Bude (auch nach Reiterwechsel), dann zu, dann Pause; ✕ bleibt beim Scrollen sichtbar',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: PC läuft, Handy, Bude und Konto (erste Abrechnung) per window.__hw; sonst echte Tasten und Klicks.');
      // ✕ steht jetzt im Fluss (sticky) – beim Brief oben rechts und oberhalb des Papiers
      const lx = await t.hw(async () => { const { ui } = window.__hw; ui.letterCard('deniz'); await new Promise((r) => setTimeout(r, 350)); const c = document.querySelector('#modal .modal-card'), xb = c.querySelector(':scope > .modal-x'), pa = c.querySelector('.lt-paper'), cr = c.getBoundingClientRect(), r = xb.getBoundingClientRect(), pr = pa?.getBoundingClientRect(); return { kind: ui.modalKind, top: Math.round(r.top - cr.top), right: Math.round(cr.right - r.right), paperGap: pr ? Math.round(pr.top - r.bottom) : null, padding: parseFloat(getComputedStyle(c).paddingTop) * cr.width / c.offsetWidth }; });
      if (lx.kind === 'letter') { await t.shot('brief-x'); t.check(lx.top >= 0 && lx.top <= lx.padding && lx.right >= 0 && lx.right <= lx.padding && lx.paperGap !== null && lx.paperGap >= -2, `Brief: ✕ oben rechts oberhalb des Papiers (${lx.top} px von oben, ${lx.right} px von rechts, ${lx.paperGap} px bis zum Papier)`); await t.hw(() => window.__hw.ui.closeModal()); }
      else t.note(`Brief nicht offen (${lx.kind}) – ✕-Prüfung am Brief übersprungen`);
      await startPc(t); await toPlay(t);
      await t.hw(() => { const { game: g, ui } = window.__hw, s = g.s; for (const f of ['company', 'phone', 'loan', 'market', 'build']) s.feat[f] ||= s.day || 1; s.bills.hist.unshift({ m: '2010-11', day: s.day, items: [{ fac: 'kinder', rent: 320, elec: 0, kwh: 60, pausch: 1 }], other: {}, total: 320, st: 'ok' }); s.stats.bills = 1; ui.company(); });
      await t.advance(300); await t.wait(400);
      const costs = t.page.locator('#modal .bude-tabs').getByRole('tab', { name: 'Kosten', exact: true });
      const openBills = async () => {
        await costs.click();
        await t.page.locator('#bude-pane-costs').getByRole('button', { name: 'Abrechnungen im Handy', exact: true }).click();
      };
      await costs.click();
      // ✕ beim Scrollen (niedriges Fenster, damit die Bude wirklich scrollt)
      await t.page.setViewportSize({ width: 1366, height: 600 }); await t.wait(300);
      const x = await t.hw(async () => { const c = document.querySelector('#modal .modal-card'), xb = c.querySelector(':scope > .modal-x'), rel = () => { const cr = c.getBoundingClientRect(), r = xb.getBoundingClientRect(); return { top: Math.round(r.top - cr.top), right: Math.round(cr.right - r.right), inside: r.top >= cr.top && r.bottom <= cr.bottom }; }; const a = rel(); c.scrollTop = c.scrollHeight; await new Promise((r) => requestAnimationFrame(r)); const b = rel(); return { scroll: c.scrollTop, top0: a.top, top1: b.top, right1: b.right, inside: b.inside }; });
      await t.shot('bude-gescrollt');
      if (x.scroll > 0) t.check(x.inside && Math.abs(x.top1 - x.top0) <= 2, `✕ bleibt beim Scrollen oben rechts stehen (${x.scroll} px gescrollt; vorher ${x.top0} px, gescrollt ${x.top1} px vom oberen Rand, ${x.right1} px rechts)`);
      else t.note('Bude passt ohne Scrollen ins Fenster – ✕-Prüfung übersprungen');
      await t.page.setViewportSize({ width: 1366, height: 768 }); await t.wait(300);
      await openBills();
      await t.advance(200);
      let s = await modalState(t);
      t.check(s.kind === 'phone' && s.tab === 'konto', `Knopf öffnet das Handy auf „Konto“ (${JSON.stringify(s)})`);
      await t.shot('handy-konto');
      await t.press('Escape'); await t.wait(400); await t.advance(100);
      s = await modalState(t);
      t.check(s.kind === 'company' && !s.paused, `Esc im Handy: zurück in die Bude (${JSON.stringify(s)})`);
      // Reiterwechsel im Handy ist dieselbe Ebene
      await openBills(); await t.advance(200);
      await t.page.locator('#modal .ph-tabs [data-t="msgs"]').click(); await t.advance(200);
      s = await modalState(t); const tabOk = s.kind === 'phone' && s.tab === 'msgs';
      await t.press('Escape'); await t.wait(400); await t.advance(100);
      s = await modalState(t);
      t.check(tabOk && s.kind === 'company' && !s.paused, `Nach Reiterwechsel im Handy: Esc wieder zurück in die Bude (${JSON.stringify(s)})`);
      await t.press('Escape'); await t.wait(400); await t.advance(100);
      s = await modalState(t);
      t.check(!s.open && !s.paused, `Esc in der Bude: Fenster zu, keine Pause (${JSON.stringify(s)})`);
      await t.press('Escape'); await t.wait(500); await t.advance(100);
      s = await modalState(t);
      t.check(s.paused, `Erst das nächste Esc öffnet die Pause (${JSON.stringify(s)})`);
    },
  },
  {
    name: 'bank-nachricht-konto', title: 'Erste Monatsabrechnung: Bank-Nachricht nennt den Reiter „Konto“, nur eine Meldung statt zwei',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: PC läuft, Handy freigeschaltet, Tage bis zur ersten Abrechnung per game.advanceDay (window.__hw).');
      await startPc(t); await toPlay(t);
      const r = await t.hw(() => {
        const { game: g } = window.__hw, s = g.s; s.feat.phone ||= s.day || 1; s.flags.tutor = 0; s.envelope = 0; s.cash = Math.max(s.cash, 2000);
        const toasts = document.getElementById('toasts');
        toasts.replaceChildren();
        const added = new MutationObserver(() => {});
        added.observe(toasts, { childList: true });
        let n = 0; while (!(s.stats.bills > 0) && n++ < 70) g.advanceDay();
        const seen = added.takeRecords().flatMap(record => [...record.addedNodes]).map(el => el.textContent);
        added.disconnect();
        const bank = s.messages.filter((m) => m.from === 'Lindentaler Bank');
        return { bills: s.stats.bills || 0, text: bank[0]?.text || '', nBank: bank.length, unread: bank.filter((m) => !m.read).length, seen };
      });
      await t.advance(300); await t.shot('erste-abrechnung');
      const billing = /abgebucht|Abrechnung|Lindentaler Bank/i;
      const seen = r.seen.filter(text => billing.test(text));
      const visible = await t.page.locator('#toasts .toast:visible').filter({ hasText: billing }).allInnerTexts();
      t.check(r.bills === 1 && r.nBank === 1, `Erste Abrechnung gebucht, eine Bank-Nachricht (${r.bills}, ${r.nBank})`);
      t.check(/Details unter „Konto“\./.test(r.text) && !/PC → Bank|Handy → Konto/.test(r.text), `Text nennt den Reiter „Konto“: „${r.text}“`);
      t.check(seen.length === 1 && visible.length === 1 && /[\d.,]+ \$ abgebucht/.test(visible[0]),
        `Genau eine Meldung zur Abrechnung, mit Betrag sichtbar (${JSON.stringify({ seen, visible })})`);
      t.check(r.unread === 1, 'Die Bank-Nachricht steht trotzdem ungelesen im Handy');
    },
  },
  {
    name: 'handy-logbuch-hoehe', title: 'Handy und Logbuch: feste Fensterhöhe beim Reiterwechsel, Handy hochkant; Konto mit einem Block „Schulden“',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: PC läuft, Handy, Kontakte (Papas Darlehen), Konto und Logbuch per window.__hw.');
      await startPc(t); await toPlay(t);
      await t.hw(() => { const { game: g } = window.__hw, s = g.s; for (const f of ['company', 'phone', 'ranking', 'market', 'build', 'loan']) s.feat[f] ||= s.day || 1; s.bills.hist.unshift({ m: '2010-11', day: s.day, items: [{ fac: 'kinder', rent: 320, elec: 0, kwh: 60, pausch: 1 }], other: {}, total: 320, st: 'ok' }); s.stats.bills = 1; s.loan = 1200; });
      const size = () => t.hw(() => { const c = document.querySelector('#modal .modal-card'); return { w: c.offsetWidth, h: c.offsetHeight }; }); // offset*: ohne die Aufgeh-Animation (scale)
      const ph = {};
      for (const tab of ['msgs', 'contacts', 'konto']) { await t.hw((x) => window.__hw.ui.phone(x), tab); await t.advance(150); ph[tab] = await size(); }
      await t.hw(() => { const ui = window.__hw.ui; ui.phone('msgs'); const row = document.querySelector('#modal .ch-row'); row?.click(); }); await t.advance(150); ph.chat = await size();
      await t.shot('handy-chat');
      const hs = Object.values(ph).map((x) => x.h), ws = Object.values(ph).map((x) => x.w);
      t.check(Math.max(...hs) - Math.min(...hs) <= 2 && Math.max(...ws) - Math.min(...ws) <= 2, `Handy: Liste, Kontakte, Konto, Chat gleich groß (${JSON.stringify(ph)})`);
      t.check(ph.msgs.h > ph.msgs.w * 1.3, `Handy hochkant (${ph.msgs.w}×${ph.msgs.h})`);
      // Konto: Papas Darlehen genau einmal, mit denselben Knöpfen wie unter Kontakte → Papa
      await t.hw(() => window.__hw.ui.phone('konto')); await t.advance(150);
      const k = await t.hw(() => { const ph = document.querySelector('#modal .phone'), txt = ph.innerText; return { papa: (txt.match(/Papa|Umzugsdarlehen/g) || []).length, secs: [...ph.querySelectorAll('.ct-sec')].map((e) => e.textContent), btns: [...ph.querySelectorAll('.ct-loan button')].map((b) => b.textContent), bank: !!ph.querySelector('.kt-debt') }; });
      await t.shot('handy-konto');
      await t.hw(() => window.__hw.ui.phone('contacts')); await t.advance(150);
      const kc = await t.hw(() => [...document.querySelectorAll('#modal .ct-card.fam .ct-loan button')].map((b) => b.textContent));
      t.check(k.secs.filter((x) => x === 'Schulden').length === 1 && k.papa === 1, `Konto: ein Block „Schulden“, Papas Darlehen einmal (Abschnitte ${JSON.stringify(k.secs)}, ${k.papa}× Papa)`);
      t.check(k.btns.length > 0 && JSON.stringify(k.btns) === JSON.stringify(kc), `Dieselben Knöpfe wie unter Kontakte → Papa (${JSON.stringify(k.btns)} / ${JSON.stringify(kc)})`);
      t.check(k.bank, 'Bankkredit steht im selben Block');
      const rel = await t.hw(() => document.querySelector('#modal .ct-card.fam .ct-rel')?.innerText.trim() || '');
      t.check(/Beziehung/.test(rel), `Kontakte: die Punkte bei der Familie sind erklärt („${rel}“)`);
      // PC → Konto: derselbe Block
      t.note('Abkürzung: PC-Konto per ui.mk.renderBank in einem unsichtbaren Browser (Inhalt wie am Monitor).');
      const pc = await t.hw(() => { const mk = window.__hw.ui.mk; window.__hw.ui.resume(); mk.browser('pc'); mk.renderBank(); const ph = mk.el.querySelector('.mkb-bank .phone'), txt = ph.innerText; const out = { papa: (txt.match(/Papa|Umzugsdarlehen/g) || []).length, btns: [...ph.querySelectorAll('.ct-loan button')].map((b) => b.textContent), secs: [...ph.querySelectorAll('.ct-sec')].map((e) => e.textContent) }; mk.el = null; return out; });
      t.check(pc.papa === 1 && JSON.stringify(pc.btns) === JSON.stringify(k.btns) && pc.secs.filter(x => x === 'Schulden').length === 1, `PC → Konto wie im Handy (Abschnitte ${JSON.stringify(pc.secs)}, Knöpfe ${JSON.stringify(pc.btns)})`);
      // Logbuch
      const lb = {};
      for (const tab of ['rank', 'ach', 'log']) { await t.hw((x) => window.__hw.ui.ranking(x), tab); await t.advance(150); lb[tab] = await size(); }
      await t.shot('logbuch-chronik');
      const lh = Object.values(lb).map((x) => x.h);
      t.check(Math.max(...lh) - Math.min(...lh) <= 2, `Logbuch: Rangliste, Erfolge, Chronik gleich hoch (${JSON.stringify(lb)})`);
      await t.press('Escape'); await t.wait(300);
    },
  },
  {
    name: 'menue-c-kleinkram', title: 'Dock-Tasten bei 1366 px, „Klicken zum Spielen“ nicht über „E An den PC“, Netzteil ohne doppelten Namen, „Zeig mir wo“ bei Wartung',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: PC läuft, Funktionen und Fähigkeit „Wartung“ per window.__hw; Hinweise per world.onLockChange(false) und ui.prompt sichtbar gemacht.');
      await startPc(t); await toPlay(t);
      await t.hw(() => { const { game: g, ui } = window.__hw, s = g.s; for (const f of ['company', 'phone', 'ranking', 'market', 'build', 'skills', 'map', 'rigs']) s.feat[f] ||= s.day || 1; ui.dock(); ui.company(); });
      await t.advance(200);
      // Dock oben (Fensterleiste): jede Taste sichtbar, kein Knopf bricht um oder wird gestaucht, nichts unter dem Datumskasten
      const dockAt = async (W) => {
        await t.page.setViewportSize({ width: W, height: 768 }); await t.wait(300);
        return t.hw(() => { window.__hw.ui.dockFit(); const bs = [...document.querySelectorAll('#dock button')], d = document.getElementById('dock'), rb = document.getElementById('rbox'), r = d.getBoundingClientRect(); return { n: bs.length, keys: bs.filter((b) => getComputedStyle(b.querySelector('.key')).display !== 'none').length, noKey: bs.filter((b) => getComputedStyle(b.querySelector('.key')).display === 'none').map((b) => b.dataset.name), hs: [...new Set(bs.map((b) => Math.round(b.getBoundingClientRect().height)))], over: d.scrollWidth > d.clientWidth + 1, clip: bs.filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.dataset.name), l: Math.round(r.left), r: Math.round(r.right), date: getComputedStyle(rb).visibility === 'hidden' ? null : Math.round(rb.getBoundingClientRect().left) }; });
      };
      const dockCheck = (where, W, n, strict, keysNeeded) => {
        const ok = n.hs.length === 1 && !n.over && !n.clip.length && n.l >= 0 && (n.date == null || n.r <= n.date) && (!keysNeeded || n.keys === n.n);
        const msg = `${where}, ${W} px: Tasten ${n.keys}/${n.n}${n.noKey.length ? ` (ohne: ${n.noKey.join(', ')})` : ''}, eine Zeile (Höhen ${n.hs.join('/')}), ${n.over || n.clip.length ? `läuft über ${n.clip.join(', ')}` : 'nichts gestaucht'}, Dock ${n.l}–${n.r} px, Datum ${n.date == null ? 'ausgeblendet' : `ab ${n.date} px`}`;
        if (strict) t.check(ok, msg); else t.warn(ok, msg);
      };
      for (const W of [1366, 1280, 1100]) { const n = await dockAt(W); dockCheck('Fenster offen (Meine Bude)', W, n, W >= 1280, W >= 1280); if (W === 1366) await t.shot('dock-1366'); if (W === 1280) await t.shot('dock-1280'); }
      await t.hw(() => { const { ui, game: g } = window.__hw; ui.resume(); ui.openInspector(g.facObjects('kinder').find((x) => x.type === 'tower').uid); }); await t.advance(300);
      for (const W of [1366, 1280]) { const n = await dockAt(W); dockCheck('Inspektor offen (Datum sichtbar)', W, n, true, W >= 1366); if (W === 1280) await t.shot('dock-inspektor-1280'); }
      await t.hw(() => window.__hw.ui.resume()); await t.advance(200);
      await t.page.setViewportSize({ width: 1366, height: 768 }); await t.wait(300);
      await t.hw(() => window.__hw.ui.resume()); await t.advance(200);
      // Klick-Hinweis und Fadenkreuz-Hinweis gleichzeitig
      const ov = await t.hw(() => { const { ui, world: w } = window.__hw, prop = w.room.props.find((p) => p.label === 'PC-Monitor'); ui.prompt({ prop }); w.onLockChange?.(false); const c = document.getElementById('clickhint'), p = document.getElementById('prompt'); c.classList.remove('hidden'); p.classList.remove('hidden'); const a = c.getBoundingClientRect(), b = p.getBoundingClientRect(); return { a: [a.top, a.bottom].map(Math.round), b: [b.top, b.bottom].map(Math.round), txt: p.innerText.replace(/\s+/g, ' '), hit: !(a.bottom <= b.top || b.bottom <= a.top || a.right <= b.left || b.right <= a.left) }; });
      await t.shot('klickhinweis');
      t.check(!ov.hit, `„Klicken zum Spielen“ (${ov.a}) überlappt „${ov.txt}“ (${ov.b}) nicht`);
      await t.hw(() => { document.getElementById('clickhint').classList.add('hidden'); window.__hw.ui.prompt(null); });
      // Netzteile im Shop: Untertitel wiederholt die Watt aus dem Namen nicht
      const psu = await t.hw(() => { const { ui } = window.__hw; ui.cat = 'parts'; ui.partTab = 'psu'; ui.build(true); return [...document.querySelectorAll('#build .item.part')].map((c) => ({ n: c.querySelector('.t span').textContent, s: c.querySelector('.s').textContent })); });
      t.check(psu.length > 0 && psu.every((x) => !x.s.trim() || !x.n.includes(x.s.split(' · ')[0])), `Netzteile ohne doppelten Namen (${psu.map((x) => `${x.n} / „${x.s}“`).join(', ')})`);
      // Fähigkeiten: „Zeig mir wo“ bei Wartung führt zum Abschnitt Wartung im Inspektor
      await t.hw(() => { const { game: g } = window.__hw, s = g.s; s.sk ||= {}; g.learnSkill ? g.learnSkill('wartung') : null; if (!g.knows('wartung')) { (s.sk.known ||= {}).wartung = s.day || 1; } });
      const known = await t.hw(() => window.__hw.game.knows('wartung'));
      t.check(known, 'Abkürzung: Wartung gelernt');
      await t.hw(() => window.__hw.ui.skills('wartung')); await t.advance(400);
      const tip = await t.hw(() => { const b = document.querySelector('.tp-where'); return { has: !!b, can: document.querySelector('.skt-tip p, .tp-h + p')?.textContent || '' }; });
      t.check(tip.has, `Knopf „Zeig mir wo“ bei Wartung (Text „${tip.can}“)`);
      t.check(!/Du kannst Rigs entstauben/.test(tip.can), 'Text nennt nicht nur Rigs');
      if (tip.has) {
        await t.wait(600); await t.hw(() => document.querySelector('.tp-where').click()); await t.wait(500); await t.advance(200);
        const w = await t.hw(() => { const i = document.getElementById('inspector'), sec = [...document.querySelectorAll('#insp-ctrl .sec')].find((x) => x.querySelector('h4')?.textContent === 'Wartung'), r = sec?.getBoundingClientRect(), ir = i.getBoundingClientRect(); return { open: !i.classList.contains('hidden'), sec: !!sec, vis: !!r && r.top >= ir.top - 1 && r.bottom <= ir.bottom + 1, glow: !!sec?.classList.contains('sk-here') }; });
        await t.shot('zeig-mir-wo-wartung');
        t.check(w.open && w.sec && w.vis, `Inspektor offen, Abschnitt „Wartung“ da und im Blick (${JSON.stringify(w)})`);
      }
      await t.press('Escape'); await t.wait(300);
      // Aufstehen vom PC: solange man noch nicht laufen kann (0,9 s), steht kein „E An den PC“ im Fadenkreuz
      await toPlay(t); await faceMonitor(t); await t.advance(300); await sit(t);
      const atPc = await t.hw(() => document.body.classList.contains('at-monitor'));
      if (atPc) {
        await t.press('Escape');
        const seen = [];
        for (let i = 0; i < 12; i++) { await t.advance(100); seen.push(await t.hw(() => { const w = window.__hw.world, p = document.getElementById('prompt'); return { k: +(w.focusK || 0).toFixed(2), locked: !!(w.fc?.seat && w.focusK > 0), prompt: p && !p.classList.contains('hidden') && getComputedStyle(p).display !== 'none' && getComputedStyle(p).visibility !== 'hidden' ? p.innerText.replace(/\s+/g, ' ') : '' }; })); }
        const bad = seen.filter((x) => x.locked && x.prompt), after = seen.filter((x) => !x.locked);
        t.note(`Aufstehen: ${seen.map((x) => `${x.k}${x.locked ? 'L' : ''}${x.prompt ? `[${x.prompt}]` : ''}`).join(' ')}`);
        t.check(!bad.length, `Beim Aufstehen kein E-Hinweis, solange E/Laufen noch gesperrt ist (${bad.length} von ${seen.filter((x) => x.locked).length} Bildern mit Hinweis)`);
        t.check(after.length > 0 && after.some((x) => x.prompt), `Danach ist „E An den PC“ wieder da (${after.map((x) => x.prompt || '–').slice(0, 3).join(' | ')})`);
      } else t.note('Kein Monitor-Zoom – Aufstehen nicht geprüft');
    },
  },
];

SCENARIOS_MENUE_C.push(
  {
    name: 'chat-handy-esc', title: 'Gehaltenes Esc geht im Handy genau eine Ebene zurück',
    async run(t) {
      await t.newGame('normal'); await toPlay(t);
      t.note('Handy freigeschaltet, eine Nachricht von Deniz per window.__hw.');
      await t.hw(() => { const g = window.__hw.game; g.s.feat.phone = g.s.day; g.pushMsg({ from: 'Deniz', text: 'Bin gleich da.' }); });
      await t.press('KeyH');
      await t.page.locator('#modal .ch-row[data-who="Deniz"]').click();
      t.check(await t.page.locator('#modal .ch-back').isVisible(), 'Gespräch ist einspaltig');
      const holdEsc = async () => {
        await t.page.keyboard.down('Escape');
        await t.wait(650);
        // Playwright erzeugt ohne echte Systemtastatur keine automatische Wiederholung.
        if (await t.hw(() => window.__hwRealLock !== 'chrome')) await t.page.keyboard.down('Escape');
        await t.page.keyboard.up('Escape'); await t.advance(120);
      };
      await holdEsc();
      t.check((await modalState(t)).kind === 'phone' && await t.page.locator('#modal .ch-list').isVisible(), 'Erster Druck führt zur Liste');
      await t.shot('esc-liste'); await holdEsc();
      const closed = await modalState(t);
      t.check(!closed.open && !closed.paused, 'Zweiter Druck schließt nur das Handy');
      await t.press('Escape'); await t.wait(150);
      t.check((await modalState(t)).paused, 'Dritter Druck öffnet die Pause');
    },
  },
  {
    name: 'chat-liste-breite', title: 'Name, Vorschau, Datum und Frist passen bei 1340×756 und 960×540',
    async run(t) {
      await t.newGame('normal'); await toPlay(t);
      t.note('Handy, lange Nachricht und Opas Angebot per window.__hw.');
      await t.hw(() => {
        const g = window.__hw.game; g.s.feat.phone = g.s.day;
        g.pushMsg({ from: 'Herr Lindqvist', text: 'Sammelangebot: zehn Netzteile inklusive aller Kabel und Lieferung aus Göteborg.' });
        g.openEvent({ id: 'auftrag_opa_leitung', expire: 10 }, 'opa-breite');
      });
      await t.press('KeyH');
      for (const [width, height] of [[1340, 756], [960, 540]]) {
        await t.page.setViewportSize({ width, height }); await t.advance(180);
        const r = await t.hw(() => {
          const list = document.querySelector('#modal .ch-list'), ph = document.querySelector('#modal .phone').getBoundingClientRect();
          return { count: list.children.length, fit: [...list.querySelectorAll('.ch-row, .ch-side')].every(el => {
            const b = el.getBoundingClientRect(); return b.width > 0 && b.left >= ph.left - 1 && b.right <= ph.right + 1;
          }), clip: list.scrollWidth <= list.clientWidth + 1, chip: !!list.querySelector('.ch-deadline'), unread: !!list.querySelector('.ch-n') };
        });
        t.check(r.count >= 2 && r.fit && r.clip && r.chip && r.unread, `Liste bei ${width}×${height} passt (${JSON.stringify(r)})`);
        await t.shot(`liste-${width}`);
      }
    },
  },
  {
    name: 'chat-deniz-am-pc', title: 'Deniz schreibt am ersten PC, das Monitorbild liest die Nachricht nicht',
    async run(t) {
      await t.newGame('normal'); await toPlay(t);
      t.note('Brief, Teile, Einbau und Einschalten per window.__hw. Kamera zum Monitor, Hinsetzen wie mit E.');
      await startPc(t); await faceMonitor(t); await t.advance(1200);
      const toast = t.page.locator('#toasts .toast.msg').filter({ hasText: 'Neue Nachricht am PC' }).first();
      await toast.waitFor({ state: 'visible', timeout: 20000 });
      t.check(await toast.locator('.ch-av').count() === 1, 'Der Eingang ohne Handy zeigt ein Gesicht');
      t.note('Für das Einzelbeispiel sind die weiteren Nachrichten vom PC-Start bereits gelesen. Nur m0 bleibt ungelesen.');
      await t.hw(() => { for (const m of window.__hw.game.s.messages) if (m.id !== 'm0') m.read = true; });
      const { drawn } = await texture(t);
      t.check(drawn.chats > 0 && drawn.texts?.some(text => text.includes('Deniz')) && drawn.tabs?.includes('Nachrichten (1)'), 'Monitor-Textur enthält Deniz und den Zähler 1');
      t.check(await t.hw(() => window.__hw.game.s.messages.some(m => m.id === 'm0' && !m.read)), 'Zimmeransicht lässt Deniz ungelesen');
      await t.shot('deniz-am-monitor'); await texShot(t, 'deniz-textur');
      const entering = await t.hw(() => {
        const { ui, world: w } = window.__hw, view = ui.mk.chat, instant = view.constructor.instant;
        view.constructor.instant = false;
        ui.useProp(w.room.props.find(p => p.label === 'PC-Monitor'));
        const thread = view.el.querySelector('.ch-thread');
        return { instant, wide: view.wide, dots: !!thread?.querySelector('.ch-typing'), newTag: !!thread?.querySelector('.ch-new'),
          motion: !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.body.classList.contains('lowfx') };
      });
      if (entering.wide) t.check(entering.newTag && (entering.dots || !entering.motion), 'Neuer Verlauf ist beim Hinsetzen markiert, bei Bewegung mit Tippen-Punkten');
      await t.shot('deniz-eingang'); await t.advance(1800);
      const pane = t.page.locator('#mon3d .mkb-msgs:visible, #mkwin:not(.hidden) .mkb-msgs:visible').first();
      const row = pane.locator('.ch-row[data-who="Deniz"]');
      if (!(await pane.locator('.ch-thread[aria-label="Deniz"]').count())) await row.click();
      const log = pane.locator('.ch-log');
      await log.click();
      await t.hw(value => { window.__hw.ui.mk.chat.constructor.instant = value; }, entering.instant);
      t.check(/Ey, meine alte Grafikkarte/.test(await log.innerText()) && /Internetgeld/.test(await log.innerText()), 'Beide Sätze im Verlauf');
      t.check(await pane.locator('.ch-foot button').count() === 0 && await t.hw(() => window.__hw.game.s.messages.find(m => m.id === 'm0').read), 'Gelesen, ohne Antwortleiste');
      await t.shot('deniz-gespraech'); await t.press('Escape');
    },
  },
);
