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
  setInterval(() => { const { world: w, ui } = window.__hw; const card = document.querySelector('#morning:not(.out)'); if (ui.paused && (ui.anyPanelOpen?.() || ui.mk?.where || card)) { const k = ui.modalKind || (ui.inspUid ? 'Inspektor' : ui.mk?.where ? 'Browser' : card ? 'Morgenkarte' : 'Shop'); if (!window.__escBad.includes(k)) window.__escBad.push(k); } }, 50);
});
async function ready(t) {
  await t.newGame('normal');
  await t.hw(() => { const { game: g, ui } = window.__hw; g.readLetter?.('deniz'); g.readLetter?.('papa'); g.s.feat = null; g.s.flags.miningStarted = true; g.s.flags.tutor = 0; ui.closeModal?.(); ui.resume?.(); });
  await t.note('Abkürzung: Briefe gelesen, alles freigeschaltet (g.s.feat = null), Anlernen aus');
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
];
