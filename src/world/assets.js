import { BufferAttribute, Group, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';

import { libMaterial as palette } from './materials.js';

const urls = typeof window === 'undefined' ? {} : import.meta.glob('../assets/models/*.glb', { eager: true, query: '?url', import: 'default' });
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const scenes = new Map();
const clips = new Map();
const skinned = new Set();
const pending = new Map();
let resolveMaterial;
const authoredFinishes=new WeakMap();
function modelMaterial(original) {
  const m=resolveMaterial?.(original.name) ?? palette(original.name) ?? original;
  // Ältere Modelle benutzen Figurenfarben auch für eigene Leuchtleisten und Folien.
  if (original.name.startsWith('figur_') && (original.emissive?.getHex() || original.transparent)) {
    if (!authoredFinishes.has(original)) {
      const variant=m.clone();
      variant.color.copy(original.color);
      if (variant.emissive && original.emissive) {
        variant.emissive.copy(original.emissive); variant.emissiveIntensity=original.emissiveIntensity;
      }
      variant.transparent=original.transparent; variant.opacity=original.opacity;
      variant.depthWrite=!variant.transparent; variant.userData.shared=true;
      authoredFinishes.set(original,variant);
    }
    return authoredFinishes.get(original);
  }
  return m;
}

// COLOR_1 enthält bei Panoramen und Postern die Bemalung. Die Raumbauer setzen
// sie später als Farbe ein. Beide linearen Faktoren schon beim Laden verbinden.
const prepared=new WeakSet();
function prepareGeometry(geometry) {
  if (prepared.has(geometry)) return;
  prepared.add(geometry); geometry.userData.shared=true;
  const ao=geometry.getAttribute('color'), paint=geometry.getAttribute('color_1');
  if (!ao) return;
  if (paint) {
    const data=new Float32Array(paint.count*3);
    for (let i=0;i<paint.count;i++) {
      data[3*i]=paint.getX(i)*ao.getX(i);
      data[3*i+1]=paint.getY(i)*ao.getY(i);
      data[3*i+2]=paint.getZ(i)*ao.getZ(i);
    }
    geometry.setAttribute('color_1',new BufferAttribute(data,3));
  }
  // Ein eventuell exportierter vierter Kanal steuert niemals die Deckkraft.
  if (ao.itemSize===4) {
    const data=new Float32Array(ao.count*3);
    for (let i=0;i<ao.count;i++) {
      data[i*3]=ao.getX(i); data[i*3+1]=ao.getY(i); data[i*3+2]=ao.getZ(i);
    }
    geometry.setAttribute('color',new BufferAttribute(data,3));
  }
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
            if (node.geometry) prepareGeometry(node.geometry);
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

