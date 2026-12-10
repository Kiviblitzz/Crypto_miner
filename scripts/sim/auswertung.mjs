// HASHWERK – Auswertung der Langlauf-Ergebnisse (scripts/sim/langlauf.mjs)
//
// Aufruf: node scripts/sim/auswertung.mjs <ordner> [<ordner> …] [--streng]
// Liest alle <strat>-<diff>-s<seed>.json (und Abstürze aus alle.json) und druckt Markdown-Tabellen:
//   1 Läufe (Kapitel, Ende, Geld)               2 Über Seeds: Median [Spanne] je Strategie × Stufe (sobald eine Gruppe mehrere Seeds hat)
//   3 Vermögen zu Stichtagen (aus den CSV)      4 Sackgassen & Geld (Strom aus, trotz Coins, ohne Ausweg, Bank, Dispo, Insolvenz, Papa)
//   5 Stillstand (0 Geräte, > 3 Jahre ohne Ziel) 6 Wartezeiten und längste Lücken ohne Hauptziel   7 Tempo-Fenster (feste Ziel-IDs)
//   8 Erste Momente                              9 Ziele per Datum              10 Fork 2017      11 Funde, Abstürze
// Exit-Code wie langlauf.mjs: 0 = keine Funde P0/P1 (mit --streng: auch keine P2), 1 = Funde, 2 = Abstürze.
// Ältere JSON-Dateien ohne neue Kennzahlen gehen auch (dann steht „?“).
import fs from 'node:fs'; import path from 'node:path';

const argv = process.argv.slice(2), streng = argv.includes('--streng');
const dirs = argv.filter((a) => !a.startsWith('--')); if (!dirs.length) dirs.push(path.join(path.dirname(new URL(import.meta.url).pathname), 'out'));
const runs = [], crashes = [];
for (const dir of dirs) {
  if (!fs.existsSync(dir)) { console.error(`Ordner fehlt: ${dir}`); process.exit(2); }
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json') && x !== 'alle.json' && !x.includes('.save'))) {
    try { const r = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); if (r?.job) { r._dir = dir; runs.push(r); } } catch (e) { console.error(`Kann ${f} nicht lesen: ${e.message}`); }
  }
  const all = path.join(dir, 'alle.json');
  if (fs.existsSync(all)) try { for (const r of JSON.parse(fs.readFileSync(all, 'utf8'))) if (r.crash) crashes.push(`${r.job.strat}/${r.job.diff}/s${r.job.seed}: ${String(r.crash).split('\n')[0]}`); } catch (e) { /* alle.json ist Zugabe */ }
}
if (!runs.length && !crashes.length) { console.error(`Keine Läufe in ${dirs.join(', ')}`); process.exit(2); }

const ORDER = ['nichts', 'nichtsohne', 'anfaenger', 'vorsicht', 'halter', 'zocker', 'hodler'], DORDER = ['easy', 'normal', 'hard'];
const oi = (a, x) => { const i = a.indexOf(x); return i < 0 ? a.length : i; }, dbase = (d) => String(d).split(':')[0];
runs.sort((a, b) => oi(ORDER, a.job.strat) - oi(ORDER, b.job.strat) || oi(DORDER, dbase(a.job.diff)) - oi(DORDER, dbase(b.job.diff)) || String(a.job.diff).localeCompare(String(b.job.diff)) || a.job.seed - b.job.seed);
const D = (s) => (s ? Math.round(Date.parse(String(s).slice(0, 10)) / 864e5) : null), I = (d) => (d == null ? '–' : new Date(d * 864e5).toISOString().slice(0, 10));
const med = (a) => { const b = a.filter((x) => x != null).sort((x, y) => x - y); if (!b.length) return null; return b.length % 2 ? b[(b.length - 1) / 2] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2; };
const M = (v) => (v == null || !Number.isFinite(+v) ? '–' : Math.abs(v) >= 1e9 ? (v / 1e9).toFixed(2) + ' Mrd' : Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(1) + ' Mio' : Math.abs(v) >= 1e3 ? (v / 1e3).toFixed(0) + 'k' : String(Math.round(v)));
const Q = (v) => (v == null ? '?' : v);
const name = (r) => `${r.job.strat}/${r.job.diff}/s${r.job.seed}`;
const groups = {}; for (const r of runs) (groups[`${r.job.strat}/${r.job.diff}`] ||= []).push(r);
const keys = Object.keys(groups);
const table = (head, rows) => { console.log(`| ${head.join(' | ')} |`); console.log(`|${head.map(() => '---').join('|')}|`); for (const r of rows) console.log(`| ${r.join(' | ')} |`); };
// Median [Spanne] über Seeds; fmt 'd' = Datum (Spanne in Tagen), 'm' = Betrag
const cell = (rs, f, fmt = 'd') => {
  const v = rs.map(f), ok = v.filter((x) => x != null && Number.isFinite(x)); if (!ok.length) return '–';
  const m = med(ok), lo = Math.min(...ok), hi = Math.max(...ok), F = fmt === 'd' ? I : fmt === 'n' ? (x) => Math.round(x).toLocaleString('de-DE') : M, miss = ok.length < rs.length ? ` (${ok.length}/${rs.length})` : '';
  return lo === hi ? F(m) + miss : `${F(m)} [${fmt === 'd' ? `${hi - lo} T` : `${F(lo)}…${F(hi)}`}]${miss}`;
};

// ---------------------------------------------------------------- 1 Läufe
console.log(`## 1 Läufe (${runs.length}${crashes.length ? `, ${crashes.length} abgestürzt` : ''})\n`);
table(['Lauf', 'K2 Keller', 'K3 Werkst.', 'K4 Halle', 'K5 RZ', 'K6 Fjord', 'Sieg', 'Kap Ende', 'Vermögen', 'BTC', 'Strom aus (T)', 'Defekte', 'Schalter', 'Hitze-Aus', 'Mahn.', 'Bank', 'Papa', 'ms/Tag'],
  runs.map((r) => { const ch = { ...r.chapters, 6: r.wonDay }, ev = r.events || {}; return [name(r), ...[1, 2, 3, 4, 5, 6].map((i) => ch[i] || '–'), (r.end?.chapter ?? 0) + 1, M(r.end?.nw), Math.round(+r.end?.btc || 0), Q(r.cutDays), Q(r.failures), Q(r.incidents?.breaker ?? 0), Q(r.incidents?.hot ?? 0), ev.mahnung || 0, ev.bank || 0, r.end?.papa?.help || 0, Q(r.perf?.msPerDay)]; }));

// ---------------------------------------------------------------- 2 Über Seeds
if (keys.some((k) => groups[k].length > 1)) {
  console.log('\n## 2 Über Seeds: Median [Spanne]\n');
  table(['Lauf', 'n', 'K2 Keller', 'K3 Werkst.', 'K4 Halle', 'K5 RZ', 'K6 Fjord', 'Sieg', 'Vermögen Ende', 'BTC Ende'],
    keys.map((k) => { const rs = groups[k]; return [k, rs.length, ...[1, 2, 3, 4, 5].map((i) => cell(rs, (r) => D(r.chapters?.[i]))), cell(rs, (r) => D(r.wonDay)), cell(rs, (r) => +r.end?.nw, 'm'), cell(rs, (r) => +r.end?.btc, 'n')]; }));
}

// ---------------------------------------------------------------- 3 Stichtage
const csvCache = new Map();
const at = (r, day) => {
  const f = path.join(r._dir, `${r.job.strat}-${String(r.job.diff).replace(/[^\w.-]+/g, '_')}-s${r.job.seed}.csv`);
  if (!csvCache.has(f)) csvCache.set(f, fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n') : []);
  const L = csvCache.get(f), col = (L[0] || '').split(';').indexOf('vermoegen'), row = L.find((l) => l.startsWith(day));
  return row && col >= 0 ? +row.split(';')[col] : null;
};
const DAYS = ['2011-01-01', '2013-01-01', '2015-01-01', '2018-01-01', '2019-07-01', '2021-01-01', '2022-01-01', '2024-12-01'];
const lastDay = Math.max(...runs.map((r) => D(r.end?.day) || 0)), days = DAYS.filter((d) => D(d) <= lastDay);
if (days.length) { console.log('\n## 3 Vermögen zu Stichtagen (Median [Spanne])\n'); table(['Lauf', ...days.map((d) => d.slice(0, 7))], keys.map((k) => [k, ...days.map((d) => cell(groups[k], (r) => at(r, d), 'm'))])); }

// ---------------------------------------------------------------- 4 Sackgassen & Geld (je Seed, mit /)
console.log('\n## 4 Sackgassen und Geld (Werte je Seed)\n');
const j = (rs, f) => rs.map((r) => Q(f(r))).join('/');
table(['Lauf', 'Strom aus', 'davon trotz Coins', 'ohne Ausweg', 'Bank', 'Bank-Serie', 'über Dispo', 'Insolvenz', 'Papa Hilfe/Rettung', 'Mahnungen'],
  keys.map((k) => { const rs = groups[k]; return [k, j(rs, (r) => r.cutDays), j(rs, (r) => r.cutCoinDays), j(rs, (r) => r.deadDays), j(rs, (r) => r.events?.bank || 0), j(rs, (r) => r.maxBankRun), j(rs, (r) => r.overDays), j(rs, (r) => r.flags?.insolvent ?? 0), j(rs, (r) => `${r.end?.papa?.help || 0}+${r.end?.papa?.rescue || 0}`), j(rs, (r) => r.events?.mahnung || 0)]; }));

// ---------------------------------------------------------------- 5 Stillstand
console.log('\n## 5 Stillstand: 0 Geräte (längste Phase) und Kapitel > 3 Jahre ohne neues Ziel\n');
table(['Lauf', '0 Geräte max (T)', 'ab', '0 Geräte gesamt (T)', 'Stillstände (Kapitel: von → bis, Tage, Netto/Tag)'],
  runs.map((r) => [name(r), Q(r.zeroDev?.max), r.zeroDev?.from || '–', Q(r.zeroDev?.days), r.stalls ? (r.stalls.map((s) => `K${s.kap}: ${s.von} → ${s.bis}, ${s.tage} T, ${s.netto ?? '?'} $`).join('; ') || '—') : '?']));

// ---------------------------------------------------------------- 6 Wartezeiten und Lücken
console.log('\n## 6 Wartezeiten (alle Ziele fertig → Kapitelwechsel, > 30 T) und längste Lücken ohne neues Hauptziel\n');
for (const r of runs) {
  const w = (r.chWait || []).filter((x) => x.warteTage > 30).map((x) => `K${x.kap}: ${x.zieleFertig}+${x.warteTage}T`).join(', ');
  const gp = (r.gaps || []).slice(0, 3).map((x) => `${x.von}→${x.bis} ${x.tage}T (nach ${x.nach}, vor ${x.was})`).join(' | ');
  console.log(`- ${name(r)}: ${w || '—'} || ${gp || '—'}`);
}

// ---------------------------------------------------------------- 7 Tempo-Fenster (Ziel-IDs bleiben stabil, siehe Regeln; fehlt eins, steht „–“)
console.log('\n## 7 Tempo-Fenster (Tage)\n');
const w2 = (a, b) => (D(a) != null && D(b) != null ? D(b) - D(a) : '–');
table(['Lauf', 'K3 ab', 'wrigs→asic', 'letztes aktives K3-Ziel→Halle', 'Halle→erstes K4-Ziel', 'rzboom→rzy19', 'K6→Sieg/Ende', 'Ziele per Datum'],
  runs.map((r) => {
    const G = r.goals || {}, C = r.chapters || {};
    const lastK3 = ['wrigs', 'asic', 'miners20', 'gmbh'].map((x) => G[x]).filter(Boolean).sort().pop(), firstK4 = [G.tech, G.rack12, G.fill4].filter(Boolean).sort()[0];
    return [name(r), C[2] || '–', w2(G.wrigs, G.asic), lastK3 ? w2(lastK3, C[3]) : '–', C[3] ? w2(C[3], firstK4) : '–', w2(G.rzboom, G.rzy19), C[5] ? w2(C[5], r.wonDay || r.end?.day) : '–', `${Object.values(G).filter((v) => String(v).includes('Datum')).length}/${Object.keys(G).length}`];
  }));

// ---------------------------------------------------------------- 8–10
console.log('\n## 8 Erste Momente (Median [Spanne]): GPU bestellt, GPU drin, erster Verkauf, zweiter PC, Keller\n');
table(['Lauf', 'GPU bestellt', 'GPU drin', 'erster Verkauf', 'zweiter PC', 'Keller'], keys.map((k) => [k, ...['gpuOrder', 'gpu', 'sold', 'rig2', 'keller'].map((x) => cell(groups[k], (r) => (r.firsts ? D(r.firsts[x]) : null)))]));
console.log('\n## 9 Ziele per Datum erledigt (orDate statt Leistung, erster Seed)\n');
for (const k of keys) { const r = groups[k][0]; console.log(`- ${k}: ${Object.entries(r.goals || {}).filter(([, v]) => String(v).includes('Datum')).map(([g, v]) => `${g}@${String(v).slice(0, 10)}`).join(' ') || '—'}`); }
const forks = runs.map((r) => { const f = r.snap?.fork, L = (r.ledger || []).filter((x) => /fork17|goxrefund/.test(x.k)).map((x) => `${x.k.split(' → ')[0]} +${M(x.plus)}`).join(', '); return f || L ? `- ${name(r)}: ${f ? `${f.ex}/${f.cold} BTC (Börse/cold) @ ${f.price} $` : ''} ${L}` : null; }).filter(Boolean);
if (forks.length) { console.log('\n## 10 Fork 2017 (BTC am 31.07.2017) und Kassenbuch fork17/goxrefund\n'); console.log(forks.join('\n')); }

// ---------------------------------------------------------------- 11 Funde
console.log('\n## 11 Funde\n');
const agg = new Map();
for (const r of runs) for (const f of r.findings || []) {
  const kk = `${f.prio}|${f.typ}|${String(f.msg).replace(/\d[\d.,]*/g, '#')}`, a = agg.get(kk) || { ...f, runs: new Set(), n: 0 };
  a.runs.add(name(r)); a.n += f.n; if (f.first < a.first) a.first = f.first; agg.set(kk, a);
}
const found = [...agg.values()].sort((x, y) => x.prio.localeCompare(y.prio) || y.n - x.n);
for (const a of found) console.log(`- [${a.prio}] ${a.typ}: ${a.msg} · ${a.n}× · erstes ${a.first} · ${[...a.runs].join(', ')}${a.stack ? `\n    ${a.stack}` : ''}${a.where ? ` @${a.where}` : ''}`);
if (!found.length) console.log('- keine');
console.log(`\nAbstürze: ${crashes.length ? `\n- ${crashes.join('\n- ')}` : 'keine'}`);
console.log(`Speicherstand am Ende (KB): ${runs.map((r) => `${name(r)}: ${Q(r.end?.saveKB)}`).join(' · ')}`);

const hard = new Set(streng ? ['P0', 'P1', 'P2'] : ['P0', 'P1']), hits = found.filter((a) => hard.has(a.prio));
if (crashes.length) process.exit(2);
if (hits.length) { console.log(`\n✗ ${hits.length} Fund(e) ${[...hard].join('/')}`); process.exit(1); }
console.log(`\n✓ keine Funde ${[...hard].join('/')}`);
