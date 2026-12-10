import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, LOD, Mesh, PerspectiveCamera, Scene, TorusGeometry } from 'three';
import { heightToNormal, surfacePixels, pbrTile, setTextureQuality } from '../src/world/gfx/pbr.js';
import { farQuality } from '../src/world/gfx/lod.js';
import { assignLamps, createLamps } from '../src/world/gfx/shadows.js';
import { LIB, libMaterial, dusty } from '../src/world/materials.js';

test('Normalen nutzen auch am Kachelrand die gegenüberliegende Höhe', () => {
  const normal = heightToNormal(new Float32Array([0, 1, 0, 1, 1, 1, 0, 1, 0]), 3);
  assert.ok(normal[0] < 128 && normal[1] < 128 && normal[2] > 128);
  const flat = heightToNormal(new Float32Array(9), 3);
  assert.deepEqual([...flat.slice(0, 4)], [128, 128, 255, 255]);
});

test('PBR-Karten sind je Oberfläche reproduzierbar und strukturiert', () => {
  const surfaces = ['wood','laminate','concrete','epoxy','tiles','plaster','brick','corrugated','carpet','alu',
    'painted','steel','plastic','gloss','rubber','perforated','pcb','cardboard','fabric'];
  const normals = new Set();
  for (const kind of surfaces) {
    const a = surfacePixels(kind, 64);
    assert.deepEqual(a, surfacePixels(kind, 64));
    assert.ok(new Set(a.roughness.filter((_, i) => i % 4 === 1)).size > 3, kind);
    normals.add(Buffer.from(a.normal).toString('base64'));
  }
  assert.equal(normals.size, surfaces.length);
});

test('Grafikstufen tauschen die Bilddaten auch in bereits gekachelten Materialien', () => {
  const a = pbrTile('laminate'), b = pbrTile('laminate', [3,2]);
  const width = a.normal.image.width;
  try {
    setTextureQuality('high');
    assert.equal(a.normal.image.width, 1024);
    assert.equal(a.roughness.source, b.roughness.source);
    assert.deepEqual(b.color.repeat.toArray(), [3,2]);
  } finally { setTextureQuality('low'); }
  assert.equal(b.normal.image.width, width);
});

test('GLB-Bibliothek und vier Staubstufen teilen ihre Materialien', () => {
  assert.equal(Object.keys(LIB).length, 21);
  assert.ok(LIB.bildschirm.isMeshBasicMaterial && !LIB.bildschirm.toneMapped);
  const m = libMaterial('kunststoff_schwarz');
  assert.equal(m, LIB.kunststoff_schwarz);
  assert.equal(dusty(m, -1), m);
  const d = dusty(m, 1);
  assert.equal(d, dusty(m, 2));
  assert.equal(new Set(Array.from({ length: 31 }, (_, i) => dusty(m, i / 30))).size, 4);
  assert.ok(d.roughness > m.roughness && d.userData.shared);
  assert.equal(d.normalMap, m.normalMap);
});

test('Hardware behält bei Meter-UVs eine ruhige Oberfläche bis zum Kachelrand', () => {
  for (const [kind, m] of [['alu', LIB.alu], ['steel', LIB.stahl], ['painted', LIB.blech_weiss], ['plastic', LIB.kunststoff_grau]]) {
    for (const size of [128, 256, 512]) {
      const { normal, roughness } = surfacePixels(kind, size);
      let slope = 0, min = 255, max = 0, minColor = 255, maxColor = 0;
      for (let i = 0; i < normal.length; i += 4) {
        slope = Math.max(slope, m.normalScale.x * Math.hypot(normal[i]-127.5, normal[i+1]-127.5) / (normal[i+2]-127.5));
        min = Math.min(min, roughness[i+3]); max = Math.max(max, roughness[i+3]);
        minColor = Math.min(minColor, roughness[i]); maxColor = Math.max(maxColor, roughness[i]);
      }
      assert.ok(slope < 0.025, kind + ' · Normalen weichen höchstens 1,5 Grad ab');
      assert.ok(min < 25 && max > 230 && (max-min) * .10 / 255 <= .10, kind + ' · Rauheit streut um bis zu ±0,05');
      assert.ok(maxColor-minColor <= 6, kind + ' · gleichmäßiger Farbgrund');
    }
  }
  for (const m of [LIB.blech_weiss, LIB.blech_schwarz]) assert.equal(m.metalness, 0, 'Der Lack deckt auch in den gebackenen Fernstufen');
  for (const m of [LIB.alu, LIB.stahl, LIB.kupfer, LIB.gold]) assert.equal(m.metalness, 1);
});

test('Nach dem Fensterlicht bekommt derselbe Schattenplatz wieder den breiten Lampenkegel', () => {
  const w = { camera: new PerspectiveCamera(), roomLights: createLamps(new Scene(), 7) };
  const spot = w.roomLights[0], breit = spot.angle;
  const lampe = { pos: [1,2,0], shadow: true, color: 0xfff1dc, intensity: 3, dist: 6 };
  w.facilityLights = [{ ...lampe, angle: 0.52, aim: [2,0,2] }];
  assignLamps(w);
  assert.equal(spot.angle, 0.52);
  assert.deepEqual(spot.target.position.toArray(), [2,0,2]);
  w.facilityLights = [lampe];
  assignLamps(w);
  assert.equal(spot.angle, breit);
  assert.deepEqual(spot.target.position.toArray(), [1,1,0]);
});

test('Dichte Fernstufen bleiben geteilt und wechseln wieder zur Originalgeometrie', () => {
  const geo = new TorusGeometry(1,0.2,32,64);
  const device = () => {
    const lod = new LOD();
    lod.addLevel(new Group(),0).addLevel(new Group(),2).addLevel(new Mesh(geo),6);
    farQuality(lod,true);
    return lod;
  };
  const a = device(), b = device(), reduced = a.levels[2].object.geometry;
  assert.equal(reduced,b.levels[2].object.geometry);
  assert.ok(reduced.attributes.position.count > 0 && reduced.attributes.position.count <= 1800);
  assert.equal(reduced.attributes.uv.count,reduced.attributes.position.count);
  farQuality(a,false);
  assert.equal(a.levels[2].object.geometry,geo);
  let disposed = false;
  reduced.addEventListener('dispose',() => { disposed = true; });
  geo.dispose();
  assert.ok(disposed);
});
