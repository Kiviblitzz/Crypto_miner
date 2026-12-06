// Steam-Bilder aus dem Spiel: Screenshots (1920×1080), Capsules, Library-Grafiken und Icons nach steam/assets/.
// Nichts wird hochgeladen – das Skript erzeugt nur Dateien.
//
// Aufruf (im Projektordner):
//   node scripts/steam/assets.mjs                     alles (Spiel bauen, Szenen rendern, Capsules zusammensetzen)
//   node scripts/steam/assets.mjs --only bude,keller  nur diese Szenen (Namen: --list)
//   node scripts/steam/assets.mjs --lang en           Screenshots in Englisch (sobald es die Übersetzung gibt; sonst deutsch)
//   node scripts/steam/assets.mjs --no-build          vorhandenen Build wiederverwenden · --url http://localhost:5173 eigener Server
//   node scripts/steam/assets.mjs --skip-shots        nur Capsules/Icons aus den schon gerenderten Rohbildern (playtest-out/steam/raw)
//   node scripts/steam/assets.mjs --stage rechenzentrum  Szene im sichtbaren Browserfenster (echte Grafikkarte, Echtzeit) aufbauen
//                                                     und offen lassen – zum Aufnehmen fürs Trailer (OBS), siehe steam/TRAILER.md
// Braucht Playwright mit Chromium (wie die Playtests). Headless rendert SwiftShader: eine Szene dauert 20–90 s.
// Grafik „high“ (Schatten, Bloom, Kantenglättung). Rohbilder (ohne Schrift) landen in playtest-out/steam/raw, nicht im Git.
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, loadPlaywright, build, serve, launch, newContext, advance, watchErrors } from '../playtest/lib.mjs';
import { SCENES, KEYART, TRAILER } from './scenes.mjs';
import { composeAll } from './compose.mjs';
import { FACILITIES, CHAPTERS } from '../../src/data/world.js';

const args = parseArgs(process.argv.slice(2));
const OUT = join(ROOT, 'steam', 'assets');
const WORK = join(ROOT, 'playtest-out', 'steam');
const RAW = join(WORK, 'raw');
const LANG = args.lang || 'de';
const PMAX = Object.fromEntries(FACILITIES.map((f) => [f.id, f.power.length])); // Stromstufen je Standort
const CH_GOALS = CHAPTERS.map((c) => (c.goals || []).map((x) => x.id)); // Ziel-IDs je Kapitel

function parseArgs(a) {
  const o = {};
  for (let i = 0; i < a.length; i++) {
    const k = a[i];
    if (k === '--only') o.only = (a[++i] || '').split(',').map((s) => s.trim()).filter(Boolean);
    else if (k === '--lang') o.lang = a[++i];
    else if (k === '--url') o.url = a[++i];
    else if (k === '--no-build') o.noBuild = true;
    else if (k === '--skip-shots') o.skipShots = true;
    else if (k === '--skip-compose') o.skipCompose = true;
    else if (k === '--list') o.list = true;
    else if (k === '--headed') o.headed = true;
    else if (k === '--stage') o.stage = a[++i];
    else if (k === '--hud') o.hud = true;
    else if (k === '--secs') o.secs = Number(a[++i]);
  }
  return o;
}

// ---------- im Browser: Werkzeugkasten für die Szenen ----------
// Läuft im Spiel (Titelbild). Baut den Stand aus newGame + setup(k), speichert ihn auf Platz 1 und lädt ihn wie „Weiterspielen“.
function stageInPage({ setupSrc, sc, pmax, chGoals }) {
  const { game: g, store, saves } = window.__hw;
  const D = (iso) => { const [y, m, d] = iso.split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d || 15) / 86400000); };
  g.newGame('normal');
  const s = g.s;
  // Anlernen, Story-Fenster und Popups aus: alles freigeschaltet, nichts offen
  s.flags.tutor = 0; s.flags.miningStarted = true; s.flags.seenPc = true; s.flags.idea = 1; s.flags.cpuStart = 0; s.flags.parcels = 0;
  if (s.learn) { s.learn.cur = null; s.learn.q = []; }
  s.feat = undefined;
  s.letters = undefined;
  if (s.ev) { s.ev.open = null; s.ev.later = []; }
  const fac = (id) => { if (!s.unlocked.includes(id)) s.unlocked.push(id); const f = s.fac[id]; f.power = pmax[id] - 1; f.tripped = false; return f; }; // höchste Stromstufe: keine Sicherung fliegt
  const mobo = (n) => (n <= 2 ? 'h55' : n <= 3 ? 'p67' : n <= 4 ? 'x79' : n <= 6 ? 'h81' : n <= 8 ? 'b250_8' : 'b250_12');
  const psu = (n) => (n <= 1 ? 'psu650' : n <= 2 ? 'psu1200' : n <= 6 ? 'psu2400' : 'psu3300'); // reichlich: kein „Netzteil zu schwach“
  const put = (id, type, x, z, rot, parts) => { fac(id); const o = g.addObject(id, type, x, z, rot || 0, parts, true); if (o) { o.mode = 'on'; o.broken = false; } return o; }; // rot: Vierteldrehungen; 'on': läuft auch, wenn es sich gerade nicht lohnt (sonst „Zz“)
  const k = {
    g, s, D, fac,
    rig: (id, type, x, z, rot, gpus, extra) => { const o = put(id, type, x, z, rot, { mobo: mobo(gpus.length), cpu: 'cel33', psu: psu(gpus.length), gpus: [...gpus] }); if (o) Object.assign(o, { os: 'linux' }, extra || {}); return o; },
    dev: (id, type, x, z, rot, extra) => { const o = put(id, type, x, z, rot); if (o) Object.assign(o, extra || {}); return o; },
    holder: (id, type, x, z, rot, devId, n) => { const o = put(id, type, x, z, rot); if (o) o.items = Array.from({ length: n }, () => ({ id: devId, b: 0 })); return o; },
    obj: (id, type, x, z, rot) => put(id, type, x, z, rot),
    clear: (id) => { s.fac[id].objects = s.fac[id].objects.filter((o) => o.uid === 1); },
    done: (n) => { for (let c = 0; c < n; c++) for (const id of chGoals[c] || []) if (!s.goals[id]) s.goals[id] = s.day - 1; }, // Ziele früherer Kapitel erledigt
    skills: (ids) => { s.sk ||= {}; s.sk.known ||= {}; s.sk.src ||= {}; for (const id of ids) { s.sk.known[id] = s.day - 30; s.sk.src[id] = 'pts'; } },
  };
  const setup = (0, eval)(`(${setupSrc})`);
  setup(k);
  if (sc.site) s.current = sc.site;
  for (const id of s.unlocked) fac(id);
  for (const m of s.messages) m.read = true;
  s.speed = 0; s.paused = true;
  g.achQuiet = true; try { g.dayUpdate(true); } finally { g.achQuiet = false; }
  const frac = s.frac;
  const r = store.startNew(g, 'slot1', { overwrite: true });
  if (!r.ok) return { err: `speichern: ${r.why}` };
  saves.continue();
  const { ui, world } = window.__hw;
  g.s.frac = frac; world.visFrac = frac; ui.setSpeed(0); g.s.speed = 0;
  const per = g.summary?.[g.s.current]?.per, stat = {};
  if (per) for (const v of per.values()) stat[v.status] = (stat[v.status] || 0) + 1;
  return { ok: true, site: g.s.current, day: g.s.day, objs: g.s.fac[g.s.current].objects.length, stat, tripped: !!g.summary?.[g.s.current]?.tripped };
}

// Kamera festhalten (überschreibt die Spieler-Kamera nur in dieser Seite) und Oberfläche ein-/ausblenden
function camInPage({ cam, player, hud }) {
  const { world } = window.__hw;
  const RAD = Math.PI / 180;
  if (player) { const p = world.player; p.pos.x = player.x; p.pos.z = player.z; if (player.yaw != null) p.yaw = player.yaw * RAD; if (player.pitch != null) p.pitch = player.pitch * RAD; }
  if (cam) {
    const c = world.camera, d = cam.dolly; // dolly: { pos, look, secs } – langsame Kamerafahrt (nur --stage, in Echtzeit)
    const t0 = performance.now(), ease = (x) => x * x * (3 - 2 * x), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    world.player.apply = () => {
      const k = d ? ease(Math.min(1, (performance.now() - t0) / 1000 / (d.secs || 8))) : 0;
      const p = d ? mix(cam.pos, d.pos, k) : cam.pos, l = d ? mix(cam.look, d.look || cam.look, k) : cam.look;
      c.position.set(p[0], p[1], p[2]); c.lookAt(l[0], l[1], l[2]);
    };
    if (cam.fov) { c.fov = cam.fov; c.updateProjectionMatrix(); }
  }
  world.requestLock = () => {};
  let st = document.getElementById('steam-shot-css');
  if (!st) { st = document.createElement('style'); st.id = 'steam-shot-css'; document.head.append(st); }
  const always = '#toasts, #tut, #featcards, #fade, #prompt, #objmark, .milestone, #svicon, #jumpcard, #clickhint, #pausetag, .keys-hint, #keyshint';
  st.textContent = hud ? `${always} { display: none !important; }` : `body > *:not(#c) { display: none !important; } ${always} { display: none !important; }`;
  return true;
}

// Quelltext einer Funktion für eval im Browser (Methoden-Kurzform „setup(k) { … }“ wird zu „function setup(k) { … }“)
const fnSrc = (f) => { const t = f.toString(); return /^(async\s+)?(function\b|\(|[\w$]+\s*=>)/.test(t) ? t : `function ${t}`; };
const ready = (page) => page.evaluate(() => { const w = window.__hw.world; return !(w.buildQueue?.length) && !w.cablesLeft; });

async function renderScene(browser, url, sc, { width = 1920, height = 1080, file, hud = sc.hud, jpeg = true }) {
  const big = width * height > 1920 * 1080;
  const ctx = await newContext(browser, big ? { width: 1280, height: 720 } : { width, height }); // große Bilder: klein starten (Titelbild rendert sonst zäh), dann umstellen
  const page = await ctx.newPage();
  page.setDefaultTimeout(300000);
  const errors = [];
  watchErrors(page, (t) => errors.push(t));
  try {
    await page.goto(`${url}?lang=${encodeURIComponent(LANG)}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__hwBoot === 1 && typeof window.advanceTime === 'function', null, { timeout: 300000 });
    if (big) { await page.setViewportSize({ width, height }); await advance(page, 100); }
    await page.evaluate(() => { sessionStorage.setItem('hwTestQ', 'high'); const w = window.__hw.world; w.setQuality('high'); window.advanceTime(16); });
    const st = await page.evaluate(stageInPage, { setupSrc: fnSrc(sc.setup), sc: { site: sc.site }, pmax: PMAX, chGoals: CH_GOALS });
    if (!st?.ok) throw new Error(`Szene ${sc.name}: ${st?.err || 'unbekannter Fehler'}`);
    const notOk = Object.entries(st.stat || {}).filter(([k]) => k !== 'ok');
    if (st.tripped || notOk.length) console.log(`  Hinweis (${sc.name}): ${st.tripped ? 'Sicherung raus · ' : ''}Geräte ${JSON.stringify(st.stat)}`);
    await advance(page, 300);
    if (sc.after) { await page.evaluate((src) => (0, eval)(`(${src})`)(window.__hw), fnSrc(sc.after)); await advance(page, 200); }
    if (sc.pageAfter) await sc.pageAfter(page, (ms) => advance(page, ms)); // Maus/Tastatur über Playwright (z. B. Zoomen im Fähigkeiten-Baum)
    await page.evaluate(camInPage, { cam: sc.cam || null, player: sc.player || null, hud: !!hud });
    for (let i = 0; i < 60 && !(await ready(page)); i++) await advance(page, 200);
    await advance(page, sc.settle || 1500); // Licht, Lüfter, Kamerafahrten zur Ruhe kommen lassen
    await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    await page.screenshot({ path: file, type: jpeg ? 'jpeg' : 'png', ...(jpeg ? { quality: 92 } : {}) });
    const bad = errors.filter((e) => !/favicon/.test(e));
    if (bad.length) console.log(`  Hinweis (${sc.name}): ${bad.length} Meldung(en) im Browser, z. B. ${bad[0]}`);
    return file;
  } finally { await ctx.close(); }
}

// Trailer-Aufnahme: Szene im sichtbaren Fenster mit echter Grafikkarte, danach läuft das Spiel in Echtzeit weiter.
// Fenster bleibt offen, bis es geschlossen wird. Kamerafahrt: dolly aus der Szene (TRAILER in scenes.mjs), Dauer mit --secs.
async function stage(url, sc) {
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ headless: false, args: ['--autoplay-policy=no-user-gesture-required', '--window-size=1920,1080', '--hide-scrollbars', '--enable-unsafe-swiftshader'] }); // SwiftShader nur als Notlösung ohne Grafikkarte
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(0);
  await page.goto(`${url}?lang=${encodeURIComponent(LANG)}`, { waitUntil: 'domcontentloaded' });
  console.log('Lade das Spiel …');
  await page.waitForFunction(() => window.__hwBoot === 1);
  await page.evaluate(() => window.__hw.world.setQuality('high'));
  const st = await page.evaluate(stageInPage, { setupSrc: fnSrc(sc.setup), sc: { site: sc.site }, pmax: PMAX, chGoals: CH_GOALS });
  if (!st?.ok) throw new Error(`Szene ${sc.name}: ${st?.err || 'unbekannter Fehler'}`);
  if (sc.after) await page.evaluate((src) => (0, eval)(`(${src})`)(window.__hw), fnSrc(sc.after));
  const T = TRAILER[sc.name], secs = args.secs ?? T?.secs;
  const cam = sc.cam && { ...sc.cam, ...(T && secs > 0 ? { dolly: { ...T, secs } } : {}) };
  await page.waitForTimeout(1500); // erst laden lassen, dann startet die Fahrt
  await page.evaluate(camInPage, { cam: cam || null, player: sc.player || null, hud: args.hud ?? !!sc.hud });
  await page.evaluate(() => { const { ui, game } = window.__hw; ui.setSpeed(1); game.s.paused = false; });
  console.log(`Szene ${sc.name} steht. Aufnahme starten; Fenster schließen zum Beenden.${cam?.dolly ? ` Kamerafahrt ${cam.dolly.secs} s.` : ''}`);
  await new Promise((ok) => { page.on('close', ok); browser.on('disconnected', ok); });
  await browser.close().catch(() => {});
}

async function main() {
  if (args.stage) {
    const sc = [...SCENES, ...KEYART].find((s) => s.name === args.stage);
    if (!sc) throw new Error(`Szene „${args.stage}“ gibt es nicht (--list zeigt alle).`);
    const dist = join(WORK, 'dist');
    if (!args.url && !(args.noBuild && existsSync(join(dist, 'index.html')))) { console.log('Baue das Spiel …'); build(dist, { quiet: true }); }
    const server = args.url ? null : await serve(dist);
    try { await stage(args.url || server.url, sc); } finally { server?.srv.close(); }
    return;
  }
  if (args.list) { for (const s of [...SCENES, ...KEYART]) console.log(`${s.name.padEnd(14)} ${s.title}`); return; }
  mkdirSync(RAW, { recursive: true });
  const shotDir = join(OUT, 'screenshots', LANG);
  if (!args.skipShots) {
    let url = args.url, server = null;
    if (!url) {
      const dist = join(WORK, 'dist');
      if (!(args.noBuild && existsSync(join(dist, 'index.html')))) { console.log('Baue das Spiel …'); build(dist, { quiet: true }); }
      server = await serve(dist); url = server.url;
    }
    const { chromium } = loadPlaywright();
    const browser = await launch(chromium, { headed: args.headed });
    try {
      mkdirSync(shotDir, { recursive: true });
      const pick = (list) => (args.only ? list.filter((s) => args.only.includes(s.name)) : list);
      let n = 0;
      for (const sc of SCENES) {
        n++;
        if (args.only && !args.only.includes(sc.name)) continue;
        const t0 = Date.now();
        const f = join(shotDir, `${String(n).padStart(2, '0')}-${sc.name}.jpg`);
        await renderScene(browser, url, sc, { file: f });
        console.log(`Screenshot ${sc.name}: ${f.replace(ROOT + '/', '')} (${Math.round((Date.now() - t0) / 1000)} s)`);
      }
      for (const ka of pick(KEYART)) {
        const t0 = Date.now();
        const f = join(RAW, `${ka.name}.png`);
        await renderScene(browser, url, ka, { file: f, width: ka.size[0], height: ka.size[1], hud: false, jpeg: false });
        console.log(`Rohbild ${ka.name}: ${f.replace(ROOT + '/', '')} (${Math.round((Date.now() - t0) / 1000)} s)`);
      }
    } finally { await browser.close(); server?.srv.close(); }
  }
  if (!args.skipCompose && !args.only) {
    const { chromium } = loadPlaywright();
    const browser = await launch(chromium);
    try { await composeAll(browser, { raw: RAW, out: OUT, shots: shotDir }); } finally { await browser.close(); }
  }
}

main().catch((e) => { console.error(e.stack || e); process.exit(1); });
