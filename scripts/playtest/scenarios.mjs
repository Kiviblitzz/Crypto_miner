// Playtest-Szenarien für scripts/playtest/playtest.mjs.
// Jedes Szenario startet in einem frischen Browser-Profil (keine Spielstände) auf dem Titelbild.
// Neue Szenarien einfach anhängen: { name, title, run: async (t) => { … } }. Werkzeuge stehen in playtest.mjs (toolkit).
// Regel: so spielen wie ein Mensch (Tasten, Klicks). Wo das nicht geht, Zustand über window.__hw setzen und mit t.note() sagen.
// Zeit läuft nur über t.advance(ms) / t.hold(taste, ms) (Schritt-Modus); Wartezeiten mit t.wait(ms) nur für Echtzeit-Timer im Spiel.

import { toDay } from '../../src/data/history.js';
import { DIFFICULTY, CHAPTERS } from '../../src/data/world.js';
import { ACHIEVEMENTS } from '../../src/data/achievements.js';
import { EVENT, EVENTS } from '../../src/data/events.js';
import { KEEPSAKES } from '../../src/data/story.js';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fmtCoin } from '../../src/sim/game.js';
import { SCENARIOS_WELT } from './scenarios-welt.mjs';
// Code, der hinter einem Kommentar verschwunden ist („… // Notiz when: { … },“): erst Code, dann // , im Kommentar mindestens zwei „name: Wert“ und ein Komma am Ende
const SRC = join(import.meta.dirname, '../../src');
const jsFiles = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? jsFiles(join(d, e.name)) : e.name.endsWith('.js') ? [join(d, e.name)] : []));
function swallowed() {
  const out = [], kv = /\b[a-zA-Z_]\w*:\s*(\{|\[|'|\(|\d|true|false)/g;
  for (const f of jsFiles(SRC)) readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
    let q = null, at = -1;
    for (let j = 0; j < l.length; j++) { const c = l[j]; if (q) { if (c === '\\') j++; else if (c === q) q = null; continue; } if (c === "'" || c === '"' || c === '`') { q = c; continue; } if (c === '/' && l[j + 1] === '/' && l[j - 1] !== ':') { at = j; break; } }
    if (at <= 0 || !l.slice(0, at).trim()) return; // reine Kommentarzeilen (Doku) zählen nicht
    const c = l.slice(at + 2).trim();
    if ((c.match(kv) || []).length >= 2 && /,$/.test(c)) out.push(`${f.slice(SRC.length + 1)}:${i + 1}`);
  });
  return out;
}
import { UI_SCENARIOS } from './scenarios-ui.mjs';
import { SCENARIOS_DATEN } from './scenarios-daten.mjs';
import { SCENARIOS_BOERSE } from './scenarios-boerse.mjs';
import { SCENARIOS_SIM } from './scenarios-sim.mjs';
import { SCENARIOS_TECHNIK } from './scenarios-technik.mjs';
import { SCENARIOS_ECHT } from './scenarios-echt.mjs';
import { SCENARIOS_MENUE_C } from './scenarios-menue-c.mjs';
import { SCENARIOS_GERAETE } from './scenarios-geraete.mjs'; // Pool/Solo, Vermieten, Dual-Mining, Heizungs-Miner
import { SCENARIOS_STROM } from './scenarios-strom.mjs'; // Stromtarif, Elektrik mit Opa, Sensoren, Fensterabluft, Trockenkühler
import { SCENARIOS_WELTBETRIEB } from './scenarios-weltbetrieb.mjs';
import { SCENARIOS_MODELLE } from './scenarios-modelle.mjs';
import { SCENARIOS_BETRIEB } from './scenarios-betrieb.mjs';
import { SCENARIOS_TIPPS_BETRIEB } from './scenarios-tipps-betrieb.mjs';
import { SCENARIOS_PROGRESSION } from './scenarios-progression.mjs';
import { SCENARIOS_SKALA } from './scenarios-skala.mjs';
import { SCENARIOS_EINKAUF } from './scenarios-einkauf.mjs'; // Lager, Vorbestellen, Gebrauchtmarkt, Serienbau, FPGA-Bausatz
import { SCENARIOS_PRUEFER6B } from './scenarios-pruefer6b.mjs'; // Funde des Code-Prüfers nach Runde 6b
import { SCENARIOS_NACHT } from './scenarios-nacht.mjs';

const words = (s) => (s || '').split(/\s+/).filter(Boolean).length;
// sichtbar: nicht .hidden, hat eine Fläche, nicht unsichtbar gestellt (offsetParent taugt nicht: bei position: fixed immer null)
const visible = (page, sel) => page.evaluate((q) => { const e = document.querySelector(q); if (!e || e.classList.contains('hidden') || !e.getClientRects().length) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none'; }, sel);
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);

export const SCENARIOS = [
  {
    name: 'titel', title: 'Titelbild lädt, Version stimmt',
    async run(t) {
      const st = await t.state('Titelbild');
      t.check(st.screen === 'title', `Titelbild sichtbar (screen=${st.screen})`);
      const ver = await t.page.textContent('#ver');
      t.check(ver?.trim() === `v${t.version}`, `Versionsnummer im Menü = v${t.version} (steht da: ${ver?.trim()})`);
      for (const id of ['#btn-new', '#btn-settings']) t.check(await t.page.isVisible(id), `Knopf ${id} sichtbar`);
      await t.shot('titel');
    },
  },
  {
    name: 'neues-spiel', title: 'Neues Spiel bis nach dem Aufwachen',
    async run(t) {
      await t.newGame('normal');
      const st = await t.state('nach dem Aufwachen');
      t.check(st.screen === 'play' || st.screen === 'ui', `Im Spiel (screen=${st.screen})`);
      t.check(st.date?.startsWith('2010-10'), `Startdatum Oktober 2010 (${st.date})`);
      t.check(Number.isFinite(st.cash), `Geld ist eine Zahl (${st.cash})`);
      t.check(!!st.goal, `Ziel-Zeile vorhanden („${st.goal}“)`);
      t.warn(words(st.goal) <= 8, `Ziel-Zeile kurz (Wunschprofil: 5–6 Wörter, hat ${words(st.goal)})`);
      await t.shot('aufgewacht');
    },
  },
  {
    name: 'laufen', title: 'Laufen mit WASD in der Wohnung',
    async run(t) {
      await t.newGame('normal');
      let st = await t.state('vor dem Laufen');
      if (st.screen !== 'play') { await t.press('Escape'); await t.wait(400); st = await t.state('Fenster zu'); }
      const a = st.player;
      await t.hold('KeyW', 1200); await t.hold('KeyD', 600);
      st = await t.state('nach dem Laufen');
      const d = Math.hypot(st.player.x - a.x, st.player.z - a.z);
      t.check(d > 0.3, `Spieler bewegt sich (${d.toFixed(2)} m)`);
      t.check(st.player.y > -0.5 && st.player.y < 3, `Spieler bleibt auf dem Boden (y=${st.player.y})`);
      await t.shot('gelaufen');
    },
  },
  {
    name: 'ducken', title: 'Mit V ducken, geduckt gehen und wieder aufstehen',
    async run(t) {
      await t.newGame('normal');
      if ((await t.state('nach dem Aufwachen')).screen !== 'play') { await t.press('Escape'); await t.wait(400); }
      const read = () => t.hw(() => {
        const { player: p, camera } = window.__hw.world;
        return { eye: p.eye, height: camera.position.y - p.pos.y, speed: p.speed };
      });
      await t.page.keyboard.down('KeyV'); await t.advance(50);
      const mid = await read();
      t.check(mid.eye > 1.01 && mid.eye < 1.61, `Augenhöhe federt ein (${mid.eye.toFixed(2)} m)`);
      await t.advance(250);
      const low = await read();
      t.check(Math.abs(low.height - 1) < 0.02, `Kamera im Ducken auf ${low.height.toFixed(2)} m`);
      await t.page.keyboard.down('KeyW'); await t.advance(150);
      const walking = await read();
      t.check(Math.abs(walking.speed - 1.3) < 0.02, `Geducktes Gehen mit ${walking.speed.toFixed(2)} m/s`);
      await t.page.keyboard.up('KeyW'); await t.page.keyboard.up('KeyV'); await t.advance(500);
      const up = await read();
      t.check(Math.abs(up.height - 1.62) < 0.01 && up.speed === 0, 'Nach dem Loslassen steht der Spieler aufrecht und still');
    },
  },
  {
    name: 'esc-reihenfolge', title: 'Esc: erst Fenster zu, dann Pause',
    async run(t) {
      await t.newGame('normal');
      let st = await t.state('Start');
      if (st.screen !== 'play') { await t.press('Escape'); await t.wait(400); st = await t.state('erstes Fenster zu'); t.check(st.screen === 'play' && !st.paused, `Esc schließt das Fenster nach dem Aufwachen, ohne Pause (screen=${st.screen}, paused=${st.paused})`); }
      await t.press('Escape'); await t.wait(450);
      st = await t.state('Esc im Spiel');
      t.check(st.paused, 'Esc im Spiel öffnet die Pause');
      await t.page.click('#pause-settings'); await t.wait(400);
      t.check(await t.page.evaluate(() => document.body.classList.contains('settings-open')), 'Einstellungen öffnen aus der Pause');
      await t.shot('einstellungen');
      await t.press('Escape'); await t.wait(450);
      st = await t.state('Esc in Einstellungen');
      const settingsOpen = await t.page.evaluate(() => document.body.classList.contains('settings-open'));
      t.check(!settingsOpen && st.paused, `Esc schließt erst die Einstellungen, Pause bleibt (Einstellungen offen=${settingsOpen}, paused=${st.paused})`);
      await t.press('Escape'); await t.wait(450);
      st = await t.state('Esc in Pause');
      t.check(!st.paused && st.screen === 'play', `Nächstes Esc: weiterspielen (paused=${st.paused}, screen=${st.screen})`);
    },
  },
  {
    name: 'zeitraffer', title: 'Ein Spieljahr ohne Eingriff (Simulation stabil?)',
    async run(t) {
      await t.newGame('normal');
      // Vor dem ersten PC steht die Zeit im Spiel still (main.js) – also erst wie ein Spieler den Start-PC zusammenbauen und einschalten
      t.note('Anlernen (Brief, Teile, Start-PC) per window.__hw abgekürzt, dann 365 Tage ohne Eingriff.');
      await t.hw(() => { const { game: g } = window.__hw; g.readLetter('deniz'); g.readLetter('papa'); for (const k of Object.keys(g.s.loose || {})) g.pickUp(k); for (const k of ['mobo', 'cpu', 'psu']) g.installLoose(1, k); g.startMining(1); });
      const a = await t.state('Start');
      const r = await t.hw(() => { const { game } = window.__hw; const t0 = performance.now(); for (let i = 0; i < 365; i++) game.advanceDay(); return { ms: performance.now() - t0 }; });
      await t.advance(1200); // Anzeige und Ticker ziehen nach (aktualisieren sich etwa einmal pro Sekunde)
      const b = await t.state('nach 365 Tagen');
      t.check(daysBetween(a.date, b.date) >= 364, `365 Tage vergangen (${a.date} → ${b.date})`);
      t.check(Number.isFinite(b.cash) && Number.isFinite(b.netWorth), `Geld und Vermögen sind Zahlen (${b.cash} / ${b.netWorth})`);
      t.warn(r.ms / 365 < 20, `Simulation schnell genug (${(r.ms / 365).toFixed(1)} ms pro Spieltag)`);
      const goal = await t.hw(() => { window.__hw.ui.goals(); return document.getElementById('goals').textContent.replace(/\s+/g, ' ').trim(); });
      t.check(!!goal, `Ziel-Zeile nach einem Jahr nicht leer („${goal}“)`);
      t.note(`Nach einem Jahr ohne Eingriff: ${b.cash} $ bar, ${b.unread} ungelesene Nachrichten, Ziel „${goal}“`);
      await t.shot('ein-jahr-spaeter');
    },
  },
  {
    name: 'speichern-laden', title: 'Speichern, neu laden, Weiterspielen',
    async run(t) {
      await t.newGame('normal');
      await t.hw(() => { for (let i = 0; i < 12; i++) window.__hw.game.advanceDay(); });
      await t.advance(1200);
      const a = await t.state('vor dem Speichern');
      t.check(await t.hw(() => window.__hw.game.save('exit')) !== false, 'Speichern meldet Erfolg');
      await t.reload();
      t.check(await t.page.isVisible('#btn-continue'), 'Titelbild bietet „Weiterspielen“');
      await t.page.click('#btn-continue');
      await t.page.waitForFunction(() => document.getElementById('splash').classList.contains('hidden'), null, { timeout: 20000 });
      await t.advance(800);
      const b = await t.state('nach dem Laden');
      t.check(a.date === b.date, `Datum gleich nach dem Laden (${a.date} / ${b.date})`);
      t.check(Math.abs(a.cash - b.cash) < 1, `Geld gleich nach dem Laden (${a.cash} / ${b.cash})`);
      t.check(a.site === b.site, `Standort gleich (${a.site} / ${b.site})`);
      await t.shot('geladen');
    },
  },
  {
    name: 'standorte', title: 'Alle Standorte laden und rendern, hohe Grafik (Abkürzung)', quality: 'high',
    async run(t) {
      await t.newGame('normal');
      t.note('Standorte direkt freigeschaltet und gewechselt (window.__hw), nicht erlaufen.');
      for (const id of ['keller', 'werkstatt', 'halle', 'rz', 'fjord']) {
        const before = (await t.state()).errors;
        const ok = await t.hw((fid) => { const { game, ui } = window.__hw; if (!game.s.unlocked.includes(fid)) game.s.unlocked.push(fid); ui.switchSite(fid); return game.s.current === fid; }, id);
        await t.advance(1500);
        const fps = await t.fps(1500);
        const st = await t.state(`Standort ${id}`);
        t.check(ok && st.site === id, `Wechsel nach ${id}`);
        t.check(st.errors === before, `Keine neuen Fehler in ${id}`);
        t.note(`${id}: ${fps} fps (SwiftShader, nur zum Vergleichen), Qualität ${st.quality}`);
        await t.shot(id);
      }
    },
  },
  {
    name: 'rundgang', title: 'Rundgang: jede Ecke ansehen (Welt-Logik, Tag und Nacht)',
    async run(t) {
      await t.newGame('normal');
      let st = await t.state('Start');
      if (st.screen !== 'play') { await t.press('Escape'); await t.wait(400); }
      t.note('Blickrichtung und Tageszeit direkt gesetzt (window.__hw). Screenshots ansehen: Kabel ins Nichts, schwebende/durchdringende Objekte, falsche Größen, Licht ohne Quelle?');
      const look = async (label, yawDeg, pitch = -0.38) => {
        await t.hw(([y, p]) => { const pl = window.__hw.world.player; pl.yaw = (y * Math.PI) / 180; pl.pitch = p; }, [yawDeg, pitch]);
        await t.advance(100); await t.shot(label);
      };
      const room = async (site) => { for (const y of [0, 90, 180, 270]) await look(`${site}-blick-${y}`, y); await look(`${site}-boden`, 45, -1.1); };
      await room('wohnung');
      await t.hw(() => { const { game, world } = window.__hw; game.s.frac = 0.94; world.visFrac = 0.94; }); // 22:30 Uhr
      await t.advance(300);
      for (const y of [0, 180]) await look(`wohnung-nacht-${y}`, y);
      await t.hw(() => { const { game, world } = window.__hw; game.s.frac = 0.45; world.visFrac = 0.45; });
      const ok = await t.hw(() => { const { game, ui } = window.__hw; if (!game.s.unlocked.includes('keller')) game.s.unlocked.push('keller'); ui.switchSite('keller'); return game.s.current === 'keller'; });
      await t.advance(1200);
      t.check(ok, 'Keller geladen');
      await room('keller');
      st = await t.state('Ende Rundgang');
      t.check(st.player.y > -0.5 && st.player.y < 3, `Spieler steht auf dem Boden (y=${st.player.y})`);
    },
  },
  // ---------- Runde 1 (Loop): Spiel-Logik ----------
  {
    name: 'papa-sackgasse', title: 'Pleite in der Wohnung: Papa hilft bis 5.000 $ (Abkürzung)',
    async run(t) {
      await t.newGame('normal');
      t.note('Anlernen und 700 Tage per window.__hw (nur CPU, keine Karte); jede Mahnung mit Papa beantwortet.');
      const r = await t.hw(() => {
        const { game: g } = window.__hw; const s = g.s;
        g.readLetter('deniz'); g.readLetter('papa'); for (const k of Object.keys(s.loose || {})) g.pickUp(k); for (const k of ['mobo', 'cpu', 'psu']) g.installLoose(1, k); g.startMining(1);
        let refused = '';
        for (let i = 0; i < 700; i++) { g.advanceDay(); const o = s.ev.open; if (!o) continue; if (o.id === 'mahnung') { const why = g.papaHelpWhy(); if (!why) g.papaHelp(); else if (!refused && why !== 'Es ist nichts offen') refused = `${why} (Darlehen ${Math.round(g.papaLeft())} $)`; } s.ev.open = null; }
        return { cut: !!s.fac.kinder?.cut, loan: Math.round(g.papaLeft()), refused, blocker: g.blocker?.()?.text || '' };
      });
      t.check(!r.refused || r.loan >= 4500, `Papa hilft bis 5.000 $ (verweigert: „${r.refused || '-'}“)`);
      t.check(!r.cut || !!r.blocker, `Strom aus: Hindernis gemeldet („${r.blocker}“)`);
    },
  },
  {
    name: 'kein-angebot-nach-sieg', title: 'Nach der Milliarde kein Kaufangebot von Kral (Abkürzung)',
    async run(t) {
      await t.newGame('normal');
      const made = await t.hw((d) => { const { game: g } = window.__hw; const s = g.s; s.flags.miningStarted = true; s.flags.gmbh = true; s.fin.wonDay = d - 30; s.day = d; g.advanceDay(); return !!s.flags.offerMade; }, toDay('2021-05-26'));
      t.check(!made, 'Kein Kral-Angebot nach dem Sieg');
    },
  },
  {
    name: 'umschlag-geld', title: 'Papas Umschlag bringt das Startgeld (Abkürzung)',
    async run(t) {
      await t.newGame('normal');
      const r = await t.hw(() => {
        const { game: g } = window.__hw; const s = g.s; let ev = 0; g.on('cashIn', (a) => { ev += a; });
        const before = s.cash, env = s.envelope; g.readLetter('papa');
        return { before, env, after: s.cash, ev, total: s.papaLoan?.total };
      });
      t.check(r.before === 0 && r.env > 0, `Start ohne Geld, Umschlag mit ${r.env} $ (Konto ${r.before} $)`);
      t.check(r.after === r.total && r.ev === r.total, `Einstecken bucht ${r.total} $ (Konto ${r.after} $, Ereignis ${r.ev} $)`);
    },
  },
  {
    name: 'ziel-nach-rig2', title: 'Nach „Zwei PCs schürfen!“ ist der Grund fürs nächste Ziel sofort da (Abkürzung)',
    async run(t) {
      await t.newGame('normal');
      t.note('Anlernen, Karte und zweiter PC per window.__hw.');
      const r = await t.hw(() => {
        const { game: g } = window.__hw; const s = g.s;
        g.readLetter('deniz'); g.readLetter('papa'); for (const k of Object.keys(s.loose || {})) g.pickUp(k); for (const k of ['mobo', 'cpu', 'psu']) g.installLoose(1, k); g.startMining(1);
        g.buyPart('rhd5770', 1); g.installPart(1, 'rhd5770'); s.stats.sold = 1;
        const o = g.addObject('kinder', 'tower', 0.75, 0.75, 0, { mobo: 'h55', cpu: 'cel33', psu: 'psu400', gpus: ['rhd5770'] }, true); o.mode = 'auto'; o.os = 'xp'; g.dayUpdate(true);
        return { rig2: !!s.goals.rig2, krause: s.messages.some((m) => m.id === 'mKrause'), day: s.day };
      });
      t.check(r.rig2 && r.krause, `Herr Krause meldet sich gleich nach dem zweiten PC (rig2=${r.rig2}, mKrause=${r.krause})`);
    },
  },
  {
    name: 'endlos-halving', title: 'Freies Spiel: nur das Halving offen → Warteziel statt „Alle geschafft“ (Abkürzung)',
    async run(t) {
      await t.newGame('normal');
      const r = await t.hw((d) => {
        const { game: g } = window.__hw; const s = g.s; s.flags.miningStarted = true; s.flags.won = true; s.chapter = 6; s.day = d; // Kapitel 6 = nach dem letzten (CHAPTERS.length)
        for (const id of ['eh10', 'allplus', 'mw120', 'kraftwerk', 'stiftung', 'campus', 'cold1000', 'service', 'eigentum', 'bn10', 'kral']) s.egoals.done[id] = d;
        const go = g.endlessGoal(); return { id: go?.id, waiting: !!go?.waiting, text: go?.text || '' };
      }, toDay('2026-11-20'));
      t.check(r.id === 'halving' && r.waiting, `Warteziel Halving (id=${r.id}, waiting=${r.waiting}, „${r.text}“)`);
    },
  },
  // ---------- Runde 1 (Loop): Daten, Texte, Menüs ----------
  {
    name: 'schwierigkeit-namen', title: 'Schwierigkeit: Entspannt / Normal / Schwer, Esc und „Zurück“ führen zum Titel',
    async run(t) {
      t.check(['easy', 'normal', 'hard'].every((k) => DIFFICULTY[k]), 'IDs easy/normal/hard bleiben');
      t.check(DIFFICULTY.easy.name === 'Entspannt' && DIFFICULTY.normal.name === 'Normal' && DIFFICULTY.hard.name === 'Schwer', 'Namen Entspannt/Normal/Schwer');
      t.check(Object.values(DIFFICULTY).every((d) => !('tips' in d)), 'kein totes Feld „tips“ mehr');
      for (const d of Object.values(DIFFICULTY)) t.warn(words(d.desc) <= 7, `Beschreibung kurz: „${d.desc}“ (${words(d.desc)} Wörter)`);
      await t.state('Titelbild');
      await t.page.click('#btn-new'); await t.wait(300);
      const names = await t.page.evaluate(() => [...document.querySelectorAll('.diff-pick [data-diff]')].map((b) => b.dataset.diff + ':' + b.querySelector('.bt').firstChild.textContent.trim()));
      t.check(names.join(',') === 'easy:Entspannt,normal:Normal,hard:Schwer', `Knöpfe: ${names.join(', ')}`);
      await t.shot('wahl');
      await t.press('Escape'); await t.wait(300);
      t.check(!(await t.page.$('.diff-pick')) && (await visible(t.page, '#btn-new')), 'Esc: zurück zum Titelbild');
      await t.page.click('#btn-new'); await t.wait(300);
      const bk = await t.page.evaluate(() => { const b = document.querySelector('.dp-back'), r = b.getBoundingClientRect(); return { btn: b.classList.contains('btn'), h: Math.round(r.height), w: Math.round(r.width), txt: b.textContent.trim() }; });
      t.check(bk.btn && bk.h >= 40 && bk.w >= 100 && bk.txt === 'Zurück', `„Zurück“ ist ein richtiger Knopf, kein kleiner Text-Link (${JSON.stringify(bk)})`);
      await t.page.click('.dp-back'); await t.wait(300);
      t.check(!(await t.page.$('.diff-pick')) && (await visible(t.page, '#btn-new')), '„Zurück“: zurück zum Titelbild');
    },
  },
  {
    name: 'schwierigkeit-platzwahl', title: 'Mit Spielstand: Esc bei der Schwierigkeit führt zurück zur Platzwahl',
    async run(t) {
      await t.newGame('normal');
      await t.hw(() => window.__hw.game.save());
      await t.reload();
      await t.page.click('#btn-new'); await t.wait(300);
      t.check(await visible(t.page, '#svwin'), 'Platzwahl offen');
      await t.page.evaluate(() => [...document.querySelectorAll('#svwin .pick')].find((r) => /Frei/.test(r.textContent))?.click()); await t.wait(300);
      t.check(!!(await t.page.$('.diff-pick')), 'freier Platz → Schwierigkeitswahl');
      await t.press('Escape'); await t.wait(300);
      t.check(!(await t.page.$('.diff-pick')) && (await visible(t.page, '#svwin')), 'Esc: zurück zur Platzwahl');
      await t.press('Escape'); await t.wait(300);
      t.check(!(await visible(t.page, '#svwin')) && (await visible(t.page, '#btn-new')), 'noch mal Esc: Titelbild');
    },
  },
  {
    name: 'pause-ohne-hotkeys', title: 'Pause-Menü: nur Esc wirkt, Fenster-Tasten und Tempo nicht',
    async run(t) {
      await t.newGame('normal');
      let st = await t.state('Start');
      if (st.screen !== 'play') { await t.press('Escape'); await t.wait(400); }
      await t.hw(() => { const g = window.__hw.game; for (const f of ['build', 'market', 'skills', 'speed2']) g.s.feat[f] ||= 1; });
      t.note('Shop, Börse, Fähigkeiten und Tempo über window.__hw freigeschaltet');
      await t.press('Escape'); await t.wait(450);
      st = await t.state('Pause');
      t.check(st.paused, 'Esc öffnet die Pause');
      const sp0 = await t.hw(() => window.__hw.game.s.speed);
      for (const k of ['KeyB', 'KeyM', 'KeyT', 'Space', 'Digit2']) await t.press(k);
      const r = await t.hw(() => ({ paused: window.__hw.ui.paused, modal: window.__hw.ui.modalKind, build: document.body.classList.contains('show-build'), speed: window.__hw.game.s.speed }));
      t.check(r.paused && !r.modal && !r.build, `Pause bleibt, kein Fenster offen (${JSON.stringify(r)})`);
      t.check(r.speed === sp0, `Tempo unverändert (${sp0} → ${r.speed})`);
      t.check(await t.page.evaluate(() => document.querySelector('#pause-menu .bt')?.textContent === 'Hauptmenü'), 'Knopf heißt „Hauptmenü“');
      t.check(!(await visible(t.page, '#pause-quit')), '„Beenden“ im Browser versteckt');
      await t.press('Escape'); await t.wait(450);
      t.check(!(await t.hw(() => window.__hw.ui.paused)), 'Esc schließt die Pause wieder');
    },
  },
  {
    name: 'esc-mit-fokus', title: 'Esc wirkt auch, wenn ein Regler den Fokus hat',
    async run(t) {
      await t.newGame('normal');
      await t.hw(() => { const g = window.__hw.game; g.s.feat.skills ||= 1; window.__hw.ui.skills(); });
      t.note('Fähigkeiten über window.__hw geöffnet; Test-Regler eingefügt (im Spiel: Leistungsziel im Inspektor)');
      await t.wait(300);
      await t.page.evaluate(() => { const r = Object.assign(document.createElement('input'), { type: 'range' }); document.querySelector('.skt-head').append(r); r.focus(); });
      await t.press('Escape'); await t.wait(300);
      const r = await t.hw(() => ({ modal: window.__hw.ui.modalKind, mode: window.__hw.world.mode, focus: document.activeElement?.type || document.activeElement?.tagName }));
      t.check(!r.modal, `Fenster zu (${JSON.stringify(r)})`);
    },
  },
  {
    name: 'skills-1366', title: 'Fähigkeiten-Baum bei 1366×768: Äste und Namen ganz im Bild, Hilfezeile verdeckt nichts',
    async run(t) {
      await t.page.setViewportSize({ width: 1366, height: 768 });
      await t.newGame('normal');
      await t.hw(() => { window.__hw.game.s.feat.skills ||= 1; window.__hw.ui.skills(); });
      t.note('Fähigkeiten über window.__hw geöffnet');
      await t.wait(1800);
      const r = await t.page.evaluate(() => {
        const v = document.querySelector('.skt-view').getBoundingClientRect(), f = document.querySelector('.skt-foot');
        const fr = f.getBoundingClientRect(), hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const lanes = [...document.querySelectorAll('.skt-lane')].map((e) => ({ t: e.textContent, r: e.getBoundingClientRect() }));
        return { out: lanes.filter((l) => l.r.top < v.top || l.r.bottom > v.bottom || l.r.left < v.left || l.r.right > v.right).map((l) => l.t), under: lanes.filter((l) => hit(l.r, fr)).map((l) => l.t), foot: f.textContent };
      });
      t.check(!r.out.length, `alle Ast-Namen im Bild (draußen: ${r.out.join(', ') || '–'})`);
      t.check(!r.under.length, `Hilfezeile verdeckt keinen Ast-Namen (${r.under.join(', ') || '–'})`);
      t.check(/anklicken|Klick/.test(r.foot), `Hilfezeile sagt, dass man klickt (${r.foot})`);
      await t.shot('baum');
    },
  },
  {
    name: 'einstellungen-hoehe', title: 'Einstellungen: Karte bleibt beim Reiterwechsel gleich hoch',
    async run(t) {
      await t.page.click('#btn-settings'); await t.wait(300);
      const hs = [];
      const tabs = await t.page.evaluate(() => [...document.querySelectorAll('#settings .set-tab')].map((b) => b.dataset.t)); // „Sprache“ erst ab der zweiten Sprache (settings.js)
      t.check(['gfx', 'snd', 'ctl', 'keys', 'game'].every((x) => tabs.includes(x)) && !tabs.includes('lang'), `Reiter: ${tabs.join(', ')} (ohne „Sprache“, solange es nur Deutsch gibt)`);
      for (const tab of tabs) { await t.page.click(`.set-tab[data-t="${tab}"]`); await t.wait(150); hs.push(await t.page.evaluate(() => Math.round(document.querySelector('#settings .set-card').getBoundingClientRect().height))); }
      t.check(new Set(hs).size === 1, `gleiche Höhe (${hs.join(' / ')} px)`);
      await t.page.click('.set-tab[data-t="gfx"]'); await t.wait(150);
      t.check(await t.page.evaluate(() => /Bildschärfe/.test(document.querySelector('#settings .set-body').textContent) && !/Auflösung/.test(document.querySelector('#settings .set-body').textContent)), '„Bildschärfe“ statt „Auflösung“');
      t.check(!(await visible(t.page, '#btn-quit')), '„Beenden“ im Titel nur im Desktop-Build');
    },
  },
  {
    name: 'daten-kapitel6-tueftler-opa', title: 'Daten: Kapitel 6 endet mit bn1, Tüftler zählt Gelerntes, Opas Zähler kommt mit dem Nachtstrom-Ziel',
    async run(t) {
      const last = CHAPTERS[CHAPTERS.length - 1];
      const ids6 = last.goals.map((g) => g.id); // seit v0.55.0 Vermögens-Stufen davor – die Milliarde erfüllt sie alle mit
      t.check(ids6[ids6.length - 1] === 'bn1' && ids6.slice(0, -1).every((id) => /^nw\d+$/.test(id)), `Kapitel 6: endet mit bn1, davor nur Vermögens-Stufen (${ids6.join(',')})`);
      const eh1 = last.bonus.find((b) => b.id === 'eh1');
      t.check(!!eh1 && eh1.from({ goals: {} }) && !eh1.from({ goals: { eh1: 1 } }), 'eh1 ist Bonus – nur für Stände, die es nicht schon als Ziel haben');
      for (const ch of CHAPTERS) for (const b of ch.bonus || []) t.warn(words(b.text) <= 6, `Bonus kurz: „${b.text}“`);
      const tk = ACHIEVEMENTS.find((a) => a.id === 'tinker');
      t.check(!tk.check({ sk: { src: { a: 'pts', b: 'pts', c: 'msg', d: 'migr', e: 'pts' } } }), 'Tüftler: Geschenktes/Übernommenes zählt nicht');
      t.check(tk.check({ sk: { src: { a: 'pts', b: 'book', c: 'forum', d: 'pts', e: 'pts' } } }), 'Tüftler: fünf selbst gelernte reichen');
      const oz = EVENT.opazaehler, base = { unlocked: ['kinder', 'keller'], fac: { keller: { up: {} } }, stats: {}, goals: {}, chapter: 0 };
      t.check(!oz.when, 'Opas Zähler hängt an keinem Datum mehr');
      t.check(!oz.cond({ ...base }), 'Kapitel 0: noch nicht');
      t.check(oz.cond({ ...base, chapter: 1, goals: { openrig: 1 } }), 'Kapitel 1 nach dem offenen Rig: kommt');
      t.check(!oz.cond({ ...base, chapter: 1, goals: { openrig: 1, night: 1 }, stats: { idle: 0 } }) && oz.cond({ ...base, chapter: 1, goals: { night: 1 }, stats: { idle: 3 } }), 'nach dem Nachtstrom-Ziel nur, wenn Geräte stillstehen');
      t.check(!oz.cond({ ...base, chapter: 2, goals: { openrig: 1 }, fac: { keller: { up: { nightmeter: 5 } } } }), 'mit Zähler: nie wieder');
    },
  },
  {
    name: 'goxhack-cold', title: 'GoxBank-Hack: „Ab in die Cold-Wallet“ schaltet die Cold-Wallet frei',
    async run(t) {
      await t.newGame('normal');
      const d = toDay('2011-06-19');
      await t.hw((day) => { const g = window.__hw.game; g.s.flags.tutor = 0; g.s.flags.miningStarted = true; g.s.wallet.BTC.ex = 1; g.s.day = day; g.s.ev.later = []; for (let i = 0; i < 14 && g.s.ev.open?.id !== 'goxhack'; i++) { if (g.s.ev.open) g.s.ev.open = null; g.advanceDay(); } }, d);
      t.note('Datum auf Juni 2011, 1 BTC an der Börse und Anlernen aus, andere Ereignisse weggeklickt – über window.__hw');
      const id = await t.hw(() => window.__hw.game.s.ev.open?.id || null);
      if (!t.check(id === 'goxhack', `Ereignis offen: ${id}`)) return;
      const hadCold = await t.hw(() => window.__hw.game.has('cold'));
      await t.hw(() => window.__hw.game.chooseEvent(0));
      const r = await t.hw(() => ({ cold: window.__hw.game.has('cold'), btc: window.__hw.game.s.wallet.BTC }));
      t.check(r.cold, `Cold-Wallet freigeschaltet (vorher: ${hadCold})`);
      t.check(r.btc.cold > 0.9 && r.btc.ex < 0.01, `Coins liegen in der Cold-Wallet (${JSON.stringify(r.btc)})`);
    },
  },
  {
    name: 'quelltext-pruefung', title: 'Kein Code hinter Kommentaren verschwunden, Ereignis-Daten und Fundstücke vollständig',
    async run(t) {
      const sw = swallowed();
      t.check(!sw.length, `Kein Code hinter „//“ verschwunden (${sw.join(', ') || 'keiner'})`);
      const hz = EVENT.silberhochzeit;
      t.check(hz?.when?.date === '2019-03-08', `Perlenhochzeit hängt am 08.03.2019 (${JSON.stringify(hz?.when)})`);
      const ks = KEEPSAKES.filter((k) => !k.label || !k.name || !k.spot);
      t.check(!ks.length, `Fundstücke haben Name, Beschriftung und Platz (${ks.map((k) => k.id).join(', ') || 'alle'})`);
      const bad = EVENTS.filter((e) => e.when?.date != null && !(e.when.date >= '2009-01-03' && !Number.isNaN(Date.parse(e.when.date))));
      t.check(!bad.length, `Ereignisse mit Datum haben ein gültiges (${bad.map((e) => e.id).join(', ') || 'alle'})`);
    },
  },
  {
    name: 'zahlen-format', title: 'Coin-Beträge ohne Exponent („7,68e-7“) und mit Komma',
    async run(t) {
      for (const [v, want] of [[7.68e-7, '0,000000768'], [0.062, '0,0620'], [3.854, '3,854'], [0, '0']]) t.check(fmtCoin(v) === want, `fmtCoin(${v}) = „${fmtCoin(v)}“ (soll „${want}“)`);
    },
  },
  ...SCENARIOS_WELT,
  ...UI_SCENARIOS,
  ...SCENARIOS_DATEN,
  ...SCENARIOS_BOERSE,
  ...SCENARIOS_SIM,
  ...SCENARIOS_TECHNIK,
  ...SCENARIOS_ECHT,
  ...SCENARIOS_MENUE_C,
  ...SCENARIOS_GERAETE,
  ...SCENARIOS_STROM,
  ...SCENARIOS_WELTBETRIEB,
  ...SCENARIOS_MODELLE,
  ...SCENARIOS_BETRIEB,
  ...SCENARIOS_TIPPS_BETRIEB,
  ...SCENARIOS_PROGRESSION,
  ...SCENARIOS_SKALA,
  ...SCENARIOS_EINKAUF,
  ...SCENARIOS_PRUEFER6B,
  ...SCENARIOS_NACHT,
];
