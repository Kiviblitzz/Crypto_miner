import { readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Box3, Matrix4, Quaternion, Vector3 } from 'three';

const modelsDir = new URL('../../src/assets/models/', import.meta.url);
const libDir = new URL('../../tools/blender/lib/', import.meta.url);
const source = name => 'tools/blender/models/' + name + '.py';
const required = {
  pc_tower: ['spin_front', 'spin_rear', 'led_power', 'slot_mobo', 'slot_psu', 'slot_cpu', 'slot_gpu0', 'slot_gpu1'],
  gpu_dual: ['spin_fan0', 'spin_fan1'],
  asic_s9: ['spin_in', 'spin_out', 'led_ok', 'led_err'],
};

function readGlb(file) {
  if (file.length < 20 || file.toString('ascii', 0, 4) !== 'glTF'
      || file.readUInt32LE(4) !== 2 || file.readUInt32LE(8) !== file.length) {
    throw new Error('Ungültiger GLB-Kopf');
  }
  const end = 20 + file.readUInt32LE(12);
  if (end > file.length || end % 4 || file.toString('ascii', 16, 20) !== 'JSON') {
    throw new Error('Ungültiger GLB-JSON-Block');
  }
  return JSON.parse(file.toString('utf8', 20, end));
}

export function checkPrimitives(gltf, name, allowed) {
  for (const { name: material } of gltf.materials ?? []) {
    // Der bestehende Lamellenvorhang speichert die Deckkraft in seinem eigenen Material.
    if (!allowed.has(material) && !(name === 'aisle_curtain' && material === 'pvc_lamelle')) {
      throw new Error('Unbekanntes Material: ' + material);
    }
  }
  for (const mesh of gltf.meshes) {
    for (const { attributes, material } of mesh.primitives) {
      if (!gltf.materials?.[material]) throw new Error('Ungültiger Materialverweis: ' + mesh.name);
      const color = gltf.accessors[attributes.COLOR_0];
      const view = gltf.bufferViews[color?.bufferView];
      const packed = view?.extensions?.EXT_meshopt_compression;
      if (color?.type !== 'VEC3' || color.componentType !== 5121 || !color.normalized
          || color.count !== gltf.accessors[attributes.POSITION].count || view?.byteStride !== 4
          || packed?.mode !== 'ATTRIBUTES' || packed.byteStride !== 4 || packed.count !== color.count) {
        throw new Error('COLOR_0 fehlt oder ist kein Meshopt-RGB8: ' + mesh.name);
      }
    }
  }
}

function measure(gltf) {
  const triangles = [0, 0, 0];
  const bounds = new Box3();
  const byName = new Map();

  function walk(index, parentMatrix, lod) {
    const node = gltf.nodes[index];
    const suffix = /_lod([12])$/.exec(node.name);
    if (suffix) lod = Number(suffix[1]);
    byName.set(node.name, node);
    const local = node.matrix ? new Matrix4().fromArray(node.matrix) : new Matrix4().compose(
      new Vector3().fromArray(node.translation ?? [0, 0, 0]),
      new Quaternion().fromArray(node.rotation ?? [0, 0, 0, 1]),
      new Vector3().fromArray(node.scale ?? [1, 1, 1]),
    );
    const matrix = new Matrix4().multiplyMatrices(parentMatrix, local);
    if (node.mesh !== undefined) {
      for (const primitive of gltf.meshes[node.mesh].primitives) {
        const { POSITION, TEXCOORD_0 } = primitive.attributes;
        const positions = gltf.accessors[POSITION];
        const indices = gltf.accessors[primitive.indices];
        const count = indices?.count ?? positions.count;
        if ((primitive.mode ?? 4) !== 4 || count % 3 || TEXCOORD_0 === undefined
            || primitive.material === undefined) {
          throw new Error('Mesh ohne Dreiecke, Material oder UVs: ' + node.name);
        }
        triangles[lod] += count / 3;
        if (lod === 0) {
          bounds.union(new Box3(new Vector3().fromArray(positions.min),
            new Vector3().fromArray(positions.max)).applyMatrix4(matrix));
        }
      }
    }
    for (const child of node.children ?? []) walk(child, matrix, lod);
  }

  for (const root of gltf.scenes[gltf.scene ?? 0].nodes) walk(root, new Matrix4(), 0);
  return { triangles, byName, bounds: { min: bounds.min.toArray(), max: bounds.max.toArray() } };
}

async function libraryTable(file, name) {
  const text = await readFile(new URL(file, libDir), 'utf8');
  const table = text.match(new RegExp('^' + name + ' = (\\{[^\\r\\n]*\\}|\\{\\r?\\n[\\s\\S]*?^\\})', 'm'));
  if (!table) throw new Error('Tabelle fehlt: ' + name);
  return table[1];
}

export async function checkAssets() {
  const budgets = JSON.parse(await libraryTable('budget.py', 'BUDGETS'));
  const materialTables = await Promise.all(['PALETTE', 'EXTRA_MATERIALS']
    .map(name => libraryTable('materials.py', name)));
  const allowed = new Set(materialTables.flatMap(table => [...table.matchAll(/"([^"]+)"\s*:/g)]
    .map(match => match[1])));
  const files = (await readdir(modelsDir)).filter(name => name.endsWith('.glb')).sort();
  const results = [];
  const errors = [];
  const scripts = await readdir(new URL('../../tools/blender/models/', import.meta.url));
  for (const name of scripts.filter(file => file.endsWith('.py') && !file.startsWith('_'))
    .map(file => file.slice(0, -3)).concat(Object.keys(required))) {
    if (!files.includes(name + '.glb')) errors.push(name + ': GLB fehlt');
  }
  let total = 0;
  for (const path of files) {
    const name = path.slice(0, -4);
    try {
      const file = await readFile(new URL(path, modelsDir));
      total += file.length;
      const gltf = readGlb(file);
      if (gltf.images?.length || gltf.textures?.length
          || gltf.extensionsUsed?.includes('KHR_draco_mesh_compression')) {
        throw new Error('Texturen oder Draco im GLB');
      }
      checkPrimitives(gltf, name, allowed);
      const { triangles, bounds, byName } = measure(gltf);
      const category = Object.hasOwn(budgets.models, name) ? budgets.models[name] : null;
      const [maxBytes, maxNear] = category ? budgets.classes[category] : [budgets.bytes, budgets.triangles[0]];
      const maxTriangles = [Math.min(maxNear, budgets.near[name] ?? maxNear), ...budgets.triangles.slice(1)];
      if (file.length > maxBytes) throw new Error(file.length + ' Bytes > ' + maxBytes);
      for (const [lod, count] of triangles.entries()) {
        if (count > maxTriangles[lod]) throw new Error('LOD' + lod + ': ' + count + ' > ' + maxTriangles[lod]);
        if (!count) throw new Error('LOD' + lod + ' fehlt');
      }
      for (const key of required[name] ?? []) {
        const node = byName.get(key);
        if (!node) throw new Error('Pflichtknoten fehlt: ' + key);
        if (key.startsWith('slot_') && (node.mesh !== undefined || node.children?.length)) {
          throw new Error('Einbauplatz ist kein leeres Objekt: ' + key);
        }
      }
      await readFile(new URL('../../' + source(name), import.meta.url));
      results.push({ name, triangles, bytes: file.length, bounds });
    } catch (error) {
      errors.push(name + ': ' + error.message);
    }
  }
  if (total > budgets.totalBytes) errors.push('Alle GLBs: ' + total + ' Bytes > ' + budgets.totalBytes);
  if (errors.length) throw new Error(errors.join('\n'));
  return results;
}

async function main() {
  const models = await checkAssets();
  const lines = [
    '# Modelle', '', 'Erzeugt mit `node scripts/assets/manifest.mjs`.', '',
    '| Modell | Skript | Dreiecke LOD0 / LOD1 / LOD2 | Größe | Lizenz | Quelle |',
    '|---|---|---:|---:|---|---|',
    ...models.map(({ name, triangles, bytes }) => '| `' + name + '` | `' + name + '.py` | '
      + triangles.join(' / ') + ' | ' + bytes.toLocaleString('de-DE') + ' B | selbst erstellt, CC0 | [`'
      + source(name) + '`](../' + source(name) + ') |'),
  ];
  await writeFile(new URL('../../docs/assets.md', import.meta.url), lines.join('\n') + '\n');
  console.log(models.length + ' GLBs geprüft. docs/assets.md geschrieben.');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

