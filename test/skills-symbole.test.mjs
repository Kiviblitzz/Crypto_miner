import test from 'node:test';
import assert from 'node:assert/strict';
import { SKILL, SKILLS } from '../src/data/skills.js';
import { T } from '../src/i18n/index.js';
import { SKILL_METHODS } from '../src/sim/skills.js';
import { skLayout, skSymbol } from '../src/ui/skills.js';

test('Jede Fähigkeit hat ein eigenes Symbol', () => {
  const belegt = new Map();
  for (const id of ['start', 'robo', ...SKILLS.map(k => k.id)]) {
    const symbol = skSymbol(id);
    assert.match(symbol, /^<svg\b[^>]*viewBox="0 0 24 24"/, id);
    const formen = symbol.match(/<(?:path|circle|rect)\b[^>]*\/>/g) || [];
    assert.ok(formen.length && formen.length <= 5, id);
    const motiv = formen.join('');
    assert.ok(!belegt.has(motiv), `${id} und ${belegt.get(motiv)} teilen ein Motiv`);
    belegt.set(motiv, id);
  }
});

test('Jede Fähigkeit nennt im Tooltip einen kurzen Ort', () => {
  for (const { id, use, wo } of SKILLS) {
    const ort = wo ?? use;
    assert.ok(typeof ort === 'string' && ort.trim() && ort.length <= 60, `${id}: ${ort}`);
  }
  assert.equal(SKILL.fernwartung.wo, T`Am neu aufgestellten Rig`);
});

test('Feilschen und Limit-Kauf hängen an ihren Vorgängern und kosten nur Punkte', () => {
  const { N } = skLayout();
  for (const [id, parent, n, use, where] of [
    ['feilschen', 'gebraucht', 1, T`Shop → Gebraucht`, 'shop:used'],
    ['limitkauf', 'limit', 2, T`Börse → Limit-Kauf`, 'market'],
  ]) {
    const k = SKILL[id];
    assert.ok(k, id);
    assert.equal(k.cat, 'ges');
    assert.equal(k.feel, 'Freischaltung');
    assert.equal(k.play, true);
    assert.deepEqual(k.needs, [parent]);
    assert.deepEqual(k.learn, [{ via: 'pts', n }]);
    assert.equal(k.wo ?? k.use, use);
    assert.equal(k.where, where);
    assert.deepEqual(N[id].par, [parent]);
  }
});

test('Limit-Kauf wird erst mit Limit-Orders und Börsen-Kaufberechtigung lernbar', () => {
  const g = {
    s: { unlocked: [] },
    knows: (id) => bekannt.has(id),
    has: (id) => freigaben.has(id),
  };
  const bekannt = new Set(), freigaben = new Set(['market', 'buycoins']);
  const zustand = () => SKILL_METHODS.skillState.call(g, 'limitkauf').st;
  assert.equal(zustand(), 'soon');
  bekannt.add('limit');
  freigaben.delete('buycoins');
  assert.equal(zustand(), 'soon');
  freigaben.add('buycoins');
  assert.equal(zustand(), 'open');
});

test('Jeder Knoten hat eine eigene Position im Stern', () => {
  const positionen = new Map();
  for (const { id, x, y } of Object.values(skLayout().N)) {
    assert.ok(Number.isFinite(x) && Number.isFinite(y), id);
    const pos = `${x.toFixed(1)},${y.toFixed(1)}`;
    assert.ok(!positionen.has(pos), `${id} und ${positionen.get(pos)} teilen ${pos}`);
    positionen.set(pos, id);
  }
});
