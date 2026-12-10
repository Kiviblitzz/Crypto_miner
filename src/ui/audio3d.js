// Dauerklänge und Raumhall. Eine Welt-Einheit entspricht einem Meter.
export const unit = (value) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
export const hasPosition = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);
const MAX_SOURCES = 12, ROLLOFF = 0.6;

const DEVICES = {
  rig:       { hz: 355, cutoff: 1250, tone: 0.06, noise: 0.48 },
  asic:      { hz: 810, cutoff: 3600, tone: 0.31, noise: 0.62 },
  rack:      { hz: 128, cutoff: 2900, tone: 0.05, noise: 0.84 },
  fan:       { hz: 185, cutoff:  760, tone: 0.16, noise: 0.68 },
  ac:        { hz:  58, cutoff:  960, tone: 0.39, noise: 0.43 },
  container: { hz:  91, cutoff: 1850, tone: 0.24, noise: 0.82 },
  robi:      { hz: 263, cutoff: 1520, tone: 0.28, noise: 0.27 },
};
const STATES = {
  ok:       { gain: 1,    damping: 1,    scratch: 0,    drop: 0, speed: 1 },
  dusty:    { gain: 1.28, damping: 0.54, scratch: 0,    drop: 0, speed: 1 },
  fanbad:   { gain: 1.15, damping: 0.82, scratch: 0.85, drop: 0, speed: 1.55 },
  unstable: { gain: 1.04, damping: 0.87, scratch: 0,    drop: 1, speed: 0.7 },
  off:      { gain: 0,    damping: 1,    scratch: 0,    drop: 0, speed: 1 },
};
export function sourceProfile(kind, state = 'ok') {
  const device = Object.hasOwn(DEVICES, kind) ? DEVICES[kind] : DEVICES.rig;
  const wear = Object.hasOwn(STATES, state) ? STATES[state] : STATES.ok;
  return { ...device, ...wear, cutoff: device.cutoff * wear.damping };
}

export function selectSources(sources, listener) {
  const ranked = [];
  for (const source of sources) {
    if (!hasPosition(source) || source.id == null || source.state === 'off') continue;
    const level = unit(source.level);
    if (!level) continue;
    const distance = Math.hypot(source.x - listener.x, source.y - listener.y, source.z - listener.z);
    const gain = Object.hasOwn(STATES, source.state) ? STATES[source.state].gain : 1;
    // Gleiche Entfernungskurve wie im Panner. Bei Gleichstand zählt die Listenreihenfolge.
    ranked.push({ source, score: level * gain / (1 + ROLLOFF * Math.max(0, distance - 1)) });
  }
  ranked.sort((a, b) => b.score - a.score);
  let power = 0;
  for (let i = MAX_SOURCES; i < ranked.length; i++) power += ranked[i].score ** 2;
  return { near: ranked.slice(0, MAX_SOURCES).map(({ source }) => source), overflow: Math.min(1, Math.sqrt(power)) };
}

const ROOMS = {
  bedroom:    { seconds: 0.24, color: 0.20, wet: 0.08, delay: 0.008 },
  basement:   { seconds: 0.74, color: 0.62, wet: 0.24, delay: 0.015 },
  workshop:   { seconds: 0.96, color: 0.39, wet: 0.19, delay: 0.025 },
  warehouse:  { seconds: 2.45, color: 0.45, wet: 0.30, delay: 0.060 },
  datacenter: { seconds: 1.33, color: 0.29, wet: 0.21, delay: 0.030 },
  fjord:      { seconds: 1.78, color: 0.13, wet: 0.10, delay: 0.090 },
};
export const roomProfile = (style) => Object.hasOwn(ROOMS, style) ? ROOMS[style] : ROOMS.bedroom;

function impulse(ctx, { seconds, color, delay }) {
  const sr = ctx.sampleRate, n = Math.floor(sr * seconds), lead = Math.floor(sr * delay);
  const buffer = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    let low = 0;
    for (let i = lead; i < n; i++) {
      const progress = (i - lead) / (n - lead);
      low += (Math.random() * 2 - 1 - low) * color * (1 - 0.75 * progress);
      data[i] = low * (1 - progress) ** 3 * Math.min(1, (i - lead) / (sr * 0.018)) * 0.22;
    }
    data[Math.floor(lead * (0.85 + c * 0.12))] += 0.7;
    data[Math.floor(lead * (1.55 + c * 0.19))] -= 0.35;
  }
  return buffer;
}

export function holdParam(param, time) {
  if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(time);
  else {
    param.cancelScheduledValues(time);
    param.setValueAtTime(param.value, time);
  }
}

// Alte Hallfahnen bleiben bis zum Ende der Überblendung verbunden.
export class Room {
  constructor(ctx, input, output) {
    this.ctx = ctx; this.input = input; this.output = output;
    this.buffers = new Map(); this.paths = new Map();
  }
  set(style) {
    const profile = roomProfile(style);
    if (profile === this.current) return;
    const ctx = this.ctx, t = ctx.currentTime, end = t + 0.35;
    this.current = profile;
    let next = this.paths.get(profile);
    if (!next) {
      if (!this.buffers.has(profile)) this.buffers.set(profile, impulse(ctx, profile));
      const verb = ctx.createConvolver(), level = ctx.createGain();
      verb.buffer = this.buffers.get(profile);
      level.gain.value = 0;
      this.input.connect(verb).connect(level).connect(this.output);
      next = { verb, level };
      this.paths.set(profile, next);
    }
    for (const [room, path] of this.paths) {
      const p = path.level.gain;
      holdParam(p, t);
      p.linearRampToValueAtTime(path === next ? profile.wet : 0, end);
      if (path === next) { path.release = null; continue; }
      const release = ctx.createConstantSource();
      release.offset.value = 0;
      release.connect(path.level);
      path.release = release;
      release.onended = () => {
        if (path.release !== release) return;
        this.input.disconnect(path.verb);
        path.verb.disconnect();
        path.level.disconnect();
        this.paths.delete(room);
      };
      release.start(t); release.stop(end + 0.01);
    }
  }
}

function point(node, prefix, pos, t) {
  for (const axis of ['x', 'y', 'z']) {
    const param = node[prefix + axis.toUpperCase()];
    param.cancelScheduledValues(t);
    param.setValueAtTime(pos[axis], t);
  }
}
export const placePanner = (panner, pos, t) => point(panner, 'position', pos, t);
export function placeListener(listener, pos, forward, up) {
  for (const [prefix, p] of [['position', pos], ['forward', forward], ['up', up]]) {
    listener[prefix + 'X'].value = p.x;
    listener[prefix + 'Y'].value = p.y;
    listener[prefix + 'Z'].value = p.z;
  }
}
export function makePanner(ctx, output) {
  const panner = ctx.createPanner();
  panner.panningModel = 'equalpower';
  panner.distanceModel = 'inverse';
  panner.rolloffFactor = ROLLOFF;
  panner.connect(output);
  return panner;
}

export class SpatialAudio {
  constructor(ctx, output, noise) {
    this.ctx = ctx; this.output = output; this.noise = noise;
    // Zwei ungleich lange Pulse für Kratzen und Aussetzer.
    const n = Math.floor(ctx.sampleRate * 1.15), pulse = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = pulse.getChannelData(0);
    for (let i = 0; i < n; i++) {
      const phase = i / n;
      data[i] = Math.max(0, Math.min(1, (phase - 0.1) * 55, (0.28 - phase) * 26),
        Math.min(0.52, (phase - 0.69) * 38, (0.77 - phase) * 30));
    }
    this.pulse = pulse;
    this.voices = Array.from({ length: MAX_SOURCES }, (_, i) => this.voice(i));
  }
  voice(i) {
    const ctx = this.ctx, outlet = ctx.createGain(), gate = ctx.createGain();
    const fan = ctx.createBufferSource(), tone = ctx.createOscillator(), mod = ctx.createBufferSource();
    const air = ctx.createBiquadFilter(), airLevel = ctx.createGain(), scratchBand = ctx.createBiquadFilter(), motor = ctx.createGain();
    const scratch = ctx.createGain(), scratchDepth = ctx.createGain(), drop = ctx.createGain();
    const panner = makePanner(ctx, this.output);
    fan.buffer = this.noise; mod.buffer = this.pulse;
    fan.loop = mod.loop = true;
    tone.type = 'triangle';
    outlet.gain.value = motor.gain.value = scratch.gain.value = scratchDepth.gain.value = drop.gain.value = 0;
    air.type = 'lowpass'; air.Q.value = 0.55;
    scratchBand.type = 'bandpass'; scratchBand.frequency.value = 1900; scratchBand.Q.value = 1.8;
    fan.connect(air).connect(airLevel).connect(gate);
    fan.connect(scratchBand).connect(scratch).connect(gate);
    tone.connect(motor).connect(gate);
    mod.connect(scratchDepth).connect(scratch.gain);
    mod.connect(drop).connect(gate.gain);
    gate.connect(outlet).connect(panner);
    fan.start(0, i * 0.13); tone.start(); mod.start(0, i * 0.087);
    return { source: null, level: 0, switchAt: 0, profile: null, panner, outlet, tone, air, airLevel, motor, scratchDepth, drop, mod };
  }
  update(near) {
    const t = this.ctx.currentTime;
    const remaining = new Map(near.map((source) => [source.id, source]));
    const free = [];
    for (const voice of this.voices) {
      if (voice.source && remaining.has(voice.source.id)) {
        this.setVoice(voice, remaining.get(voice.source.id), t);
        remaining.delete(voice.source.id);
      } else free.push(voice);
    }
    // Freie Stimmen zuerst, bevor ein ausklingender Platz neu belegt wird.
    free.sort((a, b) => a.level - b.level || a.switchAt - b.switchAt);
    const arriving = remaining.values();
    for (const voice of free) this.setVoice(voice, arriving.next().value, t);
  }
  setVoice(voice, source, t) {
    const old = voice.source, volume = voice.outlet.gain;
    if (!source) {
      if (voice.level) {
        if (voice.switchAt > t) holdParam(volume, voice.switchAt);
        else {
          holdParam(volume, t);
          voice.switchAt = t + 0.075;
          volume.linearRampToValueAtTime(0, voice.switchAt);
        }
        voice.level = 0;
      }
      return;
    }
    const switched = old?.id !== source.id;
    if (switched && voice.level && voice.switchAt <= t) {
      holdParam(volume, t);
      voice.switchAt = t + 0.025;
      volume.linearRampToValueAtTime(0, voice.switchAt);
    }
    const at = Math.max(t, voice.switchAt);
    const moved = switched || old.x !== source.x || old.y !== source.y || old.z !== source.z;
    const changed = switched || old.kind !== source.kind || old.state !== source.state;
    if (moved) {
      placePanner(voice.panner, source, at);
    }
    if (changed) {
      const p = voice.profile = sourceProfile(source.kind, source.state);
      for (const [param, value] of [[voice.tone.frequency, p.hz], [voice.air.frequency, p.cutoff],
        [voice.airLevel.gain, p.noise], [voice.motor.gain, p.tone], [voice.scratchDepth.gain, p.scratch], [voice.drop.gain, -p.drop],
        [voice.mod.playbackRate, p.speed]]) {
        param.cancelScheduledValues(at);
        param.setTargetAtTime(value, at, 0.025);
      }
    }
    const level = 0.15 * unit(source.level) * voice.profile.gain;
    if (switched || level !== voice.level) {
      holdParam(volume, at);
      volume.linearRampToValueAtTime(level, at + 0.055);
    }
    if (moved || changed) voice.source = { id: source.id, kind: source.kind, state: source.state, x: source.x, y: source.y, z: source.z };
    voice.level = level;
  }
}
