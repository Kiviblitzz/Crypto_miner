import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { parseAst } from 'rollup/parseAst';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const hud = read('src/ui/hud.js');
const css = read('src/ui/hud.css');
const jobs = read('src/ui/jobs.js');
const methods = parseAst(hud).body.find((node) => node.declaration?.declarations?.[0]?.id.name === 'HUD_METHODS')
  .declaration.declarations[0].init.properties;

async function loadHud() {
  const hook = registerHooks({
    load(url, context, next) {
      return url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context);
    },
  });
  try { return (await import('../src/ui/hud.js')).HUD_METHODS; } finally { hook.deregister(); }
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
  const HUD_METHODS = await loadHud();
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
    const message = HUD_METHODS.toast.call({ chatAvatar }, 'Hallo<br>von Opa <kbd>H</kbd>', 'msg', 6000, 'Opa');
    assert.match(message.html, /data-who="Opa" data-size="24"/);
    assert.match(message.html, /Hallo · von Opa<\/span><span class="toast-key"><kbd>H<\/kbd>/);
  } finally {
    if (oldDocument === undefined) delete globalThis.document;
    else globalThis.document = oldDocument;
  }
});

test('Der Betthinweis bleibt nach dem Aufstehen bis zum nächsten Anvisieren aus', async () => {
  const { prompt } = await loadHud();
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
