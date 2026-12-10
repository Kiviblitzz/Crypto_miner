import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seeded } from './pbr.js';

const skylights = [.32,.70], paneOffsets = [-.54,0,.54];
let hiddenCeiling;

// Die Sonnenkarte sieht dieselben sechs Öffnungen wie die Spielerkamera.
export function roofWindows(room, def, ultra) {
  if (def.style !== 'warehouse' || !room.ceil) return;
  const ceil=room.ceil;
  if (ultra && !room.openRoof) {
    const {w,d}=def, geos=[], z=d*.44, slots=skylights.flatMap(f=>paneOffsets.map(offset=>w*f+offset));
    const strip=(x0,x1,z0,z1)=>{
      const g=new THREE.PlaneGeometry(x1-x0,z1-z0).translate((x0+x1-w)/2,(z0+z1-d)/2,0);
      const {position,uv}=g.attributes;
      for (let i=0;i<position.count;i++) uv.setXY(i,position.getX(i)/w+.5,position.getY(i)/d+.5);
      geos.push(g);
    };
    strip(0,w,0,z-.32); strip(0,w,z+.32,d);
    let left=0;
    for (const x of slots) { strip(left,x-.255,z-.32,z+.32); left=x+.255; }
    strip(left,w,z-.32,z+.32);
    room.openRoof=new THREE.Mesh(mergeGeometries(geos),ceil.material);
    geos.forEach(g=>g.dispose());
    room.openRoof.castShadow=room.openRoof.receiveShadow=true;
    ceil.add(room.openRoof);
    hiddenCeiling ||= new THREE.MeshBasicMaterial({visible:false}); hiddenCeiling.userData.shared=true;
  }
  if (room.openRoof) {
    room.openRoof.visible=ultra;
    ceil.material=ultra ? hiddenCeiling : room.openRoof.material;
  }
}

export function lightShafts(def, lights, ultra = false) {
  if (def.style === 'datacenter') return null;
  const sources = [], lamp = (p) => ({ p, end:[p[0],0.25,p[2]], radius:Math.min(2.1, p[1]*0.26), day:0 });
  if (def.style === 'bedroom') sources.push({ p:[1.5,1.9,0.12], end:[2.3,0.35,2.1], radius:0.54, day:1 });
  if (def.style === 'basement') for (const x of [1.7,4.1]) sources.push({ p:[x,2.03,0.1], end:[x+0.28,0.45,1.7], radius:0.38, day:1 });
  if (def.style === 'workshop') sources.push({ p:[def.w-0.1,2.8,4.25], end:[def.w-3.2,0.12,4.55], radius:0.8, day:1 });
  const roof = ultra && def.style === 'warehouse';
  if (roof) for (const x of skylights.map(f=>def.w*f)) {
    sources.push({ p:[x,def.h-.05,def.d*.44], end:[x+1.25,.04,def.d*.44+2.2], radius:1.55, day:1 });
  }
  if (ultra && def.style === 'fjord') for (const x of [4,20,36,52].filter(x=>x<def.w)) {
    sources.push({ p:[x,def.h*.66,.14], end:[x+3,.08,7.2], radius:2.4, day:1 });
  }
  if (!ultra && def.tier >= 3) for (const spec of lights.filter(l => l.shadow).slice(0,8)) sources.push(lamp(spec.pos));
  if (!sources.length) return null;
  const group = new THREE.Group(), geos = [], motes = [], sun = [], random = seeded(def.id);
  const uniforms = { time:{value:0}, light:{value:new THREE.Vector2(1,1)} };
  if (ultra) {
    uniforms.sunSlope = { value:new THREE.Vector2() };
    uniforms.invRoomHeight = { value:1/def.h };
  }
  const shared = { uniforms, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false };
  if (ultra) Object.assign(shared,{ blending:THREE.CustomBlending, blendSrc:THREE.DstAlphaFactor, blendDst:THREE.OneFactor,
    blendSrcAlpha:THREE.ZeroFactor, blendDstAlpha:THREE.OneFactor });
  const start = new THREE.Vector3(), end = new THREE.Vector3(), direction = new THREE.Vector3(), axis = new THREE.Vector3(0,1,0), rot = new THREE.Quaternion();
  for (const s of sources) {
    start.fromArray(s.p); end.fromArray(s.end); direction.subVectors(start,end);
    const length = direction.length(); rot.setFromUnitVectors(axis,direction.normalize());
    const geo = new THREE.CylinderGeometry(s.radius*(ultra ? .42 : .23),s.radius,length,ultra ? 32 : 12,1,true);
    geo.applyQuaternion(rot).translate((start.x+end.x)/2,(start.y+end.y)/2,(start.z+end.z)/2);
    geo.setAttribute('daylight',new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count).fill(s.day),1)); geos.push(geo);
    for (let i=0; i<20; i++) {
      const t=random(), r=s.radius*(0.2+0.72*t)*Math.sqrt(random()), a=random()*Math.PI*2;
      const v=new THREE.Vector3(Math.cos(a)*r,0,Math.sin(a)*r).applyQuaternion(rot).addScaledVector(start,1-t).addScaledVector(end,t);
      motes.push(v.x,v.y,v.z); sun.push(s.day);
    }
  }
  const header = 'attribute float daylight; uniform vec2 light; uniform float time; varying float power;' +
    (ultra ? 'uniform vec2 sunSlope; uniform float invRoomHeight;' : '');
  const bend = ultra ? 'p.xz += sunSlope*clamp(1.-p.y*invRoomHeight,0.,1.);' : '';
  const beam = new THREE.Mesh(mergeGeometries(geos), new THREE.ShaderMaterial({ ...shared, side:THREE.FrontSide,
    vertexShader: header + `varying vec2 tile; varying vec3 n, eye; void main(){
      tile=uv; power=mix(light.x,light.y,daylight); vec3 p=position; ${bend}
      vec4 view=modelViewMatrix*vec4(p,1.); n=normalMatrix*normal; eye=-view.xyz; gl_Position=projectionMatrix*view; }`,
    fragmentShader:`varying float power; varying vec2 tile; varying vec3 n,eye; uniform float time;
      void main(){ float grain=0.8+0.2*sin(31.*tile.y+3.*sin(18.*tile.x+time*0.14));
      float a=pow(max(0.,dot(normalize(n),normalize(eye))),${ultra ? '3.2' : '1.7'})*smoothstep(0.,0.27,tile.y)*(1.-smoothstep(.88,1.,tile.y));
      gl_FragColor=vec4(0.94,0.83,0.67,a*grain*power*${ultra ? '0.039' : '0.055'});
      ${ultra ? 'gl_FragColor.rgb *= gl_FragColor.a;' : ''} }` }));
  geos.forEach(g=>g.dispose());
  const points = new THREE.BufferGeometry();
  points.setAttribute('position',new THREE.Float32BufferAttribute(motes,3)); points.setAttribute('daylight',new THREE.Float32BufferAttribute(sun,1));
  const dust = new THREE.Points(points,new THREE.ShaderMaterial({ ...shared,
    vertexShader:header+`void main(){ vec3 p=position; ${bend} p.xz+=.035*sin(vec2(time*.23+p.y*17.,time*.18+p.x*9.));
      p.y+=.05*sin(time*.27+p.z*8.); vec4 v=modelViewMatrix*vec4(p,1.); power=mix(light.x,light.y,daylight);
      gl_Position=projectionMatrix*v; gl_PointSize=clamp(5./max(1.,-v.z),1.,2.8); }`,
    fragmentShader:`varying float power; void main(){ float a=1.-smoothstep(.08,.5,length(gl_PointCoord-.5));
      gl_FragColor=vec4(.86,.78,.67,a*power*.28);
      ${ultra ? 'gl_FragColor.rgb *= gl_FragColor.a;' : ''} }` }));
  beam.raycast = dust.raycast = () => {}; group.add(beam,dust); group.userData.lightUniforms = uniforms;
  if (roof) {
    beam.frustumCulled=dust.frustumCulled=false;
    // Zwei eingelassene Bänder im Hallendach. Die schmalen Stege trennen die Glasscheiben.
    const panes = [];
    for (const s of sources) for (const dx of paneOffsets) {
      panes.push(new THREE.PlaneGeometry(.51,.64).rotateX(Math.PI/2).translate(s.p[0]+dx,def.h-.025,s.p[2]));
    }
    const m = new THREE.MeshBasicMaterial({ color:0xfff1dc });
    const glass = new THREE.Mesh(mergeGeometries(panes),m); panes.forEach(g=>g.dispose());
    glass.userData.dayPane = true; glass.raycast = () => {}; group.add(glass); group.userData.panes = m;
  }
  return group;
}

export function roomFog(w) {
  const { def:d, scene } = w;
  if (!scene.fog || !d) return;
  const near = { keller:3.5, halle:12, fjord:25 }[w.facId];
  scene.fog.near = w.quality === 'ultra' && near ? near : d.style === 'fjord' ? 250 : 60 + Math.max(d.w,d.d)*3;
}
