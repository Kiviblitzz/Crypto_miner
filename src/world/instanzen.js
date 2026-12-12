import { Box3, Color, DynamicDrawUsage, InstancedMesh, Matrix4, Mesh, Sphere, Vector3 } from 'three';
import { farmModel, lodMat, disposeTree, objectModel, rackStates, updateRackLights } from './models.js';
import { PLACEABLE } from '../data/hardware.js';

const CELL = 8;
const DETAIL = 2.0, INDIVIDUAL = 4.1, HYSTERESIS = .6;
const kinds = new Set(['device', 'rig', 'holder', 'cooling']);
const byDistance = (a,b) => a.rank-b.rank || a.obj.uid-b.obj.uid;
// Die Fernvorlage markiert die Statusfläche mit Weiß im Emissionsattribut.
// In den verdichteten Gehäuseflächen können alte Leucht-Ecken über ein ganzes Dreieck reichen.
export function sizeStatusLed(geometry) {
  const { position, emis } = geometry.attributes, box = new Box3(), point = new Vector3();
  const marker = i => emis.getX(i) === 1 && emis.getY(i) === 1 && emis.getZ(i) === 1;
  for (let i=0; i<position.count; i++) if (marker(i)) box.expandByPoint(point.fromBufferAttribute(position,i));
  if (box.isEmpty()) return;
  const center = box.getCenter(new Vector3()), size = box.getSize(new Vector3());
  const front = box.max.z - Math.min(size.z,.009)/2;
  for (let i=0; i<position.count; i++) {
    if (!marker(i)) { emis.setXYZ(i,0,0,0); continue; }
    point.fromBufferAttribute(position,i).sub(center);
    position.setXYZ(i,center.x+point.x*.012/(size.x || 1),
      center.y+point.y*.012/(size.y || 1),front+point.z*Math.min(1,.009/size.z));
  }
}
function rowModel(o) {
  const model = farmModel(o);
  if (o.type !== 'rack' && o.type !== 'shelf') for (const g of [model.mid,model.far]) sizeStatusLed(g);
  return model;
}
export const batchDevice = (o, count) => count >= 8 && kinds.has(PLACEABLE[o.type]?.kind);
const colors = Object.fromEntries(Object.entries({
  on: 0x3ddc84, off: 0x13181a, broken: 0xff2444, hot: 0xff841a, idle: 0xffc53d,
}).map(([key, hex]) => [key, new Color(hex)]));

function state(o, a, sm) {
  if (sm?.tripped || sm?.circuits[a?.ck]?.tripped || o.mode === 'off') return 'off';
  if (o.broken || a?.status === 'broken' || a?.status === 'partial') return 'broken';
  if (o.hotOff || a?.tDev >= 46) return 'hot';
  if (a?.status === 'off') return 'off';
  return a && (!a.watt || a.status === 'idle' || a.status === 'full') ? 'idle' : 'on';
}

const rackColor = new Color();
const powerCut = (a, sm) => !!(sm?.tripped || sm?.circuits?.[a?.ck]?.tripped);
function displayState(o, a, sm) {
  if (o.type !== 'rack') return state(o, a, sm);
  const slots = rackStates(o, a, powerCut(a, sm));
  return slots.reduce((bits, value, i) => bits | value << (2 * i), 0);
}
function displayColor(s) {
  if (typeof s !== 'number') return colors[s];
  // Zwei Bits je Einschub passen als 24-Bit-Ganzzahl exakt in einen Float.
  const anyRunning = (s & ~(s >>> 1) & 0x555555) !== 0;
  const anyBroken = (s & (s >>> 1) & 0x555555) !== 0;
  return rackColor.setRGB(s, anyRunning ? 1 : anyBroken ? 3 : s ? 2 : 0, 0);
}

// Auf der Übersicht ist der ganze Raum im Bild. Eine Fernstufe je Bauform reicht dort aus.
export function farmOverview(parent, objects, keyOf, sm) {
  const variants = new Map(), matrix = new Matrix4();
  for (const o of objects) {
    const key = keyOf(o);
    if (!variants.has(key)) variants.set(key, []);
    variants.get(key).push(o);
  }
  for (const list of variants.values()) {
    if (batchDevice(list[0], list.length)) {
      const { mid, far } = rowModel(list[0]); mid.dispose();
      far.userData.shared = false; // gehört allein dieser Kartenansicht
      const mesh = new InstancedMesh(far, lodMat(), list.length);
      list.forEach((o, i) => {
        mesh.setMatrixAt(i, matrix.makeRotationY(-(o.rot || 0) * Math.PI / 2).setPosition(o.x, 0, o.z));
        mesh.setColorAt(i, displayColor(displayState(o, sm?.per.get(o.uid), sm)));
      });
      parent.add(mesh);
    } else for (const o of list) {
      const model = objectModel(o);
      if (o.type === 'rack') {
        const a = sm?.per.get(o.uid);
        updateRackLights(model, o, a, powerCut(a, sm));
      }
      model.position.set(o.x, 0, o.z); model.rotation.y = -(o.rot || 0) * Math.PI / 2; parent.add(model);
    }
  }
}

// Die ersten mesh.count Plätze sind dicht belegt. Nahmodelle haben keinen Platz im Instanzpuffer.
function write(e) {
  const mesh = e.batch.mesh;
  mesh.setMatrixAt(e.slot, e.group.matrix);
  mesh.setColorAt(e.slot, displayColor(e.state));
  mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
}

function insert(e) {
  const b = e.batch;
  if (!b.mesh || b.mesh.count === b.mesh.instanceMatrix.count) {
    const old = b.mesh, mesh = b.mesh = new InstancedMesh(old?.geometry || b.model.far, lodMat(), old ? old.count * 2 : 16);
    mesh.name = 'Gerätereihe'; mesh.count = b.slots.length;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.setColorAt(0, colors.on); mesh.instanceColor.setUsage(DynamicDrawUsage);
    mesh.receiveShadow = true; mesh.boundingSphere = b.sphere;
    if (old) {
      mesh.instanceMatrix.array.set(old.instanceMatrix.array); mesh.instanceColor.array.set(old.instanceColor.array);
      old.removeFromParent(); old.dispose();
    }
    b.parent.add(mesh);
  }
  e.slot = b.slots.length; b.slots.push(e); b.mesh.count++; b.mesh.visible = true; write(e);
}

function take(e) {
  if (e.slot < 0) return;
  const b = e.batch, last = b.slots.pop();
  if (last !== e) { last.slot = e.slot; b.slots[last.slot] = last; write(last); }
  e.slot = -1; b.mesh.visible = --b.mesh.count > 0;
}

export class FarmInstanzen {
  constructor(w) {
    this.w = w;
    this.models = new Map(); this.batches = new Map(); this.records = new Map();
    this.details = new Map(w.entries);
    this.last = new Vector3(Infinity, Infinity, Infinity);
    this.facing = new Vector3(); this.view = new Vector3(); this.ranked = [];
    this.dirty = true;
  }
  add(o, key) {
    let model = this.models.get(key);
    if (!model) {
      model = rowModel(o); model.uses = 0;
      model.radius = Math.max(Math.hypot(...PLACEABLE[o.type].size) / 2,
        model.bbox.min.distanceTo(model.bbox.max) / 2 + model.bbox.getCenter(new Vector3()).length());
      this.models.set(key, model);
    }
    const x = Math.floor(o.x / CELL), z = Math.floor(o.z / CELL), id = x + '/' + z + '/' + key;
    let b = this.batches.get(id);
    if (!b) {
      const center = new Vector3((x + .5) * CELL, 0, (z + .5) * CELL);
      b = { id, x, z, center, model, members: new Set(), slots: [], parent: this.w.objGroup,
        sphere: new Sphere(center, CELL * Math.SQRT1_2 + model.radius) };
      this.batches.set(id, b);
    }
    // Abseits des Szenenbaums: präzise Treffer mit der eigenen UID, auch vor der ersten Nahstufe.
    const group = new Mesh(model.mid, lodMat());
    group.userData = { uid: o.uid, bbox: model.bbox, asset: model.asset, ledPosition: model.ledPosition };
    group.position.set(o.x, 0, o.z); group.rotation.y = -(o.rot || 0) * Math.PI / 2; group.updateMatrixWorld();
    const sm = this.w.game.summary[this.w.facId];
    const e = { obj: o, key, group, batch: b, slot: -1, state: displayState(o, sm?.per.get(o.uid), sm) };
    this.records.set(o.uid, e); this.w.entries.set(o.uid, e);
    model.uses++; b.members.add(e); insert(e); this.dirty = true;
  }
  promote(e) {
    if (e.detail) return e.detail;
    const w = this.w, d = e.detail = w.makeEntry(e.obj);
    if (d.group.rackLamps) {
      const sm = w.game.summary[w.facId], a = sm?.per.get(d.obj.uid);
      updateRackLights(d.group, d.obj, a, powerCut(a, sm));
    }
    take(e); w.objGroup.add(d.group); d.group.updateMatrixWorld(true);
    if (d.group.isLOD) {
      const mid = d.group.levels[1];
      e.midDistance = mid.distance;
      mid.distance = Math.min(mid.distance, DETAIL + e.batch.model.radius);
      mid.hysteresis = .08;
      const far = d.group.levels[2];
      e.farDistance = far.distance;
      far.distance = Math.min(far.distance, mid.distance + 1.15);
      far.hysteresis = .08;
      w.camera.updateMatrixWorld(); d.group.update(w.camera);
    }
    w.entries.set(e.obj.uid, d); this.details.set(e.obj.uid, d);
    this.detailsChanged = true;
    return d;
  }
  dropDetail(e) {
    const d = e.detail;
    d.group.removeFromParent(); disposeTree(d.group); e.detail = null;
    this.details.delete(e.obj.uid); this.detailsChanged = true;
  }
  remove(e) {
    const b = e.batch;
    if (e.detail) this.dropDetail(e); else take(e);
    this.records.delete(e.obj.uid); this.w.entries.delete(e.obj.uid); b.members.delete(e);
    if (!b.members.size) { b.mesh.removeFromParent(); b.mesh.dispose(); this.batches.delete(b.id); }
    if (!--b.model.uses) { b.model.mid.dispose(); b.model.far.dispose(); this.models.delete(e.key); }
  }
  dispose() {
    for (const e of this.records.values()) this.remove(e);
  }
  status(sm) {
    for (const e of this.records.values()) {
      const a = sm.per.get(e.obj.uid), s = displayState(e.obj, a, sm);
      if (e.state === s) continue;
      e.state = s;
      if (e.detail?.group.rackLamps) updateRackLights(e.detail.group, e.obj, a, powerCut(a, sm));
      if (e.slot < 0) continue;
      e.batch.mesh.setColorAt(e.slot, displayColor(s)); e.batch.mesh.instanceColor.needsUpdate = true;
    }
  }
  *around(x, z, radius) {
    for (const b of this.batches.values()) {
      const r = radius + b.model.radius;
      if (Math.abs(b.center.x - x) > CELL / 2 + r || Math.abs(b.center.z - z) > CELL / 2 + r) continue;
      for (const e of b.members) if ((e.obj.x - x) ** 2 + (e.obj.z - z) ** 2 <= r * r) yield e;
    }
  }
  limitDetails() {
    const w = this.w, p = w.camera.position, ranked = this.ranked;
    ranked.length = 0;
    for (const uid of this.details.keys()) {
      const e = this.records.get(uid);
      if (!e?.detail?.group.isLOD) continue;
      const q = e.group.position;
      const behind = (q.x-p.x)*this.view.x + (q.y-p.y)*this.view.y + (q.z-p.z)*this.view.z < 0;
      const aimed = uid === w.aim?.uid || uid === w.focusUid;
      e.rank = p.distanceToSquared(q) + (behind ? 16 : 0) - (aimed ? 100 : 0);
      ranked.push(e);
    }
    ranked.sort(byDistance);
    for (let i=0;i<ranked.length;i++) {
      const e = ranked[i], levels = e.detail.group.levels;
      const hi = DETAIL+e.batch.model.radius;
      // Im engen Gang teilen sich viele Geräte denselben Abstand zur Kamera.
      levels[1].distance = i < 2 ? Math.min(e.midDistance,hi) : 0;
      levels[2].distance = i < 10 ? Math.min(e.farDistance,hi+1.15) : 0;
    }
    ranked.length = 0;
  }
  update(deadline = performance.now() + 4) {
    const w = this.w, p = w.camera.position;
    w.camera.getWorldDirection(this.view);
    const aim = w.focusUid ?? w.aim?.uid;
    if (!this.dirty && this.last.distanceToSquared(p) < .20 ** 2) {
      if (this.lastAim !== aim || this.facing.dot(this.view) < .985) {
        this.lastAim = aim; this.facing.copy(this.view); this.limitDetails();
      }
      return;
    }
    if (performance.now() >= deadline) { this.dirty = true; return; }
    this.last.copy(p); this.facing.copy(this.view); this.lastAim = aim; this.dirty = false;
    for (const [uid] of this.details) {
      const e = this.records.get(uid);
      if (!e || uid === w.aim?.uid || uid === w.selected || uid === w.placing?.moveUid || uid === w.install?.uid || uid === w.focusUid) continue;
      if (p.distanceTo(e.group.position) < INDIVIDUAL + HYSTERESIS + e.batch.model.radius) continue;
      if (performance.now() >= deadline) { this.dirty = true; return; }
      this.dropDetail(e); w.entries.set(uid, e); insert(e);
    }
    for (const b of this.batches.values()) {
      const mid = b.mesh.geometry === b.model.mid;
      const r = (mid ? 6.5 : 5.25) + b.model.radius;
      const dx = Math.max(0, Math.abs(b.center.x - p.x) - CELL / 2);
      const dz = Math.max(0, Math.abs(b.center.z - p.z) - CELL / 2);
      b.mesh.geometry = dx * dx + dz * dz + p.y * p.y < r * r ? b.model.mid : b.model.far;
    }
    for (const e of this.around(p.x, p.z, INDIVIDUAL)) {
      if (e.detail || p.distanceTo(e.group.position) > INDIVIDUAL + e.batch.model.radius) continue;
      if (performance.now() > deadline) { this.dirty = true; break; }
      this.promote(e);
    }
    this.limitDetails();
  }
}
