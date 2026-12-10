import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PLACEABLE } from '../data/hardware.js';
import { mat } from './materials.js';

const animationen = new WeakMap(), varianten = new Map(), kapseln = new Map();
const frustum = new THREE.Frustum(), sichtMatrix = new THREE.Matrix4();
const figurKugel = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 1.2);
const sichtKugel = new THREE.Sphere(), kameraPos = new THREE.Vector3(), richtung = new THREE.Vector3();
const treffGeo = new THREE.BoxGeometry(.56, 1.8, .46);
const treffMat = new THREE.MeshBasicMaterial({ visible: false });

export function figurClip({ work, speed = 0, wave, low }) {
  if (!low && wave) return 'wave';
  if (!low && speed > 0) return 'walk';
  return work ? 'work' : 'idle';
}

export function figurVariante(vest, skin, hair) {
  return `${vest}|${skin}|${hair}`;
}

export function figurImBild(dist2, imFrustum) {
  return dist2 < 25 ** 2 && imFrustum;
}

export function makePerson(model, clips, vest, hat, skin, hair) {
  const phase = Math.random() * 6, speed = 1.1 + Math.random() * .4;
  const p = model ? new THREE.Group() : kapselFigur(vest, hat, skin, hair);
  Object.assign(p.userData, { phase, target: null, wait: 0, speed });
  if (!model) return p;

  p.userData.asset = 'person';
  p.add(model);
  model.getObjectByName('helm').visible = hat;
  const frisur = model.getObjectByName('haare');
  frisur.visible = !hat;
  model.getObjectByName('weste').visible = vest !== false;
  const falten = model.getObjectByName('hautfalten');
  if (falten) falten.visible = false;
  const key = figurVariante(vest, skin, hair);
  if (!varianten.has(key)) varianten.set(key, { refs: 0, materialien: new Map() });
  const variante = varianten.get(key);
  variante.refs++;
  const farben = { figur_haut: skin, figur_weste: vest };
  const faerben = (material, haar) => {
    const farbe = haar ? hair : farben[material.name];
    if (farbe == null || farbe === false) return material;
    if (!variante.materialien.has(material)) {
      const m = material.clone();
      m.color.setHex(farbe);
      variante.materialien.set(material, m);
    }
    return variante.materialien.get(material);
  };
  const skelette = new Set();
  model.traverse(o => {
    if (!o.isMesh) return;
    const haar = o === frisur || o.parent === frisur;
    o.material = Array.isArray(o.material) ? o.material.map(m => faerben(m, haar)) : faerben(o.material, haar);
    o.castShadow = o !== falten;
    if (o.isSkinnedMesh) {
      skelette.add(o.skeleton);
      // Die Schranke umfasst auch ausgestreckte Arme beim Winken.
      o.boundingSphere = figurKugel;
    }
  });
  if (falten) falten.material = mat('npcHautfalte', { color: 0x9e765e, roughness: .64 });
  const mixer = new THREE.AnimationMixer(model), actions = new Map();
  for (const clip of clips) actions.set(clip.name, mixer.clipAction(clip));
  const wave = actions.get('wave');
  if (wave) {
    wave.setLoop(THREE.LoopOnce, 1);
    wave.clampWhenFinished = true;
  }
  const anim = { model, mixer, actions, skelette, key, falten, phase: phase / 6, begruessung: '' };
  const stand = actions.get('idle');
  if (stand) {
    anim.action = stand.play();
    stand.time = anim.phase * stand.getClip().duration;
    mixer.update(0);
  }
  mixer.addEventListener('finished', e => {
    if (e.action === wave) anim.begruessung = 'fertig';
  });
  animationen.set(p, anim);
  return p;
}

export function begruessePerson(p) {
  const anim = animationen.get(p);
  if (anim?.actions.has('wave') && !anim.begruessung) anim.begruessung = 'bereit';
}

function animierePerson(p, anim, dt, speed, low) {
  p.getWorldPosition(sichtKugel.center).add(figurKugel.center);
  sichtKugel.radius = figurKugel.radius;
  const dist2 = sichtKugel.center.distanceToSquared(kameraPos);
  if (!figurImBild(dist2, frustum.intersectsSphere(sichtKugel))) return;
  if (low !== anim.low) {
    anim.low = low;
    for (const name of ['idle', 'work']) anim.actions.get(name)?.setEffectiveTimeScale(low ? .5 : 1);
    if (low) {
      anim.actions.get('walk')?.stop();
      anim.actions.get('wave')?.stop();
      if (anim.begruessung === 'laeuft') anim.begruessung = 'fertig';
      if (!anim.action?.isScheduled()) anim.action = null;
    }
  }
  const wave = anim.begruessung === 'bereit' || anim.begruessung === 'laeuft';
  const name = figurClip({ work: p.userData.work, speed, wave, low });
  const action = anim.actions.get(name);
  if (action && action !== anim.action) {
    const vorher = anim.action;
    action.reset().play();
    if (name === 'wave') anim.begruessung = 'laeuft';
    else action.time = anim.phase * action.getClip().duration;
    if (vorher) action.crossFadeFrom(vorher, .25, false);
    anim.action = action;
  }
  // Ein Schrittzyklus bei 1,3 m/s dauert im Modell eine Sekunde.
  if (name === 'walk') action?.setEffectiveTimeScale(speed / 1.3);
  anim.mixer.update(dt);
}

function disposePerson(p) {
  p.removeFromParent();
  const anim = animationen.get(p);
  if (!anim) {
    p.traverse(o => {
      if (o.geometry && o.geometry !== treffGeo && !o.geometry.userData.shared) o.geometry.dispose();
    });
    return;
  }
  anim.mixer.stopAllAction();
  anim.mixer.uncacheRoot(anim.model);
  for (const s of anim.skelette) s.dispose();
  const variante = varianten.get(anim.key);
  if (--variante.refs === 0) {
    for (const m of variante.materialien.values()) m.dispose();
    varianten.delete(anim.key);
  }
  animationen.delete(p);
}

export function disposePeople(people) {
  people.removeFromParent();
  for (const p of [...people.children]) disposePerson(p);
}

function talkHit(p, who) {
  const m = new THREE.Mesh(treffGeo, treffMat);
  m.position.y = .9;
  m.userData.prop = { action: 'talk', who, label: 'talk:' + who + ':' + p.id, hint: '', npc: p };
  p.add(m);
  p.userData.hit = m;
}

export function updatePeople(w, dt) {
  const detail = w.quality === 'high' || w.quality === 'ultra';
  w.vm?.setDetail(detail);
  if (!w.people) return;
  const s = w.game.s, hr = (s.frac ?? .5) * 24;
  const nacht = hr >= 20 || hr < 7, papaWartet = ['panic', 'proud'].includes(w.game.papaSt?.());
  const low = w.quality === 'low' || document.body.classList.contains('lowfx');
  w.camera.updateMatrixWorld();
  kameraPos.setFromMatrixPosition(w.camera.matrixWorld);
  frustum.setFromProjectionMatrix(sichtMatrix.multiplyMatrices(w.camera.projectionMatrix, w.camera.matrixWorldInverse));
  for (const p of w.people.children) {
    const who = p.userData.hit?.userData.prop?.who;
    if (who === 'papa' || who === 'opa' || who === 'deniz') p.visible = !nacht || (who === 'papa' && papaWartet);
    if (p.userData.static && who && p.userData.moveUid !== w.placing?.moveUid) syncArbeitsplatz(w, p);
    const speed = bewegePerson(w, p, dt);
    const anim = animationen.get(p);
    if (anim) {
      if (anim.falten) anim.falten.visible = who === 'opa' && detail;
      if (!p.visible || !w.people.visible) continue;
      if (!low && p.position.distanceToSquared(w.player.pos) < 2.5 ** 2) begruessePerson(p);
      animierePerson(p, anim, dt, speed, low);
    } else bewegeKapsel(p.userData, w.t, dt, speed);
  }
}

function bewegePerson(w, p, dt) {
  const u = p.userData;
  if (u.static) return 0;
  if (!u.target || u.wait > 0) {
    u.wait -= dt;
    if (u.wait <= 0 && !u.target) u.target = w.randomFloorPoint();
    if (!u.target || u.wait > 0) return 0;
  }
  if (!w.game.s.speed) return 0;
  richtung.subVectors(u.target, p.position);
  richtung.y = 0;
  const dist = richtung.length();
  if (dist < .1) {
    u.target = null; u.wait = 1.5 + Math.random() * 4;
    return 0;
  }
  richtung.multiplyScalar(1 / dist);
  const strecke = Math.min(dist, u.speed * dt);
  const x = p.position.x + richtung.x * strecke, z = p.position.z + richtung.z * strecke;
  if (!w.personSpace(x, z)) {
    u.target = null; u.wait = .25;
    return 0;
  }
  p.position.set(x, 0, z);
  p.rotation.y = Math.atan2(richtung.x, richtung.z);
  return dt > 0 ? strecke / dt : 0;
}

function bewegeKapsel(u, t, dt, speed) {
  if (u.static && u.work) {
    u.armR.rotation.x = -.9 + Math.sin(t * 3) * .25;
    u.armL.rotation.x = -.7 + Math.cos(t * 2.3) * .1;
  } else if (speed > 0) {
    u.phase += dt * speed * 6;
    const sw = Math.sin(u.phase) * .55;
    u.legL.rotation.x = sw; u.legR.rotation.x = -sw;
    u.armL.rotation.x = -sw * .8; u.armR.rotation.x = sw * .8;
  } else {
    const k = Math.sin(t * 2 + u.phase) * .05;
    u.armR.rotation.x = -k; u.armL.rotation.x = k;
    u.legL.rotation.x = u.legR.rotation.x = 0;
  }
}

function syncArbeitsplatz(w, p) {
  const { x, z } = p.position, ry = p.rotation.y;
  const fx = Math.sin(ry), fz = Math.cos(ry);
  const davor = (x0, x1, z0, z1) => {
    const dx = THREE.MathUtils.clamp(x, x0, x1) - x;
    const dz = THREE.MathUtils.clamp(z, z0, z1) - z;
    const dist2 = dx * dx + dz * dz, vor = fx * dx + fz * dz;
    return dist2 <= .8 ** 2 && vor > 0 && vor * vor >= .25 * dist2;
  };
  const moveUid = w.placing?.moveUid;
  p.userData.moveUid = moveUid;
  p.userData.work = !!w.room?.props?.some(({ action, c, s }) => action === 'techs' &&
    davor(c[0] - s[0] / 2, c[0] + s[0] / 2, c[2] - s[2] / 2, c[2] + s[2] / 2)) ||
    !!w.game.facObjects?.(w.facId).some(o => {
      if (o.uid === moveUid || PLACEABLE[o.type]?.kind !== 'rig') return false;
      const { x0, x1, z0, z1 } = w.rectOf(o);
      return davor(x0, x1, z0, z1);
    });
}

export function syncPeople(w) {
  const s = w.game.s;
  if (!w.people) { w.people = new THREE.Group(); w.scene.add(w.people); }
  const tier = w.def.tier;
  let want = 0;
  if (tier >= 2 && s.flags.gmbh) want = 1;
  if (tier >= 3) want += Math.min(2, s.staff?.list?.length || 0); // Personal (Elektrik, Handel) läuft durch die Halle
  if (tier === 2) want = Math.max(want, 1); // Deniz hilft in der Werkstatt mit (früher erst, wenn der Laden gerettet oder verloren war)
  // Familie: Papa in der Werkstatt, Opa im Keller (nach dem Starkstrom)
  const fam = [];
  if (tier === 2) fam.push(['papa', 0x7a5230, 0xd9a983, 1.4, 0.95, Math.PI]);
  if (tier === 1 && (s.fac.keller?.power || 0) > 0) fam.push(['opa', 0x5b6b4a, 0xc99773, 4.2, 0.75, 0]);
  for (const [key, vest, skin, x, z, ry] of fam) {
    let p = w.people.userData[key];
    if (!p) {
      p = w.makePerson(vest, false, skin, 0xbfbfbf); p.userData.static = true;
      p.position.set(x, 0, z); p.rotation.y = ry; w.people.userData[key] = p; w.people.add(p);
      talkHit(p, key);
    }
    syncArbeitsplatz(w, p);
  }
  want += fam.length;
  if (w.people.userData.me) want += 1;
  while (w.people.children.length > want) { const ch = w.people.children; let i = ch.length - 1; while (i >= 0 && ch[i].userData.static) i--; if (i < 0) break; disposePerson(ch[i]); }
  while (w.people.children.length < want) {
    const first = !w.people.children.some((c) => !c.userData.static);
    const spawn = first && tier === 2 ? w.player.pos : null;
    let pt;
    if (spawn) {
      const { x, z } = spawn, { x: dx, z: dz } = w.player.forward();
      const safe = p => {
        const px = p.x - x, pz = p.z - z, len = Math.hypot(px, pz);
        return len >= 2.5 && (dx * px + dz * pz) / len < .8;
      };
      for (const [px, pz] of [[6.5, 4.6], [8.2, 5.2], [4.5, 6.5], [2, 6]]) {
        if (!w.personSpace(px, pz)) continue;
        pt = new THREE.Vector3(px, 0, pz);
        if (safe(pt)) break;
        pt = null;
      }
      for (let i = 0; !pt && i < 12; i++) {
        const q = w.randomFloorPoint();
        if (q && safe(q)) pt = q;
      }
    } else pt = w.randomFloorPoint();
    if (!pt) break;
    const p = first ? w.makePerson(0x2e6fd6, false, 0xc89a72) : w.makePerson(0xff8a00, tier >= 3);
    talkHit(p, first ? 'deniz' : 'tech');
    if (spawn) {
      p.rotation.y = Math.atan2(spawn.x - pt.x, spawn.z - pt.z);
      p.userData.wait = 4;
    }
    p.position.copy(pt); w.people.add(p);
  }
}

// Figur: Kapsel-Gliedmaßen mit Gelenken, Schuhe, Gesicht (Augen, Nase, Ohren), Haare oder Helm
function kapselFigur(vest, hat, skin, hair) {
  const g = new THREE.Group();
  const cap = (r, len, seg = 12) => { const k = `cap${r}|${len}`; if (!kapseln.has(k)) { const geo = new THREE.CapsuleGeometry(r, len, 4, seg); geo.translate(0, -len / 2 - r * 0.6, 0); geo.userData.shared = true; kapseln.set(k, geo); } return kapseln.get(k); };
  const mk = (geo, m, parent, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; parent.add(o); return o; };
  const pants = mat('npcPants', { color: 0x2b3446, roughness: 0.9 }), skinM = mat('npcSkin' + skin, { color: skin, roughness: 0.65 });
  const shirt = mat('npcShirt', { color: 0x3c4250, roughness: 0.85 }), shoe = mat('npcShoe', { color: 0x1d1f24, roughness: 0.6 }), dark = mat('npcEye', { color: 0x15171c, roughness: 0.2 });
  const hairM = mat('npcHair' + hair, { color: hair, roughness: 0.9 });
  const sph = (r) => new THREE.SphereGeometry(r, 16, 12);
  // Beine mit Hüftgelenk (Pivot oben)
  const leg = (x) => { const l = new THREE.Group(); l.position.set(x, 0.86, 0); g.add(l); mk(cap(0.066, 0.62), pants, l, 0, 0, 0); const sh = mk(new RoundedBoxGeometry(0.11, 0.07, 0.24, 3, 0.03), shoe, l, 0, -0.82, 0.035); sh.castShadow = true; return l; };
  const legL = leg(-0.085), legR = leg(0.085);
  mk(new RoundedBoxGeometry(0.31, 0.14, 0.19, 3, 0.05), pants, g, 0, 0.9, 0);
  // Oberkörper (Kapsel, abgeflacht) + Warnwesten-Streifen
  const vestM = vest === false ? shirt : mat('npcVest' + vest, { color: vest, roughness: 0.6, emissive: vest, emissiveIntensity: 0.08 });
  mk(new THREE.CapsuleGeometry(0.16, 0.28, 6, 18), vestM, g, 0, 1.2, 0, 1.05, 1, 0.66);
  if (vest !== false) {
    const stripe = mat('npcStripe', { color: 0xdddddd, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.3 });
    for (const y of [1.08, 1.2]) mk(new THREE.CylinderGeometry(0.17, 0.17, 0.035, 22, 1, true), stripe, g, 0, y, 0, 1.05, 1, 0.68);
  }
  mk(new THREE.CylinderGeometry(0.045, 0.05, 0.08, 12), skinM, g, 0, 1.47, 0);
  // Arme mit Schultergelenk
  const arm = (x) => { const a = new THREE.Group(); a.position.set(x, 1.4, 0); g.add(a); mk(cap(0.052, 0.24), shirt, a, 0, 0.02, 0); mk(cap(0.043, 0.2), skinM, a, 0, -0.27, 0); mk(sph(0.048), skinM, a, 0, -0.58, 0.01, 0.85, 1.15, 0.7); return a; };
  const armL = arm(-0.22), armR = arm(0.22);
  // Kopf mit Gesicht
  const hy = 1.62;
  mk(sph(0.108), skinM, g, 0, hy, 0, 0.94, 1.08, 1);
  for (const s of [-1, 1]) { mk(sph(0.024), skinM, g, s * 0.1, hy, -0.005, 0.5, 1, 0.8); mk(sph(0.012), dark, g, s * 0.036, hy + 0.018, 0.094); mk(new THREE.BoxGeometry(0.032, 0.007, 0.01), hairM, g, s * 0.037, hy + 0.043, 0.096); }
  mk(sph(0.017), skinM, g, 0, hy - 0.008, 0.106, 0.8, 1, 1);
  mk(new THREE.BoxGeometry(0.036, 0.006, 0.006), mat('npcMouth', { color: 0x8a4a3a, roughness: 0.6 }), g, 0, hy - 0.048, 0.098);
  if (hat) {
    mk(new THREE.SphereGeometry(0.125, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('npcHat', { color: 0xffd400, roughness: 0.4 }), g, 0, hy + 0.02, 0);
    mk(new THREE.CylinderGeometry(0.135, 0.14, 0.012, 22), mat('npcHat', { color: 0xffd400, roughness: 0.4 }), g, 0, hy + 0.02, 0.02, 1, 1, 1.12);
    mk(new THREE.BoxGeometry(0.02, 0.06, 0.2), mat('npcHat', { color: 0xffd400, roughness: 0.4 }), g, 0, hy + 0.13, 0);
  } else {
    const hairMesh = mk(new THREE.SphereGeometry(0.116, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairM, g, 0, hy + 0.012, -0.008, 0.96, 1.05, 1.05);
    hairMesh.rotation.x = -0.25;
  }
  g.userData = { legL, legR, armL, armR };
  return g;
}
