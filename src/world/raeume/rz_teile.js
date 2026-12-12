import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { M, mat, textTexture } from '../materials.js';
import { assetScene } from '../assets.js';
import { releaseModel } from '../models.js';
import { boxGeo, colored, lackGeo, merged, rohrGeo } from './gemeinsam.js';

const gangkante=3.26;

// Ein fest montiertes Modul, eine Geometrie, beliebig viele Einbauorte.
export function modulreihe(parent, teile, material, positionen) {
  const geo = mergeGeometries(teile);
  for (const teil of teile) teil.dispose();
  const mesh = new THREE.InstancedMesh(geo, material, positionen.length);
  const matrix = new THREE.Matrix4();
  positionen.forEach(([x, y, z, yaw=0], i) => mesh.setMatrixAt(i, matrix.makeRotationY(yaw).setPosition(x,y,z)));
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  parent.add(mesh);
  return mesh;
}

// Diffuser Rückwurf an der Decke. Die Interpolation läuft auf dem vorhandenen Deckenmaterial.
export function deckenlicht(ceil, w, d, lichter, radius) {
  const raster=radius/1.6;
  const geo = new THREE.PlaneGeometry(w,d,Math.ceil(w/raster),Math.ceil(d/raster));
  const p = geo.attributes.position, rgb = new Float32Array(p.count*3);
  for (let i=0; i<p.count; i++) {
    const x=p.getX(i)+w/2, z=p.getY(i)+d/2;
    let licht=0;
    for (const {pos} of lichter) {
      licht = Math.max(licht, Math.exp(-((x-pos[0])**2+(z-pos[2])**2)/(radius*radius)));
    }
    rgb.set([.89+licht*1.1,.94+licht*1.16,.97+licht*1.22],i*3);
  }
  geo.setAttribute('color',new THREE.BufferAttribute(rgb,3));
  ceil.geometry.dispose();
  ceil.geometry=geo;
}

export function systemdecke(S, w, d, h, lichter, gaenge) {
  deckenlicht(S.ceil,w,d,lichter,2.1);
  const ebene = new THREE.Group();
  S.root.add(ebene);
  S.ceil.attach(ebene);
  const profile = [], ganglicht = [];
  const blech = mat('rzSystemlack', { finish: 'painted', roughness: .48 });
  const profil = (w, h, d, x, y, z, farbe) => profile.push(colored(boxGeo(w,h,d,x,y,z), farbe));
  // Zurückgesetzte Kassetten und durchgehende Zuluftsammler über der Klimanische.
  for (let x = 0; x <= w; x += 2.4) profil(.044,.075,d,x,h-.075,d/2,0xaab8c0);
  for (let z = 0; z <= d; z += 1.2) profil(w,.036,.032,w/2,h-.036,z,0xaab8c0);
  profil(.75,.42,d-.8,w-.72,h-.53,d/2,0x899aa3);
  for (let z=1.2; z<d; z+=2.4) profil(.78,.45,.055,w-.72,h-.545,z,0x586873);

  // Sechs Pendelbänder. Die beidseitigen Rückstrahlbleche liegen im Licht der Diffusoren.
  const band = lichter.map(({pos: [x,y,z]}) => [x,y,z]);
  const koerper = [colored(boxGeo(4.5,.105,.36,0,.03,0),0x637581)];
  for (const x of [-1.65,1.65]) koerper.push(colored(boxGeo(.045,.47,.045,x,.13,0),0x8c9ca3));
  for (const dz of [-.22,.22]) koerper.push(colored(new THREE.BoxGeometry(4.52,.04,.16)
    .rotateX(Math.sign(dz)*-.34).translate(0,.085,dz),0xd8e5e9));
  modulreihe(ebene, koerper, blech, band);
  modulreihe(ebene, [-1.48,0,1.48].map(x => boxGeo(1.43,.045,.30,x,0,0)), M.tube(), band);

  // Die Kassettendächer führen Zuluft über den Lochblechen. Alles hängt oberhalb der Geräte.
  const abhaengung = [], module = [];
  const x0=11.4, laenge=w-1.8-x0, n=Math.round(laenge/2.4), raster=laenge/n;
  for (const z of gaenge) {
    for (const dz of [-.52,.52]) {
      profil(laenge,.24,.065,x0+laenge/2,gangkante,z+dz,0x355969);
      profil(laenge,.035,.075,x0+laenge/2,gangkante+.03,z+dz,0x679cb3);
      for (let i=0;i<n;i+=2) ganglicht.push(boxGeo(.27,.018,.083,x0+(i+.5)*raster,gangkante+.04,z+dz));
    }
    for (let i=0; i<n; i++) {
      module.push([x0+(i+.5)*raster,gangkante+.17,z]);
      if (i%2===0 || i===n-1) abhaengung.push([x0+(i+.5)*raster,gangkante+.23,z]);
    }
  }
  modulreihe(ebene, [colored(boxGeo(raster-.022,.065,1.02,0,0,0),0xc7d5da),
    colored(boxGeo(.07,.10,1.12,-raster/2,-.03,0),0x81949e)], blech, module);
  modulreihe(ebene, [-.47,.47].map(z => colored(boxGeo(.045,h-gangkante-.23,.045,0,0,z),0x96a6ad)), blech, abhaengung);
  merged(ebene,ganglicht,M.ledBlue(),false);

  // Ringleitung mit Löschgas-Tellern und getrennten optischen Rauchmeldern.
  for (const z of [3.8,d-3.8]) {
    profile.push(colored(rohrGeo(.047,w-1,w/2,h-.24,z,true),0x9b5550));
    for (let x=2; x<w; x+=6) {
      profil(.065,.24,.065,x,h-.24,z,0x69767b);
      profile.push(colored(new THREE.CylinderGeometry(.065,.10,.12,8).translate(x,h-.35,z),0xb6ab8e));
      profile.push(colored(new THREE.CylinderGeometry(.115,.087,.07,12).translate(x+.40,h-.045,z+.35),0xe2e6df));
    }
  }
  merged(ebene,profile,blech,false);
}

export function leitstand(S) {
  const rahmen = [], kabel = [], hell = [];
  const lack = mat('rzSchaltlack', { finish:'painted', roughness:.47 });
  const teil = (w,h,d,x,y,z,c) => rahmen.push(colored(boxGeo(w,h,d,x,y,z),c));
  // Der Glaskopf greift über die Pfosten. Hinter den Monitoren läuft ein Brüstungskanal.
  teil(8.06,.21,.17,4,2.85,4.5,0x506671);
  teil(.17,.21,4.48,8,2.85,2.24,0x506671);
  teil(7.5,.16,.09,3.9,.82,.055,0x8a9ba5);
  teil(5.58,2.84,.09,18,2.18,.002,0x283642);
  for (const x of [1.5,3.7,5.9]) {
    teil(1.45,.09,.16,x,.63,2.01,0x586775);
    teil(.26,.12,.038,x,.84,.114,0xe3e6e3);
    for (const dx of [-.08,0,.08]) teil(.046,.056,.013,x+dx,.879,.139,0x58636b);
    const kurve = new THREE.CatmullRomCurve3([[0,1,.0],[.09,.84,.04],[.18,.78,.08],
      [.26,.72,-.03],[.24,.68,-.08]].map(([dx,y,dz])=>new THREE.Vector3(x+dx,y,1.94+dz)));
    kabel.push(new THREE.TubeGeometry(kurve,10,.012,5,false));
  }
  teil(.06,.245,.144,.045,1.08,19.33,0x284451);
  hell.push(boxGeo(.012,.016,.095,.08,1.26,19.33));
  for (const z of [.72,4.28]) teil(.115,.96,.08,8,.95,z,0x536d78);
  teil(.08,.30,.15,8.06,1.02,3.24,0x293d49);
  hell.push(boxGeo(.01,.014,.1,8.105,1.25,3.24));
  merged(S.root,rahmen,lack,false);
  merged(S.root,kabel,M.cable(),false);
  merged(S.root,hell,M.ledGreen2(),false);
  const tastatur=assetScene('keyboard_mouse',{lod:1});
  if (tastatur) {
    tastatur.updateMatrixWorld(true);
    tastatur.traverse(o => {
      if (o.isMesh) modulreihe(S.root,[o.geometry.clone().applyMatrix4(o.matrixWorld)],o.material,
        [1.5,3.7,5.9].map(x=>[x,.78,2.34]));
    });
  } else {
    merged(S.root,[1.5,3.7,5.9].flatMap(x=>[boxGeo(.42,.015,.13,x-.12,.78,2.34),
      boxGeo(.08,.035,.12,x+.24,.78,2.34)]),M.darkMetal(),false);
  }
  const stuhl=assetScene('chair_office',{lod:1});
  if (stuhl) {
    stuhl.updateMatrixWorld(true);
    const sitze=[1.5,3.7,5.9].map((x,i)=>[x,0,2.95,Math.PI+(i-1)*.12]);
    stuhl.traverse(o=>{
      if (o.isMesh) modulreihe(S.root,[o.geometry.clone().applyMatrix4(o.matrixWorld)],o.material,sitze);
    });
  }
  merged(S.root,[lackGeo(5.85,.075,18,.99),lackGeo(.09,.9,15.1,.54),
    lackGeo(.09,.9,20.9,.54)],M.stripes(),false);
}

export function klimakammer(S,w) {
  const bleche=[], lamellen=[], verteiler=[];
  for(const z of [8,14]) {
    bleche.push(boxGeo(.73,.38,1.26,w+.72,2.64,z),boxGeo(.56,.45,.82,w+.72,2.22,z));
    for(let i=0;i<9;i++) lamellen.push(new THREE.BoxGeometry(.11,.032,1.15)
      .rotateZ(-.36).translate(w+.34,2.66+i*.04,z));
    for(const dz of [-.4,.4]) verteiler.push(new THREE.CylinderGeometry(.055,.055,.62,10)
      .translate(w+1.10,2.40,z+dz));
  }
  verteiler.push(rohrGeo(.074,11.86,w+1.10,2.70,12));
  merged(S.root,bleche,M.aluDark(),false);
  merged(S.root,lamellen,M.darkMetal(),false);
  merged(S.root,verteiler,M.hose(),false);
}

// Benachbarte, fest eingebaute Schränke teilen sich je Material und Detailstufe eine Zeichnung.
// Die Fußabdrücke hat decor bereits für jeden einzelnen Schrank eingetragen.
export function schrankreihe(B, schraenke) {
  const erster=schraenke[0];
  if (!erster.userData.asset || erster.levels.some(l=>l.object.children.some(o=>!o.isMesh))) return;
  const reihe=new THREE.LOD(), parent=erster.parent;
  for (const o of schraenke) reihe.position.add(o.position);
  reihe.position.divideScalar(schraenke.length);
  const lokal=new THREE.Matrix4().makeTranslation(-reihe.position.x,-reihe.position.y,-reihe.position.z);
  const posen=schraenke.map(o=>{o.updateMatrix(); return lokal.clone().multiply(o.matrix);});
  const bbox=new THREE.Box3();
  for(const pose of posen) bbox.union(erster.userData.bbox.clone().applyMatrix4(pose));
  for(const {object,distance,hysteresis} of erster.levels) {
    const gruppe=new THREE.Group();
    reihe.addLevel(gruppe,distance,hysteresis);
    for (const o of object.children) {
      const mesh=new THREE.InstancedMesh(o.geometry,o.material,posen.length);
      mesh.castShadow=o.castShadow; mesh.receiveShadow=o.receiveShadow;
      o.updateMatrix();
      posen.forEach((pose,i)=>mesh.setMatrixAt(i,pose.clone().multiply(o.matrix)));
      mesh.computeBoundingSphere(); gruppe.add(mesh);
    }
  }
  Object.assign(reihe.userData,{asset:erster.userData.asset,tkey:erster.userData.tkey,bbox,dekoteile:posen.length,
    raumReich:erster.userData.raumReich});
  erster.userData.tkey=null;
  for(const o of schraenke) {
    B.decor.splice(B.decor.indexOf(o),1);
    o.removeFromParent(); releaseModel(o);
  }
  parent.add(reihe); B.decor.push(reihe);
}

export function reihenschilder(S, w, gaenge) {
  const kachel = 128, h = kachel*gaenge.length;
  const map = textTexture(gaenge.map((_,i)=>({text:String.fromCharCode(65+i), y:(i+.5)*kachel})),
    {w:256,h,bg:'#224659',fg:'#eef8fb',font:'bold 104px Arial'});
  const schilder=[];
  gaenge.forEach((z,i) => {
    for (const [x,y,breite,hoehe,boden,richtung] of [
      [10.6,.006,.83,.20,true,1],[w-.8,.006,.83,.20,true,-1],
      [11.397,gangkante+.11,.95,.27,false,-1],[w-1.797,gangkante+.11,.95,.27,false,1],
    ]) {
      const geo=new THREE.PlaneGeometry(breite,hoehe), uv=geo.attributes.uv;
      for (let j=0;j<uv.count;j++) uv.setY(j,(gaenge.length-1-i+uv.getY(j))/gaenge.length);
      if (boden) geo.rotateX(-Math.PI/2);
      schilder.push(geo.rotateY(richtung*Math.PI/2).translate(x,y,z));
    }
  });
  merged(S.root,schilder,mat('rzReihen', {map, finish:'foil', roughness:.64}),false);
}
