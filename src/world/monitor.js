// PC-Monitor in der Wohnung: Kamerafahrt an den Bildschirm, die Börsen-Seite als echtes HTML auf der Bildschirmfläche
// (matrix3d-Overlay, am Ende pixelgenau) und ohne Fokus dieselbe Seite auf der Canvas-Textur.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0), _c = new THREE.Vector3();
export const pcScreen = (world) => world.room?.screens?.find((s) => s.kind === 'pc' && s.mesh) || null;

export function pcScreenState(world) {
  const { s, summary } = world.game;
  if (summary?.[world.facId]?.tripped) return 'aus';
  return s.feat && !s.flags.miningStarted ? 'standby' : 'an';
}

export function monitorLightSpec(world) {
  const mesh = pcScreen(world)?.mesh;
  if (!mesh) return null;
  // Tief vor der Tischkante, zur freien Tastaturseite versetzt.
  const pos = mesh.localToWorld(new THREE.Vector3(.11, -.15, .41));
  return { kind: 'monitor', pos: pos.toArray(), intensity: 1.45, color: 0x659fff, dist: .78 };
}

// Zielpose vor dem Bildschirm: er füllt gut 85 % der Höhe unter der Topbar (top: deren Unterkante in px), Blick genau senkrecht
// (dann bildet die Kamera die Fläche als reines Rechteck ab und die Seite liegt pixelgenau, Maßstab 1)
export function monitorPose(world, top = 0) {
  const sc = pcScreen(world); if (!sc) return null;
  const m = sc.mesh, cam = world.camera; m.updateWorldMatrix(true, false);
  const { width: sw, height: sh } = m.geometry.parameters;
  const c = new THREE.Vector3().setFromMatrixPosition(m.matrixWorld), n = new THREE.Vector3(0, 0, 1).transformDirection(m.matrixWorld).normalize();
  const iw = innerWidth, ih = innerHeight, t = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
  const y0 = Math.min(ih * 0.2, top + 12), y1 = ih - 12, Hpx = Math.min(ih * 0.88, y1 - y0, (iw - 24) / (sw / sh)); // Platz unter der Topbar
  const d = (sh * ih) / (2 * t * Hpx), ppm = ih / (2 * t * d), cy = (y0 + y1) / 2, off = (cy - ih / 2) / ppm; // Bildschirm etwas unter die Mitte
  const pos = c.clone().addScaledVector(n, d).addScaledVector(UP, off), look = c.clone().addScaledVector(UP, off);
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, look, UP));
  // Steht ein Stuhl davor (rooms.js: sc.seat), setzt man sich erst: Augen auf Sitzhöhe, ein Stück vor dem Bildschirm, leicht zur Stuhlseite
  let seat = null;
  if (sc.seat) { const floor = m.parent ? new THREE.Vector3().setFromMatrixPosition(m.parent.matrixWorld).y : 0, right = new THREE.Vector3().crossVectors(UP, n).normalize(); seat = c.clone().addScaledVector(n, sc.seat.d).addScaledVector(right, sc.seat.dx || 0); seat.y = floor + sc.seat.eye; }
  return { pos, look, q, seat, W: Math.round(sw * ppm), H: Math.round(sh * ppm), sc };
}

// Homographie: Rechteck (0,0)–(W,H) → Viereck p[0..3] (oben links, oben rechts, unten rechts, unten links) als CSS matrix3d
function quadMatrix(W, H, p) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  let a, b, c, d, e, f, g = 0, hh = 0;
  if (Math.abs(dx3) < 1e-9 && Math.abs(dy3) < 1e-9) { a = x1 - x0; c = x2 - x1; e = x0; b = y1 - y0; d = y2 - y1; f = y0; }
  else {
    const den = dx1 * dy2 - dx2 * dy1; if (Math.abs(den) < 1e-12) return null;
    g = (dx3 * dy2 - dx2 * dy3) / den; hh = (dx1 * dy3 - dx3 * dy1) / den;
    a = x1 - x0 + g * x1; c = x3 - x0 + hh * x3; e = x0; b = y1 - y0 + g * y1; d = y3 - y0 + hh * y3; f = y0;
  }
  const r = (v) => (Math.abs(v) < 1e-12 ? 0 : +v.toPrecision(10));
  return `matrix3d(${r(a / W)},${r(b / W)},0,${r(g / W)},${r(c / H)},${r(d / H)},0,${r(hh / H)},0,0,1,0,${r(e)},${r(f)},0,1)`;
}

// Die Seite auf der Bildschirmfläche: sichtbar nur während Fokus bzw. Fahrt, klickbar erst, wenn die Kamera angekommen ist
export class MonitorOverlay {
  constructor(world) { this.w = world; this.root = null; this.el = null; this.tick = null; this.pts = [0, 1, 2, 3].map(() => new THREE.Vector3()); }
  attach(el, tick) {
    if (!this.root) { this.root = document.createElement('div'); this.root.id = 'mon3d'; const hud = document.getElementById('hud'); if (hud) hud.before(this.root); else document.body.append(this.root); }
    if (this.el && this.el !== el) this.el.remove();
    this.el = el; this.tick = tick; el.style.opacity = '0'; el.style.pointerEvents = 'none'; this.root.append(el); this.root.style.display = '';
    this.update();
  }
  update() {
    const w = this.w, el = this.el; if (!el) return;
    this.tick?.();
    const K = w.focusK || 0, sc = (w.focus?.page && w.focus.sc) || (w.fc?.page && w.fc.sc);
    if (!sc || K <= 0 || !sc.mesh.parent) { if (!w.focus?.page && K <= 0) { el.remove(); this.el = null; this.tick = null; this.root.style.display = 'none'; } else { el.style.opacity = '0'; el.style.pointerEvents = 'none'; } return; }
    const cam = w.camera, m = sc.mesh; cam.updateMatrixWorld(); m.updateWorldMatrix(true, false);
    const { width: sw, height: sh } = m.geometry.parameters, iw = innerWidth, ih = innerHeight;
    const loc = [[-sw / 2, sh / 2], [sw / 2, sh / 2], [sw / 2, -sh / 2], [-sw / 2, -sh / 2]], q = [];
    for (let i = 0; i < 4; i++) {
      const v = this.pts[i].set(loc[i][0], loc[i][1], 0).applyMatrix4(m.matrixWorld);
      if (_c.copy(v).applyMatrix4(cam.matrixWorldInverse).z > -cam.near) { el.style.opacity = '0'; el.style.pointerEvents = 'none'; return; } // hinter der Kamera
      v.project(cam); q.push([(v.x + 1) / 2 * iw, (1 - v.y) / 2 * ih]);
    }
    const W = el.offsetWidth || 1, H = el.offsetHeight || 1, done = K >= 1 && !!w.focus?.page;
    const flat = Math.abs(q[0][0] - q[3][0]) < 0.6 && Math.abs(q[1][0] - q[2][0]) < 0.6 && Math.abs(q[0][1] - q[1][1]) < 0.6 && Math.abs(q[3][1] - q[2][1]) < 0.6 && Math.abs(q[1][0] - q[0][0] - W) < 2 && Math.abs(q[3][1] - q[0][1] - H) < 2;
    const tf = done && flat ? `translate(${Math.round(q[0][0])}px, ${Math.round(q[0][1])}px)` : quadMatrix(W, H, q); // angekommen: pixelgenau, gestochen scharf
    if (tf && el.style.transform !== tf) el.style.transform = tf;
    const o = Math.max(0, Math.min(1, (K - 0.55) / 0.4)); el.style.opacity = o.toFixed(3);
    el.style.pointerEvents = done ? 'auto' : 'none';
  }
}

// ---------- Monitor aus dem Zimmer: derselbe Bildschirm wie beim Hinsetzen ----------
// Market.mirror baut die Seite (Reiterleiste, Shop, Börse, Nachrichten bzw. Konto) unsichtbar in der Größe wie im Sitzen; hier wird sie auf die Textur gemalt:
// Flächen, Verläufe, Ränder, Texte an ihrer echten Stelle, Icons und Gesichter (SVG) und Vorschaubilder als Bild, der Chart direkt aus seinem Canvas.
const BOOT_S = 2.6; // wie BOOT_MS in ui.js: so lange fährt der PC beim ersten Einschalten hoch
const _img = new Map(), _svg = new Map(); let _imgNew = false, _w = null;
function imageReady() { _imgNew = true; if (_w) _w.screensDirty = true; }
function svgImage(el, color, w, h) {
  const W = Math.max(1, Math.round(w)), H = Math.max(1, Math.round(h));
  const key = `${W}x${H}|${color}|${el.outerHTML}`;
  if (_svg.has(key)) return _svg.get(key);
  _svg.set(key, null); // Auch ein laufender Ladevorgang gilt für alle Kopien des Symbols.
  const c = el.cloneNode(true); c.setAttribute('width', W); c.setAttribute('height', H);
  const src = new XMLSerializer().serializeToString(c).replace(/currentColor/g, color);
  const im = new Image();
  im.onload = () => {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    cv.getContext('2d').drawImage(im, 0, 0, W, H);
    _svg.set(key, cv);
    imageReady();
  };
  im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(src)}`;
  return null;
}
const len = (v, ref) => (String(v).trim().endsWith('%') ? (parseFloat(v) / 100) * ref : parseFloat(v) || 0);
function rrect(g, cs, x, y, w, h) { // Pfad (ohne beginPath) mit den Ecken des Elements
  const m = Math.min(w, h) / 2, r = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map((v) => Math.max(0, Math.min(m, len(String(v).split(' ')[0], w))));
  if (r.some((q) => q > 0) && g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
}
function shadows(cs) {
  const v = cs.boxShadow; if (!v || v === 'none') return [];
  return v.split(/,(?![^(]*\))/).map((p) => { const col = (p.match(/rgba?\([^)]*\)/) || ['rgba(0,0,0,0)'])[0], n = (p.replace(col, '').match(/-?[\d.]+px/g) || []).map(parseFloat); return { col, x: n[0] || 0, y: n[1] || 0, blur: n[2] || 0, spread: n[3] || 0, inset: /inset/.test(p) }; });
}
function gradient(g, bi, x, y, w, h) {
  const st = [...bi.matchAll(/(rgba?\([^)]*\))\s*([\d.]+%)?/g)]; if (st.length < 2) return null;
  const gr = bi.startsWith('radial') ? g.createRadialGradient(x, y, 0, x, y, Math.hypot(w, h) * 0.8) : g.createLinearGradient(x, y, x, y + h); // im Spiel: radial oben links, linear von oben nach unten
  st.forEach((m, i) => gr.addColorStop(Math.max(0, Math.min(1, m[2] ? parseFloat(m[2]) / 100 : i / (st.length - 1))), m[1]));
  return gr;
}
function box(g, cs, x, y, w, h) {
  const sh = shadows(cs), big = (f) => { g.beginPath(); g.rect(x - 4000, y - 4000, w + 8000, h + 8000); f(); };
  for (const s of sh) if (!s.inset && !s.blur && (s.x || s.y || s.spread)) { g.save(); big(() => rrect(g, cs, x, y, w, h)); g.clip('evenodd'); g.beginPath(); rrect(g, cs, x + s.x - s.spread, y + s.y - s.spread, w + 2 * s.spread, h + 2 * s.spread); g.fillStyle = s.col; g.fill(); g.restore(); } // harte Schatten (Knopfkante, Trennlinie)
  if (cs.backgroundColor && !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(cs.backgroundColor)) { g.beginPath(); rrect(g, cs, x, y, w, h); g.fillStyle = cs.backgroundColor; g.fill(); }
  if (/^(linear|radial)-gradient/.test(cs.backgroundImage)) { const gr = gradient(g, cs.backgroundImage, x, y, w, h); if (gr) { g.beginPath(); rrect(g, cs, x, y, w, h); g.fillStyle = gr; g.fill(); } }
  for (const s of sh) if (s.inset && !s.blur && (s.spread || s.x || s.y)) { g.save(); g.beginPath(); rrect(g, cs, x, y, w, h); g.clip(); big(() => rrect(g, cs, x + s.x + s.spread, y + s.y + s.spread, w - 2 * s.spread, h - 2 * s.spread)); g.fillStyle = s.col; g.fill('evenodd'); g.restore(); } // Rahmen innen
  for (const [side, bx, by, bw, bh] of [['Top', 0, 0, 1, 0], ['Bottom', 0, 1, 1, 0], ['Left', 0, 0, 0, 1], ['Right', 1, 0, 0, 1]]) {
    const bw0 = parseFloat(cs[`border${side}Width`]) || 0; if (!bw0 || cs[`border${side}Style`] === 'none') continue;
    g.fillStyle = cs[`border${side}Color`]; g.fillRect(x + bx * (w - bw0), y + by * (h - bw0), bw ? w : bw0, bh ? h : bw0);
  }
}
function text(g, node, cs, R, out) {
  const v = node.nodeValue, a = v.search(/\S/); if (a < 0) return;
  const rg = document.createRange(); rg.setStart(node, a); rg.setEnd(node, v.trimEnd().length);
  const rs = [...rg.getClientRects()].filter((r) => r.width > 0); if (!rs.length) return;
  g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; g.fillStyle = cs.color; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  if ('letterSpacing' in g) g.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
  const up = cs.textTransform === 'uppercase', fm = g.measureText('Hg'), asc = fm.fontBoundingBoxAscent ?? parseFloat(cs.fontSize) * 0.8, des = fm.fontBoundingBoxDescent ?? parseFloat(cs.fontSize) * 0.2;
  const put = (t, r) => { t = up ? t.toUpperCase() : t; g.fillText(t, r.left - R.left, r.top - R.top + (r.height - asc - des) / 2 + asc); out.push(t); };
  if (rs.every((r) => Math.abs(r.top - rs[0].top) < 2)) { put(v.slice(a).trimEnd().replace(/\s+/g, ' '), rs[0]); return; }
  const lines = []; // umgebrochener Text (Hinweis unter dem Chart): Wort für Wort in seine Zeile
  for (const m of v.matchAll(/\S+/g)) { rg.setStart(node, m.index); rg.setEnd(node, m.index + m[0].length); const r = rg.getClientRects()[0]; if (!r) continue; const L = lines[lines.length - 1]; if (L && Math.abs(L.r.top - r.top) < 2) L.t += ` ${m[0]}`; else lines.push({ t: m[0], r }); }
  for (const L of lines) put(L.t, L.r);
}
function paint(g, el, R, out) {
  const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return;
  const r = el.getBoundingClientRect(), x = r.left - R.left, y = r.top - R.top, w = r.width, h = r.height, tag = el.tagName.toLowerCase();
  if (tag === 'svg') {
    const im = w && h && svgImage(el, cs.color, w, h);
    if (im) {
      g.save(); g.globalAlpha *= +cs.opacity;
      g.drawImage(im, x, y, w, h);
      g.restore();
    }
    return;
  }
  if (tag === 'canvas') { if (w && h && el.width && el.height) g.drawImage(el, x, y, w, h); return; }
  if (tag === 'img') { // Vorschaubilder im Shop: wie object-fit: contain, mittig
    let im = el; if (!(w && h)) return;
    if (!im.complete || !im.naturalWidth) { // noch nicht geladen: einmal vorladen und neu malen, sobald es da ist
      const src = el.currentSrc || el.src; im = src && _img.get(src); if (!src) return;
      if (!im) { im = new Image(); im.onload = imageReady; im.src = src; _img.set(src, im); }
      if (!im.complete || !im.naturalWidth) return;
    }
    const k = cs.objectFit === 'fill' ? null : Math.min(w / im.naturalWidth, h / im.naturalHeight), iw = k ? im.naturalWidth * k : w, ih = k ? im.naturalHeight * k : h;
    g.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); return;
  }
  if (tag === 'input') { // Häkchen bzw. Schieber in den Extras der Börse
    const accent = cs.accentColor === 'auto' ? cs.color : cs.accentColor;
    g.fillStyle = 'rgba(255,255,255,.16)';
    if (el.type === 'checkbox') { g.beginPath(); g.roundRect?.(x, y, w, h, 3); if (el.checked) g.fillStyle = accent; g.fill(); }
    else if (el.type === 'range') { const k = (+el.value - +el.min) / ((+el.max - +el.min) || 1); g.fillRect(x, y + h / 2 - 2, w, 4); g.fillStyle = accent; g.fillRect(x, y + h / 2 - 2, w * k, 4); g.beginPath(); g.arc(x + w * k, y + h / 2, h * 0.4, 0, 7); g.fill(); }
    return;
  }
  const op = +cs.opacity < 1; if (op) { g.save(); g.globalAlpha *= +cs.opacity; }
  if (w && h) box(g, cs, x, y, w, h);
  const clip = w && h && !/^visible( visible)?$/.test(cs.overflow); if (clip) { g.save(); g.beginPath(); rrect(g, cs, x, y, w, h); g.clip(); }
  for (const n of el.childNodes) { if (n.nodeType === 3) text(g, n, cs, R, out); else if (n.nodeType === 1) paint(g, n, R, out); }
  if (clip) g.restore(); if (op) g.restore();
}

// Rückgabe false: nichts Neues, Textur bleibt (World.drawScreens lädt sie dann nicht neu hoch). sc.drawn: was gerade drauf steht (Playtest)
export function drawPcScreen(world, sc) {
  const cv = sc.canvas, g = cv.getContext('2d'), W = cv.width, H = cv.height, state = pcScreenState(world); _w = world;
  const un = world.pcUnread?.() || 0, blink = Math.floor(world.t) % 2 === 0; // neue Nachrichten im Messenger (market.js → chat.js)
  const flat = (sig, f) => { if (sc.sig === sig) return false; sc.sig = sig; sc.drawn = { off: sig }; g.setTransform(W / 1024, 0, 0, W / 1024, 0, 0); f(1024, H / (W / 1024)); return true; };
  if (state === 'aus') return flat('aus', (w, hh) => { g.fillStyle = '#020202'; g.fillRect(0, 0, w, hh); }); // Sicherung raus: Bildschirm schwarz
  if (state === 'standby') return flat(`standby${un ? (blink ? 2 : 1) : 0}`, (w, hh) => { g.fillStyle = '#050403'; g.fillRect(0, 0, w, hh); g.fillStyle = un && blink ? '#4cc47a' : '#3a2a18'; g.beginPath(); g.arc(w - 36, hh - 32, un ? 11 : 8, 0, 7); g.fill(); }); // aus, Standby-LED (blinkt bei neuer Nachricht)
  if (world.focus?.page && world.focusK >= 1 && sc.sig) return false; // man sitzt davor: die echte Seite liegt darüber
  const boot = world.powerT != null && world.t - world.powerT < BOOT_S; // gerade eingeschaltet: im Kasten „Dein PC schürft“ steht, was das PC-Fenster zeigt
  const m = world.pcMirror?.({ boot, size: (top) => monitorPose(world, top) });
  if (!m) return flat('leer', (w, hh) => { g.fillStyle = '#121214'; g.fillRect(0, 0, w, hh); });
  try {
    const sig = `${m.sig}|${W}x${H}`; if (sig === sc.sig && !_imgNew) return false;
    _imgNew = false;
    const R = m.el.getBoundingClientRect(); if (!R.width || !R.height) return false;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#121214'; g.fillRect(0, 0, W, H);
    g.setTransform(W / R.width, 0, 0, H / R.height, 0, 0); // Seite im Seitenverhältnis des Bildschirms, auf die Textur gestreckt
    const out = []; paint(g, m.el, R, out);
    sc.sig = sig; sc.drawn = { ...m.drawn, boot, texts: out };
    return true;
  } finally { m.done?.(); } // Shop: die Katalog-Kopie wieder weg (es gibt #build sonst zweimal)
}
