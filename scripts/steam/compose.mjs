// Capsules, Library-Grafiken, Icons und Erfolgs-Symbole für Steam aus den Rohbildern (scripts/steam/scenes.mjs → KEYART).
// Läuft über scripts/steam/assets.mjs (am Ende, oder allein mit --skip-shots). Setzt HTML/CSS-Vorlagen in Chromium zusammen
// und speichert sie mit Playwright: Hintergrund = Spielbild, Schrift = „HASHWERK“ in Fredoka wie das Logo im Titelbild.
// Steam-Regeln: auf Capsules nur Spielbild und Spielname (kein Preis, keine Wertungen, kein „Neu“). Library-Hero ohne Schrift.
import { mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../playtest/lib.mjs';
import { ACHIEVEMENTS } from '../../src/data/achievements.js';
import { ICON } from './achievements.mjs';

const FONT = pathToFileURL(join(ROOT, 'node_modules', '@fontsource', 'fredoka', 'files', 'fredoka-latin-700-normal.woff2')).href;
const APP_ICON = join(ROOT, 'electron', 'icons', 'hashwerk.png'); // Münze mit „H“ (wie das Desktop-Icon)
// Münze mit Spitzhacke aus dem Titelbild-Logo (index.html), damit die Capsules genau das Logo aus dem Spiel zeigen
const COIN = (readFileSync(join(ROOT, 'index.html'), 'utf8').match(/<svg class="logo-coin"[\s\S]*?<\/svg>/) || [''])[0];

// Logo im Stil des Titelbilds (index.html .logo-svg): HASH cremeweiß, WERK bernstein, dunkler Rand, versetzter Schatten
const logoSvg = ({ stacked = false, stroke = 9, drop = 8, tight = false } = {}) => {
  const t = (fill, fill2, extra) => stacked
    ? `<text x="0" y="0" fill="${fill}" ${extra}>HASH</text><text x="0" y="196" fill="${fill2}" ${extra}>WERK</text>`
    : `<text x="0" y="0" fill="${fill}" ${extra}>HASH<tspan fill="${fill2}">WERK</tspan></text>`;
  return `<svg class="fit logo" xmlns="http://www.w3.org/2000/svg" data-pad="${stroke + drop}"${tight ? ' data-tight="1"' : ''}>
    <defs>
      <linearGradient id="gC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ffe9c7"/></linearGradient>
      <linearGradient id="gA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffda79"/><stop offset="1" stop-color="#f3ae36"/></linearGradient>
    </defs>
    <g font-family="Fredoka" font-weight="700" font-size="200" stroke-linejoin="round" paint-order="stroke" stroke="#2a1606" stroke-width="${stroke}">
      <g transform="translate(0 ${drop})">${t('#5c3410', '#7a4300', '')}</g>
      <g>${t('url(#gC)', 'url(#gA)', '')}</g>
    </g></svg>`;
};

// Ebene: Bild in einem Ausschnitt der Fläche (Prozent), object-fit: cover, optional Maske/Filter
const layer = (img, { l = 0, t = 0, w = 100, h = 100, pos = '50% 50%', mask = '', filter = '' } = {}) =>
  `<img src="${pathToFileURL(img).href}" style="position:absolute;left:${l}%;top:${t}%;width:${w}%;height:${h}%;object-fit:cover;object-position:${pos};${mask ? `-webkit-mask-image:${mask};mask-image:${mask};` : ''}${filter ? `filter:${filter};` : ''}">`;

function page(w, h, body, { transparent = false, css = '' } = {}) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  @font-face { font-family: Fredoka; font-weight: 700; src: url(${FONT}) format('woff2'); }
  html, body { margin: 0; width: ${w}px; height: ${h}px; overflow: hidden; background: ${transparent ? 'transparent' : '#120c08'}; }
  .stage { position: absolute; inset: 0; overflow: hidden; }
  .lock { position: absolute; display: flex; align-items: center; justify-content: center; }
  .lock svg.logo { display: block; width: 100%; height: 100%; filter: drop-shadow(0 0.02em 0.05em rgba(0,0,0,.55)); }
  .glow { position: absolute; border-radius: 50%; background: radial-gradient(closest-side, rgba(12,7,3,.62), rgba(12,7,3,.32) 55%, rgba(12,7,3,0)); }
  ${css}
  </style></head><body><div class="stage">${body}</div></body></html>`;
}

// SVG-Ausschnitt an die tatsächliche Schrift anpassen (erst nach dem Laden der Schrift messbar)
async function fitSvgs(pg) {
  await pg.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((ok) => { i.onload = i.onerror = ok; }))));
    for (const svg of document.querySelectorAll('svg.fit')) {
      const b = svg.querySelector('g').getBBox(), p = Number(svg.dataset.pad || 0);
      svg.setAttribute('viewBox', `${b.x - p} ${b.y - p} ${b.width + 2 * p} ${b.height + 2 * p}`);
      if (svg.dataset.tight) { svg.style.width = `${(svg.clientHeight * (b.width + 2 * p)) / (b.height + 2 * p)}px`; svg.style.flex = 'none'; } // eng neben der Münze
    }
  });
}

async function shoot(browser, work, name, w, h, html, file, { type = 'png', transparent = false, quality = 92 } = {}) {
  const f = join(work, `${name}.html`);
  writeFileSync(f, html);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  try {
    const pg = await ctx.newPage();
    await pg.goto(pathToFileURL(f).href);
    await fitSvgs(pg);
    await pg.screenshot({ path: file, type, omitBackground: transparent, ...(type === 'jpeg' ? { quality } : {}) });
  } finally { await ctx.close(); }
  return file;
}

// Windows-Icon (.ico) aus PNGs (PNG-komprimierte Einträge, Vista und neuer)
function ico(pngs) {
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
  let off = head.length;
  pngs.forEach(({ size, buf }, i) => {
    const o = 6 + 16 * i;
    head.writeUInt8(size >= 256 ? 0 : size, o); head.writeUInt8(size >= 256 ? 0 : size, o + 1);
    head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(buf.length, o + 8); head.writeUInt32LE(off, o + 12);
    off += buf.length;
  });
  return Buffer.concat([head, ...pngs.map((p) => p.buf)]);
}

// Bildgröße aus PNG-/JPEG-Kopf (zur Kontrolle der Steam-Maße)
function dims(file) {
  const b = readFileSync(file);
  if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i < b.length;) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1], len = b.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      i += 2 + len;
    }
  }
  return null;
}

export async function composeAll(browser, { raw, out }) {
  const need = ['key_bude', 'key_rz', 'key_rz_tall', 'hero_bude', 'hero_rz'];
  const R = Object.fromEntries(need.map((n) => [n, join(raw, `${n}.png`)]));
  const miss = need.filter((n) => !existsSync(R[n]));
  if (miss.length) throw new Error(`Rohbilder fehlen: ${miss.join(', ')} – erst „node scripts/steam/assets.mjs“ ohne --skip-shots laufen lassen.`);
  const work = join(ROOT, 'playtest-out', 'steam', 'compose');
  mkdirSync(work, { recursive: true });
  const cap = join(out, 'capsules'), lib = join(out, 'library'), ic = join(out, 'icons'), ach = join(out, 'achievements');
  for (const d of [cap, lib, ic, ach]) mkdirSync(d, { recursive: true });
  const made = [];
  const save = async (name, w, h, html, file, o) => { made.push(await shoot(browser, work, name, w, h, html, file, o)); };

  // Hintergrund breit: links die erste Bude (warm), rechts das Rechenzentrum (kühl), weich ineinander
  const split = ({ budeW = 60, budePos = '62% 52%', rzPos = '50% 50%', fade = 'linear-gradient(100deg, #000 80%, transparent 97%)' } = {}) =>
    layer(R.key_rz, { l: 100 - budeW - 4, w: budeW + 4, pos: rzPos })
    + layer(R.key_bude, { w: budeW, pos: budePos, mask: fade })
    + '<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 45%, rgba(0,0,0,.35) 100%)"></div>';
  // Logo: Breite in Prozent der Fläche, Mitte bei (cx, cy) in Prozent; Schatten-Ellipse dahinter für Lesbarkeit
  const lockup = ({ cx = 50, cy = 50, w = 70, aspect = 5.2, stacked = false, glow = 1.25, coin = false }) => {
    const hPct = `calc(${w}vw / ${aspect})`;
    const inner = coin && COIN // Münze links neben dem zweizeiligen Schriftzug wie im Titelbild
      ? `<div style="display:flex;align-items:center;justify-content:center;width:100%;height:100%">${COIN.replace('<svg class="logo-coin"', '<svg class="logo-coin" style="height:56%;width:auto;flex:none;margin-right:1%;filter:drop-shadow(0 4px 8px rgba(0,0,0,.5))"')}${logoSvg({ stacked, tight: true })}</div>`
      : logoSvg({ stacked });
    return `<div class="glow" style="left:${cx - (w * glow) / 2}%;top:calc(${cy}% - ${hPct} * ${glow * 0.95});width:${w * glow}%;height:calc(${hPct} * ${glow * 1.9})"></div>
      <div class="lock" style="left:${cx - w / 2}%;width:${w}%;top:calc(${cy}% - ${hPct} / 2);height:${hPct}">${inner}</div>`;
  };

  // ---- Store-Capsules ----
  await save('header', 920, 430, page(920, 430, split() + lockup({ cx: 50, cy: 50, w: 72 })), join(cap, 'header_capsule_920x430.png'));
  await save('small', 462, 174, page(462, 174, split({ budeW: 58, budePos: '64% 56%' }) + lockup({ cx: 50, cy: 50, w: 88, glow: 1.15 })), join(cap, 'small_capsule_462x174.png'));
  await save('main', 1232, 706, page(1232, 706, split({ budeW: 58 }) + lockup({ cx: 50, cy: 47, w: 66 })), join(cap, 'main_capsule_1232x706.png'));
  // Hochformat: Gang im Rechenzentrum, unten warmes Licht der ersten Bude angedeutet, Logo zweizeilig unter der Decke
  const tall = (w, h) => page(w, h, layer(R.key_rz_tall, { pos: '50% 55%' })
    + '<div style="position:absolute;inset:0;background:linear-gradient(to bottom, rgba(10,6,3,.55), rgba(10,6,3,0) 42%, rgba(0,0,0,0) 70%, rgba(40,20,4,.45))"></div>'
    + lockup({ cx: 50, cy: 21, w: 88, aspect: 2.6, stacked: true, glow: 1.15, coin: true }));
  await save('vertical', 748, 896, tall(748, 896), join(cap, 'vertical_capsule_748x896.png'));

  // ---- Library ----
  await save('lib_capsule', 600, 900, tall(600, 900), join(lib, 'library_capsule_600x900.png'));
  await save('lib_header', 920, 430, page(920, 430, split() + lockup({ cx: 50, cy: 50, w: 72 })), join(lib, 'library_header_920x430.png'));
  await save('lib_hero', 3840, 1240, page(3840, 1240, layer(R.hero_rz, { l: 38, w: 62, pos: '50% 50%' })
    + layer(R.hero_bude, { w: 60, pos: '58% 50%', mask: 'linear-gradient(100deg, #000 84%, transparent 98%)' })), join(lib, 'library_hero_3840x1240.jpg'), { type: 'jpeg' });
  await save('lib_logo', 1280, 720, page(1280, 720, `<div class="lock" style="left:2%;width:96%;top:0;height:100%">${logoSvg()}</div>`, { transparent: true }), join(lib, 'library_logo_1280x720.png'), { transparent: true });

  // ---- Seitenhintergrund (ruhig, ohne Schrift) ----
  await save('page_bg', 1438, 810, page(1438, 810, layer(R.key_rz, { filter: 'blur(6px) brightness(.4) saturate(.7)' }).replace('object-fit:cover;', 'object-fit:cover;transform:scale(1.06);') // vergrößert: keine dunklen Ränder vom Weichzeichner
    + '<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 0% 70%, rgba(255,170,60,.16), rgba(255,170,60,0) 55%)"></div>' // warmes Licht der ersten Bude von links
    + '<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 35%, rgba(0,0,0,0), rgba(10,14,20,.75))"></div>'), join(out, 'page_background_1438x810.jpg'), { type: 'jpeg', quality: 88 });

  // ---- Icons (Münze wie das Desktop-Icon) ----
  const coin = (w, pad, bg) => page(w, w, `<img src="${pathToFileURL(APP_ICON).href}" style="position:absolute;left:${pad}px;top:${pad}px;width:${w - 2 * pad}px;height:${w - 2 * pad}px">`, { transparent: !bg, css: bg ? `body { background: ${bg} !important; }` : '' });
  await save('community', 184, 184, coin(184, 14, 'radial-gradient(circle at 50% 40%, #4a2c12, #1a0f07)'), join(ic, 'community_icon_184x184.jpg'), { type: 'jpeg', quality: 95 });
  const pngs = [];
  for (const s of [16, 32, 48, 256]) {
    const keep = s === 32 || s === 256; // 16 und 48 nur fürs .ico
    const f = keep ? join(ic, s === 32 ? 'client_icon_32x32.png' : 'shortcut_icon_256x256.png') : join(work, `icon_${s}.png`);
    if (keep) await save(`icon${s}`, s, s, coin(s, 0, null), f, { transparent: true });
    else await shoot(browser, work, `icon${s}`, s, s, coin(s, 0, null), f, { transparent: true });
    pngs.push({ size: s, buf: readFileSync(f) });
  }
  writeFileSync(join(ic, 'client_icon_32x32.ico'), ico(pngs.filter((p) => p.size === 32)));
  writeFileSync(join(ic, 'shortcut_icon.ico'), ico(pngs));
  made.push(join(ic, 'client_icon_32x32.ico'), join(ic, 'shortcut_icon.ico'));

  // ---- Erfolgs-Symbole 256 × 256: farbig (erreicht) und grau (noch nicht) ----
  for (const f of readdirSync(ach)) if (f.endsWith('.png')) rmSync(join(ach, f));
  const list = ACHIEVEMENTS.filter((a) => !a.legacy);
  const tiles = list.map((a) => `<div class="t" id="t-${a.id}"><span>${ICON[a.id] || '★'}</span></div><div class="t g" id="g-${a.id}"><span>${ICON[a.id] || '★'}</span></div>`).join('');
  const css = `
    body { display: flex; flex-wrap: wrap; width: ${256 * 8}px !important; height: auto !important; overflow: visible !important; }
    .stage { position: static; display: flex; flex-wrap: wrap; width: ${256 * 8}px; }
    .t { width: 256px; height: 256px; position: relative; box-sizing: border-box; display: flex; align-items: center; justify-content: center;
      background: radial-gradient(circle at 50% 38%, #ffd36b 0%, #f2a531 45%, #b4620c 100%); box-shadow: inset 0 0 0 10px #2a1606, inset 0 0 0 16px #ffe7a8; }
    .t span { font-family: 'Noto Color Emoji'; font-size: 132px; line-height: 1; filter: drop-shadow(0 6px 4px rgba(42,22,6,.45)); }
    .t.g { background: radial-gradient(circle at 50% 38%, #5b5f66 0%, #3a3d43 55%, #1f2125 100%); box-shadow: inset 0 0 0 10px #15171a, inset 0 0 0 16px #6c7078; }
    .t.g span { filter: grayscale(1) brightness(.75) contrast(.9); opacity: .65; }`;
  const f = join(work, 'achievements.html');
  writeFileSync(f, page(256 * 8, 256, tiles, { css }));
  const ctx = await browser.newContext({ viewport: { width: 256 * 8, height: 1024 }, deviceScaleFactor: 1 });
  try {
    const pg = await ctx.newPage();
    await pg.goto(pathToFileURL(f).href);
    await pg.evaluate(() => document.fonts.ready);
    for (const a of list) {
      await pg.locator(`#t-${a.id}`).screenshot({ path: join(ach, `${a.id}.png`) });
      await pg.locator(`#g-${a.id}`).screenshot({ path: join(ach, `${a.id}_gray.png`) });
    }
  } finally { await ctx.close(); }
  made.push(`${ach}/ (${list.length} × 2 Symbole)`);

  for (const m of made) {
    const d = m.includes('(') ? null : dims(m);
    console.log(`  ${m.replace(ROOT + '/', '')}${d ? `  ${d[0]}×${d[1]}` : ''}`);
  }
}
