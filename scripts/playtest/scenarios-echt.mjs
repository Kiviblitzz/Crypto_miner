// Szenarien unter echten Browser-Bedingungen (Runde 4, nach zwei Fehlern, die kein Test gesehen hat).
// lib.mjs bildet den Mausfang so nach, wie Chrome ihn macht (REAL_INIT): Maus fangen nur nach Klick/Taste (nicht Esc) in den letzten 5 s,
// und bei gefangener Maus schluckt der Browser Esc und gibt nur die Maus frei. Mit PLAYTEST_NOLOCK=1 sind diese Prüfungen sinnlos (werden übersprungen).
// Allgemein statt Einzelfall: Die Fenster kommen aus der Tastenliste (keys.js, Gruppe „Fenster“) und aus den Dingen im Raum, die ein Fenster öffnen.
// Kommt ein neues Fenster dazu, prüft dieses Szenario es mit, ohne dass jemand daran denken muss.

import { ACTIONS } from '../../src/keys.js';
import { NOLOCK } from './lib.mjs';

const CX = 683, CY = 400; // Bildmitte (Viewport 1366×800)
// Zustand für die Esc-Regel: was ist offen, ist die Maus gefangen, ist Pause
const look = (t) => t.hw(() => {
  const { world: w, ui } = window.__hw, vis = (id) => { const e = document.getElementById(id); return !!e && !e.classList.contains('hidden'); };
  return { mode: w.mode, paused: !!ui.paused, lock: !!document.pointerLockElement, open: !!ui.anyPanelOpen?.() || w.mode === 'map' || !!ui.mk?.where, modal: ui.modalKind || '', pause: vis('pause'), hint: vis('clickhint'), bad: window.__escBad || [] };
});
// Einmal ins Spiel klicken (Nutzergeste) – danach muss die Maus gefangen sein
const clickIn = async (t) => { await t.page.mouse.click(CX, CY); await t.wait(150); await t.advance(50); };
const esc = async (t) => { await t.page.keyboard.press('Escape'); await t.wait(250); await t.advance(100); };
// Wächter im Spiel: „Pause hinter offenem Fenster“ darf nie vorkommen, egal wodurch (merkt sich jeden Fall)
const guard = (t) => t.hw(() => {
  window.__escBad = [];
  setInterval(() => { const { world: w, ui } = window.__hw; const card = document.querySelector('#morning:not(.out)'), tip = document.querySelector('#tipcard:not(.out)'); if (ui.paused && (ui.anyPanelOpen?.() || ui.mk?.where || card || tip)) { const k = ui.modalKind || (ui.inspUid ? 'Inspektor' : ui.mk?.where ? 'Browser' : card ? 'Morgenkarte' : tip ? 'Tipp-Karte' : 'Shop'); if (!window.__escBad.includes(k)) window.__escBad.push(k); } }, 50);
});
async function ready(t) {
  await t.newGame('normal');
  await t.hw(() => { const { game: g, ui } = window.__hw; g.readLetter?.('deniz'); g.readLetter?.('papa'); g.s.feat = null; g.s.flags.miningStarted = true; g.s.flags.tutor = 0; ui.closeModal?.(); ui.resume?.(); ui.tipps?.setOn(false); });
  await t.note('Abkürzung: Briefe gelesen, alles freigeschaltet (g.s.feat = null), Anlernen aus, Tipps von selbst aus (die Tipp-Karte kommt gezielt in 3c)');
  await t.advance(200); await guard(t);
}
// Ein Fall: Maus fangen (Klick), Fenster öffnen, länger als 5 s lesen (keine Geste mehr übrig), Esc
async function escCase(t, name, open, res) {
  await clickIn(t);
  const a = await look(t);
  if (!t.check(a.lock && !a.open, `[${name}] vorher: Maus gefangen, nichts offen`)) { res.push(`${name}: Start kaputt`); return; }
  await open(); await t.wait(200); await t.advance(100);
  const o = await look(t);
  if (!o.open) { t.note(`[${name}] öffnet hier nichts – übersprungen`); await esc(t); if ((await look(t)).paused) { await t.hw(() => window.__hw.ui.resume()); await t.advance(100); } return; }
  t.check(!o.lock && o.mode !== 'play', `[${name}] offen: Maus frei (Fenster-Modus) – sonst schluckt der Browser das Esc (mode ${o.mode}, Maus ${o.lock ? 'gefangen' : 'frei'})`);
  await t.wait(5400); // länger als Chromes 5-s-Fenster: das Esc ist danach die einzige Taste
  await esc(t);
  const r = await look(t);
  const ok = !r.open && !r.paused && !r.pause && (r.lock || r.hint);
  t.check(ok, `[${name}] erstes Esc schließt das Fenster – keine Pause (offen ${r.open}${r.modal ? ' ' + r.modal : ''}, Pause ${r.paused}, Hinweis ${r.hint})`);
  res.push(`${name}: ${ok ? 'ok' : r.paused ? 'PAUSE' : r.open ? 'bleibt offen' : 'Maus weg, kein Hinweis'}`);
  if (!r.lock && !r.paused) { // Maus wieder fangen: ein Klick ins Spiel reicht
    await clickIn(t); const c = await look(t);
    t.check(c.lock && !c.open && !c.paused, `[${name}] danach fängt ein Klick die Maus wieder (Maus ${c.lock ? 'gefangen' : 'frei'})`);
  }
  if ((await look(t)).paused) { await t.hw(() => window.__hw.ui.resume()); await t.advance(100); }
}

export const SCENARIOS_ECHT = [
  {
    name: 'echt-esc-matrix',
    title: 'Echter Browser: Jedes Fenster (alle Fenster-Tasten + alles im Raum, was eins öffnet) nach 5 s mit Esc zu – nie Pause dahinter',
    async run(t) {
      if (NOLOCK) { t.note('PLAYTEST_NOLOCK=1: übersprungen'); return; }
      t.check(await t.hw(() => !!window.__hwRealLock), 'Mausfang-Nachbildung aktiv (lib.mjs REAL_INIT)');
      await ready(t);
      const res = [];
      // 1) Alle Tasten der Gruppe „Fenster“ (keys.js) – neue Fenster-Tasten kommen automatisch dazu
      for (const a of ACTIONS.filter((x) => x.group === 'win')) await escCase(t, `${a.name} (${a.def[0]})`, () => t.page.keyboard.press(a.def[0]), res);
      // 2) Inspektor auf jedem Ding-Typ im Raum (Klick-Ersatz: ui.inspect – die Geste davor ist echt)
      const types = await t.hw(() => { const g = window.__hw.game, seen = {}; for (const o of g.facObjects(g.s.current)) seen[o.type] ||= o.uid; return seen; });
      for (const [type, uid] of Object.entries(types)) await escCase(t, `Inspektor ${type}`, () => t.hw((u) => window.__hw.ui.inspect(u), uid), res);
      // 3) Alles im Raum, was per Benutzen ein Fenster öffnet (Monitor, Werkbank, Pinnwand …) – Taste E ersetzt durch useProp
      const props = await t.hw(() => (window.__hw.world.room?.props || []).map((p, i) => ({ i, a: p.action, l: p.label })).filter((p) => ['market', 'shop', 'company', 'techs', 'ranking'].includes(p.a)));
      for (const p of props) await escCase(t, `Benutzen: ${p.l || p.a}`, () => t.hw((i) => { const w = window.__hw.world; window.__hw.ui.useProp(w.room.props[i]); }, p.i), res);
      // 2b) Nach dem Schließen ist die Maus frei („Klicken zum Spielen“). Öffnet man jetzt ohne Klick ein Fenster, darf der Hinweis nicht mitten über dem Fenster stehen
      await clickIn(t); await t.page.keyboard.press('KeyB'); await t.wait(200); await t.advance(100); await t.wait(5400); await esc(t);
      const h0 = await look(t); await t.page.keyboard.press('KeyM'); await t.wait(200); await t.advance(100); const h1 = await look(t);
      if (h0.hint && h1.open) t.check(!h1.hint, `Fenster ohne Klick davor geöffnet: kein „Klicken zum Spielen“ über dem Fenster (Hinweis ${h1.hint})`); else t.note(`Hinweis-Fall nicht erreicht (Hinweis vorher ${h0.hint}, Fenster ${h1.open})`);
      await esc(t); if ((await look(t)).paused) { await t.hw(() => window.__hw.ui.resume()); await t.advance(100); }
      // 3b) Karten ohne Fenster-Modus (Maus bleibt gefangen), z. B. Morgenkarte: Esc schließt nur die Karte
      await clickIn(t);
      const mc = await t.hw(() => { const ui = window.__hw.ui; return !!ui.morningCard?.('Test', 0.01); });
      if (mc) {
        await t.wait(600); await t.advance(50); await esc(t);
        const m = await t.hw(() => ({ card: !!document.querySelector('#morning:not(.out)'), paused: !!window.__hw.ui.paused }));
        t.check(!m.card && !m.paused, `Morgenkarte bei gefangener Maus: erstes Esc schließt nur die Karte (Karte ${m.card}, Pause ${m.paused})`);
        res.push(`Morgenkarte: ${!m.card && !m.paused ? 'ok' : m.paused ? 'PAUSE' : 'bleibt offen'}`);
        if (m.paused) { await t.hw(() => window.__hw.ui.resume()); await t.advance(100); }
      } else t.note('Morgenkarte ließ sich nicht öffnen – übersprungen');
      // 3c) Tipp-Karte (ui/tipps.js): genauso – Esc schließt nur die Karte, auch bei gefangener Maus
      await clickIn(t);
      const tc = await t.hw(() => !!window.__hw.ui.tipps?.show('vorspulen'));
      if (tc) {
        await t.wait(600); await t.advance(50); await esc(t);
        const m = await t.hw(() => ({ card: !!document.querySelector('#tipcard:not(.out)'), paused: !!window.__hw.ui.paused }));
        t.check(!m.card && !m.paused, `Tipp-Karte bei gefangener Maus: erstes Esc schließt nur die Karte (Karte ${m.card}, Pause ${m.paused})`);
        res.push(`Tipp-Karte: ${!m.card && !m.paused ? 'ok' : m.paused ? 'PAUSE' : 'bleibt offen'}`);
        if (m.paused) { await t.hw(() => window.__hw.ui.resume()); await t.advance(100); }
      } else t.check(false, 'Tipp-Karte ließ sich nicht öffnen');
      // 4) Pause selbst: Esc im Spiel → Pause, Esc → weiter, nie hängen bleiben
      await clickIn(t); await esc(t);
      let s = await look(t); t.check(s.paused && s.pause, `Esc im Spiel (Maus gefangen) öffnet die Pause (Pause ${s.paused})`);
      await t.wait(400); await esc(t); s = await look(t);
      t.check(!s.paused && !s.pause, 'Esc in der Pause macht weiter');
      await clickIn(t); s = await look(t); t.check(s.lock, 'Ein Klick fängt danach die Maus wieder');
      const bad = (await look(t)).bad;
      t.check(!bad.length, `Nie Pause hinter einem offenen Fenster (Wächter: ${bad.join(', ') || 'nichts'})`);
      t.note(res.join(' · '));
    },
  },
  {
    name: 'ansicht-ertrag-gleich',
    title: 'Ansichten-Abgleich: Ertrag einer Grafikkarte im Shop = Zuwachs im Inspektor/HUD nach dem Einbau = Sprung-Zahl (eine Rechnung)',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: PC per window.__hw fertig gebaut (h55, cel33, psu650), Karte direkt eingebaut');
      const r = await t.hw(() => {
        const { game: g, ui } = window.__hw, s = g.s; s.flags.miningStarted = true; s.flags.tutor = 0; s.feat = null;
        const pc = g.facObjects('kinder').find((o) => o.type === 'tower'); pc.parts = { mobo: 'h55', cpu: 'cel33', psu: 'psu650', gpus: [] }; pc.mode = 'on'; pc.os = 'xp'; g.dayUpdate(true);
        const out = [];
        for (const id of ['rhd4850', 'rhd5870']) {
          const c0 = { ...g.coinRates() };
          const it = g.partList('gpu').find((x) => x.id === id); if (!it) { out.push({ id, miss: true }); continue; }
          const coin = g.bestCoin(it.hash, it.vram), shop = coin ? g.revenueNow(it.hash, coin, it.vram) : 0; // so rechnen Shop („Schürft allein“) und Teile-Auswahl im Inspektor
          ui.jumpBase(); pc.parts.gpus = [id]; g.dayUpdate(true);
          const c1 = g.coinRates(), insp = Object.keys({ ...c0, ...c1 }).reduce((x, k) => x + ((c1[k] || 0) - (c0[k] || 0)) * (g.price(k) || 0), 0); // Zuwachs, wie ihn Inspektor und HUD (Coins × Kurs) zeigen
          let fly = ''; const orig = ui.jumpFly; ui.jumpFly = (txt) => { fly = txt; }; ui.inputAt = performance.now(); ui.jumpCheck(); ui.jumpFly = orig;
          out.push({ id, coin, shop, insp, fly, px: g.price(coin || 'BTC') });
          pc.parts.gpus = []; g.dayUpdate(true);
        }
        return out;
      });
      // Gewinn/Tag (HUD, Bude) und „+x BTC/Tag“ × Kurs: dieselbe Quelle
      const e = await t.hw(() => { const { game: g, ui } = window.__hw, pc = g.facObjects('kinder').find((o) => o.type === 'tower'); pc.parts.gpus = ['rhd5870']; g.dayUpdate(true); const cr = Object.entries(g.coinRates()).reduce((x, [k, n]) => x + n * (g.price(k) || 0), 0), rev = g.dailyProfit().rev;
        // Ungelesen: Dock ↔ Handy/PC (unreadChats) – auch mit offener Entscheidung
        g.s.messages.forEach((m) => { m.read = false; }); g.s.ev.open ||= { id: 'test', day: g.s.day, until: g.s.day + 14 }; ui.dock(); const db = [...document.querySelectorAll('#dock *')].find((b) => /Handy/.test(b.textContent) && b.children.length); const dn = +(db?.textContent.match(/\d+(?!.*\d)/)?.[0] || 0); g.s.ev.open = null;
        const w = window.__hw.world; return { cr, rev, dock: dn, unread: w.pcUnread ? w.pcUnread() : null, dockFound: !!db }; });
      t.check(Math.abs(e.cr - e.rev) <= 0.001 * Math.max(1, e.cr), `Gewinn-Zeile nimmt denselben Ertrag wie „BTC/Tag“ × Kurs (${e.rev.toFixed(4)} = ${e.cr.toFixed(4)} $)`);
      if (e.dockFound && e.unread != null) t.check(e.dock === e.unread, `Ungelesen: Dock „Handy ${e.dock}“ = Handy/PC ${e.unread} (auch mit offener Entscheidung)`); else t.warn(false, `Ungelesen nicht verglichen (Dock gefunden: ${e.dockFound}, PC-Zähler: ${e.unread})`);
      for (const x of r) {
        if (x.miss) { t.note(`${x.id} gibt es heute nicht im Shop – übersprungen`); continue; }
        const rel = Math.abs(x.shop - x.insp) / Math.max(1e-9, x.insp);
        t.check(x.shop > 0 && rel < 0.01, `${x.id}: Shop ${x.shop.toFixed(4)} $/Tag = Zuwachs nach Einbau ${x.insp.toFixed(4)} $/Tag (Abweichung ${(rel * 100).toFixed(2)} %)`);
        const m = /\+([\d.,]+)\s*(\S+)\/Tag/.exec(x.fly || ''); // Sprung zeigt Coins oder $
        if (m) { const v = parseFloat(m[1].replace(/\./g, '').replace(',', '.')), usd = m[2] === '$' ? v : v * x.px; t.check(Math.abs(usd - x.insp) / x.insp < 0.02, `${x.id}: Sprung „${x.fly}“ passt zum Zuwachs (${usd.toFixed(4)} ≈ ${x.insp.toFixed(4)} $)`); }
        else t.warn(false, `${x.id}: keine Sprung-Zahl gesehen („${x.fly}“)`);
      }
    },
  },
];
