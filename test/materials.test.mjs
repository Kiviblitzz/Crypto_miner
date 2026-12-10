import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, LOD, Mesh, TorusGeometry } from 'three';
import { heightToNormal, surfacePixels, pbrTile, setTextureQuality } from '../src/world/gfx/pbr.js';
import { farQuality } from '../src/world/gfx/lod.js';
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
