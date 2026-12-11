import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { parseAst } from 'rollup/parseAst';
import { DOMParser } from '@xmldom/xmldom';
import { Game } from '../src/sim/game.js';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const hud = read('src/ui/hud.js');
const css = read('src/ui/hud.css');
const jobs = read('src/ui/jobs.js');
const methods = parseAst(hud).body.find((node) => node.declaration?.declarations?.[0]?.id.name === 'HUD_METHODS')
  .declaration.declarations[0].init.properties;

async function loadUi() {
  const hook = registerHooks({
    load(url, context, next) {
      return url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context);
    },
  });
  try { return (await import('../src/ui/ui.js')).UI.prototype; } finally { hook.deregister(); }
}

test('HUD nutzt Symbole und bleibt innerhalb der Monitor- und Knopfvorgaben', () => {
  assert.doesNotMatch(hud + jobs, /[\p{Emoji_Presentation}\uFE0F]/u);
  assert.doesNotMatch(hud + jobs, /<select\b/i);
  assert.doesNotMatch(css, /\.mkb[^{]*::(?:before|after)|backdrop-filter|!important|\binfinite\b/i);
  assert.ok((hud.match(/class="btn[^"\n]*\bprimary\b/g) || []).length <= 1);
  const toast = methods.find((method) => method.key.name === 'toast').value;
  assert.deepEqual(toast.params.map((p) => p.name || p.left.name), ['html', 'kind', 'ms', 'who']);
  assert.equal(toast.params[0].type, 'Identifier');
  assert.deepEqual(toast.params.slice(1, 3).map((p) => p.right.value), ['info', 4500]);
  assert.match(hud, /typeof this\.chatAvatar === 'function'/);
});

test('Toast behält Klassen und HTML und verdrängt ab dem vierten die älteste Meldung', async (t) => {
  const { toast } = await loadUi();
  const HUD_METHODS = { toast };
  const children = [];
  const box = {
    append: (node) => children.push(node),
    get childElementCount() { return children.length; },
    get firstElementChild() { return children[0]; },
  };
  t.mock.method(globalThis, 'setTimeout', () => 0);
  const oldDocument = globalThis.document;
  globalThis.document = {
    querySelector: (selector) => selector === '#toasts' ? box : null,
    createElement() {
      const el = { remove: () => children.splice(children.indexOf(el), 1), querySelector: () => null };
      return { set innerHTML(html) { el.html = html; }, content: { firstElementChild: el } };
    },
  };
  try {
    const first = HUD_METHODS.toast('Eins');
    HUD_METHODS.toast('Zwei', 'good');
    HUD_METHODS.toast('Drei', 'bad');
    const last = HUD_METHODS.toast('<b>Vier</b>', 'msg sonderklasse', 6000, 'Opa');
    assert.equal(children.length, 3);
    assert.ok(!children.includes(first));
    assert.match(last.html, /class="toast msg sonderklasse"/);
    assert.match(last.html, /class="toast-bar"/);
    assert.match(last.html, /class="toast-body"><b>Vier<\/b>/);
    assert.match(last.html, /class="ic"/);
    const chatAvatar = (who, size) => `<i data-who="${who}" data-size="${size}"></i>`;
    let sounds = 0;
    const ui = { chatAvatar, audio: { message() { sounds++; } } };
    const message = HUD_METHODS.toast.call(ui, 'Hallo<br>von Opa <kbd>H</kbd>', 'msg', 6000, 'Opa');
    assert.equal(sounds, 0);
    HUD_METHODS.toast.call(ui, 'Neue Nachricht', 'msg');
    assert.equal(sounds, 1);
    assert.match(message.html, /data-who="Opa" data-size="24"/);
    assert.match(message.html, /Hallo · von Opa<\/span><span class="toast-key"><kbd>H<\/kbd>/);
  } finally {
    if (oldDocument === undefined) delete globalThis.document;
    else globalThis.document = oldDocument;
  }
});

test('Handy-Lektion meldet den Kauf einmal und bleibt beim Wiederherstellen still', async () => {
  const { lessonCard } = await loadUi();
  const messages = [], box = { querySelectorAll: () => [] };
  const ui = { g: { lesson: () => 'phone', has: () => true }, lessonKeyed: () => true,
    dock() {}, keysHint() {}, toast: (...args) => messages.push(args) };
  const previous = globalThis.document;
  globalThis.document = { querySelector: () => box };
  try {
    lessonCard.call(ui, 'phone');
    lessonCard.call(ui, 'phone', true);
    assert.equal(messages.length, 1);
    assert.match(messages[0][0], /Handy bereit.*<kbd/);
  } finally { if (previous === undefined) delete globalThis.document; else globalThis.document = previous; }
});

test('Der Betthinweis bleibt nach dem Aufstehen bis zum nächsten Anvisieren aus', async () => {
  const { prompt } = await loadUi();
  const classes = new Set();
  const node = { classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name) } };
  const oldDocument = globalThis.document;
  globalThis.document = { querySelector: () => node };
  const ui = { w: { mode: 'play', betrieb: { prompt: (_, html) => html } }, monitorUse: () => false, tooEarly: () => false };
  const bed = { prop: { action: 'sleep', hint: 'Schlafen' } };
  try {
    prompt.call(ui, bed);
    assert.match(node.innerHTML, /Schlafen/);
    assert.ok(!classes.has('hidden'));
    ui.sleeping = true;
    prompt.call(ui, bed);
    assert.ok(classes.has('hidden'));
    ui.sleeping = false;
    ui.tooEarly = () => true;
    prompt.call(ui, bed);
    assert.ok(classes.has('hidden'));
    prompt.call(ui, null);
    prompt.call(ui, bed);
    assert.ok(!classes.has('hidden'));
    assert.match(node.innerHTML, /ab 20 Uhr/);
  } finally {
    if (oldDocument === undefined) delete globalThis.document;
    else globalThis.document = oldDocument;
  }
});

test('Die Grenzen für Meldungen und Aufträge stehen in den zuständigen Komponenten', () => {
  assert.match(css, /\.toast\b[^{}]*\{[^}]*block-size:\s*40px\b/);
  assert.match(css, /\.toast-body\b[^{}]*\{[^}]*text-overflow:\s*ellipsis/);
  assert.match(css, /#notice-cards[^{}]*#milestone[^{}]*\{[^}]*background:\s*var\(--glass-raised\)/);
  assert.match(jobs, /const MAX_ROWS = 2\b/);
});

test('Zielwechsel zeigt sofort Teile, Platzierknopf und die Wartezeit des aktuellen Kapitels', async t => {
  const game = new Game();
  game.startTutor();
  const s = game.s, placements = [];
  const ui = Object.assign(Object.create(await loadUi()), {
    g: game, w: { facId: 'kinder', startPlacement: (...args) => placements.push(args) },
    toast() {}, evPill() {}, resume() {},
  });
  const parser = new DOMParser();
  let row;
  const goals = {
    append(node) { row = node; },
    set innerHTML(_) { row = null; },
    get firstElementChild() { return row; },
    get childElementCount() { return Number(!!row); },
    querySelector: () => null, classList: { toggle() {} },
  };
  const previous = globalThis.document;
  t.after(() => { if (previous === undefined) delete globalThis.document; else globalThis.document = previous; });
  globalThis.document = {
    querySelector: () => goals,
    createElement: () => ({
      content: {},
      set innerHTML(html) {
        const node = parser.parseFromString(html, 'text/html').documentElement;
        this.content.firstElementChild = node;
        node.replaceWith = replacement => { row = replacement; };
        node.lastElementChild = node.lastChild;
        if (node.lastChild) node.lastChild.append = child => node.lastChild.appendChild(child);
      },
    }),
  };
  ui.goals();
  game.readLetter('deniz'); game.readLetter('papa');
  ui.goals();
  assert.deepEqual(Array.from(row.getElementsByTagName('em'), el => el.textContent), ['Mainboard', 'Prozessor', 'Netzteil']);

  for (const part of Object.keys(s.loose)) game.pickUp(part);
  const tower = game.facObjects('kinder').find(o => o.type === 'tower');
  for (const part of [...s.inv]) game.installLoose(tower.uid, part);
  game.startMining(tower.uid);
  s.feat = undefined; s.flags.tutor = 0; s.flags.boughtGpu = true; s.envelope = 0;
  for (const goal of game.chapter().goals) { if (goal.id === 'rig2') break; s.goals[goal.id] = true; }
  game.stockAdd({ type: 'tower', kit: true, parts: { mobo: null, cpu: null, psu: null, gpus: [] } });
  ui.goals();
  const button = row.getElementsByTagName('button')[0];
  assert.match(button?.textContent || '', /Aufstellen/);
  button.onclick();
  assert.equal(placements[0][0], 'tower');

  const day = iso => Date.parse(iso + 'T00:00:00Z') / 864e5;
  s.chapter = 3; s.day = day('2017-07-15'); s.unlocked.push('keller', 'werkstatt', 'halle');
  Object.assign(s.goals, { rig2: true, tech: true, rack12: true, rack1: true, rzhalv: true });
  ui.goals();
  assert.match(row.textContent, /Oktober 2017/);
  s.chapter = 2; s.day = day('2012-08-01'); s.unlocked = s.unlocked.filter(id => id !== 'halle');
  Object.assign(s.goals, { wrigs: true, wfpga: true });
  ui.goals();
  assert.match(row.textContent, /Noch keine ASICs im Handel/);
  assert.doesNotMatch(row.textContent, /2013/);
});

test('Alte Spielstände zeigen die ausstehende Nachricht vor dem Tutorialschritt', async t => {
  const ui = Object.assign(Object.create(await loadUi()), { g: new Game(), ideaTick() {}, evWaiting: () => true });
  ui.g.s.feat = undefined;
  const hint = { dataset: {}, classList: { add() {}, remove() {}, toggle() {} } };
  const previous = globalThis.document;
  t.after(() => { if (previous === undefined) delete globalThis.document; else globalThis.document = previous; });
  globalThis.document = { querySelector: () => hint };
  ui.tutorial();
  assert.match(hint.innerHTML, /<kbd[^>]*>G<\/kbd> Nachricht beantworten/);
});

test('Nach dem Schlafen stimmen Spielzeit und sichtbare Zeit auf 07:00 überein', async t => {
  const ui = Object.assign(Object.create(await loadUi()), { g: new Game(), w: {} });
  let wake;
  t.mock.method(globalThis, 'setTimeout', fn => { wake = fn; });
  t.mock.method(globalThis, 'setInterval', () => 0);
  const previous = globalThis.document, raf = globalThis.requestAnimationFrame;
  t.after(() => {
    if (previous === undefined) delete globalThis.document; else globalThis.document = previous;
    if (raf === undefined) delete globalThis.requestAnimationFrame; else globalThis.requestAnimationFrame = raf;
  });
  globalThis.requestAnimationFrame = () => 0;
  globalThis.document = { body: { append() {} }, createElement: () => ({ content: { firstElementChild: { classList: { add() {} } } } }) };
  ui.pendingBtc = () => 0;
  const before = ui.g.s.day;
  ui.sleepScene(true); wake();
  assert.equal(ui.g.s.day, before + 1);
  assert.equal(ui.g.s.frac * 1440, 420);
  assert.equal(ui.w.visFrac, ui.g.s.frac);
});

test('Datum, Kurs, Pauseschild und Tempo haben passende Rasterplätze', () => {
  assert.match(css, /#top #rbox \{[^}]*max-width: min\(352px,/);
  assert.match(css, /#date \.date-day \{ white-space: normal;/);
  assert.match(css, /#top #date \{[^}]*grid-column: 1 \/ -1;[^}]*grid-row: 1;/);
  assert.match(css, /#top #rbox #st-btc \{[^}]*grid-area: 2 \/ 1;/);
  assert.match(css, /#top #pausetag \{[^}]*grid-area: 2 \/ 2;/);
  assert.match(css, /#top #speed \{[^}]*grid-area: 3 \/ 1 \/ auto \/ -1;[^}]*flex-wrap: wrap;/);
  assert.match(css, /body\.at-monitor #top :is\([^)]*#st-btc[^)]*\) \{ display: none; \}/);
});

test('Der Baum verbirgt die ganze Geldtafel, Strom und Lernmarke bleiben kompakt', () => {
  assert.match(css, /body\[data-modal="skills"\] #top \.stats[^{}]*\{ visibility: hidden;/);
  assert.match(css, /#hud #sites \.caps \.cp \{[^}]*white-space: nowrap;/);
  assert.match(css, /#notice-cards :is\([^)]*#lvup \.lv-t1\) \{[^}]*width: fit-content;/);
  assert.match(hud, /b\.onclick = \(\) => this\.company\('expansions'\);\s*el\.append\(b\)/);
  assert.match(css, /\.site:is\([^)]*\.unlock\) \{ display: block;/);
  assert.match(hud, /cb\.onclick = \(\) => this\.company\('expansions'\)/);
});
