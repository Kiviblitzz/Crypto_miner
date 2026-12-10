import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { AmbientLight, Box3, DirectionalLight, HemisphereLight, Raycaster, Scene, Texture, Vector3 } from 'three';
import { FACILITY } from '../src/data/world.js';
import { assetScene, preloadAssets } from '../src/world/assets.js';
import { Weltbetrieb } from '../src/world/betrieb3d.js';
import { disposeTree } from '../src/world/models.js';
import { buildRoom } from '../src/world/rooms.js';
import { World } from '../src/world/world.js';

const dir = new URL('../src/assets/models/', import.meta.url);
const files = Object.fromEntries(await Promise.all(
  (await readdir(dir)).filter(name => /^(pallet_rack|roller_door|forklift|pdu_cabinet|pipe_bundle|breaker_box|gewerbe_panorama)\.glb$/.test(name))
    .map(async name => [name, 'data:model/gltf-binary;base64,' + (await readFile(new URL(name, dir))).toString('base64')]),
));
const progress = globalThis.ProgressEvent;
globalThis.ProgressEvent ??= class extends Event {};
try { await preloadAssets(null, files); } finally { if (!progress) delete globalThis.ProgressEvent; }

function withRoom(id, run) {
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    measureText: text => ({ width: text.length * 10 }),
    getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
  }, { get: (o, key) => o[key] ?? (() => {}) });
  const doc = globalThis.document, imageData = globalThis.ImageData;
  globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  let room;
  try {
    room = buildRoom(FACILITY[id]);
    room.root.updateMatrixWorld(true);
    run(room);
  } finally {
    if (room) disposeTree(room.root);
    if (!imageData) delete globalThis.ImageData;
    if (doc) globalThis.document = doc;
    else delete globalThis.document;
  }
}

test('Hallenschilder sind vom Tor und von der Hallenmitte aus frei', () => withRoom('halle', room => {
  const signs = [];
  room.root.traverse(mesh => {
    const size = mesh.geometry?.parameters;
    if (mesh.geometry?.type === 'PlaneGeometry' && (mesh.material.map?.image.width === 1024 && mesh.material.map.image.height === 320
      || size.height === .4 && size.width === 3))
      signs.push(mesh);
  });
  assert.equal(signs.length, 2);
  for (const sign of signs) {
    const { width, height } = sign.geometry.parameters;
    for (const eye of [[8, 1.62, 1.6], [16, 1.62, 1.6], [12, 1.62, 8]]) {
      const start = new Vector3(...eye);
      for (let i = 0; i <= 16; i++) for (const v of [-.49, -.25, 0, .25, .49]) {
        const u = .98 * i / 16 - .49;
        const target = sign.localToWorld(new Vector3(u * width, v * height, 0));
        const ray = new Raycaster(start, target.sub(start).normalize());
        const hit = ray.intersectObject(room.root).find(({ object }) => !object.material.transparent);
        assert.ok(hit?.object === sign, `Schild ${width} m von (${eye}) bei (${u}, ${v}): ${hit?.object.material.name}`);
      }
    }
  }
}));

test('Die schwarzen Warnmarkierungen bleiben auf dem gelben Torstreifen', () => withRoom('halle', room => {
  const yellow = room.decor.find(o => o.material?.name === 'whTorschutz');
  const black = room.decor[room.decor.indexOf(yellow) + 1];
  assert.equal(black.material.name, 'black');
  const pos = black.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    assert.ok([5.92, 10.08, 13.92, 18.08].some(x => Math.abs(pos.getX(i) - x) <= .07001));
    assert.ok(pos.getY(i) >= 0 && pos.getY(i) <= 2.15);
  }
}));

test('Die kastenförmigen Hallentrassen streuen das Licht matt', () => withRoom('halle', room => {
  const trays = room.root.children.filter(o => o.userData.trassenhalter);
  assert.equal(trays.length, 2);
  for (const { material } of trays) {
    assert.ok(material.metalness < .5 && material.roughness >= .7);
    assert.equal(material.emissive.getHex(), 0);
  }
}));

test('Das Werkstattrolltor behält eine diffus beleuchtete Lamellenfläche', () => withRoom('werkstatt', room => {
  const wall = room.walls.find(({ name }) => name === 'right').group;
  let material;
  wall.traverse(o => { if (o.material?.name === 'rolltor') material = o.material; });
  assert.ok(material?.normalMap);
  assert.ok(material.metalness < 1);
}));

function daylight(id, hour, roomLight = 1) {
  const w = {
    def: FACILITY[id], facId: id, scene: new Scene(), renderer: {},
    sun: new DirectionalLight(), moon: new DirectionalLight(), hemi: new HemisphereLight(), fill: new AmbientLight(),
    amb: { hemi: 1, sun: 1, moon: 1, env: 1 }, lk: { room: roomLight },
  };
  World.prototype.updateDaylight.call(w, hour / 24);
  return w;
}

test('Werkstattwände und -decke erhalten Streulicht im frühen Tageslicht', () => {
  assert.ok(daylight('werkstatt', 7.2).fill.intensity > .1);
  assert.equal(daylight('werkstatt', 12).fill.intensity, 0);
  assert.equal(daylight('werkstatt', 23).fill.intensity, 0);
  assert.equal(daylight('halle', 7.2).fill.intensity, 0);
});

test('Nachts fällt kein direktes Mondlicht in den Kellerraum', () => {
  assert.equal(daylight('keller', 23).moon.intensity, 0);
  assert.equal(daylight('keller', 23, 0).moon.intensity, .22);
});

test('Nur der bedienbare Sicherungskasten in RZ und Fjord trägt das Blitzsymbol', () => {
  const scene = new Scene(), power = new Texture();
  const w = { scene, icons: { power, warn: new Texture() }, game: { summary: {}, circuitSupply() {}, circuitList: () => [] } };
  const betrieb = new Weltbetrieb(w, assetScene('breaker_box', { lod: 0 }));
  for (const id of ['rz', 'fjord', 'halle']) withRoom(id, room => {
    Object.assign(w, { facId: id, def: FACILITY[id], room });
    betrieb.load();
    assert.equal(betrieb.box.children.some(o => o.material.map === power), id !== 'halle');
  });
});

test('Das Fjord-Rohrpaar reicht an der Sicherheitstafel bis in die Wand', () => withRoom('fjord', room => {
  for (const name of ['fjordVorlauf', 'fjordRuecklauf']) {
    const pipe = room.decor.find(o => o.material?.name === name);
    const bounds = new Box3().setFromObject(pipe);
    assert.ok(bounds.min.x < 0 && bounds.min.x > -.30, name);
  }
}));

test('Die Kellerrohre reichen in die Wände oder enden am Flansch', () => withRoom('keller', room => {
  const bundle = room.decor.find(o => o.userData.modelle42b?.some(({ asset }) => asset === 'pipe_bundle'));
  const bounds = new Box3().setFromObject(bundle);
  assert.ok(bounds.min.x < 0 && bounds.max.x > FACILITY.keller.w);
  assert.ok(bounds.max.z > FACILITY.keller.d);
  const flange = room.decor.find(o => o.material?.name === 'darkMetal' && o.userData.dekoteile === 3);
  const cap = new Box3().setFromObject(flange);
  assert.ok(cap.min.z < .65 && cap.max.z > .65);
}));
