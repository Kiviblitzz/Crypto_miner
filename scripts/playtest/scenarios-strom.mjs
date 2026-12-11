// Szenarien des Bauers „Strom und Kühlung“ (Runde 6b): Stromtarif (Nr. 11), Elektrik mit Opa (Nr. 14), Sensoren (Nr. 38), Fensterabluft (Nr. 8), Hydro-Kühlkreislauf (Nr. 39).
// Je Fähigkeit: Logik in Node (new Game, wie die sim-*-Szenarien in scenarios-daten.mjs) und die sichtbare Seite im Browser über window.__hw –
// Knopf da, Klick wirkt, Esc schließt erst das Fenster und dann kommt die Pause. Abkürzungen (Datum, Standorte, Fähigkeit gelernt) stehen als t.note da.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { toDay } from '../../src/data/history.js';
import { PLACEABLE } from '../../src/data/hardware.js';
import { SKILL } from '../../src/data/skills.js';
import { EVENT } from '../../src/data/events.js';
import { TARIF, HYDRO } from '../../src/data/strom.js';
import { Game } from '../../src/sim/game.js';
import { NOLOCK } from './lib.mjs';

// ---------- Node ----------
const prep = (day) => { const g = new Game(); g.newGame('normal'); const s = g.s; s.flags.miningStarted = true; s.flags.tutor = 0; s.flags.sk2 = 1; s.feat = null; s.ev.open = null; s.ev.later = []; if (day) s.day = toDay(day); return g; };
const unlock = (s, list) => { for (const id of list) if (!s.unlocked.includes(id)) s.unlocked.push(id); };
const learn = (s, ...ids) => { for (const id of ids) s.sk.known[id] = s.day; };
const pcOn = (g) => { const pc = g.facObjects('kinder').find((o) => o.type === 'tower'); pc.parts = { mobo: 'h55', cpu: 'cel33', psu: 'psu650', gpus: ['rhd5870'] }; pc.mode = 'on'; pc.os = 'xp'; g.dayUpdate(true); return pc; };
// HUD-Kostenzeile (Strom-Anteil von dailyProfit) und echte Abbuchung (stats.elec) eines Tages
const hudElec = (g) => { let c = 0; for (const id of g.s.unlocked) { const sm = g.summary[id]; if (sm && !sm.tripped) c += Math.max(0, sm.watt / 1000 * 24 - g.solarKwh(id)) * sm.elec; } return c; };
const near = (a, b, rel = 0.01) => Math.abs(a - b) <= rel * Math.max(1e-6, Math.abs(a), Math.abs(b));
// alter Spielstand ohne die neuen Felder: laden darf nicht abstürzen
const oldSave = (g, strip) => { const raw = JSON.parse(JSON.stringify(g.s)); strip(raw); const g2 = new Game(); let ok = false, err = ''; try { ok = g2.load(JSON.stringify(raw)) !== false; g2.dayUpdate(true); g2.advanceDay(); } catch (e) { err = e.message; ok = false; } return { ok, err, g2 }; };
const asic = (day) => Object.values(PLACEABLE).filter((d) => d.kind === 'device' && d.algo === 'sha256' && !d.hydro && d.look !== 'fpga' && d.look !== 'usb' && d.releaseDay <= day).sort((a, b) => b.releaseDay - a.releaseDay)[0];

// ---------- Browser ----------
const CX = 683, CY = 400;
const look = (t) => t.hw(() => { const { world: w, ui } = window.__hw, vis = (id) => { const e = document.getElementById(id); return !!e && !e.classList.contains('hidden'); }; return { mode: w.mode, paused: !!ui.paused, lock: !!document.pointerLockElement, open: !!ui.anyPanelOpen?.(), modal: ui.modalKind || '', pause: vis('pause') }; });
const clickIn = async (t) => { await t.page.mouse.click(CX, CY); await t.wait(150); await t.advance(50); };
const esc = async (t, hold = 120) => { await t.page.keyboard.down('Escape'); await t.wait(hold); await t.page.keyboard.up('Escape'); await t.wait(250); await t.advance(100); };
async function ready(t) {
  await t.newGame('normal');
  await t.hw(() => { const { game: g, ui } = window.__hw; g.readLetter?.('deniz'); g.readLetter?.('papa'); g.s.feat = null; g.s.flags.miningStarted = true; g.s.flags.tutor = 0; g.s.flags.sk2 = 1; g.s.ev.open = null; g.s.ev.later = []; ui.closeModal?.(); ui.resume?.(); ui.tipps?.setOn(false); });
  t.note('Abkürzung: Briefe gelesen, alles freigeschaltet (s.feat = null), Anlernen und Tipps aus');
  await t.advance(200);
}
// Esc-Regel am offenen Fenster: erstes Esc schließt nur das Fenster, keine Pause; das nächste Esc (Maus gefangen) öffnet die Pause
async function escRule(t, label) {
  const o = await look(t); if (!t.check(o.open, `[${label}] Fenster ist offen`)) return;
  await esc(t); await t.wait(600); await t.advance(100);
  const r = await look(t);
  t.check(!r.open && !r.paused && !r.pause, `[${label}] erstes Esc schließt nur das Fenster, keine Pause (offen ${r.open}, Pause ${r.paused})`);
  if (NOLOCK) { t.note(`[${label}] PLAYTEST_NOLOCK: zweites Esc nicht geprüft`); return; }
  await clickIn(t); await esc(t); await t.wait(300);
  const p = await look(t); t.check(p.paused && p.pause, `[${label}] das nächste Esc öffnet die Pause (Pause ${p.paused})`);
  if (p.paused) { await t.hw(() => window.__hw.ui.resume()); await t.advance(150); }
}
const row = (t, sel) => t.hw((q) => { const r = document.querySelector(q); if (!r) return null; const b = r.querySelector('button'), l = r.querySelector('.fx-ok'); return { text: r.textContent.replace(/\s+/g, ' ').trim(), btn: b ? b.textContent.trim() : '', dis: b ? b.disabled : null, lab: l ? l.textContent.trim() : '', grey: r.querySelectorAll('button:disabled').length, on: r.classList.contains('on') }; }, sel);
// Vorschaubild eines Modells als PNG ablegen (zum Ansehen)
async function thumbPng(t, type, name) {
  const url = await t.hw((id) => { try { return window.__hw.world.thumbnail(id) || ''; } catch (e) { return 'ERR ' + e.message; } }, type);
  if (url?.startsWith('data:image/png')) { const dir = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : 'scripts/playtest/out'; try { writeFileSync(join(dir, name), Buffer.from(url.split(',')[1], 'base64')); } catch (e) { /* Ordner fehlt: egal */ } }
  return url || '';
}

export const SCENARIOS_STROM = [
  // ---------- Nr. 11 Stromtarif wechseln ----------
  {
    name: 'strom-tarif', title: 'Strom: Tarif wechseln – Warmmiete sagt „nichts zu wechseln“, Neukundentarif −12 % ab sofort, HUD = Abbuchung, Ablauf +8 % mit Erinnerung, Mama nach dem 3. Wechsel',
    async run(t) {
      const g = prep('2010-11-01'), s = g.s;
      t.check(SKILL.tarif.play && !SKILL.tarif.soon && SKILL.tarif.where === 'company', 'Daten: tarif spielbar, ohne „Bald“, „Zeig mir wo“ → Firma');
      t.check(/Warmmiete/.test(g.tarifWhy('kinder')) && g.elecPrice('kinder') === 0, `Warmmiete: nichts zu wechseln („${g.tarifWhy('kinder')}“)`);
      s.day = toDay('2012-01-02'); s.cash = 5000; pcOn(g);
      t.check(/lernen/.test(g.tarifWhy('kinder')) && !g.tarifSwitch('kinder'), `ohne Fähigkeit: Grund statt Wechsel („${g.tarifWhy('kinder')}“)`);
      learn(s, 'tarif'); g.dayUpdate(true);
      t.check(g.tarifWhy('kinder') === '' && g.tarifWhy('halle') !== '', 'mit Fähigkeit: Wohnung wechselbar, Halle nicht (kein Haushaltstarif)');
      // ein Tag ohne Wechsel: HUD-Zeile = Abbuchung
      let h0 = hudElec(g), e0 = s.stats.elec; g.advanceDay();
      t.check(near(h0, s.stats.elec - e0), `Tag ohne Wechsel: HUD ${h0.toFixed(4)} $ = abgebucht ${(s.stats.elec - e0).toFixed(4)} $`);
      // Wechsel mitten am Tag: der Teil davor läuft zum alten Preis (kein Rückwirken), danach −12 %
      s.frac = 0.4; g.dayUpdate(true); const p0 = g.elecPrice('kinder'), hOld = hudElec(g);
      t.check(g.tarifSwitch('kinder'), 'Wechsel klappt');
      const hNew = hudElec(g); e0 = s.stats.elec;
      t.check(near(g.elecPrice('kinder') / p0, TARIF.neu, 0.001), `Preis sofort ×${TARIF.neu} (${p0.toFixed(4)} → ${g.elecPrice('kinder').toFixed(4)} $/kWh)`);
      t.check(near(hNew / hOld, TARIF.neu, 0.002), `HUD-Kostenzeile folgt sofort (${hOld.toFixed(3)} → ${hNew.toFixed(3)} $/Tag)`);
      g.advanceDay(); const exp = 0.4 * hOld + 0.6 * hNew;
      t.check(near(exp, s.stats.elec - e0), `Wechseltag: abgebucht ${(s.stats.elec - e0).toFixed(4)} $ = 40 % alt + 60 % neu (${exp.toFixed(4)} $) – nichts rückwirkend`);
      t.check(/läuft bis/.test(g.tarifWhy('kinder')), `läuft: kein zweiter Wechsel („${g.tarifWhy('kinder')}“)`);
      // Ablauf: letzter Tag noch billig abgebucht, danach +8 % und eine Nachricht
      s.fac.kinder.tarif.until = s.day + 1; s.frac = 0; g.dayUpdate(true); const h1 = hudElec(g), n0 = s.messages.length; e0 = s.stats.elec;
      g.advanceDay();
      t.check(near(h1, s.stats.elec - e0), `letzter Tarif-Tag: HUD ${h1.toFixed(4)} $ = abgebucht ${(s.stats.elec - e0).toFixed(4)} $`);
      t.check(g.tarifMul('kinder') === TARIF.alt && TARIF.alt > 1, `nach Ablauf teurer als die Grundversorgung (×${g.tarifMul('kinder')})`);
      const rem = s.messages.slice(n0).find((m) => /ausgelaufen/.test(m.text));
      t.check(!!rem && /Firma/.test(rem.text), `Erinnerung ans Wechseln (${rem ? rem.from + ': „' + rem.text + '“' : 'keine'})`);
      // dritter Wechsel: Mama bietet an (Ja/Nein), mit Ja wechselt sie beim nächsten Ablauf selbst
      s.flags.tarifN = 2; g.tarifSwitch('kinder');
      t.check(s.ev.later.some((l) => l.id === 'mama_tarif') && !!EVENT.mama_tarif, `nach dem 3. Wechsel kommt Mamas Angebot (${JSON.stringify(s.ev.later)})`);
      s.ev.later = s.ev.later.filter((l) => l.id === 'mama_tarif'); s.ev.open = null; s.day += 2; g.checkEvents(); // andere Ereignisse der Testtage beiseite
      t.check(s.ev.open?.id === 'mama_tarif' && EVENT.mama_tarif.choices.length === 2, `Ereignis offen: „${EVENT.mama_tarif.title}“ mit Ja/Nein`);
      g.chooseEvent(0);
      t.check(s.flags.tarifMama === 1, 'Ja: Mama übernimmt');
      s.fac.kinder.tarif.until = s.day + 1; const n1 = s.messages.length; g.advanceDay();
      const mm = s.messages.slice(n1).find((m) => m.from === 'Mama' && /wieder gewechselt/.test(m.text));
      t.check(g.tarifMul('kinder') === TARIF.neu && s.fac.kinder.tarif.until > s.day && !!mm, `Mama wechselt beim Ablauf selbst (×${g.tarifMul('kinder')}, „${mm?.text || '–'}“)`);
      // alter Spielstand ohne Tarif-Felder
      const o = oldSave(g, (raw) => { for (const f of Object.values(raw.fac)) delete f.tarif; delete raw.flags.tarifN; delete raw.flags.tarifMama; delete raw.flags.tarifAsk; });
      t.check(o.ok && o.g2.tarifMul('kinder') === 1, `alter Stand ohne Tarif lädt und läuft (Grundversorgung) ${o.err}`);

      // ---------- Browser: Firmenfenster ----------
      await ready(t);
      await t.hw((d) => { const { game: g, ui } = window.__hw; g.s.day = d; g.s.flags.papa1 = 0; g.dayUpdate(true); ui.company(); }, toDay('2010-11-01'));
      await t.advance(100);
      await t.page.getByRole('tab', { name: 'Ausbauten', exact: true }).click();
      const w = await row(t, '[data-strom="tarif"][data-fac="kinder"]');
      t.check(!!w && /Warmmiete – nichts zu wechseln/.test(w.lab) && !w.btn, `Warmmiete: an der Stelle des Knopfs steht „${w?.lab}“ (kein grauer Knopf)`);
      await t.shot('warmmiete');
      await escRule(t, 'Firmenfenster (Warmmiete)');
      const b0 = await t.hw((d) => { const { game: g, ui } = window.__hw, s = g.s; s.day = d; s.sk.known.tarif = d; s.cash = 5000; const pc = g.facObjects('kinder').find((o) => o.type === 'tower'); pc.parts = { mobo: 'h55', cpu: 'cel33', psu: 'psu650', gpus: ['rhd5870'] }; pc.mode = 'on'; pc.os = 'xp'; g.dayUpdate(true); ui.company(); return g.elecPrice('kinder'); }, toDay('2012-01-02'));
      await t.advance(100);
      await t.page.getByRole('tab', { name: 'Ausbauten', exact: true }).click();
      const w1 = await row(t, '[data-strom="tarif"][data-fac="kinder"]');
      t.check(!!w1 && /Neukundentarif wählen/.test(w1.btn) && !w1.dis, `Knopf „${w1?.btn}“ da und aktiv`);
      await t.page.click('[data-strom="tarif"][data-fac="kinder"] button'); await t.wait(200); await t.advance(100);
      const w2 = await row(t, '[data-strom="tarif"][data-fac="kinder"]'), b1 = await t.hw(() => window.__hw.game.elecPrice('kinder'));
      t.check(near(b1 / b0, TARIF.neu, 0.001) && w2?.on && /Neukundentarif/.test(w2.text), `Klick wirkt: ${b0.toFixed(4)} → ${b1.toFixed(4)} $/kWh, Zeile „${w2?.text}“`);
      await t.shot('neukundentarif');
      await escRule(t, 'Firmenfenster (Tarif)');
    },
  },
  // ---------- Nr. 14 Elektrik mit Opa ----------
  {
    name: 'strom-elektrik', title: 'Strom: Stromausbau mit Opa – 40 % billiger, Standort 2 Tage aus (klar angezeigt), dann neue Stufe; Trafo bleibt beim Netzbetreiber',
    async run(t) {
      const g = prep('2012-01-02'), s = g.s; unlock(s, ['keller']); s.cash = 5000; g.dayUpdate(true);
      t.check(SKILL.elektrik.play && SKILL.elektrik.minTier === 1 && SKILL.elektrik.where === 'company', 'Daten: elektrik spielbar, ab Keller, „Zeig mir wo“ → Firma');
      t.check(/lernen/.test(g.diyWhy('keller')) && !g.diyStart('keller'), `ohne Fähigkeit: Grund („${g.diyWhy('keller')}“)`);
      learn(s, 'elektrik');
      const pc = g.powerCost('keller'), c = g.diyCost('keller');
      t.check(g.diyWhy('keller') === '' && c === Math.round(pc * 0.6), `selbst: ${c} $ statt ${pc} $ (−40 %)`);
      g.addObject('keller', 'fan', 2.25, 2.25, 0, null, true); const dev = asic(s.day); if (dev) g.addObject('keller', dev.id, 3.25, 2.25, 0, null, true); g.dayUpdate(true);
      const cash0 = s.cash; t.check(g.diyStart('keller') && near(cash0 - s.cash, c, 0.001), `Umbau gestartet, ${cash0 - s.cash} $ bezahlt`);
      const sm = g.summary.keller, per = [...sm.per.values()];
      t.check(sm.watt === 0 && per.every((a) => a.status === 'off' && /Umbau mit Opa/.test(a.note)), `alle Geräte aus, mit Hinweis („${per[0]?.note}“)`);
      t.check(g.powerWaitUntil('keller') === s.fac.keller.diy.until, 'normaler Ausbau währenddessen gesperrt');
      g.advanceDay(); t.check(!!s.fac.keller.diy && s.fac.keller.power === 0 && g.summary.keller.watt === 0, 'Tag 1: noch Umbau, alles aus');
      const n0 = s.messages.length; g.advanceDay();
      t.check(!s.fac.keller.diy && s.fac.keller.power === 1 && s.messages.slice(n0).some((m) => m.from === 'Opa Heinz'), `Tag 2: fertig, Stufe 1 (${s.fac.keller.power}), Opa meldet sich`);
      t.check([...g.summary.keller.per.values()].some((a) => a.status !== 'off'), 'Geräte laufen wieder');
      unlock(s, ['werkstatt']); s.fac.werkstatt.power = 1; s.cash = 1e6;
      t.check(/Netzbetreiber/.test(g.diyWhy('werkstatt')), `Werkstatt-Trafo bleibt beim Netzbetreiber („${g.diyWhy('werkstatt')}“)`);
      t.check(g.diyWhy('halle') !== '' && !g.diyStart('halle'), 'große Standorte: nicht selbst');
      const o = oldSave(g, (raw) => { for (const f of Object.values(raw.fac)) delete f.diy; });
      t.check(o.ok, `alter Stand ohne Umbau-Feld lädt ${o.err}`);

      await ready(t);
      // nur die Wohnung: Opa kommt erst ab dem Keller (docs/faehigkeiten.md Nr. 14 „ab Keller“) – die Zeile sagt das
      await t.hw((d) => { const { game: g, ui } = window.__hw, s = g.s; s.day = d; s.cash = 5000; delete s.sk.known.elektrik; g.dayUpdate(true); ui.company(); }, toDay('2012-01-02'));
      await t.advance(100);
      await t.page.getByRole('tab', { name: 'Ausbauten', exact: true }).click();
      const rw = await row(t, '[data-strom="diy"][data-fac="kinder"]');
      t.check(!!rw && /Erst „Elektrik mit Opa“ lernen \(ab Standort Keller\)/.test(rw.text), `nur Wohnung: Grund in der Zeile („${rw?.text}“)`);
      await t.hw(() => { const { game: g, ui } = window.__hw, s = g.s; if (!s.unlocked.includes('keller')) s.unlocked.push('keller'); g.dayUpdate(true); ui.reCompany(); });
      await t.advance(100);
      const r0 = await row(t, '[data-strom="diy"][data-fac="keller"]');
      t.check(!!r0 && /Erst „Elektrik mit Opa“ lernen/.test(r0.text) && !/ab Standort/.test(r0.text) && /Fähigkeiten/.test(r0.btn) && !r0.dis, `ohne Fähigkeit: „${r0?.text}“, Knopf „${r0?.btn}“`);
      await t.page.click('[data-strom="diy"][data-fac="keller"] button'); await t.wait(300); await t.advance(100);
      const tree = await t.hw(() => ({ kind: window.__hw.ui.modalKind || '', company: !!document.querySelector('#modal [data-strom]') }));
      t.check(tree.kind === 'skills' && !tree.company, `Klick öffnet den Fähigkeiten-Baum statt des Firmenfensters (${tree.kind})`);
      { let k = 0, r = await look(t); while (r.open && !r.paused && k < 3) { await esc(t); await t.wait(400); r = await look(t); k++; } // Esc schließt erst den Hinweis an der Fähigkeit, dann den Baum
        t.check(!r.open && !r.paused, `Baum: Esc schließt Ebene für Ebene (${k}×), keine Pause dahinter (offen ${r.open}, Pause ${r.paused})`); if (r.paused) { await t.hw(() => window.__hw.ui.resume()); await t.advance(100); } }
      await t.hw((d) => { const { game: g, ui } = window.__hw; g.s.sk.known.elektrik = d; g.s.cash = 10; ui.company(); }, toDay('2012-01-02'));
      await t.advance(100);
      await t.page.getByRole('tab', { name: 'Ausbauten', exact: true }).click();
      const rc = await row(t, '[data-strom="diy"][data-fac="keller"]');
      t.check(!!rc && !rc.btn && !rc.grey && /Material kostet/.test(rc.text), `zu wenig Geld: kein grauer Knopf, der Grund steht da („${rc?.text}“)`);
      await t.hw(() => { const { game: g, ui } = window.__hw; g.s.cash = 5000; ui.reCompany(); });
      await t.advance(100);
      const r1 = await row(t, '[data-strom="diy"][data-fac="keller"]');
      t.check(!!r1 && /Selbst machen/.test(r1.btn) && !r1.dis && /statt/.test(r1.text), `Knopf „${r1?.btn}“ – ${r1?.text}`);
      const site = t.page.locator('#modal [data-bude-site="keller"]');
      const power = site.locator(':scope > .fx-row').filter({ has: t.page.getByText('Starkstrom 16 A', { exact: true }) })
        .locator('button');
      t.check(await power.isVisible(), 'Normaler Stromausbau ist vor dem Umbau verfügbar');
      await t.page.click('[data-strom="diy"][data-fac="keller"] button'); await t.wait(200); await t.advance(100);
      const r2 = await row(t, '[data-strom="diy"][data-fac="keller"]');
      const st = await t.hw(() => ({ diy: !!window.__hw.game.s.fac.keller.diy, sites: document.getElementById('sites')?.textContent || '' }));
      t.check(st.diy && r2?.on && /Geräte aus/.test(r2.text), `Klick wirkt: Umbau läuft („${r2?.text}“)`);
      t.check(/Umbau mit Opa/.test(st.sites), `Standortleiste zeigt den Umbau („${st.sites.replace(/\s+/g, ' ').slice(0, 120)}“)`);
      const reason = site.locator(':scope > .bude-note').filter({ hasText: 'Opa baut gerade um – fertig am' });
      const wait = (await reason.allTextContents()).join(' ').trim();
      t.check(!await power.count() && await reason.isVisible() && wait === 'Opa baut gerade um – fertig am 04.01.2012.',
        `Normaler Ausbau: kein Knopf, nur der Grund („${wait}“)`);
      if (await reason.isVisible()) await reason.scrollIntoViewIfNeeded();
      await t.shot('umbau');
      await escRule(t, 'Firmenfenster (Elektrik)');
    },
  },
  // ---------- Nr. 38 Sensoren und Frühwarnung ----------
  {
    name: 'strom-sensoren', title: 'Strom: Sensoren – Ausfall vorab gewürfelt, 3–7 Tage in „Fällt bald aus“, „Vorher warten“ verhindert ihn; ohne Fähigkeit wie vorher',
    async run(t) {
      const g = prep('2024-02-01'), s = g.s; unlock(s, ['keller', 'werkstatt']); s.cash = 50000; learn(s, 'wartung');
      t.check(SKILL.sensoren.play && SKILL.sensoren.needs.includes('wartung'), 'Daten: sensoren spielbar, braucht Wartung');
      const dev = asic(s.day), o = g.addObject('werkstatt', dev.id, 2.25, 3.25, 0, null, true); g.dayUpdate(true);
      t.check(g.sensHit(o, s.day, true) === true && o.fa == null, 'ohne Fähigkeit: Ausfall sofort wie bisher, keine Vorwarnung');
      learn(s, 'sensoren');
      const R = Math.random; o.runHours = 23; s.chapter = 2;
      try { Math.random = () => 0; g.conditionHour(o, g.summary.werkstatt.per.get(o.uid), 'werkstatt', 30); } finally { Math.random = R; }
      t.check(!o.broken && o.fa - s.day >= 3 && o.fa - s.day <= 7, `Betriebsstunde: Elektronikdefekt angekündigt, in ${o.fa - s.day} Tagen`);
      const L = g.sensList(); t.check(L.length === 1 && L[0].o === o && L[0].days === o.fa - s.day, `„Fällt bald aus“: ${L.map((e) => `${e.def.name} in ${e.days} Tagen`).join(', ')}`);
      let br = null; for (let d = s.day + 1; d <= s.day + 9; d++) if (g.sensHit(o, d, false)) { br = d - s.day; break; }
      t.check(br != null && br >= 3 && br <= 7, `ungewartet fällt er am angekündigten Tag aus (nach ${br} Tagen)`);
      const fs = []; for (let i = 0; i < 400; i++) { const x = {}; g.sensHit(x, 100, true); fs.push(x.fa - 100); }
      t.check(Math.min(...fs) === 3 && Math.max(...fs) === 7, `Vorwarnung immer 3–7 Tage (${Math.min(...fs)}–${Math.max(...fs)})`);
      g.sensHit(o, s.day, true); const c0 = s.cash;
      t.check(g.sensServe(o.uid) && c0 - s.cash === g.serviceCost(o) && o.fa == null && o.serv === s.day && !g.sensList().length, `„Vorher warten“: ${c0 - s.cash} $ Material, Warnung weg`);
      t.check(!g.sensHit(o, s.day + 5, false), 'gewartet: fällt nicht aus');
      const sh = g.addObject('werkstatt', 'shelf', 4.25, 4.25, 0, null, true); sh.items = [{ id: dev.id }, { id: dev.id }];
      g.sensHit(sh.items[1], s.day, true, sh); const L2 = g.sensList();
      t.check(L2.length === 1 && L2[0].o === sh && L2[0].n === 1, `Regal: ein Platz mit Vorwarnung (${L2.map((e) => e.def.name + ' ×' + e.n).join(', ')})`);
      t.check(g.sensServeAll() === 1 && !g.sensList().length, '„Alle vorher warten“ leert die Liste');
      const o2 = oldSave(g, (raw) => { for (const f of Object.values(raw.fac)) for (const x of f.objects) { delete x.fa; delete x.far; for (const it of x.items || []) { delete it.fa; delete it.far; } } });
      t.check(o2.ok, `alter Stand ohne Vorwarnungen lädt ${o2.err}`);

      await ready(t);
      const pend = await t.hw((d) => { const { game: g, ui } = window.__hw, s = g.s; s.day = d; s.cash = 50000; s.sk.known.wartung = d; s.sk.known.sensoren = d; const pc = g.facObjects('kinder').find((o) => o.type === 'tower'); g.sensHit(pc, s.day, true); g.dayUpdate(true); ui.company(); return { uid: pc.uid, fa: pc.fa - s.day }; }, toDay('2024-02-01'));
      t.note('Abkürzung: Ausfall des PCs direkt vorab gewürfelt (sensHit), statt auf einen Elektronikdefekt zu warten');
      await t.advance(100);
      await t.page.getByRole('tab', { name: 'Kosten', exact: true }).click();
      const sec = await t.hw(() => { const e = document.querySelector('#modal .strom-sens'); return e ? { text: e.textContent.replace(/\s+/g, ' '), btn: [...e.querySelectorAll('button')].map((b) => b.textContent.trim()) } : null; });
      t.check(!!sec && /Fällt bald aus/.test(sec.text) && sec.btn.some((b) => /Vorher warten/.test(b)), `Firmenfenster: „Fällt bald aus“ mit Knopf (${sec?.text.slice(0, 140)})`);
      await t.shot('faellt-bald-aus');
      await t.page.click('#modal .strom-sens button'); await t.wait(200); await t.advance(100);
      const after = await t.hw((u) => { const { game: g } = window.__hw, o = g.findObj(u), e = document.querySelector('#modal .strom-sens'); return { fa: o.fa ?? null, serv: o.serv, day: g.s.day, text: e?.textContent || '' }; }, pend.uid);
      t.check(after.fa == null && after.serv === after.day && /melden nichts/.test(after.text), `Klick wirkt: gewartet, Liste leer („${after.text.replace(/\s+/g, ' ').trim()}“)`);
      await escRule(t, 'Firmenfenster (Sensoren)');
      // Inspektor zeigt die Vorwarnung am Gerät
      const ins = await t.hw((u) => { const { game: g, ui } = window.__hw, o = g.findObj(u); delete o.serv; g.sensHit(o, g.s.day, true); ui.inspect(u); return document.getElementById('insp-stats')?.textContent || ''; }, pend.uid);
      t.check(/Sensoren/.test(ins), `Inspektor: Zeile „Sensoren“ (${ins.replace(/\s+/g, ' ').slice(0, 120)})`);
      await t.hw(() => window.__hw.ui.resume());
    },
  },
  // ---------- Nr. 8 Luftstrom und Fensterabluft ----------
  {
    name: 'strom-abluft', title: 'Strom: Fensterabluft – 35 $, kühlt 900 W, 30 W, nur vor Fenstern in Wohnung und Keller; im Shop „Erst … lernen“; eigenes Modell',
    async run(t) {
      const g = prep('2011-05-01'), s = g.s; s.flags.papa1 = 1; unlock(s, ['keller', 'werkstatt']); s.cash = 5000; g.dayUpdate(true);
      const d = PLACEABLE.winvent;
      t.check(SKILL.abluft.play && SKILL.abluft.where === 'shop:cool', 'Daten: abluft spielbar, „Zeig mir wo“ → Shop Kühlung');
      t.check(d && d.price === 35 && d.cool === 900 && d.watt === 30 && d.skill === 'abluft', `Objekt: ${d?.name}, ${d?.price} $, kühlt ${d?.cool} W, braucht ${d?.watt} W`);
      t.check(g.shopList('cool', 'kinder').includes(d) && g.shopList('cool', 'keller').includes(d) && !g.shopList('cool', 'werkstatt').includes(d), 'im Shop in Wohnung und Keller, nicht in der Werkstatt');
      t.check(/Erst lernen/.test(g.skillLock(d)) && !g.addObject('keller', 'winvent', 1.75, 0.25, 0), `ohne Fähigkeit gesperrt („${g.skillLock(d)}“)`);
      learn(s, 'abluft');
      const win = { x0: 1.5, x1: 2.0, z0: 0, z1: 0.5 }, room = { x0: 2.5, x1: 3.0, z0: 2.0, z1: 2.5 };
      t.check(g.spotWhy(d, 'keller', win, 0) === '' && /Fenster/.test(g.spotWhy(d, 'keller', room, 0)) && /drehen/.test(g.spotWhy(d, 'keller', win, 1)), `Platzregel: am Fenster ja, mitten im Raum „${g.spotWhy(d, 'keller', room, 0)}“, quer „${g.spotWhy(d, 'keller', win, 1)}“`);
      const c0 = g.summary.keller.cool, w0 = g.summary.keller.watt, cash0 = s.cash;
      const o = g.addObject('keller', 'winvent', 1.75, 0.25, 0);
      t.check(!!o && near(g.summary.keller.cool - c0, 900 * g.fx('cool') * g.upFx('keller', 'coolMul'), 0.01) && g.summary.keller.watt - w0 <= 30 + 1e-9, `aufgestellt: +${Math.round(g.summary.keller.cool - c0)} W Kühlung, +${(g.summary.keller.watt - w0).toFixed(1)} W Strom, ${cash0 - s.cash} $`);
      const sp = g.freeSpot('keller', d); t.check(!sp || (g.spotWhy(d, 'keller', { x0: sp.x - 0.25, x1: sp.x + 0.25, z0: sp.z - 0.25, z1: sp.z + 0.25 }, sp.rot) === ''), `freeSpot findet nur Fensterplätze (${JSON.stringify(sp)})`);

      await ready(t);
      const shop0 = await t.hw((day) => { const { game: g, ui } = window.__hw, s = g.s; s.day = day; s.flags.papa1 = 1; s.cash = 5000; delete s.sk.known.abluft; g.dayUpdate(true); ui.toggleBuild(); ui.cat = 'cool'; ui.build(true); const c = [...document.querySelectorAll('#build .item')].find((e) => /Fensterabluft/.test(e.textContent)); return c ? { text: c.textContent.replace(/\s+/g, ' '), locked: c.classList.contains('sk-locked') } : null; }, toDay('2011-05-01'));
      t.check(!shop0, `Shop ohne Fähigkeit: Fensterabluft ausgeblendet („${shop0?.text?.slice(0, 80) ?? ''}“)`); // Gesperrtes wird ausgeblendet (Brief 37a)
      await escRule(t, 'Shop (Fensterabluft gesperrt)');
      const shop1 = await t.hw((day) => { const { game: g, ui } = window.__hw; g.s.sk.known.abluft = day; ui.toggleBuild(); ui.cat = 'cool'; ui.build(true); const c = document.querySelector('#build .item[data-id="winvent"]'); return c ? { text: c.textContent.replace(/\s+/g, ' '), dis: c.classList.contains('dis') } : null; }, toDay('2011-05-01'));
      t.check(!!shop1 && /nur direkt vor einem Fenster/.test(shop1.text) && !shop1.dis, `Shop mit Fähigkeit: „${shop1?.text.slice(0, 120)}“`);
      await t.shot('shop');
      await t.hw(() => window.__hw.ui.resume()); await t.advance(100);
      const pr = await t.hw(() => { const { world: w, game: g } = window.__hw; w.startPlacement('winvent'); const def = w.placing?.def; const r = def ? { room: w.placeReason(def, 3.25, 2.25, 0), win: w.placeReason(def, 1.25, 0.75, 0), rot: w.placeReason(def, 1.25, 0.75, 1) } : null; w.cancelPlacement(); return r; });
      t.check(!!pr && /Fenster/.test(pr.room || '') && pr.win === null && /drehen/.test(pr.rot || ''), `Geist: Raummitte „${pr?.room}“, vor dem Fenster frei (${pr?.win}), quer „${pr?.rot}“`);
      const pv = await t.hw(() => { const { world: w, game: g } = window.__hw; const o = g.addObject('kinder', 'winvent', 1.25, 0.75, 0); w.syncObjects(); const e = o && w.entries.get(o.uid); let n = 0; e?.group.traverse((m) => { if (m.isMesh) n++; }); return { ok: !!o, meshes: n, cool: g.summary.kinder.cool }; });
      t.check(pv.ok && pv.meshes > 5, `in der Wohnung vor dem Fenster aufgestellt, Modell mit ${pv.meshes} Teilen`);
      const th = await thumbPng(t, 'winvent', 'strom-abluft-modell.png');
      t.check(th.startsWith('data:image/png'), 'Vorschaubild des Modells entsteht');
    },
  },
  // ---------- Nr. 39 Hydro-Kühlkreislauf ----------
  {
    name: 'strom-hydro', title: 'Strom: Trockenkühler und Verteiler – 12 Hydro-Miner frei aufstellbar (Halle/RZ/Fjord), ohne Kühlwasser „Unvollständig“, Rack/Container wie bisher',
    async run(t) {
      const g = prep('2024-07-01'), s = g.s; unlock(s, ['keller', 'werkstatt', 'halle']); s.cash = 1e7; g.dayUpdate(true);
      const dc = PLACEABLE.drycool, hy = PLACEABLE.s21hyd;
      t.check(SKILL.hydro.play && dc?.skill === 'hydro' && dc.minTier === 3 && dc.hydroSlots === HYDRO.slots, `Daten: hydro spielbar, Objekt „${dc?.name}“ ab Halle, ${dc?.hydroSlots} Plätze`);
      t.check(!g.placeableAllowed(hy, 'halle') && /Erst lernen/.test(g.skillLock(dc)) && g.shopList('cool', 'halle').includes(dc), 'ohne Fähigkeit: Hydro-Miner nicht frei, Trockenkühler im Shop gesperrt');
      t.check(g.placeableAllowed(PLACEABLE.rack, 'halle'), 'Rack geht ohne Fähigkeit wie bisher');
      learn(s, 'hydro');
      t.check(!g.placeableAllowed(hy, 'halle') && /Trockenkühler/.test(g.hydroWhy('halle')), `gelernt, aber noch kein Kühler: „${g.hydroWhy('halle')}“`);
      const sp = g.freeSpot('halle', dc), c = g.addObject('halle', 'drycool', sp.x, sp.z, sp.rot);
      t.check(!!c && g.placeableAllowed(hy, 'halle'), 'Trockenkühler steht: Hydro-Miner frei aufstellbar');
      const devs = []; for (let i = 0; i < HYDRO.slots; i++) { const p = g.freeSpot('halle', hy); devs.push(p && g.addObject('halle', 's21hyd', p.x, p.z, p.rot)); }
      t.check(devs.every(Boolean) && !g.placeableAllowed(hy, 'halle') && /voll/.test(g.hydroWhy('halle')) && !g.freeSpot('halle', hy), `${devs.filter(Boolean).length} Miner versorgt, dann „${g.hydroWhy('halle')}“`);
      for (const o of devs) o.mode = 'on'; g.dayUpdate(true);
      const a = g.summary.halle.per.get(devs[0].uid);
      t.check(a.status !== 'incomplete' && a.watt > hy.watt && near(a.heat, a.watt * HYDRO.heat, 0.01), `versorgt: ${a.status}, ${Math.round(a.watt)} W (mit Pumpen, Miner ${hy.watt} W), nur ${Math.round(a.heat)} W Wärme im Raum`);
      const x = g.addObject('halle', 's21hyd', 30.25, 20.25, 0, null, true); g.dayUpdate(true); const ax = g.summary.halle.per.get(x.uid);
      t.check(ax.status === 'incomplete' && /Kühlwasser/.test(ax.note), `der 13. ohne Kühlwasser: ${ax.status} („${ax.note}“)`);
      const n0 = s.fac.halle.objects.length; s.fac.halle.objects = s.fac.halle.objects.filter((o) => o.uid !== c.uid); g.dayUpdate(true);
      t.check(s.fac.halle.objects.length === n0 - 1 && devs.every((o) => g.summary.halle.per.get(o.uid).status === 'incomplete'), 'Kühler weg: Miner bleiben stehen (nichts gelöscht), laufen aber nicht');
      const rk = g.addObject('halle', 'rack', 10.25, 10.25, 0, null, true); rk.items = [{ id: 's21hyd' }]; rk.mode = 'on'; g.dayUpdate(true);
      t.check(g.summary.halle.per.get(rk.uid).status !== 'incomplete', `Hydro-Miner im Rack wie bisher (${g.summary.halle.per.get(rk.uid).status})`);
      for (let i = 0; i < 3; i++) g.advanceDay();
      const o = oldSave(g, () => {}); t.check(o.ok, `Spielstand mit frei stehenden Hydro-Minern lädt ${o.err}`);

      await ready(t);
      const s0 = await t.hw((day) => { const { game: g, ui } = window.__hw, s = g.s; s.day = day; for (const id of ['keller', 'werkstatt', 'halle']) if (!s.unlocked.includes(id)) s.unlocked.push(id); s.cash = 1e7; s.current = 'halle'; delete s.sk.known.hydro; g.dayUpdate(true); ui.toggleBuild(); ui.cat = 'asic'; ui.build(true); const c = document.querySelector('#build .item[data-id="s21hyd"]'); return c ? { text: c.textContent.replace(/\s+/g, ' '), dis: c.classList.contains('dis') } : null; }, toDay('2024-07-01'));
      t.check(!!s0 && s0.dis && /Rack\/Container/.test(s0.text), `Shop ohne Fähigkeit: Hydro-Miner nur Rack/Container („${s0?.text.slice(0, 110)}“)`);
      const s1 = await t.hw((day) => { const { game: g, ui } = window.__hw, s = g.s; s.sk.known.hydro = day; ui.cat = 'cool'; ui.build(true); const k = document.querySelector('#build .item[data-id="drycool"]'); const kt = k ? k.textContent.replace(/\s+/g, ' ') : ''; const sp = g.freeSpot('halle', g.shopList('cool', 'halle').find((x) => x.id === 'drycool')); const o = g.addObject('halle', 'drycool', sp.x, sp.z, sp.rot); ui.cat = 'asic'; ui.build(true); const c = document.querySelector('#build .item[data-id="s21hyd"]'); return { kt, uid: o?.uid, text: c?.textContent.replace(/\s+/g, ' ') || '', dis: c?.classList.contains('dis') }; }, toDay('2024-07-01'));
      t.check(/Kühlwasser für 12 Hydro-Miner/.test(s1.kt), `Shop Kühlung: „${s1.kt.slice(0, 110)}“`);
      t.check(!!s1.uid && !s1.dis && /frei aufstellbar/.test(s1.text), `nach dem Kühler: Hydro-Miner kaufbar („${s1.text.slice(0, 110)}“)`);
      await t.shot('shop-hydro');
      await escRule(t, 'Shop (Hydro)');
      const ins = await t.hw((u) => { const { ui } = window.__hw; ui.inspect(u); return document.getElementById('insp-stats')?.textContent || ''; }, s1.uid);
      t.warn(/Hydro-Miner/.test(ins) && /versorgt/.test(ins), `Inspektor am Trockenkühler: „${ins.replace(/\s+/g, ' ').slice(0, 120)}“`);
      await t.hw(() => { const { game: g, ui } = window.__hw; ui.resume(); g.s.current = 'kinder'; });
      const th = await thumbPng(t, 'drycool', 'strom-hydro-modell.png');
      t.check(th.startsWith('data:image/png'), 'Vorschaubild des Trockenkühlers entsteht');
    },
  },
];
