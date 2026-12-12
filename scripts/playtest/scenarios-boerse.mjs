// Börsen-Szenarien (Runde 2, Fixer „Börse“): Limit-Orders im Vermögen, Börsenpleite, Chart-Spitzen und Achsen, Gebühr und Optionen,
// dazu die game.js-Funde aus „Bauen & Shop“ (PC ohne System, Kontingent, Sicherung). Format wie scenarios.mjs.
import { toDay } from '../../src/data/history.js';
import { fmtCoin, fmtUSD } from '../../src/sim/game.js';

// Abkürzung: Tutorial überspringen, PC läuft (Keller und Einbau über window.__hw)
const quickStart = async (t) => {
  await t.newGame('normal');
  await t.hw(() => { const g = window.__hw.game, s = g.s; for (const k of Object.keys(s.loose || {})) g.pickUp(k); ['mobo', 'cpu', 'psu'].forEach((k) => g.installLoose(1, k)); g.startMining(1); if (s.letters) { s.letters.deniz = 1; s.letters.papa = 1; } });
  t.note('Teile, Einbau und Einschalten über window.__hw (nicht Thema dieses Tests)');
};
const unlockTrading = async (t, day) => {
  await t.hw((d) => { const g = window.__hw.game, s = g.s; s.day = d; for (const f of ['market', 'build', 'coins', 'buycoins', 'cold', 'autosell']) s.feat[f] ||= d; ((s.sk ||= {}).known ||= {}).limit = d; s.flags.tutor = 0; s.ev.open = null; s.ev.later = []; s.envelope = 0; g.dayUpdate(true); }, day);
  t.note(`Datum ${new Date(day * 864e5).toISOString().slice(0, 10)}, Börse, Kaufen, Cold-Wallet, Auto-Verkauf und Limit-Orders über window.__hw`);
};
// Börse als Fenster öffnen und mitschreiben, was der Chart als Text zeichnet (Achsen, Etiketten)
const chartTexts = (t) => t.hw(() => {
  const mk = window.__hw.ui.mk, P = CanvasRenderingContext2D.prototype, orig = P.fillText, out = [];
  P.fillText = function (txt, x, y) { out.push({ t: String(txt), x: Math.round(x), y: Math.round(y), base: this.textBaseline }); return orig.apply(this, arguments); };
  try { mk.hov = null; mk.colKey = null; mk.chart(); } finally { P.fillText = orig; }
  const L = mk.layout; return { texts: out, n: L?.n, cols: (L?.cols || []).map((k) => (k ? [k.lo[1], k.hi[1], k.hi[0]] : null)) };
});
const openMarket = (t, coin = 'BTC', range = 30) => t.hw(([c, r]) => { const ui = window.__hw.ui; ui.marketCoin = c; ui.range = r; if (!ui.mk.where) ui.mk.openTab('market'); else ui.mk.render(); }, [coin, range]);

export const SCENARIOS_BOERSE = [
  {
    name: 'boerse-verlauf', title: 'Verkauf mit Verlauf, Kursmarke, erstem BTC-Halving und nächster Abrechnung',
    async run(t) {
      await quickStart(t); await unlockTrading(t, toDay('2013-12-30'));
      await t.hw(() => {
        const { game: g } = window.__hw;
        g.s.wallet.BTC.ex = 2; g.s.frac = 0; g.s.cash = 20;
        g.s.flags.boughtGpu = 1;
        const pc = g.findObj(1); pc.parts.gpus.push('rhd5770'); pc.mode = 'on'; pc.coin = 'BTC';
        g.dayUpdate(true);
      });
      await openMarket(t, 'BTC', 99999);
      await t.wait(250);
      const before = await t.hw(() => {
        const { mk } = window.__hw.ui;
        return { bill: !!mk.pg.querySelector('.mkp-bill'), history: !!mk.pg.querySelector('.mkp-history') };
      });
      t.check(!before.bill && !before.history, 'Vor der ersten Rechnung und dem ersten Trade sind beide Bereiche ausgeblendet');
      const beforeSale = await t.hw(() => {
        const { game: g, ui: { mk } } = window.__hw;
        g.s.stats.bills = 1; g.billAcc().other.staff = 1500; mk.render();
        const top = mk.pg.querySelector('.mkp-act').getBoundingClientRect().top;
        mk.pg.querySelector('.mkp-big.sell').click();
        mk.pg.querySelector('[data-g="k"] [data-v="0.5"]').click();
        const cash = g.s.cash;
        mk.pg.querySelector('.mkp-ok').click();
        return { top, cash };
      });
      const r = await t.hw(() => {
        const { game: g, ui: { mk } } = window.__hw;
        const sale = g.s.trades.at(-1), mark = mk.layout.marks.find(m => m.side === 'sell' && m.d === sale?.d);
        return { cash: g.s.cash, usd: sale?.usd, mark, halvings: mk.layout.halvings,
          buttons: mk.pg.querySelector('.mkp-act').getBoundingClientRect().top };
      });
      t.check(Math.abs(r.buttons - beforeSale.top) < 1, 'Die Handelsknöpfe stehen nach dem ersten Trade auf gleicher Höhe');
      t.check(Number.isFinite(r.mark?.x) && Number.isFinite(r.mark?.y), 'Dreieck am Verkaufstag im sichtbaren Chart');
      const total = t.page.locator('#mkwin .mkp-rng [data-range="all"]');
      t.check(await total.getAttribute('aria-pressed') === 'true' && r.halvings.some(h => h.d === toDay('2012-11-28')),
        '„Gesamt“ zeigt das BTC-Halving vom 28.11.2012');
      const log = t.page.locator('#mkwin .mkp-log');
      t.check(!await log.locator('.mkp-history').isVisible(), 'Der Verlauf ist nach dem Verkauf eingeklappt');
      await log.locator('summary').click();
      const rows = log.locator('.mkp-trade');
      t.check(await rows.first().isVisible(), '„Verlauf“ klappt die Verkaufszeile auf');
      const credit = r.cash - beforeSale.cash;
      const amounts = await rows.locator(':scope > b').allTextContents();
      const labels = await rows.locator(':scope > strong').allTextContents();
      t.check(await rows.count() === 1 && labels[0] === 'Verkauft' && credit > 0 && Math.abs(credit - r.usd) < 1e-8 &&
        amounts[0] === `+${fmtUSD(credit)}`, `Verkaufszeile stimmt mit der Gutschrift überein (${amounts[0]} / ${fmtUSD(credit)})`);
      const next = await t.hw(() => {
        const { game: g, ui: { mk } } = window.__hw;
        g.s.day++; g.dayUpdate(true); mk.render();
        const facts = [...mk.pg.querySelectorAll('.mkp-fact')], rects = facts.map(f => f.getBoundingClientRect());
        const fit = facts.every(f => [...f.children].every(e => e.scrollWidth <= e.clientWidth + 1));
        const p = g.price('BTC'), sale = g.s.trades.at(-1);
        return { fit: fit && facts[1].textContent.includes('BTC/Tag') && rects.every((r, i) => !i || (r.top === rects[0].top && r.left >= rects[i - 1].right)),
          bill: facts[2].innerText, gap: g.billEstimate() - g.s.cash, good: p < sale.p, trend: mk.pg.querySelector('.mkp-trend').className };
      });
      t.check(next.fit, 'Bei 1366 × 768 stehen alle drei Felder nebeneinander und ihre Texte passen');
      t.check(/Nächste Abrechnung/i.test(next.bill) && /morgen/.test(next.bill) && next.bill.includes('fehlen ~' + fmtUSD(next.gap)), 'Abrechnung nennt Termin und fehlendes Bargeld');
      t.check(next.trend.includes(next.good ? 'mkp-gain' : 'mkp-loss'), 'Kursänderung seit Verkauf aus Sicht des Spielers eingefärbt');
      await t.hw(() => window.__hw.ui.mk.pg.querySelector('.mkp-history').scrollIntoView({ block: 'nearest' }));
      await t.shot('nach-verkauf');
      const painted = await t.hw(() => {
        const { game: g, world, ui } = window.__hw;
        for (const msg of g.s.messages) msg.read = true;
        g.learned('build'); ui.mk.pcTab = 'market';
        const screen = world.room.screens.find(sc => sc.kind === 'pc' && sc.mesh);
        const ctx = screen.canvas.getContext('2d'), draw = ctx.drawImage;
        let chart = false;
        ctx.drawImage = function (source, ...args) {
          if (source === ui.mk.mir?.pg.querySelector('canvas')) chart = true;
          return draw.call(this, source, ...args);
        };
        try { screen.sig = ''; world.drawScreens(); } finally { delete ctx.drawImage; }
        return { chart, tab: screen.drawn?.tab, px: screen.drawn?.px, expected: ui.mk.pg.querySelector('.mkp-px').textContent,
          line: ui.mk.mir?.el.querySelector('.mkb-tab.on .tab-line')?.offsetHeight, texts: screen.drawn?.texts?.join(' ') || '' };
      });
      t.check(painted.tab === 'Börse' && painted.line === 3 && painted.px === painted.expected && painted.chart,
        `Der 3D-Monitor übernimmt Reiter, Kurs und Chart (${JSON.stringify(painted)})`);
      t.check(/Nächste Abrechnung/i.test(painted.texts) && /Verlauf/.test(painted.texts) && !/Verkauft/.test(painted.texts), 'Der 3D-Monitor zeigt Abrechnung und eingeklappten Verlauf');
      const open = await t.hw(() => {
        const { game: g, ui: { mk } } = window.__hw;
        g.s.bills.open = { amt: 1500, fee: 5 }; mk.render();
        return mk.pg.querySelector('.mkp-bill.mkp-loss')?.innerText;
      });
      t.check(/Offene Rechnung/i.test(open) && open.includes('1.505 $'), 'Offene Rechnung zeigt rot den Betrag samt Gebühren');
      await openMarket(t, 'LTC', 99999);
      const alt = await t.hw(() => {
        const { mk } = window.__hw.ui;
        return !mk.pg.querySelector('.mkp-history') && !mk.layout.marks.length && !mk.layout.halvings.length;
      });
      t.check(alt, 'Bei Litecoin fehlen der BTC-Verlauf und die BTC-Marken');
      t.note('Kontostand, Bestand, Rechnungen und Datum über window.__hw gesetzt. Verkauf über die drei Börsenknöpfe.');
    },
  },
  {
    name: 'boerse-pc-rahmen', title: 'PC-Rahmen: volle Zone, gleich gewichteter Handel, Menge per Taste und Esc in zwei Schritten',
    async run(t) {
      await quickStart(t); await unlockTrading(t, toDay('2013-12-30'));
      await t.hw(() => {
        const { game: g, ui } = window.__hw;
        g.s.cash = 1000; g.s.wallet.BTC.ex = 2; g.s.stats.sold = 1;
        ui.mk.openTab('market');
      });
      await t.wait(250);
      const r = await t.hw(() => {
        const root = getComputedStyle(document.documentElement), scale = parseFloat(root.getPropertyValue('--ui-skala'));
        const frame = document.querySelector('#mkwin .mkw-card'), rect = frame.getBoundingClientRect(), body = getComputedStyle(document.body);
        const { mk } = window.__hw.ui, sell = mk.pg.querySelector('.mkp-big.sell'), buy = mk.pg.querySelector('.mkp-big.buy');
        const topGap = rect.top / scale - Math.max(parseFloat(root.getPropertyValue('--top-h')), ...['#top', '.hud-goal-slot'].map(sel => document.querySelector(sel).getBoundingClientRect().bottom / scale));
        const bottomGap = (innerHeight - rect.bottom) / scale;
        const edge = parseFloat(root.getPropertyValue('--edge-gap'));
        const toasts = Math.min(3, document.querySelectorAll('#toasts .toast').length);
        const reserve = toasts * (40 + parseFloat(body.getPropertyValue('--sp-2')));
        const centered = Math.abs(rect.left - (innerWidth - rect.right)) < 1;
        return { topGap, bottomGap, edge, reserve, centered, height: sell.offsetHeight, same: Math.abs(sell.offsetWidth - buy.offsetWidth) <= 1 &&
          getComputedStyle(sell).backgroundColor === getComputedStyle(buy).backgroundColor,
          primary: mk.pg.querySelectorAll('.btn.primary').length, close: frame.querySelector('.mkb-x kbd')?.textContent };
      });
      t.check(r.centered && Math.abs(r.topGap - r.edge) < 1 && Math.abs(r.bottomGap - r.edge - r.reserve) < 1,
        `PC-Rahmen waagerecht mittig, zwischen HUD und Meldungszone (${JSON.stringify(r)})`);
      t.check(r.same && r.height === 56 && r.primary === 0 && r.close === 'Esc', 'Kaufen und Verkaufen sind gleich große Zweitknöpfe, der Kopf zeigt Esc');
      const frame = t.page.locator('#mkwin .mkb');
      const tabFocused = program => frame.locator(`.mkb-tab[data-program="${program}"]`).evaluate(el =>
        document.activeElement === el && el.matches(':focus-visible'));
      t.check(await frame.evaluate(el => document.activeElement === el), 'Der PC-Rahmen hat beim Öffnen den Fokus');
      await t.press('ArrowRight');
      t.check(await tabFocused('market'), 'Pfeiltaste führt vom Rahmen zum aktiven Börsenreiter');
      await t.press('ArrowLeft');
      t.check(await tabFocused('shop') && await frame.getAttribute('data-tab') === 'shop', 'Pfeiltaste wechselt zum Shop und zeigt den Fokus');
      await t.press('ArrowRight');
      await t.press('Tab');
      t.check(await frame.locator('.mkb-x').evaluate(el => document.activeElement === el && el.matches(':focus-visible')),
        'Tab führt von den Reitern zum Schließen-Knopf');
      const market = t.page.locator('#mkwin .mkp-win');
      await market.locator('.mkp-big.sell').click();
      await t.press('Digit2');
      const chips = await market.locator('.mkp-chips[data-g="k"] button').evaluateAll(buttons =>
        buttons.map(b => ({ text: b.textContent, pressed: b.getAttribute('aria-pressed'), bg: getComputedStyle(b).backgroundColor })));
      t.check(chips[1]?.text === '50 %' && chips[1].pressed === 'true' &&
        chips.filter(b => b.pressed === 'true').length === 1 && chips.every((b, i) => i === 1 || b.bg !== chips[1].bg),
      'Taste 2 wählt 50 % und hebt den Chip farblich ab');
      t.check(await market.locator('.btn.primary.mkp-ok').count() === 1, 'Die Mengenwahl hat genau einen Hauptknopf');
      await t.shot('mengenwahl');
      await t.page.keyboard.down('Escape');
      await t.page.keyboard.down('Escape');
      await t.page.keyboard.up('Escape');
      t.check(await market.isVisible() && !await market.locator('.mkp-pick').count(), 'Gehaltenes Esc schließt nur die Mengenwahl');
      await t.press('Escape');
      t.check(!await market.isVisible(), 'Ein weiterer Druck schließt die Börse');

      await t.hw(() => {
        const { game: g, ui } = window.__hw;
        g.s.stats.bills = 1;
        g.s.papaLoan = { total: 1000, left: 1000, paid: 0, since: g.s.day };
        g.s.cash = 2000;
        ui.mk.atPc({ label: 'Fernseher' }, 'both');
      });
      const pc = t.page.locator('#mkwin .mkb');
      await pc.locator('.mkb-tab[data-program="bank"]').click();
      const bank = pc.locator('.mkb-bank');
      t.check(await bank.locator('.kt-head .value-tile').count() === 2, 'Das Konto zeigt Kontostand und nächste Abrechnung in zwei Kacheln');
      const primary = bank.locator('.btn.primary');
      t.check(await primary.count() === 1 && (await primary.innerText()).includes('Alles zurückzahlen'), 'Die vollständige Rückzahlung ist die Hauptaktion');
      const rate = bank.locator('.ct-loan .btn:not(.primary)');
      await rate.click();
      t.check(await t.hw(() => window.__hw.game.papaLeft()) === 900, 'Der Zweitknopf tilgt eine Rate von 100 $');
      await t.shot('konto');
    },
  },
  {
    name: 'boerse-limit-vermoegen', title: 'Limit-Order: reservierte Coins zählen weiter zu Vermögen, „Du hast“ und Testhaken',
    async run(t) {
      await quickStart(t); await unlockTrading(t, toDay('2013-11-26'));
      const r = await t.hw(() => {
        const g = window.__hw.game, s = g.s, mk = window.__hw.ui.mk; s.wallet.BTC.ex = 12; s.wallet.BTC.cold = 0; g.dayUpdate(true);
        const nw0 = g.netWorthFast(), cv0 = g.coinValue().all, tt0 = JSON.parse(window.render_game_to_text()).btc;
        const ok = g.limitAdd('BTC', 6, 1150); mk.openTab('market');
        return { ok, nw0, nw1: g.netWorthFast(), cv0, cv1: g.coinValue().all, hold: mk.hold('BTC'), tt0, tt1: JSON.parse(window.render_game_to_text()).btc, facts: mk.pg.querySelector('.mkp-facts').innerText };
      });
      t.check(r.ok, 'Limit-Order gesetzt');
      t.check(Math.abs(r.nw1 - r.nw0) < 1, `Vermögen bleibt gleich (${Math.round(r.nw0)} → ${Math.round(r.nw1)} $)`);
      t.check(Math.abs(r.cv1 - r.cv0) < 1, `Coin-Wert bleibt gleich (${Math.round(r.cv0)} → ${Math.round(r.cv1)} $)`);
      t.check(r.hold.total >= 11.99 && Math.abs(r.hold.lim - 6) < 1e-9, `„Du hast“ zählt die Order mit (${r.hold.total} BTC, davon ${r.hold.lim} in der Order)`);
      t.check(/davon 6,0+ in Limit-Order/.test(r.facts), `Text nennt die Order („${r.facts.replace(/\s+/g, ' ')}“)`);
      t.check(Math.abs(r.tt1 - r.tt0) < 0.01, `render_game_to_text: btc bleibt (${r.tt0} → ${r.tt1})`);
    },
  },
  {
    name: 'boerse-limit-pleite', title: 'Börsenpleite trifft auch Coins in offenen Limit-Orders (sie liegen auf der Börse)',
    async run(t) {
      await quickStart(t); await unlockTrading(t, toDay('2014-02-23'));
      const r = await t.hw(() => { const g = window.__hw.game, s = g.s; s.wallet.BTC.ex = 12; s.wallet.BTC.cold = 2; s.limits = []; g.limitAdd('BTC', 6, 99999); const k = Math.min(1, 0.7 * g.diff('exLoss')); g.exchangeCrash(0.7, 'Test'); return { lim: (s.limits || []).reduce((a, l) => a + l.n, 0), ex: s.wallet.BTC.ex, cold: s.wallet.BTC.cold, k }; });
      t.check(Math.abs(r.lim - 6 * (1 - r.k)) < 1e-6 && Math.abs(r.ex - 6 * (1 - r.k)) < 1e-6, `Order und freie Coins verlieren gleich viel (Order ${r.lim.toFixed(3)}, frei ${r.ex.toFixed(3)} BTC, Verlust ${Math.round(r.k * 100)} %)`);
      t.check(r.cold === 2, `Cold-Wallet bleibt heil (${r.cold} BTC)`);
    },
  },
  {
    name: 'boerse-chart-spitzen', title: 'Chart „Gesamt“ zeigt echte Hochs (Dez. 2013, Dez. 2017, Nov. 2021), Tooltip nennt den echten Tageswert',
    async run(t) {
      await quickStart(t);
      for (const [day, peak, txt] of [[toDay('2014-01-05'), 1132, '1.132 $'], [toDay('2017-12-31'), 19190, '19.190 $'], [toDay('2021-12-20'), 67560, '67.560 $']]) {
        await unlockTrading(t, day); await openMarket(t, 'BTC', 99999); await t.wait(300);
        const c = await chartTexts(t), mx = Math.max(...c.cols.filter(Boolean).map((k) => k[1]));
        t.check(mx >= peak * 0.999, `höchster gezeichneter Wert ${mx} $ ≈ echtes Hoch ${peak} $`);
        const tip = await t.hw(() => { const mk = window.__hw.ui.mk, L = mk.layout; let bi = 0; L.cols.forEach((k, i) => { if (k && k.hi[1] > (L.cols[bi]?.hi[1] || 0)) bi = i; }); mk.hov = bi; mk.hovY = 0; mk.chart(); const s = mk.pg.querySelector('.mkp-tip').innerText; mk.hov = null; mk.chart(); return s; });
        t.check(tip.includes(txt), `Tooltip an der Spitze: „${tip.replace(/\s+/g, ' ')}“`);
      }
    },
  },
  {
    name: 'boerse-chart-achsen', title: 'Chart: Jahresstriche bei „Gesamt“, Monate bei „1 Jahr“, log. Achse ohne Überlappung, Limit-Linie mit Etikett',
    async run(t) {
      await quickStart(t); await unlockTrading(t, toDay('2017-12-31')); await openMarket(t, 'BTC', 99999); await t.wait(300);
      const all = await chartTexts(t), years = all.texts.filter((q) => /^20\d\d$/.test(q.t)).map((q) => q.t);
      t.check(years.length >= 3, `„Gesamt“: Jahreszahlen an der Achse (${years.join(' · ')})`);
      await openMarket(t, 'BTC', 365); await t.wait(200);
      const yr = await chartTexts(t), mons = yr.texts.filter((q) => /^(Jan\.|Feb\.|März|Apr\.|Mai|Juni|Juli|Aug\.|Sep\.|Okt\.|Nov\.|Dez\.|20\d\d)$/.test(q.t)).map((q) => q.t);
      t.check(mons.length >= 4, `„1 Jahr“: Monate an der Achse (${mons.join(' · ')})`);
      await unlockTrading(t, toDay('2021-05-20')); await openMarket(t, 'DOGE', 365); await t.wait(200);
      const dg = await chartTexts(t), ax = dg.texts.filter((q) => / \$$/.test(q.t) && !q.t.startsWith('Limit')).sort((a, b) => a.y - b.y);
      const close = ax.slice(1).filter((q, i) => q.y - ax[i].y < 11).map((q, i) => `${ax[i].t}/${q.t}`);
      t.check(ax.length >= 2 && !close.length, `DOGE log. Achse: ${ax.map((q) => q.t).join(', ')} – nichts übereinander (${close.join(', ') || 'ok'})`);
      await unlockTrading(t, toDay('2013-11-26'));
      await t.hw(() => { const g = window.__hw.game, s = g.s; s.wallet.BTC.ex = 12; s.limits = []; g.limitAdd('BTC', 6, 1150); });
      await openMarket(t, 'BTC', 30); await t.wait(200);
      const lm = await chartTexts(t), lab = lm.texts.find((q) => q.t.startsWith('Limit'));
      t.check(!!lab && lab.t === 'Limit 1.150 $', `Limit-Order als Linie mit Etikett im Chart („${lab?.t || '–'}“)`);
      await t.shot('chart-limit');
    },
  },
  {
    name: 'boerse-gebuehr-optionen', title: 'Vorschau nennt die Gebühr; Optionen als kurze Zeilen mit Tooltip; 7-Tage-Schalter nur, wenn er wirkt',
    async run(t) {
      await quickStart(t); await unlockTrading(t, toDay('2013-11-26'));
      await t.hw(() => { const g = window.__hw.game, s = g.s; s.cash = 1000; s.wallet.BTC.ex = 12; s.wallet.BTC.cold = 1; s.stats.sold = 1; s.payoutCold = false; s.autoSell.BTC = 0.5; s.limits = []; });
      await openMarket(t, 'BTC', 30); await t.wait(200);
      const sell = await t.hw(() => { const mk = window.__hw.ui.mk; mk.openPicker('sell'); const a = mk.pg.querySelector('.mkp-prev').innerText; mk.openPicker('limit'); const b = mk.pg.querySelector('.mkp-prev').innerText; mk.openPicker('buy'); const c = mk.pg.querySelector('.mkp-prev').innerText; mk.closePicker(); return { a, b, c }; });
      t.check(/Gebühr 1,5 % \(−[\d.,]+ \$\)/.test(sell.a), `Verkaufen: „${sell.a.replace(/\s+/g, ' ')}“`);
      t.check(/Gebühr 0,5 % \(−[\d.,]+ \$\)/.test(sell.b), `Limit: „${sell.b.replace(/\s+/g, ' ')}“`);
      t.check(/Gebühr 1,5 %/.test(sell.c), `Kaufen: „${sell.c.replace(/\s+/g, ' ')}“`);
      const opt = await t.hw(() => [...window.__hw.ui.mk.pg.querySelectorAll('.mkp-more .mkp-opt')].map((e) => ({ t: e.innerText.replace(/\s+/g, ' ').trim(), tip: e.title })));
      t.check(opt.length >= 4 && opt.every((o) => o.tip.length > 10), `Optionen je mit Tooltip: ${opt.map((o) => `„${o.t}“`).join(', ')}`);
      t.check(opt.some((o) => /Vom Geschürften gleich verkaufen: 50 %/.test(o.t)), 'Auto-Verkauf heißt „Vom Geschürften gleich verkaufen“');
      t.check(opt.some((o) => /7-Tage-Schnitt/.test(o.t)), '7-Tage-Schalter da, solange Auto-Verkauf läuft und die Cold-Wallet-Auszahlung aus ist');
      const off = await t.hw(() => { const s = window.__hw.game.s, mk = window.__hw.ui.mk; s.payoutCold = true; mk.render(); const a = mk.pg.querySelector('.mkp-more').innerText; s.payoutCold = false; s.autoSell.BTC = 0; mk.render(); const b = mk.pg.querySelector('.mkp-more').innerText; return { a, b }; });
      t.check(!/7-Tage/.test(off.a), '7-Tage-Schalter weg, solange „Neue Coins gleich in die Cold-Wallet“ an ist');
      t.check(!/7-Tage/.test(off.b), '7-Tage-Schalter weg bei Auto-Verkauf 0 %');
      await t.shot('optionen');
      const bounds = await t.hw(() => {
        const { game: g, ui: { mk } } = window.__hw, s = g.s;
        s.trades = Array.from({ length: 5 }, (_, i) =>
          ({ d: s.day - i, coin: 'BTC', side: 'sell', n: 1, p: g.price('BTC'), usd: 100 }));
        s.autoSell.BTC = 0.5;
        mk.render();
        mk.openPicker('sell');
        mk.pg.querySelector('.mkp-log').open = true;
        const content = mk.pg.querySelector('.mkp-content'), bar = mk.pg.querySelector('.mkp-act');
        const before = bar.getBoundingClientRect().top;
        content.scrollTop = content.scrollHeight;
        const last = [...content.querySelectorAll('.mkp-opt')].at(-1).getBoundingClientRect();
        const clip = content.getBoundingClientRect(), after = bar.getBoundingClientRect().top;
        return { before, after, scroll: content.scrollTop, top: clip.top, bottom: Math.min(clip.bottom, after), lastTop: last.top, lastBottom: last.bottom };
      });
      t.check(bounds.scroll > 0 && Math.abs(bounds.before - bounds.after) < 1 &&
        bounds.lastTop >= bounds.top - 1 && bounds.lastBottom <= bounds.bottom + 1,
      `Letzte Einstellungszeile vollständig über der festen Handelsleiste (${JSON.stringify(bounds)})`);
    },
  },
  {
    name: 'boerse-ertrag-texte', title: '„schürft ≈ X/Tag“ wie die Gutschrift (coinRates), Text nach dem Verkauf aller Coins',
    async run(t) {
      await quickStart(t);
      await t.hw(() => { const g = window.__hw.game; g.s.feat.market ||= g.s.day; g.s.stats.sold = 1; g.s.wallet.BTC.ex = 0; g.s.frac = 0.01; g.dayUpdate(true); });
      await openMarket(t, 'BTC', 30); await t.wait(200);
      const r = await t.hw(() => { const g = window.__hw.game, mk = window.__hw.ui.mk; mk.render(); return { rate: g.coinRates().BTC, facts: mk.pg.querySelector('.mkp-facts').innerText, act: mk.pg.querySelector('.mkp-act').innerText }; });
      t.check(r.facts.includes(`≈ ${fmtCoin(r.rate)} BTC/Tag`), `Anzeige ≈ ${fmtCoin(r.rate)} BTC/Tag (${r.facts.replace(/\s+/g, ' ')})`);
      t.check(/Alles verkauft\. Dein PC schürft weiter\./.test(r.act), `Nach dem Verkauf: „${r.act.replace(/\s+/g, ' ')}“`);
    },
  },
  {
    name: 'bauen-pc-ohne-system', title: '„Zwei PCs schürfen“ erst mit System; vorher sagt die Ziel-Zeile „System installieren“',
    async run(t) {
      await quickStart(t);
      const r = await t.hw(() => {
        const { game: g } = window.__hw, s = g.s; s.flags.sk2 = s.flags.sk2 || 1; s.flags.boughtGpu = 1; s.envelope = 0; s.stats.sold = 1; s.flags.tutor = 0; /* Erste Schritte sind hier nicht Thema */
        g.findObj(1).parts.gpus.push('rhd5770');
        const o = { uid: s.nextUid++, type: 'tower', x: 2.25, z: 0.75, rot: 0, coin: 'BTC', broken: false, bought: s.day, mode: 'auto', os: null, parts: { mobo: 'h55', cpu: 'cel33', psu: 'psu400', gpus: ['rhd5770'] } }; s.fac.kinder.objects.push(o); // wie ein Bausatz nach dem Einbau: ohne System (addObject prüft die Ziele schon vorher)
        g.dayUpdate(true); g.checkGoals?.(); window.__hw.ui.goals?.();
        const a = { rig2: !!s.goals.rig2, rigs: g.rigsAt('kinder'), blk: g.blocker()?.text || '', goal: document.getElementById('goals')?.innerText || '' };
        o.os = 'linux'; g.dayUpdate(true); g.checkGoals?.();
        return { ...a, rig2After: !!s.goals.rig2, blkAfter: g.blocker()?.text || '' };
      });
      t.check(!r.rig2 && r.rigs === 1, `ohne System: Ziel offen, ${r.rigs} PC zählt`);
      t.check(r.blk === 'System installieren' && /System installieren/.test(r.goal), `Ziel-Zeile „${r.goal.replace(/\s+/g, ' ')}“`);
      t.check(r.rig2After && !r.blkAfter, `mit System: „Zwei PCs schürfen!“ (rig2=${r.rig2After}), Hindernis weg`);
    },
  },
  {
    name: 'bauen-kontingent-sicherung', title: 'Kontingent leer: cloneWhy sagt „ausverkauft“; Sicherung raus: Ziel-Zeile nennt den nächsten Schritt',
    async run(t) {
      await quickStart(t);
      const r = await t.hw(() => {
        const { game: g } = window.__hw, s = g.s; s.day = Math.round(Date.UTC(2013, 6, 1) / 864e5); s.chapter = 1; s.flags.tutor = 0; s.cash = 15000; s.envelope = 0;
        if (!s.unlocked.includes('keller')) s.unlocked.push('keller');
        const o = g.addObject('keller', 'gla1', 4.25, 2.75, 0, undefined, true); const why0 = g.cloneWhy(o, false);
        s.stock = { gla1: { m: g.monthKey(s.day), n: 99 } }; const why1 = g.cloneWhy(o, false);
        s.fac.keller.tripped = true; const blk = g.blocker(); window.__hw.ui.goals(); const goal = window.__hw.ui.goalLine; s.fac.keller.tripped = false;
        return { why0, why1, blk, goal };
      });
      t.check(!r.why0, `Kontingent frei: kein Grund („${r.why0}“)`);
      t.check(/^Kontingent: ausverkauft bis/.test(r.why1), `Kontingent leer: „${r.why1}“`);
      t.check(r.blk?.kind === 'trip' && /Sicherung raus/.test(r.goal) && /ausschalten/.test(r.goal), `Ziel-Zeile bei Sicherung raus: „${r.goal.replace(/\s+/g, ' ')}“`);
    },
  },
  // ---------- Geld & Alltag (Langlauf-Simulation) ----------
  {
    name: 'geld-papa-notfall', title: 'Sackgasse Kapitel 1/2: Strom gesperrt, Papa über seiner Grenze, keine Coins → Papa legt trotzdem aus',
    async run(t) {
      await quickStart(t);
      const r = await t.hw(() => {
        const { game: g, ui } = window.__hw, s = g.s; s.flags.tutor = 0; s.chapter = 1; s.envelope = 0; s.cash = 10; s.wallet.BTC.ex = 0; s.wallet.BTC.cold = 0; s.ev.open = null;
        s.papaLoan = { total: 5000, left: 4900, paid: 100, since: 1, last: 0, help: 3 };
        s.bills.open = { amt: 800, fee: 50, since: s.day - 40, stage: 3, due: s.day + 20, sites: ['kinder'], months: ['2012-04'], who: ['Herr Krause'] }; s.fac.kinder.cut = s.day; g.dayUpdate(true);
        ui.goals?.(); const goal = document.getElementById('goals')?.innerText || '', why = g.papaHelpWhy(), ok = g.papaHelp();
        return { goal, why, ok, open: !!s.bills.open, cut: !!s.fac.kinder.cut, left: g.papaLeft() };
      });
      t.check(/Papa fragen/.test(r.goal), `Ziel-Zeile zeigt den Ausweg („${r.goal.replace(/\s+/g, ' ')}“)`);
      t.check(!r.why && r.ok && !r.open && !r.cut, `Papa legt aus, Strom wieder da (Darlehen ${Math.round(r.left)} $)`);
    },
  },
  {
    name: 'geld-mahnung-coins', title: 'Ignorierte Mahnung: reichen die Coins, wird damit bezahlt statt Strom aus',
    async run(t) {
      await quickStart(t);
      const r = await t.hw(() => {
        const { game: g } = window.__hw, s = g.s; s.chapter = 1; s.envelope = 0; s.cash = 5; s.wallet.BTC.ex = 50000; s.ev.open = null;
        s.bills.open = { amt: 300, fee: 5, since: s.day - 20, stage: 1, due: s.day + 30, sites: ['kinder'], months: ['2011-02'], who: ['Herr Krause'] }; s.bills.open.ask = 1;
        g.billsDay(s.day); const opened = s.ev.open?.id; s.ev.open.until = s.day - 1; g.advanceDay();
        return { opened, open: !!s.bills.open, cut: !!s.fac.kinder.cut, btc: s.wallet.BTC.ex };
      });
      t.check(r.opened === 'mahnung', `Mahnung kam (${r.opened})`);
      t.check(!r.open && !r.cut && r.btc < 50000, `ohne Antwort mit Coins bezahlt (offen=${r.open}, BTC ${r.btc.toFixed(1)})`);
    },
  },
  {
    name: 'geld-bank-aufschub', title: 'Bank: Aufschub höchstens 3×, wenn sonst nur die Insolvenz hilft',
    async run(t) {
      await quickStart(t);
      const r = await t.hw(() => {
        const { game: g, ui } = window.__hw, s = g.s, ok0 = g.insolvencyOk; g.insolvencyOk = () => true; const seen = [];
        try {
          for (let i = 0; i < 4; i++) {
            s.ev.open = null; g.bankTalk(); ui.eventCard();
            const labels = [...document.querySelectorAll('#modal button')].map((b) => b.innerText.replace(/\s+/g, ' ').trim()); const has = labels.some((l) => /Um Aufschub bitten/.test(l)); seen.push(has);
            const idx = 6; if (has) g.chooseEvent(idx); s.day += 14;
          }
        } finally { g.insolvencyOk = ok0; ui.closeModal?.(); s.ev.open = null; }
        return { seen, n: s.bankDefer?.n };
      });
      t.check(r.seen.slice(0, 3).every(Boolean) && !r.seen[3], `Aufschub 3× angeboten, beim 4. Mal nicht mehr (${r.seen.join(', ')}, Zähler ${r.n})`);
    },
  },
];
