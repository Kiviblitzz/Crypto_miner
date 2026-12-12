// DOM-Oberfläche: Topbar, Standorte, Baumenü, Inspektor, Ziele, Dock, Modals (Markt, Handy, Firma, Rangliste, Menü)
import { ALGO_LABEL } from '../data/coins.js';
import { PLACEABLE, PLACEABLES } from '../data/hardware.js';
import { FACILITIES, FACILITY, CHAPTERS, yearTitle, FAMILY_MOOD, moodTier, FULL_TALK } from '../data/world.js';
import { fmtUSD, fmtNum, fmtCoin, fmtHash, fmtDate, fmtWatt, waitSpeed, DELIVERY_TIME } from '../sim/game.js';
import { skillsMenu, skRefresh, skCloseDetail, osAbort, skillCard } from './skills.js'; // Fähigkeiten 2.0 (Taste T)
import { SKILL } from '../data/skills.js';
import { toDay } from '../data/history.js';
import { EVENT } from '../data/events.js';
import { ACH } from '../data/achievements.js';
import { talkTo, KEEPSAKES, KEEPSAKE, pickKeepsake, keepsakeCount, TALK_REL } from '../data/story.js';
import { CONTACT } from '../data/contacts.js';
import { showFinale, egoalKey, egoalDone } from './finale.js';
import { Market } from './market.js';
import { LETTERS } from '../data/world.js';
import { papaRig, papaTalk, moveScene } from './papa.js'; // Papas Miner, Umzug ins Zimmer über dem Laden
import { keyLabel as K, keyHtml as KH, kbd } from '../keys.js'; // Tasten nach der Belegung (Einstellungen)
import { get as getPrefs, save as savePrefs } from '../prefs.js';
import { Tipps } from './tipps.js'; // Tipps beim ersten Mal, Hilfe in der Pause, Erklärungen an den HUD-Zahlen
import { jobRows } from './jobs.js'; // Aufträge (game.jobs): Zeilen unterm Ziel, Logbuch-Reiter
import { initBetrieb, updateBetriebAlarm, openBreakerBox, refreshTemperatures } from './betrieb.js';
import './einkauf.js'; // einkauf.css wie bisher nach betrieb.css laden
import { T } from '../i18n/index.js';
import { uiSkala } from './skala.js';
import { HUD_METHODS, SPEEDS, FAC_ACC } from './hud.js';
import { teileOrt } from './auftrag.js';
import { SHOP_METHODS } from './shop.js';
import { NACHRICHTEN_METHODS, LOCK_SVG, faceSvg } from './nachrichten.js';
import { INSPEKTOR_METHODS, PNAME } from './inspektor.js';
import { BUDE_METHODS, MONTH_RE } from './bude.js';

const $ = (s) => document.querySelector(s);
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const focusable = 'button, a[href], input, select, textarea, [tabindex]';
const controls = root => [...root.querySelectorAll(focusable)].filter(el =>
  !el.matches(':disabled, [tabindex="-1"]') && !el.closest('[inert]') && el.checkVisibility({ visibilityProperty: true }));
const STORY_MODALS = new Set(['story', 'won', 'year', 'intro']);

// Dock und Reiter bauen ihre Knöpfe neu. Auch deren Ersatz kann den Fokus zurückbekommen.
function focusTarget(el) {
  if (!el || el === document.body) return () => {};
  const scope = el.closest('[id]') || document.body;
  const index = el.id ? -1 : controls(scope).indexOf(el);
  return () => {
    const root = document.getElementById(scope.id) || scope;
    const target = el.isConnected ? el : el.id ? document.getElementById(el.id) : controls(root)[index];
    if (target?.checkVisibility({ visibilityProperty: true })) target.focus({ preventScroll: true });
  };
}

function tabKeys(e) {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  const selector = '[role="tablist"], .tabs, .mkb-tabs';
  if (e.target.matches?.('.modal-card, .mkb') && (e.key === 'Tab' || e.key.startsWith('Arrow'))) {
    const items = controls(e.target);
    const selected = e.key !== 'Tab' && items.find(el => el.matches('.skt-view') ||
      (el.closest(selector) && el.matches('.on, [aria-selected="true"]')));
    const first = selected || (e.shiftKey && e.key === 'Tab' ? items.at(-1) : items[0]);
    e.preventDefault(); e.stopPropagation();
    first?.focus({ preventScroll: true });
    return;
  }
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  const tabs = e.target.closest?.(selector);
  if (!tabs) return;
  const buttonsOf = list => [...list.querySelectorAll('button, [role="tab"]')].filter(el =>
    !el.matches(':disabled, [aria-disabled="true"]') && el.checkVisibility({ visibilityProperty: true }));
  const buttons = buttonsOf(tabs);
  if (!buttons.length) return;
  const current = buttons.findIndex(b => b === e.target || (e.target === tabs && b.matches('.on, [aria-selected="true"]')));
  const step = e.key === 'ArrowLeft' ? -1 : 1;
  const start = current < 0 && step < 0 ? 0 : current;
  const next = (start + step + buttons.length) % buttons.length;
  const root = tabs.closest('#modal, .mkb, #settings') || document;
  const group = [...root.querySelectorAll(selector)].indexOf(tabs);
  e.preventDefault();
  e.stopPropagation();
  buttons[next].click();
  const live = tabs.isConnected ? tabs : root.querySelectorAll(selector)[group];
  if (live) buttonsOf(live)[next]?.focus({ preventScroll: true });
}

function amountKeys(e) {
  if (e.defaultPrevented || e.repeat || e.altKey || e.ctrlKey || e.metaKey || !/^[123]$/.test(e.key)) return;
  if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
  const area = document.querySelector('#modal:not(.hidden)') || document.querySelector('#mkwin, #mon3d .mkb');
  if (!area || document.querySelector('body.settings-open, #pause:not(.hidden), .sv-back:not(.hidden)')) return;
  const row = [...area.querySelectorAll('.mkp-chips[data-g="k"], .chips[data-g="k"]')].find(el => el.checkVisibility({ visibilityProperty: true }));
  const button = row?.querySelectorAll('button')[Number(e.key) - 1];
  if (button && !button.disabled) {
    e.preventDefault();
    e.stopPropagation();
    button.click();
  }
}
// Standorte im Satz: „steht jetzt in der Lagerhalle“, „Spar … für die Halle“
const FAC_IN = { kinder: 'in der Wohnung', keller: 'im Keller', werkstatt: 'in der Werkstatt', halle: 'in der Lagerhalle', rz: 'im Rechenzentrum', fjord: 'in der Fjordhalle' };
const RENT_NAME = { keller: 'Kellermiete', werkstatt: 'Werkstattmiete', halle: 'Hallenmiete', rz: 'RZ-Miete', fjord: 'Hallenmiete' };

export class UI {
  constructor(game, world) {
    this.g = game; this.w = world; this.cat = 'rigs'; this.marketCoin = 'BTC'; this.lastBuildDay = -1;
    initBetrieb({ g: game, sites: () => this.sites(), audio: { alarm: kind => this.audio?.alarm(kind) } });
    this.mk = new Market(this); // Browser „Shop | Börse“ (market.js): Fenster und PC-Monitor
    this.dock(); this.speedBar();
    this.tipps = new Tipps(this, SPEEDS);
    world.onSelect = (uid) => this.inspect(uid);
    world.onHeat = () => this.sites();
    world.onEmpire = (on) => { this.dock(); this.hintKind = on ? 'empire' : null; this.modeHint(); document.body.classList.toggle('empire', on); };
    world.onPlacing = (on) => { this.placingHint = on; this.placedRun = 0; this.placeAgainTxt = null; this.prompt(null); this.hintKind = on ? 'place' : null; this.placeWhyTxt = on ? world.placeWhy || null : null; this.modeHint(); this.keysHint(); }; // Tastenleiste: beim Aufstellen „Esc Abbrechen“
    world.onPlaceWhy = (why, click) => { this.placeWhyTxt = why || null; this.drawHint(); if (click && why) { const e = $('#hint'); e.classList.remove('nope'); void e.offsetWidth; e.classList.add('nope'); this.audio?.bad?.(); } }; // roter Platz: Grund in der Hinweiszeile, Klick darauf rüttelt sie
    world.onAim = (aim) => { document.body.classList.toggle('aiming', !!aim); this.prompt(aim); };
    world.onInteract = (uid) => this.openInspector(uid);
    world.onPlaceInfo = () => this.modeHint();
    world.onDoor = (door) => this.travel(door);
    world.onParcel = (id) => this.pickParcel(id); // Paket vor der Wohnungstür aufheben (die Welt zeigt die Kartons: world.syncParcels)
    world.onProp = (p) => this.useProp(p);
    world.onSnap = () => this.audio?.install?.();
    world.onCarry = carry => {
      game.paketTragen(carry?.id); this.keysHint();
      // Nach dem Abstellen steht auch der neue Ablageort fest.
      if (this.auftragSchritt) this.auftragAktualisieren(); else this.goals();
    };
    world.onCarryNote = (txt) => this.toast(esc(txt), 'info', 2200);
    world.onNoAim = () => { // E ohne Ziel: das markierte Ziel in Reichweite benutzen
      const t = this.objTarget, g = this.g; if (!t) return;
      const lt = t.kind?.startsWith('loose:') ? t.kind.slice(6) : null; if (lt && g.s.loose?.[lt]) { world.onLoose(lt); return; }
      if (t.kind === 'letter' || t.kind === 'letter:papa') { this.letterCard(t.kind === 'letter' ? 'deniz' : 'papa'); return; } // Start ohne Handy: Deniz' Brief bzw. Papas Umschlag
      const pc = g.facObjects(g.s.current).find((o) => o.type === 'tower'); if (pc && t.kind === 'pc') { this.openInspector(pc.uid); return; }
      const pr = world.room?.props?.find((p) => p.label === 'PC-Monitor') || world.room?.props?.find((p) => p.action === 'market'); if (pr && t.kind === 'monitor') { this.useProp(pr); return; } // an den Monitor (Browser „Shop | Börse“)
      if (t.kind?.startsWith('crate:')) { this.placeFromStock(t.kind.slice(6)); return; } // Umzugskiste
      if (t.kind === 'papaRig') { papaRig(this); return; }
      if (t.kind === 'papaTalk') { this.talk('papa'); return; }
      if (t.kind === 'parcel' && t.final) { const id = t.parcelId || g.s.parcels?.[0]?.id; if (id) world.pickParcel(id); return; }
      if (t.kind === 'unlock') { if (world.hoff) { if (t.final) this.travel(t.door); } else if (world.room?.doors?.[0]) this.travel(world.room.doors[0]); }
    };
    // Haus (Wohnung ↔ Treppenhaus ↔ Keller): Standortwechsel zu Fuß, Türgeräusch, Hinweis auf die Taschenlampe
    world.onHouseMove = (id) => this.houseMove(id);
    world.onDoorSound = (key, open) => this.audio?.door?.(open);
    world.onZone = (where) => { this.sites(); this.auftragAktualisieren(); if (where === 'kel' && world.dusty && !world.vm?.lampOn && !this.lampHinted) { this.lampHinted = true; this.lampHint = this.toast(`Dunkel hier – ${kbd('lamp')} Taschenlampe`, 'info', 4500); } };
    world.onInstalled = (uid) => { this.installing = false; this.flushXp(); if (this.inspUid === uid) this.inspect(uid); if (this.afterSnap) { this.toast(this.afterSnap, 'good', 2600); this.afterSnap = null; } };
    world.onLoose = (t) => { this.w.pickupFx(t); if (!this.g.s.loose?.[t]) return; this.toast(`${PNAME[t]} in der Tasche`, 'good', 2200); if (!this.g.pickUp(t)) return; this.lastPick = { t, at: performance.now() }; setTimeout(() => this.goals(), 1300); this.audio?.install?.(); this.goals(); };
    world.onKeep = (id) => this.pickKeep(id);
    world.onLetter = (who) => this.letterCard(who); // Start ohne Handy: Brief bzw. Umschlag auf dem Schreibtisch
    world.onPapaBeep = () => this.audio?.papaBeep?.(); // Papas Miner piept (Netzteil zu schwach)
    world.onAptLocked = () => this.toast('Hier wohnt jetzt jemand anders.', 'info', 2600); // gekündigte Wohnung
    game.on('home', (k, info) => { if (k === 'moved') setTimeout(() => moveScene(this, info), 60); this.sites(); this.goals(); }); // Umzug: Lieferwagen, Feldbett
    game.on('papa', () => { this.goals(); this.dock(); if (this.w.aim) this.prompt(this.w.aim); }); // Papas Miner: nächster Schritt
    game.on('xp', (k, n, lv) => this.xpPop(k, n, lv));
    game.on('skill', (id) => { if (!this.g.has('skills')) return; if (this.w.focus || this.installing) { this.lvQ = ['sk', id]; return; } setTimeout(() => skillCard(this, id), 700); this.dock(); }); // „Gelernt …“ (erst, wenn es den Fähigkeiten-Baum gibt)
    game.on('skillopen', (ids) => { if (!this.g.has('skills')) return; this.toast(`<b>Neu lernbar:</b> ${ids.slice(0, 3).map((id) => esc(SKILL[id]?.name || id)).join(', ')}${ids.length > 3 ? ' …' : ''} – ${kbd('skills')}`, 'good', 6000); this.dock(); });
    game.on('skills', () => { skRefresh(this); this.dock(); this.auftragAktualisieren(); });
    world.onIncome = () => { this.bumpWallet(); this.audio?.tick?.(); };
    world.onLamp = (on) => { if (on) this.lampHint?.remove(); this.toast(on ? 'Taschenlampe an' : 'Taschenlampe aus', 'info', 1500); this.keysHint(); };
    world.onPause = () => { if (this.escSoft()) return; this.pause(true); }; // Browser hat die Maus per Esc freigegeben: erst Offenes (Morgenkarte) zu, dann Pause
    world.onUiEsc = () => { if (this.mg || this.stickyModal()) return; if (this.escLocal?.()) return; if (this.mk?.esc?.()) return; this.resume(); };
    world.onCanvasClickInUI = () => this.resume();
    world.onPowerChange = (off) => { if (off) this.audio?.powerCut?.(); else this.audio?.powerBack?.(); }; // Sicherung im laufenden Raum raus/rein (nicht beim Betreten): Licht flackert in der Welt, hier der Ton
    world.onPlaced = (o, p) => { const again = this.placedAgain(o, p); this.pauseHint(this.g.facOf(o.uid) || this.g.s.current); this.keysHint(); return again; }; // true = gleich noch einen setzen (Rigs, Miner, Regale)
    world.onModeChange = (m) => { document.body.dataset.mode = m; this.dock(); this.auftragAktualisieren(); };
    $('#build').addEventListener('click', () => this.auftragAktualisieren());
    window.addEventListener('resize', () => this.dockFit());
    world.onLockChange = (locked) => { $('#clickhint').classList.toggle('hidden', locked || this.w.mode !== 'play' || this.w.touchMode || !!this.paused); };
    $('#modal .modal-x').onclick = () => this.closeModal();
    document.addEventListener('keydown', tabKeys);
    document.addEventListener('keydown', amountKeys);
    $('#modal').addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      const items = controls(e.currentTarget), first = items[0], last = items.at(-1);
      if (first && (e.shiftKey ? document.activeElement === first : document.activeElement === last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    });
    $('#modal').addEventListener('pointerdown', (e) => { if (e.target.id === 'modal') this.closeModal(); });
    { const m = $('#modal'), card = m.querySelector('.modal-card'); new MutationObserver(() => this.fitModal()).observe(m, { attributes: true, attributeFilter: ['class'] }); // auf/zu: Fenster und Kontostand sortieren (fitModal)
      if (window.ResizeObserver) new ResizeObserver(() => { cancelAnimationFrame(this.fitRaf); this.fitRaf = requestAnimationFrame(() => this.fitModal()); }).observe(card); // Inhalt wächst (neu gezeichnet)
      addEventListener('resize', () => this.fitModal()); }
    // Leertaste ist die Tempo-Taste. Im Menü bestätigt Enter den fokussierten Knopf.
    $('#pause').addEventListener('keydown', e => {
      if (e.key === ' ') e.preventDefault();
    });
    $('#pause-resume').onclick = () => this.resume();
    $('#pause-menu').onclick = () => this.toTitle(); // Pause: zurück zum Titelbild (dort Weiterspielen oder Neues Spiel)
    // Ton, Grafik, Maus, Tasten: Einstellungen (settings.js, prefs.js) – hier nur noch der Jahresrückblick-Schalter (pref.year)
    Object.defineProperty(this, 'pref', { get: () => getPrefs(), configurable: true }); this.savePref = () => savePrefs(); // immer die aktuellen Einstellungen
    $('#clickhint').onclick = () => this.w.requestLock();
    game.on('toast', (t, k, ms) => {
      if (String(t).startsWith('Sicherung raus!') || (this.spultVor() && String(t).startsWith('Paket ist da –'))) return;
      this.toast(t, k, ms);
    });
    this.flushMsgs = this.flushMsgs.bind(this);
    game.on('message', (m) => this.onMessage(m));
    game.on('news', () => this.ticker());
    game.on('feature', (f) => {
      if (f === 'speed2') { this.speedBar(); $('#speed').classList.add('learn-speed'); }
      if (!game.schritt()) this.featureCard(f);
      this.keysHint(); this.dock(); this.goals(); this.sites();
    });
    for (const event of ['goal', 'jobs', 'event', 'offer', 'parcels', 'incident', 'bill', 'update']) {
      game.on(event, () => { if (this.waitRun) this.waitRun.changed = true; });
    }
    game.on('lesson', (f) => { if (!f) this.lessonDone(); this.goals(); }); // Lektion benutzt: Hinweiskarte weg (die nächste kommt über 'feature')
    game.on('milestone', (t, sub) => { if (t !== 'Bonus') this.milestone(t, sub); }); // Bonusziele: eigene Überraschungskarte ('bonus')
    game.on('bonus', (b) => this.bonusDone(b));
    game.on('won', () => this.ending());
    game.on('egoal', (id) => egoalDone(this, id));
    game.on('event', () => { this.evSnooze = null; this.tryEvent(); if (document.body.classList.contains('show-build')) this.shopOffer($('#build .items')); });
    game.on('achievement', id => this.zeigeErfolg(id));
    game.on('offer', (usd) => this.offer(usd));
    game.on('release', (it, text) => { if (it.type !== 'psu' && it.type !== 'mobo') this.toast(`${esc(text)}`, 'info', 6000); this.ticker(); this.lastBuildDay = -99; });
    game.on('update', () => this.onDay());
    game.on('refresh', () => this.refresh());
    game.on('vorspulen', () => this.goals());
    game.on('cashIn', (amt, src) => { this.flashCash(amt); this.audio?.cash?.(); if (src === 'papa' && this.modalKind === 'letter') this.toast(`+${this.money(amt)} von Papa`, 'good', 3000); this.goals(); this.dock(); }); // Umschlag eingesteckt (beim Ein-Klick-Einstecken ohne Brief meldet sich das Spiel selbst)
    game.on('bill', (b) => this.onBill(b)); // Monatsabrechnung gebucht (b) oder offene Rechnung bezahlt (null)
    game.on('idea', () => { if (this.g.has('phone') && !this.g.s.letters) this.ringCard('Deniz'); }); // Anlernen (alte Stände mit Handy): Deniz schreibt von Bitcoin – mit Briefen kommt seine Idee am PC
    game.on('papaLoan', () => { if (this.modalKind === 'company') this.reCompany(); this.dock(); });
    game.on('facfull', (id, c) => this.facFull(id, c));
    game.on('objects', () => { this.jumpCheck(); this.auftragAktualisieren(); });
    for (const ev of ['keydown', 'pointerdown']) window.addEventListener(ev, (e) => { if (!e.repeat) this.inputAt = performance.now(); }, true); // wann der Spieler zuletzt etwas getan hat (Sprünge, wartende Fenster)
    game.on('bag', () => this.refresh()); // Teile gekauft/verkauft/ein- und ausgebaut
    game.on('parcels', () => { this.w.syncParcels?.(); this.refresh(); }); // Paket geliefert oder aufgehoben
    game.on('orders', () => this.refresh()); game.on('unpacked', () => this.refresh()); // Bestellt, ausgepackt, aufgestellt
    game.on('contact', () => { this.lastBuildDay = -99; this.refresh(); }); // Kontakt kennengelernt/angerufen: Katalog zeigt „Fertig bestückt“
    game.on('unlockable', (id) => { this.milestone('Kapitel geschafft', `${FACILITY[id].short} ist frei`); this.toast(`<b>${FACILITY[id].short}</b> ist frei`, 'good', 8000); this.goals(); this.sites(); });
    this.initProgress(); // Jahresrückblick, Erfolge im Logbuch, Bonusziele
    setInterval(() => { this.top(); this.buildAfford(); refreshTemperatures(this); updateBetriebAlarm(this); }, 200);
    this.refresh(); this.ticker();
  }

  // Geldbeträge im Katalog: ab 10 $ ganze Dollar, darunter mit Cent – überall gleich
  money(v) { return v >= 10 ? Math.ceil(v - 1e-9).toLocaleString('de-DE') + ' $' : fmtUSD(v); }
  // „Dir fehlen …“ – und wenn Coins auf der Börse liegen, die das decken: verkaufen (M)
  missText(p, ex = null) { const g = this.g, gap = p - g.s.cash; if (!(gap > 0)) return ''; ex ??= g.has('market') ? g.exchangeValue() : 0; const lim = ex < gap && g.has('loan') && g.has('company') ? g.loanLimit?.() || 0 : 0; return `Dir fehlen ${this.money(gap)}${ex >= gap ? ` – verkauf Bitcoin an der Börse (${KH('market')})` : ''}${lim >= gap ? `\nBankkredit bis ${this.money(lim)} (${K('company')})` : ''}`; } // zweite Zeile: der Kredit reicht (sonst hängt man fest, ohne dass etwas auf ihn zeigt)
  zeigeErfolg(id) {
    const s = this.g.s, a = ACH[id];
    if (!a || (id === 'firstsale' && s.bonus?.ersteSchritte)) return;
    setTimeout(() => { if (this.g.s === s) this.milestone(a.name, a.desc, T`Erfolg`); }, 600);
  }
  sellWorth() { return this.g.sellWorth(); }
  refresh() { this.top(); this.sites(); this.build(true); this.goals(); this.dock(); if (this.inspUid) this.inspect(this.inspUid, true); }
  onDay() {
    this.jumpBase(); // Ertrag ändert sich täglich (Schwierigkeit): Vergleichsbasis für Sprünge neu
    this.rankTick(); // Rangliste: Platzwechsel höchstens einmal im Monat melden
    if (this.g.s.ev?.open) this.tryEvent();
    this.sites(); this.goals(); this.keysHint();
    if (this.g.s.day % 7 === 0) this.dock();
    if (this.g.s.day - this.lastBuildDay >= 7) this.build(true); else this.buildPrices();
    if (this.inspUid) this.inspectStats();
    this.market(true); // Börse auffrischen, falls sie offen ist
    if (this.modalKind === 'ranking') this.ranking();
    if (this.modalKind === 'company') this.company();
  }
  // Tempo-Stufen kommen nach und nach: erst nur Echtzeit, mit dem laufenden PC 60× und 1 h/s, mit der ersten Grafikkarte 6 h/s, später Tage pro Sekunde
  speedMax() { const g = this.g, s = g.s; if (!s.feat || g.has('speed3')) return 6; if (!g.has('speed2')) return 1; return s.flags.boughtGpu ? 4 : 3; }
  speedOk(v) { return v === 0 ? this.speedMax() > 1 || !this.g.s.speed : v <= this.speedMax(); } // 0 (Pause) erst mit dem Zeitraffer – vorher hielte sie die Zeit unsichtbar an
  tooEarly() { const hr = (this.g.s.frac ?? 0.5) * 24; return hr >= 5 && hr < 20; } // Bett: erst ab 20 Uhr Spielzeit (bis 5 Uhr morgens geht es auch)
  spultVor() { return !!this.waitRun && this.waitRun.state === this.g.s; }
  vorspulen(on = !this.spultVor()) {
    if (!!on === this.spultVor()) return !!on;
    if (!on) return this.stopVorspulen({ kind: 'manual', text: T`Vorspulen gestoppt` });
    const g = this.g, s = g.s, max = this.speedMax();
    if (max < 3 || this.paused || this.sleeping || this.mg || this.stickyModal()) return false;
    const need = g.needsPlayer(), target = !need && g.waitTarget();
    if (!target) { this.toast(esc(need?.text || T`Hier gibt’s gerade nichts abzuwarten`), 'info', 2200); return false; }
    const lesson = g.lesson();
    this.waitRun = { state: s, target, day: s.day, changed: true, pin: this.brakeAlarm };
    s.flags.usedVorspulen = true;
    g.emit('vorspulen', true, target);
    this.applySpeed(waitSpeed(target.day - s.day - s.frac, max, s.flags.boughtGpu));
    if (lesson === 'speed3') g.learned('speed3');
    return this.spultVor();
  }
  stopVorspulen(reason, speed = 1) {
    this.waitRun = null;
    this.applySpeed(speed);
    this.g.emit('vorspulen', false, reason);
    this.toast(esc(reason.text), 'msg', 2200);
    return false;
  }
  checkVorspulen() {
    if (!this.spultVor()) return;
    const run = this.waitRun, { target } = run, g = this.g, s = g.s;
    // Inventar und Alarme nur bei Änderungen prüfen. Die Live-Coins wachsen zwischen zwei Abrechnungen.
    const story = STORY_MODALS.has(this.modalKind);
    const sellReady = target.kind === 'sell' && target.done(s, g);
    if (!story && !run.changed && run.cash === s.cash && run.summary === g.summary && run.site === s.current &&
        !(target.day <= s.day + s.frac) && !sellReady) return;
    run.changed = false; run.cash = s.cash; run.summary = g.summary; run.site = s.current;
    const need = g.needsPlayer() || run.alarm;
    if (need) this.stopVorspulen(need);
    else if (story) this.stopVorspulen({ kind: 'event', text: T`Du bist dran` });
    else if (sellReady || target.done(s, g)) {
      const text = { parcel: T`Paket ist da`, sleep: T`Du kannst jetzt schlafen`, money: T`Sparziel erreicht`,
        sell: T`Die Coins sind bereit zum Verkauf`, date: T`Wartedatum erreicht`, mine: T`Tagesabrechnung ist da` }[target.kind];
      this.stopVorspulen({ kind: target.kind, text });
    } else if (target.kind === 'parcel' && run.day !== s.day) {
      run.day = s.day; run.target = g.waitTarget(); this.paintSpeed();
    }
  }
  setSpeed(v) {
    if (!this.speedOk(v)) return;
    if (this.spultVor()) {
      if (v === 3 && this.brakeAlarm && this.brakeAlarm !== this.waitRun.pin) {
        this.waitRun.pin = this.brakeAlarm;
        this.waitRun.alarm = { kind: 'alarm', text: T`Standort wird zu heiß` };
        this.waitRun.changed = true;
        return;
      }
      return this.stopVorspulen({ kind: 'manual', text: T`Vorspulen gestoppt` }, v);
    }
    this.applySpeed(v);
  }
  applySpeed(v) {
    this.g.s.speed = v; if (v) this.lastSpeed = v; this.g.s.paused = v === 0;
    if (v >= 2) this.g.learned?.('speed2'); if (v >= 5) this.g.learned?.('speed3');
    this.paintSpeed();
    if (v > 3 && !this.spultVor()) updateBetriebAlarm(this); // Beim Vorspulen prüft needsPlayer den Standort vor dem Start.
  }
  // Bitcoin-Bestand im HUD: zählt zwischen den Tagesabrechnungen live mit. gross: was alle Geräte schürfen (wie Monitor und Inspektor) –
  // sonst nur, was auf der Börse ankommt (ohne den Auto-Verkauf; für den Live-Zähler)
  btcRate(gross = false) {
    const g = this.g, s = g.s, p = g.price('BTC') || 1; let r = g.coinRates?.()?.BTC; // wie die Börse rechnet (Game.coinRates)
    if (!(r >= 0)) { r = 0; for (const id of s.unlocked) { const sm = g.summary[id]; if (!sm || sm.tripped) continue; for (const a of sm.per.values()) for (const u of a.units || []) if (u.coin === 'BTC' && u.rev > 0) r += (u.rev * sm.throttle) / p; } }
    return gross ? r : r * (1 - (s.autoSell.BTC || 0));
  }
  // Heute schon geschürft, aber noch nicht gutgeschrieben
  pendingBtc() {
    const s = this.g.s; if (!s.flags.miningStarted) return 0;
    const pt = this.g.pendingToday?.('BTC'); if (pt != null) return pt; // abschnittsweise wie die Gutschrift (Ratenwechsel mitten am Tag)
    if (!this.rate || this.rateDay !== s.day) { this.rate = this.btcRate(); this.rateDay = s.day; }
    const f0 = s.mineDay0 === s.day ? s.mineFrac0 || 0 : 0, fa = s.accr?.day === s.day && (s.accr.coin || 'BTC') === 'BTC' ? s.accr.f : 0;
    return (this.rate || 0) * Math.max(0, (s.frac || 0) - Math.max(f0, fa));
  }
  liveWallet() {
    const g = this.g, s = g.s, el = $('#st-wallet'); if (!el) return;
    const on = (!s.feat || s.flags.miningStarted) && !document.getElementById('splash')?.offsetParent;
    el.style.display = on ? '' : 'none'; document.body.classList.toggle('has-wallet', on); document.body.classList.toggle('showrun', !!this.showRun); if (!on) return;
    if (!(s.stats.sold > 0) && g.has('market')) { const sw = this.sellWorth(); if (sw !== this.swLast) { this.swLast = sw; this.goals(); this.mk?.renderAct?.(); } } // erster Verkauf lohnt sich jetzt: Ziel-Zeile, Marker und Börse sofort, nicht erst am nächsten Tag
    const wert = this.auftragSchritt?.id === 'wait' && $('#goals [data-verkaufswert]');
    if (wert) { const txt = fmtUSD(g.sellValue()); if (wert.textContent !== txt) wert.textContent = txt; }
    if (this.rateDay !== s.day || !this.rateT || performance.now() - this.rateT > 1000) { this.rate = this.btcRate(); this.rateG = this.btcRate(true); this.rateDay = s.day; this.rateT = performance.now(); }
    const w = s.wallet.BTC, live = (g.coinsHeld ? g.coinsHeld('BTC') : w.ex + w.cold) + this.pendingBtc(), usd = live * g.price('BTC'), rate = s.flags.miningStarted ? this.rateG || 0 : 0; // Bruttozahl wie Monitor und Inspektor
    const as = Math.round((s.autoSell?.BTC || 0) * 100), tip = rate > 0 && as > 0 && g.has('autosell') ? `davon ${as} % Auto-Verkauf` : '';
    if (!el.querySelector('.wv')) el.innerHTML = '<div class="v"><span class="cn">₿</span> <span class="wv"></span></div><div class="l"><span class="wu"></span><span class="wr"> · <span class="pos wrate"></span></span></div>'; // feste Knoten, nur der Text wechselt (sonst startet jede Animation 10× pro Sekunde neu)
    const put = (sel, t) => { const e = el.querySelector(sel); if (e && e.textContent !== t) e.textContent = t; };
    put('.wv', fmtCoin(live)); put('.wu', usd < 0.01 ? '< 1 Cent' : `≈ ${fmtUSD(usd)}`); put('.wrate', `+${fmtCoin(rate)} BTC/Tag`); { const wr = el.querySelector('.wr'), d = rate > 0 ? '' : 'none'; if (wr && wr.style.display !== d) wr.style.display = d; } // Ertrag als Coins, am Bestand – nicht am Kontostand
    if (el.title) el.title = ''; // Auto-Verkaufs-Anteil steht im Tooltip (ui/tipps.js hudTips)
    const pl = document.getElementById('pcb-live'); if (pl) { const boot = performance.now() < (this.bootUntil || 0), pb = this.pendingBtc() + (w.ex + w.cold - (this.btcAtStart ?? 0)); const t2 = boot ? 'Fährt hoch …' : '₿ ' + fmtCoin(Math.max(0, pb)); if (pl.textContent !== t2) pl.textContent = t2; pl.parentElement?.classList.toggle('booting', boot); const lb = pl.parentElement?.querySelector('.lab'), l2 = boot ? 'Gleich geht’s los' : 'Schon geschürft'; if (lb && lb.textContent !== l2) lb.textContent = l2; } // dieselben gültigen Stellen wie oben (₿ 0,000361), nach dem kurzen Hochfahren
  }

  // ---------- Sprünge feiern: Einbau, Aufstellen, Geräte aus dem Paket ----------
  // Leistung je Rechenverfahren ohne Sicherung und Drosselung: ändert sich nur durch Einbau, Aufstellen, Reparatur, An/Aus
  hashCap() { const g = this.g, o = {}; for (const id of g.s.unlocked || []) { const hb = g.summary[id]?.hashByAlgo; if (hb) for (const [a, v] of Object.entries(hb)) o[a] = (o[a] || 0) + v; } return o; }
  devClass(id) { const d = PLACEABLE[id]; if (!d) return null; if (d.kind === 'rig') return id === 'tower' ? null : 'rig'; if (id === 'container') return 'container'; if (d.kind !== 'device' || d.look === 'usb') return null; return d.look === 'fpga' ? 'fpga' : 'asic'; }
  clsCount() { const g = this.g, n = {}; for (const id of g.s.unlocked || []) for (const o of g.s.fac[id]?.objects || []) { const c = this.devClass(o.type); if (c) n[c] = (n[c] || 0) + 1; for (const it of o.items || []) { const ci = it?.id && this.devClass(it.id); if (ci) n[ci] = (n[ci] || 0) + 1; } } return n; }
  // Basis zum Vergleichen: nach jeder Änderung und jeden Tag neu (Schwierigkeit, Ausfälle); best = höchste Leistung bisher (Reparatur oder Wieder-Einschalten ist kein Sprung)
  jumpBase() { const g = this.g; if (!g.s.flags?.miningStarted) { this.jb = null; return; } const h = this.hashCap(), best = { ...(this.jb?.best || {}) }; for (const [a, v] of Object.entries(h)) best[a] = Math.max(best[a] || 0, v); this.jb = { rev: g.dailyProfit().rev, coins: { ...g.coinRates() }, best, cls: this.clsCount() }; }
  jumpCheck() {
    const g = this.g, s = g.s, b = this.jb; if (!s.flags?.miningStarted) { this.jb = null; return; }
    if (!b) { this.jumpBase(); return; }
    const mine = performance.now() - (this.inputAt || 0) < 3000; // nur, was der Spieler gerade selbst getan hat – kein Robi, nichts im Hintergrund
    const h = this.hashCap(), rev = g.dailyProfit().rev, coins = g.coinRates(), cls = this.clsCount(), seen = (s.flags.seenCls ||= {});
    let ratio = 0, ra = null; for (const [a, v] of Object.entries(h)) { const p = b.best[a] || 0; if (p > 0 && v >= 3 * p && v / p > ratio) { ratio = v / p; ra = a; } }
    const fresh = Object.keys(cls).filter((c) => cls[c] > (b.cls[c] || 0) && !(b.cls[c] > 0) && !seen[c]);
    for (const c of Object.keys(cls)) if (b.cls[c] > 0 && !seen[c]) seen[c] = s.day || 1; // alte Stände: was es schon gab, ist nicht neu
    this.jumpBase();
    if (!mine) return;
    const up = Object.entries(coins).filter(([k, v]) => v - (b.coins[k] || 0) > 1e-12 * Math.max(1, v)), dc = Object.keys({ ...coins, ...b.coins }).reduce((x, k) => x + ((coins[k] || 0) - (b.coins[k] || 0)) * (g.price(k) || 0), 0), dr = up.length ? dc : rev - b.rev; // Coins × Kurs wie im Inspektor und Shop (revenueNow) – dieselbe Zahl überall
    if (up.length || dr > 0.005) {
      const fly = up.length === 1 ? `+${fmtCoin(up[0][1] - (b.coins[up[0][0]] || 0))} ${up[0][0]}/Tag` : `+${fmtUSD(dr)}/Tag`;
      this.jumpFly(fly); const e = $('#st-wallet'); e.classList.remove('rise'); void e.offsetWidth; e.classList.add('rise'); clearTimeout(e._rt); e._rt = setTimeout(() => e.classList.remove('rise'), 1600);
    }
    const rt = ratio ? `${ratio >= 10 ? Math.round(ratio).toLocaleString('de-DE') : fmtNum(ratio, 1)}× so schnell` : '';
    if (fresh.length) { const c = fresh[0]; seen[c] = s.day || 1; this.classCard(c, rt); return; } // erstes Gerät dieser Klasse: Karte statt Toast (nicht beides)
    if (ratio) { const msg = `<b>${fmtHash(h[ra], ra)}</b> – ${rt}!`; setTimeout(() => this.jumpToast(msg), 0); }
  }

  // ---------- Standorte ----------
  // Was zeigt die Standort-Leiste schon? Platz erst mit „Mehr PCs“, Strom mit Opas Nachricht (Firma) oder sobald er nach Zähler zählt, °C mit dem Wärmebild
  siteBits(fid) { const g = this.g; return { plc: g.has('rigs'), pw: g.has('company') || g.elecPrice(fid) > 0, temp: g.has('heat') }; }
  // Standort wählen (Leiste oben, Firma, Haustür): Wohnung ↔ Keller geht man zu Fuß, alles andere per Überblendung
  goSite(id) {
    const w = this.w, home = id === 'kinder' || id === 'keller';
    if (home && w.hoff) { // schon im Haus: zu Fuß, auch aus der Karte heraus (kein Teleport im Haus)
      if (w.empire) { w.hideEmpire(); this.pause(false); w.setMode('play'); }
      this.resume(); this.walkGoal = { id, until: performance.now() + 90000 }; this.goals();
      this.toast(id === 'keller' ? 'Zu Fuß: raus in den Flur, die Kellertreppe runter.' : 'Zu Fuß: die Kellertreppe hoch.', 'info', 3800);
      return;
    }
    this.switchSite(id, { arrive: true, quiet: id === 'keller' });
    if (id === 'keller') { this.walkGoal = { id, until: performance.now() + 90000 }; this.goals(); this.toast('Zu Hause an der Haustür. Zum Keller geht es die Treppe runter.', 'info', 3800); } // Ankunft an der Haustür wie bei der Wohnung
  }
  // opt.arrive: Ankunft von einem anderen Standort – zu Hause beginnt man im Hausflur an der Haustür
  switchSite(id, opt = {}) {
    if (!opt.start) this.fade();
    const fromMap = !!this.w.empire; if (fromMap) this.w.hideEmpire(false); // Raum wird gleich ohnehin neu geladen
    const wasHouse = !!this.w.hoff && !fromMap;
    this.g.s.current = id; this.visiting = null; document.body.classList.remove('visiting'); this.walkGoal = null;
    this.w.loadFacility(id, { at: opt.bed ? 'bed' : opt.arrive && (id === 'kinder' || id === 'keller') && !wasHouse ? 'haustuer' : null }); // bed: am Feldbett aufwachen (nach dem Umzug)
    if (fromMap) { this.pause(false); this.w.setMode('play'); }
    if (this.inspUid) { this.inspUid = null; $('#inspector').classList.add('hidden'); }
    this.refresh(); if (!opt.quiet) this.toast(`${esc(FACILITY[id].name)} – ${esc(FACILITY[id].place)}`, 'info location-toast', 3000);
  }
  fade() { const f = $('#fade'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
  parcelLabel(p) {
    const count = /^(\d+) Teile$/.exec(p?.label)?.[1];
    return count && p.items?.some(it => it.k === 'place' || it.k === 'dev') ? T`${count} Sachen` : p?.label || '';
  }
  // Ausgepacktes aufstellen: Platzier-Modus wie beim Kaufen, aber gratis (Game.placeStock über main.js onPlace)
  placeFromStock(key) {
    const g = this.g, e = g.stockFind(key); if (!e) return; const def = PLACEABLE[e.type], fac = g.s.current;
    if (!g.placeableAllowed(def, fac)) { this.toast(`${esc(def.name)} passt nicht in ${esc(FACILITY[fac].short)}.`, 'bad'); return; }
    if (!g.slotOk(fac, def)) { this.toast('Hier ist kein Platz mehr.', 'bad'); return; }
    this.resume(); this.w.startPlacement(e.type, null, { type: e.type, rot: 0, coin: e.coin || 'auto', parts: e.parts, items: e.items, stock: g.stockKey(e) });
  }
  // Paket vor der Wohnungstür aufheben (world.onParcel)
  pickParcel(id) {
    const g = this.g, stock = new Set(g.s.unpacked);
    const r = g.pickupParcel(id); if (!r) return null;
    this.audio?.install?.();
    const names = r.names.slice(0, 2).join(', ') + (r.names.length > 2 ? ' …' : '');
    this.goals();
    const added = g.s.unpacked.filter(e => !stock.has(e)), fac = g.s.current;
    const fits = (e, id) => !e.fkit && g.placeableAllowed(PLACEABLE[e.type], id) && g.slotOk(id, PLACEABLE[e.type]);
    const sites = r.place ? g.liveSites() : [], other = sites.find(site => site !== fac && added.some(e => fits(e, site)));
    const next = added.some(e => fits(e, fac) && g.stockKey(e) === this.goalPlace) ? T`Jetzt aufstellen` :
      g.has('build') && added.some(e => fits(e, fac)) ? T`Im Shop: Aufstellen` :
      g.has('build') && added.some(e => e.fkit) ? T`Im Shop: Bausatz löten` :
      other ? T`Aufstellen: ${FACILITY[other].short}` :
      r.parts ? T`Teile am PC einbauen` : r.place ? (sites.some(site => added.some(e => g.placeableAllowed(PLACEABLE[e.type], site))) ?
        T`Erst Platz schaffen` : T`Passenden Standort freischalten`) : '';
    this.toast(`<b>Ausgepackt:</b> ${esc(names)}${next ? ` · ${esc(next)}` : ''}`, 'good', 4500);
    return r;
  }
  // Bestellt (Toast) – mit Hinweis auf die Lieferung
  ordered(what) { this.audio?.buy?.(); this.toast(`<b>Bestellt:</b> ${esc(what)} – kommt morgen früh`, 'good', 4000); this.goals(); }
  orderItem(it) {
    const g = this.g, why = g.orderWhy(it); if (why) { this.toast(`${esc(why)}.`, 'bad'); return false; }
    if (!g.orderPlace(it.id)) { this.toast(`${esc(g.orderWhy(PLACEABLE[it.id]) || 'Bestellen ging nicht')}.`, 'bad'); return false; }
    this.ordered(it.name); return true;
  }

  // ---------- Ego-Steuerung: Panels öffnen/schließen ----------
  anyPanelOpen() { return !$('#modal').classList.contains('hidden') || !!this.inspUid || document.body.classList.contains('show-build'); }
  openUI() { this.pause(false); if (this.w.mode === 'play') this.w.setMode('ui'); }
  stickyModal() { return STORY_MODALS.has(this.modalKind) && !$('#modal').classList.contains('hidden'); }
  resume() {
    this.pause(false);
    if (this.mk?.where) this.mk.left(); // Browser „Shop | Börse“ sofort zu, nicht erst im nächsten Bild (echtes Chrome unter Last: Bild kam Sekunden später, das Fenster stand im Spiel)
    if (!$('#modal').classList.contains('hidden') && this.modalKind === 'event' && this.g.s.ev?.open) this.evSnooze = this.g.s.ev.open.key; // ESC = später entscheiden
    if (!$('#modal').classList.contains('hidden')) { this.modalKind = null; document.body.dataset.modal = ''; $('#modal').classList.add('hidden'); this.onModalClose?.(); this.onModalClose = null; }
    this.modalBack = null; document.body.classList.remove('show-build', 'show-goals'); this.dock();
    if (this.inspUid) { this.inspUid = null; $('#inspector').classList.add('hidden'); this.w.select(null); }
    this.w.focusObject?.(null); this.pickType = null; this.showRun = false; this.w.ghostPart?.(null);
    const hadLv = !!this.lvQ;
    if (this.lvQ) { const [k, lv] = this.lvQ; this.lvQ = null; this.lvBusy = true; setTimeout(() => this.levelUp(k, lv), 2600); }
    this.osWiz = null; // Installer bricht mit dem Schließen des Inspektors ab
    this.flushMsgs?.(hadLv ? 7200 : 3000); this.keysHint(); this.evPill();
    if (this.w.mode === 'ui' || this.w.mode === 'play') this.w.setMode('play');
    this.restoreModalFocus();
  }
  // Pause → „Hauptmenü“: speichern, dann neu laden – dort Weiterspielen oder Neues Spiel
  toTitle() { if (!this.g.save()) { this.toast('Speichern fehlgeschlagen – bleib lieber hier.', 'bad', 3000); return; } location.reload(); }
  pause(on) {
    if (!on) { this.settings?.pauseOff?.(); this.tipps?.helpOff(); } // Pause zu: die Einstellungen und die Hilfe darüber auch
    if (on) this.psSync(true); // Kurzschalter: Stand und Sichtbarkeit (Tagesbilanz und Jahresrückblick erst, wenn man die Karte einmal gesehen hat)
    if (on && !this.paused) this.pausedAt = performance.now();
    this.paused = on; this.w.paused = on; // Welt: keine Bewegung/Spieltasten in der Pause
    $('#pause').classList.toggle('hidden', !on);
    if (on) { $('#clickhint').classList.add('hidden'); this.prompt(null); }
  }
  // Neues Spiel / Laden: UI-Zustand aus der alten Sitzung verwerfen
  resetSession() {
    this.auftragKnopf?.classList.remove('auftrag-puls'); this.auftragKnopf = null;
    clearTimeout(this.msT); this.msT = null; this.msQ = []; this.msBusy = 0;
    document.getElementById('milestone')?.remove();
    clearTimeout(this.auftragView?.timer); this.auftragView?.row.remove(); this.auftragView = null; this.auftragSchritt = null; this.blickYaw = null;
    this.waitRun = null; this.swLast = false; $('#speed').classList.remove('learn-speed');
    this.marketCoin = 'BTC'; this.trade = null; this.lastSpeed = null; this.evSnooze = null; this.delArmed = null;
    clearTimeout(this.jumpNumberT); this.jumpNumber?.remove(); this.jumpNumber = null;
    clearTimeout(this.featT); this.featQ = []; this.msgQ = []; this.xpQ = []; this.lvQ = null; this.lvBusy = false; $('#featcards').innerHTML = '';
    this.osWiz = null; this.mg?.cancel(); this.skView = null; // Fähigkeiten: Installer, Mini-Spiel, Baum-Ansicht
    clearTimeout(this.instT); this.installing = false; this.afterSnap = null; this.showRun = false; this.pickType = null; this.rate = 0; this.rateDay = null;
    this.visiting = null; this.walkGoal = null; this.lampHinted = false; this.idea0 = null; this.ideaRead = null; this.ideaSteps0 = 0; this.steps = 0; this.ringOff = null; this.phoneChat = null; this.pcMsgAt = 0; document.body.classList.remove('visiting', 'show-build', 'show-goals');
    if (this.w.heatMode) this.w.toggleHeat(false);
    if (this.inspUid) { this.inspUid = null; $('#inspector').classList.add('hidden'); this.w.select(null); }
    this.w.focusObject?.(null); this.w.ghostPart?.(null); this.pause(false);
    clearTimeout(this.lesT); this.lesT = setTimeout(() => this.restoreLesson(), 1500); // geladen mitten in einer Lektion: die Karte kommt wieder
  }
  // Neues Spiel: Aufwachen in der Wohnung (Kamerafahrt der Welt, wenn es sie gibt), dann liegt der Brief auf dem Tisch (alte Stände ohne Briefe: das Handy vibriert)
  wakeUp() {
    this.w.visFrac = this.g.s.frac; // Morgenlicht sofort (sonst dämmert es erst langsam vom Titelbild-Abend herüber)
    this.w.setMode('play');
    let done = false; const go = () => { if (done) return; done = true; if (this.g.s.letters) this.g.checkFeatures(); else this.g.grant('phone'); this.setSpeed(1); this.keysHint(); this.dock(); this.goals(); };
    if (this.w.wakeUp) { try { this.w.wakeUp(go); setTimeout(go, 15000); return; } catch (e) { /* ohne Kamerafahrt weiter */ } }
    setTimeout(go, 1400);
  }
  // Kamerafahrten zählen nicht als eigener Blick.
  schrittBewegung() {
    const step = this.auftragSchritt, w = this.w;
    if ((step?.id === 'parts' || step?.id === 'carry') && w.mode === 'play' && this.auftragOrt !== teileOrt(this, step.id)) this.goals();
    if (!step || !['look', 'move', 'carry'].includes(step.id) || w.mode !== 'play' || w.cine || this.paused) { this.blickYaw = null; return; }
    const p = w.player, brief = w.room?.letterSpots?.deniz, wohnung = w.houseWhere() === 'apt';
    const grad = this.blickYaw == null ? 0 : Math.hypot(p.yaw - this.blickYaw, p.pitch - this.blickPitch) * 180 / Math.PI;
    this.blickYaw = p.yaw; this.blickPitch = p.pitch;
    const abstand = wohnung && brief ? Math.hypot(p.pos.x - brief[0], p.pos.z - brief[2]) : Infinity;
    if (this.g.schrittUmgebung(grad, abstand, wohnung)) this.goals();
  }
  // Wärmebild (Taste I – H ist jetzt das Handy)
  toggleHeat() { if (!this.g.has('heat')) return; const on = this.w.toggleHeat(); this.sites(); this.g.learned?.('heat'); this.toast(on ? 'Wärmebild an' : 'Wärmebild aus', 'info', 1500); }
  // Hat der Spieler diese Aktion schon? (Tastenliste in Einstellungen → Tasten, „Steuerung“ in der Hilfe) – wie Dock und Tastenleiste:
  // Fenster erst mit ihrer Freischaltung, Tempo-Stufen wie die Tempo-Knöpfe, Aufstellen erst, wenn man etwas aufstellen kann
  keyOk(act) {
    const g = this.g, s = g.s; if (!s) return true;
    const old = !s.flags?.tutor; // alte Stände und Spiele ohne Anlernen: alles da
    switch (act) {
      case 'phone': case 'build': case 'market': case 'skills': case 'company': case 'ranking': case 'map': case 'heat': return g.has(act);
      case 'speed': case 'halt': case 'sp1': return this.speedMax() > 1; // vor dem Zeitraffer gibt es nur Echtzeit
      case 'sp2': case 'sp3': case 'sp4': case 'sp5': case 'sp6': return +act[2] <= this.speedMax();
      case 'lamp': return old || !!s.flags.miningStarted || !!s.unlocked?.includes('keller') || this.w.facId === 'keller' || !!s.flags.idea; // Taschenlampe: ab dem Weg in den Keller
      case 'goal': return old || !!s.flags.boughtGpu || (s.chapter || 0) > 0 || !!this.goalPlace || !!this.shownGoal?.action || !!this.evWaiting?.(); // G: Ziel bezahlen, Gehäuse aufstellen, Entscheidung zurückholen
      case 'drop': return !!this.w.carry || !!s.parcels?.length || (g.parcelMode() && (!!s.orders?.length || !!s.flags.boughtGpu)); // Pakete tragen
      case 'rotate': case 'cancel': case 'sell': return old || g.has('rigs') || (g.has('build') && !g.parcelMode()) || !!s.unpacked?.length || !!this.w.placing;
      case 'tip': return !!this.tipps?.on?.();
      default: return true; // Laufen, Rennen, Benutzen
    }
  }
  // Tastenbelegung geändert (Einstellungen): alles mit Tasten-Hinweis neu zeichnen
  refreshKeys() {
    const om = document.querySelector('#objmark kbd'); if (om) om.textContent = K('use');
    this.speedBar();
    const les = this.g.lesson(); if (les && document.querySelector('#featcards .featcard.lesson')) this.lessonCard(les, true); // Lektionskarte mit der neuen Taste
    document.querySelectorAll('#featcards .featcard.ring2 kbd').forEach((k) => { k.textContent = K('phone'); });
    if (this.hintKind) this.modeHint();
    this.keysHint(); this.dock(); this.sites(); this.goals(); this.prompt(this.w.aim);
  }
  useProp(p) {
    if (p.action === 'breaker') { openBreakerBox(this, this.w.facId); return; }
    if (p.action === 'talk') { this.talk(p.who); return; }
    if (p.action === 'papaRig') { papaRig(this); return; } // Papas Miner auf der Werkbank
    if (p.action === 'crate') { this.placeFromStock(p.key); return; } // Umzugskiste auspacken
    if (p.action === 'shop') { if (this.g.has('build')) this.openShop(); else this.toast('Bau erst deinen PC zusammen.', 'info', 3000); return; }
    if (p.action === 'market') { const mon = this.monitorUse(p); if (!mon) { this.toast(this.g.s.flags.miningStarted ? 'Noch nichts zu verkaufen.' : 'Erst den PC bauen.', 'info', 3000); return; } (this.mk ||= new Market(this)).atPc(p, mon); } // Browser „Shop | Börse“ auf dem Bildschirm
    else if (p.action === 'company') this.company();
    else if (p.action === 'techs') this.skills(); // Opas Werkbank: der Fähigkeiten-Baum
    else if (p.action === 'ranking') this.ranking();
    else if (p.action === 'sleep') {
      const s = this.g.s;
      if (s.feat && !s.flags.miningStarted) { this.toast('Erst den PC bauen.', 'info', 2500); return; }
      const hr = (s.frac ?? 0) * 24; // Spielzeit, nicht das geglättete Licht (sonst „nicht müde“ um 20:30)
      if (this.tooEarly()) {
        if (this.speedMax() > 1) s.flags.bedWaitDay = s.day;
        this.toast(this.speedMax() > 1 ? `Noch nicht müde – ab 20 Uhr. ${kbd('speed')} spult vor.` : 'Noch nicht müde – ab 20 Uhr.', 'info', 2600); return;
      }
      this.sleepScene(hr >= 20); // nach Mitternacht: bis 7 Uhr am selben Tag
    }
  }
  // Schlafen: Augen zu, Uhr tickt, Morgenlicht und Wecker; die Zeit steht währenddessen (main.js)
  sleepScene(nextDay) {
    if (this.sleeping) return; this.sleeping = true; const g = this.g, s = g.s;
    if (this.spultVor()) this.stopVorspulen({ kind: 'sleep', text: T`Schlaf gut` });
    const btc = () => { const w = s.wallet.BTC || { ex: 0, cold: 0 }; return (g.coinsHeld ? g.coinsHeld('BTC') : w.ex + w.cold) + (this.pendingBtc?.() || 0); }, b0 = btc();
    const fx = h('<div id="sleepfx"><div class="zz">Zzz</div><div class="clk"><i></i><i></i></div></div>'); document.body.append(fx);
    requestAnimationFrame(() => fx.classList.add('in'));
    let n = 0; const tk = setInterval(() => { this.audio?.clockTick?.(); if (++n >= 8) clearInterval(tk); }, 280);
    setTimeout(() => {
      if (nextDay) g.advanceDay();
      s.frac = DELIVERY_TIME; this.w.visFrac = s.frac;
      if (!nextDay && s.orders?.length) g.deliverDue();
      g.opsStep(s.frac * 24 - s.opsHours, true);
      g.learned?.('sleep');
      const mined = btc() - b0, day = new Date(s.day * 864e5).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
      fx.classList.add('morning'); this.audio?.alarm?.();
      setTimeout(() => {
        fx.classList.add('out'); setTimeout(() => { fx.remove(); this.sleeping = false; }, 900);
        // Tagesbilanz (Morgenkarte) statt flüchtigem Toast – abschaltbar; ohne Inhalt nur der Toast
        if (!(this.morningOn() && this.morningCard(day, mined))) this.toast(`Guten Morgen – ${esc(day)}${mined >= 0.00001 ? ` · nachts geschürft: ₿ ${fmtCoin(mined)}` : ''}`, 'good', 4200);
      }, 1100);
    }, 2500);
  }
  // Nach echtem Schlafen (nicht beim Vorspulen): höchstens drei Zeilen wie Stardews Tagesabrechnung – weg mit E, Leertaste, Klick oder Esc (Esc nur die Karte)
  // Tagesbilanz an/aus: nur prefs.morning (Einstellungen → Spiel, Kurzschalter in der Pause); der alte Wert „hashwerk_morning“ wird in prefs.load() einmal übernommen
  morningOn() { return this.pref?.morning !== false; }
  setMorning(on) { if (this.pref) this.pref.morning = !!on; this.savePref?.(); this.psSync(); }
  psSync(open = false) { for (const f of this.psApply || []) f(open); const box = $('#pause .pause-set'); if (box) box.classList.toggle('empty', ![...box.children].some((c) => c.style.display !== 'none')); } // Kurzschalter in der Pause nachziehen (nach Änderung in den Einstellungen); open: Pause geht gerade auf – nur dann darf ein Schalter auch verschwinden (nie unter der Maus weg)
  // Was kann man am Monitor? 'both' (Shop und Börse), 'shop', 'market' oder '' – der Shop nur am PC-Monitor in der Wohnung
  monitorUse(p) {
    if (p?.action !== 'market') return ''; const g = this.g, shop = g.has('build') && (p.label === 'PC-Monitor' || this.w.facId === 'kinder'), mk = g.has('market');
    const msgs = p.label === 'PC-Monitor' && (this.w.facId === 'kinder' || p.home) && (g.s.flags.miningStarted || !g.s.feat) && (g.s.messages || []).length > 0; // Messenger am PC (nach dem Umzug: am Schreibtisch in der Werkstatt)
    return shop && mk ? 'both' : shop ? 'shop' : mk ? 'market' : msgs ? 'msgs' : '';
  }
  // Am Anfang in den verstaubten Keller: früher per Überblendung, jetzt zu Fuß (der Marker zeigt den Weg)
  searchTrip(down) {
    this.resume();
    if (down && this.w.facId !== 'keller' && this.w.hoff) this.toast('Raus in den Flur, die Kellertreppe runter.', 'info', 3500);
  }
  // Wechsel der Szene auf der Kellertreppe (World.checkHouseSwitch): Standort still umstellen, ohne Überblendung
  houseMove(id) {
    const s = this.g.s, cur = id === 'keller' && s.unlocked.includes('keller') ? 'keller' : 'kinder', prev = s.current;
    if (id === 'keller') this.g.learned?.('cellar'); // Anlernen: „Runter in den Keller“
    this.visiting = id === 'keller' && cur !== 'keller' ? 'keller' : this.g.siteGone(cur) ? 'kinder' : null; // Keller noch nicht frei (Teile-Suche): nur zu Besuch; nach dem Umzug oben nur noch Treppenhaus
    document.body.classList.toggle('visiting', !!this.visiting);
    if (cur !== prev) { s.current = cur; const inApt = id === 'kinder' && this.w.houseWhere?.() === 'apt'; this.toast(this.g.siteGone(cur) || (cur === 'kinder' && !inApt) ? 'Treppenhaus' : esc(FACILITY[cur].name), 'info', 1600); } // vom Keller hoch: erst das Treppenhaus, nicht schon die Wohnung
    this.top(); this.sites(); this.goals(); this.keysHint(); this.dock();
    if (document.body.classList.contains('show-build')) this.build(true);
  }
  travel(door) {
    const g = this.g;
    if (door?.kind === 'kellertuer') { // abgeschlossene Kellertür: Hinweis – oder jetzt freischalten
      if (g.canUnlock('keller')) { this.unlock('keller'); return; }
      this.audio?.click?.(); this.toast(esc(CHAPTERS[g.s.chapter]?.waitText || 'Abgeschlossen – das Kellerabteil ist noch voll mit Gerümpel vom Vormieter.'), 'info', 5000); return;
    }
    const home = door?.kind === 'haustuer'; // aus dem Haus: Wohnung und Keller erreicht man zu Fuß
    const dests = FACILITIES.filter((f) => !(home && (f.id === 'kinder' || f.id === 'keller')) && !g.siteGone(f.id));
    if (!dests.some((f) => f.id !== g.s.current && (g.s.unlocked.includes(f.id) || g.canUnlock(f.id)))) { this.toast(home ? 'Draußen wartet noch nichts.' : 'Die Tür bleibt zu.', 'info', 2600); return; }
    const body = h(`<div><h2>${esc(door.label)}</h2><p style="color:var(--dim);margin-top:-6px">Wohin willst du?</p><div class="cards"></div></div>`);
    const cards = body.querySelector('.cards');
    for (const f of dests) {
      const un = g.s.unlocked.includes(f.id), here = g.s.current === f.id, can = g.canUnlock(f.id);
      if (!un && !can) continue;
      const sm = g.summary[f.id];
      const cd = this.capDevices(f), rent = this.facRent(f.id);
      const c = h(`<div class="card"><h3>${esc(f.name)}</h3><div class="sub">${esc(f.place)}</div>${un && sm ? `<div style="font-size:12px;color:var(--dim)">${fmtWatt(sm.watt)} · ${fmtNum(sm.temp, 1)} °C · Platz ${g.slotsUsed(f.id)}/${g.slotsMax(f.id)}</div>` : `<div style="font-size:12px;color:var(--dim)">${cd ? `bis ${cd.n.toLocaleString('de-DE')} Miner in ${cd.in}` : `${f.slots} Stellplätze`} · ${this.kwText(f.power[0].kw)}</div>${rent ? `<div class="nw" style="font-size:12px;color:var(--dim)">Miete ${this.money(rent)}/Monat${f.cost ? ` · einmalig ${this.money(f.cost)}` : ''}</div>` : ''}`}</div>`);
      const b = h(`<button class="btn small ${here ? '' : 'primary'}" style="margin-top:6px">${here ? 'Hierbleiben' : un ? 'Hingehen' : f.cost ? `Mieten · ${this.money(f.cost)}` : 'Mieten'}</button>`);
      b.onclick = () => { this.closeModal(); if (here) return; if (!un) { this.unlock(f.id); return; } this.goSite(f.id); }; // goSite: im Haus zu Fuß, Keller von draußen über die Haustür
      c.append(b); cards.append(c);
    }
    this.openModal(body, 'narrow', 'travel');
  }
  doMove(uid, to) {
    const g = this.g, o = g.findObj(uid); if (!o) return;
    const why = g.moveWhy(o, to); if (why) { this.toast(esc(why), 'bad'); return; }
    const r = g.moveObject(uid, to); if (!r) { this.toast('Kein Platz zum Abstellen gefunden.', 'bad'); return; }
    this.resume(); this.audio?.install?.();
    this.toast(`${esc(o.type === 'tower' ? 'Mining-PC' : PLACEABLE[o.type].name)} steht jetzt ${FAC_IN[to] || `in: ${esc(FACILITY[to].name)}`}${r.fee ? ` · Umzug ${fmtUSD(r.fee)}` : ''}`, 'good', 4000);
  }
  // Neuer Standort zum ersten Mal: Geräte von dort mitnehmen, wo der Strom teurer ist? („Deine 5 PCs mitnehmen?“)
  offerMove(to, tries = 0) {
    if (this.modalKind) { if (tries < 20) setTimeout(() => this.offerMove(to, tries + 1), 1500); return; } // erst, wenn kein anderes Fenster offen ist
    const g = this.g, list = g.moveCandidates(to); let room = g.slotsMax(to) - g.slotsUsed(to); if (!list.length || room <= 0) return;
    const take = list.filter((c) => { const u = g.slotUnits(PLACEABLE[c.o.type], to) || 1; if (u > room) return false; room -= u; return true; }); if (!take.length) return;
    const n = take.length, fee = take.reduce((a, c) => a + c.fee, 0), save = take.reduce((a, c) => a + c.save, 0), F = FACILITY[to];
    const pcs = take.every((c) => c.o.type === 'tower'), rigs = take.every((c) => PLACEABLE[c.o.type].kind === 'rig'), noun = pcs ? (n === 1 ? 'PC' : 'PCs') : rigs ? (n === 1 ? 'Rig' : 'Rigs') : n === 1 ? 'Gerät' : 'Geräte';
    const froms = [...new Set(take.map((c) => c.from))].map((id) => FACILITY[id].short).join(' und '), first = g.s.fac.kinder.objects.some((x) => g.isFirstPc(x)) && take.some((c) => c.from === 'kinder');
    const body = h(`<div class="story"><div class="ch">Umziehen?</div><p><b>Deine ${n} ${noun} mitnehmen?</b><br/>${esc(froms)} → ${esc(F.name)}: dort ist der Strom günstiger${save > 0.005 ? ` – spart etwa <b>${fmtUSD(save)}/Tag</b>` : ''}.${list.length > n ? ` Es passen ${n} von ${list.length}.` : ''}${first ? '<br/>Dein erster PC bleibt in der Wohnung.' : ''}${fee ? `<br/>Umzug: ${fmtUSD(fee)}.` : ''}${F.rent && g.rentStart(to) > 0 ? `<br/>Ab dann ${RENT_NAME[to] || 'Miete'} ${this.money(g.rentStart(to) * 30.4)}/Monat.` : ''}</p><div class="row" style="justify-content:flex-end;gap:8px"><button class="btn">Lieber nicht</button><button class="btn primary" ${fee > g.s.cash ? 'disabled' : ''}>Alle mitnehmen${fee ? ` · ${this.money(fee)}` : ''}</button></div></div>`);
    const [no, yes] = body.querySelectorAll('button');
    no.onclick = () => this.closeModal();
    yes.onclick = () => { const r = g.moveAll(to, take); this.closeModal(); if (r.n) { this.audio?.install?.(); this.toast(`${r.n} ${noun} stehen jetzt ${FAC_IN[to] || `in: ${esc(F.name)}`}${r.fee ? ` · Umzug ${fmtUSD(r.fee)}` : ''}`, 'good', 5000); } };
    this.openModal(body, 'narrow', 'move');
  }
  hashProfile(o) {
    const def = PLACEABLE[o.type];
    if (def.kind === 'device') return { hash: { [def.algo]: def.hash }, vram: def.vram || 99 };
    if (def.kind === 'rig') { const a = this.g.analyze({ ...o, broken: false }); return a.units[0] ? { hash: a.units[0].hash, vram: a.units[0].vram } : null; }
    if (def.kind === 'holder') { const a = this.g.analyze({ ...o, items: (o.items || []).map((i) => ({ ...i, b: 0 })) }); return a.units[0] ? { hash: a.units[0].hash, vram: a.units[0].vram } : null; }
    return null;
  }
  // Ertrag eines Geräts: als Coins (mit Dollarwert in Klammern) – geschürft wird Bitcoin, kein Bargeld
  // Coins pro Tag eines Geräts als Anteil an Game.coinRates – dieselbe Quelle wie Bestand oben und Monitor (sonst 3,854 hier gegen 3,982 dort)
  unitCoins(units, thr) {
    const g = this.g, by = {}; for (const u of units) if (u.coin && u.rev > 0) by[u.coin] = (by[u.coin] || 0) + u.rev * thr;
    const ks = Object.keys(by); if (ks.length !== 1) return null;
    const c = ks[0], px = g.price(c) || 1, cr = (g.coinRates?.()?.[c] || 0) - (g.dayRates?.().lr?.[c] || 0); let tot = 0; // lr: Heizungs-Miner bei Nachbarn stehen an keinem Standort
    for (const id of g.s.unlocked || []) { const sm = g.summary[id]; if (!sm || sm.tripped) continue; for (const a of sm.per.values()) for (const u of a.units || []) if (u.coin === c && u.rev > 0) tot += u.rev * sm.throttle; }
    const n = cr > 0 && tot > 0 ? (cr * by[c]) / tot : by[c] / px; return { coin: c, n, usd: n * px };
  }
  coinYield(units, thr, rev) {
    const y = this.unitCoins(units, thr), multi = units.some((u) => u.coin && u.rev > 0);
    if (!y) return `<span class="pos">${fmtUSD(rev)}</span>${multi ? ' <span style="color:var(--dim)">in Coins</span>' : ''}`;
    return `<span class="pos">≈ ${y.n >= 10 ? Math.round(y.n).toLocaleString('de-DE') : fmtCoin(y.n)} ${y.coin}</span> <span style="color:var(--dim)">(${fmtUSD(y.usd)})</span>`;
  }
  // Erste ASIC-Miner (nicht FPGA, nicht USB-Stick) im Handel? Sonst wartet das Ziel „Ersten ASIC-Miner kaufen“ (erst Februar 2013)
  asicDay() { const ds = PLACEABLES.filter((d) => d.kind === 'device' && d.look !== 'fpga' && d.look !== 'usb' && d.algo === 'sha256' && d.release); return ds.length ? ds.map((d) => d.release).sort()[0] : null; }
  asicOk() { const g = this.g; return PLACEABLES.some((d) => d.kind === 'device' && d.look !== 'fpga' && d.look !== 'usb' && g.available(d)); }
  // Warte-Zeile für ein Ziel, das noch nicht gehen kann (sonst '')
  goalWait(go) {
    if (go.id === 'wfpga' && this.g.goalWaitDay(go)) return `FPGAs gibt es ab ${this.monthYear(PLACEABLE.fpga1.release)}`;
    if (go.id === 'asic' && !this.g.s.flags.boughtAsic && !this.asicOk()) return 'Noch keine ASICs im Handel';
    return '';
  }
  // Ausgepacktes Gehäuse (kein Umzug), das an diesem Standort Platz hat – für „Gehäuse aufstellen“
  rigStock(site) { const g = this.g; return g.stockGroups().find((x) => { const d = PLACEABLE[x.e.type]; return d?.kind === 'rig' && !x.e.moved && g.placeableAllowed(d, site) && g.slotOk(site, d); }) || null; }
  // Taste G: Bezahl-Aktion des sichtbaren Ziels (z. B. die Strom-Nachzahlung) – ohne sichtbares Bezahl-Ziel tut G nichts
  goalActionKey() {
    if (this.evWaiting() && this.evKeyFree()) return this.evReopen(); // aufgeschobene Entscheidung: die Ziel-Taste holt sie zurück, wenn es am Ziel nichts zu tun gibt
    const s = this.g.s, ch = CHAPTERS[s.chapter]; if (!ch) return egoalKey(this);
    if (this.goalPlace && this.goalLine === 'Gehäuse aufstellen') { const k = this.goalPlace; this.placeFromStock(k); return true; } // ausgepacktes Gehäuse: G stellt es auf
    const go = this.shownGoal; if (!go?.action || s.goals[go.id] || !ch.goals.includes(go)) return false;
    const left = this.g.payLeft(go);
    if (!this.g.canPayGoal(go)) { this.toast(`Du brauchst ${fmtUSD(left)}.`, 'bad'); return false; }
    if (this.g.goalAction(go)) { this.toast(`✔ ${esc(this.g.payPaid(go) > left ? `${fmtUSD(left)} überwiesen` : go.action.label)} – erledigt!`, 'good'); this.audio?.cash(); this.goals(); this.top(); return true; }
    return false;
  }
  unlock(id) {
    const f = FACILITY[id];
    if (!this.g.unlockFacility(id)) { this.toast(`Du brauchst ${fmtUSD(f.cost)}.`, 'bad'); return; }
    if ((id === 'keller' || id === 'kinder') && this.w.hoff) { // im Haus: kein Teleport, die Kellertür ist jetzt offen (auch nicht aus der Karte)
      if (this.w.empire) { this.w.hideEmpire(); this.pause(false); this.w.setMode('play'); }
      if (this.w.facId === 'keller') this.w.reloadHere(); else this.w.prewarmHouse?.(); // verstaubten Keller gegen den freien tauschen (unter der Story-Karte)
      this.houseMove(this.w.facId); if (this.w.facId !== id) { this.walkGoal = { id, until: performance.now() + 90000 }; this.goals(); }
    } else this.switchSite(id);
    const ci = CHAPTERS.findIndex((c) => c.unlock === id);
    const next = CHAPTERS[ci + 1];
    const k0 = FACILITIES[0], cd = this.capDevices(f), rent = this.facRent(id), xf = (v) => `${(v < 10 ? Math.round(v * 10) / 10 : Math.round(v)).toLocaleString('de-DE')}×`; // Faktoren ehrlich: 4,5 kW statt 1,8 kW sind 2,5×, nicht 3×
    this.story(next?.title || f.name, `${(this.g.s.flags.shopLost && next?.introLost) || next?.intro || ''}<br/><br/><b>${esc(f.name)}</b> – ${esc(f.place)}<br/>${fmtNum(f.w, f.w % 1 ? 1 : 0)} × ${fmtNum(f.d, f.d % 1 ? 1 : 0)} m · ${this.kwText(f.power[0].kw)} Anschluss${rent ? ` · Miete ${this.money(rent)}/Monat ab dem ersten Gerät` : ''}<br/><i>${esc(f.desc)}</i><br/><br/>${cd ? `Platz für bis zu <b>${cd.n.toLocaleString('de-DE')}</b> Miner in ${cd.in}` : `<b>${f.slots}</b> Stellplätze`} · <b>${xf((f.w * f.d) / (k0.w * k0.d))}</b> so groß wie deine erste Bude · <b>${xf(f.power[0].kw / k0.power[0].kw)}</b> so viel Strom.`);
    this.onModalClose = () => setTimeout(() => this.offerMove(id), 300); // danach: Geräte mitnehmen? (V2)
  }
  toggleMap() {
    this.g.learned?.('map');
    if (this.w.empire) { this.w.hideEmpire(); this.pause(false); this.w.setMode('play'); }
    else { this.resume(); this.w.showEmpire(); }
  }

  // ---------- Modals ----------
  // Nie zwei Fenster übereinander: ein neues Fenster schließt Shop und Inspektor. child: Unterfenster des Inspektors (Teile-Auswahl, Umzug) –
  // der Inspektor wartet ausgeblendet und kommt beim Schließen zurück (Esc schließt genau das oberste Fenster).
  openModal(node, cls = '', kind = null, child = false) {
    const m = $('#modal'), card = m.querySelector('.modal-card');
    const opened = m.classList.contains('hidden'), current = document.activeElement;
    if (opened || (!card.contains(current) && current !== document.body)) this.modalOpener = focusTarget(current);
    let previous;
    if (!opened && this.modalKind === kind && card.contains(current)) previous = focusTarget(current);
    else if (!opened && this.modalParent?.kind === kind) {
      previous = this.modalParent.focus;
      this.modalParent = null;
    } else if (!opened && card.contains(current)) this.modalParent = { kind: this.modalKind, focus: focusTarget(current) };
    document.getElementById('lvup')?.remove();
    if (document.body.classList.contains('show-build')) document.body.classList.remove('show-build');
    const sub = child && !!this.inspUid; if (this.inspUid) { if (sub) $('#inspector').classList.add('hidden'); else this.closeInspector(); }
    this.modalBack = sub ? 'insp' : kind === 'phone' && this.modalKind === 'phone' && this.modalBack === 'company' ? 'company' : null; // Handy aus der Bude: Reiterwechsel im Handy bleibt dieselbe Ebene (Esc → Bude)
    this.openUI();
    m.classList.remove('hidden');
    card.className = 'modal-card ' + cls;
    const widths = { phone: 'w-s', event: 'w-s', config: 'w-l', ranking: 'w-l', skills: 'w-xl', breakerbox: 'w-m' };
    if (!card.matches('.w-s, .w-m, .w-l, .w-xl')) card.classList.add(widths[kind] || (card.classList.contains('narrow') ? 'w-m' : 'w-l'));
    card.classList.toggle('device-card', child);
    card.scrollTop = 0;
    card.querySelector('.modal-body').replaceChildren(node);
    const title = node.querySelector('h2, .ch, .tk-n b, .lt-h');
    card.setAttribute('aria-label', title?.textContent.trim() || document.title);
    this.modalKind = kind;
    document.body.dataset.modal = kind || '';
    this.auftragAktualisieren();
    this.dock();
    this.fitModal();
    previous?.();
    if (!previous || !card.contains(document.activeElement)) card.focus({ preventScroll: true });
  }
  // Großes Fenster und Kontostand oben links nie übereinander (1366×768: „Meine Bude“ unter der BTC-Zeile): das Fenster rutscht unter die Anzeige
  // und scrollt dann; reicht der Platz dafür nicht, tritt die Anzeige zurück. Gilt für jedes Fenster in #modal, nicht nur für eins.
  fitModal() {
    const m = $('#modal'), card = m?.querySelector('.modal-card'); if (!card) return;
    const st = card.scrollTop; m.style.paddingTop = ''; card.style.maxHeight = ''; document.body.classList.remove('modal-hud-off');
    if (m.classList.contains('hidden') || innerWidth < 721) { card.scrollTop = st; return; } // schmal: das Fenster liegt ohnehin über dem HUD
    const scale = uiSkala(), x0 = card.offsetLeft, x1 = x0 + card.offsetWidth, y0 = card.offsetTop, y1 = y0 + card.offsetHeight; let b = 0; // offset*: ohne die Einblend-Animation (transform)
    for (const e of document.querySelectorAll('#top .stat')) { const q = e.getBoundingClientRect(); if (q.width && q.height && getComputedStyle(e).visibility !== 'hidden' && q.right / scale > x0 && q.left / scale < x1 && q.bottom / scale > y0 && q.top / scale < y1) b = Math.max(b, q.bottom / scale); }
    if (b) {
      const edge = parseFloat(getComputedStyle(m).paddingBottom);
      const top = Math.ceil(b + edge), room = innerHeight / scale - top - edge;
      if (room >= Math.min(card.offsetHeight, 420)) { m.style.paddingTop = `${top}px`; if (room < card.offsetHeight) card.style.maxHeight = `${Math.floor(room)}px`; }
      else document.body.classList.add('modal-hud-off');
    }
    card.scrollTop = st; // kurzes Zurücksetzen beim Messen verschiebt die Scroll-Position nicht
  }
  closeModal() {
    const wasEvent = this.modalKind === 'event', back = this.modalBack;
    this.modalBack = null;
    if (back === 'insp' && this.inspUid) $('#inspector').classList.remove('hidden');
    $('#modal').classList.add('hidden');
    this.modalKind = null;
    document.body.dataset.modal = '';
    this.auftragAktualisieren();
    this.dock();
    const cb = this.onModalClose;
    this.onModalClose = null;
    cb?.();
    if (wasEvent && this.g.s.ev?.open) this.evSnooze = this.g.s.ev.open.key;
    else if (this.g.s.ev?.open) setTimeout(() => this.tryEvent(), 500);
    this.evPill();
    if (!this.inspUid && !document.body.classList.contains('show-build') && $('#modal').classList.contains('hidden') && this.w.mode === 'ui') this.w.setMode('play');
    this.restoreModalFocus();
  }
  restoreModalFocus() {
    if (!$('#modal').classList.contains('hidden')) return;
    this.modalOpener?.();
    this.modalOpener = null;
    this.modalParent = null;
  }
  story(title, html, btn = 'Los geht’s', kind = 'story') {
    const n = h(`<div class="story"><div class="ch">${esc(title)}</div><p>${html}</p><div class="row" style="justify-content:flex-end"><button class="btn primary">${btn}</button></div></div>`);
    n.querySelector('button').onclick = () => this.closeModal();
    this.openModal(n, 'narrow', kind);
    if (kind === 'intro') n.querySelector('button').focus();
  }
  talk(who0) {
    if (who0 === 'papa' && papaTalk(this)) return; // Papas Miner: Kurssturz (halten oder verkaufen), Abschluss
    const r = talkTo(this.g, who0, this.w.facId); if (!r) return;
    const heart = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg>';
    const pips = `<i class="tk-pips" title="Einmal pro Woche zählt ein Gespräch für eure Beziehung">${Array.from({ length: TALK_REL.quarters }, (_, i) => `<b class="${i < r.quarters ? 'on' : ''}"></b>`).join('')}</i>`;
    const joy = r.relUp ? `<span class="tk-joy up">${heart}${esc(r.person.as)} mag eure Gespräche · Beziehung +1</span>` : r.joy ? `<span class="tk-joy">${heart}${esc(r.name)} freut sich${r.capped ? '' : pips}</span>` : '<span></span>';
    const n = h(`<div class="story talk"><div class="tk-who"><span class="tk-av">${faceSvg(r.who)}</span><div class="tk-n"><b>${esc(r.name)}</b><small>${esc(r.role)}</small></div></div><p class="tk-line">„${r.line}“</p><div class="tk-foot">${joy}<button class="btn primary">Bis später</button></div></div>`);
    n.querySelector('button').onclick = () => this.closeModal();
    this.openModal(n, 'narrow', 'talk');
    if (r.relUp) this.audio?.cash?.();
    this.refresh?.();
  }
  pickKeep(id) {
    const k = KEEPSAKE[id]; if (!k || this.g.s.keep?.[id]) return;
    this.w.keepFx(id);
    if (!pickKeepsake(this.g, id)) return;
    this.audio?.install?.(); this.refresh?.();
    setTimeout(() => this.keepCard(k), 480);
  }
  keepCard(k) {
    const s = this.g.s, n0 = keepsakeCount(s), all = KEEPSAKES.length;
    let pic = ''; try { pic = this.w.keepThumb?.(k.id) || ''; } catch (e) { pic = ''; }
    const n = h(`<div class="story keep"><div class="kp-tag">Fundstück ${n0} von ${all}</div>${pic ? `<div class="kp-pic"><img src="${pic}" alt=""></div>` : ''}<div class="ch">${esc(k.name)}</div><p>${k.text}</p><div class="kp-gain"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>${esc(k.gain)}</div>${n0 >= all ? '<div class="kp-all">Alle Erinnerungsstücke gefunden. Schatzsucher!</div>' : ''}<div class="row" style="justify-content:flex-end"><button class="btn primary">Einstecken</button></div></div>`);
    n.querySelector('button').onclick = () => this.closeModal();
    this.openModal(n, 'narrow', 'keep');
  }
  face(k) { return faceSvg(k); } // gezeichnete Gesichter für die Chats (chat.js)
  // Start ohne Handy: Brief von Deniz bzw. Papas Umschlag lesen (E nimmt ihn, Esc oder E legt die Karte weg)
  letterCard(who) {
    const g = this.g, L = LETTERS[who]; if (!L || !g.s.letters || g.s.letters[who]) return;
    const lines = typeof L.lines === 'function' ? L.lines(this.money(g.s.envelope > 0 ? g.s.envelope : g.s.papaLoan?.total || g.s.cash)) : L.lines; // neues Spiel: das Startgeld liegt noch im Umschlag
    const n = h(`<div class="story letter lt-${who}"><div class="lt-paper"><div class="lt-h">${esc(L.title)}</div>${lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div><div class="row" style="justify-content:flex-end"><button class="btn primary">${who === 'papa' ? 'Einstecken' : 'Weglegen'} ${kbd('use')}</button></div></div>`);
    n.querySelector('button').onclick = () => this.closeModal();
    this.audio?.click?.(); this.letterAt = performance.now(); this.briefVon = who;
    this.openModal(n, 'narrow', 'letter');
    if (who === 'papa') this.onModalClose = () => g.readLetter('papa'); // Papas Geld erst beim Einstecken (Knopf, E, Esc, ✕) – dann blinkt die Kasse und es kommt „+1.000 $ von Papa“
    else g.readLetter(who); // gelesen: das Modell verschwindet vom Tisch, Deniz' Brief schaltet „Runter in den Keller“ frei
  }

  // Börse: eigene Seite (market.js) – als Fenster (M) oder am PC-Monitor (useProp → Market.atPc)
  market(update = false) { (this.mk ||= new Market(this)).show(update); }

  // Ereignis mit Entscheidung: erscheint, sobald kein anderes Fenster offen ist
  // Wartende Fenster (Ereignis, Jahresrückblick) nie über ein offenes Fenster legen und nicht vor eine Taste drängeln, die der Spieler gerade gedrückt hat
  popupBusy() { return !!(this.modalKind || this.inspUid || this.w.focus || this.w.empire || this.paused || this.sleeping || this.mg || this.mk?.where || this.morningOff || document.getElementById('lvup') || !document.getElementById('splash')?.classList.contains('hidden') || document.body.classList.contains('show-build') || performance.now() - (this.inputAt || 0) < 1200); }
  homeOutLabel(fac) { return fac === 'kinder' && this.g.homeOut?.() ? 'Wohnung · gekündigt' : ''; }
  homeOutTill(fac) { const H = this.g.s.home; return fac === 'kinder' && H?.out && H.rentEnd && !this.g.homeRentOff() ? ` bis ${fmtDate(H.rentEnd - 1)}` : ''; }

  offer(usd) {
    const g = this.g;
    const body = h(`<div class="story"><div class="ch">Ein Anruf aus Zug</div>
      <p><b>Viktor Kral, MONOLITH Hash AG:</b> „China hat die halbe Branche abgeschaltet. Ich kaufe jetzt. <b>${fmtUSD(usd)}</b> in bar für die Hashwerk GmbH – alle Standorte, alle Maschinen. Sie wären mit Anfang dreißig fertig mit Arbeiten.“</p>
      <p style="color:var(--dim)">Dein aktuelles Vermögen: ${fmtUSD(g.netWorth())}. Deniz schaut dich an und sagt nichts.</p>
      <div class="row" style="justify-content:flex-end"><button class="btn danger" data-a="yes">Verkaufen</button><button class="btn primary" data-a="no">Ablehnen – wir machen weiter</button></div></div>`);
    let answered = false;
    body.querySelector('[data-a=no]').onclick = () => { answered = true; g.declineOffer(usd); this.onModalClose = null; this.closeModal(); this.toast('<b>Deniz:</b> JA! Wir schaffen die Milliarde.', 'msg', 7000); };
    body.querySelector('[data-a=yes]').onclick = () => { answered = true; this.onModalClose = null; this.closeModal(); g.sellOut(usd); showFinale(this, 'sold', usd); }; // echtes Ende mit Abspann
    this.openModal(body, 'narrow', 'story');
    this.onModalClose = () => { if (!answered) g.declineOffer(usd); };
  }

  // Finale: mehrseitige Abschluss-Sequenz (src/ui/finale.js)
  ending() { showFinale(this, 'won'); }

  techs() { this.skills(); } // Technik ist in den Fähigkeiten aufgegangen (Taste T)

  // ---------- Jahresrückblick (am 1. Januar, abschaltbar im Pausenmenü) ----------
  initProgress() {
    const g = this.g;
    g.on('year', (y) => { if (this.pref?.year === false) return; (this.yearQ ||= []).push(y); this.tryYear(); });
    g.on('achievement', (id) => { if (ACH[id]) { this.achNew = (this.achNew || 0) + 1; this.dock(); } });
    setInterval(() => { jobRows(this); this.evPill(); if (this.yearQ?.length) this.tryYear(); else { const o = this.g.s.ev?.open; if (o && this.evSnooze !== o.key && !this.popupBusy()) this.tryEvent(); } }, 1000); // zurückgestellte Fenster kommen, sobald Ruhe ist
    const box = $('#pause .pause-set');
    if (box && !$('#ps-year')) {
      const b = h('<button id="ps-year" class="ps-t"></button>'); box.append(b);
      const apply = (open) => { const on = this.pref?.year !== false, show = !!this.g.s?.flags?.yrSeen || !on; if (show || open) b.style.display = show ? '' : 'none'; b.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>${on ? '<path d="M9 14.5l2 2 4-4"/>' : '<path d="M10 13l4 4M14 13l-4 4"/>'}</svg><span>Jahresrückblick ${on ? 'an' : 'aus'}</span>`; b.classList.toggle('off', !on); b.setAttribute('aria-pressed', on); b.title = on ? 'Am 1. Januar erscheint ein Rückblick aufs alte Jahr – klicken zum Ausschalten' : 'Kein Jahresrückblick – klicken zum Einschalten'; };
      b.onclick = () => { if (!this.pref) return; this.pref.year = this.pref.year === false; this.savePref?.(); apply(); };
      apply(true); (this.psApply ||= []).push(apply);
    }
    // Kurzschalter in der Pause erst, wenn man das Ding einmal gesehen hat (oder es ausgeschaltet ist, damit man es wieder anbekommt); in Einstellungen → Spiel immer
    if (box && !$('#ps-morning')) { // Tagesbilanz (Morgenkarte) nach dem Schlafen: Kurzschalter wie der Jahresrückblick, dieselben Schalter stehen in Einstellungen → Spiel
      const b = h('<button id="ps-morning" class="ps-t"></button>'); box.append(b);
      const apply = (open) => { const on = this.morningOn(), show = !!this.g.s?.flags?.mornSeen || !on; if (show || open) b.style.display = show ? '' : 'none'; b.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18h16M7 18a5 5 0 0 1 10 0"/><path d="M12 6v3M5.6 9.6l1.8 1.8M18.4 9.6l-1.8 1.8"/>${on ? '' : '<path d="M4 4l16 16"/>'}</svg><span>Tagesbilanz ${on ? 'an' : 'aus'}</span>`; b.classList.toggle('off', !on); b.setAttribute('aria-pressed', on); b.title = on ? 'Nach dem Schlafen eine kleine Karte: was nachts passiert ist – klicken zum Ausschalten' : 'Nach dem Schlafen nur eine kurze Zeile – klicken für die Tagesbilanz'; };
      b.onclick = () => { this.setMorning(!this.morningOn()); apply(); };
      apply(true); (this.psApply ||= []).push(apply);
    }
  }
  // wie tryEvent: nie über ein anderes Fenster legen, sondern warten
  tryYear() {
    if (!this.yearQ?.length) return;
    if (this.popupBusy()) return;
    const y = this.yearQ.shift();
    if (!this.yearReview(y) && this.yearQ.length) this.tryYear();
  }
  yearReview(y) {
    const g = this.g, s = g.s, Y = s.stats?.y?.[y]; if (!Y || Y.nw1 == null) return false;
    const log = (s.ev?.log || []).filter((e) => g.yearOf(e.d) === y);
    if (!(Y.rev > 0) && !log.length) return false; // z. B. allererstes Jahr ohne Mining: nichts zu erzählen
    const gain = Y.rev - Y.elec - Y.fix, nw = Y.nw0 > 0 && Y.nw1 > 0 ? Y.nw1 / Y.nw0 : 0; // Prozent nur, wenn Anfang und Ende über 0 liegen (sonst „98 $ → −644 $ −757 %“)
    const nwTxt = !nw || Math.round(Math.abs(nw - 1) * 100) === 0 ? '' : nw >= 2 ? `×${fmtNum(nw, nw >= 10 ? 0 : 1)}` : `${nw >= 1 ? '+' : '−'}${Math.round(Math.abs(nw - 1) * 100)} %`;
    const hs = (v, a) => (v > 0 ? `${fmtHash(v, a)}${a !== 'sha256' ? ` <small>${esc(ALGO_LABEL[a] || a)}</small>` : ''}` : '0');
    const cell = (l, v, cls = '') => `<div class="yr-c"><span>${l}</span><b class="${cls}">${v}</b></div>`;
    const rows = [['Hashrate', `${hs(Y.h0, Y.a0)} → <b>${hs(Y.h1, Y.a1)}</b>`], ['Vermögen', `<span class="${Y.nw0 < 0 ? 'neg' : ''}">${fmtUSD(Y.nw0)}</span> → <b class="${Y.nw1 < 0 ? 'neg' : ''}">${fmtUSD(Y.nw1)}</b>${nwTxt ? ` <small class="${nw >= 1 ? 'pos' : 'neg'}">${nwTxt}</small>` : ''}`]];
    if (Y.p0 && Y.p1) rows.push(['Bitcoin-Kurs', `${fmtUSD(Y.p0)} → <b>${fmtUSD(Y.p1)}</b>`]);
    if (Y.trips) rows.push(['Sicherung', `${Y.trips}× rausgeflogen`]);
    const dec = this.keyDecision(log), fam = this.familyLine();
    const w0 = s.stats.btc2010 || 0, wi = w0 > 0 && y >= 2011 ? `Die <b>${fmtCoin(w0)} BTC</b> aus deinem ersten Winter wären heute <b>${fmtUSD(w0 * g.price('BTC'))}</b> wert.` : '';
    const partial = Y.d0 > toDay(`${y}-01-01`) + 1;
    const body = h(`<div class="story yr"><div class="ch">Jahresrückblick${partial ? ` · ab ${fmtDate(Y.d0)}` : ''}</div>
      <div class="yr-t"><b>${y}</b><span>${esc(yearTitle(y))}</span></div>
      <div class="yr-grid">${cell('Ertrag', fmtUSD(Y.rev), 'pos')}${cell('Strom', Y.elec > 0 ? '−' + fmtUSD(Y.elec) : 'Pauschale')}${cell(Y.fix < 0 ? 'Feste Einnahmen' : 'Fixkosten', Y.fix > 0 ? '−' + fmtUSD(Y.fix) : Y.fix < 0 ? '+' + fmtUSD(-Y.fix) : '–', Y.fix < 0 ? 'pos' : '')}${cell('Gewinn', `${gain >= 0 ? '+' : ''}${fmtUSD(gain)}`, gain >= 0 ? 'pos' : 'neg')}</div>
      <div class="yr-rows">${rows.map(([l, v]) => `<div class="yr-r"><span>${l}</span><span>${v}</span></div>`).join('')}</div>
      ${dec ? `<div class="yr-p"><span class="yr-k">Wichtigste Entscheidung</span>${esc(dec)}</div>` : ''}
      <div class="yr-p"><span class="yr-k">Familie</span>${esc(fam)}</div>
      ${wi ? `<div class="yr-p"><span class="yr-k">Was wäre wenn</span>${wi}</div>` : ''}
      <div class="row yr-act"><span class="yr-off">Abschalten: Pause · Jahresrückblick</span><button class="btn primary">Auf ins Jahr ${y + 1}</button></div></div>`);
    body.querySelector('button').onclick = () => this.closeModal();
    this.audio?.message?.(); s.flags.yrSeen ||= s.day || 1;
    this.openModal(body, 'narrow yr-card', 'year');
    return true;
  }
  // „Wichtigste Entscheidung“: echte Wahl mit mehreren Antworten vor Zufalls-/Jahresereignissen, bei Gleichstand die spätere
  keyDecision(log) {
    let best = null, bw = -99;
    for (const e of log) {
      if (String(e.id).startsWith('bonus:')) continue;
      const ev = EVENT[e.id], ch = ev?.choices?.[e.i];
      const w = !ev ? -1 : ((ev.choices || []).length > 1 ? 2 : 0) + (ch?.cost ? 1 : 0) - (ev.when?.chance != null || ev.when?.yearly ? 2 : 0);
      if (w >= bw) { bw = w; best = e; }
    }
    return best ? String(best.t || '').replace(MONTH_RE, '') : '';
  }
  familyLine() {
    const s = this.g.s, r = s.rel || {}, away = s.flags.denizLeft && !s.flags.denizReturned;
    const vals = ['papa', 'mama', 'opa', 'deniz'].filter((k) => !(k === 'deniz' && away)).map((k) => [k, r[k] || 0]);
    const tail = away ? ' Deniz arbeitet jetzt bei MONOLITH.' : '';
    if (!vals.some(([, v]) => v)) return `Bei Brandts ist alles beim Alten: Papa ${this.g.s.flags.shopLost && !this.g.s.flags.shopBack ? 'an der Werkbank' : 'im Laden'}, Mama im Garten, Opa am Radio.` + tail;
    const hi = vals.reduce((a, b) => (b[1] > a[1] ? b : a)), lo = vals.reduce((a, b) => (b[1] < a[1] ? b : a));
    let t = hi[1] > 0 ? FAMILY_MOOD[hi[0]][moodTier(hi[1])] : '';
    if (lo[1] < 0 && lo[0] !== hi[0]) t += (t ? ' ' : '') + FAMILY_MOOD[lo[0]][moodTier(lo[1])];
    return (t || FAMILY_MOOD[hi[0]][moodTier(hi[1])]) + tail;
  }

  // „Menü“ (Dock, Esc): die Pause mit Ton, Grafik und Maus – das frühere Extra-Fenster ist darin aufgegangen
  menu() { this.resume(); this.pause(true); }
  skills(sel) { if (!this.g.has('skills') && this.g.s.flags?.tutor) return; skillsMenu(this, sel); } // noch kein Baum: T tut nichts
  // Esc zuerst für das, was gerade offen ist: Mini-Spiel, Installer, Details im Baum (main.js) – true = erledigt
  // Karten ohne Fenster-Modus (Maus bleibt gefangen) haben eigene Esc-Tasten – die erreicht Esc im echten Browser nicht, nur das Freigeben der Maus. Dann schließt es hier.
  escSoft() { if (this.mk?.dropLater?.()) return true; if (this.morningOff) { this.morningOff(); return true; } if (this.tipps?.escSoft()) return true; return false; } // gemerktes B/M (Rückfahrt vom Monitor), Morgenkarte, dann Tipp-Karte
  escLocal() {
    if (this.mg) { this.mg.cancel(); return true; } if (this.osWiz) return osAbort(this); if (skCloseDetail(this)) return true;
    if (this.modalKind === 'phone' && this.phoneTab === 'msgs' && this.phoneChat?.back()) return true; // Handy-Chat: erst zurück zur Liste
    const b = this.modalBack; if (b && !$('#modal').classList.contains('hidden') && !this.stickyModal()) { if (b === 'company') { this.modalBack = null; this.company(); return true; } this.closeModal(); if (b === 'shop' && !this.mk?.where) this.toggleBuild(); return true; } // im Browser „Shop | Börse“ springt der Shop-Reiter von selbst zurück // Unterfenster: zurück zu Inspektor, Shop bzw. Meine Bude (Handy aus der Bude: gleich das Bude-Fenster statt zu und wieder auf)
    if (this.modalKind === 'breakerbox') { this.closeModal(); return true; }
    return false;
  }

  // ---------- Kern-Kreislauf: Belegung, Fertig-PCs, Bausätze, Teile-Lager, Einbau ----------
  // Windows-Lizenz, die ein Bausatz hier noch kostet (ohne Linux und ohne Automatik) – gehört in die Amortisation
  kitLic(fac) { const g = this.g; return g.skOn?.() && !g.osAutoOk?.(fac) && !g.knows?.('linux') ? g.osPrice('win') : 0; }
  // Miet-Standort ohne Gerät: der Vertrag startet mit dem ersten Gerät (Game.rentStart ist pro Tag)
  rentNote(fac) { const r = this.g.rentStart?.(fac) || 0; return r > 0 ? `Ab dem ersten Gerät: ${RENT_NAME[fac] || 'Miete'} ${this.money(r * 30.4)}/Monat` : ''; }
  // Ziel-Zeile „… frei“: welche Tür? Im Haus Kellertür bzw. Haustür, sonst das Rolltor oder der Ausgang
  unlockDoorText(id) {
    const w = this.w; if (w.hoff) return id === 'keller' ? (w.facId === 'keller' ? 'zur Kellertür' : 'runter zur Kellertür') : 'raus zur Haustür';
    const d = this.exitDoor(); return !d ? 'durch die Tür' : d.label === 'Rolltor' || d.label === 'Ausgang' ? `zum ${d.label}` : `zur ${d.label}`;
  }
  exitDoor() { const ds = (this.w.room?.doors || []).filter((d) => !d.auto); return ds.find((d) => d.label === 'Rolltor' || d.label === 'Ausgang') || ds[0] || null; } // Werkstatt: Rolltor statt „Tür zum Laden“
  // Standort-Kärtchen: Anschluss ab 1.000 kW in MW, Kapazität in Geräten statt Stellplätzen (Regal/Rack/Container zählen sonst als einer), Miete mit Zuschlägen
  kwText(kw) { return kw >= 1000 ? `${fmtNum(kw / 1000, kw % 1000 ? 1 : 0)} MW` : `${fmtNum(kw, kw % 1 ? 1 : 0)} kW`; }
  capDevices(f) { if (!f || f.tier < 2) return null; const best = PLACEABLES.filter((d) => d.kind === 'holder' && (d.minTier || 0) <= f.tier && d.slots > 1).sort((a, b) => b.slots - a.slots)[0]; return best ? { n: best.slots * f.slots, in: { shelf: 'Regalen', rack: 'Racks', container: 'Containern' }[best.id] || 'Halterungen' } : null; }
  facRent(id) { const f = FACILITY[id], g = this.g; if (!f?.rent) return 0; if (g.rentStart) { const r = g.rentStart(id); if (r > 0) return r * 30.4; } return f.rent * (g.relFx?.('rent', id) ?? 1); } // Game.fx('rent') ist 0, solange der Standort ruht – hier zählt der Vertrag
  // Sicherung raus (facSummary.tripped): Last gegen Anschluss und der kürzeste Ausweg
  tripText(fac) { const sm = this.g.summary[fac]; return sm ? `Kein Strom – Last ${fmtNum(sm.watt / 1000, 1)} von ${fmtNum(sm.capKw, 1)} kW` : 'Kein Strom'; }
  tripNext(fac) { const g = this.g, nx = FACILITY[fac]?.power?.[(g.s.fac[fac]?.power || 0) + 1]; return `Ein Gerät ausschalten${nx && g.has('company') ? ` oder ${nx.label} (${this.budeName()})` : ''}.`; }
  roiText(roi) { return Number.isFinite(roi) ? `amortisiert in ${Math.max(1, Math.round(roi)).toLocaleString('de-DE')} Tagen` : 'lohnt sich hier nicht'; }
  monthYear(d) { const [y, m] = d.split('-'); return `${['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][+m - 1]} ${y}`; }
  capInfo(fac) {
    const c = this.g.facCap(fac), mw = c.capW >= 1e6, f = (w) => (mw ? fmtNum(w / 1e6, 1) : fmtNum(w / 1000, c.capW < 1e4 ? 1 : 0));
    return { c, plc: `${c.used}/${c.max}`, pw: `${f(c.watt)}/${f(c.capW)} ${mw ? 'MW' : 'kW'}`, sp: Math.min(100, (c.used / c.max) * 100), pp: Math.min(100, (c.watt / c.capW) * 100) };
  }
  livePlc(ci) { const c = ci.c; return c.live < c.used ? `In Betrieb ${c.live}/${c.max}` : `Platz ${ci.plc}`; } // leere Gehäuse zählen fürs Volle nicht
  // Gesperrt: wer liefert fertig montiert, und wie lernt man ihn kennen? (abgelehnt: gleich anrufen)
  lockText(cid) {
    const g = this.g, c = CONTACT[cid], st = g.contactState(cid);
    if (st?.met) return { short: `Fertig bestückt liefert dir ${esc(c.name)}, sobald du ihn anrufst.`, long: `${c.name} (${c.biz}): ${c.offer}.${g.has('phone') ? ` Auch im Handy (${K('phone')}) unter Kontakte.` : ''}`, call: true };
    return { short: esc(c.soon), long: c.meet(g.s, g, fmtDate), call: false };
  }
  lockLine(cid) {
    if (!this.g.contactMet(cid)) return ''; // Sperrkasten erst, wenn man den Kontakt kennt (vorher nichts ankündigen)
    const t = this.lockText(cid);
    return `<div class="rc-lock" title="${esc(t.long)}">${LOCK_SVG}<span>${t.short}</span>${t.call ? `<button class="btn small rc-call" data-c="${cid}">${esc(CONTACT[cid].name)} anrufen</button>` : ''}</div>`;
  }
  lockWire(el) { el.querySelectorAll('.rc-call').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); this.callContact(b.dataset.c); }; }); }
  // Alle offenen Bausätze am Standort einbauen (Inspektor, Katalog)
  assembleAllUI(fac = this.g.s.current, uid = null) {
    const r = this.g.assembleAll(fac); if (!r.parts) { this.toast('Keine passenden Teile im Lager.', 'info', 3000); return; }
    this.audio?.install?.(); this.toast(`${r.kits} ${r.kits === 1 ? 'Bausatz' : 'Bausätze'} fertig geschraubt · ${r.parts} Teile eingebaut`, 'good', 4000);
    if (uid && this.inspUid === uid) this.inspect(uid); this.build(true); this.pauseHint(fac);
  }
  callContact(id) { if (!this.g.callContact(id)) return; this.audio?.message?.(); this.toast(`<b>${esc(CONTACT[id].name)}:</b> ${esc(CONTACT[id].lines.call)}`, 'msg', 6000); this.refresh(); }
  // Nach dem Setzen: pausieren Geräte, weil es zu heiß ist oder der Anschluss voll? Dann sagen, was hilft.
  pauseHint(fac) {
    const g = this.g, sm = g.summary?.[fac]; if (!sm || sm.tripped || !g.s.flags?.miningStarted) return;
    // Kühlung nur bei echter Hitze vorschlagen (limit 'heat'); Ereignis-Drosselung und kaum rentable Geräte sind kein Kühlproblem
    let heat = 0, full = 0, loss = 0; for (const a of sm.per.values()) { if (a.status === 'idle' && a.limit === 'heat') heat++; else if (a.status === 'full') full++; else if (a.status === 'idle' && a.limit === 'loss') loss++; }
    if (!heat && !full && !loss) { this.pauseKey = null; return; }
    const key = `${fac}:${heat}:${full}:${loss}`; if (this.pauseKey === key) return; this.pauseKey = key;
    const n = (k) => `${k} ${k === 1 ? 'Gerät pausiert' : 'Geräte pausieren'}`;
    this.pauseToast?.remove();
    if (full) this.pauseToast = this.toast(`Anschluss voll: ${n(full)} – Strom ausbauen`, 'info', 6000);
    else if (!heat) this.pauseToast = this.toast(`Kaum rentabel: ${n(loss)}`, 'info', 5000);
    else this.pauseToast = this.toast(`Zu heiß: ${n(heat)} – Kühlung aufstellen`, 'info', 6000);
  }
  // Nach dem Setzen: gleich noch einen? (Rigs, Miner, Regale – solange Geld, Platz und Kontingent reichen)
  placedAgain(o, p) {
    const g = this.g, d = PLACEABLE[o.type], fac = g.facOf(o.uid) || g.s.current, t = p?.template, n = (this.placedRun = (this.placedRun || 0) + 1);
    const empty = (d.kind === 'rig' && !g.pcReady(o)) || (d.kind === 'holder' && !o.items?.length), src = t?.kit ? t.src : t;
    if (t?.stock) { // aus dem Bestand „Ausgepackt“: gleich das nächste gleiche Stück, solange eins da ist und Platz bleibt
      const left = g.stockGroups().find((x) => x.key === t.stock)?.n || 0;
      if (left && g.slotOk(fac, d)) {
        this.placeAgainTxt = T`Noch eins (${left} übrig)`;
        this.drawHint();
        return true;
      }
      let moved = false; try { moved = JSON.parse(t.stock)[6] === 1; } catch (e) { moved = false; } // Umzugskiste (Game.stockKey): das Gerät stand schon so in der Wohnung
      if (moved) this.toast(o.parts && !(o.parts.mobo && o.parts.cpu && o.parts.psu) ? 'Wieder aufgestellt – Teile fehlen noch' : 'Wieder aufgestellt', 'good', 3000);
      else if (empty) this.toast(o.kit ? 'Bausatz steht – Teile einbauen' : 'Steht – jetzt bestücken', 'good', 3500);
      if (left) this.toast('Hier ist kein Platz mehr.', 'info', 3500);
      return false;
    }
    const tipE = () => { if (empty) this.toast((t?.build && !t.ready) || t?.kit ? 'Bausatz steht – Teile einbauen' : 'Steht – jetzt bestücken', 'good', 3500); };
    if (!g.slotKind(d)) { tipE(); return false; }
    const cost = t?.build ? g.buildStats(t.build, fac, t.ready).price : src ? g.cloneCost(src, !!t.kit) : g.itemPrice(d);
    const why = !g.slotOk(fac, d) ? 'full' : !g.canAfford(cost) ? 'money' : (t?.build ? g.buildBlocked(t.build) : src ? g.cloneBlocked(src) || !g.cloneStockOk(src) : g.stockLeft(d) < 1) ? 'stock' : '';
    if (!why) {
      this.placeAgainTxt = T`Klick setzen (${this.money(cost)})`;
      this.drawHint();
      return true;
    }
    tipE();
    if (why === 'full') this.toast(`${n > 1 ? `${n} Stück gesetzt. ` : ''}Kein Platz mehr – Zeit für einen größeren Standort.`, 'info', 5000);
    else if (why === 'money' && n > 1) this.toast(`${n} Stück gesetzt – für den nächsten fehlen ${this.money(cost - g.s.cash)}.`, 'info', 4000);
    return false;
  }
  // Wertvollste Grafikkarte, die man direkt aus einem PC verkaufen kann (Mahnung ohne Papa) – nur, wenn der Verkauf mit Konto und Coins die Rechnung deckt
  gpuSale() {
    const g = this.g; let best = null; if (!g.canSellPart) return null;
    for (const fid of g.s.unlocked || []) for (const o of g.s.fac[fid]?.objects || []) for (let i = 0; i < (o.parts?.gpus?.length || 0); i++) if (g.canSellPart(o, 'gpu', i)) { const v = g.partResale(o.parts.gpus[i]); if (!best || v > best.v) best = { o, i, v }; }
    return best && this.saleCovers(best.v) ? best : null;
  }
  saleCovers(v) { const g = this.g; return Math.max(0, g.s.cash) + g.coinFunds() + v >= g.owed() - 1e-6; }
  // Standort erstmals voll: kleiner Story-Moment und der Weg zum nächsten Standort
  facFull(id, c) {
    const g = this.g, f = FACILITY[id], t = FULL_TALK[id];
    this.milestone(`${f.short} ist voll`, c.live >= c.max ? `Alle ${c.max} Plätze belegt` : `Strom am Limit: ${fmtWatt(c.watt)}`, 'Standort voll');
    this.audio?.message?.();
    setTimeout(() => {
      if (t) this.toast(`<b>${esc(t.from)}:</b> ${esc(t.text)}`, 'msg', 9000);
      const step = this.nextSiteStep(id); if (step) setTimeout(() => this.toast(step, 'good', 10000), 1200);
      this.goals(); this.dock(); this.sites();
    }, 1800);
  }
  nextSiteStep(id) {
    const g = this.g, s = g.s, f = FACILITY[id], nx = FACILITIES.find((x) => x.tier === f.tier + 1); if (!nx) return '';
    if (s.unlocked.includes(nx.id)) return `Platz gibt es <b>${esc(FAC_IN[nx.id] || 'im ' + nx.short)}</b> – Karte ${kbd('map')} oder durch die Tür.`; // „in der Werkstatt“ statt „im Werkstatt“
    if (g.canUnlock(nx.id)) return `<b>${esc(nx.short)} freischalten:</b> geh durch die Tür${nx.cost ? ` (${fmtUSD(nx.cost)})` : ''}.`;
    const ci = CHAPTERS.findIndex((x) => x.unlock === nx.id), ch = CHAPTERS[ci]; if (!ch || s.chapter > ci) return '';
    const open = ch.goals.filter((x) => !s.goals[x.id] && !x.orDate);
    if (open.length) { const ww = this.goalWait(open[0]); return `Für ${esc(FAC_ACC[nx.id] || nx.short)} fehlt noch: <b>${esc(open[0].text)}</b>${ww ? ` · ${esc(ww)}` : ''}`; } // z. B. „Noch keine ASICs im Handel“
    const rd = g.chReadyDay ? g.chReadyDay(ch) : (g.chSkip(ch) ? s.day : toDay(g.chMinDate?.(ch) || ch.minDate)); if (rd > s.day) return `${esc(nx.short)}: ab ${this.monthYear(new Date(rd * 864e5).toISOString().slice(0, 10))}.${toDay(g.chMinDate?.(ch) || ch.minDate) > s.day && ch.waitText ? ' ' + esc(ch.waitText) : ''}`; // Schwer: Umzug 30 Tage später, dazu höchstens ein Kapitelwechsel pro 30 Tage
    return '';
  }
}

Object.assign(UI.prototype, HUD_METHODS);
Object.assign(UI.prototype, SHOP_METHODS);
Object.assign(UI.prototype, NACHRICHTEN_METHODS);
Object.assign(UI.prototype, INSPEKTOR_METHODS);
Object.assign(UI.prototype, BUDE_METHODS);
// Klassenmethoden sind bei for…in unsichtbar, auch nach dem Anhängen der Mixins.
for (const name of Object.keys(UI.prototype)) Object.defineProperty(UI.prototype, name, { enumerable: false });
