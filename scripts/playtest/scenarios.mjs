// Playtest-Szenarien für scripts/playtest/playtest.mjs.
// Jedes Szenario startet in einem frischen Browser-Profil (keine Spielstände) auf dem Titelbild.
// Neue Szenarien einfach anhängen: { name, title, run: async (t) => { … } }. Werkzeuge stehen in playtest.mjs (toolkit).
// Regel: so spielen wie ein Mensch (Tasten, Klicks). Wo das nicht geht, Zustand über window.__hw setzen und mit t.note() sagen.
// Zeit läuft nur über t.advance(ms) / t.hold(taste, ms) (Schritt-Modus); Wartezeiten mit t.wait(ms) nur für Echtzeit-Timer im Spiel.

const words = (s) => (s || '').split(/\s+/).filter(Boolean).length;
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
];
