import { FACILITY } from '../data/world.js';
import { fmtUSD, fmtNum, fmtDate } from '../sim/game.js';
import { EVENT } from '../data/events.js';
import { CONTACTS, FEE_TIERS, FAMILY_CONTACTS } from '../data/contacts.js';
import { BILL_STAGE, billText, monthName, PAPA_HELP, siteIn } from '../data/bills.js';
import { ChatView, unreadChats, chatAvatar, deadline, logEventChat } from './chat.js';
import { keyHtml as KH, kbd } from '../keys.js';

import { T } from '../i18n/index.js';
import { icon } from './icons.js';

const $ = (s) => document.querySelector(s);
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Toasts kurz halten: erster Satz, höchstens ~80 Zeichen (die ganze Nachricht steht im Handy)
const brief = (t, n = 80) => { t = String(t || '').replace(/\s+/g, ' ').trim(); const m = t.match(/^.{12,}?[.!?…](?=\s|$)/); if (m && m[0].length <= n) return m[0]; if (t.length <= n) return t; const c = t.slice(0, n); return c.slice(0, Math.max(30, c.lastIndexOf(' '))).replace(/[\s,–-]+$/, '') + ' …'; };
export const LOCK_SVG = icon('schloss', 14, 'lock-ic');
export const PHONE_SVG = icon('handy', 15, 'ph-ic');
export { faceSvg } from './chat.js';

export const NACHRICHTEN_METHODS = {
  chatAvatar,
  showMsg(m) {
    const s = this.g.s;
    if (m.open && (s.ev?.open !== m.open || m.open.seen)) return;
    if (!m.open && m.id && !s.messages.some(x => x.id === m.id && !x.read)) return;
    if (this.anyPanelOpen() || this.w.focus || this.w.empire || this.mk?.where || this.paused || this.sleeping || this.mg || this.morningOff ||
        this.lvBusy || $('#lvup, #featcards .featcard:not(.lesson)') || (m.pc && $('#toasts .good'))) {
      if (!(this.msgQ ||= []).includes(m)) this.msgQ.push(m);
      return;
    }
    const label = m.pc ? T`Neue Nachricht am PC` : `<b>${esc(m.from)}:</b> ${esc(brief(m.text))} ${kbd(m.open ? 'goal' : 'phone')}`;
    if (m.pc) {
      const now = performance.now();
      if (this.pcMsgAt && now - this.pcMsgAt < 8000) return;
      this.pcMsgAt = now;
    }
    this.audio?.uhoh?.();
    this.toast(label, 'msg', 6000, m.from);
  },
  flushMsgs(base = 3000) {
    const q = this.msgQ || [], state = this.g.s;
    this.msgQ = [];
    q.forEach((m, i) => setTimeout(() => { if (this.g.s === state) this.showMsg(m); }, base + i * 2500));
  },
  onMessage(m) {
    this.mk?.onMessage?.();
    if (this.modalKind === 'phone' && this.phoneTab === 'msgs') this.phoneChat?.render();
    if (this.modalKind === 'phone') this.phoneBadge();
    if (this.modalKind === 'event') this.eventView?.render();
    this.dock(); this.keysHint(); this.w.screensDirty = true;
    this.lastMessage = m.id;
    if (m.quiet) return;
    if (!this.g.has('phone')) this.pcMsg(m);
    else this.showMsg(m);
  },
  pcMsg(m = {}) {
    this.w.screensDirty = true;
    this.showMsg({ ...m, pc: true });
  },
  eventChat(e, intro, label, reply, day, start) {
    logEventChat(this.g, e, intro, label, reply, day, start);
    this.refresh(); this.w.screensDirty = true;
  },
  chatRead() {
    this.dock(); this.keysHint(); this.goals(); this.w.screensDirty = true;
    if (this.modalKind === 'phone') this.phoneBadge();
  },
  phoneBadge() {
    const badge = $('#modal .ph-tabs [data-t="msgs"] .ph-n');
    if (badge) {
      const n = unreadChats(this.g.s);
      badge.hidden = !n; badge.textContent = n || '';
    }
  },
  phone(tab = null) {
    const g = this.g, prev = this.modalKind === 'phone' ? this.phoneTab : null;
    g.learned?.('phone');
    const tabs = ['msgs', ...(this.contactsOk() ? ['contacts'] : []), ...(this.kontoOk() ? ['konto'] : [])];
    const unread = unreadChats(g.s);
    tab ||= unread || g.s.ev?.open ? 'msgs' : this.phoneTab || 'msgs';
    if (!tabs.includes(tab)) tab = 'msgs';
    this.phoneTab = tab;
    const labels = { msgs: T`Nachrichten`, contacts: T`Kontakte`, konto: T`Konto` };
    const counts = { msgs: unread, contacts: CONTACTS.filter(c => g.contactMet(c.id) && !g.contactOn(c.id)).length, konto: g.owed?.() > 0 ? '!' : '' };
    const body = h(`<div class="ph-device"><i class="ph-speaker"></i><h2>${esc(labels[tab])}</h2><div class="phone"></div>
      <div class="ph-tabs tabs" role="tablist" aria-label="${T`Handy`}">${tabs.map(t => `<button role="tab" aria-selected="${tab === t}" class="tab ${tab === t ? 'on' : ''}" data-t="${t}">
        ${esc(labels[t])}<span class="ph-n ${t === 'konto' ? 'ph-warn' : ''}" ${counts[t] ? '' : 'hidden'}>${counts[t] || ''}</span><i class="tab-line"></i></button>`).join('')}</div></div>`);
    body.querySelectorAll('.ph-tabs button').forEach(b => { b.onclick = () => this.phone(b.dataset.t); });
    const ph = body.querySelector('.phone');
    if (tab === 'contacts') this.phoneContacts(ph);
    if (tab === 'konto') { g.learned?.('konto'); this.phoneKonto(ph); }
    if (tab === 'msgs') {
      this.phoneChat ||= new ChatView(g, { money: v => this.money(v), bill: () => this.billMsg(),
        onRead: () => this.chatRead(), onCall: id => this.callContact(id), eventChat: (...args) => this.eventChat(...args), onCash: () => this.audio?.cash?.() });
      if (prev !== 'msgs') this.phoneChat.who = null;
      ph.append(this.phoneChat.el);
    }
    this.openModal(body, 'ph-frame', 'phone');
    if (tab === 'msgs') this.phoneChat.render();
    this.dock();
  },
  // Mahnung im Handy: wie viel, bis wann, was sonst passiert – mit „Jetzt zahlen“ bzw. „Coins verkaufen“
  billMsg() {
    const g = this.g, s = g.s, o = s.bills?.open; if (!o) return null;
    const amt = g.owed(), st = Math.min(3, o.stage), where = siteIn(o.sites || []);
    const next = o.stage >= 3 ? `${where.charAt(0).toUpperCase() + where.slice(1)} bleibt der Strom aus, bis alles bezahlt ist.` : o.stage === 2 ? `Sonst wird ${where} der Strom abgestellt.` : `Sonst kommt die ${o.stage === 0 ? '2. Mahnung' : 'letzte Mahnung'} mit Gebühr.`;
    const card = h(`<div class="msg decide bill st${st}"><div class="fr">${esc((o.who || [])[0] || 'Rechnung')}<span>${esc(BILL_STAGE[st])}</span></div><div class="bl-amt"><b>${fmtUSD(amt)}</b> offen${o.stage >= 3 ? ' · Strom abgestellt' : ` · zahlen bis <b>${fmtDate(o.due)}</b>`}</div><div class="bl-next">${esc(next)}</div><div class="row"></div></div>`);
    const row = card.querySelector('.row'), done = () => { this.audio?.cash?.(); this.phone('msgs', null); };
    if (g.billPayable(amt)) { const b = h(`<button class="btn small primary">Jetzt zahlen · ${fmtUSD(amt)}</button>`); b.onclick = () => { if (g.payBills(false)) done(); }; row.append(b); }
    else if (g.billCoinOk()) { const base = Math.max(0, s.cash) + (g.exchangeValue?.() || 0), fk = 1 - (g.tradeFee?.() || 0), lim = (s.limits || []).reduce((v, l) => v + l.n * (g.price(l.coin) || 0) * fk, 0), useLim = lim > 0 && base < amt - 1e-6, cold = base + lim < amt - 1e-6; const b = h(`<button class="btn small primary">Coins verkaufen und zahlen${useLim && cold ? ' (Limit-Orders und Cold-Wallet)' : useLim ? ' (löst Limit-Orders auf)' : cold ? ' (auch aus der Cold-Wallet)' : ''}</button>`); b.onclick = () => { if (g.payBills(true)) done(); }; row.append(b); }
    if (g.papaHelpOk() && !g.billPayable(amt)) { const b = h('<button class="btn small">Papa um Hilfe bitten</button>'); b.onclick = () => { if (g.papaHelp()) { this.toast(`<b>Papa:</b> ${esc(PAPA_HELP[Math.min(PAPA_HELP.length - 1, (s.papaLoan?.help || 1) - 1)])}`, 'msg', 8000); done(); } }; row.append(b); }
    if (s.ev?.open?.id === 'mahnung' && g.has('loan') && s.chapter >= 2) { const b = h('<button class="btn small">Mit der Bank reden</button>'); b.onclick = () => { this.eventCard(); }; row.append(b); }
    if (this.kontoOk()) { const b = h('<button class="btn small">Details</button>'); b.onclick = () => this.phone('konto'); row.append(b); }
    const gs = g.papaHelpOk() ? null : this.gpuSale();
    if (!g.billPayable(amt) && !g.billCoinOk()) row.before(h(`<div class="bl-next">Auf dem Konto: ${fmtUSD(s.cash)}. ${gs ? `Notfalls die Grafikkarte aus dem PC verkaufen: +${this.money(gs.v)}.` : g.papaHelpOk() ? 'Verkauf Teile oder Geräte, die du nicht brauchst – oder frag Papa.' : 'Verkauf Geräte, die du nicht brauchst, oder lass weiter schürfen.'}</div>`));
    return card;
  },
  // Reiter Kontakte: ab Papas Nachricht (Umzugsdarlehen zurückzahlen), dann mit jedem Kennenlernen bzw. ersten Gespräch
  contactsOk() { const s = this.g.s; return s.papaLoan?.total > 0 || CONTACTS.some((c) => this.g.contactMet(c.id)) || FAMILY_CONTACTS.some((f) => s.talk?.last?.[f.id] != null); },
  famShown(id) { const s = this.g.s; return s.talk?.last?.[id] != null || (id === 'papa' && s.papaLoan?.total > 0); },
  // Reiter Konto: ab der ersten Monatsabrechnung (bzw. wenn etwas offen ist)
  kontoOk() { const g = this.g, B = g.s.bills; return g.has('bills') || !!B?.open || !!B?.hist?.length; },
  // Handy → Kontakte: Geschäftskontakte (fertig montierte Hardware, Stammkunden-Rabatt) und Familie (Beziehung, Wirkung ab Stufe 3)
  phoneContacts(ph) {
    const g = this.g, s = g.s;
    ph.classList.add('ph-contacts');
    const biz = CONTACTS.filter((c) => g.contactMet(c.id)); // nur, wen man kennt (keine „?“-Karten)
    if (biz.length) ph.append(h('<div class="ct-sec">Geschäftlich</div>'));
    for (const c of biz) {
      const st = g.contactState(c.id), met = !!st?.met, on = !!st?.on, tier = g.contactTier(c.id), T = FEE_TIERS[tier], nx = FEE_TIERS[tier + 1], n = st?.n || 0;
      const badge = on ? '<span class="ct-b on">Freigeschaltet</span>' : met ? '<span class="ct-b off">Nicht gespeichert</span>' : '<span class="ct-b lock">Noch nicht kennengelernt</span>';
      const tierLine = on && !c.wholesale ? `<div class="ct-tier"><b>${esc(T.label)}</b> · ${Math.round(T.fee * 100)}&nbsp;% Montage · ${n} ${n === 1 ? 'Auftrag' : 'Aufträge'}${nx ? `<br/><span>Noch ${nx.n - n} ${nx.n - n === 1 ? 'Auftrag' : 'Aufträge'} bis „${esc(nx.label)}“ (${Math.round(nx.fee * 100)}&nbsp;%)</span>` : ''}</div>` : '';
      const last = on ? [...s.messages].reverse().find((m) => m.from === c.name && !m.me) : null;
      const card = h(`<div class="ct-card ${on ? 'on' : met ? 'met' : 'unknown'}"><div class="ct-av">${met ? chatAvatar(c.name, 40) : `<span class="ct-q">?</span>`}</div><div class="ct-main"><div class="ct-name"><b>${esc(met ? c.name : c.unknown)}</b>${met ? `<span class="ct-biz">${esc(c.biz)}</span>` : ''}${badge}</div>${met ? `<div class="ct-role">${esc(c.role)}</div>` : ''}<div class="ct-offer">${on ? 'Liefert' : 'Bietet'}: ${esc(c.offer)}</div>${tierLine}${last ? `<div class="ct-last">„${esc(last.text)}“</div>` : ''}${!met ? `<div class="ct-how">${LOCK_SVG}<span>${esc(c.meet(s, g, fmtDate))}</span></div>` : ''}<div class="ct-act"></div></div></div>`);
      const act = card.querySelector('.ct-act');
      if (met && !on) { const b = h(`<button class="btn small">${esc(c.name)} anrufen</button>`); b.onclick = () => { this.callContact(c.id); this.phone('contacts'); }; act.append(b); act.append(h(`<span class="ct-hint">${esc(c.callHint || 'Danach gibt’s fertig bestückte Geräte im Katalog.')}</span>`)); }
      if (on && !c.wholesale && g.has('build')) { const b = h('<button class="btn small">Zum Shop</button>'); b.onclick = () => { this.closeModal(); this.cat = 'rigs'; this.toggleBuild(); }; act.append(b); }
      if (!act.childElementCount) act.remove();
      ph.append(card);
    }
    const fam = FAMILY_CONTACTS.filter((f) => this.famShown(f.id)); // Familie erst nach dem ersten Gespräch (Papa gleich wegen des Darlehens)
    if (fam.length) ph.append(h('<div class="ct-sec">Familie</div>'));
    for (const f of fam) {
      const lv = s.rel?.[f.id] || 0;
      const dots = Array.from({ length: 5 }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
      const card = h(`<div class="ct-card fam"><div class="ct-av">${chatAvatar(f.name, 40)}</div><div class="ct-main"><div class="ct-name"><b>${esc(f.name)}</b><span class="ct-rel" title="Beziehung ${lv} von 5 – wächst mit Gesprächen">${lv < 0 ? `<em class="neg">verstimmt (${lv})</em>` : `<small>Beziehung</small><span class="ct-dots">${dots}</span>`}</span></div><div class="ct-role">${esc(f.role(s))}</div></div></div>`);
      if (f.id === 'papa') { const lb = this.papaLoanBox(() => this.phone('contacts')); if (lb) card.querySelector('.ct-main').append(lb); }
      ph.append(card);
    }
  },
  // Papas Umzugsdarlehen (Kontakte → Papa): Rest, Raten, alles zurückzahlen
  papaLoanBox(re = () => this.phone('contacts')) {
    const g = this.g, s = g.s, L = s.papaLoan; if (!L || !(L.total > 0)) return null;
    if (!(L.left > 0)) return h(`<div class="ct-loan done">Umzugsdarlehen <b>zurückgezahlt</b>${L.done ? ` am ${fmtDate(L.done)}` : ''} · ${this.money(L.total)}</div>`);
    const pc = Math.round(Math.max(0, Math.min(1, 1 - L.left / L.total)) * 100), rate = Math.min(L.left, Math.max(50, Math.round(L.total / 10 / 50) * 50));
    const el = h(`<div class="ct-loan"><div>Umzugsdarlehen: noch <b>${this.money(L.left)}</b> von ${this.money(L.total)} · ohne Zinsen, ohne Frist</div><div class="bar"><div style="width:${pc}%"></div></div><div class="ct-act"></div></div>`);
    const act = el.querySelector('.ct-act');
    const pay = (v) => { const r = g.repayPapa(v); if (r) { this.audio?.cash?.(); this.toast(g.papaLeft() > 0 ? `${this.money(r)} an Papa überwiesen – noch ${this.money(g.papaLeft())}` : `${this.money(r)} an Papa überwiesen – alles zurückgezahlt!`, 'good', 4000); } re(); };
    if (L.left > rate && g.canAfford(rate)) { const b = h(`<button class="btn small">${T`${this.money(rate)} zurückzahlen`}</button>`); b.onclick = () => pay(rate); act.append(b); }
    if (g.canAfford(L.left)) { const b = h(`<button class="btn small primary">${T`Alles zurückzahlen · ${this.money(L.left)}`}</button>`); b.onclick = () => pay(L.left); act.append(b); }
    if (!g.canAfford(rate)) act.append(h('<span class="ct-hint">Dafür reicht dein Konto gerade nicht.</span>'));
    return el;
  },
  // Handy → Konto bzw. am PC → Konto (market.js): Kontostand, nächste Abrechnung, offene Rechnung (Mahnung), laufende Monatskosten, Monatsabrechnungen, Schulden
  phoneKonto(ph, opt = {}) {
    const re = opt.re || (() => this.phone('konto')), toMarket = opt.toMarket || (() => { this.closeModal(); this.market(); });
    const g = this.g, s = g.s, B = s.bills || { hist: [] }, o = B.open, nb = g.nextBillDay();
    ph.classList.add('ph-contacts', 'ph-konto');
    ph.append(h(`<div class="kt-head"><div><span>Kontostand</span><b class="${s.cash < 0 ? 'neg' : ''}">${fmtUSD(s.cash)}</b></div><div><span>Nächste Abrechnung</span><b>${fmtDate(nb)}</b><small>etwa ${fmtUSD(g.billEstimate())} · bisher ${fmtUSD(g.billAccrued())}</small></div></div>`));
    if (o) {
      const box = h(`<div class="kt-open st${o.stage}"><div class="kt-oh"><b>${esc(BILL_STAGE[Math.min(3, o.stage)])}</b><span>${fmtUSD(g.owed())} offen</span></div><div class="kt-ot">${billText(s, g)}</div><div class="ct-act"></div></div>`);
      const act = box.querySelector('.ct-act');
      if (g.billPayable(g.owed())) { const b = h(`<button class="btn small">Jetzt zahlen · ${fmtUSD(g.owed())}</button>`); b.onclick = () => { if (g.payBills(false)) this.audio?.cash?.(); re(); }; act.append(b); }
      else if (g.billCoinOk()) { const b = h('<button class="btn small">Coins verkaufen und bezahlen</button>'); b.onclick = () => { if (g.payBills(true)) this.audio?.cash?.(); re(); }; act.append(b); }
      if (g.has('market')) { const b = h('<button class="btn small">Zur Börse</button>'); b.onclick = () => toMarket(); act.append(b); }
      if (g.papaHelpOk()) { const b = h('<button class="btn small">Papa um Hilfe bitten</button>'); b.onclick = () => { if (g.papaHelp()) { this.audio?.cash?.(); this.toast(`<b>Papa:</b> ${esc(PAPA_HELP[Math.min(PAPA_HELP.length - 1, (s.papaLoan?.help || 1) - 1)])}`, 'msg', 8000); } re(); }; act.append(b); }
      else if (!g.billPayable(g.owed()) && !g.billCoinOk()) { const gs = this.gpuSale(); if (gs) act.before(h(`<div class="kt-ot">Papa kann nicht mehr helfen. Notfalls die Grafikkarte aus dem PC verkaufen: +${this.money(gs.v)}.</div>`)); } // Notausgang (Rig-Fenster: „Grafikkarte verkaufen“)
      ph.append(box);
    }
    this.debtsSec(ph, re); // Schulden gleich oben, damit man sie nicht vergisst – ein Block, am PC und im Handy gleich
    const mc = g.monthlyCosts(), OTHER = { staff: 'Gehälter', ups: 'Ausbauten (laufend)', deals: 'Laufende Verträge', income: 'Einnahmen aus Verträgen' };
    const rows = mc.rows.filter((r) => r.rent >= 0.5 || r.elec >= 0.5 || r.pausch).map((r) => [`${esc(this.homeOutLabel(r.fac) || FACILITY[r.fac].short)}${r.cut ? ' <em class="neg">gesperrt</em>' : ''}`, [r.rent >= 0.5 ? `Miete ${fmtUSD(r.rent)}${this.homeOutTill(r.fac)}` : '', r.pausch ? 'Strom in der Warmmiete' : r.elec >= 0.5 ? `Strom ~${fmtUSD(r.elec)}` : ''].filter(Boolean).join(' · ')]);
    for (const [k, v] of Object.entries(mc.other)) if (Math.abs(v) >= 0.5) rows.push([OTHER[k], v < 0 ? `<span class="pos">+${fmtUSD(-v)}</span>` : fmtUSD(v)]);
    { const hr = this.homeRow(); if (hr) rows.push(hr); } // Wohnung gekündigt
    ph.append(h('<div class="ct-sec">Monatskosten bei heutiger Last</div>'));
    ph.append(h(`<div class="kt-card"><div class="kv">${rows.map(([k, v]) => `<div class="k">${k}</div><div class="v">${v}</div>`).join('') || '<div class="k">Noch keine laufenden Kosten</div><div class="v">–</div>'}<div class="k"><b>Pro Monat</b></div><div class="v"><b>${fmtUSD(mc.total)}</b></div></div></div>`));
    ph.append(h('<div class="ct-sec">Monatsabrechnungen</div>'));
    if (!B.hist?.length) ph.append(h(`<div class="kt-card kt-empty">Noch keine Abrechnung. Miete und Strom werden am ${fmtDate(nb)} zum ersten Mal abgebucht.</div>`));
    (B.hist || []).slice(0, 12).forEach((b, i) => ph.append(this.billCard(b, i === 0)));
  },
  // Konto → Schulden: Papas Umzugsdarlehen (mit denselben Knöpfen wie unter Kontakte → Papa) und der Bankkredit (getilgt wird in der Bude)
  debtsSec(ph, re) {
    const g = this.g, s = g.s, L = s.papaLoan, loan = s.loan || 0; if (!(L?.total > 0) && !(loan > 0)) return;
    ph.append(h('<div class="ct-sec">Schulden</div>'));
    const lb = L?.total > 0 ? this.papaLoanBox(re) : null; if (lb) ph.append(lb);
    if (loan > 0) ph.append(h(`<div class="kt-card kt-debt"><div class="kv"><div class="k">Bankkredit</div><div class="v neg">${fmtUSD(loan)}</div></div><div class="ct-hint">Tilgen in „${esc(this.budeName())}“ (${KH('company')})</div></div>`));
  },
  // Eine Monatsabrechnung: Miete und Strom je Standort, sonstige Posten, Summe, Status
  billCard(b, open = false) {
    const ST = { ok: ['abgebucht', 'pos'], dispo: ['abgebucht · Dispo', 'warn'], open: ['offen', 'neg'], paid: [`bezahlt am ${b.paidDay ? fmtDate(b.paidDay) : '–'}`, 'pos'], gut: ['gutgeschrieben', 'pos'], insolv: ['Insolvenz', ''] }[b.st] || ['', ''];
    const OTHER = { staff: 'Gehälter', ups: 'Ausbauten (laufend)', deals: 'Laufende Verträge', income: 'Einnahmen aus Verträgen' }, L = [];
    for (const it of b.items || []) {
      const F = FACILITY[it.fac]?.short || it.fac;
      if (it.rent > 0) L.push([`Miete ${esc(F)}${it.fac === 'kinder' ? ' (warm)' : ''}`, fmtUSD(it.rent)]);
      if (it.pausch && !(it.elec > 0)) L.push([`Strom ${esc(F)} · ${fmtNum(it.kwh || 0, 0)} kWh`, 'in der Warmmiete']);
      else if (it.elec > 0) L.push([`Strom ${esc(F)} · ${fmtNum(it.kwh || 0, 0)} kWh`, fmtUSD(it.elec)]);
    }
    for (const [k, v] of Object.entries(b.other || {})) L.push([OTHER[k] || esc(k), v < 0 ? `+${fmtUSD(-v)}` : fmtUSD(v)]);
    const tot = b.total < 0 ? '+' + fmtUSD(-b.total) : fmtUSD(b.total);
    return h(`<details class="kt-bill kt-card" ${open ? 'open' : ''}><summary><span class="kt-m">${esc(monthName(b.m))}</span><span class="kt-st ${ST[1]}">${ST[0]}</span><b class="kt-sum">${tot}</b></summary><div class="kv">${L.map(([k, v]) => `<div class="k">${k}</div><div class="v">${v}</div>`).join('')}<div class="k"><b>Summe</b></div><div class="v"><b>${tot}</b></div></div></details>`);
  },
  tryEvent() {
    const s = this.g.s, o = s.ev?.open, e = o && EVENT[o.id];
    this.evPill();
    if (!e || this.notifiedEvent === o) return;
    this.notifiedEvent = o;
    if (!o.seen) this.showMsg({ open: o, from: e.from, text: this.g.evText(e, 'title') });
    this.dock(); this.w.screensDirty = true;
  },
  evWaiting() {
    const o = this.g.s.ev?.open, e = o && EVENT[o.id];
    return e && !(this.modalKind === 'event' && this.eventView?.who === e.from) ? { e, o } : null;
  },
  evKeyFree() { return !!this.evWaiting(); },
  evPill(el = $('#goals')) {
    if (!el) return;
    const g = this.g, s = g.s, o = s.ev?.open, e = o && EVENT[o.id], old = this.pendingChat;
    if (old?.o !== o || old?.state !== s) {
      this.pendingChat = e ? { state: s, o, e, intro: g.evText(e) } : null;
      if (old?.state === s && s.day > old.o.until) logEventChat(g, old.e, old.intro, null, null, old.o.day);
    }
    if (e && this.mk?.chat && !this.mk.chat.opt.eventChat) {
      this.mk.chat.opt.eventChat = (...args) => this.eventChat(...args);
      this.mk.chat.opt.onCash = () => this.audio?.cash?.();
    }
    if (this.chatDay !== s.day || this.chatEvent !== o) {
      this.chatDay = s.day; this.chatEvent = o;
      if (this.modalKind === 'event') this.eventView?.render();
      if (this.modalKind === 'phone' && this.phoneTab === 'msgs') this.phoneChat?.render();
      if (this.modalKind === 'phone') this.phoneBadge();
      this.mk?.onMessage?.();
    }
    if (this.msgQ?.length && !this.popupBusy()) this.flushMsgs(0);
    const w = this.evWaiting();
    el.classList.toggle('ch-waiting-key', !!w && (!!this.shownGoal?.action || this.goalLine === 'Gehäuse aufstellen'));
    if (!w) { this.waitPill?.remove(); el.classList.toggle('empty', !el.childElementCount); return; }
    const p = this.waitPill ||= h(`<button type="button" id="evwait" class="goal evwait" title="${T`Gespräch öffnen`}"></button>`);
    const left = o.until - s.day;
    const subject = g.evText(e, 'title');
    const html = `${chatAvatar(e.from, 24)}<span class="ch-wait-who">${esc(T`${e.from} wartet`)}${s.chapter <= 1 ? `<small>${esc(subject)}</small>` : ''}</span>${deadline(left)}${kbd('goal')}`;
    p.title = T`${e.from}: ${subject}`;
    if (p._html !== html) { p.innerHTML = html; p._html = html; }
    if (p._event !== o || p._urgent !== (left < 3)) {
      p._event = o; p._urgent = left < 3;
      this.waitPulse?.cancel();
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !document.body.classList.contains('lowfx')) {
        this.waitPulse = p.animate([{ opacity: 1 }, { opacity: .55 }, { opacity: 1 }], { duration: 600, iterations: 3 });
      }
    }
    p.onclick = ev => { ev.stopPropagation(); this.evReopen(); };
    if (p !== el.lastElementChild) el.append(p);
    el.classList.remove('empty');
  },
  evReopen() {
    if (!this.evWaiting() || this.stickyModal() || this.mg || this.sleeping || this.paused) return false;
    if (this.w.empire) this.toggleMap();
    this.eventCard(); return true;
  },
  eventCard() {
    const g = this.g, e = EVENT[g.s.ev?.open?.id];
    if (!e) return;
    if (this.mk?.where) this.resume();
    this.evPill();
    const phone = g.has('phone');
    const body = h(`<div class="ph-device">${phone ? '<i class="ph-speaker"></i>' : ''}<h2>${phone ? T`Nachrichten` : T`Nachricht`}</h2><div class="ph-conversation"></div></div>`);
    const view = new ChatView(g, { only: e.from, money: v => this.money(v), onRead: () => this.chatRead(),
      eventChat: (...args) => this.eventChat(...args), onCash: () => this.audio?.cash?.() });
    this.eventView = view;
    body.lastElementChild.append(view.el);
    this.openModal(body, phone ? 'ph-frame' : 'ch-frame', 'event');
    view.render(); this.evPill();
  },
  // Monatsabrechnung gebucht: kurze Meldung (im Zeitraffer nur die ersten, offene und Dispo-Abbuchungen), Details im Handy → Konto
  onBill(b) {
    this.dock(); this.mk?.onBill?.(); if (this.modalKind === 'phone' && this.phoneTab === 'konto') this.phone('konto');
    if (!b || b.st === 'open') return; // offen: chargeBill meldet sich selbst, die Mahnung kommt als Ereignis
    const s = this.g.s, first = (s.stats.bills || 0) <= 2;
    if (!first && (s.speed || 0) >= 5 && b.st !== 'dispo') return;
    const papa = (s.stats.bills || 0) === 1 && this.g.papaLeft() > 0 ? ` · Papa: ${fmtUSD(this.g.papaLeft())} offen` : ''; // erste Abrechnung: Papas Darlehen nicht vergessen
    this.toast(`<b>Abrechnung ${esc(monthName(b.m))}:</b> ${b.total < 0 ? `<span class="pos">+${fmtUSD(-b.total)}</span>` : `<span class="neg">−${fmtUSD(b.total)}</span>`}${b.st === 'dispo' ? ' – Konto im Minus' : ''}${papa}`, b.st === 'dispo' ? 'bad' : 'info', first ? 6000 : 4000); // Details im Handy → Konto
  },
  // Anlernen: nach Papas Nachricht schreibt Deniz – nach ein paar Schritten oder spätestens 40 Sekunden (liest man das Handy nicht: nach 90 Sekunden)
  ideaTick() {
    const g = this.g; if (!g.ideaPending?.() || !g.has('phone')) { if (!g.ideaPending?.()) this.idea0 = null; return; }
    if (this.w.cine || !$('#splash').classList.contains('hidden')) return;
    const now = performance.now(); this.idea0 ??= now;
    if (!this.ideaRead && g.s.messages.find((m) => m.id === 'm0p')?.read) { this.ideaRead = now; this.ideaSteps0 = this.steps || 0; }
    const t = (now - this.idea0) / 1000, tr = this.ideaRead ? (now - this.ideaRead) / 1000 : 0, st = (this.steps || 0) - (this.ideaSteps0 || 0);
    if (!((this.ideaRead && tr >= 8 && (st >= 8 || tr >= 40)) || t >= 90)) return;
    if (this.modalKind === 'phone' || this.paused) return; // erst, wenn das Handy wieder zu ist
    g.denizIdea();
  },
  ringCard(from) {
    const m = this.g.s.messages.findLast(m => m.from === from && !m.read);
    if (m && this.lastMessage !== m.id) { this.lastMessage = m.id; this.showMsg(m); }
  },
};
