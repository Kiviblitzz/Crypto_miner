import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { FACILITY } from '../src/data/world.js';
import { World } from '../src/world/world.js';
import { roomFog } from '../src/world/gfx/lightshafts.js';
import { createLamps, assignLamps, shadowQuality } from '../src/world/gfx/shadows.js';
import * as post from '../src/world/gfx/post.js';

function world(id, quality = 'ultra') {
  const scene = new T.Scene(), sun = new T.DirectionalLight();
  scene.fog = new T.Fog(0, 0, 500);
  return Object.assign(Object.create(World.prototype), {
    def: FACILITY[id], facId: id, scene, quality, sun, suns: [sun], moon: new T.DirectionalLight(),
    hemi: new T.HemisphereLight(), fill: new T.AmbientLight(), renderer: {}, camera: new T.PerspectiveCamera(),
    roomLights: createLamps(scene, 7), facilityLights: [], lightSpecs: [], room: { screens: [] },
    amb: { hemi: 1, sun: 1, moon: 1, env: 1 }, lk: { room: 1, hall: 0 },
    game: { s: { feat: true, flags: { miningStarted: true } }, summary: {} },
  });
}

test('Raumdunst behält nach der Mittagsbeleuchtung Farbe, Einsatz und Fernweite', () => {
  for (const [id, near, color] of [
    ['keller', 3.5, 0x8f8f8c], ['werkstatt', 90, 0x9a938a], ['halle', 12, 0x8fa0b0],
    ['rz', 168, 0x8fa0b0], ['fjord', 25, 0x9cc2e6],
  ]) {
    const w = world(id);
    roomFog(w);
    w.updateDaylight(12 / 24);
    assert.deepEqual([w.scene.fog.near, w.scene.fog.far, w.scene.fog.color.getHex()], [near, 500, color], id);
    w.updateDaylight(23 / 24);
    assert.ok(w.scene.fog.color.r < .02, id);
  }
});

test('Deckenhöfe behalten ihre Lichtplätze bei Kamerawechsel und Stromausfall', () => {
  for (const quality of ['low', 'medium', 'high', 'ultra']) for (const [id, factor, ground] of [
    ['kinder', .8, 0xcbb9a2], ['keller', 1, 0x8d8b86], ['werkstatt', 1.25, 0x8a7a6c],
    ['halle', 0, 0x8e98a4], ['rz', 0, 0x8e98a4], ['fjord', 0, 0x8e98a4],
  ]) {
    const w = world(id, quality), count = { kinder: 1, keller: 2, werkstatt: 4 }[id] || 4;
    const lamps = Array.from({ length: count }, (_, i) => ({
      kind: 'room', pos: [1 + i * 2, w.def.h - .55, 2], intensity: 3, dist: 7, color: 0xffddaa,
    }));
    w.facilityLights = [...lamps, { ...lamps[0], kind: 'window', shadow: true, intensity: 20 }];
    shadowQuality(w);
    assignLamps(w);
    const ids = w.scene.children.filter(l => l.isLight).map(l => l.id);
    for (const x of [0, 9, 0]) {
      w.camera.position.x = x;
      w.updateDaylight(23 / 24);
      const halos = w.scene.children.filter(l => l.isPointLight && l.intensity && l.position.y === w.def.h - .42);
      const active = quality === 'ultra' || quality === 'high';
      assert.equal(halos.length, active && factor ? Math.min(count, 3) : 0, id + quality);
      assert.equal(ids.length, (quality === 'ultra' ? 9 : 7) + (active && factor ? (id === 'werkstatt' ? 3 : 2) : 0));
      for (const l of halos) {
        const night = { kinder: .25, werkstatt: .32 }[id] ?? 1;
        assert.ok(Math.abs(l.intensity - 3 * factor * 1.35 * night) < 1e-8);
        assert.equal(l.distance, night < 1 ? 3.5 : 7);
        assert.equal(l.color.getHex(), 0xffddaa);
        assert.equal(l.castShadow, false);
        if (count === 4) assert.notEqual(l.position.x, x ? 1 : 7);
      }
      w.pw = 0;
      w.updateDaylight(23 / 24);
      assert.ok(halos.every(l => l.intensity === 0 && l.visible));
      assert.deepEqual(w.scene.children.filter(l => l.isLight).map(l => l.id), ids);
      w.pw = 1;
    }
    assert.equal(w.hemi.groundColor.getHex(), ground);
    w.updateDaylight(23 / 24);
    assert.equal(w.hemi.intensity, { kinder: .16, werkstatt: .14, halle: .34 }[id] ?? .22);
  }
});

test('Monitorschein folgt der gedrehten Bildschirmfläche, Betrieb, Strom und Nacht', () => {
  const w = world('werkstatt'), desk = new T.Group(), mesh = new T.Mesh(new T.PlaneGeometry(.49, .285));
  desk.position.set(3, 0, 7); desk.rotation.y = Math.PI; desk.add(mesh);
  mesh.position.set(.2, 1, 0); w.room.screens.push({ kind: 'pc', mesh });
  shadowQuality(w); assignLamps(w); w.updateDaylight(22 / 24);
  const light = w.scene.children.find(l => l.isPointLight && l.color.getHex() === 0x78aaff);
  assert.ok(light);
  assert.ok(light.position.distanceTo(new T.Vector3(2.8, .93, 6.58)) < 1e-8);
  assert.deepEqual([light.intensity, light.distance, light.castShadow], [1.15, 1.2, false]);
  w.updateDaylight(.5);
  assert.equal(light.intensity, 0);
  w.game.s.flags.miningStarted = false; w.updateDaylight(22 / 24);
  assert.equal(light.intensity, 0);
  w.game.s.flags.miningStarted = true; w.pw = 0; w.updateDaylight(22 / 24);
  assert.equal(light.intensity, 0);
  w.game.summary.werkstatt = { tripped: true }; w.pw = .4; w.updateDaylight(22 / 24);
  assert.equal(light.intensity, 0);
});

test('Wohnung und Keller teilen Lichtplätze, große Räume und kleine Stufen geben sie frei', () => {
  const w = world('kinder'), mesh = new T.Mesh(new T.PlaneGeometry(.49, .285));
  w.room.screens = [{ kind: 'pc', mesh }];
  shadowQuality(w); assignLamps(w);
  const house = w.roomLights.slice();
  assert.equal(house.length, 11);
  for (const [id, quality, count] of [['keller', 'ultra', 11], ['halle', 'ultra', 9],
    ['werkstatt', 'high', 10], ['werkstatt', 'medium', 7], ['kinder', 'ultra', 11]]) {
    w.facId = id; w.def = FACILITY[id]; w.quality = quality;
    w.room.screens = id === 'kinder' ? [{ kind: 'pc', mesh }] : [];
    shadowQuality(w); assignLamps(w); w.updateDaylight(22 / 24);
    assert.equal(w.roomLights.length, count);
    assert.deepEqual(w.scene.children.filter(l => l.isLight), w.roomLights);
    if (id === 'keller') assert.deepEqual(w.roomLights, house);
    const active = w.roomLights.filter(l => l.color.getHex() === 0x78aaff && l.intensity);
    assert.equal(active.length, id === 'kinder' ? 1 : 0);
  }
});

test('Im unausgebauten Keller flackert der Deckenhof mit der verbliebenen Birne', () => {
  const w = world('keller');
  w.dusty = true; w.pw = 1; w.t = 1.15;
  w.room.bulbGlows = [new T.Sprite()];
  w.facilityLights = [{ kind: 'room', shadow: true, pos: [2, 1.7, 2.5], color: 0xffc98a, intensity: .96, dist: 3.6 }];
  shadowQuality(w); assignLamps(w); w.updateDaylight(23 / 24);
  const halo = w.roomLights.find(l => l.position.y === w.def.h - .42);
  const before = halo.intensity;
  w.updateDusty(.016);
  assert.ok(Math.abs(halo.intensity / before - .3) < 1e-8);
});

test('Alle Standortlooks haben einstellbaren Mittenkontrast und einen Schwarzpunkt im Grade-Pass', () => {
  const { pass } = new post.DirectGrade();
  for (const [id, contrast] of Object.entries({ kinder: .30, keller: .40, werkstatt: .35, halle: .40, rz: .35, fjord: .35 })) {
    for (const q of ['ultra', 'low', 'high', 'medium']) {
      post.setGradeLook(pass, id, q);
      const active = q === 'ultra' || q === 'high', u = pass.uniforms;
      assert.equal('HW_CONTRAST' in pass.material.defines, active);
      assert.deepEqual([u.blackPoint.value, u.contrast.value], active ? [.015, contrast] : [0, 0]);
      if (id === 'keller') {
        assert.deepEqual(u.highlights.value.toArray(), [.85, -.045]);
        assert.deepEqual([u.sat.value, u.warm.value], active ? [.95, -.02] : [.85, -.045]);
      }
    }
  }
});

test('Das Titelbild verwendet das Raumlicht um 20 Uhr unabhängig von der Spielzeit', () => {
  const w = world('kinder');
  w.updateDaylight(20 / 24);
  const evening = w.renderer.toneMappingExposure;
  w.mode = 'title'; w.updateDaylight(.5);
  assert.equal(w.renderer.toneMappingExposure, evening);
  assert.equal(w.sunUp, 0);
});

test('Der Bildschirm bleibt bei der Titelfahrt rechts von den Knöpfen und im Bild', () => {
  const w = world('kinder');
  w.controls = { target: new T.Vector3() };
  for (const aspect of [4 / 3, 16 / 9, 21 / 9]) {
    w.camera.aspect = aspect; w.camera.fov = 60; w.camera.updateProjectionMatrix();
    for (let t = 0; t < 2 * Math.PI; t += .1) {
      w.controls.target.set(2.35 + Math.sin(t) * .4, 1 + Math.sin(t * .7) * .1, .4 + Math.cos(t) * .25);
      w.updateTitleCamera(); w.camera.updateMatrixWorld();
      for (const x of [2.355, 2.845]) {
        const p = new T.Vector3(x, 1.06, .152).project(w.camera);
        assert.ok(p.x > 0 && p.x < 1 && Math.abs(p.y) < 1);
      }
    }
  }
});

test('Die einzelne Leitung hängt um acht Prozent der Spannweite durch und endet unter der Trasse', () => {
  const w = world('werkstatt'), tray = { x0: .4, x1: 9.6, y: 3.2, z: 2.4 };
  const parts = w.trayRiser([3, .3, 2], .007, [tray]);
  const tube = parts.find(([g]) => g.type === 'TubeGeometry');
  assert.ok(tube);
  const [{ parameters: p }, jacket] = tube;
  assert.equal(p.radius, .007);
  assert.equal(p.tubularSegments, 6);
  const mid = p.path.getPoint(.5);
  const chord = p.path.v0.clone().lerp(p.path.v2, .5);
  assert.ok(Math.abs(mid.distanceTo(chord) / p.path.v0.distanceTo(p.path.v2) - .08) < 1e-6);
  assert.deepEqual([jacket.color.getHex(), jacket.roughness], [0x2b2d30, .6]);
  assert.ok(parts.some(([g]) => g.parameters.width === .14 && g.parameters.height === .10 && g.parameters.depth === .12));
});
