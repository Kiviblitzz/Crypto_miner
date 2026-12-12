// Sternbaum, Detailkarten und die freigeschalteten Handgriffe im Inspektor.
import { TREE, needsOf, SKILL, SKILL_CAT, PROFILES, OS, REPAIR, PLIMIT, PSUMOD } from '../data/skills.js';
import { PLACEABLE } from '../data/hardware.js';
import { FACILITY } from '../data/world.js';
import { fmtUSD, fmtHash, fmtWatt, fmtDate } from '../sim/game.js';
import { playMinigame } from './minigame.js';
import { kbd } from '../keys.js';
import { T } from '../i18n/index.js';
import { BAUM_ICONS } from './icons-baum.js';
import { icon, ICONS } from './icons.js';
import { uiSkala } from './skala.js';

const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (v) => `${Math.round(v).toLocaleString('de-DE')} $`;
const NS = 'http://www.w3.org/2000/svg';
const sv = (tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; };
const BRANCH = { sof: -90, tun: -39, kst: 13, sch: 64, ges: 116, betrieb: 167, rep: 219 };
const sector = 180 / Object.keys(BRANCH).length;
const branchColor = cat => cat ? `var(--cat-${cat})` : 'var(--accent)';
// Knoten mit Stufen: ein Symbol, unten „1/3“; liegt zwischen zwei Ästen (Winkel a)
const GROUPS = { robo: { ids: ['robo_usb', 'robo_steck', 'robo_loet'], name: 'Robi', cat: 'rep', a: -120 } };
const GROUP_OF = Object.fromEntries(Object.entries(GROUPS).flatMap(([g, G]) => G.ids.map((id) => [id, g])));
export function skSymbol(id, size = 30) {
  const drawing = Object.hasOwn(BAUM_ICONS, id) ? BAUM_ICONS[id] : ICONS.hilfe;
  const side = Number.isFinite(size) && size > 0 ? size : 30;
  return `<svg xmlns="${NS}" class="ic" viewBox="0 0 24 24" width="${side}" height="${side}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${drawing}</svg>`;
}
const ORDER = { robo_usb: '2015-09-01', robo_steck: '2016-06-01', robo_loet: '2017-03-01', windows: '2010-11-01', wartung: '2010-10-20', loeten: '2010-11-15', stecken: '2011-03-01', gpuminer: '2010-10-25', boerse: '2010-11-01' }; // nur die Reihenfolge am Ast (nicht sichtbar)
const order = (iso) => { const d = new Date(iso); return d.getUTCFullYear() + d.getUTCMonth() / 12 + (d.getUTCDate() - 1) / 365; };
const R0 = 100, STEP = 74, NR = 30, RAD = Math.PI / 180;
// Breitformat für die Astachsen. Kreise und Symbole behalten ihre Proportionen.
const AST_X = 1.4, AST_Y = .65;
const point = (r, a) => ({ x: AST_X * r * Math.cos(a * RAD), y: AST_Y * r * Math.sin(a * RAD) });

// ---------- Graph und Layout: Knoten (gebaute Fähigkeiten, Stufen-Gruppen, Start), Eltern = Voraussetzungen; ohne Voraussetzung hängt ein Knoten am Vorgänger seines Astes ----------
// Abstand vom Start = Tiefe im Ast (kein Zeitstrahl); Winkel nahe den Eltern im eigenen Ast, ohne Überlappung
function layout() {
  const N = {}, nodeOf = (id) => GROUP_OF[id] || id;
  N.start = { id: 'start', cat: null, ids: [], par: [], kids: [], t: 0, x: 0, y: 0, r: 0, a: 0 };
  for (const k of TREE) {
    const id = nodeOf(k.id), G = GROUPS[id]; N[id] ||= { id, cat: G?.cat || k.cat, ids: G?.ids || [k.id], par: [], kids: [], t: Infinity, group: !!G };
    const n = N[id]; n.t = Math.min(n.t, order(k.from || ORDER[k.id] || '2010-10-15'));
    for (const p of needsOf(k)) { const pid = nodeOf(p); if (pid !== id && !n.par.includes(pid)) n.par.push(pid); }
  }
  for (const cat of Object.keys(BRANCH)) { let prev = null; const br = Object.values(N).filter((x) => x.cat === cat && !x.group); for (const n of br.filter((x) => !x.par.length).sort((a, b) => a.t - b.t)) { const up = (x, seen = new Set()) => !seen.has(x.id) && (seen.add(x.id), x.par.some((p) => p === n.id || (N[p] && up(N[p], seen)))), before = br.filter((x) => x !== n && x.par.length && x.t < n.t && !up(x)).sort((a, b) => b.t - a.t)[0]; n.par = [prev || (before ? before.id : 'start')]; n.trunk = true; prev = n.id; } }
  for (const n of Object.values(N)) for (const p of n.par) N[p].kids.push(n.id);
  const placed = [N.start], done = new Set(['start']), todo = Object.values(N).filter((n) => n.id !== 'start').sort((a, b) => a.t - b.t);
  while (todo.length) {
    const i = todo.findIndex((n) => n.par.every((p) => done.has(p))); const n = todo.splice(i < 0 ? 0 : i, 1)[0];
    const B = n.group ? { a: GROUPS[n.id].a, w: 12 } : { a: BRANCH[n.cat], w: sector - 4 }, ps = n.par.map((p) => N[p]).filter((p) => p.id !== 'start'), own = ps.filter((p) => p.cat === n.cat || n.group), rel = (a) => ((a - B.a + 540) % 360) - 180;
    let pref = B.a + (own.length ? own : ps).reduce((s, p) => s + rel(p.a), 0) / Math.max(1, (own.length ? own : ps).length); pref = ps.length ? Math.max(B.a - B.w, Math.min(B.a + B.w, pref)) : B.a; // Eltern in anderen Ästen: an den Rand zu ihnen hin
    let r = Math.max(R0, ...n.par.map((p) => (N[p].r || 0) + STEP)), ok = false;
    for (let tries = 0; tries < 30 && !ok; tries++, r += 24) {
      const cands = [0]; for (let d = 5; d <= 2 * B.w; d += 5) cands.push(d, -d);
      for (const d of cands) { const a = pref + d; if (a < B.a - B.w || a > B.a + B.w) continue; const { x, y } = point(r, a); if (placed.every((p) => Math.hypot(p.x - x, p.y - y) >= (p.id === 'start' ? 84 : 2 * NR + 18))) { Object.assign(n, { x, y, r, a }); ok = true; break; } }
    }
    if (!ok) Object.assign(n, { r, a: pref, ...point(r, pref) });
    placed.push(n); done.add(n.id);
  }
  const all = Object.values(N);
  return { N, minX: Math.min(...all.map((n) => n.x)) - 140, maxX: Math.max(...all.map((n) => n.x)) + 140, minY: Math.min(...all.map((n) => n.y)) - 140, maxY: Math.max(...all.map((n) => n.y)) + 140 };
}
let LAYOUT = null;
export const skLayout = () => (LAYOUT ||= layout()); // für Tests

// Zustand eines Knotens: Einzel-Fähigkeit wie skillState; Stufen-Gruppe nach der nächsten offenen Stufe (n = gelernte Stufen)
function nodeState(g, n) {
  if (n.id === 'start') return { st: 'known', n: 0, of: 0, cur: null };
  const kn = n.ids.filter((id) => g.knows(id)).length, cur = n.ids.find((id) => !g.knows(id)) || n.ids[n.ids.length - 1], s0 = g.skillState(cur);
  if (!n.group) return { ...s0, n: kn, of: 1, cur };
  return { st: kn === n.ids.length ? 'known' : kn && s0.st !== 'open' ? 'known' : s0.st, why: s0.why, hw: s0.hw, n: kn, of: n.ids.length, cur, part: kn > 0 && kn < n.ids.length };
}
// Nebel: gelernte Knoten, ihre Nachbarn (wenn es sie schon gibt), alles Lernbare und der gerade gezeigte Knoten
export function skFog(g, L, v) {
  const S = {}, known = new Set(['start']), vis = new Set(['start']);
  for (const n of Object.values(L.N)) { S[n.id] = nodeState(g, n); if (n.id !== 'start' && (S[n.id].st === 'known' || S[n.id].n > 0)) known.add(n.id); }
  for (const n of Object.values(L.N)) {
    const S0 = S[n.id], near = n.par.some((p) => known.has(p)) || n.kids.some((c) => known.has(c));
    if (known.has(n.id) || S0.st === 'open' || v.reveal === n.id || (near && !S0.hw && S0.st !== 'wip')) vis.add(n.id);
  }
  return { S, known, vis };
}

const nodeRadius = n => n.id === 'start' ? 36 : NR;

export function skFit(nodes, width, height, { maxZoom = Infinity } = {}) {
  const left = Math.min(...nodes.map(n => n.x - nodeRadius(n)));
  const right = Math.max(...nodes.map(n => n.x + nodeRadius(n)));
  const top = Math.min(...nodes.map(n => n.y - nodeRadius(n)));
  const bottom = Math.max(...nodes.map(n => n.y + nodeRadius(n)));
  const cx = (left + right) / 2, cy = (top + bottom) / 2;
  let k = maxZoom;
  for (const n of nodes) {
    const box = nodeBox(n, { k: 1, tx: 0, ty: 0 });
    const radius = nodeRadius(n);
    k = Math.min(k, width / (2 * (Math.max(cx - box.l, box.r - cx) + radius)),
      height / (2 * (Math.max(cy - box.t, box.b - cy) + radius)));
  }
  return { k, tx: width / 2 - cx * k, ty: height / 2 - cy * k };
}

export function skRevealFit(nodes, added, width, height, camera) {
  const outside = added.some(n => {
    const box = nodeBox(n, camera), gap = nodeRadius(n) * camera.k;
    return Math.min(box.l, width - box.r, box.t, height - box.b) < gap - 1e-6;
  });
  return outside ? skFit(nodes, width, height, { maxZoom: camera.k }) : null;
}

export function skRevealCamera(ui, added) {
  const tree = ui.skTree, { view, apply } = tree, v = ui.skView;
  const target = skRevealFit(tree.nodes, added, view.clientWidth, view.clientHeight, v);
  if (!target) return;
  cancelAnimationFrame(tree.frame);
  v.fitK = target.k;
  if (document.body.classList.contains('lowfx') || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    Object.assign(v, target);
    apply();
    return;
  }
  const { k, tx, ty } = v, start = performance.now();
  const step = now => {
    if (!view.isConnected || ui.skTree !== tree) return;
    const t = Math.max(0, Math.min(1, (now - start) / 240)), f = 1 - (1 - t) ** 3;
    v.k = k + (target.k - k) * f;
    v.tx = tx + (target.tx - tx) * f;
    v.ty = ty + (target.ty - ty) * f;
    apply();
    if (t < 1) tree.frame = requestAnimationFrame(step);
  };
  tree.frame = requestAnimationFrame(step);
}

export function skillsMenu(ui, sel = undefined) {
  const g = ui.g; g.learned?.('skills');
  const L = (LAYOUT ||= layout());
  const v = (ui.skView ||= { k: 1, tx: null, ty: 0, tip: null, pin: false });
  v.tip = null; v.pin = false; v.userPin = false; v.navigated = false; v.just = null; v.reveal = sel ? GROUP_OF[sel] || sel : null; v.seen = null;
  const footText = ui.w?.touchMode ? T`Ziehen zum Verschieben · Zwei Finger zum Zoomen · Tippen für Details` : T`Ziehen zum Verschieben · Mausrad zum Zoomen · Klick für Details`;
  const body = h(`<div class="skt"><div class="skt-head"><h2>${icon('baum')}${esc(T`Fähigkeiten`)}</h2><div class="skh-pts"></div><button class="modal-x skh-x" title="${esc(T`Schließen (Esc)`)}" aria-label="${esc(T`Schließen (Esc)`)}">${icon('x')}<kbd>Esc</kbd></button></div><div class="skt-view" tabindex="0"></div><div class="skt-tip hidden" role="dialog"></div><div class="skt-foot">${esc(footText)}</div></div>`);
  body.querySelector('.skh-x').onclick = () => ui.resume();
  ui.openModal(body, 'skt-card', 'skills');
  const view = body.querySelector('.skt-view'), tip = body.querySelector('.skt-tip');
  const svg = sv('svg', { class: 'skt-svg', width: '100%', height: '100%' }), root = sv('g'); svg.append(root); view.prepend(svg);
  const vw = () => view.clientWidth || 900, vh = () => view.clientHeight || 500;
  const clamp = () => { const k = v.k; v.tx = Math.min(vw() / 2 - L.minX * k, Math.max(vw() / 2 - L.maxX * k, v.tx)); v.ty = Math.min(vh() / 2 - L.minY * k, Math.max(vh() / 2 - L.maxY * k, v.ty)); };
  const apply = () => { clamp(); root.setAttribute('transform', `translate(${v.tx},${v.ty}) scale(${v.k})`); skPlaceLanes(ui); placeTip(ui); };
  const stop = () => cancelAnimationFrame(ui.skTree.frame);
  const zoomAt = (px, py, f) => { stop(); v.navigated = true; const k1 = Math.max(Math.min(.35, v.fitK), Math.min(Math.max(2.2, v.fitK), v.k * f)); v.tx = px - ((px - v.tx) * k1) / v.k; v.ty = py - ((py - v.ty) * k1) / v.k; v.k = k1; apply(); };
  ui.skTree = { body, root, view, tip, apply, L };
  renderHead(ui); drawTree(ui);
  const fit = () => {
    Object.assign(v, skFit(ui.skTree.nodes, vw(), vh()));
    v.fitK = v.k;
    apply();
  };
  fit();
  if (L.N[v.reveal]) showTip(ui, v.reveal, true);
  // Ziehen, Pinch, Rad, Tippen (Maus, Touch, Stift); Hover zeigt den Tooltip nur mit der Maus
  const pts = new Map(); let moved = 0, pinch = null;
  const zoomAmZeiger = (x, y, f) => {
    const r = view.getBoundingClientRect(), skala = uiSkala();
    zoomAt((x - r.left) / skala, (y - r.top) / skala, f);
  };
  view.addEventListener('pointerdown', (e) => { view.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k: v.k }; } });
  view.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 1) { stop(); v.navigated = true; v.tx += dx / uiSkala(); v.ty += dy / uiSkala(); apply(); }
    else if (pts.size === 2 && pinch) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); zoomAmZeiger((a.x + b.x) / 2, (a.y + b.y) / 2, (pinch.k * (d / pinch.d)) / v.k); }
  });
  const up = (e) => {
    if (!pts.has(e.pointerId)) return; const wasTap = pts.size === 1 && moved < 8; pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!wasTap) return;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-sk]'); if (el) { v.just = null; showTip(ui, el.dataset.sk, true); v.userPin = true; ui.audio?.click?.(); } else hideTip(ui); // erneut antippen: Stufen-Knoten zeigt die nächste Stufe
  };
  view.addEventListener('pointerup', up); view.addEventListener('pointercancel', (e) => { pts.delete(e.pointerId); pinch = null; });
  view.addEventListener('wheel', (e) => { e.preventDefault(); zoomAmZeiger(e.clientX, e.clientY, e.deltaY < 0 ? 1.12 : 1 / 1.12); }, { passive: false });
  view.addEventListener('keydown', (e) => { const st = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key]; if (st) { stop(); v.navigated = true; v.tx += st[0]; v.ty += st[1]; apply(); e.preventDefault(); } if (e.key === '+' || e.key === '-') zoomAt(vw() / 2, vh() / 2, e.key === '+' ? 1.15 : 1 / 1.15); const n = e.target.closest?.('[data-sk]'); if (n && (e.key === 'Enter' || e.key === ' ')) { v.just = null; v.userPin = true; showTip(ui, n.dataset.sk, true); (tip.querySelector('.tp-act button:not(:disabled)') || tip.querySelector('.tp-x'))?.focus({ preventScroll: true }); e.preventDefault(); } });
  body.addEventListener('pointerdown', e => {
    if (!view.contains(e.target) && !tip.contains(e.target)) hideTip(ui);
  });
  let width = vw(), height = vh();
  const resize = new ResizeObserver(() => {
    if (!body.isConnected || ui.modalKind !== 'skills' || ui.skTree?.body !== body) resize.disconnect();
    else if (width !== vw() || height !== vh()) {
      width = vw(); height = vh();
      stop();
      if (!v.navigated) fit(); else apply();
    }
  });
  resize.observe(view);
}
// Tooltip: Esc schließt zuerst ihn (main.js über ui.escLocal)
// Esc schließt zuerst nur eine selbst angeklickte Detailkarte. Hover-Tooltip (die Maus liegt zufällig auf einem Knoten) und die beim Öffnen
// gezeigte Karte sind keine eigene Ebene: dann schließt Esc den Baum (im echten Chrome gefunden, 07.12.: Baum blieb nach Esc offen).
export function skCloseDetail(ui) { if (ui.modalKind !== 'skills' || !ui.skTree) return false; if (ui.skView?.tip && ui.skView.userPin) { hideTip(ui); return true; } return false; }
export function skRefresh(ui) {
  if (ui.modalKind !== 'skills' || !ui.skTree) return;
  const { tip } = ui.skTree, focus = tip.contains(document.activeElement);
  renderHead(ui);
  drawTree(ui);
  if (ui.skView.tip) {
    showTip(ui, ui.skView.tip, ui.skView.pin);
    if (focus) (tip.querySelector('.tp-act button:not(:disabled)') || tip.querySelector('.tp-x'))?.focus({ preventScroll: true });
  }
}

function renderHead(ui) {
  const g = ui.g, e = g.epProgress(), free = g.fpFree(), pts = ui.skTree.body.querySelector('.skh-pts');
  const einstieg = g.schritt?.()?.id === 'skill';
  pts.classList.toggle('has', free > 0);
  pts.title = T`${e.cur.toLocaleString('de-DE')} / ${e.need.toLocaleString('de-DE')} Erfahrung bis zum nächsten Punkt – Erfahrung gibt es fürs Selbermachen: bauen, einrichten, reparieren, verkaufen`;
  pts.innerHTML = `${icon('punkt', 16)}<b>${esc(free === 1 ? T`1 Punkt frei` : T`${free} Punkte frei`)}</b><span class="skh-bar"><i style="width:${e.pc}%"></i></span><em>${einstieg ? T`Ein Punkt schaltet einen neuen Handgriff frei.` : esc(T`nächster Punkt`)}</em>`;
}

function nodeBox(n, { k, tx, ty }) {
  const x = tx + n.x * k, y = ty + n.y * k, r = (nodeRadius(n) + 7) * k;
  return { l: x - r, r: x + r, t: y - r, b: y + r + (n.group || n.id === 'start' ? 16 * k : 0) };
}

// An jeder Hinderniskante den nächsten freien Abschnitt in der Höhe prüfen.
function freeSpot(width, height, w, h, x, y, obstacles, inset = 1) {
  const maxX = width - w - inset, maxY = height - h - inset;
  if (maxX < inset || maxY < inset) return null;
  const clampX = value => Math.max(inset, Math.min(value, maxX));
  const boxes = obstacles.filter(b => b.r > 0 && b.b > 0 && b.l < width && b.t < height)
    .sort((a, b) => a.t - b.t);
  const xs = new Set([clampX(x), ...boxes.flatMap(b => [clampX(b.l - w), clampX(b.r)])]);
  let best = null, distance = Infinity;
  for (const left of xs) {
    const dx = (left - x) ** 2;
    if (dx >= distance) continue;
    let low = inset;
    const consider = high => {
      if (low > high) return;
      const top = Math.max(low, Math.min(high, y)), d = dx + (top - y) ** 2;
      if (d < distance) { best = { left, top }; distance = d; }
    };
    for (const b of boxes) {
      if (left <= b.l - w || left >= b.r) continue;
      consider(Math.min(b.t - h, maxY));
      low = Math.max(low, b.b);
    }
    consider(maxY);
  }
  return best;
}

export function skPlaceLanes(ui) {
  const { view, lanes, nodes } = ui.skTree, camera = ui.skView, { k, tx, ty } = camera;
  const width = view.clientWidth, height = view.clientHeight;
  const occupied = nodes.map(n => nodeBox(n, camera));
  for (const lane of lanes) {
    const { el, branch, w, h } = lane;
    const anchor = branch.find(n => {
      const x = tx + n.x * k, y = ty + n.y * k;
      return x >= 0 && x <= width && y >= 0 && y <= height;
    }) ?? branch[0] ?? lane;
    const length = Math.hypot(anchor.x, anchor.y) || 1;
    const left = tx + anchor.x * k - w / 2 + anchor.x / length * (NR * k + w / 2);
    const top = ty + anchor.y * k - h / 2 + anchor.y / length * (NR * k + h / 2);
    const spot = freeSpot(width, height, w, h, left, top, occupied, NR * k);
    el.style.visibility = spot ? '' : 'hidden';
    lane.box = null;
    if (!spot) continue;
    el.style.left = `${spot.left}px`; el.style.top = `${spot.top}px`;
    lane.box = { l: spot.left, t: spot.top, r: spot.left + w, b: spot.top + h };
    occupied.push(lane.box);
  }
}

function drawTree(ui) {
  const g = ui.g, { root, L } = ui.skTree, v = ui.skView, { N } = L, F = skFog(g, L, v);
  const schritt = g.schritt?.();
  const prev = v.seen;
  const nodes = [...F.vis].map(id => N[id]);
  const learned = nodes.filter(n => prev && F.S[n.id].n > prev.S[n.id].n).map(n => n.id);
  const added = nodes.filter(n => prev && !prev.vis.has(n.id)).map(n => n.id);
  v.fog = F;
  if (prev && !learned.length && !added.length && F.vis.size === prev.vis.size &&
      nodes.every(n => F.S[n.id].st === prev.S[n.id].st)) return;
  v.seen = F;
  ui.skTree.nodes = nodes;
  const { view } = ui.skTree;
  const focused = document.activeElement?.closest?.('[data-sk]')?.dataset.sk;
  root.replaceChildren();
  view.querySelectorAll('.skt-lane').forEach(el => el.remove());
  ui.skTree.lanes = [];
  for (const [cat, angle] of Object.entries(BRANCH)) {
    const branch = nodes.filter(n => n.cat === cat && !n.group).sort((a, b) => b.r - a.r);
    const radius = (branch[0]?.r ?? R0) + NR + 24;
    const a0 = point(radius, angle - sector), a1 = point(radius, angle + sector);
    const color = branchColor(cat);
    root.append(sv('path', { class: 'skt-sec', style: `fill:${color}`,
      d: `M0 0 L${a0.x} ${a0.y} A${AST_X * radius} ${AST_Y * radius} 0 0 1 ${a1.x} ${a1.y} Z` }));
    const el = h(`<span class="skt-lane eyebrow" style="--c:${color}">${esc(SKILL_CAT[cat].name)}</span>`);
    view.append(el);
    ui.skTree.lanes.push({ el, branch, ...point(R0, angle) });
  }
  const measureLanes = () => {
    for (const lane of ui.skTree.lanes) {
      lane.w = lane.el.offsetWidth + 1;
      lane.h = lane.el.offsetHeight + 1;
    }
  };
  measureLanes();
  document.fonts.ready.then(() => {
    if (ui.modalKind === 'skills' && view.isConnected && ui.skTree?.view === view) { measureLanes(); skPlaceLanes(ui); placeTip(ui); }
  });
  const edges = sv('g', { class: 'skt-edges' });
  root.append(edges);
  for (const n of nodes) for (const p of n.par) {
    if (!F.vis.has(p)) continue;
    const state = F.known.has(n.id) ? 'on' : F.S[n.id].st === 'open' ? 'free' : 'lock';
    const line = sv('line', { class: `skt-e ${state}`, x1: N[p].x, y1: N[p].y, x2: n.x, y2: n.y, style: `--c:${branchColor(n.cat)}` });
    if (learned.includes(n.id)) {
      const track = line.cloneNode(false);
      track.setAttribute('class', 'skt-e');
      edges.append(track);
      line.classList.add('draw');
      line.setAttribute('pathLength', 1);
    }
    edges.append(line);
  }
  for (const n of nodes) {
    const S = F.S[n.id], st = n.id === 'start' ? 'start' : S.st, r = nodeRadius(n);
    const label = n.id === 'start' ? T`Start` : n.group ? `${GROUPS[n.id].name} ${S.n}/${S.of}` : SKILL[n.id].name;
    const grp = sv('g', { class: `skn st-${st}${S.part ? ' part' : ''}${v.tip === n.id ? ' sel' : ''}`, 'data-sk': n.id,
      style: `--c:${branchColor(n.cat)}`, transform: `translate(${n.x},${n.y})`, tabindex: 0, role: 'button', 'aria-label': label });
    const inner = sv('g', { class: 'skn-in' });
    grp.append(inner);
    if (schritt?.id === 'skill' && n.id === 'wartung') inner.append(sv('circle', { r: r + 5, class: 'skn-empfohlen' }));
    else if (!schritt && !prev && st === 'open' && g.fpFree() > 0) inner.append(sv('circle', { r: r + 5, class: 'skn-pulse' }));
    inner.append(sv('circle', { r, class: 'skn-c' }));
    const sym = sv('g', { transform: 'translate(-15,-15)', class: 'skn-sym' });
    sym.innerHTML = skSymbol(n.id);
    const desc = sv('desc');
    desc.textContent = label;
    sym.prepend(desc);
    inner.append(sym);
    if (n.group || n.id === 'start') {
      const stage = sv('text', { class: 'skn-stage', 'text-anchor': 'middle', y: r + 16 });
      stage.textContent = n.group ? `${S.n}/${S.of}` : label;
      inner.append(stage);
    }
    if (S.n > 0) {
      const badge = sv('g', { class: 'skn-ok', transform: 'translate(21,21)' });
      badge.append(sv('circle', { r: 9 }));
      const check = sv('g', { transform: 'translate(-6,-6)' });
      check.innerHTML = icon('ok', 12);
      badge.append(check);
      inner.append(badge);
    }
    grp.append(sv('circle', { r: r + 5, class: 'skn-focus' }));
    if (learned.includes(n.id)) {
      grp.classList.add('pop');
      grp.append(sv('circle', { r, class: 'skn-burst' }));
    } else if (added.includes(n.id)) grp.classList.add('reveal');
    grp.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse' && !v.pin) {
        clearTimeout(v.showT);
        v.showT = setTimeout(() => { if (grp.isConnected && ui.modalKind === 'skills') showTip(ui, n.id); }, 250);
      }
    });
    grp.addEventListener('pointerleave', () => clearTimeout(v.showT));
    grp.addEventListener('focus', () => { if (!v.pin) showTip(ui, n.id); });
    root.append(grp);
  }
  if (Number.isFinite(v.tx)) skPlaceLanes(ui);
  if (added.length) skRevealCamera(ui, added.map(id => N[id]));
  if (focused) root.querySelector(`[data-sk="${focused}"]`)?.focus({ preventScroll: true });
  if (learned.length) ui.audio?.fanfare?.(); else if (added.length) ui.audio?.install?.();
  const animated = root.querySelectorAll('.draw, .pop, .reveal, .skn-burst');
  if (animated.length) setTimeout(() => animated.forEach(el => {
    if (el.classList.contains('skn-burst')) el.remove();
    else { el.classList.remove('draw', 'pop', 'reveal'); el.removeAttribute('pathLength'); }
  }), 400);
}

// Tooltip: Name, Können, Ort und Knopf
function showTip(ui, id, pin = false) {
  const g = ui.g, v = ui.skView, tree = ui.skTree, n = tree?.L.N[id]; if (!n) return;
  const el = tree.tip, neu = v.tip !== id;
  clearTimeout(v.showT); v.pin = pin || (v.pin && !neu); v.tip = id;
  for (const x of tree.root.querySelectorAll('.skn')) x.classList.toggle('sel', x.dataset.sk === id);
  if (id === 'start') { el.innerHTML = `<div class="tp-h"><span class="tp-sym">${skSymbol(id)}</span><b>${esc(T`Start`)}</b></div><p>${esc(T`Was du lernst, deckt den Baum auf.`)}</p><p>${esc(T`Wo: ${T`Einzimmerwohnung → Dein erster PC`}`)}</p>`; el.classList.remove('hidden'); placeTip(ui); return; }
  const S = v.fog?.S[id] || nodeState(g, n), G = n.group ? GROUPS[id] : null, jl = G && v.just?.node === id && g.knows(v.just.sk) ? v.just.sk : null; // Stufe gerade gekauft: erst „Gelernt“, die nächste erst nach erneutem Antippen (kein Doppelklick-Kauf)
  const k = SKILL[jl || S.cur], col = branchColor(n.cat);
  const name = G ? `${G.name} · Stufe ${jl ? G.ids.indexOf(jl) + 1 : S.st === 'known' && !S.part ? S.of : Math.min(S.n + 1, S.of)}/${S.of}` : k.name;
  el.innerHTML = `<div class="tp-h" style="--c:${col}"><span class="tp-sym">${skSymbol(k.id)}</span><b>${esc(name)}</b><button class="tp-x" title="${esc(T`Schließen (Esc)`)}" aria-label="${esc(T`Schließen (Esc)`)}">${icon('x', 16)}</button></div><p>${esc(k.can)}</p><p>${esc(T`Wo: ${k.wo ?? k.use}`)}</p><div class="tp-act"></div>`;
  el.querySelector('.tp-x').onclick = () => hideTip(ui);
  const act = el.querySelector('.tp-act');
  if (jl || (S.st === 'known' && !S.part)) {
    act.append(h(`<span class="tp-done">${icon('ok', 16)}${esc(T`Gelernt`)}</span>`));
    if (k.where && whereOk(ui, k)) {
      const b = h(`<button class="btn small tp-where">${esc(T`Zeig mir wo`)}</button>`); b.onclick = () => showWhere(ui, k); act.append(b);
      // Ein Doppelklick auf Freischalten soll nicht sofort zum Gerät springen.
      const wait = v.just ? 500 - (performance.now() - v.just.at) : 0;
      if (wait > 0) { b.disabled = true; setTimeout(() => { b.disabled = false; }, wait); }
    }
  }
  else if (S.st === 'auto') act.append(h(`<span class="tp-done dim">${esc(T`Kommt von selbst, sobald du es brauchst`)}</span>`));
  else {
    const w = g.skillWays(S.cur)[0], st0 = g.skillState(S.cur), need = st0.st === 'soon' && /^braucht /.test(st0.why || '') ? st0.why.slice(8) : '';
    if (!w?.ok) {
      const why = need ? T`Erst „${need}“ lernen.` : st0.st === 'open' ? w?.why : lockWhy(g, S.cur);
      act.append(h(`<small class="tp-why sk-reason">${esc(why || T`Noch nicht möglich`)}</small>`));
      el.classList.remove('hidden'); placeTip(ui); return;
    }
    const b = h(`<button class="btn primary tp-buy">${esc(w.n === 1 ? T`Freischalten · 1 Punkt` : T`Freischalten · ${w.n} Punkte`)}</button>`);
    act.append(b);
    b.onclick = (e) => { e.stopPropagation(); const sk = S.cur, r = g.startLearn(sk); if (r) { ui.toast(esc(r), 'bad', 3000); return; } v.just = { node: G ? id : null, sk, at: performance.now() }; ui.toast(`<b>Gelernt:</b> ${esc(k.name)}`, 'good', 3000); skRefresh(ui); ui.dock?.(); };
  }
  el.classList.remove('hidden'); placeTip(ui);
}
// Grund für einen gesperrten Knopf: Datum/Standort und fehlende Vorgänger zusammen („ab Januar 2017 · braucht Löten“)
export function lockWhy(g, id) {
  const st = g.skillState(id); if (st.st === 'open' || st.st === 'known') return '';
  const miss = needsOf(SKILL[id] || {}).filter((x) => !g.knows(x)).map((x) => SKILL[x]?.name || x), out = [st.why];
  if (miss.length && !/^braucht /.test(st.why || '')) out.push(`braucht ${miss.join(' und ')}`);
  return out.filter(Boolean).join(' · ') || 'Noch nicht möglich';
}
function hideTip(ui) {
  const v = ui.skView, tree = ui.skTree;
  if (!tree || !v) return;
  clearTimeout(v.showT);
  v.tip = null; v.pin = false; v.userPin = false; v.just = null;
  if (tree.tip.contains(document.activeElement)) tree.view.focus({ preventScroll: true });
  tree.tip.classList.add('hidden');
  tree.root.querySelectorAll('.skn.sel').forEach(x => x.classList.remove('sel'));
}
// Der Tooltip bewegt sich im Ausschnitt, auch beim Lernen.
export function placeTip(ui) {
  const { skView: v, skTree: tree } = ui;
  if (!v.tip || tree.tip.classList.contains('hidden')) return;
  const { view, tip, nodes, lanes, L } = tree, n = L.N[v.tip];
  const w = tip.offsetWidth, h = tip.offsetHeight, width = view.clientWidth, height = view.clientHeight;
  const x = v.tx + n.x * v.k - w / 2, y = v.ty + n.y * v.k - h / 2;
  const find = obstacles => freeSpot(width, height, w, h, x, y, obstacles);
  const boxes = nodes.map(m => nodeBox(m, v));
  const open = nodes.filter(m => m === n || v.fog.S[m.id].st === 'open');
  const adjacent = open.filter(m => m === n || n.par.includes(m.id) || n.kids.includes(m.id));
  const spot = find([...boxes, ...lanes.map(lane => lane.box).filter(Boolean)])
    ?? find(boxes) ?? find(open.map(m => nodeBox(m, v)))
    ?? find(adjacent.map(m => nodeBox(m, v)))
    ?? find([nodeBox(n, v)]) ?? find([]) ?? { left: 0, top: 0 };
  tip.style.left = `${spot.left}px`;
  tip.style.top = `${view.offsetTop + spot.top}px`;
}

// „Zeig mir wo“: Baum zu, dann das passende Fenster (nie zwei übereinander). Inspektor: gleich zum passenden Abschnitt („Inspektor → Wartung“) scrollen und kurz aufleuchten
const WHERE_PICK = (g) => ({ rig: (o) => PLACEABLE[o.type].kind === 'rig' && o.parts, gpuRig: (o) => g.profKind(o) === 'gpu', rigNoOs: (o) => g.osNeed(o), asic: (o) => g.profKind(o) === 'asic', fpga: (o) => PLACEABLE[o.type].look === 'fpga', broken: (o) => o.broken || (o.items || []).some((i) => i.b), robi: (o) => o.type === 'robi' });
function whereObj(ui, k) { const g = ui.g, objs = g.facObjects(g.s.current), pick = WHERE_PICK(g)[k.where]; return pick ? objs.find(pick) || (k.where === 'rigNoOs' ? objs.find((x) => PLACEABLE[x.type].kind === 'rig') : null) : null; }
// Gibt es am Standort etwas zu zeigen? Sonst kein Knopf (statt eines Klicks ins Leere). Fenster und Shop gibt es immer, sobald sie freigeschaltet sind
function whereOk(ui, k) { const g = ui.g, w = k.where; if (w === 'market') return g.has('market'); if (w === 'company') return g.has('company'); if (w === 'phone') return g.has('phone'); if (w?.startsWith('shop:')) return g.has('build'); return !!whereObj(ui, k); }
export function showWhere(ui, k) {
  ui.resume();
  if (k.where === 'market') { ui.market(); return; }
  if (k.where === 'company') { ui.company(k.id === 'sensoren' ? 'costs' : 'expansions'); return; }
  if (k.where === 'phone') { ui.phone('contacts'); return; }
  if (k.where?.startsWith('shop:')) { ui.cat = k.where.slice(5); ui.toggleBuild(); return; }
  const o = whereObj(ui, k);
  if (o) {
    ui.showRun = false; ui.openInspector(o.uid);
    const sec = /^Inspektor → ([^(,]+)/.exec(k.use || '')?.[1]?.trim();
    if (sec) requestAnimationFrame(() => { const hd = [...document.querySelectorAll('#insp-ctrl .sec h4')].find((e) => e.textContent.trim().startsWith(sec)), box = hd?.closest('.sec'); if (!box) return; box.scrollIntoView({ block: 'center', behavior: 'smooth' }); box.classList.remove('sk-here'); void box.offsetWidth; box.classList.add('sk-here'); });
    return;
  }
  ui.toast('Hier gibt es dafür gerade kein Gerät.', 'info', 4500); // nur, wenn sich seit dem Öffnen des Baums etwas geändert hat (sonst gibt es den Knopf nicht)
}

// ---------- Handgriffe im Inspektor ----------
// Betriebssystem-Installer: ersetzt den Inspektor-Inhalt, bis er fertig ist (Esc bricht nur den Installer ab)
export function osWizard(ui, o, c) {
  const g = ui.g, w = ui.osWiz, lic = g.osPrice('win'), lin = g.knows('linux');
  const box = h(`<div class="oswiz"><div class="os-scr"><div class="os-bar"><span>Setup</span><span>${esc(o.type === 'tower' ? 'Mining-PC' : PLACEABLE[o.type].name)}</span></div><div class="os-in"></div></div><div class="os-foot"><span><kbd>Esc</kbd> ${esc(T`bricht nur den Installer ab`)}</span><button class="btn small os-ab">Abbrechen</button></div></div>`);
  const inn = box.querySelector('.os-in'); box.querySelector('.os-ab').onclick = () => osAbort(ui);
  if (w.step === 0) {
    inn.innerHTML = `<div class="os-t">Willkommen beim Setup</div><div class="os-kv"><span>Sprache</span><b>Deutsch</b><span>Festplatte</span><b>${o.parts?.gpus?.length ? '120' : '80'} GB · leer</b><span>Arbeitsspeicher</span><b>4 GB</b></div><button class="btn primary os-go">Weiter ›</button>`;
    inn.querySelector('.os-go').onclick = () => { w.step = 1; ui.audio?.click?.(); ui.inspect(o.uid); };
  } else if (w.step === 1) {
    const win = g.canAfford(lic)
      ? `<button class="os-pick" data-k="win"><b>Windows 7</b><small>${esc(T`Lizenz ${money(lic)} · läuft sofort`)}</small></button>`
      : `<div class="os-warn">${esc(T`Für die Lizenz fehlen ${money(lic - g.s.cash)}.`)}</div>`;
    const linux = lin ? `<button class="os-pick" data-k="linux"><b>${esc(T`Linux (Mining-Distribution)`)}</b><small>${esc(T`gratis · schlank, läuft stabil`)}</small></button>` : '';
    inn.innerHTML = `<div class="os-t">${esc(T`Welches System?`)}</div>${win}${linux}`;
    inn.querySelectorAll('.os-pick').forEach((b) => (b.onclick = () => { const kd = b.dataset.k, why = g.osWhy(o, kd); if (why) { ui.toast(esc(why), 'bad', 3000); return; } w.kind = kd; w.step = 2; w.t0 = performance.now(); ui.audio?.click?.(); ui.inspect(o.uid); }));
  } else {
    const dur = 6000, name = w.kind === 'win' ? 'Windows 7' : 'Linux';
    inn.innerHTML = `<div class="os-t">${name} wird installiert …</div><div class="os-prog"><i></i></div><div class="os-step">Dateien kopieren …</div>`;
    const bar = inn.querySelector('.os-prog i'), stp = inn.querySelector('.os-step'), steps = ['Dateien kopieren …', 'Treiber für die Grafikkarten …', 'Miner einrichten …', 'Neustart …'];
    const tick = () => { if (ui.osWiz !== w || !bar.isConnected) return; const p = Math.min(1, (performance.now() - w.t0) / dur); bar.style.width = `${Math.round(p * 100)}%`; stp.textContent = steps[Math.min(steps.length - 1, Math.floor(p * steps.length))]; if (p < 1) { requestAnimationFrame(tick); return; }
      ui.osWiz = null; if (!g.osInstall(o.uid, w.kind)) { ui.toast('Installation ging nicht.', 'bad'); ui.inspect(o.uid); return; } ui.audio?.powerOn?.(); ui.w.pulse?.(o.uid); ui.toast(`<b>${name}</b> läuft – der Miner startet.${w.kind === 'win' ? ` Lizenz ${money(lic)}.` : ''}`, 'good', 4500); ui.inspect(o.uid); };
    requestAnimationFrame(tick);
  }
  c.append(box);
}
export function osAbort(ui) { if (!ui.osWiz) return false; const uid = ui.osWiz.uid; ui.osWiz = null; ui.toast('Installer abgebrochen.', 'info', 2000); if (ui.inspUid === uid) ui.inspect(uid); return true; }

// Kurzer Fortschrittsbalken für Handgriffe (Flashen, Bitstream, USB-Stick) – dann die Aktion
function handBar(ui, sec, label, ms, act) {
  if (sec.querySelector('.hb')) return; sec.querySelectorAll('button').forEach((b) => (b.disabled = true));
  const bar = h(`<div class="hb"><span>${esc(label)}</span><div class="os-prog"><i></i></div></div>`); sec.append(bar); const i = bar.querySelector('i'), t0 = performance.now();
  const tick = () => { if (!bar.isConnected) return; const p = Math.min(1, (performance.now() - t0) / ms); i.style.width = `${Math.round(p * 100)}%`; if (p < 1) requestAnimationFrame(tick); else act(); };
  requestAnimationFrame(tick);
}
const lockLine = (txt) => `<div class="sk-lock">${icon('schloss', 16)}<span>${esc(txt)}</span>${kbd('skills')}</div>`;

export function deviceSecs(ui, o) {
  const g = ui.g, s = g.s, def = PLACEABLE[o.type], fac = g.facOf(o.uid), out = document.createDocumentFragment(); if (!def) return out;
  const re = () => ui.inspect(o.uid);
  // Betriebssystem
  if (def.kind === 'rig' && o.parts) {
    if (g.osNeed(o) && o.parts.mobo && o.parts.cpu && o.parts.psu) { // Installer erst, wenn Board, CPU und Netzteil drin sind – vorher bootet da nichts
      const n = g.facObjects(fac).filter((x) => g.osNeed(x) && x.parts?.mobo && x.parts.cpu && x.parts.psu).length;
      const sec = h(`<div class="sec os-need os-inst"><h4>System</h4><div class="os-mini"><b>Kein Betriebssystem</b><span>Ohne System schürft ${o.type === 'tower' ? 'der PC' : 'das Rig'} nicht.</span></div><div class="row"></div></div>`), row = sec.querySelector('.row');
      const b = h('<button class="btn primary">Installer starten</button>'); b.onclick = () => { ui.osWiz = { uid: o.uid, step: 0 }; ui.audio?.click?.(); re(); }; row.append(b);
      if (g.knows('image')) { const u = h('<button class="btn">USB-Stick: Image · 1 Klick</button>'); u.onclick = () => handBar(ui, sec, 'Image wird aufgespielt …', 1400, () => { g.osInstall(o.uid, 'linux', true); ui.toast('Linux-Image drauf – der Miner läuft.', 'good', 3000); re(); }); row.append(u); if (n > 1) { const a = h(`<button class="btn small">Alle ${n} hier per USB-Stick</button>`); a.onclick = () => handBar(ui, sec, `${n} Images werden aufgespielt …`, 1800, () => { const k = g.osImageAll(fac); ui.toast(`${k} Rigs mit Linux-Image`, 'good', 3000); re(); }); row.append(a); } }
      out.append(sec);
    } else if (o.os && g.skOn()) out.append(h(`<div class="sec os-ok"><span class="os-chip">${esc(OS[o.os]?.name || o.os)}</span><span class="os-ln">${o.os === 'linux' ? 'Mining-Linux läuft' : o.os === 'xp' ? 'Papas altes XP – läuft' : 'Windows mit Lizenz'}</span></div>`));
  }
  // FPGA: Bitstream laden
  if (g.bitNeed(o)) {
    const sec = h(`<div class="sec"><h4>Bitstream</h4><div class="os-mini"><b>Kein Bitstream geladen</b><span>Ohne Bitstream rechnet das Board nicht.</span></div></div>`);
    if (g.knows('fpga')) { const b = h('<button class="btn primary">USB-JTAG anstecken · Bitstream laden</button>'); b.onclick = () => handBar(ui, sec, 'Bitstream wird geladen …', 2200, () => { g.bitLoad(o.uid); ui.toast('Bitstream geladen – die LEDs blinken grün.', 'good', 3000); re(); }); sec.append(b); }
    else sec.insertAdjacentHTML('beforeend', lockLine('Erst „FPGA-Boards bedienen“ lernen'));
    out.append(sec);
  }
  // Tuning (BIOS-Look): Profile, Lüfterkurve, Skript, Firmware, Autotuning
  const pk = g.profKind(o);
  if (pk) {
    const sec = h(`<div class="sec bios"><h4>Tuning <span class="bios-tag">${pk === 'gpu' ? 'BIOS' : o.fw ? 'Hashwerk-FW' : 'Web-Interface'}</span></h4></div>`);
    const why = g.profOk(o), cur = o.prof || 'std';
    if (!why) {
      const seg = h('<div class="bios-seg"></div>');
      for (const [p, P] of Object.entries(PROFILES)) { const b = h(`<button class="bios-b ${cur === p ? 'on' : ''}" title="${esc(P.desc)}">${P.name}</button>`); b.onclick = () => { g.setProfile(o.uid, p); ui.audio?.click?.(); re(); }; seg.append(b); }
      sec.append(seg);
      const a = g.analyze(o, s.day, null, fac), u = a.units[0], sm = g.summary[fac];
      if (u) { const net = a.units.reduce((x, y) => x + (y.rev || 0), 0) - (a.watt / 1000) * 24 * (sm?.elec || 0); sec.append(h(`<div class="bios-kv"><span>Hash</span><b>${u.h ? fmtHash(u.h, u.algo) : '–'}</b><span>Strom</span><b>${fmtWatt(a.watt)}</b><span>Netto/Tag</span><b class="${net >= 0 ? 'pos' : 'neg'}">${fmtUSD(net)}</b><span>Profil</span><b>${esc(PROFILES[cur].desc)}</b></div>`)); }
      const same = g.facObjects(fac).filter((x) => x !== o && x.type === o.type && g.profKind(x) === pk && (x.prof || 'std') !== cur && !g.profOk(x)).length;
      if (same) { const b = h(`<button class="btn small">Auf alle ${same + 1} gleichen hier übernehmen</button>`); b.onclick = () => { let n = 0; for (const x of g.facObjects(fac)) if (x.type === o.type && g.profKind(x) === pk && !g.profOk(x) && (x.prof || 'std') !== cur) { if (cur === 'std') delete x.prof; else x.prof = cur; n++; } g.dayUpdate(true); ui.toast(`${PROFILES[cur].name} auf ${n} weiteren Geräten`, 'good', 2500); re(); }; sec.append(b); }
      if (pk === 'gpu' && g.knows('luefter')) { const fs = h(`<div class="bios-row"><span>Lüfterkurve</span><div class="bios-seg sm"></div></div>`); for (const [f, l] of [['quiet', 'Leise'], ['', 'Normal'], ['cool', 'Kühl']]) { const b = h(`<button class="bios-b ${(o.fan || '') === f ? 'on' : ''}">${l}</button>`); b.onclick = () => { g.setFan(o.uid, f); re(); }; fs.querySelector('.bios-seg').append(b); } sec.append(fs); }
      if (pk === 'gpu' && g.knows('skript')) { const on = !!s.fac[fac]?.skript; const b = h(`<label class="bios-row chk"><input type="checkbox" ${on ? 'checked' : ''}/> <span>Miner-Skript für ${esc(FACILITY[fac].short)}: Profile täglich selbst wählen (nur Linux-Rigs)</span></label>`); b.querySelector('input').onchange = (e) => { g.setSkript(fac, e.target.checked); re(); }; sec.append(b); }
    } // noch nicht gelernt: kein Sperrkasten – Tuning erscheint erst mit der Fähigkeit (Fenster zeigen nur, was man gerade kann)
    if (!g.plWhy(o)) { // Leistungsziel (Nr. 33): sichtbar an Watt und Hash
      const pl = o.pl || 100, a = g.analyze(o, s.day, null, fac), u = a.units.reduce((m, x) => { for (const [al, v] of Object.entries(x.hash)) if (v > (m.v || 0)) { m.v = v; m.al = al; } return m; }, {});
      const r = h(`<div class="bios-row pl"><span>Leistungsziel</span><input type="range" min="${PLIMIT.min}" max="${PLIMIT.max}" step="5" value="${pl}" aria-label="Leistungsziel in Prozent"/><b class="pl-v">${pl} %</b></div>`);
      const r2 = h(`<div class="pl-fx">${fmtWatt(a.watt)}${u.v ? ` · ${fmtHash(u.v, u.al)}` : ''}${pl > 100 ? ' · mehr Verschleiß' : pl < 100 ? ' · spart Strom' : ''}</div>`);
      const inp = r.querySelector('input'), lab = r.querySelector('.pl-v');
      inp.oninput = () => { lab.textContent = `${inp.value} %`; }; inp.onchange = () => { g.setPl(o.uid, +inp.value); ui.audio?.click?.(); re(); };
      sec.append(r, r2);
      const row2 = h('<div class="row"></div>'), same = g.facObjects(fac).filter((x) => x !== o && x.type === o.type && !g.plWhy(x) && (x.pl || 100) !== pl).length;
      if (same) { const b = h(`<button class="btn small">${pl} % auf alle ${same + 1} gleichen hier</button>`); b.onclick = () => { const n = g.plAll(fac, pl, o.type); ui.toast(`Leistungsziel ${pl} % auf ${n} weiteren Geräten`, 'good', 2500); re(); }; row2.append(b); }
      const fit = h(`<button class="btn small" title="Ein Ziel für alle einstellbaren Geräte hier, sodass 95 % des Anschlusses genutzt werden">${esc(FACILITY[fac].short)} genau auf den Anschluss fahren</button>`); fit.onclick = () => { const pc = g.plFit(fac); ui.toast(`${esc(FACILITY[fac].short)}: Leistungsziel ${pc} %`, 'good', 3000); re(); }; row2.append(fit);
      sec.append(row2);
    }
    if (pk === 'gpu' && g.knows('biosmod') && g.biosCards(o)) { // BIOS-Mod (Nr. 28): Polaris-Straps
      const n = g.biosCards(o);
      if (o.bios) sec.append(h(`<div class="bios-row"><span>BIOS</span><b>Polaris-Straps · +18 % Ethash auf ${n} ${n === 1 ? 'Karte' : 'Karten'}</b></div>`));
      else { const r = h('<div class="row"></div>'), b = h(`<button class="btn" ${g.biosWhy(o) ? 'disabled' : ''} title="${esc(g.biosWhy(o) || '+18 % Ethash bei gleichem Strom, 3 % Risiko')}">BIOS flashen: Polaris-Straps (${n} ${n === 1 ? 'Karte' : 'Karten'})</button>`); b.onclick = () => handBar(ui, sec, 'Nicht ausschalten! BIOS wird geschrieben …', 3200, () => { const x = g.biosFlash(o.uid); ui.toast(x?.brick ? 'Flash hängengeblieben – der Rig startet nicht mehr. Mit dem BIOS-Clip selbst löten oder reparieren lassen.' : '<b>Polaris-Straps</b> drauf: +18 % Ethash bei gleichem Strom.', x?.brick ? 'bad' : 'good', 5000); re(); }); r.append(b); const m = g.facObjects(fac).filter((x) => !g.biosWhy(x)).length; if (m > 1) { const a = h(`<button class="btn small">Alle ${m} Rigs hier flashen</button>`); a.onclick = () => handBar(ui, sec, `${m} Rigs werden geflasht …`, 4200, () => { const x = g.biosAll(fac); ui.toast(`${x.n} Rigs mit Polaris-Straps${x.b ? ` · ${x.b} hängengeblieben (defekt)` : ''}`, x.b ? 'info' : 'good', 4500); re(); }); r.append(a); } sec.append(r); }
    }
    if (pk === 'asic') {
      if (o.fw) { sec.append(h('<div class="bios-row"><span>Firmware</span><b>Hashwerk-FW · −10 % Strom, +8 % Hash</b></div>')); if (g.knows('autotuning')) { const b = h(`<label class="bios-row chk"><input type="checkbox" ${o.at ? 'checked' : ''}/> <span>Autotuning (Spannung je Chip, −10 % Strom)</span></label>`); b.querySelector('input').onchange = (e) => { g.setAt(o.uid, e.target.checked); re(); }; sec.append(b); } }
      else if (g.knows('firmware')) { const n = g.facObjects(fac).filter((x) => !g.flashOk(x)).length; const r = h('<div class="row"></div>'); const b = h('<button class="btn">Firmware flashen</button>'); b.onclick = () => handBar(ui, sec, 'Nicht ausschalten! Firmware wird geschrieben …', 3200, () => { const x = g.flash(o.uid); ui.toast(x?.brick ? 'Flash hängengeblieben – ein Gerät ist jetzt defekt. Reparieren lassen.' : 'Hashwerk-Firmware drauf: −10 % Strom, +8 % Hash.', x?.brick ? 'bad' : 'good', 4500); re(); }); r.append(b); if (n > 1) { const a = h(`<button class="btn small">Alle ${n} hier flashen</button>`); a.onclick = () => handBar(ui, sec, `${n} Geräte werden geflasht …`, 4200, () => { const x = g.flashAll(fac); ui.toast(`${x.n} geflasht${x.b ? ` · ${x.b} hängengeblieben (defekt)` : ''}`, x.b ? 'info' : 'good', 4500); re(); }); r.append(a); } sec.append(r); }
    }
    if (sec.childElementCount > 1) out.append(sec);
  }
  // Wasserkühlung (GPU-Rigs)
  if (pk === 'gpu' && g.knows('wasser')) { if (o.wk) out.append(h('<div class="sec os-ok"><span class="os-chip wk">Wasser</span><span class="os-ln">Wasserkühlung drin – 70 % der Wärme gehen nach draußen</span></div>')); else { const sec = h(`<div class="sec"><h4>Wasserkühlung</h4></div>`), why = g.wkWhy(o); const b = h(`<button class="btn" ${why ? 'disabled' : ''} title="${esc(why)}">Kühler und Schläuche einbauen · ${money(g.wkCost(o))}</button>`); b.onclick = () => handBar(ui, sec, 'Kühler drauf, Schläuche stecken, befüllen …', 2600, () => { if (g.wkInstall(o.uid)) ui.toast('Dicht! Die Wasserkühlung läuft.', 'good', 3000); re(); }); sec.append(b); out.append(sec); } }
  // Netzteil-Mod (Nr. 44)
  if (def.kind === 'rig' && o.parts?.psu && g.knows('psumod')) {
    const cap = g.psuCap(o), w = g.rigWatt(o), sec = h(`<div class="sec"><h4>Netzteil</h4><div class="sv-ln">${o.psuMod ? `Umgelötet: ${fmtWatt(cap)} statt ${fmtWatt(Math.round(cap / PSUMOD.cap))}` : `${fmtWatt(cap)}`} · der Rig braucht ${fmtWatt(w)}${o.psuMod ? ' · fällt etwas öfter aus' : ''}</div><div class="row"></div></div>`), row = sec.querySelector('.row');
    if (!o.psuMod) { const why = g.psuModWhy(o), b = h(`<button class="btn small" ${why ? 'disabled' : ''} title="${esc(why || 'Mini-Spiel: Spannung einstellen, Shunt brücken')}">Umlöten (+15 %) · ${money(PSUMOD.cost)}</button>`); b.onclick = () => psuGame(ui, o); row.append(b); if (g.psuRoutineOk(o)) { const r = h('<button class="btn small">Routine · 1 Klick</button>'); r.onclick = () => { if (g.psuMod(o.uid, { ok: true, routine: true })) ui.toast('Routine: umgelötet.', 'good', 2200); re(); }; row.append(r); } }
    out.append(sec);
  }
  // Wartung
  if (g.knows('wartung') && g.serviceCost(o)) {
    const left = o.serv ? Math.max(0, 180 - (s.day - o.serv)) : 0, why = g.serviceWhy(o);
    const sec = h(`<div class="sec"><h4>Wartung</h4><div class="sv-ln">${left ? `Gewartet am ${fmtDate(o.serv)} · noch ${left} Tage seltener Ausfälle` : 'Staub und alte Wärmeleitpaste – Zeit zum Warten'}</div><div class="row"></div></div>`), row = sec.querySelector('.row');
    const b = h(`<button class="btn small" ${why ? 'disabled' : ''} title="${esc(why)}">Warten · ${money(g.serviceCost(o))}</button>`); b.onclick = () => { if (g.service(o.uid)) { ui.audio?.install?.(); ui.toast('Gewartet: 180 Tage seltener Ausfälle.', 'good', 2500); } re(); }; row.append(b);
    const due = g.facObjects(fac).filter((x) => !g.serviceWhy(x)).length; if (due > 1) { const a = h(`<button class="btn small">Alle ${due} hier warten</button>`); a.onclick = () => { const n = g.serviceAll(fac); ui.toast(`${n} Geräte gewartet`, 'good', 2500); re(); }; row.append(a); }
    out.append(sec);
  }
  // Robi: Stufe, Fahrten, Module der Reihe nach (USB-Stick → Greifarm → Lötkopf)
  if (o.type === 'robi') {
    const n = g.robiIn(fac).length, can = ['USB-Stick an neue Rigs', o.mods?.steck && 'Riser und Karten tauschen, Bausätze einbauen', o.mods?.loet && `löten${g.knows('hashboard') ? ', Hashboards' : ''}${g.knows('psumod') ? ', Netzteile umlöten' : ''}`].filter(Boolean);
    const sec = h(`<div class="sec"><h4>Robi · Stufe ${g.roboStage(o)}</h4><div class="sv-ln">${esc(can.join(' · '))}. ${g.roboJobs(o)} Fahrten am Tag${n > 1 ? ` · ${n} Robis teilen sich ${esc(FACILITY[fac].short)}` : ''} · nur Material, kein Gehalt.</div></div>`);
    for (const [m, M] of Object.entries(g.roboMods)) { if (o.mods?.[m]) { sec.append(h(`<div class="bios-row"><span>${esc(M.name)}</span><b>eingebaut</b></div>`)); continue; } if (!g.knows(M.skill)) { sec.insertAdjacentHTML('beforeend', lockLine(T`Erst „${SKILL[M.skill].name}“ lernen`)); continue; } const why = g.roboModWhy(o, m); const b = h(`<button class="btn small" ${why ? 'disabled' : ''} title="${esc(why)}">${esc(M.name)} nachrüsten · ${money(M.price)}</button>`); b.onclick = () => { if (g.roboMod(o.uid, m)) ui.toast(`${M.name} eingebaut – Robi ist jetzt Stufe ${g.roboStage(o)}.`, 'good', 2500); re(); }; sec.append(b); }
    if (o.mods?.loet && !g.knows('hashboard')) sec.insertAdjacentHTML('beforeend', lockLine('Für kaputte Miner: „Hashboard-Reparatur“ lernen'));
    out.append(sec);
  }
  for (const sec of out.children) {
    sec.classList.add('sk-device');
    for (const button of sec.querySelectorAll('button:disabled')) {
      const why = button.title;
      if (why) button.replaceWith(h(`<small class="sk-reason">${esc(why)}</small>`));
      else button.remove();
    }
  }
  return out;
}

// Reparatur je Defekt: selbst (Mini-Spiel, Material), Routine (1 Klick), reparieren lassen (Händler-Service, voller Preis)
const DEFECT = { loet: 'Brandgeruch – ein Kondensator ist durch.', steck: 'Startet nicht – Riser, Kabel oder eine Karte?', chip: 'Ein Hashboard meldet keine Chips mehr.' };
const RGAME = { loet: { kind: 'loeten', btn: 'Selbst löten', title: 'Löten' }, steck: { kind: 'stecken', btn: 'Fehler suchen', title: 'Fehlersuche' }, chip: { kind: 'chips', btn: 'Hashboard reparieren', title: 'Chip-Kette' } };
export function repairRow(ui, o, row) {
  const g = ui.g, broken = o.broken || (o.items && o.items.some((i) => i.b)); if (!broken) return;
  row.classList.add('sk-repair');
  const rc = g.repairCost(o), re = () => ui.inspect(o.uid), k = g.repairKind(o), ok = g.repairSelfOk(o), nb = g.repairBrokenN(o);
  if (k) row.append(h(`<div class="rp-d">${esc(DEFECT[k])}${o.items ? ` · ${nb} von ${o.items.length} Plätzen` : ''}</div>`));
  if (ok) {
    const G = RGAME[ok], R = REPAIR[ok], mc = g.repairSelfCost(o), b = h(`<button class="btn good">${G.btn}${o.items && nb > 1 ? ' (1 Platz)' : ''} · ${money(mc)}</button>`);
    b.title = g.knows(R.sk) ? `Mini-Spiel ${G.title} (mit Übung) – nur Material` : `Mini-Spiel ${G.title} – mit der Fähigkeit „${SKILL[R.sk].name}“ leichter und billiger`;
    b.onclick = () => repairGame(ui, o, ok); row.append(b);
    if (g.repairRoutineOk(o)) { const all = !!o.items && nb > 1, r = h(`<button class="btn">Routine · ${all ? `alle ${nb} · ${money(g.repairSelfCost(o, true))}` : '1 Klick'}</button>`); r.title = 'Fünfmal geschafft – jetzt geht das im Schlaf'; r.onclick = () => { if (!g.repairSelf(o.uid, { ok: true, routine: true })) ui.toast('Nicht genug Geld.', 'bad'); else { ui.audio?.install?.(); ui.toast(all ? `Routine: ${nb} Plätze repariert.` : 'Routine: repariert.', 'good', 2200); } re(); }; row.append(r); }
  } else if (k === 'chip') row.insertAdjacentHTML('beforeend', lockLine('Selbst reparieren: erst „Hashboard-Reparatur“ lernen'));
  const b = h(`<button class="btn">Reparieren lassen · ${money(rc)}</button>`); b.title = 'Händler-Service: holt ab, bringt es repariert zurück – voller Preis'; b.onclick = () => { if (!g.repair(o.uid)) ui.toast('Nicht genug Geld.', 'bad'); else re(); }; row.append(b);
}
async function repairGame(ui, o, k) {
  const g = ui.g; if (!g.canAfford(g.repairSelfCost(o))) { ui.toast('Fürs Material reicht das Geld nicht.', 'bad'); return; }
  const R = REPAIR[k], G = RGAME[k], easy = g.knows(R.sk), uid = o.uid;
  const r = await playMinigame(ui, { kind: G.kind, easy, title: easy ? `${G.title} (mit Übung)` : G.title, n: o.parts?.gpus?.length || 0 });
  if (r.skipped) ui.toast('Abgebrochen – nichts passiert.', 'info', 2200);
  else if (!r.ok) ui.toast(k === 'steck' ? 'Fehler nicht gefunden.' : k === 'chip' ? 'Die Kette läuft noch nicht.' : 'Lötstellen nicht sauber.', 'bad', 3000);
  else if (g.repairSelf(uid, r)) { ui.audio?.powerOn?.(); ui.toast(`<b>Repariert!</b> Nur Material bezahlt.${r.clean ? ' Kein Fehlgriff.' : ''}`, 'good', 3500); }
  if (ui.inspUid === uid) ui.inspect(uid);
}
async function psuGame(ui, o) {
  const g = ui.g, uid = o.uid, why = g.psuModWhy(o); if (why) { ui.toast(esc(why), 'bad', 3000); return; }
  const r = await playMinigame(ui, { kind: 'psu', easy: g.knows('loeten'), title: 'Netzteil-Mod' });
  if (r.skipped) ui.toast('Abgebrochen – das Netzteil ist wie vorher.', 'info', 2200);
  else if (!r.ok) ui.toast('Nicht geschafft. Netzteil ist heil.', 'bad', 3000);
  else if (g.psuMod(uid, r)) { ui.audio?.powerOn?.(); ui.toast(`<b>Umgelötet!</b> Das Netzteil schafft jetzt ${fmtWatt(g.psuCap(g.findObj(uid)))}.`, 'good', 4000); }
  if (ui.inspUid === uid) ui.inspect(uid);
}

// Karte „Gelernt …“ (ersetzt „Neue Stufe“), Einblendung „+n Erfahrung“
export function skillCard(ui, id) {
  const k = SKILL[id]; if (!k) return;
  if (ui.modalKind === 'skills') { skRefresh(ui); return; }
  document.getElementById('lvup')?.remove(); ui.audio?.fanfare?.(); ui.lvBusy = true; clearTimeout(ui.lvBT); ui.lvBT = setTimeout(() => { ui.lvBusy = false; }, 3900);
  const el = h(`<div id="lvup" class="sklv"><div class="sk-notice"><div class="lv-ic" style="--c:${branchColor(k.cat)}">${skSymbol(k.id)}</div><div class="lv-t1">${esc(T`Gelernt`)}</div><div class="lv-t2">${esc(k.name)}</div><div class="lv-t3">${esc(k.use ? T`Neu: ${k.use}` : k.desc)}</div><div class="lv-t4">${kbd('skills')} ${esc(T`Fähigkeiten`)}</div></div></div>`);
  document.body.append(el); setTimeout(() => el.classList.add('out'), 3600); setTimeout(() => el.remove(), 4100);
}
export function pointCard(ui) {
  if (ui.modalKind === 'skills') { skRefresh(ui); return; }
  document.getElementById('lvup')?.remove(); ui.audio?.fanfare?.(); ui.lvBusy = true; clearTimeout(ui.lvBT); ui.lvBT = setTimeout(() => { ui.lvBusy = false; }, 3900);
  const free = ui.g.fpFree?.() || 1;
  const el = h(`<div id="lvup" class="sk-point"><div class="sk-notice"><div class="lv-ic">${icon('punkt', 30)}</div><div class="lv-t1">${esc(T`Fähigkeitspunkt frei`)}</div><div class="lv-t2">${esc(free === 1 ? T`1 Punkt zum Freischalten` : T`${free} Punkte zum Freischalten`)}</div><div class="lv-t3">${esc(T`Einlösen im Fähigkeiten-Baum`)}</div><div class="lv-t4">${kbd('skills')} ${esc(T`Fähigkeiten`)}</div></div></div>`);
  document.body.append(el); setTimeout(() => el.classList.add('out'), 3400); setTimeout(() => el.remove(), 3900);
}
export const POT_SVG = { w: ICONS.bauen, r: ICONS.grafik, g: ICONS.geld };
