import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { parseAst } from 'rollup/parseAst';
import { DOMParser } from '@xmldom/xmldom';
import { Game } from '../src/sim/game.js';
import { Group, Mesh, PerspectiveCamera, PlaneGeometry, Vector3 } from 'three';
import { monitorPose } from '../src/world/monitor.js';
import { skalaFaktor } from '../src/ui/skala.js';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const hud = read('src/ui/hud.js');
const css = read('src/ui/hud.css');
const jobs = read('src/ui/jobs.js');

test('Die vier HUD-Spalten enden vor der projizierten Monitorfläche', t => {
  const style = read('src/style.css');
  const token = name => Number(style.match(new RegExp(name + ':\\s*(\\d+)px'))[1]);
  const strip = token('--sp-6'), pad = token('--sp-1');
  const auftrag = read('src/ui/auftrag.css');
  assert.match(auftrag, /max-height: calc\(var\(--top-h\) \+ var\(--sp-6\)\)/);
  assert.match(auftrag, /--auftrag-breite: min\(420px, calc\(var\(--ui-breite\) \* \.30 - var\(--sp-2\)\)\)/);
  assert.match(read('src/ui/market.js'), /2 \* parseFloat\(root.getPropertyValue\('--top-h'\)\)/);
  assert.match(css, /--pc-band-h: var\(--sp-6\)/);
  assert.match(css, /--pc-lane: calc\(var\(--ui-breite\) \/ 4\)/);
  assert.match(css, /body\.at-monitor #hud #top \{ top: var\(--sp-1\)/);
  assert.match(css, /body\.at-monitor #hud #top \.stats \{[^}]*max-height: var\(--pc-band-h\)/);
  assert.match(css, /body\.at-monitor #hud #notices \{[^}]*left: calc\(var\(--pc-lane\) \+ var\(--sp-2\)\)/);
  assert.match(css, /body\.at-monitor #hud #toasts \{[^}]*--top-h: calc\(var\(--sp-1\) \+ var\(--pc-band-h\)\);[^}]*margin-left: calc\(var\(--pc-lane\) \/ 2\)/);
  assert.match(css, /body\.at-monitor #xpbox \{[^}]*inset: calc\(var\(--pc-band-h\) \+ var\(--sp-2\)\) var\(--edge-gap\)/);
  const clockHeight = token('--fs-sm') * 1.1 + token('--sp-4');
  assert.ok(clockHeight <= strip);
  assert.ok(strip + token('--sp-2') > pad + clockHeight + 2);
  assert.match(css, /#xpbox \.xp:not\(:last-child\) \{ display: none/);
  const mesh = new Mesh(new PlaneGeometry(.49, .285));
  const restore = ['innerWidth', 'innerHeight'].map(name => Object.getOwnPropertyDescriptor(globalThis, name));
  t.after(() => ['innerWidth', 'innerHeight'].forEach((name, i) => {
    if (restore[i]) Object.defineProperty(globalThis, name, restore[i]); else delete globalThis[name];
  }));
  for (const [width, height] of [[1366, 768], [1920, 1080], [2560, 1440]]) {
    Object.assign(globalThis, { innerWidth: width, innerHeight: height });
    const scale = skalaFaktor(height), camera = new PerspectiveCamera(65, width / height, .01, 100);
    const pose = monitorPose({ camera, room: { screens: [{ mesh, kind: 'pc' }] } }, 2 * token('--top-h') * scale);
    camera.position.copy(pose.pos); camera.quaternion.copy(pose.q); camera.updateMatrixWorld();
    // Außenkante des 52 × 32 cm großen Monitorrahmens, vor seiner Rundung.
    const corner = new Vector3(-.26, .16, 0).project(camera);
    const unterkante = (pad + token('--top-h') + strip) * scale;
    assert.ok(unterkante < (1 - corner.y) * height / 2, width + ' px');
    const geldLinks = width * .30 + token('--edge-gap') * scale;
    const karteRechts = geldLinks - token('--sp-2') * scale;
    const geldRechts = geldLinks + .18 * width, toastLinks = .5 * width + token('--sp-2') * scale;
    assert.ok(karteRechts < geldLinks && geldRechts < toastLinks);
    assert.ok(width / scale / 4 - 2 * token('--sp-2') >= 320);
  }
});

test('Inspektor, Baum und Lernkarte halten benachbarte Hinweise frei', () => {
  assert.match(css, /#inspector:not\(\.hidden\)[^{}]*#hud #toasts\s*\{[^}]*--notice-height/);
  assert.match(css, /body\[data-modal="skills"\] #hud #toasts\s*\{[^}]*inset: var\(--edge-gap\) auto auto var\(--edge-gap\);[^}]*width: var\(--hud-money-width\)/);
  assert.match(css, /\.toast:has\(~ \.toast:not\(\.location-toast\)\) \{ display: none/);
  assert.match(css, /:has\(#lvup\) #clickhint\s*\{[^}]*display: none/);
  assert.match(css, /#hud #prompt kbd\s*\{[^}]*margin-inline-end: var\(--sp-2\)/);
});

test('Wallet pulsiert auf dem sichtbaren Betrag nur bei erlaubter Bewegung', () => {
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\)\s*\{\s*body:not\(\.lowfx\) #st-wallet\.rise \.wv\s*\{[^}]*animation: cashflash/);
});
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

function withDocument(t, doc) {
  const previous = globalThis.document;
  t.after(() => { if (previous === undefined) delete globalThis.document; else globalThis.document = previous; });
  globalThis.document = doc;
}

test('PC-Rahmen beginnt unter der höheren HUD-Tafel und schrumpft wieder bis zur Mindesthöhe', async t => {
  const ui = await loadUi(), root = {}, hoehen = [];
  let leiste = 72, auftrag = 60;
  const elemente = {
    '#top': { getBoundingClientRect: () => ({ bottom: leiste }) },
    '.hud-goal-slot': { getBoundingClientRect: () => ({ bottom: auftrag }) },
    '#dock': {}, '#modal .modal-card': { offsetWidth: 700 },
    '#mkwin:not(.hidden)': { style: { setProperty: (name, wert) => hoehen.push([name, wert]) } },
  };
  withDocument(t, { documentElement: root, querySelector: sel => elemente[sel] || null, body: { classList: { toggle() {} } } });
  const vorher = Object.getOwnPropertyDescriptors(globalThis);
  t.after(() => {
    for (const k of ['innerWidth', 'getComputedStyle']) {
      if (vorher[k]) Object.defineProperty(globalThis, k, vorher[k]); else delete globalThis[k];
    }
  });
  Object.assign(globalThis, { innerWidth: 1366, getComputedStyle: () => ({ getPropertyValue: () => '76px' }) });
  ui.dockFit();
  auftrag = 112; ui.dockFit();
  leiste = 132; ui.dockFit();
  auftrag = 40; leiste = 68; ui.dockFit();
  assert.deepEqual(hoehen, ['76px', '112px', '132px', '76px'].map(h => ['--top-h', h]));
});

test('Drei Zeitknöpfe zeigen Symbole, die belegte Taste und das aktive Tempo', async t => {
  const ui = Object.assign(Object.create(await loadUi()), { g: { s: { speed: 0, flags: {} } }, speedOk: () => true });
  const bar = { children: [], classList: { toggle() {} }, append(button) { this.children.push(button); } };
  withDocument(t, {
    querySelector: () => bar,
    createElement() {
      const b = { small: {}, querySelector() { return this.small; }, classList: { toggle() {} }, setAttribute(name, val) { this[name] = val; } };
      return { set innerHTML(html) { b.html = html; }, content: { firstElementChild: b } };
    },
  });
  ui.speedBar();
  assert.equal(bar.children.length, 3);
  for (const b of bar.children) assert.equal(b.html.match(/<svg\b/g)?.length, 1);
  assert.match(bar.children[2].html, /<kbd>Leertaste<\/kbd>/);
  assert.doesNotMatch(bar.children[0].html, />II</);
  assert.match(bar.children[0].html, /title="Pause/);
  assert.equal(bar.children[0]['aria-pressed'], true);
  ui.setSpeed(1);
  assert.deepEqual(bar.children.map(b => b['aria-pressed']), [false, true, false]);
  ui.setSpeed(2);
  assert.equal(bar.children[1].small.textContent, '60×');
  assert.equal(bar.children[2].small.textContent, '');
  assert.equal(ui.spultVor(), false);
  ui.waitRun = { state: ui.g.s, target: { text: 'Warteziel' } };
  ui.g.s.speed = 6;
  ui.paintSpeed();
  assert.equal(bar.children[2]['aria-pressed'], true);
  assert.equal(bar.children[2].small.textContent, '8 Tage/s');
});

test('Chat und Börsenziel sitzen auf der Oberkante des gedrehten Werkstattmonitors', async t => {
  const proto = await loadUi(), mesh = new Mesh(new PlaneGeometry(.49, .285)), desk = new Group();
  desk.position.set(2, 1, 7); desk.rotation.y = Math.PI; desk.add(mesh); mesh.position.set(.1, .32, .2);
  const prop = { label: 'PC-Monitor', home: true, c: [91, 92, 93], s: [.55, .4, .12] };
  const projections = [], label = {}, distance = {};
  const badge = { classList: { add() {}, toggle() {}, remove() {} }, style: {}, querySelector: s => s === '.om-t' ? label : distance };
  const doc = { querySelector: () => badge, getElementById: () => badge, querySelectorAll: () => [] };
  const ui = Object.assign(Object.create(proto), {
    g: { s: { flags: { miningStarted: true }, chapter: 2, messages: [] }, has: () => true },
    w: { mode: 'play', facId: 'werkstatt', room: { screens: [{ mesh, kind: 'pc' }], props: [{ action: 'market', label: 'Alter Fernseher' }, prop] },
      toScreen(...point) { projections.push(point); return { on: false, dist: 1.5, side: -1, front: true, y: 200 }; } },
    goalLine: 'Börse ansehen',
  });
  withDocument(t, doc);
  // Ein anvisierter Monitor braucht keinen sichtbaren Zielpfeil.
  ui.w.aim = { prop };
  ui.objMarker(); ui.msgMark(true);
  assert.equal(ui.objTarget.label, 'Börse');
  assert.equal(projections.length, 2);
  for (const point of projections) assert.ok(new Vector3(...point).distanceTo(new Vector3(1.9, 1.48, 6.8)) < 1e-8);
});

test('Die wartende Mahnung ersetzt Zahlungsziel und doppelte Meldungen', async t => {
  const waiting = { who: 'Herr Krause', e: { id: 'mahnung' } };
  const g = { s: { chapter: 0, bills: { open: {} } }, blocker: () => ({ kind: 'bill', text: 'Miete und Strom bezahlen' }),
    evText: () => 'Miete und Strom sind offen', jobs: () => [] };
  const ui = Object.assign(Object.create(await loadUi()), { g, evWaiting: () => waiting, evPill(el) { el.append('Wartezeile'); } });
  const rows = [], el = { append: s => rows.push(s), querySelector: () => null, classList: { toggle() {} } };
  withDocument(t, { querySelector: () => el });
  ui.goals();
  assert.deepEqual(rows, ['Wartezeile']);
  assert.equal(ui.toast('Miete und Strom sind offen', 'bad'), undefined);
  assert.equal(ui.toast('Herr Krause: Miete und Strom sind offen <kbd>G</kbd>', 'msg', 6000, 'Herr Krause'), undefined);
});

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
  const s = game.s, placements = [], marker = [];
  const ui = Object.assign(Object.create(await loadUi()), {
    g: game, w: { facId: 'kinder', mode: 'play', startPlacement: (...args) => placements.push(args) },
    objMarker() { marker.push(this.auftragSchritt.id); },
    toast() {}, evPill() {}, resume() {},
  });
  const parser = new DOMParser();
  let row;
  const goals = {
    prepend(node) { row = node; },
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
        node.remove = () => { if (row === node) row = null; };
        node.classList = { add() {}, remove() {} };
        node.querySelector = () => null;
        Object.defineProperty(node, 'innerHTML', { get: () => [...node.childNodes].join('') });
        node.lastElementChild = node.lastChild;
        if (node.lastChild) node.lastChild.append = child => node.lastChild.appendChild(child);
      },
    }),
  };
  t.mock.timers.enable({ apis: ['setTimeout'] });
  ui.goals();
  game.readLetter('deniz');
  ui.goals();
  assert.match(row.textContent, /Sieh dich/);
  t.mock.timers.tick(600);
  assert.match(row.textContent, /3\/18.*Papas Umschlag/);
  assert.equal(marker.at(-1), 'envelope');
  game.readLetter('papa');
  ui.goals();
  t.mock.timers.tick(600);
  assert.deepEqual(Array.from(row.getElementsByTagName('em'), el => el.textContent), ['Mainboard', 'Prozessor', 'Netzteil']);
  assert.equal(marker.at(-1), 'parts');

  for (const part of Object.keys(s.loose)) game.pickUp(part);
  const tower = game.facObjects('kinder').find(o => o.type === 'tower');
  for (const part of [...s.inv]) game.installLoose(tower.uid, part);
  game.startMining(tower.uid);
  s.feat = undefined; s.flags.tutor = 0; s.flags.boughtGpu = true; s.envelope = 0;
  for (const goal of game.chapter().goals) { if (goal.id === 'rig2') break; s.goals[goal.id] = true; }
  game.stockAdd({ type: 'tower', kit: true, parts: { mobo: null, cpu: null, psu: null, gpus: [] } });
  ui.goals();
  t.mock.timers.tick(600);
  const button = row.getElementsByTagName('button')[0];
  assert.match(button?.textContent || '', /Aufstellen/);
  button.onclick();
  assert.equal(placements[0][0], 'tower');

  const day = iso => Date.parse(iso + 'T00:00:00Z') / 864e5;
  s.chapter = 3; s.day = day('2017-07-15'); s.unlocked.push('keller', 'werkstatt', 'halle');
  Object.assign(s.goals, { rig2: true, tech: true, rack12: true, rack1: true, rzhalv: true });
  ui.goals();
  t.mock.timers.tick(600);
  assert.match(row.textContent, /Oktober 2017/);
  s.chapter = 2; s.day = day('2012-08-01'); s.unlocked = s.unlocked.filter(id => id !== 'halle');
  Object.assign(s.goals, { wrigs: true, wfpga: true });
  ui.goals();
  assert.match(row.textContent, /Noch keine ASICs im Handel/);
  assert.match(row.textContent, /Vorspulen bis Februar 2013/);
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
  assert.match(css, /#top #rbox \{[^}]*justify-self: end;[^}]*width: max-content;/);
  assert.match(css, /#date \.date-day \{ white-space: nowrap;/);
  assert.match(css, /#top #date \{[^}]*grid-column: 1 \/ -1;[^}]*grid-row: 1;/);
  assert.match(css, /#top #rbox #st-btc \{[^}]*grid-area: 2 \/ 1;/);
  assert.match(css, /#top #pausetag \{[^}]*grid-area: 2 \/ 2;/);
  assert.match(css, /#top #speed \{[^}]*grid-area: 3 \/ 1 \/ auto \/ -1;[^}]*grid-auto-flow: column;[^}]*grid-auto-columns: max-content;/);
  assert.match(css, /body\.at-monitor #top :is\([^)]*#st-btc[^)]*\) \{ display: none; \}/);
});

test('Die Zeitsteuerung passt im Raum, Fenster und am Monitor in eine stabile Zeile', () => {
  const auftrag = read('src/ui/auftrag.css'), style = read('src/style.css');
  const token = name => Number(style.match(new RegExp(name + ':\\s*(\\d+)px'))[1]);
  const pad = token('--sp-1'), gap = token('--sp-2'), edge = token('--edge-gap');
  const regeln = css + auftrag;
  assert.doesNotMatch(regeln, /#speed[^{}]*\{[^}]*flex-wrap:\s*wrap|#rbox\s*\{[^}]*(?:max-width:|width:\s*(?:\d|min\(|calc\())/);
  assert.match(css, /\.speed-wert \{[^}]*min-inline-size: calc\(2 \* var\(--sp-6\)\)/);
  assert.match(css, /:is\(\.speed-wert, \.speed-manuell\) > \*[^{}]*\{ grid-area: 1 \/ 1/);
  assert.match(css, /:has\(small:not\(:empty\)\) > :first-child \{ visibility: hidden/);
  assert.match(css, /#top #speed button \{[^}]*width: max-content;[^}]*height: var\(--sp-6\)/);
  assert.match(auftrag, /body.mk-win #top #speed button \{ height: var\(--sp-5\)/);
  assert.match(css, /body.at-monitor #top #speed button \{ height: var\(--sp-4\)/);
  assert.match(css, /@container hudleiste \(width < 600px\)\s*\{\s*#hud #top #speed button > svg \{ display: none/);
  assert.match(hud, /el\.classList\.toggle\('hidden', !!s\.flags\.tutor && !this\.g\.has\('speed2'\)\)/);

  // Aufgerundete Laufweiten der lokalen Fredoka 600 und Nunito 800, ohne Kerning.
  const kappe = 54 + 2 * pad, tempo = 49, reserve = 2 * token('--sp-6');
  for (const [w, h] of [[1100, 768], [1280, 720], [1280, 1024], [1366, 768], [1920, 1080], [2560, 1440]]) for (const skala of [skalaFaktor(h), 2]) {
    const breite = w / skala;
    for (const modus of ['Raum', 'Fenster', 'Monitor']) {
      const monitor = modus === 'Monitor', fenster = modus === 'Fenster';
      const kompakt = (monitor ? .70 : 1) * breite - 2 * edge < 600;
      const schrift = monitor ? [33, tempo, 57] : [36, tempo, 61];
      const sym = kompakt ? 0 : monitor ? token('--fs-xs') : 16;
      const verfuegbar = breite - 2 * edge - (monitor ? .48 * breite : fenster ?
        Math.min(420, .22 * breite) + Math.min(252, .16 * breite) : Math.min(252, Math.max(184, breite * .25))) - (fenster ? 3 : 2) * gap;
      const zustand = wert => {
        const taste = Math.max(reserve, kappe, wert);
        const knoepfe = schrift.reduce((sum, wort) => sum + wort + (kompakt ? pad : sym + pad / 2 + 2 * pad), 0) + pad / 2 + taste;
        const tafel = knoepfe + 2 * pad + 2 * (monitor ? pad : token('--sp-3'));
        const hoehe = token(monitor ? '--sp-4' : fenster ? '--sp-5' : '--sp-6');
        assert.ok(tafel <= verfuegbar && kappe <= taste && wert <= taste, `${w}×${h} ${modus} ${tafel}/${verfuegbar}`);
        assert.ok(hoehe >= (monitor ? token('--fs-xs') : token('--sp-4')) + 4);
        return [tafel, hoehe];
      };
      assert.deepEqual(zustand(0), zustand(tempo));
    }
  }
});

test('Der Baum verbirgt die ganze Geldtafel, Strom und Lernmarke bleiben kompakt', () => {
  assert.match(css, /body\[data-modal="skills"\] #top \.stats[^{}]*\{ visibility: hidden;/);
  assert.match(css, /#hud #sites \.caps \.cp \{[^}]*white-space: nowrap;/);
  assert.match(css, /#notice-cards :is\([^)]*#lvup \.lv-t1\) \{[^}]*width: fit-content;/);
  assert.match(hud, /b\.onclick = \(\) => this\.company\('expansions'\);\s*el\.append\(b\)/);
  assert.match(css, /\.site:is\([^)]*\.unlock\) \{ display: block;/);
  assert.match(hud, /cb\.onclick = \(\) => this\.company\('expansions'\)/);
});
