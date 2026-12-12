// Nur bekannte schnelle Karten starten höher. Gekürzte Treibernamen bleiben auf Hoch.
export function autoQuality(renderer, saved, software) {
  if (software) return 'low';
  if (saved) return saved;
  const strong = /\bRX\s*(?:[67][89]\d{2}|90[7-9]0)\b|\bRTX\s*(?:30[89]0|[45]0[7-9]0)\b/i;
  return strong.test(renderer) ? 'ultra' : 'high';
}

// Rohe rAF-Abstände, auch zwischen zwei vom Begrenzer ausgelassenen Bildern.
export class DisplayClock {
  samples = new Float64Array(31);
  sorted = new Float64Array(31);
  reset() { this.count = this.slower = 0; this.last = NaN; this.period = 0; }
  constructor() { this.reset(); }
  tick(now, previousWork = 0) {
    const dt = now - this.last;
    this.last = now;
    if (!(dt >= 2 && dt <= 100) || previousWork > dt * .8) { this.slower = 0; return; }
    // Nach dem Einlernen dürfen ausgelassene VSyncs den Grundtakt nicht verdoppeln.
    if (this.period && dt > this.period * 1.45) {
      // Ein Wechsel der Windows-Bildrate kann ohne Fensterereignis passieren.
      if (previousWork > this.period * .8 || Math.abs(dt-this.slowerMs) > dt*.08) this.slower = 0;
      this.slowerMs = dt;
      if (previousWork > this.period * .8 || ++this.slower < this.samples.length) return;
      this.count = 0; this.period = dt;
    }
    this.slower = 0;
    this.samples[this.count++ % this.samples.length] = dt;
    if (this.count % this.samples.length === 0) {
      this.sorted.set(this.samples); this.sorted.sort();
      this.period = this.sorted[15];
    }
  }
}

export class FrameWatch {
  constructor(skipUntil = 0) { this.reset(skipUntil); }
  reset(skipUntil) {
    this.skipUntil = skipUntil;
    this.time = this.frames = this.misses = this.bad = 0;
  }
  sample(now, interval, work, budget) {
    if (now < this.skipUntil || !(budget > 0 && interval > 0)) return false;
    this.time += interval; this.frames++;
    if (interval > budget * 1.18 && work > budget) this.misses++;
    if (this.time < 3000) return false;
    this.fps = this.frames * 1000 / this.time;
    const slow = this.misses > this.frames * .12 && this.time > this.frames * budget * 1.05;
    this.bad = slow ? this.bad + 1 : 0;
    this.time = this.frames = this.misses = 0;
    return this.bad >= 2;
  }
}

export const JOB = { shadow:1, reflection:2, probe:4, pumpBuild:8, cables:16, lod:32, warmup:64, thumbnail:128, status:256 };

// Die Zeilen und die Zeitabfragen werden wiederverwendet. Nur der Abruf kopiert Daten.
export class FrameHistory {
  rows = Array.from({length:600}, () => ({
    at:0, intervalMs:null, tickMs:0, renderMs:0, gpuMs:null, budgetMs:0, flags:0,
    textures:0, programs:0, calls:0, triangles:0, site:null, loading:false, throttled:false, quality:null,
  }));
  sequence = 0;
  constructor(gl) {
    this.gl = gl;
    this.ext = gl?.getExtension('EXT_disjoint_timer_query_webgl2');
    this.queries = this.ext ? Array.from({length:8}, () => gl.createQuery()).filter(Boolean) : [];
    this.ids = new Float64Array(this.queries.length);
    this.head = this.pending = 0;
    this.reset();
  }
  reset() { this.first = this.sequence; this.lastAt = NaN; this.textures = this.programs = null; }
  get(id) {
    return id >= Math.max(this.first, this.sequence - this.rows.length) && id < this.sequence
      ? this.rows[id % this.rows.length] : null;
  }
  beginGpu() {
    const { gl, ext, queries } = this;
    if (!queries.length || gl.isContextLost()) return false;
    if (this.pending && gl.getParameter(ext.GPU_DISJOINT_EXT)) this.pending = 0;
    while (this.pending) {
      const q = queries[this.head];
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
      const row = this.get(this.ids[this.head]);
      if (row) row.gpuMs = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
      this.head = (this.head + 1) % queries.length; this.pending--;
    }
    if (this.pending === queries.length || gl.getQuery(ext.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) return false;
    const tail = (this.head + this.pending) % queries.length;
    this.ids[tail] = this.sequence;
    gl.beginQuery(ext.TIME_ELAPSED_EXT, queries[tail]); this.pending++;
    return true;
  }
  endGpu() { this.gl.endQuery(this.ext.TIME_ELAPSED_EXT); }
  record(at, tickMs, renderMs, flags, info, site) {
    const row = this.rows[this.sequence++ % this.rows.length];
    row.at = at; row.intervalMs = Number.isFinite(this.lastAt) ? at - this.lastAt : null;
    row.tickMs = tickMs; row.renderMs = renderMs; row.gpuMs = null; row.flags = flags; row.site = site;
    const textures = info.memory.textures, programs = info.programs.length;
    row.textures = textures - (this.textures ?? textures); row.programs = programs - (this.programs ?? programs);
    row.calls = info.render?.calls ?? 0; row.triangles = info.render?.triangles ?? 0;
    this.textures = textures; this.programs = programs; this.lastAt = at;
    return row;
  }
  snapshot() {
    const frames = [];
    for (let i = Math.max(this.first, this.sequence - this.rows.length); i < this.sequence; i++) {
      const { flags, ...frame } = this.get(i);
      frame.jobs = Object.keys(JOB).filter(name => flags & JOB[name]); frames.push(frame);
    }
    return frames;
  }
}
