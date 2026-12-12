import * as THREE from 'three';
import { monitorLightSpec } from '../monitor.js';

const pos = new THREE.Vector3(), dir = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
const axis = new THREE.Vector3(0, 1, 0);

// Verschachtelte, am Licht-Texel eingerastete Karten. Jedes Fragment erhält das Sonnenlicht genau einmal.
// Der gemeinsame Chunk erreicht auch neue GLBs und die eigene Material-Erweiterung der Fernstufen.
export function setupSun(scene, sun) {
  const marker = 'bool hwCascadeChosen';
  if (!THREE.ShaderChunk.lights_fragment_begin.includes(marker)) {
    THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace('gl_FragColor.rgb = mix', `
      #if NUM_SPOT_LIGHT_SHADOWS >= 4 && !defined(FOG_EXP2)
        if (fogNear <= 25.) fogFactor += (1.-fogFactor)*.035*smoothstep(fogNear,3.*fogNear,vFogDepth);
      #endif
      gl_FragColor.rgb = mix`);
    // Ultra hat vier Schatten-Spots. Die kleineren Programme behalten ihren bisherigen Filter.
    const filter = '#if defined( SHADOWMAP_TYPE_PCF )';
    THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(filter, `
      #if NUM_SPOT_LIGHT_SHADOWS >= 4
        vec2 texel = 1.0 / shadowMapSize;
        float blockers = 0.0, gap = 0.0;
        for (int j=0; j<4; j++) {
          vec2 offset = vec2((j%2 == 0) ? -1.0 : 1.0, j<2 ? -1.0 : 1.0);
          float depth = unpackRGBAToDepth(texture2D(shadowMap, shadowCoord.xy + texel * offset * 2.0));
          float delta = max(0.0, shadowCoord.z - depth);
          blockers += step(.00001, delta);
          gap += delta;
        }
        if (blockers == 0.0 && texture2DCompare(shadowMap,shadowCoord.xy,shadowCoord.z) > .99) return 1.0;
        float radius = 1.0 + min(5.0, shadowRadius * gap / max(1.0, blockers));
        shadow = 0.0;
        for (int j=0; j<12; j++) {
          float a = float(j)*2.399963;
          vec2 tap = vec2(cos(a),sin(a))*sqrt((float(j)+.5)/12.0);
          shadow += texture2DCompare(shadowMap, shadowCoord.xy + texel*radius*tap, shadowCoord.z);
        }
        shadow /= 12.0;
      #elif defined( SHADOWMAP_TYPE_PCF )`);
    const chunk = THREE.ShaderChunk.lights_fragment_begin;
    const start = chunk.indexOf('DirectionalLight directionalLight;');
    const end = chunk.indexOf('#pragma unroll_loop_end', start);
    const loop = chunk.slice(start, end)
      .replace('DirectionalLight directionalLight;', 'bool hwCascadeChosen = false;\n DirectionalLight directionalLight;')
      .replace('directionalLightShadow = directionalLightShadows[ i ];', `
        #if NUM_DIR_LIGHT_SHADOWS > 1
          // In kleinen Räumen sind die weiteren Kaskaden dunkel und kosten keinen Schattenpass.
          if (hwCascadeChosen || (directionalLights[1].color != vec3(0.) &&
            UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS - 1 &&
            any(greaterThan(abs(vDirectionalShadowCoord[ i ].xyz - vec3(.5)), vec3(.495))))) {
            directLight.color = vec3(0.);
            directLight.visible = false;
          } else {
            hwCascadeChosen = true;
            directLight.visible = directLight.color != vec3(0.);
          }
        #endif
        directionalLightShadow = directionalLightShadows[ i ];`);
    // Außerhalb eines Lichtkegels und im Vollschatten entfallen die BRDF-Rechnungen.
    THREE.ShaderChunk.lights_fragment_begin = (chunk.slice(0,start) + loop + chunk.slice(end))
      .replaceAll('RE_Direct( directLight,', `
        #if NUM_SPOT_LIGHT_SHADOWS >= 4
          if (directLight.color != vec3(0.))
        #endif
        RE_Direct( directLight,`)
      // Freie Punktlichtplätze überspringen, bevor Abstand und BRDF berechnet werden.
      .replace(/getPointLightInfo\( pointLight,[\s\S]*?RE_Direct\( directLight,[^;]+;/, `
        #if NUM_DIR_LIGHT_SHADOWS >= 3
          if (pointLight.color != vec3(0.)) {
        #endif
        $&
        #if NUM_DIR_LIGHT_SHADOWS >= 3
          }
        #endif`);
  }
  const lights = [sun];
  for (let i = 1; i < 3; i++) {
    const l = new THREE.DirectionalLight(0xffffff, 0);
    scene.add(l, l.target); lights.push(l);
  }
  return lights;
}

function shadowSize(light, size) {
  const s = light.shadow;
  if (s.mapSize.x === size) return;
  s.map?.dispose(); s.map = null; s.mapSize.set(size,size);
}
export function shadowQuality(world) {
  const ultra = world.quality === 'ultra', hi = ultra || world.quality === 'high', low = world.quality === 'low';
  const spots = ultra ? 4 : 2;
  const style = world.def?.style;
  if (style && world.hemi) world.hemi.groundColor.setHex(
    { bedroom: 0xcbb9a2, basement: 0x8d8b86, workshop: 0x8a7a6c }[style] ?? 0x8e98a4);
  const ceilingScale = hi && world.def?.h <= 3.6 && { bedroom: .8, basement: 1, workshop: 1.25 }[style];
  world.ceilingSpecs = ceilingScale ? (world.facilityLights || [])
    .filter(l => l.kind === 'room' && !l.aim && (l.shadow || l.intensity > 1) && l.pos[1] >= world.def.h - 1.1)
    .map(l => ({ kind: 'room', ceilingHalo: true, pos: [l.pos[0], world.def.h - .42, l.pos[2]], color: l.color,
      intensity: l.intensity * ceilingScale, dist: l.dist })) : [];
  world.monitorSpec = ceilingScale ? monitorLightSpec(world) : null;
  // Drei Deckenhöfe und der Monitor teilen an allen Standorten dasselbe Shaderlayout.
  world.accentCount = hi ? 4 : 0;
  if (world.roomLights.filter(l => l.isSpotLight).length !== spots) {
    for (const l of world.roomLights) {
      l.removeFromParent(); l.target?.removeFromParent(); l.dispose();
    }
    world.roomLights = createLamps(world.scene, spots + 5, spots);
    world.shadowOrder = null; world.shadowCursor = 0;
  }
  const total = spots + 5 + world.accentCount;
  while (world.roomLights.length > total) {
    const light = world.roomLights.pop();
    light.removeFromParent(); light.dispose();
  }
  if (world.roomLights.length < total) world.roomLights.push(...createLamps(world.scene, total - world.roomLights.length, 0));
  const big = world.def?.tier >= 3 && !world.empire;
  world.suns.forEach((light, i) => {
    light.castShadow = !low && i < (hi ? 3 : 2);
    light.shadow.autoUpdate = false;
    shadowSize(light, light.castShadow && (i === 0 || big) ? (ultra ? 4096 : hi ? 2048 : 1024) : 1);
    light.shadow.radius = ultra ? 150 : 1;
    light.shadow.needsUpdate = light.castShadow && !light.shadow.map;
    light.shadow.bias = -0.00015; light.shadow.normalBias = 0.008;
    if (i) light.intensity = 0;
  });
  world.roomLights.slice(0,spots).forEach((light,i) => {
    light.castShadow = !low && i < (hi ? spots : 1);
    light.shadow.autoUpdate = false;
    if (!ultra) shadowSize(light, light.castShadow ? (hi ? 1024 : 512) : 1);
    light.shadow.radius = ultra ? 480 : 1;
    light.shadow.camera.near = 0.08; light.shadow.bias = -0.0003; light.shadow.normalBias = 0.006;
    light.shadow.needsUpdate = light.castShadow;
  });
  world.shadowDirty = true;
}

// Die äußere Karte umfasst den Standort, die inneren folgen dem Spieler in der Lichtebene.
export function updateShadows(w, allow = true) {
  const sun = w.sun, d = w.def, big = d.tier >= 3 && !w.empire, count = w.quality === 'medium' ? 2 : 3;
  if (w.quality === 'low') return;
  const full = w.empire ? w.empireShadowSpan : w.shadowSpan;
  dir.subVectors(sun.position, sun.target.position).normalize();
  right.crossVectors(axis,dir).normalize(); up.crossVectors(dir,right);
  const x = w.camera.position.x, z = w.camera.position.z;
  const moved = Math.abs(x-(w.shadowX ?? Infinity)) + Math.abs(z-(w.shadowZ ?? Infinity)) > 0.32;
  // Sonne, Türen und bewegliche Geräte folgen höchstens zehnmal pro Sekunde.
  const lastDir = w.shadowDirection ||= new THREE.Vector3();
  const actors = w.entries?.size || w.people?.children.length || w.papaGroup?.children.length || w.placing || w.shadowMotion;
  const changed = moved || actors || lastDir.distanceToSquared(dir) > 1e-12;
  const due = w.shadowDirty || (changed && w.t-(w.lastShadow ?? -1) >= (moved ? 0.10 : 0.36));
  // updateDaylight setzt die Hauptsonne jedes Bild auf die Raummitte. Kamera und Karte zusammen bewegen.
  for (let i=0; i<count; i++) {
    const l = w.suns[i];
    if (i && !big) { l.intensity = 0; continue; }
    const last = i === count-1, span = big && !last ? (i === 0 ? 6 : 16) : full;
    if (big && !last) pos.set(x, w.camera.position.y, z);
    else pos.set(d.w/2, 0, d.d/2);
    const step = span*2/l.shadow.mapSize.x;
    const rx = pos.dot(right), uy = pos.dot(up);
    pos.addScaledVector(right, Math.round(rx/step)*step-rx).addScaledVector(up, Math.round(uy/step)*step-uy);
    l.target.position.copy(pos); l.position.copy(pos).addScaledVector(dir, full*2+4);
    l.color.copy(sun.color); l.intensity = sun.intensity;
    const cam = l.shadow.camera;
    if (cam.right !== span || cam.far !== full*4+10) {
      Object.assign(cam,{ left:-span, right:span, top:span, bottom:-span, near:0.1, far:full*4+10 }); cam.updateProjectionMatrix();
    }
    if (w.quality === 'ultra' && sun.intensity <= .0001 && l.shadow.map) l.userData.refresh = false;
    else if (due) l.userData.refresh = true;
  }
  if (due) {
    for (const l of w.roomLights) if (l.castShadow && (l.intensity || !l.shadow.map)) l.userData.refresh = true;
    w.shadowDirty = false; w.lastShadow = w.t; w.shadowX = x; w.shadowZ = z;
    lastDir.copy(dir); w.shadowMotion = false;
  }
  // Auch nach einem Standortwechsel nur eine Karte pro Bild füllen.
  const order = w.shadowOrder ||= [sun,w.roomLights[0],w.suns[1],w.roomLights[1],w.suns[2]];
  if (w.quality === 'ultra' && order.length === 5) order.push(w.roomLights[2],w.roomLights[3]);
  for (const l of order) {
    if (!l.castShadow) continue;
    if (l.shadow.needsUpdate) l.userData.refresh = true;
    l.shadow.needsUpdate = false;
  }
  return allow && nextShadow(w);
}

export function nextShadow(w) {
  const order = w.shadowOrder;
  if (!order || w.quality === 'low') return false;
  for (let n=0; n<order.length; n++) {
    const i = ((w.shadowCursor || 0) + n) % order.length, l = order[i];
    if (!l.castShadow || !l.userData.refresh) continue;
    l.shadow.needsUpdate = true; l.userData.refresh = false;
    w.shadowCursor = (i+1) % order.length; return true;
  }
  return false;
}

// Die Zahl der Lichtplätze bleibt beim Wechsel auf der Haustreppe konstant.
export function createLamps(scene, count, spots = 2) {
  return Array.from({ length: count }, (_,i) => {
    const l = i < spots ? new THREE.SpotLight(0xffffff,0,1,1.35,0.52,1.6) : new THREE.PointLight(0xffffff,0,1,1.6);
    scene.add(l); if (l.isSpotLight) scene.add(l.target); return l;
  });
}
export function assignLamps(w) {
  const all = w.facilityLights, p = w.camera.position;
  const distance = l => (l.pos[0]-p.x)**2 + (l.pos[2]-p.z)**2;
  const ultra = w.quality === 'ultra', count = ultra ? 4 : 2;
  const overhead = l => l.shadow || (ultra && l.kind === 'room' && l.pos[1] >= w.def.h-1.1 && l.intensity>1);
  const candidates = all.filter(overhead);
  const mains = candidates.sort((a,b)=>distance(a)-distance(b)).slice(0,count);
  const rest = all.filter(l=>!mains.includes(l)).sort((a,b)=>distance(a)-distance(b));
  const slots = w.roomLights.slice(0,count).map(l => mains.includes(l.userData.spec) ? l.userData.spec : null);
  const free = mains.filter(spec => !slots.includes(spec));
  const nearest = ultra ? slots.map(spec => spec || free.shift()) : Array.from({length:count},(_,i)=>mains[i]);
  const baseCount = w.roomLights.length - (w.accentCount || 0);
  const specs = w.lightSpecs = [...nearest, ...rest.slice(0,baseCount-count)];
  w.trackLamps = all.length > baseCount || candidates.length > count;
  if (w.accentCount) {
    specs.length = baseCount;
    const ceilingCount = 3;
    specs.push(...w.ceilingSpecs.sort((a,b) => distance(a)-distance(b)).slice(0,ceilingCount));
    if (w.monitorSpec) specs.push(w.monitorSpec);
    if (w.ceilingSpecs.length > ceilingCount) w.trackLamps = true;
  }
  w.roomLights.forEach((l,i) => {
    const spec = specs[i];
    l.intensity = l.userData.output = (spec?.intensity || 0) * (ultra && spec?.shadow && !l.isSpotLight ? .42 : 1);
    if (ultra && l.isSpotLight) shadowSize(l,spec ? 2048 : 1);
    if (!spec) { delete l.userData.spec; return; }
    l.position.set(...spec.pos); l.color.set(spec.color); l.distance = spec.dist;
    if (l.isSpotLight) {
      l.angle = spec.angle ?? (ultra && !spec.aim ? .88 : 1.35);
      l.penumbra = ultra ? .66 : .52;
      l.target.position.copy(l.position); l.target.position.y -= 1;
      if (spec.aim) l.target.position.set(...spec.aim);
      if (l.userData.spec !== spec) l.shadow.needsUpdate = l.castShadow;
      l.userData.spec = spec;
    }
  });
  w.lampX = p.x; w.lampZ = p.z; w.shadowDirty = true;
}

// Blicknahe Geräte werfen Detailschatten. Dahinter reicht das größte undurchsichtige Gehäuseteil.
const forward = new THREE.Vector3(), delta = new THREE.Vector3(), size = new THREE.Vector3();
export function deviceShadows(w) {
  if (w.quality === 'low') return;
  w.camera.getWorldDirection(forward);
  for (const e of (w.farm?.details || w.entries).values()) {
    const lod = e.group;
    if (!lod.isLOD) continue;
    delta.subVectors(lod.position,w.camera.position);
    if (delta.lengthSq() > lod.levels[1].distance**2) continue;
    const detail = delta.lengthSq() < 1.65**2 && delta.dot(forward) > 0;
    if (!e.casters) {
      e.casters = [];
      let best = -1;
      lod.levels[0].object.traverse(o => {
        if (!o.isMesh || !o.castShadow) return;
        e.casters.push(o);
        const geo = o.geometry; if (!geo.boundingBox) geo.computeBoundingBox();
        geo.boundingBox.getSize(size);
        const volume = size.x*size.y*size.z;
        if (volume > best) { best = volume; e.shellCaster = o; }
      });
    }
    if (e.shadowDetail === detail) continue;
    for (const o of e.casters) o.castShadow = detail || o === e.shellCaster;
    e.shadowDetail = detail;
  }
}
