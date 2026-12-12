import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { Raycaster, Vector3 } from 'three';
import { FACILITY } from '../src/data/world.js';
import { hasAsset, preloadAssets } from '../src/world/assets.js';
import { disposeTree } from '../src/world/models.js';
import { buildRoom } from '../src/world/rooms.js';
import { roofWindows } from '../src/world/gfx/lightshafts.js';
import { raumDeko, raumWege } from '../scripts/playtest/scenarios-modelle.mjs';
import { World } from '../src/world/world.js';

// Messung der alten Räume mit geladenen GLBs. Die Modellgrenzen sind auf Millimeter gerundet.
const werkstatt = [
  [2.375,.735,2.725,1.085], [0,0,3,1], [0,7,1,8], [-1.125,2.67,-.275,4.17],
  [-.854,4.255,-.447,4.785], [2.069,.243,2.391,.477], [0,1,3,1.7], [3.88,8.125,5.52,9.475],
];
const halle = [
  [5.5,5,6.5,6], [5.5,10,6.5,11], [11.5,5,12.5,6], [11.5,10,12.5,11], [17.5,5,18.5,6], [17.5,10,18.5,11],
  [7.3,17.39,10.001,18.49], [10.1,17.39,12.801,18.49], [12.63,17.095,14.27,18.445],
  [-1.26,.6,-.16,3], [3.9,-.53,4.7,-.13], [14.32,17.68,16.32,18.38], [16.35,18.042,17.35,18.505],
  [17.379,17.759,18.28,18.56], [18.38,18.08,18.66,18.36], [17.64,16.56,18.84,17.36], [0,13,5,16],
  [22.782,14.15,23.898,14.95], [22.782,15.11,23.898,15.91], [22.075,13.972,22.625,15.46],
  [23.427,12.05,23.95,12.65], [22.96,11.535,23.665,11.99], [22.059,12,22.741,12.5],
  [23.05,12.85,23.35,13.15], [22.065,12.825,22.415,13.175], [22,11.5,24,16],
];
const personen = {
  werkstatt: [[.3,.05,2.9,.75], [1.285,.321,1.735,.624], [1.29,.15,1.89,.31], [2.65,.07,2.857,.35],
    [.02,.12,.199,.32], [.026,.497,.334,.823], werkstatt[0], [.408,.753,.972,.998], [.03,7.492,.97,7.955],
    ...werkstatt.slice(3,6), werkstatt[7]],
  halle: [[6.001,-.25,10.001,-.005], [14.001,-.25,18.001,-.005], ...halle.slice(6,16), ...halle.slice(17,25),
    [5.9,5.612,6.1,5.791], [11.9,5.612,12.1,5.791], [17.9,5.612,18.1,5.791]],
};

function pruefeRechtecke(ist, soll) {
  assert.equal(ist.length,soll.length);
  ist.forEach((rect,i) => ['x0','z0','x1','z1'].forEach((key,j) => {
    assert.ok(Math.abs(rect[key] - soll[i][j]) < .01, `Rechteck ${i}.${key}: ${rect[key]} / ${soll[i][j]}`);
  }));
}

const props = {
  werkstatt: [
    ['techs', [1.6,1,.4], [2.6,.3,.8]], ['market', [.9,1.1,.35], [.45,.35,.35]],
    ['breaker',[7.43,1.52,.12],[.54,.72,.25]],
  ],
  halle: [['company',[2.5,1.3,14.5],[5,2.6,3]], ['breaker',[5.49,1.52,.12],[.54,.72,.25]]],
};
const zuhause = [['sleep',[.47,.25,5.95],[.8,.5,1.95]], ['market',[2.3,1.08,7.85],[.55,.4,.12]]];
const felder = ['root','walls','ceil','floor','blocked','figureBlocked','lights','screens','spins','decor',
  'shafts','doors','spawn','props','outside','trays','exit','walkways','windowless'];

test.before(async () => {
  const dir = new URL('../src/assets/models/',import.meta.url);
  const namen = (await readdir(dir)).filter(n => n.endsWith('.glb') && !hasAsset(n.slice(0,-4)));
  const dateien = await Promise.all(namen.map(async n =>
    [n,'data:model/gltf-binary;base64,'+(await readFile(new URL(n,dir))).toString('base64')]));
  const progress = globalThis.ProgressEvent;
  globalThis.ProgressEvent ??= class extends Event {};
  try { await preloadAssets(null,Object.fromEntries(dateien)); }
  finally { if (!progress) delete globalThis.ProgressEvent; }
});

function baue(t,id,home) {
  const verlauf = () => ({ addColorStop() {} });
  const pixels = (w,h) => ({ data:new Uint8ClampedArray(w*h*4) });
  const ctx = new Proxy({ createLinearGradient:verlauf,createRadialGradient:verlauf,
    measureText:text=>({width:text.length*10}), createImageData:pixels, getImageData:(x,y,w,h)=>pixels(w,h) },
  { get:(o,k)=>o[k] ?? (()=>{}) });
  const doc = globalThis.document, img = globalThis.ImageData;
  globalThis.document = { createElement:()=>({getContext:()=>ctx}) };
  globalThis.ImageData ??= class { constructor(data,width,height) { Object.assign(this,{data,width,height}); } };
  t.after(() => {
    if (doc) globalThis.document = doc; else delete globalThis.document;
    if (!img) delete globalThis.ImageData;
  });
  const room = buildRoom(FACILITY[id],{home});
  t.after(() => disposeTree(room.root));
  room.root.updateMatrixWorld(true);
  return room;
}

// Alle Nahstufen gleichzeitig, ohne Sichtfilter. Die übrigen LOD-Stufen belegen Speicher.
function kosten(root) {
  let meshes=0, draws=0, schatten=0, dreiecke=0, instanzen=0;
  root.traverse(o => { if (o.isMesh) meshes++; });
  function nah(o) {
    if (o.isMesh) {
      const aufrufe=Array.isArray(o.material) ? o.geometry.groups.length : 1;
      draws += aufrufe;
      if (o.castShadow) schatten += aufrufe;
      dreiecke += (o.isInstancedMesh ? o.count : 1)*(o.geometry.index?.count ?? o.geometry.attributes.position.count)/3;
      if (o.isInstancedMesh) instanzen += o.count;
    } else if (o.isPoints) draws++;
    for (const kind of o.isLOD ? [o.levels[0].object] : o.children) nah(kind);
  }
  nah(root);
  return {meshes,draws,schatten,dreiecke,instanzen};
}

for (const [id,home] of [['werkstatt',false],['werkstatt',true],['halle',false]]) {
  test(id + (home ? ' nach dem Einzug' : '') + ' behält Bedienpunkte, Sperren und Zeichenbudget', t => {
    const r=baue(t,id,home), werk=id==='werkstatt';
    assert.deepEqual(Object.keys(r).sort(),[...felder,...(home?['bedSpawn']:[])].sort());
    assert.deepEqual(r.walls.map(w=>w.name),['back','front','left','right']);
    assert.equal(r.ceil.parent,r.root); assert.equal(r.floor.parent,r.root);
    assert.equal(r.outside,werk?'yard':'industrial'); assert.equal(r.windowless,true);
    assert.deepEqual(r.spawn,werk?{x:8.5,z:1.4,look:[1.6,.4],pitch:-.075}:{x:8,z:1.6,look:[11.5,12.5]});
    assert.deepEqual(r.exit,werk?{pos:[8.5,2.25,0],n:[0,0,1]}:{pos:[5,2.15,14.6],n:[1,0,0]});
    assert.deepEqual(r.doors.map(p=>[p.c,p.s]),werk?[
      [[8.5,1.05,.06],[1,2.1,.16]], [[9.95,1.5,4.25],[.16,3,3.5]],
    ]:[[[8,2.25,.1],[4,4.5,.2]],[[16,2.25,.1],[4,4.5,.2]]]);
    assert.deepEqual(r.props.map(p=>[p.action,p.c,p.s]),props[id].concat(home?zuhause:[]));
    assert.deepEqual(r.trays.map(v=>[v.z,v.x0,v.x1,v.y]),werk ? [[2.4,.4,9.6,3.2],[5.6,.4,9.6,3.2]]
      : [2.6,5.5,8,10.5,13.4].map(z=>[z,.6,23.4,3.8]));
    assert.deepEqual(r.walkways,werk ? [{x0:.5,x1:9.5,z0:1.18,z1:1.42}]
      : [3,8,13].map(z=>({x0:1,x1:23,z0:z-.15,z1:z+.15})));
    assert.equal(r.screens.length,home?1:0);
    if (home) {
      assert.deepEqual(r.bedSpawn,{x:1.25,z:5.9,look:[5,4]});
      assert.equal(r.screens[0].kind,'pc');
      assert.ok(r.screens[0].mesh.getWorldPosition(new Vector3()).distanceTo(new Vector3(2.3,1.06,7.848))<.001);
    }
    pruefeRechtecke(r.blocked,werk?werkstatt.concat(home?[[0,4.9,.95,7],[1.3,6.7,3,8]]:[]):halle);
    pruefeRechtecke(r.figureBlocked,personen[id]);
    const art = r.blocked.map(b=>b.n ?? (b.walk ? 'Weg' : b.decor ? 'Deko' : 'fest'));
    assert.deepEqual(art,werk ? ['Deko','an der Werkbank','am Werkzeugschrank','Deko','Deko','Deko',
      'vor Papas Werkbank','Deko',...(home?['am Feldbett','am Schreibtisch']:[])] :
      [...Array(6).fill('an der Säule'),...Array(10).fill('Deko'),'fest',...Array(8).fill('Deko'),'Weg']);
    const welt={room:r,def:FACILITY[id],player:{radius:.28,pos:{y:0}},drops:new Map(),
      collides:World.prototype.collides,deviceObstacle:()=>false};
    const weg=raumWege(welt), deko=raumDeko(welt);
    assert.equal(weg.felder,werk?(home?270:292):1416);
    assert.equal(weg.erreichbar,weg.reihen);
    assert.ok(weg.ziele.every(z=>z.erreichbar));
    assert.deepEqual([...deko.grid,...deko.paths,...deko.kollision,...deko.shadow],[]);
    assert.equal(r.lights.length,werk?(home?6:5):9);
    assert.equal(r.lights.filter(l=>l.shadow).length,werk?2:6);
    assert.equal(r.root.getObjectsByProperty('isLight',true).length,0);
    const stat=kosten(r.root);
    t.diagnostic(JSON.stringify(stat));
    assert.ok(stat.instanzen>=20);
    assert.ok(stat.meshes <= (werk?(home?265:225):275));
    // Ultra aktualisiert höchstens eine Schattenkarte je Bild. Mindestens 75 Aufrufe bleiben für den Rest.
    assert.ok(stat.draws <= (werk?(home?220:175):240));
    assert.ok(stat.draws + stat.schatten <= 325);
    assert.ok(stat.dreiecke<=150000);
  });
}

test('Alle sechs Lichtbandscheiben bleiben zwischen Pfetten und Dachfalz frei', t => {
  const r=baue(t,'halle',false);
  const lampen=r.decor.find(o=>o.userData.asset==='lamp_highbay');
  assert.equal(lampen.userData.haengeteile.length,6);
  assert.ok(lampen.userData.haengeteile.every(p=>p.breite>=.03 && p.laenge>.25));
  roofWindows(r,FACILITY.halle,true); r.root.updateMatrixWorld(true);
  for (const mitte of [7.68,16.8]) for (const dx of [-.54,0,.54]) {
    const strahl=new Raycaster(new Vector3(mitte+dx,5.95,7.04),new Vector3(0,1,0),0,1.1);
    const treffer=strahl.intersectObject(r.ceil).filter(h=>h.object.material.visible);
    assert.equal(treffer[0]?.object.material.name,'halleLichtband');
    assert.equal(strahl.intersectObject(r.openRoof).length,0);
  }
});

test('Beide Ladungen im Randlager stehen in jeder Detailstufe auf ihren Sperrflächen', t => {
  const r=baue(t,'halle',false);
  const paletten=r.decor.find(o=>o.userData.asset==='pallet_boxes' && o.userData.dekoteile===2);
  assert.equal(paletten.levels.length,3);
  for (const {object} of paletten.levels) {
    for (const z of [14.55,15.51]) {
      // Seitlich der offenen Mittelfuge zwischen den beiden Kartonreihen.
      const ray=new Raycaster(new Vector3(22.7,.56,z+.13),new Vector3(1,0,0),0,1.3);
      const hit=ray.intersectObject(object).find(h=>!h.object.material.transparent);
      assert.ok(hit && hit.point.x>=22.782 && hit.point.x<23.34);
    }
  }
});
