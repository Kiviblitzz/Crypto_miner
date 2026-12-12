// HASHWERK – Einstiegspunkt: Spielschleife, Zeit, Tastatur (Ego-Perspektive), Titelbild
import { Game, SEC_PER_DAY } from './sim/game.js';
import { SaveStore } from './sim/saves.js';
import { preloadAssets } from './world/assets.js';
import { World } from './world/world.js';
import { DisplayClock } from './world/gfx/quality.js';
import { UI } from './ui/ui.js';
import { setHold, showBrakeAlarm } from './ui/betrieb.js';
import { CHAPTERS, DIFFICULTY } from './data/world.js';
import { ACHIEVEMENTS } from './data/achievements.js';
import { T } from './i18n/index.js';
import { PLACEABLE } from './data/hardware.js';
import { Audio } from './ui/audio.js';
import { initTouch } from './ui/touch.js';
import { SavesUI } from './ui/saves.js';
import { Crash } from './ui/crash.js';
import { GfxLost } from './ui/gfxlost.js';
import { platform } from './platform.js';
import { load as loadSettings } from './prefs.js';
import { actionOf, is as keyIs, kbd, keyLabel } from './keys.js';
import { initSettings } from './ui/settings.js';
import { ladeSkala, aktualisiereSkala } from './ui/skala.js';
import { installTestHooks } from './testhooks.js';

// Dieselbe Münze und Wortmarke in Pause und HUD (hier statt inline in index.html: die Desktop-Version sperrt Inline-Skripte per CSP).
{
  const wortmarke = document.querySelector('#splash .hw-logo');
  for (const ziel of document.querySelectorAll('.pause-brand.hw-logo, .brand.hw-logo')) {
    const [muenze, wort] = Array.from(wortmarke.children, teil => teil.cloneNode(true));
    muenze.setAttribute('class', 'pause-coin');
    wort.classList.replace('logo-svg', 'pause-logo');
    ziel.append(muenze, wort);
    ziel.querySelectorAll('[id]').forEach(teil => teil.removeAttribute('id'));
  }
}

// Absturzschutz zuerst (src/ui/crash.js): Fehler werden protokolliert; bis window.__hwBoot zeigt index.html die Startmeldung
const crash = new Crash({
  inGame: () => inGame(), rescue: () => store.rescue(game), hasSave: () => !!store.latest({ rescue: false }),
  onShow: () => { store.blocked = true; if (document.pointerLockElement) { world.expectUnlock = true; document.exitPointerLock(); } }, // keine Autosaves über gute Stände, Maus frei für die Knöpfe
  onResume: () => { store.blocked = false; },
  loadLast: () => { if (!saves.reloadInto('*')) location.reload(); },
  toTitle: () => { store.blocked = true; location.reload(); },
});
crash.install();
// Grafik weg (WebGL-Kontext verloren, src/ui/gfxlost.js): sichern, Zeit anhalten, Karte „Grafik neu starten“ → Neuladen in genau diesen Stand.
// Vor Spielstand-Liste, Welt und Tasten unten installiert: Solange die Karte offen ist, geht keine Taste ins Spiel (auch Esc nicht).
const gfx = new GfxLost(document.getElementById('c'), {
  inGame: () => inGame(), save: () => !crash.stop && game.save('exit') !== false,
  onShow: () => { if (document.pointerLockElement) { world.expectUnlock = true; document.exitPointerLock(); } audio.ctx?.suspend?.().catch(() => {}); },
  freeMouse: () => { world.expectUnlock = true; document.exitPointerLock(); },
  restart: () => { if (!inGame()) { location.reload(); return; } const msg = 'Grafik läuft wieder.'; if (!saves.reloadInto(store.cur || '*', msg) && !saves.reloadInto('*', msg)) location.reload(); },
});
gfx.install();
// Spielstände (src/sim/saves.js): Plätze, Autosaves, Prüfsumme; alter Einzelstand wird beim ersten Start übernommen
const store = new SaveStore(); store.migrateLegacy();
loadSettings(); // Einstellungen und Tastenbelegung vor der Welt (alte Schalter werden einmalig übernommen)
ladeSkala();
window.addEventListener('resize', aktualisiereSkala);
const displayClock = new DisplayClock();
let calibration = requestAnimationFrame(function measure(now) {
  displayClock.tick(now); calibration = requestAnimationFrame(measure);
});
const game = new Game(); game.store = store;
const laden = document.getElementById('laden');
const ladebalken = laden.querySelector('progress'), ladeprozent = laden.querySelector('span');
window.__hwLoading = 1; // Startschutz (boot-guard.js) wartet auf die Modelle
try {
  await preloadAssets((geladen, gesamt) => {
    const prozent = gesamt ? Math.round(100 * geladen / gesamt) : 100;
    ladebalken.value = prozent;
    ladeprozent.textContent = String(prozent);
  });
} catch { /* Ohne Modelle bleiben die alten Formen. */ }
finally {
  laden.inert = true;
  const entfernen = () => laden.remove();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) entfernen();
  else laden.animate([{ opacity: 1 }, { opacity: 0 }], 300).finished.then(entfernen, entfernen);
}
const world = new World(document.getElementById('c'), game, displayClock);
cancelAnimationFrame(calibration);
world.loadFacility('kinder');
const ui = new UI(game, world);
world.onGfxAuto = (q) => ui.toast(`Grafik auf „${{ high: 'Hoch', medium: 'Mittel', low: 'Niedrig' }[q]}“ gestellt – läuft flüssiger.`, 'info', 5000);
const audio = new Audio(); ui.audio = audio;
world.betrieb.audio = audio; world.betrieb.onHold = setHold; audio.setRoom(world.def.style);
window.addEventListener('pointerdown', () => audio.init(), { once: true });
window.addEventListener('keydown', () => audio.init(), { once: true });
initSettings({ game, world, ui, audio }); // Einstellungen (Grafik, Ton, Steuerung, Tasten, Sprache): anwenden, Knöpfe in Titelbild und Pause
world.player.onStep = (run, strength) => { world.betrieb.step(strength); ui.steps = (ui.steps || 0) + 1; };
window.__hw = { game, world, ui, store, crash, gfx }; // Debug/Tests
document.body.dataset.mode = 'title';
if (world.touchMode) initTouch(world, ui);

world.onPlace = (type, x, z, rot, template) => {
  const fac = game.s.current;
  const def = PLACEABLE[type];
  if (game.siteGone(fac)) { ui.toast('Hier wohnst du nicht mehr.', 'info'); world.cancelPlacement(); return null; } // gekündigte Wohnung (Treppenhaus)
  if (!game.placeableAllowed(def, fac)) { ui.toast('Das passt hier nicht hin.', 'bad'); return null; }
  if (!game.slotOk(fac, def)) { ui.toast(template?.stock ? 'Hier ist kein Platz mehr.' : 'Kein Platz mehr – Zeit für einen größeren Standort.', 'bad'); world.cancelPlacement(); return null; }
  if (template?.stock) { // Ausgepacktes aus dem Bestand aufstellen: kostet nichts mehr
    const o = game.placeStock(template.stock, fac, x, z, rot);
    if (!o) { ui.toast('Davon ist nichts mehr ausgepackt.', 'info'); world.cancelPlacement(); return null; }
    audio.install?.(); return o;
  }
  if (game.parcelMode()) { ui.toast('Erst bestellen – kommt morgen früh.', 'info'); world.cancelPlacement(); return null; } // Paket-Modus: Kaufen geht nur über Bestellungen
  if (template?.build) { // Build aus Shop/Konfigurator: fertig montiert oder als Bausatz
    const o = game.placeBuild(template.build, fac, x, z, rot, !!template.ready);
    if (!o) { const blk = game.buildBlocked(template.build), lock = template.ready && !game.readyOk(template.build.type); ui.toast(blk ? `${blk} gibt es nicht mehr zu kaufen.` : lock ? 'Fertig bestückt nur über Kontakte.' : 'Nicht genug Geld.', 'bad'); if (lock) world.cancelPlacement(); return null; }
    audio.buy(); return o;
  }
  const src = template?.kit ? template.src : template; // kit: Kopie als Bausatz (leeres Gehäuse, Teile ins Lager)
  const o = src ? game.cloneObject(src, fac, x, z, rot, !!template.kit) : game.addObject(fac, type, x, z, rot);
  if (!o) { const blk = src && game.cloneWhy(src, !!template.kit), lock = !blk && src && !template.kit && game.cloneRig(src) && !game.readyOk(src.type); const sold = !blk && !lock && (src ? !game.cloneStockOk(src) : game.stockLeft(def) === 0); ui.toast(blk ? `${blk}.` : lock ? 'Fertig bestückt nur über Kontakte.' : sold ? `Kontingent erschöpft – ${game.stockText()}.` : 'Nicht genug Geld.', 'bad'); if (lock || blk) world.cancelPlacement(); return null; }
  audio.buy();
  return o;
};

// Titelbild: Weiterspielen (jüngster heiler Stand), Laden, Neues Spiel (fragt nach dem Platz) – src/ui/saves.js
const splash = document.getElementById('splash');
const inGame = () => splash.classList.contains('hidden');
let splashOrbit = true;
// Hauptmenü: Versionsnummer und Feedback-Knopf. Ziel ist der Tracker, bis es die Steam-Diskussionen gibt (App-ID fehlt noch).
const VERSION = platform.version() || __HW_VERSION__;
const FEEDBACK_URL = 'https://github.com/Kiviblitzz/Crypto_miner/issues/new';
document.getElementById('ver').textContent = `v${VERSION}`;
document.getElementById('btn-feedback').onclick = () => platform.openExternal(`${FEEDBACK_URL}?labels=feedback&body=${encodeURIComponent(`\n\n---\nHASHWERK ${VERSION} · ${platform.desktop ? 'Desktop' : 'Browser'}`)}`);
// Neues Spiel: erst den Schwierigkeitsgrad wählen
const DIFF_ICON = { // Entspannt: Kaffeetasse · Normal: Waage · Schwer: Flamme
  easy: '<path d="M5 10h11v4.5a4.5 4.5 0 0 1-4.5 4.5h-2A4.5 4.5 0 0 1 5 14.5z"/><path d="M16 11.5h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8.5 3.5c-.8 1.2.8 2 0 3.5M12.5 3.5c-.8 1.2.8 2 0 3.5"/>', normal: '<path d="M12 4v15M8 19.5h8M4.5 7.5h15"/><path d="M4.5 7.5L2 13a2.5 2.5 0 0 0 5 0z"/><path d="M19.5 7.5L17 13a2.5 2.5 0 0 0 5 0z"/>', hard: '<path d="M12 3c.6 3.2 5.5 5.6 5.5 10.5a5.5 5.5 0 0 1-11 0c0-2.6 1.4-4.1 2.4-5.6.3 1.6 1.2 2.6 2.3 3.1C11.5 8.6 11 5.6 12 3z"/>' };
// again: zurück zur Platzwahl (nur wenn es eine gab); sonst führen Esc und „Zurück“ zum Titelbild
function pickDifficulty(start, again) {
  const btns = splash.querySelector('.splash-btns'); btns.classList.add('hidden');
  const box = document.createElement('div'); box.className = 'splash-btns diff-pick';
  const close = () => { box.remove(); btns.classList.remove('hidden'); window.removeEventListener('keydown', onEsc, true); };
  const goBack = () => { close(); again?.(); };
  const onEsc = (e) => { if (e.key !== 'Escape' || saves.open || crash.open) return; e.preventDefault(); e.stopImmediatePropagation(); goBack(); };
  window.addEventListener('keydown', onEsc, true);
  box.innerHTML = '<div class="dp-h">Wie willst du spielen?</div>';
  for (const [id, d] of Object.entries(DIFFICULTY)) {
    const b = document.createElement('button'); b.className = 'btn big' + (id === 'normal' ? ' primary' : ''); b.dataset.diff = id;
    b.innerHTML = `<span class="bi"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${DIFF_ICON[id]}</svg></span><span class="bt">${d.name}<small>${d.desc}</small></span>`;
    b.onclick = () => { close(); start(id); };
    box.append(b);
  }
  const back = document.createElement('button'); back.className = 'btn dp-back'; // richtiger Knopf, kein kleiner Text-Link
  back.innerHTML = '<span class="bi"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H6M11 6l-6 6 6 6"/></svg></span><span class="bt">Zurück</span>';
  back.onclick = goBack;
  box.append(back);
  btns.after(box);
}
// Neues Spiel: vorhandene Stände → erst den Platz wählen (belegt: Rückfrage), dann den Schwierigkeitsgrad
const newGame = () => saves.newGame((slot) => pickDifficulty((diff) => {
  game.newGame(diff); ui.resetSession(); splash.classList.add('hidden'); splashOrbit = false;
  world.setMode('ui');
  game.startTutor(true);
  ui.switchSite('kinder', { start: true, quiet: true }); world.syncLoose(); world.syncParcels?.(); ui.speedBar(); ui.ticker(); ui.dock(); ui.keysHint();
  const laufen = ['fwd', 'left', 'back', 'right'].map(k => kbd(k)).join(' ');
  const bedienung = T`${laufen} laufen · <kbd>Maus</kbd> umsehen · ${kbd('use')} benutzen · Nächster Auftrag immer oben links`;
  ui.story(CHAPTERS[0].title, CHAPTERS[0].intro + `<span class="intro-bedienung">${bedienung}</span>`, T`Los` + ' <kbd>Enter</kbd>', 'intro');
  ui.onModalClose = () => ui.wakeUp();
  store.startNew(game, slot, { overwrite: true }); // Platz ist gewählt (belegt nur nach Rückfrage)
}, store.hasAny() ? newGame : null));
document.getElementById('btn-new').onclick = newGame;
// Steam-Erfolge (nur Desktop mit Steam und App-ID, sonst still aus): neuer Erfolg → platform.steamUnlock → electron/preload.cjs → electron/steam.cjs.
// API-Name = ACH_ + ID in Großbuchstaben (wie steam/achievements.json, scripts/steam/achievements.mjs). Erfolge, die das Spiel beim Laden
// still nachträgt, lösen kein Ereignis aus – enterGame meldet darum alle erreichten noch einmal (Steam übergeht schon freigeschaltete).
const STEAM_ACH = new Set(ACHIEVEMENTS.filter((a) => !a.legacy).map((a) => a.id));
const steamOn = platform.steamOk(), steamSent = new Set();
const steamAch = (id) => { if (!steamOn || !STEAM_ACH.has(id) || steamSent.has(id)) return; if (platform.steamUnlock(`ACH_${id.toUpperCase()}`)) steamSent.add(id); }; // false: steam.cjs versucht es selbst erneut
game.on('achievement', steamAch);
const steamSync = () => { if (steamOn) for (const id of Object.keys(game.s?.ach || {})) steamAch(id); };
// Geladen (Titelbild, Laden-Liste, Neustart mit Ladeauftrag): ins Spiel
function enterGame(msg) {
  steamSync();
  ui.resetSession(); splash.classList.add('hidden'); splashOrbit = false;
  ui.switchSite(game.s.current, { bed: game.homeOut() && game.s.current === 'werkstatt' }); // nach dem Umzug: am Feldbett
  ui.speedBar(); ui.ticker(); ui.keysHint(); world.setMode('play'); ui.toast(msg || 'Willkommen zurück!', 'good');
}
const saves = new SavesUI({ game, world, ui, store, splash, enter: enterGame, inGame, crash }); // vor den Tasten unten: Esc gehört zuerst Liste/Rückfrage
window.__hw.saves = saves;
saves.initPause();
document.getElementById('btn-continue').onclick = () => saves.continue();
saves.initTitle();

// Beim Verlassen speichern – auch wenn der Tab nur in den Hintergrund geht (mobil kommt beforeunload oft nicht)
const saveNow = () => { if (inGame() && !crash.stop) game.save('exit'); };
const quit0 = platform.quit.bind(platform); platform.quit = () => { saveNow(); return quit0(); }; // Beenden (Desktop): vorher sichern
// „Beenden“ in Titelbild und Pause: nur im Desktop-Build (im Browser schließt man den Tab)
for (const id of ['btn-quit', 'pause-quit']) { const b = document.getElementById(id); if (!b) continue; b.classList.toggle('hidden', !platform.canQuit()); b.onclick = () => platform.quit(); }
window.addEventListener('beforeunload', saveNow);
window.addEventListener('pagehide', saveNow);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { saveNow(); audio.ctx?.suspend?.().catch(() => {}); } // Ton im Hintergrund-Tab anhalten
  else if (!gfx.open) audio.ctx?.resume?.().catch(() => {}); // Grafik weg: Ton bleibt aus bis zum Neustart
});

// Tastatur (Hotkeys) – alle Tasten über die Belegung (keys.js, änderbar in den Einstellungen); Esc ist fest
const HOT = { skills: () => ui.skills(), goal: () => ui.goalActionKey(), build: () => ui.toggleBuild(), market: () => ui.market(), phone: () => ui.phone(), heat: () => ui.toggleHeat(), company: () => ui.company(), ranking: () => ui.ranking(), map: () => ui.toggleMap() };
// Nur echte Textfelder schlucken Tasten – Regler, Auswahl und Knöpfe nicht
const typing = (el) => !!el && (el.isContentEditable || el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && ['text', 'search', 'number'].includes(el.type)));
function onKey(e) {
  if (e.key === 'Escape' && e.repeat) { e.preventDefault(); return; } // gehaltenes Esc: nur der erste Druck zählt (sonst schließt es das Fenster und öffnet gleich danach die Pause)
  if (e.key === 'Escape') { if (e.target !== document.body) e.target?.blur?.(); } // Esc gilt immer: erst Fokus weg, dann die normale Esc-Regel
  else if (typing(e.target)) return;
  if (!splash.classList.contains('hidden')) return;
  if (saves.open || crash.open) return; // Spielstand-Liste, Rückfrage, Fehlerfenster: eigene Tasten
  if (ui.modalKind === 'intro') {
    if ((e.key === 'Enter' || e.key === 'Escape') && !e.repeat) ui.closeModal();
    e.preventDefault(); return;
  }
  if (world.cine) { e.preventDefault(); return; } // Aufwachen (World.wakeUp): keine Eingabe
  if (ui.mg) { e.preventDefault(); return; } // Mini-Spiel hat eigene Tasten (Esc bricht nur es ab)
  const act = actionOf(e);
  if (act === 'use' && e.repeat) return;
  if (ui.sleeping) { e.preventDefault(); return; } // Schlafszene
  if (ui.paused && e.key !== 'Escape') return; // Pause-Menü: nur Esc
  if (act === 'speed') { e.preventDefault(); if (!e.repeat) { if (e.target?.tagName === 'BUTTON') e.target.blur(); ui.vorspulen(); } return; }
  if (act === 'halt') { ui.setSpeed(game.s.speed ? 0 : (ui.lastSpeed || 1)); return; }
  if (act && /^sp[1-6]$/.test(act)) { ui.setSpeed(+act[2]); return; }
  if (e.key === 'Escape') {
    if (ui.mk?.dropLater?.()) { if (document.pointerLockElement === world.canvas) { world.expectUnlock = true; document.exitPointerLock?.(); } return; } // B/M gerade gemerkt (Kamera fährt vom Monitor zurück): Esc nimmt nur das zurück
    if (ui.escLocal()) return; // erst das Offene: Mini-Spiel, Installer, Details im Fähigkeiten-Baum – dann Fenster, dann Pause
    if (world.mode === 'map') { ui.toggleMap(); return; }
    if (ui.mk?.esc()) return; // Börse: erst schließt Esc die Betragsauswahl, dann die Seite (am Monitor fährt die Kamera zurück)
    if (world.mode === 'ui') { ui.resume(); return; }
    if (ui.paused) { if (performance.now() - (ui.pausedAt || 0) > 350) ui.resume(); return; } // dasselbe Esc, das gerade die Maus freigab und pausierte, nicht gleich wieder auflösen
    // Im Spiel ohne eingefangene Maus (z. B. gerade ein Fenster mit Esc geschlossen, eingebettete Seite): das nächste Esc öffnet die Pause
    if (world.mode === 'play' && !world.cine && document.pointerLockElement !== world.canvas) { ui.pause(true); return; }
    // Maus gefangen und das Esc kommt trotzdem an: Browser-Vollbild mit Keyboard Lock (platform.js) – der Browser gibt die Maus dann nicht selbst frei.
    // Wie sonst beim Freigeben (world.onPause): erst Offenes (Morgenkarte, Tipp-Karte), dann Pause; die Maus geben wir selbst frei (kein zweites Ereignis)
    if (world.mode === 'play' && !world.cine) { world.expectUnlock = true; document.exitPointerLock?.(); if (!ui.escSoft()) ui.pause(true); return; }
    return;
  }
  if (world.mode === 'ui' && act === 'use' && ui.modalKind === 'letter' && performance.now() - (ui.letterAt || 0) > 250) { ui.closeModal(); return; } // Brief: Benutzen legt ihn wieder weg
  if (world.mode === 'ui' && act === 'use' && ui.inspUid && document.getElementById('modal').classList.contains('hidden') && performance.now() - (ui.openedAt || 0) > 200) { ui.resume(); return; }
  if (world.mode === 'ui' && act === 'use' && ui.mk?.atMonitor && document.getElementById('modal').classList.contains('hidden') && performance.now() - (ui.mk.openedAt || 0) > 300) { ui.resume(); return; } // am Monitor: wieder aufstehen
  if ((act === 'build' || act === 'market') && !ui.stickyModal() && ui.mk?.key(act === 'build' ? 'b' : 'm')) return; // Browser „Shop | Börse“ offen: Shop/Börse schalten den Reiter um (im Fenster: zweimal = zu)
  if (HOT[act] && (world.mode === 'play' || world.mode === 'ui' || ui.paused || world.mode === 'map')) {
    if (world.mode === 'map' && act !== 'map') return;
    if (act === 'build' && world.mode === 'ui' && document.body.classList.contains('show-build')) { ui.resume(); return; }
    if (act !== 'build' && act !== 'map' && ui.modalKind && ui.modalKind === act) { ui.resume(); return; } // dieselbe Taste schließt ihr Fenster wieder (market, phone, company, skills, ranking)
    if (ui.stickyModal()) return; // Story/Finale/Rückblick nicht wegklicken
    const NEED = { build: 'build', market: 'market', phone: 'phone', heat: 'heat', company: 'company', skills: 'skills', ranking: 'ranking', map: 'map' };
    if (NEED[act] && !game.has(NEED[act])) { if (act === 'phone' && game.s.letters) ui.toast('Du hast noch kein Handy.', 'info', 1800); return; } // Tasten ohne Funktion tun nichts; das Handy ohne Handy sagt kurz Bescheid
    HOT[act](); return;
  }
  if (act === 'sell' && world.selected) {
    const o = game.findObj(world.selected); if (!o) return;
    if (!game.canSell(o)) return; // den ersten PC kann man (noch) nicht verkaufen
    if (ui.delArmed === o.uid) { const v = game.objectValue(o); game.removeObject(o.uid); ui.resume(); ui.delArmed = null; ui.toast(`Verkauft für ${v.toLocaleString('de-DE')} $`, 'good', 2500); }
    else { ui.delArmed = o.uid; ui.toast(`Noch mal ${keyLabel('sell')}: verkaufen`, 'info', 3000); setTimeout(() => { if (ui.delArmed === o.uid) ui.delArmed = null; }, 3000); }
  }
}
window.addEventListener('keydown', onKey);
// Handy-Taste vor der Welt abfangen (Mini-Spiele behalten ihre eigenen Tasten)
window.addEventListener('keydown', (e) => { if (!keyIs('phone', e) || ui.mg || typing(e.target)) return; e.stopImmediatePropagation(); onKey(e); }, true);
// Regler, Auswahl, Häkchen: nach der Änderung Fokus abgeben, damit Leertaste & Co. wieder ins Spiel gehen (die Einstellungen bedient man auch per Tastatur)
document.addEventListener('change', (e) => { const t = e.target; if (t?.matches?.('select, input[type=range], input[type=checkbox], input[type=radio]') && !t.closest('#settings')) t.blur(); }, true);

// Spielschleife
let brakeSave;
const lastBrake = new Map();
game.on('incident', (e) => {
  const s = game.s;
  world.betrieb.incident(e);
  if (ui.spultVor() || s.speed <= 3 || s.flags.noBrake || e.fac !== s.current || !game.incidentNeedsHand(e)) return;
  if (brakeSave !== s) { brakeSave = s; lastBrake.clear(); }
  const hour = e.day * 24 + e.hour;
  for (const [key, since] of lastBrake) if (hour - since >= 6) lastBrake.delete(key);
  const key = e.uid == null ? `${e.kind}:${e.fac}:${e.ck}` : `${e.kind}:${e.uid}`;
  if (lastBrake.has(key) || !showBrakeAlarm(ui, e)) return;
  lastBrake.set(key, hour);
  ui.setSpeed(3);
});
game.on('incidentDone', () => world.betrieb.updateMarkers());
let last = performance.now();
let screenTimer = 0;
let manual = false; // Tests (src/testhooks.js): advanceTime treibt das Spiel in festen Schritten, die Echtzeit-Schleife wartet
function loop(now) {
  requestAnimationFrame(loop); // zuerst: ein Fehler in einem Bild hält die Schleife nicht an
  if (crash.stop || gfx.stop) { last = now; return; }
  if (manual) {
    last = now;
    if (world.loadingStage || world.thumbPixelsReady || (!world.thumbBusy && world.thumbQ?.length)) {
      try { world.draw(now, performance.now(), true); } catch (e) { crash.report(e, 'Standortaufbau'); }
    }
    return;
  }
  world.sampleDisplay(now);
  try { frame(now); } catch (e) { crash.report(e, 'Hauptschleife'); }
}
function frame(now, dtFix) {
  const started = performance.now();
  const dt = dtFix ?? Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now; // nie rückwärts: Der Zeitstempel des ersten Bilds nach einem langen Start (Neuladen, langsame Grafik) liegt oft vor `last` – sonst lief die Spielzeit bis zu Sekunden zurück
  const s = game.s;
  if (ui.waitRun?.changed) ui.checkVorspulen();
  if (splashOrbit) {
    // Langsamer Blick durch die erste Wohnung hinter dem Titelbild
    const t = now / 1000 * 0.12;
    world.camera.position.set(3.3, 1.6, 3.05);
    world.controls.target.set(2.35 + Math.sin(t) * 0.4, 1.0 + Math.sin(t * 0.7) * 0.1, 0.4 + Math.cos(t) * 0.25);
    s.frac = 0.83;
  } else if (s.speed && !ui.paused && !ui.mg && !ui.sleeping && (s.flags.miningStarted || !s.feat) &&
      (ui.spultVor() || (!ui.mk?.where && document.getElementById('modal').classList.contains('hidden')))) {
    const slow = !ui.spultVor() && ui.showRun && performance.now() < (ui.slowUntil || 0);
    let remaining = dt;
    while (remaining > 1e-9 && s.speed) {
      const seconds = slow ? Math.max(60, SEC_PER_DAY[s.speed]) : SEC_PER_DAY[s.speed];
      // Nach jedem Stundenwechsel kann ein Alarm das Tempo für den Rest des Bilds ändern.
      const next = Math.min(1, (Math.floor(s.frac * 24 + 1e-9) + 1) / 24);
      const step = Math.min(remaining, Math.max(0, next - s.frac) * seconds);
      game.stepClock(s.frac + step / seconds);
      remaining -= step;
      if (ui.spultVor()) {
        ui.checkVorspulen();
        if (!ui.spultVor()) break;
      }
    }
  }
  screenTimer -= dt; if (world.screensDirty) { world.screensDirty = false; screenTimer = 0; } if (screenTimer <= 0) { screenTimer = s.speed >= 3 ? 0.4 : 1.0; world.updateStatus(); world.drawScreens(); if (!splashOrbit) ui.tutorial(); const sm = game.summary[s.current]; if (sm) audio.setLoad(sm.watt, !sm.tripped && !splashOrbit); if (world.aim) ui.prompt(world.aim); }
  if (world.mode === 'play' && !splashOrbit && !ui.paused && !world.cine && ui.anyPanelOpen()) ui.openUI(); // Regel: Fenster offen ⇒ Maus frei (Fenster-Modus). Sonst schluckt der Browser das Esc, gibt nur die Maus frei, und das Spiel pausiert hinter dem offenen Fenster
  if (now - (loop.lw || 0) > 100) { loop.lw = now; ui.liveWallet(); } // Bitcoin-Zähler reicht 10× pro Sekunde (liest das Layout)
  world.betrieb.companyOpen = ui.modalKind === 'company';
  world.update(dtFix);
  ui.schrittBewegung(); ui.objMarker();
  if (!splashOrbit) saves.tick(); // Autosave morgens und beim Standortwechsel
  world.draw(now, started, dtFix !== undefined);
}
requestAnimationFrame(loop);
installTestHooks({ game, world, ui, crash, gfx, setManual: (v) => { manual = !!v; }, step: (dt, render) => { if (crash.stop || gfx.stop) return; world.skipRender = !render; try { frame(performance.now(), dt); } catch (e) { crash.report(e, 'advanceTime'); } finally { world.skipRender = false; } } });
window.__hwBoot = 1; // Start geschafft: ab jetzt zeigt crash.js Fehler (davor index.html)
