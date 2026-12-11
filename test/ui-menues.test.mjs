import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import postcss from 'postcss';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const js = ['settings', 'saves', 'tipps', 'crash', 'gfxlost'];
const css = ['menue', 'settings', 'saves', 'tipps', 'gfxlost'];

test('Menüs verwenden eigene Bedienelemente und Linien-Symbole', () => {
  const settings = read('src/ui/settings.js');
  assert.doesNotMatch(settings, /<select\b|<option\b/i);
  assert.match(settings, /<summary\b/);
  for (const name of js) {
    const source = read(`src/ui/${name}.js`);
    assert.doesNotMatch(source, /\p{Emoji_Presentation}|\uFE0F|[✕✖✗✓✔]/u, name);
    assert.doesNotMatch(source, /<svg\b|<use\b/i, name);
    assert.ok(source.includes('icon('), name);
  }
});

test('Menü-CSS bleibt ohne Weichzeichner, Vorrangregeln und Dauerschleifen', () => {
  for (const name of css) {
    const ast = postcss.parse(read(`src/ui/${name}.css`));
    ast.walkRules((rule) => {
      assert.doesNotMatch(rule.selector, /\.mkb\b[^,]*::(?:before|after)/, name);
    });
    ast.walkDecls((decl) => {
      assert.ok(!decl.important, name + ' ' + decl.prop);
      assert.notEqual(decl.prop, 'backdrop-filter', name);
      if (decl.prop.startsWith('animation')) assert.doesNotMatch(decl.value, /\binfinite\b/, name);
    });
  }
});

test('Jedes Menü hat höchstens einen fest ausgezeichneten Hauptknopf', () => {
  const html = read('index.html');
  const count = (markup) => [...markup.matchAll(/<button\b[^>]*\bclass="([^"]*)"/g)]
    .map(([, list]) => list.split(/\s+/)).filter((list) => list.includes('btn') && list.includes('primary')).length;
  for (const id of ['splash', 'pause']) {
    const start = html.indexOf(`id="${id}"`);
    assert.ok(start >= 0, id);
    const end = html.indexOf(id === 'splash' ? '<script>' : 'id="modal"', start);
    assert.equal(count(html.slice(start, end)), 1, id);
  }
  for (const name of js) assert.ok(count(read(`src/ui/${name}.js`)) <= 1, name);
});

test('Die Einstiegsknöpfe für Titel und Pause behalten ihre IDs', () => {
  const source = [read('index.html'), ...js.map(name => read(`src/ui/${name}.js`))].join('\n');
  for (const id of [
    'btn-continue', 'btn-load', 'btn-new', 'btn-settings', 'btn-quit', 'btn-feedback', 'ver',
    'pause-resume', 'pause-save', 'pause-load', 'pause-settings', 'pause-help', 'pause-menu', 'pause-quit',
  ]) assert.ok(source.includes(`id="${id}"`), id);
});

test('Einstiegspunkte und Laufzeit-API der Menüs bleiben erreichbar', async () => {
  const hook = registerHooks({
    load(url, context, next) {
      return url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context);
    },
  });
  try {
    const { initSettings } = await import('../src/ui/settings.js');
    assert.equal(initSettings.length, 1);
    for (const [file, name, methods] of [
      ['saves', 'SavesUI', { list: 1, reloadInto: 1, closeTop: 0, initTitle: 0, initPause: 0 }],
      ['tipps', 'Tipps', { show: 1, setOn: 1, escSoft: 0, openHelp: 0, helpOff: 0 }],
      ['crash', 'Crash', { install: 0, report: 1, resume: 0 }],
      ['gfxlost', 'GfxLost', { install: 0, lost: 0, restored: 0, restart: 0 }],
    ]) {
      const { [name]: Klass } = await import(`../src/ui/${file}.js`);
      for (const [method, arity] of Object.entries(methods)) assert.equal(Klass.prototype[method]?.length, arity, name + '.' + method);
    }
  } finally {
    hook.deregister();
  }
});
