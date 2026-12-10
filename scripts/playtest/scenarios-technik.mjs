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
      // Auch Programme mitzählen, die innerhalb eines einzigen Bildes wieder verschwinden.
      const warmed = new Set(await t.hw(() => {
        const w = window.__hw.world, gl = w.renderer.getContext(), link = gl.linkProgram;
        w.warmLinks = 0;
        gl.linkProgram = function(program) { w.warmLinks++; return link.call(this,program); };
        return w.renderer.info.programs.map(p => p.id);
      }));
      try {
        for (const id of ids) {
          await site(t,id); await t.advance(80);
          const frame = await drawCalls(t);
          const sample = await t.hw(() => {
            const w = window.__hw.world, p = w.player, yaw = p.yaw, frac = w.visFrac;
            const ids = () => w.renderer.info.programs.map(p => p.id), views = [];
            try {
              w.updateDaylight(.5); w.renderFrame(); views.push(ids());
              p.yaw += Math.PI; p.apply();
              w.updateDaylight(23/24); w.renderFrame(); views.push(ids());
            } finally { p.yaw = yaw; p.apply(); w.updateDaylight(frac); w.renderFrame(); }
            views.push(ids());
            const links = w.warmLinks; w.warmLinks = 0;
            return { views, links };
          });
          t.check(sample.links === 0, id + ' · ' + sample.links + ' neu gelinkte Programme nach dem Vorwärmen');
          const views = [frame.programs, ...sample.views];
          const extra = [...new Set(views.flat())].filter(id => !warmed.has(id));
          if (extra.length) t.note(await t.hw(ids => window.__hw.world.renderer.info.programs
            .filter(p => ids.includes(p.id)).map(p => 'Programm ' + p.id + ' · ' + (p.name || p.cacheKey.split(',')[0])).join(', '), extra));
          t.check(views.every(v => v.length === warmed.size && v.every(p => warmed.has(p))),
            id + ' · Programme im warmen Rundgang ' + warmed.size + ' → ' + views.map(v => v.length).join('/'));
        }
      } finally {
        await t.hw(() => { const w = window.__hw.world; delete w.renderer.getContext().linkProgram; delete w.warmLinks; });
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

// Vom Mittelgang nach außen, vier Reihen und ein Gang. Der Eingang bleibt frei.
export function grossfarmReihen(count, blocked = []) {
  const spots = [];
  for (let i = 0; i < 80; i++) {
    const row = i % 2 ? 40 + (i >> 1) : 39 - (i >> 1), z = .25 + row * .5;
    if (row % 5 === 4 || Math.abs(z - 20) < .5) continue;
    for (let x = 3.25; x < 64; x += .5) {
      if (blocked.some(b => b.x0 < x + .25 && b.x1 > x - .25 && b.z0 < z + .25 && b.z1 > z - .25)) continue;
      spots.push({ x, z, rot: row % 5 < 2 ? 0 : 2 });
      if (spots.length === count) return spots;
    }
  }
  throw new Error('Zu wenig freie Stellplätze im Fjord');
}

const placeMiners = (t, spots) => t.hw(spots => {
  const { game, world } = window.__hw, s = game.s;
  s.fac[world.facId].objects = spots.map(p => ({ ...p, uid: s.nextUid++, type: 's19', mode: 'on', coin: 'BTC', hp: 100, dust: 0, bought: s.day }));
  game.dayUpdate(true);
  const t0 = performance.now(); world.syncObjects();
  const sm=game.summary[world.facId];
  return { ms: performance.now() - t0, running: [...sm.per.values()].filter(a => a.watt>0 && !sm.tripped && !sm.circuits?.[a.ck]?.tripped).length };
}, spots);
const finishFarm = t => t.hw(async () => {
  const w = window.__hw.world; let worst = 0, frames = 0;
  while (w.buildQueue?.length || w.cablesLeft || w.farm?.dirty || w.farm?.cablesDirty) {
    if (++frames > 1200) throw new Error('Aufbau bleibt stehen');
    await new Promise(requestAnimationFrame);
    const start = performance.now(); w.pumpBuild(); worst = Math.max(worst, performance.now() - start);
  }
  return { frames, worst, drawn: w.objGroup.children.reduce((n, o) => n + (o.isInstancedMesh ? o.count : 1), 0) };
});

SCENARIOS_TECHNIK.push({
  name: 'tech-grossfarm', title: '3.000 laufende S19 im Fjord, Ansehen und halber Abbau',
  quality: 'high', viewport: { width: 1366, height: 768 },
  async run(t) {
    await t.newGame('normal');
    const blocked = await t.hw(() => {
      const { game, ui, world } = window.__hw, s = game.s;
      s.feat = null; s.flags.tutor = 0; s.flags.miningStarted = true; s.loose = {};
      s.speed = 0; s.day = Math.floor(Date.UTC(2021, 5, 1) / 86400000); s.frac = .5;
      s.unlocked.push('fjord'); ui.tipps?.setOn(false); ui.resume(); ui.switchSite('fjord', { quiet: true });
      return world.room.blocked;
    });
    const setup = await placeMiners(t,grossfarmReihen(3000, blocked));
    t.check(setup.running === 3000, `${setup.running} S19 ziehen Strom`);
    const built = await finishFarm(t);
    t.check(built.drawn === 3000, `${built.drawn} Geräte in der Szene`);
    t.note(`syncObjects ${setup.ms.toFixed(1)} ms, ${built.frames} weitere Bilder, längster Aufbauschritt ${Math.max(setup.ms, built.worst).toFixed(1)} ms`);
    await t.advance(100);
    const frame = await t.hw(() => {
      const w = window.__hw.world, info = w.renderer.info, auto = info.autoReset;
      w.renderFrame(); let calls = 0, triangles = 0, ms = 0;
      try {
        info.autoReset = false; w.shadowDirty = true;
        for (let i = 0; i < 30; i++) {
          info.reset(); const start = performance.now(); w.renderFrame(); ms += performance.now() - start;
          calls = Math.max(calls, info.render.calls); triangles = Math.max(triangles, info.render.triangles);
        }
      } finally { info.autoReset = auto; }
      return { calls, triangles, ms: ms / 30 };
    });
    t.check(frame.calls <= 600, `Höchstens 600 Draw-Calls, gemessen ${frame.calls}`);
    t.check(frame.triangles <= 1500000, `Höchstens 1,5 Mio. Dreiecke, gemessen ${frame.triangles}`);
    t.note(`renderFrame über 30 Bilder im Mittel ${frame.ms.toFixed(2)} ms (Ziel RX 6800: 12 ms)`);
    await t.shot('volle-halle');
    const aim = await t.hw(() => {
      const { game, world: w } = window.__hw;
      const o = game.facObjects('fjord').find(o => o.x === 32.25 && o.z === 19.25);
      const y = w.entries.get(o.uid).group.userData.bbox.getCenter(w.player.pos.clone()).y;
      w.player.setPose(o.x, 20, 0, Math.atan2(y - 1.62, 20 - o.z));
      w.updateAim();
      return { uid: o.uid, hit: w.aim?.uid };
    });
    t.check(aim.hit === aim.uid && /Swarm S19 Pro/.test(await t.page.locator('#prompt').innerText()), 'Fadenkreuz zeigt den S19 im Mittelgang');
    await t.press('KeyE');
    t.check(await t.hw(id => window.__hw.ui.inspUid === id, aim.uid) && await t.page.locator('#inspector').isVisible(), 'E öffnet genau diesen Miner');
    await t.press('Escape');
    await t.hw(() => {
      const { game, world } = window.__hw;
      game.s.fac.fjord.objects = game.facObjects('fjord').filter((_, i) => i % 2 === 0);
      game.dayUpdate(true); world.syncObjects();
    });
    const rest = await finishFarm(t);
    t.check(rest.drawn === 1500 && await t.hw(() => {
      const { world, game } = window.__hw;
      return world.entries.size === 1500 && game.facObjects('fjord').every(o => world.entries.has(o.uid));
    }), `Nach dem Abbau sind dieselben 1.500 Geräte in Spielstand und Szene (${rest.drawn} gezeichnet)`);
  },
});

// 180 tatsächlich gezeichnete Bilder der normalen Spielschleife. Die GPU-Abfragen erst
// nach der Serie abholen, damit kein synchrones Warten die Bildabstände verlängert.
export async function ultraFrames() {
  const w = window.__hw.world, gl = w.renderer.getContext();
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const queries = [], intervals = [], yaw = w.player.yaw, render = w.renderFrame;
  const sampleCount = 180, warm = 24;
  const start = performance.now();
  let frame = 0, previous = 0, timer, throttled = false;
  const info=w.renderer.info;
  const previousReset=info?.autoReset;
  let maxCalls=0, maxTriangles=0, warmPrograms=0, newPrograms=0;
  if (info) info.autoReset=false;
  if (ext) gl.getParameter(ext.GPU_DISJOINT_EXT);
  try {
    await new Promise((resolve,reject) => {
      timer = setTimeout(() => reject(new Error('180 vollständige Bilder fehlen')),120000);
      w.renderFrame = function() {
        const now = performance.now();
        w.player.yaw = yaw + .32*Math.sin(frame*.034);
        w.player.apply();
        const record = frame > warm && intervals.length < sampleCount;
        const query = record && ext ? gl.createQuery() : null;
        if (info) info.reset();
        if (query) { queries.push(query); gl.beginQuery(ext.TIME_ELAPSED_EXT,query); }
        try { render.call(w); }
        catch (error) { reject(error); return; }
        finally { if (query) gl.endQuery(ext.TIME_ELAPSED_EXT); }
        if (frame===warm) warmPrograms=info?.programs.length || 0;
        if (record) {
          intervals.push(now-previous); throttled ||= !!w.throttled || !!w.capMs;
          if (info) {
            maxCalls=Math.max(maxCalls,info.render.calls); maxTriangles=Math.max(maxTriangles,info.render.triangles);
            newPrograms=Math.max(newPrograms,info.programs.length-warmPrograms);
          }
        }
        previous = now; frame++;
        if (intervals.length === sampleCount) resolve();
      };
      window.__hwRealtime();
    });
  } finally {
    clearTimeout(timer); w.renderFrame = render; w.player.yaw = yaw; w.player.apply();
    if (info) info.autoReset=previousReset;
    if (intervals.length !== sampleCount) queries.forEach(q=>gl.deleteQuery(q));
    window.advanceTime(16);
  }
  let gpu;
  try {
    if (queries.length === sampleCount) {
      const last = queries.at(-1), until = performance.now()+3000;
      while (!gl.getQueryParameter(last,gl.QUERY_RESULT_AVAILABLE) && performance.now()<until)
        await new Promise(requestAnimationFrame);
      if (gl.getQueryParameter(last,gl.QUERY_RESULT_AVAILABLE) && !gl.getParameter(ext.GPU_DISJOINT_EXT)) {
        const times = queries.map(q => gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);
        if (times.every(ms=>Number.isFinite(ms) && ms>0)) gpu = times;
      }
    }
  } finally { queries.forEach(q=>gl.deleteQuery(q)); }
  return { gpu, intervals, throttled, quality:w.quality, width:gl.drawingBufferWidth, height:gl.drawingBufferHeight,
    elapsed:performance.now()-start, samples:w.msaaScene?.samples || 1,maxCalls,maxTriangles,newPrograms };
}

export function frameStats(values) {
  const ms = [...values].sort((a,b)=>a-b), mid = Math.floor(ms.length/2);
  return { median:(ms[mid]+ms[Math.floor((ms.length-1)/2)])/2, p95:ms[Math.ceil(ms.length*.95)-1] };
}

SCENARIOS_TECHNIK.push({
  name:'tech-fps-ultra', title:'1440p auf Ultra, sechs Standorte, Nachtschicht und 3.000 laufende S19',
  quality:'ultra', viewport:{ width:2560,height:1440 },
  async run(t) {
    await t.page.bringToFront();
    const hardware = await t.hw(() => ({ name:window.__hw.world.glName, soft:window.__hw.world.glSoft }));
    t.note('Renderer ' + hardware.name);
    if (!t.check(process.env.PLAYTEST_GPU==='1' && hardware.name && !hardware.soft,'Hardwarebeschleunigung aktiv (PLAYTEST_GPU=1)')) return;
    await t.newGame('normal');
    await t.hw(() => {
      const { world,ui,game } = window.__hw, s = game.s;
      s.feat=null; s.flags.tutor=0; s.flags.miningStarted=true; s.loose={}; s.speed=0;
      s.day=Math.floor(Date.UTC(2021,5,1)/86400000); s.frac=.5; s.fac.halle.power=2;
      for (const id of ['keller','werkstatt','halle','rz','fjord']) if (!s.unlocked.includes(id)) s.unlocked.push(id);
      game.dayUpdate(true);
      ui.tipps?.setOn(false); ui.resume(); world.setRenderScale(1); world.setFpsLimit(0);
    });
    const measure = async label => {
      await finishFarm(t); await t.advance(200);
      const r = await t.hw(ultraFrames);
      t.check(r.quality==='ultra' && r.width===2560 && r.height===1440 && r.intervals.length===180,
        label+' · 180 Bilder auf Ultra bei 2560 × 1440');
      t.check(!r.throttled,label+' · Anwendung aktiv und ohne Bildratenlimit');
      const wall = frameStats(r.intervals), timing = r.gpu ? frameStats(r.gpu) : wall;
      const fmt = s => `Median ${s.median.toFixed(2)} ms · P95 ${s.p95.toFixed(2)} ms`;
      t.note(`${label} · ${r.gpu ? 'GPU' : 'Bildabstand ohne Begrenzer'} · ${fmt(timing)} · ${r.samples} Geometrie-Samples` +
        (r.gpu ? ' · Bildabstand '+fmt(wall) : '') +
        ` · bis ${r.maxCalls} Draw-Calls / ${r.maxTriangles} Dreiecke · ${r.newPrograms} neue Programme`);
      t.check(timing.median<=16.6,label+' · Median ≤ 16,6 ms');
      t.warn(timing.p95<=16.6,label+' · P95 ≤ 16,6 ms');
      if (r.gpu) t.check(wall.median<=16.7,label+' · Bildabstand im Median ≤ 16,7 ms');
    };
    for (const id of ['kinder','keller','werkstatt','halle','rz','fjord']) {
      await site(t,id); await measure(id);
      if (id === 'halle') {
        const spots = await t.hw(() => {
          const w=window.__hw.world, slots=[];
          for (let z=2.75; z<w.def.d-.5; z+=.5) for (let x=.75; x<w.def.w-.5; x+=.5) {
            if (Math.floor(z*2)%5===0 || Math.abs(x-8)<.8 || slots.length>=600) continue;
            if (!w.room.blocked.some(b=>x+.25>b.x0 && x-.25<b.x1 && z+.25>b.z0 && z-.25<b.z1))
              slots.push({ x,z,rot:Math.floor(z*2)%5<3 ? 0 : 2 });
          }
          return slots;
        });
        const full = await placeMiners(t,spots);
        await t.hw(() => { const {game,world}=window.__hw; game.s.frac=world.visFrac=23/24; world.updateDaylight(world.visFrac); });
        t.check(full.running===spots.length && spots.length>256,`Nachtschicht mit ${full.running} laufenden S19`);
        await measure('Halle 23 Uhr · '+spots.length+' S19');
        await t.hw(() => { window.__hw.game.s.frac=window.__hw.world.visFrac=.5; });
      }
      if (id === 'fjord') {
        const blocked = await t.hw(() => window.__hw.world.room.blocked);
        const full = await placeMiners(t,grossfarmReihen(3000,blocked));
        t.check(full.running===3000,full.running+' laufende S19 im Fjord');
        await measure('Fjord · 3.000 S19');
      }
    }
  },
});
