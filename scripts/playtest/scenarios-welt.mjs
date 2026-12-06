// Welt-Szenarien (Räume, Kollision, Licht) – werden in scenarios.mjs an SCENARIOS angehängt.
// Abkürzungen über window.__hw (Standort, Blickrichtung, Pakete, Netzteil) stehen jeweils in t.note().

const pos = (t) => t.hw(() => { const p = window.__hw.world.player.pos; return { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2) }; });
const site = (t, id) => t.hw((fid) => { const { game, ui } = window.__hw; if (!game.s.unlocked.includes(fid)) game.s.unlocked.push(fid); ui.switchSite(fid); return game.s.current === fid; }, id);
const pose = (t, x, z, yaw, pitch = 0) => t.hw(([a, b, c, d]) => { window.__hw.world.player.setPose(a, b, c, d); }, [x, z, yaw, pitch]);
const playMode = async (t) => { const st = await t.state(); if (st.screen !== 'play') { await t.press('Escape'); await t.wait(400); } };

export const SCENARIOS_WELT = [
  {
    name: 'welt-heizkoerper', title: 'Heizkörper ist Sperrfläche, Wohnung hat genug Stellplätze',
    async run(t) {
      await t.newGame('normal');
      const r = await t.hw(() => {
        const { game, world } = window.__hw, L = world.roomLayout('kinder'), e = 0.001;
        const hit = (a, b) => a.x0 < b.x1 - e && a.x1 > b.x0 + e && a.z0 < b.z1 - e && a.z1 > b.z0 + e;
        const rad = L.blocked.find((b) => b.x0 === 1.0 && b.z0 === 0 && b.x1 === 2.05 && b.z1 === 0.2);
        const keep = [...L.doors.map((d) => ({ x0: d.c[0] - d.s[0] / 2 - 0.6, x1: d.c[0] + d.s[0] / 2 + 0.6, z0: d.c[2] - d.s[2] / 2 - 0.6, z1: d.c[2] + d.s[2] / 2 + 0.6 })), { x0: L.spawn.x - 0.6, x1: L.spawn.x + 0.6, z0: L.spawn.z - 0.6, z1: L.spawn.z + 0.6 }];
        const count = (bl) => { let n = 0; for (let z = 0.25; z <= 3.25 + 1e-9; z += 0.5) for (let x = 0.25; x <= 3.75 + 1e-9; x += 0.5) { const c = { x0: x - 0.25, x1: x + 0.25, z0: z - 0.25, z1: z + 0.25 }; if (!bl.some((b) => hit(b, c)) && !keep.some((b) => hit(b, c))) n++; } return n; };
        const fs = game.freeSpot('kinder', { size: [0.5, 0.5] });
        const fr = fs && { x0: fs.x - 0.25, x1: fs.x + 0.25, z0: fs.z - 0.25, z1: fs.z + 0.25 };
        return { rad: !!rad, before: count(L.blocked.filter((b) => b !== rad)), after: count(L.blocked), fs, inRad: !!(rad && fr && hit(rad, fr)) };
      });
      t.check(r.rad, 'Heizkörper-Sperrfläche x 1.0–2.05, z 0–0.2 vorhanden');
      t.check(r.fs && !r.inRad, `freeSpot('kinder', 0,5×0,5) liegt nicht im Heizkörper (${JSON.stringify(r.fs)})`);
      t.check(r.after >= 18, `Wohnung hat noch genug 0,5-m-Stellplätze (vorher ${r.before}, nachher ${r.after})`);
    },
  },
  {
    name: 'welt-leiste', title: 'Steckdosenleiste an der Wanddose, PC-Kabel nur mit Netzteil',
    async run(t) {
      await t.newGame('normal');
      t.note('Netzteil per window.__hw in den Start-PC gesetzt (statt im Keller holen).');
      const a = await t.hw(() => { const { world } = window.__hw; return { strip: world.room.strip || null, cable: !!world.pcCable }; });
      t.check(a.strip && a.strip.plug[2] < 0.15, `Leiste liegt an der Wand (Stecker-z ${a.strip?.plug?.[2]})`);
      t.check(!a.cable, 'Ohne Netzteil kein PC-Kabel');
      const b = await t.hw(() => { const { game, world } = window.__hw; game.s.fac.kinder.objects[0].parts.psu = 'psu400'; world.syncObjects(); return !!world.pcCable; });
      t.check(b, 'Mit Netzteil: Kabel vom Start-PC zur Leiste');
      const c = await t.hw(() => { const { game, world } = window.__hw; const o = game.s.fac.kinder.objects[0]; o.x = 3.25; o.z = 2.75; world.syncObjects(); const r = !!world.pcCable; o.x = 1.75; o.z = 0.75; world.syncObjects(); return r; });
      t.check(!c, 'PC weit weg von der Leiste: kein Kabel quer durchs Zimmer');
      await pose(t, 2.75, 1.15, 0.75, -0.5);
      await t.shot('leiste-pc-kabel');
    },
  },
  {
    name: 'welt-pakete', title: 'Acht Pakete vor der Tür überlappen nicht',
    async run(t) {
      await t.newGame('normal');
      t.note('Pakete per window.__hw angelegt.');
      const r = await t.hw(() => {
        const { game, world } = window.__hw;
        game.s.parcels = ['Grafikkarte', 'Netzteil', 'Kabel', 'Mainboard', 'Grafikkarte', 'Lüfter', 'Netzteil', 'RAM'].map((l, i) => ({ id: 'pt' + i, label: l, items: [], day: 1 }));
        world.parcelKey = null; world.syncParcels();
        const P = world.house.parcels.children.filter((g) => !g.userData.flying).map((g) => { const [w, h, d] = g.userData.size, c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y), x = g.position.x, z = g.position.z; return { id: g.userData.pid, y0: g.position.y, y1: g.position.y + h, pts: [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]) }; });
        const proj = (pts, ax) => { const v = pts.map((p) => p[0] * ax[0] + p[1] * ax[1]); return [Math.min(...v), Math.max(...v)]; };
        const sat = (A, B) => { for (const Q of [A, B]) for (let i = 0; i < 4; i++) { const p = Q[i], q = Q[(i + 1) % 4], ax = [q[1] - p[1], p[0] - q[0]], [a0, a1] = proj(A, ax), [b0, b1] = proj(B, ax); if (a1 <= b0 + 1e-6 || b1 <= a0 + 1e-6) return false; } return true; };
        const bad = []; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const A = P[i], B = P[j]; if (A.y1 > B.y0 + 1e-4 && B.y1 > A.y0 + 1e-4 && sat(A.pts, B.pts)) bad.push(A.id + '/' + B.id); }
        const xs = P.flatMap((p) => p.pts.map((q) => q[0])), zs = P.flatMap((p) => p.pts.map((q) => q[1]));
        return { n: P.length, bad, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs) };
      });
      t.check(r.n === 8, `8 Pakete modelliert (${r.n})`);
      t.check(!r.bad.length, `Keine Überlappung (${r.bad.join(', ') || 'keine'})`);
      t.check(r.x0 >= 4.18 && r.x1 <= 5.32 && r.z0 >= 3.55, `Stapel bleibt zwischen Flurwand, Brüstung und Türzarge (x ${r.x0.toFixed(2)}–${r.x1.toFixed(2)}, z ab ${r.z0.toFixed(2)})`);
      await pose(t, 4.75, 2.6, Math.PI, -0.6);
      await t.shot('pakete');
    },
  },
  {
    name: 'welt-hinweise', title: 'Fensterlicht, Werkbank-Hinweis, Sicherungskasten = Fenstername',
    async run(t) {
      await t.newGame('normal');
      t.note('Standorte und Uhrzeit per window.__hw gesetzt.');
      const w = await t.hw(() => { const { world } = window.__hw; return world.lightSpecs.map((s) => s.kind); });
      t.check(w.includes('window'), `Wohnung hat ein Fensterlicht vom Typ window (${w.join(', ')})`);
      const lk = await t.hw(() => { const { world } = window.__hw, i = world.lightSpecs.findIndex((s) => s.kind === 'window'), res = {}; for (const [k, f] of [['tag', 0.5], ['nacht', 22 / 24]]) { world.updateDaylight(f); res[k] = world.roomLights[i]?.intensity; } world.updateDaylight(world.visFrac); return res; });
      t.warn(lk.tag == null || lk.nacht < lk.tag * 0.5, `Fensterlicht nachts deutlich schwächer als mittags (${lk.nacht?.toFixed?.(2)} / ${lk.tag?.toFixed?.(2)})`);
      t.check(await site(t, 'werkstatt'), 'Wechsel in die Werkstatt');
      const wb = await t.hw(() => window.__hw.world.room.props.find((p) => p.label === 'Werkbank')?.hint);
      t.check(wb === 'Fähigkeiten', `Werkbank-Hinweis „Fähigkeiten“ (${wb})`);
      t.check(await site(t, 'keller'), 'Wechsel in den Keller');
      await t.advance(300);
      await pose(t, 5.3, 1.2, 0, 0.1); await t.advance(200);
      await t.state('vor dem Sicherungskasten');
      const fb = await t.hw(() => { const { game, world } = window.__hw; return { label: world.aim?.prop?.label, hint: world.aim?.prop?.hint, name: game.s.flags?.gmbh ? 'Firma' : 'Meine Bude' }; });
      t.check(fb.label === 'Sicherungskasten' && fb.hint === fb.name, `Sicherungskasten-Hinweis = Fenstername „${fb.name}“ (${fb.label}: ${fb.hint})`);
      await t.shot('sicherungskasten');
    },
  },
  {
    name: 'welt-noc', title: 'RZ: NOC-Glasraum nur durch die Tür betretbar, nicht bebaubar',
    async run(t) {
      await t.newGame('normal');
      t.note('RZ per window.__hw freigeschaltet, Startpunkte per setPose gesetzt; gelaufen wird mit W.');
      t.check(await site(t, 'rz'), 'Wechsel ins RZ');
      await t.advance(500); await playMode(t);
      const r = await t.hw(() => { const { world } = window.__hw; return { walk: world.room.blocked.some((b) => b.walk && b.x0 === 0 && b.z0 === 0 && b.x1 === 8.5), glas: world.collides(8.0, 2.0, 0.28), front: world.collides(4, 4.5, 0.28), tuer: world.collides(8.0, 3.75, 0.28) }; });
      t.check(r.walk, 'NOC ist Stellplatz-Sperre (walk: begehbar)');
      t.check(r.glas && r.front, 'Glaswände sind fest');
      t.check(!r.tuer, 'Türöffnung (z 3,35–4,15) ist frei');
      await pose(t, 11, 2.0, Math.PI / 2); await t.hold('KeyW', 1800);
      let p = await pos(t); t.check(p.x > 8.2, `Seitliche Glaswand hält auf (x ${p.x})`);
      await pose(t, 11, 3.75, Math.PI / 2); await t.hold('KeyW', 1800);
      p = await pos(t); t.check(p.x < 7.5, `Durch die Tür in den NOC (x ${p.x})`);
      await pose(t, 11, 3.45, Math.PI / 2); await t.hold('KeyW', 2200);
      p = await pos(t); t.check(p.x < 7.5, `30 cm neben der Mitte: Türzug führt trotzdem hinein (x ${p.x}, z ${p.z})`);
      await pose(t, 5.5, 3.8, -Math.PI / 2); await t.hold('KeyW', 1800);
      p = await pos(t); t.check(p.x > 8.5, `Und wieder heraus (x ${p.x})`);
      await pose(t, 4, 7.5, 0, -0.2); await t.shot('noc');
    },
  },
  {
    name: 'welt-ecken', title: 'Nicht an Kanten hängen bleiben (Brüstung, Kellertür), nie durch Wände',
    async run(t) {
      await t.newGame('normal');
      t.note('Startpunkte per setPose (Flur vor der Wohnung, Kellergang); gelaufen wird mit W.');
      await playMode(t);
      await pose(t, 5.27, 3.9, 0); await t.hold('KeyW', 1800);
      let p = await pos(t); t.check(p.z < 0.5, `Entlang der Brüstung an ihrem Ende vorbei (bis z ${p.z}, y ${p.y})`);
      await pose(t, 5.1, 1.6, 0); await t.hw(() => { window.__hw.world.player.yaw = (326 * Math.PI) / 180; }); await t.hold('KeyW', 700);
      await t.hw(() => { window.__hw.world.player.yaw = 0; }); const p0 = await pos(t); await t.hold('KeyW', 700);
      p = await pos(t); t.check(p.z < p0.z - 0.5, `Am Treppenpfosten nicht festgeklemmt (${p0.z} → ${p.z})`);
      await pose(t, 4.8, 4.0, Math.PI); await t.hold('KeyW', 1500);
      p = await pos(t); t.check(p.z < 4.33, `Flur-Rückwand hält auf (z ${p.z})`);
      await pose(t, 3.84, 3.22, (197 * Math.PI) / 180); await t.hold('KeyW', 2500); // schräg auf die Zarge zu, wie ein Spieler, der um die Ecke will
      p = await pos(t); t.check(p.x > 4.25, `Schräg an der Wohnungstür-Zarge nicht hängen geblieben (x ${p.x}, z ${p.z})`);
      t.check(await site(t, 'keller'), 'Wechsel in den Keller');
      await t.advance(500); await playMode(t);
      for (const z of [4.5, 3.6]) { await pose(t, 8.92, z, Math.PI / 2); await t.hold('KeyW', 1500); p = await pos(t); t.check(p.x < 6.8, `Kellerraumtür (0,84 m) von x 8,92 / z ${z} aus erreichbar (x ${p.x}, z ${p.z})`); }
    },
  },
  {
    name: 'welt-tasten', title: 'Regler schlucken keine Lauftasten, Esc beim Aufstellen pausiert nicht',
    async run(t) {
      await t.newGame('normal');
      await playMode(t);
      t.note('Fokus auf Test-Eingabefelder per window.__hw gesetzt.');
      const r = await t.hw(() => { const { world } = window.__hw, out = {};
        for (const ty of ['range', 'checkbox', 'text', 'number']) { const i = document.createElement('input'); i.type = ty; document.body.appendChild(i); i.focus(); world.player.keys = {}; i.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w', bubbles: true })); out[ty] = !!world.player.keys.KeyW; i.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w', bubbles: true })); i.remove(); }
        world.player.keys = {}; return out; });
      t.check(r.range && r.checkbox, `Regler/Häkchen im Fokus: W läuft trotzdem (${JSON.stringify(r)})`);
      t.check(!r.text && !r.number, 'Textfelder schlucken Tasten weiter');
      const e = await t.hw(() => { const { world, ui } = window.__hw; world.startPlacement('tower'); const before = !!world.placing; document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true, cancelable: true })); return { before, after: !!world.placing, paused: !!ui.paused }; });
      t.check(e.before && !e.after && !e.paused, `Esc beim Aufstellen bricht nur ab (${JSON.stringify(e)})`);
      await t.wait(500); await t.press('Escape'); await t.wait(300);
      t.check(await t.hw(() => !!window.__hw.ui.paused), 'Das nächste Esc öffnet die Pause');
    },
  },
  {
    name: 'welt-lichtuhr', title: 'Licht hängt höchstens eine Spielstunde hinter der Uhr',
    async run(t) {
      await t.newGame('normal');
      await playMode(t);
      t.note('Uhrzeit per window.__hw gesprungen (im Intro steht die Zeit).');
      const lag = () => t.hw(() => { const { game, world } = window.__hw; return ((game.s.frac - world.visFrac + 1) % 1) * 24; });
      await t.hw(() => { const { game } = window.__hw; game.s.speed = 3; game.s.frac = (game.s.frac + 3 / 24) % 1; });
      await t.advance(50); let l = await lag(); t.check(l <= 1.01, `Tempo 3, 3 h Sprung: Licht sofort höchstens 1 h hinterher (${l.toFixed(2)} h)`);
      await t.advance(1500); l = await lag(); t.check(l < 0.05, `… und holt dann auf (${l.toFixed(2)} h)`);
      await t.hw(() => { const { game } = window.__hw; const s2 = JSON.parse(JSON.stringify(game.s)); s2.frac = (game.s.frac + 0.4) % 1; game.s = s2; });
      await t.advance(50); l = await lag(); t.check(l < 0.01, `Neu geladener Stand: Licht sofort auf Spielzeit (${l.toFixed(2)} h)`);
      await t.hw(() => { window.__hw.game.s.speed = 1; });
    },
  },
  {
    name: 'haus-zu-fuss', title: 'Karte und Tür-Dialog teleportieren nie im Haus, Keller von draußen über die Haustür',
    async run(t) {
      await t.newGame('normal');
      t.note('Keller und Werkstatt per window.__hw freigeschaltet; Karte über ui.toggleMap, Klick auf einen Standort über ui.goSite.');
      await playMode(t);
      const r1 = await t.hw(() => {
        const { game, ui, world } = window.__hw; for (const f of ['keller', 'werkstatt']) if (!game.s.unlocked.includes(f)) game.s.unlocked.push(f);
        ui.toggleMap(); const map = !!world.empire, fac0 = world.facId; ui.goSite('keller');
        return { map, fac0, fac: world.facId, empire: !!world.empire, walk: ui.walkGoal?.id };
      });
      t.check(r1.map, 'Karte offen');
      t.check(r1.fac === r1.fac0 && !r1.empire && r1.walk === 'keller', `„Keller“ in der Karte: kein Szenenwechsel, Karte zu, Weg zeigen (${JSON.stringify(r1)})`);
      await t.advance(300); await playMode(t);
      t.check(await site(t, 'werkstatt'), 'Wechsel in die Werkstatt');
      await t.advance(500); await playMode(t);
      await t.hw(() => window.__hw.ui.goSite('keller'));
      await t.advance(800);
      const r2 = await t.hw(() => { const { world, ui } = window.__hw; const y = world.houseXYZ()[1]; return { fac: world.facId, where: world.houseWhere(), y: +y.toFixed(2), walk: ui.walkGoal?.id }; });
      t.check(r2.where === 'up' && r2.walk === 'keller', `Keller von der Werkstatt aus: Ankunft an der Haustür, Weg zum Keller (${JSON.stringify(r2)})`);
      await t.shot('ankunft-haustuer');
    },
  },
];
