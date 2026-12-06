// Gemeinsame Bausteine für playtest.mjs (feste Szenarien) und drive.mjs (frei spielen, Befehl für Befehl).
// Spielzeit läuft im Test nur über window.advanceTime(ms) (Schritt-Modus, siehe src/testhooks.js):
// headless schafft SwiftShader nur 1–3 Bilder/s, in Echtzeit wären Klicks zäh und Ergebnisse zufällig.
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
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
export function launch(chromium, { headed = false } = {}) {
  return chromium.launch({
    headless: !headed,
    executablePath: process.env.PLAYTEST_CHROMIUM || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
  });
}
// Mausfang wie im echten Chrome nachgebildet (headless gibt es keinen echten): sonst laufen alle Esc-Prüfungen in einer Welt,
// in der die Maus nie gefangen ist – und Fehler, die nur echte Spieler sehen, bleiben unsichtbar (Runde 4: Esc pausierte hinter dem Inspektor).
// Regeln (Chrome): requestPointerLock nur nach einer Nutzergeste (Klick oder Taste, aber NICHT Esc) in den letzten 5 s; ist die Maus gefangen,
// schluckt der Browser ein echtes Esc (die Seite bekommt kein keydown) und gibt nur die Maus frei; per Skript ausgelöste Tasten (dispatchEvent) gehen wie in Chrome durch. PLAYTEST_NOLOCK=1 schaltet zurück auf „nie gefangen“.
const REAL_INIT = () => {
  let locked = null, escAt = -1e9, gAt = -1e9; const log = (window.__lockLog = []);
  const fire = (t) => document.dispatchEvent(new Event(t));
  const gesture = (e) => { if (e.isTrusted && !(e.type === 'keydown' && e.key === 'Escape')) gAt = performance.now(); };
  for (const t of ['keydown', 'mousedown', 'pointerdown', 'click']) window.addEventListener(t, gesture, true);
  Object.defineProperty(Document.prototype, 'pointerLockElement', { configurable: true, get() { return locked; } });
  Element.prototype.requestPointerLock = function () {
    const now = performance.now(), ok = gAt > escAt && now - gAt < 5000; log.push(`req ${ok ? 'ok' : 'NEIN'} (Geste vor ${Math.round(now - gAt)} ms)`); if (log.length > 50) log.shift();
    if (!ok) { setTimeout(() => fire('pointerlockerror'), 0); return Promise.reject(new DOMException('keine Nutzergeste', 'NotAllowedError')); }
    return new Promise((res) => setTimeout(() => { locked = this; fire('pointerlockchange'); res(); }, 0));
  };
  Document.prototype.exitPointerLock = function () { if (!locked) return; locked = null; setTimeout(() => fire('pointerlockchange'), 0); };
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && locked && e.isTrusted) { e.stopImmediatePropagation(); e.preventDefault(); locked = null; escAt = performance.now(); log.push('Esc: Browser gibt nur die Maus frei'); setTimeout(() => fire('pointerlockchange'), 0); } }, true);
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
export async function newContext(browser, viewport) {
  const ctx = await browser.newContext({ viewport: viewport || VIEWPORT, deviceScaleFactor: 1, locale: 'de-DE' });
  if (!NOLOCK) await ctx.addInitScript(REAL_INIT);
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
  await page.waitForFunction(() => window.__hwBoot === 1 && typeof window.render_game_to_text === 'function', null, { timeout: 90000 });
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
