import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { Game } from '../src/sim/game.js';
import { EVENT } from '../src/data/events.js';

const hook = registerHooks({ load: (url, ctx, next) => url.endsWith('.css')
  ? { format: 'module', source: '', shortCircuit: true } : next(url, ctx) });
const { ChatView, bubbles, chatThreads, chatAvatar, unreadChats } = await import('../src/ui/chat.js');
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
  uiState.evPill(el); uiState.evPill(el);
  const thread = chatThreads(s).find(t => t.who === e.from);
  assert.equal(s.jobs.done.opa_leitung, 'no');
  assert.equal(thread.msgs.at(-2).day, start);
  assert.equal(thread.msgs.at(-1).expired, true);
  assert.equal(thread.msgs.at(-1).day, s.day);
  assert.equal(thread.msgs.filter(m => m.expired).length, 1);
  assert.ok(thread.msgs.every(m => !m.me));
});
