import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as T from 'three';
import { preloadAssets } from '../src/world/assets.js';
import { buildRig, buildHolder, objectModel, vcGeometry } from '../src/world/models.js';
import { buildWinvent } from '../src/world/models_strom.js';
import { Weltbetrieb } from '../src/world/betrieb3d.js';
import { FarmInstanzen } from '../src/world/instanzen.js';
import { ViewModel } from '../src/world/viewmodel.js';
import { grossfarmReihen } from '../scripts/playtest/scenarios-technik.mjs';

const files = {};
for (const name of ['rig_frame6','mainboard_atx','psu_atx','cpu_cooler','gpu_dual','gpu_blower',
  'gpu_triple','asic_s9','rack_19','shelf_heavy','winvent','air_can']) {
  const glb = await readFile(new URL('../src/assets/models/'+name+'.glb', import.meta.url));
  files[name+'.glb'] = 'data:model/gltf-binary;base64,'+glb.toString('base64');
}
const previous = globalThis.ProgressEvent;
globalThis.ProgressEvent ??= class extends Event {};
try { await preloadAssets(null,files); } finally { if (!previous) delete globalThis.ProgressEvent; }
const triangles = geo => (geo.index || geo.attributes.position).count/3;

test('Netzkabel behält beide Anschlusspunkte, gebogenen Verlauf und runde Stecktüllen nach der Drehung', () => {
  const start = new T.Vector3(0,.15,0), end = new T.Vector3(.29,.2,0);
  const curve = new T.QuadraticBezierCurve3(start,new T.Vector3(.14,-.07,0),end);
  const transform = new T.Matrix4().makeRotationY(.94).setPosition(5,0,8);
  const g = new T.TubeGeometry(curve,12,.006,5).applyMatrix4(transform);
  const jacket = new T.MeshStandardMaterial(); jacket.name = 'powerCable';
  const result = vcGeometry([[g,jacket]]), p = result.attributes.position, v = new T.Vector3();
  for (const [at,offset] of [[start,0],[end,p.count-8]]) {
    const center = at.clone().applyMatrix4(transform), average = new T.Vector3();
    for (let i=0;i<8;i++) {
      v.fromBufferAttribute(p,offset+i); average.add(v);
      assert.ok(Math.abs(v.distanceTo(center)-.0099)<.00001);
    }
    assert.ok(average.divideScalar(8).distanceTo(center)<.00001);
  }
  result.computeBoundingBox(); assert.ok(result.boundingBox.min.y < .06);
  assert.equal(result.groups.length,0);
  g.dispose(); result.dispose(); jacket.dispose();
});

test('Bestückung trifft PCIe-Zunge, Rackboden und Schlauchstutzen', () => {
  const frame = buildRig('frame6',{mobo:'h55',psu:'psu650',gpus:['rs470']});
  assert.equal(frame.userData.asset,'rig_frame6');
  const gpu = frame.getObjectByName('slot_gpu0').children[0];
  const tongue = gpu.localToWorld(new T.Vector3(-.049,.007,.053));
  const socket = new T.Box3().setFromObject(frame.getObjectByName('PCIe-Riser'),true);
  assert.ok(socket.containsPoint(tongue),'Kontaktzunge im schwarzen Sockel');
  assert.equal(frame.getObjectsByProperty('name','Kabelmantel').length,3);
  assert.equal(frame.getObjectsByProperty('name','Steckertülle').length,6);
  const rack = buildHolder('rack',[{id:'s19'},{id:'s19'}]);
  const trays = rack.getObjectsByProperty('name','Einschubboden');
  for (let i=0;i<2;i++) {
    const shelf = new T.Box3().setFromObject(trays[i],true);
    const miner = new T.Box3().setFromObject(rack.getObjectByName('slot_'+i),true);
    assert.ok(Math.abs(shelf.max.y-miner.min.y)<.0006);
  }
  const shelf=buildHolder('shelf',Array.from({length:8},()=>({id:'s19'})));
  assert.equal(shelf.getObjectsByProperty('name','Regalsteckleiste').length,4);
  assert.equal(shelf.getObjectsByProperty('name','Aufsatznetzteil').length,8);
  assert.equal(shelf.getObjectsByProperty('name','Steckertülle').length,16);
  const a = buildWinvent(.75), hose = a.getObjectByName('Abluftschlauch').geometry;
  assert.ok(hose.parameters.radialSegments>=10);
  const last = hose.parameters.path.getPoint(1);
  assert.ok(last.distanceTo(new T.Vector3(0,1.95,-.715))<1e-6);
});

test('Druckluft und Defekte nutzen dieselben festen Partikelslots, Attribute und Zeichenobjekte', () => {
  const camera = new T.PerspectiveCamera(), w = { scene:new T.Scene(),camera,entries:new Map(), icons:{warn:null},
    game:{s:{},summary:{},circuitSupply(){}},t:0,mode:'play',quality:'high' };
  const b = new Weltbetrieb(w,new T.Group()), group = new T.Group();
  group.userData.bbox = new T.Box3(new T.Vector3(-.1,0,-.2),new T.Vector3(.1,.2,.2));
  w.entries.set(1,{obj:{uid:1,type:'s19'},group,fxBroken:true});
  const pool = b.particles, slots = new Set(pool.slots), m = pool.mesh;
  const geometry = m.geometry, material = m.material, buffer = m.instanceMatrix.array, style = pool.style.array;
  let smoke = false, spark = false, faded = false;
  for (let i=0;i<360;i++) {
    if (i%32 === 0) b.dustCloud();
    w.t=i/60; b.frame(1/60);
    assert.ok(m.count <= m.instanceMatrix.count);
    for (let j=0;j<m.count;j++) {
      smoke ||= style[3*j] === 1; spark ||= style[3*j] === 2;
      faded ||= style[3*j] === 1 && style[3*j+1]>0 && style[3*j+1]<.05;
    }
  }
  assert.ok(smoke && spark && faded);
  assert.equal(slots.size,80); assert.deepEqual(new Set(pool.slots), slots);
  for (const slot of pool.slots) assert.ok(slots.has(slot));
  assert.equal(m.geometry,geometry); assert.equal(m.material,material);
  assert.equal(m.instanceMatrix.array,buffer); assert.equal(pool.style.array,style);
  w.entries.clear(); b.frame(2); assert.equal(m.count,0); assert.equal(m.visible,false);
  const warm={obj:{uid:2,type:'s19'},group,running:true,fxHot:true};
  group.rotation.y=Math.PI/2; w.entries.set(2,warm);
  b.frame(1/60);
  assert.equal(pool.slots[0].kind,3); assert.ok(pool.slots[0].vx < -.18);
  warm.running=false; w.t+=2; b.frame(2); assert.equal(m.count,0);
});

test('Beide Hände greifen weich und folgen den Seitenflächen des bewegten Kartons', t => {
  const doc = globalThis.document;
  globalThis.document = {createElement:()=>({})};
  t.after(()=>{ if (doc) globalThis.document=doc; else delete globalThis.document; });
  const vm = new ViewModel(new T.PerspectiveCamera()), held = new T.Group(), size = [.36,.22,.28];
  vm.setCarry(held,size); vm.setDetail(true);
  let count = 0;
  for (const arm of [vm.left,vm.right]) {
    arm.traverse(m=>{ if(m.isMesh) count += triangles(m.geometry); });
    assert.equal(arm.userData.flex.length,2);
  }
  assert.ok(count <= 15000); t.diagnostic(count+' Dreiecke für beide Hände');
  vm.update(.016,{moving:true,bob:.8,visible:true});
  const first = vm.grip;
  for (let i=0;i<30;i++) vm.update(.016,{moving:true,bob:i/6,visible:true});
  assert.ok(first>0 && first<.3 && vm.grip>.8);
  for (const side of [-1,1]) {
    const arm = side===1 ? vm.right : vm.left, contact = new T.Vector3(0,0,-.169);
    contact.applyQuaternion(arm.quaternion).add(arm.position).sub(held.position).applyQuaternion(held.quaternion.clone().invert());
    assert.ok(Math.abs(contact.x + side*(size[0]/2+.012))<.00001);
    assert.ok(arm.visible); assert.equal(arm.userData.flex[0][0],vm.grip);
  }
});

for (const n of [600,3000]) test(n+' S19 bleiben beim Zell- und Nahstufenwechsel vollständig gezählt', t => {
  const hall = n===600, cam = new T.PerspectiveCamera(60,16/9,.05,700);
  cam.position.set(hall?8:1.6,1.62,hall?1.6:20);
  cam.lookAt(hall?11.5:52,1.62,hall?12.5:18); cam.updateMatrixWorld();
  const positions = [];
  if (hall) {
    for(let z=2.75;positions.length<n;z+=.5) for(let x=.75;x<23.5 && positions.length<n;x+=.5) {
      if(Math.floor(z*2)%5 && Math.abs(x-8)>=.8) positions.push({x,z,rot:Math.floor(z*2)%5<3?0:2});
    }
  } else positions.push(...grossfarmReihen(n));
  const w = {camera:cam,entries:new Map(),objGroup:new T.Group(),game:{summary:{}}, makeEntry(obj) {
    const group = objectModel(obj);
    group.position.set(obj.x,0,obj.z); group.rotation.y = -obj.rot*Math.PI/2;
    return {obj,group};
  }};
  const farm = new FarmInstanzen(w);
  positions.forEach((p,i)=>farm.add({...p,uid:i+1,type:'s19'},'s19'));
  farm.update(Infinity); w.objGroup.updateMatrixWorld(true);
  let total=farm.details.size;
  for(const b of farm.batches.values()) total+=b.mesh.count;
  assert.equal(total,n);
  function colorPass() {
    const frustum = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    let calls=0, tris=0;
    w.objGroup.traverseVisible(mesh=>{
      if(mesh.isLOD) mesh.update(cam);
      if(!mesh.isMesh || !frustum.intersectsObject(mesh)) return;
      const instances=mesh.isInstancedMesh?mesh.count:1;
      if(instances){calls++; tris+=instances*triangles(mesh.geometry);}
    });
    assert.ok(calls<=140 && tris<=200000,JSON.stringify({calls,tris}));
    return {calls,tris};
  }
  t.diagnostic('Geräte-Farbpass Eingang '+JSON.stringify(colorPass()));
  cam.position.set(hall?12:32,1.62,hall?4.25:19);
  cam.lookAt(cam.position.x,0,cam.position.z+.02); cam.updateMatrixWorld();
  farm.update(Infinity); w.objGroup.updateMatrixWorld(true);
  t.diagnostic('Geräte-Farbpass Blick in die Reihe '+JSON.stringify(colorPass()));
  const stages = [0,0,0];
  for (const d of farm.details.values()) stages[d.group.getCurrentLevel()]++;
  assert.ok(stages[0]<=2 && stages[0]+stages[1]<=10 && stages[2]>10);
  const e=farm.records.get(1), r=e.batch.model.radius;
  for(const g of [e.batch.model.mid,e.batch.model.far]) {
    const {rm,emis}=g.attributes;
    let fanVertices=0, ledVertices=0;
    for(let i=0;i<rm.count;i++) {
      if(rm.getZ(i)<0) fanVertices++;
      if(emis.getX(i)===1 && emis.getY(i)===1 && emis.getZ(i)===1) ledVertices++;
    }
    assert.equal(fanVertices,12); assert.ok(ledVertices>=6);
  }
  cam.position.set(e.obj.x,0,e.obj.z); farm.update(Infinity);
  assert.ok(e.detail); assert.equal(e.slot,-1);
  assert.ok(e.detail.group.levels[1].distance<=2+r+.001);
  cam.position.z=e.obj.z+4.4+r; farm.update(Infinity); assert.ok(e.detail);
  cam.position.z=e.obj.z+5+r; farm.update(Infinity); assert.ok(e.slot>=0);
  cam.position.set(900,2,900); farm.update(Infinity);
  for(const b of farm.batches.values()) assert.equal(b.mesh.geometry,b.model.far);
  const b=e.batch;
  for(const [distance,level] of [[5.2,'mid'],[6.4,'mid'],[6.75,'far'],[5.6,'far']]) {
    cam.position.set(b.center.x,0,b.center.z+4+distance+r);
    farm.update(Infinity); assert.equal(b.mesh.geometry,b.model[level]);
  }
  cam.position.set(900,2,900); farm.update(Infinity);
  assert.equal(farm.details.size,0); farm.dispose();
});
