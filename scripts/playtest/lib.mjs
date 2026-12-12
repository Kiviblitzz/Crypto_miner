// Gemeinsame Bausteine für playtest.mjs (feste Szenarien) und drive.mjs (frei spielen, Befehl für Befehl).
// Spielzeit läuft im Test nur über window.advanceTime(ms) (Schritt-Modus, siehe src/testhooks.js):
// headless schafft SwiftShader nur 1–3 Bilder/s, in Echtzeit wären Klicks zäh und Ergebnisse zufällig.
import { createRequire } from 'node:module';
import { spawnSync, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, resolve, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const version = () => JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
export const VIEWPORT = { width: 1366, height: 768 };

export function loadPlaywright() {
  const req = createRequire(import.meta.url);
  for (const name of ['playwright', 'playwright-core']) { try { return req(name); } catch (e) { /* nächster */ } }
  console.error('Playwright fehlt. Einmalig: npm install (steht in den devDependencies), dann npx playwright install chromium');
  process.exit(2);
}

// ---------- Bauen und ausliefern ----------
export function build(outDir, { quiet = false } = {}) {
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const r = spawnSync(npx, ['vite', 'build', '--outDir', outDir, '--emptyOutDir', '--logLevel', 'warn'], { cwd: ROOT, stdio: quiet ? 'pipe' : 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0) throw new Error(`Build fehlgeschlagen${quiet ? `:\n${r.stderr}` : ''}`);
}
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
export function serve(dir) {
  const base = resolve(dir);
  return new Promise((ok) => {
    const srv = createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p.endsWith('/')) p += 'index.html';
      const f = join(base, p);
      if (!f.startsWith(base) || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404); res.end('404'); return; }
      res.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream' });
      res.end(readFileSync(f));
    });
    srv.listen(0, '127.0.0.1', () => ok({ srv, url: `http://127.0.0.1:${srv.address().port}/` }));
  });
}

// ---------- Browser ----------
// PLAYTEST_ECHT=1: echtes Chrome-Fenster (nicht die Headless-Shell) mit echtem Mausfang statt Nachbildung – braucht einen Bildschirm,
// hier über Xvfb: `PLAYTEST_ECHT=1 xvfb-run -a -s "-screen 0 1400x900x24" node scripts/playtest/playtest.mjs --only echt-esc-matrix`.
// Nur so sieht man, was Chrome selbst mit Esc und dem Mausfang macht (Runde 6b: Esc beim Loslassen gab die Maus frei → Pause).
export const ECHT = process.env.PLAYTEST_ECHT === '1';
export function launch(chromium, { headed = false } = {}) {
  return chromium.launch({
    headless: !(headed || ECHT),
    executablePath: process.env.PLAYTEST_CHROMIUM || undefined,
    // PLAYTEST_GPU=1: echte Grafikkarte (Windows/D3D11) statt Software-Rendering – für Bildrate und Screenshots auf „high“
    args: process.env.PLAYTEST_GPU === '1' ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
  });
}
// Mausfang wie im echten Chrome nachgebildet (headless gibt es keinen echten): sonst laufen alle Esc-Prüfungen in einer Welt,
// in der die Maus nie gefangen ist – und Fehler, die nur echte Spieler sehen, bleiben unsichtbar (Runde 4: Esc pausierte hinter dem Inspektor).
// Regeln (Chrome): requestPointerLock nur nach einer Nutzergeste (Klick oder Taste, aber NICHT Esc) in den letzten 5 s; ist die Maus gefangen,
// schluckt der Browser ein echtes Esc (die Seite bekommt kein keydown) und gibt nur die Maus frei; per Skript ausgelöste Tasten (dispatchEvent) gehen wie in Chrome durch. PLAYTEST_NOLOCK=1 schaltet zurück auf „nie gefangen“.
// Gemessen im echten Chrome (Runde 6b, PLAYTEST_ECHT): Hat die Seite die Maus selbst freigegeben (exitPointerLock), darf sie sie ohne
// neue Geste wieder fangen; nur nach einer Freigabe per Esc braucht es einen Klick. Und Esc, das noch gedrückt ist, wenn die Maus
// gefangen wird, gibt sie beim Loslassen gleich wieder frei (keyup).
const REAL_INIT = () => {
  let locked = null, escAt = -1e9, gAt = -1e9, lastExit = null; const log = (window.__lockLog = []);
  const fire = (t) => document.dispatchEvent(new Event(t));
  const gesture = (e) => { if (e.isTrusted && !(e.type === 'keydown' && e.key === 'Escape')) gAt = performance.now(); };
  for (const t of ['keydown', 'mousedown', 'pointerdown', 'click']) window.addEventListener(t, gesture, true);
  Object.defineProperty(Document.prototype, 'pointerLockElement', { configurable: true, get() { return locked; } });
  Element.prototype.requestPointerLock = function () {
    const now = performance.now(), ok = (gAt > escAt && now - gAt < 5000) || lastExit === 'prog'; log.push(`req ${ok ? 'ok' : 'NEIN'} (Geste vor ${Math.round(now - gAt)} ms, zuletzt frei durch ${lastExit || '–'})`); if (log.length > 50) log.shift();
    if (!ok) { setTimeout(() => fire('pointerlockerror'), 0); return Promise.reject(new DOMException('keine Nutzergeste', 'NotAllowedError')); }
    return new Promise((res) => setTimeout(() => { locked = this; fire('pointerlockchange'); res(); }, 0));
  };
  Document.prototype.exitPointerLock = function () { if (!locked) return; locked = null; lastExit = 'prog'; setTimeout(() => fire('pointerlockchange'), 0); };
  // Chrome (ExclusiveAccessManager) prüft Esc beim Drücken UND beim Loslassen: ist die Maus gefangen, gibt es sie frei und schluckt das Ereignis
  const escFree = (e, how) => { if (e.key === 'Escape' && locked && e.isTrusted) { e.stopImmediatePropagation(); e.preventDefault(); locked = null; lastExit = 'esc'; escAt = performance.now(); log.push(`Esc (${how}): Browser gibt nur die Maus frei`); setTimeout(() => fire('pointerlockchange'), 0); } };
  window.addEventListener('keydown', (e) => escFree(e, 'drücken'), true);
  window.addEventListener('keyup', (e) => escFree(e, 'loslassen'), true);
  window.__hwRealLock = true;
};
// Feste Grafikstufe – auch nach jedem Neuladen, auch wenn das Spiel selbst neu lädt („Hauptmenü“); mit PLAYTEST_NOLOCK=1 außerdem nie Mausfang
const HEADLESS_INIT = (noLock) => {
  const nl = () => {};
  setInterval(() => {
    const w = window.__hw?.world; if (!w || window.__hwBoot !== 1) return;
    if (noLock && w.requestLock !== nl) w.requestLock = nl;
    if (!w.__hwTestQ) { w.__hwTestQ = true; const q = sessionStorage.getItem('hwTestQ'); if (q && w.quality !== q) w.setQuality(q); }
  }, 150);
};
export const NOLOCK = process.env.PLAYTEST_NOLOCK === '1';
// Esc wie ein Mensch: press('Escape') hält die Taste ~0,1 s statt sie sofort loszulassen. Fehler, die erst beim Loslassen kommen
// (Runde 6b, Video: Esc am PC → aufgestanden UND Pause), sieht man nur so – das gilt damit für jedes Szenario, das Esc drückt.
// Mit PLAYTEST_ECHT=1 geht Esc außerdem über eine echte X-Tastatur (xkey.py): Playwright-Tasten laufen an Chromes Esc-Behandlung vorbei
// (gefangene Maus bleibt gefangen), nur eine echte Taste zeigt, was Chrome beim Drücken, Halten und Loslassen wirklich macht.
const XKEY = join(ROOT, 'scripts/playtest/xkey.py');
let xkeyOk = null;
function xkey(args) {
  if (xkeyOk === false) return false;
  try { execFileSync('python3', [XKEY, ...args.map(String)], { stdio: ['ignore', 'ignore', 'pipe'], timeout: 10000 }); xkeyOk = true; return true; }
  catch (e) { if (xkeyOk === null) console.warn(`xkey.py geht nicht (${String(e.stderr || e.message).trim().slice(0, 120)}) – Esc läuft über Playwright`); xkeyOk = false; return false; }
}
export function humanKeys(page, holdMs = 110) {
  const kb = page.keyboard, press = kb.press.bind(kb), down = kb.down.bind(kb), up = kb.up.bind(kb);
  const X = ECHT && !!process.env.DISPLAY, vp = () => page.viewportSize() || VIEWPORT, at = () => [Math.round(vp().width / 2), Math.round(vp().height / 2) + 90]; // Fenstermitte (Bildschirm-Koordinaten: Chrome-Leiste oben ≈ 90 px)
  kb.press = async (key, opts = {}) => { if (key !== 'Escape') return press(key, opts); const ms = opts.delay ?? holdMs; if (X && xkey(['hold', ms, ...at()])) return; return press(key, { ...opts, delay: ms }); };
  kb.down = async (key, opts) => { if (key === 'Escape' && X && xkey(['down', ...at()])) return; return down(key, opts); };
  kb.up = async (key, opts) => { if (key === 'Escape' && X && xkey(['up'])) return; return up(key, opts); };
  // Echtes Chrome mit Fenster: ein Klick gilt erst als erledigt, wenn das nächste Bild gemalt ist – das erste Bild nach dem Spielstart
  // braucht mit SwiftShader rund 10 s (gemessen 06.12.). Darum dort lange Wartezeiten, sonst scheitert schon „Normal“ an 10 s.
  if (ECHT) { const click = page.click.bind(page); page.click = (sel, opts = {}) => click(sel, { ...opts, timeout: Math.max(opts.timeout || 0, 120000) }); page.setDefaultTimeout(120000); }
  return page;
}
export async function newContext(browser, viewport) {
  const ctx = await browser.newContext({ viewport: viewport || VIEWPORT, deviceScaleFactor: 1, locale: 'de-DE' });
  if (ECHT) await ctx.addInitScript(() => { window.__hwRealLock = 'chrome'; }); // echter Mausfang, keine Nachbildung
  else if (!NOLOCK) await ctx.addInitScript(REAL_INIT);
  await ctx.addInitScript(HEADLESS_INIT, NOLOCK);
  return ctx;
}

// ---------- Fehler mitschreiben ----------
// Seitenfehler, console.error (mit Datei und Zeile), Antworten mit Status ≥ 400 und fehlgeschlagene Anfragen – jeweils mit URL.
// Bei „Failed to load resource: 404“ steht der Dateiname nur in location().url, nicht im Text. Adressen des eigenen Servers kurz (ohne http://127.0.0.1:port/).
export function watchErrors(page, push) {
  const short = (u) => { const s = String(u || ''); return s.startsWith('data:') ? `${s.slice(0, 40)}…` : s.replace(/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//, '/').slice(0, 200); };
  page.on('pageerror', (e) => push(`pageerror: ${e.message}`.slice(0, 500)));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const l = m.location?.() || {};
    push(`console.error: ${m.text()}`.slice(0, 400) + (l.url ? ` (${short(l.url)}${l.lineNumber ? `:${l.lineNumber}` : ''})` : ''));
  });
  page.on('response', (r) => { if (r.status() >= 400) push(`HTTP ${r.status()} ${r.request().method()} ${short(r.url())}`); });
  page.on('requestfailed', (r) => { const why = r.failure()?.errorText || ''; if (!/ERR_ABORTED/.test(why)) push(`Anfrage fehlgeschlagen: ${short(r.url())} (${why})`); }); // abgebrochene Anfragen (Neuladen) sind kein Fehler
  page.on('crash', () => push('Seite abgestürzt (crash)'));
}

// ---------- Spiel steuern ----------
export const advance = (page, ms) => page.evaluate((m) => window.advanceTime(m), ms);
export async function readState(page) {
  const raw = await page.evaluate(() => (typeof window.render_game_to_text === 'function' ? window.render_game_to_text() : null));
  return raw ? JSON.parse(raw) : null;
}
// Warten, bis das Spiel bereit ist; dann im Schritt-Modus weiter (Mausfang nachgebildet, siehe REAL_INIT)
export async function boot(page, quality = 'low') {
  await page.waitForFunction(() => window.__hwBoot === 1 && typeof window.render_game_to_text === 'function', null, { timeout: 240000 });
  await page.evaluate(([q, nl]) => { const w = window.__hw.world; if (nl) w.requestLock = () => {}; if (q) sessionStorage.setItem('hwTestQ', q); if (q && w.quality !== q) w.setQuality(q); window.advanceTime(16); }, [quality, NOLOCK]);
}
// Neues Spiel wie ein Spieler: Titelbild → Neues Spiel → (Platz) → Schwierigkeit → Aufwachen abwarten
export async function newGame(page, diff = 'normal') {
  await page.click('#btn-new');
  // Gibt es schon Stände, kommt erst die Platzwahl (Zeilen zum Anklicken; belegt → Rückfrage): ersten Platz nehmen und bestätigen
  await page.waitForSelector(`#svwin .sv-row.pick, [data-diff="${diff}"]`, { state: 'visible', timeout: 10000 });
  const slot = page.locator('#svwin .sv-row.pick').first();
  if (await slot.isVisible().catch(() => false)) {
    await slot.click();
    const yes = page.locator('.sv-ask .sv-yes');
    await page.waitForSelector(`.sv-ask .sv-yes, [data-diff="${diff}"]`, { state: 'visible', timeout: 5000 }).catch(() => {});
    if (await yes.isVisible().catch(() => false)) await yes.click();
  }
  await page.click(`[data-diff="${diff}"]`, { timeout: 10000 });
  await page.getByRole('button', { name: /Los/ }).click({ timeout: 10000 }).catch(() => {}); // Startkarte vor dem Aufwachen (Anlernen)
  for (let i = 0; i < 60; i++) { // Aufwachen (Kamerafahrt) durchlaufen lassen
    if (await page.evaluate(() => !window.__hw.world.cine && document.getElementById('splash').classList.contains('hidden'))) break;
    await advance(page, 500);
  }
  await page.waitForTimeout(1600); await advance(page, 300); // Brief/Handy nach dem Aufwachen (Timer in Echtzeit)
}
// Spielstand fortsetzen über „Weiterspielen“
export async function continueGame(page) {
  await page.click('#btn-continue');
  await page.waitForFunction(() => document.getElementById('splash').classList.contains('hidden'), null, { timeout: 20000 });
  await advance(page, 800);
}
// Echte Bildrate (rAF) kurz in Echtzeit messen – headless/SwiftShader nur als Vergleichswert brauchbar
export async function measureFps(page, ms = 2000) {
  await page.evaluate(() => window.__hwRealtime?.());
  const v = await page.evaluate((dur) => new Promise((ok) => { let n = 0; const t0 = performance.now(); const f = (now) => { n++; if (now - t0 < dur) requestAnimationFrame(f); else ok(Math.round((n * 1000) / (now - t0) * 10) / 10); }; requestAnimationFrame(f); }), ms);
  await advance(page, 16); return v;
}
