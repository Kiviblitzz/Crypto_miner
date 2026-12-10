import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seeded } from './pbr.js';

export function lightShafts(def, lights) {
  const sources = [], lamp = (p) => ({ p, end:[p[0],0.25,p[2]], radius:Math.min(2.1, p[1]*0.26), day:0 });
  if (def.style === 'bedroom') sources.push({ p:[1.5,1.9,0.12], end:[2.3,0.35,2.1], radius:0.54, day:1 });
  if (def.style === 'basement') for (const x of [1.7,4.1]) sources.push({ p:[x,2.03,0.1], end:[x+0.28,0.45,1.7], radius:0.38, day:1 });
  if (def.style === 'workshop') sources.push({ p:[def.w-0.1,2.8,4.25], end:[def.w-3.2,0.12,4.55], radius:0.8, day:1 });
  if (def.tier >= 3) for (const spec of lights.filter(l => l.shadow).slice(0,8)) sources.push(lamp(spec.pos));
  if (!sources.length) return null;
  const group = new THREE.Group(), geos = [], motes = [], sun = [], random = seeded(def.id);
  const uniforms = { time:{value:0}, light:{value:new THREE.Vector2(1,1)} };
  const shared = { uniforms, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false };
  const start = new THREE.Vector3(), end = new THREE.Vector3(), direction = new THREE.Vector3(), axis = new THREE.Vector3(0,1,0), rot = new THREE.Quaternion();
  for (const s of sources) {
    start.fromArray(s.p); end.fromArray(s.end); direction.subVectors(start,end);
    const length = direction.length(); rot.setFromUnitVectors(axis,direction.normalize());
    const geo = new THREE.CylinderGeometry(s.radius*0.23,s.radius,length,12,1,true);
    geo.applyQuaternion(rot).translate((start.x+end.x)/2,(start.y+end.y)/2,(start.z+end.z)/2);
    geo.setAttribute('daylight',new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count).fill(s.day),1)); geos.push(geo);
    for (let i=0; i<20; i++) {
      const t=random(), r=s.radius*(0.2+0.72*t)*Math.sqrt(random()), a=random()*Math.PI*2;
      const v=new THREE.Vector3(Math.cos(a)*r,0,Math.sin(a)*r).applyQuaternion(rot).addScaledVector(start,1-t).addScaledVector(end,t);
      motes.push(v.x,v.y,v.z); sun.push(s.day);
    }
  }
  const header = 'attribute float daylight; uniform vec2 light; uniform float time; varying float power;';
  const beam = new THREE.Mesh(mergeGeometries(geos), new THREE.ShaderMaterial({ ...shared, side:THREE.FrontSide,
    vertexShader: header + `varying vec2 tile; varying vec3 n, eye; void main(){
      tile=uv; power=mix(light.x,light.y,daylight); vec4 p=modelViewMatrix*vec4(position,1.);
      n=normalMatrix*normal; eye=-p.xyz; gl_Position=projectionMatrix*p; }`,
    fragmentShader:`varying float power; varying vec2 tile; varying vec3 n,eye; uniform float time;
      void main(){ float grain=0.8+0.2*sin(31.*tile.y+3.*sin(18.*tile.x+time*0.14));
      float a=pow(max(0.,dot(normalize(n),normalize(eye))),1.7)*smoothstep(0.,0.27,tile.y)*(1.-smoothstep(.88,1.,tile.y));
      gl_FragColor=vec4(0.94,0.83,0.67,a*grain*power*0.055); }` }));
  geos.forEach(g=>g.dispose());
  const points = new THREE.BufferGeometry();
  points.setAttribute('position',new THREE.Float32BufferAttribute(motes,3)); points.setAttribute('daylight',new THREE.Float32BufferAttribute(sun,1));
  const dust = new THREE.Points(points,new THREE.ShaderMaterial({ ...shared,
    vertexShader:header+`void main(){ vec3 p=position; p.xz+=.035*sin(vec2(time*.23+p.y*17.,time*.18+p.x*9.));
      p.y+=.05*sin(time*.27+p.z*8.); vec4 v=modelViewMatrix*vec4(p,1.); power=mix(light.x,light.y,daylight);
      gl_Position=projectionMatrix*v; gl_PointSize=clamp(5./max(1.,-v.z),1.,2.8); }`,
    fragmentShader:`varying float power; void main(){ float a=1.-smoothstep(.08,.5,length(gl_PointCoord-.5));
      gl_FragColor=vec4(.86,.78,.67,a*power*.28); }` }));
  beam.raycast = dust.raycast = () => {}; group.add(beam,dust); group.userData.lightUniforms = uniforms; return group;
}
