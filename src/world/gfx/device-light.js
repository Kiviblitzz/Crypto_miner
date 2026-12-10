import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PLACEABLE } from '../../data/hardware.js';

const scale = new THREE.Vector3(), center = new THREE.Vector3(), matrix = new THREE.Matrix4();
const up = new THREE.Vector3(0,1,0);
const plume = new THREE.Vector3();
const green = new THREE.Color(0x54cd91), amber = new THREE.Color(0xffa340), dark = new THREE.Color(0);

// Hülle und Leuchtpunkt teilen sich im Spiegel einen Draw-Call. Der Punkt sitzt an der Front.
function reflectionBody() {
  const body = new THREE.BoxGeometry(1,1,1), led = new THREE.PlaneGeometry(.095,.06).translate(0,.40,.504);
  for (const [g,radiance] of [[body,0],[led,3]]) {
    g.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(radiance),3));
  }
  const out = mergeGeometries([body,led]); body.dispose(); led.dispose(); return out;
}

export class DeviceLights {
  constructor() {
    this.plane = new THREE.PlaneGeometry(1,1); this.body = reflectionBody();
    this.spillMat = new THREE.ShaderMaterial({
      uniforms:{ power:{value:1}, dayScale:{value:1} }, transparent:true, depthWrite:false, blending:THREE.CustomBlending,
      blendSrc:THREE.DstAlphaFactor, blendDst:THREE.OneFactor,
      blendSrcAlpha:THREE.ZeroFactor, blendDstAlpha:THREE.OneFactor,
      vertexShader:`varying vec2 tile; varying vec3 tint;
        void main() {
          tile=uv; tint=instanceColor;
          if (dot(tint,tint)<.001) { gl_Position=vec4(2.,2.,2.,1.); return; }
          vec3 front=normalize(instanceMatrix[2].xyz), side=normalize(instanceMatrix[0].xyz);
          vec3 p=instanceMatrix[3].xyz + instanceMatrix[2].xyz*.51;
          float width=clamp(2.8*length(instanceMatrix[0].xyz),.24,1.8);
          p += side*position.x*width + front*(position.y+.32)*.5;
          p.y=.011; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`varying vec2 tile; varying vec3 tint; uniform float power, dayScale;
        void main(){ vec2 p=tile*2.-1.; float fall=max(0.,1.-dot(p,p));
          gl_FragColor=vec4(tint*(power*dayScale*.095*fall*fall),0.); }`,
      side:THREE.DoubleSide, forceSinglePass:true,
    });
    this.mirrorMat = new THREE.MeshBasicMaterial({ vertexColors:true });
    this.capacity = 0; this.hot = [];
  }
  allocate(w, capacity) {
    for (const mesh of [this.spill,this.reflected]) if (mesh) { mesh.removeFromParent(); mesh.dispose(); }
    this.capacity = capacity;
    this.spill = new THREE.InstancedMesh(this.plane,this.spillMat,capacity);
    this.spill.name = 'LED-Schein'; this.spill.raycast = () => {}; this.spill.frustumCulled = false;
    this.spill.setColorAt(0,dark);
    this.reflected = new THREE.InstancedMesh(this.body,this.mirrorMat,capacity);
    this.reflected.instanceMatrix = this.spill.instanceMatrix;
    this.reflected.instanceColor = this.spill.instanceColor;
    this.spill.count = this.reflected.count = 0;
    this.reflected.frustumCulled = false;
    w.scene.add(this.spill);
  }
  sync(w,sm) {
    if (this.capacity < w.entries.size || !this.spill) this.allocate(w,Math.max(16,2**Math.ceil(Math.log2(w.entries.size || 1))));
    this.spillMat.visible = w.facId !== 'halle' && w.facId !== 'rz';
    let count = 0;
    for (const [uid,e] of w.entries) {
      const kind = PLACEABLE[e.obj.type]?.kind;
      if (kind !== 'device' && kind !== 'rig' && kind !== 'holder') continue;
      const box = e.group.userData.bbox;
      if (!box || w.placing?.moveUid === uid) continue;
      box.getSize(scale); box.getCenter(center);
      matrix.makeRotationY(-(e.obj.rot || 0)*Math.PI/2);
      const back = e.group.userData.ledPosition?.z < center.z;
      center.applyMatrix4(matrix); center.x+=e.obj.x; center.z+=e.obj.z;
      if (back) { scale.x *= -1; scale.z *= -1; }
      matrix.scale(scale); matrix.setPosition(center);
      const a = sm?.per.get(uid);
      const running = a?.watt>0 && !sm.tripped && !sm.circuits?.[a.ck]?.tripped;
      this.spill.setMatrixAt(count,matrix);
      this.spill.setColorAt(count++,running ? (a.tDev>=38 ? amber : green) : dark);
    }
    this.spill.count = this.reflected.count = count;
    this.spill.instanceMatrix.needsUpdate = this.spill.instanceColor.needsUpdate = true;
  }
  neighbors(w,details,sm) {
    // Vier vorhandene Lichtplätze reichen, um auch benachbarte Gehäuse zu treffen.
    const near = [], p = w.camera.position;
    const dayScale = 1 - .8 * (w.sunUp || 0);
    this.spillMat.uniforms.dayScale.value = dayScale;
    for (const e of details.values()) {
      const a = sm.per.get(e.obj.uid);
      if (!e.running || sm.tripped || sm.circuits?.[a?.ck]?.tripped || w.empire || w.placing?.moveUid===e.obj.uid ||
        !['device','rig','holder'].includes(PLACEABLE[e.obj.type]?.kind)) continue;
      const d = e.group.position.distanceToSquared(p);
      if (d<36) near.push({ e,d });
    }
    near.sort((a,b)=>a.d-b.d);
    this.hot = near.filter(({e,d})=>d<16 && sm.per.get(e.obj.uid)?.tDev>38).slice(0,4);
    w.towerLights.forEach((l,i) => {
      const e = near[i]?.e;
      if (!e) { l.intensity=0; return; }
      const box = e.group.userData.bbox;
      const led = e.group.userData.ledPosition;
      if (led) {
        const side = led.z < (box.min.z + box.max.z)/2 ? -1 : 1;
        center.copy(led); center.z += side*.045;
      } else center.set((box.min.x+box.max.x)/2,box.max.y*.8,box.max.z+.045);
      center.applyAxisAngle(up,e.group.rotation.y);
      l.position.copy(e.group.position).add(center);
      l.color.copy(sm.per.get(e.obj.uid)?.tDev>=38 ? amber : green);
      l.distance=.5; l.intensity=.065*dayScale;
    });
  }
  exhaust(w,u) {
    const zone=u.heatZone.value, camera=w.camera;
    zone.z=0;
    if (!this.hot.length || w.empire || w.heatMode || w.focusK>0 || !w.pw) return;
    camera.updateMatrixWorld();
    for (const {e} of this.hot) {
      if (e.obj.uid===w.placing?.moveUid || w.entries.get(e.obj.uid)?.obj !== e.obj) continue;
      const box=e.group.userData.bbox;
      plume.set(0,box.max.y*.8+.20,box.min.z-.14).applyAxisAngle(up,e.group.rotation.y).add(e.group.position);
      plume.applyMatrix4(camera.matrixWorldInverse);
      const depth=-plume.z, distance=plume.length();
      if (depth<.18 || distance>3.2) continue;
      plume.applyMatrix4(camera.projectionMatrix);
      if (Math.abs(plume.x)>1 || Math.abs(plume.y)>1) continue;
      const p=camera.projectionMatrix.elements;
      zone.set(plume.x*.5+.5,plume.y*.5+.5,.10*p[0]/depth,.18*p[5]/depth);
      const fade=THREE.MathUtils.smoothstep(3.2-distance,0,1.4);
      u.heatData.value.set(plume.z*.5+.4999,fade*1.25/w.renderer.domElement.width,w.t);
      return;
    }
  }
  dispose() {
    for (const m of [this.spill,this.reflected]) if (m) { m.removeFromParent(); m.dispose(); }
    for (const r of [this.body,this.plane,this.spillMat,this.mirrorMat]) r.dispose();
  }
}
