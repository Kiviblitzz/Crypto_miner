// Szenarien unter echten Browser-Bedingungen (Runde 4, nach zwei Fehlern, die kein Test gesehen hat).
// lib.mjs bildet den Mausfang so nach, wie Chrome ihn macht (REAL_INIT): Maus fangen nach Klick/Taste (nicht Esc) oder nachdem die Seite sie
// selbst freigegeben hat; bei gefangener Maus schluckt der Browser Esc (Drücken und Loslassen) und gibt nur die Maus frei.
// Mit PLAYTEST_ECHT=1 (unter xvfb-run) läuft es im echten Chrome-Fenster, Esc kommt dann von einer echten X-Tastatur (xkey.py).
// Mit PLAYTEST_NOLOCK=1 sind diese Prüfungen sinnlos (werden übersprungen).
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
// Echtes Chrome meldet den Mausfang erst ein, zwei Bilder später (ohne Grafikkarte bis zu Sekunden) – darum kurz darauf warten
const clickIn = async (t) => { await t.page.mouse.click(CX, CY); await t.wait(150); await t.advance(50); for (let i = 0; i < 20 && !(await t.hw(() => !!document.pointerLockElement)); i++) await t.wait(150); };
// Esc wie ein Mensch: gedrückt halten (120 ms), dann loslassen. Ein Druck per press() lässt die Taste sofort los, bevor das Spiel die Maus
// wieder fängt – genau den Fehler aus dem Video (Esc beim Loslassen gibt die Maus frei → Pause) sieht man nur mit echter Haltezeit.
const esc = async (t, hold = 120) => { await t.page.keyboard.down('Escape'); await t.wait(hold); await t.page.keyboard.up('Escape'); await t.wait(250); await t.advance(100); };
// Wächter im Spiel: „Pause hinter offenem Fenster“ darf nie vorkommen, egal wodurch (merkt sich jeden Fall)
const guard = (t) => t.hw(() => {
  window.__escBad = [];
  // Ablauf mitschreiben (Tasten, Mausfang, Modus, Fenster), damit ein roter Fall zeigt, was wirklich ankam
  const log = window.__escLog = [], L = (x) => { log.push(`${Math.round(performance.now()) % 100000} ${x}`); if (log.length > 60) log.shift(); };
  addEventListener('keydown', (e) => L(`↓${e.key === 'Escape' ? 'Esc' : e.code}${e.repeat ? '(wdh)' : ''}${e.isTrusted ? '' : '(js)'}`), true); addEventListener('keyup', (e) => L(`↑${e.key === 'Escape' ? 'Esc' : e.code}`), true);
  addEventListener('blur', () => L('blur')); addEventListener('focus', () => L('focus'));
  document.addEventListener('pointerlockchange', () => L(document.pointerLockElement ? 'gefangen' : 'frei')); document.addEventListener('pointerlockerror', () => L('fang-fehler'));
  let last = '';
  setInterval(() => { const { world: w, ui } = window.__hw, k = `${w.mode}/${ui.modalKind || (ui.mk?.where ? 'browser:' + ui.mk.where : '') || (document.body.classList.contains('show-build') ? 'shop' : '-')}${ui.paused ? '/PAUSE' : ''}`; if (k !== last) { last = k; L(k); } }, 30);
  setInterval(() => { const { world: w, ui } = window.__hw; const card = document.querySelector('#morning:not(.out)'), tip = document.querySelector('#tipcard:not(.out)'); if (ui.paused && (ui.anyPanelOpen?.() || ui.mk?.where || card || tip)) { const k = ui.modalKind || (ui.inspUid ? 'Inspektor' : ui.mk?.where ? 'Browser' : card ? 'Morgenkarte' : tip ? 'Tipp-Karte' : 'Shop'); if (!window.__escBad.includes(k)) window.__escBad.push(k); } }, 50);
});
async function ready(t) {
  await t.newGame('normal');
  await t.hw(() => { const { game: g, ui } = window.__hw; g.readLetter?.('deniz'); g.readLetter?.('papa'); g.s.feat = null; g.s.flags.miningStarted = true; g.s.flags.tutor = 0; ui.closeModal?.(); ui.resume?.(); ui.tipps?.setOn(false); });
  await t.note('Abkürzung: Briefe gelesen, alles freigeschaltet (g.s.feat = null), Anlernen aus, Tipps von selbst aus (die Tipp-Karte kommt gezielt in 3c)');
  await t.advance(200); await guard(t);
}
// Nach einem roten Fall aufräumen (alles zu, keine Pause), damit nicht jeder folgende Fall nur „Start kaputt“ meldet
async function reset(t) { await t.hw(() => { const { ui, world: w } = window.__hw; ui.closeModal?.(); if (w.mode === 'map') ui.toggleMap?.(); ui.resume?.(); }); await t.advance(100); }
// Ein Fall: Maus fangen (Klick), Fenster öffnen, länger als 5 s lesen (keine Geste mehr übrig), Esc
async function escCase(t, name, open, res) {
  await clickIn(t);
  const a = await look(t);
  if (!t.check(a.lock && !a.open, `[${name}] vorher: Maus gefangen, nichts offen (Maus ${a.lock ? 'gefangen' : 'frei'}, offen ${a.open}${a.modal ? ' ' + a.modal : ''}, Pause ${a.paused})`)) { res.push(`${name}: Start kaputt`); t.note(`[${name}] Ablauf: ${await t.hw(() => (window.__escLog || []).slice(-12).join(' · '))}`); await reset(t); return; }
  await open(); await t.wait(200); await t.advance(100);
  const o = await look(t);
  if (!o.open) { t.note(`[${name}] öffnet hier nichts – übersprungen`); await esc(t); if ((await look(t)).paused) { await t.hw(() => window.__hw.ui.resume()); await t.advance(100); } return; }
  t.check(!o.lock && o.mode !== 'play', `[${name}] offen: Maus frei (Fenster-Modus) – sonst schluckt der Browser das Esc (mode ${o.mode}, Maus ${o.lock ? 'gefangen' : 'frei'})`);
  await t.wait(1500); // kurz lesen (echtes Chrome fängt die Maus danach ohne Klick wieder, die Wartezeit ändert daran nichts)
  await esc(t);
  await t.wait(900); await t.advance(100); // eine Pause, die erst nach dem Loslassen kommt, muss hier schon da sein
  const r = await look(t);
  const ok = !r.open && !r.paused && !r.pause && (r.lock || r.hint);
  t.check(ok, `[${name}] erstes Esc (120 ms gehalten) schließt das Fenster – keine Pause, auch nicht nach dem Loslassen (offen ${r.open}${r.modal ? ' ' + r.modal : ''}, Pause ${r.paused}, Hinweis ${r.hint})`);
  res.push(`${name}: ${ok ? 'ok' : r.paused ? 'PAUSE' : r.open ? 'bleibt offen' : 'Maus weg, kein Hinweis'}`);
  if (!ok) { t.note(`[${name}] Ablauf: ${await t.hw(() => (window.__escLog || []).slice(-18).join(' · '))}`); if (r.open) { await reset(t); return; } }
  if (!r.lock && !r.paused) { // Maus wieder fangen: ein Klick ins Spiel reicht
    await clickIn(t); const c = await look(t);
    t.check(c.lock && !c.open && !c.paused, `[${name}] danach fängt ein Klick die Maus wieder (Maus ${c.lock ? 'gefangen' : 'frei'})`);
  }
  if ((await look(t)).paused) { await t.hw(() => window.__hw.ui.resume()); await t.advance(100); }
}

export const SCENARIOS_ECHT = [
  {
    name: 'echt-esc-matrix',
    title: 'Echter Browser: Jedes Fenster (alle Fenster-Tasten, alles im Raum, Karten, Pause-Unterseiten, Aufstellen) mit gehaltenem Esc zu – genau eine Ebene, nie Pause dahinter',
    async run(t) {
      if (NOLOCK) { t.note('PLAYTEST_NOLOCK=1: übersprungen'); return; }
      const rl = await t.hw(() => window.__hwRealLock || false); t.check(!!rl, `Mausfang echt oder nachgebildet (${rl === 'chrome' ? 'echtes Chrome-Fenster' : 'Nachbildung lib.mjs REAL_INIT'})`);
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
      // 5) Unterseiten der Pause: Esc schließt nur Einstellungen bzw. Hilfe, die Pause bleibt; das nächste Esc macht weiter
      for (const [sel, name, isOpen] of [['#pause-settings', 'Einstellungen', () => !!window.__hw.ui.settings?.isOpen?.()], ['#pause-help', 'Hilfe', () => !!window.__hw.ui.tipps?.help]]) {
        await clickIn(t); await esc(t);
        if (!(await look(t)).paused) { t.check(false, `[Pause → ${name}] Pause ging nicht auf`); continue; }
        if (!(await t.page.$(sel))) { t.note(`[Pause → ${name}] Knopf ${sel} fehlt – übersprungen`); await esc(t); continue; }
        await t.page.click(sel); await t.wait(300); await t.advance(50);
        const o = await t.hw(isOpen); if (!o) { t.check(false, `[Pause → ${name}] öffnet nicht`); await esc(t); continue; }
        await esc(t); await t.wait(600); await t.advance(50);
        const a = { sub: await t.hw(isOpen), ...(await look(t)) };
        t.check(!a.sub && a.paused && a.pause, `[Pause → ${name}] erstes Esc: zurück in die Pause (${name} offen ${a.sub}, Pause ${a.paused})`);
        await esc(t); await t.wait(400); const b = await look(t);
        t.check(!b.paused && !b.pause, `[Pause → ${name}] zweites Esc: weiterspielen (Pause ${b.paused})`);
        res.push(`Pause → ${name}: ${!a.sub && a.paused && !b.paused ? 'ok' : a.sub ? 'bleibt offen' : !a.paused ? 'Pause mit zu' : 'Pause bleibt'}`);
        if (b.paused) { await t.hw(() => window.__hw.ui.resume()); await t.advance(100); }
      }
      // 6) Aufstellen bei gefangener Maus: Esc bricht nur das Aufstellen ab (keine Pause), erst das nächste Esc pausiert
      await clickIn(t);
      const pl = await t.hw(() => { const w = window.__hw.world; w.startPlacement('tower'); return !!w.placing; });
      if (pl) {
        await t.wait(300); await t.advance(50); await esc(t); await t.wait(600); await t.advance(50);
        const p1 = await t.hw(() => ({ placing: !!window.__hw.world.placing, paused: !!window.__hw.ui.paused }));
        t.check(!p1.placing && !p1.paused, `Aufstellen: erstes Esc bricht nur ab, keine Pause (aufstellen ${p1.placing}, Pause ${p1.paused})`);
        res.push(`Aufstellen: ${!p1.placing && !p1.paused ? 'ok' : p1.paused ? 'PAUSE' : 'bleibt'}`);
        if (p1.paused) { await t.hw(() => window.__hw.ui.resume()); await t.advance(100); }
        else { await t.wait(500); await esc(t); const p2 = await look(t); t.check(p2.paused, `Aufstellen: das nächste Esc öffnet die Pause (Pause ${p2.paused})`); if (p2.paused) { await esc(t); await t.wait(300); } }
      } else t.note('Aufstellen ließ sich nicht starten – übersprungen');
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
      const e = await t.hw(() => { const { game: g } = window.__hw, pc = g.facObjects('kinder').find((o) => o.type === 'tower'); pc.parts.gpus = ['rhd5870']; g.dayUpdate(true); const cr = Object.entries(g.coinRates()).reduce((x, [k, n]) => x + n * (g.price(k) || 0), 0), rev = g.dailyProfit().rev;
        return { cr, rev };
      });
      t.check(Math.abs(e.cr - e.rev) <= 0.001 * Math.max(1, e.cr), `Gewinn-Zeile nimmt denselben Ertrag wie „BTC/Tag“ × Kurs (${e.rev.toFixed(4)} = ${e.cr.toFixed(4)} $)`);
      // Auf der Börsenseite bleiben Nachricht und Entscheidung am PC ungelesen.
      await t.hw(() => {
        const { game: g, ui, world } = window.__hw;
        ui.useProp(world.room.props.find(p => p.label === 'PC-Monitor'));
        ui.mk.setTab('market');
        g.s.messages.forEach(m => { m.read = true; });
        g.pushMsg({ from: 'Mama', text: 'Wann bist du zu Hause?' });
        g.openEvent({ id: 'kemal', expire: 14 }, 'kemal');
      });
      await t.advance(1600);
      const badge = async selector => {
        const el = t.page.locator(selector);
        return await el.isVisible() ? Number(await el.innerText()) : null;
      };
      const pcBadge = await badge('#mon3d [data-program="msgs"] .tab-count, #mkwin:not(.hidden) [data-program="msgs"] .tab-count');
      const unread = await t.hw(() => window.__hw.world.pcUnread());
      await t.hw(() => { const { ui } = window.__hw; ui.resume(); ui.phone('msgs'); });
      const dock = await badge('#dock [data-name="Handy"] .bdg');
      const phone = await badge('#modal [data-t="msgs"] .ph-n');
      t.check([dock, phone, pcBadge, unread].every(n => n === 2),
        `Eine Nachricht und eine offene Entscheidung: Dock ${dock}, Handy ${phone}, PC-Reiter ${pcBadge}, Monitor ${unread}`);
      await t.shot('handy-und-dock'); await t.press('Escape');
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
