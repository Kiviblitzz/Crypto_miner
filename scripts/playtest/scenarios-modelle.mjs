import { PLACEABLE } from '../../src/data/hardware.js';
import { FACILITIES } from '../../src/data/world.js';

// Blick auf die Ausstattungsseite jedes Raums: Spieler-X/Z, Ziel-X/Z und Neigung.
const ROOM_VIEWS = {
  kinder: [1.32, 1.53, 2.45, 3.35, -.11],
  keller: [5.92, 3.35, .2, 1.6, -.08],
  werkstatt: [4.85, 3.15, 1.53, .2, -.06],
  halle: [15.05, 9.2, 23.1, 13.42, .12],
  rz: [22.7, 8.5, 17.76, .2, .08],
  fjord: [7.6, 12.52, -.9, 11.6, .08],
};

const place = async (t, site, type, parts) => {
  const uid = await t.hw(({ site, type, parts, size }) => {
    const { game, ui } = window.__hw;
    if (!game.s.unlocked.includes(site)) game.s.unlocked.push(site);
    if (game.s.current !== site) ui.switchSite(site);
    const spot = game.freeSpot(site, { size });
    return spot ? game.addObject(site, type, spot.x, spot.z, spot.rot, parts, true)?.uid : null;
  }, { site, type, parts, size: PLACEABLE[type].size });
  if (uid != null) await t.page.waitForFunction(id => window.__hw.world.entries.has(id), uid);
  return uid;
};

const rigCards = (t, uid) => t.hw(id => {
  const { group } = window.__hw.world.entries.get(id);
  const near = group.levels[0].object, cards = [], assets = new Set();
  near.traverse(slot => {
    if (slot.userData.asset) assets.add(slot.userData.asset);
    if (!/^slot_gpu\d+$/.test(slot.name)) return;
    const gpu = slot.children.find(node => /^gpu_/.test(node.userData.asset ?? ''));
    if (gpu) cards.push({ slot: slot.name, asset: gpu.userData.asset, bounds: gpu.userData.mountBounds });
  });
  return { asset: group.userData.asset, cards,
    parts: ['mainboard_atx', 'cpu_cooler', 'psu_atx'].every(name => assets.has(name)) };
}, uid);

function separate(cards, axis) {
  const sorted = cards.map(c => c.bounds).sort(([a], [b]) => a[axis] - b[axis]);
  return sorted.every(([min], i) => i === 0 || sorted[i - 1][1][axis] < min[axis]);
}

async function werkstattMitFigur(t) {
  await t.newGame('normal');
  await t.hw(() => {
    const { game, ui, world } = window.__hw;
    ui.resume();
    if (!game.s.unlocked.includes('werkstatt')) game.s.unlocked.push('werkstatt');
    ui.switchSite('werkstatt', { quiet: true });
    game.s.frac = .5;
    game.s.speed = 0;
    const deniz = world.people.children.find(p => p.userData.hit?.userData.prop.who === 'deniz');
    deniz.position.set(5, 0, 3);
    deniz.rotation.y = 0;
    world.player.setPose(5, 6, 0, Math.atan2(.9 - 1.62, 3));
  });
  await t.advance(100);
}

const figurStand = t => t.hw(() => {
  const { world } = window.__hw;
  const p = world.people.children.find(o => o.userData.hit?.userData.prop.who === 'deniz');
  const knochen = [];
  let skelett = false, kapseln = 0;
  p.traverse(o => {
    if (o.isSkinnedMesh && o.skeleton.bones.length) skelett = true;
    if (o.isBone) knochen.push(o.position.toArray().concat(o.quaternion.toArray()));
    if (o.geometry?.type === 'CapsuleGeometry') kapseln++;
  });
  world.updateAim();
  return { asset: p.userData.asset ?? null, skelett, knochen, kapseln, getroffen: world.aim?.prop?.npc === p };
});

export const SCENARIOS_MODELLE = [
  {
    name: 'glb-tower', title: 'Tower aus Blender mit drehenden Lüftern innerhalb des Rasterfelds',
    async run(t) {
      await t.newGame('normal');
      t.note('Zusätzlichen Tower am freien Platz über Game.addObject aufgestellt.');
      const uid = await place(t, 'kinder', 'tower', null);
      if (!t.check(uid != null, 'Tower aufgestellt')) return;
      const r = await t.hw(id => {
        const { group } = window.__hw.world.entries.get(id);
        const near = group.levels[0].object, bbox = group.userData.bbox;
        const fans = group.userData.fans;
        let rotorMeshes = 0;
        for (const fan of fans) fan.traverse(node => { if (node.isMesh && node.geometry.userData.shared) rotorMeshes++; });
        return { asset: group.userData.asset, near: near.userData.asset, fans: fans.length, rotorMeshes,
          bounds: [bbox.min.x, bbox.max.x, bbox.min.z, bbox.max.z] };
      }, uid);
      t.check(r.asset === 'pc_tower' && r.near === 'pc_tower' && r.rotorMeshes > 0, 'GLB-Rotormesh im Weltmodell');
      t.check(r.fans >= 2, `${r.fans} Lüfter an die Weltanimation angeschlossen`);
      t.check(r.bounds.every(n => Math.abs(n) <= .25001), `Tower bleibt im Rasterfeld (${r.bounds.map(n => n.toFixed(3)).join(', ')} m)`);
    },
  },
  {
    name: 'glb-tower-3gpu', title: 'Tower mit drei unterschiedlichen GLB-Karten',
    async run(t) {
      await t.newGame('normal');
      const uid = await place(t, 'kinder', 'tower', { mobo: 'b250_8', cpu: 'zen1800', psu: 'psu2400', gpus: ['rs470', 'rhd5770', 'vtx3090'] });
      if (!t.check(uid != null, 'Tower aufgestellt')) return;
      const r = await rigCards(t, uid);
      t.check(r.asset === 'pc_tower' && r.parts, 'Tower und Bauteile aus Blender');
      t.check(r.cards.map(c => c.slot).sort().join(',') === 'slot_gpu0,slot_gpu1,slot_gpu2'
        && new Set(r.cards.map(c => c.asset)).size === 3, 'Drei Kartenfamilien an drei Einbauplätzen');
      t.check(r.cards.length === 3 && separate(r.cards, 1)
        && r.cards.every(c => c.bounds.every(([x, y, z]) => Math.abs(x) < .098
          && Math.abs(z) < .221 && y > .105 && y < .28)), 'Karten haben Abstand und bleiben im Gehäuse');
    },
  },
  {
    name: 'glb-rig-plaetze', title: 'Vier GLB-Karten sitzen an getrennten Einbauplätzen',
    async run(t) {
      await t.newGame('normal');
      t.note('Werkstatt freigeschaltet und ein bestücktes Rig über Game.addObject aufgestellt.');
      const uid = await place(t, 'werkstatt', 'frame6', { mobo: 'b250_8', cpu: 'zen1800', psu: 'psu2400', gpus: ['rs470', 'rs480', 'rhd5770', 'vtx3090'] });
      if (!t.check(uid != null, 'Rig aufgestellt')) return;
      const r = await rigCards(t, uid);
      t.check(r.asset === 'rig_frame6', 'GLB-Rahmen aus Blender');
      t.check(r.cards.length === 4 && separate(r.cards, 0), `Getrennte Einbauplätze (${r.cards.map(c => c.slot).join(', ')})`);
      t.check(r.cards.length === 4 && r.cards.every(c => c.bounds?.every(([x, y, z]) =>
        Math.abs(x) <= .481 && Math.abs(z) <= .231 && y >= 0 && y <= .366)), 'Karten bleiben innerhalb des Rahmens');
      t.check(r.parts, 'Mainboard, CPU-Kühler und Netzteil sind eingebaut');
    },
  },
  {
    name: 'glb-deko', title: 'Arcade und Neon passen mit ihren GLBs auf die Rasterflächen',
    async run(t) {
      await t.newGame('normal');
      for (const [type, asset] of [['arcade', 'arcade'], ['neon', 'neon_sign']]) {
        const uid = await place(t, 'werkstatt', type, null);
        if (!t.check(uid != null, `${type} aufgestellt`)) continue;
        const r = await t.hw(id => {
          const { group } = window.__hw.world.entries.get(id);
          const { min, max } = group.userData.bbox;
          return { assets: group.levels.map(l => l.object.userData.asset),
            width: Math.max(-min.x, max.x) * 2, depth: Math.max(-min.z, max.z) * 2 };
        }, uid);
        const [width, depth] = PLACEABLE[type].size;
        t.check(r.assets.length === 3 && r.assets.every(name => name === asset), `${type} zeigt das GLB in drei Stufen`);
        t.check(r.width <= width + .00001 && r.depth <= Math.min(type === 'arcade' ? .48 : depth, depth) + .00001,
          `${type} passt ins Raster (${r.width.toFixed(3)} × ${r.depth.toFixed(3)} m)`);
      }
    },
  },
  {
    name: 'glb-fallback', title: 'Alter Tower mit überzähliger Bestückung bleibt sichtbar',
    async run(t) {
      await t.newGame('normal');
      const uid = await place(t, 'kinder', 'tower', { gpus: ['rs470', 'rs480', 'rhd5770', 'vtx3090'] });
      if (!t.check(uid != null, 'Tower aufgestellt')) return;
      const r = await t.hw(id => {
        const { group } = window.__hw.world.entries.get(id);
        const near = group.levels[0].object;
        return { asset: group.userData.asset ?? null, meshes: near.children.filter(n => n.isMesh).length, lod: group.levels.length };
      }, uid);
      t.check(r.asset === null && r.meshes > 0 && r.lod === 3, `Alte Form mit ${r.meshes} Meshes und ${r.lod} LOD-Stufen`);
    },
  },
  {
    name: 'glb-hydro', title: 'Container zeigt Dachkühlung passend zur Bestückung',
    async run(t) {
      await t.newGame('normal');
      const uid = await place(t, 'fjord', 'container', null);
      if (!t.check(uid != null, 'Container aufgestellt')) return;
      const r = await t.hw(id => {
        const { world, game } = window.__hw;
        const obj = world.entries.get(id).obj;
        return ['s19', 's21hyd', 's19'].map(item => {
          obj.items = [{ id: item }];
          game.dayUpdate(true);
          world.syncObjects();
          const { group } = world.entries.get(id);
          return { assets: group.levels.map(l => l.object.userData.asset),
            roofFans: group.userData.fans.filter(f => /^spin_r\d$/.test(f.name)).length,
            height: group.userData.bbox.max.y };
        });
      }, uid);
      t.check(r.every(v => v.assets.length === 3 && v.assets.every(name => name === 'container_40')), 'Beide Varianten in drei GLB-Stufen');
      t.check(r[0].roofFans === 0 && r[1].roofFans === 6 && r[2].roofFans === 0
        && r[1].height > r[0].height && r[2].height === r[0].height, 'Dach und sechs Rotoren nur bei Hydro');
    },
  },
  {
    name: 'glb-robi', title: 'Robi fährt aus der GLB-Ladestation und kehrt zurück',
    async run(t) {
      await t.newGame('normal');
      const uid = await place(t, 'werkstatt', 'robi', null);
      const target = await place(t, 'werkstatt', 'tower', null);
      if (!t.check(uid != null && target != null, 'Robi und Ziel aufgestellt')) return;
      const r = await t.hw(({ uid, target }) => {
        const { world } = window.__hw;
        const { group, bot } = world.entries.get(uid);
        const home = bot.position.clone(), station = group.levels[0].object;
        world.roboJob('werkstatt', uid, target);
        let distance = 0;
        for (let i = 0; i < 600; i++) {
          world.updateRobots(.05);
          distance = Math.max(distance, bot.position.distanceTo(home));
          if (!world.entries.get(uid).botJob) break;
        }
        return { dock: station.userData.asset, bot: bot.userData.asset, doubled: !!station.getObjectByName('bot'),
          eye: !!bot.getObjectByName('led_eye'), distance, back: bot.position.distanceTo(home) };
      }, { uid, target });
      t.check(r.dock === 'robi' && r.bot === 'robi' && r.eye && !r.doubled, 'GLB-Station und ein bewegliches GLB-Modell');
      t.check(r.distance > .05 && r.back <= .02, 'Robi fährt los und kommt zur Station zurück');
    },
  },
  {
    name: 'glb-budget', title: '40 GLB-ASICs in der Halle bleiben im Renderbudget', quality: 'high',
    async run(t) {
      await t.newGame('normal');
      t.note('Halle freigeschaltet, fünf Reihen mit je acht S19 über window.__hw aufgestellt. Blick mittig auf die Reihen.');
      const ids = await t.hw(() => {
        const { game, ui } = window.__hw, s = game.s, ids = [];
        if (!s.unlocked.includes('halle')) s.unlocked.push('halle');
        for (let row = 0; row < 5; row++) for (let col = 0; col < 8; col++) {
          const uid = s.nextUid++;
          s.fac.halle.objects.push({ uid, type: 's19', x: 9.25 + .75 * col, z: 5.75 + 1.5 * row,
            rot: 0, coin: 'auto', broken: false, bought: s.day });
          ids.push(uid);
        }
        game.dayUpdate(true);
        ui.switchSite('halle');
        return ids;
      });
      await t.advance(400);
      await t.page.waitForFunction(ids => ids.every(id => window.__hw.world.entries.has(id)), ids);
      const worst = await t.hw(ids => {
        const w = window.__hw.world, info = w.renderer.info, auto = info.autoReset;
        w.player.setPose(12, 14.5, 0, -.16); w.player.apply();
        w.renderFrame();
        try {
          info.autoReset = false;
          w.shadowDirty = true;
          let calls = 0, triangles = 0;
          const frames = Math.max(1, w.shadowOrder?.length ?? 0);
          for (let i = 0; i < frames; i++) {
            info.reset(); w.renderFrame();
            calls = Math.max(calls, info.render.calls);
            triangles = Math.max(triangles, info.render.triangles);
          }
          return { calls, triangles, assets: ids.filter(id => w.entries.get(id)?.group.userData.asset === 'asic_s9').length };
        } finally { info.autoReset = auto; }
      }, ids);
      t.note(`40 S19 in der Halle · ${worst.calls} Draw-Calls · ${worst.triangles} Dreiecke`);
      t.check(worst.assets === 40, `${worst.assets} von 40 Geräten zeigen das GLB`);
      t.check(worst.calls > 0 && worst.calls < 1000, `Draw-Calls unter 1000 (${worst.calls})`);
      t.check(worst.triangles > 0 && worst.triangles < 1500000, `Dreiecke unter 1,5 Mio. (${worst.triangles})`);
    },
  },
  {
    name: 'figur-glb', title: 'Deniz in der Werkstatt hat ein animiertes Skelett und bleibt ansprechbar',
    quality: 'medium',
    async run(t) {
      await werkstattMitFigur(t);
      const start = await figurStand(t);
      if (!t.check(start.asset === 'person' && start.skelett, 'Deniz verwendet das GLB mit Skelett')) return;
      await t.advance(2000);
      const ende = await figurStand(t);
      const bewegt = ende.knochen.some((werte, i) => werte.some((wert, j) => Math.abs(wert - start.knochen[i][j]) > .0001));
      t.check(bewegt, 'Mindestens ein Knochen hat sich nach 2 s bewegt');
      t.check(ende.getroffen, 'Das Fadenkreuz trifft Deniz');
      await t.shot('deniz-aus-3-m');
    },
  },
  {
    name: 'figur-fallback', title: 'Werkstatt zeigt bei fehlendem Figurenmodell die Kapsel-Figur',
    async run(t) {
      let blockiert = 0;
      // Eine leere Antwort löst den Ladefehler aus, ohne einen HTTP-Fehler zu melden.
      await t.page.route(/\/person(?:-[^/]+)?\.glb(?:\?.*)?$/, route => {
        blockiert++;
        return route.fulfill({ contentType: 'application/octet-stream', body: '' });
      });
      await t.reload();
      await werkstattMitFigur(t);
      const r = await figurStand(t);
      t.check(blockiert > 0, 'Das Figurenmodell konnte nicht geladen werden');
      t.check(!r.asset && !r.skelett && r.kapseln > 0, 'Deniz verwendet die alte Kapsel-Figur');
      t.check(r.getroffen, 'Die Ersatzfigur ist ansprechbar');
    },
  },
  {
    name: 'raum-deko', title: 'Sechs eingerichtete Standorte mit freiem Raster und freien Wegen',
    async run(t) {
      await t.newGame('normal');
      const all = new Set();
      for (const { id } of FACILITIES) {
        const result = await t.hw(({ id, view }) => {
          const { game, ui, world } = window.__hw;
          if (!game.s.unlocked.includes(id)) game.s.unlocked.push(id);
          if (world.facId !== id) ui.switchSite(id, { quiet: true });
          const { room, def, player } = world;
          const [x, z, tx, tz, pitch] = view;
          player.setPose(x, z, 0, pitch); player.lookAtPoint(tx, tz); player.apply();

          const eps = .002;
          const overlap = (a, b) => a.x0 < b.x1 - eps && a.x1 > b.x0 + eps
            && a.z0 < b.z1 - eps && a.z1 > b.z0 + eps;
          const reserved = room.blocked.filter(rect => !rect.decor);
          const cells = [];
          for (let z = 0; z < def.d; z += def.grid) for (let x = 0; x < def.w; x += def.grid) {
            const cell = { x0: x, z0: z, x1: x + def.grid, z1: z + def.grid };
            if (!reserved.some(r => overlap(r, cell))) cells.push(cell);
          }

          // Korridor mit Spielerradius ab Startpunkt zu Tür und Stromkasten.
          const targets = [...room.doors, ...room.props.filter(p => p.action === 'breaker')];
          const way = [];
          for (const { c: [x, , z], s: [w, , d] } of targets) {
            way.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
            const dx = x - room.spawn.x, dz = z - room.spawn.z;
            const n = Math.ceil(Math.hypot(dx, dz) / .1);
            for (let i = 0; i <= n; i++) {
              const px = room.spawn.x + dx * i / n, pz = room.spawn.z + dz * i / n, r = player.radius + .05;
              way.push({ x0: px - r, x1: px + r, z0: pz - r, z1: pz + r });
            }
          }
          const assets = [], grid = [], paths = [], shadow = [];
          const clearance = Math.min(def.h - .3, id === 'fjord' ? 3.2 : 2.2);
          for (const node of room.decor) {
            const { asset, bbox } = node.userData;
            if (!asset || !node.visible) continue;
            assets.push(asset);
            node.updateMatrixWorld(true);
            const { min, max } = bbox.clone().applyMatrix4(node.matrixWorld);
            if (['ceiling_lamp', 'lamp_highbay', 'cable_tray', 'duct_segment'].includes(asset)) {
              node.traverse(mesh => { if (mesh.isMesh && mesh.castShadow) shadow.push(asset); });
            }
            if (min.y >= clearance) continue;
            const rect = { x0: Math.max(0, min.x), z0: Math.max(0, min.z),
              x1: Math.min(def.w, max.x), z1: Math.min(def.d, max.z) };
            if (rect.x1 - rect.x0 <= eps || rect.z1 - rect.z0 <= eps) continue;
            if (cells.some(cell => overlap(rect, cell))) grid.push(asset);
            if (way.some(r => overlap(rect, r))) paths.push(asset);
          }
          return { assets, grid, paths, shadow };
        }, { id, view: ROOM_VIEWS[id] });
        for (const asset of result.assets) all.add(asset);
        t.check(result.assets.length >= 6, `${id} · ${result.assets.length} Ausstattungsmodelle`);
        t.check(!result.grid.length, `${id} · Raster frei${result.grid.length ? ' bis auf ' + result.grid.join(', ') : ''}`);
        t.check(!result.paths.length, `${id} · Wege frei${result.paths.length ? ' bis auf ' + result.paths.join(', ') : ''}`);
        t.check(!result.shadow.length, `${id} · Deckenmodelle werfen keine Schatten`);
        await t.page.waitForFunction(() => Number(getComputedStyle(document.getElementById('fade')).opacity) < .02);
        await t.shot(id);
      }
      t.check(all.size === 33, `${all.size} Ausstattungsmodelle im Rundgang (32 neue und die Werkbank)`);
    },
  },
  {
    name: 'raum-deko-budget', title: 'Renderbudget aller Standorte mit bis zu 40 ASICs', quality: 'high',
    async run(t) {
      await t.newGame('normal');
      // Bei einer fertigen Farm sind die Startteile aus dem Kellerregal schon eingesammelt.
      await t.hw(() => { window.__hw.game.s.loose = {}; });
      for (const { id, slots } of FACILITIES) {
        const view = ROOM_VIEWS[id];
        const count = Math.min(40, slots);
        const ids = await t.hw(({ id, view, count }) => {
          const { game, ui, world } = window.__hw, s = game.s;
          if (!s.unlocked.includes(id)) s.unlocked.push(id);
          if (world.facId !== id) ui.switchSite(id, { quiet: true });
          const { room, def } = world, spots = [], ids = [];
          const [ex, ez, tx, tz] = view;
          const cx = (ex + tx) / 2, cz = (ez + tz) / 2;
          // S19 belegen ein Rasterfeld.
          const half = def.grid / 2;
          for (let z = half; z <= def.d - half; z += def.grid) {
            for (let x = half; x <= def.w - half; x += def.grid) {
              if (!room.blocked.some(r => r.x0 < x + half && r.x1 > x - half && r.z0 < z + half && r.z1 > z - half)) {
                spots.push({ x, z, distance: Math.hypot(x - cx, z - cz) });
              }
            }
          }
          spots.sort((a, b) => a.distance - b.distance);
          s.fac[id].objects = spots.slice(0, count).map(({ x, z }) => {
            const uid = s.nextUid++; ids.push(uid);
            return { uid, type: 's19', x, z, rot: 0, coin: 'auto', broken: false, bought: s.day };
          });
          game.dayUpdate(true); world.syncObjects();
          return ids;
        }, { id, view, count });
        await t.page.waitForFunction(ids => ids.every(id => window.__hw.world.entries.has(id)), ids);
        const measured = await t.hw(({ ids, view }) => {
          const w = window.__hw.world, info = w.renderer.info, auto = info.autoReset;
          const visible = w.room.decor.filter(node => node.visible);
          const { x, z, look } = w.room.spawn;
          const stats = { calls: 0, triangles: 0, decorCalls: 0, decorTriangles: 0 };
          const measure = () => {
            w.shadowDirty = true;
            w.shadowReset = false;
            w.shadowCursor = 0;
            const frames = [];
            for (let i = 0; i < (w.shadowOrder?.length ?? 5); i++) {
              info.reset(); w.renderFrame();
              frames.push({ calls: info.render.calls, triangles: info.render.triangles });
            }
            return frames;
          };
          try {
            info.autoReset = false;
            for (const [px, pz, tx, tz, pitch] of [view, [x, z, ...look, 0]]) {
              w.player.setPose(px, pz, 0, pitch); w.player.lookAtPoint(tx, tz); w.player.apply();
              w.renderFrame();
              const full = measure();
              for (const node of visible) node.visible = false;
              const base = measure();
              for (const node of visible) node.visible = true;
              for (let i = 0; i < full.length; i++) {
                stats.calls = Math.max(stats.calls, full[i].calls);
                stats.triangles = Math.max(stats.triangles, full[i].triangles);
                stats.decorCalls = Math.max(stats.decorCalls, full[i].calls - base[i].calls);
                stats.decorTriangles = Math.max(stats.decorTriangles, full[i].triangles - base[i].triangles);
              }
            }
            return { ...stats, quality: w.quality, devices: ids.filter(id => w.entries.get(id)?.group.userData.asset === 'asic_s9').length };
          } finally {
            for (const node of visible) node.visible = true;
            info.autoReset = auto; w.shadowDirty = true;
          }
        }, { ids, view });
        const { calls, triangles, decorCalls, decorTriangles, quality, devices } = measured;
        t.note(`${id} · ${devices} S19 · ${calls} Draw-Calls · ${triangles} Dreiecke · Ausstattung +${decorCalls} / +${decorTriangles}`);
        t.check(quality === 'high' && devices === count, `${id} · Hoch, ${devices} von ${count} S19 als GLB`);
        t.check(calls > 0 && calls <= 1000 && triangles > 0 && triangles <= 1500000, `${id} · Renderbudget eingehalten`);
        t.check(decorCalls <= 120 && decorTriangles <= 150000, `${id} · Ausstattungsbudget eingehalten`);
      }
    },
  },
  {
    name: 'fjord-dach', title: 'Neun Strahlen treffen das geschlossene Fjord-Dach', quality: 'medium',
    async run(t) {
      await t.newGame('normal');
      const hits = await t.hw(() => {
        const { game, ui, world: w } = window.__hw;
        game.s.unlocked.push('fjord'); ui.resume(); ui.switchSite('fjord', { quiet: true });
        const roof = w.room.ceil, ray = w.raycaster;
        roof.updateWorldMatrix(true, false);
        const fractions = [.12, .51, .87];
        const covered = fractions.flatMap(x => fractions.map(z => {
          ray.ray.origin.set(x * w.def.w, 1.62, z * w.def.d);
          ray.ray.direction.set(0, 1, 0);
          return ray.intersectObject(roof, false).length > 0;
        })).filter(Boolean).length;
        w.player.setPose(4, 17, -Math.PI / 2, .70);
        return { covered, opaque: roof.visible && !roof.material.transparent && roof.material.opacity === 1 };
      });
      t.check(hits.covered === 9 && hits.opaque, `${hits.covered}/9 Strahlen treffen ein blickdichtes Dach`);
      await t.page.waitForFunction(() => Number(getComputedStyle(document.getElementById('fade')).opacity) < .02);
      await t.advance(200); await t.shot('fjord-dach');
    },
  },
  {
    name: 'vorhang-sichtbar', title: 'PVC-Lamellen sind aus vier Metern erkennbar', quality: 'medium',
    async run(t) {
      await t.newGame('normal');
      const uid = await t.hw(() => {
        const { game: g, ui, world: w } = window.__hw;
        g.s.unlocked.push('halle'); ui.resume(); ui.switchSite('halle', { quiet: true });
        const o = g.addObject('halle', 'vorhang', 11, 7, 0, null, true);
        w.syncObjects(); return o.uid;
      });
      const result = await t.hw(uid => {
        const w = window.__hw.world, { group } = w.entries.get(uid);
        const mats = group.levels.map(({ object }) => object.children.find(m => m.material?.name === 'pvc_lamelle')?.material);
        w.player.setPose(11, 11, 0, -.13);
        return { asset: group.userData.asset, valid: mats.length === 3 && mats.every(m => m?.transparent && m.opacity >= .45) };
      }, uid);
      t.check(result.asset === 'aisle_curtain' && result.valid, 'Alle drei Modellstufen zeigen halbtransparentes PVC');
      await t.page.waitForFunction(() => Number(getComputedStyle(document.getElementById('fade')).opacity) < .02);
      await t.advance(200); await t.shot('vorhang-sichtbar');
    },
  },
  {
    name: 'kabel-reihen', title: 'Zwei Minerreihen teilen sich zwei Steigleitungen, der einzelne S19 nutzt den Boden', quality: 'medium',
    async run(t) {
      await t.newGame('normal');
      const result = await t.hw(() => {
        const { game, ui, world: w } = window.__hw, s = game.s;
        s.unlocked.push('halle');
        const spots = [4.25, 9.25].flatMap(z => Array.from({ length: 10 }, (_, i) => [3.5 + i, z]));
        spots.push([16.5, 6.5]);
        s.fac.halle.objects = spots.map(([x, z]) => ({
          uid: s.nextUid++, type: 's19', x, z, rot: 0, coin: 'auto', broken: false, bought: s.day,
        }));
        game.dayUpdate(true); ui.resume(); ui.switchSite('halle', { quiet: true });
        w.syncObjects();
        w.player.setPose(14.5, 15, 0, -.08);
        w.player.lookAtPoint(10.4, 6.5); w.player.apply();
        const mesh = w.devCableMesh;
        if (!mesh) return { risers: 0, rows: [], draws: 0 };
        let draws = 0;
        const old = mesh.onBeforeRender;
        mesh.onBeforeRender = () => { draws++; };
        try { w.renderer.render(w.scene, w.camera); } finally { mesh.onBeforeRender = old; }
        return { risers: mesh.userData.risers, rows: mesh.userData.rowSizes, draws, einzel: mesh.userData.byUid[s.fac.halle.objects.at(-1).uid]?.art };
      });
      t.check(result.rows?.join(',') === '10,10', `Zwei Schienen mit je zehn Anschlüssen (${result.rows?.join(', ') || '–'})`);
      t.check(result.risers === 2 && result.einzel === 'boden', `Zwei Steigleitungen (${result.risers}), Einzelanschluss am Boden (${result.einzel})`);
      t.check(result.draws === 1, `Gerätekabel in einem Draw-Call (${result.draws})`);
      await t.page.waitForFunction(() => Number(getComputedStyle(document.getElementById('fade')).opacity) < .02);
      await t.shot('halle');
    },
  },
  {
    name: 'kabel-einzeln', title: 'Ein S19 in der Hallenmitte bekommt einen flachen Bodenanschluss', quality: 'medium',
    async run(t) {
      await t.newGame('normal');
      const { art, top } = await t.hw(() => {
        const { game, ui, world: w } = window.__hw;
        game.s.unlocked.push('halle'); ui.resume(); ui.switchSite('halle', { quiet: true });
        const o = game.addObject('halle', 's19', 12.5, 7.25, 0, undefined, true);
        w.syncObjects();
        w.player.setPose(13.45, 9.6, 0, -.2); w.player.lookAtPoint(12.25, 6.8); w.player.apply();
        const mesh = w.devCableMesh, pos = mesh?.geometry?.attributes.position;
        let top = 0;
        if (pos) for (let i = 0; i < pos.count; i++) top = Math.max(top, pos.getY(i));
        return { art: mesh?.userData.byUid[o.uid]?.art, top };
      });
      t.check(art === 'boden' && top > 0 && top < 1, `Einzelanschluss am Boden, höchster Vertex ${top.toFixed(2)} m`);
      await t.page.waitForFunction(() => Number(getComputedStyle(document.getElementById('fade')).opacity) < .02);
      await t.shot('s19-am-boden');
    },
  },
  {
    name: 'rack-lichter', title: 'Status-Leuchten im RZ gehen beim Ausschalten aus', quality: 'medium',
    async run(t) {
      await t.newGame('normal');
      const uids = await t.hw(() => {
        const { game, ui, world: w } = window.__hw, s = game.s;
        s.unlocked.push('rz'); s.feat = null; s.flags.miningStarted = true;
        s.fac.rz.objects = Array.from({ length: 8 }, (_, i) => ({
          uid: s.nextUid++, type: 'rack', x: 14.5 + i % 4 * 1.5, z: 8.5 + Math.floor(i / 4) * 3,
          rot: 0, mode: 'on', coin: 'auto', bought: s.day, items: Array.from({ length: 12 }, () => ({ id: 's19', b: 0 })),
        }));
        game.dayUpdate(true); ui.resume(); ui.switchSite('rz', { quiet: true });
        w.syncObjects(); w.player.setPose(14.75, 15, 0, -.05);
        w.player.lookAtPoint(16.5, 8.5); w.player.apply();
        return s.fac.rz.objects.map(o => o.uid);
      });
      const count = () => t.hw(ids => {
        const { game, world: w } = window.__hw;
        let green = 0, blue = 0, total = 0;
        for (const id of ids) {
          const lamps = w.entries.get(id)?.group.getObjectByName('Rackleuchten');
          const em = lamps?.geometry.attributes.emis;
          if (!em) continue;
          for (let i = 0; i < em.count; i += 24) {
            if (em.getY(i) > 2) green++;
            if (em.getZ(i) > em.getY(i)) blue++;
            if (em.getX(i) || em.getY(i) || em.getZ(i)) total++;
          }
        }
        return { green, blue, total, watt: game.summary.rz.watt };
      }, uids);
      await t.page.waitForFunction(() => Number(getComputedStyle(document.getElementById('fade')).opacity) < .02);
      await t.advance(16);
      await t.shot('rack-an');
      const on = await count();
      t.check(on.watt > 0 && on.green === 96 && on.blue === 8, `${on.green} grüne Einschübe und ${on.blue} blaue Innenflächen bei ${Math.round(on.watt)} W`);
      await t.hw(() => {
        const { game, world: w } = window.__hw;
        for (const o of game.facObjects('rz')) o.mode = 'off';
        game.dayUpdate(true); w.updateStatus();
      });
      await t.advance(16);
      await t.shot('rack-aus');
      const off = await count();
      t.check(off.total === 0, `${off.total} leuchtende Flächen nach dem Ausschalten`);
    },
  },
  {
    name: 'regal-inhalt', title: 'Ein voll bestücktes Regal zeigt acht Geräte', quality: 'medium',
    async run(t) {
      await t.newGame('normal');
      const r = await t.hw(() => {
        const { game, ui, world: w } = window.__hw;
        game.s.unlocked.push('halle'); ui.resume(); ui.switchSite('halle', { quiet: true });
        const o = game.addObject('halle', 'shelf', 11, 6.5, 0, undefined, true);
        o.items = Array.from({ length: 8 }, () => ({ id: 's19', b: 0 })); w.syncObjects();
        const g = w.entries.get(o.uid).group, bbox = g.userData.bbox, slots = new Set();
        g.levels[0].object.traverse(n => { if (n.userData.shelfSlot != null) slots.add(n.userData.shelfSlot); });
        w.player.setPose(11, 9, 0, -.12);
        return { slots: slots.size, width: bbox.max.x - bbox.min.x, depth: bbox.max.z - bbox.min.z };
      });
      t.check(r.slots === 8, `${r.slots} bestückte Plätze im Modell`);
      t.check(Math.abs(r.width - 1) < .001 && Math.abs(r.depth - .5) < .001, `Stellfläche ${r.width.toFixed(2)} × ${r.depth.toFixed(2)} m`);
      await t.page.waitForFunction(() => Number(getComputedStyle(document.getElementById('fade')).opacity) < .02);
      await t.shot('regal-voll');
    },
  },
  {
    name: 'startblick', title: 'Startblick auf Ausstattung oder in den Raum an allen Standorten', quality: 'medium',
    async run(t) {
      await t.newGame('normal');
      for (const { id } of FACILITIES) {
        const seen = await t.hw(id => {
          const { game, ui, world: w } = window.__hw;
          if (!game.s.unlocked.includes(id)) game.s.unlocked.push(id);
          ui.resume(); ui.switchSite(id, { quiet: true });
          const eye = w.camera.position;
          const forward = w.camera.getWorldDirection(eye.clone());
          const decor = w.room.decor.filter(node => node.visible && node.userData?.bbox).map(node => {
            node.updateWorldMatrix(true, false);
            const center = node.userData.bbox.getCenter(eye.clone()).applyMatrix4(node.matrixWorld);
            return [node.userData.asset, center];
          });
          if (id === 'werkstatt') {
            const [x, y, z] = w.room.props.find(p => p.label === 'Werkbank').c;
            decor.push(['Werkbank', eye.clone().set(x, y, z)]);
          }
          if (id === 'rz') {
            const [x, y, z] = w.room.props.find(p => p.action === 'ranking').c;
            decor.push(['NOC-Wand', eye.clone().set(x, y, z)]);
          }
          decor.push(['Raummitte', eye.clone().set(w.def.w / 2, eye.y, w.def.d / 2)]);
          return decor.filter(([, target]) => {
            const d = target.clone().sub(eye);
            return d.lengthSq() > .01 && forward.angleTo(d) <= Math.PI / 3;
          }).map(([name]) => name).filter(Boolean);
        }, id);
        t.check(seen.length > 0, `${id} · im 60°-Kegel: ${seen.join(', ') || 'kein Ziel'}`);
        if (id === 'werkstatt') t.check(seen.includes('Werkbank'), 'Werkbank im Startblick');
        if (id === 'rz') t.check(seen.includes('NOC-Wand'), 'NOC-Wand im Startblick');
        await t.page.waitForFunction(() => Number(getComputedStyle(document.getElementById('fade')).opacity) < .02);
        await t.shot(id);
      }
    },
  },
  {
    name: 'fjord-panorama', title: 'Fjord durch die Glasfront am Tag und in der Nacht', quality: 'high',
    viewport: { width: 1440, height: 810 },
    async run(t) {
      const aufstellen = async () => {
        await t.newGame('normal');
        await t.hw(() => {
          const { game, ui, world } = window.__hw;
          if (!game.s.unlocked.includes('fjord')) game.s.unlocked.push('fjord');
          ui.resume();
          ui.switchSite('fjord', { quiet: true });
          game.s.speed = 0;
          game.s.frac = world.visFrac = .5;
          world.player.setPose(30.3, 24, -.22, .085);
        });
        await t.advance(100);
        await t.page.waitForFunction(() => Number(getComputedStyle(document.getElementById('fade')).opacity) < .02);
      };
      const messen = frac => t.hw(frac => {
        const { game, world: w } = window.__hw;
        game.s.frac = w.visFrac = frac;
        w.updateDaylight(frac);
        const panorama = w.outside.children.find(o => o.userData.asset === 'fjord_panorama');
        const land = panorama?.getObjectByName('fjord_panorama');
        const lampen = panorama?.getObjectByName('led_fjord');
        const info = w.renderer.info, auto = info.autoReset;
        w.renderFrame();
        try {
          info.autoReset = false;
          w.shadowDirty = true;
          let calls = 0;
          const frames = Math.max(1, w.shadowOrder?.length ?? 0);
          for (let i = 0; i < frames; i++) {
            info.reset();
            w.renderFrame();
            calls = Math.max(calls, info.render.calls);
          }
          return {
            asset: panorama?.userData.asset, calls, licht: lampen?.material.emissiveIntensity,
            farben: !!land?.material.vertexColors && land.geometry.hasAttribute('color'),
            kegel: w.outside.children.filter(o => o.geometry?.type === 'ConeGeometry').length,
          };
        } finally { info.autoReset = auto; }
      }, frac);

      await aufstellen();
      const tag = await messen(.5);
      t.check(tag.asset === 'fjord_panorama' && tag.farben && tag.kegel === 0, 'GLB mit Vertex-Farben wird angezeigt');
      await t.shot('tag');
      const nacht = await messen(.97);
      t.check(tag.licht === 0 && nacht.licht > 1, 'Hütten und Staumauer leuchten nachts');
      await t.shot('nacht');

      // Dieselbe Halle und dieselbe Kamera mit der alten Kulisse messen.
      let blockiert = 0;
      await t.page.route(/\/fjord_panorama(?:-[^/]+)?\.glb(?:\?.*)?$/, route => {
        blockiert++;
        return route.fulfill({ contentType: 'application/octet-stream', body: '' });
      });
      await t.reload();
      await aufstellen();
      const altTag = await messen(.5), altNacht = await messen(.97);
      t.check(blockiert > 0 && !altTag.asset && altTag.kegel === 37, 'Bei Ladefehler ist die alte Kegelkulisse sichtbar');
      const delta = Math.max(tag.calls - altTag.calls, nacht.calls - altNacht.calls);
      t.check(tag.calls > 0 && nacht.calls > 0 && altTag.calls > 0 && altNacht.calls > 0 && delta <= 6,
        `Draw-Calls Tag ${tag.calls}/${altTag.calls}, Nacht ${nacht.calls}/${altNacht.calls} (GLB/Rückfall, höchstens +6)`);
    },
  },
  {
    name: 'trassen-haenger', title: 'Kräftige Trassenhalter und freie Sicht unter den Decken', quality: 'high',
    viewport: { width: 1440, height: 810 },
    async run(t) {
      await t.newGame('normal');
      const blicke = {
        halle: [5, 2, 20, 12, .23],
        rz: [13, 6, 32, 19, .16],
        fjord: [12, 14, 43, 2, .14],
        werkstatt: [8.2, 1.6, 1.5, 6, .24],
      };
      // Statische Draw-Calls des alten Raums pro LOD, ohne Sichtfilter oder Nachbearbeitung.
      const vorher = { halle: [189, 81, 76], rz: [126, 96, 90], fjord: [153, 87, 85], werkstatt: [109, 58, 49] };
      for (const [id, blick] of Object.entries(blicke)) {
        await t.hw(({ id, blick }) => {
          const { game, ui, world } = window.__hw;
          if (!game.s.unlocked.includes(id)) game.s.unlocked.push(id);
          ui.resume();
          ui.switchSite(id, { quiet: true });
          game.s.speed = 0;
          game.s.frac = world.visFrac = .5;
          const [x, z, tx, tz, pitch] = blick;
          world.player.setPose(x, z, 0, pitch);
          world.player.lookAtPoint(tx, tz);
          world.player.apply();
        }, { id, blick });
        await t.advance(100);
        await t.page.waitForFunction(() => Number(getComputedStyle(document.getElementById('fade')).opacity) < .02);
        const messung = await t.hw(() => {
          const w = window.__hw.world, info = w.renderer.info, auto = info.autoReset;
          const teile = [], halter = [];
          let alteStangen = 0;
          w.room.root.traverse(node => {
            if (node.userData.haengeteile) teile.push(...node.userData.haengeteile);
            if (node.userData.trassenhalter) halter.push(...node.userData.trassenhalter);
            if (node.material?.name === 'trayRod') alteStangen++;
          });
          const statisch = (node, lod) => {
            if (node === w.devCableMesh) return 0;
            if (node.isLOD) return statisch(node.levels[lod].object, lod);
            const draws = node.isMesh || node.isPoints || node.isLine || node.isSprite ? 1 : 0;
            return node.children.reduce((sum, child) => sum + statisch(child, lod), draws);
          };
          let calls = 0;
          try {
            info.autoReset = false;
            w.shadowDirty = true;
            w.shadowReset = false;
            w.shadowCursor = 0;
            for (let i = 0; i < Math.max(1, w.shadowOrder?.length ?? 0); i++) {
              info.reset();
              w.renderFrame();
              calls = Math.max(calls, info.render.calls);
            }
          } finally { info.autoReset = auto; }
          const floor = w.room.root.children[0];
          return {
            teile, halter, alteStangen, calls, lodCalls: [0, 1, 2].map(lod => statisch(w.room.root, lod)),
            floor: floor.material.map.userData.surface, fahrspuren: floor.geometry.userData.fahrspuren,
            farben: floor.geometry.hasAttribute('color') && floor.material.vertexColors,
          };
        });
        const duenn = messung.teile.filter(t => t.oben > 4 && t.laenge > 1 && t.breite < .03);
        t.check(messung.teile.length > 0 && !messung.alteStangen && !duenn.length,
          `${id} · ${messung.teile.length} vermessene Teile, ${duenn.length} zu dünn, ${messung.alteStangen} alte Stangen-Meshes`);
        const distanzen = messung.halter.flatMap(reihe => reihe.slice(1).map((teil, i) => teil.x - reihe[i].x));
        const konsolen = messung.halter.flat().filter(teil => teil.art === 'Konsole').length;
        const max = Math.max(...distanzen);
        t.check(distanzen.length > 0 && max <= 6.00001 && konsolen > 0,
          `${id} · Abstand bis ${max.toFixed(2)} m, ${konsolen} Konsolen`);
        if (id === 'halle' || id === 'fjord') {
          const pendel = messung.teile.filter(t => t.art === 'Lampenpendel');
          t.check(pendel.length > 0 && pendel.every(t => t.breite >= .03 && t.laenge > .25),
            `${id} · ${pendel.length} Lampenpendel mit mindestens 30 mm Breite`);
        }
        if (id === 'fjord') t.check(messung.floor === 'epoxy' && messung.farben && messung.fahrspuren?.join() === '4,12,20,28,36',
          'Fjord · Hallenboden mit feiner Körnung, Fugen und fünf Fahrspuren');
        t.check(messung.calls > 0 && messung.lodCalls.every((calls, lod) => calls <= vorher[id][lod]),
          `${id} · statische Draw-Calls je LOD ${messung.lodCalls.join('/')} (vorher ${vorher[id].join('/')})`);
        t.note(`${id} · ${messung.calls} Draw-Calls`);
        await t.shot(id);
      }
    },
  },
];
