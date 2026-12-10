// Verteilt alle Szenarien reihum auf N Teile (quelltext-pruefung nur im ersten) und druckt je Teil eine Komma-Liste für --only.
// node scripts/playtest/shards.mjs 4  → vier Zeilen; jede Zeile in einem eigenen Playtest-Lauf (eigener --out-Ordner).
const N = +process.argv[2] || 3;
const m = await import(new URL('./scenarios.mjs', import.meta.url));
const names = m.SCENARIOS.map((s) => s.name).filter((n) => n !== 'quelltext-pruefung');
const parts = Array.from({ length: N }, (_, i) => (i === 0 ? ['quelltext-pruefung'] : []));
names.forEach((n, i) => parts[i % N].push(n));
for (const p of parts) console.log(p.join(','));
