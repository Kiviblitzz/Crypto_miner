import assert from 'node:assert/strict';
import test from 'node:test';
import { Game } from '../src/sim/game.js';

test('Ein Spielstand mit kaputten Nachrichten lädt und behält Nachrichten mit Absender', () => {
  const game = new Game();
  const valid = { from: 'Deniz', text: 'Moin!' };
  const save = JSON.stringify({ ...game.s, messages: [null, {}, false, { from: '' }, valid] });

  assert.equal(game.load(save), true);
  assert.deepEqual(game.s.messages, [valid]);
  game.chatLog('Deniz', [{ text: 'Moin!' }, { text: 'Bis gleich!' }]);
  assert.deepEqual(game.s.messages.map(m => m.text), ['Moin!', 'Bis gleich!']);
});

test('chatLog überspringt kaputte Einträge bei der Suche nach der letzten Nachricht', () => {
  const game = new Game();
  game.s.messages = [{ from: 'Deniz', text: 'Moin!' }, null, {}, false];

  game.chatLog('Deniz', [{ text: 'Moin!' }, { text: 'Bis gleich!' }]);

  assert.deepEqual(game.s.messages.filter(m => m?.from === 'Deniz').map(m => m.text), ['Moin!', 'Bis gleich!']);
});
