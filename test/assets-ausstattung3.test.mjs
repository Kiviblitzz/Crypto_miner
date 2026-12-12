import { readFile } from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkAssets } from '../scripts/assets/manifest.mjs';

// Breite, Höhe, Tiefe in Metern. Null lässt ein nicht vorgegebenes Maß frei.
const masse = {
  gewerbe_panorama: [20, 8, 0],
  poster_set: [1.68, .7, 0],
  wall_shelf_books: [1, 0, 0],
  ceiling_fan: [1.2, 0, 1.2],
  whiteboard: [1.8, 1, 0],
  vending_machine: [.9, 1.85, .8],
  light_well: [.8, .5, .35],
};
let bericht;
test.before(async () => { bericht = await checkAssets(); });

for (const [name, erwartet] of Object.entries(masse)) {
  test(name + ' hält Maße, Ursprung und LOD-Budgets ein', async () => {
    const modell = bericht.find(modell => modell.name === name);
    assert.ok(modell, name + ' fehlt');
    assert.ok(modell.bytes <= 400000, 'Dateibudget');
    const [nah, mittel, fern] = modell.triangles;
    assert.ok(nah > mittel && mittel > fern && fern > 0, 'Drei abgestufte LODs');
    assert.ok(nah <= (name === 'gewerbe_panorama' ? 8000 : 6000), 'Dreiecksbudget LOD0');
    assert.ok(mittel <= 4000 && fern <= 600, 'Dreiecksbudgets LOD1 und LOD2');
    const { min, max } = modell.bounds;
    assert.ok(Math.abs(min[1]) < .001, 'Unterkante am Ursprung');
    for (const achse of [0, 2]) {
      assert.ok(Math.abs(min[achse] + max[achse]) < .004, 'Mittiger Ursprung');
    }
    erwartet.forEach((soll, achse) => {
      const ist = max[achse] - min[achse];
      assert.ok(!soll || Math.abs(ist - soll) < soll * .08, 'Maß ' + achse + ': ' + ist + ' m');
    });

    const png = await readFile(new URL('../docs/img/umbau/modelle/' + name + '.png', import.meta.url));
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'PNG-Vorschau');
    assert.ok(png.readUInt32BE(16) >= 600 && png.readUInt32BE(20) >= 450);
  });
}

async function gltf(name) {
  const file = await readFile(new URL('../src/assets/models/' + name + '.glb', import.meta.url));
  return JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
}

function hatVertexfarben(mesh) {
  return mesh.primitives.some(({ attributes }) => 'COLOR_0' in attributes || 'COLOR_1' in attributes);
}

test('Jedes Poster ist in allen drei LODs einzeln adressierbar und hat Vertexfarben', async () => {
  const modell = await gltf('poster_set');
  for (const suffix of ['', '_lod1', '_lod2']) {
    for (const buchstabe of ['a', 'b', 'c']) {
      const name = 'poster_' + buchstabe + suffix;
      const poster = modell.nodes.find(node => node.name === name);
      assert.ok(poster?.mesh !== undefined, name);
      const mesh = modell.meshes[poster.mesh];
      assert.ok(hatVertexfarben(mesh), name + ' hat Vertexfarben');
      const { min, max } = modell.accessors[mesh.primitives[0].attributes.POSITION];
      assert.ok(Math.abs(max[0] - min[0] - .5) < .02, name + ' ist 50 cm breit');
      assert.ok(Math.abs(max[1] - min[1] - .7) < .02, name + ' ist 70 cm hoch');
    }
  }
});

test('Die Flügel haben in allen LODs eine eigene mittige Drehachse', async () => {
  const modell = await gltf('ceiling_fan');
  for (const suffix of ['', '_lod1', '_lod2']) {
    const stage = modell.nodes.find(node => node.name === 'ceiling_fan' + suffix);
    const rotor = stage.children.map(index => modell.nodes[index]).find(node => node.name === 'blades' + suffix);
    assert.ok(rotor?.mesh !== undefined, 'blades' + suffix);
    const [x, y, z] = rotor.translation;
    assert.ok(Math.abs(x) < .001 && Math.abs(z) < .001 && y > 0, 'Drehpunkt auf der Hochachse');
  }
});

test('Der Gewerbehof hat je LOD eine Materialgruppe mit Vertexfarben', async () => {
  const modell = await gltf('gewerbe_panorama');
  assert.equal(modell.meshes.length, 3);
  for (const mesh of modell.meshes) {
    assert.equal(mesh.primitives.length, 1);
    assert.ok(hatVertexfarben(mesh));
  }
});

test('Nur Beton und Laub im Lichtschacht tragen Vertexfarben', async () => {
  const modell = await gltf('light_well');
  const farbig = modell.meshes.filter(m => m.primitives.some(p => p.attributes.COLOR_1 !== undefined)); // COLOR_0 ist seit dem Neubau die eingebackene Verschattung
  assert.equal(farbig.length, 3);
  for (const mesh of farbig) {
    assert.equal(mesh.primitives.length, 1);
    assert.equal(modell.materials[mesh.primitives[0].material].name, 'blech_weiss');
  }
});

test('Automat hat eine durchsichtige Scheibe und leuchtende Warenleiste', async () => {
  const modell = await gltf('vending_machine');
  const glas = modell.materials.find(mat => mat.name === 'glas');
  assert.equal(glas.alphaMode, 'BLEND');
  assert.ok(glas.pbrMetallicRoughness.baseColorFactor[3] < .35);
  const leiste = modell.nodes.find(node => node.name === 'led_warenauslage');
  const [primitive] = modell.meshes[leiste.mesh].primitives;
  assert.ok(modell.materials[primitive.material].emissiveFactor.some(faktor => faktor > 0));
});
