import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { AdditiveBlending, Box3, PerspectiveCamera, Raycaster, ShaderLib, Vector3 } from 'three';
import { FACILITIES } from '../src/data/world.js';
import { hasAsset, preloadAssets } from '../src/world/assets.js';
import { LIB, M, setSurfaceQuality } from '../src/world/materials.js';
import { surfacePixels } from '../src/world/gfx/pbr.js';
import { bakeFloorPatina, surfaceShader } from '../src/world/gfx/surfaces.js';
import { disposeTree } from '../src/world/models.js';
import { buildRoom } from '../src/world/rooms.js';

function withRoom(def, run) {
  const ctx = new Proxy({
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    measureText: text => ({ width: text.length * 10 }),
    getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
  }, { get: (o, key) => o[key] ?? (() => {}) });
  const doc = globalThis.document, imageData = globalThis.ImageData;
  globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  let room;
  try {
    room = buildRoom(def);
    run(room);
  } finally {
    setSurfaceQuality('low');
    if (room) disposeTree(room.root);
    if (doc) globalThis.document = doc;
    else delete globalThis.document;
    if (!imageData) delete globalThis.ImageData;
  }
}

for (const def of FACILITIES) test('Paket B im Raum ' + def.id, () => withRoom(def, room => {
  const meshes = [];
  room.root.traverse(o => { if (o.isMesh) meshes.push(o); });
  const find = name => meshes.find(o => o.material.name === name);
  const windows = hasAsset('gewerbe_panorama');
  const counts = { kinder: 3, keller: 3, werkstatt: windows ? 5 : 4, halle: windows ? 9 : 7, rz: 7, fjord: 12 };
  for (const q of ['low', 'medium', 'high', 'ultra']) {
    setSurfaceQuality(q);
    assert.equal(room.lights.length, counts[def.id]);
    assert.equal(room.root.getObjectsByProperty('isLight', true).length, 0);
    if (def.id === 'kinder') {
      assert.equal(find('wohnRollo').material.transparent, false);
      assert.equal(find('Lichterkettenschein').material.blending, AdditiveBlending);
      assert.equal(find('Lichterkettenschein').material.visible, ['high','ultra'].includes(q));
      assert.equal(M.screen().emissiveIntensity, 1.8);
    }
    if (def.id === 'werkstatt') {
      for (const { group, name } of room.walls) {
        const m = group.children[0].material;
        const len = ['back','front'].includes(name) ? def.w : def.d;
        assert.deepEqual(m.normalMap.repeat.toArray(), [len, def.h / .6]);
        assert.equal(m.normalScale.x, .45);
      }
    }
    if (def.id === 'keller') {
      assert.equal(room.walls[0].group.children[0].material.normalMap.name, 'whiteBrick-normal');
      assert.equal(room.ceil.material.normalScale.x, .12);
    }
    if (def.id === 'rz') {
      assert.ok(room.trays.length >= 5 && room.trays.every(t => t.y === 2.6));
      assert.deepEqual(find(hasAsset('floor_vent_tile') ? 'perforiertFern' : 'perfTile').material.map.repeat.toArray(), [2,2]);
    }
    if (def.id === 'halle') {
      const feet = find('whStuetzenfuss');
      assert.ok(feet);
      const bounds = new Box3().setFromObject(feet);
      assert.ok(Math.abs(bounds.min.y) < .0001 && bounds.max.y >= .2);
    }
  }
  if (def.id === 'fjord') for (const name of ['fjordVorlauf','fjordRuecklauf']) {
    const p = find(name).geometry.attributes.position;
    const vertices = Array.from({length:p.count}, (_,i) => new Vector3().fromBufferAttribute(p,i));
    assert.ok(vertices.some(v => v.z > def.d && v.x < def.w), name + ' schließt an der Stirnwand an');
    assert.ok(vertices.some(v => v.x > def.w && v.z > def.d-2), name + ' schließt an der Seitenwand an');
  }
  if (def.id === 'keller') {
    room.root.updateMatrixWorld(true);
    const steel = meshes.filter(o => o.material === M.steel());
    const bores = hasAsset('pipe_bundle') ? [.167,.31,.438] : [.21,.39];
    for (const x of bores) {
      const ray = new Raycaster(new Vector3(x,def.h-.38,.14), new Vector3(0,-1,0),0,.28);
      assert.ok(ray.intersectObjects(steel,false).length, 'Rohr unter der Kreuzung bei x = '+x);
    }
    const anchor = new Raycaster(new Vector3(2.83,def.h-.10,1.69),new Vector3(0,1,0),0,.11);
    assert.ok(anchor.intersectObjects(steel,false).length, 'Ankerplatte über der Wäscheleine');
  }
}));

test('Fuge und einzelne dunkle Steine liegen in der Farbkachel', () => {
  const {color} = surfacePixels('brick', 256);
  const rgb = (x,y) => Array.from(color.slice((y*256+x)*4,(y*256+x)*4+3));
  assert.deepEqual(rgb(40,0), [107,101,93]);
  const stones = [];
  for (let row=0; row<8; row++) for (let col=0; col<4; col++)
    stones.push(rgb(col*64+(row%2 ? 8 : 32), row*32+16)[0]);
  assert.ok(new Set(stones).size > 12);
  assert.ok(stones.filter(v => v < 121).length >= 2 && stones.filter(v => v < 121).length <= 4);
});

test('Werkstattpatina folgt Tor, Werkbank und Wandfuß in Metern', () => {
  const source = { repeat: {x:1,y:1}, image: {width:1, data:[255,230,0,255]} };
  const map = bakeFloorPatina('floorWork', source, 10, 8, .93);
  try {
    const {width:n,data} = map.image;
    const pixel = (x,z) => {
      const i = (Math.floor((1-z/8)*n)*n + Math.floor(x/10*n))*4;
      return [data[i]/255,data[i+1]/255];
    };
    const [base,rough] = pixel(5,5.8);
    assert.equal(base,1);
    assert.ok(pixel(.01,4)[0] < .85 && pixel(.30,4)[0] === 1);
    const [oil,smooth] = pixel(.84,1.16), [dust,matte] = pixel(4.76,7.50);
    assert.ok(oil >= .8 && oil <= .9 && dust >= .8 && dust <= .9);
    assert.ok(Math.abs(smooth-rough+.15) < .005 && Math.abs(matte-rough-.05) < .005);
    assert.ok(pixel(8,3.64)[0] < .92 && pixel(8,5.0)[0] < .92);
    assert.equal(pixel(8,4.3)[0],1);
  } finally { map.dispose(); }
});

test('Ultra begrenzt Spiegelung und Bibliotheksmaterialien lesen die vorhandene Rauheitskarte', () => {
  const shader = () => ({ ...ShaderLib.standard, uniforms: {} });
  const floor = shader(); surfaceShader(floor);
  assert.match(floor.fragmentShader, /roughnessFactor\s*<=\s*\.5/);
  assert.match(floor.fragmentShader, /0\.5\s*\+\s*3\.0\*roughnessFactor/);
  for (const m of [LIB.alu,LIB.stahl,LIB.blech_weiss,LIB.kunststoff_grau]) {
    const metal = shader(); m.onBeforeCompile(metal);
    assert.ok('HW_LIB_PATINA' in m.defines);
    assert.match(metal.fragmentShader, /roughness \+ \(texelRoughness\.a - \.5\)\*\.10/);
  }
});

test('Die nahen RZ-Platten haben durchgehende Löcher im 3-cm-Raster und tragende Stege', async () => {
  const file = await readFile(new URL('../src/assets/models/floor_vent_tile.glb', import.meta.url));
  const progress = globalThis.ProgressEvent;
  globalThis.ProgressEvent ??= class extends Event {};
  try { await preloadAssets(null, { 'floor_vent_tile.glb':'data:model/gltf-binary;base64,'+file.toString('base64') }); }
  finally { if (!progress) delete globalThis.ProgressEvent; }
  withRoom(FACILITIES.find(f => f.id === 'rz'), room => {
    const lod = room.decor.find(o => o.userData.modelle42b?.[0].asset === 'floor_vent_tile');
    const camera = new PerspectiveCamera();
    camera.position.set(11.7,1.6,6.9); camera.updateMatrixWorld();
    room.root.updateMatrixWorld(true); lod.update(camera);
    const field = lod.children[0].children.find(o => o.material === LIB.alu);
    assert.ok(field.count > 0);
    const triangles = field.geometry.index.count/3;
    assert.ok(triangles >= 18*18*8 && triangles <= 5184, String(triangles));
    for (const [x,z,solid] of [[.015,.015,false],[.045,.015,false],[.03,.015,true]]) {
      const ray = new Raycaster(new Vector3(11.7+x,.1,6.9+z),new Vector3(0,-1,0));
      assert.equal(ray.intersectObject(field).length>0,solid);
    }
  });
});
