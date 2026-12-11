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

test('Einstiegspunkte und Laufzeit-API der Menüs bleiben erreichbar', async (t) => {
  const hook = registerHooks({
    load(url, context, next) {
      return url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context);
    },
  });
  try {
    const { initSettings, auswahlHoehe } = await import('../src/ui/settings.js');
    assert.equal(initSettings.length, 1);
    await t.test('Auswahlliste bleibt zwischen Kopf und Fuß und fasst höchstens sechs Zeilen', () => {
      // 1366 × 768: Karte y=92–752, Kopf 56 px, Fuß 64 px, Anzeige 100 %.
      assert.deepEqual(auswahlHoehe({ top: 477, bottom: 521 }, 148, 688, 8, 44, 14), { oben: true, hoehe: 264 });
      // 200 %: Karte y=184–736, nach dem Scrollen steht der Knopf am unteren Rand.
      assert.deepEqual(auswahlHoehe({ top: 520, bottom: 608 }, 296, 608, 16, 88, 14), { oben: true, hoehe: 208 });
      assert.deepEqual(auswahlHoehe({ top: 300, bottom: 344 }, 148, 688, 8, 44, 2), { oben: false, hoehe: 88 });
      assert.deepEqual(auswahlHoehe({ top: 296, bottom: 384 }, 296, 608, 16, 88, 14), { oben: false, hoehe: 208 });
      assert.deepEqual(auswahlHoehe({ top: 0, bottom: 44 }, 0, 44, 8, 44, 14), { oben: false, hoehe: 0 });
    });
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

test('Auswahlliste scrollt außerhalb des Inhaltsflusses, Speicherhinweis bleibt am Kartenfuß', () => {
  const settings = postcss.parse(read('src/ui/settings.css'));
  const props = {};
  settings.walkRules('.set-options', (rule) => rule.walkDecls((decl) => { props[decl.prop] = decl.value; }));
  assert.equal(props.position, 'absolute');
  assert.equal(props['overflow-y'], 'auto');
  assert.match(read('src/ui/settings.css'), /--set-auswahl-zeile: 44px/);
  assert.match(read('src/ui/settings.css'), /:is\(\.set-sel, \.set-option\) \{ min-height: var\(--set-auswahl-zeile\);/);
  assert.match(read('src/ui/settings.js'), /list\.scrollTop = \(wahl\.top - fenster\.top\) \/ zoom/);
  const saves = read('src/ui/saves.js');
  assert.match(saves, /class="sv-body"><\/div><div class="sv-foot" hidden/);
  const savesCss = read('src/ui/saves.css');
  assert.match(savesCss, /\.sv-card > \.sv-foot\s*\{[^}]*flex:\s*none/);
  assert.match(savesCss, /\.sv-row\.sv-free\s*\{[^}]*border:\s*1px dashed var\(--dim\)/);
});

test('Die echte Esc-Kappe im Pausenknopf steht am rechten Rand', () => {
  assert.match(read('src/ui/menue.css'), /#pause #pause-resume > :is\(kbd, \.key\)\s*\{[^}]*margin-left:\s*auto/);
});

test('Esc-Kappe und Kursquellen stehen jeweils einmal im Menü-Markup', () => {
  const html = read('index.html');
  const resume = html.match(/<button id="pause-resume".*?<\/button>/s)?.[0];
  const disclaimer = html.match(/<div class="disclaimer">.*?<\/div>/s)?.[0];
  assert.equal(resume?.match(/<kbd>Esc<\/kbd>/g)?.length, 1);
  assert.match(html, /<div class="pause-note">Dein Spielstand wird automatisch gespeichert\.<\/div>/);
  assert.match(disclaimer, /Alle Namen fiktiv · Spiel, keine Anlageberatung\./);
  assert.equal(disclaimer?.match(/Kurse: Mt\.Gox \(bis 2011\), Bitstamp \(ab 2012\) · Hashrate: aus der Blockchain/g)?.length, 1);
  assert.doesNotMatch(read('src/ui/menue.css'), /#pause-resume[^\n{]*::after|\.disclaimer[^\n{]*::after|\.pause-card[^\n{]*::before/);
});
