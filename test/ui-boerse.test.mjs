import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import postcss from 'postcss';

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

test('Aufträge und Handel stehen hinter Verlauf und der Chart nutzt die Tokens', () => {
  const more = method('renderMore', 'limitOk');
  assert.match(more, /<details class="mkp-log"/);
  assert.match(more, /<summary[^>]*>.*Verlauf/);
  assert.match(more, /class="mkp-trade\b/);
  assert.match(more, /limitBuyCancel\(c\.id\)/);
  const chart = method('chart');
  for (const token of ['--coin', '--line', '--well', '--money-plus', '--money-minus']) assert.ok(chart.includes(token), token);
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
