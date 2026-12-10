// Rauchtest der Desktop-Fassung: erst `npx vite build`, dann `node scripts/playtest/electron-rauch.mjs`. Startet Electron, wartet aufs Spiel, meldet Konsolenfehler (z. B. CSP), macht ein Bild, schließt.
import { _electron as electron } from 'playwright';
const app = await electron.launch({ args: ['.'], cwd: process.cwd(), env: { ...process.env, HASHWERK_DEV: '0' } });
const errors = [];
const win = await app.firstWindow();
win.on('pageerror', (e) => errors.push(String(e)));
win.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await win.waitForFunction(() => window.__hw && window.render_game_to_text, null, { timeout: 60000 }).catch((e) => errors.push('Timeout: ' + e.message.split('\n')[0]));
await win.waitForTimeout(2500);
const info = await win.evaluate(() => ({ title: document.title, hw: !!window.__hw, glb: performance.getEntriesByType('resource').filter((e) => /\.glb/.test(e.name)).length, laden: !!document.querySelector('#laden, #loading, .laden'), screen: window.render_game_to_text ? JSON.parse(window.render_game_to_text()).screen : null, gl: (() => { const c = document.querySelector('canvas'); const g = c?.getContext('webgl2'); const e = g?.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : String(!!g); })() }));
await win.screenshot({ path: 'playtest-out/electron-rauch.png' });
console.log(JSON.stringify(info), 'Fehler:', errors.length, errors.slice(0, 5).join(' | ').slice(0, 600));
await app.close();
