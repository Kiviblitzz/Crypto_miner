// Test-Schnittstelle für Playtests und den KI-Verbesserungs-Loop (Konvention aus dem Skill „develop-web-game“).
// window.advanceTime(ms): Spiel in festen 1/60-s-Schritten weiterlaufen lassen, danach ein Bild. Solange steht die Echtzeit-Schleife;
//   window.__hwRealtime() schaltet zurück. Spieltage hängen wie im Spiel am Tempo (Leertaste / ui.setSpeed).
// window.render_game_to_text(): kurzer JSON-Text mit dem, was ein Spieler gerade sieht und braucht.
//   Koordinaten: x/z in Metern im aktuellen Standort, y zeigt nach oben; yaw 0–359 Grad (größer = nach links gedreht), pitch in Grad (+ = nach oben).
// Für Spieler unsichtbar und ohne Wirkung, solange niemand die Funktionen aufruft.
import { dayToDate } from './data/history.js';

const tryGet = (f) => { try { return f(); } catch (e) { return undefined; } };
const visible = (sel) => { const el = document.querySelector(sel); return !!el && !el.classList.contains('hidden') && el.getClientRects().length > 0; };
const textOf = (sel, max = 160) => { const t = document.querySelector(sel)?.innerText?.replace(/\s+/g, ' ').trim(); return t ? t.slice(0, max) : ''; };
// auch wenn verdeckt (visibility: hidden, z. B. hinter einem Fenster): innerText wäre dann leer
const rawText = (sel, max = 160) => { const el = document.querySelector(sel); if (!el) return ''; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), out = []; for (let n = w.nextNode(); n; n = w.nextNode()) { const t = n.nodeValue.trim(); if (t) out.push(t); } return out.join(' ').replace(/\s+/g, ' ').slice(0, max); }; // Textknoten mit Leerzeichen getrennt (textContent klebt „suchen0 / 3Board“ zusammen)
const shown = (sel) => visible(sel) && getComputedStyle(document.querySelector(sel)).visibility !== 'hidden';
const round = (v, d = 0) => (Number.isFinite(v) ? Math.round(v * 10 ** d) / 10 ** d : v);

export function installTestHooks({ game, world, ui, crash, gfx, step, setManual }) {
  // Teilstücke addieren sich; null oder 0 lässt die Taste ohne kurzen Druck los.
  window.__hw.hold = (uid, seconds) => {
    const b = world.betrieb, aim = uid === 'breaker' ? { prop: b.boxProp } : { uid };
    if (!(seconds > 0) || !Number.isFinite(seconds)) { b.cancelHold(); return null; }
    if (b.hold && !b.matches(aim)) b.cancelHold();
    if (b.beginHold(aim)) b.advanceHold(seconds, aim);
    return b.hold?.p ?? null;
  };
  window.advanceTime = (ms) => {
    setManual(true);
    const n = Math.max(1, Math.round((Number(ms) || 0) / (1000 / 60)));
    for (let i = 0; i < n; i++) step(1 / 60, i === n - 1); // gerendert wird nur der letzte Schritt (SwiftShader schafft ~1–3 Bilder/s)
  };
  window.__hwRealtime = () => setManual(false);
  window.render_game_to_text = () => JSON.stringify(snapshot(game, world, ui, crash, gfx));
}

function snapshot(game, world, ui, crash, gfx) {
  const s = game.s, title = visible('#splash');
  const sm = tryGet(() => game.summary?.[s.current]) || {};
  const btc = tryGet(() => (game.coinsHeld ? game.coinsHeld('BTC') : (s.wallet.BTC?.ex || 0) + (s.wallet.BTC?.cold || 0)) + (ui.pendingBtc?.() || 0)); // wie im HUD: Börse + Cold-Wallet + Limit-Orders + heute schon Geschürftes
  const p = world.player;
  return {
    screen: title ? 'title' : world.mode, // title | play | ui | map
    paused: !!ui.paused, cine: !!world.cine, sleeping: !!ui.sleeping, minigame: !!ui.mg, crashDialog: !!crash.open, gfxLost: !!gfx?.open,
    window: ui.modalKind || null, modal: visible('#modal'), build: document.body.classList.contains('show-build'), browser: tryGet(() => ui.mk?.where) || null,
    pointerLock: !!document.pointerLockElement,
    date: tryGet(() => dayToDate(s.day).toISOString().slice(0, 10)), hour: round((s.frac || 0) * 24, 1), speed: s.speed, chapter: s.chapter,
    cash: round(s.cash), btc: round(btc, 6), netWorth: round(tryGet(() => game.netWorthFast())),
    site: s.current, sites: s.unlocked,
    power: { watt: round(sm.watt), temp: round(sm.temp, 1), tMax: round(sm.tMax, 1), tripped: !!sm.tripped, circuits: sm.circuits || [] },
    devices: Array.from(sm.per || [], ([uid, a]) => ({ uid, ck: a.ck, tIn: round(a.tIn, 1), tDev: round(a.tDev, 1), now: round(game.devTemp(uid), 1), thr: round(a.thr, 3), dust: round(a.dust, 3), hp: round(a.hp, 2), st: a.st })),
    incidents: s.inc || [],
    openIncidents: (s.inc || []).filter(e => e.open),
    holdProgress: world.betrieb.hold?.p ?? null, carryLoad: p?.load ?? 0, carriedUid: world.placing?.carried?.uid ?? null,
    goal: rawText('#goals'), goalHidden: !shown('#goals'), prompt: visible('#objmark') ? textOf('#objmark .om-t', 80) : '', crosshair: visible('#prompt') ? textOf('#prompt', 80) : '', // prompt = Ziel-Marker/Randpfeil, crosshair = Hinweis am Fadenkreuz
    toasts: [...document.querySelectorAll('#toasts .toast')].map((e) => e.innerText.replace(/\s+/g, ' ').trim().slice(0, 120)).slice(-5),
    player: p ? { x: round(p.pos.x, 2), y: round(p.pos.y, 2), z: round(p.pos.z, 2), yaw: (((round((p.yaw * 180) / Math.PI)) % 360) + 360) % 360, pitch: round((p.pitch * 180) / Math.PI), moving: !!p.moving } : null,
    aim: tryGet(() => (world.aim ? world.aim.uid ?? world.aim.type ?? world.aim.kind ?? true : null)) ?? null,
    unread: tryGet(() => s.messages.filter((m) => !m.read).length) ?? 0,
    errors: crash.count || crash.logged || 0, halted: !!crash.halted,
    fps: round(world.fpsNow, 1), quality: world.quality,
  };
}
