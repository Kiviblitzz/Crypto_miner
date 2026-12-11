import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { DOMParser } from '@xmldom/xmldom';
import { Game } from '../src/sim/game.js';
import { EVENT } from '../src/data/events.js';

const hook = registerHooks({ load: (url, ctx, next) => url.endsWith('.css')
  ? { format: 'module', source: '', shortCircuit: true } : next(url, ctx) });
const { ChatView, bubbles, chatThreads, chatAvatar, unreadChats, rememberBill } = await import('../src/ui/chat.js');
const { NACHRICHTEN_METHODS: ui } = await import('../src/ui/nachrichten.js');
hook.deregister();
const read = file => readFileSync(new URL('../src/ui/' + file, import.meta.url), 'utf8');

test('Angebot ohne seen steht vor älteren Chats und bleibt bis zur Wahl vorläufig', () => {
  const o = { id: 'auftrag_opa_leitung', day: 15, until: 25 };
  const s = { ev: { open: o }, messages: [{ day: 16, from: 'Deniz', text: 'Moin!', read: false },
    { day: 17, from: 'Paketdienst', text: 'Ein Paket.' }] };
  const [opa, deniz] = chatThreads(s);
  assert.deepEqual(opa.pending, { e: EVENT[o.id], o });
  assert.equal(opa.day, 15);
  assert.equal(opa.unread, 1);
  assert.equal(opa.msgs.length, 0);
  assert.equal(deniz.who, 'Deniz');
  assert.equal(unreadChats(s), 2);
  o.seen = true;
  assert.equal(unreadChats(s), 1);
  assert.equal(chatThreads(s).length, 2);
});

test('Gesichter haben eine Quelle, Anreden zählen nicht zum Initial', () => {
  assert.equal(ui.chatAvatar, chatAvatar);
  assert.match(chatAvatar('Opa Heinz', 24), /viewBox="0 0 64 64"/);
  assert.match(chatAvatar('Lindentaler Bank', 40), /ch-office/);
  assert.match(chatAvatar('Herr Lindqvist', 32), />L</);
  assert.match(chatAvatar('Herr Krause', 28), />K</);
  assert.match(chatAvatar('Viktor Kral', 24), />V</);
});

test('Auch beim Tageswechsel und beim Schließen eines Fensters gibt es nur eine Eingangsmeldung', () => {
  const g = gameWithOffer(), events = [];
  const view = { ...ui, g, w: {}, evPill() {}, dock() {}, showMsg(m) { events.push(m); },
    eventCard() { assert.fail('Ein Eingang hat das Antwortfenster geöffnet'); } };
  view.tryEvent(); view.tryEvent();
  g.s.day++; view.tryEvent();
  assert.equal(events.length, 1);
  assert.equal(events[0].from, 'Opa Heinz');
  assert.equal(events[0].text, g.evText(EVENT[g.s.ev.open.id], 'title'));
  assert.equal(events[0].open, g.s.ev.open);
  assert.equal(g.s.ev.open.seen, undefined);
});

test('Alle drei Orte verwenden direkte, monitorfähige Antworten', () => {
  const js = read('chat.js') + read('nachrichten.js');
  const css = read('chat.css') + read('nachrichten.css');
  assert.doesNotMatch(js, /class="story event|class="ch-(?:dec|go)"|<select\b|\p{Extended_Pictographic}/u);
  assert.doesNotMatch(css, /::(?:before|after)|backdrop-filter|!important/);
  for (const name of ['open', 'back', 'list', 'thread', 'avatar', 'choose']) assert.equal(typeof ChatView.prototype[name], 'function', name);
  for (const name of ['tryEvent', 'evWaiting', 'evKeyFree', 'evPill', 'evReopen', 'eventCard', 'eventChat', 'phone', 'onMessage']) assert.equal(typeof ui[name], 'function', name);
  assert.equal(chatAvatar.length, 2);
  assert.equal(bubbles('Ey, meine alte Grafikkarte schürft jetzt Bitcoin. Internetgeld, das der Rechner selbst macht!').length, 2);
  assert.deepEqual(bubbles('Recht so. Und nicht am Querschnitt sparen.'), ['Recht so. Und nicht am Querschnitt sparen.']);
});

function gameWithOffer(id = 'auftrag_opa_leitung') {
  const g = new Game();
  g.newGame('normal');
  g.openEvent(EVENT[id], id);
  return g;
}

test('Auftrag ist mit und ohne Tippen vollständig entschieden, bevor seine Reaktion gezeichnet wird', t => {
  const g = gameWithOffer(), before = structuredClone(g.s), initial = ChatView.instant;
  let seed;
  t.mock.method(Math, 'random', () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296));
  function run(instant) {
    g.s = structuredClone(before); seed = 49;
    ChatView.instant = instant;
    const o = g.s.ev.open, who = EVENT[o.id].from;
    let draws = 0;
    const view = { g, who, pending: o, opt: {}, render(lines) {
      draws++;
      assert.equal(g.s.ev.open, null);
      assert.equal(g.jobs()[0].daysLeft, 60);
      assert.equal(lines[0].me, true);
      assert.equal(lines[0].text, 'Machen');
      assert.match(lines.at(-1).text, /Recht so/);
    } };
    ChatView.prototype.choose.call(view, 0);
    ChatView.prototype.choose.call(view, 0);
    assert.equal(draws, 1);
    return structuredClone(g.s);
  }
  try { assert.deepEqual(run(false), run(true)); }
  finally { ChatView.instant = initial; }
});

test('Nur sichtbare Antworten, höchstens ein Hauptknopf und die Original-Indizes trotz ausgeblendeter Wahl', () => {
  const g = gameWithOffer('mahnung'), o = g.s.ev.open;
  const html = ChatView.prototype.answers.call({ g, opt: {} }, EVENT[o.id], o);
  const choices = g.evChoices(EVENT[o.id]);
  assert.ok(choices.some(c => c.hide));
  assert.equal((html.match(/<button\b/g) || []).length, choices.filter(c => !c.hide).length);
  assert.equal((html.match(/class="btn ev-c primary"/g) || []).length, 1);
  for (const c of choices) assert.equal(html.includes(`data-choice="${c.i}"`), !c.hide);
});

test('Kontakt-Begrüßung erscheint nach der Zusage, einmal gespeichert und im Gespräch der Beteiligten', () => {
  const g = gameWithOffer('kemal'), o = g.s.ev.open;
  ChatView.prototype.choose.call({ g, who: 'Deniz', pending: o, opt: {}, render() {} }, 0);
  const threads = chatThreads(g.s), deniz = threads.find(t => t.who === 'Deniz');
  const reply = threads.find(t => t.who === 'Kemal').msgs.at(-1);
  assert.equal(deniz.msgs.at(-2).text, 'Nummer speichern');
  assert.equal(deniz.msgs.at(-1), reply);
  assert.equal(g.s.messages.filter(m => m.text === reply.text).length, 1);
});

test('G bleibt beim Bezahlziel frei für die Antwort, Esc lässt sie offen', () => {
  const g = gameWithOffer(), view = { ...ui, g, shownGoal: { action: true }, goalPlace: 'tower', goalLine: 'Gehäuse aufstellen' };
  const open = g.s.ev.open;
  assert.equal(view.evKeyFree(), true);
  view.modalKind = 'event'; view.eventView = { who: 'Opa Heinz' };
  assert.equal(view.evWaiting(), null);
  view.modalKind = null;
  assert.equal(view.evWaiting().o, open);
  for (const mode of [{ wide: true, opt: {} }, { wide: false, opt: { only: 'Opa Heinz' } }]) {
    assert.equal(ChatView.prototype.back.call({ ...mode, who: 'Opa Heinz' }), false);
  }
});

test('Die Simulationsfrist protokolliert den Ablauf im Gespräch ohne erfundene Spielerantwort', () => {
  const g = gameWithOffer(), s = g.s, e = EVENT[s.ev.open.id];
  s.flags.miningStarted = true;
  const uiState = { ...ui, g, chatDay: s.day, chatEvent: s.ev.open, pendingChat: { o: s.ev.open, e, state: s, intro: g.evText(e) } };
  const start = s.day;
  s.day = s.ev.open.until + 1;
  g.checkEvents();
  const el = { querySelector: () => null, classList: { toggle() {} } };
  let removed = 0;
  uiState.eventToast = { o: uiState.chatEvent, el: { remove() { removed++; } } };
  uiState.evPill(el); uiState.evPill(el);
  assert.equal(removed, 1);
  const thread = chatThreads(s).find(t => t.who === e.from);
  assert.equal(s.jobs.done.opa_leitung, 'no');
  assert.equal(thread.msgs.at(-2).day, start);
  assert.equal(thread.msgs.at(-1).expired, true);
  assert.equal(thread.msgs.at(-1).text, 'Keine Antwort – Angebot verfallen.');
  assert.equal(thread.msgs.at(-1).day, s.day);
  assert.equal(thread.msgs.filter(m => m.expired).length, 1);
  assert.ok(thread.msgs.every(m => !m.me));
});

test('Fällige Rechnung führt vor und nach billsDay zum selben Gespräch und zählt nur einmal', () => {
  const g = new Game(), s = g.s;
  s.cash = 40; s.envelope = 0; s.messages = [];
  s.bills.acc = { m: '2010-10', fac: { kinder: { rent: 300, elec: 80, kwh: 100 } }, other: {} };
  assert.equal(g.issueBill().st, 'open');
  for (const withEvent of [false, true]) {
    if (withEvent) g.billsDay();
    const [thread] = chatThreads(s);
    assert.equal(thread?.who, 'Herr Krause');
    assert.equal(thread.unread, 1);
    assert.equal(unreadChats(s), 1);
    assert.equal(ui.evWaiting.call({ g }).who, thread.who);
  }
});

test('Alte Mahnungen und Papas Antwort aus dem Briefkasten gehören zum selben Gespräch', () => {
  const msgs = [{ day: 1, from: 'Briefkasten', text: 'Letzte Mahnung' },
    { day: 2, from: 'Papa', replyTo: 'Briefkasten', text: 'Ich helfe.' },
    { day: 3, from: 'Lindentaler Bank', text: 'Monatsabrechnung Oktober 2010: 380 $ abgebucht.' }];
  const threads = chatThreads({ messages: msgs });
  assert.deepEqual(threads.map(t => t.who), ['Herr Krause', 'Papa']);
  assert.deepEqual(threads[0].msgs, msgs);
});

test('Neue Rechnung und ein anderer offener Auftrag bleiben beide über G erreichbar', () => {
  const g = gameWithOffer(), s = g.s, opened = [];
  s.bills.open = { amt: 380, fee: 0, stage: 0, since: s.day, due: s.day + 7 };
  const msg = rememberBill(s);
  const view = { ...ui, g, w: {}, stickyModal: () => false, eventCard: e => opened.push(e.from) };
  view.evReopen(); msg.read = true; view.evReopen();
  assert.deepEqual(opened, ['Herr Krause', 'Opa Heinz']);
  s.bills.open.stage++; s.bills.open.due += 7; s.bills.open.fee = 8;
  assert.equal(rememberBill(s).read, false);
  assert.equal(chatThreads(s).find(t => t.who === 'Herr Krause').msgs.length, 2);
});

test('Weihnachten mit 40 Dollar empfiehlt die erste bezahlbare Antwort', () => {
  const g = gameWithOffer('xmas');
  g.s.cash = 40;
  const html = ChatView.prototype.answers.call({ g, opt: {} }, EVENT.xmas, g.s.ev.open);
  assert.match(html, /class="btn ev-c primary" data-choice="1"/);
  assert.match(html, /data-choice="0" disabled/);
  assert.match(html, /<small[^>]*>[^<]*−60[^<]*<\/small>/);
});

function decemberGame(eve) {
  const g = new Game(), s = g.s;
  s.day = Date.UTC(2010, 11, eve) / 86400000;
  s.chapter = 1; s.unlocked.push('keller'); s.flags.miningStarted = true;
  s.jobs.gk = 1000 + Object.keys(s.goals).length; s.jobs.gDay = s.day - 60;
  for (const e of Object.values(EVENT)) if (e.id !== 'xmas') s.ev.done[e.id] = s.day;
  s.ev.last = s.day - 4;
  assert.equal(g.jobQuiet(), true);
  assert.equal(g.jobOffer()?.id, 'opa_leitung');
  return g;
}

test('Weihnachten und Opas fälliger Auftrag kommen über Tageswechsel nacheinander an', () => {
  const g = decemberGame(22), s = g.s;
  const arrivals = [];
  const view = { ...ui, g, w: {}, evPill() {}, dock() {}, showMsg() { arrivals.push(this.evWaiting().e.id); } };
  g.on('event', () => view.tryEvent());
  g.advanceDay();
  assert.equal(s.ev.open?.id, 'xmas');
  g.advanceDay();
  assert.equal(s.ev.open?.id, 'xmas');
  g.chooseEvent(1);
  for (let i = 0; i < 10 && !s.ev.open; i++) g.advanceDay();
  assert.equal(s.ev.open?.id, 'auftrag_opa_leitung');
  assert.deepEqual(arrivals, ['xmas', 'auftrag_opa_leitung']);
});

test('Weihnachten wartet auch dann, wenn Opas Angebot über das Kalenderfenster offen bleibt', () => {
  const g = decemberGame(21);
  g.advanceDay();
  assert.equal(g.s.ev.open?.id, 'auftrag_opa_leitung');
  for (let day = 23; day <= 29; day++) g.advanceDay();
  assert.equal(g.s.ev.open?.id, 'auftrag_opa_leitung');
  g.chooseEvent(1);
  g.advanceDay();
  const next = ui.evWaiting.call({ g });
  assert.equal(next?.e.id, 'xmas');
});

function useDocument(t, doc) {
  const old = globalThis.document;
  globalThis.document = doc;
  t.after(() => { if (old === undefined) delete globalThis.document; else globalThis.document = old; });
}

test('Rechnungsantworten öffnen Details und bezahlen genau einmal, auch beim erneuten Klick', t => {
  const parser = new DOMParser();
  useDocument(t, { querySelectorAll: () => [], createElement: () => ({
    content: {},
    set innerHTML(html) {
      const node = parser.parseFromString(html, 'text/html').documentElement;
      node.querySelectorAll = tag => Array.from(node.getElementsByTagName(tag));
      for (const b of node.querySelectorAll('button')) b.dataset = { choice: b.getAttribute('data-choice') };
      this.content.firstElementChild = node;
    },
  }) });
  for (const action of ['cash', 'papa', 'coins', 'later']) {
    const g = new Game(), s = g.s;
    s.cash = 40; s.envelope = 0;
    s.bills.acc = { m: '2010-10', fac: { kinder: { rent: 300, elec: 80, kwh: 100 } }, other: {} };
    g.issueBill();
    if (action === 'cash') s.cash = 400;
    if (action === 'coins') s.wallet.BTC.ex = 500 / g.price('BTC');
    if (action === 'papa' || action === 'later') g.billsDay();
    let details = 0;
    const view = Object.assign(Object.create(ChatView.prototype), { g, who: 'Herr Krause', pending: s.ev.open,
      opt: { onBank: () => details++ }, render() {} });
    rememberBill(s); rememberBill(s);
    const buttons = ui.billMsg.call({ g, phoneChat: view }).querySelectorAll('button');
    const get = id => buttons.find(b => b.dataset.choice === id);
    get('details').onclick(); assert.equal(details, 1); assert.equal(g.owed(), 380);
    assert.equal(!!get('cash'), action === 'cash');
    get(action).onclick(); get(action).onclick();
    assert.equal(g.owed(), action === 'later' ? 380 : 0);
    assert.equal(s.ev.open, null);
    const messages = chatThreads(s).find(t => t.who === view.who).msgs;
    assert.equal(messages.filter(m => m.id.startsWith('bill:')).length, 1);
    assert.equal(messages.filter(m => m.me).length, 1);
    if (action === 'papa') assert.equal(s.papaLoan.help, 1);
    if (action === 'cash') assert.equal(s.cash, 20);
  }
});

test('Monitorbild lässt Zähler und Toast stehen, Lesen am PC aktualisiert Liste, Reiter und passenden Toast', t => {
  const g = gameWithOffer(), o = g.s.ev.open, toasts = new Set(), badges = [], counts = [];
  useDocument(t, { querySelector: () => null, querySelectorAll: () => [...toasts] });
  const messenger = { ...ui, g, w: {}, anyPanelOpen: () => false, toast(html) {
    const el = { html, dataset: {}, remove() { toasts.delete(el); } };
    toasts.add(el); return el;
  } };
  const msg = { from: 'Opa Heinz', text: 'Ein sehr langer Eingang mit Datum und einem ziemlich langen Betreff.', open: o };
  messenger.showMsg(msg); messenger.showMsg({ from: 'Mama', text: 'Moin' });
  assert.equal(toasts.size, 2);
  assert.ok([...toasts].every(el => el.html.replace(/<[^>]*>/g, '').length <= 44));
  let mirror = true;
  const view = Object.assign(Object.create(ChatView.prototype), { g, who: msg.from,
    opt: { onRead: () => badges.push(unreadChats(g.s)) }, el: { clientWidth: 1000, closest: () => mirror, replaceChildren() {} },
    thread() {}, list(ts) { counts.push(ts.find(t => t.who === msg.from).unread); } });
  view.render(); assert.equal(toasts.size, 2);
  mirror = false; view.render(); messenger.showMsg(msg);
  assert.deepEqual(counts, [1, 0]);
  assert.deepEqual(badges, [unreadChats(g.s)]);
  assert.deepEqual([...toasts].map(el => el.dataset.chatFrom), ['Mama']);
  messenger.toast('Nachzügler').dataset.chatFrom = msg.from;
  view.pending = o; view.el = null; view.render = () => {};
  view.choose(1);
  assert.deepEqual([...toasts].map(el => el.dataset.chatFrom), ['Mama']);
});

test('Das breite PC-Gespräch öffnet auch ohne Antwortknopf und Zurück-Taste', t => {
  const section = { append() {}, closest: () => null, querySelector: () => null };
  useDocument(t, { createElement: () => ({ content: { firstElementChild: section } }) });
  const g = new Game(), view = { g, wide: true, opt: {}, avatar: () => '', el: section, history() {} };
  ChatView.prototype.thread.call(view, { who: 'Herr Krause', msgs: [] }, []);
});

test('Der Chat zeigt nur Aufträge des Gesprächspartners, auch bei lückenhafter Auftragsliste', t => {
  const html = [];
  const section = { append() {}, closest: () => null, querySelector: () => null };
  useDocument(t, { createElement: () => ({
    content: { firstElementChild: section }, set innerHTML(value) { html.push(value); },
  }) });
  const g = new Game();
  g.jobs = () => [null, {}, { title: 'Ohne Absender' }, { from: 'Mama', goal: 'Fremder Auftrag' },
    { from: 'Deniz', goal: 'Karte einbauen', daysLeft: 1 }];
  const view = { g, wide: true, opt: {}, avatar: () => '', el: section, history() {} };
  ChatView.prototype.thread.call(view, { who: 'Deniz', msgs: [] }, []);
  const jobs = html.filter(line => line.includes('class="ch-job"'));
  assert.equal(jobs.length, 1);
  assert.match(jobs[0], /Karte einbauen · noch 1 Tag/);
});

test('Nachrichten ohne Absender erscheinen weder im Gespräch noch im Ungelesen-Zähler', () => {
  const deniz = { from: 'Deniz', day: 1, text: 'Moin!' };
  const state = { messages: [null, {}, { from: '', text: 'Leer' }, deniz] };
  const threads = chatThreads(state);
  assert.deepEqual(threads.map(t => [t.who, t.msgs]), [['Deniz', [deniz]]]);
  assert.equal(unreadChats(state), 1);
});

test('Alte Ablaufzeilen zählen nicht mit, und der Frist-Chip lässt Platz für das Ungelesen-Abzeichen', t => {
  const g = gameWithOffer('kemal'), s = g.s, rows = [], parser = new DOMParser();
  s.ev.open.until = s.day + 9;
  s.ev.open.seen = true;
  s.messages = [
    { day: s.day, from: 'Herr Lindqvist', text: 'Keine Antwort – Angebot verfallen.', expired: true, read: false },
    { day: s.day, from: 'Deniz', text: 'Moin!', read: false },
  ];
  useDocument(t, { createElement: () => ({
    content: {},
    set innerHTML(html) {
      const node = parser.parseFromString(html, 'text/html').documentElement;
      node.append = child => node.appendChild(child);
      this.content.firstElementChild = node;
    },
  }) });
  const el = { prepend(list) { this.list = list; } };
  ChatView.prototype.list.call({ g, el, avatar: () => '' }, chatThreads(s));
  for (const row of Array.from(el.list.getElementsByTagName('button'))) {
    const spans = Array.from(row.getElementsByTagName('span'));
    const textOf = name => spans.find(span => (span.getAttribute('class') || '').split(' ').includes(name))?.textContent.trim();
    rows.push([row.getAttribute('data-who'), textOf('ch-deadline'), textOf('ch-n')]);
  }
  assert.deepEqual({ total: unreadChats(s), rows }, {
    total: 1, rows: [['Deniz', '9 T.', '1'], ['Herr Lindqvist', undefined, undefined]],
  });
});

test('Am breiten PC bleibt der Neu-Trenner auch ohne Tippanimation beim ersten Lesen sichtbar', t => {
  const nodes = [];
  useDocument(t, {
    body: { classList: { contains: cls => cls === 'lowfx' } },
    createElement: () => ({ content: {}, set innerHTML(html) {
      const node = {
        html, append(child) { this.lastElementChild = child; }, remove() { this.removed = true; },
        getBoundingClientRect: () => ({ top: 0, height: 100 }),
      };
      this.content.firstElementChild = node;
      nodes.push(node);
    } }),
  });
  const previous = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = callback => callback();
  t.after(() => {
    if (previous === undefined) delete globalThis.requestAnimationFrame;
    else globalThis.requestAnimationFrame = previous;
  });
  const view = { g: { s: { day: 1 } }, wide: true, avatar: () => '', type: () => assert.fail('Tippanimation im Sparmodus') };
  ChatView.prototype.history.call(view, { msgs: [{ from: 'Deniz', text: 'Moin!', day: 1 }] }, [], { append() {} });
  assert.ok(nodes.some(node => node.html.includes('ch-new') && !node.removed));
});

test('Scrollziel enthält den Tag, lange Verläufe und breite Monitore behalten die Antwortleiste', () => {
  const js = read('chat.js'), css = read('chat.css');
  assert.match(js, /anchor = startsDay \? log\.lastElementChild : firstNew/);
  assert.match(js, /startsDay \? '' : .*dayText\(day, s\.day, false\)/);
  assert.match(js, /anchor\.getBoundingClientRect/);
  assert.match(css, /--ch-measure: 640px/);
  assert.match(css, /\.ch-wide \.ch-log[^}]+max-width: var\(--ch-measure\)/);
  assert.match(css, /\.ch-wide \.ch-b \{ font-size: var\(--fs-lg\)/);
  assert.match(css, /\.ch-log \{ flex: 1 1 0/);
  assert.match(css, /\.ch-foot \{ flex: none; max-height: calc\(100% -/);
  assert.match(css, /\.ch-list, \.ch-log, \.ch-foot \{[^}]*overflow: auto/);
  assert.match(css, /:is\(\.ch-row, \.ch-log\):focus-visible \{ box-shadow: inset/);
  assert.doesNotMatch(js, /\|\| log\)\.focus|!chosen\) el\.querySelector\('button'\)\?\.focus/);
});

test('Kosten und Grund stehen unter dem Titel und erreichen mindestens 4,5 zu 1', () => {
  const css = read('chat.css'), tokens = read('../style.css');
  assert.match(css, /\.ev-c small \{ grid-column: 1 \/ -1; color: var\(--text2\)/);
  assert.match(css, /\.ev-c:disabled \{ --button-face: var\(--well\); opacity: 1;/);
  function luminance(token) {
    const hex = tokens.match(new RegExp(token + ':\\s*#([0-9a-f]{6})'))[1];
    const rgb = hex.match(/../g).map(x => parseInt(x, 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
  }
  assert.ok((luminance('--text2') + .05) / (luminance('--well') + .05) >= 4.5);
});
