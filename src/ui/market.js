// Browser „Shop | Börse“ – als Fenster (B/M) und auf dem PC-Monitor in der Wohnung (E: die Kamera fährt heran, World.focusMonitor).
// Börse: eine schlichte Seite – großer Kurs, Bestand, echter Kurs-Chart, Verkaufen/Kaufen mit 25 % / 50 % / Alles.
import { COINS, COIN } from '../data/coins.js';
import { START_DAY } from '../data/world.js';
import { HALVINGS, toDay } from '../data/history.js';
import { T } from '../i18n/index.js';
import { fmtUSD, fmtCoin, fmtDate, PHONE } from '../sim/game.js';
import { ChatView, unreadChats } from './chat.js';
import { icon } from './icons.js';
import './market.css';
import { keyHtml as KH, kbd } from '../keys.js';

const DATA0 = toDay('2010-07-17'); // erste echte Bitcoin-Tageskurse
const MONTH = 30, YEAR = 365, ALL = 99999;
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MON = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];
const dDate = (d) => new Date(d * 86400000);
const axisDate = (d, long) => { const t = dDate(d); return long ? `${MON[t.getUTCMonth()]} ${t.getUTCFullYear()}` : `${t.getUTCDate()}. ${MON[t.getUTCMonth()]}`; };
const pct = (x) => `${x >= 0 ? '▲' : '▼'} ${Math.abs(x).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
const isBuy = (side) => side === 'buy' || side === 'limitbuy';
const PROGRAMME = { shop: 'shop', market: 'boerse', msgs: 'nachrichten', bank: 'konto' };
const controls = root => [...root.querySelectorAll('button, input, summary, a[href], [tabindex]')]
  .filter(el => !el.matches(':disabled, [tabindex="-1"]') && !el.closest('[inert]') && el.checkVisibility({ visibilityProperty: true }));

// Geldbeträge auf der Börse: keine Mikro-Cent-Zahlen („≈ 0,0000506 $“)
export function money(v) {
  if (!(v > 0)) return '0 $';
  if (v < 100) return `${v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`;
  return fmtUSD(v);
}
export const approx = (v) => (v > 0 && v < 0.005 ? 'weniger als 1 Cent' : `≈ ${money(v)}`);
// Was schürfen alle laufenden Geräte von diesem Coin am Tag (in Coins)? devices: wie viele Geräte daran rechnen
// Coins pro Tag aus derselben Rechnung wie die Gutschrift (Game.coinRates/dayRates), damit Anzeige und Zuwachs zusammenpassen
export function coinRate(g, id) {
  const s = g.s, p = g.price(id) || 1, via = id === 'DOGE' && s.day >= (COIN.DOGE?.mergedFrom ?? Infinity) ? ['DOGE', 'LTC'] : [id]; let old = 0, devices = 0; // Dogecoin kommt beim Litecoin-Schürfen mit
  for (const fid of s.unlocked || []) {
    const sm = g.summary?.[fid]; if (!sm || sm.tripped) continue;
    for (const a of sm.per.values()) { let hit = false; for (const u of a.units || []) if (via.includes(u.coin) && u.rev > 0) { if (u.coin === id) old += (u.rev * sm.throttle) / p; hit = true; } if (hit) devices++; }
  }
  const r = g.coinRates ? g.coinRates()[id] : undefined;
  return { perDay: r != null ? r : old, devices };
}

// Browser mit Reitern „Shop | Börse“: als Fenster (B → Shop, M → Börse) oder auf dem PC-Monitor in der Wohnung (E).
// Der Shop-Reiter hängt den vorhandenen Katalog (#build, UI.build) ein – nichts doppelt, nur woanders und anders gestaltet.
export class Market {
  constructor(ui) {
    this.ui = ui; this.g = ui.g; this.w = ui.w;
    this.where = null; // 'win' (Fenster) | 'pc' (auf dem Monitor in der Wohnung)
    this.tab = 'market'; this.pcTab = null;
    this.el = null; this.pg = null; // Browser bzw. Börsen-Seite darin
    this.k = { sell: 1, buy: 0.25, limit: 1, limitbuy: 0.25 }; this.up = 0.1; this.down = -0.1; this.hov = null;
    window.addEventListener('resize', () => { if (this.where === 'pc') this.relayout(); else if (this.where === 'win') this.place(); });
    this.w.liveBtc = () => this.hold('BTC').total; // Mini-Ansicht auf dem Monitor zeigt denselben Bestand wie HUD und Börse
    this.w.pcUnread = () => unreadChats(this.g.s); // Monitor: „1 neue Nachricht“ (monitor.js)
    this.w.pcMirror = (opt) => this.mirror(opt); // Monitor aus dem Zimmer: dieselbe Seite wie beim Hinsetzen (monitor.js malt sie ab)
    // Nachrichten am PC: dieselbe Chat-Ansicht wie im Handy (chat.js)
    this.chat = new ChatView(this.g, { face: (k) => ui.face(k), money: (v) => ui.money(v), onEvent: () => { ui.evSnooze = null; ui.eventCard(); }, onBank: () => this.setTab('bank'), onCall: (id) => ui.callContact(id), onRead: () => this.read() });
  }
  get atMonitor() { return this.where === 'pc'; }
  get open() { return !!this.where && this.tab === 'market'; } // Börsen-Reiter ist zu sehen
  // Reiter nur mit Freischaltung (sonst ausgeblendet); der Shop am Monitor nur am PC in der Wohnung (UI.monitorUse)
  // Nachrichten und Konto (ab der ersten Abrechnung) nur am PC in der Wohnung – auch, wenn er als Fenster aufgeht (kleiner Bildschirm)
  tabs(where = this.where, prop = this.prop) { const g = this.g, pc = where === 'pc' || this.pcWin; return [['shop', g.has('build') && (where !== 'pc' || ['both', 'shop'].includes(this.ui.monitorUse(prop)))], ['market', g.has('market')], ['msgs', pc], ['bank', pc && this.bankOk()]].filter(([, ok]) => ok).map(([t]) => t); }
  bankOk() { const s = this.g.s; return (s.stats?.bills || 0) > 0 || !!s.bills?.open || !!s.bills?.hist?.length; }

  // ---------- Öffnen, Reiter, Schließen ----------
  // UI.market(update): M, Dock, Fähigkeiten-Baum; update = true: nur auffrischen, falls die Börse zu sehen ist
  show(update = false) { if (update) { if (this.open) this.render(); return; } this.openTab('market'); }
  // B (UI.toggleBuild) bzw. M: Fenster mit diesem Reiter – ist es schon offen, schaltet es um bzw. geht zu
  openTab(tab) {
    if (this.where) { if (this.where === 'win' && this.tab === tab) this.ui.resume(); else this.setTab(tab); return; }
    if (this.w.fc?.page && this.w.focusK > 0) { this.later(tab); return; } // die Kamera fährt gerade vom Monitor zurück: Taste merken, Fenster kommt, sobald sie da ist
    this.wantTab = null; this.pcWin = false; this.openWindow(tab);
  }
  // B/M während der Rückfahrt vom Monitor (knapp 1 s): danach öffnen – außer, inzwischen ist etwas anderes offen (Pause, Fenster, Mini-Spiel …)
  later(tab) {
    this.wantTab = tab; if (this.wantRaf) return;
    const f = () => {
      if (!this.wantTab) { this.wantRaf = 0; return; }
      if (this.w.fc?.page && this.w.focusK > 0) { this.wantRaf = requestAnimationFrame(f); return; }
      const t = this.wantTab, ui = this.ui, m = document.getElementById('modal'); this.wantTab = null; this.wantRaf = 0;
      if (this.where || this.w.mode !== 'play' || this.w.cine || this.w.placing || ui.paused || ui.mg || ui.sleeping || ui.inspUid || (m && !m.classList.contains('hidden'))) return;
      this.pcWin = false; this.openWindow(t);
    };
    this.wantRaf = requestAnimationFrame(f);
  }
  // Esc nach B/M während der Rückfahrt: nur das Gemerkte zurücknehmen (main.js) – ein Druck, eine Handlung
  dropLater() { if (!this.wantTab) return false; this.wantTab = null; return true; }
  // Tasten B/M bei offenem Browser (main.js): am PC nur den Reiter umschalten, im Fenster wie ein Schalter
  key(k) {
    if (!this.where) return false;
    const tab = k === 'b' ? 'shop' : 'market'; if (!this.tabs().includes(tab)) return false;
    if (this.where === 'win' && this.tab === tab) this.ui.resume(); else this.setTab(tab);
    return true;
  }
  openWindow(tab) {
    const ui = this.ui, m = document.getElementById('modal');
    // nie zwei Fenster übereinander: Shop, Inspektor und andere Fenster gehen vorher zu
    if (document.body.classList.contains('show-build') || ui.inspUid || this.w.focus || (m && !m.classList.contains('hidden'))) ui.resume();
    this.where = 'win'; this.browser('win');
    const win = this.winEl(); win.querySelector('.mkw-card').replaceChildren(this.el); win.classList.remove('hidden');
    document.body.classList.add('mk-win'); this.place();
    ui.openUI(); this.loop(); this.setTab(this.tabs().includes(tab) ? tab : this.tabs()[0]);
    this.el.tabIndex = -1;
    this.el.focus({ preventScroll: true });
  }
  // E am Monitor (UI.useProp, mon: 'both' | 'shop' | 'market'): am PC in der Wohnung fährt die Kamera an den Bildschirm, sonst das Fenster
  atPc(prop, mon) {
    if (this.where === 'pc') return;
    this.prop = prop; // Shop-Reiter nur am PC-Monitor in der Wohnung (UI.monitorUse), auch wenn er erst während des Besuchs freigeschaltet wird
    const first = this.firstTab(mon);
    const P = this.canZoom() && prop?.label === 'PC-Monitor' ? this.w.focusMonitor?.({ page: true, top: this.topEdge() }) : null; // nur der PC-Monitor hat einen Bildschirm zum Heranfahren (der alte Fernseher nicht)
    if (!P) { if (this.where) return; this.pcWin = true; this.openWindow(first); return; } // kleiner Bildschirm: als Fenster, aber mit Nachrichten und Konto
    this.browser('pc');
    this.ui.openUI();
    this.where = 'pc'; this.openedAt = performance.now();
    this.size(P);
    this.w.monitorPage?.(this.el, () => this.tick());
    document.body.classList.add('at-monitor'); this.ui.prompt?.(null);
    this.loop();
    this.setTab(first);
    this.el.tabIndex = -1;
    this.el.focus({ preventScroll: true });
  }
  // Beim Hinsetzen haben Ungelesenes und Anlernen Vorrang.
  firstTab(mon) { const s = this.g.s, les = this.g.lesson?.(); return mon === 'msgs' || unreadChats(s) ? 'msgs' : les === 'market' ? 'market' : les === 'build' || (s.flags.cpuStart && !s.flags.gpuOrdered && !s.flags.boughtGpu) ? 'shop' : this.pcTab || 'market'; }
  browserFrame(where) {
    const close = T`Schließen (Esc)`;
    return h(`<div class="mkb mkb-${where}"><div class="mkb-bar"><div class="mkb-tabs" role="group" aria-label="${esc(T`Programme`)}"></div><button class="btn icon mkb-x" title="${esc(close)}" aria-label="${esc(close)}">${icon('x', 18)}<kbd>Esc</kbd></button></div><div class="mkb-body"><div class="mkb-pane mkb-shop"></div><div class="mkb-pane mkb-mk"></div><div class="mkb-pane mkb-msgs"></div><div class="mkb-pane mkb-bank"></div></div></div>`);
  }
  browser(where) {
    this.returnFocus = document.activeElement;
    this.el = this.browserFrame(where);
    this.el.querySelector('.mkb-x').onclick = () => { if (!this.esc()) this.ui.resume(); };
    this.el.addEventListener('keydown', e => {
      if (e.key === 'Tab') {
        const items = controls(this.el), edge = e.shiftKey ? items[0] : items.at(-1);
        if (e.target === edge) { e.preventDefault(); (e.shiftKey ? items.at(-1) : items[0]).focus(); }
      }
      // Das ausgeblendete Fenster kann noch vor dem Monitor im DOM stehen.
      if (where === 'pc' && /^[123]$/.test(e.key) && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey && !e.target.closest('input, textarea, [contenteditable="true"]')) {
        const button = this.open && this.pg.querySelectorAll('.mkp-chips[data-g="k"] button')[Number(e.key) - 1];
        if (button) { e.preventDefault(); e.stopPropagation(); button.click(); }
      }
    });
    this.pg = this.page(where); this.el.querySelector('.mkb-mk').append(this.pg);
    this.hov = null; if (this.ui.trade) this.ui.trade.open = false;
    { const mc = COIN[this.ui.marketCoin]; if (!mc || !this.coins().includes(mc)) this.ui.marketCoin = 'BTC'; }
  }
  setTab(tab) {
    const tabs = this.tabs(); if (!tabs.includes(tab)) tab = tabs[0]; if (!tab || !this.el) return;
    const ui = this.ui, g = this.g, was = this.el.dataset.tab;
    const hadFocus = this.el.contains(document.activeElement);
    this.tab = tab; if (this.where === 'pc' || (this.pcWin && this.prop?.label === 'PC-Monitor')) this.pcTab = tab; this.el.dataset.tab = tab;
    this.renderTabs();
    if (tab === 'shop') {
      this.closePicker(true); this.hostShop();
      if (was !== 'shop') this.shopCat();
      document.body.classList.add('show-build'); ui.build(true); g.learned?.('build');
    } else if (tab === 'msgs') {
      document.body.classList.remove('show-build');
      if (was !== 'msgs') this.chat.who = g.schritt()?.id === 'chat' ? 'Deniz' : null;
      this.renderChat();
    }
    else if (tab === 'bank') { document.body.classList.remove('show-build'); g.learned?.('konto'); this.renderBank(); }
    else { document.body.classList.remove('show-build'); g.learned?.('market'); this.render(); requestAnimationFrame(() => this.chart()); }
    ui.dock?.(); ui.goals(); this.renderTabs(); // benutzt → evtl. kommt gerade der nächste Reiter dazu (Anlernen: erst Börse, dann Shop)
    if (hadFocus && (!this.el.contains(document.activeElement) || !document.activeElement?.checkVisibility({ visibilityProperty: true }))) {
      this.el.querySelector('.mkb-tab.on')?.focus({ preventScroll: true });
    }
  }
  // Shop-Reiter frisch geöffnet: erste Grafikkarte gleich bei den Grafikkarten; „Mehr PCs“ und „Zweiten PC bauen“ bei den Rigs (auch fürs Spiegelbild auf dem Monitor)
  shopCat() { const g = this.g, ui = this.ui, s = g.s; if (s.flags.cpuStart && !s.goals.gpuorder) { ui.cat = 'parts'; ui.partTab = 'gpu'; } else if (g.has('rigs') && (g.lesson?.() === 'rigs' || ui.shownGoal?.id === 'rig2')) ui.cat = 'rigs'; }
  renderTabs() {
    const bar = this.el?.querySelector('.mkb-tabs'); if (!bar) return;
    const focused = bar.contains(document.activeElement) && document.activeElement.dataset.program;
    const tabs = this.tabs(); this.tabKey = this.tabSig(); bar.innerHTML = '';
    this.ui.auftragAktualisieren?.();
    this.tabHtml(tabs, this.tab).forEach((html, i) => { const b = h(html), t = tabs[i]; b.onclick = () => this.setTab(t); bar.append(b); });
    if (focused) (bar.querySelector(`[data-program="${focused}"]`) || bar.querySelector('.on'))?.focus({ preventScroll: true });
  }
  tabHtml(tabs, on) {
    const L = { shop: 'Shop', market: 'Börse', msgs: 'Nachrichten', bank: 'Konto' }, K = { shop: KH('build'), market: KH('market') }, un = unreadChats(this.g.s), owe = !!this.g.s.bills?.open;
    return tabs.map(t => {
      const n = t === 'msgs' && (un || this.g.s.ev?.open) ? `<i class="mkb-n tab-count${this.g.s.ev?.open ? ' warn' : ''}">${un || icon('uhr', 14)}</i>` : t === 'bank' && owe ? `<i class="mkb-n tab-count warn" title="${esc(T`Offene Rechnung`)}" aria-label="${esc(T`Offene Rechnung`)}">${icon('uhr', 14)}</i>` : '';
      return `<button class="mkb-tab tab ${t === on ? 'on' : ''}" data-program="${t}" aria-pressed="${t === on}">${icon(PROGRAMME[t], 18)}<span>${L[t]}</span>${K[t] ? `<kbd>${K[t]}</kbd>` : ''}${n}<i class="tab-line" aria-hidden="true"></i></button>`;
    });
  }
  // ---------- Monitor aus dem Zimmer (monitor.js, drawPcScreen): dieselbe Seite wie beim Hinsetzen ----------
  // Unsichtbar neben dem Bild gebaut, mit denselben Funktionen (render, ChatView, phoneKonto, Katalog), in der Größe wie im Sitzen; monitor.js malt sie auf die Textur.
  // Nach dem Aufstehen bleibt der letzte PC-Reiter sichtbar. Shop: eine Kopie des Katalogs (#build),
  // nur solange gemalt wird (done() räumt sie weg, damit es #build nie zweimal gibt). opt.boot: PC fährt gerade hoch (wie im PC-Fenster), opt.size(top) → {W, H}
  mirror(opt = {}) {
    const g = this.g, ui = this.ui, prop = this.w.room?.props?.find((p) => p.label === 'PC-Monitor'); if (!prop) return null;
    const tabs = this.tabs('pc', prop);
    let tab = tabs.includes(this.pcTab) ? this.pcTab : this.firstTab(ui.monitorUse(prop));
    if (!tabs.includes(tab)) tab = tabs[0];
    if (!tab) return null;
    const M = this.mir ||= this.mirrorDom(), el = M.el, P = opt.size?.(this.topEdge()), W = Math.max(480, Math.round(P?.W || 1000)), H = Math.max(280, Math.round(P?.H || 580));
    el.style.width = `${W}px`; el.style.height = `${H}px`; el.dataset.tab = tab;
    el.querySelector('.mkb-tabs').innerHTML = this.tabHtml(tabs, tab).join('');
    let done = null;
    if (tab === 'msgs') M.chat.render();
    else if (tab === 'shop') { // wie setTab('shop') beim Hinsetzen: Rubrik wählen, Katalog frisch – aber nur, solange der Browser zu ist (offen pflegt er sich selbst)
      if (!this.where) { // neu bauen bei anderer Rubrik oder neuem Tag; Kontostand („Dir fehlen …“) höchstens alle 4 s
        this.shopCat(); const k = `${ui.cat}|${ui.partTab}|${g.s.day}`, c = Math.floor(g.s.cash), now = performance.now();
        if (M.shopKey !== k || (M.shopCash !== c && now - (M.shopT || 0) > 4000) || !document.getElementById('build')?.childElementCount) { M.shopKey = k; M.shopCash = c; M.shopT = now; ui.build(true); }
      }
      const b = document.getElementById('build'); if (!b) return null;
      M.shop.replaceChildren(b.cloneNode(true)); done = () => M.shop.replaceChildren();
    } else if (tab === 'bank') {
      M.bank.replaceChildren(this.bankPage({ re: () => {}, toMarket: () => {} }));
    } else {
      const K = ['pg', 'layout', 'hov', 'hovY', 'colKey', 'colS', 'cols', 'step'], keep = K.map((k) => this[k]);
      { const mc = COIN[ui.marketCoin]; if (!mc || !this.coins().includes(mc)) ui.marketCoin = 'BTC'; }
      Object.assign(this, M.cache, { pg: M.pg, hov: null });
      try {
        this.render();
        const f = M.pg.querySelectorAll('.mkp-fact')[1]; if (opt.boot && f) { f.querySelector('b').textContent = 'Fährt hoch …'; f.querySelector('small').textContent = 'Gleich geht’s los'; } // wie das PC-Fenster beim Hochfahren
      } finally { M.cache = { colKey: this.colKey, colS: this.colS, cols: this.cols, step: this.step }; K.forEach((k, i) => { this[k] = keep[i]; }); }
    }
    const q = (sel, i = 0) => el.querySelectorAll(sel)[i]?.textContent || '', mk = tab === 'market';
    return { el, tab, done, sig: `${tab}|${W}x${H}|${g.s.day}|${ui.range}|${!!g.s.bills?.open}|${!!g.s.ev?.open}|${el.textContent}`, drawn: { tab: q('.mkb-tab.on span'), tabs: [...el.querySelectorAll('.mkb-tab')].map((b) => b.querySelector('span').textContent + (b.querySelector('.mkb-n') ? ` (${b.querySelector('.mkb-n').textContent})` : '')).join(' | '), px: mk ? q('.mkp-px') : '', have: mk ? q('.mkp-fact b') : '', rate: mk ? q('.mkp-fact b', 1) : '', chats: tab === 'msgs' ? el.querySelectorAll('.ch-row').length : 0, items: tab === 'shop' ? el.querySelectorAll('.mkb-shop .item').length : 0, item: tab === 'shop' ? q('.mkb-shop .item .t span') : '', cash: tab === 'bank' ? q('.mkb-bank .kt-head b') : '' } };
  }
  mirrorDom() {
    const box = h('<div class="mk-mirror" aria-hidden="true" inert style="position:fixed;left:-40000px;top:0;pointer-events:none"></div>');
    const el = this.browserFrame('pc');
    const pg = this.page('pc'), chat = new ChatView(this.g, { face: (k) => this.ui.face(k), money: (v) => this.ui.money(v), onBank: () => {} }); // onBank: die Zeile „Rechnung offen“ wie am PC (angeklickt wird hier nichts)
    el.querySelector('.mkb-mk').append(pg); el.querySelector('.mkb-msgs').append(chat.el); box.append(el); document.body.append(box);
    return { box, el, pg, chat, shop: el.querySelector('.mkb-shop'), bank: el.querySelector('.mkb-bank'), cache: {} };
  }
  // Der Katalog (#build) wandert in den Shop-Reiter und beim Schließen zurück an seinen Platz im HUD
  hostShop() { const b = document.getElementById('build'), pane = this.el?.querySelector('.mkb-shop'); if (!b || !pane || b.parentNode === pane) return; if (!this.home) this.home = { p: b.parentNode, n: b.nextSibling }; pane.append(b); }
  homeShop() { const b = document.getElementById('build'); if (b && this.home && b.parentNode !== this.home.p) this.home.p.insertBefore(b, this.home.n); }
  winEl() {
    if (!this.win) { this.win = h('<div id="mkwin" class="hidden"><div class="mkw-card"></div></div>'); this.win.addEventListener('pointerdown', (e) => { if (e.target === this.win) this.ui.resume(); }); document.body.append(this.win); }
    return this.win;
  }
  place() {
    if (!this.win) return;
    const root = document.documentElement, style = getComputedStyle(root);
    const gap = parseFloat(style.getPropertyValue('--edge-gap')) * (parseFloat(style.getPropertyValue('--ui-skala')) || 1);
    root.style.setProperty('--mk-top', `${this.topEdge() + gap}px`);
  }
  canZoom() { return !!this.w.focusMonitor && innerWidth >= 700 && innerHeight >= 420; }
  // Unterkante der HUD-Anzeigen oben (Kontostand links, Datum rechts): die Seite beginnt darunter, damit nichts überlappt
  topEdge() {
    const root = getComputedStyle(document.documentElement);
    return 2 * parseFloat(root.getPropertyValue('--top-h')) * (parseFloat(root.getPropertyValue('--ui-skala')) || 1);
  }
  // Browser genau so groß wie der Bildschirm nach der Kamerafahrt (dann ist er gestochen scharf, Maßstab 1)
  size(P) { const el = this.el; el.style.width = `${P.W}px`; el.style.height = `${P.H}px`; }
  relayout() { const P = this.w.focusMonitor?.({ page: true, top: this.topEdge(), keep: true }); if (P && this.el) { this.size(P); this.chart(); } }
  loop() { if (this.looping) return; this.looping = true; const f = () => { if (!this.where) { this.looping = false; return; } this.tick(); requestAnimationFrame(f); }; requestAnimationFrame(f); }
  // jeden Frame, solange der Browser offen ist: zu, sobald etwas anderes aufgeht (nur der PC-Konfigurator darf darüber)
  tick() {
    if (!this.where) return;
    const ui = this.ui, w = this.w, m = document.getElementById('modal'), modal = m && !m.classList.contains('hidden'), cfg = modal && ui.modalKind === 'config';
    if (w.mode !== 'ui' || (modal && !cfg) || ui.inspUid || ui.paused || (this.where === 'pc' && !w.focus?.page)) { this.left(); return; }
    if (cfg && !ui.onModalClose) ui.onModalClose = () => this.backToShop(); // Konfigurator zu: zurück in den Shop-Reiter (UI.closeModal ruft das vor dem Moduswechsel)
    if (this.tabSig() !== this.tabKey) this.renderTabs(); // neu freigeschaltet: Reiter erscheint; neue Nachricht: Zähler
  }
  tabSig() { return this.tabs().join() + this.tab + unreadChats(this.g.s) + (this.g.s.bills?.open ? '!' : '') + Number(!!this.g.s.ev?.open); }
  // ---------- Nachrichten und Konto (nur am PC) ----------
  renderChat() { const pane = this.el?.querySelector('.mkb-msgs'); if (!pane) return; if (this.chat.el.parentNode !== pane) pane.replaceChildren(this.chat.el); this.chat.render(); }
  renderBank() {
    const pane = this.el?.querySelector('.mkb-bank'); if (!pane) return; const top = pane.scrollTop;
    const focused = pane.contains(document.activeElement);
    const box = this.bankPage({ re: () => this.renderBank(), toMarket: () => this.setTab('market') });
    pane.replaceChildren(box); pane.scrollTop = top;
    if (focused) (box.querySelector('.btn.primary') || this.el.querySelector('.mkb-tab.on'))?.focus({ preventScroll: true });
  }
  bankPage(opt) {
    const box = h('<div class="mkb-bankin"><div class="phone"></div></div>'), phone = box.firstElementChild;
    this.ui.phoneKonto(phone, { ...opt, inline: true });
    for (const tile of phone.querySelectorAll('.kt-head > div')) {
      tile.classList.add('card', 'value-tile');
      tile.firstElementChild.classList.add('eyebrow');
    }
    for (const card of phone.querySelectorAll('.ct-loan, .kt-card, .kt-open')) card.classList.add('card');
    const sections = [...phone.querySelectorAll(':scope > .ct-sec')];
    sections.at(-2).textContent = T`Monatskosten`;
    sections.at(-1).textContent = T`Abrechnungen`;
    const empty = phone.querySelector('.kt-empty');
    if (empty) {
      empty.classList.add('empty-state');
      empty.replaceChildren(h(icon('logbuch', 40)), T`Noch keine Abrechnung.`);
    }
    for (const summary of phone.querySelectorAll('.kt-bill > summary')) if (!summary.querySelector('.ic')) summary.prepend(h(icon('brief', 18)));
    const primary = phone.querySelector('.ct-loan .primary:not(:disabled)') || phone.querySelector('.kt-open .primary:not(:disabled)');
    // Bei zwei fälligen Zahlungen bleibt die vollständige Rückzahlung die Hauptaktion.
    for (const button of phone.querySelectorAll('.btn.primary')) if (button !== primary) button.classList.remove('primary');
    primary?.classList.remove('small');
    return box;
  }
  // neue Nachricht (UI, game 'message'): offene Chats auffrischen, sonst nur den Zähler am Reiter
  onMessage() { if (!this.where) return; if (this.tab === 'msgs') this.renderChat(); else this.renderTabs(); }
  onBill() {
    if (!this.where) return;
    if (this.tab === 'bank') this.renderBank();
    else { this.renderTabs(); if (this.tab === 'market') this.render(); }
  }
  read() { this.ui.goals(); this.renderTabs(); this.ui.dock?.(); this.ui.keysHint?.(); this.w.screensDirty = true; }
  // Shop: das Handy (Anlernen ohne Handy, nach Deniz' Tipp) – kommt als Paket, mit dem Aufheben gilt H
  shopExtra(list) {
    const g = this.g, ui = this.ui; if (!g.phoneOffer?.()) return; const p = PHONE.price;
    const c = h(`<div class="item mk-phone" data-price="${p}"><div class="thumb">${icon('handy', 64)}</div><div class="t"><span>Handy ${esc(PHONE.name)}<span class="new">NEU</span></span><span class="p">${ui.money(p)}</span></div><div class="s">${esc(PHONE.desc)}</div><div class="miss">${ui.missText(p)}</div><button class="btn small primary place" ${p > g.s.cash ? 'disabled' : ''}>${ui.buyLabel(p)}</button></div>`);
    c.onclick = () => { if (!g.orderPhone()) { ui.toast(g.canAfford(p) ? 'Bestellen ging nicht.' : 'Nicht genug Geld.', 'bad'); return; } if (g.parcelMode()) ui.ordered(`Handy ${PHONE.name}`); else { ui.audio?.buy?.(); ui.toast(`Handy ${esc(PHONE.name)} gekauft – ${kbd('phone')}`, 'good', 4000); } ui.build(true); ui.dock?.(); };
    list.append(c);
  }
  backToShop() { if (this.where && this.tab === 'shop') { this.hostShop(); document.body.classList.add('show-build'); this.ui.build(true); } }
  left() {
    if (this.where === 'pc' || (this.pcWin && this.prop?.label === 'PC-Monitor')) this.w.screensDirty = true;
    const was = this.where; this.where = null; this.pcWin = false; this.closePicker(true); this.chat.who = null;
    this.ui.auftragAktualisieren?.();
    document.body.classList.remove('at-monitor', 'mk-win', 'show-build'); this.homeShop();
    if (was === 'win') this.win?.classList.add('hidden');
    if (this.w.focus?.page) this.w.focusObject?.(null); // Kamera fährt zurück
    this.ui.dock?.();
    const focus = this.returnFocus; this.returnFocus = null;
    if (focus && focus !== document.body) queueMicrotask(() => {
      const target = focus.isConnected ? focus : focus.id ? document.getElementById(focus.id) :
        [...document.querySelectorAll('#dock button')].find(button => focus.title && button.title === focus.title);
      if (target?.checkVisibility({ visibilityProperty: true })) target.focus({ preventScroll: true });
    });
  }
  // Esc (main.js): erst der Konfigurator bzw. die Betragsauswahl (true = erledigt), dann wie gewohnt der Browser, dann die Pause
  esc() {
    if (!this.where) return false;
    const m = document.getElementById('modal');
    if (m && !m.classList.contains('hidden') && this.ui.modalKind === 'config') { this.ui.closeModal(); return true; }
    if (this.tab === 'market' && this.ui.trade?.open) { this.closePicker(); return true; }
    if (this.tab === 'msgs' && this.chat.back()) return true; // im Verlauf: erst zurück zur Liste
    return false;
  }
  // ---------- Daten ----------
  coins() {
    const g = this.g, s = g.s; if (!g.has('coins')) return [COIN.BTC];
    const has = (c) => { const w = s.wallet[c.id]; return (w ? w.ex + w.cold + this.limN(c.id) : 0) > 0 || (s.stats.coins?.[c.id] || 0) > 0 || coinRate(g, c.id).perDay > 0; };
    return COINS.filter((c) => c.id === 'BTC' || (s.day >= c.start && (g.has('buycoins') || has(c))));
  }
  coin() { return COIN[this.ui.marketCoin] || COIN.BTC; }
  fee(limit = false) { return this.g.tradeFee(limit); } // Sofortverkauf 1,5 %, Limit-Order 0,5 % (sim/skills.js)
  feePct(limit = false) { return `${(this.fee(limit) * 100).toLocaleString('de-DE', { maximumFractionDigits: 2 })} %`; }
  feeTxt(limit, gross) { const f = gross * this.fee(limit); return `Gebühr ${this.feePct(limit)} (${f > 0 && f < 0.005 ? 'unter 1 Cent' : `−${money(f)}`})`; } // gross: Wert vor Gebühr in $
  // Bestand: Börse + Cold-Wallet + Limit-Orders + heute schon Geschürftes (wie im HUD). ex: sofort verkaufbar, lim: in Limit-Orders reserviert
  hold(id) {
    const s = this.g.s, w = s.wallet[id] || { ex: 0, cold: 0 }, pend = id === 'BTC' ? this.ui.pendingBtc?.() || 0 : 0, cold = !!s.payoutCold, lim = this.limN(id);
    return { ex: w.ex + (cold ? 0 : pend), cold: w.cold + (cold ? pend : 0), lim, pend, total: w.ex + w.cold + lim + pend };
  }
  limN(id) { return this.g.limitCoins ? this.g.limitCoins(id) : (this.g.s.limits || []).reduce((a, l) => a + (l.coin === id ? l.n : 0), 0); }

  // ---------- Seite ----------
  page(where) {
    const el = h(`<div class="mkp mkp-in mkp-${where}">
      <div class="mkp-content">
        <div class="mkp-bar"><div class="mkp-coins"></div></div>
        <div class="mkp-top"><div class="mkp-head"><div class="mkp-px"></div><div class="mkp-ch"></div></div><div class="mkp-facts"></div></div>
        <div class="mkp-chart"><canvas></canvas><div class="mkp-rng seg"></div><div class="mkp-tip hidden"></div></div>
        <div class="mkp-more"></div>
      </div>
      <div class="mkp-act"></div>
    </div>`);
    const cv = el.querySelector('canvas');
    const hover = (e) => { const r = cv.getBoundingClientRect(), L = this.layout; if (!L || !r.width) return; const x = (e.clientX - r.left) * (L.W / r.width); this.hovY = (e.clientY - r.top) * (L.H / r.height); this.hov = Math.max(0, Math.min(L.n, Math.round((x - L.padL) / (L.W - L.padL - L.padR) * L.n))); this.chart(); };
    cv.addEventListener('pointermove', hover); cv.addEventListener('pointerdown', hover);
    cv.addEventListener('pointerleave', () => { this.hov = null; this.chart(); });
    cv.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') { clearTimeout(this.tipT); this.tipT = setTimeout(() => { this.hov = null; this.chart(); }, 2600); } }); // Touch: Datum und Kurs kurz stehen lassen
    if (window.ResizeObserver) new ResizeObserver(() => this.chart()).observe(cv);
    return el;
  }
  render() {
    const el = this.pg; if (!el) return;
    const g = this.g, s = g.s, ui = this.ui, c = this.coin(), p = g.price(c.id), p7 = g.price(c.id, s.day - 7);
    // Bei Bitcoin allein bleibt der ausgeschriebene Name sichtbar.
    const list = this.coins(), cbox = el.querySelector('.mkp-coins'); cbox.innerHTML = '';
    const badge = k => k.id === 'BTC' ? `<i aria-hidden="true">${icon('btc', 16)}</i>` :
      `<i style="--coin-mark:${k.color}" aria-hidden="true">${esc(k.id[0])}</i>`;
    if (list.length > 1) for (const k of list) {
      const b = h(`<button class="mkp-pill ${k.id === c.id ? 'on' : ''}" aria-pressed="${k.id === c.id}">${badge(k)}${esc(k.id)}</button>`);
      b.onclick = () => { ui.marketCoin = k.id; if (ui.trade) ui.trade.open = false; this.hov = null; this.render(); cbox.querySelector('.on')?.focus({ preventScroll: true }); };
      cbox.append(b);
    } else cbox.append(h(`<div class="mkp-name">${badge(c)}${esc(c.name)}</div>`));
    // Kurs
    el.querySelector('.mkp-px').textContent = fmtUSD(p);
    const ch = p7 > 0 ? (p / p7 - 1) * 100 : null, che = el.querySelector('.mkp-ch');
    che.className = `mkp-ch ${ch == null ? '' : ch >= 0 ? 'up' : 'down'}`; che.innerHTML = ch == null ? '' : `${pct(ch)}<span>in 7 Tagen</span>`;
    // Bestand und Ertrag (immer als Coins gekennzeichnet)
    const hd = this.hold(c.id), r = coinRate(g, c.id), who = r.devices > 1 ? 'Deine Rechner schürfen' : 'Dein PC schürft';
    const coldTxt = hd.cold > 0 ? ` · ${fmtCoin(hd.cold)} in der Cold-Wallet` : ''; // auch ohne freigeschaltete Cold-Wallet (alte Stände): sonst fehlen die Coins scheinbar
    const limTxt = hd.lim > 0 ? ` · davon ${fmtCoin(hd.lim)} in Limit-Order` : '', hasTxt = `${approx(hd.total * p)}${coldTxt}${limTxt}`;
    const coinIcon = c.id === 'BTC' ? icon('btc', 18) : '';
    el.querySelector('.mkp-facts').innerHTML = `<div class="mkp-fact card value-tile" title="${esc(hasTxt)}"><span class="eyebrow">Du hast</span><b class="number coin-value">${coinIcon}${fmtCoin(hd.total)} ${c.id}</b><small>${hasTxt}</small></div>`
      + `<div class="mkp-fact card value-tile"><span class="eyebrow">${who}</span><b class="number${r.perDay > 0 ? ' coin-value' : ''}">${r.perDay > 0 ? `${coinIcon}≈ ${fmtCoin(r.perDay)} ${c.id}/Tag` : 'gerade nichts'}</b><small>${r.perDay > 0 ? `(${approx(r.perDay * p)})` : c.id === 'BTC' ? 'Läuft er? Schau mal nach.' : `Kein Gerät rechnet an ${esc(c.id)}`}</small></div>`;
    if (this.bankOk()) {
      const owed = g.owed(), amount = owed > 0 ? owed : g.billEstimate(), missing = amount - s.cash;
      const days = g.nextBillDay() - s.day;
      const when = days <= 0 ? 'heute' : days === 1 ? 'morgen' : `in ${days} Tagen`;
      const shortage = missing > 0 ? `<em class="mkp-loss">fehlen ~${money(missing)}</em>` : '';
      el.querySelector('.mkp-facts').append(h(`<div class="mkp-fact card value-tile mkp-bill${owed > 0 ? ' mkp-loss' : ''}">
        <span class="eyebrow">${owed > 0 ? 'Offene Rechnung' : 'Nächste Abrechnung'}</span>
        <b class="number">${owed > 0 ? '' : '~'}${fmtUSD(amount)}</b>
        <small>${owed > 0 ? '' : when} ${shortage}</small>
      </div>`));
    }
    this.renderAct(); this.renderMore();
    // Ab einem Jahr Spielzeit ist auch der Jahreszeitraum verfügbar.
    const rng = el.querySelector('.mkp-rng'), opts = [[MONTH, '30 Tage'], ...(s.day - START_DAY > YEAR ? [[YEAR, '1 Jahr']] : []), [ALL, T`Gesamt`]];
    if (!opts.some(([d]) => d === ui.range)) ui.range = MONTH;
    rng.innerHTML = ''; for (const [d, l] of opts) { const b = h(`<button class="${ui.range === d ? 'on' : ''}" data-range="${d === ALL ? 'all' : d}" aria-pressed="${ui.range === d}">${l}</button>`); b.onclick = () => { ui.range = d; this.hov = null; this.render(); rng.querySelector('.on')?.focus({ preventScroll: true }); }; rng.append(b); }
    this.chart();
  }
  // Handelsknöpfe und Betragsauswahl teilen sich die feste Aktionszeile.
  renderAct() {
    const el = this.pg; if (!el) return;
    const g = this.g, s = g.s, ui = this.ui, c = this.coin(), p = g.price(c.id), box = el.querySelector('.mkp-act');
    const hd = this.hold(c.id), sellV = hd.ex * p * (1 - this.fee()), canSell = sellV >= 0.01 && (c.id !== 'BTC' || ui.sellWorth?.() !== false), canBuy = g.has('buycoins') && s.cash >= 0.01 && p > 0, canLim = canSell && this.limitOk();
    const canLimitBuy = canBuy && g.knows('limitkauf');
    const ok = { sell: canSell, buy: canBuy, limit: canLim, limitbuy: canLimitBuy }, trade = ui.trade?.open && ok[ui.trade.mode] ? ui.trade : null;
    box.innerHTML = ''; box.className = 'mkp-act';
    if (this.where && ui.auftragSchritt?.id === 'sell') ui.auftragAktualisieren();
    if (trade) {
      const mode = trade.mode, k = this.k[mode], chips = (key, list, cur) => `<div class="mkp-chips" data-g="${key}">${list.map(([v, l]) => `<button data-v="${v}" class="chip ${v === cur ? 'on' : ''}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`;
      const AM = [[0.25, '25 %'], [0.5, '50 %'], [1, 'Alles']];
      let q, prev, go;
      if (mode === 'buy') { const usd = Math.max(0, s.cash) * k, got = (usd * (1 - this.fee())) / p; q = `<span>Wie viel kaufen?</span>${chips('k', AM, k)}`; prev = `<b>≈ ${fmtCoin(got)} ${c.id} <i>nach Gebühr</i></b><small>für ${money(usd)} · ${this.feeTxt(false, usd)}</small>`; go = 'Kaufen'; }
      else if (mode === 'limit' || mode === 'limitbuy') {
        const buy = mode === 'limitbuy', offset = buy ? this.down : this.up, lp = this.limitPrice(p, offset);
        const steps = [5, 10, 25].map(pc => [(buy ? -pc : pc) / 100, `${buy ? '−' : '+'}${pc} %`]);
        q = `<span>Wie viel?</span>${chips('k', AM, k)}<span>ab Kurs</span>${chips('price', steps, offset)}`;
        const n = buy ? s.cash * k / lp : hd.ex * k;
        prev = buy
          ? `<b>≈ ${fmtCoin(n)} ${c.id}</b><small>sobald ${c.id} ${fmtUSD(lp)} erreicht · Gebühr ${this.feePct(true)}</small>`
          : `<b>${approx(n * lp * (1 - this.fee(true)))} <i>nach Gebühr</i></b><small>${fmtCoin(n)} ${c.id}, sobald ${c.id} ${fmtUSD(lp)} erreicht · ${this.feeTxt(true, n * lp)}</small>`;
        go = 'Auftrag setzen'; box.classList.add('mkp-lim');
      }
      else { const n = hd.ex * k, usd = n * p * (1 - this.fee()); q = `<span>Wie viel verkaufen?</span>${chips('k', AM, k)}`; prev = `<b>${approx(usd)} <i>nach Gebühr</i></b><small>für ${fmtCoin(n)} ${c.id} · ${this.feeTxt(false, n * p)}</small>`; go = 'Verkaufen'; }
      box.classList.add('mkp-pick');
      box.innerHTML = `<div class="mkp-q">${q}</div><div class="mkp-prev">${prev}</div><div class="mkp-go"><button class="btn mkp-no">Zurück</button><button class="btn primary mkp-ok ${isBuy(mode) ? 'buy' : 'sell'}">${go}</button></div>`;
      box.querySelectorAll('.mkp-chips button').forEach((b) => (b.onclick = () => {
        const value = +b.dataset.v;
        const group = b.parentNode.dataset.g;
        if (group === 'k') { this.k[mode] = value; trade.gewaehlt = true; }
        else if (mode === 'limitbuy') this.down = value;
        else this.up = value;
        this.renderAct();
        box.querySelector(`[data-g="${group}"] .on`)?.focus({ preventScroll: true });
      }));
      box.querySelector('.mkp-ok').onclick = () => this.confirm();
      box.querySelector('.mkp-no').onclick = () => this.closePicker();
      return;
    }
    if (!canSell && hd.ex * p < 0.01 && hd.cold * p >= 0.01) { // Coins nur in der Cold-Wallet: Hinweis mit dem einen Knopf, der weiterhilft (Kaufen bleibt daneben)
      box.classList.add('mkp-msg'); box.innerHTML = `${icon('uhr')}<p>Deine Coins liegen in der Cold-Wallet.</p>`;
      const b = h('<button class="btn mkp-big sell mkp-fetch">Auf die Börse holen</button>'); b.onclick = () => { g.transfer(c.id, false); this.render(); }; box.append(b);
    } else if (!canSell && !canBuy) { // nichts zu verkaufen: Hinweis statt grauer Knöpfe (vor dem ersten Verkauf auch, solange es sich nicht lohnt)
      const cr = coinRate(g, c.id), r = cr.perDay, cold = hd.cold * p >= 0.01, who = cr.devices > 1 ? 'Deine Rechner schürfen' : 'Dein PC schürft';
      const t = cold ? 'Deine Coins liegen in der Cold-Wallet. Hol sie auf die Börse, dann kannst du verkaufen.'
        : hd.lim * p >= 0.01 ? 'Deine Coins stecken in der Limit-Order. Streichen kannst du sie unten.'
        : r > 0 ? (s.stats.sold > 0 ? `Alles verkauft. ${who} weiter.` : (g.has('speed2') ? T`Mit ${kbd('speed')} spulst du bis zum Verkauf vor.` : T`Nach deiner Bestellung kannst du mit ${kbd('speed')} vorspulen.`))
          : c.id === 'BTC' ? 'Noch keine Bitcoin da. Sobald dein PC schürft, landen sie hier.' : `Noch kein ${esc(c.name)} da.`;
      box.classList.add('mkp-msg'); box.innerHTML = `${icon('uhr')}<p>${t}</p>`; return;
    }
    if (canSell) { const b = h(`<button class="btn mkp-big sell">${icon('verkauf')}<span>Verkaufen</span></button>`); b.onclick = () => this.openPicker('sell'); box.append(b); }
    if (canBuy) { const b = h(`<button class="btn mkp-big buy">${icon('kauf')}<span>Kaufen</span></button>`); b.onclick = () => this.openPicker('buy'); box.append(b); }
    if (canLim || canLimitBuy) {
      const limits = h('<div class="mkp-limit-actions"></div>');
      if (canLim) { const b = h(`<button class="btn small mkp-big lim">${icon('uhr', 16)}<span>Limit-Order</span></button>`); b.onclick = () => this.openPicker('limit'); limits.append(b); }
      if (canLimitBuy) { const b = h(`<button class="btn small mkp-big buy limitbuy">${icon('uhr', 16)}<span>Limit-Kauf</span></button>`); b.onclick = () => this.openPicker('limitbuy'); limits.append(b); }
      box.append(limits);
    }
  }
  // Freigeschaltete Extras: Cold-Wallet, Auto-Verkauf, Limit-Orders – je eine kurze Zeile mit Tooltip, zwei nebeneinander (market.css)
  renderMore() {
    const el = this.pg, g = this.g, s = g.s, ui = this.ui, c = this.coin(), box = el.querySelector('.mkp-more');
    const oldLog = box.querySelector('.mkp-log'), open = oldLog?.open && oldLog.dataset.coin === c.id;
    const focused = box.contains(document.activeElement);
    box.innerHTML = '';
    const cw = s.wallet[c.id] || { ex: 0, cold: 0 }, coldOn = g.has('cold'), onlyCold = cw.cold > 0 && this.hold(c.id).ex * (g.price(c.id) || 0) < 0.01; // nur in der Cold-Wallet: den Knopf zeigt schon der Hinweis oben (renderAct)
    const opt = (html, tip, parent = box) => {
      const row = h(`<div class="mkp-opt" title="${esc(tip)}">${html}</div>`);
      row.querySelector('button')?.classList.add('btn', 'small');
      parent.append(row); return row;
    };
    if (coldOn || (cw.cold > 0 && !onlyCold)) { // vor dem Freischalten nur, wenn dort schon Coins liegen – dann nur zum Zurückholen
      const w = cw, toEx = !coldOn || (w.cold > 0 && w.ex <= 0);
      const row = opt(`<span>Cold-Wallet: <b>${fmtCoin(w.cold)} ${c.id}</b></span>${onlyCold ? '' : `<button>${toEx ? 'Auf die Börse holen' : 'Einlagern'}</button>`}`, 'Offline gelagert: Da kommt keine Börsenpleite ran. Zum Verkaufen erst zurück auf die Börse holen.');
      const tb = row.querySelector('button'); if (tb) tb.onclick = () => { if (c.id === 'BTC' && !toEx) { const pd = this.hold('BTC').pend; if (pd > 0 && !s.payoutCold) g.creditPending('BTC', pd); } g.transfer(c.id, !toEx); this.render(); };
      if (coldOn) { const r2 = opt(`<label><input type="checkbox" ${s.payoutCold ? 'checked' : ''}/>Neue Coins gleich in die Cold-Wallet</label>`, 'Frisch Geschürftes landet direkt in der Cold-Wallet statt auf der Börse.'); r2.querySelector('input').onchange = (e) => { s.payoutCold = e.target.checked; this.render(); }; }
    }
    if (g.has('autosell')) {
      const v = Math.round((s.autoSell[c.id] || 0) * 100);
      const row = opt(`<span>Vom Geschürften gleich verkaufen: <b class="v">${v} %</b></span><input type="range" min="0" max="100" step="5" value="${v}"/>${this.coins().length > 1 ? '<button>Für alle Coins</button>' : ''}`, `So viel von jedem frisch geschürften Coin wird sofort zu Geld (${this.feePct()} Gebühr). Der Rest bleibt liegen.`);
      row.classList.add('mkp-autosell');
      const rg = row.querySelector('input');
      rg.oninput = (e) => { s.autoSell[c.id] = e.target.value / 100; row.querySelector('.v').textContent = `${e.target.value} %`; ui.rate = 0; };
      rg.onchange = () => { if ((v > 0) !== (s.autoSell[c.id] > 0)) this.renderMore(); }; // Schalter „nur über dem 7-Tage-Schnitt“ erst, wenn auch verkauft wird
      const all = row.querySelector('button'); if (all) { all.title = 'Diesen Anteil für alle Coins übernehmen'; all.onclick = () => { for (const k of COINS) s.autoSell[k.id] = s.autoSell[c.id]; ui.toast('Für alle Coins übernommen', 'good', 1500); }; }
      if (this.limitOk() && !s.payoutCold && v > 0) { // mit „Neue Coins gleich in die Cold-Wallet“ wirkt der Schalter nicht (Game.limitMode) – dann gar nicht zeigen
        const lc = opt(`<label><input type="checkbox" ${s.autoLimit ? 'checked' : ''}/>Nur über dem 7-Tage-Schnitt verkaufen</label>`, 'Der Auto-Verkauf wartet, bis der Kurs über dem Schnitt der letzten 7 Tage liegt.');
        lc.classList.add('mkp-autosell');
        lc.querySelector('input').onchange = (e) => { s.autoLimit = e.target.checked; ui.toast(s.autoLimit ? 'Auto-Verkauf wartet jetzt auf gute Kurse.' : 'Auto-Verkauf verkauft wieder sofort.', 'info', 2500); };
      }
    }
    const log = h(`<details class="mkp-log" data-coin="${c.id}" ${open ? 'open' : ''}><summary class="list-row">${icon('logbuch', 18)}<span>${T`Verlauf`}</span></summary></details>`);
    for (const l of this.limitOk() ? (s.limits || []).filter((x) => x.coin === c.id) : []) {
      const row = opt(`<span>Limit-Order: <b>${fmtCoin(l.n)} ${c.id} ab ${fmtUSD(l.p)}</b></span><button>Streichen</button>`, `Wird von selbst verkauft, sobald der Kurs ${fmtUSD(l.p)} erreicht (${this.feePct(true)} Gebühr). Bis dahin liegen die Coins reserviert auf der Börse.`, log);
      row.querySelector('button').onclick = () => { g.limitCancel(l.id); this.render(); };
    }
    const order = g.knows('limitkauf') && s.limitBuys?.[c.id];
    if (order) {
      const row = opt(`<span>Limit-Kauf: <b>${money(order.usd)} in ${c.id} ab ${fmtUSD(order.p)}</b></span><button>Streichen</button>`, 'Das Geld bleibt verfügbar. Ein neuer Limit-Kauf für diesen Coin ersetzt den offenen Auftrag.', log);
      row.querySelector('button').onclick = () => { g.limitBuyCancel(c.id); this.render(); };
    }
    const recent = (s.trades || []).filter(t => t.coin === c.id).slice(-5).reverse();
    if (recent.length) {
      const history = h('<section class="mkp-history"><h3 class="eyebrow">Letzte Trades</h3></section>');
      const price = g.price(c.id);
      for (const t of recent) {
        const buy = isBuy(t.side), label = t.side === 'limitbuy' ? 'Limit-Kauf' : buy ? 'Gekauft' : t.side === 'limit' ? 'Limit' : 'Verkauft';
        const change = t.p > 0 ? (price / t.p - 1) * 100 : null;
        const benefit = buy ? change : -change;
        const trend = change == null ? '–' : change === 0 ? '0 %' : pct(change);
        history.append(h(`<div class="mkp-trade list-row">
          <time>${fmtDate(t.d)}</time><strong>${label}</strong>
          <span>${fmtCoin(t.n)} ${c.id} zu ${fmtUSD(t.p)}</span>
          <b class="${buy ? 'mkp-loss' : 'mkp-gain'}">${buy ? '−' : '+'}${money(t.usd)}</b>
          <span class="mkp-trend ${benefit > 0 ? 'mkp-gain' : benefit < 0 ? 'mkp-loss' : ''}">seitdem ${trend}</span>
        </div>`));
      }
      log.append(history);
    }
    if (log.childElementCount > 1) box.prepend(log);
    box.classList.toggle('hidden', !box.children.length);
    if (focused) (box.querySelector('summary, input, button') || this.el?.querySelector('.mkb-tab.on'))?.focus({ preventScroll: true });
  }
  // Limit-Orders gibt es nur mit der Fähigkeit (sim/skills.js); Zielkurs = heutiger Kurs + 5/10/25 %, gerundet
  limitOk() { return !!this.g.knows?.('limit') && typeof this.g.limitAdd === 'function'; }
  limitPrice(p, offset = this.up) { const v = p * (1 + offset), e = Math.pow(10, Math.floor(Math.log10(v)) - 2); return (offset < 0 ? Math.floor(v / e) : Math.ceil(v / e)) * e; }
  openPicker(mode) {
    this.ui.trade = { mode, open: true }; this.renderAct();
    this.pg?.querySelector('.mkp-chips[data-g="k"] .on')?.focus({ preventScroll: true });
  }
  closePicker(silent = false) {
    const trade = this.ui.trade;
    if (trade) trade.open = false;
    if (silent) return;
    this.renderAct();
    this.focusTrade(trade?.mode);
  }
  focusTrade(mode) {
    const cls = { buy: '.buy:not(.limitbuy)', sell: '.sell', limit: '.lim', limitbuy: '.limitbuy' }[mode];
    const target = cls && this.pg?.querySelector(`.mkp-big${cls}`);
    (target || this.el?.querySelector('.mkb-tab.on'))?.focus({ preventScroll: true });
  }
  confirm() {
    const g = this.g, s = g.s, ui = this.ui, T = ui.trade, c = this.coin(); if (!T) return;
    const k = this.k[T.mode], before = this.hold(c.id).total;
    if (T.mode === 'sell' || T.mode === 'limit') {
      const pd = this.hold(c.id).pend; if (c.id === 'BTC' && pd > 0 && !s.payoutCold) g.creditPending('BTC', pd); // heute Geschürftes mitverkaufen
      const n = s.wallet[c.id].ex * k;
      if (T.mode === 'limit') { const lp = this.limitPrice(g.price(c.id)); if (!g.limitAdd(c.id, n, lp)) { ui.toast('Der Auftrag ging nicht durch.', 'bad', 2500); return; } ui.toast(`Limit-Order: ${fmtCoin(n)} ${c.id}, sobald der Kurs ${fmtUSD(lp)} erreicht`, 'good', 3600); }
      else { const u = g.sell(c.id, k); if (!u) return; ui.audio?.cash?.(); ui.flashCash?.(u); ui.toast(`${fmtCoin(n)} ${c.id} verkauft · +${money(u)}`, 'good', 3200); }
    } else if (T.mode === 'limitbuy') {
      const usd = s.cash * k, lp = this.limitPrice(g.price(c.id), this.down);
      if (!g.limitBuyAdd(c.id, usd, lp)) { ui.toast('Der Auftrag ging nicht durch.', 'bad', 2500); return; }
      ui.toast(`Limit-Kauf: ${money(usd)} in ${c.id} ab ${fmtUSD(lp)}`, 'good', 3600);
    } else {
      const fee = this.fee(), usd = Math.max(0, s.cash) * k, u = g.buy(c.id, k >= 1 ? s.cash : usd); if (!u) { ui.toast('Kauf ging nicht.', 'bad'); return; }
      ui.audio?.cash?.(); ui.flashCash?.(-u); ui.toast(`${fmtCoin((u * (1 - fee)) / g.price(c.id))} ${c.id} gekauft · −${money(u)}`, 'good', 3200);
    }
    T.open = false; ui.top?.(); ui.liveWallet?.(); this.render();
    if (T.mode === 'limit' || T.mode === 'limitbuy') {
      const log = this.pg.querySelector('.mkp-log');
      if (log) { log.open = true; log.scrollIntoView({ block: 'nearest' }); }
    } else if (!document.body.classList.contains('lowfx') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const value = this.pg.querySelector('.mkp-fact b'), after = this.hold(c.id).total;
      value.classList.add(T.mode === 'buy' ? 'mkp-count-up' : 'mkp-count-down');
      const start = performance.now();
      const step = now => {
        if (!this.open || !value.isConnected) return;
        const progress = Math.min(1, (now - start) / 300);
        value.lastChild.nodeValue = `${fmtCoin(before + (after - before) * progress)} ${c.id}`;
        if (progress < 1) requestAnimationFrame(step);
      };
      step(start);
    }
    this.focusTrade(T.mode);
  }

  // ---------- Chart: echte Tageskurse bis heute ----------
  // Pro Pixelspalte alle Tage: Eröffnung, Tief, Hoch, Schluss – so gehen echte Spitzen auch bei „Gesamt“ nicht verloren.
  chart() {
    const cv = this.pg?.querySelector('canvas'); if (!cv || !cv.isConnected) return;
    const W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return;
    const g = this.g, s = g.s, c = this.coin(), range = this.ui.range || MONTH, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const style = getComputedStyle(cv), token = name => style.getPropertyValue(name).trim();
    const coin = token('--coin'), line = token('--line'), well = token('--well'), dim = token('--dim');
    const up = token('--money-plus'), down = token('--money-minus');
    const fs = parseFloat(style.fontSize), small = fs, font = token('--font-ui');
    const d1 = s.day, d0 = Math.max(c.start, DATA0, range >= ALL ? 0 : d1 - range);
    const tip = this.pg.querySelector('.mkp-tip');
    if (d1 - d0 < 2) { this.layout = null; tip.classList.add('hidden'); ctx.fillStyle = dim; ctx.font = `600 ${fs}px ${font}`; ctx.textAlign = 'center'; ctx.fillText('Noch keine Kursdaten', W / 2, H / 2); return; }
    const N = d1 - d0, n = Math.max(2, Math.min(N, Math.round(W / 2)));
    const ck = `${c.id}|${d0}|${d1}|${n}`, same = this.colKey === ck && this.colS === s, cols = same ? this.cols : []; let a = d0; // Spalten nur neu, wenn sich Spielstand, Coin, Zeitraum oder Breite ändern (Hover zeichnet oft)
    if (!same) for (let i = 0; i <= n; i++) {
      const b = i === n ? d1 : Math.max(a, Math.floor(d0 + (N * (i + 0.5)) / n)); let o = null, lo = null, hi = null, cl = null;
      for (let d = a; d <= b; d++) { const v = g.price(c.id, d); if (!(v > 0)) continue; const q = [d, v]; if (!o) o = q; if (!lo || v < lo[1]) lo = q; if (!hi || v > hi[1]) hi = q; cl = q; }
      cols.push(o ? { o, lo, hi, c: cl } : null); a = b + 1;
    }
    this.colKey = ck; this.colS = s; this.cols = cols;
    const vals = []; for (const k of cols) if (k) vals.push(k.lo[1], k.hi[1]); if (!vals.length) return;
    const lims = (s.limits || []).filter((l) => l.coin === c.id && l.p > 0); // eigene Limit-Orders: gestrichelte Linie, also im Bild
    const buyOrder = g.knows('limitkauf') && s.limitBuys?.[c.id];
    if (buyOrder) lims.push(buyOrder);
    const vmin = Math.min(...vals, buyOrder ? buyOrder.p : Infinity), vmax = Math.max(...vals, ...lims.map((l) => l.p)), log = vmax / vmin > 30;
    const tf = (v) => (log ? Math.log10(Math.max(v, vmin)) : v);
    let lo = tf(vmin), hi = tf(vmax), ticks = [];
    if (log) { for (let e = Math.ceil(lo - 1e-9); e <= Math.floor(hi + 1e-9); e++) ticks.push(e); if (ticks.length < 3) for (let e = Math.floor(lo); e <= Math.ceil(hi); e++) for (const m of [2, 5]) { const t = e + Math.log10(m); if (t > lo && t < hi) ticks.push(t); } ticks.sort((x, y) => x - y); const pad = (hi - lo) * 0.08 || 0.1; lo -= pad; hi += pad; }
    else { const span = hi - lo || hi * 0.1 || 1, raw = span / 4, mag = Math.pow(10, Math.floor(Math.log10(raw))), st = [1, 2, 2.5, 5, 10].map((q) => q * mag).find((q) => q >= raw); lo = Math.max(0, lo - span * 0.08); hi += span * 0.08; for (let i = Math.ceil(lo / st); i * st <= hi; i++) ticks.push(+(i * st).toPrecision(12)); this.step = st; }
    ctx.font = `600 ${small}px ${font}`;
    const padT = Math.round(fs * 3.8), padB = Math.round(fs * 1.9), padL = parseFloat(token('--sp-3'));
    const yT = (t) => padT + (1 - (t - lo) / (hi - lo || 1)) * (H - padT - padB);
    { // Beschriftungen nie übereinander (log. Skala, z. B. DOGE: 0,1 $ und 0,05 $): Zehnerpotenzen zuerst, Zwischenwerte nur mit Abstand
      const gap = small * 1.5, pri = (t) => (log && Math.abs(t - Math.round(t)) > 1e-9 ? 1 : 0), keep = [];
      for (const t of [...ticks].sort((x, y) => pri(x) - pri(y) || x - y)) if (keep.every((q) => Math.abs(yT(q) - yT(t)) >= gap)) keep.push(t);
      ticks = keep.sort((x, y) => x - y);
    }
    // Achsenbeschriftung: so viele Nachkommastellen, wie der Abstand der Linien braucht (log: wie der Wert)
    const decOf = (x) => { const e = Math.floor(Math.log10(x) + 1e-9), m = x / Math.pow(10, e); return Math.max(0, -e + (Math.abs(m - 2.5) < 1e-6 ? 1 : 0)); };
    const lab = (t) => { const v = log ? Math.pow(10, t) : t; if (v >= 1e6) return fmtUSD(v); const dec = Math.min(6, log ? (v >= 1 ? 0 : decOf(v)) : decOf(this.step)); return `${v.toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec })} $`; };
    const padR = Math.round(Math.max(...ticks.map((t) => ctx.measureText(lab(t)).width), 30) + fs * 1.1), PW = W - padL - padR;
    const X = (i) => padL + (i / n) * PW, XD = (d) => padL + ((d - d0) / N) * PW, Y = (v) => yT(tf(v));
    const trades = (s.trades || []).filter(t => t.coin === c.id && t.d >= d0 && t.d <= d1 && t.p > 0)
      .map(t => ({ x: XD(t.d), y: Y(t.p), side: t.side, d: t.d }));
    const halvings = c.id === 'BTC' ? HALVINGS.filter(d => d >= d0 && d <= d1).map(d => ({ x: XD(d), d })) : [];
    this.layout = { n, W, H, padL, padR, cols, marks: trades, halvings };
    // Raster und Achsen
    ctx.lineWidth = 1; ctx.strokeStyle = line; ctx.fillStyle = dim; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (const t of ticks) { const y = Math.round(yT(t)) + 0.5; ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR + fs * 0.3, y); ctx.stroke(); ctx.fillText(lab(t), W - padR + fs * 0.6, y); }
    ctx.textBaseline = 'alphabetic'; const by = H - fs * 0.45, hw = ctx.measureText('heute').width, right = X(n) - hw - fs * 0.7;
    // Zeitachse: über ein Jahr Jahresstriche („2011 · 2012 …“), bei 1 Jahr Monate, sonst Anfang und „heute“
    const marks = [];
    if (N > 400) {
      const y0 = dDate(d0).getUTCFullYear(), y1 = dDate(d1).getUTCFullYear(), py = (365.25 / N) * PW, lw = ctx.measureText('2018').width + fs * 0.9, k = [1, 2, 5, 10].find((q) => q * py >= lw) || 20;
      for (let y = y0 + 1; y <= y1; y++) marks.push([Date.UTC(y, 0, 1) / 86400000, y % k === 0 ? String(y) : '']);
    } else if (N > 60) {
      const t0 = dDate(d0), pm = (30.4 / N) * PW, lw = ctx.measureText('Sep.').width + fs * 0.8, k = [1, 2, 3, 6].find((q) => q * pm >= lw) || 12;
      for (let y = t0.getUTCFullYear(), m = t0.getUTCMonth() + 1; ; m++) { if (m > 11) { m = 0; y++; } const d = Date.UTC(y, m, 1) / 86400000; if (d > d1) break; marks.push([d, m % k === 0 ? (m === 0 ? String(y) : MON[m]) : '']); }
    }
    if (marks.length) {
      let lastR = -Infinity; ctx.textAlign = 'center';
      for (const [d, l] of marks) {
        const x = Math.round(XD(d)) + 0.5; if (x < padL || x > X(n)) continue;
        ctx.beginPath(); ctx.moveTo(x, padT - fs * 0.2); ctx.lineTo(x, H - padB + (l ? fs * 0.3 : 0)); ctx.stroke();
        if (!l) continue; const w = ctx.measureText(l).width; if (x - w / 2 < padL || x + w / 2 > right || x - w / 2 < lastR + fs * 0.4) continue;
        ctx.fillText(l, x, by); lastR = x + w / 2;
      }
    } else { ctx.textAlign = 'left'; ctx.fillText(axisDate(d0, N > 200), padL, by); }
    ctx.textAlign = 'right'; ctx.fillText('heute', X(n), by);
    if (log) ctx.fillText('log. Skala', W - padR - fs * 0.4, padT - fs * 0.5);
    for (const { x } of halvings) {
      ctx.strokeStyle = dim; ctx.setLineDash([2, 5]); ctx.beginPath();
      ctx.moveTo(x, padT + small + 3); ctx.lineTo(x, H - padB); ctx.stroke(); ctx.setLineDash([]);
      ctx.textAlign = 'left'; ctx.fillStyle = dim;
      ctx.fillText('Halving', Math.max(padL, Math.min(x + 3, X(n) - ctx.measureText('Halving').width)), padT + small);
    }
    // Fläche und Linie: je Spalte Eröffnung → Tief/Hoch (in der Reihenfolge der Tage) → Schluss
    const seq = (k) => { const q = [k.o, ...(k.lo[0] <= k.hi[0] ? [k.lo, k.hi] : [k.hi, k.lo]), k.c], out = []; for (const p of q) if (!out.length || out[out.length - 1][0] !== p[0]) out.push(p); return out; };
    const path = () => { ctx.beginPath(); let st = false; cols.forEach((k, i) => { if (!k) return; const x = X(i); for (const [, v] of seq(k)) { const y = Y(v); if (st) ctx.lineTo(x, y); else { ctx.moveTo(x, y); st = true; } } }); };
    const first = cols.findIndex((k) => k);
    path(); ctx.lineTo(X(n), H - padB); ctx.lineTo(X(first), H - padB); ctx.closePath();
    ctx.fillStyle = coin; ctx.globalAlpha = 0.08; ctx.fill(); ctx.globalAlpha = 1;
    path(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = 2; ctx.strokeStyle = coin; ctx.stroke();
    // eigene Limit-Orders: gestrichelte Linie mit kleinem Etikett
    for (const l of lims) {
      const y = Math.round(Y(l.p)) + 0.5; if (y < padT - fs || y > H - padB) continue;
      const color = token('--text2');
      ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR + fs * 0.3, y); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = color; ctx.textAlign = 'right'; ctx.textBaseline = y - fs * 1.1 < padT ? 'top' : 'bottom'; ctx.fillText(`${l === buyOrder ? 'Limit-Kauf' : 'Limit'} ${fmtUSD(l.p)}`, W - padR - fs * 0.4, y + (ctx.textBaseline === 'top' ? 3 : -3)); ctx.textBaseline = 'alphabetic';
    }
    // Marke „heute“
    const lv = cols[n]?.c[1] ?? g.price(c.id, d1);
    ctx.beginPath(); ctx.arc(X(n), Y(lv), 4, 0, Math.PI * 2); ctx.fillStyle = coin; ctx.fill();
    for (const { x, y, side } of trades) {
      const buy = isBuy(side), r = fs * 0.34, base = y + (buy ? 1 : -1) * r * 1.8;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(Math.max(0, x - r), base); ctx.lineTo(x + r, base); ctx.closePath();
      ctx.fillStyle = buy ? down : up; ctx.fill();
      ctx.strokeStyle = well; ctx.lineWidth = 1; ctx.stroke();
    }
    // Hover / Touch: echter Tageswert – in breiten Spalten der Tag, dessen Kurs dem Zeiger am nächsten ist (oben das Hoch, unten das Tief)
    const i = this.hov, k = i == null ? null : cols[i];
    if (!k) { tip.classList.add('hidden'); return; }
    const hy = this.hovY, cand = seq(k);
    const [d, v] = hy == null ? k.hi : cand.reduce((best, p) => (Math.abs(Y(p[1]) - hy) < Math.abs(Y(best[1]) - hy) ? p : best), cand[0]);
    const x = X(i), y = Y(v);
    ctx.strokeStyle = token('--line-strong'); ctx.lineWidth = 1; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, padT - fs * 0.4); ctx.lineTo(Math.round(x) + 0.5, H - padB); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fillStyle = well; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = coin; ctx.stroke();
    tip.innerHTML = `<b>${fmtUSD(v)}</b><span>${d === s.day ? 'heute' : fmtDate(d)}</span>`; tip.classList.remove('hidden');
    const tw = tip.offsetWidth, th = tip.offsetHeight, sx = cv.offsetLeft + x * (cv.offsetWidth / W), sy = cv.offsetTop + y * (cv.offsetHeight / H);
    tip.style.left = `${Math.round(Math.max(cv.offsetLeft, Math.min(cv.offsetLeft + cv.offsetWidth - padR * (cv.offsetWidth / W) - tw, sx - tw / 2)))}px`;
    tip.style.top = `${Math.round(sy - th - fs * 0.8 < cv.offsetTop ? sy + fs * 0.9 : sy - th - fs * 0.8)}px`;
  }
}
