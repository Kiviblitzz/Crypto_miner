import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildHouse, HOUSE_OFF } from '../src/world/house.js';
import { World } from '../src/world/world.js';
import { Ziellicht, zielhilfe } from '../src/world/ziellicht.js';

const v = (x, y, z) => new THREE.Vector3(x, y, z);
const nah = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≈ ${b}`);

test('Zielhilfe prüft Winkel, Abstand und Vorrang des direkten Treffers', () => {
  const auge = v(0, 1.62, 0), fuss = v(0, .4, -2);
  const blick = (grad) => { const r = grad * Math.PI / 180; return v(Math.sin(r), 0, -Math.cos(r)); };
  assert.ok(zielhilfe(auge, blick(13.9), fuss, 1.2, null) < 2.2);
  assert.equal(zielhilfe(auge, blick(14.1), fuss, 1.2, null), null);
  assert.equal(zielhilfe(auge, blick(0), v(0, 1.62, -2.2), 1.2, null), null);
  assert.equal(zielhilfe(auge, blick(0), v(0, 1.62, 1), 1.2, null), null);
  assert.equal(zielhilfe(auge, blick(0), fuss, .4, null), null);
  assert.equal(zielhilfe(auge, blick(0), fuss, 1.2, { letter: 'papa' }), null);
});

test('Ziellicht bleibt ein Mesh-Paar und lässt reduzierte Bewegung statisch', () => {
  const reduziert = { matches: false }, licht = new Ziellicht(reduziert);
  const [saeule, ring] = licht.children;
  const w = Object.assign(Object.create(World.prototype), { zielzeichen: licht, mode: 'play' });
  w.zielLicht([1, 0, 2]);
  assert.equal(licht.visible, true);
  assert.equal(saeule.scale.y, 1.2);
  const staerke = saeule.material.uniforms.staerke;
  licht.update(0); const vorher = staerke.value;
  licht.update(1); assert.notEqual(staerke.value, vorher);
  reduziert.matches = true;
  licht.update(2); assert.equal(staerke.value, vorher);
  w.zielLicht([1, .8, 2], { klein: true });
  assert.deepEqual(licht.children, [saeule, ring]);
  assert.equal(saeule.material, ring.material);
  assert.equal(saeule.scale.y, .4);
  assert.ok(saeule.material.depthTest && !saeule.material.depthWrite && !saeule.castShadow);
  w.mode = 'ui'; w.zielLicht([1, 0, 2]); assert.equal(licht.visible, false);
  w.mode = 'play'; w.zielLicht(null); assert.equal(licht.aktiv, false);
});

test('Zielumriss ergänzt lose Teile und verschwindet mit dem Objekt oder im Fenster', () => {
  const scene = new THREE.Scene(), lose = new THREE.Group(), ziel = new THREE.Group();
  const w = Object.assign(Object.create(World.prototype), {
    scene, zielzeichen: new Ziellicht(), mode: 'play', glow: { selectedObjects: [] }, looseGlow: [lose],
  });
  scene.add(lose, ziel);
  w.zielObjekt(ziel); assert.deepEqual(w.glow.selectedObjects, [lose, ziel]);
  w.mode = 'ui'; w.updateZielUmriss(); assert.deepEqual(w.glow.selectedObjects, [lose]);
  w.mode = 'play'; w.zielObjekt(lose); assert.deepEqual(w.glow.selectedObjects, [lose]);
  w.zielObjekt(ziel); ziel.removeFromParent(); w.updateZielUmriss();
  assert.deepEqual(w.glow.selectedObjects, [lose]);
});

test('Zielhilfe ordnet den Brief zu und liest ihn nur bei freier Sicht an', () => {
  const letter = new THREE.Group(); letter.position.set(0, .76, -1.5);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(.36, .14, .3), new THREE.MeshBasicMaterial({ visible: false }));
  hit.userData.letter = 'deniz'; letter.add(hit);
  const wand = new THREE.Mesh(new THREE.BoxGeometry(1, 2, .1), new THREE.MeshBasicMaterial());
  wand.position.set(0, 1, -.7);
  const w = Object.assign(Object.create(World.prototype), {
    zielzeichen: new Ziellicht(), mode: 'play', raycaster: new THREE.Raycaster(v(0, 1.3, 0), v(0, 0, -1)),
    room: {}, entries: new Map(), drops: new Map(), letterItems: { deniz: letter },
  });
  letter.updateMatrixWorld(); wand.updateMatrixWorld();
  assert.equal(w.zielhilfeAim(null, [letter]), null);
  w.zielLicht([0, .82, -1.5], { klein: true });
  assert.equal(w.zielhilfeAim(null, [letter]).letter, 'deniz');
  assert.equal(w.zielhilfeAim(null, [letter, wand]), null);
  const direkt = { uid: 3 };
  assert.equal(w.zielhilfeAim(direkt, [letter]), direkt);
});

test('Aufwachen startet liegend mit geschlossenen Augen und vorbereitetem Morgenlicht', (t) => {
  const klassen = new Set(), belichtung = [], lidKlassen = new Set(['hidden']);
  const lider = { classList: lidKlassen, children: [{ style: {} }, { style: {} }], style: {} };
  const doc = globalThis.document;
  t.after(() => { if (doc) globalThis.document = doc; else delete globalThis.document; });
  globalThis.document = { body: { classList: klassen }, getElementById: id => id === 'wake' ? lider : null };
  klassen.remove = klassen.delete;
  lidKlassen.remove = lidKlassen.delete;
  const w = Object.assign(Object.create(World.prototype), {
    facId: 'kinder', game: { s: { frac: .3 } }, visFrac: .83,
    room: { wake: { lie: [.5, .36, 3.08], lieYaw: -.5, stand: [1.4, 2.5], look: [1.9, .55] } },
    camera: new THREE.PerspectiveCamera(), canvas: { style: {} },
    player: { eye: 1.62, touch: {}, setPose() {} }, collides: () => false,
    updatePower: () => belichtung.push('Strom'), updateDaylight: frac => belichtung.push(frac),
  });
  let beendet = false;
  w.wakeUp(() => { beendet = true; });
  assert.deepEqual(belichtung, ['Strom', .3]);
  assert.ok(w.camera.getWorldDirection(v()).y > .99);
  assert.equal(w.camera.position.y, .36);
  assert.equal(w.canvas.style.filter, 'blur(5.00px)');
  assert.ok(!lidKlassen.has('hidden'));
  assert.deepEqual(lider.children.map(lid => lid.style.height), ['52vh', '52vh']);
  assert.ok(w.cine && klassen.has('cine'));
  w.updateCine(.75);
  const offen = parseFloat(lider.children[0].style.height);
  assert.ok(offen < 52);
  w.updateCine(.13);
  assert.ok(parseFloat(lider.children[0].style.height) > offen);
  w.updateCine(.52);
  assert.equal(lider.children[0].style.height, '0vh');
  w.updateCine(1.9);
  assert.ok(beendet && !w.cine && !klassen.has('cine') && lidKlassen.has('hidden'));
  assert.equal(w.canvas.style.filter, '');
});

function mitHaus(run) {
  const verlauf = { addColorStop() {} };
  const ctx = new Proxy({
    createLinearGradient: () => verlauf, createRadialGradient: () => verlauf,
    getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    measureText: text => ({ width: text.length * 10 }),
  }, { get: (o, key) => o[key] ?? (() => {}) });
  const doc = globalThis.document, imageData = globalThis.ImageData;
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  try { run(buildHouse()); }
  finally {
    if (doc) globalThis.document = doc; else delete globalThis.document;
    if (!imageData) delete globalThis.ImageData;
  }
}

test('Zielhöhe vergleicht die Standflächen und erkennt übereinanderliegende Podeste', () => mitHaus(house => {
  const w = Object.assign(Object.create(World.prototype), {
    def: { w: 4, d: 3.5 }, player: { pos: v(4.5, 0, 3.9) }, hwalk: house.walk, house,
  });
  assert.equal(w.zielHoehe([4.7, -1.4, 3.85]), -1);
  assert.equal(w.zielHoehe([4.7, 1.7, 3.85]), 0);
  w.player.pos.y = -2.7;
  assert.equal(w.zielHoehe([4.7, .3, 3.85]), 1);
}));

test('Paketposition folgt dem obersten Karton bei 0, 1 und 3 Lieferungen', () => mitHaus(house => {
  const s = { parcels: [] };
  const w = Object.assign(Object.create(World.prototype), {
    game: { s }, carry: null, drops: new Map(), house, hoff: HOUSE_OFF.kinder,
  });
  function pruefe(n) {
    w.syncParcels();
    assert.equal(w.parcelsLying(), n);
    if (!n) { assert.equal(w.parcelPos(), null); return; }
    const [x, y, z] = w.parcelPos();
    nah(x, house.points.parcels[0]); nah(z, house.points.parcels[2]);
    const oben = Math.max(...house.parcels.children.map(g => g.position.y + g.userData.size[1]));
    nah(y, oben + .05);
    assert.equal(house.parcelSolid.length, 1);
  }
  pruefe(0);
  s.parcels.push({ id: 1, items: [], label: 'Grafikkarte' }); pruefe(1);
  const einzelY = w.parcelPos()[1];
  s.parcels.push({ id: 2, items: [], label: 'Prozessor' }, { id: 3, items: [], label: 'Netzteil' }); pruefe(3);
  assert.ok(w.parcelPos()[1] > einzelY);
  w.hoff = HOUSE_OFF.keller;
  nah(w.parcelPos()[1], house.parcelTop[1] + 2.75);
  s.parcels.length = 0; pruefe(0);
}));

test('Paketstapel lassen einen Laufweg von beiden Seiten zur Wohnungstür frei', () => mitHaus(house => {
  const s = { parcels: Array.from({ length: 10 }, (_, i) => ({ id: i + 1, items: [], label: 'Grafikkarte' })) };
  const w = Object.assign(Object.create(World.prototype), {
    game: { s, facObjects: () => [] }, carry: null, drops: new Map(), house, hoff: HOUSE_OFF.kinder,
    room: { blocked: [] }, def: { w: 4, d: 3.5 }, player: { pos: v(4.47, 0, 3.025) }, hsolid: house.solid,
    hwalk: [{ x0: 0, x1: 4, z0: 0, z1: 3.5, y: 0 }, ...house.walk],
  });
  w.syncParcels(); house.doors.apt.t = 1;
  const radius = .28;
  for (let x = 3.75; x <= 4.5; x += .015) assert.equal(w.collides(x, 3.025, radius), false, `Türdurchgang bei x=${x}`);
  for (let z = 2.4; z <= 3.8; z += .02) for (const x of [4.5, 5.26]) {
    assert.equal(w.collides(x, z, radius), false, `Durchgang bei (${x}, ${z})`);
  }
  assert.equal(w.collides(house.points.parcels[0], house.points.parcels[2], radius), true);
}));

test('Wegweiser hängen frei an ihren Wänden und sind beim Hochkommen sichtbar', () => mitHaus(house => {
  const { root, doors, solid } = house; root.updateMatrixWorld(true);
  const box = o => new THREE.Box3().setFromObject(o);
  const hindernisse = solid.filter(b => b.x0 >= 4.2 && b.x1 < 6.85 && (
    (b.x1 === 5.65 && b.z0 <= .2) || (b.z1 === 4.6 && b.x1 === 5.36)
  )).map(b => new THREE.Box3(v(b.x0, b.y0, b.z0), v(b.x1, b.y1, b.z1)));
  assert.equal(hindernisse.length, 3); // Brüstung, Antrittspfosten und Briefkästen
  hindernisse.push(
    new THREE.Box3(v(5.455, 0, -.73), v(5.675, 3.95, 3.36)), // Geländer ins 1. OG
    new THREE.Box3(v(6.76, -2, .03), v(6.80, .19, 2.92)), // Kellerhandlauf
    new THREE.Box3(v(5.71, 0, 4.58), v(6.67, 2.12, 4.69)), // Nachbartür
    new THREE.Box3(v(4.98, -.85, -2.35), v(6.02, 1.9, -2.18)), // Haustür
  );
  // Die beweglichen Türen über ihren gesamten Schwenkbereich prüfen.
  for (const tuer of Object.values(doors)) {
    for (let i = 0; i <= 16; i++) {
      tuer.pivot.rotation.y = tuer.open * i / 16; root.updateMatrixWorld(true);
      hindernisse.push(box(tuer.pivot));
    }
    tuer.pivot.rotation.y = 0;
  }
  root.updateMatrixWorld(true);
  const ersterTreffer = (auge, richtung) => new THREE.Raycaster(auge, richtung)
    .intersectObject(root, true).find(h => h.object.material.visible);
  const orte = [
    ['Wegweiser Podest', v(4.86, 1.13, .64), v(0, 0, -1), 'hPlasterM'],
    ['Wegweiser Kellertreppe', v(5.83, -1.08, 3.82), v(-1, 0, 0), 'hKWall'],
    ['Wegweiser Eingang', v(6.23, .62, -.08), v(1, 0, 0), 'hPlasterM'],
  ];
  for (const [name, auge, normal, wand] of orte) {
    const schilder = [];
    root.traverse(o => { if (o.material?.name === name) schilder.push(o); });
    assert.equal(schilder.length, 1, name);
    const [schild] = schilder, bb = box(schild), mitte = bb.getCenter(v());
    assert.ok(!hindernisse.some(b => bb.intersectsBox(b)), name);
    const positionen = schild.geometry.attributes.position;
    for (let i = 0; i < positionen.count; i++) {
      const ecke = schild.localToWorld(v().fromBufferAttribute(positionen, i));
      const hinter = ersterTreffer(ecke, normal.clone().negate());
      assert.equal(hinter?.object.material.name, wand, name);
      nah(hinter.distance, .012);
    }
    assert.equal(ersterTreffer(auge, mitte.sub(auge).normalize())?.object, schild, name);
  }
}));

test('Türschilder liegen vor den Türblättern und frei vom Geländer', () => mitHaus(house => {
  const { root, doors } = house; root.updateMatrixWorld(true);
  const kasten = (o) => new THREE.Box3().setFromObject(o);
  const rail = new THREE.Box3(v(5.455, -.85, -.70), v(5.675, 4, 3.36));
  function schildMitName(name) {
    let schild;
    root.traverse(o => { if (o.material?.name === name) schild = o; });
    return schild;
  }
  const keller = schildMitName('Türschild Keller');
  const wohnung = schildMitName('Namensschild Wohnung');
  for (const o of [keller, wohnung]) {
    const bb = kasten(o);
    assert.ok(bb.min.x >= 4 && bb.max.x <= 6.85 && bb.min.z >= -2.2 && bb.max.z < 4.6);
    assert.ok(bb.min.y > -2.7 && bb.max.y < 2.6 && !bb.intersectsBox(rail));
  }
  for (const [tuer, schild] of [[doors.apt, wohnung], [doors.keller, keller]]) {
    for (const winkel of [0, tuer.open]) {
      tuer.pivot.rotation.y = winkel; root.updateMatrixWorld(true);
      // In Türkoordinaten kollidiert das Schild weder mit Blatt noch Beschlägen.
      const invers = tuer.pivot.matrixWorld.clone().invert();
      const lokal = (m) => {
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        return m.geometry.boundingBox.clone().applyMatrix4(invers.clone().multiply(m.matrixWorld));
      };
      const schildBox = lokal(schild);
      tuer.pivot.traverse(m => { if (m.isMesh && m !== schild) assert.ok(!lokal(m).intersectsBox(schildBox), schild.material.name); });
      assert.ok(!kasten(schild).intersectsBox(rail));
    }
  }
}));
