import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import postcss from 'postcss';
import { DOMParser } from '@xmldom/xmldom';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const spec = read('docs/ui-look.md');
const style = read('src/style.css');
const baselineImportant = 60;
const root = new Map();
postcss.parse(style).walkRules(':root', rule => rule.walkDecls(/^--/, d => root.set(d.prop, d.value)));

const files = readdirSync(new URL('../src/', import.meta.url), { recursive: true })
  .filter(name => name.endsWith('.css')).map(name => 'src/' + name.replaceAll('\\', '/'));

test('Basis und Fenster bleiben frei von Weichzeichnern und neuen Vorrangregeln', () => {
  for (const file of files.filter(f => f === 'src/style.css' || f.startsWith('src/ui/'))) {
    assert.ok(!read(file).includes('backdrop-filter'), file);
  }
  assert.ok((style.match(/!important/g) || []).length <= baselineImportant);
});

test('Feste Farben stehen nur im Tokenblock, die Inspektorposition bleibt erhalten', () => {
  const ast = postcss.parse(style);
  ast.walkDecls(d => {
    if (d.parent.selector !== ':root') assert.doesNotMatch(d.value, /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?)\(|\b(?:white|black)\b/i, d.toString());
  });
  assert.match(style, /#inspector\s*\{\s*top: 142px !important;/);
  assert.doesNotMatch(style, /#st-(?:profit|nw|hash|btc)\b|#build \.cats\b/);
  assert.match(style, /#goals \.goal\.evwait \{ width: fit-content; background: var\(--glass\); box-shadow: var\(--hl\); \}/);
  assert.match(style, /#goals \.goal\.evwait:hover \{ background: var\(--surface-2\); \}/);
});

test('Pause hat eine echte Esc-Kappe und die Kursquellen stehen einmal im Titel', () => {
  const html = read('index.html');
  assert.match(html.match(/<button id="pause-resume".*?<\/button>/s)[0], /<kbd>Esc<\/kbd>/);
  assert.equal(html.split('Mt.Gox').length, 2);
  assert.match(html, /class="disclaimer"[^]*?Mt\.Gox[^]*?Hashrate: aus der Blockchain/);
  assert.match(style, /#splash \.disclaimer:has\(> \.kursquellen\)::after\s*\{ content: none;/);
  assert.match(html, /class="kursquellen">Kurse:/);
});

test('Leertaste löst im Pausenmenü keinen nativen Knopfdruck aus', () => {
  const ui = read('src/ui/ui.js');
  assert.match(ui, /\$\('#pause'\)\.addEventListener\('keydown', e => \{\s*if \(e\.key === ' '\) e\.preventDefault\(\);\s*\}\)/);
});

test('Fenster starten mit stillem Rahmenfokus, Bedienelemente erhalten einen schmalen Außenring', () => {
  assert.match(style, /button:focus:not\(:focus-visible\)\s*\{\s*outline: none/);
  assert.match(read('src/ui/ui.js'), /if \(!previous \|\| !card.contains\(document.activeElement\)\) card.focus\(/);
  assert.match(style, /outline: 2px solid var\(--acc\); outline-offset: 2px/);
  assert.doesNotMatch(root.get('--focus'), /#fff/);
});

test('Alle vereinbarten Tokens und alle benutzten CSS-Variablen sind definiert', () => {
  const sample = spec.split('## 2. Design-System')[1].split('```css')[1].split('```')[0];
  postcss.parse(sample).walkDecls(/^--/, d => assert.ok(root.has(d.prop), d.prop));
  const declared = new Set(), used = new Map();
  for (const file of files) {
    postcss.parse(read(file)).walkDecls(d => {
      if (d.prop.startsWith('--')) declared.add(d.prop);
      for (const [, name] of d.value.matchAll(/var\(\s*(--[\w-]+)/g)) used.set(name, file);
    });
  }
  for (const [name, file] of used) assert.ok(declared.has(name), name + ' in ' + file);
});

test('Jeder Name der allgemeinen Symboltabelle liefert ein eigenständiges Linien-SVG', async () => {
  const { icon, ICONS } = await import('../src/ui/icons.js');
  const table = spec.split('**Liste allgemein')[1].split('| Programme')[1].split('**Liste Baum')[0];
  const names = [...table.matchAll(/`([a-z]+)`/g)].map(m => m[1]);
  // Die Überschrift zählt 78, die Tabelle nennt tatsächlich 85 Namen.
  assert.equal(names.length, 85);
  assert.deepEqual(Object.keys(ICONS).sort(), [...names].sort());
  assert.equal(new Set(Object.values(ICONS)).size, names.length);
  const parser = new DOMParser({ onError(level, message) { assert.fail(message); } });
  for (const name of names) {
    const markup = icon(name, 16, 'probe');
    assert.doesNotMatch(markup, /<use\b|\bhref\s*=|url\(|<image\b/i, name);
    const svg = parser.parseFromString(markup, 'image/svg+xml').documentElement;
    assert.equal(svg.tagName, 'svg', name);
    for (const [attr, value] of Object.entries({
      viewBox: '0 0 24 24', width: '16', height: '16', fill: 'none', stroke: 'currentColor',
      'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true',
    })) assert.equal(svg.getAttribute(attr), value, name + ' ' + attr);
    assert.deepEqual(svg.getAttribute('class').split(/\s+/), ['ic', 'probe']);
    const shapes = Array.from(svg.getElementsByTagName('*'));
    assert.ok(shapes.length >= 1 && shapes.length <= 5, name);
    for (const shape of shapes) {
      assert.match(shape.tagName, /^(path|circle|rect)$/, name);
      if (shape.tagName === 'path') assert.match(shape.getAttribute('d'), /^M[\d. -]+[mlhvaqctsz]/i, name);
    }
  }
});

// Relative Leuchtdichte nach WCAG, transparente HUD-Fläche vor weißer Szene.
function luminance(token) {
  const value = root.get('--' + token);
  assert.ok(value, token);
  if (value.startsWith('var(')) return luminance(value.slice(6, -1));
  let channels;
  if (/^#[\da-f]{6}$/i.test(value)) channels = value.slice(1).match(/../g).map(s => parseInt(s, 16));
  else {
    assert.match(value, /^rgba\(/);
    const [r, g, b, alpha] = value.match(/[\d.]+/g).map(Number);
    channels = [r, g, b].map(c => c * alpha + 255 * (1 - alpha));
  }
  const [r, g, b] = channels.map(c => c / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
  return .2126 * r + .7152 * g + .0722 * b;
}

test('Lesetext erreicht 4,5 zu 1, Zahlen und Knöpfe mindestens 3 zu 1', () => {
  function check(foregrounds, surfaces, minimum) {
    for (const fg of foregrounds.split(' ')) for (const bg of surfaces.split(' ')) {
      const a = luminance(fg), b = luminance(bg);
      const ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
      assert.ok(ratio >= minimum, fg + ' / ' + bg + ' = ' + ratio.toFixed(2));
    }
  }
  check('text text2 dim', 'well glass-strong glass-raised glass surface-1 surface-2', 4.5);
  check('text text2', 'surface-3', 4.5);
  check('paper-ink', 'paper', 4.5);
  check('bubble-me-text', 'bubble-me', 4.5);
  check('text', 'bubble-them', 4.5);
  check('ink', 'accent accent-hover accent-active status-warn', 4.5);
  check('bad-text', 'surface-1 surface-2', 4.5);
  check('money-plus money-minus coin', 'glass glass-raised surface-1 surface-2', 4.5);
  check('money-plus money-minus coin', 'surface-3', 3);
  check('status-good status-warn status-bad', 'glass-raised surface-1 surface-2', 3);
});
