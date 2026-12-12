import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TEX, M, mat, screenSurface } from '../materials.js';
import { box, instance } from '../models.js';
import { furniture } from '../furniture.js';
import { assetScene, hasAsset } from '../assets.js';
import { klimakammer, leitstand, reihenschilder, schrankreihe, systemdecke } from './rz_teile.js';
import {
  wallMat, merged, boxGeo, colored, dekobatch, lackGeo, raumschild, techniknische, doorTrim,
  exitSign, blk, beginneRaum,
} from './gemeinsam.js';

// Die Mitte jeder Reihe sitzt auf dem 60-cm-Raster des Doppelbodens.
const kaltgaenge = [6.9, 11.1, 15.3, 18.9, 23.1];
function rzBoden(w, d) {
  const geos = [];
  const flaeche = (x0, x1, z0, z1) => geos.push(new THREE.PlaneGeometry(x1 - x0, z1 - z0)
    .rotateX(-Math.PI / 2).translate((x0 + x1 - w) / 2, .05, (z0 + z1 - d) / 2));
  flaeche(0, 11.4, 0, d);
  flaeche(w - 1.8, w, 0, d);
  let z0 = 0;
  for (const z of kaltgaenge) {
    flaeche(11.4, w - 1.8, z0, z - .3);
    z0 = z + .3;
  }
  flaeche(11.4, w - 1.8, z0, d);
  const geo = mergeGeometries(geos), { position, uv } = geo.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / w + .5, .5 - position.getZ(i) / d);
  geos.forEach(g => g.dispose());
  return geo;
}

// Gestanzter Einsatz mit 30-mm-Lochraster. Nur die begehbare Oberseite zeichnen.
function lochfeld() {
  const pos=[], uv=[], index=[];
  for (let z=0;z<18;z++) for (let x=0;x<18;x++) {
    const cx=(x-8.5)*.03, cz=(z-8.5)*.03, start=pos.length/3;
    for (let i=0;i<8;i++) {
      const a=i*Math.PI/4, dx=Math.cos(a), dz=Math.sin(a), rand=.015/Math.max(Math.abs(dx),Math.abs(dz));
      for (const r of [rand,.0105]) {
        const px=cx+r*dx, pz=cz+r*dz;
        pos.push(px,.035,pz); uv.push(px/.6+.5,.5-pz/.6);
      }
    }
    for (let i=0;i<8;i++) {
      const a=start+2*i, b=start+2*((i+1)%8);
      index.push(a,a+1,b,b,a+1,b+1);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(index); geo.computeVertexNormals();
  return geo;
}

function kaltgangplatten(w) {
  const posen=kaltgaenge.flatMap(z=>Array.from({length:Math.round((w-13.2)/.6)},
    (_,i)=>new THREE.Vector3(11.7+i*.6,-.035,z)));
  const root=new THREE.LOD(), gruppe=new THREE.Group(), limit=6;
  root.addLevel(gruppe,0);
  Object.assign(root.userData,{raum42b:true,modelle42b:[{asset:'floor_vent_tile',anzahl:posen.length}],dekoteile:posen.length});
  const instanzen=(geo,material,anzahl)=>{
    const mesh=new THREE.InstancedMesh(geo,material,anzahl);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.receiveShadow=true;
    mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(w/2,0,12),Math.hypot(w/2,12)+1);
    gruppe.add(mesh);
    return mesh;
  };
  const nah=[instanzen(lochfeld(),M.alu(),limit)];
  // Rahmen, Querbinder und Senkköpfe des GLB tragen den Lochblecheinsatz.
  const platte=assetScene('floor_vent_tile');
  platte.updateMatrixWorld(true);
  platte.traverse(o=>{
    if (o.isMesh && o.material!==M.alu()) {
      const geo=o.geometry.clone().applyMatrix4(o.matrixWorld);
      geo.userData={};
      nah.push(instanzen(geo,o.material,limit));
    }
  });
  const grob=mat('perforiertFern',{map:TEX.perfTile([2,2]),roughness:.55,metalness:.12});
  const fern=instanzen(new THREE.BoxGeometry(.599,.035,.599).translate(0,.0175,0),grob,posen.length);
  const matrizen=posen.map(p=>new THREE.Matrix4().makeTranslation(p.x,p.y,p.z));
  const auge=new THREE.Vector3(), vorher=new THREE.Vector3(Infinity,0,0);
  const abstand=new Float32Array(posen.length), rang=posen.map((_,i)=>i);
  function verteile() {
    posen.forEach((p,i)=>{abstand[i]=(auge.x-p.x)**2+(auge.z-p.z)**2;});
    rang.sort((a,b)=>abstand[a]-abstand[b]);
    let n=0;
    while (n<limit && abstand[rang[n]]<6.25) n++;
    for (const mesh of nah) {
      mesh.count=n;
      for(let i=0;i<n;i++) mesh.setMatrixAt(i,matrizen[rang[i]]);
      mesh.instanceMatrix.needsUpdate=true;
    }
    fern.count=rang.length-n;
    for(let i=n;i<rang.length;i++) fern.setMatrixAt(i-n,matrizen[rang[i]]);
    fern.instanceMatrix.needsUpdate=true;
    fern.boundingBox=null;
  }
  auge.set(18,0,kaltgaenge[0]); verteile();
  root.update=camera=>{
    auge.setFromMatrixPosition(camera.matrixWorld);
    root.worldToLocal(auge); auge.y=0;
    if(auge.distanceToSquared(vorher)<.15**2) return;
    vorher.copy(auge); verteile();
  };
  return root;
}

export function baueRZ(def, opt = {}) {
  const { B, w, d, h, quarter, huelle, modell, nische42b, kameras, decor, neu, wohnlich, abschliessen } = beginneRaum(def);
  const S = huelle({
    floorMat: mat('floorRaised', { floorSize: [w, d], map: TEX.tiles([w / 0.6, d / 0.6]), roughness: .80 }),
    floorGeo: hasAsset('floor_vent_tile') ? rzBoden(w, d) : undefined,
    wallMatA: wallMat('dcA', TEX.plaster([w/2, h/2], '#e9edf1')), wallMatB: wallMat('dcB', TEX.plaster([d/2, h/2], '#dfe4ea')), baseboard: mat('dcKick', { color: 0x30353d }), thick: 0.3,
    holes: { left: [{ from: d - 21.46, to: d - 21.16, y0: .89, y1: 1.60 },
      ...(hasAsset('pdu_cabinet') ? [{ from: d - 18.33, to: d - 17.13, y0: 0, y1: 2.45 }] : [])],
      right: [{ from: 6, to: 18, y0: 0, y1: 3.15 }] },
  });
  const g = S.root;
  // NOC-Glasraum: Glaswand vorne, seitlich mit Tür (z 3.35–4.15); drinnen drei Arbeitsplätze mit Monitor auf Fuß und Stuhl
  { const gl = M.window(), fr = mat('dcFrame', { color: 0x30353d, roughness: 0.45, metalness: 0.6 });
    box(g, 8, 3, 0.05, gl, 4, 0, 4.5); box(g, 0.05, 3, 3.3, gl, 8, 0, 1.65); box(g, 0.05, 3, 0.3, gl, 8, 0, 4.35); box(g, 0.05, 0.9, 0.9, gl, 8, 2.1, 3.75);
    merged(g, [boxGeo(0.08, 2.1, 0.05, 8, 0, 3.325), boxGeo(0.08, 2.1, 0.05, 8, 0, 4.175), boxGeo(0.08, 0.06, 0.9, 8, 2.07, 3.75)], fr); // Türrahmen
    const legs = [], platten = [], monitore = [];
    for (let i = 0; i < 3; i++) {
      const x = 1.5 + i * 2.2;
      platten.push(boxGeo(1.6,.04,.7,x,.74,2.2));
      monitore.push(boxGeo(1.2,.5,.04,x,.92,1.95));
      for (const sx of [-0.74, 0.74]) for (const sz of [-0.3, 0.3]) legs.push(boxGeo(0.04, 0.74, 0.04, x + sx, 0, 2.2 + sz));
      legs.push(boxGeo(0.36, 0.015, 0.2, x, 0.78, 1.97), boxGeo(0.07, 0.16, 0.03, x, 0.795, 1.915),
        boxGeo(1.235,.535,.033,x,.90,1.934));
      if (!hasAsset('chair_office')) {
        const ch = instance('furn:chair', () => furniture('chair'), { lod: false });
        ch.position.set(x,0,2.95); ch.rotation.y=(i-1)*.12; g.add(ch);
      }
      B.blocked.push(blk(x - 0.82, 1.83, x + 0.82, 2.57), blk(x - 0.28, 2.68, x + 0.28, 3.24));
    }
    merged(g, legs, M.darkMetal()); merged(g, platten, M.offwhite()); merged(g, monitore, M.screen(),false); }
  B.blocked.push({ ...blk(0, 0, 8.5, 5.0), walk: true }); // NOC: begehbar, aber kein Stellplatz (World.collides)
  B.blocked.push(blk(0, 4.44, 8.06, 4.56), blk(7.94, 0, 8.06, 3.35), blk(7.94, 4.15, 8.06, 4.56)); // Glaswände
  wohnlich('whiteboard', 3.65, 1.16, .13);
  wohnlich('vending_machine', 7.12, 0, .45, { solid: true });
  B.funnels = [{ x: 8, z: 3.75 }]; // Türzug an der NOC-Glastür (World.doorAssist)
  modell('exit_sign', 8.08, 2.17, 3.75, quarter);
  if (modell('pdu_cabinet', -.33, 0, 17.73, quarter, true))
    nische42b(M.steel(), 1.2, 2.45, .62, 0, 17.73, quarter);
  modell('pdu_cabinet', 18.36, 0, .35, 0, true);
  modell('safety_board', .11, 1.17, 22.65, quarter);
  kameras([.68, 3.85, .16, 0], [w - .68, 3.85, d - .16, Math.PI]);
  // Großer Status-Bildschirm
  const scr = document.createElement('canvas'); scr.width = 1024; scr.height = 512; const sTex = new THREE.CanvasTexture(scr); sTex.colorSpace = THREE.SRGBColorSpace;
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 2.7), screenSurface(sTex)); sm.position.set(18, 3.6, 0.2); S.back.add(sm); // Unterkante 2,25 m: über den Racks (2,0 m)
  B.blocked.push(blk(15, 0, 21, 1.6, 'unter dem NOC-Bildschirm'));
  schrankreihe(B,[15.85,16.65,17.45].map(x=>decor('ups_cabinet',x,.48,{solid:true})));
  decor('gas_cylinders', 19.8, .26, { solid: true });
  decor('barrier_post', 20.72, 1.40, { solid: true });
  neu('cooler_crac', .51, 1.12, { yaw: quarter, solid: true });
  techniknische(B, g, M.steel(), 12, 3.15, 1.3, w, 12, -quarter);
  klimakammer(S,w);
  schrankreihe(B,[8,14].map(z=>neu('cooler_crac',w+.68,z,{yaw:-quarter,solid:true})));
  const paneel = mat('dcPaneel', { vertexColors: true, roughness: .48, metalness: .22 });
  const sockel = mat('dcSockel', { color: 0x455664, roughness: .52, metalness: .35 });
  for (const [wand, len, abschnitte] of [
    [S.back, w, [[0, w]]], [S.front, w, [[0, w]]],
    [S.left, d, hasAsset('pdu_cabinet') ? [[0, 2.45], [4.65, d - 18.33], [d - 17.13, d]] : [[0, 2.45], [4.65, d]]],
    [S.right, d, [[0, 6], [18, d]]],
  ]) {
    const flaechen = [];
    for (const [a,b] of abschnitte) for (let x=a; x<b-.025;) {
      const ende = Math.min(b,(Math.floor(x/1.2+.0001)+1)*1.2);
      const breite = ende-x;
      const hell = (Math.floor(x/1.2)%4 === 1) ? 0xb9c6cb : 0xc3cdd0;
      for (const [unten,oben,farbe] of [[.23,.84,0x697f8a],[.84,.93,0x344c58],[.93,2.4,hell],
        [2.4,3.6,hell],[3.6,4.8,0x9eaeb7],[4.8,h,0x647783]]) {
        const hh = oben-unten;
        flaechen.push(colored(new THREE.PlaneGeometry(breite-.012,hh-.008)
          .translate((x+ende)/2,(unten+oben)/2,.167),farbe));
      }
      x = ende;
    }
    dekobatch(B, wand, paneel, flaechen);
    dekobatch(B, wand, sockel, abschnitte.map(([a, b]) => boxGeo(b - a, .18, .04, (a + b) / 2, .04, .16)));
  }
  dekobatch(B, g, M.steel(), [
    ...[0, 3, 6, 8].map(x => boxGeo(.06, 3, .075, x, 0, 4.5)),
    ...[.04, 1.04, 2.96].map(y => boxGeo(8, .06, .075, 4, y, 4.5)),
    boxGeo(.075, .06, 4.5, 8, 2.96, 2.25),
  ]);
  // Feuerlöscher in der Wandnische neben dem Ausgang.
  box(g, .04, .71, .30, M.steel(), -.24, .89, 21.31);
  decor('fire_extinguisher', -.211, 21.31, { y: .95, yaw: quarter });
  B.screens.push({ canvas: scr, tex: sTex, kind: 'dc' });
  const gitter = [], teile = [], halter = [];
  B.trays = [6,9.5,13,16.5,20,23].map(z => ({ z, x0: 7.4, x1: w-.6, y: 2.6 }));
  for (const {z,x0,x1,y} of B.trays) {
    const rail = (art,width,height,depth,x,base,offset,color) => {
      gitter.push(colored(boxGeo(width,height,depth,x,base,z+offset),color));
      teile.push({ art, breite: Math.min(width,height,depth), laenge: Math.max(width,height,depth), oben: base+height });
    };
    for (const dz of [-.14,.14]) {
      rail('Gitterholm',x1-x0,.065,.02,(x0+x1)/2,y,dz,0xd7ae39);
    }
    for (let x=x0; x<=x1; x+=.40) {
      const sprosse = new THREE.PlaneGeometry(.025,.30).rotateX(Math.PI/2).translate(x,y+.008,z);
      gitter.push(colored(sprosse,0x88939c));
    }
    const reihe = [], felder = Math.ceil((x1-x0-.4)/6);
    for (let i=0; i<=felder; i++) {
      const x = x0+.2 + (x1-x0-.4)*i/felder;
      // Vor der offenen Klimanische hängt auch das Trassenende an der Decke.
      const wand = i === felder && (z < 6 || z > 18);
      reihe.push({ x, art: wand ? 'Konsole' : 'Abhänger' });
      rail('Querjoch',.06,.06,.36,x,y-.06,0,0x788591);
      if (wand) {
        rail('Konsole',w-.14-x,.06,.14,(x+w-.14)/2,y-.06,0,0x788591);
        rail('Wandplatte',.06,.20,.18,w-.15,y-.10,0,0x88939c);
      } else {
        rail('Abhänger',.06,h-y,.06,x,y,.14,0x88939c);
        rail('Deckenanker',.14,.04,.14,x,h-.04,.14,0x788591);
      }
    }
    halter.push(reihe);
  }
  const trasse = merged(g,gitter,mat('rzGlasfasertrasse', { vertexColors: true, roughness: .72 }),false);
  trasse.userData.haengeteile = teile;
  trasse.userData.trassenhalter = halter;
  for (let x = 6; x < w; x += 12) for (let z = 8; z < d; z += 10) B.lights.push({ pos: [x, h - 0.6, z], shadow: true, color: 0xdcebff, intensity: 11, dist: 14 });
  systemdecke(S, w, d, h, B.lights, kaltgaenge);
  leitstand(S);
  reihenschilder(S, w, kaltgaenge);
  // gelochte Bodenplatten-Reihen (Kaltgänge)
  B.windowless = true; B.raisedFloor = true; // Doppelboden: Gerätekabel gehen nach unten (World.syncDevCables)
  const lochbleche = [], streifen = [];
  for (const z of kaltgaenge) {
    if (!hasAsset('floor_vent_tile'))
      for (let x = 11.7; x < w - 1.8; x += .6) lochbleche.push(lackGeo(.59, .59, x, z, .003));
    for (const dz of [-.40, .40]) streifen.push(lackGeo(w - 12, .055, w / 2 + 5.2, z + dz));
  }
  if (lochbleche.length)
    dekobatch(B, g, mat('perfTile', { map: TEX.perfTile([2, 2]), roughness: .5 }), lochbleche);
  else {
    const platten = kaltgangplatten(w);
    g.add(platten); B.decor.push(platten);
    const luft = dekobatch(B, g, M.darkMetal(), kaltgaenge.map(z =>
      lackGeo(w - 13.2, .6, (11.4 + w - 1.8) / 2, z, -.038)));
    luft.userData.raum42b = true;
  }
  dekobatch(B, g, mat('dcGangblau', { color: 0x39779c, roughness: .58 }), streifen);
  raumschild(B, S.right, 'PRÄZISIONSKLIMA · KALTGÄNGE A–E', 6.3, .38, 12, 3.44, .18);
  B.outside = 'city';
  { const dr = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.2, 0.06), mat('dcDoor', { color: 0x8a939e, roughness: 0.4, metalness: 0.5 })); dr.position.set(d - 20, 1.1, 0.16); S.left.add(dr); exitSign(B, g, 0, 2.45, 20, [1, 0, 0], modell, 'AUSGANG');
    doorTrim(S.left, d - 20, 1.0, 2.2, 0.15, 0.19, mat('dcDoorFrame', { color: 0x5f6873, roughness: 0.4, metalness: 0.5 }), 1); }
  B.doors = [{ c: [0.08, 1.1, 20], s: [0.16, 2.2, 1.0], label: 'Ausgang' }];
  B.spawn = { x: 1.3, z: 20, look: [18, 9.5], pitch: .025 };
  B.props = [{ c: [18, 3.6, 0.3], s: [5.4, 2.7, 0.3], label: 'NOC-Großbildschirm', hint: 'Rangliste', action: 'ranking' }, { c: [3.7, 1.1, 2.1], s: [6.2, 0.75, 0.9], label: 'NOC-Arbeitsplätze', hint: 'Börse', action: 'market' }];
  B.props.push({ c: [0.12, 1.52, 18.86], s: [0.25, 0.72, 0.54], turn: Math.PI / 2, label: 'Sicherungskasten', hint: 'Kasten öffnen', action: 'breaker', markPower: true });
  const raum=abschliessen();
  raum.ceil.material=mat('ceilRzKassetten',{finish:'acoustic',map:TEX.tiles([w/2.4,d/1.2]),
    roughness:.88,side:THREE.DoubleSide});
  return raum;
}
