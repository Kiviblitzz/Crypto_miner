// Ego-Spieler: Maus-Blick, Bewegung und Kamerafedern.
import { held } from '../keys.js';

const WALK = 2.6, RUN = 1.7, EYE = 1.62;
const unit = (v) => Math.max(0, Math.min(1, v));

// Start mit { x, z, vx: 0, vz: 0 }, danach den Rückgabewert weiterreichen. dt in Sekunden.
export function stepMove(state, { forward = 0, side = 0, yaw = 0, sprint = false, crouch = false }, dt,
  { speedScale = 1, load = 0, radius = 0.28, collides } = {}) {
  const len = Math.hypot(forward, side), active = len > 0.05;
  const running = active && sprint && !crouch && forward >= 0;
  const limit = WALK * speedScale * (1 - 0.35 * unit(load)) * (crouch ? 0.5 : running ? RUN : 1);
  const gain = active ? limit / Math.max(1, len) : 0;
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  const wish = { x: (cos * side - sin * forward) * gain, z: (-cos * forward - sin * side) * gain };
  // Beim Loslassen zählt das letzte Lauftempo, auch wenn Umschalt zeitgleich losgelassen wird.
  const brake = active ? limit / 0.18 : state.brake ?? limit / 0.18;
  const ax = wish.x - state.vx, az = wish.z - state.vz;
  const delta = Math.hypot(ax, az), maxDelta = dt * (active ? 28 : brake);
  let vx = wish.x, vz = wish.z;
  if (delta > maxDelta) {
    vx = state.vx + ax / delta * maxDelta;
    vz = state.vz + az / delta * maxDelta;
  }

  const dx = vx * dt, dz = vz * dt, step = Math.hypot(dx, dz);
  let x = state.x, z = state.z;
  if (step > 0) {
    let r = radius;
    // Nach einem Höhenwechsel aus der Wand herausgehen können.
    if (collides?.(x, z, r)) {
      let lo = 0, hi = r;
      for (let i = 0; i < 6; i++) {
        const mid = (lo + hi) / 2;
        if (collides(x, z, mid)) hi = mid; else lo = mid;
      }
      r = Math.min(r, lo + step * 0.5);
    }
    if (dx && collides?.(x + dx, z, r)) vx = 0; else x += dx;
    if (dz && collides?.(x, z + dz, r)) vz = 0; else z += dz;
    // An knappen Ecken bis 20 cm seitlich suchen. Jeden Teilschritt prüfen.
    if (collides && step > 1e-5 && (x - state.x) * dx + (z - state.z) * dz < step * step * 0.3) {
      // Nach Wandkontakt richtet sich der Seitenschritt weiter nach der Eingabe.
      const slideStep = active ? Math.hypot(wish.x, wish.z) * dt : step;
      slide: for (const off of [0.02, 0.05, 0.1, 0.15, 0.2]) for (const sign of [1, -1]) {
        const px = -dz / step * sign, pz = dx / step * sign;
        if (collides(x + px * off + dx, z + pz * off + dz, r)) continue;
        const m = Math.min(slideStep, off), nx = x + px * m, nz = z + pz * m;
        if (!collides(nx, nz, r)) { x = nx; z = nz; break slide; }
      }
    }
  }
  const moved = Math.hypot(x - state.x, z - state.z);
  return { x, z, vx, vz, brake, wish, running, limit, moved, blocked: step > 1e-5 && moved < step * 0.3 };
}

// Kritisch gedämpfte Feder. Die geschlossene Lösung bleibt auch bei langen Bildern stabil.
function spring(value, velocity, target, rate, dt) {
  const offset = value - target, slope = velocity + rate * offset, decay = Math.exp(-rate * dt);
  return [target + (offset + slope * dt) * decay, (velocity - rate * slope * dt) * decay];
}

export class Player {
  constructor(camera, dom) {
    this.camera = camera; this.dom = dom;
    this.pos = camera.position.clone().set(1, 0, 1);
    this.yaw = 0; this.pitch = 0; this.eye = EYE; this.radius = 0.28; this.load = 0;
    this.keys = {}; this.locked = false; this.enabled = false;
    this.bob = 0; this.bobAmp = 0; this.roll = 0; this.stepDist = 0;
    this.eyeV = 0; this.groundOffset = 0; this.groundV = 0;
    this.sens = 0.0022; this.invertY = false; // Einstellungen: Empfindlichkeit, Maus umkehren (oben/unten)
    this.touch = { x: 0, y: 0 }; // virtueller Joystick (-1..1)
    this.euler = camera.rotation.clone().set(0, 0, 0, 'YXZ');
    this.lockAt = 0; this.avgMag = 12;
    document.addEventListener('mousemove', (e) => {
      if (!this.enabled || !this.locked) return;
      // Direkt nach dem Einfangen der Maus kommen oft Sprünge – kurz ignorieren
      if (performance.now() - this.lockAt < 120) return;
      const mx = e.movementX || 0, my = e.movementY || 0, mag = Math.hypot(mx, my);
      // Bekannter Browser-Fehler: einzelne, unsinnig große Bewegungswerte verwerfen
      if (mag > 180 && mag > this.avgMag * 7) return;
      this.avgMag = this.avgMag * 0.85 + Math.min(mag, 400) * 0.15;
      this.look(mx, my);
    });
    // Ziehen zum Umsehen (wenn Pointer Lock nicht verfügbar ist, z. B. im eingebetteten Fenster oder per Touch)
    let drag = null;
    const endDrag = () => { if (drag) { this.lastDragMoved = drag.moved; drag = null; } };
    dom.addEventListener('pointerdown', (e) => {
      if (!this.enabled || this.locked) return;
      if (e.pointerType === 'touch' && e.clientX < window.innerWidth * 0.4 && e.clientY > window.innerHeight * 0.45) return;
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: 0, mouse: e.pointerType === 'mouse' };
      try { dom.setPointerCapture(e.pointerId); } catch (err) { /* nicht kritisch */ }
    });
    window.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (this.locked) { endDrag(); return; } // Maus wurde gerade eingefangen: kein doppeltes Drehen
      if (drag.mouse && e.buttons === 0) { endDrag(); return; } // Taste wurde außerhalb losgelassen
      let dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      const mag = Math.hypot(dx, dy); if (mag > 140) { const k = 140 / mag; dx *= k; dy *= k; } // kein Sprung bei verlorenen Ereignissen
      drag.moved += Math.abs(dx) + Math.abs(dy); this.look(dx * 1.6, dy * 1.6);
    });
    window.addEventListener('pointerup', (e) => { if (drag && e.pointerId === drag.id) endDrag(); });
    window.addEventListener('pointercancel', endDrag); dom.addEventListener('lostpointercapture', endDrag);
    window.addEventListener('blur', endDrag); document.addEventListener('visibilitychange', endDrag);
  }
  look(mx, my) {
    this.yaw -= mx * this.sens; this.pitch -= my * this.sens * (this.invertY ? -1 : 1);
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch));
  }
  get enabled() { return this._enabled; }
  set enabled(on) {
    this._enabled = on;
    // Die Welt überspringt update() in Fenstern und am Monitor.
    this.#stop();
  }
  #stop() {
    this.motion = { vx: 0, vz: 0 }; this.wish = { x: 0, z: 0 };
    this.speed = 0; this.fovAdd = 0; this.moving = false; this.blocked = false;
  }
  setPose(x, z, yaw, pitch = -0.08, y = 0) {
    this.#stop(); this.eye = EYE; this.eyeV = this.groundOffset = this.groundV = 0;
    this.roll = this.bobAmp = this.bob = this.stepDist = 0;
    this.pos.set(x, y, z); this.yaw = yaw; this.pitch = pitch; this.apply();
  }
  lookAtPoint(x, z) { this.yaw = Math.atan2(-(x - this.pos.x), -(z - this.pos.z)); }
  forward(out = this.pos.clone()) { return out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }
  // ground(x, z, y): Bodenhöhe unter dem Spieler (Treppen, Podeste) oder null = flacher Raum
  update(dt, collides, speedScale = 1, ground = null) {
    if (!this.enabled || dt <= 0) return;
    const H = (a) => held(a, this.keys), crouch = H('crouch');
    const input = {
      forward: H('fwd') - H('back') - this.touch.y, side: H('right') - H('left') + this.touch.x,
      yaw: this.yaw, sprint: H('sprint'), crouch,
    };
    const x = this.pos.x, z = this.pos.z;
    // Türhilfe und Standortwechsel können die Position zwischen zwei Schritten versetzen.
    this.motion.x = x; this.motion.z = z;
    const m = stepMove(this.motion, input, dt, { speedScale, load: this.load, radius: this.radius, collides });
    this.motion = m; this.wish = m.wish; this.blocked = m.blocked;
    this.pos.x = m.x; this.pos.z = m.z;
    this.speed = m.moved / dt; this.moving = this.speed > 0.01;

    const floor = m.moved || m.blocked ? ground?.(m.x, m.z, this.pos.y) : null;
    if (floor != null) { this.groundOffset += this.pos.y - floor; this.pos.y = floor; }
    [this.groundOffset, this.groundV] = spring(this.groundOffset, this.groundV, 0, 24, dt);
    [this.eye, this.eyeV] = spring(this.eye, this.eyeV, crouch ? 1 : EYE, 32, dt);

    const walkSpeed = WALK * speedScale;
    const pace = this.speed / walkSpeed, strength = unit(pace / RUN);
    const stride = crouch ? 0.45 : 0.7 + 0.3 * unit((pace - 1) / (RUN - 1));
    const ease = 1 - Math.exp(-14 * dt);
    const sideSpeed = ((m.x - x) * Math.cos(this.yaw) - (m.z - z) * Math.sin(this.yaw)) / dt;
    const tilt = -Math.max(-1, Math.min(1, sideSpeed / walkSpeed)) * (1.2 * Math.PI / 180);
    this.roll += (tilt - this.roll) * ease;
    const fovTarget = m.running ? 6 * unit(this.speed / m.limit) : 0;
    this.fovAdd += (fovTarget - this.fovAdd) * ease;
    this.bobAmp += (0.04 * strength - this.bobAmp) * ease;
    this.bob += m.moved * Math.PI / stride;
    this.stepDist += m.moved;
    while (m.moved && this.stepDist >= stride) {
      this.stepDist -= stride;
      this.onStep?.(m.running, strength);
    }
    this.apply();
  }
  apply() {
    const bobY = Math.sin(this.bob) * this.bobAmp;
    this.camera.position.set(this.pos.x, this.pos.y + this.groundOffset + this.eye + bobY, this.pos.z);
    this.euler.set(this.pitch, this.yaw, this.roll);
    this.camera.quaternion.setFromEuler(this.euler);
  }
}
