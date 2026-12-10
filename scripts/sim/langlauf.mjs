// HASHWERK – Langlauf-Simulation ohne Browser (Geld & Alltag, Balance)
//
// Lässt das Spiel über viele Spieljahre laufen, mit Spieler-Strategien, und sucht dabei nach Sackgassen,
// falschen Zahlen, doppelten Abbuchungen, Mahnungen trotz Bezahlung, hängenden Kapiteln, NaN und Ausnahmen.
//
// Aufruf (im Projektordner; npm run sim -- <optionen> geht genauso):
//   node scripts/sim/langlauf.mjs                                  nichts, vorsicht, zocker × normal, hard, easy bis 2024-12-31
//   node scripts/sim/langlauf.mjs --strat=vorsicht --diff=hard --bis=2018-12-31 --seed=3
//   node scripts/sim/langlauf.mjs --seeds=1,2,3 --out=./out --par=2    mehrere Zufalls-Seeds, 2 Läufe gleichzeitig
//   node scripts/sim/auswertung.mjs ./out                          Tabellen, Median/Spanne über Seeds, Funde
// Optionen:
//   --strat=a,b     nichts, nichtsohne, anfaenger, vorsicht, halter, zocker, hodler (siehe STRATS unten)
//   --diff=a,b      easy, normal, hard; Variante als Laufzeit-Patch: hard:elec=1.3:cash=600
//                   (setzt Felder von DIFFICULTY.<stufe> nur im Worker, das Repo bleibt unberührt)
//   --par=N         Läufe gleichzeitig (Standard: halbe Kernzahl – der Rechner wird geteilt)
//   --bis=JJJJ-MM-TT  Enddatum · --dump=2013-05-01,2017-08-01  Spielstand an diesen Tagen als .save.json ablegen
//   --quick         weniger Protokoll · --streng  auch P2-Funde setzen den Exit-Code · --trotzdem  trotz fehlgeschlagenem Rauchtest
//   --repo=/pfad    anderes Repo (Standard: ../../ vom Skript aus oder das aktuelle Verzeichnis)
// Ausgabe: je Lauf <out>/<strat>-<diff>-s<seed>.csv (monatlich) und .json (Funde, Kapitel, Kassenbuch, Kennzahlen); Tabelle auf der Konsole.
// Kennzahlen (JSON): cutDays/maxCutRun (Strom aus), cutCoinDays (Strom aus, obwohl Coins reichen), deadDays (ohne Ausweg), overDays (über dem
//   Dispo-Rahmen), maxBankRun (Bankgespräche in Serie), zeroDev (längste Phase ohne Gerät), stalls (Phasen > 3 Jahre ohne neues Ziel),
//   snap.fork (BTC am 2017-07-31), firsts (GPU bestellt/drin, erster Verkauf, zweiter PC, Keller), gaps (längste Lücken zwischen Hauptzielen).
// Detektoren (Funde mit P0–P3): Ausnahmen, NaN, doppelte Rechnungen, Rechnungsbilanz, Mahnung trotz Geld, Sackgasse (Strom aus ohne Ausweg),
//   „über 180 Tage ohne ein einziges Gerät“ (P1), „Kapitel über 3 Jahre ohne neues Ziel“ (P1 bei Netto ≤ 0, sonst P2), Kapitel-Wartezeit > 1 Jahr (P2),
//   Speichern/Laden ändert Werte, Ereignis doppelt/über Frist.
// Exit-Code: 0 = keine Funde P0/P1 (mit --streng: auch keine P2), 1 = Funde, 2 = Werkzeug kaputt (Rauchtest, Worker-Absturz).
// Rauchtest vor dem Start: Gibt es alle Spiel-Methoden und Daten-Exporte, die das Skript benutzt, und läuft ein Start mit 3 Tagen?
//   src/sim/game.js ändert sich oft – fehlt etwas, steht hier sofort, was (statt hunderter Ausnahmen in den Läufen).
// Jeder Lauf läuft in einem eigenen Worker (frischer Modulzustand: PLACEABLES, EVENTS …), parallel.
// Das Skript ändert nichts im Repo. Math.random ist pro Lauf mit dem Seed fest (Wiederholbarkeit).

import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath, pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const SELF = fileURLToPath(import.meta.url);
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); return m ? [m[1], m[2] ?? '1'] : [a, '1']; }));

function findRepo() {
  if (args.repo) return path.resolve(args.repo);
  for (const c of [path.resolve(path.dirname(SELF), '../..'), process.cwd()]) if (fs.existsSync(path.join(c, 'src/sim/game.js'))) return c;
  throw new Error('Repo nicht gefunden (--repo=…)');
}

// =====================================================================================================
// Hauptprozess: Läufe verteilen, Ergebnisse einsammeln, Tabelle drucken
// =====================================================================================================
const STRAT_NAMES = ['nichts', 'nichtsohne', 'anfaenger', 'vorsicht', 'halter', 'zocker', 'hodler'];
const safeName = (d) => String(d).replace(/[^\w.-]+/g, '_');
// Benutzte Spiel-Methoden aus dem eigenen Quelltext (Aufrufe auf g bzw. g2 und die Namen in wrap) – für den Rauchtest; Kommentare zählen nicht
function usedMethods() {
  const src = fs.readFileSync(SELF, 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/ \/\/ .*$/gm, ''), out = new Set();
  for (const m of src.matchAll(/\bg2?\.([A-Za-z_]\w*)\s*\(/g)) out.add(m[1]);
  for (const m of src.matchAll(/\bwrap\('(\w+)'/g)) out.add(m[1]);
  return [...out].sort();
}
async function smokeTest(repo) {
  const R = (p) => pathToFileURL(path.join(repo, p)).href, miss = [];
  globalThis.localStorage ||= { _d: {}, getItem(k) { return this._d[k] ?? null; }, setItem(k, v) { this._d[k] = String(v); }, removeItem(k) { delete this._d[k]; } };
  const need = { 'src/sim/game.js': ['Game'], 'src/sim/thermik.js': ['inletCell'], 'src/data/world.js': ['CHAPTERS', 'FACILITY', 'FACILITIES', 'DIFFICULTY'], 'src/data/events.js': ['EVENTS', 'EVENT'],
    'src/data/hardware.js': ['PLACEABLE', 'PART'], 'src/data/history.js': ['toDay'], 'src/data/coins.js': ['COINS'] };
  const mods = {};
  for (const [f, names] of Object.entries(need)) {
    try { mods[f] = await import(R(f)); } catch (e) { return [`${f} lädt nicht: ${String(e.message || e).split('\n')[0]}`]; }
    for (const n of names) if (mods[f][n] === undefined) miss.push(`Export ${n} in ${f}`);
  }
  if (miss.length) return miss;
  const g = new mods['src/sim/game.js'].Game();
  for (const m of usedMethods()) if (typeof g[m] !== 'function') miss.push(`Game.${m}()`);
  if (miss.length) return miss;
  try { // Start wie im Worker, dann 3 Tage
    g.newGame('normal'); g.startTutor(); g.readLetter('deniz'); g.readLetter('papa');
    for (const k of Object.keys(g.s.loose || {})) g.pickUp(k);
    for (const k of ['mobo', 'cpu', 'psu']) g.installLoose(1, k);
    if (!g.startMining(1)) miss.push('Start-PC lässt sich nicht einschalten');
    for (let i = 0; i < 3; i++) g.advanceDay();
    if (!Number.isFinite(g.netWorthFast()) || !(g.deviceCount() >= 1)) miss.push(`nach 3 Tagen: Vermögen ${g.netWorthFast()}, Geräte ${g.deviceCount()}`);
  } catch (e) { miss.push(`Start + 3 Tage: ${String(e.message || e).split('\n')[0]}`); }
  return miss;
}

if (isMainThread) {
  const repo = findRepo();
  const strats = (args.strat || 'nichts,vorsicht,zocker').split(',').filter(Boolean);
  const diffs = (args.diff || 'normal,hard,easy').split(',').filter(Boolean);
  const seeds = (args.seeds || args.seed || '1').split(',').map(Number).filter(Number.isFinite);
  const bis = args.bis || '2024-12-31';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(bis)) { console.error(`--bis=${bis}: Datum als JJJJ-MM-TT`); process.exit(2); }
  for (const st of strats) if (!STRAT_NAMES.includes(st)) { console.error(`Strategie unbekannt: ${st} (${STRAT_NAMES.join(', ')})`); process.exit(2); }
  for (const d of diffs) if (!/^((easy|normal|hard)(:[A-Za-z]\w*=-?[\d.]+)*)$/.test(d)) { console.error(`--diff ${d}: easy, normal, hard oder z. B. hard:elec=1.3:cash=600`); process.exit(2); }
  const smoke = await smokeTest(repo);
  if (smoke.length) {
    console.error(`Rauchtest: Das Spiel passt nicht mehr zum Skript (${repo}):\n  - ${smoke.join('\n  - ')}`);
    if (!args.trotzdem) { console.error('Skript anpassen (scripts/sim/langlauf.mjs) oder mit --trotzdem laufen lassen.'); process.exit(2); }
  } else console.error(`Rauchtest ok (${usedMethods().length} Spiel-Methoden, Start + 3 Tage).`);
  const out = path.resolve(args.out || path.join(path.dirname(SELF), 'out'));
  fs.mkdirSync(out, { recursive: true });
  const jobs = []; for (const st of strats) for (const d of diffs) for (const sd of seeds) jobs.push({ strat: st, diff: d, seed: sd, bis, out, repo, quick: !!args.quick, dump: args.dump || '' });
  const par = Math.max(1, Math.min(+args.par || Math.floor(os.cpus().length / 2) || 1, jobs.length));
  const results = []; let next = 0;
  const t0 = Date.now();
  await new Promise((resolve) => {
    let running = 0;
    const launch = () => {
      if (next >= jobs.length) { if (!running) resolve(); return; }
      const job = jobs[next++]; running++;
      const w = new Worker(SELF, { workerData: job });
      w.on('message', (m) => { if (m.type === 'log') process.stderr.write(`[${job.strat}/${job.diff}/s${job.seed}] ${m.text}\n`); else if (m.type === 'done') results.push(m.res); });
      w.on('error', (e) => { results.push({ job, crash: String(e?.stack || e) }); });
      w.on('exit', (code) => { if (code !== 0 && !results.some((r) => r.job === job || (r.job?.strat === job.strat && r.job?.diff === job.diff && r.job?.seed === job.seed))) results.push({ job, crash: `Worker endete mit Code ${code}` }); running--; launch(); });
    };
    for (let i = 0; i < par; i++) launch();
  });
  results.sort((a, b) => (a.job.strat + a.job.diff + a.job.seed).localeCompare(b.job.strat + b.job.diff + b.job.seed));
  // ---- Konsole: Kapitel-Tabelle und Funde ----
  const pad = (s, n) => String(s ?? '').padEnd(n).slice(0, n);
  console.log(`\nLanglauf bis ${bis} · ${results.length} Läufe · ${par} gleichzeitig · ${((Date.now() - t0) / 1000).toFixed(1)} s\n`);
  console.log(pad('Lauf', 22) + ['Keller K2', 'Werkst. K3', 'Halle K4', 'RZ K5', 'Fjord K6', 'Sieg'].map((x) => pad(x, 11)).join('') + pad('Ende: Kap/Bar/BTC/Vermögen', 44) + pad('Strom aus', 10) + pad('0 Geräte', 9) + 'Stillstand (T)');
  for (const r of results) {
    if (r.crash) { console.log(pad(`${r.job.strat}/${r.job.diff}/s${r.job.seed}`, 22) + 'ABSTURZ: ' + r.crash.split('\n')[0]); continue; }
    const ch = { ...r.chapters, 6: r.wonDay }; const cell = (i) => pad(ch[i] || '–', 11);
    console.log(pad(`${r.job.strat}/${r.job.diff}/s${r.job.seed}`, 22) + [1, 2, 3, 4, 5, 6].map(cell).join('') + pad(`${r.end.chapter} / ${r.end.cash} / ${r.end.btc} / ${r.end.nw}`, 44) + pad(r.cutDays, 10) + pad(r.zeroDev?.max ?? '?', 9) + (r.stallMax ?? '?'));
  }
  console.log('\nFunde (zusammengefasst über alle Läufe):');
  const agg = new Map();
  for (const r of results) for (const f of r.findings || []) { const k = f.typ + '|' + f.msg; const a = agg.get(k) || { ...f, runs: [], n: 0 }; a.runs.push(`${r.job.strat}/${r.job.diff}`); a.n += f.n; agg.set(k, a); }
  for (const a of [...agg.values()].sort((x, y) => x.prio.localeCompare(y.prio) || y.n - x.n)) console.log(`  [${a.prio}] ${a.typ}: ${a.msg} · ${a.n}× · erstes ${a.first} (${[...new Set(a.runs)].join(', ')})`);
  fs.writeFileSync(path.join(out, 'alle.json'), JSON.stringify(results, null, 1));
  const relOut = path.relative(process.cwd(), out);
  console.log(`\nDetails: ${out} · Auswertung: node scripts/sim/auswertung.mjs ${!relOut ? '.' : relOut.startsWith('..') ? out : relOut}`);
  // Exit-Code: Werkzeug kaputt (2) vor Funden (1)
  const hard = new Set(args.streng ? ['P0', 'P1', 'P2'] : ['P0', 'P1']);
  const crashes = results.filter((r) => r.crash).length, hits = [...agg.values()].filter((a) => hard.has(a.prio));
  if (crashes) { console.log(`\n✗ ${crashes} Lauf/Läufe abgestürzt (Exit 2)`); process.exit(2); }
  if (hits.length) { console.log(`\n✗ ${hits.length} Fund(e) ${[...hard].join('/')} (Exit 1)`); process.exit(1); }
  console.log(`\n✓ keine Funde ${[...hard].join('/')}`);
  process.exit(0);
}

// =====================================================================================================
// Worker: ein Lauf
// =====================================================================================================
const job = workerData;
const log = (text) => parentPort.postMessage({ type: 'log', text });

// ---- Zufall fest (mulberry32) ----
let seedState = (job.seed * 2654435761) >>> 0 || 1;
Math.random = () => { seedState = (seedState + 0x6D2B79F5) >>> 0; let t = seedState; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// ---- Browser-Stubs ----
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] ?? null; }, setItem(k, v) { this._d[k] = String(v); }, removeItem(k) { delete this._d[k]; } };

const R = (p) => pathToFileURL(path.join(job.repo, p)).href;
const { Game } = await import(R('src/sim/game.js'));
const { inletCell } = await import(R('src/sim/thermik.js'));
const { CHAPTERS, FACILITY, FACILITIES, DIFFICULTY } = await import(R('src/data/world.js'));
const { EVENTS, EVENT } = await import(R('src/data/events.js'));
const { PLACEABLE, PART } = await import(R('src/data/hardware.js'));
const { toDay } = await import(R('src/data/history.js'));
const { COINS } = await import(R('src/data/coins.js'));

const iso = (d) => new Date(d * 864e5).toISOString().slice(0, 10);
const r0 = (v) => Math.round(v);
const BIS = toDay(job.bis);

// ---------------------------------------------------------------- Funde
const findings = new Map();
function find(prio, typ, msg, extra = {}) { // extra.at: Datum des Funds, wenn er erst später gemeldet wird (Stillstände)
  const k = typ + '|' + msg; const f = findings.get(k), d = extra.at || iso(g?.s?.day || 0);
  if (f) { f.n++; f.last = d; return; }
  findings.set(k, { prio, typ, msg, n: 1, first: d, last: d, ...extra });
}

// ---------------------------------------------------------------- Spiel aufsetzen
const g = new Game();
const toasts = []; g.on('toast', (t, kind) => { toasts.push({ d: g.s.day, t: String(t).replace(/<[^>]+>/g, ''), kind }); });
// Varianten (nur zur Messung, Laufzeit-Patch im Worker, Repo bleibt unberührt):
// stufe:feld=wert:… setzt Felder von DIFFICULTY.<stufe>, z. B. hard:elec=1.3:cash=600
const [baseDiff, ...patch] = String(job.diff).split(':');
if (!DIFFICULTY[baseDiff]) throw new Error('Schwierigkeit unbekannt: ' + baseDiff);
for (const kv of patch) { const [k, v] = kv.split('='); if (!(k in DIFFICULTY[baseDiff])) log(`Hinweis: DIFFICULTY.${baseDiff}.${k} gibt es nicht (wird neu gesetzt)`); DIFFICULTY[baseDiff][k] = Number(v); }
g.newGame(baseDiff); g.startTutor();

// ---- Kassenbuch: jede Änderung von s.cash mit aufrufender Funktion ----
let ctx = 'start';
const ledger = {}; // key → { plus, minus, n }
const ledgerMonth = {}; // 'YYYY-MM' → { key: delta }
function caller() {
  const st = new Error().stack.split('\n').slice(3); // 0 Error, 1 caller(), 2 setter
  for (const l of st) {
    if (l.includes('langlauf.mjs')) continue;
    const m = /at (?:(\S+) )?\(?(?:.*\/)?([^/]+\.(?:m?js)):(\d+):\d+\)?/.exec(l);
    if (m) return `${(m[1] || '?').replace(/^(Game|Object)\./, '')}@${m[2]}:${m[3]}`;
  }
  return '?';
}
function installLedger(s) {
  let cash = s.cash;
  Object.defineProperty(s, 'cash', {
    enumerable: true, configurable: true,
    get() { return cash; },
    set(v) {
      const d = v - cash;
      if (typeof v !== 'number' || Number.isNaN(v)) find('P1', 'NaN', `s.cash wird ${v} gesetzt`, { where: caller() });
      if (d !== 0 && Number.isFinite(d)) {
        const k = `${ctx} → ${caller()}`; const L = (ledger[k] ||= { plus: 0, minus: 0, n: 0 }); if (d > 0) L.plus += d; else L.minus += d; L.n++;
        const mk = iso(s.day).slice(0, 7); const M = (ledgerMonth[mk] ||= {}); M[k] = (M[k] || 0) + d;
      }
      cash = v;
    },
  });
}
installLedger(g.s);

// ---- Beobachter (Instanz-Wrapper) ----
const evLog = []; // {d, id, key}
const billLog = []; // {d, m, total, st}
const stageLog = []; // {d, stage, owed, cash}
let billedTotal = 0, paidBills = 0, papaPaid = 0, forgiven = 0;
const wrap = (name, fn) => { const orig = g[name].bind(g); g[name] = (...a) => fn(orig, ...a); };
wrap('openEvent', (orig, e, key) => {
  const r = orig(e, key); evLog.push({ d: g.s.day, id: e.id, key });
  if (e.id === 'mahnung' && !g.s.bills?.open) find('P1', 'Mahnung', 'Mahnungs-Ereignis öffnet ohne offene Rechnung');
  return r;
});
const billMonths = new Set();
wrap('issueBill', (orig, D) => {
  const b = orig(D);
  if (b) {
    if (billMonths.has(b.m)) find('P1', 'Doppelt', `Monatsabrechnung ${b.m} zweimal gebucht`);
    billMonths.add(b.m); billLog.push({ d: g.s.day, m: b.m, total: b.total, st: b.st });
    const sum = Math.round((b.items.reduce((a, it) => a + it.rent + it.elec, 0) + Object.values(b.other).reduce((a, v) => a + v, 0)) * 100) / 100;
    if (Math.abs(sum - b.total) > 0.02) find('P1', 'Rechnung', `Summe der Posten ${sum} ≠ total ${b.total} (${b.m})`);
    if (b.total > 0) billedTotal += b.total;
  }
  return b;
});
wrap('chargeBill', (orig, bill) => { const c0 = g.s.cash; const r = orig(bill); if (r) paidBills += c0 - g.s.cash; return r; });
wrap('payOpen', (orig) => { const o = g.s.bills.open; const amt = o.amt + o.fee; const r = orig(); paidBills += amt; return r; });
wrap('papaHelp', (orig) => { const amt = g.owed(); const r = orig(); if (r) papaPaid += amt; return r; });
wrap('bankInsolvency', (orig) => { forgiven += g.s.bills?.open ? g.s.bills.open.amt : 0; find('P2', 'Insolvenz', 'Insolvenz angemeldet'); return orig(); });
wrap('billsDay', (orig, day) => {
  const o0 = g.s.bills?.open, st0 = o0?.stage, payable = o0 ? g.billPayable(o0.amt + o0.fee) : false;
  const r = orig(day); const o1 = g.s.bills?.open;
  if (o0 && o1 && o1 === o0 && o1.stage > st0) { stageLog.push({ d: g.s.day, stage: o1.stage, owed: r0(o1.amt + o1.fee), cash: r0(g.s.cash) }); if (payable) find('P1', 'Mahnung', 'Mahnstufe steigt, obwohl das Konto reicht'); }
  return r;
});

// ---------------------------------------------------------------- Strategie-Bausteine
const S = () => g.s;
const has = (f) => g.has(f);
const ROBI_LEARN = ['linux', 'riser', 'image', 'robo_usb', 'loeten', 'stecken', 'wartung', 'robo_steck', 'hashboard', 'fpga'];
const recentTrips = [];
g.on('incident', (e) => {
  if (e.kind !== 'breaker') return;
  recentTrips.push(e); if (recentTrips.length > 3) recentTrips.shift();
});
function buyGuard() {
  const d = PLACEABLE.lastwaechter, s = S();
  if (recentTrips.length < 3 || recentTrips[0].day < s.day - 30) return;
  const count = id => recentTrips.filter(e => e.fac === id).length;
  const sites = sitesByTier().filter(id => !s.fac[id].lastw && g.placeableAllowed(d, id));
  const id = sites.sort((a, b) => count(b) - count(a))[0];
  if (!id) return;
  if (!g.knows(d.skill) && g.skillWays(d.skill)[0]?.ok) g.startLearn(d.skill);
  if (!g.knows(d.skill) || !g.canAfford(g.itemPrice(d))) return;
  const sp = g.freeSpot(id, d);
  if (sp && g.addObject(id, d.id, sp.x, sp.z, sp.rot)) {
    firsts.lastwaechter ??= iso(s.day);
    recentTrips.length = 0;
  }
}
const liveSites = () => g.liveSites().filter((id) => !S().fac[id].mothball);
const newest = () => liveSites().reduce((a, id) => (FACILITY[id].tier > FACILITY[a].tier ? id : a), liveSites()[0]);
const sitesByTier = () => [...liveSites()].sort((a, b) => FACILITY[b].tier - FACILITY[a].tier);
const coinsEx = () => COINS.reduce((a, c) => a + (S().wallet[c.id].ex || 0) * g.price(c.id), 0);
const btcAll = () => S().wallet.BTC.ex + S().wallet.BTC.cold;
let buys = 0; const buyLog = [];

function siteFor(def) { for (const id of sitesByTier()) if (g.placeableAllowed(def, id) && g.slotOk(id, def) && g.freeSpot(id, def)) return id; return null; }
function placeAt(id, def) { return g.freeSpot(id, def); }

// Am überlasteten Kreis den Stecker umlegen, der die Lastspitze am stärksten senkt.
function distributeLoad(id) {
  const objects = g.facObjects(id);
  for (let moves = 0; moves < objects.length; moves++) {
    const sm = g.summary[id];
    let best, gain = 0;
    for (const o of objects) {
      const a = sm.per.get(o.uid), from = sm.circuits[a.ck];
      if (from.r <= 1.13 || !a.watt) continue;
      const zone = g.circuitOf({ x: o.x }, id);
      for (const to of sm.circuits) {
        if (to.i === from.i || Math.abs(to.i - zone) > 1) continue;
        const relief = from.watt - Math.max(from.watt - a.watt, to.watt + a.watt);
        if (relief > gain + 1) { best = { uid: o.uid, ck: to.i }; gain = relief; }
      }
    }
    if (!best || !g.plugInto(best.uid, best.ck)) break;
  }
}

// Täglich, alle aktiven Spieler: Pakete holen, Bestand aufstellen, Bausätze einbauen, Karten aus dem Lager einsetzen, System, Reparaturen, Fähigkeiten
function housekeeping(opt = {}) {
  ctx = 'pflege';
  for (const p of [...(S().parcels || [])]) g.pickupParcel(p.id);
  for (const e of [...(S().unpacked || [])]) {
    const def = PLACEABLE[e.type]; if (!def) continue;
    const id = def.kind === 'robot' ? (liveSites().find((x) => FACILITY[x].tier >= 3) || null) : siteFor(def) || (g.slotKind(def) ? null : newest());
    if (!id) continue; const sp = placeAt(id, def); if (!sp) continue;
    g.placeStock(e.sid, id, sp.x, sp.z, sp.rot || 0);
  }
  for (const id of liveSites()) g.assembleAll(id);
  // Karten (und Netzteile) aus dem Lager in Rigs mit freien Plätzen
  for (const id of liveSites()) for (const o of S().fac[id].objects) {
    if (!o.parts || PLACEABLE[o.type].kind !== 'rig' || !o.parts.mobo) continue;
    for (const b of g.bagList('gpu')) {
      let guard = 4;
      while (guard-- > 0 && g.bagN(b.id) > 0 && o.parts.gpus.length < g.rigGpuCap(o)) {
        if (g.installWhy(o, b.id) === '') { g.installPart(o.uid, b.id); continue; }
        const w = g.wattAfter(o, b.id), psu = g.bagList('psu').find((p) => p.part.cap * g.psuCount(o) >= w && g.bagN(p.id) >= g.psuCount(o));
        if (psu && g.installWhy(o, psu.id) === '') { g.installPart(o.uid, psu.id); continue; }
        break;
      }
    }
  }
  // Betriebssystem
  for (const id of liveSites()) {
    if (g.knows('image')) g.osImageAll(id);
    for (const o of S().fac[id].objects) if (g.osNeed(o)) { if (g.knows('linux')) g.osInstall(o.uid, 'linux'); else if (!opt.noBuy && g.canAfford(g.osPrice('win'))) g.osInstall(o.uid, 'win'); }
  }
  // Heiße Geräte an einen kühleren Platz tragen, schleifende Lüfter tauschen und Defekte reparieren.
  if (!opt.noRepair) for (const id of liveSites()) for (const o of [...S().fac[id].objects]) {
    if (o.hotOff && !g.isFirstPc(o)) {
      const field = g.thermalField(id), pos = g.freeSpot(id, PLACEABLE[o.type]);
      if (pos && field.dT[inletCell(field, { type: o.type, ...pos })] < field.dT[inletCell(field, o)] - 0.1) {
        Object.assign(o, pos); delete o.ck; g.dayUpdate(true);
      }
    }
    if (o.hp > 0 && o.hp < 40 && !o.broken) {
      if (g.skillWays('lueftertausch')[0]?.ok) g.startLearn('lueftertausch');
      if (g.knows('lueftertausch')) g.replaceFan(o.uid, { ok: true });
      else if (g.canAfford(g.repairCost(o) + (opt.reserve || 0))) g.repair(o.uid);
    }
    const broken = o.broken || o.items?.some((it) => it.b); if (!broken) continue;
    if (g.repairSelfOk(o)) { if (g.canAfford(g.repairSelfCost(o, true))) g.repairSelf(o.uid, { ok: true, routine: g.repairRoutineOk(o) }); }
    else if (g.canAfford(g.repairCost(o) + (opt.reserve || 0))) g.repair(o.uid);
  }
  // Fähigkeiten mit Punkten
  for (const id of ROBI_LEARN) if (g.skillWays(id)[0]?.ok) g.startLearn(id);
}

// Bestes Angebot: neue Karte in vorhandenen Rig, neuer Bausatz-Rig, Miner (frei, ins Regal oder als neues Regal). roi = Tage bis bezahlt
function options(budget) {
  const s = S(), out = [], day = s.day;
  if (!has('build')) return out;
  const pm = g.parcelMode();
  const elecOf = (id) => g.elecPrice(id, day, true);
  // A: Karte in vorhandenen Rig
  for (const id of liveSites()) for (const o of s.fac[id].objects) {
    if (!o.parts || PLACEABLE[o.type].kind !== 'rig' || !o.parts.mobo || o.broken || o.parts.gpus.length >= g.rigGpuCap(o)) continue;
    if (pendingFor(o.uid)) continue;
    for (const gp of g.partList('gpu')) {
      const pl = g.buyPlan(o, gp.id); if (!pl || pl.why || pl.total > budget) continue;
      const c = g.bestCoin(gp.hash, gp.vram); if (!c) continue;
      const net = g.revenueFor(gp.hash, c, gp.vram) - (gp.watt / 1000) * 24 * elecOf(id); if (!(net > 0)) continue;
      out.push({ k: 'gpu', uid: o.uid, id: gp.id, cost: pl.total, net, roi: pl.total / net, fac: id, name: gp.name });
    }
  }
  // B: neuer Rig als Bausatz
  for (const type of ['tower', 'crate', 'frame6', 'frame8', 'frame12']) {
    const def = PLACEABLE[type]; if (!def || !g.available(def) || g.skillLock(def)) continue;
    const id = pm ? (g.orderRoomOk(def) ? sitesByTier().find((x) => g.placeableAllowed(def, x)) : null) : siteFor(def); if (!id) continue;
    const cfg = g.readyRig(type, id, budget, false); if (!cfg || !cfg.ok || !(cfg.net > 0) || cfg.n < 1) continue;
    const osC = g.knows('linux') ? 0 : g.osPrice('win'), cost = cfg.price + osC; if (cost > budget) continue;
    out.push({ k: 'rig', type, cfg, cost, net: cfg.net, roi: cost / cfg.net, fac: id, name: `${def.name} (${cfg.n}× ${PART[cfg.gpu].name})` });
  }
  // C/D/E: Miner
  for (const id of sitesByTier()) {
    for (const d of g.shopList('asic', id)) {
      if (g.skillLock(d) || g.stockLeft(d) < 1 || d.hydro) continue;
      const v = g.devOffer(d, id); if (!(v.net > 0) || v.price > budget) continue;
      const holder = s.fac[id].objects.find((o) => o.items && PLACEABLE[o.type].kind === 'holder' && o.items.length + (pm ? g.pendingHolder(o.uid) : 0) < PLACEABLE[o.type].slots && g.placeableAllowed(d, id));
      if (holder) { out.push({ k: 'hold', uid: holder.uid, id: d.id, cost: v.price, net: v.net, roi: v.price / v.net, fac: id, name: d.name }); continue; }
      const shelf = PLACEABLE[id === 'halle' || FACILITY[id].tier >= 3 ? 'rack' : 'shelf'];
      const slotFree = pm ? g.orderRoomOk(d) : g.slotOk(id, d) && !!g.freeSpot(id, d);
      if (!slotFree) continue;
      if (g.placeableAllowed(shelf, id) && g.available(shelf) && budget >= g.itemPrice(shelf) + v.price) out.push({ k: 'shelf', type: shelf.id, cost: g.itemPrice(shelf) + v.price, net: v.net * 1.0001, roi: (g.itemPrice(shelf) + v.price) / v.net, fac: id, name: `${shelf.name} + ${d.name}`, dev: d.id });
      else out.push({ k: 'dev', id: d.id, cost: v.price, net: v.net, roi: v.price / v.net, fac: id, name: d.name });
    }
  }
  return out.sort((a, b) => a.roi - b.roi);
}
const pending = []; // {uid, gpu}
const pendingFor = (uid) => (S().orders || []).length && pending.some((p) => p.uid === uid && p.day >= S().day - 2);
function buy(o) {
  const s = S(), pm = g.parcelMode(); let ok = false; ctx = 'kauf';
  if (o.k === 'gpu') { if (pm) { ok = !!g.orderPlan(o.uid, o.id); if (ok) pending.push({ uid: o.uid, day: s.day }); } else ok = !!g.buyInstall(o.uid, o.id); }
  else if (o.k === 'rig') { if (pm) ok = !!g.orderBuild(o.cfg, o.fac, false); else { const sp = g.freeSpot(o.fac, PLACEABLE[o.type]); const ob = sp && g.placeBuild(o.cfg, o.fac, sp.x, sp.z, sp.rot || 0, false); if (ob) { g.assembleKit(ob.uid); ok = true; } } }
  else if (o.k === 'hold') ok = (pm ? g.orderHolder(o.uid, o.id, 1) : g.holderAdd(o.uid, o.id, 1)) > 0;
  else if (o.k === 'dev') { if (pm) ok = !!g.orderPlace(o.id); else { const sp = g.freeSpot(o.fac, PLACEABLE[o.id]); ok = !!(sp && g.addObject(o.fac, o.id, sp.x, sp.z, sp.rot || 0)); } }
  else if (o.k === 'shelf') { if (pm) ok = !!g.orderPlace(o.type); else { const sp = g.freeSpot(o.fac, PLACEABLE[o.type]); const sh = sp && g.addObject(o.fac, o.type, sp.x, sp.z, sp.rot || 0); if (sh) { g.holderAdd(sh.uid, o.dev, 1); ok = true; } } }
  if (ok) { buys++; if (buyLog.length < 400) buyLog.push(`${iso(s.day)} ${o.k} ${o.name} ${r0(o.cost)} $ (ROI ${r0(o.roi)} T)`); }
  return ok;
}
// Erneuern: ist ein Standort voll, fliegen unrentable Geräte raus (pausiert oder < 25 % des besten neuen Miners je Platz)
function devNet(id, o) {
  const a = g.summary?.[id]?.per?.get(o.uid); if (!a) return 0; if (a.status === 'idle') return 0;
  const rev = (a.units || []).reduce((x, u) => x + (u.rev || 0), 0); return rev - ((a.watt || 0) / 1000) * 24 * g.elecPrice(id, S().day, true);
}
function renew(maxN = 3, only = null) {
  let n = 0; ctx = 'erneuern';
  for (const id of sitesByTier()) {
    if (only && id !== only) continue;
    const f = S().fac[id]; if (!f || f.cut) continue;
    const anyDev = PLACEABLE.tower; if (g.slotsUsed(id) < g.slotsMax(id)) continue;
    let best = 0; for (const d of g.shopList('asic', id)) { if (g.skillLock(d) || g.stockLeft(d) < 1) continue; const v = g.devOffer(d, id); if (v.net > best) best = v.net; }
    const cand = f.objects.filter((o) => { const k = PLACEABLE[o.type].kind; return (k === 'rig' || k === 'device') && g.canSell(o) && !g.isFirstPc(o) && g.slotKind(PLACEABLE[o.type]); })
      .map((o) => ({ o, net: devNet(id, o) })).sort((a, b) => a.net - b.net);
    for (const c of cand) { if (n >= maxN) return n; if (c.net <= 0.01 || (best > 0 && c.net < best * 0.25)) { g.removeObject(c.o.uid); n++; } else break; }
  }
  return n;
}
// Kühlung, wenn ein Standort heiß läuft
function cool(budget) {
  for (const id of liveSites()) {
    const sm = g.summary[id]; if (!sm) continue;
    if (sm.temp < 36 && !g.facObjects(id).some((o) => o.hotOff || sm.per.get(o.uid)?.limit === 'heat')) continue;
    const list = g.shopList('cool', id).filter((d) => g.itemPrice(d) <= budget && g.placeableAllowed(d, id) && !g.skillLock(d) && d.cool > 0 && (!d.winOnly || g.freeSpot(id, d))).sort((a, b) => b.cool / g.itemPrice(b) - a.cool / g.itemPrice(a)); // Fensterabluft, Trockenkühler (Fähigkeiten): nur gelernt, mit Raumkühlung und freiem Fensterplatz
    const d = list[0]; if (!d) continue; ctx = 'kühlung';
    if (g.parcelMode()) { if (g.orderPlace(d.id)) return g.itemPrice(d); }
    else { const sp = g.freeSpot(id, d); if (sp && g.addObject(id, d.id, sp.x, sp.z, sp.rot || 0)) return g.itemPrice(d); }
  }
  return 0;
}
// Stromausbau, wenn die Volllast am Anschluss kratzt
function power(budget) {
  for (const id of liveSites()) {
    const f = S().fac[id], fd = FACILITY[id], next = fd.power[f.power + 1]; if (!next) continue;
    const c = g.facCap(id); if (c.watt < c.capW * 0.85 && !f.tripped) continue;
    const cost = g.powerCost(id); if (cost > budget || g.powerWaitUntil(id)) continue;
    ctx = 'strom'; if (g.upgradePower(id)) return cost;
  }
  return 0;
}
// Kapitel: Ziele mit Bezahlknopf, Standorte freischalten (und Geräte mitnehmen), Ausbauten für Ziele, Robi und Rack
function chapterCare(reserve, opt = {}) {
  const s = S(), ch = CHAPTERS[s.chapter]; ctx = 'kapitel';
  // Geld für ein Ziel: Bargeld über der Reserve, sonst (wenn erlaubt) Coins verkaufen
  const fund = (usd) => { if (g.canAfford(usd + reserve)) return true; if (opt.coins && s.cash + g.coinFunds() >= usd + reserve + 50) { sellEx(usd + reserve + 50 - s.cash); return g.canAfford(usd + reserve); } return false; };
  const open = (id) => !!ch && ch.goals.some((go) => go.id === id && !s.goals[go.id]);
  // Für ein vorgezogenes Ziel gilt wie beim Hardwarekauf die halbe Coin-Reserve.
  const nextGoal = ch?.goals.find((go) => !s.goals[go.id]);
  if (ch) for (const go of ch.goals) {
    if (s.goals[go.id] || !go.action) continue;
    const left = g.payLeft(go);
    const funds = s.cash + g.coinFunds() * (opt.coins && go !== nextGoal ? 0.5 : 1);
    if (opt.cashOnly ? g.canAfford(left + reserve) : g.canPayGoal(go) && funds - left >= reserve) g.goalAction(go);
  }
  for (const f of FACILITIES) if (g.canUnlock(f.id) && fund(f.cost)) { if (g.unlockFacility(f.id)) { s.current = f.id; if (opt.move) g.moveAll(f.id); } }
  if (s.unlocked.includes('keller') && !s.fac.keller.up?.nightmeter && g.canAfford(400 + reserve) && g.facInUse('keller')) g.buyUpgrade('keller', 'nightmeter');
  const pend = (t) => (s.unpacked || []).some((e) => e.type === t) || (s.orders || []).some((o) => o.type === t || o.id === t);
  const place = (fac, type) => { ctx = 'ziel'; if (g.parcelMode()) return g.orderPlace(type); const sp = g.freeSpot(fac, PLACEABLE[type]); return sp && g.addObject(fac, type, sp.x, sp.z, sp.rot || 0); };
  if (open('tech') && s.unlocked.includes('halle') && !g.robiIn('halle').length && g.knows('robo_usb') && !pend('robi') && fund(g.itemPrice(PLACEABLE.robi))) place('halle', 'robi');
  if (open('rack12') && s.unlocked.includes('halle')) {
    const racks = s.unlocked.flatMap((id) => s.fac[id].objects.filter((o) => o.type === 'rack').map((o) => ({ o, id }))).sort((a, b) => b.o.items.length - a.o.items.length);
    if (!racks.length) { if (!pend('rack') && fund(g.itemPrice(PLACEABLE.rack))) { if (!g.slotOk('halle', PLACEABLE.rack) || !g.freeSpot('halle', PLACEABLE.rack)) renew(2, 'halle'); place('halle', 'rack'); } }
    else if (racks[0].o.items.length < PLACEABLE.rack.slots) {
      const r = racks[0], devs = g.shopList('asic', r.id).filter((d) => !g.skillLock(d) && g.stockLeft(d) > 0 && !d.hydro).map((d) => ({ d, v: g.devOffer(d, r.id) }));
      const pick = devs.filter((x) => x.v.net > 0).sort((a, b) => a.v.roi - b.v.roi)[0] || devs.sort((a, b) => a.v.price - b.v.price)[0];
      if (pick && fund(pick.v.price)) { ctx = 'ziel'; if (g.parcelMode()) g.orderHolder(r.o.uid, pick.d.id, 1); else g.holderAdd(r.o.uid, pick.d.id, 1); }
    }
  }
}
// Rechnung offen: Coins verkaufen, sonst Papa, sonst Bank (Vorsichtiger)
function answer(pick) {
  const s = S(); let guard = 5;
  while (s.ev.open && guard-- > 0) {
    const o = s.ev.open, e = EVENT[o.id]; if (!e) { find('P1', 'Ereignis', `offenes Ereignis ${o.id} unbekannt`); s.ev.open = null; break; }
    const ch = g.evChoices(e).filter((c) => !c.hide);
    let i = pick(e, ch); if (i == null || !ch.some((c) => c.i === i && c.ok)) i = (typeof e.fallback === "function" ? e.fallback(g) : e.fallback) ?? (e.choices.length - 1);
    ctx = 'ereignis:' + e.id; g.chooseEvent(i, !ch.some((c) => c.i === i && c.ok));
    if (s.ev.open && s.ev.open.key === o.key) { find('P1', 'Ereignis', `Antwort ${i} auf ${o.id} schließt das Ereignis nicht`); g.chooseEvent((typeof e.fallback === "function" ? e.fallback(g) : e.fallback) ?? e.choices.length - 1, true); }
  }
}
const okIdx = (ch, i) => ch.some((c) => c.i === i && c.ok);
function sellEx(usd) { // Börsen-Coins für usd Dollar verkaufen (wertvollste zuerst)
  ctx = 'coins'; let need = usd, got = 0;
  for (const c of [...COINS].sort((a, b) => S().wallet[b.id].ex * g.price(b.id) - S().wallet[a.id].ex * g.price(a.id))) {
    const w = S().wallet[c.id], v = w.ex * g.price(c.id) * (1 - g.tradeFee()); if (need <= 0 || !(v > 0)) continue;
    got += g.sell(c.id, Math.min(1, need / v)); need = usd - got;
  }
  return got;
}

// ---------------------------------------------------------------- Strategien
const STRATS = {
  // (a) Nichtstuer: Start-PC, nie etwas kaufen. Ereignisse: immer die „Nichts tun“-Antwort. Rechnungen zahlt das Spiel selbst, wenn Bargeld da ist.
  nichts: {
    day() { answer((e) => (typeof e.fallback === "function" ? e.fallback(g) : e.fallback) ?? e.choices.length - 1); },
  },
  // (a2) Nichtstuer ohne Coins: wie (a), hat aber im Dezember 2010 alle Coins verkauft (Pizza) – prüft den Fall „nichts mehr zu verkaufen“
  nichtsohne: {
    day() { if (iso(S().day) === '2010-12-15') { ctx = 'coins'; for (const c of COINS) if (S().wallet[c.id].ex > 0) g.sell(c.id, 1); } answer((e) => (typeof e.fallback === "function" ? e.fallback(g) : e.fallback) ?? e.choices.length - 1); },
  },
  // (b) Vorsichtiger: hält Reserve für die nächste Abrechnung, verkauft Coins vor Rechnungen und Mahnungen, kauft ab und zu Hardware, folgt den Kapitelzielen
  vorsicht: {
    hold: false,
    reserve() { return Math.max(150, g.billAccrued() + 1.3 * g.monthlyCosts().total); },
    day() {
      const s = S(), res = this.reserve();
      if (this.hold) for (const c of COINS) if (s.autoSell[c.id]) s.autoSell[c.id] = 0;
      answer((e, ch) => {
        if (e.id === 'mahnung') return g.billCoinOk() ? 0 : okIdx(ch, 1) ? 1 : okIdx(ch, 2) ? 2 : 3;
        if (e.id === 'bank') { for (const i of [0, 4, 3, 1, 2]) if (okIdx(ch, i)) return i; return 6; }
        if (e.id === 'umzug' || e.id === 'umzug2') return 0;
        return (typeof e.fallback === "function" ? e.fallback(g) : e.fallback) ?? e.choices.length - 1;
      });
      housekeeping({ reserve: res });
      if (s.bills.open && g.billCoinOk()) { ctx = 'mahnung-selbst'; g.payBills(true); }
      // Vor dem Monatsersten: reicht das Konto für die Abrechnung?
      const toBill = g.nextBillDay() - s.day;
      if (toBill <= 3 && s.cash < g.billEstimate() * 1.1 + 20) sellEx(g.billEstimate() * 1.1 + 20 - s.cash);
      // Wöchentlich: Kasse auffüllen (höchstens die Hälfte der Börsen-Coins)
      if (s.day % 7 === 0) { const opt = options(Infinity).find((o) => o.roi < 200), want = res + (opt ? opt.cost : 0); if (s.cash < want) sellEx(Math.min(want - s.cash, coinsEx() * 0.5)); }
      if (has('phone') === false && g.phoneOffer() && g.canAfford(149 + res)) g.orderPhone();
      chapterCare(res, { move: true, coins: true });
      if (s.day % 7 === 3) renew(3);
      let budget = s.cash - res; budget -= power(budget); budget -= cool(budget);
      const best = options(budget)[0]; if (best && best.roi < 200) buy(best);
    },
  },
  // (c) Zocker: gibt alles sofort aus, verkauft nie freiwillig Coins (Auto-Verkauf aus), nimmt Bankkredit, Papa bei Mahnungen, sonst „Später zahlen“
  zocker: {
    cashOnly: false,
    day() {
      const s = S();
      for (const c of COINS) if (s.autoSell[c.id]) s.autoSell[c.id] = 0;
      answer((e, ch) => {
        if (e.id === 'mahnung') return okIdx(ch, 1) ? 1 : 3;
        if (e.id === 'bank') { for (const i of [4, 3, 2]) if (okIdx(ch, i)) return i; return 6; }
        if (e.id === 'umzug' || e.id === 'umzug2') return 0;
        const c = ch.find((x) => x.ok && !/verkauf/i.test(x.label)); return c ? c.i : (typeof e.fallback === "function" ? e.fallback(g) : e.fallback) ?? e.choices.length - 1;
      });
      housekeeping({});
      if (has('loan') && s.day % 30 === 0) { const l = g.loanLimit(); if (l >= 1000) { ctx = 'kredit'; g.takeLoan(l); } }
      if (has('phone') === false && g.phoneOffer() && g.canAfford(149)) g.orderPhone();
      chapterCare(0, { move: true, cashOnly: this.cashOnly });
      if (s.day % 7 === 3) renew(10);
      let budget = s.cash; budget -= power(budget); budget -= cool(budget);
      for (let k = 0; k < 6; k++) { const best = options(s.cash)[0]; if (!best || best.roi > 1500 || !buy(best)) break; }
    },
  },
};
// (d) Hodler: wie der Zocker, drückt aber auch keine Ziel-Knöpfe, die Coins verkaufen würden
STRATS.hodler = { ...STRATS.zocker, cashOnly: true };
// (b2) Vorsichtiger, der den Auto-Verkauf abschaltet (verkauft nur vor Rechnungen und für Käufe mit kurzer Amortisation)
STRATS.halter = { ...STRATS.vorsicht, hold: true };
// (a3) Anfänger: spielt bis Ende 2010 wie der Vorsichtige (Grafikkarte, zweiter PC, Coins verkauft) und hört dann auf
STRATS.anfaenger = { day() { if (S().day < toDay('2011-01-01')) STRATS.vorsicht.day(); else STRATS.nichts.day(); } };
const strat = STRATS[job.strat]; if (!strat) throw new Error('Strategie unbekannt: ' + job.strat);

// ---------------------------------------------------------------- Start wie in scripts/playtest/scenarios.mjs
ctx = 'start';
g.readLetter('deniz'); g.readLetter('papa');
for (const k of Object.keys(g.s.loose || {})) g.pickUp(k);
for (const k of ['mobo', 'cpu', 'psu']) g.installLoose(1, k);
if (!g.startMining(1)) find('P0', 'Start', 'Start-PC lässt sich nicht einschalten');

// ---------------------------------------------------------------- Prüfungen
function deepNaN(o, p = 's', out = [], depth = 0) {
  if (depth > 8 || out.length > 10) return out;
  if (typeof o === 'number') { if (Number.isNaN(o)) out.push(p + ' = NaN'); else if (!Number.isFinite(o) && !/until|life|stock/.test(p)) out.push(p + ' = ' + o); return out; }
  if (Array.isArray(o)) { o.forEach((v, i) => { if (v === undefined) out.push(`${p}[${i}] = undefined`); else deepNaN(v, `${p}[${i}]`, out, depth + 1); }); return out; }
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) deepNaN(v, p + '.' + k, out, depth + 1);
  return out;
}
function quickChecks() {
  const s = S();
  for (const [k, v] of [['cash', s.cash], ['loan', s.loan || 0], ['papaLoan.left', s.papaLoan?.left], ['netWorth', g.netWorthFast()]]) if (!Number.isFinite(v)) find('P1', 'NaN', `${k} ist ${v}`);
  for (const c of COINS) { const w = s.wallet[c.id]; if (w.ex < -1e-9 || w.cold < -1e-9) find('P1', 'Wallet', `${c.id} negativ (${w.ex}/${w.cold})`); if (!Number.isFinite(w.ex) || !Number.isFinite(w.cold)) find('P1', 'NaN', `Wallet ${c.id} nicht endlich`); }
  const L = s.papaLoan; if (L && Math.abs(L.total - L.left - L.paid) > 0.05) find('P1', 'Papa-Darlehen', `total ${L.total} ≠ left ${L.left} + paid ${L.paid}`);
  const o = s.bills?.open;
  if (o) {
    if (g.billPayable(o.amt + o.fee)) find('P1', 'Rechnung', 'Rechnung bleibt offen, obwohl das Konto reicht');
    const histOpen = (s.bills.hist || []).filter((b) => b.st === 'open');
    const sum = Math.round(histOpen.reduce((a, b) => a + b.total, 0) * 100) / 100;
    if (histOpen.length === (o.months || []).length && Math.abs(sum - o.amt) > 0.05) find('P1', 'Rechnung', `offener Betrag ${o.amt} ≠ Summe offener Monate ${sum}`);
  } else {
    if (s.ev.open?.id === 'mahnung') find('P1', 'Mahnung', 'Mahnung offen, obwohl nichts offen ist');
    for (const id of s.unlocked) if (s.fac[id].cut) find('P1', 'Sperre', `Strom in ${id} gesperrt ohne offene Rechnung`);
  }
  if (s.ev.open && s.day > s.ev.open.until + 1) find('P1', 'Ereignis', `Ereignis ${s.ev.open.id} bleibt über die Frist offen`);
  for (const id of s.unlocked) for (const ob of s.fac[id].objects) if (!PLACEABLE[ob.type]) find('P1', 'Objekt', `unbekannter Gerätetyp ${ob.type}`);
}
// Sackgasse: Strom gesperrt (oder Rechnung offen) und kein Weg, sie zu zahlen. Rettungsversuch in einem Klon
function rescueTest() {
  const s = S(); const raw = JSON.stringify(s);
  const g2 = new Game(); let ok = g2.load(raw); g.registerFutureHW(s.futureHW || []);
  if (!ok) { find('P1', 'Laden', 'Klon für Rettungstest lädt nicht'); return null; }
  const s2 = g2.s, steps = [];
  if (g2.billCoinOk()) { g2.payBills(true); steps.push('Coins'); }
  if (s2.bills.open && g2.papaHelpOk()) { g2.papaHelp(); steps.push('Papa'); }
  if (s2.bills.open) { // alles verkaufen, was das Spiel verkaufen lässt
    let v0 = s2.cash;
    for (const id of s2.unlocked) for (const o of [...s2.fac[id].objects]) {
      if (o.parts) { for (let i = o.parts.gpus.length - 1; i >= 0; i--) g2.sellPartOf(o.uid, 'gpu', i); for (const sl of ['cpu', 'psu', 'mobo']) g2.sellPartOf(o.uid, sl); }
      if (o.items) g2.holderSellAll(o.uid);
      if (g2.canSell(o) && !g2.isFirstPc(o)) g2.removeObject(o.uid);
    }
    for (const b of g2.bagList()) g2.sellPart(b.id, b.n);
    if (s2.cash > v0) steps.push(`Hardware ${r0(s2.cash - v0)} $`);
    g2.payBills(true);
  }
  if (s2.bills.open && g2.has('loan') && s2.chapter >= 2) { steps.push('Bank möglich'); }
  return { paid: !s2.bills.open, steps, left: s2.bills.open ? r0(g2.owed() - s2.cash) : 0, net: r0(g2.dailyProfit().net) };
}
function roundTrip() {
  const s = S(); const raw = JSON.stringify(s); const g2 = new Game(); const ok = g2.load(raw); g.registerFutureHW(s.futureHW || []);
  if (!ok) { find('P0', 'Laden', 'Spielstand lädt nicht'); return raw.length; }
  const a = { cash: s.cash, nw: g.netWorthFast(), ch: s.chapter, btc: btcAll(), owed: g.owed() }, b = { cash: g2.s.cash, nw: g2.netWorthFast(), ch: g2.s.chapter, btc: g2.s.wallet.BTC.ex + g2.s.wallet.BTC.cold, owed: g2.owed() };
  for (const k of Object.keys(a)) if (Math.abs(a[k] - b[k]) > Math.max(1, Math.abs(a[k]) * 1e-6)) find('P1', 'Laden', `nach Speichern/Laden: ${k} ${r0(a[k])} → ${r0(b[k])}`);
  return raw.length;
}

// ---------------------------------------------------------------- Hauptschleife
const rows = []; const chapters = {}; const goalDays = {}; let lastGoalDay = S().day, lastChapterDay = S().day;
let cutDays = 0, cutRun = 0, maxCutRun = 0, deadDays = 0, deadSince = 0; const deadRescue = []; let cutCoinDays = 0, overDays = 0, maxBankRun = 0, bankRun = 0, lastBankN = 0; const snap = {}; const firsts = {};
const zeroDev = { days: 0, max: 0, from: null, maxFrom: null }; // Tage ohne ein einziges Gerät (nach einer Insolvenz: Spiel praktisch vorbei)
const stalls = []; let stall = null; // Phasen ohne neues Ziel und ohne Kapitelwechsel, länger als STALL_DAYS
const STALL_DAYS = 3 * 365, ZERO_DAYS = 180;
const idle = []; let idleRun = 0; // Monate ohne neue Ziele/Kapitel
let evMonth = 0, msMax = 0, saveSize = 0; const perfYear = {};
const t0 = Date.now(); let crashed = null;
const header = 'datum;kap;bar;btc;coinUSD;offen;stufe;gesperrt;papaRest;papaHilfe;kredit;vermoegen;tagNetto;ziele;naechstes;ereignis;standorte;geraete;hash;mahnungen;eventsMonat';
const firstOpen = () => { const ch = CHAPTERS[S().chapter]; if (!ch) return 'Ende'; const o = ch.goals.find((go) => !S().goals[go.id]); return o ? o.id : g.inWait(ch) ? 'warten' : '?'; };

while (S().day < BIS) {
  const day0 = Date.now();
  try {
    ctx = 'tag'; g.advanceDay();
    const s = S(), putztag = new Date(s.day * 864e5).getUTCDate() === 1;
    let geputzt = false;
    buyGuard();
    for (const id of s.unlocked) {
      for (const c of g.summary[id]?.circuits || []) if (c.tripped) g.resetBreaker(id, c.i);
      if (g.summary[id]?.circuits.some((c) => c.r > 1.13)) distributeLoad(id);
      if (putztag) for (const o of g.facObjects(id)) while (g.cleanDevice(o.uid, true)) geputzt = true;
    }
    if (geputzt) g.dayUpdate(true);
  } catch (e) { crashed = String(e.stack || e); find('P0', 'Ausnahme', `advanceDay: ${String(e.message || e).slice(0, 160)}`, { stack: crashed.split('\n').slice(0, 6).join(' | ') }); break; }
  try { strat.day(); } catch (e) { find('P0', 'Ausnahme', `Strategie/Spiel-Aufruf: ${String(e.message || e).slice(0, 160)}`, { stack: String(e.stack).split('\n').slice(0, 6).join(' | ') }); }
  const ms = Date.now() - day0; msMax = Math.max(msMax, ms); const y = iso(S().day).slice(0, 4); (perfYear[y] ||= { ms: 0, n: 0 }); perfYear[y].ms += ms; perfYear[y].n++;
  const s = S();
  if (job.dump && job.dump.split(',').includes(iso(s.day))) fs.writeFileSync(path.join(job.out, `${job.strat}-${safeName(job.diff)}-s${job.seed}-${iso(s.day)}.save.json`), JSON.stringify(s));
  quickChecks();
  // Kapitel und Ziele
  if (s.chapter > (chapters.max ?? 0)) { for (let c = (chapters.max ?? 0) + 1; c <= s.chapter; c++) chapters[c] = iso(s.day); chapters.max = s.chapter; lastChapterDay = s.day; }
  for (const [k, v] of Object.entries(s.goals)) if (v && !goalDays[k]) { goalDays[k] = `${iso(s.day)}${v === 'date' ? ' (Datum)' : ''}`; lastGoalDay = s.day; }
  // Strom gesperrt
  const cut = s.unlocked.filter((id) => s.fac[id].cut && !g.siteGone(id));
  if (cut.length) { cutDays++; cutRun++; maxCutRun = Math.max(maxCutRun, cutRun); if (g.billCoinOk()) cutCoinDays++; } else cutRun = 0;
  if (s.cash < -g.dispoLimit()) overDays++;
  { const bn = evLog.filter((e) => e.id === 'bank').length; if (bn > lastBankN) { bankRun = (s.day - (snap._lastBank || -99) <= 20) ? bankRun + 1 : 1; maxBankRun = Math.max(maxBankRun, bankRun); snap._lastBank = s.day; lastBankN = bn; } }
  // 0 Geräte länger als ZERO_DAYS
  if (g.deviceCount() === 0) {
    zeroDev.days++; if (zeroDev.from == null) zeroDev.from = s.day;
    const run = s.day - zeroDev.from + 1; if (run > zeroDev.max) { zeroDev.max = run; zeroDev.maxFrom = iso(zeroDev.from); }
    if (run === ZERO_DAYS + 1) find('P1', 'Sackgasse', `über ${ZERO_DAYS} Tage ohne ein einziges Gerät`, { seit: iso(zeroDev.from), kap: s.chapter + 1 });
  } else zeroDev.from = null;
  // Kapitel länger als STALL_DAYS ohne Fortschritt (kein neues Ziel, kein Kapitelwechsel; nach dem Sieg zählt es nicht)
  { const since = Math.max(lastGoalDay, lastChapterDay);
    if (CHAPTERS[s.chapter] && !s.flags.won && s.day - since > STALL_DAYS) {
      if (!stall || stall.since !== since) { stall = { since, kap: s.chapter + 1, von: iso(since) }; stalls.push(stall); }
      stall.bis = iso(s.day); stall.tage = s.day - since;
    } else stall = null; }
  if (iso(s.day) === '2017-07-31') snap.fork = { ex: +s.wallet.BTC.ex.toFixed(2), cold: +s.wallet.BTC.cold.toFixed(2), price: r0(g.price('BTC')) };
  if (!firsts.gpuOrder && (s.flags.gpuOrdered || s.flags.boughtGpu)) firsts.gpuOrder = iso(s.day); if (!firsts.gpu && s.flags.boughtGpu) firsts.gpu = iso(s.day); if (!firsts.sold && s.stats.sold > 0) firsts.sold = iso(s.day); if (!firsts.keller && s.unlocked.includes('keller')) firsts.keller = iso(s.day); if (!firsts.rig2 && g.rigsAt('kinder') >= 2) firsts.rig2 = iso(s.day);
  // Sackgasse
  const live = liveSites(), allCut = live.length && live.every((id) => s.fac[id].cut || !g.facInUse(id) && id !== 'kinder');
  if (s.bills.open && cut.length && allCut && !g.billCoinOk() && !g.papaHelpOk() && !(g.has('loan') && s.chapter >= 2)) {
    deadDays++; if (!deadSince) deadSince = s.day;
    if ((s.day - deadSince) % 90 === 0 && deadRescue.length < 12) { const r = rescueTest(); if (r) { deadRescue.push({ d: iso(s.day), ...r }); if (!r.paid) find('P0', 'Sackgasse', 'Strom gesperrt, Coins und Papa reichen nicht, auch Notverkauf aller Hardware deckt die Rechnung nicht'); else find('P1', 'Sackgasse', 'Strom gesperrt, nur Notverkauf der Hardware rettet'); } }
  } else deadSince = 0;
  // Monatlich
  if (new Date(s.day * 864e5).getUTCDate() === 1) {
    const L = s.papaLoan || {}, o = s.bills.open, sm = g.mainHash();
    const evN = evLog.filter((e) => e.d > s.day - 31).length;
    const goalsCh = CHAPTERS[s.chapter]?.goals || [];
    rows.push([iso(s.day), s.chapter, r0(s.cash), btcAll().toFixed(3), r0(g.walletValue()), o ? r0(o.amt + o.fee) : 0, o ? o.stage : '', cut.join('+'), r0(L.left || 0), L.help || 0, r0(s.loan || 0), r0(g.netWorthFast()), r0(g.dailyProfit().net), `${goalsCh.filter((go) => s.goals[go.id]).length}/${goalsCh.length}`, firstOpen(), s.ev.open?.id || '', liveSites().join('+'), g.deviceCount(), `${sm[0].toExponential(2)} ${sm[1]}`, stageLog.filter((x) => x.d > s.day - 31).length, evN].join(';'));
    // Phasen ohne Ziel/Entscheidung: kein neues Ziel, kein Kapitel, kein Ereignis im Monat
    if (s.day - Math.max(lastGoalDay, lastChapterDay) > 31 && evN === 0) idleRun++; else { if (idleRun >= 6) idle.push({ bis: iso(s.day), monate: idleRun }); idleRun = 0; }
    if (new Date(s.day * 864e5).getUTCMonth() === 0) {
      saveSize = roundTrip();
      const nan = deepNaN(s); for (const p of nan) find('P1', 'NaN', `im Spielstand: ${p}`);
      if (!job.quick) log(`${iso(s.day)} Kap ${s.chapter} · Bar ${r0(s.cash)} · BTC ${btcAll().toFixed(2)} · offen ${o ? r0(o.amt + o.fee) + ' (Stufe ' + o.stage + ')' : 0} · Vermögen ${r0(g.netWorthFast())} · Geräte ${g.deviceCount()} · Speicher ${(saveSize / 1024).toFixed(0)} KB`);
    }
  }
}
if (idleRun >= 6) idle.push({ bis: iso(S().day), monate: idleRun });
// Stillstände bewerten: Netto im Schnitt der letzten bis zu 36 Monatswerte vor dem Ende des Stillstands (≤ 0 → echte Sackgasse)
for (const st of stalls) {
  const months = Math.min(36, Math.round(st.tage / 30)); const ref = rows.filter((r) => r.slice(0, 10) <= st.bis && r.slice(0, 10) >= st.von).slice(-months);
  const nets = ref.map((r) => Number(r.split(';')[12])).filter(Number.isFinite); st.netto = nets.length ? Math.round(nets.reduce((a, b) => a + b, 0) / nets.length) : null;
  const bad = st.netto != null && st.netto <= 0;
  find(bad ? 'P1' : 'P2', bad ? 'Sackgasse' : 'Balance', `Kapitel ${st.kap}: über 3 Jahre ohne neues Ziel${bad ? ' bei Netto ≤ 0' : ''}`, { at: st.von, bis: st.bis, tage: st.tage, netto: st.netto });
}
const stallMax = stalls.reduce((a, st) => Math.max(a, st.tage), 0);

// ---------------------------------------------------------------- Auswertung
const s = S();
// Bilanz der Rechnungen: alles Gebuchte = bezahlt (inkl. Papa) + noch offen + erlassen
{
  const open = s.bills.open ? s.bills.open.amt : 0, fees = s.stats.billFees || 0;
  const diff = billedTotal + fees - paidBills - open - forgiven;
  if (Math.abs(diff) > 1) find('P1', 'Doppelt', `Rechnungsbilanz geht nicht auf: gebucht ${r0(billedTotal)} + Gebühren ${r0(fees)} − bezahlt ${r0(paidBills)} − offen ${r0(open)} − erlassen ${r0(forgiven)} = ${r0(diff)} $`);
}
// Ereignisse: doppelt, nie gekommen, übersprungen
const evCount = {}; for (const e of evLog) evCount[e.id] = (evCount[e.id] || 0) + 1;
for (const e of EVENTS) { const w = e.when || {}; if (!w.date && !w.chance && !w.yearly && !e.chain) continue; if (w.date && !w.repeat && (evCount[e.id] || 0) > 1) find('P1', 'Ereignis', `Ereignis ${e.id} kam ${evCount[e.id]}×`); }
const skipped = [], never = [];
for (const e of EVENTS) { const w = e.when || {}; if (!w.date || toDay(w.date) > s.day - 30) continue; if (s.ev.done[e.id] === 'skip') skipped.push(e.id); else if (!s.ev.done[e.id]) never.push(e.id); }
// Mahnungen blockieren andere Ereignisse? (übersprungene Datums-Ereignisse, deren Fenster in eine Mahnung fiel)
const mahnDays = new Set(); for (const x of evLog) if (x.id === 'mahnung') for (let d = x.d; d < x.d + 8; d++) mahnDays.add(d);
// Kapitel hängen (alle Ziele erledigt, Wartezeit) und Wartedauer
const chWait = []; for (let c = 0; c < CHAPTERS.length; c++) { const ch = CHAPTERS[c]; const days = ch.goals.map((go) => goalDays[go.id]).filter(Boolean); if (days.length === ch.goals.length) { const done = days.map((x) => x.slice(0, 10)).sort().pop(); const adv = chapters[c + 1]; chWait.push({ kap: c + 1, zieleFertig: done, weiter: adv || '–', warteTage: adv ? toDay(adv) - toDay(done) : s.day - toDay(done) }); } }
for (const w of chWait) if (w.warteTage > 365) find('P2', 'Balance', `Kapitel ${w.kap}: alle Ziele am ${w.zieleFertig}, dann ${w.warteTage} Tage Wartezeit`);
// Längste Phasen ohne neues Hauptziel und ohne Kapitelwechsel (Bonusziele zählen nicht)
function goalGaps() {
  const main = new Set(CHAPTERS.flatMap((c) => c.goals.map((go) => go.id)));
  const pts = [...Object.entries(goalDays).filter(([k]) => main.has(k)).map(([k, v]) => [toDay(v.slice(0, 10)), k]), ...Object.entries(chapters).filter(([k]) => k !== 'max').map(([k, v]) => [toDay(v), 'Kapitel ' + (+k + 1)])].sort((a, b) => a[0] - b[0]);
  pts.push([s.day, 'Ende']); const out = [];
  for (let i = 1; i < pts.length; i++) out.push({ von: iso(pts[i - 1][0]), nach: pts[i - 1][1], bis: iso(pts[i][0]), was: pts[i][1], tage: pts[i][0] - pts[i - 1][0], kap: null });
  return out.sort((a, b) => b.tage - a.tage).slice(0, 4);
}
// Kassenbuch zusammenfassen
const led = Object.entries(ledger).map(([k, v]) => ({ k, plus: r0(v.plus), minus: r0(v.minus), n: v.n })).sort((a, b) => Math.abs(b.plus) + Math.abs(b.minus) - Math.abs(a.plus) - Math.abs(a.minus));
const csv = [header, ...rows].join('\n');
const res = {
  job: { strat: job.strat, diff: job.diff, seed: job.seed, bis: job.bis },
  failures: s.stats.failures || 0, incidents: s.stats.incidents || {},
  chapters: Object.fromEntries(Object.entries(chapters).filter(([k]) => k !== 'max')), goals: goalDays, chWait,
  end: { day: iso(s.day), chapter: s.chapter, cash: r0(s.cash), btc: btcAll().toFixed(2), nw: r0(g.netWorthFast()), owed: r0(g.owed()), stage: s.bills.open?.stage ?? null, papa: { ...s.papaLoan }, loan: r0(s.loan || 0), sites: s.unlocked, devices: g.deviceCount(), msgs: s.messages.length, saveKB: Math.round(saveSize / 1024) },
  cutDays, maxCutRun, deadDays, deadRescue, cutCoinDays, overDays, maxBankRun, snap, firsts, zeroDev: { days: zeroDev.days, max: zeroDev.max, from: zeroDev.maxFrom }, stalls: stalls.map(({ since, ...x }) => x), stallMax, idle, buys, buyLog: buyLog.slice(0, 120),
  stages: stageLog.slice(0, 80), bills: billLog.slice(0, 200).map((b) => `${b.m}:${r0(b.total)}:${b.st}`),
  events: evCount, skipped, skippedInMahnung: skipped.filter((id) => { const d = toDay(EVENT[id].when.date); for (let k = d; k <= d + (EVENT[id].when.window ?? 14); k++) if (mahnDays.has(k)) return true; return false; }), never,
  ledger: led.slice(0, 60), ledgerMonth: Object.fromEntries(Object.entries(ledgerMonth).slice(0, 30)),
  toasts: toasts.filter((t) => t.kind === 'bad').slice(0, 60).map((t) => `${iso(t.d)} ${t.t}`),
  findings: [...findings.values()], crashed, wonDay: s.stats.wonDay ? iso(s.stats.wonDay) : null, gaps: goalGaps(),
  perf: { msPerDay: +((Date.now() - t0) / Math.max(1, rows.length * 30)).toFixed(3), msMax, perYear: Object.fromEntries(Object.entries(perfYear).map(([y, v]) => [y, +(v.ms / v.n).toFixed(2)])) },
  papaQuest: s.papa?.st || '', home: s.home || null, flags: { gmbh: !!s.flags.gmbh, won: !!s.flags.won, insolvent: s.flags.insolvent || 0, opaBank: !!s.flags.opaBank },
  bonus: s.bonus, stats: { sold: r0(s.stats.sold), minedUSD: r0(s.stats.minedUSD), elec: r0(s.stats.elec), spentHW: r0(s.stats.spentHW), billFees: r0(s.stats.billFees || 0), cuts: s.stats.cuts || 0, billsOpen: s.stats.billsOpen || 0 },
};
if (job.out) {
  const base = path.join(job.out, `${job.strat}-${safeName(job.diff)}-s${job.seed}`);
  fs.writeFileSync(base + '.csv', csv);
  fs.writeFileSync(base + '.json', JSON.stringify(res, null, 1));
}
parentPort.postMessage({ type: 'done', res, csv: job.out ? undefined : csv });
