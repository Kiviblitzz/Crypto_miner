// Eine Gesprächsansicht für PC, Handy und die Wartet-Zeile.
import { MESSAGES } from '../data/world.js';
import { CONTACTS, FAMILY_CONTACTS } from '../data/contacts.js';
import { PEOPLE } from '../data/story.js';
import { EVENT } from '../data/events.js';
import { JOB } from '../data/auftraege.js';
import { siteIn, BILL_GRACE } from '../data/bills.js';
import { dayToDate } from '../data/history.js';
import { fmtDate, fmtUSD } from '../sim/game.js';
import { T, LOC } from '../i18n/index.js';
import { icon } from './icons.js';
import { daysText, jobList } from './jobs.js';
import { is as keyIs } from '../keys.js';
import './chat.css';

const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SYSTEM = new Set(['Paketdienst']);
const inChat = m => typeof m?.from === 'string' && m.from.trim() !== '' && !m.old && !SYSTEM.has(m.from);
const TIP_IDS = new Set(MESSAGES.filter(m => m.tip).map(m => m.id));
const MISSED_JOBS = new Map(Object.values(JOB).map(j => [j.miss, j]));
const COLORS = ['--cat-sof', '--cat-kst', '--cat-sch', '--cat-rep', '--cat-tun', '--cat-betrieb', '--cat-ges', '--dim'];
const OFFICES = new Map(Object.entries({
  'Stadtwerke Lindental': 'stadtwerke', Netzbetreiber: 'strom', 'Gemeinde Sogn': 'amt',
  'Gymnasium Lindental': 'schule', 'Lindentaler Bank': 'bank', Bank: 'bank', Briefkasten: 'brief',
}));
const FACE = new Map(Object.entries({ Deniz: 'deniz', Papa: 'papa', Mama: 'mama', 'Opa Heinz': 'opa', Opa: 'opa', Kemal: 'kemal', Jonas: 'jonas' }));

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

export function chatAvatar(who, size) {
  const name = String(who || '?'), side = [24, 28, 32, 40].includes(size) ? size : 40;
  const style = `--av-size:${side}px`, face = FACE.get(name), office = OFFICES.get(name);
  if (face) return `<span class="ch-av" style="${style}">${faceSvg(face)}</span>`;
  if (office) return `<span class="ch-av ch-office" style="${style}">${icon(office, Math.round(side * .65))}</span>`;
  const sum = Array.from(name).reduce((n, c) => n + c.codePointAt(0), 0);
  const initial = name.replace(/^(?:(?:Herrn?|Frau|Dr\.)\s+)+/i, '').charAt(0).toUpperCase();
  return `<span class="ch-av ch-ini" style="${style};--c:var(${COLORS[sum % COLORS.length]})">${esc(initial)}</span>`;
}

const plain = text => String(text || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().replace(/^„([\s\S]*)“$/, '$1');
const question = (g, e) => plain(JOB[e.job]?.ask || g.evText(e));
const ABBR = /(\d|\b(?:z\. ?B|d\. ?h|u\. ?a|bzw|ca|Nr|Dr|St|usw|etc|inkl|evtl|ggf|vgl))\.$/;
export function bubbles(text) {
  const raw = String(text || '').trim();
  if (!raw) return [];
  const sentences = [];
  for (const part of raw.split(/(?<=[.!?…][“”"»)]?)\s+(?=[A-ZÄÖÜ„"(])/)) {
    if (ABBR.test(sentences.at(-1) || '')) sentences[sentences.length - 1] += ' ' + part;
    else sentences.push(part);
  }
  if (sentences.length === 2 && raw.length > 80) return sentences;
  const out = [];
  for (let i = 0; i < sentences.length; i++) {
    let line = sentences[i];
    if (sentences[i + 1] && line.length + sentences[i + 1].length < 120) line += ' ' + sentences[++i];
    out.push(line);
  }
  return out;
}

const LANDLORD = 'Herr Krause';
// Ältere Spielstände haben Mahnungen unter „Briefkasten“ und die erste Abbuchung unter „Bank“.
const billContact = who => who === 'Briefkasten' ? LANDLORD : who;
const senderOf = m => m.from === 'Lindentaler Bank' && m.text?.startsWith('Monatsabrechnung ') ? LANDLORD : billContact(m.from);
const billTitle = () => T`Miete und Strom sind offen`;
const billKey = o => `bill:${o.since}:${o.due}:${o.stage}:${o.amt}:${o.fee}`;
function billNotice(s) {
  const o = s.bills.open, amount = fmtUSD(o.amt + o.fee), due = fmtDate(o.due);
  const fees = o.fee ? T` Davon sind ${fmtUSD(o.fee)} Gebühren.` : '';
  const where = siteIn(o.sites || []);
  const next = o.stage >= 3 ? T`Der Strom bleibt ${where} aus, bis du zahlst.`
    : o.stage === 2 ? T`Zahl bitte bis ${due}, sonst geht ${where} der Strom aus.`
    : T`Zahl bitte bis ${due}, sonst kommt eine Gebühr dazu.`;
  return { id: billKey(o), from: LANDLORD, read: false,
    day: Math.max(o.since ?? s.day, s.bills.hist?.find(b => b.st === 'open')?.day ?? 0, o.due - (o.stage >= 3 ? 30 : BILL_GRACE)),
    text: T`${billTitle()}. Es fehlen ${amount}.${fees} ${next}` };
}

// Eine Mahnstufe bleibt auch nach dem Bezahlen im Verlauf.
export function rememberBill(s) {
  const o = s.bills?.open;
  if (!o || o.chatNotice === billKey(o)) return;
  const m = billNotice(s);
  s.messages.push(m); o.chatNotice = m.id;
  return m;
}

const reminder = { ...EVENT.mahnung, from: LANDLORD, title: billTitle, text: s => billNotice(s).text };
export function chatEvent(s) {
  const id = s.ev?.open?.id;
  return id === 'mahnung' && s.bills?.open ? reminder : EVENT[id];
}
export function waitingChat(s) {
  const o = s.ev?.open, bill = s.bills?.open, e = chatEvent(s);
  const notice = bill && billKey(bill);
  if (bill && (!e || e === reminder || !s.messages?.findLast(m => m?.from && m.id === notice)?.read)) {
    return { e: reminder, o: e === reminder ? o : bill, who: LANDLORD, until: bill.due };
  }
  return e ? { e, o, who: e.from, until: o.until } : null;
}

function dismissChatToasts(who) {
  for (const el of globalThis.document?.querySelectorAll('#toasts [data-chat-from]') || []) {
    if (el.dataset.chatFrom === who) el.remove();
  }
}

export function chatThreads(s) {
  const map = new Map();
  function at(who) {
    if (!map.has(who)) map.set(who, { who, msgs: [], unread: 0, day: -1, i: -1, ev: null, pending: null });
    return map.get(who);
  }
  function add(who, m, i) {
    const t = at(who);
    t.msgs.push(m);
    if (!m.read && !m.me) t.unread++;
    if (m.day >= t.day) { t.day = m.day; t.i = i; }
  }
  (s.messages || []).forEach((m, i) => {
    if (!inChat(m)) return;
    const who = senderOf(m), replyTo = billContact(m.replyTo);
    add(who, m, i);
    if (replyTo && replyTo !== who) add(replyTo, m, i);
  });
  const o = s.ev?.open, e = o && EVENT[o.id];
  if (e?.from && !(e.id === 'mahnung' && s.bills?.open)) {
    const t = at(e.from);
    t.pending = { e, o }; t.ev = e;
    if (!o.seen) t.unread++;
    t.day = Math.max(t.day, o.day);
  }
  const bill = s.bills?.open;
  if (bill) {
    const t = at(LANDLORD);
    if (bill.chatNotice !== billKey(bill)) add(LANDLORD, billNotice(s), s.messages?.length || 0);
    t.bill = bill;
  }
  for (const t of map.values()) t.msgs.sort((a, b) => a.day - b.day);
  return [...map.values()].sort((a, b) => Number(!!(b.pending || b.bill)) - Number(!!(a.pending || a.bill)) || b.day - a.day || b.i - a.i);
}

export const unreadChats = s => (s.messages || []).filter(m => inChat(m) && !m.read && !m.me).length
  + Number(!!EVENT[s.ev?.open?.id]?.from && !s.ev.open.seen && !(s.ev.open.id === 'mahnung' && s.bills?.open))
  + Number(!!s.bills?.open && s.bills.open.chatNotice !== billKey(s.bills.open));

function dayText(day, today, list) {
  const days = today - day;
  if (days === 0) return T`Heute`;
  if (days === 1) return T`Gestern`;
  if (list && days > 1 && days <= 6) return T`vor ${days} Tagen`;
  return dayToDate(day).toLocaleDateString(LOC, { weekday: list ? undefined : 'short', day: 'numeric', month: 'long', timeZone: 'UTC' });
}
export function deadline(days, short = false) {
  if (!Number.isFinite(days)) return '';
  const n = Math.max(0, days);
  const remaining = n === 1 ? T`1 Tag` : T`${n} Tage`;
  const label = short ? T`${n} T.` : n < 3 ? T`nur noch ${remaining}` : T`noch ${remaining}`;
  return `<span class="ch-deadline${n <= 3 ? ' warn' : ''}">${icon('uhr', 14)}${esc(label)}</span>`;
}

// chatLog vergibt IDs und vermeidet Duplikate. Die Zusatzfelder beschreiben nur die Darstellung.
function logLine(g, from, text, props = {}) {
  const messages = g.s.messages, length = messages.length;
  g.chatLog(from, [{ text, me: props.me }]);
  if (messages.length > length) Object.assign(messages.at(-1), props);
}
export function logEventChat(g, e, intro, label, reply, day = g.s.day, start = g.s.messages.length) {
  const speaker = /^<b>([^<:]+):<\/b>/.exec(reply || '');
  const who = speaker?.[1] === 'Opa' ? 'Opa Heinz' : speaker?.[1] || e.from;
  const text = plain(speaker ? reply.slice(speaker[0].length) : reply);
  // meetContact legt die Begrüßung bereits während chooseEvent an.
  const messages = g.s.messages;
  const existing = text && messages.findIndex((m, i) => i >= start && m?.from === who && !m.me && m.text === text);
  const reaction = Number.isInteger(existing) && existing >= 0 ? messages.splice(existing, 1)[0] : null;
  if (e !== reminder) logLine(g, e.from, plain(JOB[e.job]?.ask || intro), { day, ...(e.job && { job: e.job }) });
  if (label == null) {
    logLine(g, e.from, e === reminder ? T`Die Frist ist um.` : T`Keine Antwort – Angebot verfallen.`, { expired: true });
    return;
  }
  logLine(g, e.from, plain(label), { me: true });
  const routing = who === e.from ? {} : { replyTo: e.from };
  if (reaction) messages.push(Object.assign(reaction, routing, { read: true }));
  else if (text) logLine(g, who, text, routing);
}

function answerHtml(choices, days, money = fmtUSD) {
  const head = `<div class="ch-answer-head"><b class="eyebrow">${T`Deine Antwort`}</b>${deadline(days)}</div>`;
  const primary = choices.find(c => c.ok && c.i !== 'details');
  return head + choices.map((c, i) => {
    const reason = c.needFail ? c.needText || T`Gerade nicht möglich.` : !c.ok && c.cost ? T`Dafür reicht dein Geld nicht.` : '';
    return `<button class="btn ev-c${c === primary ? ' primary' : ''}" data-choice="${c.i}" ${c.ok ? '' : 'disabled'}>
      ${i < 3 ? `<kbd aria-hidden="true">${i + 1}</kbd>` : ''}<span class="ev-l">${esc(c.label)}</span>${c.cost ? `<small class="ev-cost">−${esc(money(c.cost))}</small>` : ''}
      ${c.hint ? `<small>${esc(c.hint).replace(/ ([-+−]\d+)(?=\s|$|,)/g, ' $1')}</small>` : ''}${reason ? `<small>${esc(reason)}</small>` : ''}</button>`;
  }).join('');
}

function billChoices(g) {
  const s = g.s, amount = g.owed(), choices = [];
  const add = (i, label, hint) => choices.push({ i, label, hint, ok: true });
  if (g.billPayable(amount)) add('cash', T`Jetzt zahlen · ${fmtUSD(amount)}`);
  else {
    if (g.billCoinOk()) {
      const base = Math.max(0, s.cash) + g.exchangeValue(), fee = 1 - g.tradeFee();
      const limits = (s.limits || []).reduce((v, l) => v + l.n * (g.price(l.coin) || 0) * fee, 0);
      const orders = limits > 0 && base < amount - 1e-6, cold = base + limits < amount - 1e-6;
      add('coins', T`Coins verkaufen und zahlen`, orders && cold ? T`Limit-Orders und Cold-Wallet` : orders ? T`löst Limit-Orders auf` : cold ? T`auch aus der Cold-Wallet` : '');
    }
    if (g.papaHelpOk()) add('papa', T`Papa um Hilfe bitten`, T`Kommt zu Papas Darlehen dazu.`);
  }
  if (s.ev?.open?.id === 'mahnung') {
    if (g.has('loan') && s.chapter >= 2) add('bank', T`Mit der Bank reden`);
    add('later', T`Später zahlen`);
  }
  add('details', T`Details`);
  return choices;
}

export class ChatView {
  static instant = !!globalThis.navigator?.webdriver;
  constructor(game, opt = {}) {
    this.g = game; this.opt = opt; this.who = opt.only || null;
    this.el = h('<div class="ch chat"></div>');
    this.el.addEventListener('keydown', e => { if (e.key !== 'Escape') this.finishTyping(); }, true);
    this.el.addEventListener('click', () => this.finishTyping(), true);
    if (!opt.only && globalThis.ResizeObserver) {
      this.resize = new ResizeObserver(() => {
        if (this.el.clientWidth && this.wide !== (this.el.clientWidth >= 760)) this.render();
      });
      this.resize.observe(this.el);
    }
  }
  billMsg() {
    const { g, opt } = this, s = g.s, bill = s.bills?.open;
    if (!bill) return null;
    const choices = billChoices(g), event = s.ev?.open, notice = billKey(bill);
    const box = h(`<div>${answerHtml(choices, bill.due - s.day)}</div>`);
    for (const button of box.querySelectorAll('button')) button.onclick = () => {
      const action = button.dataset.choice;
      if (action === 'details') { opt.onBank?.(); return; }
      if (s.bills.open !== bill || billKey(bill) !== notice || event !== s.ev?.open || !billChoices(g).some(c => c.i === action)) {
        this.render(); return;
      }
      if (event?.id === 'mahnung' && action !== 'cash') {
        this.choose({ coins: 0, papa: 1, bank: 2, later: 3 }[action]); return;
      }
      rememberBill(s);
      const paid = action === 'papa' ? g.papaHelp() : g.payBills(action === 'coins');
      if (paid) {
        const reply = action === 'papa' ? EVENT.mahnung.choices[1].reply(g) : T`Danke, jetzt ist alles bezahlt.`;
        logEventChat(g, reminder, '', choices.find(c => c.i === action).label, reply);
        opt.onCash?.(); opt.onRead?.();
      }
      this.render();
    };
    return box;
  }
  avatar(who, size) { return chatAvatar(who, size); }
  open(who) { this.who = who; this.render(); }
  back() {
    if (this.wide || this.opt.only || !this.who) return false;
    const who = this.who;
    this.open(null);
    [...this.el.querySelectorAll('.ch-row')].find(row => row.dataset.who === who)?.focus();
    return true;
  }
  render(newLines = []) {
    if (this.choosing) return;
    this.finishTyping();
    const el = this.el, ts = chatThreads(this.g.s);
    this.mirror = !!el.closest('.mk-mirror');
    this.wide = !this.opt.only && el.clientWidth >= 760;
    const chosen = (!this.mirror && ts.find(t => t.who === this.who)) || (this.wide ? ts[0] : null);
    this.who = chosen?.who || this.opt.only || null;
    el.className = `ch chat ${chosen ? 'chat-thread' : 'chat-list'}${this.wide ? ' ch-wide' : ''}`;
    el.replaceChildren();
    if (chosen) {
      this.thread(chosen, newLines);
      if (!this.mirror) {
        if (chosen.bill) {
          const saved = rememberBill(this.g.s);
          if (saved) saved.read = true;
          if (this.g.s.ev?.open?.id === 'mahnung') this.g.s.ev.open.seen = true;
        }
        for (const m of chosen.msgs) m.read = true;
        if (chosen.pending) chosen.pending.o.seen = true;
        dismissChatToasts(chosen.who);
      }
    }
    const read = chosen?.unread && !this.mirror;
    if (this.wide || (!chosen && !this.opt.only)) this.list(read ? chatThreads(this.g.s) : ts);
    if (read) this.opt.onRead?.();
  }
  list(ts) {
    const g = this.g, s = g.s, list = h(`<div class="ch-list" aria-label="${T`Nachrichten`}"></div>`);
    this.el.prepend(list);
    if (!ts.length) list.append(h(`<div class="ch-empty">${icon('nachrichten', 40)}${T`Noch keine Nachrichten.`}</div>`));
    for (const t of ts) {
      const last = t.msgs.at(-1), selected = this.wide && t.who === this.who;
      const prev = t.bill ? billTitle() : t.ev ? g.evText(t.ev, 'title') : last?.me ? T`Du: ${last.text}` : last?.text || '';
      const chip = t.pending ? deadline(t.pending.o.until - s.day, true) : t.unread ? `<span class="ch-n">${t.unread}</span>` : '';
      const row = h(`<button class="ch-row${t.unread ? ' unread' : ''}${t.ev ? ' ev' : ''}${selected ? ' sel' : ''}" data-who="${esc(t.who)}">
        ${selected ? '<i class="ch-selected"></i>' : ''}${this.avatar(t.who, 40)}
        <span class="ch-mid"><b class="ch-name">${esc(t.who)}</b><span class="ch-prev">${esc(prev)}</span></span>
        <span class="ch-side"><span class="ch-date">${esc(dayText(t.day, s.day, true))}</span>${chip}${t.bill && t.unread ? `<small class="eyebrow tag">${T`Neu`}</small>` : ''}</span></button>`);
      row.onclick = () => this.open(t.who); list.append(row);
    }
  }
  thread(t, newLines) {
    const g = this.g, s = g.s, ct = CONTACTS.find(c => c.name === t.who), o = t.pending?.o;
    this.pending = t.bill && s.ev?.open?.id === 'mahnung' ? s.ev.open : o;
    const role = PEOPLE[FACE.get(t.who)]?.role(s) || FAMILY_CONTACTS.find(c => c.name === t.who)?.role(s) || ct?.role || '';
    const back = !this.wide && !this.opt.only;
    const section = h(`<section class="ch-thread"${this.pending ? ` data-ev="${esc(this.pending.id)}"` : ''} aria-label="${esc(t.who)}">
      <div class="ch-head">${back ? `<button class="btn icon ch-back" title="${T`Zurück (Esc)`}">${icon('zurueck')}</button>` : ''}
      ${this.avatar(t.who, 32)}<div class="ch-mid"><b class="ch-name">${esc(t.who)}</b>${role ? `<small>${esc(role)}</small>` : ''}</div></div></section>`);
    this.el.append(section);
    if (back) section.querySelector('.ch-back').onclick = () => this.back();
    if (ct && this.opt.onCall && g.contactMet(ct.id) && !g.contactOn(ct.id)) {
      const b = h(`<button class="btn small">${T`Anrufen`}</button>`);
      b.onclick = () => { this.opt.onCall(ct.id); this.render(); }; section.firstElementChild.append(b);
    }
    for (const job of jobList(g).filter(j => j.from === t.who)) {
      const meter = job.progressText && !['fit', 'clean'].includes(JOB[job.id]?.kind);
      const days = daysText(job.daysLeft);
      section.append(h(`<div class="ch-job">${icon('ziel', 18)}<span>${esc(T`Auftrag läuft: ${job.goal || job.title}`)}${days ? ' · ' + esc(days) : ''}</span>
        ${meter ? `<div class="ch-meter"><small>${esc(job.progressText)}</small><div class="bar"><i style="width:${Math.round(job.progress * 100)}%"></i></div></div>` : ''}</div>`));
    }
    this.history(t, newLines, section);
    const foot = h('<div class="ch-foot"></div>');
    if (t.bill) {
      foot.append(...this.billMsg().childNodes);
    } else if (o) {
      foot.innerHTML = this.answers(t.ev, o);
      foot.querySelectorAll('.ev-c').forEach(b => { b.onclick = () => this.choose(Number(b.dataset.choice)); });
    }
    section.append(foot);
    if (!this.mirror) {
      const answer = foot.querySelector('button:enabled'), pc = section.closest('.mkb');
      const back = this.wide ? null : section.querySelector('.ch-back') || section.closest('.modal-card')?.querySelector('.modal-x');
      (answer || back)?.focus({ preventScroll: true });
      // Nach dem Hinsetzen setzt der PC den Fokus noch einmal auf den Programmreiter.
      if (answer && pc) queueMicrotask(() => {
        if (answer.isConnected && pc.querySelector('.mkb-tab.on') === document.activeElement) answer.focus({ preventScroll: true });
      });
    }
  }
  history(t, newLines, section) {
    const g = this.g, s = g.s, o = t.pending?.o;
    const log = h('<div class="ch-log" tabindex="0"></div>'); section.append(log);
    const messages = [...t.msgs];
    if (o) messages.push({ day: o.day, from: t.who, text: question(g, t.ev), job: t.ev.job, read: !!o.seen });
    messages.sort((a, b) => a.day - b.day);
    let day, previous, firstNew, anchor;
    const typed = [];
    for (const m of messages) {
      const fresh = !m.read && !m.me;
      const startsDay = m.day !== day;
      if (startsDay) {
        day = m.day; previous = null;
        log.append(h(`<div class="ch-day"><i></i><span>${esc(dayText(day, s.day, false))}</span><i></i></div>`));
      }
      if (!firstNew && fresh) {
        firstNew = h(`<div class="ch-day ch-new"><i></i>${startsDay ? '' : `<span>${esc(dayText(day, s.day, false))}</span>`}<span class="eyebrow tag">${T`Neu`}</span><i></i></div>`);
        anchor = startsDay ? log.lastElementChild : firstNew;
        log.append(firstNew); previous = null;
      }
      if (m.expired) { log.append(h(`<div class="ch-expired">${esc(m.text)}</div>`)); previous = null; continue; }
      const sender = m.me ? null : senderOf(m);
      const office = OFFICES.has(sender);
      const paragraphs = office ? [m.text] : bubbles(m.text);
      const missed = !m.me && MISSED_JOBS.get(m.text);
      if (missed && missed.from === m.from && s.jobs?.done?.[missed.id] === 'miss' && s.jobs.mute?.[missed.who || missed.contact] > m.day) {
        paragraphs.push(T`Ich meld mich in zwei Monaten wieder.`);
      }
      for (const [i, text] of paragraphs.entries()) {
        if (previous?.sender && previous.sender === sender && !office) previous.row.querySelector('.ch-av')?.remove();
        const tip = !i && TIP_IDS.has(m.id);
        const row = h(`<div class="ch-line ${m.me ? 'own' : 'incoming'}${previous && previous.sender !== sender ? ' swap' : ''}">
          ${!m.me && !office ? this.avatar(sender, 28) : ''}<div class="ch-b ${m.me ? 'me' : 'them'}${fresh ? ' new' : ''}${office ? ' ch-letter' : ''}${m.me && newLines.includes(m) ? ' ch-pop' : ''}">
          ${office ? `<span class="eyebrow tag">${esc(sender)}</span>` : tip ? `<em class="ch-tip">${T`Tipp`}</em>` : ''}${sender && sender !== t.who ? `<b>${esc(sender)}: </b>` : ''}${esc(text)}</div></div>`);
        log.append(row); previous = { row, sender };
        if (!m.me && !office && (fresh || newLines.includes(m))) typed.push({ row, length: text.length });
      }
      const job = JOB[m.job];
      if (job) {
        log.append(h(`<div class="ch-note"><b class="eyebrow tag">${esc(job.title)}</b><span>${icon('ziel', 16)}${esc(job.goal)}</span><span>${icon('uhr', 16)}${T`${job.days} Tage Zeit`}</span></div>`));
        previous = null;
      }
    }
    if (!this.mirror && !ChatView.instant && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches && !document.body.classList.contains('lowfx')) this.type(log, typed.slice(-3));
    if (this.wide && !this.mirror && firstNew && this.finish) {
      const clearNew = () => {
        if (anchor === firstNew) {
          firstNew.querySelector('.tag').remove();
          firstNew.classList.remove('ch-new');
        } else firstNew.remove();
      };
      const finish = this.finish;
      this.finish = () => { finish(); clearNew(); };
    }
    const scroll = () => {
      if (anchor) log.scrollTop += (anchor.getBoundingClientRect().top - log.getBoundingClientRect().top) / (log.getBoundingClientRect().height / log.offsetHeight || 1);
      else log.scrollTop = log.scrollHeight;
    };
    scroll();
    if (!this.mirror) requestAnimationFrame(scroll);
    return log;
  }
  answers(e, o) {
    const choices = this.g.evChoices(e).filter(c => !c.hide);
    if (e.id === 'xmas' && choices[0]?.i === 0) choices[0].hint = T`Beziehung unter Stufe 2: +1`;
    return answerHtml(choices, o.until - this.g.s.day, this.opt.money || fmtUSD);
  }
  type(log, items) {
    if (!items.length) return;
    const tail = [...log.children].slice([...log.children].indexOf(items[0].row));
    for (const node of tail) node.hidden = true;
    const dots = h(`<div class="ch-b them ch-typing" aria-label="${T`Schreibt …`}"><i></i><i></i><i></i></div>`);
    this.finish = () => { clearTimeout(this.timer); dots.remove(); for (const node of tail) node.hidden = false; this.finish = null; };
    const next = index => {
      const item = items[index]; item.row.before(dots);
      this.timer = setTimeout(() => {
        const follow = log.scrollHeight - log.clientHeight - log.scrollTop < 32;
        for (let node = item.row; node && node !== items[index + 1]?.row; node = node.nextElementSibling) node.hidden = false;
        if (index + 1 < items.length) next(index + 1); else this.finishTyping();
        if (follow) log.scrollTop = log.scrollHeight;
      }, Math.min(1400, 500 + 25 * item.length));
    };
    next(0);
  }
  finishTyping() { this.finish?.(); }
  choose(i) {
    const g = this.g, o = g.s.ev?.open, e = chatEvent(g.s);
    if (this.choosing || !o || !e || o !== this.pending || e.from !== this.who) return;
    const c = g.evChoices(e).find(c => c.i === i && c.ok && !c.hide);
    if (!c) return;
    const intro = question(g, e), cash = g.s.cash, begin = g.s.messages.length;
    const footHeight = this.el?.querySelector('.ch-foot')?.offsetHeight || 0;
    this.choosing = true;
    try {
      const reply = g.chooseEvent(i);
      if (g.s.ev.open === o) return;
      if (this.opt.eventChat) this.opt.eventChat(e, intro, c.label, reply, o.day, begin);
      else logEventChat(g, e, intro, c.label, reply, o.day, begin);
      if (g.s.cash !== cash) this.opt.onCash?.();
    } finally { this.choosing = false; }
    dismissChatToasts(this.who);
    const lines = g.s.messages.slice(begin);
    this.render(lines.slice(Math.max(0, lines.findIndex(m => m.me))));
    const foot = this.el?.querySelector('.ch-foot:empty');
    if (foot && footHeight && !ChatView.instant && !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.body.classList.contains('lowfx')) {
      const duration = parseFloat(getComputedStyle(foot).getPropertyValue('--normal'));
      foot.animate([{ height: `${footHeight}px` }, { height: '0px' }], { duration, easing: 'ease-out' });
    }
    this.opt.onRead?.();
  }
}

// Ziffern gehören beim Antworten zum Gespräch, auch wenn gerade die Schließen-Kappe den Fokus hat.
if (typeof document !== 'undefined') document.addEventListener('keydown', e => {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.key === 'Escape') return;
  if (document.body.dataset.mode === 'map' && keyIs('goal', e)) {
    const wait = document.getElementById('evwait');
    if (wait) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) wait.click(); }
    return;
  }
  const scope = document.querySelector('#modal:not(.hidden)') || document.querySelector('#mon3d .mkb[data-tab="msgs"], #mkwin:not(.hidden) .mkb[data-tab="msgs"]');
  const section = scope?.querySelector('.ch-thread');
  if (!section || !section.checkVisibility({ visibilityProperty: true }) || document.querySelector('#pause:not(.hidden), #settings:not(.hidden)')) return;
  if (document.body.dataset.modal === 'event' && keyIs('goal', e)) { e.stopPropagation(); return; }
  if (section.querySelector('.ch-typing') && !section.contains(e.target)) section.dispatchEvent(new Event('click', { bubbles: true }));
  const btn = /^[123]$/.test(e.key) ? section.querySelectorAll('.ev-c')[Number(e.key) - 1] : null;
  if (btn) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) btn.click(); }
  else if (e.code === 'Space' && e.target.closest?.('button')) e.stopPropagation();
}, true);
