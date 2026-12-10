// Technik-Szenarien (Runde 3: Leistung & Technik) – werden in scenarios.mjs an SCENARIOS angehängt.
// Abkürzungen über window.__hw (Standort freischalten, Geräte direkt in game.s.fac[…].objects) stehen jeweils in t.note().
// Hinweis: renderer.info zählt bei Grafikstufe „low“ (renderer.render + Viewmodel) nur den letzten render()-Aufruf –
// deshalb setzen die Szenarien info.autoReset = false und zählen ein Bild selbst.

const site = (t, id) => t.hw((fid) => { const { game, ui } = window.__hw; if (!game.s.unlocked.includes(fid)) game.s.unlocked.push(fid); ui.switchSite(fid); return game.s.current === fid; }, id);
const geoCount = (t) => t.hw(() => { const r = window.__hw.world.renderer; return { geo: r.info.memory.geometries, tex: r.info.memory.textures }; });
// Echtbild samt Schatten, Händen und allen aktiven Schluss-Pässen. Einmalige Raumaufnahme vorher abschließen.
const drawCalls = (t) => t.hw(() => {
  const w = window.__hw.world, info = w.renderer.info, auto = info.autoReset;
  if (w.buildQueue?.length || w.cablesLeft) w.syncObjects();
  w.renderFrame();
  try {
    info.autoReset = false; w.shadowDirty = true;
    let calls = 0, tris = 0;
    // Je eine fällige Schattenkarte pro Bild. Auch das teuerste Bild des Umlaufs zählt.
    for (let i=0; i<(w.quality === 'low' ? 1 : w.shadowOrder.length); i++) {
      info.reset(); w.renderFrame();
      calls = Math.max(calls,info.render.calls); tris = Math.max(tris,info.render.triangles);
    }
    return { calls, tris, programs: info.programs.map(p => p.id) };
  } finally { info.autoReset = auto; }
});
const budget = (t, id, frame, calls, tris) => {
  t.check(frame.calls <= calls, id + ' · ' + frame.calls + ' Draw-Calls (Budget ' + calls + ')');
  t.warn(frame.tris <= tris, id + ' · ' + frame.tris + ' Dreiecke (Budget ' + tris + ')');
};
// LOD-Stufen der Geräte aus Sicht der Kamera (hi/mid/lo) und Meshes je Stufe
const lodStats = (t) => t.hw(() => {
  const w = window.__hw.world, n = [0, 0, 0], meshes = [0, 0, 0]; w.camera.updateMatrixWorld();
  for (const e of w.entries.values()) { const l = e.group; if (!l.isLOD) continue; l.update(w.camera); const i = l.getCurrentLevel(); n[i]++; let m = 0; l.levels[i].object.traverse((o) => { if (o.isMesh && o.visible) m++; }); meshes[i] += m; }
  return { n, meshes };
});
// n Geräte eines Typs ohne Kosten aufstellen (Abkürzung, wie ein voller Standort im späten Spiel)
const fill = (t, fac, type, n, size, extra = null) => t.hw(([f, ty, k, sz, ex]) => {
  const g = window.__hw.game, s = g.s; let placed = 0;
  for (let i = 0; i < k; i++) { const sp = g.freeSpot(f, { size: sz }); if (!sp) break; s.fac[f].objects.push({ uid: s.nextUid++, type: ty, x: sp.x, z: sp.z, rot: sp.rot, coin: 'auto', broken: false, bought: s.day, ...(ex ? JSON.parse(JSON.stringify(ex)) : {}) }); placed++; }
  g.dayUpdate(true); g.emit('objects', f); return placed;
}, [fac, type, n, size, extra]);
// Shop-Vorschaubilder entstehen im Leerlauf (World.prepThumbs) und laden dabei geteilte Geometrien hoch – vor Speicher-Messungen abwarten
const thumbsDone = async (t) => { for (let i = 0; i < 40; i++) { await t.hw(() => window.__hw.world.prepThumbs()); if (await t.hw(() => { const w = window.__hw.world; return !w.thumbQ?.length && !w.thumbBusy; })) return true; await t.wait(400); } return false; };
const fullRz = async (t) => {
  const n1 = await fill(t, 'rz', 's19', 200, [0.5, 0.5]);
  const n2 = await fill(t, 'rz', 'rack', 80, [1, 1.5], { items: Array(12).fill({ id: 's19', b: 0 }) });
  return [n1, n2];
};
// Zeit für einen Standortwechsel (JS, blockierend) und Aufbau-Zustand direkt danach
const switchMs = (t, id) => t.hw((fid) => { const { game, ui, world } = window.__hw; if (!game.s.unlocked.includes(fid)) game.s.unlocked.push(fid); const t0 = performance.now(); ui.switchSite(fid); return { ms: performance.now() - t0, load: world.lastLoadMs, pending: world.buildQueue?.length || 0, entries: world.entries.size, objs: game.facObjects(fid).length }; }, id);

export const SCENARIOS_TECHNIK = [
  {
    name: 'tech-leck-wechsel', title: 'Standortwechsel lassen keine Geometrien im GPU-Speicher zurück',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: Standorte über window.__hw freigeschaltet und per ui.switchSite gewechselt');
      for (const id of ['werkstatt', 'kinder', 'halle', 'kinder']) { await site(t, id); await t.advance(300); await thumbsDone(t); } // einmal alles bauen (Vorlagen, Shader, Vorschaubilder)
      const a = await geoCount(t);
      for (let i = 0; i < 6; i++) { await site(t, 'werkstatt'); await t.advance(200); await site(t, 'kinder'); await t.advance(200); }
      await thumbsDone(t); const b = await geoCount(t);
      // v0.54.0: +18 Geometrien nach 6 Hin- und Rückwegen (Fundstücke: World.dropKeep, Briefe: syncLetters entfernen ohne disposeTree)
      t.check(b.geo - a.geo <= 2, `Geometrien nach 6× Wohnung↔Werkstatt stabil (vorher ${a.geo}, nachher ${b.geo})`);
      t.check(b.tex - a.tex <= 1, `Texturen stabil (vorher ${a.tex}, nachher ${b.tex})`);
    },
  },
  {
    name: 'tech-leck-treppe', title: 'Treppe Wohnung↔Keller: kein Wachstum, Wechsel unter 50 ms',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: Spielerhöhe direkt hinter die Wechselstelle gesetzt, dann World.checkHouseSwitch() wie im Spiel');
      const sw = () => t.hw(() => { const w = window.__hw.world, h = w.house; const y = w.facId === 'kinder' ? h.switchDown - 0.05 : h.switchUp + 0.05; w.player.pos.y = y - w.hoff[1]; const t0 = performance.now(); w.checkHouseSwitch(); return { ms: performance.now() - t0, fac: w.facId }; });
      // Shop-Vorschaubilder beider Etagen erst fertig rendern lassen (Leerlauf-Häppchen, landen im Modell-Cache – begrenzt, kein Leck),
      // sonst wächst der Zähler je nach Rechner-Tempo während der Messung (seit Runde 6b gibt es mehr Shop-Teile)
      const thumbs = () => t.hw(() => { const w = window.__hw.world; w.prepThumbs(); return (w.thumbQ?.length || 0) + (w.thumbBusy || w.thumbIdle ? 1 : 0); });
      await sw(); await t.advance(100); await thumbs(); await sw(); await t.advance(100); await thumbs();
      for (let i = 0; i < 120 && (await thumbs()) > 0; i++) await t.wait(250);
      const a = await geoCount(t); let worst = 0;
      for (let i = 0; i < 10; i++) { const r = await sw(); worst = Math.max(worst, r.ms); await t.advance(100); }
      const b = await geoCount(t);
      t.check(b.geo - a.geo <= 2, `Geometrien nach 10 Treppenwechseln stabil (vorher ${a.geo}, nachher ${b.geo})`);
      t.warn(worst < 50, `Szenenwechsel auf der Treppe höchstens 50 ms JS (gemessen ${worst.toFixed(1)} ms)`);
    },
  },
  {
    name: 'tech-drawcalls-rz', title: 'Volles Rechenzentrum: Draw-Calls im Rahmen (eine Fern-Stufe je Gerät)',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: RZ freigeschaltet, 200 S19 einzeln + 80 Racks à 12 kostenlos aufgestellt; Grafikstufe low');
      await site(t, 'rz'); await t.advance(300);
      const empty = await drawCalls(t);
      const [n1, n2] = await fullRz(t);
      await t.advance(300);
      const full = await drawCalls(t), lod = await lodStats(t);
      t.note(`RZ leer ${empty.calls} Calls, voll (${n1} einzeln + ${n2} Racks) ${full.calls} Calls, ${full.tris} Dreiecke`);
      t.note(`LOD-Stufen hi/mid/lo: ${lod.n.join('/')} Geräte, ${lod.meshes.join('/')} Meshes`);
      budget(t, 'RZ voll, niedrig', full, 600, 400000);
      // Blick quer durch die Halle (die meisten Geräte in der Fern-Stufe)
      await t.hw(() => { const w = window.__hw.world; w.player.setPose(w.def.w / 2, w.def.d - 1.2, 0, -0.12); w.player.apply(); });
      const across = await drawCalls(t); t.note(`Blick quer durchs volle RZ: ${across.calls} Calls`);
      await t.shot('rz-voll');
      // Auswahl per Fadenkreuz trifft weiter Geräte (auch zusammengefügte Fern-Stufen tragen die uid)
      const aim = await t.hw(() => { const w = window.__hw.world, o = window.__hw.game.facObjects('rz').find((q) => q.type === 's19'); w.player.setPose(o.x, o.z + 0.45, 0, -1.25); w.player.apply(); w.camera.updateMatrixWorld(); w.updateAim(); return { want: o.uid, got: w.aim?.uid || null }; });
      t.check(aim.got === aim.want, `Fadenkreuz trifft das S19 davor (erwartet ${aim.want}, getroffen ${aim.got})`);
      await t.shot('rz-nah');
    },
  },
  {
    name: 'tech-drawcalls-high', title: 'Sechs Standorte auf hoch, vollständige Bilder und warme Shader', quality: 'high',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: Halle mit 60 S19 hinten in der Halle (außer Sicht), RZ voll; gezählt wird die gesamte Renderkette');
      await site(t, 'halle'); await t.advance(300);
      const empty = await drawCalls(t);
      await fill(t, 'halle', 's19', 60, [0.5, 0.5]); await t.advance(300);
      const halle = await drawCalls(t);
      t.note(`Halle leer ${empty.calls}, mit 60 S19 ${halle.calls} Calls`);
      t.check(halle.calls - empty.calls < 300, `60 S19 in der Halle kosten unter 300 Calls (gemessen +${halle.calls - empty.calls}; v0.54.0: +685)`);
      await site(t, 'rz'); await t.advance(300); await fullRz(t); await t.advance(300);
      const rz = await drawCalls(t);
      t.note(`RZ voll (hoch): ${rz.calls} Calls, ${rz.tris} Dreiecke`);
      budget(t, 'RZ voll, hoch', rz, 1000, 1500000);
      const ids = ['kinder','keller','werkstatt','halle','rz','fjord'];
      for (const id of ids) {
        await site(t,id); await t.advance(80);
        const frame = await drawCalls(t); budget(t,id,frame,1000,1500000);
        await t.shot(id);
        if (id === 'kinder') {
          const time = await t.hw(() => window.__hw.game.s.frac);
          for (const [frac, label] of [[13/24,'tag'],[22/24,'nacht']]) {
            await t.hw(f => { window.__hw.game.s.frac = window.__hw.world.visFrac = f; },frac);
            await t.hw(() => { const w = window.__hw.world; w.updateDaylight(w.visFrac); w.renderFrame(); });
            await t.shot('wohnung-'+label);
          }
          await t.hw(f => { window.__hw.game.s.frac = window.__hw.world.visFrac = f; },time);
        }
      }
      await thumbsDone(t);
      const warmed = new Set(await t.hw(() => window.__hw.world.renderer.info.programs.map(p => p.id)));
      // Gleiche IDs: Auch ein zwischenzeitlich verworfenes und neu gelinktes Programm würde auffallen.
      for (const id of ids) {
        await site(t,id); await t.advance(80);
        const frame = await drawCalls(t), extra = frame.programs.filter(id => !warmed.has(id));
        if (extra.length) t.note(await t.hw(ids => window.__hw.world.renderer.info.programs
          .filter(p => ids.includes(p.id)).map(p => 'Programm ' + p.id + ' · ' + (p.name || p.cacheKey.split(',')[0])).join(', '), extra));
        t.check(extra.length === 0, id + ' · ' + extra.length + ' neu kompilierte Programme nach dem Vorwärmen');
        t.check(frame.programs.length === warmed.size, id + ' · Programme im warmen Rundgang ' + warmed.size + ' → ' + frame.programs.length);
      }
    },
  },
  {
    name: 'tech-wechsel-voll', title: 'Wechsel ins volle RZ: kurzer Block, Rest baut sich hinter der Blende auf',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: RZ freigeschaltet und gefüllt (200 S19 + 80 Racks), dann Wohnung ↔ RZ gewechselt');
      await site(t, 'rz'); await t.advance(300); await fullRz(t); await t.advance(300);
      await site(t, 'kinder'); await t.advance(300);
      const a = await switchMs(t, 'rz');
      t.note(`Wechsel ins volle RZ: ${a.ms.toFixed(0)} ms JS (loadFacility ${a.load?.toFixed?.(0)} ms), danach ${a.entries}/${a.objs} Geräte gebaut, ${a.pending} in der Warteschlange`);
      await t.advance(1200);
      const b = await t.hw(() => { const w = window.__hw.world; return { entries: w.entries.size, objs: window.__hw.game.facObjects('rz').length, pending: w.buildQueue?.length || 0 }; });
      t.check(b.entries === b.objs && !b.pending, `Nach 1,2 s steht alles (${b.entries}/${b.objs} Geräte, ${b.pending} offen)`);
      t.warn(a.ms < 500, `Wechsel ins volle RZ blockiert unter 500 ms (SwiftShader; v0.54.0: ≈ 1.300 ms)`);
      await site(t, 'kinder'); await t.advance(200);
      const c = await switchMs(t, 'rz'); t.note(`Zweiter Wechsel ins RZ: ${c.ms.toFixed(0)} ms`);
      await t.advance(1200);
      await t.shot('rz-nach-wechsel');
    },
  },
  {
    name: 'tech-aim-rz', title: 'Zielstrahl im vollen RZ kostet wenig',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: RZ gefüllt, updateAim 120× direkt aufgerufen (Kamera dreht sich langsam)');
      await site(t, 'rz'); await t.advance(300); await fullRz(t); await t.advance(300);
      const r = await t.hw(() => {
        const w = window.__hw.world, ms = []; w.player.setPose(w.def.w / 2, w.def.d / 2, 0, -0.1);
        for (let i = 0; i < 120; i++) { w.player.yaw = i * 0.05; w.player.apply(); w.camera.updateMatrixWorld(); const t0 = performance.now(); w.updateAim(); ms.push(performance.now() - t0); }
        ms.sort((a, b) => a - b); return { med: ms[60], max: ms[119] };
      });
      t.note(`updateAim: Median ${r.med.toFixed(2)} ms, max ${r.max.toFixed(2)} ms (v0.54.0: 1,7 / 5,5 ms)`);
      t.warn(r.med < 0.8, `updateAim im vollen RZ unter 0,8 ms (Median ${r.med.toFixed(2)} ms)`);
    },
  },
  {
    name: 'tech-spielstand', title: 'Spielstand nach 10 Spieljahren klein und schnell gespeichert',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: 10 Jahre game.advanceDay()');
      const r = await t.hw(() => {
        const g = window.__hw.game; g.s.cash = 1e7; for (let i = 0; i < 3650; i++) g.advanceDay();
        const js = JSON.stringify(g.s), t0 = performance.now(); g.save('test'); const ms = performance.now() - t0;
        let ls = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls += k.length + (localStorage.getItem(k) || '').length; }
        return { kb: js.length / 1024, ms, lsKB: ls / 1024, statsKB: JSON.stringify(g.s.stats).length / 1024 };
      });
      t.check(r.kb < 200, `Zustand nach 10 Jahren unter 200 KB (${r.kb.toFixed(1)} KB, davon stats ${r.statsKB.toFixed(1)} KB)`);
      t.check(r.lsKB < 2000, `localStorage gesamt unter 2 MB (${r.lsKB.toFixed(0)} KB)`);
      t.warn(r.ms < 30, `Speichern unter 30 ms (${r.ms.toFixed(1)} ms)`);
    },
  },
  {
    name: 'tech-shop-vorschau', title: 'Erster Klick auf eine Shop-Rubrik blockiert nicht lange (Vorschaubilder im Leerlauf)',
    async run(t) {
      await t.newGame('normal');
      t.note('Abkürzung: alle Funktionen frei (s.feat = null), 7 Jahre vorgespult, dann 4 s Leerlauf (Vorschaubilder entstehen nebenbei)');
      await t.hw(() => { const { game } = window.__hw; game.s.feat = null; game.s.cash = 1e9; for (let i = 0; i < 365 * 7; i++) game.advanceDay(); game.emit('objects', game.s.current); });
      for (let i = 0; i < 8; i++) { await t.advance(100); await t.wait(500); }
      const done = await thumbsDone(t);
      const pre = await t.hw(() => window.__hw.world.thumbs?.size || 0);
      t.check(done, 'Warteschlange der Vorschaubilder läuft leer');
      const r = await t.hw(() => {
        const { ui } = window.__hw; ui.toggleBuild(); const out = [];
        for (const b of [...document.querySelectorAll('#build .cats button')]) { const a = performance.now(); b.click(); out.push([b.textContent.trim(), Math.round(performance.now() - a)]); }
        const imgs = [...document.querySelectorAll('#build .thumb img')].filter((i) => i.src.startsWith('data:image/png')).length;
        ui.resume(); return { out, imgs };
      });
      const worst = Math.max(...r.out.map((x) => x[1]));
      t.note(`Vorschaubilder vorab fertig: ${pre}; Klickzeiten ${JSON.stringify(r.out)}`);
      // v0.54.0 unter SwiftShader: Rigs 1.042 ms, Miner 349 ms (World.thumbnail: readRenderTargetPixels je Gerätetyp, synchron)
      t.check(pre >= 5, `Vorschaubilder entstehen im Leerlauf (${pre} fertig, bevor der Shop aufgeht)`);
      t.warn(worst < 300, `Erster Rubrik-Klick unter 300 ms (SwiftShader; gemessen ${worst} ms)`);
      t.check(r.imgs > 0, `Shop zeigt Vorschaubilder (${r.imgs} in der letzten Rubrik)`);
    },
  },
  {
    name: 'tech-ladeanzeige', title: 'Modellfortschritt beim Start, auch wenn ein Modell fehlt',
    async run(t) {
      const url = t.page.url();
      const testen = async (page, fehler) => {
        const erstes = Promise.withResolvers(), rest = Promise.withResolvers();
        const glb = /\.glb(?:\?.*)?$/;
        let anfragen = 0, abgebrochen = 0;
        await page.route(glb, async (route) => {
          const zuerst = ++anfragen === 1;
          await (zuerst ? erstes.promise : rest.promise);
          await new Promise(resolve => setTimeout(resolve, 120));
          if (fehler && zuerst) {
            await route.abort();
            abgebrochen++;
          } else await route.continue();
        });
        const fall = fehler ? 'Ein GLB abgebrochen' : 'Gedrosselt';
        try {
          await page.goto(url, { waitUntil: 'commit', timeout: 180000 });
          const laden = page.locator('#laden');
          await laden.waitFor({ state: 'visible', timeout: 30000 });
          t.check(await laden.locator('span').textContent() === '0', fall + ' · Anzeige beginnt sichtbar bei 0 %');
          erstes.resolve();
          await page.waitForFunction(() => {
            const wert = document.querySelector('#laden progress')?.value;
            return wert > 0 && wert < 100;
          }, null, { timeout: 30000 });
          const prozent = await laden.locator('progress').evaluate(balken => balken.value);
          t.check(await laden.isVisible() && await laden.locator('span').textContent() === String(prozent),
            fall + ` · Balken und Text zeigen sichtbar ${prozent} %`);
          t.check(await page.evaluate(() => window.__hwLoading === 1 && !window.__hwBoot),
            fall + ' · Startschutz wartet auf die Modelle');
          rest.resolve();
          await laden.waitFor({ state: 'detached', timeout: 180000 });
          await page.waitForFunction(() => window.__hwBoot === 1, null, { timeout: 180000 });
          await page.locator('#btn-new').click({ timeout: 30000 });
          await page.locator('[data-diff="normal"]').waitFor({ state: 'visible', timeout: 30000 });
          t.check(true, fall + ' · Anzeige entfernt und Schwierigkeitswahl per Klick geöffnet');
          if (fehler) t.check(abgebrochen === 1, 'Genau ein GLB-Download wurde abgebrochen');
          await page.keyboard.press('Escape');
        } finally {
          erstes.resolve();
          rest.resolve();
          await page.unroute(glb);
        }
      };
      await testen(t.page, false);
      await t.boot();
      // Der absichtlich abgebrochene Request erzeugt einen Netzwerkfehler in der Konsole.
      const fehlerseite = await t.page.context().newPage();
      try {
        await fehlerseite.emulateMedia({ reducedMotion: 'reduce' });
        await testen(fehlerseite, true);
      } finally { await fehlerseite.close(); }
    },
  },
];
