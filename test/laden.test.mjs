import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const start = main.slice(main.indexOf('\n', main.indexOf('const game = new Game()')), main.indexOf('const world = new World'));

function ladeTest(preloadAssets, reducedMotion = false) {
  const balken = { value: 0 };
  const prozent = { textContent: '0' };
  let entfernt = false;
  let dauer;
  const animation = Promise.withResolvers();
  const laden = {
    inert: false,
    querySelector: (selector) => ({ progress: balken, span: prozent })[selector],
    remove: () => { entfernt = true; },
    animate: (_bilder, ms) => { dauer = ms; return { finished: animation.promise }; },
  };
  const window = {};
  const bereit = runInNewContext('(async () => {' + start + '})()', {
    window, preloadAssets,
    document: { getElementById: (id) => id === 'laden' ? laden : null },
    matchMedia: (query) => ({ matches: reducedMotion && query === '(prefers-reduced-motion: reduce)' }),
  });
  return { bereit, window, laden, balken, prozent, animation, entfernt: () => entfernt, dauer: () => dauer };
}

test('Ladeanzeige zeigt den Modellfortschritt und gibt das Menü beim Ausblenden frei', async () => {
  const modelle = Promise.withResolvers();
  let fortschritt;
  const t = ladeTest(async (melden) => { fortschritt = melden; await modelle.promise; });

  assert.equal(t.window.__hwLoading, 1);
  fortschritt(5, 12);
  assert.equal(t.balken.value, 42);
  assert.equal(t.prozent.textContent, '42');
  fortschritt(12, 12);
  assert.equal(t.balken.value, 100);
  assert.equal(t.prozent.textContent, '100');
  assert.equal(t.entfernt(), false);

  modelle.resolve();
  await t.bereit;
  assert.equal(t.dauer(), 300);
  assert.equal(t.laden.inert, true);
  assert.equal(t.entfernt(), false);
  t.animation.resolve();
  await t.animation.promise;
  assert.equal(t.entfernt(), true);
});

test('Ladeanzeige verschwindet auch nach einem Ladefehler', async () => {
  const t = ladeTest(async () => { throw new Error('Modelllader ausgefallen'); });
  await t.bereit;
  assert.equal(t.dauer(), 300);
  t.animation.resolve();
  await t.animation.promise;
  assert.equal(t.entfernt(), true);
});

test('Leere Modellliste und reduzierte Bewegung: fertig ohne Überblendung', async () => {
  const t = ladeTest(async (melden) => melden(0, 0), true);
  await t.bereit;
  assert.equal(t.balken.value, 100);
  assert.equal(t.prozent.textContent, '100');
  assert.equal(t.dauer(), undefined);
  assert.equal(t.entfernt(), true);
});
