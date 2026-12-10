import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { World } from '../src/world/world.js';
import { forget, set as setPrefs } from '../src/prefs.js';
import { autoQuality } from '../src/world/gfx/quality.js';
import { assignLamps, createLamps, setupSun, shadowQuality } from '../src/world/gfx/shadows.js';
import { DeviceLights } from '../src/world/gfx/device-light.js';
import { FloorReflection } from '../src/world/gfx/reflection.js';
import { floorView } from '../src/world/gfx/surfaces.js';
import { lightShafts, roofWindows, roomFog } from '../src/world/gfx/lightshafts.js';
import { sceneAntialias } from '../src/world/gfx/post.js';
import { mat, screenSurface, setSurfaceQuality } from '../src/world/materials.js';
import { sizeStatusLed } from '../src/world/instanzen.js';
import { frameStats, SCENARIOS_TECHNIK, ultraFrames } from '../scripts/playtest/scenarios-technik.mjs';

test('Automatisch erkennt starke Karten und behält die eingelernte Stufe', () => {
  for (const gpu of ['ANGLE (AMD Radeon RX 6800 XT, D3D11)', 'NVIDIA GeForce RTX 4070 Ti', 'Radeon RX 9070 XT'])
    assert.equal(autoQuality(gpu,null,false),'ultra');
  for (const gpu of ['Radeon RX 6600', 'NVIDIA GeForce GTX 1060', 'WebKit WebGL', 'Intel UHD 680'])
    assert.equal(autoQuality(gpu,null,false),'high');
  assert.equal(autoQuality('RX 6800','high',false),'high');
  assert.equal(autoQuality('SwiftShader','high',true),'low');
});

test('Bildratenwächter schaltet nach zwei langsamen Fenstern und toleriert 59,94 Hz', t => {
  const document = Object.getOwnPropertyDescriptor(globalThis,'document');
  Object.defineProperty(globalThis,'document',{ configurable:true,value:{ hidden:false,hasFocus:()=>true } });
  t.after(() => document ? Object.defineProperty(globalThis,'document',document) : delete globalThis.document);
  const run = (hz,limit=0,throttled=false) => {
    const w = Object.assign(Object.create(World.prototype),{ quality:'ultra',gfx:{mode:'auto'},fpsLimit:limit,throttled,
      fpsMon:{ t0:0,n:0,bad:0,skipUntil:0 }, setQuality(q){this.quality=q;}, gfxSave(){} });
    for (let now=1; now<6710; now+=1000/hz) w.fpsTick(now);
    return w;
  };
  assert.equal(run(55).gfx.auto,'high');
  assert.equal(run(59.94).quality,'ultra');
  assert.equal(run(30,30).quality,'ultra');
  assert.equal(run(20,0,true).quality,'ultra');
});

test('Manuelles Ultra übersteht Neustart und Änderung einer anderen Einstellung', t => {
  const old = Object.getOwnPropertyDescriptor(globalThis,'localStorage'), store = new Map();
  Object.defineProperty(globalThis,'localStorage',{ configurable:true,value:{
    getItem:k=>store.get(k) ?? null, setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k) } });
  forget();
  t.after(() => { forget(); if (old) Object.defineProperty(globalThis,'localStorage',old); else delete globalThis.localStorage; });
  const w = Object.assign(Object.create(World.prototype),{ glName:'RX 6800',setQuality(q){this.quality=q;} });
  w.setGfxMode('ultra'); setPrefs({fps:120}); forget();
  assert.equal(w.gfxLoad().mode,'ultra'); assert.equal(w.fpsMon,null);
  w.setGfxMode('high'); forget(); assert.equal(w.gfxLoad().mode,'high');
  w.setGfxMode('auto'); forget();
  assert.equal(w.gfxLoad().mode,'auto'); assert.equal(w.quality,'ultra'); assert.ok(w.fpsMon);
});

test('Vier nächste Lampen behalten ihre Karten und Hoch bekommt sein altes Budget zurück', () => {
  const scene = new THREE.Scene(), sun = new THREE.DirectionalLight();
  const specs = Array.from({length:7},(_,i)=>({pos:[i*4,4,0],shadow:true,intensity:12,dist:10,color:0xffffff}));
  const w = { scene,sun,suns:setupSun(scene,sun),roomLights:createLamps(scene,7),def:{tier:4},quality:'ultra',
    camera:new THREE.PerspectiveCamera(),facilityLights:specs };
  shadowQuality(w); assignLamps(w);
  assert.deepEqual(w.suns.map(l=>l.shadow.mapSize.x),[4096,4096,4096]);
  const spots = w.roomLights.filter(l=>l.castShadow);
  assert.equal(spots.length,4); assert.ok(spots.every(l=>l.shadow.mapSize.x===2048));
  assert.deepEqual(w.lightSpecs.slice(0,4),specs.slice(0,4));
  w.camera.position.x=9; assignLamps(w);
  assert.deepEqual(new Set(w.lightSpecs.slice(0,4)),new Set(specs.slice(1,5)));
  assert.equal(w.lightSpecs[1],specs[1]);
  w.facilityLights=[specs[2]]; assignLamps(w);
  assert.deepEqual(spots.map(l=>l.shadow.mapSize.x).sort((a,b)=>a-b),[1,1,1,2048]);
  w.quality='high'; shadowQuality(w); assignLamps(w);
  assert.equal(w.roomLights.length,11); assert.equal(w.roomLights.filter(l=>l.castShadow).length,2);
  assert.equal(w.roomLights[0].shadow.mapSize.x,1024); assert.equal(w.suns[0].shadow.mapSize.x,2048);
  assert.ok(spots.every(l=>!l.parent));
});

test('Spiegelkamera projiziert einen Bodenpunkt auf seine Lichtquelle und lässt den Monitor aus', () => {
  const root = new THREE.Group(), lit = new THREE.MeshStandardMaterial({emissive:0xffddaa});
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(1,.1,.15),lit); lamp.position.set(1,3,-2);
  const window = new THREE.Mesh(new THREE.PlaneGeometry(2,1),new THREE.MeshBasicMaterial()); window.material.name='hofGlass';
  const monitor = new THREE.Mesh(new THREE.PlaneGeometry(2,1),screenSurface(null)); monitor.position.x=600;
  root.add(lamp,window,monitor);
  const mirror = new FloorReflection(), camera = new THREE.PerspectiveCamera(60,16/9,.05,500), room={root};
  camera.position.set(0,1.6,4); camera.lookAt(0,0,-1);
  const prev = {}, r={ domElement:{width:2560,height:1440},target:prev,getRenderTarget(){return this.target;},
    setRenderTarget(v){this.target=v;},render(scene){assert.equal(scene,mirror.scene);} };
  const world = {renderer:r,camera,room,facId:'halle',sunUp:.9};
  mirror.prepare(room,'halle'); mirror.resize(2560,1440); mirror.render(world);
  assert.equal(r.target,prev); assert.equal(mirror.target.width,1280); assert.equal(mirror.target.height,720);
  assert.deepEqual(mirror.parts.map(p=>p.geometry.drawRange.count),[36,0,0]);
  assert.equal(floorView.mirrorOn.value,1);
  const eye = mirror.camera.position, floor = eye.clone().lerp(lamp.position,-eye.y/(lamp.position.y-eye.y));
  const uv = p=>p.clone().applyMatrix4(floorView.mirrorMatrix.value);
  assert.ok(Math.abs(uv(floor).x-uv(lamp.position).x)<1e-8);
  assert.ok(Math.abs(uv(floor).y-uv(lamp.position).y)<1e-8);
  floorView.mirrorOn.value=0; mirror.render({...world,facId:'keller',room:{root:new THREE.Group()}});
  assert.equal(floorView.mirrorOn.value,0);
  mirror.dispose(); assert.equal(floorView.mirrorMap.value,null);
});

test('Raumoberflächen wechseln auch bei bereits gebauten Materialien', () => {
  const floor = mat('floorEpoxy',{roughness:.4}), standard=floor.normalMap;
  try {
    setSurfaceQuality('ultra'); assert.ok('HW_POLISHED' in floor.defines);
    const shader = { uniforms:{}, vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader };
    floor.onBeforeCompile(shader); assert.equal(shader.uniforms.mirrorMatrix,floorView.mirrorMatrix);
    assert.match(shader.fragmentShader,/textureLod\(mirrorMap/);
  } finally { setSurfaceQuality('low'); }
  assert.ok(!('HW_POLISHED' in floor.defines)); assert.equal(floor.normalMap,standard);
});

test('Vorberechnete Wandpatina braucht auf Mittel und Hoch denselben Shader und dieselben Sampler', () => {
  const m=mat('wall_gfxtest',{roughness:.8}), first=m.roughnessMap, compiled=m.customProgramCacheKey();
  try {
    for (const q of ['medium','high']) {
      setSurfaceQuality(q);
      assert.equal(m.customProgramCacheKey(),compiled);
      assert.equal(m.map,null); assert.ok(m.normalMap && m.roughnessMap!==first);
      const {data,width}=m.roughnessMap.image;
      const mean=y=>Array.from({length:width},(_,x)=>data[(y*width+x)*4]).reduce((a,b)=>a+b)/width;
      assert.ok(mean(1)<mean(width/2)-10);
    }
  } finally { setSurfaceQuality('low'); }
  assert.equal(m.roughnessMap,first);
});

test('Geräteschein folgt Betrieb, Sicherung und Umsetzen und teilt die Instanzpuffer', () => {
  const light = new DeviceLights(), group = new THREE.Group(), uid=7;
  group.userData.bbox = new THREE.Box3(new THREE.Vector3(-.2,0,-.3),new THREE.Vector3(.2,.3,.3));
  const w = {scene:new THREE.Scene(),entries:new Map([[uid,{group,obj:{uid,type:'s19',x:3,z:5,rot:1}}]])};
  const sm={per:new Map([[uid,{watt:3250,ck:'a',tDev:30}]]),circuits:{a:{tripped:false}}};
  light.sync(w,sm); assert.equal(light.spill.count,1); assert.equal(light.reflected.count,1);
  assert.equal(light.spill.instanceMatrix,light.reflected.instanceMatrix);
  assert.equal(light.spill.instanceColor,light.reflected.instanceColor);
  const col=new THREE.Color(); light.spill.getColorAt(0,col); assert.ok(col.g>col.r);
  sm.circuits.a.tripped=true; light.sync(w,sm); light.spill.getColorAt(0,col); assert.equal(col.getHex(),0);
  w.placing={moveUid:uid}; light.sync(w,sm); assert.equal(light.spill.count,0);
  light.dispose(); assert.equal(w.scene.children.length,0);
});

test('Abluft flimmert nur bei einem nahen laufenden heißen Gerät im Blick', () => {
  const lights=new DeviceLights(), group=new THREE.Group(), uid=5, camera=new THREE.PerspectiveCamera(60,16/9,.05,500);
  group.userData.bbox=new THREE.Box3(new THREE.Vector3(-.2,0,-.3),new THREE.Vector3(.2,.35,.3));
  const e={ running:true,group,obj:{uid,type:'s19',x:0,z:0} }, entries=new Map([[uid,e]]);
  const sm={per:new Map([[uid,{watt:3250,ck:1,tDev:42}]]),circuits:{}};
  const w={pw:1,entries,t:0,camera,towerLights:[],renderer:{domElement:{width:2560}}};
  const u={heatZone:{value:new THREE.Vector4()},heatData:{value:new THREE.Vector3()}};
  camera.position.set(0,1.3,1.8); camera.lookAt(0,.35,-.3);
  lights.neighbors(w,entries,sm); lights.exhaust(w,u);
  assert.ok(u.heatZone.value.z>0); assert.ok(u.heatData.value.y>0 && u.heatData.value.y<=1.25/2560);
  w.heatMode=true; lights.exhaust(w,u); assert.equal(u.heatZone.value.z,0); w.heatMode=false;
  camera.position.z=6; lights.exhaust(w,u); assert.equal(u.heatZone.value.z,0);
  camera.position.z=1.8; sm.per.get(uid).tDev=29; lights.neighbors(w,entries,sm);
  lights.exhaust(w,u); assert.equal(u.heatZone.value.z,0); lights.dispose();
});

test('Fernleuchte ist höchstens 12 mm breit, bleibt an der Front und strahlt nicht auf dem Deckel', () => {
  const g = new THREE.BoxGeometry(.20,.034,.06).toNonIndexed(), p=g.attributes.position;
  const e=new THREE.Float32BufferAttribute(new Float32Array(p.count*3).fill(1),3); g.setAttribute('emis',e);
  e.setXYZ(0,.1,2.4,.4); sizeStatusLed(g); assert.deepEqual([e.getX(0),e.getY(0),e.getZ(0)],[0,0,0]);
  const box=new THREE.Box3(), pos=new THREE.Vector3();
  for (let i=1;i<p.count;i++) box.expandByPoint(pos.fromBufferAttribute(p,i));
  const s=box.getSize(pos);
  assert.ok(Math.abs(s.x-.012)<1e-6 && Math.abs(s.y-.012)<1e-6 && s.z<.00901);
  assert.ok(Math.abs(box.max.z-.03)<1e-6);
  e.array.fill(.25); sizeStatusLed(g); assert.ok(e.array.every(v=>v===.25));
});

test('Raumdunst, Oberlichter, geschützte Lichtbahnen und RZ ohne Lampenprismen', () => {
  const w={scene:{fog:new THREE.Fog(0,250,900)},def:{style:'fjord',w:64,d:40},facId:'fjord',quality:'ultra'};
  roomFog(w); assert.equal(w.scene.fog.near,25); assert.equal(w.scene.fog.far,900);
  w.quality='high'; roomFog(w); assert.equal(w.scene.fog.near,250);
  const def={id:'halle',style:'warehouse',tier:3,w:24,d:16,h:7};
  const shafts=lightShafts(def,[],true); assert.ok(shafts.userData.panes);
  assert.equal(shafts.children[0].material.blendSrc,THREE.DstAlphaFactor);
  const original=new THREE.MeshStandardMaterial({side:THREE.DoubleSide});
  const room={ceil:new THREE.Mesh(new THREE.PlaneGeometry(def.w,def.d),original)};
  roofWindows(room,def,true); room.ceil.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(new THREE.Vector3(def.w*(.32-.5),def.d*(.44-.5),1),new THREE.Vector3(0,0,-1));
  assert.equal(ray.intersectObject(room.openRoof).length,0);
  ray.ray.origin.x=0; assert.ok(ray.intersectObject(room.openRoof).length>0);
  roofWindows(room,def,false); assert.equal(room.ceil.material,original); assert.equal(room.openRoof.visible,false);
  for (const ultra of [true,false]) assert.equal(lightShafts({...def,style:'datacenter'},[],ultra),null);
});

test('MSAA wählt eine gemeinsame Samplezahl für HDR und Tiefe oder lässt SMAA übernehmen', () => {
  const make=(color,depth)=>sceneAntialias({getContext:()=>({RGBA16F:1,DEPTH_COMPONENT24:2,
    getInternalformatParameter:(target,format)=>format===1?color:depth})});
  const target=make([4,2],[8,4,2]); assert.equal(target.samples,2); assert.ok(target.depthTexture);
  assert.equal(make([4],[8,4,2]).samples,4); assert.equal(make([],[2]),null);
});

test('Ultra-Messung umfasst 1440p und meldet das 95. Perzentil über 180 unsortierte Zeiten', () => {
  const sc=SCENARIOS_TECHNIK.find(s=>s.name==='tech-fps-ultra');
  assert.equal(sc.quality,'ultra'); assert.deepEqual(sc.viewport,{width:2560,height:1440});
  assert.deepEqual(frameStats(Array.from({length:180},(_,i)=>180-i)),{median:90.5,p95:171});
});

test('Messlauf räumt 180 GPU-Abfragen auf und verwendet bei Disjoint die Bildabstände', async t => {
  const old=Object.getOwnPropertyDescriptor(globalThis,'window');
  t.after(() => old ? Object.defineProperty(globalThis,'window',old) : delete globalThis.window);
  let clock=10; t.mock.method(performance,'now',()=>clock);
  for (const mode of ['gpu','disjoint','ohne']) {
    let queries=0,ended=0,deleted=0,frames=0;
    const gl={ drawingBufferWidth:2560,drawingBufferHeight:1440,
      getExtension:()=>mode==='ohne' ? null : {TIME_ELAPSED_EXT:1,GPU_DISJOINT_EXT:2},
      getParameter:()=>mode==='disjoint',createQuery:()=>({id:++queries}),beginQuery(){},endQuery(){ended++;},
      QUERY_RESULT_AVAILABLE:3,QUERY_RESULT:4,getQueryParameter:(q,type)=>type===3 ? true : 8500000,deleteQuery(){deleted++;} };
    const render=()=>{frames++;}, w={renderer:{getContext:()=>gl},player:{yaw:.3,apply(){}},renderFrame:render,quality:'ultra'};
    Object.defineProperty(globalThis,'window',{configurable:true,value:{__hw:{world:w},advanceTime(){},
      __hwRealtime(){ for (let n=0;n<205;n++) { clock+=10; w.renderFrame(); } } }});
    const result=await ultraFrames();
    assert.equal(result.intervals.length,180); assert.ok(result.intervals.every(v=>v===10));
    assert.equal(result.gpu?.length,mode==='gpu'?180:undefined);
    if (result.gpu) assert.equal(result.gpu[0],8.5);
    assert.equal(frames,205); assert.equal(deleted,mode==='ohne'?0:180); assert.equal(ended,deleted);
    assert.equal(w.renderFrame,render); assert.equal(w.player.yaw,.3);
  }
});
