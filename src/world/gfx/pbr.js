import * as THREE from 'three';

export function seeded(key) {
  let n = 2166136261;
  for (const c of key) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  return () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296; };
}

// Zentrale Differenz mit umlaufendem Rand. Grün zeigt in positive UV-Richtung.
export function heightToNormal(height, size, strength = 1) {
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const row = y * size, prev = ((y + size - 1) % size) * size, next = ((y + 1) % size) * size;
    for (let x = 0; x < size; x++) {
      const dx = strength * (height[row + (x + size - 1) % size] - height[row + (x + 1) % size]);
      const dy = strength * (height[prev + x] - height[next + x]);
      const k = 127.5 / Math.sqrt(1 + dx * dx + dy * dy), i = (row + x) * 4;
      out[i] = Math.round(127.5 + dx * k); out[i + 1] = Math.round(127.5 + dy * k);
      out[i + 2] = Math.round(127.5 + k); out[i + 3] = 255;
    }
  }
  return out;
}

const wave = (v) => Math.sin(2 * Math.PI * v);
const fraction = (v) => v - Math.floor(v);
const edge = (v) => Math.abs(fraction(v + 0.5) - 0.5);
function noiseLayer(size, random) {
  const cells = Float32Array.from({ length: size * size }, random);
  return (u, v) => {
    const x = u * size, y = v * size, ix = Math.floor(x), iy = Math.floor(y);
    let fx = x - ix, fy = y - iy;
    fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy);
    const a = ix % size, b = (ix + 1) % size, c = iy % size * size, d = (iy + 1) % size * size;
    return (cells[c+a]*(1-fx) + cells[c+b]*fx)*(1-fy) + (cells[d+a]*(1-fx) + cells[d+b]*fx)*fy;
  };
}

// Relief in beiden Richtungen periodisch. Grobe Maserung und feine Poren teilen sich die UVs.
const relief = {
  wood(u,v,n,f) { return 0.48 + 0.16*wave(v*38 + n*1.6) + 0.12*f - (edge(v*6)<0.025 || edge(u*2 + Math.floor(v*6)*0.5)<0.007 ? 0.6 : 0); },
  laminate(u,v,n,f) { return 0.62 + 0.08*wave(v*52 + n) + 0.07*f - (edge(v*8)<0.018 || edge(u*2 + Math.floor(v*8)*0.5)<0.005 ? 0.42 : 0); },
  concrete(u,v,n,f) { return 0.37 + 0.12*n + 0.18*f - Math.max(0,0.27-f)*0.46; },
  fineConcrete(u,v,n,f) { return .44 + .10*f - Math.max(0,.27-f)*.32; },
  epoxy(u,v,n,f) { return 0.51 + 0.13*n + 0.07*f - (Math.min(edge(u),edge(v))<0.005 ? 0.25 : 0); },
  tiles(u,v,n,f) { return Math.min(edge(u),edge(v))<0.016 ? 0.11+0.12*f : 0.64+0.03*n; },
  plaster(u,v,n,f) { return 0.30 + 0.04*n + 0.30*f*f; },
  brick(u,v,n,f) { return edge(v*8)<0.054 || edge(u*4 + Math.floor(v*8)*0.5)<0.026 ? 0.10+0.1*f : 0.53+0.23*n+0.12*f; },
  corrugated(u,v,n,f) { return 0.5+0.38*wave(u*12)+0.04*f; },
  carpet(u,v,n,f) { return 0.25+0.28*f+0.13*n+0.12*Math.abs(wave(u*64)*wave(v*72)); },
  alu(u,v,n,f) { return 0.50+0.018*wave(v*64+n*0.15)+0.008*f; },
  painted(u,v,n,f) { return 0.55+0.024*f; },
  steel(u,v,n,f) { return 0.46+0.16*f+0.09*n; },
  plastic(u,v,n,f) { return 0.5+0.095*f+0.04*n; },
  gloss(u,v,n,f) { return 0.53+0.023*f+0.025*n; },
  rubber(u,v,n,f) { return 0.41+0.19*f+0.045*n; },
  perforated(u,v,n,f) { return Math.hypot(edge(u*12 + Math.floor(v*12)*0.5),edge(v*12-0.5))<0.26 ? 0.03 : 0.69+f*0.04; },
  pcb(u,v,n,f) { const lane=Math.floor(v*16); return edge(v*16+0.30*wave(u+lane/16))<0.063 && edge(u+lane/16)>0.075 ? 0.88 : 0.45+f*0.035; },
  cardboard(u,v,n,f) { return 0.4+0.1*wave(u*34)+0.09*n+0.13*f; },
  fabric(u,v,n,f) { return 0.43+0.16*wave(u*40)*wave(v*44)+0.13*f+0.08*n; },
};

export function surfacePixels(kind, size) {
  const random = seeded(kind), broad = noiseLayer(7, random), fine = noiseLayer(73, random);
  const height = new Float32Array(size*size), color = new Uint8Array(size*size*4), roughness = new Uint8Array(color.length);
  const pattern = relief[kind];
  const bricks = kind === 'brick' && Array.from({ length: 32 }, (_, i) =>
    (.88 + .24 * random()) * ([3, 14, 28].includes(i) ? .73 : 1));
  const smooth = ['alu','steel','painted','plastic','gloss'].includes(kind);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x+0.5)/size, v = (y+0.5)/size, n = kind === 'fineConcrete' ? .5 : broad(u,v), f = fine(u,v);
    const p = y*size+x, i = p*4, h = height[p] = pattern(u,v,n,f);
    const value = Math.min(255, Math.max(34, 178 + h*82 + (n-0.5)*22 + (f-0.5)*12));
    // Raufaser hat fast einfarbigen Anstrich. Das Streiflicht zeichnet die Körnung.
    const shade = smooth ? 249 + 5*n : kind === 'plaster' ? 234 + (value-222)*0.22 : kind === 'perforated' && h < 0.1 ? 66 : value;
    color[i] = color[i+1] = color[i+2] = shade; color[i+3] = 255;
    if (bricks) {
      const row = Math.floor(v*8), col = Math.floor(u*4 + row*.5) % 4;
      const light = bricks[row*4+col] * (.96 + .08*f);
      if (h < .22) { color[i] = 107; color[i+1] = 101; color[i+2] = 93; }
      else {
        color[i] = 142*light; color[i+1] = 91*light; color[i+2] = 80*light;
      }
    }
    roughness[i] = shade;
    roughness[i+1] = smooth ? 246 + 5*f + 4*n : Math.min(255, 207 + f*28 + n*18);
    roughness[i+2] = kind === 'pcb' && h > 0.8 || kind === 'brick' && h < 0.22 ? 255 : 0; roughness[i+3] = Math.round(f*255);
  }
  return { color, normal: heightToNormal(height, size, size / 96), roughness };
}

let quality = 'low';
const families = new Map(), tiles = new Map();
const roomSurfaces = new Set(['wood','laminate','epoxy','concrete','fineConcrete','brick','plaster','corrugated']);
function resolution(kind) {
  if (quality === 'low') return roomSurfaces.has(kind) ? 256 : 128;
  if (quality === 'high' && ['wood','laminate','brick'].includes(kind)) return 1024;
  return roomSurfaces.has(kind) ? 512 : quality === 'high' ? 512 : 256;
}
function makeImage(data, size, color) {
  if (!color || typeof document === 'undefined') return { data, width: size, height: size };
  // Die Fernstufen lesen die mittlere Farbe über drawImage.
  const c = document.createElement('canvas'); c.width = c.height = size;
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data.buffer), size, size), 0, 0);
  return c;
}
function family(kind) {
  if (families.has(kind)) return families.get(kind);
  const size = resolution(kind), pixels = surfacePixels(kind, size), textures = {};
  for (const slot of ['color','normal','roughness']) {
    const img = makeImage(pixels[slot], size, slot === 'color');
    const t = img.data ? new THREE.DataTexture(img.data, size, size) : new THREE.CanvasTexture(img);
    t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4;
    if (slot === 'color') t.colorSpace = THREE.SRGBColorSpace;
    t.name = kind + '-' + slot; t.userData.shared = true; t.needsUpdate = true; textures[slot] = t;
  }
  families.set(kind, textures); return textures;
}
export function pbrTile(kind, repeat = [1,1], tint = 0xffffff) {
  const key = [kind,...repeat,tint].join('/');
  if (tiles.has(key)) return tiles.get(key);
  const base = family(kind), tile = {};
  for (const slot of Object.keys(base)) {
    const t = base[slot].clone(); t.repeat.set(...repeat); tile[slot] = t;
  }
  tile.color.userData.surface = kind; tile.color.userData.tint = tint;
  tiles.set(key, tile); return tile;
}
export function setTextureQuality(q) {
  if (quality === q) return;
  quality = q;
  for (const [kind, base] of families) {
    const size = resolution(kind);
    if (base.normal.image.width === size) continue;
    const pixels = surfacePixels(kind, size);
    for (const slot of Object.keys(base)) {
      // Alle Wiederholungen teilen die Source, auch bereits geklonte Staubmaterialien.
      base[slot].dispose(); base[slot].image = makeImage(pixels[slot], size, slot === 'color'); base[slot].needsUpdate = true;
    }
    for (const tile of tiles.values()) if (tile.color.userData.surface === kind) {
      for (const t of Object.values(tile)) { t.dispose(); t.needsUpdate = true; }
    }
  }
}
