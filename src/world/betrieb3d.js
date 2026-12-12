// Handgriffe, Strom und Luft im Raum. Der Spielstand gehört der Simulation.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PLACEABLE } from '../data/hardware.js';
import { needsCleaning } from '../sim/zustand.js';
import { T, num } from '../i18n/index.js';
import { dusty, M } from './materials.js';
import { LOD_U, lodMat, vcGeometry, updateRackLights } from './models.js';
import { kbd, keyLabel } from '../keys.js';

const hardware = kind => kind === 'rig' || kind === 'device' || kind === 'holder';
const FRONT_X = [0, -1, 0, 1], FRONT_Z = [1, 0, -1, 0];
const SURFACE = { bedroom: 'wood', basement: 'concrete', workshop: 'concrete', warehouse: 'concrete', datacenter: 'tile', fjord: 'concrete' };
const NO_SOURCES = [];
const TEMP_W = .54, TEMP_H = .20, MARKER_SIZE = .28;
const HEAT_COLORS = [[20, 43, 108, 255], [28, 185, 214, 64], [35, 255, 138, 31], [42, 255, 59, 31]];
const heatPosition = t => Math.max(0, Math.min(1, (t - HEAT_COLORS[0][0]) / (HEAT_COLORS.at(-1)[0] - HEAT_COLORS[0][0])));

export function holdAction(aim, o, circuits = []) {
  if (aim?.prop?.action === 'breaker') {
    const c = circuits.find(c => c.tripped);
    return c ? { kind: 'breaker', ck: c.i, seconds: 0.8, label: 'Schalter rein' } : null;
  }
  const kind = PLACEABLE[o?.type]?.kind;
  if (needsCleaning(o) && o.uid === aim?.uid)
    return { kind: 'clean', uid: o.uid, seconds: kind === 'holder' ? 2.5 : 1.2, label: 'Sauber machen' };
  return null;
}
export function holdProgress(elapsed, seconds) { return Math.min(1, Math.max(0, elapsed / seconds)); }

const WEIGHTS = { tower: 10, crate: 5, frame6: 9, frame8: 12, fan: 4, winvent: 6, indfan: 18 };
export function carryKg(o) {
  const d = PLACEABLE[o?.type];
  if (!d) return 0;
  let kg = WEIGHTS[o.type];
  if (kg) kg += (o.parts?.gpus?.length || 0) * 1.3;
  else if (d.kind === 'device' && !d.hydro) kg = 2 + (d.watt || 0) / 210;
  return kg && kg <= 25 ? kg : 0;
}
export function sourceState(a, off) {
  if (off || !a?.watt) return 'off';
  return a.st === 'fan' ? 'fanbad' : a.st === 'unstable' ? 'unstable' : a.dust > 0.5 ? 'dusty' : 'ok';
}
function sourceKind(d) {
  if (d.id === 'container' || d.id === 'robi') return d.id;
  if (d.kind === 'holder') return 'rack';
  if (d.kind === 'device') return 'asic';
  if (d.kind === 'cooling') return /fan|vent/.test(d.id) ? 'fan' : 'ac';
  return 'rig';
}
export function writeHeatPixels(field, pixels, ambient = 0) {
  let min = Infinity, max = -Infinity;
  for (let i = 0; i < field.length; ++i) {
    const t = ambient + field[i], j = i * 4;
    min = Math.min(min, t); max = Math.max(max, t);
    const k = t <= HEAT_COLORS[1][0] ? 0 : t <= HEAT_COLORS[2][0] ? 1 : 2;
    const a = HEAT_COLORS[k], b = HEAT_COLORS[k + 1];
    const f = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])));
    for (let c = 1; c <= 3; c++) pixels[j + c - 1] = Math.round(a[c] + (b[c] - a[c]) * f);
    pixels[j + 3] = 255;
  }
  return { min, max };
}

function shieldTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.beginPath(); g.arc(64, 64, 43, 0, Math.PI * 2);
  g.fillStyle = '#957342'; g.fill(); g.strokeStyle = '#302415'; g.lineWidth = 5; g.stroke();
  g.beginPath(); g.moveTo(64, 37); g.lineTo(85, 44); g.lineTo(83, 64);
  g.quadraticCurveTo(82, 81, 64, 92); g.quadraticCurveTo(46, 81, 45, 64);
  g.lineTo(43, 44); g.closePath();
  g.fillStyle = '#fff8ec'; g.fill(); g.stroke();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.userData.shared = true;
  return tex;
}

function floor(map, opacity) {
  const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const m = new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, toneMapped: false });
  return new THREE.Mesh(g, m);
}
function arrowGeometry() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    -.035, 0, .18, .035, 0, .18, -.035, 0, -.04, .035, 0, -.04,
    -.10, 0, -.04, .10, 0, -.04, 0, 0, -.21,
  ], 3));
  g.setIndex([0, 1, 2, 2, 1, 3, 4, 5, 6]); return g;
}
function instances(geo, mat, capacity) {
  const m = new THREE.InstancedMesh(geo, mat, capacity);
  m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return m;
}

const DUST = 0, SMOKE = 1, SPARK = 2, EXHAUST = 3, ROTOR = 4, LED = 5, LINT = 6;
const PARTICLES = 80, DISCS = 64;

// Ein Quad und ein Instanzpuffer für Flusen, Rauch, Funken und die Rotorschlieren.
class Betriebspartikel {
  constructor() {
    const geo = new THREE.PlaneGeometry(1, 1);
    this.style = new THREE.InstancedBufferAttribute(new Float32Array((PARTICLES + DISCS) * 3), 3);
    this.style.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('effect', this.style);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
      vertexShader: `attribute vec3 effect;
        varying vec3 vEffect; varying vec2 vPoint;
        void main() {
          vEffect = effect; vPoint = uv * 2. - 1.;
          vec4 p = modelViewMatrix * instanceMatrix[3];
          if (effect.x == 4. || effect.x == 6.) p = modelViewMatrix * instanceMatrix * vec4(position, 1.);
          else p.xy += position.xy * vec2(instanceMatrix[0].x, instanceMatrix[1].y);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `varying vec3 vEffect; varying vec2 vPoint;
        void main() {
          float r = length(vPoint), seed = vEffect.z;
          float edge = 1.-smoothstep(.10,1.,r);
          vec3 color = vec3(.50,.45,.36);
          if (vEffect.x < .5) {
            edge *= .45 + .55 * smoothstep(-.4,.8,cos(vPoint.x*7.+seed)*sin(vPoint.y*5.-seed));
          } else if (vEffect.x < 1.5) {
            color = vec3(.072,.066,.059);
            edge *= .68 + .32 * sin(vPoint.y*4.+cos(vPoint.x*6.+seed));
          } else if (vEffect.x < 2.5) color = mix(vec3(5.,.66,.08),vec3(7.,4.,.9),edge);
          else if (vEffect.x < 3.5) {
            float wave = vPoint.x + .26*sin(vPoint.y*5.5+seed);
            edge *= 1.-smoothstep(.06,.68,abs(wave));
            color = vec3(.67,.62,.56);
          }
          else if (vEffect.x > 5.5) {
            color = vec3(.54,.48,.39);
            float fibers = sin(vPoint.x*24.+3.*sin(vPoint.y*5.+seed));
            edge *= smoothstep(-.4,.75,fibers);
          } else if (vEffect.x > 4.5) {
            color = seed < .5 ? vec3(1.7,5.,2.8) : seed < 1.5 ? vec3(5.,2.8,.65) : vec3(6.,1.4,.85);
            edge = (1.-smoothstep(.05,.46,r)) + .16*(1.-smoothstep(.24,1.,r));
          } else {
            edge = smoothstep(.29,.44,r)*(1.-smoothstep(.83,1.,r));
            edge *= .72 + .28*cos(7.*atan(vPoint.y,vPoint.x+.00001)+r*5.);
            color = vec3(.11,.12,.13);
          }
          gl_FragColor = vec4(color, edge*vEffect.y);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = instances(geo, mat, PARTICLES + DISCS);
    this.mesh.name = 'Betriebspartikel'; this.mesh.visible = false;
    this.matrix = new THREE.Matrix4(); this.discMatrix = new THREE.Matrix4();
    this.slots = Array.from({ length: PARTICLES }, () => ({
      kind: 0, age: 0, life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, seed: 0,
    }));
    this.reset();
  }
  reset() { this.active = this.mesh.count = 0; this.mesh.visible = false; this.sequence = 0; }
  emit(kind, x, y, z, flowX = 0, flowZ = 0) {
    if (this.active === PARTICLES) return;
    const p = this.slots[this.active++], a = ++this.sequence * 2.399963, k = Math.sin(a * 2.7);
    const spread = kind === SPARK ? .34 : kind === DUST ? .19 : .046;
    p.kind = kind; p.age = 0; p.seed = a % 6.283;
    p.life = (kind === SPARK ? .34 : kind === SMOKE ? 1.65 : .64) * (1 + k * .16);
    p.x = x; p.y = y; p.z = z;
    p.vx = Math.cos(a) * spread + flowX; p.vz = Math.sin(a) * spread + flowZ;
    p.vy = kind === SPARK ? .43 + k * .18 : .23 + k * .12;
  }
  advance(dt) {
    const mesh = this.mesh, m = this.matrix;
    mesh.count = 0;
    for (let i = this.active - 1; i >= 0; i--) {
      const p = this.slots[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.slots[i] = this.slots[--this.active]; this.slots[this.active] = p;
        continue;
      }
      const k = p.age / p.life, spark = p.kind === SPARK, smoke = p.kind === SMOKE;
      const size = spark ? .008 : smoke ? .055 + .23 * k : p.kind === EXHAUST ? .035 + .095 * k : .021 + .042 * k;
      p.x += dt*p.vx; p.z += dt*p.vz; p.y += dt*p.vy;
      if (spark) p.vy -= dt * 2.6;
      const fade = Math.min(1, k * 7) * (1-k) ** 2;
      const opacity = p.kind === EXHAUST ? .095 : smoke ? .50 : .88;
      m.makeScale(size, spark ? size*2.7 : p.kind === EXHAUST ? size*1.6 : size, 1).setPosition(p.x,p.y,p.z);
      this.style.setXYZ(mesh.count,p.kind,opacity*fade,p.kind === EXHAUST ? p.seed+6*k : p.seed);
      mesh.setMatrixAt(mesh.count++,m);
    }
  }
  rotor(fan, speed) {
    const disc = fan.userData.disc, mesh = this.mesh;
    if (!disc || mesh.count >= this.active + DISCS) return;
    fan.updateWorldMatrix(true, false);
    this.discMatrix.makeScale(disc[0], disc[0], 1).setPosition(0, 0, disc[1]);
    this.matrix.multiplyMatrices(fan.matrixWorld, this.discMatrix);
    this.style.setXYZ(mesh.count, ROTOR, .48 * speed ** 2, 0);
    mesh.setMatrixAt(mesh.count++, this.matrix);
  }
  diode(pos, state, strength) {
    const mesh = this.mesh;
    if (mesh.count >= this.active + DISCS) return;
    this.matrix.makeScale(.014,.014,1).setPosition(pos);
    this.style.setXYZ(mesh.count, LED, strength, state);
    mesh.setMatrixAt(mesh.count++, this.matrix);
  }
  lint(pos, dust, seed) {
    const mesh = this.mesh;
    if (mesh.count >= this.active + DISCS) return;
    this.matrix.makeRotationX(-Math.PI/2);
    this.matrix.elements[0] = .029; this.matrix.elements[6] = -.016;
    this.matrix.setPosition(pos.x,pos.y+.0007,pos.z);
    this.style.setXYZ(mesh.count,LINT,Math.min(1,dust),seed);
    mesh.setMatrixAt(mesh.count++,this.matrix);
  }
  upload() {
    this.mesh.visible = this.mesh.count > 0;
    if (!this.mesh.visible) return;
    this.style.needsUpdate = this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// Eine Zeichenfläche für alle zwölf Zahlen. Die Schilder drehen sich im Shader zur Kamera.
function labels(count, map, width, height, atlas = false) {
  const geo = new THREE.PlaneGeometry(width, height);
  const mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
  mat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>',
      'vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0.,0.,0.,1.); mvPosition.xy += position.xy * instanceMatrix[0].x; gl_Position = projectionMatrix * mvPosition;');
    if (atlas) shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\n vMapUv.y = (vMapUv.y + float(' + (count - 1) + ' - gl_InstanceID)) / ' + count.toFixed(1) + ';');
  };
  mat.customProgramCacheKey = () => atlas ? 'betrieb-zahlen' : 'betrieb-vorfall';
  return instances(geo, mat, count);
}
function fallbackBox() {
  const root = new THREE.Group();
  function box(parent, name, size, pos, material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.name = name; mesh.position.set(...pos); parent.add(mesh); return mesh;
  }
  box(root, 'Kasten', [.50, .70, .10], [0, .35, .05], M.white());
  const main = new THREE.Group(); main.name = 'main'; root.add(main);
  main.position.set(-.148, .52, .12);
  box(main, 'Hauptschaltergehäuse', [.098, .097, .04], [0, 0, 0], M.white());
  box(main, 'Hauptschaltergriff', [.065, .026, .024], [0, .014, .03], M.black());
  for (let i = 0; i < 12; i++) {
    const row = new THREE.Group(); row.name = 'breaker_' + i; root.add(row);
    row.position.set((i - 5.5) * .035, .36, .12);
    box(row, 'lever_' + i, [.022, .052, .025], [0, 0, 0], M.black());
    box(row, 'led_' + i, [.019, .012, .008], [0, -.05, .01], M.ledGreen());
  }
  return root;
}

// Starre Teile zusammenfassen. Schalter werden nur beim Umschalten neu gebacken.
export function batchByMaterial(source, target) {
  for (const mesh of target.children) mesh.geometry.dispose();
  target.clear(); source.updateMatrixWorld(true);
  const groups = new Map();
  source.traverseVisible(node => {
    if (!node.isMesh) return;
    const g = node.geometry.index ? node.geometry.toNonIndexed() : node.geometry.clone();
    g.applyMatrix4(node.matrixWorld);
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    // GLTFLoader liefert pro glTF-Primitive ein Mesh mit einem Material.
    let list = groups.get(node.material);
    if (!list) groups.set(node.material, list = []);
    list.push(g);
  });
  for (const [material, list] of groups) {
    if (list.some(g => g.attributes.color)) for (const g of list) {
      const old = g.attributes.color, rgb = new Float32Array(g.attributes.position.count * 3);
      if (old) for (let i = 0; i < old.count; i++) {
        rgb[i*3] = old.getX(i); rgb[i*3+1] = old.getY(i); rgb[i*3+2] = old.getZ(i);
      }
      else rgb.fill(1);
      g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    }
    const mesh = new THREE.Mesh(mergeGeometries(list), material);
    target.add(mesh); for (const g of list) g.dispose();
  }
}

export class Weltbetrieb {
  constructor(w, boxModel) {
    this.w = w;
    // Beim Speichern bleibt der ursprüngliche Betriebsmodus erhalten. Nur die Versorgung ruht.
    const supply = w.game.circuitSupply.bind(w.game);
    w.game.circuitSupply = (o, circuit, shed) => w.placing?.carried === o ? 'Wird getragen' : supply(o, circuit, shed);
    this.root = new THREE.Group(); w.scene.add(this.root);
    this.box = new THREE.Group(); this.root.add(this.box);
    this.boxModel = boxModel || fallbackBox();
    this.mainGrip = this.boxModel.getObjectByName('main')?.getObjectByName('Hauptschaltergriff');
    this.mainY = this.mainGrip?.position.y;
    this.leuchten = []; this.hebel = []; this.schalter = [];
    for (let i = 0; i < 12; i++) {
      this.schalter.push(this.boxModel.getObjectByName('breaker_' + i));
      this.leuchten.push(this.boxModel.getObjectByName('led_' + i));
      this.hebel.push(this.boxModel.getObjectByName('lever_' + i));
    }
    this.boxPos = new THREE.Vector3(); this.forward = new THREE.Vector3(); this.up = new THREE.Vector3();
    this.pose = new THREE.Object3D(); this.point = new THREE.Vector3();
    this.markerMatrix = new THREE.Matrix4(); this.markerPoint = new THREE.Vector3();
    this.sources = []; this.nextSound = this.nextHeat = 0;
    this.arrow = arrowGeometry();
    this.boxGreen = new THREE.MeshBasicMaterial({ color: 0x3ddc84, toneMapped: false });
    this.boxRed = new THREE.MeshBasicMaterial({ color: 0xff4d4f, toneMapped: false });
    this.markers = labels(20, w.icons.warn, MARKER_SIZE, MARKER_SIZE); this.root.add(this.markers);
    this.particles = new Betriebspartikel();
    this.puff = this.particles.mesh; this.root.add(this.puff);
    this.collectEffects = this.deviceEffects.bind(this);
  }
  load() {
    const w = this.w;
    this.cancelHold(); this.nextHeat = 0; this.heatField = null;
    this.particles.reset();
    if (this.hotLights) this.hotLights.count = 0;
    if (this.heat) this.heat.visible = false;
    if (this.heatScale) this.heatScale.hidden = true;
    this.markers.count = 0;
    this.boxProp = w.room.props.find(p => p.action === 'breaker');
    this.box.visible = !!this.boxProp; this.boxBits = -1;
    if (this.boxProp) {
      const p = this.boxProp, scale = p.scale || 1;
      this.boxPos.fromArray(p.c);
      this.box.rotation.y = p.turn || 0; this.box.scale.setScalar(scale);
      this.box.position.copy(this.boxPos);
      this.box.translateZ(-.07 * scale); this.box.position.y -= .35 * scale;
      if (p.markPower && !this.powerSign) {
        this.powerSign = new THREE.Mesh(new THREE.PlaneGeometry(.23, .23),
          new THREE.MeshBasicMaterial({ map: w.icons.power, alphaTest: .5, toneMapped: false }));
        this.powerSign.position.set(0, .58, .145);
        this.boxModel.add(this.powerSign);
      }
    }
    if (this.powerSign) this.powerSign.visible = !!this.boxProp?.markPower;
    this.audio?.setRoom(w.def.style);
    this.syncBox(w.game.summary[w.facId]?.circuits || w.game.circuitList(w.facId));
    this.flickerUntil = 0;
  }
  syncBox(circuits) {
    if (!this.box.visible) return;
    const mainTrip = this.w.game.summary[this.w.facId]?.mainTrip;
    let bits = (circuits.length << 12) | (mainTrip ? 1 << 16 : 0);
    for (const c of circuits) if (c.tripped) bits |= 1 << c.i;
    if (bits === this.boxBits) return;
    this.boxBits = bits;
    if (this.mainGrip) this.mainGrip.position.y = this.mainY - (mainTrip ? .028 : 0);
    for (let i = 0; i < 12; i++) {
      const c = circuits[i], lever = this.hebel[i], led = this.leuchten[i];
      if (this.schalter[i]) this.schalter[i].visible = !!c;
      if (lever) {
        lever.userData.restX ??= lever.rotation.x;
        lever.rotation.x = lever.userData.restX + (c?.tripped ? 1.05 : 0);
      }
      if (led) led.traverse(n => { if (n.isMesh) n.material = c?.tripped ? this.boxRed : this.boxGreen; });
    }
    batchByMaterial(this.boxModel, this.box);
    // Kleine massive Beschläge dürfen eine Zeichnung teilen, Glas und Schaltsignale bleiben separat.
    const fittings = this.box.children.filter(m => m.material.isMeshStandardMaterial && !m.material.transparent
      && !m.material.map && !m.material.emissive.getHex());
    if (fittings.length > 1) {
      const geo = vcGeometry(fittings.map(m => [m.geometry, m.material]));
      for (const m of fittings) { m.removeFromParent(); m.geometry.dispose(); }
      this.box.add(new THREE.Mesh(geo, lodMat()));
    }
  }
  action(aim) {
    const w = this.w;
    return holdAction(aim, w.entries.get(aim?.uid)?.obj, w.game.summary[w.facId]?.circuits);
  }
  prompt(aim, html) {
    if (aim?.prop?.action === 'breaker' && !this.w.game.s.unlocked.includes(this.w.facId)) return 'Kasten verschlossen';
    const a = this.action(aim);
    if (a) html = kbd('use') + (a.kind === 'clean' ? 'Ansehen' : 'Kasten öffnen') + ' · ' + kbd('use') + ' halten: ' + a.label;
    if (!this.w.carry && carryKg(this.w.entries.get(aim?.uid)?.obj)) {
      const carry = ' · ' + kbd('carry') + ' Tragen', stats = html.indexOf('<div');
      html = stats < 0 ? html + carry : html.slice(0, stats) + carry + html.slice(stats);
    }
    const o = this.w.farm && this.w.entries.get(aim?.uid)?.obj;
    return o ? PLACEABLE[o.type].name + ' · ' + html : html;
  }
  beginHold(aim) {
    if (this.hold) return true;
    const a = this.action(aim); if (!a) return false;
    const e = this.w.entries.get(a.uid);
    this.point.copy(e ? e.group.position : this.boxPos);
    if (e) this.point.y += (e.group.userData.bbox?.max.y || .5) * .7;
    a.elapsed = 0; a.p = 0; a.sample = performance.now(); this.hold = a;
    return true;
  }
  matches(aim) {
    const a = this.hold, w = this.w;
    return a.kind === 'clean' ? aim?.uid === a.uid && needsCleaning(w.entries.get(a.uid)?.obj) :
      aim?.prop?.action === 'breaker' && w.game.s.fac[w.facId]?.breakers?.[a.ck]?.tripped;
  }
  advanceHold(dt, aim) {
    const a = this.hold, w = this.w;
    if (!a) return;
    if (w.mode !== 'play' || w.paused || w.cine || w.placing || !this.matches(aim)) { this.cancelHold(); return; }
    a.elapsed += dt; a.p = holdProgress(a.elapsed, a.seconds);
    if (a.elapsed < .18) return;
    if (!a.active) {
      a.active = true;
      if (a.kind === 'clean') { w.vm.setCleaning(true); this.audio?.airBlast(true, this.point); }
    }
    this.onHold?.(a.p); this.audio?.holdTick(a.p, this.point);
    if (a.p < 1 - 1e-8) return;
    this.cancelHold();
    if (a.kind === 'clean') {
      if (!w.game.cleanDevice(a.uid)) return;
      this.dustCloud(); this.audio?.dustPuff(this.point);
    } else {
      if (!w.game.resetBreaker(w.facId, a.ck)) return;
      this.audio?.breakerReset(this.point); w.shake(.15);
    }
    this.audio?.holdDone(this.point); w.onAim?.(w.aim);
  }
  releaseHold() {
    if (!this.hold) return;
    if (!this.fixedTime) this.sampleHold();
    if (!this.hold) return;
    const tap = !this.hold.active && this.matches(this.w.aim) && this.w.mode === 'play' && !this.w.paused;
    this.cancelHold();
    if (tap) this.w.primaryAction();
  }
  cancelHold() {
    if (!this.hold) return;
    if (this.hold.active && this.hold.kind === 'clean') { this.audio?.airBlast(false, this.point); this.w.vm.setCleaning(false); }
    this.hold = null; this.onHold?.(null);
  }
  sampleHold(dt) {
    const a = this.hold, now = performance.now();
    const elapsed = dt ?? Math.max(0, (now - a.sample) / 1000); a.sample = now;
    this.advanceHold(elapsed, this.w.aim);
  }
  dustCloud() {
    const { x, y, z } = this.point, n = this.w.quality === 'low' ? 12 : 40;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4;
      this.particles.emit(DUST, x + Math.sin(a)*.06, y + Math.sin(i)*.055, z + Math.cos(a)*.06);
    }
    this.particles.advance(0); this.particles.upload();
  }
  deviceEffects(e) {
    const w = this.w, group = e.group;
    if (!group?.visible || group.position.distanceToSquared(w.camera.position) > 64) return;
    const speed = e.spinK || 0;
    const sites = group.userData.dustSites;
    if (e.obj.dust > .32 && sites && group.getCurrentLevel() === 0) {
      for (let i = 0; i < sites.length; i++) {
        const pos = this.markerPoint.copy(sites[i]).applyQuaternion(group.quaternion).add(group.position);
        this.particles.lint(pos,e.obj.dust,i+e.obj.uid);
      }
    }
    if (speed > .15 && (!group.isLOD || group.getCurrentLevel() === 0)) {
      const fans = group.userData.fans;
      for (let i = 0; fans && i < fans.length; i++) this.particles.rotor(fans[i], speed);
    }
    if (group.userData.ledPosition && e.lampState && e.lampState !== 'dark' && !group.rackLamps) {
      const pos = this.markerPoint.copy(group.userData.ledPosition).applyQuaternion(group.quaternion).add(group.position);
      this.forward.subVectors(w.camera.position, pos).normalize(); pos.addScaledVector(this.forward,.007);
      this.particles.diode(pos, e.fxBroken || e.lampState === 'hot' ? 2 : e.running ? 0 : 1,
        .56 + .23*Math.sin(w.t*7 + e.obj.uid));
    }
    if (w.t < (e.nextPuff || 0)) return;
    const broken = e.fxBroken, hot = e.fxHot && e.running && !w.heatMode && !w.focusK, dustyVent = e.obj.dust > .52 && e.running;
    if (!broken && !hot && !dustyVent) return;
    const bb = group.userData.bbox;
    if (!bb) return;
    const pos = this.markerPoint.set((bb.max.x + bb.min.x)/2, bb.max.y*.8, bb.min.z);
    pos.applyQuaternion(group.quaternion).add(group.position);
    const phase = Math.sin(e.obj.uid * 1.7 + w.t * 7.);
    e.nextPuff = w.t + (broken ? .42 : 1.20) + phase * .12;
    const flow = this.forward.set(0,0,broken ? 0 : -.24).applyQuaternion(group.quaternion);
    this.particles.emit(broken ? SMOKE : hot ? EXHAUST : DUST, pos.x, pos.y, pos.z, flow.x, flow.z);
    if (broken && phase > .55) this.particles.emit(SPARK, pos.x, pos.y, pos.z);
  }
  incident(e) {
    const w = this.w;
    if (w.facId !== e.fac || w.empire || w.mode === 'title') return;
    if (e.kind === 'breaker') {
      this.audio?.breakerTrip(this.boxPos); w.shake(.3); this.flickerUntil = w.t + .32;
    } else if (e.kind === 'hot') {
      const pos = w.entries.get(e.uid)?.group.position;
      this.audio?.overheatShutdown(pos); w.shake(.18);
    }
    this.updateMarkers();
  }
  updateMarkers() {
    const w = this.w, p = this.pose, m = this.markers;
    const sm = w.game.summary[w.facId];
    const devices = new Set(), breakers = [];
    for (const e of w.game.s.inc) {
      if (!e.open || e.fac !== w.facId) continue;
      if (e.kind === 'breaker' && this.boxProp) breakers.push(e);
      else if (e.uid != null) devices.add(e.uid);
    }
    if (this.boxProp && sm?.mainTrip) breakers.unshift({ ck: null });
    let i = 0;
    p.rotation.set(0, 0, 0); p.scale.setScalar(1);
    for (const e of breakers) {
      if (i === m.instanceMatrix.count) break;
      p.position.copy(this.boxPos);
      if (e.ck == null) p.position.y += .30;
      else { p.position.x += (e.ck % 4) * .17; p.position.y += .48 + Math.floor(e.ck / 4) * .18; }
      p.updateMatrix(); m.setMatrixAt(i++, p.matrix);
    }
    const mark = entry => {
      p.position.copy(entry.group.position);
      p.position.y += (entry.group.userData.bbox?.max.y ?? .5) + .23;
      p.updateMatrix(); m.setMatrixAt(i++, p.matrix);
    };
    for (const [uid, entry] of w.farm?.details || w.entries) {
      const show = w.mode !== 'title' && !(w.focus && w.focusUid === uid) && entry.group?.visible;
      const incident = show && devices.has(uid) && i < m.instanceMatrix.count;
      if (entry.sprite) this.updateBadge(entry, sm, !!show && !incident);
      if (incident) mark(entry);
    }
    if (w.farm && w.mode !== 'title') for (const uid of devices) {
      if (i === m.instanceMatrix.count) break;
      const e = w.farm.records.get(uid);
      if (e && !e.detail && !(w.focus && w.focusUid === uid)) mark(e);
    }
    m.count = i; m.instanceMatrix.needsUpdate = true;
  }
  updateBadge(entry, sm, show) {
    const w = this.w, { obj, sprite } = entry, a = sm?.per.get(obj.uid);
    sprite.visible = false;
    if (!show) return;
    const def = PLACEABLE[obj.type];
    const out = def.kind !== 'decor' && (sm?.tripped || sm?.circuits[a?.ck]?.tripped);
    const shed = a?.note === T`Lastwächter pausiert`;
    const paused = a?.status === 'idle' || a?.status === 'full' || a?.units?.some(u => u.heatHeld > 0);
    const kind = out ? 'power' : shed ? 'shield' : paused ? 'sleep' : null;
    if (kind) {
      if (kind === 'shield') w.icons.shield ||= shieldTexture();
      const material = w.statusMaterial(kind);
      // Die Verteilung der Welt für bereits gleichartige Statusblasen beibehalten.
      sprite.material = material;
      sprite.position.y = (entry.group.userData.bbox?.max.y ?? 1) + (obj.type === 'tower' ? .1 : .22);
      sprite.visible = !!entry.statusVisible || kind === 'sleep' && a.watt > 0;
    } else {
      sprite.visible = !!entry.statusVisible && ![w.icons.power, w.icons.sleep, w.icons.shield].includes(sprite.material.map);
    }
  }
  sizeBadges(cam) {
    cam.updateMatrixWorld();
    const point = this.markerPoint, matrix = this.markerMatrix, m = this.markers;
    const maxHeight = .12 / cam.projectionMatrix.elements[5];
    for (const { group, sprite } of (this.w.farm?.details || this.w.entries).values()) {
      if (!group?.visible || !sprite?.visible) continue;
      sprite.getWorldPosition(point).applyMatrix4(cam.matrixWorldInverse);
      sprite.scale.setScalar(Math.min(.2, maxHeight * Math.max(0, -point.z)));
    }
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, matrix);
      point.setFromMatrixPosition(matrix).applyMatrix4(cam.matrixWorldInverse);
      const scale = Math.min(1, maxHeight * Math.max(0, -point.z) / MARKER_SIZE);
      matrix.elements[0] = matrix.elements[5] = matrix.elements[10] = scale;
      m.setMatrixAt(i, matrix);
    }
    if (m.count) m.instanceMatrix.needsUpdate = true;
  }
  updateHotLights(sm) {
    let n = 0;
    const w = this.w, p = this.pose;
    if (!sm.tripped) for (const e of (w.farm?.details || w.entries).values()) {
      const o = e.obj;
      if (!o.hotOff || !e.group.visible || sm.circuits[sm.per.get(o.uid)?.ck]?.tripped) continue;
      if (!this.hotLights || this.hotLights.instanceMatrix.count <= n) {
        const old = this.hotLights;
        this.hotGeometry ||= new THREE.SphereGeometry(.014, 8, 6);
        this.hotLights = instances(this.hotGeometry, this.hotMaterial(), Math.max(16, (w.farm?.details || w.entries).size));
        if (old) { this.hotLights.instanceMatrix.array.set(old.instanceMatrix.array); this.root.remove(old); old.dispose(); }
        this.root.add(this.hotLights);
      }
      const box = e.group.userData.bbox, front = (box?.max.z ?? .22) + .008, r = o.rot & 3;
      p.position.set(o.x + FRONT_X[r] * front, (box?.max.y || .4) * .75, o.z + FRONT_Z[r] * front);
      p.scale.setScalar(1); p.rotation.set(0, 0, 0); p.updateMatrix(); this.hotLights.setMatrixAt(n++, p.matrix);
    }
    if (this.hotLights) { this.hotLights.count = n; this.hotLights.instanceMatrix.needsUpdate = true; }
  }
  hotMaterial() {
    if (!this.hotLed) {
      this.hotLed = new THREE.MeshStandardMaterial({ color: 0xb51412, emissive: 0xff251a, emissiveIntensity: 3 });
      this.hotLed.userData.shared = true;
    }
    return this.hotLed;
  }
  updateSources() {
    const w = this.w, sm = w.game.summary[w.facId];
    if (!this.audio) return;
    if (!sm) { if (this.sources.length) { this.sources.length = 0; this.audio.setSources(NO_SOURCES); } return; }
    let i = 0;
    const objects = w.farm ? w.nearObjects(w.camera.position.x, w.camera.position.z, 12) : w.game.s.fac[w.facId].objects;
    for (const o of objects) {
      const d = PLACEABLE[o.type], a = sm.per.get(o.uid);
      if (!a || d.id === 'vorhang' || (d.kind === 'decor' && !d.watt)) continue;
      const src = this.sources[i] ||= {}; ++i;
      src.id = o.uid; src.x = o.x; src.y = (w.entries.get(o.uid)?.group.userData.bbox?.max.y || .5) / 2; src.z = o.z;
      src.kind = sourceKind(d); src.state = sourceState(a, sm.tripped || sm.circuits[a.ck]?.tripped || o.hotOff);
      src.level = src.state === 'off' ? 0 : Math.min(1, Math.log1p(a.watt) / 9) * (a.thr ?? 1);
    }
    this.sources.length = i; this.audio.setSources(this.sources);
  }
  frame(dt, fixedStep) {
    const w = this.w, cam = w.camera;
    if (this.audio) {
      cam.getWorldDirection(this.forward); this.up.set(0, 1, 0).applyQuaternion(cam.quaternion);
      this.audio.setListener(cam.position, this.forward, this.up);
    }
    this.root.visible = !w.empire;
    this.fixedTime = fixedStep != null;
    if (this.hold) this.sampleHold(fixedStep);
    if (w.vm) w.vm.actionReach = this.hold?.kind === 'breaker' && this.hold.active ? .6 + .4*this.hold.p :
      w.install ? Math.sin(Math.PI * Math.min(1,w.install.t/.76)) : 0;
    if (w.t >= this.nextSound) {
      this.nextSound = w.t + .2;
      const quiet = !!(w.empire || w.mode === 'title' || this.companyOpen);
      if (!quiet) this.updateSources(); else if (!this.quiet) this.audio?.setSources(NO_SOURCES);
      this.quiet = quiet;
    }
    if (!w.empire && w.mode !== 'title') {
      LOD_U.time.value = w.game.s.paused ? LOD_U.time.value : w.t;
      this.particles.advance(dt);
      (w.farm?.details || w.entries).forEach(this.collectEffects);
      this.particles.upload();
    } else this.puff.visible = false;
    if (w.heatMode && w.t >= this.nextHeat) this.updateHeat();
    this.sizeBadges(cam);
    if (this.heat?.visible && this.temps?.count && !w.empire) this.layoutTemps(cam);
  }
  updateHeat() {
    const w = this.w, sm = w.game.summary[w.facId], visible = !!(w.heatMode && !w.empire && sm);
    if (this.heat) this.heat.visible = visible;
    if (this.heatScale) this.heatScale.hidden = !visible;
    if (!visible || w.t < this.nextHeat) return;
    this.nextHeat = w.t + .25;
    const f = w.game.thermalField(w.facId);
    if (!this.heat) {
      this.heat = new THREE.Group(); this.root.add(this.heat);
      this.floor = floor(null, .52); this.floor.name = 'Wärmefeld'; this.floor.renderOrder = 1; this.heat.add(this.floor);
      // DataTexture beginnt bei v=0. Die erste Rasterzeile liegt bei kleinem Welt-Z.
      const uv = this.floor.geometry.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    }
    const mesh = this.floor, tex = mesh.material.map;
    if (!tex || tex.image.width !== f.nx || tex.image.height !== f.nz) {
      tex?.dispose();
      const t = new THREE.DataTexture(new Uint8Array(f.nx * f.nz * 4), f.nx, f.nz);
      t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.SRGBColorSpace;
      mesh.material.map = t; mesh.material.needsUpdate = true;
    }
    if (this.heatField !== f || this.heatAmbient !== sm.ambient) {
      this.heatField = f;
      this.heatAmbient = sm.ambient;
      this.heatRange = writeHeatPixels(f.dT, mesh.material.map.image.data, sm.ambient); mesh.material.map.needsUpdate = true;
      mesh.scale.set(f.nx * f.cell, 1, f.nz * f.cell);
      mesh.position.set(f.ox + mesh.scale.x / 2, .016, f.oz + mesh.scale.z / 2);
    }
    this.updateHeatScale();
    const objects = w.farm ? Array.from(w.farm.details.values(), e => e.obj) : w.game.s.fac[w.facId].objects;
    if (!this.exhaust || this.exhaust.instanceMatrix.count < objects.length) {
      if (this.exhaust) { this.heat.remove(this.exhaust); this.exhaust.dispose(); }
      this.flowMat ||= new THREE.MeshBasicMaterial({ color: 0xff613c, toneMapped: false });
      this.exhaust = instances(this.arrow, this.flowMat, Math.max(16, 2 ** Math.ceil(Math.log2(objects.length || 1))));
      this.exhaust.name = 'Abluft'; this.exhaust.renderOrder = 3; this.heat.add(this.exhaust);
    }
    const p = this.pose, hot = this.hotList ||= [];
    let n = 0; hot.length = 0; p.scale.setScalar(1);
    for (const o of objects) {
      const d = PLACEABLE[o.type], a = sm.per.get(o.uid);
      if ((!hardware(d.kind) && d.kind !== 'cooling') || !a || o.uid === w.placing?.moveUid) continue;
      if (!sm.tripped && !sm.circuits[a.ck]?.tripped && !o.hotOff && a.watt > 0) {
        const rot = (o.rot || 0) & 3, offset = d.size[1] / 2 + .20;
        p.position.set(o.x - FRONT_X[rot] * offset, .036, o.z - FRONT_Z[rot] * offset);
        p.rotation.set(0, -rot * Math.PI / 2, 0); p.updateMatrix(); this.exhaust.setMatrixAt(n++, p.matrix);
      }
      if (a.tIn > 32) hot.push(o);
    }
    this.exhaust.count = n; this.exhaust.instanceMatrix.needsUpdate = true;
    if (!hot.length) { if (this.temps) this.temps.count = 0; return; }
    if (!this.temps) {
      this.canvas = document.createElement('canvas'); this.canvas.width = 128; this.canvas.height = 48 * 12;
      this.temps = labels(12, new THREE.CanvasTexture(this.canvas), TEMP_W, TEMP_H, true); this.heat.add(this.temps);
    }
    hot.sort((a,b) => sm.per.get(b.uid).tIn - sm.per.get(a.uid).tIn);
    this.temps.count = Math.min(12, hot.length);
    const ctx = this.canvas.getContext('2d'); let dirty = false;
    this.tempText ||= [];
    for (let i = 0; i < this.temps.count; i++) {
      const o = hot[i], value = Math.round(sm.per.get(o.uid).tIn * 10) / 10;
      if (this.tempText[i] === value) continue;
      this.tempText[i] = value; dirty = true;
      ctx.clearRect(0, 48*i, 128, 48); ctx.fillStyle = '#36251fe8'; ctx.fillRect(2, 48*i+3, 124, 42);
      ctx.fillStyle = '#ffeac5'; ctx.textAlign = 'center'; ctx.font = 'bold 28px Nunito, sans-serif';
      ctx.fillText(value.toLocaleString('de-DE') + ' °C', 64, 48*i+34);
    }
    if (dirty) this.temps.material.map.needsUpdate = true;
  }
  updateHeatScale() {
    if (typeof document === 'undefined') return;
    if (!this.heatScale) {
      this.heatScale = document.createElement('div'); this.heatScale.className = 'heat-scale';
      const title = document.createElement('strong');
      title.textContent = T`Bodentemperatur`;
      const track = document.createElement('div'); track.className = 'heat-track';
      for (const [t] of HEAT_COLORS) {
        const label = document.createElement('span');
        label.style.left = `${100 * heatPosition(t)}%`;
        label.textContent = `${num(t)} °C`;
        track.append(label);
      }
      const bar = document.createElement('div'); bar.className = 'heat-bar';
      bar.style.background = `linear-gradient(90deg, ${HEAT_COLORS.map(([t, r, g, b]) =>
        `rgb(${r}, ${g}, ${b}) ${100 * heatPosition(t)}%`).join(', ')})`;
      this.heatExtrema = ['min', 'max'].map(key => {
        const mark = document.createElement('span'); mark.className = `heat-extreme heat-${key}`;
        return mark;
      });
      track.append(bar, ...this.heatExtrema);
      this.heatScale.append(title, track);
      document.body.append(this.heatScale);
    }
    if (this.scaleRange === this.heatRange) return;
    this.scaleRange = this.heatRange;
    const { min, max } = this.heatRange, [cold, warm] = this.heatExtrema;
    cold.style.left = `${100 * heatPosition(min)}%`; cold.textContent = T`Min. ${num(min, 1)} °C`;
    warm.style.left = `${100 * heatPosition(max)}%`; warm.textContent = T`Max. ${num(max, 1)} °C`;
  }
  layoutTemps(cam) {
    const p = this.pose, v = this.heatPoint ||= new THREE.Vector3(), m = this.heatMatrix ||= new THREE.Matrix4();
    const bubbles = this.heatBubbles ||= [];
    cam.updateMatrixWorld();
    let n = 0;
    const bubble = (width, height) => {
      v.applyMatrix4(cam.matrixWorldInverse);
      const z = -v.z;
      if (z < cam.near || z > cam.far) return;
      const b = bubbles[n] ||= {};
      ++n;
      b.left = (v.x - width / 2) / z; b.right = (v.x + width / 2) / z;
      b.bottom = (v.y - height / 2) / z; b.top = (v.y + height / 2) / z;
    };
    for (const { group, sprite } of (this.w.farm?.details || this.w.entries).values()) {
      if (!group.visible || !sprite?.visible) continue;
      sprite.updateWorldMatrix(true, false);
      const width = v.setFromMatrixColumn(sprite.matrixWorld, 0).length();
      const height = v.setFromMatrixColumn(sprite.matrixWorld, 1).length();
      v.setFromMatrixPosition(sprite.matrixWorld);
      bubble(width, height);
    }
    for (let i = 0; i < this.markers.count; i++) {
      this.markers.getMatrixAt(i, m); v.setFromMatrixPosition(m);
      const size = MARKER_SIZE * m.elements[0];
      bubble(size, size);
    }
    const arrows = this.exhaust, vertices = this.arrow.attributes.position;
    for (let i = 0; i < (arrows?.count ?? 0); i++) {
      arrows.getMatrixAt(i, m); m.premultiply(cam.matrixWorldInverse);
      const b = bubbles[n] ||= {};
      b.left = b.bottom = Infinity; b.right = b.top = -Infinity;
      let near = Infinity, far = -Infinity;
      for (let j = 0; j < vertices.count; j++) {
        v.fromBufferAttribute(vertices, j).applyMatrix4(m);
        const z = -v.z;
        near = Math.min(near, z); far = Math.max(far, z);
        const depth = Math.max(cam.near, z), x = v.x / depth, y = v.y / depth;
        b.left = Math.min(b.left, x); b.right = Math.max(b.right, x);
        b.bottom = Math.min(b.bottom, y); b.top = Math.max(b.top, y);
      }
      if (far < cam.near || near > cam.far) continue;
      // Schneidet der Pfeil die Nahgrenze, das Rechteck vorsichtshalber vergrößern.
      if (near < cam.near) {
        const extra = far / cam.near;
        b.left = Math.min(b.left, b.left * extra); b.right = Math.max(b.right, b.right * extra);
        b.bottom = Math.min(b.bottom, b.bottom * extra); b.top = Math.max(b.top, b.top * extra);
      }
      ++n;
    }
    const gap = 12 / ((globalThis.innerHeight ?? 768) * cam.projectionMatrix.elements[5]);
    for (let i = 0; i < this.temps.count; i++) {
      const o = this.hotList[i], entry = this.w.entries.get(o.uid);
      v.set(o.x, (entry?.group.userData.bbox?.max.y || .5) + .23, o.z).applyMatrix4(cam.matrixWorldInverse);
      const z = -v.z, halfH = TEMP_H / 2 + gap * z; // Sechs Pixel Luft bei jeder Tiefe.
      if (z >= cam.near && z <= cam.far) {
        // Im Kameraraum durch die Tiefe teilen. So stimmen die Rechtecke auch aus schräger Sicht.
        const left = (v.x - TEMP_W / 2) / z, right = (v.x + TEMP_W / 2) / z;
        for (let j = 0; j < n; j++) {
          const b = bubbles[j];
          const above = b.top * z + halfH;
          if (left >= b.right || right <= b.left || v.y + halfH <= b.bottom * z || v.y >= above) continue;
          v.y = above;
          j = -1;
        }
      }
      p.position.copy(v.applyMatrix4(cam.matrixWorld));
      p.rotation.set(0, 0, 0); p.scale.setScalar(1); p.updateMatrix();
      this.temps.setMatrixAt(i, p.matrix);
      bubble(TEMP_W, TEMP_H);
    }
    this.temps.instanceMatrix.needsUpdate = true;
  }
  makeGhost(model) {
    const source = model.isLOD ? (model.levels[1] || model.levels[0]).object : model;
    source.visible = true;
    source.traverse(m => { if (m.isMesh) m.material = this.w.ghostOk; });
    const ghost = new THREE.Group(); batchByMaterial(source, ghost); return ghost;
  }
  beginPlacement(p) {
    const w = this.w; this.cancelHold();
    p.autoHeat = !w.heatMode && w.game.has('heat') && (w.game.s.flags.heatSeen || w.game.s.learn?.done?.heat);
    if (p.autoHeat) w.toggleHeat(true);
    this.placeArrows ||= new THREE.Group();
    if (!this.placeArrows.children.length) {
      for (const color of [0x428cff, 0xff5338]) this.placeArrows.add(new THREE.Mesh(this.arrow, new THREE.MeshBasicMaterial({ color, toneMapped: false })));
      this.root.add(this.placeArrows);
    }
    const { kind, hydro } = p.def;
    const items = (p.moveUid ? w.game.findObj(p.moveUid) : p.template)?.items;
    this.placeArrows.visible = kind === 'rig' || (kind === 'device' && !hydro) || kind === 'cooling'
      || (kind === 'holder' && !!items?.some(item => !PLACEABLE[item.id]?.hydro));
    const depth = p.def.size[1] / 2 + .20;
    this.placeArrows.children[0].position.z = depth;
    this.placeArrows.children[1].position.z = -depth;
    const circuits = w.game.summary[w.facId]?.circuits || [];
    if (circuits.length > 1) {
      if (!this.zones) {
        this.zoneCanvas = document.createElement('canvas'); this.zoneCanvas.width = 1024; this.zoneCanvas.height = 512;
        this.zones = floor(new THREE.CanvasTexture(this.zoneCanvas), .75);
        this.zones.renderOrder = 2; this.root.add(this.zones);
      }
      const c = this.zoneCanvas, ctx = c.getContext('2d'), sw = c.width / circuits.length;
      ctx.clearRect(0, 0, c.width, c.height); ctx.textAlign = 'center';
      ctx.font = 'bold 24px Nunito, sans-serif';
      for (const ck of circuits) {
        const x = ck.i * sw;
        ctx.fillStyle = ck.i % 2 ? '#f5cb8220' : '#9dcbff20'; ctx.fillRect(x, 0, sw, c.height);
        ctx.fillStyle = '#e8e2c6bb'; ctx.fillRect(x, 0, 2, c.height);
        for (let y = 44; y < c.height; y += 84) ctx.fillText(ck.name, x + sw / 2, y);
      }
      this.zones.material.map.needsUpdate = true; this.zones.visible = true;
      this.zones.scale.set(w.def.w, 1, w.def.d); this.zones.position.set(w.def.w / 2, .021, w.def.d / 2);
    }
  }
  placement(p) {
    const w = this.w, sm = w.game.summary[w.facId];
    if (!sm) return;
    if (p.lastX === p.x && p.lastZ === p.z && p.lastRot === p.rot && p.lastSummary === sm && p.lastValid === p.valid) return;
    p.lastX = p.x; p.lastZ = p.z; p.lastRot = p.rot; p.lastSummary = sm; p.lastValid = p.valid;
    const info = w.game.placeInfo(w.facId, p.type, p.x, p.z, p.rot), c = sm.circuits[info.ck];
    // Der Katalog kennt nur die Nennlast. Bei fertigen Rigs zählt ihre echte Bestückung.
    const src = p.moveUid ? w.game.findObj(p.moveUid) : p.template;
    if (src && (src.parts || src.items || p.moveUid)) {
      const draw = w.game.analyze(src, w.game.s.day, sm.elec, w.facId).watt;
      const old = p.moveUid && sm.per.get(p.moveUid);
      info.r = (c.watt + draw - (old?.ck === c.i ? old.watt : 0)) / c.cap;
    }
    info.name = c.name; p.info = info; w.onPlaceInfo?.(info);
    const color = !p.valid || info.r > 1.13 ? 0xff514a : info.r > 1 ? 0xffc53d : 0xbfe6ff;
    w.ghostOk.color.setHex(color); w.ghostOk.emissive.setHex(color); w.footprint.material.color.setHex(color);
    const mat = p.valid ? w.ghostOk : w.ghostBad;
    if (p.lastMaterial !== mat) { p.lastMaterial = mat; p.ghost.traverse(m => { if (m.isMesh) m.material = mat; }); }
    this.placeArrows.position.set(p.x, .044, p.z); this.placeArrows.rotation.y = -p.rot * Math.PI / 2;
  }
  placeHint(base) {
    const p = this.w.placing, info = p?.info;
    const action = p?.carried ? keyLabel('carry') + '/Klick = absetzen' : 'Klick = setzen';
    const hint = (!p?.carried && base) || action + ' · ' + keyLabel('rotate') + ' = drehen · Rechtsklick/Esc = abbrechen';
    return info ? hint + ' · Kreis ' + info.name + ' · ' + Math.round(100 * info.r) + ' %' : hint;
  }
  endPlacement(p) {
    this.placeArrows.visible = false; if (this.zones) this.zones.visible = false;
    if (p.autoHeat) this.w.toggleHeat(false);
    const w = this.w;
    if (p.carried) {
      this.point.set(p.carried.x, .25, p.carried.z); this.audio?.putDown(w.player.load, this.point);
      w.vm.setCarry(null, null, 'now'); w.player.load = 0;
      if (w.game.findObj(p.moveUid) === p.carried) w.game.refreshOpsSites([w.facId]);
    }
  }
  carry() {
    const w = this.w;
    if (w.placing?.carried) { w.confirmPlacement(); return; }
    if (w.placing || w.carry) return;
    const o = w.entries.get(w.aim?.uid)?.obj, kg = carryKg(o);
    if (!kg) return;
    w.startPlacement(o.type, o.uid);
    w.placing.carried = o; w.player.load = kg / 25;
    const model = w.vm.carryDevice(o);
    this.appearance({ obj: o, group: model }, 'dark');
    this.point.set(o.x, .35, o.z); this.audio?.pickUp(w.player.load, this.point);
    w.game.refreshOpsSites([w.facId]); w.updatePlacement();
  }
  status(e, a, sm) {
    if (!a) return;
    const off = sm.tripped || sm.circuits[a.ck]?.tripped, hot = !!e.obj.hotOff;
    e.fxBroken = !off && e.obj.mode !== 'off' && (e.obj.broken || a.status === 'broken' || a.status === 'partial');
    e.fxHot = a.tDev >= 38;
    const stopped = e.obj.mode === 'off' || a.status === 'off' && !hot;
    const led = off || stopped ? 'dark' : hot ? 'hot' : a.status === 'idle' || a.status === 'full' ? 'amber' : 'on';
    this.appearance(e, led);
    updateRackLights(e.group, e.obj, a, off); // Leuchte je Einschub im Rack
  }
  appearance(e, led) {
    const off = led === 'dark', hot = led === 'hot';
    const level = Math.round((e.obj.dust || 0) * 3);
    if (e.lampState === led && e.dustLevel === level) return;
    e.lampState = led; e.dustLevel = level;
    if (!e.surfaces && !level && led === 'on') return;
    if (!e.surfaces) {
      e.surfaces = [];
      e.group.traverse(m => {
        if (!m.isMesh || !m.material) return;
        const base = m.material, light = !!m.userData.led || /led|rgb|screen|bildschirm/i.test(base.name);
        if (!base.isMeshStandardMaterial && !light) return;
        e.surfaces.push({ m, base, light });
      });
    }
    for (const { m, base, light } of e.surfaces) {
      if (light) {
        m.material = off ? M.black() : hot ? this.hotMaterial() : led === 'amber' && /^ledGreen/.test(base.name) ? M.ledAmber() : base;
      } else if (base.name === 'lodVC' && (off || hot)) {
        // Fernstufen haben das Leuchten im Vertexattribut. Die dunkle Variante behält die Gehäusefarben.
        this.darkLOD ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, metalness: .2 });
        this.darkLOD.userData.shared = true; m.material = dusty(this.darkLOD, e.obj.dust);
      } else m.material = base.transparent ? base : dusty(base, e.obj.dust);
    }
  }
  step(strength) {
    const w = this.w, surface = w.hoff && !w.playerInRoom() ? 'concrete' : SURFACE[w.def.style];
    this.audio?.stepSurface(surface, strength, w.player.pos);
  }
}

