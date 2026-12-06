// Texte für die Übersetzung sammeln und prüfen.
//   node scripts/i18n/extract.mjs                → scripts/i18n/keys.json (alle Schlüssel mit Fundstellen) + Stand je Sprache
//   node scripts/i18n/extract.mjs --raw [datei]  → deutsche Texte, die noch NICHT in T``/t()/tn() stehen (Heuristik)
//   node scripts/i18n/extract.mjs --missing en   → fehlende Schlüssel einer Sprache als JSON (zum Übersetzen)
// Schlüssel: T`a ${x} b` → „a {0} b“ · t('Text') → „Text“ · tn(n, 'eins', 'viele') → „viele“ (Einzahl steht im Objekt)
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseAst } from 'rollup/parseAst';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(ROOT, 'src');
const SKIP = new Set(['i18n', 'testhooks.js']);
const args = process.argv.slice(2);

function files(dir) {
  const out = [];
  for (const n of readdirSync(dir)) {
    if (SKIP.has(n)) continue;
    const p = join(dir, n), st = statSync(p);
    if (st.isDirectory()) out.push(...files(p)); else if (n.endsWith('.js')) out.push(p);
  }
  return out;
}

function walk(node, fn, parent) {
  if (!node || typeof node.type !== 'string') return;
  fn(node, parent);
  for (const k in node) {
    if (k === 'parent') continue;
    const v = node[k];
    if (Array.isArray(v)) for (const c of v) { if (c && typeof c.type === 'string') walk(c, fn, node); }
    else if (v && typeof v.type === 'string') walk(v, fn, node);
  }
}

const lineOf = (src, pos) => src.slice(0, pos).split('\n').length;
const GERMAN = /[äöüÄÖÜß]|\b(der|die|das|und|nicht|mit|ein|eine|ist|für|auf|noch|dein|deine|kein|bis|vom|zum|zur|Tag|Tage|Geld|kaufen|Strom)\b/;
const looksText = (s) => s && /[A-Za-zÄÖÜäöü]{3,}/.test(s) && /\s/.test(s.trim()) && GERMAN.test(s) && !/^[\w.-]+\/[\w./-]+$/.test(s);

function scan(file) {
  const src = readFileSync(file, 'utf8');
  let ast;
  try { ast = parseAst(src); } catch (e) { console.error(`${relative(ROOT, file)}: ${e.message}`); return { keys: [], raw: [] }; }
  const keys = [], raw = [], wrapped = new Set();
  walk(ast, (n) => {
    if (n.type === 'TaggedTemplateExpression' && n.tag.type === 'Identifier' && n.tag.name === 'T') {
      const q = n.quasi.quasis.map((x) => x.value.cooked);
      keys.push({ key: q.reduce((a, s, i) => (i ? `${a}{${i - 1}}${s}` : s), ''), line: lineOf(src, n.start) });
      wrapped.add(n.quasi.start);
    }
    if (n.type === 'CallExpression' && n.callee.type === 'Identifier') {
      const name = n.callee.name, a = n.arguments;
      const lit = (x) => (x && x.type === 'Literal' && typeof x.value === 'string' ? x.value : null);
      if (name === 't' && lit(a[0]) != null) { keys.push({ key: lit(a[0]), line: lineOf(src, n.start) }); wrapped.add(a[0].start); }
      if (name === 'tn' && lit(a[1]) != null && lit(a[2]) != null) { keys.push({ key: lit(a[2]), one: lit(a[1]), line: lineOf(src, n.start) }); wrapped.add(a[1].start); wrapped.add(a[2].start); }
    }
  });
  walk(ast, (n, p) => {
    if (wrapped.has(n.start)) return;
    if (p && p.type === 'ImportDeclaration') return;
    if (p && p.type === 'Property' && p.key === n) return; // Objekt-Schlüssel
    if (n.type === 'Literal' && typeof n.value === 'string' && looksText(n.value)) raw.push({ line: lineOf(src, n.start), text: n.value });
    if (n.type === 'TemplateLiteral' && !(p && p.type === 'TaggedTemplateExpression')) {
      const txt = n.quasis.map((x) => x.value.cooked).join('${…}');
      if (looksText(txt.replace(/<[^>]+>/g, ' '))) raw.push({ line: lineOf(src, n.start), text: txt });
    }
  });
  return { keys, raw };
}

const all = files(SRC).map((f) => ({ f: relative(ROOT, f), ...scan(f) }));

if (args[0] === '--raw') {
  const only = args[1];
  let n = 0;
  for (const x of all) {
    if (only && !x.f.includes(only)) continue;
    for (const r of x.raw) { console.log(`${x.f}:${r.line}  ${r.text.replace(/\s+/g, ' ').slice(0, 140)}`); n++; }
  }
  console.error(`${n} ungewrappte Texte (Heuristik)`);
  process.exit(0);
}

const map = new Map();
for (const x of all) for (const k of x.keys) {
  const e = map.get(k.key) || { key: k.key, at: [] };
  if (k.one) e.one = k.one;
  e.at.push(`${x.f}:${k.line}`);
  map.set(k.key, e);
}
const list = [...map.values()].sort((a, b) => a.key.localeCompare(b.key));
writeFileSync(join(ROOT, 'scripts/i18n/keys.json'), JSON.stringify(list, null, 1) + '\n');

const LANGS = ['en', 'fr', 'nl', 'es', 'pt-BR', 'ru', 'zh-Hans'];
const ph = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join(',');
const tags = (s) => (String(s).match(/<\/?[a-z]+/gi) || []).map((x) => x.toLowerCase()).sort().join(',');
if (args[0] === '--missing') {
  const d = (await import(pathToFileURL(join(SRC, 'i18n', `${args[1]}.js`)).href)).default;
  const miss = list.filter((e) => d[e.key] == null).map((e) => (e.one ? { key: e.key, one: e.one, at: e.at[0] } : { key: e.key, at: e.at[0] }));
  console.log(JSON.stringify(miss, null, 1));
  process.exit(0);
}
console.log(`${list.length} Schlüssel in ${all.filter((x) => x.keys.length).length} Dateien · ungewrappt (Heuristik): ${all.reduce((a, x) => a + x.raw.length, 0)}`);
for (const l of LANGS) {
  let d = {};
  try { d = (await import(pathToFileURL(join(SRC, 'i18n', `${l}.js`)).href)).default; } catch (e) { console.log(`${l}: fehlt`); continue; }
  const miss = list.filter((e) => d[e.key] == null).length;
  const stale = Object.keys(d).filter((k) => !map.has(k)).length;
  const bad = list.filter((e) => {
    const v = d[e.key]; if (v == null) return false;
    const vs = typeof v === 'string' ? [v] : Object.values(v);
    return vs.some((s) => ph(s).replace(/\{n\},?/, '') !== ph(e.key).replace(/\{n\},?/, '') || tags(s) !== tags(e.key));
  }).map((e) => e.key);
  console.log(`${l}: ${list.length - miss}/${list.length} übersetzt · ${stale} veraltet · ${bad.length} mit falschen Platzhaltern/Tags${bad.length ? ' – z. B. ' + JSON.stringify(bad[0]).slice(0, 120) : ''}`);
}
