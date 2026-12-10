import { PLACEABLE } from '../../src/data/hardware.js';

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
];
