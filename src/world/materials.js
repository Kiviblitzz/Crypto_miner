// Geteilte Oberflächen für Räume, Geräte und GLB-Modelle.
import * as THREE from 'three';

import { seeded, pbrTile } from './gfx/pbr.js';
import { bakeFloorPatina, bakePatina, roomSurface, surfaceShader } from './gfx/surfaces.js';

const texCache = new Map();
function canvasTex(key, w, h, draw, { repeat = [1, 1], srgb = true } = {}) {
  const k = key + repeat.join('x');
  if (texCache.has(k)) return texCache.get(k);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h, seeded(key));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat);
  t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.userData.shared = true; texCache.set(k, t); return t; // shared: beim Aufräumen nicht freigeben
}
const surface = (kind, rep, tint) => pbrTile(kind, rep, tint).color;
export const TEX = {
  wood: (rep) => surface('wood', rep, 0x97683f),
  laminate: (rep) => surface('laminate', rep, 0xc3a17c),
  concrete: (rep, tint = 140) => surface('concrete', rep, tint * 0x010101),
  fineConcrete: (rep, tint) => surface('fineConcrete', rep, tint * 0x010101),
  epoxy: (rep) => surface('epoxy', rep, 0x969da4),
  tiles: (rep) => surface('tiles', rep, 0xbfc6cf),
  perfTile: (rep) => surface('perforated', rep, 0xbfc6cf),
  brick: (rep) => surface('brick', rep, 0xffffff),
  plaster: (rep, color = '#e6dfd0') => surface('plaster', rep, color),
  corrugated: (rep, color = '#8d96a0') => surface('corrugated', rep, color),
  carpet: (rep, hue = 210) => surface('carpet', rep, 'hsl(' + hue + ',30%,38%)'),
  grill: () => canvasTex('grill', 128, 128, (g, w, h) => {
    g.fillStyle = '#111'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#8a8f96'; g.lineWidth = 3;
    for (let r = 10; r < 64; r += 10) { g.beginPath(); g.arc(64, 64, r, 0, 7); g.stroke(); }
    g.beginPath(); g.moveTo(0, 64); g.lineTo(128, 64); g.moveTo(64, 0); g.lineTo(64, 128); g.stroke();
  }),
  perforated: (rep) => surface('perforated', rep, 0x33373d),
  // Lochwand aus Hartfaser (Werkstatt): heller brauner Grund, dunkle Löcher im 8er-Raster
  pegboard: (rep) => canvasTex('pegboard', 128, 128, (g, w, h, random) => {
    g.fillStyle = '#c8a878'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(90,60,30,0.08)';
    for (let i = 0; i < 900; i++) g.fillRect(random()*w, random()*h, 2, 1);
    for (let y = 8; y < h; y += 16) for (let x = 8; x < w; x += 16) { g.fillStyle = 'rgba(255,240,210,0.25)'; g.beginPath(); g.arc(x + 0.8, y + 0.8, 3.4, 0, 7); g.fill(); g.fillStyle = '#5a4630'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  }, { repeat: rep }),
  fins: (rep) => canvasTex('fins', 128, 128, (g, w, h) => {
    g.fillStyle = '#9aa0a8'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 6) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x + 2, 0, 1, h); }
  }, { repeat: rep }),
  pcb: (color = '#1d4f33') => surface('pcb', [1, 1], color),
  stripes: () => canvasTex('stripes', 128, 32, (g, w, h) => {
    g.fillStyle = '#e8c100'; g.fillRect(0, 0, w, h); g.fillStyle = '#111';
    for (let x = -h; x < w; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, h); g.lineTo(x + 16 + h, 0); g.lineTo(x + h, 0); g.fill(); }
  }, { repeat: [4, 1] }),
  crate: () => canvasTex('crate', 128, 128, (g, w, h) => {
    g.fillStyle = '#1f5fb8'; g.fillRect(0, 0, w, h); g.fillStyle = '#0b2a55';
    for (let y = 16; y < h - 8; y += 22) for (let x = 10; x < w - 10; x += 22) { g.fillRect(x, y, 14, 12); }
  }),
  sky: (top = '#6fa8e8', bottom = '#e8f1ff') => canvasTex('sky' + top + bottom, 64, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }),
};

// Poster / Bildschirme
export function textTexture(lines, { w = 512, h = 512, bg = '#111', fg = '#fff', font = 'bold 56px Inter, Arial', accent = null, deco = null } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (deco) deco(g, w, h);
  if (accent) { g.fillStyle = accent; g.fillRect(0, h - 24, w, 24); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => { g.font = l.font || font; g.fillStyle = l.color || fg; g.fillText(l.text ?? l, w / 2, (l.y ?? (h / (lines.length + 1)) * (i + 1))); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

const matCache = new Map();
const originalMaps = new WeakMap(), bakedSurfaces = new Map();
let glow;
export const fairyGlowSize = [3.60, .40];
export function fairyGlow() {
  if (!glow) {
    const w = 512, h = 64, data = new Uint8Array(w * h * 4);
    const dx = fairyGlowSize[0] / w, dy = fairyGlowSize[1] / h, radius = .12;
    for (let i = 0; i < data.length; i += 4) data[i] = data[i+1] = data[i+2] = 255;
    // Positionen der Birnen aus furniture.js, auf die Wand projiziert.
    for (let i = 0; i <= 28; i++) {
      const t = i / 28, x = .15 + 3.3 * t, y = .26 - .12 * Math.sin(t * 3 * Math.PI) ** 2;
      const hell = .5 + .5 * THREE.MathUtils.smoothstep(Math.min(i, 28 - i), 0, 3);
      for (let py = Math.floor((y - radius) / dy); py < (y + radius) / dy; py++) {
        for (let px = Math.floor((x - radius) / dx); px < (x + radius) / dx; px++) {
          const r2 = (((px + .5) * dx - x) ** 2 + ((py + .5) * dy - y) ** 2) / radius ** 2;
          const a = (py * w + px) * 4 + 3;
          data[a] = Math.max(data[a], Math.round(255 * hell * Math.max(0, 1 - r2) ** 6));
        }
      }
    }
    const map = new THREE.DataTexture(data, w, h);
    map.generateMipmaps = true;
    map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter;
    map.needsUpdate = true; map.userData.shared = true;
    glow = new THREE.MeshBasicMaterial({ name: 'Lichterkettenschein', map, color: 0xffaa62,
      opacity: .008, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    glow.userData.shared = true;
    glow.visible = surfaceQuality === 'high' || surfaceQuality === 'ultra';
  }
  return glow;
}
let surfaceQuality = 'low';
function configureSurface(m, type) {
  // Die 25-cm-Ränder stecken stufenunabhängig in den Wandfarben.
  if ((type === 'WALL' && m.vertexColors) || m.name === 'ceilBase') return;
  if (!originalMaps.has(m)) originalMaps.set(m,{ color:m.map,rough:m.roughnessMap });
  const original=originalMaps.get(m);
  m.map=original.color; m.roughnessMap=original.rough;
  const size = m.userData.floorSize;
  if (size) {
    const key = m.name + '/' + size.join('x') + '/' + original.rough.id;
    if (!bakedSurfaces.has(key)) bakedSurfaces.set(key, {
      rough: bakeFloorPatina(m.name, original.rough, ...size, m.roughness),
    });
    m.roughnessMap = bakedSurfaces.get(key).rough;
    m.defines.HW_FLOOR_PATINA = '';
    if (type === 'POLISHED') {
      delete m.defines.HW_POLISHED;
      delete m.defines.HW_FLOOR;
      if (!m.roughnessMap.userData.reflective) type = 'FLOOR';
    }
  }
  const flag = 'HW_' + type;
  if (surfaceQuality === 'ultra') {
    m.defines[flag] = '';
    m.onBeforeCompile = shader => { detailColor(shader); surfaceShader(shader); };
  } else {
    delete m.defines[flag]; m.onBeforeCompile = detailColor;
    if (!size && surfaceQuality !== 'low' && original.rough?.image.data) {
      const key=type+'/'+original.rough.id+'/'+(original.color?.id ?? '');
      if (!bakedSurfaces.has(key)) bakedSurfaces.set(key,bakePatina(type,original.color,original.rough));
      const maps=bakedSurfaces.get(key); m.map=maps.color; m.roughnessMap=maps.rough;
    }
  }
  m.needsUpdate = true;
}
export function setSurfaceQuality(q) {
  if (q === surfaceQuality) return;
  surfaceQuality = q;
  if (glow) glow.visible = q === 'high' || q === 'ultra';
  for (const {color,ownsColor,rough} of bakedSurfaces.values()) { if (ownsColor) color.dispose(); rough.dispose(); }
  bakedSurfaces.clear();
  for (const m of matCache.values()) {
    const type = roomSurface(m.name);
    if (type) configureSurface(m,type);
  }
}
function surfaceKind(key, p) {
  if (p.map?.userData.surface) return p.map.userData.surface;
  if (/^(glass|window|fjordGlass)$/.test(key)) return 'gloss';
  if (p.emissive || p.emissiveMap || p.transparent && !/fanBlade/.test(key)) return null;
  if (/carton|cardboard|karton/i.test(key)) return 'cardboard';
  if (/fabric|cloth|pillow|duvet|sheet|curtain|sofa|stoff/i.test(key)) return 'fabric';
  if (/wood|holz|veneer|parquet|timber/i.test(key)) return 'wood';
  if (/concrete|beton|asphalt/i.test(key)) return 'concrete';
  if (/wall_apt|ceilBed|ceiling/i.test(key)) return 'plaster';
  if (/rubber|cable|hose|tire/i.test(key)) return 'rubber';
  if (/caseBlack|shroudDark|blech|painted|rackBlack|crimson|verdant/i.test(key)) return 'painted';
  if (/alu|copper|gold|chrome|silver|fins|grillWire/i.test(key)) return 'alu';
  if (p.metalness >= 0.5 || /stahl|steel/i.test(key)) return 'steel';
  return /gloss/i.test(key) || p.roughness < 0.4 ? 'gloss' : 'plastic';
}
function detailColor(shader) {
  // Farbdetail im freien Rotkanal. map=null erlaubt bake weiterhin die mittlere Fernstufe zu bündeln.
  shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>',
    `#include <roughnessmap_fragment>
     #ifdef USE_ROUGHNESSMAP
       #if defined(HW_DETAIL_COLOR) || defined(HW_FLOOR_PATINA)
         diffuseColor.rgb *= texelRoughness.r;
       #endif
       #ifdef HW_FLOOR_PATINA
         roughnessFactor = texelRoughness.g;
       #endif
       #ifdef HW_THIN_ROD
         float metresPerPixel = vViewPosition.z * fwidth(vViewPosition.y / vViewPosition.z);
         diffuseColor.a *= smoothstep(.10,.95,.012 / max(.00001,metresPerPixel));
       #endif
       #ifdef HW_LIB_PATINA
         roughnessFactor = roughness + (texelRoughness.a - .5)*.10;
       #endif
       #ifdef HW_TRACK
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.50,.32,.12), texelRoughness.b*.59);
       #endif
     #endif`);
}
// Kleine Höhen an harten Oberflächen. Maßstab und Profil der Fugen bleiben im Normalbild erhalten.
const reliefScale = { plaster:0.07, concrete:0.12, fineConcrete:0.12, epoxy:0.17, tiles:0.23, brick:0.45, corrugated:0.56,
  wood:0.25, laminate:0.18, alu:0.06, gloss:0.04, plastic:0.04, steel:0.045, painted:0.06 };
const roughRange = { plastic: [0.55,0.7], gloss: [0.48,0.54], painted: [0.40,0.50], alu: [0.31,0.4], concrete: [0.93,0.95] };
export function mat(key, params) {
  // Metergebundene Bodenspuren gehören zur Grundfläche des Raums.
  const cacheKey = params.floorSize ? key + '/' + params.floorSize.join('x') : key;
  if (matCache.has(cacheKey)) return matCache.get(cacheKey);
  const { physical, floorSize, ...p } = params, kind = surfaceKind(key, p);
  if (kind) {
    const rep = p.map?.repeat.toArray(), tint = p.map?.userData.tint;
    const tile = pbrTile(kind, rep, tint);
    p.normalMap = tile.normal; p.roughnessMap = tile.roughness;
    if (tint != null) p.color = new THREE.Color(p.color ?? 0xffffff).multiply(new THREE.Color(tint));
    const [min, max] = p.transparent ? [0.05, 0.96] : roughRange[kind] || [0.14, 0.96];
    p.roughness = THREE.MathUtils.clamp(p.roughness ?? 0.7, min, max);
    p.metalness = kind === 'alu' || kind === 'corrugated' ? 1 : 0;
    if (kind === 'steel' && /steel|stahl|grill/i.test(key)) p.metalness = 1;
  }
  const m = physical ? new THREE.MeshPhysicalMaterial(p) : new THREE.MeshStandardMaterial(p);
  if (key === 'basementBulbUltra') {
    m.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 bulbPoint;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          bulbPoint = position/.06;
          transformed.xz *= 1.0 - .44*smoothstep(.03,.94,bulbPoint.y);
          transformed.y *= 1.12;`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 bulbPoint;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float facing = max(0.,dot(normal,normalize(vViewPosition)));
          float core = pow(facing,7.) * exp(-12.*pow(bulbPoint.y+.22,2.));
          totalEmissiveRadiance *= vec3(.34,.24,.14)*(.4+.6*facing) + vec3(3.2,1.9,.75)*core;`);
    };
  }
  if (kind) {
    m.normalScale.setScalar(reliefScale[kind] ?? 0.32);
    if (!p.map) m.defines.HW_DETAIL_COLOR = '';
    if (key === 'steelRod') m.defines.HW_THIN_ROD = '';
    if (kind === 'pcb') m.defines.HW_TRACK = '';
    m.onBeforeCompile = detailColor;
  }
  m.name = key;
  if (floorSize) m.userData.floorSize = floorSize;
  if ((surfaceQuality !== 'low' || floorSize) && roomSurface(key)) configureSurface(m,roomSurface(key));
  m.userData.shared = true; matCache.set(cacheKey, m); return m;
}

export const M = {
  black: () => mat('black', { color: 0x15161a, roughness: 0.55, metalness: 0.2 }),
  blackGloss: () => mat('blackGloss', { color: 0x0d0e11, roughness: 0.25, metalness: 0.4 }),
  darkMetal: () => mat('darkMetal', { color: 0x30343b, roughness: 0.45, metalness: 0.7 }),
  alu: () => mat('alu', { color: 0xdce1e5, roughness: 0.34, metalness: 1 }),
  aluDark: () => mat('aluDark', { color: 0x7d838c, roughness: 0.4, metalness: 0.8 }),
  steel: () => mat('steel', { color: 0xa6afb8, roughness: 0.42, metalness: 1 }),
  steelRod: () => mat('steelRod', { map:surface('steel'), color:0xa6afb8, roughness:0.42, transparent:true, depthWrite:false }),
  white: () => mat('white', { color: 0xeeeeea, roughness: 0.5, metalness: 0.05 }),
  offwhite: () => mat('offwhite', { color: 0xd9d6cf, roughness: 0.6 }),
  copper: () => mat('copper', { color: 0xf1ba98, roughness: 0.34, metalness: 1 }),
  crimson: () => mat('crimson', { color: 0xb3122a, roughness: 0.35, metalness: 0.45 }),
  verdant: () => mat('verdant', { color: 0x63c624, roughness: 0.35, metalness: 0.3 }),
  shroudDark: () => mat('shroudDark', { color: 0x1c1e22, roughness: 0.35, metalness: 0.55 }),
  shroudSilver: () => mat('shroudSilver', { color: 0x9097a0, roughness: 0.3, metalness: 0.85 }),
  pcbGreen: () => mat('pcbGreen', { map: TEX.pcb('#1d4f33'), roughness: 0.6, metalness: 0.1 }),
  pcbBlack: () => mat('pcbBlack', { map: TEX.pcb('#16191d'), roughness: 0.6, metalness: 0.1 }),
  pcbBlue: () => mat('pcbBlue', { map: TEX.pcb('#183a6b'), roughness: 0.6, metalness: 0.1 }),
  glass: () => mat('glass', { physical: true, color: 0x9fb8c8, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.09, depthWrite: false }),
  window: () => mat('window', { color: 0xbfe2ff, roughness: 0.05, metalness: 0.0, transparent: true, opacity: 0.35, depthWrite: false }),
  fins: () => mat('fins', { map: TEX.fins([4, 1]), roughness: 0.35, metalness: 0.85 }),
  grill: () => mat('grill', { map: TEX.grill(), roughness: 0.5, metalness: 0.6 }),
  perforated: () => mat('perforated', { map: TEX.perforated([6, 12]), roughness: 0.5, metalness: 0.6 }),
  fanBlade: () => mat('fanBlade', { color: 0x1a1b1e, roughness: 0.6, side: THREE.DoubleSide }),
  fanBladeWhite: () => mat('fanBladeWhite', { color: 0xdedede, roughness: 0.5, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
  crate: () => mat('crate', { map: TEX.crate(), roughness: 0.7 }),
  rubber: () => mat('rubber', { color: 0x222222, roughness: 0.9 }),
  cable: () => mat('cable', { color: 0x111111, roughness: 0.7 }),
  cableYellow: () => mat('cableYellow', { color: 0xe0b000, roughness: 0.6 }),
  cableBlue: () => mat('cableBlue', { color: 0x2266cc, roughness: 0.5 }),
  water: () => mat('water', { color: 0x2a7bd1, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.8 }),
  hose: () => mat('hose', { color: 0x1d63b8, roughness: 0.4 }),
  hoseRed: () => mat('hoseRed', { color: 0xc23a2a, roughness: 0.4 }),
  stripes: () => mat('stripes', { map: TEX.stripes(), roughness: 0.6 }),
  // LEDs (werden in main.js animiert)
  ledGreen: () => mat('ledGreen', { color: 0x0a2a0a, emissive: 0x3ddc84, emissiveIntensity: 3 }),
  ledGreen2: () => mat('ledGreen2', { color: 0x0a2a0a, emissive: 0x3ddc84, emissiveIntensity: 3 }),
  ledBlue: () => mat('ledBlue', { color: 0x0a0a2a, emissive: 0x3388ff, emissiveIntensity: 3 }),
  ledRed: () => mat('ledRed', { color: 0x2a0a0a, emissive: 0xff4d4f, emissiveIntensity: 4 }),
  ledAmber: () => mat('ledAmber', { color: 0x2a1a0a, emissive: 0xffc53d, emissiveIntensity: 3 }),
  ledWhite: () => mat('ledWhite', { color: 0x333333, emissive: 0xfff4e0, emissiveIntensity: 2.5 }),
  rgb: () => mat('rgb', { color: 0x111111, emissive: 0xff00aa, emissiveIntensity: 2.2 }),
  screen: () => mat('screen', { color: 0x050810, emissive: 0x2a6fd6, emissiveIntensity: 1.8, roughness: 0.2 }),
  lampShade: () => mat('lampShade', { color: 0xfff6e0, emissive: 0xffd2a0, emissiveIntensity: 0.95, side: THREE.DoubleSide }),
  tube: () => mat('tube', { color: 0xffffff, emissive: 0xf2f7ff, emissiveIntensity: 3 }),
};

// Die unverdeckte Bildschirmfläche schreibt eine Null ins Alpha der Szene.
export function screenSurface(map) {
  const m = new THREE.MeshBasicMaterial({ map, toneMapped:false, fog:false });
  m.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a = 0.0;');
  };
  return m;
}

let glbScreen;
function displayMaterial() {
  if (!glbScreen) {
    glbScreen = screenSurface(null); glbScreen.name = 'bildschirm'; glbScreen.userData.shared = true;
  }
  return glbScreen;
}

// Getter halten den Start klein. Namen im GLB stimmen mit den Schlüsseln überein.
const named = {
  blech_schwarz: () => mat('blech_schwarz', { color: 0x35383c, roughness: 0.46 }),
  blech_weiss: () => mat('blech_weiss', { color: 0xe7e4dc, roughness: 0.44 }),
  alu: M.alu, stahl: M.steel, kunststoff_schwarz: M.black,
  kunststoff_grau: () => mat('plasticGrey', { color: 0x8a8f96, roughness: 0.55 }),
  kunststoff_weiss: M.white, gummi: M.rubber, glas: M.glass, pcb_gruen: M.pcbGreen, pcb_schwarz: M.pcbBlack,
  kupfer: M.copper, gold: () => mat('gold', { color: 0xffdc87, roughness: 0.32, metalness: 1 }),
  holz: () => mat('holz', { map: TEX.wood([1,1]), roughness: 0.66 }),
  stoff: () => mat('stoff', { color: 0x90877d, roughness: 0.91 }),
  karton: () => mat('karton', { color: 0xb69670, roughness: 0.89 }),
  led_gruen: M.ledGreen, led_rot: M.ledRed, led_gelb: M.ledAmber, led_blau: M.ledBlue, bildschirm: displayMaterial,
};
export const LIB = Object.freeze(Object.defineProperties(Object.create(null),
  Object.fromEntries(Object.entries(named).map(([name, get]) => [name, { enumerable: true, get() {
    const m = get();
    if (m.roughnessMap && !('HW_LIB_PATINA' in m.defines)) {
      m.defines.HW_LIB_PATINA = ''; m.needsUpdate = true;
    }
    return m;
  } }]))));
export function libMaterial(name) { return LIB[name]; }

const dustCache = new WeakMap(), dustColor = new THREE.Color(0xb8b0a2);
export function dusty(material, wert) {
  const level = Math.round(THREE.MathUtils.clamp(wert || 0, 0, 1) * 3);
  if (!level) return material;
  let variants = dustCache.get(material);
  if (!variants) dustCache.set(material, variants = []);
  if (!variants[level]) {
    const m = material.clone(), k = level / 3;
    m.color.lerp(dustColor, k * 0.58);
    if (m.roughness != null) m.roughness += Math.max(0, 0.98 - m.roughness) * k;
    m.onBeforeCompile = material.onBeforeCompile; m.customProgramCacheKey = material.customProgramCacheKey;
    m.name = material.name + '-staub' + level; m.userData.shared = true; variants[level] = m;
  }
  return variants[level];
}
