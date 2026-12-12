import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world/world.js';
import { DisplayClock, FrameWatch, FrameHistory, JOB, autoQuality } from '../src/world/gfx/quality.js';
import { sanitize, AUTO_VERSION } from '../src/prefs.js';
import { nextShadow } from '../src/world/gfx/shadows.js';

const rates = [56.8, 59.94, 60, 75, 120, 144];

test('Bildschirmtakt trotz Jitter, Ausreißern und Wechsel zu einem langsameren Monitor', () => {
  const clock = new DisplayClock();
  for (const hz of [...rates, 56.8]) {
    clock.reset();
    let at = 0;
    for (let i = 0; i < 160; i++) {
      at += 1000 / hz + Math.sin(i) * .4 + (i % 7 === 0 ? 50 : 0);
      clock.tick(at, 4);
    }
    assert.ok(Math.abs(clock.period - 1000 / hz) < .25, String(hz));
  }
});

test('Langsamerer Takt ohne Fensterereignis und ausgelassene VSyncs unter Last', () => {
  const c = new DisplayClock(); let at = 0;
  for (let i=0; i<70; i++) c.tick(at+=1000/120,3);
  for (let i=0; i<100; i++) c.tick(at+=1000/60,12);
  assert.ok(Math.abs(c.period-1000/120) < .001);
  for (let i=0; i<100; i++) c.tick(at+=1000/60,3);
  assert.ok(Math.abs(c.period-1000/60) < .001);
});

test('Bildbegrenzer hält den Mittelwert und nutzt jeden verfügbaren Takt bis zur Grenze', () => {
  for (const hz of rates) for (const cap of [0,30,60,120]) {
    const w = Object.create(World.prototype);
    w.displayClock = new DisplayClock(); w.setFpsLimit(cap);
    const watch = new FrameWatch();
    let draws = 0, last = null, maxGap = 0;
    const count = 3600, period = 1000 / hz;
    for (let i = 0; i < count; i++) {
      const at = i * period + .22 * Math.sin(i);
      w.displayClock.tick(at, 4);
      if (!w.frameGate(at,w.capMs)) continue;
      if (last !== null) {
        maxGap = Math.max(maxGap, at-last);
        assert.equal(watch.sample(at,at-last,4,Math.max(period,w.capMs)), false);
      }
      draws++; last = at;
    }
    // Bei 59,94 Hz sind zwei Bildschirmtakte 29,97 Bilder/s.
    const ratio = hz/cap, integer = Math.round(ratio);
    const expected = cap && integer >= 2 && Math.abs(ratio-integer) < .02
      ? count/integer : count * Math.min(1, (cap || hz) / hz);
    assert.ok(Math.abs(draws-expected) < 1.1, [hz,cap,draws,expected].join(' / '));
    if (!cap || cap >= hz) assert.equal(draws,count);
    assert.ok(maxGap <= Math.ceil((w.capMs || period)/period - 1e-8)*period + .5);
  }
});

test('Nur dauerhaft durch eigene Arbeit verpasste Bilder zählen, auch bei reiner GPU-Last', () => {
  const period = 1000/56.8;
  for (const [cpu,gpu,interval,budget,shouldDrop] of [
    [4,4,period,period,false], [4,4,2*period,period,false],
    [25,4,2*period,period,true], [4,25,2*period,period,true],
    [25,4,1000/30,1000/30,false],
  ]) {
    const watch = new FrameWatch();
    let dropAt = 0;
    for (let at=interval; at<6800; at+=interval) {
      if (watch.sample(at,interval,Math.max(cpu,gpu),budget)) { dropAt=at; break; }
    }
    assert.equal(!!dropAt,shouldDrop);
    if (dropAt) assert.ok(dropAt >= 6000);
  }
});

test('Nur die überholte Auto-Stufe verfällt beim Laden der Einstellungen', () => {
  for (const mode of ['auto','ultra','high','medium','low']) {
    const gfx = sanitize({gfx:{mode,auto:'medium'}}).gfx;
    assert.deepEqual(gfx,{mode,autoVersion:AUTO_VERSION});
    assert.equal(autoQuality('RX 6800',gfx.auto,false),'ultra');
    assert.deepEqual(sanitize({gfx:{...gfx,auto:'high'}}).gfx,{...gfx,auto:'high'});
  }
});

test('600 Bilder chronologisch, unabhängige Kopien, Ressourcenänderungen und leeres Reset', () => {
  const w = Object.create(World.prototype), h = w.history = new FrameHistory(null);
  w.displayClock = new DisplayClock();
  const info = { memory:{textures:0}, programs:[] };
  for (let i=0; i<605; i++) {
    info.memory.textures = i;
    if (i===604) info.programs.push({});
    h.record(i*17,2,4,JOB.cables | JOB.shadow,info,'werkstatt');
  }
  const {frames} = w.perf();
  assert.equal(frames.length,600); assert.equal(frames[0].at,85);
  const last = frames.at(-1);
  assert.equal(last.intervalMs,17); assert.equal(last.gpuMs,null);
  assert.equal(last.textures,1); assert.equal(last.programs,1);
  assert.deepEqual(last.jobs,['shadow','cables']);
  last.renderMs = 0; assert.equal(w.perf().frames.at(-1).renderMs,4);
  assert.deepEqual(w.perf('reset').frames,[]); assert.equal(h.get(604),null);
});

test('Zeitabfragen werden wiederverwendet, nie blockierend gelesen und bei Disjoint verworfen', () => {
  let allocated = 0, ready = false, disjoint = false, external = false;
  const gl = {
    getExtension:()=>({TIME_ELAPSED_EXT:1,GPU_DISJOINT_EXT:2}), createQuery:()=>++allocated,
    isContextLost:()=>false, getQuery:()=>external, getParameter:()=>disjoint,
    QUERY_RESULT_AVAILABLE:3, getQueryParameter(q,p) {
      if (p===3) return ready;
      assert.ok(ready); return q*1e6;
    }, beginQuery(){}, endQuery(){},
  };
  const h = new FrameHistory(gl), info = {memory:{textures:0},programs:[]};
  const frame = i => {
    const began = h.beginGpu(); if (began) h.endGpu();
    h.record(i*16,1,3,0,info,'halle'); return began;
  };
  for (let i=0; i<8; i++) assert.ok(frame(i));
  assert.equal(frame(8),false); ready = true; frame(9);
  assert.equal(h.get(0).gpuMs,1); assert.equal(h.get(7).gpuMs,8); assert.equal(h.get(8).gpuMs,null);
  disjoint = true; frame(10); assert.equal(h.get(9).gpuMs,null);
  h.reset(); disjoint = false; external = true;
  assert.equal(frame(11),false); assert.equal(h.get(11).gpuMs,null); assert.equal(allocated,8);
});

test('Spielschleife ordnet Arbeit der folgenden Verspätung zu und schützt Pause und Limit', t => {
  const original = Object.getOwnPropertyDescriptor(globalThis,'document');
  Object.defineProperty(globalThis,'document',{configurable:true,value:{
    hasFocus:()=>true, hidden:false, body:{dataset:{},classList:{contains:()=>false}},
    getElementById:()=>({classList:{contains:()=>true}}),
  }});
  t.after(() => original ? Object.defineProperty(globalThis,'document',original) : delete globalThis.document);
  let time = 0;
  t.mock.method(performance,'now',()=>time);
  for (const [work, cap, paused, quality] of [[4,60,false,'ultra'],[25,0,false,'high'],[25,30,false,'ultra'],[25,0,true,'ultra']]) {
    const w = Object.assign(Object.create(World.prototype),{
      history:new FrameHistory(null), displayClock:new DisplayClock(), fpsMon:new FrameWatch(),
      gfx:{mode:'auto'}, quality:'ultra', paused, jobFlags:0,
      renderer:{info:{programs:[],memory:{textures:0},render:{calls:1,triangles:2}}},
      prepareFrame(){}, renderFrame(){time+=work-1;}, setQuality(q){this.quality=q;}, gfxSave(){},
    });
    const period = 1000/56.8;
    for (let i=0; i<100; i++) w.displayClock.tick(i*period,4);
    time = 100*period; w.setFpsLimit(cap);
    let at = time;
    const until = at + 9000;
    while (at < until) {
      time = at + 1; w.displayClock.tick(at,w.previousWork);
      w.draw(at,at,false);
      at += Math.max(1,Math.ceil((time-at)/period))*period;
    }
    assert.equal(w.quality,quality);
    const row = w.perf().frames.at(-1);
    assert.equal(row.tickMs,1); assert.equal(row.renderMs,work-1);
    assert.ok(Math.abs(w.displayClock.period-period) < .001);
  }
});

test('Shop-Vorschau verarbeitet gelesene Pixel erst im nächsten freien Bild', async () => {
  const steps = [];
  const w = Object.assign(Object.create(World.prototype), {
    thumbQ:['tower'], thumbs:new Map(), jobFlags:JOB.status, pumpBuild:()=>false,
    renderer:{getRenderTarget:()=>null,setRenderTarget(){}, capabilities:{isWebGL2:true},
      readRenderTargetPixelsAsync:async () => { steps.push('lesen'); }},
    thumbRender:() => ({W:2,H:2}), thumbFinish:async () => { steps.push('PNG'); },
  });
  w.prepareFrame(); assert.deepEqual(steps,[]);
  w.jobFlags = 0; w.prepareFrame();
  assert.equal(w.jobFlags,JOB.thumbnail); assert.equal(w.thumbBusy,'tower');
  await Promise.resolve();
  assert.deepEqual(steps,['lesen']);
  w.jobFlags = JOB.cables; w.prepareFrame(); assert.deepEqual(steps,['lesen']);
  w.jobFlags = 0; w.prepareFrame(); assert.equal(w.jobFlags,JOB.thumbnail);
  assert.deepEqual(steps,['lesen','PNG']);
  await Promise.resolve(); await Promise.resolve(); assert.equal(w.thumbBusy,false);
});

test('Jede anstehende Schattenkarte bekommt genau einen eigenen Bildtakt', () => {
  const lights = Array.from({length:7}, () => ({castShadow:true,shadow:{},userData:{refresh:true}}));
  const w = {quality:'ultra',shadowOrder:lights,shadowCursor:3};
  for (let i=0; i<lights.length; i++) {
    assert.ok(nextShadow(w));
    const updated = lights.filter(l => l.shadow.needsUpdate);
    assert.deepEqual(updated,[lights[(3+i)%7]]);
    updated[0].shadow.needsUpdate = false;
  }
  assert.equal(nextShadow(w),false);
});

test('Blende wartet auf Kabel, alle Probenflächen, Textur-Uploads, Programme und das erste fertige Bild', () => {
  const jobs = [];
  let built=false, faces=6, programReady=false, gpuReady=false;
  const gl = {TIMEOUT_EXPIRED:1,fenceSync:()=>({}),flush(){},deleteSync(){jobs.push('frei');},
    clientWaitSync(fence,flags,timeout){assert.equal(timeout,0); return gpuReady ? 0 : 1;}};
  const w = Object.assign(Object.create(World.prototype),{
    quality:'low', def:{tier:1}, scene:{}, room:{}, roomLights:[], suns:[], game:{s:{frac:.5}},
    loadingStage:'build', loadFade:{style:{opacity:'1'}}, outline:{selectedObjects:[]},
    updatePower(){}, updateDaylight(){}, prepThumbs(){}, renderer:{getContext:()=>gl,getRenderTarget:()=>null,
      initTexture(v){jobs.push(v);},info:{programs:[{isReady:()=>programReady}]}},
    pumpBuild(){if (built) return false; built=true; jobs.push('Kabel'); return true;},
    probes:{prime(){jobs.push('Umgebung');},update(){if (!faces) return false; jobs.push(faces--); return true;}},
    compileRoom(){jobs.push('Programme'); this.warmTextures.add('Textur');},
    renderFrame(){jobs.push('Bild');},
  });
  const tick = () => { w.jobFlags = 0; w.prepareFrame(); };
  for (let i=0; i<30; i++) tick();
  assert.equal(w.loadingStage,'previews');
  assert.deepEqual(jobs,['Kabel','Umgebung',6,5,4,3,2,1,'Programme','Textur']);
  programReady = true; tick(); tick(); tick();
  assert.equal(w.loadingStage,'ready'); assert.equal(w.loadFade.style.opacity,'1');
  gpuReady = true; tick(); assert.equal(w.loadingStage,'present');
  w.finishLoading(); assert.deepEqual(jobs.slice(-2),['Bild','frei']); assert.equal(w.loadFade,null);
});
