import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PerspectiveCamera, Frustum, Matrix4, Vector3 } from 'three';
import { FACILITY } from '../src/data/world.js';
import { hasAsset, preloadAssets } from '../src/world/assets.js';
import { buildRoom, buildOutside } from '../src/world/rooms.js';
import { buildHouse, HOUSE_OFF } from '../src/world/house.js';
import { disposeTree } from '../src/world/models.js';
import { raumDeko, raumWege } from '../scripts/playtest/scenarios-modelle.mjs';
import { World } from '../src/world/world.js';

// Direkt vor dem Neubau aus den Räumen mit geladenen GLBs ausgelesen, Maße in Metern.
const kinder = {
  blocked: [
    {x0:0,z0:1.5,x1:1,z1:3.5,n:'an der Matratze'},
    {x0:0,z0:0,x1:0.6,z1:1,n:'am Kleiderständer'},
    {x0:2,z0:0,x1:3.5,z1:0.5,n:'am Schreibtisch'},
    {x0:3.05,z0:0.7,x1:3.55,z1:1.2,n:'am Stuhl'},
    {x0:3.5,z0:0,x1:4,z1:0.5,n:'an den Kartons'},
    {x0:3.52,z0:0.46,x1:4,z1:0.84,n:'an den Kartons'},
    {x0:1.85,z0:2.94,x1:2.95,z1:3.5,n:'an der Küchenzeile'},
    {x0:1.04004,z0:3.30991,x1:1.39996,z1:3.49009,decor:true},
    {x0:1,z0:3.05,x1:1.44,z1:3.5,walk:true},
    {x0:3.14011,z0:0.09011,x1:3.42014,z1:0.36989,decor:true},
    {x0:1,z0:0,x1:2.05,z1:0.2,n:'am Heizkörper'},
  ],
  figureBlocked: [
    {x0:2.2336,z0:3.15771,x1:2.45875,z1:3.46229},
    {x0:1.04004,z0:3.30991,x1:1.39996,z1:3.49009},
    {x0:1.09068,z0:3.24929,x1:1.35216,z1:3.4714},
    {x0:3.14011,z0:0.09011,x1:3.42014,z1:0.36989},
    {x0:0.0131,z0:2.52994,x1:0.3129,z1:3.33023},
    {x0:1.63638,z0:0.04638,x1:1.78352,z1:0.19352},
  ],
  strip: {plug:[2.635,0.041,0.055],via:[2.5,0.006,0.2]},
  outside: 'hof',
  doors: [{c:[3.98,1,3.025],s:[0.14,2,0.8],label:'Wohnungstür',auto:'apt'}],
  spawn: {x:3.2,z:2.7,look:[1.6,0.9]},
  wake: {lie:[0.5,0.36,3.08],lieYaw:-0.5,stand:[1.4,2.5],look:[1.9,0.55]},
  props: [
    {c:[2.6,1.08,0.13],s:[0.55,0.4,0.12],label:'PC-Monitor',hint:'Börse',action:'market'},
    {c:[0.5,0.25,2.5],s:[0.95,0.4,2],label:'Matratze',hint:'Schlafen',action:'sleep'},
    {c:[3.89,1.52,2.18],s:[0.21,0.56,0.4],turn:-1.5708,scale:0.75,label:'Sicherungskasten',hint:'Kasten öffnen',action:'breaker'},
  ],
  unpack: [{c:[2.75,1,0.27],s:[1.5,0.6,0.56],label:'Schreibtisch'}],
  letterSpots: {deniz:[2.6,0.776,0.34,0.06],papa:[3.3,0.742,0.4,-0.3]},
};

const keller = {
  blocked: [
    {x0:0,z0:0.3,x1:0.6,z1:1.6,n:'an der Waschmaschine'},
    {x0:0,z0:4,x1:0.7,z1:5,n:'am Heizkessel'},
    {x0:2.5,z0:0,x1:3.5,z1:0.5,n:'am Regal'},
    {x0:6.2,z0:0.75,x1:7,z1:2.35,n:'am Fahrrad'},
    {x0:4.3,z0:4.5,x1:5,z1:5,n:'an den Kisten'},
  ],
  figureBlocked: [
    {x0:0.00007,z0:0.29995,x1:0.59895,z1:0.90005},
    {x0:0.00007,z0:0.99995,x1:0.59895,z1:1.60005},
    {x0:0.0125,z0:0.34403,x1:0.13345,z1:1.58584},
    {x0:0.04995,z0:4.09995,x1:0.652,z1:4.70005},
    {x0:0.06011,z0:4.71011,x1:0.34014,z1:4.98989},
    {x0:0.20051,z0:0.4726,x1:0.42769,z1:0.73757},
    {x0:0.17487,z0:1.13004,x1:0.44513,z1:1.48996},
    {x0:3.08674,z0:0.08366,x1:3.41701,z1:0.36143},
    {x0:6.44768,z0:0.76452,x1:6.96521,z1:2.3383},
    {x0:4.40005,z0:4.59985,x1:4.79995,z1:4.90015},
  ],
  outside: 'hof',
  doors: [{c:[6.98,1,3.85],s:[0.14,2,0.84],label:'Kellertür',auto:'keller'}],
  cableOutlets: [[7,0.3,3.12],[7,0.3,4.65]],
  cableBlocked: [{x0:6.05,z0:3.34,x1:7,z1:4.37}],
  spawn: {x:6.05,z:3.35,look:[2.4,2.4]},
  looseSpots: {mobo:[2.76,0.578,0.2,0.04,'im Kellerregal'],cpu:[3.25,0.578,0.2,-0.14,'im Kellerregal'],psu:[3.25,1.078,0.2,0.12,'im Kellerregal'],gpu:[2.76,1.322,0.2,0.06,'im Kellerregal']},
  props: [{c:[6.88,1.52,2.98],s:[0.25,0.72,0.54],turn:-1.5708,label:'Sicherungskasten',hint:'Kasten öffnen',action:'breaker'}],
  unpack: [{c:[3,0.95,0.27],s:[1,1.7,0.56],label:'Kellerregal'}],
};

const haus = {
  points: {haustuerSpawn:{x:5.5,y:-0.85,z:-1.45,look:[4.9,1.6]},aptDoor:[4.17,0.008,3.025],kellerDoor:[4.17,-2.69,3.85],haustuer:[5.5,0.5,-2.15],stairTop:[6.25,-0.1,0.35],stairBottom:[6.25,-1.7,2.95],landing:[4.9,0.9,1.9],parcels:[4.89,0.012,3.025],kellerNiche:[5.6,-1.4,3.85]},
  walk: [
    {x0:4.18,x1:5.55,z0:1.46,z1:4.6,y:0},
    {x0:5.55,x1:6.85,z0:3.3,z1:4.6,y:0},
    {x0:3.95,x1:4.2,z0:2.635,z1:3.415,y:0,door:'apt'},
    {x0:4.18,x1:5.55,z0:0.06,z1:1.46,ramp:[0.06,-0.85,1.46,0]},
    {x0:4.18,x1:6.85,z0:-2.2,z1:0.2,y:-0.85},
    {x0:5.65,x1:6.85,z0:0.065,z1:3.035,ramp:[0.065,-0.85,3.035,-2.7]},
    {x0:5.65,x1:6.85,z0:2.9,z1:6.6,y:-2.7},
    {x0:4.18,x1:5.65,z0:3.3,z1:4.6,y:-2.7},
    {x0:3.95,x1:4.2,z0:3.435,z1:4.265,y:-2.7,door:'keller'},
  ],
  solid: [
    {x0:4,x1:4.18,z0:-2.35,z1:2.6,y0:-4,y1:7},
    {x0:4,x1:4.18,z0:2.6,z1:3.4,y0:-4,y1:-0.02},
    {x0:4,x1:4.18,z0:2.6,z1:3.45,y0:2.05,y1:7},
    {x0:4,x1:4.18,z0:3.4,z1:3.45,y0:-0.65,y1:-0.02},
    {x0:4,x1:4.18,z0:3.45,z1:4.3,y0:-0.65,y1:7},
    {x0:4,x1:4.18,z0:4.3,z1:7.75,y0:-4,y1:7},
    {x0:6.85,x1:7,z0:-2.35,z1:7.75,y0:-4,y1:7},
    {x0:4,x1:7,z0:-2.35,z1:-2.2,y0:-4,y1:7},
    {x0:4,x1:7,z0:4.6,z1:4.75,y0:-0.3,y1:7},
    {x0:4,x1:5.65,z0:4.6,z1:7.75,y0:-4,y1:-0.3},
    {x0:5.65,x1:6.85,z0:6.6,z1:6.66,y0:-4,y1:-0.3},
    {x0:5.55,x1:5.65,z0:0.2,z1:3.3,y0:-4,y1:1},
    {x0:5.52,x1:5.65,z0:0.1,z1:0.2,y0:-4,y1:0.27},
    {x0:5.78,x1:6.45,z0:3.32,z1:4.16,y0:-0.3,y1:1.1},
    {x0:6.38,x1:6.85,z0:-1.95,z1:-0.55,y0:-0.95,y1:0.25},
    {x0:4.32,x1:5.36,z0:4.45,z1:4.6,y0:0.9,y1:1.5},
    {x0:6.68,x1:6.85,z0:5,z1:6.2,y0:-1.55,y1:-0.65},
  ],
  slabs: [
    {x0:4.18,x1:6.85,z0:3.3,z1:4.6,y0:-0.3,y1:-0.04},
    {x0:4.18,x1:5.65,z0:0.2,z1:3.3,y0:-2.7,y1:-0.04},
    {x0:5.65,x1:6.85,z0:4.6,z1:7.6,y0:-0.3,y1:-0.15},
    {x0:4.18,x1:6.85,z0:-2.2,z1:0.2,y0:-1,y1:-0.85},
    {x0:4.18,x1:6.85,z0:-2.2,z1:4.6,y0:2.6,y1:2.75},
  ],
};

const namen = 'desk keyboard_mouse desk_lamp chair_office box_cardboard box_cardboard_open kitchenette radiator coffee_machine drinks_crate pizza_boxes rug trash_bin bookshelf poster_set wall_shelf_books ceiling_fan plant wall_clock ceiling_lamp washing_machine drying_rack boiler bicycle pipe_bundle light_well hof_fassade'.split(' ');
test.before(async () => {
  const alt=globalThis.ProgressEvent;
  globalThis.ProgressEvent ??= class extends Event {};
  try {
    const dateien=await Promise.all(namen.map(async name=>{
      const bytes=await readFile(new URL('../src/assets/models/'+name+'.glb',import.meta.url));
      return [name+'.glb','data:model/gltf-binary;base64,'+bytes.toString('base64')];
    }));
    await preloadAssets(null,Object.fromEntries(dateien));
    for (const name of namen) assert.ok(hasAsset(name),name);
  } finally { if (!alt) delete globalThis.ProgressEvent; }
});

function mitCanvas(t) {
  const doc=globalThis.document, bild=globalThis.ImageData;
  const gradient=()=>({addColorStop() {}});
  const kontext=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,
    getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    measureText:text=>({width:text.length*10})},{get:(obj,key)=>obj[key]??(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>kontext})};
  globalThis.ImageData ??= class { constructor(data,width,height) { Object.assign(this,{data,width,height}); } };
  t.after(()=>{
    if (doc) globalThis.document=doc; else delete globalThis.document;
    if (!bild) delete globalThis.ImageData;
  });
}

// Geometriekompression kann Modellhüllen um Millimeterbruchteile verschieben.
function vergleiche(ist,soll,pfad,toleranz=.00002) {
  if (typeof soll==='number') assert.ok(Math.abs(ist-soll)<=toleranz,pfad+' = '+ist+' (Soll '+soll+')');
  else if (soll && typeof soll==='object') {
    assert.deepEqual(Object.keys(ist).sort(),Object.keys(soll).sort(),pfad);
    for (const [k,v] of Object.entries(soll)) vergleiche(ist[k],v,pfad+'.'+k,toleranz);
  } else assert.equal(ist,soll,pfad);
}

function kosten(root, frustum) {
  let calls=0, dreiecke=0, schatten=0, instanzen=0;
  function besuche(o) {
    if (!o.visible) return;
    if (o.isLOD) return besuche(o.levels[0].object);
    if ((o.isMesh || o.isPoints) && (!frustum || frustum.intersectsObject(o))) {
      const gruppen=Array.isArray(o.material)?o.geometry.groups.filter(g=>o.material[g.materialIndex].visible).length:Number(o.material.visible);
      calls+=gruppen;
      if (o.castShadow) schatten+=gruppen;
      if (o.isInstancedMesh) instanzen+=o.count;
      if (o.isMesh && gruppen) dreiecke+=(o.isInstancedMesh?o.count:1)*(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
    }
    o.children.forEach(besuche);
  }
  besuche(root);
  return {calls,dreiecke,schatten,instanzen};
}

const zusatz={kinder:['optional','strip','wake','letterSpots'],keller:['bulbs','looseSpots','cableOutlets','cableBlocked']};
for (const [id,soll] of Object.entries({kinder,keller})) test(id+' bewahrt Raumvertrag, Anker und Stellflächen',t=>{
  mitCanvas(t);
  const def=FACILITY[id], r=buildRoom(def);
  t.after(()=>disposeTree(r.root));
  const grund='root walls ceil floor blocked figureBlocked lights screens spins decor shafts doors spawn props outside unpack'.split(' ');
  assert.deepEqual(Object.keys(r).sort(),[...grund,...zusatz[id]].sort());
  assert.deepEqual(r.walls.map(w=>w.name),['back','front','left','right']);
  assert.ok(r.floor.isMesh && r.ceil.isMesh && r.shafts.parent===r.root);
  for (const [k,v] of Object.entries(soll)) vergleiche(r[k],v,k,['blocked','figureBlocked'].includes(k) ? .01 : .00002);
  assert.ok(r.lights.filter(l=>l.shadow).length<=2);
  assert.equal(r.lights.filter(l=>l.kind==='window').length,id==='kinder'?1:2);
  if (id==='kinder') {
    vergleiche(r.screens[0].mesh.position.toArray(),[2.60,1.06,.152],'Monitor');
    vergleiche(r.screens[0].seat,{eye:1.18,d:.72,dx:.06},'Sitzposition');
    vergleiche(r.optional.map(e=>e.o.position.toArray()),[[3.76,0,.64],[2.4,0,3.22],[2.35,.90,3.31],
      [1.22,0,3.4],[1.22,.272,3.36],[1.5,.12,.1]],'optionale Möbel');
    vergleiche(r.optional.map(e=>e.r),[5,6,6,8,8,10].map(i=>soll.blocked[i]),'Freiräumen bei alten Spielständen');
    assert.ok(r.optional.at(-1).o.children.every(o=>o.userData.focusHide));
  } else {
    assert.equal(r.bulbs.length,1);
    assert.ok(r.bulbs[0].position.distanceTo(new Vector3(...r.lights[0].pos))<.1);
  }
  const welt={def,room:r,player:{radius:.28,pos:{y:0}},drops:new Map(),deviceObstacle:()=>false,collides:World.prototype.collides};
  const {grid,paths,kollision}=raumDeko(welt);
  assert.deepEqual([grid,paths,kollision],[[],[],[]]);
  const weg=raumWege(welt);
  assert.equal(weg.felder,id==='kinder'?27:116);
  assert.equal(weg.erreichbar,weg.reihen);
  for (const ziel of weg.ziele) assert.ok(ziel.erreichbar,ziel.label);
});

test('Beide Stockwerke behalten Schwellen, Schwenkachsen, Rampen und Hindernisse',t=>{
  mitCanvas(t);
  const h=buildHouse(); t.after(()=>disposeTree(h.root));
  assert.deepEqual(Object.keys(h).sort(),
    'root doors parcels lights walk solid slabs points glass lampMats switchDown switchUp'.split(' ').sort());
  for (const [k,v] of Object.entries(haus)) vergleiche(h[k],v,k);
  vergleiche(h.doors.apt.pivot.position.toArray(),[4.06,0,3.42],'Wohnungsband');
  vergleiche(h.doors.keller.pivot.position.toArray(),[4.06,-2.70,4.27],'Kellerband');
  assert.equal(h.lights.length,4);
  assert.ok(!h.lights.some(l=>l.shadow));
  const sichtbar=new Set(h.root.getObjectsByProperty('isMesh',true).map(m=>m.material));
  for (const m of [...h.glass,...h.lampMats.map(([m])=>m)]) assert.ok(sichtbar.has(m),m.name);
});

for (const id of ['kinder','keller']) test(id+' wahrt das Geometriebudget auch mit Blick ins Treppenhaus',t=>{
  mitCanvas(t);
  const def=FACILITY[id], r=buildRoom(def), h=buildHouse(), off=HOUSE_OFF[id];
  const hof=buildOutside(r.outside,def,off), wurzeln=[r.root,h.root,hof];
  h.root.position.fromArray(off).negate();
  for (const o of wurzeln) { o.updateMatrixWorld(true); t.after(()=>disposeTree(o)); }
  const nah=kosten(r.root);
  const alle=r.root.getObjectsByProperty('isMesh',true).length;
  assert.ok(alle<=165 && nah.calls<=135,JSON.stringify({alle,nah}));
  assert.ok(nah.dreiecke<=150000);
  assert.ok(nah.instanzen>0);
  const cam=new PerspectiveCamera(60,16/9,.05,500), frustum=new Frustum(), matrix=new Matrix4();
  let maximum=0;
  const pruefe=(x,y,z)=>{
    cam.position.set(x,y,z);
    for (let i=0;i<16;i++) {
      cam.rotation.y=i*Math.PI/8; cam.updateMatrixWorld();
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
      maximum=Math.max(maximum,wurzeln.reduce((n,o)=>n+kosten(o,frustum).calls,0));
    }
  };
  for (let x=.4;x<def.w;x+=.6) for (let z=.4;z<def.d;z+=.6) pruefe(x,1.62,z);
  for (const [x,y,z] of [[4.9,1.62,3.025],[5.5,.77,-.8],[5.2,-1.08,3.85]]) pruefe(x-off[0],y-off[1],z-off[2]);
  const werfer=wurzeln.reduce((n,o)=>n+kosten(o).schatten,0);
  t.diagnostic(JSON.stringify({alle,nah,maximum,werfer}));
  assert.ok(maximum+werfer<250,'Farbpass und eine vollständige Schattenkarte');
});
