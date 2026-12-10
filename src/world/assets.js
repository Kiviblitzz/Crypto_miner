import { Group, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';

const urls = typeof window === 'undefined' ? {} : import.meta.glob('../assets/models/*.glb', { eager: true, query: '?url', import: 'default' });
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const scenes = new Map();
const clips = new Map();
const skinned = new Set();
const pending = new Map();
const materials = new Map();
let resolveMaterial;

const palette = {
  blech_schwarz: [0x34383e, .42, 0], blech_weiss: [0xd5d4cd, .43, 0],
  alu: [0xa6adb3, .32, 1], stahl: [0x78818b, .39, 1],
  kunststoff_schwarz: [0x24272b, .56, 0], kunststoff_grau: [0x5d646d, .54, 0],
  kunststoff_weiss: [0xdddcd3, .55, 0], gummi: [0x1e2022, .79, 0],
  glas: [0xa1b3b7, .23, 0], pcb_gruen: [0x325f48, .55, 0],
  pcb_schwarz: [0x35383a, .55, 0], kupfer: [0xb97550, .36, 1],
  gold: [0xcb9d48, .31, 1], holz: [0x8a5a33, .67, 0],
  stoff: [0x777168, .88, 0], karton: [0xaa8a61, .83, 0],
  led_gruen: [0x3ddc84, .45, 0], led_rot: [0xff4d4f, .45, 0],
  led_gelb: [0xffc53d, .45, 0], led_blau: [0x518cff, .45, 0],
  bildschirm: [0x566c80, .35, 0],
};

function modelMaterial(original) {
  const name = original.name;
  const resolved = resolveMaterial?.(name);
  if (resolved) return resolved;
  if (!Object.hasOwn(palette, name)) return original;
  if (!materials.has(name)) {
    const [color, roughness, metalness] = palette[name];
    const material = new MeshStandardMaterial({ name, color, roughness, metalness });
    if (name === 'glas') {
      material.transparent = true;
      material.opacity = .22;
      material.depthWrite = false;
    }
    if (name.startsWith('led_') || name === 'bildschirm') {
      material.emissive.setHex(color);
      material.emissiveIntensity = name === 'bildschirm' ? 1 : 3;
    }
    materials.set(name, material);
  }
  return materials.get(name);
}

export async function preloadAssets(onProgress, files = urls) {
  const entries = Object.entries(files).map(([path, url]) => [path.split('/').pop().slice(0, -4), url]);
  let loaded = 0;
  if (!entries.length) onProgress?.(0, 0);
  await Promise.all(entries.map(async ([name, url]) => {
    if (!scenes.has(name)) {
      if (!pending.has(name)) {
        pending.set(name, loader.loadAsync(url).then(({ scene, animations }) => {
          scene.traverse(node => {
            if (node.geometry) node.geometry.userData.shared = true;
            if (node.isSkinnedMesh) skinned.add(name);
          });
          scenes.set(name, scene);
          clips.set(name, animations);
        }).catch(error => {
          console.warn('Modell konnte nicht geladen werden: ' + name, error);
        }).finally(() => pending.delete(name)));
      }
      await pending.get(name);
    }
    onProgress?.(++loaded, entries.length, name);
  }));
}

export function hasAsset(name) {
  return scenes.has(name);
}

export function assetClips(name) {
  return clips.get(name) ?? [];
}

export function setMaterialResolver(fn) {
  resolveMaterial = fn;
}

const lodSuffix = /_lod([12])$/;

function selectLOD(parent, lod) {
  const variants = new Map();
  for (const child of parent.children) {
    const base = child.name.replace(lodSuffix, '');
    if (!variants.has(base)) variants.set(base, []);
    variants.get(base).push(child);
  }
  for (const siblings of variants.values()) {
    if (!siblings.some(node => lodSuffix.test(node.name))) continue;
    const level = node => Number(lodSuffix.exec(node.name)?.[1] || 0);
    const chosen = siblings.find(node => level(node) === lod)
      ?? siblings.find(node => level(node) === 0)
      ?? siblings[0];
    for (const node of siblings) {
      if (node !== chosen) parent.remove(node);
    }
  }
  for (const child of parent.children) selectLOD(child, lod);
}

// Der Exporter bildet die lokale Blender-Z-Achse auf glTF-Y ab.
const spinBasis = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);

function spinPivot(node) {
  const parent = node.parent;
  const pivot = new Group();
  pivot.name = node.name;
  pivot.position.copy(node.position);
  pivot.quaternion.copy(node.quaternion).multiply(spinBasis);
  pivot.userData.spin = { axis: 'z', speed: 1 };
  node.name += '_rotor';
  node.position.set(0, 0, 0);
  node.quaternion.copy(spinBasis).invert();
  parent.add(pivot);
  pivot.add(node);
}

export function assetScene(name, { lod = 0 } = {}) {
  const source = scenes.get(name);
  if (!source) return null;
  const hasSkin = skinned.has(name);
  const scene = hasSkin ? cloneSkeleton(source) : source.clone(true);
  selectLOD(scene, lod);
  const spins = [];
  scene.traverse(node => {
    const semantic = /^(spin|led|slot)_/.test(node.name);
    if (semantic || hasSkin) node.name = node.name.replace(lodSuffix, '');
    if (node.name.startsWith('spin_')) spins.push(node);
    if (node.name.startsWith('led_')) node.userData.led = true;
    if (node.isMesh) {
      node.material = Array.isArray(node.material)
        ? node.material.map(modelMaterial) : modelMaterial(node.material);
    }
  });
  for (const node of spins) spinPivot(node);
  return scene;
}

