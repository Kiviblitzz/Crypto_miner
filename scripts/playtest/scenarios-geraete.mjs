// Szenarien der Fähigkeiten „Geräte“ (Runde 6b): Pool und Solo, Rechenleistung vermieten, Dual-Mining, Heizungs-Miner für Lindental.
// Je Fähigkeit: Logik in Node (eine Ertragsrechnung: Anzeige = Gutschrift, Zufall fest je Spielstand, alte Stände) und die sichtbare UI im Browser
// (Abschnitt im Inspektor bzw. Firmenfenster da, echter Klick wirkt, erstes Esc schließt das Fenster ohne Pause).
// Logik: src/sim/skills_geraete.js · UI: src/ui/geraete.js · Daten: src/data/geraete.js
import { toDay } from '../../src/data/history.js';
import { SKILL, TREE } from '../../src/data/skills.js';
import { RENT, NEIGHBORS } from '../../src/data/geraete.js';
import { ACH } from '../../src/data/achievements.js';
import { Game } from '../../src/sim/game.js';

// Spiel in Node (ohne Browser): Anlernen aus, Ereignis-Schlange leer, Tag am Anfang (frac 0)
const prep = (d) => { const g = new Game(); g.newGame('normal'); const s = g.s; s.flags.miningStarted = true; s.flags.tutor = 0; s.ev.open = null; s.ev.later = []; s.day = toDay(d); s.cash = 1e6; s.frac = 0; delete s.mineAcc; return g; };
const unlock = (s, l) => { for (const id of l) if (!s.unlocked.includes(id)) s.unlocked.push(id); };
const learn = (g, l) => { for (const k of l) g.s.sk.known[k] = g.s.day; };
const rig = (g, fac, gpus, extra = {}) => { const o = g.addObject(fac, 'frame6', 3, 3, 0, { mobo: 'b250_8', cpu: 'zen1800', psu: 'psu2400', gpus }, true); Object.assign(o, { os: 'linux', mode: 'on' }, extra); g.dayUpdate(true); return o; };
const firstPc = (g) => g.s.fac.kinder.objects.find((x) => x.type === 'tower');
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
const fresh = (g) => { g.dayUpdate(true); g.s.frac = 0; delete g.s.mineAcc; };

// Browser: Abkürzung zum Datum (wie jump2 in scenarios-ui.mjs), Fähigkeiten gelernt, Fenster zu
const setup = (t, o) => t.hw(({ day, sites, cur, known, ci }) => {
  const { game: g, ui } = window.__hw, s = g.s;
  s.flags.miningStarted = true; s.flags.idea = true; s.flags.gmbh = true; s.flags.boughtAsic = true; s.loose = {}; s.flags.tutor = 0; s.feat = undefined;
  for (const id of sites) if (!s.unlocked.includes(id)) s.unlocked.push(id);
  s.chapter = ci; for (const gl of g.chapter().goals) s.goals[gl.id] = true;
  s.day = day; s.cash = 5e6; s.ev.open = null; s.ev.later = [];
  for (const k of known) s.sk.known[k] = day;
  if (cur && s.current !== cur) ui.switchSite(cur);
  g.dayUpdate(true); ui.closeModal?.(); ui.resume?.(); ui.tipps?.setOn?.(false);
  return s.current;
}, o);
// Esc wie ein Mensch (120 ms gehalten): erstes Esc schließt das Fenster, keine Pause
const esc1 = async (t, what) => {
  await t.page.keyboard.down('Escape'); await t.wait(120); await t.page.keyboard.up('Escape'); await t.wait(400); await t.advance(100);
  const r = await t.hw(() => { const { ui } = window.__hw; return { insp: !!ui.inspUid || !document.getElementById('inspector')?.classList.contains('hidden'), modal: ui.modalKind || '', paused: !!ui.paused }; });
  t.check(!r.insp && !r.modal && !r.paused, `${what}: erstes Esc schließt das Fenster, keine Pause (Inspektor ${r.insp}, Fenster „${r.modal}“, Pause ${r.paused})`);
  if (r.paused) { await t.hw(() => window.__hw.ui.resume()); await t.advance(100); }
};
const inspTxt = () => ({ stats: document.getElementById('insp-stats')?.innerText || '', ctrl: document.getElementById('insp-ctrl')?.innerText || '' });

export const SCENARIOS_GERAETE = [
  {
    name: 'geraete-baum', title: 'Geräte: Pool/Solo, Vermieten, Dual-Mining und Heizungs-Miner sind fertig im Baum (play, kein „Bald“, Tooltip, „Zeig mir wo“)',
    async run(t) {
      for (const id of ['pool', 'vermieten', 'dual', 'heizung']) {
        const k = SKILL[id];
        t.check(k && k.play === true && !k.soon, `${id}: play: true, kein soon`);
        t.check(TREE.includes(k), `${id}: steht im Baum`);
        t.check(!!k.desc && !!k.use && !!k.can && !!k.where, `${id}: desc, use, can, where gesetzt (${k.where})`);
      }
      const g = prep('2023-01-10'); const ws = Object.fromEntries(['pool', 'vermieten', 'dual', 'heizung'].map((id) => [id, g.skillState?.(id)]));
      t.check(Object.values(ws).every((x) => x?.st && x.st !== 'wip'), `Zustand im Baum nicht „Bald“ (${JSON.stringify(ws)})`);
      t.check(/vermietet/.test(ACH.ai?.desc || ''), `Erfolg „ai“ passt zu beiden Wegen (${ACH.ai?.desc})`);
    },
  },
  {
    name: 'geraete-solo', title: 'Pool und Solo: im Mittel gleich, ganze Blöcke (50 BTC Ende 2010), fest je Spielstand, Jubel bei „Block gefunden!“; Inspektor zeigt Schnitt und Chance',
    async run(t) {
      // --- Logik (Node) ---
      const g = prep('2010-11-20'), s = g.s, o = firstPc(g); o.parts = { mobo: 'h55', cpu: 'phx6', psu: 'psu650', gpus: ['rhd5870'] }; o.os = 'linux'; o.mode = 'on'; fresh(g);
      t.check(/Erst „Pool und Solo“ lernen/.test(g.soloWhy(o)) && !g.setSolo(o.uid, true), `ohne Fähigkeit: Grund statt Solo („${g.soloWhy(o)}“)`);
      learn(g, ['pool']);
      const r0 = g.dayRates().r.BTC; t.check(g.setSolo(o.uid, true) && o.solo === 1 && !!s.solo?.seed, 'Solo an (Seed im Spielstand)');
      const d1 = g.dayRates(); t.check(near(d1.r.BTC, r0) && near(d1.so.BTC, r0), `Anzeige im Mittel wie im Pool (${r0.toFixed(3)} BTC/Tag, Solo-Anteil ${d1.so.BTC?.toFixed(3)})`);
      t.check(g.pendingToday('BTC') === 0, 'Solo: „heute geschürft“ bleibt 0, bis ein Block fällt');
      const info = g.soloInfo(o); t.check(info.reward === 50 && near(info.lam, info.btcDay / 50) && info.n > 1, `Chance je Tag aus dem Anteil: λ = ${info.lam.toFixed(3)}, 1 zu ${info.n.toFixed(2)}, Block = ${info.reward} BTC`);
      const snap = JSON.stringify(s);
      let blocks = 0, odd = 0, exp = 0; const days = [], ms = []; g.on('milestone', (a) => { if (/Block gefunden/.test(a)) ms.push(a); });
      for (let i = 0; i < 60; i++) { const b0 = s.stats.coins?.BTC || 0; exp += g.dayRates().so.BTC || 0; g.advanceDay(); const got = (s.stats.coins.BTC || 0) - b0; if (got > 0) { blocks++; days.push(i); } if (Math.abs(got / 50 - Math.round(got / 50)) > 1e-9) odd++; }
      t.check(odd === 0, `nur ganze Blöcke gutgeschrieben (${odd} krumme Tage)`);
      t.check(ms.length === blocks, `Jubel-Moment „Block gefunden!“ an jedem Block-Tag (${ms.length} von ${blocks})`);
      t.check(blocks > 0 && s.solo.n >= blocks && s.ticker.some((n) => /Block gefunden!/.test(n.text)), `Blöcke gefunden: ${s.solo.n} an ${blocks} von 60 Tagen, Ticker „Block gefunden!“`);
      t.check(s.messages.some((m) => /BLOCK!/.test(m.text || '')), 'Nachricht von Deniz zum ersten Block');
      t.warn(s.solo.btc > exp * 0.6 && s.solo.btc < exp * 1.4, `im Mittel wie der Pool: ${s.solo.btc} BTC gewürfelt, erwartet ${exp.toFixed(0)}`);
      const g2 = new Game(); g2.load(snap); const days2 = []; for (let i = 0; i < 60; i++) { const b0 = g2.s.stats.coins?.BTC || 0; g2.advanceDay(); if ((g2.s.stats.coins.BTC || 0) > b0) days2.push(i); }
      t.check(JSON.stringify(days) === JSON.stringify(days2), `fest je Spielstand: Neuladen würfelt dieselben Tage (${days.slice(0, 8).join(',')} …)`);
      const old = JSON.parse(snap); delete old.solo; delete old.lent; delete old.lentSummer; for (const f of Object.values(old.fac)) for (const x of f.objects) delete x.solo;
      const g3 = new Game(); let ok3 = true; try { g3.load(JSON.stringify(old)); g3.advanceDay(); g3.dayRates(); } catch (e) { ok3 = false; t.note(String(e)); } t.check(ok3, 'alter Spielstand ohne die neuen Felder lädt und läuft');
      // --- UI (Browser) ---
      await t.newGame('normal');
      const uid = await t.hw(() => { const { game: g } = window.__hw; const o = g.s.fac.kinder.objects.find((x) => x.type === 'tower'); o.parts = { mobo: 'h55', cpu: 'phx6', psu: 'psu650', gpus: ['rhd5870'] }; o.os = 'linux'; o.mode = 'on'; return o.uid; });
      await setup(t, { day: toDay('2010-11-20'), sites: [], cur: 'kinder', known: [], ci: 0 });
      await t.hw((u) => window.__hw.ui.inspect(u), uid); await t.advance(200);
      t.check(!(await t.hw(() => !!document.querySelector('#inspector .geraete-solo'))), 'ohne Fähigkeit: kein Abschnitt „Pool oder Solo“ (Fenster zeigen nur, was man kann)');
      await t.hw(() => { const { game: g, ui } = window.__hw; g.s.sk.known.pool = g.s.day; ui.inspect(ui.inspUid); }); await t.advance(200);
      t.check(await t.hw(() => document.querySelectorAll('#inspector .geraete-solo [data-solo]').length === 2), 'Abschnitt „Pool oder Solo“ mit zwei Knöpfen');
      await t.page.click('#inspector [data-solo="1"]'); await t.advance(200);
      const r = await t.hw((u) => ({ solo: window.__hw.game.findObj(u).solo, ...(() => ({ stats: document.getElementById('insp-stats')?.innerText || '', ctrl: document.getElementById('insp-ctrl')?.innerText || '' }))() }), uid);
      t.check(r.solo === 1, 'Klick auf „Solo“ wirkt');
      t.check(/im Schnitt/.test(r.stats) && /Chance auf einen Block/.test(r.stats), `Kennzahlen ehrlich: „im Schnitt …“ und Chance statt fester Tageszahl (${r.stats.replace(/\s+/g, ' ').slice(0, 160)})`);
      t.check(/Chance auf einen Block \(50 BTC\)/.test(r.ctrl), 'Abschnitt nennt den Block (50 BTC)');
      await t.shot('solo');
      const panel = t.page.locator('#inspector');
      const gpu = panel.locator('[data-slot="gpu:0"] button');
      await gpu.click();
      t.check(await panel.locator('.rb-pick').isVisible(), 'Die Teile-Auswahl ist offen');
      await t.page.keyboard.press('Escape');
      t.check(await panel.isVisible() && !await panel.locator('.rb-pick').count(), 'Esc schließt nur die Teile-Auswahl');
      await esc1(t, 'Inspektor (Solo)');
    },
  },
  {
    name: 'geraete-vermieten', title: 'Vermieten: ab dem Merge für GPU-Rigs mit ≥ 8 GB, Miete je Karte (2022 wenig, 2023/24 Boom, dann fallend), Geld statt Coins, Strom läuft; Inspektor zeigt beide Zahlen',
    async run(t) {
      const D = (x) => RENT.usd(toDay(x));
      t.check(D('2022-10-01') < D('2023-06-01') && D('2023-06-01') < D('2024-03-01') && D('2024-03-01') > D('2025-06-01') && D('2025-06-01') > D('2026-09-01'), `Mietkurve: ${['2022-10-01', '2023-06-01', '2024-03-01', '2025-06-01', '2026-09-01'].map((x) => `${x.slice(0, 7)} ${D(x).toFixed(2)} $`).join(' · ')}`);
      const g0 = prep('2022-09-10'); unlock(g0.s, ['keller', 'werkstatt']); learn(g0, ['linux', 'vermieten']);
      const o0 = rig(g0, 'werkstatt', ['vtx3090']); t.check(/Merge/.test(g0.rentWhy(o0)), `vor dem Merge: Grund („${g0.rentWhy(o0)}“)`);
      const g = prep('2023-06-01'), s = g.s; unlock(s, ['keller', 'werkstatt']);
      const o = rig(g, 'werkstatt', ['vtx3090', 'vtx3090', 'vtx3080']), small = rig(g, 'werkstatt', ['rs470']);
      t.check(/Erst „Rechenleistung vermieten“ lernen/.test(g.rentWhy(o)), `ohne Fähigkeit: Grund („${g.rentWhy(o)}“)`);
      learn(g, ['linux', 'vermieten']);
      t.check(g.rentWhy(o) === '' && /8 GB/.test(g.rentWhy(small)), `3090/3080 ok, RX 470 (4 GB) nicht („${g.rentWhy(small)}“)`);
      const cmp = g.rentCompare(o); t.check(cmp.mine.usd > 0 && cmp.rent.usd > 0 && near(cmp.mine.cost, cmp.rent.cost), `beide Zahlen: schürfen ${cmp.mine.usd.toFixed(2)} $, vermieten ${cmp.rent.usd.toFixed(2)} $, Strom gleich (${cmp.rent.cost.toFixed(2)} $)`);
      const e0 = g.dayRates().e.werkstatt[0]; g.setRent(o.uid, true); fresh(g);
      const dr = g.dayRates(), dp = g.dailyProfit(); t.check(dr.m > 0 && near(dr.m, cmp.rent.usd), `Miete am Tag ${dr.m.toFixed(2)} $ (= Inspektor ${cmp.rent.usd.toFixed(2)} $)`);
      t.check(near(dr.e.werkstatt[0], e0), 'Strom läuft weiter (kWh gleich)');
      t.check(!Object.keys(dr.r).length || !g.summary.werkstatt.per.get(o.uid).units.some((u) => u.coin), 'keine Coins vom vermieteten Rig');
      t.check(dp.rev >= dr.m - 1e-9, `Tagesbilanz enthält die Miete (${dp.rev.toFixed(2)} $)`);
      const c0 = s.cash, ach0 = !!s.ach?.ai; g.advanceDay();
      t.check(near(s.stats.rent, dr.m) && !ach0 && !!s.ach?.ai, `Gutschrift = Anzeige (${s.stats.rent?.toFixed(4)} $ gegen ${dr.m.toFixed(4)} $), Erfolg „Zweites Standbein“`);
      t.note(`Konto am Tag: ${(s.cash - c0).toFixed(2)} $ (Miete minus Fixkosten; Strom wird monatlich abgerechnet)`);
      // --- UI (Browser) ---
      await t.newGame('normal');
      await setup(t, { day: toDay('2023-06-01'), sites: ['keller', 'werkstatt'], cur: 'werkstatt', known: ['linux'], ci: 2 });
      const uid = await t.hw(() => { const { game: g } = window.__hw; const o = g.addObject('werkstatt', 'frame6', 3, 3, 0, { mobo: 'b250_8', cpu: 'zen1800', psu: 'psu2400', gpus: ['vtx3090', 'vtx3090'] }, true); o.os = 'linux'; o.mode = 'on'; g.dayUpdate(true); return o.uid; });
      await t.hw((u) => window.__hw.ui.inspect(u), uid); await t.advance(200);
      t.check(!(await t.hw(() => !!document.querySelector('#inspector .geraete-rent'))), 'ohne Fähigkeit: kein Abschnitt „Schürfen oder vermieten“');
      await t.hw(() => { const { game: g, ui } = window.__hw; g.s.sk.known.vermieten = g.s.day; ui.inspect(ui.inspUid); }); await t.advance(200);
      const c = await t.hw(inspTxt); t.check(/Schürfen/.test(c.ctrl) && /Vermieten/.test(c.ctrl) && /Netto\/Tag/.test(c.ctrl) && (c.ctrl.match(/\$/g) || []).length >= 6, `beide Zahlen im Inspektor (${c.ctrl.replace(/\s+/g, ' ').match(/Schürfen oder vermieten.{0,220}/)?.[0]})`);
      await t.page.click('#inspector [data-rent="1"]'); await t.advance(200);
      const r = await t.hw((u) => ({ rent: window.__hw.game.findObj(u).rent, m: window.__hw.game.dayRates().m, stats: document.getElementById('insp-stats')?.innerText || '' }), uid);
      t.check(r.rent === 1 && r.m > 0, `Klick auf „Vermieten“ wirkt (Miete ${r.m?.toFixed(2)} $/Tag)`);
      t.check(/Miete/.test(r.stats) && /an KI-Kunden vermietet/.test(r.stats), `Kennzahlen: Miete statt Coins (${r.stats.replace(/\s+/g, ' ').slice(0, 140)})`);
      await t.shot('vermieten');
      // Rig mit 4-GB-Karten: geht an diesem Gerät nie – kein Abschnitt (ausblenden statt ausgrauen oder dauerhaft begründen)
      await t.hw(() => { const { game: g, ui } = window.__hw; const o = g.addObject('werkstatt', 'frame6', 6, 3, 0, { mobo: 'b250_8', cpu: 'zen1800', psu: 'psu2400', gpus: ['rs470'] }, true); o.os = 'linux'; o.mode = 'on'; g.dayUpdate(true); ui.inspect(o.uid); }); await t.advance(200);
      const sm = await t.hw(() => { const sec = document.querySelector('#inspector .geraete-rent'); return { sec: !!sec, lock: sec?.querySelector('.sk-lock')?.innerText || '', btn: sec?.querySelectorAll('button').length ?? -1, grey: document.querySelectorAll('#inspector [class*="geraete-"] button[disabled]').length }; });
      t.check(!sm.sec && sm.grey === 0, `RX 470: kein Abschnitt „Schürfen oder vermieten“, kein grauer Knopf (${JSON.stringify(sm)})`);
      await esc1(t, 'Inspektor (Vermieten)');
    },
  },
  {
    name: 'geraete-dual', title: 'Dual-Mining: Ethash-Rig nimmt Monero (Claymore-Zeit) bzw. Kaspa (2022) dazu, Haupt-Coin −5 %, Karten +12 % Strom; endet für ETH mit dem Merge',
    async run(t) {
      const g0 = prep('2015-06-01'); unlock(g0.s, ['keller', 'werkstatt']); learn(g0, ['linux', 'takt', 'dual']);
      const o0 = rig(g0, 'werkstatt', ['r9290x'], { coin: 'ETH' }); t.check(!g0.dualPartners(o0).length, 'vor August 2015: kein Partner');
      const g = prep('2018-02-01'), s = g.s; unlock(s, ['keller', 'werkstatt']); learn(g, ['linux', 'takt']);
      const o = rig(g, 'werkstatt', ['rs480', 'rs480'], { coin: 'ETH' });
      t.check(/Erst „Dual-Mining“ lernen/.test(g.dualWhy(o)), `ohne Fähigkeit: Grund („${g.dualWhy(o)}“)`); learn(g, ['dual']);
      const ps = g.dualPartners(o).map((p) => p.coin); t.check(ps.includes('XMR'), `2018: Partner ${ps.join(', ')}`);
      const base = g.summary.werkstatt.per.get(o.uid), h0 = base.units[0].h, w0 = base.watt;
      g.setDual(o.uid, 'XMR'); fresh(g);
      const a = g.summary.werkstatt.per.get(o.uid), mu = a.units.find((u) => u.coin === 'ETH'), du = a.units.find((u) => u.dual);
      t.check(near(mu.h, h0 * 0.95) && du?.coin === 'XMR' && du.h > 0, `ETH −5 % (${(mu.h / h0 * 100).toFixed(1)} %), Monero dazu`);
      t.check(a.watt > w0 && a.watt - w0 < 0.15 * w0, `Strom +${a.watt - w0} W (Karten +12 %)`);
      const r = { ...g.dayRates().r }, st0 = { ...s.stats.coins }; const opt = g.dualOptions(o).find((p) => p.coin === 'XMR');
      t.check(near(g.devCoinsDay(o, 'XMR'), r.XMR), 'Inspektor-Zahl = dayRates (Monero)');
      g.advanceDay(); const got = (c) => (s.stats.coins[c] || 0) - (st0[c] || 0);
      t.check(near(got('XMR'), r.XMR) && near(got('ETH'), r.ETH), `Gutschrift = Anzeige (XMR ${got('XMR').toExponential(3)} / ${r.XMR.toExponential(3)}, ETH ${got('ETH').toExponential(3)})`);
      t.note(`Abwägung Februar 2018 (RX 480 ×2, Werkstatt): +${opt.plus.toFixed(2)} $ Monero, −${opt.loss.toFixed(2)} $ ETH, −${opt.cost.toFixed(2)} $ Strom = ${opt.net.toFixed(2)} $/Tag`);
      const g2 = prep('2022-10-01'); unlock(g2.s, ['keller', 'werkstatt']); learn(g2, ['linux', 'takt', 'dual']);
      const o2 = rig(g2, 'werkstatt', ['vtx3080', 'vtx3080'], { coin: 'ETH' });
      t.check(/Ethash/.test(g2.dualWhy(o2)), `nach dem Merge mit ETH: Grund („${g2.dualWhy(o2)}“)`);
      o2.coin = 'ETC'; fresh(g2); t.check(g2.dualWhy(o2, 'KAS') === '' && g2.setDual(o2.uid, 'KAS'), 'nach dem Merge: ETC + Kaspa geht');
      const g3 = prep('2020-06-01'); unlock(g3.s, ['keller', 'werkstatt']); learn(g3, ['linux', 'takt', 'dual']);
      const o3 = rig(g3, 'werkstatt', ['rs580', 'rs580'], { coin: 'ETH' }); t.check(/kein zweiter Coin/.test(g3.dualWhy(o3)), `2020 (Monero auf RandomX, Kaspa noch nicht da): Grund („${g3.dualWhy(o3)}“)`);
      // Auto-Betrieb: lohnt der Zweit-Coin nicht, läuft das Rig mit voller ETH-Hashrate weiter
      const g4 = prep('2016-06-01'); unlock(g4.s, ['keller', 'werkstatt']); learn(g4, ['linux', 'takt', 'dual']);
      const o4 = rig(g4, 'werkstatt', ['r9290x', 'r9290x'], { coin: 'ETH', mode: 'auto' }); const h4 = g4.summary.werkstatt.per.get(o4.uid).units[0].h; g4.setDual(o4.uid, 'XMR');
      const a4 = g4.summary.werkstatt.per.get(o4.uid), du4 = a4.units.find((u) => u.dual), mu4 = a4.units.find((u) => u.coin === 'ETH');
      t.check(du4 && (du4.idle ? near(mu4.h, h4) && a4.dualOff : near(mu4.h, h4 * 0.95)), `Auto-Betrieb: Zweit-Coin ${du4?.idle ? 'pausiert, ETH wieder 100 %' : 'läuft'} (2016, 290X, Werkstatt-Strom)`);
      // --- UI (Browser) ---
      await t.newGame('normal');
      await setup(t, { day: toDay('2018-02-01'), sites: ['keller', 'werkstatt'], cur: 'werkstatt', known: ['linux', 'takt', 'dual'], ci: 2 });
      const uid = await t.hw(() => { const { game: g } = window.__hw; const o = g.addObject('werkstatt', 'frame6', 3, 3, 0, { mobo: 'b250_8', cpu: 'zen1800', psu: 'psu2400', gpus: ['rs480', 'rs480'] }, true); o.os = 'linux'; o.mode = 'on'; o.coin = 'ETH'; g.dayUpdate(true); return o.uid; });
      await t.hw((u) => window.__hw.ui.inspect(u), uid); await t.advance(200);
      const dual = t.page.locator('#inspector .geraete-dual');
      const monero = dual.locator('[data-dual="XMR"]');
      await dual.scrollIntoViewIfNeeded();
      t.check((await dual.locator('h4').textContent()).trim() === 'Dual-Mining' &&
        await monero.isVisible() && (await monero.innerText()).trim() === '+ Monero', 'Abschnitt „Dual-Mining“ mit Monero');
      await t.shot('dual');
      await monero.click(); await t.advance(200);
      const u = await t.hw((x) => ({ dual: window.__hw.game.findObj(x).dual, ...(() => ({ stats: document.getElementById('insp-stats')?.innerText || '' }))() }), uid);
      t.check(u.dual === 'XMR', 'Klick auf „+ Monero“ wirkt');
      t.check(/Ethereum/.test(u.stats) && /Monero/.test(u.stats) && /ETH \+ .*XMR/.test(u.stats.replace(/\s+/g, ' ')), `Kennzahlen: zwei Coins (${u.stats.replace(/\s+/g, ' ').slice(0, 160)})`);
      await esc1(t, 'Inspektor (Dual)');
    },
  },
  {
    name: 'geraete-heizung', title: 'Heizungs-Miner: alter ASIC zu Frau Kowalczyk (kein Teleport, Liste „Bei Nachbarn“), Nov.–März Coins ohne Strom, Sommer still oder zurück, Zurückholen in den Bestand',
    async run(t) {
      const g = prep('2022-10-05'), s = g.s; unlock(s, ['keller', 'werkstatt']);
      const o = g.addObject('werkstatt', 's9', 3, 3, 0, null, true), neu = g.addObject('werkstatt', 's19xp', 4, 3, 0, null, true); fresh(g);
      t.check(/Erst „Heizungs-Miner für Lindental“ lernen/.test(g.heatWhy(o)), `ohne Fähigkeit: Grund („${g.heatWhy(o)}“)`);
      learn(g, ['heizung']); t.check(g.heatWhy(o) === '' && /zu neu/.test(g.heatWhy(neu)), `S9 (2016) darf, S19 XP (2022) ist zu neu („${g.heatWhy(neu)}“)`);
      const nw0 = g.netWorthFast(), w0 = g.summary.werkstatt.watt;
      const nb = g.heatBring(o.uid);
      t.check(nb?.name === NEIGHBORS[0].name && !g.findObj(o.uid) && s.lent.length === 1 && s.lent[0].o === o, `bei ${nb?.name}: weg vom Standort, in der Liste „Bei Nachbarn“`);
      t.check(near(g.netWorthFast(), nw0, 1e-6) && g.summary.werkstatt.watt <= w0, `Besitz bleibt (Vermögen gleich: ${nw0.toFixed(0)} $), Werkstatt braucht nicht mehr Strom`);
      t.check(!(g.dayRates().lr?.BTC > 0), 'Oktober: steht still');
      for (let i = 0; i < 30; i++) g.advanceDay(); // bis in den November
      t.check(g.heatSeason() && s.messages.some((m) => /Heizsaison/.test(m.text || '')), 'November: Heizsaison, Nachricht von Opa Heinz');
      fresh(g); const lr = g.dayRates().lr?.BTC || 0, rAll = g.dayRates().r.BTC || 0, b0 = s.stats.coins.BTC || 0, e0 = Object.values(g.dayRates().e).reduce((x, [k, p]) => x + k * p, 0);
      g.advanceDay(); const got = (s.stats.coins.BTC || 0) - b0;
      t.check(lr > 0 && near(got, rAll, 1e-9), `Coins vom Heizungs-Miner: ${lr.toExponential(3)} BTC/Tag, mit dem S19 XP angezeigt ${rAll.toExponential(4)}, gutgeschrieben ${got.toExponential(4)}`);
      t.check(near(Object.values(g.dayRates().e).reduce((x, [k, p]) => x + k * p, 0), e0, 1e-6), 'eigener Strom unverändert (die Nachbarn zahlen)');
      // Sommer: zurück in den Bestand (Wahl „Zurückholen“)
      g.heatSummer('back'); s.day = toDay('2023-03-31'); fresh(g); g.advanceDay();
      const e = (s.unpacked || []).find((x) => x.from === 'nachbarn');
      t.check(!s.lent.length && e?.type === 's9' && e.moved && !e.moved.uid, `1. April: zurück im Bestand als Kiste (${e?.type})`);
      t.check(s.messages.some((m) => /Frühling/.test(m.text || '')), 'Nachricht von Opa Heinz im Frühling');
      const back = g.placeStock(e.sid, 'werkstatt', 5, 5, 0); t.check(!!back && back.type === 's9', 'wieder aufstellbar (Firmware, Profile bleiben)');
      // Alte Stände ohne s.lent
      const g2 = prep('2022-11-10'); delete g2.s.lent; delete g2.s.lentSummer; let ok = true; try { g2.advanceDay(); g2.hardwareValue(); } catch (x) { ok = false; t.note(String(x)); } t.check(ok, 'alter Spielstand ohne s.lent läuft');
      // --- UI (Browser) ---
      await t.newGame('normal');
      await setup(t, { day: toDay('2022-11-10'), sites: ['keller', 'werkstatt'], cur: 'werkstatt', known: ['heizung'], ci: 2 });
      const [uid, nid] = await t.hw(() => { const { game: g } = window.__hw; const o = g.addObject('werkstatt', 's9', 3, 3, 0, null, true), n = g.addObject('werkstatt', 's19xp', 5, 3, 0, null, true); g.dayUpdate(true); return [o.uid, n.uid]; });
      await t.advance(300);
      // zu neuer Miner: kein grauer Knopf, nur der Grund (ausblenden statt ausgrauen)
      await t.hw((u) => window.__hw.ui.inspect(u), nid); await t.advance(200);
      const nz = await t.hw(() => { const sec = document.querySelector('#inspector .geraete-heat'); return { sec: !!sec, lock: sec?.querySelector('.sk-lock')?.innerText || '', btn: sec?.querySelectorAll('button').length ?? -1 }; });
      t.check(!nz.sec, `S19 XP (noch keine drei Jahre alt): kein Abschnitt „Heizung für Lindental“ (${JSON.stringify(nz)})`);
      await t.hw((u) => window.__hw.ui.inspect(u), uid); await t.advance(200);
      t.check(await t.hw(() => !!document.querySelector('#inspector .geraete-heat [data-heat]')), 'Knopf „Zu Nachbarn bringen“ im Inspektor');
      await t.page.click('#inspector [data-heat]'); await t.advance(300);
      const r = await t.hw((u) => { const { game: g, ui, world: w } = window.__hw; return { gone: !g.findObj(u), lent: (g.s.lent || []).length, mesh: !!w.entries?.has(u), insp: !!ui.inspUid, toast: document.getElementById('toasts')?.innerText || '' }; }, uid);
      t.check(r.gone && r.lent === 1 && !r.mesh && !r.insp, `Klick wirkt: Miner weg aus der Werkstatt (auch im Bild), Inspektor zu (${JSON.stringify({ ...r, toast: undefined })})`);
      t.check(/Opa Heinz/.test(r.toast), `Toast: Opa Heinz fährt ihn hin („${r.toast.replace(/\s+/g, ' ').slice(0, 120)}“)`);
      await t.page.mouse.click(683, 400); await t.wait(150); await t.advance(50);
      await t.page.keyboard.press('KeyC'); await t.wait(300); await t.advance(200);
      await t.page.getByRole('tab', { name: 'Ausbauten', exact: true }).click();
      const neighbors = t.page.locator('#modal .geraete-lent');
      const lent = neighbors.locator(`[data-lent="${uid}"]`);
      await neighbors.locator('h4').scrollIntoViewIfNeeded();
      const who = await lent.locator('b').innerText();
      t.check((await t.state()).window === 'company' && (await neighbors.locator('h4').textContent()).trim() === 'Bei Nachbarn' &&
        await lent.isVisible() && /Frau Kowalczyk/.test(who), `Firmenfenster: „Bei Nachbarn“ mit Frau Kowalczyk (${who})`);
      await t.shot('nachbarn');
      await lent.getByRole('button', { name: 'Zurückholen', exact: true }).click(); await t.advance(300);
      const b = await t.hw(() => { const s = window.__hw.game.s; return { lent: (s.lent || []).length, stock: (s.unpacked || []).filter((x) => x.from === 'nachbarn').length, kind: window.__hw.ui.modalKind }; });
      t.check(b.lent === 0 && b.stock === 1 && b.kind === 'company', `„Zurückholen“: im Bestand, Firmenfenster bleibt offen (${JSON.stringify(b)})`);
      await esc1(t, 'Firmenfenster (Bei Nachbarn)');
    },
  },
];
