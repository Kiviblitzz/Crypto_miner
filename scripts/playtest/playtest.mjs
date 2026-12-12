// HASHWERK-Playtest: baut das Spiel, startet es in Chromium (headless) und spielt die Szenarien aus scenarios.mjs durch.
// Ergebnis: playtest-out/report.md (+ report.json, Screenshots, Spielzustand je Schritt). Exit-Code 1, wenn etwas kaputt ist.
//
// Aufruf:  node scripts/playtest/playtest.mjs [--only titel,laufen] [--out playtest-out] [--no-build] [--url http://localhost:5173] [--headed] [--list]
// Ablauf:   Nach dem Start steht die Echtzeit-Schleife (headless schafft SwiftShader nur 1–3 Bilder/s, dann wären Klicks zäh).
//           Die Szenarien treiben das Spiel mit t.advance(ms) bzw. t.hold(taste, ms) in festen Schritten (window.advanceTime).
//           Grafik standardmäßig „low“ (schneller); ein Szenario kann quality: 'high' setzen.
// Braucht: Playwright mit Chromium (`npm install`, dann einmal `npx playwright install chromium`). Frei spielen: drive.mjs.
//          Eigener Browser: Umgebungsvariable PLAYTEST_CHROMIUM=/pfad/zu/chrome
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SCENARIOS } from './scenarios.mjs';
import { ROOT, version, loadPlaywright, build, serve, launch, newContext, humanKeys, advance, readState, boot, newGame, measureFps } from './lib.mjs';

const args = parseArgs(process.argv.slice(2));
const OUT = resolve(ROOT, args.out || 'playtest-out');
const VERSION = version();

function parseArgs(a) {
  const o = {};
  for (let i = 0; i < a.length; i++) {
    const k = a[i];
    if (k === '--only') o.only = a[++i].split(',').map((s) => s.trim()).filter(Boolean);
    else if (k === '--qualitaet' || k === '--quality') {
      o.quality = a[++i];
      if (!['low','medium','high','ultra'].includes(o.quality)) throw new Error('Unbekannte Grafikstufe');
    }
    else if (k === '--out') o.out = a[++i];
    else if (k === '--url') o.url = a[++i];
    else if (k === '--no-build') o.noBuild = true;
    else if (k === '--headed') o.headed = true;
    else if (k === '--list') o.list = true;
  }
  return o;
}

// ---------- Werkzeugkasten für die Szenarien ----------
function toolkit(ctx, page, sc, rec, url) {
  let shotN = 0;
  const t = {
    page, version: VERSION,
    // Prüfungen: check = muss stimmen (sonst rot), warn = sollte stimmen (gelb)
    check(cond, msg) { rec.checks.push({ ok: !!cond, msg, level: 'check' }); return !!cond; },
    warn(cond, msg) { rec.checks.push({ ok: !!cond, msg, level: 'warn' }); return !!cond; },
    note(msg) { rec.notes.push(msg); if (sc.name === 'tech-fps-ultra') console.log('ℹ ' + msg); },
    async wait(ms) { await page.waitForTimeout(ms); },
    async shot(name) {
      await t.advance(16); // frisches Bild
      // Ladeblende abwarten: Der Standortwechsel verteilt sich über mehrere Bilder, sonst wird das Bild schwarz.
      await page.waitForFunction(() => { const w = window.__hw?.world; if (w?.loadingStage) { window.advanceTime(16); return false; } const f = document.getElementById('fade'); return !f || +getComputedStyle(f).opacity < .02; }, null, { timeout: 20000 }).catch(() => {});
      const file = `${sc.name}-${String(++shotN).padStart(2, '0')}-${name}.png`;
      await page.screenshot({ path: join(OUT, file) });
      rec.shots.push(file); return join(OUT, file);
    },
    async state(label) {
      const st = await readState(page);
      if (label) rec.states.push({ label, state: st });
      return st;
    },
    hw(fn, arg) { return page.evaluate(fn, arg); }, // fn läuft im Spiel; dort gibt es window.__hw = { game, world, ui, store, saves, crash }
    // Spielzeit vorspulen (feste 1/60-s-Schritte, am Ende ein Bild). Spieltage laufen nur, wenn das Tempo das hergibt.
    advance: (ms) => advance(page, ms),
    async realtime() { await page.evaluate(() => window.__hwRealtime?.()); },
    async hold(code, ms = 500) { await page.keyboard.down(code); await t.advance(ms); await page.keyboard.up(code); await t.advance(50); }, // Taste halten, während die Zeit läuft (Laufen)
    async press(code) { await page.keyboard.press(code); await t.advance(50); },
    fps: (ms = 2000) => measureFps(page, ms), // echte Bildrate, kurz in Echtzeit
    boot: () => boot(page, sc.quality || args.quality || 'low'),
    async reload() { await page.reload({ waitUntil: 'domcontentloaded' }); await t.boot(); },
    newGame: (diff = 'normal') => newGame(page, diff), // wie ein Spieler übers Titelbild (lib.mjs)
  };
  return t;
}

async function main() {
  if (args.list) { for (const s of SCENARIOS) console.log(`${s.name.padEnd(18)} ${s.title}`); return; }
  const list = args.only ? SCENARIOS.filter((s) => args.only.includes(s.name)) : SCENARIOS;
  if (!list.length) { console.error('Keine Szenarien gewählt. Verfügbar:', SCENARIOS.map((s) => s.name).join(', ')); process.exit(2); }
  rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });

  let url = args.url, server = null;
  if (!url) {
    const dist = join(OUT, 'dist');
    if (!args.noBuild) { try { build(dist); } catch (e) { console.error(e.message); process.exit(1); } }
    server = await serve(dist); url = server.url;
  }
  const { chromium } = loadPlaywright();
  const results = [];
  let browser, fpsBrowser;
  for (const sc of list) {
    const rec = { name: sc.name, title: sc.title, checks: [], notes: [], shots: [], states: [], errors: [], ms: 0 };
    const t0 = Date.now();
    let active;
    if (sc.name === 'tech-fps-ultra') {
      const uncapped = { launch: opts => chromium.launch({ ...opts, args: [...opts.args,
        '--disable-frame-rate-limit','--disable-gpu-vsync','--enable-webgl-developer-extensions'] }) };
      active = fpsBrowser ||= await launch(uncapped, { headed:args.headed });
    } else active = browser ||= await launch(chromium, { headed:args.headed });
    const ctx = await newContext(active, sc.viewport);
    const page = humanKeys(await ctx.newPage());
    page.on('pageerror', (e) => rec.errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') rec.errors.push(`console.error: ${m.text()}`.slice(0, 400)); });
    const t = toolkit(ctx, page, sc, rec, url);
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 180000 }); // voller, geteilter Rechner: Laden darf dauern
      await t.boot();
      await sc.run(t);
      const st = await t.state('Ende').catch(() => null);
      if (st) t.check(!st.errors, `Keine Spielfehler im Absturzschutz (gezählt: ${st.errors})`);
    } catch (e) {
      rec.checks.push({ ok: false, level: 'check', msg: `Szenario abgebrochen: ${String(e.message || e).split('\n')[0]}` });
      await t.shot('abbruch').catch(() => {});
    }
    rec.ms = Date.now() - t0;
    await ctx.close();
    rec.ok = !rec.errors.length && rec.checks.every((c) => c.ok || c.level === 'warn');
    results.push(rec);
    const bad = rec.checks.filter((c) => !c.ok);
    console.log(`${rec.ok ? 'OK  ' : 'FEHL'} ${sc.name.padEnd(18)} ${(rec.ms / 1000).toFixed(1)} s${bad.length ? `  – ${bad.map((c) => c.msg).join(' | ')}` : ''}${rec.errors.length ? `  – ${rec.errors.length} JS-Fehler` : ''}`);
  }
  await browser?.close(); await fpsBrowser?.close();
  server?.srv.close();

  writeFileSync(join(OUT, 'report.json'), JSON.stringify({ version: VERSION, date: new Date().toISOString(), results }, null, 2));
  writeFileSync(join(OUT, 'report.md'), markdown(results));
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} Szenarien ohne Fehler · Bericht: ${join(OUT, 'report.md')}`);
  process.exit(failed.length ? 1 : 0);
}

function markdown(results) {
  const L = [`# Playtest HASHWERK v${VERSION}`, '', `Stand: ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC · Ordner: ${OUT}`, ''];
  for (const r of results) {
    L.push(`## ${r.ok ? '✅' : '❌'} ${r.name} – ${r.title} (${(r.ms / 1000).toFixed(1)} s)`);
    for (const c of r.checks) L.push(`- ${c.ok ? '✓' : c.level === 'warn' ? '⚠' : '✗'} ${c.msg}`);
    for (const e of r.errors) L.push(`- ✗ ${e}`);
    for (const n of r.notes) L.push(`- ℹ ${n}`);
    if (r.shots.length) L.push(`- Screenshots: ${r.shots.join(', ')}`);
    const last = r.states[r.states.length - 1];
    if (last?.state) L.push('', '```json', JSON.stringify(last.state), '```');
    L.push('');
  }
  return L.join('\n');
}

main().catch((e) => { console.error(e); process.exit(1); });
