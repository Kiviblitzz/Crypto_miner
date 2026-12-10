import * as THREE from 'three';

const pos = new THREE.Vector3(), dir = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
const axis = new THREE.Vector3(0, 1, 0);

// Verschachtelte, am Licht-Texel eingerastete Karten. Jedes Fragment erhält das Sonnenlicht genau einmal.
// Der gemeinsame Chunk erreicht auch neue GLBs und die eigene Material-Erweiterung der Fernstufen.
export function setupSun(scene, sun) {
  const marker = 'bool hwCascadeChosen';
  if (!THREE.ShaderChunk.lights_fragment_begin.includes(marker)) {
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
          } else {
            hwCascadeChosen = true;
          }
        #endif
        directionalLightShadow = directionalLightShadows[ i ];`);
    THREE.ShaderChunk.lights_fragment_begin = chunk.slice(0,start) + loop + chunk.slice(end);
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
  const hi = world.quality === 'high', low = world.quality === 'low';
  const big = world.def?.tier >= 3 && !world.empire;
  world.suns.forEach((light, i) => {
    light.castShadow = !low && i < (hi ? 3 : 2);
    light.shadow.autoUpdate = false;
    shadowSize(light, light.castShadow && (i === 0 || big) ? (hi ? 2048 : 1024) : 1);
    light.shadow.needsUpdate = light.castShadow && !light.shadow.map;
    light.shadow.bias = -0.00015; light.shadow.normalBias = 0.008;
    if (i) light.intensity = 0;
  });
  world.roomLights.slice(0,2).forEach((light,i) => {
    light.castShadow = !low && i < (hi ? 2 : 1);
    light.shadow.autoUpdate = false;
    shadowSize(light, light.castShadow ? (hi ? 1024 : 512) : 1);
    light.shadow.camera.near = 0.08; light.shadow.bias = -0.0003; light.shadow.normalBias = 0.006;
    light.shadow.needsUpdate = light.castShadow;
  });
  world.shadowReset = world.shadowDirty = true;
}

// Die äußere Karte umfasst den Standort, die inneren folgen dem Spieler in der Lichtebene.
export function updateShadows(w) {
  const sun = w.sun, d = w.def, big = d.tier >= 3 && !w.empire, count = w.quality === 'high' ? 3 : 2;
  if (w.quality === 'low') return;
  const full = w.empire ? w.empireShadowSpan : w.shadowSpan;
  dir.subVectors(sun.position, sun.target.position).normalize();
  right.crossVectors(axis,dir).normalize(); up.crossVectors(dir,right);
  const x = w.camera.position.x, z = w.camera.position.z;
  const moved = Math.abs(x-(w.shadowX ?? Infinity)) + Math.abs(z-(w.shadowZ ?? Infinity)) > 0.32;
  // Sonne, Türen und bewegliche Geräte folgen höchstens zehnmal pro Sekunde.
  const due = w.shadowDirty || w.t-(w.lastShadow ?? -1) >= (moved ? 0.10 : 0.36);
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
    if (due) l.userData.refresh = true;
  }
  if (due) {
    for (const l of w.roomLights.slice(0,2)) if (l.castShadow && (l.intensity || !l.shadow.map)) l.userData.refresh = true;
    w.shadowDirty = false; w.lastShadow = w.t; w.shadowX = x; w.shadowZ = z;
  }
  // Bei Standortwechsel alle neuen Karten füllen. Laufende Aktualisierungen auf die Bilder verteilen.
  const order = w.shadowOrder ||= [sun,w.roomLights[0],w.suns[1],w.roomLights[1],w.suns[2]];
  let next = w.shadowCursor || 0;
  for (let n=0; n<order.length; n++) {
    const l = order[next]; next = (next+1)%order.length;
    if (!l.castShadow || !l.userData.refresh) continue;
    l.shadow.needsUpdate = true; l.userData.refresh = false;
    if (!w.shadowReset) break;
  }
  w.shadowCursor = next; w.shadowReset = false;
}

// Zwei feste Spotplätze und fünf Fülllichter (drei Raumplätze plus die vier Hauslampen).
export function createLamps(scene, count) {
  return Array.from({ length: count }, (_,i) => {
    const l = i < 2 ? new THREE.SpotLight(0xffffff,0,1,1.35,0.52,1.6) : new THREE.PointLight(0xffffff,0,1,1.6);
    scene.add(l); if (l.isSpotLight) scene.add(l.target); return l;
  });
}
export function assignLamps(w) {
  const all = w.facilityLights, p = w.camera.position;
  const distance = l => (l.pos[0]-p.x)**2 + (l.pos[2]-p.z)**2;
  const mains = all.filter(l=>l.shadow).sort((a,b)=>distance(a)-distance(b)).slice(0,2);
  const rest = all.filter(l=>!mains.includes(l)).sort((a,b)=>distance(a)-distance(b));
  const specs = w.lightSpecs = [mains[0], mains[1], ...rest.slice(0,w.roomLights.length-2)];
  w.roomLights.forEach((l,i) => {
    const spec = specs[i]; l.intensity = spec?.intensity || 0;
    if (!spec) return;
    l.position.set(...spec.pos); l.color.set(spec.color); l.distance = spec.dist;
    if (l.isSpotLight) {
      l.angle = spec.angle ?? 1.35;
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
  for (const e of w.entries.values()) {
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
