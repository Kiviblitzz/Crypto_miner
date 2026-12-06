// Wandelt play/HASHWERK.html in eine Seite für das claude.ai-Artifact um (ohne eigenes html/head/body-Gerüst).
// Aufruf: npm run build:single && node scripts/to-artifact.mjs  [quelle] [ziel]
// Prüft am Ende, dass die Seite wirklich für sich allein läuft (keine Nachlade-Dateien, kein Google Fonts) – sonst Exit-Code 1.
import { readFileSync, writeFileSync } from 'node:fs';
const [, , src = 'play/HASHWERK.html', out = 'play/hashwerk-artifact.html'] = process.argv;
let html = readFileSync(src, 'utf8');
const head = html.match(/<head>([\s\S]*?)<\/head>/)[1];
const body = html.match(/<body>([\s\S]*?)<\/body>/)[1];
const styles = [...head.matchAll(/<style>[\s\S]*?<\/style>/g)].map((m) => m[0]).join('\n');
const scripts = [...head.matchAll(/<script type="module">[\s\S]*?<\/script>/g)].map((m) => m[0]).join('\n');
const page = `<title>HASHWERK</title>
<style>:root{color-scheme:dark}html,body{height:100%;background:#0b0e13}</style>
${styles}
${body}
${scripts}
`;
writeFileSync(out, page);
console.log(out, (page.length / 1024).toFixed(0), 'KB');

// Ein-Datei-Prüfung: alles, was der Browser nachladen müsste, fehlt im Artifact (und in play/HASHWERK.html).
const bad = [
  [/<script[^>]*\ssrc=/i, 'Script mit src (nicht eingebettet)'],
  [/<link[^>]*rel="(?:stylesheet|modulepreload)"[^>]*href="(?!data:)/i, 'Link auf eine Datei (CSS oder Modul)'],
  [/\b(?:import|export)\s*(?:[\w${},*\s]+from\s*)?["']\.{1,2}\/[^"']+\.js["']/, 'relativer Modul-Import (mehrere Chunks? npm run build:single baut mit --mode single)'],
  [/url\(\s*["']?(?!data:|#|blob:)[^)"'\s]+\.(?:woff2?|ttf|otf|png|jpe?g|webp|gif|svg|mp3|ogg|wav)\b/i, 'CSS-Verweis auf eine Datei (Schrift/Bild nicht eingebettet)'],
  [/fonts\.(?:googleapis|gstatic)\.com/i, 'Google Fonts'],
];
const found = bad.filter(([re]) => re.test(page)).map(([, why]) => why);
if (!/<script type="module">/.test(page)) found.push('kein eingebettetes Spiel-Modul');
if (found.length) { console.error(`✗ ${out} läuft so nicht allein: ${found.join(' · ')}`); process.exitCode = 1; }
else console.log('✓ eine Datei, nichts nachzuladen');
