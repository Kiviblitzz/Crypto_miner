// Prozeduraler Sound: Lüfter-Brummen (abhängig von der Last), Klicks, Kasse, Meilenstein-Fanfare, ruhige Hintergrundmusik (music.js).
// Busse: Gesamt (master) ← Musik · Effekte (Klicks, Kasse, Nachrichten, Schritte, Türen) · Umgebung (Rauschen/Brummen der Geräte)
import { Music } from './music.js';
import { hasPosition, holdParam, makePanner, placeListener, placePanner, Room, selectSources, SpatialAudio, unit } from './audio3d.js';

export { roomProfile, selectSources, sourceProfile } from './audio3d.js';

const curve = (v) => Math.max(0, Math.min(1, v)) ** 2; // Regler 0–1 → Lautstärke (gehörrichtig)
const ORIGIN = { x: 0, y: 0, z: 0 }, FORWARD = { x: 0, y: 0, z: -1 }, UP = { x: 0, y: 1, z: 0 };
const ALARMS = {
  trip: { notes: [920, 600, 390], interval: 0.18, dur: 0.12, type: 'square', vol: 0.075 },
  heat: { notes: [970, 1510, 970, 1510, 970, 1760], interval: 0.105, dur: 0.085, type: 'square', vol: 0.095 },
  fan:  { notes: [470, 560, 470], interval: 0.11, dur: 0.085, type: 'sawtooth', vol: 0.06 },
  dust: { notes: [690, 870], interval: 0.24, dur: 0.15, type: 'sine', vol: 0.055 },
};
const SURFACES = {
  wood:     { cutoff:  720, hz: 135, dur: 0.080, ring: 0.033 },
  concrete: { cutoff: 1240, hz:  88, dur: 0.065, ring: 0.020 },
  tile:     { cutoff: 2670, hz: 486, dur: 0.045, ring: 0.028 },
  metal:    { cutoff: 4080, hz: 680, dur: 0.120, ring: 0.050 },
  carpet:   { cutoff:  350, hz:  72, dur: 0.055, ring: 0.010 },
};
export class Audio {
  constructor() {
    this.ctx = null; this.muted = false; this.level = 0; this.vol = { master: 1, music: 0.5, sfx: 1, amb: 1 };
    this.listenerPos = ORIGIN; this.listenerForward = FORWARD; this.listenerUp = UP;
  }
  init() {
    if (this.ctx) return;
    try {
      const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return;
      const ctx = (this.ctx = new C());
      this.master = ctx.createGain(); this.master.gain.value = 0; this.master.connect(ctx.destination);
      this.bus = {}; for (const k of ['music', 'sfx', 'amb']) { const g = ctx.createGain(); g.gain.value = 0; g.connect(this.master); this.bus[k] = g; }
      this.sfx = ctx.createGain(); this.sfx.connect(this.bus.sfx);
      // Rauschen (Lüfter)
      const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      let last = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      this.noiseBuf = buf; // auch fürs Hochdrehen beim Einschalten (spinUp)
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      this.noiseFilter = ctx.createBiquadFilter(); this.noiseFilter.type = 'lowpass'; this.noiseFilter.frequency.value = 600;
      this.noiseGain = ctx.createGain(); this.noiseGain.gain.value = 0;
      src.connect(this.noiseFilter).connect(this.noiseGain).connect(this.bus.amb); src.start();
      // Netzbrummen / Trafo
      const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 50;
      const of = ctx.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = 180;
      this.humGain = ctx.createGain(); this.humGain.gain.value = 0;
      osc.connect(of).connect(this.humGain).connect(this.bus.amb); osc.start();
      this.music = new Music(ctx, this.bus.music);
      this.room = new Room(ctx, this.sfx, this.bus.sfx);
      if (this.roomStyle !== undefined) this.room.set(this.roomStyle);
      this.#updateListener();
      this.#updateSources();
      this.applyVol(true);
    } catch (e) {
      try { this.ctx?.close()?.catch(() => {}); } catch { /* Kontext schon geschlossen */ }
      this.ctx = this.room = this.spatial = null;
      this.bedLevel = undefined;
      this.initError = String(e?.message || e);
    }
  }
  // Lautstärken (0–1) und Stumm: sofort, mit kurzem Übergang; Musik-Regler auf 0 = Musik aus
  setVolumes(v) { Object.assign(this.vol, v || {}); this.applyVol(); }
  setVolume(k, v) { this.vol[k] = v; this.applyVol(); }
  setMuted(m) { this.muted = !!m; this.applyVol(); }
  gainOf(k) { return k === 'master' ? (this.muted ? 0 : 0.5 * curve(this.vol.master)) : curve(this.vol[k]); }
  applyVol(now = false) {
    if (!this.ctx) return;
    // kurze lineare Rampe (ohne Knacken); nur Busse, deren Ziel sich ändert
    const t = this.ctx.currentTime, tg = (this.tg ||= {}), set = (k, p, v) => {
      if (!now && tg[k] === v) return; tg[k] = v;
      if (now) { p.cancelScheduledValues(t); p.value = v; return; }
      p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(v, t + 0.06);
    };
    set('master', this.master.gain, this.gainOf('master'));
    for (const k of ['music', 'sfx', 'amb']) set(k, this.bus[k].gain, this.gainOf(k));
    const play = !this.muted && this.vol.music > 0 && this.vol.master > 0;
    if (play) this.music?.start(); else this.music?.stop();
  }
  fxOn() { return !!this.ctx && !this.muted && this.vol.sfx > 0 && this.vol.master > 0; }
  // watt: Last im aktuellen Raum, scale: Raumgröße
  setLoad(watt, running) {
    if (!this.ctx || this.sources) return;
    const lvl = running ? Math.min(1, Math.log10(1 + watt / 50) / 5) : 0;
    this.#setBed(lvl);
  }
  #setBed(lvl, speed = 0.5) {
    const t = this.ctx.currentTime;
    this.noiseGain.gain.setTargetAtTime(lvl * 0.35, t, speed);
    this.noiseFilter.frequency.setTargetAtTime(400 + lvl * 1400, t, speed);
    this.humGain.gain.setTargetAtTime(lvl > 0.5 ? (lvl - 0.5) * 0.08 : 0, t, speed * 1.6);
  }
  setListener(pos, forward = FORWARD, up = UP) {
    if (!hasPosition(pos) || !hasPosition(forward) || !hasPosition(up)) return;
    const old = this.listenerPos;
    const moved = old.x !== pos.x || old.y !== pos.y || old.z !== pos.z;
    if (moved) this.listenerPos = { x: pos.x, y: pos.y, z: pos.z };
    this.listenerForward = { x: forward.x, y: forward.y, z: forward.z };
    this.listenerUp = { x: up.x, y: up.y, z: up.z };
    this.#updateListener();
    if (moved) this.#updateSources();
  }
  // Vollständiger Bestand des aktuellen Raums. Der Zustand „off“ lässt die Stimme ausklingen.
  setSources(sources) {
    this.sources = sources;
    this.#updateSources();
  }
  setRoom(style) {
    this.roomStyle = style;
    this.room?.set(style);
  }
  #updateListener() {
    // Der Hörer gilt auch für Positions-Effekte ohne aktive Geräte.
    if (this.ctx?.listener.positionX) placeListener(this.ctx.listener, this.listenerPos, this.listenerForward, this.listenerUp);
  }
  #updateSources() {
    if (!this.ctx || !this.sources) return;
    const { near, overflow } = selectSources(this.sources, this.listenerPos);
    if (near.length && !this.spatial) this.spatial = new SpatialAudio(this.ctx, this.bus.amb, this.#whiteNoise());
    this.spatial?.update(near);
    if (this.bedLevel !== overflow) {
      this.#setBed(overflow, overflow < (this.bedLevel ?? 1) ? 0.09 : 0.5);
      this.bedLevel = overflow;
    }
  }
  #whiteNoise() {
    if (this.whiteNoise) return this.whiteNoise;
    const ctx = this.ctx, buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return (this.whiteNoise = buffer);
  }
  blip(freq = 880, dur = 0.08, type = 'square', vol = 0.12) {
    if (!this.fxOn()) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.sfx); o.start(t); o.stop(t + dur + 0.02);
  }
  click() { this.blip(1400, 0.03, 'square', 0.05); }
  buy() { this.blip(660, 0.06, 'triangle', 0.15); setTimeout(() => this.blip(990, 0.09, 'triangle', 0.15), 60); }
  powerOn() { if (!this.fxOn()) return; const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(520, t + 0.45); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6); o.connect(g).connect(this.sfx); o.start(t); o.stop(t + 0.65); setTimeout(() => this.blip(1046, 0.08, 'triangle', 0.1), 420); }
  // Lüfter dreht hörbar hoch (Einschalten): gefiltertes Rauschen, das in dur Sekunden von tief nach hoch läuft und dann ins normale Brummen (setLoad) übergeht
  spinUp(dur = 2.2, vol = 0.2) {
    if (!this.fxOn() || !this.noiseBuf) return; const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(110, t); f.frequency.exponentialRampToValueAtTime(1150, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.35); g.gain.setValueAtTime(vol, t + dur * 0.85); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 1.1);
    src.connect(f).connect(g).connect(this.sfx); src.start(t); src.stop(t + dur + 1.2);
  }
  // Erstes Einschalten eines PCs: Netzteil-Klack, Lüfter drehen hoch, nach einer Sekunde der kurze Selbsttest-Piep
  boot() { if (!this.fxOn()) return; this.blip(95, 0.07, 'square', 0.1); this.spinUp(2.3, 0.22); setTimeout(() => this.blip(1000, 0.16, 'square', 0.07), 1050); setTimeout(() => this.powerOn(), 2200); }
  // Sicherung raus: Klack, dann fällt das Brummen der Geräte nach unten weg
  powerCut() {
    if (!this.fxOn()) return; const ctx = this.ctx, t = ctx.currentTime; this.blip(90, 0.06, 'square', 0.16);
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(100, t); o.frequency.exponentialRampToValueAtTime(28, t + 1.3);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 320; g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    o.connect(f).connect(g).connect(this.sfx); o.start(t); o.stop(t + 1.5);
  }
  // Sicherung wieder drin: kurzer Anlaufton, die Lüfter kommen wieder
  powerBack() { if (!this.fxOn()) return; this.blip(110, 0.05, 'square', 0.12); this.spinUp(1.1, 0.12); setTimeout(() => this.powerOn(), 350); }
  // Großer Sprung (neue Hashrate ein Vielfaches der alten): aufsteigender Dreiklang, heller als die Kasse
  jump() { [784, 988, 1175, 1568].forEach((f, i) => setTimeout(() => this.blip(f, i === 3 ? 0.32 : 0.1, 'triangle', 0.14), i * 85)); }
  install() { if (!this.fxOn()) return; this.blip(170, 0.09, 'triangle', 0.14); setTimeout(() => this.blip(880, 0.035, 'square', 0.035), 80); setTimeout(() => this.blip(1320, 0.05, 'sine', 0.04), 150); }
  tick() { if (!this.fxOn()) return; const now = performance.now(); if (this.lastTick && now - this.lastTick < 900) return; this.lastTick = now; this.blip(2400 * (0.95 + Math.random() * 0.1), 0.025, 'sine', 0.03); }
  clockTick() { this.blip(2300, 0.012, 'sine', 0.035); }
  alarm(kind, pos) {
    if (kind === undefined) {
      if (this.#canPlay()) this.music.duck(1.03);
      [0, 150, 300, 640, 790, 940].forEach((d) => setTimeout(() => this.blip(1760, 0.07, 'square', 0.06), d));
      return;
    }
    if (!this.#canPlay() || !Object.hasOwn(ALARMS, kind)) return;
    const { notes, interval, dur, type, vol } = ALARMS[kind];
    this.music.duck((notes.length - 1) * interval + dur);
    this.#playParts(pos, notes.map((hz, i) => ({ hz, dur, type, vol, offset: i * interval })), true);
  }
  papaBeep() { [0, 170, 340].forEach((d) => setTimeout(() => this.blip(2350, 0.07, 'square', 0.045), d)); } // Papas Miner: Netzteil-Alarm
  cash() { [1320, 1760, 2640].forEach((f, i) => setTimeout(() => this.blip(f, 0.12, 'triangle', 0.12), i * 70)); }
  bad() { this.blip(180, 0.25, 'sawtooth', 0.12); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.blip(f, i === 3 ? 0.5 : 0.15, 'triangle', 0.16), i * 130)); }
  step(run) {
    if (!this.fxOn()) return;
    const ctx = this.ctx, t = ctx.currentTime, n = Math.floor(ctx.sampleRate * 0.06), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    const src = ctx.createBufferSource(); src.buffer = b;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500 + Math.random() * 300;
    const g = ctx.createGain(); g.gain.value = run ? 0.22 : 0.15;
    src.connect(f).connect(g).connect(this.sfx); src.start(t);
  }
  // Tür: Klinke + leises Knarzen (auf) bzw. dumpfes Zufallen (zu)
  door(open) {
    if (!this.fxOn()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    if (open) {
      this.blip(1900, 0.02, 'square', 0.03);
      const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t + 0.05); o.frequency.linearRampToValueAtTime(140, t + 0.4);
      f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 6; g.gain.setValueAtTime(0.0001, t + 0.04); g.gain.exponentialRampToValueAtTime(0.025, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      o.connect(f).connect(g).connect(this.sfx); o.start(t + 0.04); o.stop(t + 0.5);
    } else {
      const n = Math.floor(ctx.sampleRate * 0.12), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 4);
      const src = ctx.createBufferSource(); src.buffer = b; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; const g = ctx.createGain(); g.gain.value = 0.35;
      src.connect(f).connect(g).connect(this.sfx); src.start(t); setTimeout(() => this.blip(1500, 0.02, 'square', 0.025), 90);
    }
  }
  message() { this.blip(1046, 0.06, 'sine', 0.15); setTimeout(() => this.blip(1568, 0.1, 'sine', 0.12), 90); }
  // Neue Nachricht am PC (ohne Handy): das „Uh-oh“ der alten Messenger – kurz hoch, dann tiefer
  uhoh() {
    if (!this.fxOn()) return; const ctx = this.ctx, t = ctx.currentTime;
    for (const [d, f0, f1, len] of [[0, 640, 700, 0.12], [0.16, 520, 440, 0.2]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle';
      o.frequency.setValueAtTime(f0, t + d); o.frequency.exponentialRampToValueAtTime(f1, t + d + len);
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.17, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + len);
      o.connect(g).connect(this.sfx); o.start(t + d); o.stop(t + d + len + 0.03);
    }
  }
  breakerTrip(pos) {
    this.#playParts(pos, [
      { noise: 4300, dur: 0.035, vol: 0.44, type: 'highpass' },
      { hz: 135, endHz: 64, dur: 0.085, vol: 0.16, type: 'triangle' },
    ], true);
  }
  breakerReset(pos) {
    this.#playParts(pos, [
      { noise: 1700, dur: 0.052, vol: 0.33, type: 'bandpass' },
      { hz: 148, endHz: 92, dur: 0.085, vol: 0.15, type: 'triangle' },
      { noise: 185, endHz: 1250, offset: 0.06, attack: 0.24, dur: 0.69, vol: 0.28 },
      { hz: 52, endHz: 168, offset: 0.08, attack: 0.26, dur: 0.65, vol: 0.07, type: 'triangle' },
    ]);
  }
  overheatShutdown(pos) {
    this.#playParts(pos, [
      { noise: 360, endHz: 2850, dur: 0.43, attack: 0.38, vol: 0.38, release: 0.012, type: 'bandpass', q: 1.4 },
      { hz: 180, endHz: 640, dur: 0.41, attack: 0.35, vol: 0.10, release: 0.01, type: 'sawtooth' },
      { hz: 105, endHz: 37, offset: 0.41, dur: 0.18, vol: 0.085 },
    ]);
  }
  airBlast(on, pos) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    if (!on) {
      if (!this.blast) return;
      const { source, gain } = this.blast;
      this.blast = null;
      holdParam(gain, t);
      gain.linearRampToValueAtTime(0, t + 0.13);
      source.stop(t + 0.14);
      return;
    }
    if (this.blast) {
      if (this.blast.panner && hasPosition(pos)) placePanner(this.blast.panner, pos, t);
      return;
    }
    if (!this.#canPlay()) return;
    const panner = this.#effectPanner(pos, this.sfx, t);
    const filter = ctx.createBiquadFilter(), source = ctx.createBufferSource();
    filter.type = 'highpass'; filter.frequency.value = 1400; filter.Q.value = 0.65;
    source.buffer = this.#whiteNoise(); source.loop = true;
    const level = ctx.createGain();
    level.gain.setValueAtTime(0, t);
    level.gain.linearRampToValueAtTime(0.27, t + 0.055);
    source.connect(filter).connect(level).connect(panner || this.sfx);
    if (panner) source.onended = () => panner.disconnect();
    this.blast = { source, panner, gain: level.gain };
    source.start(t);
  }
  dustPuff(pos) {
    this.#playParts(pos, [{ noise: 940, endHz: 330, dur: 0.3, attack: 0.045, vol: 0.23 }]);
  }
  pickUp(weight, pos) {
    const w = unit(weight);
    this.#playParts(pos, [
      { noise: 1700 - 1150 * w, dur: 0.10, vol: 0.18 },
      { hz: 182 - 106 * w, endHz: 246 - 139 * w, dur: 0.16, vol: 0.07, type: 'triangle' },
    ]);
  }
  putDown(weight, pos) {
    const w = unit(weight);
    this.#playParts(pos, [
      { noise: 2200 - 1740 * w, dur: 0.07 + 0.06 * w, vol: 0.26 },
      { hz: 170 - 98 * w, endHz: 126 - 84 * w, dur: 0.12 + 0.05 * w, vol: 0.11 + 0.07 * w, type: 'triangle' },
    ]);
  }
  holdTick(progress, pos) {
    if (!this.#canPlay()) return;
    const t = this.ctx.currentTime;
    if (t < (this.nextHoldTick ?? 0)) return;
    this.nextHoldTick = t + 0.105;
    const p = unit(progress);
    this.#playParts(pos, [{ hz: 430 + p * 690, dur: 0.052, vol: 0.028 + p * 0.019, type: 'sine' }]);
  }
  holdDone(pos) {
    this.nextHoldTick = 0;
    this.#playParts(pos, [
      { hz: 880, dur: 0.085, vol: 0.07 },
      { hz: 1318, offset: 0.062, dur: 0.15, vol: 0.065 },
    ]);
  }
  stepSurface(kind, strength, pos) {
    const { cutoff, hz, dur, ring } = Object.hasOwn(SURFACES, kind) ? SURFACES[kind] : SURFACES.wood;
    const impact = unit(strength);
    if (!impact) return;
    this.#playParts(pos, [
      { noise: cutoff * (0.9 + Math.random() * 0.2), dur, vol: 0.35 * impact },
      { hz, endHz: hz * (kind === 'metal' ? 0.96 : 0.83), dur: dur * 1.4, vol: ring * impact, type: 'sine' },
    ]);
  }
  #canPlay() { return this.fxOn() && this.ctx.state === 'running'; }
  #effectPanner(pos, output, t) {
    if (!hasPosition(pos)) return null;
    const panner = makePanner(this.ctx, output);
    placePanner(panner, pos, t);
    return panner;
  }
  #playParts(pos, parts, dry = false) {
    if (!this.#canPlay()) return;
    const ctx = this.ctx, t = ctx.currentTime, output = dry ? this.bus.sfx : this.sfx;
    const panner = this.#effectPanner(pos, output, t);
    let tail = null, last = 0;
    for (const { hz, noise, endHz, dur, vol, offset = 0, attack = 0.004, release, type, q = 0.65 } of parts) {
      const start = t + offset, end = start + dur, gain = ctx.createGain();
      let source, frequency;
      if (noise) {
        source = ctx.createBufferSource();
        source.buffer = this.#whiteNoise(); source.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = type || 'lowpass'; filter.Q.value = q;
        source.connect(filter).connect(gain);
        frequency = filter.frequency;
      } else {
        source = ctx.createOscillator(); source.type = type || 'triangle';
        source.connect(gain); frequency = source.frequency;
      }
      frequency.setValueAtTime(noise || hz, start);
      if (endHz) frequency.exponentialRampToValueAtTime(endHz, end);
      const p = gain.gain;
      p.setValueAtTime(0.0001, start);
      p.exponentialRampToValueAtTime(vol, start + attack);
      if (release) p.setValueAtTime(vol, end - release);
      p.exponentialRampToValueAtTime(0.0001, end);
      gain.connect(panner || output);
      source.start(start); source.stop(end + 0.005);
      if (end > last) { last = end; tail = source; }
    }
    if (panner && tail) tail.onended = () => panner.disconnect();
  }
}
