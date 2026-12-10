import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { PLACEABLE } from '../src/data/hardware.js';
import { shopForecast } from '../src/ui/shopwarn.js';

const tower = PLACEABLE.tower;

function cellar() {
  const g = new Game();
  // Die linke Raumhälfte ist belegt, der freie Platz liegt in Kreis B.
  g.layoutOf = () => ({ blocked: [{ x0: 0, x1: 3.5, z0: 0, z1: 5 }] });
  const circuits = g.circuitList('keller');
  circuits[0].watt = 600;
  circuits[1].watt = 2193.75;
  g.summary.keller = { temp: 25.6, cool: 1000, circuits };
  return g;
}

test('Abwärme und Last am nächsten freien Platz im Keller', () => {
  const g = cellar();
  const forecast = shopForecast(g, 'keller', tower, 500);
  assert.ok(Math.abs(forecast.temp - 31.6) < 1e-10);
  assert.equal(forecast.hot, false);
  assert.deepEqual(forecast.circuit, { name: 'B', before: 78, after: 96, overload: false });
});

test('38 °C warnen, Kreislast erst über 100 %', () => {
  const g = cellar();
  g.summary.keller.temp = 32;
  g.summary.keller.circuits[1].watt = 2312.5;
  const atLimit = shopForecast(g, 'keller', tower, 500);
  assert.equal(atLimit.temp, 38);
  assert.equal(atLimit.hot, true);
  assert.deepEqual(atLimit.circuit, { name: 'B', before: 82, after: 100, overload: false });
  assert.equal(shopForecast(g, 'keller', tower, 512).circuit.overload, true); // Rundung zeigt noch 100 %
  const over = shopForecast(g, 'keller', tower, 625);
  assert.deepEqual(over.circuit, { name: 'B', before: 82, after: 104, overload: true });
});

test('Wohnung mit einem Kreis zeigt nur die Abwärme', () => {
  const g = new Game();
  g.summary.kinder = { temp: 25, cool: 900, circuits: g.circuitList('kinder') };
  assert.deepEqual(shopForecast(g, 'kinder', tower, 450), { temp: 31, hot: false, circuit: null });
});
