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
  assert.doesNotMatch(shop.slice(0, shop.indexOf('  configurator(')), /\bprimary\b/);
  assert.match(config, /const main = br && !br\.disabled \? br : bk;\s*if \(!main\.disabled\) main\.classList\.add\('primary'\)/);
});

test('Esc behandelt die Teileliste vor der Rückkehr zur aktiven Shoprubrik', () => {
  assert.match(config, /this\.openModal\(body, 'cfg w-l', 'config'\);\s*this\.modalBack = fromShop \? 'shop' : null/);
  assert.match(config, /if \(opened\) \{\s*const trigger = opened;\s*closeList\(\);\s*trigger\.focus\(\{ preventScroll: true \}\);\s*\} else if \(!this\.escLocal\(\)\) return;/);
  assert.match(config, /this\.onModalClose = \(\) => \{[\s\S]*?this\.cat = shopCat;\s*this\.mk\.backToShop\(\);/);
});

test('Gebrauchtkarten gruppieren die Kennwerte und zeigen den Verkäufer ohne führenden Trenner', () => {
  const facts = einkauf.match(/class="ek-facts">(.*)<\/div>/)?.[1];
  assert.equal((facts?.match(/<span title=/g) || []).length, 3);
  assert.doesNotMatch(facts, /·/);
  assert.match(facts, /\$\{icon\('zustand', 16\)\}\$\{x\.hp\}\\u00a0%/);
  assert.match(facts, /\$\{icon\('staub', 16\)\}\$\{dust\}/);
  assert.match(facts, /\$\{icon\('uhr', 16\)\}\$\{esc\(runtime\)\}/);
  assert.match(einkauf, /class="ek-seller">\$\{x\.seller \? `<span>\$\{esc\(T`von/);
});

test('Kühlkarten halten Angaben zusammen, Prozessorkarten zeigen Watt und Hashrate ohne Klammer', () => {
  assert.match(shop, /const value = esc\(part\).*\\u00a0/);
  assert.match(shop, /class="shop-fact">\$\{prefix\}\$\{value\}/);
  assert.match(css, /\.shop-fact\s*\{[^}]*white-space:\s*nowrap/);
  const cpu = shop.match(/if \(active === 'cpu'\) spec = .*$/m)?.[0];
  assert.match(cpu, /it\.watt\}\\u00a0W/);
  assert.match(cpu, / · \$\{fmtHash\(it\.hash\.sha256, 'sha256'\)/);
  assert.doesNotMatch(cpu, /schürft mit|\(\$\{fmtHash/);
});

test('Symbolkarten nutzen ein linksbündiges Raster mit höchstens 420 px je Karte', () => {
  assert.doesNotMatch(shop, /shop-grid-parts|parts\.length === 4/);
  assert.match(css, /--shop-symbol-width:\s*420px/);
  assert.match(css, /repeat\(auto-fill,\s*minmax\(0,\s*min\(100%,\s*var\(--shop-symbol-width\)\)\)\)/);
  assert.match(css, /\.thumb:not\(:has\(img\)\)[^{]*\{[^}]*background:\s*var\(--surface-2\)/);
});

test('Katalog hat eine feste Zone, deutsche Trennung und schlichte Kategorien', () => {
  assert.match(shop, /<span lang="de">\$\{esc\(it\.name\)\}/);
  assert.match(css, /\.t > :first-child \{[^}]*hyphens: auto;[^}]*overflow-wrap: normal;/);
  assert.match(css, /\[data-id="fridge"\][^{]*\{[^}]*var\(--fs-md\)/);
  assert.match(css, /body\.show-build #build:not\(\.mkb-shop > #build\)[^{]*\{[^}]*block-size: calc\(var\(--ui-hoehe\)/);
  assert.match(css, /\.mkb-shop > #build \{ block-size: 100%; \}/);
  assert.match(css, /#build \.cats button\.list-row \{[^}]*border: 0;[^}]*border-radius: 0;/);
  assert.match(css, /\.cats button\.on > \.row-line \{ display: block; \}/);
  assert.match(css, /@media \(max-width: 1366px\) \{\s*#build \.shop-grid \{ --shop-card-min: 248px; \}/);
  assert.match(shop, /this\.company\('expansions'\)/);
});

test('Konfigurator überlagert Teilelisten und zeigt Vorschau und Wärme am Kennwert', () => {
  assert.match(config, /this\.shopThumbnail\(it\.id, CASE_ICON\[it\.id\], 32\)/);
  assert.match(config, /row\(T`Verbrauch`,\s*heatInfo,/);
  assert.doesNotMatch(config, /row\(T`Abwärme`/);
  assert.match(css, /\.cfgr \.cf-options \{[^}]*position: absolute;/);
  assert.match(css, /\.cfgr \.cf-scroll \{[^}]*overflow: auto;/);
  assert.match(css, /\.cfgr \.modal-actions \{ flex: none;/);
});

test('Konfigurator hält Kauftext und Preis in einem unteilbaren Knopf', () => {
  assert.match(config, /const price = this\.money\(st\.price\)\.replace\(\/ \/g, '\\u00a0'\)/);
  assert.match(config, /\$\{label\} · \$\{price\}<\/button>/);
  assert.match(css, /\.cfgr \.cf-buy \{[^}]*flex: none;[^}]*white-space: nowrap;/);
});

test('Paket-Shop zeigt Lieferstatus schon vor der ersten Bestellung', () => {
  assert.match(shop, /else if \(pm\) bits\.push\(T`Keine Lieferung unterwegs\.`\);/);
});

test('Shop-Markup und Paket-CSS bleiben auf dem Monitor malbar', () => {
  assert.doesNotMatch(shop + einkauf, /\p{Extended_Pictographic}|\uFE0F|<use\b|\.icon\}/u);
  assert.doesNotMatch(css, /::(?:before|after)|backdrop-filter|!important|\b(?:radial-gradient|mask(?:-image)?)\b/);
  assert.match(css, /repeat\(auto-fill,\s*minmax\(min\(100%,\s*var\(--shop-card-min\)\),\s*1fr\)\)/);
  assert.match(css, /\.shop-actions[^{]*\{[^}]*padding-top:\s*var\(--sp-3\)/);
});
