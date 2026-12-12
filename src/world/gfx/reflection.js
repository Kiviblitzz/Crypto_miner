import * as THREE from 'three';
import { floorView } from './surfaces.js';

const point = new THREE.Vector3(), tint = new THREE.Color();
const structure = /^(wall_|steelBeam|fjFrame|officeCont|winFrameOld|dcFrame|baseOld|kick)/;

// Nur Lichtflächen und ihre großen Verdeckungen kommen in die Aufnahme.
// Emission aus gebackenen Möbeln steht je Ecke im selben Attribut wie in lodMat.
function fixtures(room, id) {
  const lamp = [], window = [], solid = [];
  const lampsOnly = id === 'halle' || id === 'rz';
  room.root.updateWorldMatrix(true,true);
  function visit(o, level = false) {
    if (!o.visible && !level) return;
    if (o.isLOD) {
      if (o.levels[0]) visit(o.levels[0].object,true);
      return;
    }
    const m = o.material, geo = o.geometry;
    if (o.isMesh && geo?.attributes.position && m?.visible) {
      const interior = m.name === 'window' || m.name === 'officeContGlass';
      const pane = interior || /^(hofGlass|fjordGlass)$/.test(m.name) || o.userData.dayPane;
      const glass = pane && !lampsOnly;
      const opaque = !pane && structure.test(m.name);
      const excluded = lampsOnly && (pane || m.name === 'screen' || m.name === 'bildschirm');
      const em = !excluded && geo.attributes.emis;
      const light = !excluded && m.emissive?.getHex() && !m.transparent;
      if (glass || opaque || light || em) {
        const out = glass && !interior ? window : opaque ? solid : lamp;
        const pos = geo.attributes.position, indices = geo.index, count = indices ? indices.count : pos.count;
        for (let j=0; j<count; j+=3) {
          const first = indices ? indices.getX(j) : j;
          if (!glass && !opaque && !light && em.getX(first)+em.getY(first)+em.getZ(first)<.08) continue;
          for (let k=j; k<j+3; k++) {
            const i = indices ? indices.getX(k) : k;
            point.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
            if (interior) tint.setRGB(.12,.17,.22);
            else if (glass) tint.setRGB(.86,.95,1.);
            else if (opaque) tint.setRGB(0,0,0);
            else if (light) tint.copy(m.emissive).multiplyScalar(Math.max(1,m.emissiveIntensity));
            else tint.fromBufferAttribute(em,i);
            out.push(point.x,point.y,point.z,tint.r,tint.g,tint.b);
          }
        }
      }
    }
    for (const c of o.children) visit(c);
  }
  visit(room.root);
  return [lamp,window,solid].map(vertices => {
    const buffer = new THREE.InterleavedBuffer(new Float32Array(vertices),6), g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.InterleavedBufferAttribute(buffer,3,0));
    g.setAttribute('color',new THREE.InterleavedBufferAttribute(buffer,3,3));
    g.setDrawRange(0,vertices.length/6); return g;
  });
}

export class FloorReflection {
  constructor() {
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0);
    this.camera = new THREE.PerspectiveCamera();
    this.target = new THREE.WebGLRenderTarget(1,1,{ type:THREE.HalfFloatType,
      minFilter:THREE.LinearMipmapLinearFilter, generateMipmaps:true });
    this.parts = Array.from({length:3}, () => new THREE.Mesh(new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({ vertexColors:true,side:THREE.DoubleSide })));
    this.scene.add(...this.parts);
    this.target.texture.name = 'Bodenspiegelung';
    this.view = new THREE.Matrix4(); this.projection = new THREE.Matrix4();
  }
  prepare(room, id) {
    // Ist selbst die glatteste Gebrauchsspur matt, liest der Boden keine Spiegelkarte.
    if (room.floor?.material.roughnessMap?.userData.reflective === false) {
      if (this.roomKey === room.root.uuid) this.roomKey = null;
      return;
    }
    if (room.root.visible && this.roomKey !== room.root.uuid && ['kinder','halle','rz','fjord'].includes(id)) {
      const geometry = fixtures(room, id);
      this.parts.forEach((m,i) => { m.geometry.dispose(); m.geometry = geometry[i]; m.visible = !!geometry[i].drawRange.count; });
      this.roomKey = room.root.uuid;
      this.valid = false;
    }
  }
  resize(width,height) {
    this.valid = false;
    this.target.setSize(Math.max(1,Math.ceil(width/2)),Math.max(1,Math.ceil(height/2)));
  }
  render(w, allow = true) {
    if (w.empire || w.heatMode || w.camera.position.y<=0 || this.roomKey !== w.room.root.uuid) {
      floorView.mirrorOn.value = 0; return false;
    }
    const r = w.renderer, source = w.camera, camera = this.camera;
    const devices = w.deviceLights?.reflected;
    if (devices && devices.parent !== this.scene) this.scene.add(devices);
    source.updateMatrixWorld();
    const power = w.pw ?? 1, daylight = w.sunUp || 0, version = devices?.instanceMatrix.version;
    if (!allow || (this.valid && this.view.equals(source.matrixWorld) && this.projection.equals(source.projectionMatrix) &&
      this.power === power && this.daylight === daylight && this.version === version && this.devices === devices)) {
      floorView.mirrorOn.value = this.valid ? 1 : 0; return false;
    }
    camera.position.setFromMatrixPosition(source.matrixWorld); camera.position.y *= -1;
    source.getWorldDirection(point); point.y *= -1; point.add(camera.position);
    camera.up.set(0,1,0).transformDirection(source.matrixWorld); camera.up.y *= -1;
    camera.lookAt(point); camera.updateMatrixWorld(); camera.projectionMatrix.copy(source.projectionMatrix);
    floorView.mirrorMatrix.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    this.parts[0].material.color.setScalar(w.pw ?? 1);
    this.parts[1].material.color.setScalar(.06 + 1.65*(w.sunUp || 0));
    if (devices) devices.material.color.setScalar(w.pw ?? 1);
    const old = r.getRenderTarget();
    try { r.setRenderTarget(this.target); r.render(this.scene,camera); }
    finally { r.setRenderTarget(old); }
    floorView.mirrorMap.value = this.target.texture; floorView.mirrorOn.value = 1;
    this.view.copy(source.matrixWorld); this.projection.copy(source.projectionMatrix);
    this.power = power; this.daylight = daylight; this.version = version; this.devices = devices; this.valid = true;
    return true;
  }
  dispose() {
    this.target.dispose();
    for (const m of this.parts) { m.geometry.dispose(); m.material.dispose(); }
    floorView.mirrorMap.value = null; floorView.mirrorOn.value = 0;
  }
}
