import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PerspectiveCamera, Raycaster, Vector3 } from 'three';
import { FACILITY } from '../src/data/world.js';
import { preloadAssets, hasAsset } from '../src/world/assets.js';
import { setSurfaceQuality } from '../src/world/materials.js';
import { disposeTree } from '../src/world/models.js';
import { buildRoom, buildOutside, nightGround, nightMats } from '../src/world/rooms.js';
import { World } from '../src/world/world.js';
import { raumWege, raumDeko } from '../scripts/playtest/scenarios-modelle.mjs';

// Am alten Bau mit geladenen GLBs ausgelesen, in Metern und in Einfügereihenfolge.
const blocked = {
  rz: [
    [0.68,1.83,2.32,2.57],
    [1.22,2.68,1.78,3.24],
    [2.88,1.83,4.52,2.57],
    [3.42,2.68,3.98,3.24],
    [5.08,1.83,6.72,2.57],
    [5.62,2.68,6.18,3.24],
    [0,0,8.5,5,'walk'],
    [0,4.44,8.06,4.56],
    [7.94,0,8.06,3.35],
    [7.94,4.15,8.06,4.56],
    [6.6698,0.0501,7.57068,0.85088,'decor'],
    [-0.53045,17.32961,-0.13006,18.13039,'decor'],
    [17.95961,0.14955,18.76039,0.54994,'decor'],
    [15,0,21,1.6,'unter dem NOC-Bildschirm'],
    [15.55068,0.03222,16.14932,0.933,'decor'],
    [16.35068,0.03222,16.94932,0.933,'decor'],
    [17.15068,0.03222,17.74932,0.933,'decor'],
    [19.30021,0.08496,20.30021,0.42651,'decor'],
    [20.54495,1.22495,20.89505,1.57505,'decor'],
    [0.02465,0.13465,0.99535,2.10535,'decor'],
    [36.19465,7.01465,37.16535,8.98535,'decor'],
    [36.19465,13.01465,37.16535,14.98535,'decor']
  ],
  fjord: [
    [-0.5,0,0.5,0.5],
    [-0.5,39.5,0.5,40],
    [7.5,0,8.5,0.5],
    [7.5,39.5,8.5,40],
    [15.5,0,16.5,0.5],
    [15.5,39.5,16.5,40],
    [23.5,0,24.5,0.5],
    [23.5,39.5,24.5,40],
    [31.5,0,32.5,0.5],
    [31.5,39.5,32.5,40],
    [39.5,0,40.5,0.5],
    [39.5,39.5,40.5,40],
    [47.5,0,48.5,0.5],
    [47.5,39.5,48.5,40],
    [55.5,0,56.5,0.5],
    [55.5,39.5,56.5,40],
    [63.5,0,64.5,0.5],
    [63.5,39.5,64.5,40],
    [-2.2798,7.34039,-0.6802,9.53961,'decor'],
    [-2.77,9.73121,-2.27,11.74879,'decor'],
    [-1.71461,14.10045,-0.365,15.7401,'decor'],
    [-1.29494,11.95498,-0.83998,12.66006,'decor'],
    [64.14031,24.74922,65.23992,27.45039,'decor'],
    [-0.53045,16.94961,-0.13006,17.75039,'decor'],
    [64.53488,13.51482,65.5051,15.48503,'decor'],
    [64.53488,20.31482,65.5051,22.28503,'decor'],
    [64.83,16.99121,65.33,19.00879,'decor'],
    [-2.68,7.34,-2.04,7.92,'decor'],
    [-2.62,11.96,-1.98,12.54,'decor']
  ],
};
const figuren = {
  rz: [...[10,11,12,14,15,16,17,18,19,20,21].map(i=>blocked.rz[i]), [-.21103,21.2099,-.03244,21.4101]],
  fjord: [blocked.fjord[18],blocked.fjord[19],blocked.fjord[20],[-2.99048,12.54952,-2.7395,15.54952],
    ...[21,22,23,24,25,26].map(i=>blocked.fjord[i]), [7.8999,.20397,8.1001,.38256]],
};
const gemeinsam = ['root','walls','ceil','floor','blocked','figureBlocked','lights','screens','spins','decor',
  'shafts','doors','spawn','props','outside','trays'];
const soll = {
  rz: {
    mehr:['raisedFloor','windowless','funnels','exit'], aussen:'city', licht:6, felder:3238,
    start:{x:1.3,z:20,look:[18,9.5],pitch:.025}, tuer:[[.08,1.1,20],[.16,2.2,1]],
    ziele:[['ranking',[18,3.6,.3],[5.4,2.7,.3]],['market',[3.7,1.1,2.1],[6.2,.75,.9]],
      ['breaker',[.12,1.52,18.86],[.25,.72,.54]]],
    trassen:[6,9.5,13,16.5,20,23].map(z=>({z,x0:7.4,x1:35.4,y:2.6})),
    meshes:198, farbpass:175,
  },
  fjord: {
    mehr:[], aussen:'fjord', licht:12, felder:10208,
    start:{x:1.6,z:20,look:[52,18]}, tuer:[[.1,1.2,20],[.2,2.4,1.2]],
    ziele:[['ranking',[.2,8,20],[.3,3.8,12]],['breaker',[.12,1.52,18.79],[.25,.72,.54]]],
    trassen:[4,8,12,16,20,24,28,32,36].map(z=>({z,x0:.6,x1:63.4,y:4.2})),
    meshes:190, farbpass:175,
  },
};

const namen = ('floor_vent_tile chair_office keyboard_mouse whiteboard vending_machine pdu_cabinet '+
  'cctv_camera exit_sign safety_board ups_cabinet gas_cylinders barrier_post cooler_crac fire_extinguisher '+
  'lamp_highbay pipe_bundle turbine_housing pipe_valve barrel_set pallet_boxes roller_door tool_trolley '+
  'pallet_rack drycooler fjord_panorama hof_fassade gewerbe_panorama').split(' ');
test.before(async () => {
  const dateien = await Promise.all(namen.map(async name=>{
    const glb=await readFile(new URL('../src/assets/models/'+name+'.glb',import.meta.url));
    return [name+'.glb','data:model/gltf-binary;base64,'+glb.toString('base64')];
  }));
  const progress=globalThis.ProgressEvent;
  globalThis.ProgressEvent??=class extends Event {};
  try { await preloadAssets(null,Object.fromEntries(dateien)); }
  finally { if (!progress) delete globalThis.ProgressEvent; }
  for(const name of namen) assert.ok(hasAsset(name),name);
});

function canvas(t) {
  const gradient=()=>({addColorStop(){}});
  const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,
    measureText:text=>({width:text.length*10}),
    getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  },{get:(o,k)=>o[k]??(()=>{})});
  const doc=globalThis.document, bild=globalThis.ImageData;
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  globalThis.ImageData??=class {constructor(data,width,height){Object.assign(this,{data,width,height});}};
  t.after(()=>{
    setSurfaceQuality('low');
    if(doc) globalThis.document=doc; else delete globalThis.document;
    if(!bild) delete globalThis.ImageData;
  });
}

function rechtecke(ist, erwartet, mitArt) {
  assert.equal(ist.length,erwartet.length);
  for (const [i,r] of ist.entries()) {
    for(const [j,k] of ['x0','z0','x1','z1'].entries()) {
      assert.ok(Math.abs(r[k]-erwartet[i][j])<=.01,`Rechteck ${i} / ${k}: ${r[k]} statt ${erwartet[i][j]}`);
    }
    if(mitArt) assert.equal(r.n || (r.walk?'walk':r.decor?'decor':undefined),erwartet[i][4]);
  }
}

// Farbpass ohne Sichtfilter: alle eingebauten Modelle in Nahstufe.
function kosten(root) {
  const gl={calls:0,schattencalls:0,dreiecke:0,instanzen:0};
  function besuche(o) {
    if(o.isMesh || o.isPoints) {
      const draws=Array.isArray(o.material)?o.geometry.groups.length:1;
      gl.calls+=draws;
      if(o.castShadow) gl.schattencalls+=draws;
      const anzahl=o.isInstancedMesh?o.count:1;
      if(o.isMesh) gl.dreiecke+=anzahl*(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
      if(o.isInstancedMesh) gl.instanzen+=anzahl;
    }
    if(o.isLOD) besuche(o.levels[0].object);
    else o.children.forEach(besuche);
  }
  besuche(root);
  return gl;
}

for(const [id,s] of Object.entries(soll)) test(id+' erhält Spielkoordinaten, Lichter und Baubudget',t=>{
  canvas(t); setSurfaceQuality('ultra');
  const def=FACILITY[id], room=buildRoom(def), outside=buildOutside(room.outside,def);
  t.after(()=>{disposeTree(room.root); disposeTree(outside);});
  assert.deepEqual(Object.keys(room).sort(),[...gemeinsam,...s.mehr].sort());
  assert.deepEqual(room.walls.map(w=>w.name),['back','front','left','right']);
  assert.deepEqual(room.spawn,s.start);
  assert.deepEqual(room.doors,[{c:s.tuer[0],s:s.tuer[1],label:'Ausgang'}]);
  assert.deepEqual(room.props.map(p=>[p.action,p.c,p.s]),s.ziele);
  assert.deepEqual(room.trays,s.trassen); assert.equal(room.outside,s.aussen);
  rechtecke(room.blocked,blocked[id],true);
  rechtecke(room.figureBlocked,figuren[id],false);
  const w={def,room,outside,player:{radius:.28,pos:{y:0}},collides:World.prototype.collides,
    deviceObstacle:()=>false,drops:new Map()};
  const weg=raumWege(w), deko=raumDeko(w);
  assert.equal(weg.felder,s.felder); assert.equal(weg.erreichbar,weg.reihen);
  assert.ok(weg.ziele.every(z=>z.erreichbar));
  for (const k of ['paths','grid','kollision','shadow']) assert.deepEqual(deko[k],[],k);
  assert.equal(room.root.getObjectsByProperty('isLight',true).length,0);
  assert.equal(room.lights.filter(l=>l.shadow).length,s.licht);
  assert.equal(room.lights.length,id==='rz'?7:12);
  room.root.updateMatrixWorld(true);
  if(id==='rz') {
    assert.ok(room.raisedFloor && room.windowless);
    assert.deepEqual(room.funnels,[{x:8,z:3.75}]); assert.deepEqual(room.exit,{pos:[0,2.45,20],n:[1,0,0]});
    assert.deepEqual(room.screens.map(s=>s.kind),['dc']);
    const usv=room.decor.find(o=>o.userData.asset==='ups_cabinet');
    assert.ok(usv.levels.every(l=>l.object.children.every(o=>o.isInstancedMesh && o.count===3)));
    assert.deepEqual(room.ceil.material.normalMap.repeat.toArray(),[15,20]);
    const cam=new PerspectiveCamera(); cam.position.set(18,1.62,6.9); cam.updateMatrixWorld();
    room.decor.find(o=>o.userData.modelle42b?.[0].asset==='floor_vent_tile').update(cam);
  }
  const meshes=room.root.getObjectsByProperty('isMesh',true).length, gl=kosten(room.root);
  assert.ok(meshes<=s.meshes,`${meshes} Meshes`);
  assert.ok(gl.calls<=s.farbpass && gl.dreiecke<=150000,JSON.stringify(gl));
  const draussen=kosten(outside);
  // Ultra aktualisiert eine Schattenkarte pro Bild. 100 Calls für Geräte und Schlussdurchgänge freihalten.
  assert.ok(gl.calls+gl.schattencalls+draussen.calls+draussen.schattencalls<=300);
  const auge=id==='rz'?new Vector3(22.7,1.62,8.5):new Vector3(7.6,1.62,12.52);
  const ziel=new Vector3(...room.props[0].c), blick=new Raycaster(auge,ziel.sub(auge).normalize());
  const schild=blick.intersectObject(room.root).find(h=>!h.object.material.transparent);
  assert.ok(schild?.object.material.map && schild.point.distanceTo(new Vector3(...room.props[0].c))<.4,
    'Sichtachse zur Rangliste');
  t.diagnostic(`${meshes} Meshes samt LODs, Farbpass ${JSON.stringify(gl)}`);
  const richtung=new Vector3(0,1,0);
  for (const licht of room.lights.filter(l=>l.shadow)) {
    const ursprung=new Vector3(...licht.pos); ursprung.y-=.03;
    const treffer=new Raycaster(ursprung,richtung,0,.36).intersectObject(room.root);
    assert.ok(treffer.some(t=>t.object.material.name==='tube'),'Leuchtfläche über '+licht.pos);
  }
});

test('Außenkulissen staffeln die Fassaden und teilen ihre Tag- und Nachtmaterialien',t=>{
  canvas(t);
  for (const [id,kind,modell,max] of [['kinder','hof','hof_fassade',24],['keller','hof',null,22],
    ['werkstatt','yard','gewerbe_panorama',10],['halle','industrial','gewerbe_panorama',10],
    ['rz','city',null,8],['fjord','fjord','fjord_panorama',9]]) {
    const off=id==='keller'?[-3,-2.7,0]:null;
    const root=buildOutside(kind,FACILITY[id],off);
    try {
      if(off) assert.deepEqual(root.children[0].position.toArray(),[3,2.7,-0]);
      const meshes=root.getObjectsByProperty('isMesh',true);
      if(modell) assert.ok(root.children.some(o=>o.userData.asset===modell));
      assert.ok(kosten(root).calls<=max,id);
      assert.equal(root.getObjectsByProperty('isLight',true).length,0);
      const mats=meshes.flatMap(o=>[].concat(o.material));
      assert.ok(mats.some(m=>nightMats.includes(m)),id+' Nachtfenster');
      assert.ok(mats.some(m=>nightGround.includes(m) && m.userData.day && m.userData.night),id+' Nachtboden');
    } finally { disposeTree(root); }
  }
});
