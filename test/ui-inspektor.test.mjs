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
