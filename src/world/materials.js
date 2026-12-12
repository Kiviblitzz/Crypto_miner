// Geteilte Oberflächen für Räume, Geräte und GLB-Modelle.
import * as THREE from 'three';

import { pbrTile, setTextureQuality, textureAnisotropy } from './gfx/pbr.js';
import { bakeFloorPatina, bakePatina, roomSurface, surfaceShader } from './gfx/surfaces.js';

const texCache = new Map();
function canvasTex(key, w, h, draw, { repeat = [1, 1], srgb = true } = {}) {
  const k = key + repeat.join('x');
  if (texCache.has(k)) return texCache.get(k);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat);
  t.anisotropy = textureAnisotropy(); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.userData.shared = true; texCache.set(k, t); return t; // shared: beim Aufräumen nicht freigeben
}
const surface = (kind, rep, tint) => pbrTile(kind, rep, tint).color;
export const TEX = {
  wood: (rep) => surface('wood', rep, 0x97683f),
  laminate: (rep) => surface('laminate', rep, 0xc3a17c),
  concrete: (rep, tint = 140) => surface('concrete', rep, tint * 0x010101),
  fineConcrete: (rep, tint = 140) => surface('fineConcrete', rep, tint * 0x010101),
  epoxy: (rep) => surface('epoxy', rep, 0x969da4),
  tiles: (rep) => surface('tiles', rep, 0xbfc6cf),
  perfTile: (rep) => surface('perforated', rep, 0xbfc6cf),
  brick: (rep) => surface('brick', rep, 0xffffff),
  plaster: (rep, color = '#e6dfd0') => surface('plaster', rep, color),
  corrugated: (rep, color = '#8d96a0') => surface('corrugated', rep, color),
  carpet: (rep, hue = 210) => surface('carpet', rep, 'hsl(' + hue + ',30%,38%)'),
  grill: () => surface('grill',[1,1],0x989da0),
  perforated: (rep) => surface('perforated', rep, 0x33373d),
  pegboard: (rep) => surface('pegboard',rep,0xc8a878),
  fins: (rep) => surface('fins',rep,0x9aa0a8),
  pcb: (color = '#1d4f33') => surface('pcb', [1, 1], color),
  stripes: () => canvasTex('stripes', 128, 32, (g, w, h) => {
    g.fillStyle = '#e8c100'; g.fillRect(0, 0, w, h); g.fillStyle = '#111';
    for (let x = -h; x < w; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, h); g.lineTo(x + 16 + h, 0); g.lineTo(x + h, 0); g.fill(); }
  }, { repeat: [4, 1] }),
  crate: () => surface('crate',[1,1],0x1f5fb8),
  sky: (top = '#6fa8e8', bottom = '#e8f1ff') => canvasTex('sky' + top + bottom, 64, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }),
};

// Poster / Bildschirme
export function textTexture(lines, { w = 512, h = 512, bg = '#111', fg = '#fff', font = 'bold 56px Inter, Arial', accent = null, deco = null } = {}) {
  // Ein Zeichenrückruf kann veränderlichen Inhalt aus seiner Umgebung lesen.
  const key=!deco && JSON.stringify([lines,w,h,bg,fg,font,accent]);
  if (key && texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (deco) deco(g, w, h);
  if (accent) { g.fillStyle = accent; g.fillRect(0, h - 24, w, 24); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => { g.font = l.font || font; g.fillStyle = l.color || fg; g.fillText(l.text ?? l, w / 2, (l.y ?? (h / (lines.length + 1)) * (i + 1))); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = textureAnisotropy();
  if (key) { t.userData.shared=true; texCache.set(key,t); }
  return t;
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
let libraryReady=false;
function configureSurface(m,type) {
  if (!originalMaps.has(m)) originalMaps.set(m,{color:m.map,rough:m.roughnessMap});
  const original=originalMaps.get(m), size=m.userData.floorSize;
  m.map=original.color; m.roughnessMap=original.rough;
  delete m.defines.HW_POLISHED;
  delete m.defines.HW_ROOM_PATINA;
  if (size) {
    const key=m.name+'/'+size.join('x')+'/'+original.rough.id;
    if (!bakedSurfaces.has(key)) bakedSurfaces.set(key,{rough:bakeFloorPatina(m.name,original.rough,...size,m.roughness)});
    m.roughnessMap=bakedSurfaces.get(key).rough;
    m.defines.HW_FLOOR_PATINA='';
  } else if (surfaceQuality!=='low' && (type==='BEAM' || type==='WALL' || type==='CEILING') && original.rough && m.name!=='ceilBase') {
    const key=m.name+'/'+original.rough.id;
    if (!bakedSurfaces.has(key)) bakedSurfaces.set(key,bakePatina(type,original.color,original.rough));
    m.roughnessMap=bakedSurfaces.get(key).rough;
    m.defines.HW_ROOM_PATINA='';
  }
  if (surfaceQuality==='ultra' && type==='POLISHED' && (!size || m.roughnessMap.userData.reflective)) {
    m.defines.HW_POLISHED='';
    m.onBeforeCompile=shader=>{ detailColor(shader); surfaceShader(shader); };
  } else m.onBeforeCompile=detailColor;
  m.needsUpdate=true;
}
export function setSurfaceQuality(q) {
  if (!['low','medium','high','ultra'].includes(q)) return;
  setTextureQuality(q);
  if (!libraryReady) {
    Object.values(LIB);
    for (const get of [M.rgb,M.ledGreen2,M.ledWhite,M.lampShade,M.tube,M.screen,M.window]) get();
    libraryReady=true;
  }
  if (glow) glow.visible=q==='high'||q==='ultra';
  if (q===surfaceQuality) return;
  surfaceQuality=q;
  for (const t of texCache.values()) { t.anisotropy=textureAnisotropy(); t.needsUpdate=true; }
  for (const {rough} of bakedSurfaces.values()) rough.dispose();
  bakedSurfaces.clear();
  for (const m of matCache.values()) {
    const type=roomSurface(m.name);
    if (type) configureSurface(m,type);
  }
}

// Schlüssel der Raum- und Hausbauer mit eigener Farbkarte oder normierten Flächen-UVs.
const finishes={
  wall_aptA:'wallpaper',wall_aptB:'wallpaper',ceilBed:'lime',ceiling:'lime',ceilDc:'acoustic',
  hPlasterM:'lime',hCeil:'lime',hKWall:'whiteBrick',hTilesM:'cementTile',hTreadM:'timber',
  hRiser:'timber',hWange:'timber',hRail:'timber',hBal:'timber',hSlat:'timber',
  hDadoM:'painted',hMatDoor:'carpet',hMatN:'carpet',rock:'rock',snow:'snow',grass:'carpet',
  roof:'tiles',chimney:'whiteBrick',quay:'concrete',asphalt:'asphalt',fjordWater:'water',
  fjordBay:'painted',hofPanorama:'lime',gewerbePanorama:'concrete',water:'water',stripes:'foil',
  copper:'brass',gold:'brass',chrome:'chrome',brass:'brass',steelRod:'steel',
};
const normalizedRepeats={ceilBed:[4,3],ceiling:[4,3],rock:[18,9],snow:[9,5],grass:[240,160],
  roof:[6,4],fjordWater:[160,65],quay:[80,2]};
// Kacheln je Meter auf Modell-UVs: Schleifriefen und Garne sind wenige Millimeter breit.
const perMetre={brushed:10,alu:8,painted:8,plastic:8,fabric:12,paper:8,skin:10,hair:8,cast:7};
function surfaceKind(key,p) {
  if (finishes[key]) return finishes[key];
  if (p.map?.userData.surface) return p.map.userData.surface;
  if (/^(glass|window|fjordGlass|glassTank|acryl|esdBag|esdFlap)$/.test(key)) return 'gloss';
  if (/^led|^rgb$|^screen$|lampShade|^tube$/.test(key)) return 'gloss';
  if (p.emissive || p.emissiveMap) return null;
  if (/carton|cardboard|karton/i.test(key)) return 'cardboard';
  if (/fabric|cloth|pillow|duvet|sheet|curtain|sofa|stoff|cushion/i.test(key)) return 'fabric';
  if (/wood|holz|veneer|parquet|timber|board|^hDoor|^trunk$/i.test(key)) return 'timber';
  if (/concrete|beton|asphalt|^bld\d|stone/i.test(key)) return 'concrete';
  if (/plaster|wall_|ceiling/i.test(key)) return 'plaster';
  if (/rubber|cable|hose|tire/i.test(key)) return 'rubber';
  if (/caseBlack|shroudDark|blech|painted|rackBlack|crimson|verdant|beamOrange|shelfBlue|containerShell/i.test(key)) return 'painted';
  if (/alu|copper|gold|chrome|silver|fins|grillWire/i.test(key)) return 'alu';
  if (p.metalness>=.5 || /stahl|steel/i.test(key)) return 'steel';
  return /gloss/i.test(key)||p.roughness<.4?'gloss':'plastic';
}
function detailColor(shader) {
  // Farbdetail im freien Rotkanal. map=null erlaubt bake weiterhin die mittlere Fernstufe zu bündeln.
  shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>',
    `#include <roughnessmap_fragment>
     #ifdef USE_ROUGHNESSMAP
       #if defined(HW_DETAIL_COLOR) || defined(HW_FLOOR_PATINA) || defined(HW_ROOM_PATINA)
         diffuseColor.rgb *= texelRoughness.r;
       #endif
       #ifdef HW_FLOOR_PATINA
         diffuseColor.rgb *= 1.0 - .10*texelRoughness.b;
         roughnessFactor = texelRoughness.g;
       #endif
       #ifdef HW_THIN_ROD
         float metresPerPixel = vViewPosition.z * fwidth(vViewPosition.y / vViewPosition.z);
         diffuseColor.a *= smoothstep(.10,.95,.012 / max(.00001,metresPerPixel));
       #endif
       #if defined(HW_LIB_PATINA) && !defined(HW_ROOM_PATINA) && !defined(HW_FLOOR_PATINA)
         roughnessFactor = roughness + (texelRoughness.a - .5)*.10;
       #endif
       #ifdef HW_TRACK
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.50,.32,.12), texelRoughness.b*.59);
       #endif
     #endif`);
}
// Kleine Höhen an harten Oberflächen. Maßstab und Profil der Fugen bleiben im Normalbild erhalten.
const reliefScale={plaster:.07,wallpaper:.23,lime:.17,concrete:.21,fineConcrete:.12,epoxy:.18,
  tiles:.25,brick:.45,corrugated:.53,wood:.23,laminate:.18,alu:.06,steel:.045,painted:.06,
  plastic:.04,gloss:.04,chrome:.025,ceramic:.07,brushed:.12,water:.19};
const metals=new Set(['alu','steel','brushed','brass','cast','chrome','zinc','fins','grill']);
const modelFinish=new Set(['alu','steel','brushed','brass','cast','chrome','zinc','painted','plastic','gloss',
  'rubber','leather','foam','pcb','fabric','paper','cardboard','chipboard','timber','ceramic','skin','hair','leaf','foil']);

// Three setzt diesen konstanten Attributwert bei Geometrien ohne Farbpuffer (WebGLBindingStates).
// Der Prototyp erhält ihn auch beim Klonen für Staub, Figuren und Nachtlicht.
const whiteAttribute={color:[1,1,1]};
function sharedSurface(Base) {
  return class extends Base {
    get defaultAttributeValues() { return whiteAttribute; }
    copy(source) {
      super.copy(source);
      if (source.defines) this.defines={...source.defines};
      this.onBeforeCompile=source.onBeforeCompile;
      this.customProgramCacheKey=source.customProgramCacheKey;
      return this;
    }
  };
}
const Standard=sharedSurface(THREE.MeshStandardMaterial), Physical=sharedSurface(THREE.MeshPhysicalMaterial);
const Display=sharedSurface(THREE.MeshBasicMaterial);
export function mat(key, params) {
  const cacheKey=params.floorSize ? key+'/'+params.floorSize.join('x') : key;
  if (matCache.has(cacheKey)) return matCache.get(cacheKey);
  const {physical,floorSize,finish,...p}=params, kind=finish ?? surfaceKind(key,p);
  if (kind) {
    const source=p.map, info=source?.userData, tint=info?.tint;
    const density=perMetre[kind] ?? (modelFinish.has(kind)?4:1);
    const repeat=info?.tileRepeat ?? source?.repeat.toArray() ??
      normalizedRepeats[key] ?? [density,density];
    const tile=pbrTile(kind,repeat,tint);
    if (info?.surface && kind!==info.surface) p.map=tile.color;
    p.normalMap=tile.normal; p.roughnessMap=tile.roughness;
    if (tint!=null) p.color=new THREE.Color(p.color ?? 0xffffff).multiply(new THREE.Color(tint));
    p.roughness=Math.min(.99,Math.max(.05,p.roughness??(p.emissive && kind==='gloss'?.22:.7)));
    p.metalness=metals.has(kind) || (kind==='perforated' && p.metalness>=.5) ? 1 : 0;
  }
  const m=physical ? new Physical(p) : new Standard(p);
  m.vertexColors=p.vertexColors ?? true;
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
    if (modelFinish.has(kind)) m.defines.HW_LIB_PATINA = '';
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
  const m = new Display({ map, toneMapped:false, fog:false, vertexColors:true });
  m.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a = 0.0;');
  };
  return m;
}

let glbScreen;
function displayMaterial() {
  if (!glbScreen) {
    glbScreen = screenSurface(pbrTile('display',[12,12]).color);
    glbScreen.color.setHex(0x293d49); glbScreen.name = 'bildschirm'; glbScreen.userData.shared = true;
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
  holz: () => mat('holz', { color:0x97683f, finish:'timber', roughness:.66 }),
  stoff: () => mat('stoff', { color: 0x90877d, roughness: 0.91 }),
  karton: () => mat('karton', { color: 0xb69670, roughness: 0.89 }),
  led_gruen: M.ledGreen, led_rot: M.ledRed, led_gelb: M.ledAmber, led_blau: M.ledBlue, bildschirm: displayMaterial,
};
const finishesGLB={
  lack_rot:[0xc23b2e,.38,'painted'], lack_blau:[0x2f5f9e,.38,'painted'],
  lack_gelb:[0xe0b23a,.38,'painted'], lack_gruen:[0x3f7a4e,.38,'painted'],
  lack_orange:[0xd9772b,.38,'painted'], lack_grau:[0x8c9399,.40,'painted'],
  edelstahl:[0xb4b9bd,.28,'brushed'], chrom:[0xd8dcdf,.08,'chrome'],
  messing:[0xb99a52,.30,'brass'], gusseisen:[0x3a3c3f,.70,'cast'], zink:[0x9fa6aa,.50,'zinc'],
  holz_hell:[0xc9a674,.60,'timber'], holz_dunkel:[0x5a3d28,.60,'timber'], spanplatte:[0xc8b48c,.80,'chipboard'],
  kunststoff_rot:[0xb8403a,.50,'plastic'], kunststoff_blau:[0x3b62a8,.50,'plastic'],
  kunststoff_gelb:[0xd8b13c,.50,'plastic'], kunststoff_beige:[0xcfc6b0,.52,'plastic'],
  stoff_blau:[0x4a5e7a,.90,'fabric'], stoff_rot:[0x8e4a42,.90,'fabric'], stoff_beige:[0xb9ae98,.90,'fabric'],
  leder_schwarz:[0x26231f,.55,'leather'], papier:[0xe8e4d8,.85,'paper'], keramik:[0xe9e7e0,.20,'ceramic'],
  beton:[0x9a9a94,.85,'concrete'], schaumstoff:[0x3b3d40,.95,'foam'],
  glas_dunkel:[0x2a3338,.15,'gloss',.50], folie:[0xcfd8da,.15,'foil',.30],
  pvc_lamelle:[0xe7d9a2,.52,'foil',.55], blatt:[0x4b6742,.57,'leaf'],
  figur_haut:[0xc69a7f,.60,'skin'], figur_haar:[0x352c28,.68,'hair'],
  figur_oberteil:[0x49555c,.90,'fabric'], figur_hose:[0x39464e,.94,'fabric'],
  figur_schuh:[0x252a2c,.55,'leather'], figur_weste:[0xca792e,.82,'fabric'],
  figur_helm:[0xd6b05c,.46,'plastic'], figur_streifen:[0xd9dad2,.36,'foil'],
};
for (const [name,[color,roughness,finish,opacity=1]] of Object.entries(finishesGLB)) {
  named[name]=()=>mat(name,{color,roughness,finish,opacity,transparent:opacity<1,depthWrite:opacity===1});
}
export const LIB=Object.freeze(Object.defineProperties(Object.create(null),
  Object.fromEntries(Object.entries(named).map(([name,get])=>[name,{enumerable:true,get}]))));
const unknown=new Set();
export function libMaterial(name) {
  if (Object.hasOwn(LIB,name)) return LIB[name];
  if (!unknown.has(name)) { unknown.add(name); console.warn('Unbekanntes GLB-Material: '+name); }
}

const dustCache = new WeakMap(), dustColor = new THREE.Color(0xb8b0a2);
export function dusty(material, wert) {
  const level = Math.round(THREE.MathUtils.clamp(wert || 0, 0, 1) * 3);
  if (!level) return material;
  let variants = dustCache.get(material);
  if (!variants) dustCache.set(material, variants = []);
  if (!variants[level]) {
    const m = material.clone(), k = level / 3;
    if (material.emissive) {
      m.emissive=material.emissive;
      Object.defineProperty(m,'emissiveIntensity',{configurable:true,get:()=>material.emissiveIntensity});
    }
    m.color.lerp(dustColor, k * 0.58);
    if (m.roughness != null) m.roughness += Math.max(0, 0.98 - m.roughness) * k;
    m.onBeforeCompile = material.onBeforeCompile; m.customProgramCacheKey = material.customProgramCacheKey;
    m.name = material.name + '-staub' + level; m.userData.shared = true; variants[level] = m;
  }
  return variants[level];
}
