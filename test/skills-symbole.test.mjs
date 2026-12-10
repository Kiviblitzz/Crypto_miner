import test from 'node:test';
import assert from 'node:assert/strict';
import { SKILLS } from '../src/data/skills.js';
import { skSymbol } from '../src/ui/skills.js';

test('Jede Fähigkeit hat ein eigenes Symbol', () => {
  const belegt = new Map();
  for (const { id } of SKILLS) {
    const symbol = skSymbol(id);
    assert.ok(symbol.trim() && symbol !== '•', `${id} hat kein Symbol`);
    assert.ok(!belegt.has(symbol), `${id} und ${belegt.get(symbol)} teilen ${symbol}`);
    belegt.set(symbol, id);
  }
});
