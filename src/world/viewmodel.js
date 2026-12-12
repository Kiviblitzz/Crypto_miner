// Ego-Ansicht: eigene Hände (modelliert: Handrücken, Fingerglieder, Daumen, Hoodie-Ärmel mit Bündchen),
// Bau-Tablet beim Platzieren, Taschenlampe, Karton beim Paket-Tragen. Wird in einer eigenen Szene über das Bild gezeichnet
// (Tiefenpuffer geleert), damit die Hände nie in Wände oder Geräte hineinragen.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { hasAsset, assetScene } from './assets.js';
import { objectModel } from './models.js';
import { batchByMaterial } from './betrieb3d.js';
import { libMaterial } from './materials.js';

const capsule = (r, len, seg = 10) => { const g = new THREE.CapsuleGeometry(r, len, 4, seg); g.rotateX(Math.PI / 2); return g; };
const profile = (rows, sides) => new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)), sides);

function finger(length, width, bend) {
  const radius = length / bend;
  const geo = profile([[0, 0], [width * .90, .002], [width, length * .18],
    [width * .85, length * .43], [width * .89, length * .58],
    [width * .74, length * .83], [width * .49, length * .96], [0, length]], 10);
  const { position, normal } = geo.attributes;
  for (let i = 0; i < position.count; i++) {
    const a = position.getY(i) / radius, c = Math.cos(a), s = Math.sin(a), r = position.getZ(i);
    position.setXYZ(i, position.getX(i), radius * (c - 1) + r * c, -(radius + r) * s);
    const ny = normal.getY(i), nz = normal.getZ(i);
    normal.setXYZ(i, normal.getX(i), nz * c - ny * s, -nz * s - ny * c);
  }
  return geo;
}

export class ViewModel {
  constructor(camera) {
    this.camera = camera;
    // Eigene Szene + Licht für die Hände
    this.scene = new THREE.Scene();
    this.hemi = new THREE.HemisphereLight(0xfff6ea, 0x3a3f4a, 1.4); this.scene.add(this.hemi);
    const key = (this.key = new THREE.DirectionalLight(0xffffff, 1.6)); key.position.set(0.6, 1, 0.4); this.scene.add(key);
    this.root = new THREE.Group(); this.scene.add(this.root);
    const sleeve = libMaterial('stoff_blau');
    const cuffM = new THREE.MeshStandardMaterial({ color: 0x353c47, roughness: 0.95 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xdba582, roughness: 0.60 });
    const nail = new THREE.MeshStandardMaterial({ color: 0xe1b69d, roughness: 0.55 });
    this.mats = { sleeve, cuffM, skin, nail };
    this.right = this.makeArm(1); this.root.add(this.right);
    this.left = this.makeArm(-1); this.root.add(this.left);
    this.contact = new THREE.Vector3(); this.grip = this.cleanRaise = this.actionReach = this.reach = 0;
    // Bau-Tablet (abgerundetes Gehäuse, Rahmen, Kamera, Bildschirm)
    this.tablet = new THREE.Group(); this.root.add(this.tablet);
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a1c21, roughness: 0.35, metalness: 0.4 });
    const bump = new THREE.MeshStandardMaterial({ color: 0xff9f1a, roughness: 0.6 });
    this.tablet.add(new THREE.Mesh(new RoundedBoxGeometry(0.27, 0.18, 0.014, 3, 0.006), bump));
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.256, 0.166, 0.012, 3, 0.005), dark); body.position.z = 0.002; this.tablet.add(body);
    const camDot = new THREE.Mesh(new THREE.CircleGeometry(0.003, 12), new THREE.MeshStandardMaterial({ color: 0x333a48, roughness: 0.1, metalness: 0.8 })); camDot.position.set(0, 0.078, 0.0085); this.tablet.add(camDot);
    const c = document.createElement('canvas'); c.width = 256; c.height = 160; this.tabCanvas = c;
    this.tabTex = new THREE.CanvasTexture(c); this.tabTex.colorSpace = THREE.SRGBColorSpace;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.236, 0.146), new THREE.MeshBasicMaterial({ map: this.tabTex, toneMapped: false })); scr.position.z = 0.0085; this.tablet.add(scr);
    this.tablet.visible = false; this.left.visible = false;
    // Taschenlampe (beleuchtet die Welt, hängt an der Kamera)
    this.lamp = new THREE.SpotLight(0xfff2d8, 0, 22, 0.46, 0.6, 1.4);
    this.lamp.position.set(0.12, -0.08, 0); camera.add(this.lamp); camera.add(this.lamp.target); this.lamp.target.position.set(0, 0, -2.5);
    this.lampOn = false;
    this.t = 0; this.raise = 0; this.detail = false;
    this.box = null; this.fx = []; this.disposeFn = null; // Karton in den Händen, laufende Weglege-/Auspack-Bewegungen; Freigeben setzt die Welt (models.disposeTree)
    this.setCleaning(true); this.setCleaning(false);
    this.root.traverse((o) => { o.frustumCulled = false; });
  }
  // Unterarm im Ärmel + Hand (side 1 = rechts, -1 = links). Vorne = -Z, Handrücken zeigt nach oben.
  makeArm(side) {
    const { sleeve, cuffM, skin, nail } = this.mats;
    const g = new THREE.Group();
    const slv = new THREE.Mesh(profile([[0, -.22], [.056, -.22], [.060, -.12], [.056, 0],
      [.050, .105], [.052, .135], [.047, .151], [.050, .169], [.047, .191]], 20), sleeve);
    slv.rotation.x = -Math.PI / 2; slv.position.z = 0.12; g.add(slv);
    const cuff = new THREE.Mesh(profile([[.047, .19], [.048, .198], [.046, .213],
      [.045, .232], [.043, .235], [.031, .235]], 20), cuffM);
    cuff.rotation.copy(slv.rotation); cuff.position.copy(slv.position); g.add(cuff);
    for (let i = 0; i < 20; i++) {
      const a = i * Math.PI / 10;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(.0028, .0018, .031), cuffM);
      rib.position.set(-.046 * Math.sin(a), .046 * Math.cos(a), -.095);
      rib.rotation.set(.07, 0, a, 'ZYX'); g.add(rib);
    }
    const seam = new THREE.CatmullRomCurve3([[0, .058, .29], [0, .057, .12],
      [.006, .050, .017], [.01, .047, -.064]].map(p => new THREE.Vector3(...p)));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(seam, 10, .0015, 5), cuffM));
    const wrist = new THREE.Mesh(capsule(.027, .036, 12), skin);
    wrist.scale.set(1.24, .69, 1); wrist.position.z = -.123; g.add(wrist);
    const hand = new THREE.Group(); hand.position.set(0, 0.002, -0.125); hand.rotation.set(-0.08, 0, side * -0.06); g.add(hand);
    const palm = new THREE.Mesh(profile([[0,-.009],[.025,-.006],[.032,.009],
      [.036,.025],[.037,.044],[.033,.057],[.022,.065],[0,.068]], 20), skin);
    palm.rotation.x = -Math.PI / 2; palm.scale.z = .43; hand.add(palm);
    const pad = new THREE.Mesh(capsule(.014, .018), skin);
    pad.scale.set(1.12,.74,1); pad.position.set(-side*.020,-.009,-.027);
    pad.rotation.y = side*.37; hand.add(pad);
    const flex = [];
    const digit = (length, width, bend, x, y, z, yaw, roll = 0) => {
      const f = new THREE.Mesh(finger(length, width, bend*.47), skin);
      f.position.set(x, y, z); f.rotation.set(0, yaw, roll); hand.add(f);
      const n = new THREE.Mesh(new RoundedBoxGeometry(width * 1.16, .002, length * .19, 1, .001), nail);
      const nailPose = angle => {
        const a = angle * .82, r = length / angle + width * .68;
        n.position.set(0, r * Math.cos(a) - length / angle, -r * Math.sin(a));
        n.rotation.x = -a;
      };
      nailPose(bend*.47); f.add(n);
      flex.push(() => {
        const angle = bend * 1.94;
        f.geometry.dispose(); f.geometry = finger(length, width, angle);
        f.rotation.y *= .55; nailPose(angle);
      });
    };
    for (const [i, length] of [.055, .061, .057, .045].entries()) {
      digit(length, i === 3 ? .008 : .0095, .99 + i * .10, side * (-.026 + i * .0175),
        .003, -.057 + Math.abs(1 - i) * .002, side * (1.3 - i) * .07);
    }
    digit(.052, .012, .66, -side * .025, -.005, -.025, side * .70, side * .49);
    const arm = new THREE.Group(); batchByMaterial(g, arm);
    for (const close of flex) close();
    const closed = new THREE.Group(); batchByMaterial(g, closed);
    arm.userData.flex = [];
    for (let i = 0; i < arm.children.length; i++) {
      const mesh = arm.children[i], target = closed.children[i].geometry;
      if (mesh.material === skin || mesh.material === nail) {
        mesh.geometry.morphAttributes.position = [target.attributes.position];
        mesh.geometry.morphAttributes.normal = [target.attributes.normal];
        mesh.updateMorphTargets(); arm.userData.flex.push(mesh.morphTargetInfluences);
      }
      target.dispose();
    }
    g.traverse(o => o.geometry?.dispose());
    return arm;
  }
  setTablet(text) {
    const g = this.tabCanvas.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, 160); grd.addColorStop(0, '#3a2b22'); grd.addColorStop(1, '#241a14');
    g.fillStyle = grd; g.fillRect(0, 0, 256, 160);
    g.strokeStyle = 'rgba(255,214,160,0.08)'; for (let x = 8; x < 256; x += 16) { g.beginPath(); g.moveTo(x, 44); g.lineTo(x, 126); g.stroke(); } for (let y = 44; y < 128; y += 16) { g.beginPath(); g.moveTo(8, y); g.lineTo(248, y); g.stroke(); }
    g.fillStyle = '#ffc23a'; g.font = '700 22px Fredoka, Nunito, sans-serif'; g.fillText('Bauen', 14, 32);
    g.fillStyle = '#fff4e6'; g.font = '600 18px Nunito, sans-serif';
    const words = String(text || '').split(' '); let line = '', y = 68;
    for (const w of words) { if ((line + w).length > 22) { g.fillText(line, 14, y); y += 24; line = ''; } line += w + ' '; }
    g.fillText(line, 14, y);
    g.fillStyle = '#c9b8a3'; g.font = '700 15px Nunito, sans-serif'; g.fillText('Klick = setzen · R = drehen', 14, 148);
    this.tabTex.needsUpdate = true;
  }
  toggleLamp() { this.lampOn = !this.lampOn; this.lamp.intensity = this.lampOn ? 15 : 0; return this.lampOn; }
  setCleaning(on) {
    if (on && !this.can) {
      this.can = hasAsset('air_can') ? assetScene('air_can', { lod: 0 }) :
        new THREE.Mesh(new THREE.CylinderGeometry(.033, .033, .18, 12).translate(0, .09, 0), this.mats.cuffM);
      this.can.rotation.set(-.22, Math.PI - .45, -.12);
      this.trigger = this.can.getObjectByName('trigger');
      this.root.add(this.can);
    }
    if (this.can) this.can.visible = on;
  }
  carryDevice(o) {
    const model = objectModel(o), size = model.userData.bbox.getSize(new THREE.Vector3());
    const scale = Math.min(1, .50 / size.x, .38 / size.y, .48 / size.z);
    model.scale.setScalar(scale); size.multiplyScalar(scale);
    // Die gebackene mittlere Stufe enthält Gehäuse, Etiketten und Bestückung.
    if (model.isLOD) {
      let level = Math.min(1, model.levels.length - 1), meshes = 0;
      model.levels[level].object.traverse(m => { if (m.isMesh) meshes++; });
      if (meshes > 8) level = model.levels.length - 1;
      model.autoUpdate = false;
      model.levels.forEach((part, i) => { part.object.visible = i === level; });
    }
    this.setCarry(model, size.toArray(), 'now');
    return model;
  }
  // ---------- Karton tragen (World.setCarry) ----------
  // g: Karton (house.parcelModel), size [b, h, t]; null = Hände frei. how beim Weglegen: 'drop' (sinkt schnell weg) | 'now' (sofort weg, z. B. Laden)
  setCarry(g, size, how = 'drop') {
    const b = this.box;
    if (b) { this.box = null; if (how === 'now') this.free(b.g); else this.fx.push({ g: b.g, t: 0, kind: 'drop', y0: b.g.position.y, x0: b.g.position.x }); }
    if (!g) return;
    g.rotation.order = 'YXZ'; g.traverse((o) => { o.frustumCulled = false; if (o.isMesh) o.castShadow = o.receiveShadow = false; });
    const bounds = g.userData.bbox, pivot = new THREE.Vector3();
    if (bounds) { bounds.getCenter(pivot); pivot.y = bounds.min.y; pivot.multiply(g.scale); }
    this.root.add(g); this.box = { g, size, pivot, k: 0, walk: 0, low: 0, nudge: 0 };
  }
  // Auspacken: der Karton in der Hand wird gegen den offenen (house.openParcelModel) getauscht – Klappen gehen auf, dann sinkt er aus dem Bild
  unpack(open) {
    const b = this.box; if (!b) { this.free(open); return; }
    this.box = null; open.position.copy(b.g.position); open.rotation.copy(b.g.rotation); open.rotation.order = 'YXZ';
    open.traverse((o) => { o.frustumCulled = false; }); this.root.add(open); this.free(b.g);
    this.fx.push({ g: open, t: 0, kind: 'open', y0: open.position.y, x0: open.position.x });
  }
  nudge() { if (this.box) this.box.nudge = 1; } // Abstellen ging nicht: kurz rütteln
  free(g) { this.root.remove(g); this.disposeFn?.(g); }
  setDetail(detail) {
    if (this.detail === detail) return;
    this.detail = detail;
    this.updateCarryHands();
  }
  updateCarryHands() {
    const b = this.box;
    if (!b || this.tablet.visible || this.can?.visible) return;
    this.right.visible = this.left.visible = this.detail && b.g.visible && b.low < .65;
    if (!this.right.visible) return;
    const [w, h, d] = b.size;
    for (let side = -1; side <= 1; side += 2) {
      const arm = side > 0 ? this.right : this.left;
      arm.position.set(-side * (w / 2 + .012), Math.max(h*.58,h-.022), -d / 2 + Math.min(.087, d * .40));
      arm.position.add(b.pivot).applyQuaternion(b.g.quaternion).add(b.g.position);
      arm.rotation.set(.12, side*.12, -side*1.35);
      arm.position.sub(this.contact.set(0, 0, -.169).applyQuaternion(arm.quaternion));
    }
  }
  updateCarry(dt, { moving, bob, placing, uiOpen, focus }) {
    // Karton vorne unten im Bild: Oberkante 0,24 m unter den Augen, Vorderkante 0,5 m davor – Deckel mit Etikett und ein Stück Vorderseite, das untere Viertel des Bildes.
    // Wackelt beim Laufen (Kopfwippen), atmet im Stand; hinter Fenstern tiefer, beim Bauen (Tablet) und am Monitor ganz weg
    const b = this.box, TOP = -0.24, Z0 = -0.5;
    if (b) {
      const [, h, d] = b.size, ph = bob * 0.5;
      b.k = Math.min(1, b.k + dt / 0.32); const up = 1 - (1 - b.k) ** 3; // Aufheben: kommt von unten ins Bild
      b.walk += ((moving ? 1 : 0) - b.walk) * Math.min(1, dt * 6);
      b.low += ((placing || focus ? 1 : uiOpen ? 0.55 : 0) - b.low) * Math.min(1, dt * 8);
      b.nudge = Math.max(0, b.nudge - dt * 2.5); const nz = Math.sin(b.nudge * 30) * 0.012 * b.nudge;
      const sx = Math.sin(ph) * 0.014 * b.walk + nz, sy = Math.abs(Math.cos(ph)) * 0.012 * b.walk + Math.sin(this.t * 1.6) * 0.003;
      b.g.position.set(sx, TOP - h + sy - (1 - up) * 0.4 - b.low * 0.5, Z0 - d / 2);
      b.g.rotation.set(-0.08 + Math.sin(ph * 2) * 0.012 * b.walk, Math.PI + Math.sin(ph) * 0.03 * b.walk, Math.sin(ph) * 0.03 * b.walk); // Deckel leicht zur Kamera (Reihenfolge YXZ, um 180° gedreht: negatives x kippt zur Kamera), Etikett lesbar (Inhalt der Vorlage ist um 180° gedreht)
      b.g.position.sub(this.contact.copy(b.pivot).applyQuaternion(b.g.quaternion));
      b.g.visible = b.low < 0.97;
    }
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.t += dt; const g = f.g;
      if (f.kind === 'drop') { const k = Math.min(1, f.t / 0.22); g.position.y = f.y0 - k * k * 0.45; if (k >= 1) { this.fx.splice(i, 1); this.free(g); } continue; }
      // Klappen auf und zur Kamera kippen (0,25 s), kurz hineinschauen (Polsterpapier, Inhalt), dann sinkt er aus dem Bild (bis 0,85 s)
      const op = Math.min(1, f.t / 0.25), e = 1 - (1 - op) ** 3, [fa, fb] = g.userData.flaps || [];
      if (fa) fa.rotation.x = 2.0 * e; if (fb) fb.rotation.x = -2.0 * e;
      const sink = Math.max(0, (f.t - 0.5) / 0.35); g.position.y = f.y0 + 0.1 * e - sink * sink * 0.6; g.rotation.x = -0.08 - 0.62 * e + sink * 0.4;
      if (f.t >= 0.85) { this.fx.splice(i, 1); this.free(g); }
    }
  }
  update(dt, state) {
    const { moving, bob, placing, visible, uiOpen } = state;
    this.t += dt;
    this.root.visible = visible;
    // Szene folgt der Kamera
    this.root.position.copy(this.camera.position); this.root.quaternion.copy(this.camera.quaternion);
    const want = placing ? 1 : 0; this.raise += (want - this.raise) * Math.min(1, dt * 8);
    const sway = Math.sin(this.t * 1.6) * 0.004, walkX = moving ? Math.sin(bob * 0.5) * 0.012 : 0, walkY = moving ? Math.abs(Math.cos(bob * 0.5)) * 0.012 : 0;
    const low = uiOpen ? 0.12 : 0;
    // Rechte Hand: ruhig unten rechts, beim Bauen zum Tablet
    const putzen = !!this.can?.visible;
    const ease = 1 - Math.exp(-dt * 11);
    this.cleanRaise += (Number(putzen) - this.cleanRaise) * ease;
    this.reach += (this.actionReach - this.reach)*ease;
    this.grip += ((putzen ? 1 : this.box ? .83 : Math.max(this.raise*.62,this.reach*.67)) - this.grip) * ease;
    for (const flex of this.right.userData.flex) flex[0] = this.grip;
    for (const flex of this.left.userData.flex) flex[0] = this.grip;
    this.right.visible = this.raise > 0.05 || putzen || this.reach > .04;
    if (this.reach > .04) {
      this.right.position.set(.20 - this.reach*.11 + walkX,-.30 + this.reach*.19 + sway,-.29-this.reach*.16);
      this.right.rotation.set(.24,.24,-.72*this.reach);
    }
    if (putzen) {
      this.can.position.set(.16 + walkX, -.32 + sway + walkY - low - (1-this.cleanRaise)*.18, -.50);
      this.right.rotation.set(.22, .58, -1.32);
      this.right.position.copy(this.can.position).add(this.contact.set(.035,.128,.008).applyQuaternion(this.can.quaternion));
      this.right.position.sub(this.contact.set(0,0,-.18).applyQuaternion(this.right.quaternion));
      if (this.trigger) this.trigger.rotation.x = -.20*this.grip;
    }
    this.left.visible = this.tablet.visible = this.raise > 0.05;
    this.tablet.position.set(-0.02 + walkX, -0.2 + walkY - (1 - this.raise) * 0.2, -0.42);
    this.tablet.rotation.set(-0.55, 0.06, 0.02);
    if (this.tablet.visible) {
      for (let side = -1; side <= 1; side += 2) {
        if (side > 0 && putzen) continue;
        const arm = side > 0 ? this.right : this.left;
        arm.rotation.set(.30, side*.29, -side*1.15);
        arm.position.copy(this.tablet.position).add(this.contact.set(side*.138,-.048,-.004).applyQuaternion(this.tablet.quaternion));
        arm.position.sub(this.contact.set(0,0,-.178).applyQuaternion(arm.quaternion));
      }
    }
    this.updateCarry(dt, state);
    if (this.detail) this.updateCarryHands();
  }
}
