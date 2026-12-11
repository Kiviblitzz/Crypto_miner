import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as skills from '../src/ui/skills.js';
import { BAUM_ICONS } from '../src/ui/icons-baum.js';
import { SKILLS } from '../src/data/skills.js';
import { Game } from '../src/sim/game.js';
import { toDay } from '../src/data/history.js';
import { skalaFaktor } from '../src/ui/skala.js';

const source = name => readFileSync(new URL('../src/ui/' + name, import.meta.url), 'utf8');

test('Jedes benannte Motiv aus Abschnitt 4 ist in beiden Größen nutzbar', () => {
  const spec = readFileSync(new URL('../docs/ui-look.md', import.meta.url), 'utf8');
  const table = spec.split('**Liste Baum')[1].split('|---|---|---|---|')[1].split('\n\n')[0];
  const names = [...table.matchAll(/\| `([a-z_]+)` \|/g)].map(m => m[1]).sort();
  assert.deepEqual(Object.keys(BAUM_ICONS).sort(), names);
  assert.deepEqual(['robo', 'start', ...SKILLS.map(k => k.id)].sort(), names);
  for (const id of names) for (const size of [16, 30]) {
    const svg = skills.skSymbol(id, size);
    assert.ok(svg.includes(`width="${size}" height="${size}"`), id);
    assert.ok(svg.includes(BAUM_ICONS[id]), id);
    assert.match(svg, /fill="none" stroke="currentColor" stroke-width="2"/);
    assert.doesNotMatch(svg, /<use\b|\bhref=|<image\b/);
  }
});

test('Baum und Gerätekarten verwenden die gemeinsamen Komponenten', () => {
  const js = source('skills.js'), css = source('baum.css');
  assert.doesNotMatch(js, /\p{Extended_Pictographic}|[★✓✕]|<select\b|skh-cash/u);
  assert.doesNotMatch(css, /backdrop-filter|grayscale|gradient\(|!important|infinite|\.mkb[^{}]*::(?:before|after)/);
  const tooltip = js.slice(js.indexOf('function showTip'), js.indexOf('function lockWhy'));
  assert.equal(tooltip.match(/class="btn primary\b/g)?.length, 1);
  for (const [name, arity] of Object.entries({ skillsMenu: 1, skSymbol: 1, osWizard: 3, skillCard: 2, pointCard: 1,
    repairRow: 3, deviceSecs: 2, skCloseDetail: 1, skRefresh: 1, osAbort: 1 })) {
    assert.equal(typeof skills[name], 'function', name);
    assert.equal(skills[name].length, arity, name);
  }
});

test('Start, mittlerer Stand und voller Baum füllen die freie Zeichenfläche', () => {
  const g = new Game(), L = skills.skLayout();
  for (const stand of ['Start', 'Mitte', 'Alle']) {
    if (stand !== 'Start') {
      g.s.day = toDay('2017-03-06');
      g.s.unlocked = ['kinder', 'keller', 'werkstatt', 'halle'];
      const ids = stand === 'Alle' ? SKILLS.map(k => k.id) : ['windows', 'gpuminer', 'boerse', 'gebraucht', 'druckluft', 'robo_usb'];
      for (const id of ids) g.s.sk.known[id] = g.s.day;
    }
    const fog = skills.skFog(g, L, {}), nodes = [...fog.vis].map(id => L.N[id]);
    if (stand === 'Alle') assert.equal(nodes.length, Object.keys(L.N).length);
    for (const [screenW, screenH] of [[1366, 768], [1920, 1080], [2560, 1440]]) {
      const scale = skalaFaktor(screenH);
      const w = Math.floor(screenW / scale) - 32, h = Math.floor(screenH / scale) - 198;
      const camera = skills.skFit(nodes, w, h), { k, tx, ty } = camera;
      const lanes = Object.entries({ sof: 93, tun: 68, kst: 148, sch: 100, ges: 88, betrieb: 73, rep: 96 })
        .map(([cat, width]) => ({ branch: nodes.filter(n => n.cat === cat && !n.group).sort((a, b) => b.r - a.r),
          w: width, h: 25, el: { style: {} }, x: 0, y: 0 }));
      skills.skPlaceLanes({ skView: camera, skTree: { view: { clientWidth: w, clientHeight: h }, nodes, lanes } });
      const bounds = nodes.map(n => {
        const r = (n.id === 'start' ? 36 : 30) * k;
        return { l: tx + n.x * k - r, r: tx + n.x * k + r, t: ty + n.y * k - r, b: ty + n.y * k + r };
      });
      const left = Math.min(...bounds.map(b => b.l)), right = Math.max(...bounds.map(b => b.r));
      const top = Math.min(...bounds.map(b => b.t)), bottom = Math.max(...bounds.map(b => b.b));
      assert.ok(Math.abs(left + right - w) < .01 && Math.abs(top + bottom - h) < .01, stand);
      assert.ok(Math.max((right - left) / w, (bottom - top) / h) >= .7, stand);
      for (const box of [...bounds, ...lanes.map(lane => lane.box)]) {
        assert.ok(box && Math.min(box.l, box.t, w - box.r, h - box.b) >= 30 * k - .001, stand + ' ' + screenW);
      }
    }
  }
});

test('Druckluft deckt den fernen Betriebsknoten auf und passt den Ausschnitt einmal an', () => {
  const g = new Game(), L = skills.skLayout(), w = 850, h = 570;
  g.s.day = toDay('2017-03-06');
  g.s.unlocked = ['kinder', 'keller', 'werkstatt', 'halle'];
  const before = skills.skFog(g, L, {}).vis;
  const camera = skills.skFit([...before].map(id => L.N[id]), w, h);
  g.s.sk.known.druckluft = g.s.day;
  const nodes = [...skills.skFog(g, L, {}).vis].map(id => L.N[id]);
  const added = nodes.filter(n => !before.has(n.id));
  assert.deepEqual(added.map(n => n.id), ['robo_putzt']);
  const next = skills.skRevealFit(nodes, added, w, h, camera);
  assert.ok(camera.tx + added[0].x * camera.k < 0);
  assert.ok(next && next.k < camera.k);
  const x = next.tx + added[0].x * next.k;
  assert.ok(x >= 60 * next.k && x <= w - 60 * next.k);
  const lane = { branch: [added[0]], w: 73, h: 25, el: { style: {} } };
  skills.skPlaceLanes({ skView: next, skTree: { view: { clientWidth: w, clientHeight: h }, nodes, lanes: [lane] } });
  const y = next.ty + added[0].y * next.k, box = lane.box;
  assert.ok(Math.min(box.l, box.t, w - box.r, h - box.b) >= 30 * next.k - .001);
  assert.ok(Math.hypot(Math.max(box.l - x, x - box.r, 0), Math.max(box.t - y, y - box.b, 0)) <= 55 * next.k);
  assert.equal(skills.skRevealFit(nodes, added, w, h, next), null);
});

test('Die Lernfahrt endet nach 240 ms, bei lowfx und reduzierter Bewegung sofort', t => {
  const nodes = [0, -600].map((x, i) => ({ id: String(i), x, y: 0 }));
  const view = { clientWidth: 700, clientHeight: 450, isConnected: true };
  const initial = { k: 1.5, tx: 300, ty: 225 };
  const target = skills.skRevealFit(nodes, [nodes[1]], 700, 450, initial);
  let frame, lowfx, reduce;
  const globals = {
    requestAnimationFrame: callback => { frame = callback; return 1; },
    cancelAnimationFrame: () => { frame = null; },
    document: { body: { classList: { contains: name => lowfx && name === 'lowfx' } } },
    window: { matchMedia: query => ({ matches: reduce && query === '(prefers-reduced-motion: reduce)' }) }
  };
  for (const [key, value] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key]);
  }
  t.mock.method(performance, 'now', () => 1000);
  for ([lowfx, reduce] of [[false, false], [true, false], [false, true]]) {
    const camera = { ...initial };
    skills.skRevealCamera({ skTree: { view, nodes, apply() {} }, skView: camera }, [nodes[1]]);
    if (!lowfx && !reduce) {
      frame(1120);
      assert.ok(camera.k < initial.k && camera.k > target.k);
      const finish = frame;
      frame = null;
      finish(1240);
    }
    assert.equal(frame, null);
    for (const key of ['k', 'tx', 'ty']) assert.ok(Math.abs(camera[key] - target[key]) < .001);
  }
});

test('Ast-Schilder weichen auch nach Zoom und Verschieben am Rand den Kreisen aus', () => {
  const L = skills.skLayout(), nodes = Object.values(L.N), view = { clientWidth: 940, clientHeight: 530 };
  const lanes = [...new Set(nodes.map(n => n.cat).filter(Boolean))].map(cat => {
    const branch = nodes.filter(n => n.cat === cat).sort((a, b) => b.r - a.r);
    return { el: { style: {} }, w: 132, h: 24, branch, x: branch[0].x, y: branch[0].y };
  });
  for (const k of [.6, 1, 1.8]) for (const dx of [-340, 0, 340]) for (const dy of [-240, 0, 240]) {
    const tx = 470 + dx, ty = 265 + dy;
    skills.skPlaceLanes({ skTree: { view, lanes, nodes }, skView: { k, tx, ty } });
    for (const { el, w, h } of lanes) {
      assert.notEqual(el.style.visibility, 'hidden');
      const left = parseFloat(el.style.left), top = parseFloat(el.style.top);
      assert.ok(left >= 0 && left + w <= view.clientWidth && top >= 0 && top + h <= view.clientHeight);
      for (const n of nodes) {
        const x = tx + n.x * k, y = ty + n.y * k;
        const distance = Math.hypot(Math.max(left - x, x - left - w, 0), Math.max(top - y, y - top - h, 0));
        assert.ok(distance >= (n.id === 'start' ? 36 : 30) * k, n.id);
      }
    }
  }
});

test('Eine offene Detailkarte lässt den lernbaren Nachbarn und den Ausschnitt frei', () => {
  const L = skills.skLayout(), nodes = [L.N.start, L.N.cpustart, L.N.bauen];
  const view = { clientWidth: 500, clientHeight: 300, offsetTop: 56 };
  const tip = { offsetWidth: 180, offsetHeight: 160, classList: { contains: () => false }, style: {} };
  const camera = { k: 1, tx: 190, ty: 150 };
  const skView = { ...camera, tip: 'start', fog: { S: { bauen: { st: 'open' }, cpustart: { st: 'known' }, start: { st: 'known' } } } };
  skills.placeTip({ skView, skTree: { L, nodes, lanes: [], view, tip } });
  assert.deepEqual([skView.k, skView.tx, skView.ty], Object.values(camera));
  const x = parseFloat(tip.style.left), y = parseFloat(tip.style.top) - view.offsetTop;
  assert.ok(x >= 0 && y >= 0 && x + 180 <= 500 && y + 160 <= 300);
  for (const n of nodes) {
    assert.ok(Math.hypot(Math.max(x - 190 - n.x, 190 + n.x - x - 180, 0),
      Math.max(y - 150 - n.y, 150 + n.y - y - 160, 0)) >= (n.id === 'start' ? 36 : 30));
  }
});

test('Das Geschäftsschild bleibt beim äußersten sichtbaren Geschäftsknoten', () => {
  const view = { clientWidth: 940, clientHeight: 530 }, L = skills.skLayout();
  const branch = [L.N.feilschen, L.N.gebraucht];
  const lane = { el: { style: {} }, w: 105, h: 24, branch, x: -600, y: 600 };
  for (const tx of [550, 470]) {
    const camera = { k: 1, tx, ty: 15 };
    skills.skPlaceLanes({ skTree: { view, lanes: [lane], nodes: branch }, skView: camera });
    const anchor = branch.find(n => n.x + tx >= 0);
    const x = anchor.x + tx, y = anchor.y + camera.ty, b = lane.box;
    const gap = Math.hypot(Math.max(b.l - x, x - b.r, 0), Math.max(b.t - y, y - b.b, 0)) - 30;
    assert.ok(gap >= 0 && gap < 18);
  }
});

test('Der Lern-Toast lässt dem Baum die volle Fensterzone', () => {
  assert.match(source('baum.css'), /body\[data-modal="skills"\]:has\(#toasts \.toast\) #modal:not\(\.hidden\)\s*\{\s*padding-bottom:\s*var\(--edge-gap\)/);
});

test('Bei dichtem Baum bleibt zuerst der lernbare Nachbar anklickbar', () => {
  const nodes = [65, 195, 325, 455].map((x, i) => ({ id: String(i), x, y: 90, par: [], kids: [] }));
  nodes[0].kids.push('1');
  const view = { clientWidth: 500, clientHeight: 180, offsetTop: 0 };
  const tip = { offsetWidth: 150, offsetHeight: 140, classList: { contains: () => false }, style: {} };
  const S = Object.fromEntries(nodes.map(n => [n.id, { st: 'open' }]));
  skills.placeTip({ skView: { k: 1, tx: 0, ty: 0, tip: '0', fog: { S } },
    skTree: { view, tip, L: { N: nodes }, nodes, lanes: [] } });
  assert.ok(parseFloat(tip.style.left) >= nodes[1].x + 30);
});

test('Zeig mir wo öffnet den passenden Reiter der Bude', () => {
  for (const k of SKILLS.filter(k => k.where === 'company')) {
    const calls = [];
    skills.showWhere({ resume: () => calls.push('zu'), company: tab => calls.push(tab) }, k);
    assert.deepEqual(calls, ['zu', k.id === 'sensoren' ? 'costs' : 'expansions']);
  }
});

test('Die gesperrte dritte Robi-Stufe nennt Datum und fehlende Fähigkeit', () => {
  const g = new Game();
  g.s.day = toDay('2016-07-02');
  for (const id of ['windows', 'linux', 'image', 'robo_usb', 'robo_steck']) g.s.sk.known[id] = g.s.day;
  const reason = skills.lockWhy(g, 'robo_loet');
  assert.match(reason, /Januar 2017/);
  assert.match(reason, /Löten/);
  assert.match(source('skills.js'), /class="tp-why sk-reason"/);
});

test('Alle Baumzustände und das Standortfeld bleiben für die Szenarien erreichbar', () => {
  const js = source('skills.js'), css = source('baum.css');
  for (const st of ['start', 'open', 'known', 'soon', 'wip', 'auto']) assert.ok(css.includes('.st-' + st), st);
  assert.match(js, /Wo: \$\{k\.wo \?\? k\.use\}/);
  assert.match(js, /Zeig mir wo/);
  assert.match(js, /class="tp-act"/);
  assert.match(css, /skpop 240ms/);
  assert.match(css, /skdraw 400ms/);
  assert.match(css, /skburst 400ms/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /body\.lowfx/);
});
