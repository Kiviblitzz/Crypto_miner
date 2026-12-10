import { FACILITY, CHAPTERS } from '../data/world.js';
import { fmtUSD, fmtNum, fmtDate } from '../sim/game.js';
import { EVENT } from '../data/events.js';
import { CONTACTS, FEE_TIERS, FAMILY_CONTACTS } from '../data/contacts.js';
import { BILL_STAGE, billText, monthName, PAPA_HELP, siteIn } from '../data/bills.js';
import { ChatView, unreadChats } from './chat.js';
import { keyHtml as KH, kbd } from '../keys.js';

const $ = (s) => document.querySelector(s);
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Toasts kurz halten: erster Satz, höchstens ~80 Zeichen (die ganze Nachricht steht im Handy)
const brief = (t, n = 80) => { t = String(t || '').replace(/\s+/g, ' ').trim(); const m = t.match(/^.{12,}?[.!?…](?=\s|$)/); if (m && m[0].length <= n) return m[0]; if (t.length <= n) return t; const c = t.slice(0, n); return c.slice(0, Math.max(30, c.lastIndexOf(' '))).replace(/[\s,–-]+$/, '') + ' …'; };
export const LOCK_SVG = '<svg class="lock-ic" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5.5" y="10.5" width="13" height="9.5" rx="2.2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>';
export const PHONE_SVG = '<svg class="ph-ic" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18h2"/></svg>';

// Gesprächskarte: gezeichnetes Gesicht (kein Emoji), passend zu den Figuren in der Welt
const FACES = {
  papa: { bg: '#7a5230', shirt: '#5c3d22', skin: '#e0b089', hair: '#9b9b9b', extra: '<path d="M26.5 37.2q5.5-2.6 11 0q-1.2 2.4-5.5 1.6q-4.3.8-5.5-1.6z" fill="#8a8a8a"/>', top: '<path d="M19.5 27c-.6-9 5-13.5 12.5-13.5S45.1 18 44.5 27c-1.5-5-4.6-7.5-12.5-7.5S21 22 19.5 27z" fill="#9b9b9b"/>' },
  opa: { bg: '#5b6b4a', shirt: '#46533a', skin: '#ecc4a2', hair: '#e4e4e4', extra: '<g fill="none" stroke="#4a3b2c" stroke-width="1.4"><circle cx="27" cy="29" r="3.6"/><circle cx="37" cy="29" r="3.6"/><path d="M30.6 29h2.8"/></g><path d="M27.5 36.6q4.5-1.8 9 0" stroke="#d8d8d8" stroke-width="2.2" fill="none" stroke-linecap="round"/>', top: '<path d="M19.6 30c-1.4-4 .2-8.4 2.6-9.6c-.6 3 .2 5.2-.4 9.6zM44.4 30c1.4-4-.2-8.4-2.6-9.6c.6 3-.2 5.2.4 9.6z" fill="#e4e4e4"/>' },
  deniz: { bg: '#2e6fd6', shirt: '#24539e', skin: '#c89a72', hair: '#231811', extra: '', top: '<path d="M19 28c-2-10 4.5-15.5 13-15.5S47 18 45 28c-.8-3.6-2.4-5.6-4.4-6.6c-.6 2-3.4 2.6-5 .8c-1.4 1.8-4.6 1.8-5.6-.2c-1.4 1.6-4.6 1.4-5.2-.6c-2.6 1-4.6 3.2-5.8 6.6z" fill="#231811"/>' },
  tech: { bg: '#e07a10', shirt: '#b45f0a', skin: '#e0b394', hair: '#3a2a1c', extra: '', top: '<path d="M18.6 26.5a13.4 12 0 0 1 26.8 0z" fill="#ffd400"/><rect x="16.5" y="25.4" width="31" height="3" rx="1.5" fill="#f2c600"/><rect x="30.6" y="14.6" width="2.8" height="8" rx="1.2" fill="#f2c600"/>' },
  mama: { bg: '#c2577a', shirt: '#9c3f5d', skin: '#efc3a0', hair: '#7a4a2a', extra: '', top: '<path d="M18.8 31c-.8 6.4.4 11.4 2.6 14.4l3.2-1.2c-2-3.6-2.6-8.6-2.4-13.2zM45.2 31c.8 6.4-.4 11.4-2.6 14.4l-3.2-1.2c2-3.6 2.6-8.6 2.4-13.2z" fill="#7a4a2a"/><path d="M18.6 31.5c-1.6-11 4-18.4 13.4-18.4S47 20.5 45.4 31.5c-1-3-1.8-6.4-3-8.6c-3 1.8-7.4 2-10.6.4c-3.4 1.6-7.6 1.4-10.4-.4c-1.2 2.2-2 5.6-2.8 8.6z" fill="#7a4a2a"/>' },
  kemal: { bg: '#2f9d6e', shirt: '#22724f', skin: '#c9946b', hair: '#1c140f', extra: '<g fill="none" stroke="#1c140f" stroke-width="1.5"><rect x="23.2" y="26.4" width="7.4" height="5.4" rx="1.5"/><rect x="33.4" y="26.4" width="7.4" height="5.4" rx="1.5"/><path d="M30.6 28.6h2.8"/></g>', top: '<path d="M19.4 27.5c-1.2-9 4.6-14 12.6-14s13.8 5 12.6 14c-1.2-4-3.4-6.6-6-7.6c-3.4 1.4-9.8 1.4-13.2 0c-2.6 1-4.8 3.6-6 7.6z" fill="#1c140f"/>' },
  jonas: { bg: '#4f6fd0', shirt: '#3a4f99', skin: '#f0c7a6', hair: '#c9a25a', extra: '', top: '<path d="M20.4 29c.4-2.4 2.6-3.6 5.4-3.4l-.6 2.2c-1.8-.2-3.4.2-4.8 1.2zM43.6 29c-.4-2.4-2.6-3.6-5.4-3.4l.6 2.2c1.8-.2 3.4.2 4.8 1.2z" fill="#c9a25a"/><path d="M18.8 25.6a13.2 12.6 0 0 1 26.4 0z" fill="#d8643a"/><rect x="17.4" y="23.6" width="29.2" height="4.6" rx="2.3" fill="#b8502c"/><circle cx="32" cy="12.6" r="2.6" fill="#d8643a"/>' },
};
export function faceSvg(who) {
  const f = FACES[who] || FACES.tech;
  return `<svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="${f.bg}"/><path d="M9 64c2.5-11 11-16.5 23-16.5S52.5 53 55 64z" fill="${f.shirt}"/><rect x="28.5" y="40" width="7" height="9" rx="3" fill="${f.skin}"/><circle cx="19.6" cy="31" r="2.6" fill="${f.skin}"/><circle cx="44.4" cy="31" r="2.6" fill="${f.skin}"/><ellipse cx="32" cy="30" rx="12.4" ry="14" fill="${f.skin}"/>${f.top}<circle cx="27" cy="29.2" r="1.6" fill="#2a1d16"/><circle cx="37" cy="29.2" r="1.6" fill="#2a1d16"/><path d="M24.8 25.4h4.4M34.8 25.4h4.4" stroke="${f.hair}" stroke-width="1.6" stroke-linecap="round"/><path d="M28.4 38.4q3.6 2.6 7.2 0" stroke="#7a3f30" stroke-width="1.6" fill="none" stroke-linecap="round"/>${f.extra}</svg>`;
}

export const NACHRICHTEN_METHODS = {
  showMsg(m) { if (document.querySelector('#featcards .featcard:not(.lesson)') || document.getElementById('lvup') || this.lvBusy) { setTimeout(() => this.showMsg(m), 1200); return; } this.toast(`<b>${esc(m.from)}:</b> ${esc(brief(m.text))}`, 'msg', 6000); this.dock(); },
  flushMsgs(base = 3000) { const q = this.msgQ || []; this.msgQ = []; q.forEach((m, i) => setTimeout(() => this.showMsg(m), base + i * 2500)); },
  onMessage(m) {
    this.mk?.onMessage?.(); if (this.modalKind === 'phone' && this.phoneTab === 'msgs') this.phoneChat?.render(); // offene Chats laufen mit
    if (!this.g.has('phone')) { this.pcMsg(m); return; } // noch kein Handy: die Nachricht wartet im Messenger am PC
    if (m.quiet) { this.dock(); this.keysHint(); return; } // erste Bank-Nachricht: die Abrechnungs-Meldung (onBill) sagt dasselbe – nur der Zähler am Handy
    if (this.inspUid || this.w.focus) { (this.msgQ ||= []).push(m); this.dock(); return; } this.showMsg(m);
  },
  // Ohne Handy: Nachrichten warten im Messenger am PC – kurzer Hinweis (höchstens alle paar Sekunden), „Uh-oh“, der Monitor blinkt (monitor.js)
  pcMsg() {
    this.w.screensDirty = true; this.dock(); this.keysHint();
    if (this.mk?.where) { this.audio?.message?.(); return; } // Browser am PC offen: Chat zeigt sie gleich, sonst steht die Zahl am Reiter „Nachrichten“ – kein „am PC“-Toast, man sitzt ja davor
    const now = performance.now(); if (this.pcMsgAt && now - this.pcMsgAt < 8000) return; this.pcMsgAt = now; // 0 heißt „noch nie“, auch in den ersten acht Sekunden nach dem Laden
    // Jubel geht vor: steht gerade ein Erfolgs-Toast („Dein PC läuft!“, „… × so schnell!“), wartet der Hinweis, bis er weg ist (bei offenem Fenster sieht man nur den letzten Toast)
    const t0 = now, show = () => { if (this.mk?.where) return; if ([...$('#toasts').children].some((e) => e.classList.contains('good')) && performance.now() - t0 < 20000) { setTimeout(show, 500); return; } this.audio?.uhoh?.(); this.toast('Neue Nachricht am PC', 'info', 4200); };
    setTimeout(show, 300); // inzwischen am PC: kein Toast
  },
  // Ereignis entschieden: Frage, eigene Antwort (rechts) und Reaktion landen im Chat der Person – die Reaktion bei der, die spricht („<b>Kemal:</b> …“)
  eventChat(e, intro, label, reply) {
    const g = this.g; if (!e?.from || !g.chatLog) return;
    const plain = (t) => String(t || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(), unq = (t) => t.replace(/^„(.*)“$/s, '$1');
    let who = e.from, text = plain(reply); const m = /^<b>([^<:]+):<\/b>\s*/.exec(String(reply || '')); if (m) { who = m[1].trim(); text = plain(String(reply).slice(m[0].length)); }
    g.chatLog(e.from, [{ text: unq(plain(intro)) }, { me: true, text: plain(typeof label === 'function' ? label(g) : label) }]);
    if (text) g.chatLog(who, [{ text: unq(text) }]);
    this.mk?.onMessage?.();
  },

  phone(tab = null) {
    this.g.learned?.('phone'); this.ringOff?.(); this.ringOff = null;
    const g = this.g;
    const unread = unreadChats(g.s), prevTab = this.modalKind === 'phone' ? this.phoneTab : null;
    const tabs = ['msgs', ...(this.contactsOk() ? ['contacts'] : []), ...(this.kontoOk() ? ['konto'] : [])]; // Reiter erst mit Grund (Papas Darlehen, erste Abrechnung)
    tab = tab || (unread || g.s.ev?.open ? 'msgs' : this.phoneTab || 'msgs'); if (!tabs.includes(tab)) tab = 'msgs'; this.phoneTab = tab;
    const newC = CONTACTS.filter((c) => g.contactMet(c.id) && !g.contactOn(c.id)).length, owe = g.owed?.() > 0;
    const body = h(`<div><h2>Handy</h2>${tabs.length > 1 ? `<div class="ph-tabs" role="tablist">${tabs.map((t) => `<button class="btn small ${tab === t ? 'on' : ''}" data-t="${t}">${{ msgs: `Nachrichten${unread ? ` <span class="ph-n">${unread}</span>` : ''}`, contacts: `Kontakte${newC ? ` <span class="ph-n">${newC}</span>` : ''}`, konto: `Konto${owe ? ' <span class="ph-n ph-warn">!</span>' : ''}` }[t]}</button>`).join('')}</div>` : ''}<div class="phone"></div></div>`);
    body.querySelectorAll('.ph-tabs button').forEach((b) => { b.onclick = () => this.phone(b.dataset.t); });
    const ph = body.querySelector('.phone');
    if (tab === 'contacts') { this.phoneContacts(ph); this.openModal(body, 'narrow', 'phone'); this.dock(); return; }
    if (tab === 'konto') { g.learned?.('konto'); this.phoneKonto(ph); this.openModal(body, 'narrow', 'phone'); this.dock(); return; }
    // Nachrichten: oben die Mahnung (billMsg), darunter die Chats – eine Zeile pro Person, darin der Verlauf (chat.js, dieselbe Ansicht wie am PC)
    const bm = this.billMsg(); if (bm) ph.append(bm);
    const pc = (this.phoneChat ||= new ChatView(g, { face: (k) => faceSvg(k), money: (v) => this.money(v), onEvent: () => { this.evSnooze = null; this.closeModal(); this.eventCard(); }, onCall: (id) => this.callContact(id),
      onRead: () => { const n = unreadChats(g.s), b = document.querySelector('#modal .ph-tabs [data-t="msgs"]'); if (b) b.innerHTML = `Nachrichten${n ? ` <span class="ph-n">${n}</span>` : ''}`; this.dock(); this.keysHint(); this.goals(); this.w.screensDirty = true; } }));
    if (prevTab !== 'msgs') pc.who = null; ph.append(pc.el);
    this.openModal(body, 'narrow', 'phone'); pc.render(); this.dock();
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
    if (s.ev?.open?.id === 'mahnung' && g.has('loan') && s.chapter >= 2) { const b = h('<button class="btn small">Mit der Bank reden</button>'); b.onclick = () => { this.evSnooze = null; this.closeModal(); this.eventCard(); }; row.append(b); }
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
      const card = h(`<div class="ct-card ${on ? 'on' : met ? 'met' : 'unknown'}"><div class="ct-av">${met ? faceSvg(c.id) : `<span class="ct-q">?</span>`}</div><div class="ct-main"><div class="ct-name"><b>${esc(met ? c.name : c.unknown)}</b>${met ? `<span class="ct-biz">${esc(c.biz)}</span>` : ''}${badge}</div>${met ? `<div class="ct-role">${esc(c.role)}</div>` : ''}<div class="ct-offer">${on ? 'Liefert' : 'Bietet'}: ${esc(c.offer)}</div>${tierLine}${last ? `<div class="ct-last">„${esc(last.text)}“</div>` : ''}${!met ? `<div class="ct-how">${LOCK_SVG}<span>${esc(c.meet(s, g, fmtDate))}</span></div>` : ''}<div class="ct-act"></div></div></div>`);
      const act = card.querySelector('.ct-act');
      if (met && !on) { const b = h(`<button class="btn small primary">${esc(c.name)} anrufen</button>`); b.onclick = () => { this.callContact(c.id); this.phone('contacts'); }; act.append(b); act.append(h(`<span class="ct-hint">${esc(c.callHint || 'Danach gibt’s fertig bestückte Geräte im Katalog.')}</span>`)); }
      if (on && !c.wholesale && g.has('build')) { const b = h('<button class="btn small">Zum Shop</button>'); b.onclick = () => { this.closeModal(); this.cat = 'rigs'; this.toggleBuild(); }; act.append(b); }
      if (!act.childElementCount) act.remove();
      ph.append(card);
    }
    const fam = FAMILY_CONTACTS.filter((f) => this.famShown(f.id)); // Familie erst nach dem ersten Gespräch (Papa gleich wegen des Darlehens)
    if (fam.length) ph.append(h('<div class="ct-sec">Familie</div>'));
    for (const f of fam) {
      const lv = s.rel?.[f.id] || 0, face = f.id;
      const dots = Array.from({ length: 5 }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
      const card = h(`<div class="ct-card fam"><div class="ct-av">${faceSvg(face)}</div><div class="ct-main"><div class="ct-name"><b>${esc(f.name)}</b><span class="ct-rel" title="Beziehung ${lv} von 5 – wächst mit Gesprächen">${lv < 0 ? `<em class="neg">verstimmt (${lv})</em>` : `<small>Beziehung</small><span class="ct-dots">${dots}</span>`}</span></div><div class="ct-role">${esc(f.role(s))}</div></div></div>`);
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
    const b1 = h(`<button class="btn small">${this.money(rate)} zurückzahlen</button>`); b1.disabled = !g.canAfford(rate); b1.onclick = () => pay(rate); act.append(b1);
    if (L.left > rate) { const b2 = h(`<button class="btn small primary">Alles zurückzahlen · ${this.money(L.left)}</button>`); b2.disabled = !g.canAfford(L.left); b2.onclick = () => pay(L.left); act.append(b2); }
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
      if (g.billPayable(g.owed())) { const b = h(`<button class="btn small primary">Jetzt zahlen · ${fmtUSD(g.owed())}</button>`); b.onclick = () => { if (g.payBills(false)) this.audio?.cash?.(); re(); }; act.append(b); }
      else if (g.billCoinOk()) { const b = h('<button class="btn small primary">Coins verkaufen und bezahlen</button>'); b.onclick = () => { if (g.payBills(true)) this.audio?.cash?.(); re(); }; act.append(b); }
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
    const o = this.g.s.ev?.open; this.evPill(); if (!o || this.evSnooze === o.key) { this.dock(); return; }
    if (this.popupBusy()) { this.dock(); return; }
    this.eventCard();
  },
  // Mit Esc aufgeschobene Entscheidung: eine kleine Zeile unter dem Ziel („Deniz wartet auf Antwort · noch 5 Tage“), bis entschieden oder abgelaufen ist.
  // Klick öffnet das Ereignis wieder, ebenso die Ziel-Taste, wenn das Ziel gerade nichts zu bezahlen oder aufzustellen hat (evKeyFree). Auch ohne Handy (Kapitel 1).
  evWaiting() { const s = this.g.s, o = s.ev?.open, e = o && EVENT[o.id]; return e && this.evSnooze === o.key && this.modalKind !== 'event' ? { e, o } : null; },
  evKeyFree() { const s = this.g.s; return !!CHAPTERS[s.chapter] && !this.shownGoal?.action && !(this.goalPlace && this.goalLine === 'Gehäuse aufstellen'); },
  evPill(el = $('#goals')) {
    if (!el) return; let p = el.querySelector('#evwait'); const w = this.evWaiting();
    if (!w) { if (p) { p.remove(); el.classList.toggle('empty', !el.childElementCount); } return; }
    const left = typeof w.o.until === 'number' ? w.o.until - this.g.s.day : null, from = String(w.e.from || '').trim();
    const html = `<div class="ck"></div><div>${this.evKeyFree() ? kbd('goal') : ''}${esc(from ? `${from} wartet auf Antwort` : 'Entscheidung offen')}${left != null && left >= 0 && left <= 60 ? ` <span class="cnt">noch ${left <= 0 ? 'heute' : left === 1 ? '1 Tag' : `${left} Tage`}</span>` : ''}</div>`;
    if (!p) { p = h('<div id="evwait" class="goal evwait" role="button" tabindex="-1" title="Klicken: Entscheidung ansehen"></div>'); p.onclick = (ev) => { ev.stopPropagation(); this.evReopen(); }; }
    if (p._h !== html) { p.innerHTML = html; p._h = html; }
    if (p !== el.lastElementChild) el.append(p);
    el.classList.remove('empty');
  },
  evReopen() {
    const w = this.evWaiting(); if (!w || this.stickyModal() || this.mg || this.sleeping || this.paused) return false;
    if (this.modalKind) this.closeModal();
    this.evSnooze = null; this.eventCard(); this.evPill(); return true;
  },
  eventCard() {
    const g = this.g, o = g.s.ev?.open, e = o && EVENT[o.id]; if (!e) return;
    const ch = g.evChoices(e);
    const body = h(`<div class="story event"><div class="ev-from"><span class="ev-av">${esc((e.from || '?').slice(0, 1))}</span><span>${esc(e.from || '')}</span><span class="ev-date">${fmtDate(g.s.day)}</span></div><div class="ch">${esc(g.evText(e, 'title'))}</div><p>${g.evText(e)}</p><div class="ev-choices"></div></div>`);
    const box = body.querySelector('.ev-choices');
    for (const c of ch) {
      if (c.hide) continue; // gibt es erst später (z. B. die Bank ab Kapitel 3): ausblenden statt ausgrauen
      const b = h(`<button class="btn ${c.i === 0 ? 'primary' : ''} ev-c" ${c.ok ? '' : 'disabled'}><span class="ev-l">${esc(c.label)}${c.cost ? ` <span class="ev-cost">· ${this.money(c.cost)}</span>` : ''}</span>${c.hint ? `<small>${esc(c.hint)}</small>` : ''}${!c.ok && c.cost && !c.needFail ? '<small>Dafür reicht dein Geld nicht.</small>' : ''}${!c.ok && c.needFail ? `<small>${esc(c.needText || 'Gerade nicht möglich.')}</small>` : ''}</button>`);
      b.onclick = () => { const k0 = o.key, intro = g.evText(e), reply = g.chooseEvent(c.i); if (g.s.ev?.open?.key !== k0) this.eventChat(e, intro, c.label, reply); this.evSnooze = null; this.closeModal(); if (g.s.ev?.open && g.s.ev.open.key !== k0) { this.evSnooze = null; setTimeout(() => this.tryEvent(), 600); } this.audio?.cash?.(); if (reply) this.toast(reply, 'msg', 7000); this.refresh(); this.dock(); }; // Folge-Ereignis (z. B. Mahnung → Bankgespräch) gleich zeigen
      box.append(b);
    }
    this.openModal(body, 'narrow', 'event');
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
  // Das Handy klingelt (neue Nachricht außerhalb einer Lektion): Karte bis zum Öffnen des Handys
  ringCard(from) {
    const box = $('#featcards'); if (!box) return; box.querySelector('.featcard.ring2')?.remove();
    const el = h(`<div class="featcard ring ring2"><div class="fc-t">${PHONE_SVG}Bzzz … bzzz …</div><div class="fc-h">${kbd('phone', 'fc-k')}${esc(from)} schreibt dir</div><div class="fc-b">Neue Nachricht! Drück ${kbd('phone')} für dein Handy.</div></div>`);
    box.prepend(el); this.audio?.message?.(); this.keysHint(); this.dock();
    let gone = false; const off = () => { if (gone) return; gone = true; el.classList.add('out'); setTimeout(() => el.remove(), 600); }; this.ringOff = off; setTimeout(off, 45000); // bleibt, bis das Handy aufgeht (spätestens 45 Sekunden)
  },
};
