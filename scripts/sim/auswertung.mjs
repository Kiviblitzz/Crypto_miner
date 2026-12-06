// Auswertung der Langlauf-Ergebnisse: Kapitel-Tabelle, Kennzahlen, Funde
import fs from 'node:fs'; import path from 'node:path';
const dir = process.argv[2] || './out';
const runs = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'alle.json' && !f.includes('.save')).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f))));
const order = ['nichts', 'nichtsohne', 'anfaenger', 'vorsicht', 'halter', 'zocker', 'hodler'], dorder = ['easy', 'easy0', 'normal', 'hard'];
runs.sort((a, b) => order.indexOf(a.job.strat) - order.indexOf(b.job.strat) || dorder.indexOf(a.job.diff) - dorder.indexOf(b.job.diff));
const pad = (s, n) => String(s ?? '').padEnd(n).slice(0, n);
const M = (v) => Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(1) + ' Mio' : Math.abs(v) >= 1e3 ? (v / 1e3).toFixed(0) + 'k' : String(v);
console.log(pad('Lauf', 20) + ['K2 Keller', 'K3 Werkst', 'K4 Halle', 'K5 RZ', 'K6 Fjord', 'Sieg'].map((x) => pad(x, 11)).join('') + pad('Kap/Ende', 9) + pad('Vermögen', 10) + pad('BTC', 8) + pad('aus(T)', 7) + pad('Mahn', 5) + pad('Bank', 5) + pad('Papa', 5) + 'ms/T');
for (const r of runs) {
  const ch = { ...r.chapters, 6: r.wonDay }; const ev = r.events || {};
  console.log(pad(`${r.job.strat}/${r.job.diff}`, 20) + [1, 2, 3, 4, 5, 6].map((i) => pad(ch[i] || '–', 11)).join('') + pad(r.end.chapter + 1, 9) + pad(M(r.end.nw), 10) + pad(Math.round(r.end.btc), 8) + pad(r.cutDays, 7) + pad(ev.mahnung || 0, 5) + pad(ev.bank || 0, 5) + pad(r.end.papa?.help || 0, 5) + r.perf.msPerDay);
}
console.log('\nWartezeiten (alle Ziele fertig → Kapitelwechsel) und längste Lücken ohne Hauptziel:');
for (const r of runs) { const w = (r.chWait || []).filter((x) => x.warteTage > 60).map((x) => `K${x.kap}:${x.zieleFertig}+${x.warteTage}T`).join(' '); const gp = (r.gaps || []).slice(0, 2).map((x) => `${x.von}→${x.bis} (${x.tage}T nach ${x.nach})`).join(' | '); console.log(pad(`${r.job.strat}/${r.job.diff}`, 20) + pad(w, 40) + gp); }
console.log('\nFunde:');
const agg = new Map();
for (const r of runs) for (const f of r.findings || []) { const k = f.prio + '|' + f.typ + '|' + f.msg.replace(/\d[\d.,]*/g, '#'); const a = agg.get(k) || { ...f, runs: new Set(), n: 0 }; a.runs.add(`${r.job.strat}/${r.job.diff}`); a.n += f.n; if (f.first < a.first) a.first = f.first; agg.set(k, a); }
for (const a of [...agg.values()].sort((x, y) => x.prio.localeCompare(y.prio))) console.log(`[${a.prio}] ${a.typ}: ${a.msg} · ${a.n}× · erstes ${a.first} · ${[...a.runs].join(', ')}${a.stack ? '\n     ' + a.stack : ''}${a.where ? ' @' + a.where : ''}`);
console.log('\nAbstürze:', runs.filter((r) => r.crashed).map((r) => r.job.strat + '/' + r.job.diff + ': ' + r.crashed.split('\n')[0]));
console.log('\nSpeicherstand-Größe (KB) am Ende:', runs.map((r) => `${r.job.strat}/${r.job.diff}:${r.end.saveKB}`).join(' '));
console.log('\nSperrzeiten trotz Coins (Strom aus, Coins hätten gereicht): siehe dead vs cut:', runs.map((r) => `${r.job.strat}/${r.job.diff}: aus ${r.cutDays} T, davon ohne Ausweg ${r.deadDays} T`).join(' | '));
