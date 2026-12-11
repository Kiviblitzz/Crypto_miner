import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import postcss from 'postcss';
import { icon } from '../src/ui/icons.js';
import { drawPcScreen } from '../src/world/monitor.js';

const hook = registerHooks({ load: (url, ctx, next) => url.endsWith('.css')
  ? { format: 'module', source: '', shortCircuit: true } : next(url, ctx) });
const { Market } = await import('../src/ui/market.js').finally(() => hook.deregister());

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const js = read('src/ui/market.js');
const css = postcss.parse(read('src/ui/market.css'));
const method = (name, next) => js.slice(js.indexOf(`\n  ${name}(`), next ? js.indexOf(`\n  ${next}(`) : undefined);

test('PC-Rahmen und Börse verwenden nachmalbare Elemente statt Systemauswahl oder Emoji', () => {
  assert.doesNotMatch(js, /<select\b|<use\b|\p{Extended_Pictographic}|\uFE0F/u);
  assert.match(method('tabHtml', 'mirror'), /<i class="tab-line"/);
  assert.match(method('tabHtml', 'mirror'), /\bicon\(/);
  css.walkRules(/::(?:before|after)\b/, rule => {
    for (const selector of rule.selectors) assert.match(selector, /^body\.[\w-]+::before$/);
  });
  css.walkDecls('backdrop-filter', d => assert.fail(d.toString()));
});

test('Zum Handel führt erst die Mengenwahl mit genau einem Hauptknopf', () => {
  const act = method('renderAct', 'renderMore');
  assert.equal((act.match(/class="[^"]*\bbtn primary\b[^"\n]*"/g) || []).length, 1);
  assert.match(act, /class="[^"]*\bbtn primary mkp-ok\b/);
  for (const side of ['sell', 'buy']) assert.match(act, new RegExp(`class="btn mkp-big ${side}"`));
  for (const label of ['25 %', '50 %', 'Alles']) assert.ok(act.includes(label));
});

test('PC-Fenster und Monitor beginnen mit Fokus auf dem Rahmen', () => {
  for (const [name, next] of [['openWindow', 'atPc'], ['atPc', 'firstTab']]) {
    const open = method(name, next);
    assert.match(open, /this\.el\.tabIndex = -1;\s*this\.el\.focus\(\{ preventScroll: true \}\)/);
    assert.doesNotMatch(open, /\.mkb-tab\.on.*focus/);
  }
});

test('Aufträge und Handel stehen hinter Verlauf und der Chart nutzt die Tokens', () => {
  const more = method('renderMore', 'limitOk');
  assert.match(more, /<details class="mkp-log"/);
  assert.match(more, /<summary[^>]*>.*Verlauf/);
  assert.match(more, /class="mkp-trade\b/);
  assert.match(more, /limitBuyCancel\(c\.id\)/);
  const chart = method('chart');
  for (const token of ['--coin', '--line', '--well', '--money-plus', '--money-minus']) assert.ok(chart.includes(token), token);
});

test('Der Chartzeitraum Gesamt hat einen stabilen Selektor und die Kaufansicht blendet Auto-Verkauf aus', () => {
  const render = method('render', 'renderAct');
  assert.match(render, /\[ALL, T`Gesamt`\]/);
  assert.match(render, /data-range="\$\{d === ALL \? 'all' : d\}"/);
  const more = method('renderMore', 'limitOk');
  assert.equal((more.match(/classList\.add\('mkp-autosell'\)/g) || []).length, 2);
  const hidden = css.nodes.find(r => r.selector === '.mkp:has(.mkp-act .mkp-ok.buy) .mkp-autosell');
  assert.equal(hidden?.nodes.find(d => d.prop === 'display')?.value, 'none');
});

test('PC und Spiegelbild behalten ihre Schnittstellen und teilen den Rahmen und das Konto', () => {
  for (const signature of ['browser(where)', 'mirror(opt = {})', 'mirrorDom()', 'renderChat()', 'renderBank()', 'renderAct()', 'renderMore()', 'chart()', 'esc()']) {
    assert.ok(js.includes(`\n  ${signature} {`), signature);
  }
  assert.match(method('browser', 'setTab'), /this\.browserFrame\(where\)/);
  assert.match(method('mirrorDom', 'hostShop'), /this\.browserFrame\('pc'\)/);
  assert.match(method('renderBank', 'onMessage'), /this\.bankPage\(/);
  assert.match(method('mirror', 'mirrorDom'), /this\.bankPage\(/);
  assert.match(method('bankPage', 'onMessage'), /\.classList\.remove\('primary'\)/);
});

test('Monitor behält den letzten verfügbaren PC-Reiter trotz ungelesener Nachricht oder Anlernen', () => {
  const pc = { label: 'PC-Monitor' };
  const mk = Object.assign(Object.create(Market.prototype), {
    g: { s: { flags: {}, messages: [{ from: 'papa' }] }, has: () => true, lesson: () => 'build' },
    w: { room: { props: [pc] } }, ui: { monitorUse: () => 'both' },
    mirrorDom() { return { el: { style: {}, dataset: {}, querySelector: () => ({}), querySelectorAll: () => [] }, chat: { render() {} } }; },
  });
  assert.equal(mk.mirror().tab, 'msgs');
  mk.pcTab = 'bank';
  mk.bankPage = () => ({});
  mk.mir.bank = { replaceChildren() {} };
  mk.g.s.stats = { bills: 1 };
  assert.equal(mk.mirror().tab, 'bank');
  mk.g.has = () => false;
  mk.g.s.stats.bills = 0;
  assert.equal(mk.mirror().tab, 'msgs');
});

test('Nachrichten markieren die offene Entscheidung auch nach dem Lesen', () => {
  const s = { messages: [] };
  const mk = { g: { s }, tabs: () => ['msgs'], tab: 'msgs' };
  const badge = () => Market.prototype.tabHtml.call(mk, ['msgs'], 'msgs')[0];
  const sig = () => Market.prototype.tabSig.call(mk);
  const closed = sig();
  assert.doesNotMatch(badge(), /tab-count/);
  s.ev = { open: { seen: true } };
  assert.notEqual(sig(), closed);
  assert.match(badge(), /tab-count warn"><svg/);
  s.messages.push({ from: 'papa' });
  assert.match(badge(), /tab-count warn">1<\/i>/);
  s.ev.open = null;
  assert.match(badge(), /tab-count">1<\/i>/);
});

test('Börse lässt den Chart schrumpfen und hält die Aktionsleiste außerhalb des Scrollbereichs', () => {
  const prop = (selector, name) => css.nodes.find(r => r.selectors?.includes(selector))?.nodes.find(d => d.prop === name)?.value;
  assert.equal(prop('.mkp-content', 'overflow'), 'auto');
  assert.equal(prop('.mkp-content', 'min-height'), '0');
  assert.match(prop('.mkp-chart', 'flex') || '', /^1 0 /);
  assert.equal(prop('.mkp-more', 'flex'), 'none');
  assert.equal(prop('.mkp-act', 'flex'), 'none');
  assert.match(method('page', 'render'), /<div class="mkp-more"><\/div>\s*<\/div>\s*<div class="mkp-act">/);
});

test('Der gewählte Mengen-Chip hat Vorrang vor den normalen Knopffarben', () => {
  assert.match(method('renderAct', 'renderMore'), /class="chip .*?\bon\b.*?aria-pressed=/);
  const selected = css.nodes.find(r => r.selector === '.mkp .mkp-chips .chip.on');
  assert.equal(selected?.nodes.find(d => d.prop === 'background')?.value, 'var(--accent)');
  assert.equal(selected?.nodes.find(d => d.prop === 'color')?.value, 'var(--ink)');
});

test('Monitor zeichnet SVGs nach dem Laden aus dem Rastercache und nutzt die Akzentfarbe der Eingaben', t => {
  const icons = [], rasters = [], drawn = [], fills = [];
  const g = {
    globalAlpha: 1,
    setTransform() {}, beginPath() {}, roundRect() {}, arc() {}, save() {}, restore() {},
    fill() { fills.push(this.fillStyle); }, fillRect() { fills.push(this.fillStyle); },
    drawImage(im) { drawn.push(im); },
  };
  const globals = {
    Image: class { constructor() { icons.push(this); } },
    XMLSerializer,
    getComputedStyle: el => ({ overflow: 'visible', opacity: '1', color: 'rgb(9, 8, 7)', accentColor: el.accent }),
    document: { createElement: () => ({ getContext: () => ({ drawImage: im => rasters.push(im) }) }) },
  };
  const previous = Object.entries(globals).map(([key]) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]);
  Object.assign(globalThis, globals);
  t.after(() => { for (const [key, descriptor] of previous) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key];
  } });
  const el = (tagName, extras = {}) => ({ tagName, nodeType: 1, childNodes: [],
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 18, height: 18 }), ...extras });
  const outerHTML = icon('shop', 20), parser = new DOMParser();
  const svg = () => el('svg', { outerHTML, cloneNode: () => parser.parseFromString(outerHTML, 'image/svg+xml').documentElement });
  const root = el('div', { childNodes: [svg(), svg(),
    el('input', { type: 'checkbox', checked: true, accent: 'rgb(1, 2, 3)' }),
    el('input', { type: 'range', value: 5, min: 0, max: 10, accent: 'rgb(4, 5, 6)' })] });
  const world = { game: { s: {} }, pcMirror: () => ({ sig: 'shop', el: root }) };
  const screen = { canvas: { width: 18, height: 18, getContext: () => g } };
  assert.equal(drawPcScreen(world, screen), true);
  assert.ok(fills.includes('rgb(1, 2, 3)') && fills.includes('rgb(4, 5, 6)'));
  assert.equal(icons.length, 1);
  const src = decodeURIComponent(icons[0].src.split(',')[1]);
  const image = parser.parseFromString(src, 'image/svg+xml').documentElement;
  assert.equal(image.namespaceURI, 'http://www.w3.org/2000/svg');
  assert.equal(image.getAttribute('stroke'), 'rgb(9, 8, 7)');
  assert.equal(image.getAttribute('width'), '18');
  assert.deepEqual(drawn, []);
  icons[0].onload();
  assert.equal(world.screensDirty, true);
  assert.equal(drawPcScreen(world, screen), true);
  assert.deepEqual(rasters, icons);
  assert.equal(drawn.length, 2);
  assert.equal(drawn[0], drawn[1]);
  assert.notEqual(drawn[0], icons[0]);
  screen.sig = '';
  drawPcScreen(world, screen);
  assert.equal(icons.length, 1);
  assert.equal(rasters.length, 1);
});
