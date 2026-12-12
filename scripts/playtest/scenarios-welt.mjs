// Welt-Szenarien (Räume, Kollision, Licht) – werden in scenarios.mjs an SCENARIOS angehängt.
// Abkürzungen über window.__hw (Standort, Blickrichtung, Pakete, Netzteil) stehen jeweils in t.note().

const pos = (t) => t.hw(() => { const p = window.__hw.world.player.pos; return { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2) }; });
const site = (t, id) => t.hw((fid) => { const { game, ui } = window.__hw; if (!game.s.unlocked.includes(fid)) game.s.unlocked.push(fid); ui.switchSite(fid); return game.s.current === fid; }, id);
const pose = (t, x, z, yaw, pitch = 0) => t.hw(([a, b, c, d]) => { window.__hw.world.player.setPose(a, b, c, d); }, [x, z, yaw, pitch]);
const playMode = async (t) => { const st = await t.state(); if (st.screen !== 'play') { await t.press('Escape'); await t.wait(400); } };
const lookParcel = (t, bild = false) => t.hw((ausschnitt) => {
  const w = window.__hw.world, P = w.player, ziel = w.parcelPos();
  if (!ziel) return;
  const dx = ziel[0] - P.pos.x, dz = ziel[2] - P.pos.z;
  const boden = w.house.points.parcels[1] - w.hoff[1];
  const y = ausschnitt ? boden + (ziel[1] - boden) * .55 : ziel[1];
  P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(y - P.pos.y - P.eye, Math.hypot(dx, dz)); P.apply();
}, bild);
const shotParcels = async (t, name) => {
  await pose(t, 4.52, 1.73, 0);
  await lookParcel(t, true); await t.advance(200); await t.shot(name);
};

export const SCENARIOS_WELT = [
  {
    name: 'kellertuer-dicht', title: 'Kellertür aus deckendem Material, Steckdose neben der Zarge',
    async run(t) {
      await t.newGame('normal'); await playMode(t); await site(t, 'keller');
      const r = await t.hw(() => {
        const { game, world: w } = window.__hw, room = w.room;
        const door = w.house.doors.keller.pivot, mats = new Set();
        door.traverse(n => { if (n.isMesh) mats.add(n.material); });
        const o = game.addObject('keller', 's9', 6.65, 3.1, 1, undefined, true);
        w.syncObjects();
        const cable = w.entries.get(o.uid)?.devCable;
        const path = w.devCableRoute(o, w.devExit(o), w.cablePlan(game.facObjects('keller'), []).context).path;
        return { count: mats.size, opaque: [...mats].every(m => !m.transparent && m.opacity === 1 && m.depthWrite),
          beside: path?.socket[0] > w.def.w - .03 && path.socket[2] < 3.34,
          separate: cable?.parent === room.root && !w.entries.get(o.uid).group.children.includes(cable) };
      });
      t.check(r.count > 0 && r.opaque, `${r.count} deckende Materialien am beweglichen Türblatt`);
      t.check(r.beside && r.separate, 'Dose neben der Zarge, Geräteauswahl umrandet das Kabel nicht');
    },
  },
  {
    name: 'deniz-abstand', title: 'Deniz steht seitlich vom Startblick und schaut zum Spieler',
    async run(t) {
      await t.newGame('normal'); await playMode(t); await site(t, 'werkstatt');
      const r = await t.hw(() => {
        const { world: w } = window.__hw;
        const p = w.people.children.find(n => n.userData.hit?.userData.prop.who === 'deniz');
        if (!p) return { distance: 0, forward: 1, facing: 0 };
        const dx = p.position.x - w.player.pos.x, dz = p.position.z - w.player.pos.z;
        const distance = Math.hypot(dx, dz), dir = w.camera.getWorldDirection(w.camera.position.clone());
        return { distance, forward: (dir.x * dx + dir.z * dz) / (Math.hypot(dir.x, dir.z) * distance),
          facing: -(Math.sin(p.rotation.y) * dx + Math.cos(p.rotation.y) * dz) / distance };
      });
      t.check(r.distance >= 2.5 && r.forward < .8 && r.facing > .95, `${r.distance.toFixed(2)} m Abstand, seitlich zum Startblick und zum Spieler gedreht`);
    },
  },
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
        const P = world.house.parcels.children.filter((g) => !g.userData.flying).map((g) => { const [w, h, d] = g.userData.size, c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y), x = g.position.x, z = g.position.z; return { id: g.userData.pid, x, z, y0: g.position.y, y1: g.position.y + h * g.scale.y, pts: [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]) }; });
        const proj = (pts, ax) => { const v = pts.map((p) => p[0] * ax[0] + p[1] * ax[1]); return [Math.min(...v), Math.max(...v)]; };
        const sat = (A, B) => { for (const Q of [A, B]) for (let i = 0; i < 4; i++) { const p = Q[i], q = Q[(i + 1) % 4], ax = [q[1] - p[1], p[0] - q[0]], [a0, a1] = proj(A, ax), [b0, b1] = proj(B, ax); if (a1 <= b0 + 1e-6 || b1 <= a0 + 1e-6) return false; } return true; };
        const bad = []; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const A = P[i], B = P[j]; if (A.y1 > B.y0 + 1e-4 && B.y1 > A.y0 + 1e-4 && sat(A.pts, B.pts)) bad.push(A.id + '/' + B.id); }
        const xs = P.flatMap((p) => p.pts.map((q) => q[0])), zs = P.flatMap((p) => p.pts.map((q) => q[1]));
        const [x, y, z] = world.house.points.parcels;
        const aufMatte = P.some(p => Math.hypot(p.x - x, p.y0 - y, p.z - z) < 1e-6);
        const tiefe = Math.max(...xs.map(a => Math.abs(a - x)));
        const breite = Math.max(...zs.map(b => Math.abs(b - z)));
        return { n: P.length, bad, aufMatte, tiefe, breite };
      });
      t.check(r.n === 8, `8 Pakete modelliert (${r.n})`);
      t.check(!r.bad.length, `Keine Überlappung (${r.bad.join(', ') || 'keine'})`);
      t.check(r.aufMatte && r.tiefe <= .086 && r.breite <= 1.291, `Stapel beginnt auf der Matte und bleibt im Lieferstreifen (±${r.tiefe.toFixed(2)} m in x, ±${r.breite.toFixed(2)} m in z)`);
      await shotParcels(t, 'pakete');
    },
  },
  {
    name: 'welt-hinweise', title: 'Fensterlicht, Werkbank-Hinweis, Sicherungskasten öffnen',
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
      await t.hw(() => {
        const { world } = window.__hw;
        const [x, y, z] = world.room.props.find((p) => p.action === 'breaker').c;
        world.player.setPose(x - 1.2, z, -Math.PI / 2, Math.atan2(y - 1.62, 1.2));
      });
      await t.advance(200);
      await t.page.waitForFunction(() => Number(getComputedStyle(document.getElementById('fade')).opacity) < .02);
      await t.state('vor dem Sicherungskasten');
      const fb = await t.hw(() => {
        const prompt = document.getElementById('prompt');
        return { aim: window.__hw.world.aim?.prop?.action, hint: prompt.classList.contains('hidden') ? '' : prompt.innerText };
      });
      t.check(fb.aim === 'breaker' && /Kasten öffnen/.test(fb.hint), `Am Kasten steht „Kasten öffnen“ (${fb.aim}: ${fb.hint})`);
      await t.shot('sicherungskasten');
      await t.press('KeyE');
      const title = await t.hw(() => document.querySelector('.breakerbox h2')?.innerText);
      t.check((await t.state()).window === 'breakerbox' && title === 'Sicherungskasten · Keller', `Kurzes E öffnet „Sicherungskasten · Keller“ (${title})`);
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
      const k0 = await t.hw(() => { const { world } = window.__hw; world.startPlacement('tower'); return { keys: (document.getElementById('keys')?.innerText || '').replace(/\s+/g, ' ').trim(), hint: (document.getElementById('hint')?.innerText || '').replace(/\s+/g, ' ').trim() }; });
      t.check(/Esc\s*Abbrechen/.test(k0.keys) && !/Menü/.test(k0.keys), `Aufstellen: Tastenleiste „Esc Abbrechen“ statt „Esc Menü“ („${k0.keys}“)`);
      t.check(/Klick setzen/.test(k0.hint), `Aufstellen: oben steht kurz, wie man setzt; Esc steht in der Tastenleiste („${k0.hint}“)`);
      await t.shot('aufstellen-tasten');
      const e = await t.hw(() => { const { world, ui } = window.__hw; const before = !!world.placing; document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true, cancelable: true })); return { before, after: !!world.placing, paused: !!ui.paused, keys: (document.getElementById('keys')?.innerText || '').replace(/\s+/g, ' ').trim() }; });
      t.check(e.before && !e.after && !e.paused, `Esc beim Aufstellen bricht nur ab (${JSON.stringify(e)})`);
      t.check(/Esc\s*Menü/.test(e.keys), `Danach wieder „Esc Menü“ („${e.keys}“)`);
      // Verschieben (Inspektor → Verschieben): dieselbe Leiste, echtes Esc bricht ab, der PC steht wieder da
      await t.wait(500);
      const mv = await t.hw(() => { const { world, game } = window.__hw, o = game.facObjects('kinder').find((x) => x.type === 'tower'); world.startPlacement('tower', o.uid); return { uid: o.uid, x: o.x, z: o.z, keys: (document.getElementById('keys')?.innerText || '').replace(/\s+/g, ' ').trim(), hint: (document.getElementById('hint')?.innerText || '').replace(/\s+/g, ' ').trim() }; });
      t.check(/Esc\s*Abbrechen/.test(mv.keys), `Verschieben: „Esc Abbrechen“ in der Tastenleiste („${mv.keys}“ · „${mv.hint}“)`);
      await t.press('Escape'); await t.wait(200); await t.advance(50);
      const mv2 = await t.hw((u) => { const { world, game, ui } = window.__hw, o = game.findObj(u); return { placing: !!world.placing, paused: !!ui.paused, x: o.x, z: o.z, vis: !!world.entries.get(u)?.group.visible, keys: (document.getElementById('keys')?.innerText || '').replace(/\s+/g, ' ').trim() }; }, mv.uid);
      t.check(!mv2.placing && !mv2.paused && mv2.x === mv.x && mv2.z === mv.z && mv2.vis, `Echtes Esc beim Verschieben: abgebrochen, PC am alten Platz, keine Pause (${JSON.stringify(mv2)})`);
      t.check(/Esc\s*Menü/.test(mv2.keys), `… und die Leiste sagt wieder „Esc Menü“ („${mv2.keys}“)`);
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

// ---------- Runde 2 (Fixer Welt) ----------
const look = (t, ex, ez, tx, ty, tz) => t.hw(([a, b, c, d, e]) => { const P = window.__hw.world.player; P.setPose(a, b, 0, 0); const dx = c - a, dz = e - b, dy = d - (P.pos.y + P.eye); P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(dy, Math.hypot(dx, dz)); P.apply(); }, [ex, ez, tx, ty, tz]);
SCENARIOS_WELT.push(
  {
    name: 'welt-platzgrund', title: 'Roter Platzier-Geist sagt warum, Klick auf Rot meldet sich',
    async run(t) {
      await t.newGame('normal'); await playMode(t);
      t.note('Gründe direkt über world.placeReason geprüft, dann Geist per startPlacement und Blick auf den Schreibtisch.');
      const r = await t.hw(() => { const { world, game } = window.__hw, def = { size: [0.5, 0.5] }, fs = game.freeSpot('kinder', def);
        return { desk: world.placeReason(def, 2.75, 0.25, 0), pc: world.placeReason(def, 1.75, 0.75, 0), bed: world.placeReason(def, 0.25, 2.25, 0), free: fs && world.placeReason(def, fs.x, fs.z, 0) }; });
      t.check(r.desk === 'Zu nah am Schreibtisch', `Schreibtisch: „${r.desk}“`);
      t.check(r.pc === 'Belegt', `Start-PC: „${r.pc}“`);
      t.check(r.bed === 'Zu nah an der Matratze', `Matratze: „${r.bed}“`);
      t.check(r.free === null, `Freier Platz ohne Grund (${r.free})`);
      await look(t, 2.75, 1.6, 2.75, 0, 0.3);
      const g = await t.hw(() => { const { world } = window.__hw, log = []; const prev = world.onPlaceWhy; world.onPlaceWhy = (w, click) => { log.push([w, !!click]); prev?.(w, click); };
        world.startPlacement('tower'); world.updatePlacement(); const why = world.placeWhy, valid = world.placing.valid; world.confirmPlacement(); const still = !!world.placing;
        return { why, valid, still, log }; });
      t.check(!g.valid && g.why === 'Zu nah am Schreibtisch', `Geist am Schreibtisch rot mit Grund (${g.why})`);
      t.check(g.log.some(([w, c]) => w === g.why && !c), 'onPlaceWhy beim Wechsel gemeldet');
      t.check(g.still && g.log.some(([w, c]) => w === g.why && c), `Klick auf Rot: onPlaceWhy(text, true), Platzieren bleibt offen (${JSON.stringify(g.log)})`);
      await t.shot('platz-rot-schreibtisch');
      const c = await t.hw(() => { const { world } = window.__hw; world.cancelPlacement(); return world.placeWhy; });
      t.check(c === null, 'Abbrechen setzt den Grund zurück');
    },
  },
  {
    name: 'welt-asic-kabel', title: 'Frei stehende Miner haben ein Kabel zur Wanddose',
    async run(t) {
      await t.newGame('normal');
      t.note('Keller per window.__hw freigeschaltet, Miner per game.addObject (gratis) aufgestellt.');
      t.check(await site(t, 'keller'), 'Wechsel in den Keller');
      await t.advance(400); await playMode(t);
      const r = await t.hw(() => { const { world, game } = window.__hw; const add = [['gla1', 3.25, 2.25, 0], ['s9', 4.75, 2.75, 1], ['m20', 5.75, 4.25, 2], ['gla1', 2.25, 4.25, 0]];
        for (const [ty, x, z, rot] of add) game.addObject('keller', ty, x, z, rot, undefined, true);
        world.syncObjects();
        return game.facObjects('keller').filter((o) => ['gla1', 's9', 'm20'].includes(o.type)).map((o) => { const e = world.entries.get(o.uid); return { t: o.type, cable: !!e?.devCable, sock: !!e?.devCable?.userData.sock }; }); });
      t.check(r.length >= 4, `Vier Miner stehen (${r.length})`);
      t.check(r.every((x) => x.cable), `Jeder hat ein Kabel (${JSON.stringify(r)})`);
      t.warn(r.filter((x) => x.sock).length >= 3, `Mindestens drei führen zur Wanddose (${r.filter((x) => x.sock).length})`);
      await look(t, 4.2, 4.6, 3.9, 0.2, 1.4); await t.advance(100);
      await t.shot('asic-kabel');
      await look(t, 4.4, 1.0, 5.9, 0.2, 4.6); await t.advance(100);
      await t.shot('asic-kabel-2');
    },
  },
  {
    name: 'welt-paketgroesse', title: 'Pakete nach Inhalt: Bausatz im großen Karton, Grafikkarte im kleinen',
    async run(t) {
      await t.newGame('normal');
      t.note('Pakete per window.__hw angelegt.');
      const r = await t.hw(() => { const { game, world } = window.__hw;
        game.s.parcels = [
          { id: 'pk1', label: 'Grafikkarte', items: [{ k: 'part', id: 'gpu_5770', n: 1 }], day: 1 },
          { id: 'pk2', label: 'PC-Gehäuse', items: [{ k: 'place', type: 'tower', parts: { mobo: null, cpu: null, psu: null, gpus: [] }, kit: { mobo: 'h55', cpu: 'cel33', psu: 'psu400', gpus: [] } }], day: 1 },
          { id: 'pk3', label: 'Mining-PC', items: [{ k: 'place', type: 'tower', ready: true, parts: { mobo: 'h55', cpu: 'cel33', psu: 'psu400', gpus: [] } }], day: 1 },
          { id: 'pk4', label: 'Swarm S9', items: [{ k: 'place', type: 's9' }], day: 1 },
          { id: 'pk5', label: 'Prozessor', items: [{ k: 'part', id: 'cel33', n: 1 }], day: 1 },
        ];
        world.parcelKey = null; world.syncParcels();
        const sz = {}; for (const g of world.house.parcels.children) if (!g.userData.flying) sz[g.userData.pid] = g.userData.size.map((v) => +v.toFixed(2));
        return { sz, kinds: game.s.parcels.map((p) => world.parcelKind(p.items)) }; });
      t.check(r.kinds.join(',') === 's,kit,xl,l,s' || r.kinds.join(',') === 'm,kit,xl,l,s', `Größen nach Inhalt (${r.kinds.join(', ')})`);
      t.check(r.sz.pk2[1] > r.sz.pk1[1] * 2, `Bausatz deutlich höher als die Grafikkarte (${r.sz.pk2} vs. ${r.sz.pk1})`);
      await shotParcels(t, 'paketgroessen');
    },
  },
  {
    name: 'welt-karte', title: 'Karte (K): keine Decken, deutsche Zahlen',
    async run(t) {
      await t.newGame('normal');
      t.note('Keller und Werkstatt per window.__hw freigeschaltet, Karte per world.showEmpire.');
      await playMode(t);
      const r = await t.hw(() => { const { game, world } = window.__hw; for (const f of ['keller', 'werkstatt']) if (!game.s.unlocked.includes(f)) game.s.unlocked.push(f);
        world.showEmpire(); const ceil = []; world.empire.traverse((m) => { if (m.isMesh && m.material?.name?.startsWith('ceil')) ceil.push(m.visible); });
        return { n: ceil.length, vis: ceil.filter(Boolean).length }; });
      t.check(r.n >= 2 && r.vis === 0, `Alle Decken in der Karte aus (${r.vis} von ${r.n} sichtbar)`);
      await t.advance(5000);
      await t.shot('karte');
      await t.hw(() => window.__hw.world.hideEmpire());
    },
  },
  {
    name: 'welt-nacht', title: 'Papa und Deniz gehen nachts nach Hause',
    async run(t) {
      await t.newGame('normal');
      t.note('Werkstatt per window.__hw, Uhrzeit per game.s.frac gesetzt.');
      t.check(await site(t, 'werkstatt'), 'Wechsel in die Werkstatt');
      await t.advance(400); await playMode(t);
      const at = (h) => t.hw((hh) => { const { game, world } = window.__hw; game.s.frac = hh / 24; world.updatePeople(0.016); return world.people.children.filter((p) => ['papa', 'deniz'].includes(p.userData.hit?.userData.prop?.who)).map((p) => p.userData.hit.userData.prop.who + ':' + p.visible); }, h);
      const day = await at(12), night = await at(22);
      t.check(day.length === 2 && day.every((x) => x.endsWith('true')), `Mittags da (${day.join(', ')})`);
      t.check(night.length === 2 && night.every((x) => x.endsWith('false')), `Um 22 Uhr weg (${night.join(', ')})`);
      await at(12);
      await pose(t, 6.5, 3.5, 0.35, 0.15); await t.advance(100);
      await t.shot('werkstatt-ladenschild');
    },
  },
  {
    name: 'welt-ziel-kellerteile', title: 'Unsichtbare Kellerteile sind in der Wohnung nicht greifbar und verdecken nichts',
    async run(t) {
      await t.newGame('normal'); await playMode(t);
      t.note('Blick per setPose/pitch auf die Weltpositionen der (ausgeblendeten) Kellerteile; updateAim direkt aufgerufen.');
      const r = await t.hw(() => { const { world } = window.__hw, P = world.player, out = [];
        const items = Object.entries(world.looseItems || {}).map(([k, g]) => [k, g.getWorldPosition(new window.__hw.world.camera.position.constructor())]);
        for (const [k, v] of items) for (const [ex, ez] of [[0.8, 0.8], [2.0, 1.5], [3.3, 1.8], [2.6, 1.2], [1.5, 2.8]]) {
          P.setPose(ex, ez, 0, 0); const dx = v.x - ex, dz = v.z - ez, dy = v.y - (P.pos.y + P.eye); P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.max(-1.5, Math.min(1.5, Math.atan2(dy, Math.hypot(dx, dz)))); P.apply(); world.camera.updateMatrixWorld();
          world.aimLockUntil = 0; world.updateAim(); out.push(world.aim?.loose ? k + '@' + ex + ',' + ez : null); }
        P.setPose(2.6, 1.15, 0, 0); { const dy = 1.08 - (P.pos.y + P.eye); P.yaw = 0; P.pitch = Math.atan2(dy, 1.02); P.apply(); world.camera.updateMatrixWorld(); } world.aimLockUntil = 0; world.updateAim();
        return { n: items.length, bad: out.filter(Boolean), mon: world.aim?.prop?.label || null, hidden: world.looseGroup ? !world.looseGroup.visible : null }; });
      t.note(`Kellerteile: ${r.n}, Gruppe ausgeblendet: ${r.hidden}`);
      t.check(!r.bad.length, `Nie ein Kellerteil im Ziel (${r.bad.join(', ') || 'keins'})`);
      t.check(r.mon === 'PC-Monitor', `Monitor bleibt greifbar (${r.mon})`);
    },
  },
  {
    name: 'welt-details-r2', title: 'Bilder: Nachttisch-Kabel, Kellergang-Rohr, Rolltor-Wand, Papas Ecke, RZ-Trasse',
    async run(t) {
      await t.newGame('normal'); await playMode(t);
      await look(t, 1.6, 2.4, 1.3, 0.25, 3.45); await t.advance(100); await t.shot('nachttisch-kabel');
      t.check(await site(t, 'werkstatt'), 'Wechsel in die Werkstatt');
      await t.advance(300); await playMode(t);
      await look(t, 4.5, 4.0, 9.9, 3.1, 4.25); await t.advance(100); await t.shot('werkstatt-rolltor-wand');
      t.note('Umzug per game.s.home.out gesetzt, Werkstatt neu geladen (Papas Ecke).');
      await t.hw(() => { const { game, world } = window.__hw; game.s.home = { ...(game.s.home || {}), out: true }; world._layouts = {}; world.loadFacility('werkstatt'); });
      await t.advance(300); await playMode(t);
      await look(t, 2.4, 6.0, 1.75, 0.3, 7.75); await t.advance(100); await t.shot('papa-ecke-pc');
      t.check(await site(t, 'rz'), 'Wechsel ins RZ');
      await t.advance(400); await playMode(t);
      await look(t, 9.5, 5.5, 13, 4.6, 7); await t.advance(100); await t.shot('rz-trasse');
    },
  },
  {
    name: 'welt-keller-marker', title: 'Keller-Marker führt über den Nischeneingang zur Kellertür (nicht an die Mauer)',
    async run(t) {
      await t.newGame('normal'); await playMode(t);
      t.note('Abkürzung: Spieler per setPose ans Ende der Kellertreppe gesetzt (Haus-Koordinaten), Szene wechselt wie beim Laufen (checkHouseSwitch)');
      const at = (x, z, yaw, pitch = -0.1) => t.hw(([a, b, c, d]) => { const w = window.__hw.world, o = w.hoff || [0, 0, 0]; w.player.setPose(a - o[0], b - o[2], c, d, -2.7 - o[1]); w.checkHouseSwitch(); w.player.apply(); const r = w.houseRoute('keller'), k = w.houseRoute('kinder'), o2 = w.hoff; const H = (p) => p && [+(p[0] + o2[0]).toFixed(2), +(p[1] + o2[1]).toFixed(2), +(p[2] + o2[2]).toFixed(2)]; return { where: w.houseWhere(), keller: H(r), kinder: H(k), niche: w.house.points.kellerNiche, door: w.house.points.kellerDoor }; }, [x, z, yaw, pitch]);
      const a = await at(6.25, 2.95, Math.PI);
      t.check(a.where === 'low', `Am Treppenende: Kellergang (${a.where})`);
      t.check(a.keller && Math.abs(a.keller[0] - a.niche[0]) < 0.01 && Math.abs(a.keller[2] - a.niche[2]) < 0.01, `Am Treppenende zeigt der Marker auf den Nischeneingang (${JSON.stringify(a.keller)})`);
      await t.advance(200); await t.shot('treppenende-marker');
      const b = await at(6.2, 3.8, Math.PI / 2);
      t.check(b.keller && Math.abs(b.keller[0] - b.door[0]) < 0.01, `Vor der Nische zeigt er auf die Kellertür (${JSON.stringify(b.keller)})`);
      await t.advance(200); await t.shot('nische-marker');
      const c = await at(6.2, 5.6, Math.PI);
      t.check(c.keller && Math.abs(c.keller[0] - c.niche[0]) < 0.01, `Hinten im Gang wieder über den Nischeneingang (${JSON.stringify(c.keller)})`);
      const d = await at(4.7, 3.85, -Math.PI / 2);
      t.check(d.kinder && Math.abs(d.kinder[0] - d.niche[0]) < 0.01, `Zurück aus der Nische erst in den Gang (${JSON.stringify(d.kinder)})`);
    },
  },
  {
    name: 'welt-paket-etikett', title: 'Paket: Schrift und Etikett sind von der Wohnungstür aus lesbar',
    async run(t) {
      await t.newGame('normal'); await playMode(t);
      t.note('Abkürzung: Paket per window.__hw angelegt, Spieler vor die Wohnungstür gesetzt (Blick aufs Paket)');
      await t.hw(() => { const { game, world } = window.__hw; game.s.parcels = [{ id: 'pe1', label: 'Grafikkarte', items: [{ k: 'part', id: 'rhd5770', n: 1 }], day: 1 }]; world.parcelKey = null; world.syncParcels(); });
      await pose(t, 4.49, 3.55, 0);
      await lookParcel(t, true);
      await t.advance(200);
      const r = await t.hw(() => { const w = window.__hw.world, g = w.house.parcels.children.find((c) => c.userData.pid === 'pe1'); const inner = g?.children[0]; return { n: g ? 1 : 0, rot: inner ? g.rotation.y + inner.rotation.y : null }; });
      t.check(r.n === 1 && Math.abs(r.rot - 3 * Math.PI / 2) < 0.02, `Paket liegt da, Etikett zur Tür gedreht (${JSON.stringify(r)})`);
      await t.shot('paket-von-der-tuer');
    },
  },
  {
    name: 'welt-sicherung', title: 'Sicherung raus: Licht flackert und geht aus, Monitor dunkel, Lüfter stehen; danach alles wieder an',
    async run(t) {
      await t.newGame('normal'); await playMode(t);
      t.note('Abkürzung: Abend eingestellt (s.frac), Sicherung direkt in game.summary gesetzt (wie bei Überlast) und wieder zurück');
      await t.hw(() => { const { game } = window.__hw; game.s.frac = 0.9; });
      await t.advance(400);
      const light = () => t.hw(() => { const w = window.__hw.world; let room = 0; w.roomLights.forEach((l, i) => { if (w.lightSpecs[i]?.kind === 'room') room += l.intensity; }); return { room: +room.toFixed(3), pw: w.pw ?? 1, led: +window.__hw.world.lampMats?.[0]?.emissiveIntensity?.toFixed?.(2) }; });
      await t.hw(() => { const w = window.__hw.world, P = w.player; P.setPose(2.0, 2.6, 0, -0.05); P.apply(); });
      await t.advance(100);
      const a = await light(); await t.shot('licht-an');
      await t.hw(() => { const { game } = window.__hw, id = game.s.current; game.summary[id].tripped = true; game.s.fac[id].tripped = true; });
      const flick = []; for (let i = 0; i < 6; i++) { await t.advance(100); flick.push((await light()).room); }
      await t.advance(800); const b = await light();
      t.note(`Raumlicht an ${a.room}, beim Rausfliegen ${flick.join(' / ')}, danach ${b.room}`);
      t.check(a.room > 0 && b.room < a.room * 0.15, `Raumlicht geht aus (vorher ${a.room}, danach ${b.room})`);
      t.check(new Set(flick).size > 2, `Licht flackert kurz (${flick.join(', ')})`);
      const mon = await t.hw(() => { const w = window.__hw.world; w.drawScreens(); const sc = w.room.screens.find((x) => x.kind === 'pc'); if (!sc) return null; const d = sc.canvas.getContext('2d').getImageData(0, 0, sc.canvas.width, sc.canvas.height).data; let m = 0; for (let i = 0; i < d.length; i += 4 * 97) m = Math.max(m, d[i], d[i + 1], d[i + 2]); return m; });
      t.check(mon === null || mon < 12, `Monitor ist schwarz (hellster Punkt ${mon})`);
      await t.shot('sicherung-raus');
      await t.hw(() => { const { game } = window.__hw, id = game.s.current; game.summary[id].tripped = false; game.s.fac[id].tripped = false; });
      await t.advance(900); const c = await light();
      t.check(Math.abs(c.room - a.room) < a.room * 0.05, `Licht wieder an (${c.room} statt ${a.room})`);
      await t.shot('licht-wieder-an');
    },
  },
  {
    name: 'welt-karte-schild', title: 'Karte (K): Standortschilder liegen während der Kamerafahrt nicht über der Geldanzeige',
    async run(t) {
      await t.newGame('normal');
      t.note('Keller und Werkstatt per window.__hw freigeschaltet, Karte per world.showEmpire, Schilder während der Fahrt auf den Bildschirm projiziert.');
      await playMode(t);
      await t.hw(() => { const { game, world } = window.__hw; for (const f of ['keller', 'werkstatt']) if (!game.s.unlocked.includes(f)) game.s.unlocked.push(f); world.showEmpire(); });
      const probe = () => t.hw(() => {
        const w = window.__hw.world, cam = w.camera, el = document.querySelector('#st-cash'), r = el?.getBoundingClientRect(), cv = w.renderer.domElement.getBoundingClientRect();
        let hit = 0, shown = 0;
        w.empire.children.filter((c) => c.isSprite).forEach((sp) => {
          if (!sp.visible || sp.material.opacity < 0.05) return; shown++;
          const p = sp.position.clone().project(cam), q = sp.position.clone(); q.x += sp.scale.x / 2; q.y += sp.scale.y / 2; const pq = q.project(cam);
          if (p.z > 1) return;
          const cx = cv.left + (p.x + 1) / 2 * cv.width, cy = cv.top + (1 - p.y) / 2 * cv.height, hw = Math.abs(pq.x - p.x) / 2 * cv.width, hh = Math.abs(pq.y - p.y) / 2 * cv.height;
          if (r && r.width && cx + hw > r.left && cx - hw < r.right && cy + hh > r.top && cy - hh < r.bottom) hit++;
        });
        return { hit, shown, t: w.transition ? +w.transition.t.toFixed(2) : 1 };
      });
      const seen = [];
      for (const ms of [150, 300, 450, 700, 1000, 1500, 2200, 3200]) { await t.advance(ms - (seen.at(-1)?.ms || 0)); const p = await probe(); seen.push({ ms, ...p }); if (ms === 450) await t.shot('karte-fahrt'); }
      await t.advance(2000); const end = await probe(); await t.shot('karte-ende');
      t.note(`Schilder über der Geldanzeige: ${seen.map((x) => `${x.ms} ms ${x.hit}/${x.shown}`).join(', ')}; am Ende ${end.hit}/${end.shown}`);
      t.check(seen.every((x) => x.hit === 0) && end.hit === 0, 'Kein Schild liegt über der Geldanzeige');
      t.check(end.shown >= 3, `Am Ende sind alle Schilder zu sehen (${end.shown})`);
      await t.hw(() => window.__hw.world.hideEmpire());
    },
  },
  {
    name: 'welt-mainboard-treffer', title: 'Mainboard im Kellerregal: aus normalem Abstand gut zu treffen',
    async run(t) {
      await t.newGame('normal');
      t.check(await site(t, 'keller'), 'Wechsel in den Keller');
      await t.advance(400); await playMode(t);
      t.note('Abkürzung: Spieler per setPose vors Regal gesetzt, Blick auf ein 5×5-Raster über dem Mainboard, updateAim direkt aufgerufen.');
      const r = await t.hw(() => {
        const { world } = window.__hw, P = world.player, g = world.looseItems?.mobo; if (!g) return null;
        const V = world.camera.position.constructor, out = [];
        const vis = []; g.traverse((c) => { if (c.isMesh && c.material.visible) vis.push(c); });
        const b = { x0: Infinity, x1: -Infinity, y: -Infinity, z0: Infinity, z1: -Infinity };
        g.updateMatrixWorld(true); for (const m of vis) { m.geometry.computeBoundingBox(); const q = m.geometry.boundingBox; for (const x of [q.min.x, q.max.x]) for (const y of [q.min.y, q.max.y]) for (const z of [q.min.z, q.max.z]) { const v = new V(x, y, z).applyMatrix4(m.matrixWorld); b.x0 = Math.min(b.x0, v.x); b.x1 = Math.max(b.x1, v.x); b.z0 = Math.min(b.z0, v.z); b.z1 = Math.max(b.z1, v.z); b.y = Math.max(b.y, v.y); } }
        for (const [ex, ez] of [[2.76, 1.0], [2.76, 1.4], [2.3, 1.2], [3.2, 1.2], [2.76, 1.9]]) {
          let hit = 0, n = 0;
          for (let i = 0; i < 5; i++) for (let k = 0; k < 5; k++) {
            const tx = b.x0 + (b.x1 - b.x0) * (0.1 + 0.2 * i), tz = b.z0 + (b.z1 - b.z0) * (0.1 + 0.2 * k);
            P.setPose(ex, ez, 0, 0); const dx = tx - ex, dz = tz - ez, dy = b.y - (P.pos.y + P.eye); P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(dy, Math.hypot(dx, dz)); P.apply(); world.camera.updateMatrixWorld();
            world.aimLockUntil = 0; world.updateAim(); n++; if (world.aim?.loose === 'mobo') hit++;
          }
          out.push({ at: ex + ',' + ez, hit, n });
        }
        P.setPose(2.76, 1.3, 0, 0); { const dy = b.y - (P.pos.y + P.eye); P.yaw = 0; P.pitch = Math.atan2(dy, 1.1); P.apply(); }
        return { out, b: [b.x0, b.x1, b.y, b.z0, b.z1].map((v) => +v.toFixed(2)) };
      });
      t.check(!!r, 'Mainboard liegt im Regal');
      if (!r) return;
      t.note(`Mainboard ${JSON.stringify(r.b)}; Treffer je Standort: ${r.out.map((o) => `${o.at}: ${o.hit}/${o.n}`).join(' · ')}`);
      t.check(r.out.every((o) => o.hit >= o.n * 0.8), 'Aus jedem Standort trifft der Blick aufs Mainboard mindestens 80 % des Rasters');
      await t.advance(100); await t.shot('mainboard-regal');
    },
  },
);

// Runde 4 (Fixer welt): Kabel, Stromausfall ohne Fenster, Notlicht, Status-Symbole, Sperrflächen
const fillW = (t, fac, type, n, size, extra = null) => t.hw(([f, ty, k, sz, ex]) => {
  const g = window.__hw.game, s = g.s; let placed = 0;
  for (let i = 0; i < k; i++) { const sp = g.freeSpot(f, { size: sz }); if (!sp) break; s.fac[f].objects.push({ uid: s.nextUid++, type: ty, x: sp.x, z: sp.z, rot: sp.rot, coin: 'auto', broken: false, bought: s.day, ...(ex ? JSON.parse(JSON.stringify(ex)) : {}) }); placed++; }
  g.dayUpdate(true); g.emit('objects', f); return placed;
}, [fac, type, n, size, extra]);
const RIG = { mobo: 'h55', cpu: 'cel33', psu: 'psu400', gpus: ['rhd5770', 'rhd5770'] };
SCENARIOS_WELT.push(
  {
    name: 'welt-kabel-werkstatt', title: 'Werkstatt: jedes Gerät mit Strom hat ein Kabel, keins quer über den Boden oder die gelbe Linie',
    async run(t) {
      const addInterior = (id) => t.hw((id) => {
        const { game, world } = window.__hw, { w, d } = world.def;
        const spot = game.freeSpot(id, { size: [.5, .5] }, [w / 2, d / 2]);
        return spot ? game.addObject(id, 's9', spot.x, spot.z, spot.rot, undefined, true)?.uid : null;
      }, id);
      const checkCables = async (id, count, interior) => {
        const r = await t.hw(([id, interior]) => {
          const { game, world: w } = window.__hw;
          const mesh = w.devCableMesh, data = mesh?.parent === w.room.root ? mesh.userData : {};
          const walks = w.room.walkways || [];
          const out = { n: 0, ceil: 0, rails: data.rails?.length || 0, walks: walks.length,
            none: [], long: [], cross: [], interior: false, wallFar: [] };
          const crosses = (b) => walks.some(r => b.x1 > r.x0 && b.x0 < r.x1 && b.z1 > r.z0 && b.z0 < r.z1);
          for (const o of game.facObjects(id)) {
            if (!w.devExit(o)) continue;
            out.n++;
            const name = `${o.type} #${o.uid}`, { art, floor } = data.byUid?.[o.uid] || {};
            const tray = art === 'schiene' || art === 'steig';
            const far = Math.min(o.x, w.def.w - o.x, o.z, w.def.d - o.z) > 2;
            if (!floor || !(tray || art === 'dose' || art === 'boden')) out.none.push(name);
            if (tray) out.ceil++;
            if (far && !tray && art !== 'boden') out.wallFar.push(name);
            if (o.uid === interior) out.interior = far && (id === 'halle' ? art === 'boden' : tray);
            if (!floor) continue;
            const len = Math.max(floor.x1 - floor.x0, floor.z1 - floor.z0);
            if (len >= (art === 'boden' ? 8.15 : art === 'dose' ? 2 : .6) && !(art === 'steig' && id === 'halle')) out.long.push(`${name} (${len.toFixed(2)} m)`);
            if (crosses(floor)) out.cross.push(name);
          }
          for (const [i, rail] of (data.rails || []).entries()) if (crosses(rail)) out.cross.push(`Schiene ${i + 1}`);
          return out;
        }, [id, interior]);
        const name = id === 'halle' ? 'Halle' : 'Werkstatt';
        t.check(r.n === count && !r.none.length, `${name} – alle ${count} Geräte angeschlossen (${r.n} geprüft, ohne Anschluss: ${r.none.join(', ') || '–'})`);
        t.check(r.interior && !r.wallFar.length, `${name} – passende Anschlüsse in der Raummitte (${r.ceil} zur Trasse, ungeeignet: ${r.wallFar.join(', ') || '–'})`);
        t.check(!r.long.length, `${name} – Anschlusskabel bleiben kurz (${r.long.join(', ') || '–'})`);
        if (id === 'halle') t.check(r.rails > 0, 'Halle – die Minerreihe nutzt eine gemeinsame Schiene');
        t.check(r.walks > 0 && !r.cross.length, `${name} – kein Kabel über der gelben Linie (${r.rails} Schienen, Kreuzungen: ${r.cross.join(', ') || '–'})`);
      };
      await t.newGame('normal'); await playMode(t);
      t.note('Abkürzung: Werkstatt per ui.switchSite, Geräte ohne Kosten aufgestellt (freeSpot)');
      await site(t, 'werkstatt'); await t.advance(300);
      await fillW(t, 'werkstatt', 'frame6', 4, [1.0, 0.5], { parts: RIG });
      await fillW(t, 'werkstatt', 's9', 7, [0.5, 0.5]);
      await fillW(t, 'werkstatt', 'tower', 2, [0.5, 0.5], { parts: { ...RIG, gpus: ['rhd5770'] } });
      await fillW(t, 'werkstatt', 'fan', 1, [0.5, 0.5]);
      const wInterior = await addInterior('werkstatt');
      await t.advance(1500);
      await checkCables('werkstatt', 15, wInterior);
      const blk = await t.hw(() => window.__hw.world.room.blocked.some((b) => b.n === 'vor Papas Werkbank'));
      t.check(blk, 'Streifen vor Papas Werkbank ist Sperrfläche');
      await pose(t, 9.2, 7.4, Math.PI / 4, -0.2); await t.advance(200); await t.shot('kabel-werkstatt'); // yaw 0 = Blick nach −z (Rückwand)
      await pose(t, 5, 4.5, 0, -0.3); await t.advance(200); await t.shot('kabel-werkstatt-rigs');
      t.note('Halle: 10 S9 und 4 Stahlrahmen ohne Kosten');
      await site(t, 'halle'); await t.advance(300);
      await fillW(t, 'halle', 's9', 6, [0.5, 0.5]); await fillW(t, 'halle', 'frame12', 4, [1.5, 0.5], { parts: RIG });
      await t.hw(() => {
        const { game } = window.__hw;
        for (const x of [3.5, 4.5, 5.5]) game.addObject('halle', 's9', x, 4.25, 0, undefined, true);
      });
      const hInterior = await addInterior('halle');
      await t.advance(1500);
      await checkCables('halle', 14, hInterior);
      await pose(t, 9, 7.5, 0.6, 0.1); await t.advance(200); await t.shot('kabel-halle');
    },
  },
  {
    name: 'welt-sicherung-dunkel', title: 'Sicherung raus am Tag: Werkstatt ohne Fenster wird dunkel, Röhren aus, Notlicht über der Tür an',
    async run(t) {
      await t.newGame('normal'); await playMode(t);
      t.note('Abkürzung: Werkstatt, 10:00 Uhr (s.frac), Sicherung direkt in game.summary gesetzt (wie bei Überlast)');
      await site(t, 'werkstatt'); await fillW(t, 'werkstatt', 's9', 6, [0.5, 0.5]);
      await t.hw(() => { window.__hw.game.s.frac = 10 / 24; }); await t.advance(600);
      await pose(t, 5, 5.5, 0, 0.05);
      const L = () => t.hw(() => { const w = window.__hw.world; let room = 0, em = 0; w.roomLights.forEach((l, i) => { const k = w.lightSpecs[i]?.kind; if (k === 'room') room += l.intensity; if (k === 'emerg') em += l.intensity; }); return { room: +room.toFixed(2), em: +em.toFixed(2), hemi: +w.hemi.intensity.toFixed(3), sun: +w.sun.intensity.toFixed(3), tube: +window.__hw.world.lampMats?.find((m) => m.name === 'tube')?.emissiveIntensity?.toFixed(3) }; });
      await t.advance(200); const a = await L(); await t.shot('werkstatt-tag-strom');
      await t.hw(() => { const { game } = window.__hw, id = game.s.current; game.summary[id].tripped = true; game.s.fac[id].tripped = true; });
      await t.advance(1500); const b = await L();
      t.note(`mit Strom: ${JSON.stringify(a)} · Sicherung raus: ${JSON.stringify(b)}`);
      t.check(b.hemi < a.hemi * 0.5, `Grundlicht ohne Fenster deutlich gedimmt (${a.hemi} → ${b.hemi})`);
      t.check(b.room === 0, `Deckenröhren ganz aus (${b.room})`);
      t.check(!(b.tube > 0), `Röhren leuchten nicht mehr (Emission ${b.tube})`);
      t.check(a.em === 0 && b.em > 0, `Notlicht nur ohne Strom an (vorher ${a.em}, danach ${b.em})`);
      await t.shot('werkstatt-tag-sicherung');
      await pose(t, 8.5, 3.2, 0, 0.12); await t.advance(200); await t.shot('werkstatt-notausgang');
      await t.hw(() => { const { game } = window.__hw, id = game.s.current; game.summary[id].tripped = false; game.s.fac[id].tripped = false; });
      await t.advance(900); const c = await L();
      t.check(Math.abs(c.hemi - a.hemi) < a.hemi * 0.05 && c.em === 0, `Wieder Strom: Licht wie vorher, Notlicht aus (${c.hemi}, ${c.em})`);
    },
  },
  {
    name: 'welt-rz-status', title: 'RZ: wenige Status-Symbole über vollen Rack-Reihen, NOC-Bildschirm frei, pausierte Geräte gelb',
    async run(t) {
      await t.newGame('normal'); await playMode(t);
      t.note('Abkürzung: RZ, 120 S19 + 40 Racks à 12 ohne Kosten (freeSpot)');
      await site(t, 'rz'); await t.advance(300);
      await fillW(t, 'rz', 's19', 120, [0.5, 0.5]);
      await fillW(t, 'rz', 'rack', 40, [1, 1.5], { items: Array(12).fill({ id: 's19', b: 0 }) });
      await t.advance(1500);
      const r = await t.hw(() => {
        const w = window.__hw.world, sm = window.__hw.game.summary.rz; let icons = 0, withIcon = 0, paused = 0, amber = 0, green = 0; const LA = w.entries.values().next().value && null;
        for (const e of w.entries.values()) { if (e.sprite.visible) icons++; const a = sm.per.get(e.obj.uid); if (a && a.status !== 'ok') withIcon++;
          if (a?.status === 'idle' || a?.status === 'full') { paused++; let am = 0, gr = 0; e.group.traverse((m) => { if (m.material?.name === 'ledAmber') am++; if (/^ledGreen2?$/.test(m.material?.name || '')) gr++; }); if (am && !gr) amber++; else if (gr) green++; } }
        const inNoc = window.__hw.game.facObjects('rz').filter((o) => o.x > 15 && o.x < 21 && o.z < 1.6).length;
        return { icons, withIcon, n: w.entries.size, paused, amber, green, inNoc, block: w.room.blocked.some((b) => b.n === 'unter dem NOC-Bildschirm') };
      });
      t.note(`${r.n} Geräte, ${r.withIcon} mit Zustand ≠ ok, sichtbare Symbole ${r.icons}; pausiert ${r.paused} (gelb ${r.amber}, noch grün ${r.green})`);
      t.check(r.icons <= Math.max(12, r.withIcon * 0.4), `Ein Symbol je Feld statt je Gerät (${r.icons} Symbole bei ${r.withIcon} Geräten mit Zustand)`);
      t.check(r.block && r.inNoc === 0, `Fläche unter dem NOC-Bildschirm gesperrt (${r.inNoc} Geräte darin)`);
      if (r.paused) t.check(r.amber === r.paused, `Pausierte Geräte blinken gelb (${r.amber}/${r.paused})`); else t.warn(false, 'Kein pausiertes Gerät zum Prüfen der LEDs');
      await pose(t, 18, 12, 0, 0.08); await t.advance(200); await t.shot('rz-noc-status');
    },
  },
);

// ---------- Paket tragen: an der Tür aufheben → Karton in den Händen → am Schreibtisch/PC auspacken; Q stellt ihn ab ----------
// Gelaufen wird echt (W halten), gedreht wie mit der Maus (Blickwinkel setzen). Wegpunkte in Haus-Koordinaten (= Szene der Wohnung).
const walkH = async (t, pts, tol = 0.22) => {
  for (const [x, z] of pts) for (let i = 0; i < 40; i++) {
    const d = await t.hw(([a, b]) => { const w = window.__hw.world, P = w.player, o = w.hoff || [0, 0, 0], dx = a - o[0] - P.pos.x, dz = b - o[2] - P.pos.z, d = Math.hypot(dx, dz); if (d > 0.05) P.yaw = Math.atan2(-dx, -dz); P.pitch = -0.25; return d; }, [x, z]);
    if (d < tol) break;
    await t.hold('KeyW', Math.round(Math.min(320, 40 + d * 260)));
  }
  return t.hw(() => { const w = window.__hw.world, [x, y, z] = w.houseXYZ(); return { x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), where: w.houseWhere(), fac: w.facId, carry: w.carry?.id ?? null }; });
};
// Blick auf einen Punkt (Haus-Koordinaten), wie mit der Maus
const lookH = (t, x, y, z) => t.hw(([a, b, c]) => { const w = window.__hw.world, P = w.player, o = w.hoff || [0, 0, 0], dx = a - o[0] - P.pos.x, dz = c - o[2] - P.pos.z, dy = b - o[1] - (P.pos.y + P.eye); P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(dy, Math.hypot(dx, dz)); P.apply(); }, [x, y, z]);
const carryInfo = (t, part = 'rhd5770') => t.hw((pid) => {
  const { game, world: w } = window.__hw, aim = w.aim;
  return { carry: w.carry?.id ?? null, box: !!w.vm.box, boxVis: !!w.vm.box?.g.visible, fx: w.vm.fx.length, lying: w.parcelsLying(), drops: w.drops.size, parcels: game.s.parcels.map((p) => p.id), bag: game.s.bag?.[pid] || 0,
    aim: aim ? (aim.parcel ?? (aim.swap != null ? 'tausch:' + aim.swap : aim.unpack ? 'auspacken' : aim.prop?.label || aim.uid || '?')) : null,
    prompt: document.getElementById('prompt')?.classList.contains('hidden') ? '' : document.getElementById('prompt')?.textContent.trim() || '', where: w.houseWhere(), fac: w.facId };
}, part);
const putParcels = (t, list) => t.hw((L) => { const { game, world } = window.__hw; game.s.parcels = L.map(([id, label, part]) => ({ id, label, items: [{ k: 'part', id: part, n: 1 }], day: 1 })); world.parcelKey = null; world.syncParcels(); }, list);
// vom Flur vor der Wohnungstür (Blick zum Stapel) ein Paket mit E aufheben
const pickAtDoor = async (t) => {
  for (let i = 0; i < 40 && (await t.hw(() => !!window.__hw.world.cine)); i++) await t.advance(250); // Aufwachen abwarten
  let a = null;
  for (let i = 0; i < 12; i++) { await lookParcel(t); await t.advance(150); a = await carryInfo(t); if (a.parcels.includes(a.aim)) break; }
  await t.press('KeyE'); await t.advance(450);
  a.after = (await carryInfo(t)).carry; a.dbg = await t.hw(() => { const w = window.__hw.world; return { cine: !!w.cine, mode: w.mode, x: +w.player.pos.x.toFixed(2), z: +w.player.pos.z.toFixed(2) }; });
  return a;
};

SCENARIOS_WELT.push(
  {
    name: 'welt-paket-tragen', title: 'Paket tragen: an der Tür aufheben (Teile noch nicht im Lager), echt zum Schreibtisch laufen, dort auspacken',
    async run(t) {
      await t.newGame('normal'); await playMode(t);
      t.note('Abkürzung: Paket (Grafikkarte) per window.__hw vor die Tür gelegt. Gelaufen wird mit W vom Zimmer aus, gedreht wie mit der Maus.');
      await putParcels(t, [['pt1', 'Grafikkarte', 'rhd5770']]);
      const bag0 = (await carryInfo(t)).bag;
      let p = await walkH(t, [[3.4, 3.0], [4.55, 3.0], [4.55, 3.3]]);
      t.check(p.where === 'up', `Durch die Wohnungstür auf den Flur gelaufen (${JSON.stringify(p)})`);
      const a = await pickAtDoor(t);
      t.check(a.aim === 'pt1' && /Paket holen/.test(a.prompt), `Fadenkreuz auf dem Paket: „${a.prompt}“`);
      const b = await carryInfo(t);
      t.check(b.carry === 'pt1' && b.box && b.boxVis, `E: Karton in den Händen (${JSON.stringify({ carry: b.carry, box: b.box, vis: b.boxVis })})`);
      t.check(b.bag === bag0 && b.parcels.includes('pt1') && b.lying === 0, `Teile noch NICHT im Lager, Paket bleibt im Spielstand, Stapel leer (Lager ${b.bag}, Pakete ${b.parcels}, Stapel ${b.lying})`);
      await lookH(t, 3.0, 1.2, 3.0); await t.advance(300); await t.shot('karton-in-der-hand-flur');
      await t.press('Escape'); await t.wait(400); await t.advance(300);
      const w1 = await t.hw(() => { const w = window.__hw.world; return { paused: !!window.__hw.ui.paused, carry: w.carry?.id ?? null, low: +(w.vm.box?.low || 0).toFixed(2) }; });
      await t.press('Escape'); await t.wait(400); await t.advance(300);
      const w2 = await carryInfo(t);
      t.check(w1.paused && w1.carry === 'pt1' && w2.carry === 'pt1' && w2.boxVis, `Menü auf und zu: Karton bleibt in der Hand (${JSON.stringify(w1)}, danach ${w2.carry})`);
      p = await walkH(t, [[4.55, 3.0], [3.4, 3.0], [2.75, 1.1]]);
      t.check(p.where === 'apt' && p.carry === 'pt1', `Mit Karton zurück ins Zimmer zum Schreibtisch (${JSON.stringify(p)})`);
      await lookH(t, 2.75, 0.95, 0.27); await t.advance(250);
      const c = await carryInfo(t);
      t.check(c.aim === 'auspacken' && /Auspacken/.test(c.prompt), `Am Schreibtisch: „${c.prompt}“`);
      await t.shot('auspacken-hinweis');
      await t.press('KeyE'); await t.advance(250);
      const toast = await t.hw(() => [...document.querySelectorAll('#toasts .toast')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()).join(' | ')); // Meldungen laufen in Echtzeit ab: gleich lesen
      await t.shot('karton-geht-auf');
      const d0 = await carryInfo(t);
      t.check(d0.carry === null && d0.fx > 0, `Karton geht in der Hand auf (Bewegung läuft: ${d0.fx})`);
      await t.advance(1000);
      const d = await carryInfo(t);
      t.check(d.bag === bag0 + 1 && !d.parcels.length && d.fx === 0 && !d.box, `Ausgepackt: Grafikkarte im Lager (${bag0} → ${d.bag}), Paket weg, Karton verschwunden`);
      t.check(/Ausgepackt/.test(toast), `Meldung „Ausgepackt …“ (${toast})`);
    },
  },
  {
    name: 'welt-paket-abstellen', title: 'Paket tragen: Q stellt den Karton ab (wieder aufhebbar, steht im Weg), an der Wand kein Platz, Tausch am Stapel, Q am Stapel legt zurück',
    async run(t) {
      await t.newGame('normal'); await playMode(t);
      t.note('Abkürzung: zwei Pakete per window.__hw vor die Tür gelegt. Gelaufen wird mit W, gedreht wie mit der Maus.');
      await putParcels(t, [['pa1', 'Grafikkarte', 'rhd5770'], ['pa2', 'Netzteil', 'psu400']]);
      await walkH(t, [[3.4, 3.0], [4.55, 3.0], [4.55, 3.3]]);
      await pickAtDoor(t);
      const first = (await carryInfo(t)).carry;
      t.check(!!first, `Ein Karton in der Hand (${first})`);
      await walkH(t, [[3.4, 3.0], [2.7, 2.2]]);
      await t.hw(() => { const P = window.__hw.world.player; P.yaw = Math.PI / 2; P.pitch = -0.35; P.apply(); }); await t.advance(100);
      await t.press('KeyQ'); await t.advance(400);
      const a = await t.hw(() => { const w = window.__hw.world, d = [...w.drops.values()][0]; return { carry: w.carry?.id ?? null, n: w.drops.size, vis: !!d?.g.visible, x: d ? +d.x.toFixed(2) : null, z: d ? +d.z.toFixed(2) : null, hx: d?.hx, parcels: window.__hw.game.s.parcels.length, box: !!w.vm.box }; });
      t.check(a.carry === null && a.n === 1 && a.vis && a.parcels === 2 && !a.box, `Q: Karton steht vor einem auf dem Boden, Paket bleibt im Spielstand (${JSON.stringify(a)})`);
      await t.shot('karton-abgestellt');
      await t.hold('KeyW', 900);
      const p = await pos(t);
      t.check(p.x > a.x + a.hx, `Abgestellter Karton steht im Weg (Spieler x ${p.x}, Karton bis ${(a.x + a.hx).toFixed(2)})`);
      await lookH(t, a.x, 0.1, a.z); await t.advance(200);
      const b0 = await carryInfo(t);
      t.check(b0.aim === first && /Paket holen/.test(b0.prompt), `Abgestellten Karton anvisiert: „${b0.prompt}“`);
      await t.press('KeyE'); await t.advance(400);
      const b = await carryInfo(t);
      t.check(b.carry === first && b.drops === 0, `Wieder aufgehoben (${b.carry}, abgestellt ${b.drops})`);
      await walkH(t, [[3.55, 1.5]]);
      await t.hw(() => { const P = window.__hw.world.player; P.yaw = -Math.PI / 2; P.pitch = -0.2; P.apply(); }); await t.advance(100);
      await t.press('KeyQ'); await t.advance(300);
      const c = await carryInfo(t);
      t.check(c.carry === first && c.drops === 0, `Vor der Wand: kein Platz, Karton bleibt in der Hand (${c.carry}, abgestellt ${c.drops})`);
      await walkH(t, [[3.4, 3.0], [4.55, 3.0], [4.55, 3.3]]);
      await lookParcel(t); await t.advance(200);
      const d0 = await carryInfo(t);
      t.check(/^tausch:/.test(d0.aim || '') && /tauschen/.test(d0.prompt), `Mit Karton am Stapel: „${d0.prompt}“`);
      await t.press('KeyE'); await t.advance(400);
      const d = await carryInfo(t);
      t.check(d.carry && d.carry !== first && d.lying === 1 && d.parcels.length === 2, `E tauscht: anderer Karton in der Hand, der erste liegt wieder auf dem Stapel (${d.carry}, Stapel ${d.lying})`);
      await t.press('KeyQ'); await t.advance(400);
      const e = await carryInfo(t);
      t.check(e.carry === null && e.lying === 2 && e.drops === 0, `Q am Stapel: Karton zurück auf den Stapel (Stapel ${e.lying}, abgestellt ${e.drops})`);
      await t.shot('stapel-wieder-voll');
    },
  },
  {
    name: 'welt-paket-laden', title: 'Paket tragen: Speichern mit Karton in der Hand und abgestelltem Karton – nach dem Laden liegt alles vor der Tür, nichts doppelt, nichts weg',
    async run(t) {
      await t.newGame('normal'); await playMode(t);
      t.note('Abkürzungen: drei Pakete per window.__hw; Aufheben/Abstellen über world.takeParcel/dropCarry im Zimmer (Spieler per setPose); Speichern per game.save, dann echtes Neuladen und „Weiterspielen“.');
      await putParcels(t, [['pl1', 'Grafikkarte', 'rhd5770'], ['pl2', 'Grafikkarte', 'rhd5770'], ['pl3', 'Netzteil', 'psu400']]);
      const a = await t.hw(() => { const { game, world: w } = window.__hw; w.player.setPose(2.7, 2.2, Math.PI / 2, -0.3); w.takeParcel('pl1'); const dropped = w.dropCarry(); w.takeParcel('pl2'); return { dropped, carry: w.carry?.id, drops: w.drops.size, lying: w.parcelsLying(), bag: { ...(game.s.bag || {}) }, n: game.s.parcels.length }; });
      t.check(a.dropped && a.carry === 'pl2' && a.drops === 1 && a.lying === 1 && a.n === 3, `Vorher: einer abgestellt, einer in der Hand, einer vor der Tür (${JSON.stringify(a)})`);
      // erst ohne Neuladen: neuer Spielstand im laufenden Spiel (wie Laden aus der Liste)
      await t.hw(() => { const { game } = window.__hw; game.s = JSON.parse(JSON.stringify(game.s)); }); await t.advance(200);
      const b = await carryInfo(t);
      t.check(b.carry === null && b.drops === 0 && b.lying === 3 && b.parcels.length === 3, `Stand ausgetauscht: alles wieder vor der Tür (Hand ${b.carry}, abgestellt ${b.drops}, Stapel ${b.lying})`);
      await t.hw(() => { const { world: w } = window.__hw; w.player.setPose(2.7, 2.2, Math.PI / 2, -0.3); w.takeParcel('pl1'); w.dropCarry(); w.takeParcel('pl2'); });
      t.check(await t.hw(() => window.__hw.game.save('exit')) !== false, 'Speichern mit Karton in der Hand meldet Erfolg');
      await t.reload();
      await t.page.click('#btn-continue');
      await t.page.waitForFunction(() => document.getElementById('splash').classList.contains('hidden'), null, { timeout: 20000 });
      await t.advance(800); await playMode(t);
      const c = await carryInfo(t);
      const bag = await t.hw(() => ({ ...(window.__hw.game.s.bag || {}) }));
      t.check(c.carry === null && !c.box && c.drops === 0 && c.lying === 3, `Nach dem Laden: nichts in der Hand, nichts abgestellt, 3 Pakete vor der Tür (Stapel ${c.lying})`);
      t.check(c.parcels.join(',') === 'pl1,pl2,pl3' && JSON.stringify(bag) === JSON.stringify(a.bag), `Pakete und Lager unverändert (${c.parcels} · ${JSON.stringify(bag)})`);
      t.note('Danach: einen Karton echt aufheben und am Schreibtisch auspacken – Inhalt genau einmal im Lager.');
      await t.hw(() => window.__hw.world.player.setPose(4.55, 3.3, Math.PI, 0));
      await pickAtDoor(t);
      const picked = (await carryInfo(t)).carry, part = picked === 'pl3' ? 'psu400' : 'rhd5770';
      await walkH(t, [[4.55, 3.0], [3.4, 3.0], [2.75, 1.1]]);
      await lookH(t, 2.75, 0.95, 0.27); await t.advance(250); await t.press('KeyE'); await t.advance(1200);
      const d = await carryInfo(t, part), want = (a.bag[part] || 0) + 1;
      t.check(!!picked && d.carry === null && d.parcels.length === 2 && !d.parcels.includes(picked) && d.bag === want, `Ausgepackt (${picked}): 2 Pakete übrig, ${part} im Lager ${d.bag} (erwartet genau ${want})`);
    },
  },
  {
    name: 'welt-paket-treppe', title: 'Paket tragen: mit Karton die Treppen runter in den Kellergang und wieder hoch; auf Stufen kein Abstellen, im Gang schon',
    async run(t) {
      await t.newGame('normal'); await playMode(t);
      t.note('Abkürzung: Paket per window.__hw vor die Tür, Spieler auf den Flur davor gesetzt. Treppen echt mit W gelaufen.');
      await putParcels(t, [['ps1', 'Grafikkarte', 'rhd5770']]);
      await t.hw(() => window.__hw.world.player.setPose(4.55, 3.3, Math.PI, 0));
      const a0 = await pickAtDoor(t);
      t.check(a0.after === 'ps1', `Karton in der Hand (${JSON.stringify({ aim: a0.aim, prompt: a0.prompt, after: a0.after, ...a0.dbg })})`);
      let p = await walkH(t, [[4.85, 2.2], [4.85, 0.3], [5.4, -0.5], [6.25, -0.3], [6.25, 0.4], [6.25, 2.0]]);
      await t.advance(100); await t.shot('karton-kellertreppe');
      t.check(p.carry === 'ps1' && p.y < -1.0, `Auf der Kellertreppe mit Karton (${JSON.stringify(p)})`);
      await t.press('KeyQ'); await t.advance(300);
      let c = await carryInfo(t);
      t.check(c.carry === 'ps1' && c.drops === 0, `Auf den Stufen: nicht abgestellt (Hand ${c.carry}, abgestellt ${c.drops})`);
      p = await walkH(t, [[6.25, 3.3], [6.25, 4.3]]);
      t.check(p.where === 'low' && p.fac === 'keller' && p.carry === 'ps1', `Unten im Kellergang, Szene Keller, Karton noch da (${JSON.stringify(p)})`);
      c = await carryInfo(t);
      t.check(c.box && c.boxVis, 'Karton nach dem Szenenwechsel weiter sichtbar in der Hand');
      await t.hw(() => { const P = window.__hw.world.player; P.yaw = Math.PI; P.pitch = -0.4; P.apply(); }); await t.advance(100);
      await t.press('KeyQ'); await t.advance(400);
      c = await carryInfo(t);
      t.check(c.carry === null && c.drops === 1, `Im Gang abgestellt (abgestellt ${c.drops})`);
      const at = await t.hw(() => { const d = [...window.__hw.world.drops.values()][0]; return d ? [d.x, d.y, d.z] : null; });
      if (!at) return;
      await lookH(t, at[0], at[1] + 0.1, at[2]); await t.advance(200); await t.shot('karton-kellergang');
      const vis = await t.hw(() => { const d = [...window.__hw.world.drops.values()][0]; let v = !!d?.g.visible, o = d?.g; while (v && o) { v = o.visible; o = o.parent; } return { v, inScene: !!d && d.g.parent?.parent === window.__hw.world.scene }; });
      t.check(vis.v && vis.inScene, `Abgestellter Karton im Kellergang sichtbar (${JSON.stringify(vis)})`);
      await t.press('KeyE'); await t.advance(400);
      c = await carryInfo(t);
      t.check(c.carry === 'ps1' && c.drops === 0, `Im Gang wieder aufgehoben (${c.carry})`);
      t.check(!(await t.hw(() => window.__hw.world.unpackOk())), 'Im Treppenhaus wird nicht ausgepackt');
      p = await walkH(t, [[6.25, 3.3], [6.25, 0.4], [5.4, -0.5], [4.85, 0.0], [4.85, 1.8], [4.55, 3.0], [3.4, 3.0]]);
      t.check(p.where === 'apt' && p.fac === 'kinder' && p.carry === 'ps1', `Wieder oben in der Wohnung, Karton in der Hand (${JSON.stringify(p)})`);
    },
  },
  {
    name: 'welt-paket-anlernen', title: 'Anlernen: erste Grafikkarte – Paket vor der Tür, tragen, am PC auspacken, dann einbauen',
    async run(t) {
      await t.newGame('normal'); await playMode(t);
      t.note('Abkürzungen per window.__hw: Brief, Teile, Einbau und PC an; Lektionen davor abgehakt; Grafikkarte bestellt, Tag weiter (Lieferung). Aufheben, Tragen und Auspacken echt; Einbau per game.installPart.');
      const r0 = await t.hw(() => {
        const { game: g, ui } = window.__hw, s = g.s, seen = [];
        g.readLetter('deniz'); g.readLetter('papa'); for (const k of Object.keys(s.loose || {})) g.pickUp(k);
        const o = g.facObjects('kinder').find((x) => x.type === 'tower'); for (const k of [...s.inv]) g.installLoose(o.uid, k); g.startMining(o.uid);
        const skip = () => { for (let i = 0; i < 15 && g.lesson() && g.lesson() !== 'parcel'; i++) { seen.push(g.lesson()); g.learned(g.lesson()); } };
        skip(); s.cash = Math.max(s.cash, 300); const k = g.orderPart('rhd5770', 1); skip();
        g.advanceDay(); g.checkFeatures(); skip(); ui.goals();
        return { k, seen, lesson: g.lesson(), parcels: s.parcels.map((p) => p.label), line: ui.goalLine, uid: o.uid, tutor: s.flags.tutor };
      });
      t.note(`Abgehakt: ${r0.seen.join(', ')}`);
      t.check(r0.tutor && r0.k === 1 && r0.parcels.length === 1 && r0.lesson === 'parcel' && r0.line === 'Paket holen', `Paket ist da, Lektion „Paket holen“ (${JSON.stringify({ lesson: r0.lesson, line: r0.line, parcels: r0.parcels })})`);
      await t.advance(300);
      await walkH(t, [[3.4, 3.0], [4.55, 3.0], [4.55, 3.3]]);
      await pickAtDoor(t);
      await t.advance(300);
      const a = await t.hw(() => { const { game: g, ui, world: w } = window.__hw; ui.goals(); ui.objMarker(); return { carry: w.carry?.id ?? null, lesson: g.lesson(), line: ui.goalLine, gpu: g.bagList('gpu').length, mark: document.querySelector('#objmark:not(.hidden) .om-t')?.textContent || '' }; });
      t.check(a.carry && a.lesson === 'parcel' && a.gpu === 0, `Karton in der Hand, Lektion läuft weiter, noch keine Karte im Lager (${JSON.stringify(a)})`);
      t.note(`Beim Tragen: Ziel-Zeile „${a.line}“, Marker „${a.mark}“ (Oberfläche kennt den Karton noch nicht – Vorschlag im Bericht)`);
      await walkH(t, [[4.55, 3.0], [3.4, 3.0], [2.35, 1.35]]);
      const tw = await t.hw((u) => { const o = window.__hw.game.findObj(u); return [o.x, o.z]; }, r0.uid);
      await lookH(t, tw[0], 0.45, tw[1]); await t.advance(250);
      const b = await carryInfo(t);
      t.check(b.aim === 'auspacken' && /Auspacken/.test(b.prompt), `Fadenkreuz auf dem PC: „${b.prompt}“`);
      await t.shot('anlernen-auspacken-am-pc');
      await t.press('KeyE'); await t.advance(1200);
      const c = await t.hw(() => { const { game: g, ui, world: w } = window.__hw; ui.goals(); return { carry: w.carry?.id ?? null, lesson: g.lesson(), line: ui.goalLine, gpu: g.bagList('gpu').map((x) => x.id), parcels: g.s.parcels.length }; });
      t.check(!c.carry && c.parcels === 0 && c.gpu.includes('rhd5770'), `Ausgepackt: Karte im Lager (${JSON.stringify(c)})`);
      t.check(c.lesson === 'install' && c.line === 'Grafikkarte einbauen', `Nächste Lektion: Einbau (${c.lesson} · „${c.line}“)`);
      const d = await t.hw((u) => { const { game: g, ui } = window.__hw; g.installPart(u, 'rhd5770'); g.checkFeatures(); ui.goals(); return { gpu: g.s.flags.boughtGpu, lesson: g.lesson(), line: ui.goalLine }; }, r0.uid);
      t.check(d.gpu && d.lesson !== 'install', `Eingebaut, Einbau-Lektion fertig (${JSON.stringify(d)})`);
    },
  },
);
