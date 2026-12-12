// Erklären, ohne aufzuhalten (Texte: src/data/tipps.js)
//  1. Tipp-Karte unten links: jeder Tipp einmal, genau wenn er passt; blockiert nichts, Maus bleibt gefangen.
//     Weg mit Enter (Aktion 'tip'), Esc, Schließen-Knopf oder von selbst. Esc schließt zuerst die Karte, erst das nächste pausiert –
//     auch bei gefangener Maus (Chrome schluckt das Esc, dann kommt es über world.onPause → UI.escSoft hier an).
//  2. Hilfe in der Pause: aktuelle Tasten und schon gesehene Tipps in zwei Reitern.
//  3. Erklärungen an den Zahlen oben (Maus drüber): Kontostand, Gewinn/Tag, Bitcoin-Bestand, Kurs, Vermögen, Hashrate, Datum/Tempo.
// Gesehen-Stand im Spielstand (s.tipps, alte Stände werden beim ersten Blick übernommen), „Tipps aus“ fürs ganze Gerät (Datei 'tipps').
import { TIPPS, TIPP, TIPP_PRIO, TIPP_THEMEN } from '../data/tipps.js';
import { kbd, is as keyIs, keyLabel, ACTION } from '../keys.js';
import { fmtUSD, fmtNum, fmtCoin, fmtHash, fmtDate } from '../sim/game.js';
import { uiSkala } from './skala.js';
import { FACILITY, START_DAY } from '../data/world.js';
import { PLACEABLE } from '../data/hardware.js';
import { carryKg } from '../world/betrieb3d.js';
import { ALGO_LABEL } from '../data/coins.js';
import { siteIn } from '../data/bills.js';
import { inHeatwave } from '../data/history.js';
import { platform } from '../platform.js';
import { jobList } from './jobs.js';
import { T } from '../i18n/index.js';
import { icon } from './icons.js';
import { menueFokus, menueTasten } from './settings.js';
import './tipps.css';

const $ = (s) => document.querySelector(s);
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const safe = (f, d = false) => { try { return f(); } catch (e) { return d; } };
const keepKeyTogether = (text) => text.replace(/\(<kbd>[^<]*<\/kbd>\)[.!?,;:]?/g, '<span class="tip-key">$&</span>');
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const FILE = 'tipps';
const URGENT = new Set(['schalter', 'abschaltung', 'instabil', 'kaputt', 'kreisvoll', 'bremse', 'hitze']); // dürfen kurz nach einem anderen Tipp kommen
const GAP = 60, GAP_URGENT = 8, START = 8; // Sekunden: Abstand zwischen zwei Tipps, Ruhe nach dem Laden

export class Tipps {
  // speeds: Tempo-Stufen wie in ui.js (SPEEDS), damit die Beschriftung überall gleich ist
  constructor(ui, speeds = []) {
    this.ui = ui; this.speeds = speeds;
    this.held = {}; this.lastS = null; this.card = null; this.cardId = null; this.vis = 0; this.dur = 0; this.lastEnd = -1e9; this.startAt = performance.now();
    this.win = { since: 0, closedAt: -1e9 }; this.wasSleeping = false; this.help = null;
    this.off = !!safe(() => JSON.parse(platform.read(FILE) || '{}').off);
    const g = ui.g;
    g.on('incident', (e) => {
      const s = g.s;
      if (s.speed <= 3 || s.flags?.noBrake || e.fac !== s.current || !g.incidentNeedsHand(e)) return;
      // main.js bremst im nächsten Listener desselben Ereignisses.
      queueMicrotask(() => { if (g.s === s && s.speed === 3) this.st().did.braked = 1; });
    });
    g.on('incidentDone', (e) => {
      const s = g.s, f = s.fac[e.fac], b = f?.breakers?.[e.ck];
      // Im Kasten-Fenster steht die Simulation. Außerhalb davon wird nur vor Ort von Hand zurückgelegt.
      const vonHand = ui.modalKind === 'breakerbox' || (e.fac === s.current && !f?.lastw);
      if (e.kind === 'breaker' && vonHand && b?.h === 0.6 && !b.tripped) this.st().did.resetBreaker = 1;
    });
    window.addEventListener('keydown', (e) => this.onKey(e), true); // vor main.js: Esc/Enter gehören zuerst der Karte
    setInterval(() => { try { this.tick(); } catch (e) { console.warn('Tipps:', e); } }, 1000);
    this.pauseButton();
    hudTips(ui);
  }

  // ---------- Schalter fürs ganze Gerät ----------
  on() { return !this.off; }
  setOn(on) { this.off = !on; platform.write(FILE, JSON.stringify({ off: this.off })); if (this.off) this.closeCard(); this.renderHelp(); }

  // ---------- Stand im Spielstand ----------
  st() { const s = this.ui.g?.s; if (!s) return null; if (s !== this.lastS) this.attach(s); return s.tipps; }
  attach(s) {
    this.lastS = s; this.held = {}; this.overload = null; this.closeCard(true); this.startAt = performance.now(); this.wasSleeping = false;
    const fresh = !s.tipps || typeof s.tipps !== 'object';
    const t = (s.tipps = fresh ? { v: 1, seen: {}, did: {} } : s.tipps);
    t.v = 1; t.seen = obj(t.seen); t.did = obj(t.did);
    if (Number.isFinite(t.seen.sicherung)) t.seen.anschluss ??= t.seen.sicherung;
    for (const k of Object.keys(t.seen)) if (!TIPP[k] || !Number.isFinite(t.seen[k])) delete t.seen[k];
    if (fresh && (s.day || 0) - START_DAY > 30 && (s.flags?.miningStarted || !s.feat)) { t.did.fast = 1; t.did.sleeps = 2; } // alter Stand: wer so weit ist, kennt Vorspulen und Schlafen
    if (fresh) { const c = this.ctx(); for (const T of TIPPS) if (safe(() => T.kennt?.(c))) t.seen[T.id] = -(s.day || 1); } // Bekanntes still übernehmen (negativ = ohne Karte, steht trotzdem in der Hilfe)
  }

  // ---------- Lage ----------
  ctx(help = false) {
    const ui = this.ui, g = ui.g, s = g.s, w = ui.w, t = obj(s.tipps), did = obj(t.did);
    const sum = g.summary || {}; let load = null, broken = false, robi = false, umgesteckt = false, gewartet = false;
    for (const id of s.unlocked || []) {
      const sm = sum[id], f = s.fac?.[id]; if (!sm || !f || f.mothball) continue;
      const kw = (sm.watt || 0) / 1000, cap = sm.capKw || 0; if (cap > 0) { const share = kw / cap; if (!load || share > load.share) load = { id, kw, cap, share }; }
      for (const o of f.objects || []) {
        if (o.broken || (Array.isArray(o.items) && o.items.some((i) => i?.b))) broken = true;
        if (o.type === 'robi') robi = true;
        if (Number.isInteger(o.ck)) umgesteckt = true;
        if (o.serv) gewartet = true;
      }
    }
    const id = s.current, sm = sum[id], per = sm?.per, kreise = sm?.circuits || [];
    const ueberlast = (k) => !k.tripped && k.r > 1;
    const letzterKreis = this.overload?.fac === id && kreise[this.overload.ck];
    const kreisvoll = sm?.tripped ? null : (letzterKreis && ueberlast(letzterKreis) ? letzterKreis : kreise.find(ueberlast))?.i ?? null;
    const stufenZustand = new Set(), taste = (a) => !!ACTION[a] && keyLabel(a) !== '–';
    let geraete = 0, einlassMax = 0, gedrosselt = false, staubMax = 0, unten = false, tragbar = false;
    const aim = w.aim;
    for (const o of s.fac?.[id]?.objects || []) {
      const kind = PLACEABLE[o.type]?.kind;
      if (o.uid === aim?.uid && aim.dist < 2.2) {
        unten = (o.type === 'shelf' || o.type === 'rack') && !!o.items?.length;
        tragbar = taste('carry') && carryKg(o) > 0;
      }
      if (kind !== 'rig' && kind !== 'device' && kind !== 'holder') continue;
      geraete++;
      const a = per?.get(o.uid);
      if (!a) continue;
      if (!sm.tripped && a.watt > 0 && a.units?.length) {
        einlassMax = Math.max(einlassMax, a.tIn ?? 0);
        if (a.thr < 1) gedrosselt = true;
      }
      staubMax = Math.max(staubMax, a.dust ?? 0);
      if (a.st && a.st !== 'ok') stufenZustand.add(a.st);
    }
    const mx = ui.speedMax?.() || 1, lab = (v) => this.speeds.find((x) => x.v === v)?.l || `${v}`;
    const p1 = safe(() => g.price('BTC'), 0) || 0, p0 = safe(() => g.price('BTC', s.day - 7), 0) || p1;
    const dl = safe(() => g.nextBillDay() - s.day, 99), owed = safe(() => g.owed(), 0) || 0;
    const shown = (sel) => { const e = $(sel); return !!e && e.style.display !== 'none' && !!e.offsetParent; };
    const bed = (w.room?.props || []).find((p) => p.action === 'sleep');
    const has = (f) => !!safe(() => g.has(f));
    return {
      g, s, has, hilfe: help, esc,
      mining: !!s.flags?.miningStarted || !s.feat, lesson: safe(() => g.lesson(), null),
      speed: s.speed || 0, speedMax: mx, stufen: Array.from({ length: mx }, (_, i) => lab(i + 1)).join(' → '),
      k: (a) => kbd(a),
      waitParcel: !!s.orders?.length && !s.parcels?.length, waitDate: !!$('#goals .goal.wait'),
      night: !(ui.tooEarly?.() ?? true), bedHere: !!bed, bett: bed?.label || 'Bett',
      did, load, broken, robi, jobs: jobList(g),
      kreise, kreisvoll, geraete, heatPauseSoon: sm?.heatPauseSoon, offen: (kind) => !!s.inc?.some((e) => e.open && e.fac === id && e.kind === kind),
      einlassMax, gedrosselt, staubMax, stufenZustand, umgesteckt, gewartet, unten, tragbar, taste, datum: fmtDate,
      fee: safe(() => g.tradeFee(), 0) || 0,
      drop: p0 > 0 ? Math.max(0, 1 - p1 / p0) : 0, held: (safe(() => g.coinsHeld('BTC'), 0) || 0) * p1,
      billSoon: owed <= 0 && dl <= 4 && (safe(() => g.billEstimate(), 0) || 0) >= 1,
      lossShown: shown('#st-profit') && !!$('#st-profit .v.neg'), walletShown: shown('#st-wallet'),
      closedLong: performance.now() - this.win.closedAt < 5000,
      pointsFree: has('skills') ? safe(() => g.fpFree(), 0) || 0 : 0,
      facIn: (id, cap = false) => { const t2 = siteIn([id]) || FACILITY[id]?.short || ''; return cap ? t2.charAt(0).toUpperCase() + t2.slice(1) : t2; },
      bude: ui.budeName?.() || 'Meine Bude', usd: fmtUSD, num: fmtNum,
    };
  }
  // Darf jetzt eine Karte kommen? Nur im freien Spiel – nichts anderes offen, keine Szene, keine große Karte
  calm() {
    const ui = this.ui, w = ui.w;
    if (!$('#splash')?.classList.contains('hidden') || w.mode !== 'play' || ui.paused || w.cine || ui.sleeping || ui.mg || ui.osWiz || ui.installing) return false;
    if (ui.anyPanelOpen?.() || ui.mk?.where || ui.morningOff || w.placing || w.empire || ui.settings?.isOpen?.()) return false;
    return !document.querySelector('#lvup, #milestone, #sleepfx, #crash:not(.hidden), #gfxlost:not(.hidden), .sv-back, #featcards .featcard:not(.mini):not(.out), .hcard:not(.out):not(.wait)');
  }
  // Ist die Karte gerade zu sehen und dran? (sonst gehören Esc und Enter anderen)
  live() { const ui = this.ui, w = ui.w; return !!this.card?.checkVisibility({ visibilityProperty: true }) && w.mode === 'play' && !ui.paused && !w.cine && !ui.sleeping && !ui.mg && !ui.morningOff && !ui.mk?.where && !ui.anyPanelOpen?.() && !ui.settings?.isOpen?.(); }

  // ---------- Jede Sekunde ----------
  tick() {
    const ui = this.ui, s = ui.g?.s; if (!s?.unlocked) return;
    const t = this.st(); if (!t) return;
    if (ui.g.schritt?.()) { if (this.card) this.closeCard(true); return; }
    const now = performance.now();
    const stop = !ui.spultVor() && (!$('#modal')?.classList.contains('hidden') || !!ui.mk?.where); // „Die Uhr steht“ nur nach einer echten Lesepause
    if (stop) { if (!this.win.since) this.win.since = now; } else if (this.win.since) { if (now - this.win.since > 8000) this.win.closedAt = now; this.win.since = 0; }
    if ((s.speed || 0) >= 3) t.did.fast = 1;
    if (ui.w.placing?.carried) t.did.carry = 1;
    if (ui.sleeping && !this.wasSleeping) t.did.sleeps = (t.did.sleeps || 0) + 1; this.wasSleeping = !!ui.sleeping;
    if (this.card) { this.cardTick(); return; }
    if (!$('#splash')?.classList.contains('hidden') || ui.paused || ui.w.mode === 'title') return; // Haltezeiten zählen nur im Spiel
    const c = this.ctx();
    if (this.overload?.fac !== s.current || this.overload?.ck !== c.kreisvoll) delete this.held.kreisvoll;
    this.overload = c.kreisvoll == null ? null : { fac: s.current, ck: c.kreisvoll };
    let pick = null;
    for (const id of TIPP_PRIO) {
      const T = TIPP[id]; if (!T || t.seen[id] != null) continue;
      if (safe(() => T.kennt?.(c))) { t.seen[id] = -(s.day || 1); delete this.held[id]; continue; }
      const ok = !!safe(() => T.wann(c)); this.held[id] = ok ? (this.held[id] || 0) + 1 : 0;
      if (!pick && ok && this.held[id] >= Math.ceil(T.halten ?? 3)) pick = T;
    }
    if (!pick) return;
    if (this.off) { t.seen[pick.id] = s.day || 1; return; } // Tipps aus: still in die Hilfe (nachlesen geht immer)
    if (!this.calm() || now - this.startAt < START * 1000 || now - this.lastEnd < (URGENT.has(pick.id) ? GAP_URGENT : GAP) * 1000) return;
    this.show(pick.id, c);
  }

  // ---------- Karte ----------
  show(id, c = this.ctx()) {
    if (this.ui.g.schritt?.()) return false;
    const tipp = TIPP[id], t = this.st(); if (!tipp || !t) return false;
    const body = safe(() => tipp.text(c), ''); if (!body) return false;
    this.closeCard(true); t.seen[id] = this.ui.g.s.day || 1; delete this.held[id];
    const th = TIPP_THEMEN.find((x) => x[0] === tipp.thema)?.[1] || '';
    const el = h(`<div id="tipcard" role="status" aria-live="polite" data-tip="${id}">
      <i class="tc-mark" aria-hidden="true"></i>
      <div class="tc-k"><span class="eyebrow tag">${icon('tipp', 16)} ${T`Tipp`}${th ? ` · ${esc(th)}` : ''}</span><button class="btn icon tc-x" title="${T`Schließen`}" aria-label="${T`Tipp schließen`}">${icon('x', 16)}</button></div>
      <div class="tc-t">${esc(tipp.titel)}</div><div class="tc-b">${keepKeyTogether(body)}</div>
      <div class="tc-f">${kbd('tip')} ${T`ok`}<span>${T`Alle Tipps: Pause → Hilfe`}</span></div></div>`);
    el.querySelector('.tc-x').onclick = (e) => { e.stopPropagation(); this.closeCard(); };
    document.body.append(el);
    this.card = el; this.cardId = id; this.vis = 0; this.dur = Math.min(30, 12 + el.querySelector('.tc-b').textContent.length * 0.06);
    return true;
  }
  cardTick() {
    const el = this.card; if (!el?.isConnected) { this.card = null; this.cardId = null; return; }
    if (this.live()) this.vis += 1; // die Zeit läuft nur, solange man die Karte sehen kann
    if (this.vis >= this.dur) this.closeCard();
  }
  closeCard(now = false) {
    const el = this.card; if (!el) return false;
    this.card = null; this.cardId = null; this.lastEnd = performance.now();
    if (now) el.remove(); else { el.classList.add('out'); setTimeout(() => el.remove(), 120); }
    return true;
  }
  // Esc bei gefangener Maus (world.onPause → UI.escSoft): erst die Karte
  escSoft() { return this.live() ? this.closeCard() : false; }
  onKey(e) {
    if (this.help && !this.ui.settings?.isOpen?.()) {
      e.stopImmediatePropagation();
      if (e.key === 'Escape') { e.preventDefault(); if (!e.repeat) this.helpOff(); }
      else menueTasten(e, this.help);
      return;
    }
    if (!e.repeat && keyIs('crouch', e) && this.calm() && !e.target?.closest?.('input, textarea, select, [contenteditable="true"]')) {
      const t = this.st(); if (t) t.did.crouch = 1;
    }
    if (!this.card || e.repeat || !(e.key === 'Escape' || keyIs('tip', e)) || !this.live()) return;
    const tg = e.target; if (tg?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    e.preventDefault(); e.stopImmediatePropagation(); this.closeCard();
  }

  // ---------- Hilfe in der Pause ----------
  pauseButton() {
    if ($('#pause-help')) return;
    const set = $('#pause-settings'), b = h(`<button id="pause-help" class="btn big"><span class="bi">${icon('hilfe')}</span><span class="bt">${T`Hilfe`}</span></button>`);
    b.onclick = () => this.openHelp();
    if (set) { const row = h('<div class="pause-sv pause-hl"></div>'); set.before(row); row.append(set, b); }
    else $('#pause-resume')?.after(b);
  }
  openHelp() {
    if (this.help) return;
    const el = h(`<div id="hilfe" role="dialog" aria-modal="true" aria-labelledby="hl-title"><div class="set-card hl-card w-l">
      <div class="set-head"><h2 id="hl-title">${icon('hilfe')}${T`Hilfe`}</h2><button class="btn ghost set-x modal-x" title="${T`Schließen (Esc)`}" aria-label="${T`Zurück`}">${icon('x', 18)}<kbd>Esc</kbd></button></div>
      <div class="hl-tabs tabs" role="tablist">
        <button id="hl-tab-keys" class="tab hl-tab on" data-t="keys" role="tab" aria-selected="true" aria-controls="hl-keys">${icon('tasten', 18)}${T`Tasten`}<i class="tab-line"></i></button>
        <button id="hl-tab-tips" class="tab hl-tab" data-t="tips" role="tab" aria-selected="false" aria-controls="hl-tips" tabindex="-1">${icon('tipp', 18)}${T`Tipps`}<i class="tab-line"></i></button>
      </div>
      <div class="set-body hl-body" tabindex="0" aria-label="${T`Hilfe`}"></div>
      <div class="set-foot"><span><kbd>Esc</kbd> ${T`zurück · Tasten ändern: Einstellungen → Tasten`}</span></div></div></div>`);
    el.querySelector('.set-x').onclick = () => this.helpOff();
    el.addEventListener('pointerdown', (e) => { if (e.target === el) this.helpOff(); });
    const tabs = el.querySelectorAll('.hl-tab'), body = el.querySelector('.hl-body');
    for (const tab of tabs) tab.onclick = () => {
      for (const b of tabs) {
        const on = b === tab;
        b.classList.toggle('on', on);
        b.setAttribute('aria-selected', on);
        b.tabIndex = on ? 0 : -1;
        el.querySelector('#' + b.getAttribute('aria-controls')).classList.toggle('hidden', !on);
      }
      body.scrollTop = 0;
    };
    document.body.append(el); document.body.classList.add('help-open'); this.help = el; this.renderHelp();
    menueFokus(tabs[0]);
  }
  helpOff() { if (!this.help) return; this.help.remove(); this.help = null; document.body.classList.remove('help-open'); menueFokus($('#pause-help')); }
  renderHelp() {
    const body = this.help?.querySelector('.hl-body'); if (!body) return;
    const t = this.st() || { seen: {} }, c = this.ctx(true), keep = body.scrollTop;
    const tipsOn = this.help.querySelector('#hl-tab-tips').classList.contains('on');
    const switchFocus = body.querySelector('.set-tg') === document.activeElement;
    body.innerHTML = '';
    const ctl = this.ctlBlock();
    ctl.classList.toggle('hidden', tipsOn);
    const tips = h(`<section id="hl-tips" class="hl-tipps ${tipsOn ? '' : 'hidden'}" role="tabpanel" aria-labelledby="hl-tab-tips"></section>`);
    body.append(ctl, tips);
    const tg = h(`<div class="set-row"><div class="set-l"><b id="hl-show">${T`Tipps zeigen`}</b><small>Kleine Karte unten links, wenn etwas zum ersten Mal passiert. Hier stehen sie danach zum Nachlesen.</small></div><div class="set-c"><button class="set-tg ${this.on() ? 'on' : ''}" role="switch" aria-checked="${this.on()}" aria-labelledby="hl-show"><i aria-hidden="true"><i></i></i><span>${this.on() ? T`An` : T`Aus`}</span></button></div></div>`);
    tg.querySelector('.set-tg').onclick = () => this.setOn(!this.on());
    tips.append(tg);
    let n = 0;
    for (const [th, label] of TIPP_THEMEN) {
      const list = TIPPS.filter((T) => T.thema === th && t.seen[T.id] != null); if (!list.length) continue;
      const sec = h(`<section class="hl-sec"><h3 class="eyebrow">${esc(label)}</h3></section>`);
      for (const T of list) { const txt = safe(() => (T.hilfe || T.text)(c), ''); if (!txt) continue; n++; sec.append(h(`<div class="hl-tip card" data-tip="${T.id}"><b>${esc(T.titel)}</b><p>${keepKeyTogether(txt)}</p></div>`)); }
      if (sec.querySelector('.hl-tip')) tips.append(sec);
    }
    if (!n) tips.append(h(`<div class="hl-empty empty-state">${icon('tipp', 40)}<span>${T`Noch keine Tipps. Die kommen, wenn sie gerade passen – und landen dann hier.`}</span></div>`));
    body.scrollTop = keep;
    if (switchFocus) menueFokus(tg.querySelector('button'));
  }
  // Steuerung mit der aktuellen Belegung (keys.js) – nur, was der Spieler schon hat (UI.keyOk, wie Einstellungen → Tasten)
  ctlBlock() {
    const ui = this.ui, ok = (a) => !ui.keyOk || ui.keyOk(a), mx = ui.speedMax?.() || 1;
    const NAME = { sprint: 'Rennen (halten)', company: ui.budeName?.() || ACTION.company.name, rotate: 'Drehen beim Aufstellen' };
    const L = [[['fwd', 'left', 'back', 'right'].map((a) => kbd(a)).join(''), 'Laufen'], [kbd('sprint'), NAME.sprint], [kbd('use'), ACTION.use.name]];
    for (const a of ['crouch', 'lamp', 'heat', 'goal', 'drop', 'carry', 'rotate', 'phone', 'build', 'market', 'skills', 'company', 'ranking', 'map', 'speed', 'halt']) if (ACTION[a] && ok(a)) L.push([kbd(a), NAME[a] || ACTION[a].name]);
    if (mx > 2) L.push([`${kbd('sp1')}–${kbd('sp' + mx)}`, 'Tempo direkt']);
    L.push(['<kbd>Esc</kbd>', 'Menü, zurück']);
    return h(`<section id="hl-keys" class="hl-ctl" role="tabpanel" aria-labelledby="hl-tab-keys"><h3 class="eyebrow">${T`Steuerung`}</h3><div class="hl-keys">${L.map(([k, l]) => `<div class="hl-k"><span class="hk">${k}</span><span>${esc(l)}</span></div>`).join('')}</div></section>`);
  }
}

// ---------- Zahlen oben erklären (Maus drüber) ----------
// Wie in Aufbauspielen üblich: die Zahl selbst erklärt, woraus sie besteht – mit den Werten von jetzt.
function hudTips(ui) {
  const TG = { 'st-cash': cashTip, 'st-profit': profitTip, 'st-wallet': walletTip, 'st-btc': btcTip, 'st-nw': nwTip, 'st-hash': hashTip, date: dateTip };
  let box = null, cur = null, tm = 0;
  const hide = () => { cur = null; clearInterval(tm); box?.classList.add('hidden'); };
  const fill = () => {
    if (!cur?.isConnected || cur.style.display === 'none' || ui.paused) { hide(); return; }
    const html = safe(() => TG[cur.id](ui), ''); if (!html) { box?.classList.add('hidden'); return; }
    if (!box) { box = h('<div id="hudtip" class="hidden" role="tooltip"></div>'); document.body.append(box); }
    if (box._h !== html) { box.innerHTML = html; box._h = html; }
    box.classList.remove('hidden');
    const r = cur.getBoundingClientRect(), scale = uiSkala(), pad = 10 * scale;
    const bw = box.offsetWidth * scale, bh = box.offsetHeight * scale;
    let x = r.left, y = r.bottom + pad;
    if (x + bw > innerWidth - pad) x = Math.max(pad, Math.min(r.right, innerWidth - pad) - bw);
    if (y + bh > innerHeight - pad) y = Math.max(pad, r.top - bh - pad);
    box.style.left = `${x / scale}px`; box.style.top = `${y / scale}px`;
  };
  document.addEventListener('mouseover', (e) => {
    const el = e.target?.closest?.('#st-cash, #st-profit, #st-wallet, #st-btc, #st-nw, #st-hash, #date');
    if (el === cur) return; if (!el) { if (cur && !cur.contains(e.target)) hide(); return; }
    cur = el; fill(); clearInterval(tm); tm = setInterval(fill, 500);
  });
  document.addEventListener('mouseout', (e) => { if (!e.relatedTarget) hide(); }); window.addEventListener('blur', hide); document.addEventListener('pointerlockchange', hide);
  ui.hudTip = { hide, get el() { return cur; } };
}
const row = (l, v, cls = '') => `<div class="ht-r ${cls}"><span>${l}</span><b>${v}</b></div>`;
const usd2 = (v) => fmtUSD(v);
const signed = (v) => (v > 0.0005 ? '+' : v < -0.0005 ? '−' : '') + fmtUSD(Math.abs(v));
function cashTip(ui) {
  const g = ui.g, s = g.s, ob = safe(() => g.owed(), 0) || 0, nb = safe(() => g.nextBillDay(), null), dl = nb != null ? nb - s.day : 99;
  const est = ob <= 0 && s.flags?.miningStarted ? safe(() => g.billEstimate(), 0) || 0 : 0;
  const konto = g.has('phone') ? (ui.kontoOk?.() ? 'Kontoauszug: Handy → Konto' : '') : ui.mk?.bankOk?.() ? 'Kontoauszug: am PC unter „Konto“' : '';
  let h2 = `<div class="ht-h">Kontostand</div><p>Dein Geld in Dollar. Davon gehen Käufe ab – und am 1. jedes Monats Miete und Strom.</p>`;
  if (ob > 0) h2 += row('Offene Rechnung', usd2(ob), 'neg');
  else if (est >= 1 && nb != null) h2 += row(`Abrechnung ${dl <= 0 ? 'heute' : dl === 1 ? 'morgen' : `am ${fmtDate(nb)}`}`, `~${usd2(est)}`);
  if (s.cash < 0) h2 += '<p class="neg">Im Minus: Das ist der Dispo der Bank, der kostet Zinsen.</p>';
  if (konto) h2 += `<p class="ht-dim">${konto}</p>`;
  return h2;
}
function profitTip(ui) {
  const g = ui.g, s = g.s, p = g.dailyProfit(), c = { strom: 0, miete: 0 };
  for (const id of s.unlocked || []) { const sm = g.summary?.[id]; if (!sm) continue; if (!sm.tripped) c.strom += Math.max(0, (sm.watt / 1000) * 24 - (safe(() => g.solarKwh(id), 0) || 0)) * sm.elec; c.miete += ((FACILITY[id]?.rent || 0) / 30.4) * (safe(() => g.fx('rent', id), 1) ?? 1); }
  const lohn = (safe(() => g.staffMonthly(), 0) || 0) / 30.4, zins = s.loan > 0 ? (s.loan * (safe(() => g.loanRate(), 0) || 0)) / 365 : 0;
  const rest = Math.max(0, p.cost - c.strom - c.miete - lohn - zins);
  let h2 = `<div class="ht-h">Gewinn pro Tag</div><p>Was deine Rechner am Tag schürfen, in Dollar zum Kurs von heute – minus alles, was laufend kostet.</p>`;
  h2 += row('Geschürft', signed(p.rev), 'pos');
  for (const [l, v] of [['Strom', c.strom], ['Miete', c.miete], ['Löhne', lohn], ['Zinsen', zins], ['Sonstiges', rest]]) if (v >= 0.005) h2 += row(l, signed(-v), 'neg');
  h2 += row('Gewinn', signed(p.net), `sum ${p.net >= 0 ? 'pos' : 'neg'}`);
  if (p.net < 0 && p.rev > 0) h2 += '<p class="ht-dim">Ein Minus heißt nicht, dass der PC Geld frisst: Miete kostet auch ohne ihn.</p>';
  return h2;
}
function walletTip(ui) {
  const g = ui.g, s = g.s, w = s.wallet?.BTC || { ex: 0, cold: 0 }, p = g.price('BTC') || 0, pend = safe(() => ui.pendingBtc(), 0) || 0, rate = s.flags?.miningStarted ? safe(() => ui.btcRate(true), 0) || 0 : 0;
  const as = Math.round((s.autoSell?.BTC || 0) * 100), inLim = Math.max(0, (safe(() => g.coinsHeld('BTC'), 0) || 0) - w.ex - w.cold);
  let h2 = `<div class="ht-h">Deine Bitcoin</div><p>Coins, keine Dollar. Dollar werden daraus erst beim Verkauf${g.has('market') ? ' an der Börse' : ''}.</p>`;
  h2 += row('Auf der Börse', `₿ ${fmtCoin(w.ex)}`);
  if (w.cold > 0 || g.has('cold')) h2 += row('Cold-Wallet', `₿ ${fmtCoin(w.cold)}`);
  if (inLim > 1e-9) h2 += row('In Limit-Orders', `₿ ${fmtCoin(inLim)}`);
  if (pend > 1e-9) h2 += row('Heute geschürft', `₿ ${fmtCoin(pend)}`, 'pos');
  if (rate > 0) h2 += row('Pro Tag', `+₿ ${fmtCoin(rate)}`, 'pos');
  if (p > 0) h2 += `<p class="ht-dim">Zum Kurs von jetzt: ${fmtUSD(p)} pro Bitcoin.</p>`;
  if (rate > 0 && as > 0 && g.has('autosell')) h2 += `<p class="ht-dim">${as} % davon verkauft der Auto-Verkauf gleich weiter aufs Konto.</p>`;
  return h2;
}
function btcTip(ui) {
  const g = ui.g, s = g.s, p1 = g.price('BTC') || 0, p7 = safe(() => g.price('BTC', s.day - 7), 0) || p1, p30 = safe(() => g.price('BTC', s.day - 30), 0) || p1;
  const pc = (a, b) => (b > 0 ? `${a >= b ? '▲' : '▼'} ${fmtNum(Math.abs((a / b - 1) * 100), 1)} %` : '–');
  let h2 = `<div class="ht-h">Bitcoin-Kurs</div><p>Was ein Bitcoin heute in Dollar wert ist – echte Tageskurse von damals.</p>`;
  h2 += row('Heute', fmtUSD(p1)); h2 += row('Vor 7 Tagen', `${fmtUSD(p7)} <small class="${p1 >= p7 ? 'pos' : 'neg'}">${pc(p1, p7)}</small>`); h2 += row('Vor 30 Tagen', `${fmtUSD(p30)} <small class="${p1 >= p30 ? 'pos' : 'neg'}">${pc(p1, p30)}</small>`);
  return h2;
}
function nwTip(ui) {
  const g = ui.g, s = g.s, coins = safe(() => g.walletValue(), 0) || 0, hw = safe(() => g.hardwareValue(), 0) || 0, debt = (s.loan || 0) + (safe(() => g.privateDebt(), 0) || 0);
  let h2 = '<div class="ht-h">Vermögen</div><p>Alles zusammen, was du hast – minus was du schuldest.</p>';
  h2 += row('Konto', signed(s.cash + (s.envelope || 0))); h2 += row('Coins', signed(coins)); h2 += row('Hardware (Wiederverkauf)', signed(hw));
  if (debt >= 0.005) h2 += row('Schulden', signed(-debt), 'neg');
  h2 += row('Vermögen', signed(safe(() => g.netWorthFast(), 0) || 0), 'sum');
  return h2;
}
function hashTip(ui) {
  const g = ui.g, lab = $('#st-hash .l')?.textContent || '';
  const algo = Object.keys(ALGO_LABEL).find((a) => lab.startsWith(ALGO_LABEL[a])) || 'sha256', mine = safe(() => g.algoHash(algo), 0) || 0;
  let h2 = '<div class="ht-h">Hashrate</div><p>So viele Rechenversuche schaffen deine Geräte pro Sekunde. Mehr davon heißt: größeres Stück vom Kuchen, mehr Coins.</p>';
  if (algo === 'sha256') { const net = safe(() => g.netHash('BTC'), 0) || 0; if (net > 0 && mine > 0) h2 += row('Dein Anteil am Netz', `${fmtNum((mine / net) * 100, mine / net < 0.0001 ? 6 : 3)} %`); if (net > 0) h2 += row('Ganzes Netz', fmtHash(net)); }
  return h2;
}
function dateTip(ui) {
  const g = ui.g, s = g.s, mx = ui.speedMax?.() || 1, sp = ui.tipps?.speeds?.find((x) => x.v === (s.speed || 0));
  let h2 = `<div class="ht-h">Spielzeit</div><p>${s.speed === 0 ? 'Die Zeit steht gerade.' : `Tempo <b>${esc(sp?.l || '')}</b>${sp?.t ? `: ${esc(sp.t.split(' – ')[0])}` : ''}`}</p>`;
  if (mx > 1) h2 += `<p class="ht-keys">${kbd('speed')} Vorspulen</p>`;
  if (inHeatwave(s.day)) h2 += '<p class="neg">Hitzewelle: bis zu 6 °C wärmer – auch bei den Rechnern.</p>';
  if (g.has('sleep') || !s.feat) h2 += '<p class="ht-dim">Ab 20 Uhr kannst du schlafen – dann ist es gleich 7 Uhr früh.</p>';
  return h2;
}
