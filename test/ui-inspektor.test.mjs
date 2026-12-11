import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import postcss from 'postcss';

const read = (file) => readFileSync(new URL(`../src/ui/${file}`, import.meta.url), 'utf8');
const scripts = ['inspektor.js', 'betrieb.js', 'bude.js', 'geraete.js', 'strom.js'];
const styles = ['inspektor.css', 'betrieb.css', 'bude.css'];
const inspector = read('inspektor.js');

test('Paket 7 rendert keine System-Auswahl und keine Emoji', () => {
  for (const file of scripts) {
    assert.doesNotMatch(read(file), /<(?:select|option)\b/i, file);
    assert.doesNotMatch(read(file), /\p{Extended_Pictographic}/u, file);
  }
});

test('Paket 7 setzt auf dem Monitor keine Pseudo-Elemente ein', () => {
  for (const file of styles) {
    postcss.parse(read(file)).walkRules(({ selectors }) => {
      for (const selector of selectors) {
        const monitor = selector.includes('.mkb') || (selector.includes('.ph-konto') && !selector.includes('#modal'));
        if (monitor) assert.doesNotMatch(selector, /::(?:before|after)/, file);
      }
    });
  }
});

test('Der Inspektor vergibt den Hauptknopf zentral und der Direkteinbau bleibt erhalten', () => {
  assert.doesNotMatch(inspector, /class="btn[^"\n]*\bprimary\b/);
  assert.match(inspector, /querySelectorAll\('\.btn\.primary'\)\) button\.classList\.remove\('primary'\)/);
  assert.equal([...inspector.matchAll(/classList\.add\('primary'\)/g)].length, 1);
  assert.match(inspector, /if \(one\.length === 1\) \{ install\(one\[0\]\.id, null\); return; \}/);
});

test('Paket 7 behält die Aufrufe des Fensterrahmens bei', () => {
  assert.match(inspector, /\binspect\(uid, keep = false\)/);
  assert.match(inspector, /\bopenInspector\(uid\)/);
  assert.match(inspector, /\bcloseInspector\(\)/);
  assert.match(read('betrieb.js'), /export function openBreakerBox\(ui, facId\)/);
  assert.match(read('betrieb.js'), /export function betriebInspect\(ui, o, facId, sm, a\)/);
  assert.match(read('bude.js'), /\bcompany\(tab = null\)/);
  assert.match(read('bude.js'), /\branking\(tab = this\.logTab \|\| 'rank'\)/);
  assert.match(read('geraete.js'), /export function geraeteSecs\(ui, o\)/);
  assert.match(read('strom.js'), /export function stromInsp\(g, o, def, facId\)/);
});

test('Kauf und Verkauf bleiben im Fuß einzeilig und dürfen als ganze Knöpfe umbrechen', () => {
  const css = read('inspektor.css');
  assert.match(css, /\.again-sec\s*\{[^}]*flex:\s*1 1 max-content/);
  assert.match(css, /\.insp-orders \.btn\s*\{[^}]*white-space:\s*nowrap/);
});

test('Die Coin-Auswahl hat einen eigenen Pfeil und eine zentrierte Zusammenfassung', () => {
  assert.match(inspector, /<summary class="btn small"><span><\/span>\$\{icon\('weiter', 16\)\}/);
  const css = read('inspektor.css');
  assert.match(css, /\.insp-choice > summary\s*\{[^}]*display:\s*flex[^}]*list-style:\s*none/);
  assert.match(css, /summary::-webkit-details-marker\s*\{\s*display:\s*none/);
});

test('Escape behandelt Auswahllisten vor dem globalen Fensterhandler', () => {
  assert.match(inspector, /document\.addEventListener\('keydown', inspectorListEscape\)/);
  assert.match(inspector, /event\.key !== 'Escape' \|\| event\.repeat/);
  assert.match(inspector, /details\[open\]/);
  assert.match(inspector, /\.rb-pick/);
  assert.match(inspector, /event\.stopPropagation\(\)/);
});

test('Schürft steht als flache Abschnittsmarke dicht unter den Messwerten', () => {
  assert.match(inspector, /<h4 class="eyebrow">\$\{T`Schürft`\}/);
  assert.match(read('inspektor.css'), /\.insp-coin\s*\{[^}]*margin-top:\s*var\(--sp-2\)[^}]*padding-top:\s*var\(--sp-2\)/);
});

test('Sicherungskasten hat bündigen Kopf, scrollenden Inhalt und drei Hebelstellungen', () => {
  assert.match(read('betrieb.js'), /class="breakerbox"><h2 class="modal-head">/);
  const css = read('betrieb.css');
  assert.match(css, /#modal \.modal-card\.breaker-card\s*\{[^}]*padding: 0/);
  assert.match(css, /\.breaker-content\s*\{[^}]*overflow: auto/);
  assert.match(css, /\.breaker-switch\s*\{[^}]*width: 40px;[^}]*height: 56px/);
  for (const state of ['end', 'center', 'start']) assert.match(css, new RegExp('breaker-switch > i\\s*\\{[^}]*align-self: ' + state));
});

test('Bude und Logbuch teilen sich die Höhe des Fensterrahmens', () => {
  assert.match(read('bude.css'), /#modal \.modal-card:is\(\.bude-card, \.logbook-card\)\s*\{\s*height:\s*min\(640px, 100%\)/);
});
