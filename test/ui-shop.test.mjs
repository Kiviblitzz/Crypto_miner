import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { shopForecast } from '../src/ui/shopwarn.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const shop = read('src/ui/shop.js');
const einkauf = read('src/ui/einkauf.js');
const css = read('src/ui/shop.css') + read('src/ui/einkauf.css');
const config = shop.slice(shop.indexOf('  configurator('), shop.indexOf('  likeMyPc('));

test('Shop und Konfigurator behalten ihre Einstiegspunkte', () => {
  for (const signature of [
    'build(force = false)', 'rigCard(it, fac)', 'configurator(type, cfg0 = null, fromShop = false)',
    'partsView(list)', 'shopOffer(list)', 'rigWarn(fac, def, watt)',
  ]) assert.ok(shop.includes(signature), signature);
  for (const signature of ['ekCat(ui, cats)', 'ekUsedView(ui, list, fac)', 'ekCfgSave(ui, goEl, cfg)']) {
    assert.ok(einkauf.includes(signature), signature);
  }
  assert.equal(shopForecast.length, 4);
});

test('Konfigurator bietet Teileknöpfe und blendet die Menge ohne Grafikkarten aus', () => {
  assert.doesNotMatch(config, /<(?:select|option)\b/i);
  assert.match(config, /class="cf-option[^"]*"[^>]*data-value=/);
  assert.match(config, /aria-expanded="false"/);
  assert.match(config, /Keine Grafikkarte im Handel/);
  assert.match(config, /if \(gl\.length\) \{[\s\S]*?class="cf-count/);
  assert.match(config, /Abwärme/);
  assert.match(config, /Stromkreis/);
  assert.match(config, /Geld wieder drin/);
});

test('Je Fenster gibt es nur eine Stelle für den Hauptknopf', () => {
  assert.doesNotMatch(shop + einkauf, /class="btn[^"]*\bprimary\b/);
  assert.equal([...config.matchAll(/classList\.add\('primary'\)/g)].length, 1);
  assert.match(shop, /querySelectorAll\('\.btn\.primary'\)/);
});

test('Shop-Markup und Paket-CSS bleiben auf dem Monitor malbar', () => {
  assert.doesNotMatch(shop + einkauf, /\p{Extended_Pictographic}|\uFE0F|<use\b|\.icon\}/u);
  assert.doesNotMatch(css, /::(?:before|after)|backdrop-filter|!important|\b(?:radial-gradient|mask(?:-image)?)\b/);
  assert.match(css, /repeat\(auto-fill,\s*minmax\(min\(100%,\s*232px\),\s*1fr\)\)/);
  assert.match(css, /\.shop-actions[^{]*\{[^}]*padding-top:\s*var\(--sp-3\)/);
});
