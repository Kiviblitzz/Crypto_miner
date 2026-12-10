// HASHWERK frei spielen: hält das Spiel in einem Browser offen und nimmt Befehl für Befehl an – wie ein Spieler, der
// zwischendurch hinschaut und nachdenkt. Gedacht für die KI (Skill /hashwerk-spielen), geht aber genauso von Hand.
//
// Aufruf (im Projektordner):
//   node scripts/playtest/drive.mjs start                                   Spiel bauen, Browser starten (läuft im Hintergrund weiter)
//   node scripts/playtest/drive.mjs "neu normal" "geh vor 1500" "rundum"    Befehle der Reihe nach, danach Zustand und neue Fehler
//   node scripts/playtest/drive.mjs hilfe | status | stop
//   node scripts/playtest/drive.mjs - < befehle.txt                         Befehle zeilenweise aus einer Datei
// Optionen: --sitzung <name> (mehrere Spieler parallel, je eigener Browser), --qualitaet low|medium|high|ultra, --no-build, --url <adresse> (oder Umgebung HW_URL)
// Bilder und Protokoll: playtest-drive/<sitzung>/ (nicht im Git). Eine Sitzung beendet sich nach 45 Minuten ohne Befehl selbst.
// Zeit läuft nur, wenn ein Befehl sie laufen lässt (Schritt-Modus, siehe lib.mjs) – zwischen zwei Aufrufen steht das Spiel.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { openSync, readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, version, loadPlaywright, build, serve, launch, newContext, humanKeys, advance, readState, boot, newGame, continueGame, measureFps, watchErrors } from './lib.mjs';

const SELF = fileURLToPath(import.meta.url);
const IDLE_MIN = 45;
const SITES = ['kinder', 'keller', 'werkstatt', 'halle', 'rz', 'fjord'];

const HELP = `HASHWERK frei spielen – Befehle (mehrere hintereinander als eigene Argumente):
  Starten   neu [entspannt|normal|schwer]       neues Spiel übers Titelbild (intern easy|normal|hard)
            weiter                              Spielstand fortsetzen
            neuladen                            Seite neu laden (Spielstände bleiben)
  Bewegen   geh <vor|zurück|links|rechts> <ms> [renn]   laufen (Tasten W/S/A/D, Shift)
            halte <taste[+taste]> <ms>          Tasten halten, z. B. halte w+shift 1200 (Esc: echte Zeit)
            dreh <grad> [hoch-grad]             umdrehen, + = nach rechts; zweite Zahl hebt/senkt den Blick
            schau <grad> [hoch-grad]            Blick auf feste Richtung (Grad wie im Zustand)
            ziehen <dx> <dy>                    echtes Maus-Ziehen auf dem Bild (Umsehen ohne Mausfang)
  Handeln   taste <taste> [taste …]             drücken: e, esc, leer, 1–6, b, m, h, KeyE, F5 …
            benutze                             E auf das, was im Fadenkreuz ist
            klick <text oder #selektor>         anklicken; Text reicht (klick Neues Spiel): genauer Knopf-Text vor Teiltreffer,
                                                freie vor verdeckten; bei mehreren Treffern steht da, welcher es war
            klickxy <x> <y> · hover <ziel>      Mausklick an Stelle · Maus drüberhalten (Tooltips)
            tippe <text>                        Text eintippen
  Zeit      zeit <ms>                           Spielzeit laufen lassen (feste Schritte)
            warte <ms>                          echte Zeit warten (für Timer in Menüs)
            tempo <0-6>                         Spieltempo wie mit den Zifferntasten
  Ansehen   bild [name]                         Screenshot → Pfad; mit Read ansehen! (wartet auf ein frisches Bild)
            rundum [name]                       ein Bild mit 6 Blicken: vorne, rechts, hinten, links, Boden, Decke
            knöpfe                              alles Klickbare mit Text, [Taste], Selektor, Lage; markiert VERDECKT/aus
            text [selektor]                     sichtbarer Text (ganze Seite oder ein Element)
            zustand                             kompletter Spielzustand als JSON
            fehler                              alle Browser-Fehler seit dem Start (mit Datei; auch HTTP ≥ 400)
            fps                                 Bildrate kurz messen (headless nur zum Vergleichen)
  Technik   größe <breite> <höhe>               Fenstergröße ändern (kleine/breite Bildschirme testen)
            qualität <low|medium|high|ultra>    Grafikstufe
  Abkürzungen (im Befund immer erwähnen!)
            tage <n> · uhr <hh[:mm]> · geld <betrag> · standort <${SITES.join('|')}>
            js <code>                           JavaScript im Spiel; hw, game, world, ui sind da (z. B. js game.s.cash)
Nach jedem Aufruf: Zustand (Ort, Zeit, Geld, Ziel, Marker, Fadenkreuz, Meldungen) und neue Browser-Fehler.`;

// ---------- Kommandozeile ----------
function parseCli(argv) {
  const o = { sitzung: process.env.HW_SITZUNG || 'haupt', quality: 'low', cmds: [], url: process.env.HW_URL || undefined }; // HW_URL: fester Testbau, auch wenn eine Sitzung von selbst neu startet
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--sitzung') o.sitzung = argv[++i] || '';
    else if (a === '--qualitaet' || a === '--quality') o.quality = argv[++i] || 'low';
    else if (a === '--no-build') o.noBuild = true;
    else if (a === '--url') o.url = argv[++i];
    else if (a === '--headed') o.headed = true;
    else if (a === '--daemon') o.daemon = true;
    else if (a === '-') o.stdin = true;
    else o.cmds.push(...a.split('\n'));
  }
  o.sitzung = String(o.sitzung).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'haupt';
  return o;
}
const cleanCmds = (list) => list.map((s) => s.trim()).filter((s) => s && !/^(#\s|#$|\/\/)/.test(s));
const dirOf = (s) => join(ROOT, 'playtest-drive', s);
const infoFile = (s) => join(dirOf(s), 'sitzung.json');
const rel = (p) => relative(ROOT, p).split('\\').join('/') || p;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tail = (f, n = 25) => { try { return readFileSync(f, 'utf8').trim().split('\n').slice(-n).join('\n'); } catch (e) { return ''; } };

// ---------- Aufrufer (Vordergrund) ----------
async function call(info, path, body) {
  const r = await fetch(`http://127.0.0.1:${info.port}${path}`, {
    method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(path === '/ping' ? 2500 : 20 * 60 * 1000),
  });
  if (!r.ok) throw new Error(`Sitzung antwortet mit HTTP ${r.status}`);
  return r.json();
}
async function alive(s) {
  if (!existsSync(infoFile(s))) return null;
  try { const info = JSON.parse(readFileSync(infoFile(s), 'utf8')); if (!info.ready) return null; await call(info, '/ping'); return info; } catch (e) { return null; }
}
async function start(o) {
  let info = await alive(o.sitzung);
  if (info) return { info, fresh: false };
  mkdirSync(dirOf(o.sitzung), { recursive: true });
  rmSync(infoFile(o.sitzung), { force: true });
  const log = join(dirOf(o.sitzung), 'log.txt');
  const fd = openSync(log, 'w');
  const args = [SELF, '--daemon', '--sitzung', o.sitzung, '--qualitaet', o.quality];
  if (o.noBuild) args.push('--no-build');
  if (o.url) args.push('--url', o.url);
  if (o.headed) args.push('--headed');
  const child = spawn(process.execPath, args, { cwd: ROOT, detached: true, stdio: ['ignore', fd, fd], env: process.env });
  let exited = null; child.on('exit', (c) => { exited = c ?? 'Signal'; });
  child.unref();
  console.log(`Starte Sitzung „${o.sitzung}“ (Spiel bauen und Browser starten, etwa 30–90 s) …`);
  const t0 = Date.now();
  while (Date.now() - t0 < 240000) {
    await sleep(700);
    if (exited !== null) throw new Error(`Sitzung hat sich beim Start beendet (Code ${exited}). Protokoll ${rel(log)}:\n${tail(log)}`);
    info = await alive(o.sitzung); if (info) return { info, fresh: true };
  }
  throw new Error(`Sitzung startet nicht (4 min). Protokoll ${rel(log)}:\n${tail(log)}`);
}

const num = (v) => (Number.isFinite(v) ? Math.round(v).toLocaleString('de-DE') : '?');
// Marker = Zielhinweis der Ziel-Zeile (#objmark, am Objekt oder als Pfeil am Rand) – nicht unbedingt das, worauf man schaut.
// Fadenkreuz = Hinweis unter dem Fadenkreuz (#prompt, z. B. „E Brief lesen“), sonst world.aim (was E gerade benutzen würde).
const aimText = (hud) => (hud?.prompt ? `„${hud.prompt}“` : hud?.aim ? `(ohne Hinweis: ${hud.aim})` : '(nichts)');
function stateText(st, hud) {
  if (!st) return 'Zustand: unbekannt (Spiel nicht bereit?)';
  const hh = Math.floor(st.hour || 0), mm = Math.min(59, Math.round(((st.hour || 0) - hh) * 60));
  const scr = { title: 'Titelbild', play: 'im Raum', ui: 'Fenster offen', map: 'Karte' }[st.screen] || st.screen;
  const flags = [st.paused && 'Pause', st.window && `Fenster „${st.window}“`, st.browser && `Browser „${st.browser}“`, st.build && 'Baumodus', st.minigame && 'Mini-Spiel',
    st.cine && 'Kamerafahrt', st.sleeping && 'schläft', st.crashDialog && 'FEHLERFENSTER', st.halted && 'SPIEL ANGEHALTEN'].filter(Boolean);
  const p = st.player, pw = st.power || {};
  const L = [
    `Zustand: ${scr}${flags.length ? ` (${flags.join(', ')})` : ''} · ${st.date} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} Uhr · Tempo ${st.speed} · Kapitel ${st.chapter}`,
    `  ${num(st.cash)} $ bar · ${st.btc} BTC · Vermögen ${num(st.netWorth)} $ · Ort ${st.site} · Strom ${num(pw.watt)} W, ${pw.temp ?? '?'} °C${pw.tripped ? ' · SICHERUNG RAUS' : ''}`,
    `  Ziel: ${st.goal ? `„${st.goal}“` : '(leer)'} · Marker: ${st.prompt ? `„${st.prompt}“` : '(keiner)'} · Fadenkreuz: ${aimText(hud)}${p ? ` · Spieler x${p.x} z${p.z} Blick ${p.yaw}°/${p.pitch}°` : ''}`,
  ];
  if (st.toasts?.length) L.push(`  Meldungen: ${st.toasts.join(' | ')}`);
  if (st.unread) L.push(`  ${st.unread} ungelesene Nachricht(en)`);
  if (st.errors) L.push(`  ⚠ Absturzschutz zählt ${st.errors} Spielfehler`);
  return L.join('\n');
}
function print(res) {
  for (const l of res.lines) console.log(l);
  if (res.shots?.length) console.log(`Bilder (mit Read ansehen): ${res.shots.join('  ')}`);
  console.log(stateText(res.state, res.hud));
  console.log(res.errors?.length ? `⚠ Neue Fehler im Browser (${res.errors.length}):\n  ${res.errors.slice(0, 10).join('\n  ')}` : 'Neue Fehler im Browser: keine');
}

async function client(o) {
  let cmds = cleanCmds(o.cmds);
  if (o.stdin) cmds = cmds.concat(cleanCmds(readFileSync(0, 'utf8').split('\n')));
  const word = (cmds[0] || '').toLowerCase();
  if (!cmds.length || word === 'hilfe' || word === 'help') { console.log(HELP); return; }
  if (word === 'stop') {
    const info = await alive(o.sitzung);
    if (!info) { console.log(`Sitzung „${o.sitzung}“ läuft nicht.`); return; }
    await call(info, '/stop', {}).catch(() => {});
    console.log(`Sitzung „${o.sitzung}“ beendet.`); return;
  }
  if (word === 'status') {
    const info = await alive(o.sitzung);
    if (!info) { console.log(`Sitzung „${o.sitzung}“ läuft nicht. Start: node scripts/playtest/drive.mjs start`); return; }
    console.log(`Sitzung „${o.sitzung}“ läuft seit ${info.started} (Version ${info.version}, Qualität ${info.quality}). Bilder: ${info.dir}`);
    print(await call(info, '/run', { cmds: [] })); return;
  }
  if (word === 'start') cmds = cmds.slice(1);
  const { info, fresh } = await start(o);
  if (fresh) console.log(`Sitzung „${o.sitzung}“ läuft (Version ${info.version}, Qualität ${info.quality}). Bilder: ${info.dir}/`);
  else if (word === 'start') console.log(`Sitzung „${o.sitzung}“ läuft schon seit ${info.started} (Version ${info.version}). Neu bauen: stop, dann start.`);
  const res = await call(info, '/run', { cmds });
  print(res);
  if (!res.ok) process.exitCode = 1;
}

// ---------- Sitzung (Hintergrund) ----------
const KEYS = { esc: 'Escape', escape: 'Escape', leer: 'Space', leertaste: 'Space', space: 'Space', enter: 'Enter', eingabe: 'Enter', tab: 'Tab', shift: 'ShiftLeft', umschalt: 'ShiftLeft',
  renn: 'ShiftLeft', strg: 'ControlLeft', ctrl: 'ControlLeft', alt: 'AltLeft', hoch: 'ArrowUp', runter: 'ArrowDown', pfeillinks: 'ArrowLeft', pfeilrechts: 'ArrowRight',
  entf: 'Delete', del: 'Delete', rück: 'Backspace', backspace: 'Backspace' };
function keyCode(k) {
  const l = String(k).toLowerCase();
  if (KEYS[l]) return KEYS[l];
  if (/^[a-z]$/.test(l)) return `Key${l.toUpperCase()}`;
  if (/^[0-9]$/.test(l)) return `Digit${l}`;
  if (/^f([1-9]|1[0-2])$/.test(l)) return l.toUpperCase();
  return k;
}
const DIRS = { vor: 'KeyW', vorwärts: 'KeyW', vorwaerts: 'KeyW', zurück: 'KeyS', zurueck: 'KeyS', rückwärts: 'KeyS', links: 'KeyA', rechts: 'KeyD' };
const DIFF = { entspannt: 'easy', gemütlich: 'easy', gemuetlich: 'easy', leicht: 'easy', einfach: 'easy', easy: 'easy', normal: 'normal', historiker: 'hard', schwer: 'hard', hard: 'hard' };
const ALIAS = { e: 'benutze', use: 'benutze', screenshot: 'bild', shot: 'bild', state: 'zustand', buttons: 'knoepfe', knöpfe: 'knoepfe', knoepfe: 'knoepfe', press: 'taste', drück: 'taste', drueck: 'taste',
  hold: 'halte', gehe: 'geh', lauf: 'geh', laufe: 'geh', turn: 'dreh', drehe: 'dreh', look: 'schau', drag: 'ziehen', click: 'klick', über: 'hover', ueber: 'hover', type: 'tippe',
  time: 'zeit', wait: 'warte', reload: 'neuladen', größe: 'groesse', groesse: 'groesse', size: 'groesse', qualität: 'qualitaet', qualitaet: 'qualitaet', quality: 'qualitaet', help: 'hilfe', new: 'neu', continue: 'weiter', errors: 'fehler' };
const unquote = (s) => s.replace(/^["„“'](.*)["“”']$/s, '$1');
const ms = (v, def) => { const n = Number(v); if (!Number.isFinite(n) || n < 0) { if (def !== undefined) return def; throw new Error(`Zahl erwartet statt „${v}“`); } return Math.min(n, 600000); };
const fname = (s) => String(s || 'bild').toLowerCase().replace(/[^a-z0-9äöüß_-]+/g, '-').slice(0, 40) || 'bild';

// Frisches Bild vor jedem Screenshot: ein Spielschritt rendert (Schritt-Modus), dann laufende CSS-Übergänge abwarten (Fenster blenden
// in Echtzeit ein, höchstens 700 ms) und zwei requestAnimationFrame – erst dann ist das neue Bild beim Compositor angekommen.
// Ohne das zeigte „bild“ direkt nach schau/benutze/klick oft noch das vorige Bild (SwiftShader rendert langsam).
const settleDom = (frames) => new Promise((ok) => {
  const short = (a) => { try { const t = a.effect?.getComputedTiming?.(); return a.playState === 'running' && Number.isFinite(t?.endTime) && t.endTime <= 2000; } catch (e) { return false; } };
  const anims = document.getAnimations ? document.getAnimations().filter(short) : [];
  const done = () => (frames ? requestAnimationFrame(() => requestAnimationFrame(() => ok())) : ok());
  if (!anims.length) { done(); return; }
  Promise.race([Promise.all(anims.map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 700))]).then(done);
});
async function freshFrame(page, steps = 16) {
  await advance(page, steps);
  await page.evaluate(settleDom, true);
}
// Vor knöpfe/klick: Fenster, die gerade einblenden (Deckkraft 0 → 1), erst fertig werden lassen – sonst gelten ihre Knöpfe als unsichtbar
const settle = (page) => page.evaluate(settleDom, false);
async function shot(S, name) {
  await freshFrame(S.page);
  const f = join(S.dir, `${String(++S.shotN).padStart(3, '0')}-${fname(name)}.png`);
  await S.page.screenshot({ path: f });
  return rel(f);
}
// Fadenkreuz-Hinweis (#prompt) und Ziel unter dem Fadenkreuz (world.aim) – fehlen im Spielzustand (render_game_to_text)
const readHud = (page) => page.evaluate(() => {
  const el = document.getElementById('prompt');
  const vis = !!el && !el.classList.contains('hidden') && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).display !== 'none';
  const a = window.__hw?.world?.aim; let aim = null;
  if (a) aim = a.prop ? (a.prop.label || a.prop.action || 'Gegenstand') : a.letter ? `Brief (${a.letter})` : a.loose ? `Teil (${a.loose})` : a.uid != null ? `Gerät ${a.uid}` : Object.keys(a).filter((k) => k !== 'dist').join('/') || 'etwas';
  return { prompt: vis ? el.innerText.replace(/\s+/g, ' ').trim().slice(0, 100) : '', aim };
}).catch(() => null);
const setPose = (page, yaw, pitch) => page.evaluate(([y, p]) => { const pl = window.__hw.world.player; if (y !== null) pl.yaw = y; if (p !== null) pl.pitch = Math.max(-1.45, Math.min(1.45, p)); }, [yaw, pitch]);
const getPose = (page) => page.evaluate(() => { const pl = window.__hw.world.player; return [pl.yaw, pl.pitch]; });
const RAD = Math.PI / 180;

async function rundum(S, name) {
  const page = S.page, [yaw0, pitch0] = await getPose(page);
  const views = [['vorne', 0, -8], ['rechts', -90, -8], ['hinten', 180, -8], ['links', 90, -8], ['Boden', 0, -68], ['Decke', 0, 62]];
  const tiles = [];
  for (const [label, dy, pitch] of views) {
    await setPose(page, yaw0 + dy * RAD, pitch * RAD); await freshFrame(page, 50);
    tiles.push([label, (await page.screenshot({ type: 'jpeg', quality: 80 })).toString('base64')]);
  }
  await setPose(page, yaw0, pitch0); await freshFrame(page);
  const vp = page.viewportSize(), tw = 640, th = Math.round((tw * vp.height) / vp.width);
  const sheet = await S.browser.newContext({ viewport: { width: tw * 3, height: th * 2 }, deviceScaleFactor: 1 });
  try {
    const sp = await sheet.newPage();
    await sp.setContent(`<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(3,${tw}px);grid-auto-rows:${th}px">${tiles.map(([l, b]) => `<div style="position:relative"><img src="data:image/jpeg;base64,${b}" style="width:${tw}px;height:${th}px;display:block"><span style="position:absolute;left:6px;top:6px;background:rgba(0,0,0,.72);color:#fff;font:bold 16px sans-serif;padding:2px 8px;border-radius:4px">${l}</span></div>`).join('')}</body>`);
    const f = join(S.dir, `${String(++S.shotN).padStart(3, '0')}-${fname(name || 'rundum')}.png`);
    await sp.screenshot({ path: f });
    return rel(f);
  } finally { await sheet.close(); }
}

// Alles Klickbare auf der Seite (läuft im Browser). Klickbar = Knopf, Link, Eingabe, Element mit data-act/-diff/… oder mit
// Hand-Cursor (Zeilen, Kacheln mit addEventListener). Container, die selbst klickbare Dinge enthalten (z. B. der PC-Browser mit
// data-tab), zählen nicht – sonst verschwinden ihre Knöpfe (so fehlte der große Verkaufen-Knopf der Börse in „knöpfe“).
// want: Text gesucht → Treffer nach Güte sortiert (genau > Anfang > Wort > Teil; frei vor verdeckt), der beste bekommt data-hwziel.
function scanClickables(want) {
  const CTRL = 'button, [role=button], [role=tab], [role=menuitem], [role=checkbox], [role=switch], a[href], input:not([type=hidden]), select, textarea, summary, label';
  const MARK = `${CTRL}, [data-act], [data-diff], [data-tab], [data-a], [onclick], .btn`;
  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const vis = (el) => {
    if (el.checkVisibility && !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    const r = el.getBoundingClientRect();
    return r.width >= 3 && r.height >= 3 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
  };
  const pointer = (el) => { try { return getComputedStyle(el).cursor === 'pointer'; } catch (e) { return false; } };
  document.querySelectorAll('[data-hwziel]').forEach((e) => e.removeAttribute('data-hwziel'));
  const set = new Set(document.querySelectorAll(MARK));
  for (const el of document.body.querySelectorAll('*')) if (!set.has(el) && pointer(el) && !(el.parentElement && pointer(el.parentElement))) set.add(el); // äußerstes Element mit Hand-Cursor
  let cand = [...set].filter(vis);
  const real = (el) => el.matches(CTRL);
  const drop = new Set();
  for (const a of cand) for (const b of cand) {
    if (a === b || !a.contains(b)) continue;
    if (real(a)) drop.add(b); // Knopf im Knopf nur einmal (der äußere echte Knopf zählt)
    else drop.add(a); // Container mit Knöpfen drin: die Knöpfe zählen
  }
  cand = cand.filter((el) => !drop.has(el)).sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)); // Dokument-Reihenfolge
  const SKIP = '.key, kbd, .bdg, .badge';
  const label = (el) => { // sichtbarer Text ohne Tasten-Kästchen und Zähler („Fähigkeiten“ statt „FähigkeitenT 2“)
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) return norm(el.value || el.placeholder || el.getAttribute('aria-label') || el.title);
    const out = [], tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      const p = n.parentElement; if (!p || !n.nodeValue.trim()) continue;
      const k = p.closest(SKIP); if (k && el.contains(k) && k !== el) continue;
      if (p.checkVisibility && !p.checkVisibility({ checkVisibilityCSS: true })) continue;
      out.push(n.nodeValue);
    }
    return norm(out.join(' ')) || norm(el.getAttribute('aria-label') || el.title);
  };
  const keyOf = (el) => norm([...el.querySelectorAll('.key, kbd')].filter((x) => !x.checkVisibility || x.checkVisibility({ checkVisibilityCSS: true })).map((x) => x.textContent).join(' ')); // nur sichtbare Tasten-Kästchen
  const selOf = (el) => {
    const d = el.dataset;
    if (el.id) return `#${el.id}`;
    if (d.diff) return `[data-diff="${d.diff}"]`; if (d.act) return `[data-act="${d.act}"]`; if (d.tab && real(el)) return `[data-tab="${d.tab}"]`; if (d.a) return `[data-a="${d.a}"]`;
    const clsOf = (e) => [...e.classList].filter((c) => /^[a-z][\w-]*$/i.test(c) && !/^(on|hover|active|learn|hidden|sel|dis)$/.test(c)).slice(0, 2);
    const cls = clsOf(el), tag = el.tagName.toLowerCase();
    if (cls.length) return tag + cls.map((c) => '.' + c).join('');
    const par = el.parentElement; if (!par) return tag; // ohne Klasse: über den Eltern-Knoten, damit gleichnamige Knöpfe unterscheidbar sind
    const pc = clsOf(par), ps = par.id ? `#${par.id}` : par.tagName.toLowerCase() + (pc[0] ? '.' + pc[0] : '');
    return `${ps} > ${tag}:nth-child(${[...par.children].indexOf(el) + 1})`;
  };
  const info = (el) => {
    const r = el.getBoundingClientRect(), cx = Math.round(r.left + r.width / 2), cy = Math.round(r.top + r.height / 2), top = document.elementFromPoint(cx, cy);
    const covered = !!top && !el.contains(top) && !top.contains(el);
    const by = covered ? (top.id ? `#${top.id}` : top.tagName.toLowerCase() + (top.classList[0] ? '.' + top.classList[0] : '')) : '';
    const t = label(el);
    return { el, txt: t.slice(0, 60), full: t, key: keyOf(el), sel: selOf(el), cx, cy, covered, by, off: !!el.disabled || el.getAttribute('aria-disabled') === 'true', tag: el.tagName.toLowerCase() };
  };
  if (!want) return { list: cand.slice(0, 160).map(info).map(({ el, full, ...x }) => x), more: Math.max(0, cand.length - 160) };
  const w = norm(want).toLowerCase(), esc = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const grade = (t) => { const s = t.toLowerCase(); if (!s) return 9; if (s === w) return 0; if (s.startsWith(w)) return 1; if (new RegExp(`(^|[^\\p{L}\\p{N}])${esc}($|[^\\p{L}\\p{N}])`, 'u').test(s)) return 2; if (s.includes(w)) return 3; return 9; };
  let hits = cand.map(info).map((x) => ({ ...x, g: Math.min(grade(x.full), grade(norm(x.el.getAttribute('aria-label') || x.el.title)) + 0.5) })).filter((x) => x.g < 9);
  let textOnly = false;
  if (!hits.length) { // kein Knopf mit dem Text: tiefstes sichtbares Element mit dem Text (wie früher getByText)
    textOnly = true;
    const all = [...document.body.querySelectorAll('*')].filter((el) => !/^(SCRIPT|STYLE|svg|path)$/i.test(el.tagName) && el.textContent.toLowerCase().includes(w) && vis(el) && norm(el.innerText).toLowerCase().includes(w));
    hits = all.filter((el) => ![...el.children].some((c) => all.includes(c))).map(info).map((x) => ({ ...x, g: grade(x.full) }));
  }
  hits.forEach((x, i) => { x.i = i; });
  hits.sort((a, b) => a.g - b.g || a.covered - b.covered || a.off - b.off || a.full.length - b.full.length || b.i - a.i); // Gleichstand: das spätere im Dokument (Fenster und Auswahlen hängen hinten)
  if (hits[0]) hits[0].el.setAttribute('data-hwziel', '1');
  return { textOnly, hits: hits.slice(0, 6).map(({ el, full, ...x }) => x), n: hits.length };
}
const clickables = async (page) => { await settle(page); return page.evaluate(scanClickables, null); };
const descr = (b) => `${b.txt ? `„${b.txt}“` : `(${b.tag} ohne Text)`}${b.key ? ` [${b.key}]` : ''} ${b.sel}`;

// Ziel für klick/hover: Selektor (#id, .klasse, button.x, text=…, css=…) direkt; sonst Text → bester klickbarer Treffer (scanClickables).
// Gibt Locator und eine Zeile fürs Protokoll zurück (bei mehreren Treffern: welcher genommen wurde und welche es noch gab).
async function target(page, arg) {
  const s = unquote(arg.trim());
  if (!s) throw new Error('Ziel fehlt (Text oder #selektor)');
  const isSel = /^[#.[]|^(text|role|css|xpath|internal:[a-z]+)=|>>|^[a-z]+[#.[]/.test(s);
  await settle(page);
  if (isSel) return { loc: page.locator(s).filter({ visible: true }).first(), note: '' };
  const r = await page.evaluate(scanClickables, s);
  if (!r.n) throw new Error(`nichts Sichtbares mit „${s}“ – „knöpfe“ zeigt, was da ist`);
  const b = r.hits[0], others = r.hits.slice(1).filter((x) => x.g <= Math.max(1, b.g));
  let note = `  → ${descr(b)} @${b.cx},${b.cy}${b.covered ? ` VERDECKT von ${b.by}` : ''}${b.off ? ' (aus)' : ''}${r.textOnly ? ' · kein Knopf, nur Text' : ''}`;
  if (others.length) note += `\n  (${r.n} Treffer; auch: ${others.slice(0, 3).map((x) => `${descr(x)}${x.covered ? ' verdeckt' : ''}`).join(' · ')} – genauer: klick <selektor>)`;
  return { loc: page.locator('[data-hwziel="1"]').first(), note };
}

const COMMANDS = {
  hilfe: async () => HELP,
  async neu(S, a) { const d = DIFF[(a[0] || 'normal').toLowerCase()]; if (!d) throw new Error(`Schwierigkeit „${a[0]}“ unbekannt`); await newGame(S.page, d); },
  async weiter(S) { await continueGame(S.page); },
  async neuladen(S) { await S.page.reload({ waitUntil: 'domcontentloaded' }); await boot(S.page, S.quality); },
  async geh(S, a) {
    const k = DIRS[(a[0] || '').toLowerCase()]; if (!k) throw new Error('Richtung: vor, zurück, links oder rechts');
    const run = a.slice(2).some((x) => /^renn/i.test(x));
    if (run) await S.page.keyboard.down('ShiftLeft');
    await S.page.keyboard.down(k); await advance(S.page, ms(a[1], 800)); await S.page.keyboard.up(k);
    if (run) await S.page.keyboard.up('ShiftLeft');
    await advance(S.page, 50);
  },
  async halte(S, a) {
    const keys = String(a[0] || '').split('+').filter(Boolean).map(keyCode); if (!keys.length) throw new Error('Taste fehlt');
    for (const k of keys) await S.page.keyboard.down(k);
    if (keys.includes('Escape')) await S.page.waitForTimeout(ms(a[1], 500)); // Esc halten: echte Zeit (Mausfang und Browser laufen in echter Zeit, nicht in Spielschritten)
    else await advance(S.page, ms(a[1], 500));
    for (const k of keys.reverse()) await S.page.keyboard.up(k);
    await advance(S.page, 50);
  },
  async dreh(S, a) {
    const [y, p] = await getPose(S.page);
    await setPose(S.page, y - ms(Math.abs(a[0] ?? NaN)) * Math.sign(Number(a[0])) * RAD, a[1] !== undefined ? p + Number(a[1]) * RAD : null);
    await advance(S.page, 50);
  },
  async schau(S, a) {
    const y = Number(a[0]); if (!Number.isFinite(y)) throw new Error('Richtung in Grad fehlt');
    await setPose(S.page, y * RAD, a[1] !== undefined ? Number(a[1]) * RAD : null); await advance(S.page, 50);
  },
  async ziehen(S, a) {
    const dx = Number(a[0]) || 0, dy = Number(a[1]) || 0, vp = S.page.viewportSize(), x = vp.width / 2, y = vp.height / 2, m = S.page.mouse;
    await m.move(x, y); await m.down();
    for (let i = 1; i <= 6; i++) await m.move(x + (dx * i) / 6, y + (dy * i) / 6);
    await m.up(); await advance(S.page, 50);
  },
  async taste(S, a) { if (!a.length) throw new Error('Taste fehlt'); for (const k of a) { await S.page.keyboard.down(keyCode(k)); await S.page.waitForTimeout(110); await S.page.keyboard.up(keyCode(k)); await advance(S.page, 60); } }, // wie ein Mensch: ~0,1 s gedrückt (ein sofortiges Loslassen verdeckt Fehler, die erst beim Loslassen kommen, z. B. Esc)
  async benutze(S) { await S.page.keyboard.press('KeyE'); await advance(S.page, 60); },
  async klick(S, a, rest) {
    const t = await target(S.page, rest);
    try { await t.loc.click({ timeout: 5000 }); }
    catch (e) { throw new Error(`„${unquote(rest)}“ nicht klickbar oder nicht gefunden – „knöpfe“ zeigt, was da ist (${String(e.message).split('\n')[0].slice(0, 120)})${t.note ? `\n${t.note}` : ''}`); }
    await advance(S.page, 100);
    return t.note;
  },
  async klickxy(S, a) { await S.page.mouse.click(Number(a[0]), Number(a[1])); await advance(S.page, 100); },
  async hover(S, a, rest) { const t = await target(S.page, rest); await t.loc.hover({ timeout: 5000 }); await S.page.waitForTimeout(400); await advance(S.page, 50); return t.note; },
  async tippe(S, a, rest) { await S.page.keyboard.type(unquote(rest), { delay: 15 }); await advance(S.page, 50); },
  async zeit(S, a) { await advance(S.page, ms(a[0], 1000)); },
  async warte(S, a) { await S.page.waitForTimeout(ms(a[0], 1000)); await advance(S.page, 16); },
  async tempo(S, a) { const n = Number(a[0]); if (!(n >= 0 && n <= 6)) throw new Error('Tempo 0–6'); await S.page.keyboard.press(`Digit${n}`); await advance(S.page, 60); },
  async bild(S, a, rest, out) { const f = await shot(S, rest || 'bild'); out.shots.push(f); },
  async rundum(S, a, rest, out) {
    const st = await readState(S.page);
    const f = await rundum(S, rest || 'rundum'); out.shots.push(f);
    if (st?.screen !== 'play' || st?.paused) return `  Hinweis: ${st?.paused ? 'Pause offen – das Bild steht still, erst „taste esc“' : `Bildschirm „${st?.screen}“ – ein Fenster/Menü verdeckt den Raum`}.`;
  },
  async knoepfe(S) {
    const { list, more } = await clickables(S.page);
    if (!list.length) return '  (nichts Klickbares sichtbar)';
    return list.map((b) => `  - ${descr(b)} @${b.cx},${b.cy}${b.covered ? ` VERDECKT von ${b.by}` : ''}${b.off ? ' (aus)' : ''}`).join('\n') + (more ? `\n  … und ${more} weitere` : '');
  },
  async text(S, a, rest) {
    const t = await S.page.evaluate((sel) => { const el = sel ? document.querySelector(sel) : document.body; return el ? el.innerText : null; }, unquote(rest) || null);
    if (t === null) throw new Error(`Kein Element „${rest}“`);
    const lines = t.split('\n').map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean).filter((s, i, arr) => s !== arr[i - 1]);
    const txt = lines.join('\n');
    return `  ${txt.slice(0, 3500).split('\n').join('\n  ')}${txt.length > 3500 ? '\n  … (gekürzt; „text #selektor“ für einen Teil)' : ''}`;
  },
  async zustand(S) { return `  ${JSON.stringify(await readState(S.page))}`; },
  async fehler(S) { return S.errors.length ? `  ${S.errors.join('\n  ')}` : '  (keine)'; },
  async fps(S) { return `  ${await measureFps(S.page, 2000)} Bilder/s (${process.env.PLAYTEST_GPU === '1' ? 'echte Grafikkarte, durch den Bildtakt begrenzt' : 'SwiftShader – nur zum Vergleichen'})`; },
  async groesse(S, a) { const w = Number(a[0]), h = Number(a[1]); if (!(w >= 320 && h >= 240)) throw new Error('größe <breite> <höhe>, mindestens 320 240'); await S.page.setViewportSize({ width: w, height: h }); await advance(S.page, 120); },
  async qualitaet(S, a) { const q = (a[0] || '').toLowerCase(); if (!['low', 'medium', 'high', 'ultra'].includes(q)) throw new Error('low, medium, high oder ultra'); S.quality = q; await S.page.evaluate((v) => { sessionStorage.setItem('hwTestQ', v); window.__hw.world.setQuality(v); }, q); await advance(S.page, 100); },
  async tage(S, a) {
    const n = Math.max(1, Math.min(3650, Math.round(Number(a[0]) || 1)));
    const t = await S.page.evaluate((k) => { const t0 = performance.now(); for (let i = 0; i < k; i++) window.__hw.game.advanceDay(); return performance.now() - t0; }, n);
    await advance(S.page, 1200);
    return `  ${n} Tag(e) vorgespult (Abkürzung, ${(t / n).toFixed(1)} ms je Tag)`;
  },
  async uhr(S, a) {
    const [h, m = 0] = String(a[0] || '').split(':').map(Number); if (!(h >= 0 && h < 24)) throw new Error('uhr <hh[:mm]>');
    await S.page.evaluate((f) => { const { game, world } = window.__hw; game.s.frac = f; world.visFrac = f; }, (h + m / 60) / 24);
    await advance(S.page, 300); return '  (Abkürzung)';
  },
  async geld(S, a) { const v = Number(a[0]); if (!Number.isFinite(v)) throw new Error('geld <betrag>'); await S.page.evaluate((x) => { window.__hw.game.s.cash = x; }, v); await advance(S.page, 1100); return '  (Abkürzung)'; },
  async standort(S, a) {
    const id = (a[0] || '').toLowerCase(); if (!SITES.includes(id)) throw new Error(`Standorte: ${SITES.join(', ')}`);
    const ok = await S.page.evaluate((fid) => { const { game, ui } = window.__hw; if (!game.s.unlocked.includes(fid)) { game.s.unlocked.push(fid); (game.s.since ||= {})[fid] = game.s.day; game.dayUpdate(true); } ui.switchSite(fid); return game.s.current === fid; }, id); // wie Game.unlockFacility: danach dayUpdate(true), sonst fehlt der Standort in game.summary (Sicherungskasten: „reading 'watt'“)
    await advance(S.page, 1500);
    if (!ok) throw new Error(`Wechsel nach ${id} hat nicht geklappt`);
    return '  (Abkürzung: freigeschaltet und hingewechselt, nicht erspielt)';
  },
  async js(S, a, rest) {
    if (!rest) throw new Error('js <code>');
    const body = /\breturn\b/.test(rest) ? rest : `return (${rest});`;
    const r = await S.page.evaluate(`(async () => { const hw = window.__hw, { game, world, ui } = hw; ${body} })().then((v) => { try { return JSON.stringify(v) ?? String(v); } catch (e) { return String(v); } })`);
    await advance(S.page, 16);
    return `  = ${String(r).slice(0, 3000)}`;
  },
};

async function runBatch(S, cmds) {
  const out = { ok: true, lines: [], shots: [] };
  for (const raw of cmds) {
    const m = raw.match(/^(\S+)\s*(.*)$/s); const word = m[1].toLowerCase(), rest = m[2].trim();
    const name = ALIAS[word] || word, fn = COMMANDS[name];
    if (!fn) { out.ok = false; out.lines.push(`✗ ${raw}: unbekannter Befehl („hilfe“ zeigt alle)`); break; }
    try {
      const r = await fn(S, rest ? rest.split(/\s+/) : [], rest, out);
      out.lines.push(`✓ ${raw}${r ? `\n${r}` : ''}`);
    } catch (e) {
      out.ok = false; out.lines.push(`✗ ${raw}: ${String(e.message || e).split('\n')[0]}`);
      try { out.shots.push(await shot(S, 'nach-fehler')); } catch (e2) { /* Bild ist Zugabe */ }
      break;
    }
  }
  out.state = await readState(S.page).catch(() => null);
  out.hud = await readHud(S.page);
  out.errors = S.errors.slice(S.errSeen); S.errSeen = S.errors.length;
  return out;
}

async function daemon(o) {
  const dir = dirOf(o.sitzung), info = infoFile(o.sitzung), log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
  mkdirSync(dir, { recursive: true });
  let server = null, browser = null, http = null;
  const shutdown = async (code = 0) => {
    rmSync(info, { force: true });
    try { await browser?.close(); } catch (e) { /* egal */ }
    server?.srv.close(); http?.close();
    log('beendet'); process.exit(code);
  };
  process.on('SIGTERM', () => shutdown(0)); process.on('SIGINT', () => shutdown(0));
  try {
    let url = o.url;
    if (!url) {
      const dist = join(dir, 'dist');
      if (!(o.noBuild && existsSync(join(dist, 'index.html')))) { log('baue das Spiel …'); build(dist, { quiet: true }); }
      server = await serve(dist); url = server.url;
    }
    const { chromium } = loadPlaywright();
    browser = await launch(chromium, { headed: o.headed });
    const ctx = await newContext(browser);
    const page = humanKeys(await ctx.newPage());
    page.setDefaultTimeout(15000);
    const S = { page, ctx, browser, dir, shotN: 0, quality: o.quality, errors: [], errSeen: 0 };
    watchErrors(page, (t) => S.errors.push(t));
    log('lade', url);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 180000 }); // geteilter, voller Rechner: Laden darf dauern
    await boot(page, o.quality);

    let idle = null; const touch = () => { clearTimeout(idle); idle = setTimeout(() => { log(`${IDLE_MIN} min ohne Befehl`); shutdown(0); }, IDLE_MIN * 60000); };
    let chain = Promise.resolve();
    http = createServer((req, res) => {
      touch();
      const send = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
      if (req.method === 'GET' && req.url === '/ping') return send(200, { ok: true });
      let body = ''; req.on('data', (d) => { body += d; });
      req.on('end', () => {
        if (req.url === '/stop') { send(200, { ok: true }); setTimeout(() => shutdown(0), 50); return; }
        if (req.url !== '/run') return send(404, { ok: false });
        let cmds = [];
        try { cmds = JSON.parse(body || '{}').cmds || []; } catch (e) { return send(400, { ok: false }); }
        chain = chain.then(async () => {
          log('>', cmds.join(' · '));
          const r = await runBatch(S, cmds).catch((e) => ({ ok: false, lines: [`✗ ${String(e.message || e).split('\n')[0]}`], shots: [], errors: [] }));
          send(200, r);
        });
      });
    });
    http.listen(0, '127.0.0.1', () => {
      writeFileSync(info, JSON.stringify({ ready: true, pid: process.pid, port: http.address().port, sitzung: o.sitzung, quality: o.quality, version: version(), url, started: new Date().toISOString(), dir: rel(dir) }, null, 1));
      log('bereit, Port', http.address().port); touch();
    });
  } catch (e) {
    log('FEHLER beim Start:', e.stack || e);
    await shutdown(1);
  }
}

const o = parseCli(process.argv.slice(2));
(o.daemon ? daemon(o) : client(o)).catch((e) => { console.error(String(e.message || e)); process.exit(1); });
