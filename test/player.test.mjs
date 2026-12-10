import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { Player, stepMove } from '../src/world/player.js';

const dt = 1 / 60;
const start = Object.freeze({ x: 0, z: 0, vx: 0, vz: 0 });
const forward = { forward: 1 };
const speed = (s) => Math.hypot(s.vx, s.vz);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} ≈ ${b}`);
function walk(input, frames, env = {}, state = start) {
  for (let i = 0; i < frames; i++) state = stepMove(state, input, dt, env);
  return state;
}

test('Gehen beschleunigt mit 28 m/s² und erreicht 95 % vor 0,25 s', () => {
  near(speed(walk(forward, 1)), 28 * dt);
  assert.ok(speed(walk(forward, 14)) >= 2.6 * 0.95);
  near(speed(walk(forward, 60)), 2.6);
});

test('Loslassen bremst Gehen und Sprint in rund 0,18 s bis zum Stillstand', () => {
  for (const sprint of [false, true]) {
    const full = walk({ ...forward, sprint }, 60);
    const braking = walk({}, 1, {}, full);
    assert.ok(speed(braking) > 0 && speed(braking) < speed(full));
    assert.ok(speed(walk({}, 9, {}, full)) > 0);
    const stopped = walk({}, 13, {}, full);
    near(speed(stopped), 0);
    near(walk({}, 60, {}, stopped).z, stopped.z);
  }
});

test('Diagonal bleibt das Tempo gleich, Blickrichtung und Joystick wirken anteilig', () => {
  const diag = walk({ forward: 1, side: 1 }, 60);
  near(speed(diag), 2.6);
  near(diag.x, -diag.z);
  near(Math.hypot(diag.x, diag.z), -walk(forward, 60).z);
  const analog = walk({ forward: 0.5, yaw: Math.PI / 2 }, 60);
  near(analog.vx, -1.3);
  near(analog.vz, 0);
});

test('Sprint geht vorwärts und seitwärts, rückwärts bleibt Gehtempo', () => {
  for (const input of [forward, { side: -1 }]) near(speed(walk({ ...input, sprint: true }, 60)), 4.42);
  for (const side of [0, 1]) near(speed(walk({ forward: -1, side, sprint: true }, 60)), 2.6);
});

test('Ducken halbiert das Tempo, volle Last bremst um 35 %', () => {
  near(speed(walk({ ...forward, crouch: true, sprint: true }, 60)), 1.3);
  near(speed(walk(forward, 60, { load: 1 })), 1.69);
  near(speed(walk(forward, 60, { speedScale: 1.6 })), 4.16);
});

test('Feste Schritte liefern für dieselbe Eingabefolge dieselbe Position', () => {
  function route() {
    let s = walk(forward, 31);
    s = walk({ side: -1, yaw: 0.3, sprint: true }, 24, {}, s);
    s = walk({ forward: -0.5, crouch: true }, 14, { load: 0.4 }, s);
    return walk({}, 15, {}, s);
  }
  assert.deepEqual(route(), route());
});

test('An der Wand fällt nur die blockierte Achse aus, die Türhilfe behält den Wunsch', () => {
  const env = { collides: (x) => x > 0 };
  const s = walk({ ...forward, side: 1 }, 60, env);
  assert.equal(s.x, 0);
  assert.equal(s.vx, 0);
  assert.ok(s.z < -1 && s.wish.x > 0);
  const away = walk({ side: -1 }, 1, env, s);
  assert.ok(away.x < 0);
});

test('Eine knappe Ecke lässt sich umrunden, eine überlappende Wand nur verlassen', () => {
  const corner = { collides: (x, z) => z < -0.3 && x < 0.1 };
  const around = walk(forward, 60, corner);
  assert.ok(around.x >= 0.1 && around.z < -1);
  const wall = { collides: (x, _z, r) => x + r > 0.2 };
  assert.equal(walk({ side: 1 }, 20, wall).x, 0);
  assert.ok(walk({ side: -1 }, 20, wall).x < -0.28);
});

test('Bei 17° Anlauf an der Türzarge vorbei in den Flur', () => {
  // Die Türwand liegt 20 cm vor dem Spieler. Die Rückwand schließt an die obere Zarge an.
  const collides = (x, z, r) => {
    const trifft = (x0, x1, z0, z1) =>
      Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)) < r;
    return trifft(4.04, 4.22, 0, 2.65) || trifft(4.04, 4.22, 3.5, 8) || trifft(0, 4.04, 3.55, 3.73);
  };
  const input = { forward: 1, yaw: 197 * Math.PI / 180 };
  let s = { ...start, x: 3.84, z: 3.22 };
  for (let i = 0; i < 150; i++) {
    s = stepMove(s, input, dt, { collides });
    assert.ok(!collides(s.x, s.z, 0.28), `Wandkontakt in Bild ${i + 1}`);
  }
  assert.ok(s.x > 4.25, `An der Zarge hängen geblieben (x ${s.x.toFixed(2)}, z ${s.z.toFixed(2)})`);
});

// Nur die Ereignisziele ersetzen. Kamera, Eingabe und Controller laufen wie im Spiel.
function makePlayer() {
  const dom = new EventTarget();
  globalThis.document = dom;
  globalThis.window = new EventTarget();
  try {
    const p = new Player(new PerspectiveCamera(), dom);
    p.enabled = true;
    return p;
  } finally {
    delete globalThis.window;
    delete globalThis.document;
  }
}
const free = () => false;
function tick(p, frames = 1, collides = free, ground = null) {
  for (let i = 0; i < frames; i++) p.update(dt, collides, 1, ground);
}

test('Ein Fenster verwirft den Schwung auch ohne ein einziges Update im Fenster', () => {
  const p = makePlayer();
  p.keys.KeyW = true;
  tick(p, 20);
  assert.ok(p.speed > 2.5);
  const pos = p.pos.clone();
  p.enabled = false;
  p.keys.KeyW = false;
  p.enabled = true;
  tick(p, 20);
  assert.deepEqual(p.pos, pos);
  p.enabled = false;
  p.touch.x = 1;
  tick(p, 20);
  assert.deepEqual(p.pos, pos);
});

test('Fußhöhe folgt der Stufe sofort, Kamera und Duckhöhe federn ein', () => {
  const p = makePlayer();
  p.touch.y = -1;
  tick(p, 1, free, () => 0.25);
  near(p.pos.y, 0.25);
  assert.ok(p.camera.position.y > 1.62 && p.camera.position.y < 1.7);
  p.touch.y = 0;
  p.keys.KeyV = true;
  tick(p);
  assert.ok(p.eye > 1 && p.eye < 1.62);
  tick(p, 8);
  assert.ok(p.eye < 1.04);
  tick(p, 90);
  near(p.camera.position.y, 1.25);
  p.keys.KeyV = false;
  tick(p, 90);
  near(p.camera.position.y, 1.87);
});

test('Auch ein blockierter Schritt übernimmt die Bodenhöhe unter den Füßen', () => {
  const p = makePlayer();
  p.keys.KeyW = true;
  const wall = p.pos.z;
  tick(p, 1, (_x, z) => z < wall, () => 0.1);
  assert.equal(p.pos.z, wall);
  assert.equal(p.pos.y, 0.1);
});

test('Seitliches Neigen folgt der Bewegung und klingt im Stand ab', () => {
  const p = makePlayer();
  p.keys.KeyD = true;
  tick(p, 60);
  assert.ok(p.camera.rotation.z < -0.01 && Math.abs(p.camera.rotation.z) <= 1.2 * Math.PI / 180);
  p.keys.KeyD = false;
  tick(p, 100);
  near(p.camera.rotation.z, 0);
  near(p.camera.position.y, 1.62);
});

test('Schritte folgen der echten Strecke und eine Wand beendet Schritte und Sprint-Sichtfeld', () => {
  for (const [mode, stride] of [['walk', 0.7], ['sprint', 1], ['crouch', 0.45]]) {
    const p = makePlayer(), steps = [];
    p.keys = { KeyW: true, ShiftLeft: mode === 'sprint', KeyV: mode === 'crouch' };
    p.onStep = (run, strength) => steps.push({ z: p.pos.z, run, strength });
    tick(p);
    if (mode === 'sprint') assert.ok(p.fovAdd < 6);
    tick(p, 180);
    assert.ok(steps.length >= 5);
    const last = steps.at(-1), prev = steps.at(-2);
    assert.ok(Math.abs(prev.z - last.z - stride) <= p.speed * dt);
    assert.equal(last.run, mode === 'sprint');
    assert.ok(last.strength > 0 && last.strength <= 1);
    if (mode === 'sprint') assert.ok(p.fovAdd > 5.9 && p.fovAdd <= 6);
    const count = steps.length, wall = p.pos.z;
    tick(p, 100, (_x, z) => z < wall);
    assert.equal(steps.length, count);
    near(p.speed, 0);
    assert.ok(p.fovAdd < 0.01 && !p.moving);
  }
});
