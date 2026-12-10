import { BufferAttribute, BufferGeometry, Vector3 } from 'three';

// Volle Racks können auch im gebackenen LOD2 noch die Geometrie aller Einschübe enthalten.
// In der Ferne fallen Punkte in derselben kleinen Raumzelle zusammen. Farbe und LED-Attribute bleiben je Ecke erhalten.
const proxies = new WeakMap(), originals = new WeakMap();
const size = new Vector3();

function cluster(geo, cells, limit) {
  const p = geo.attributes.position, ix = geo.index, box = geo.boundingBox;
  const cell = new Int32Array(p.count), representative = new Map(), kept = [], faces = new Set();
  const n = cells + 1;
  for (let i=0; i<p.count; i++) {
    const x = Math.round((p.getX(i)-box.min.x)*cells/(size.x || 1));
    const y = Math.round((p.getY(i)-box.min.y)*cells/(size.y || 1));
    const z = Math.round((p.getZ(i)-box.min.z)*cells/(size.z || 1));
    const key = x + n*(y+n*z);
    if (!representative.has(key)) representative.set(key,i);
    cell[i] = representative.get(key);
  }
  const count = ix ? ix.count : p.count;
  for (let i=0; i<count; i+=3) {
    const a=ix ? ix.getX(i) : i, b=ix ? ix.getX(i+1) : i+1, c=ix ? ix.getX(i+2) : i+2;
    const u=cell[a], v=cell[b], w=cell[c];
    if (u===v || v===w || w===u) continue;
    const key = u<v && u<w ? [u,v,w].join('/') : v<w ? [v,w,u].join('/') : [w,u,v].join('/');
    if (faces.has(key)) continue;
    faces.add(key); kept.push(a,b,c);
    if (kept.length > limit * 3) return null;
  }
  if (!kept.length) return null;
  const out = new BufferGeometry();
  for (const [name,attr] of Object.entries(geo.attributes)) {
    const buffer = new BufferAttribute(new Float32Array(kept.length*attr.itemSize),attr.itemSize);
    for (let i=0; i<kept.length; i++) {
      const source = name === 'position' ? cell[kept[i]] : kept[i];
      for (let j=0; j<attr.itemSize; j++) buffer.setComponent(i,j,attr.getComponent(source,j));
    }
    out.setAttribute(name,buffer);
  }
  out.boundingBox = box.clone(); out.boundingSphere = geo.boundingSphere?.clone() || null;
  out.userData.shared = true;
  return out;
}

export function compactGeometry(geo, limit) {
  if ((geo.index || geo.attributes.position).count <= limit * 3) return geo;
  if (!geo.boundingBox) geo.computeBoundingBox();
  geo.boundingBox.getSize(size);
  for (const density of (limit <= 160 ? [6,4,3,2,1] : [18,12,8,6,4,3,2,1])) {
    const proxy = cluster(geo,density,limit);
    if (proxy) return proxy;
  }
  return geo;
}

function lowGeometry(geo) {
  if (proxies.has(geo)) return proxies.get(geo);
  const result = compactGeometry(geo,600);
  proxies.set(geo,result);
  if (result !== geo) {
    originals.set(result,geo);
    geo.addEventListener('dispose', () => result.dispose());
  }
  return result;
}

export function farQuality(lod, low) {
  lod.levels?.[2]?.object.traverse(o => {
    if (!o.isMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.geometry.morphAttributes.position?.length) return;
    const geo = originals.get(o.geometry) || o.geometry;
    o.geometry = low && (geo.index || geo.attributes.position).count > 1800 ? lowGeometry(geo) : geo;
  });
}
