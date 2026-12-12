import * as THREE from 'three';
import { assetScene } from '../assets.js';
import { disposeTree } from '../models.js';
import { M, TEX, mat } from '../materials.js';
import { boxGeo, colored, merged, nightGround } from './gemeinsam.js';
import { bauform, baugruppe, baureihe, offeneFussleiste } from './werkstatt_teile.js';

// Profil zwischen zwei Knoten eines Fachwerkbinders, im lokalen X/Y-Schnitt.
function strebe(x1, y1, x2, y2, breite, tiefe) {
  const dx = x2-x1, dy = y2-y1;
  return new THREE.BoxGeometry(Math.hypot(dx,dy),breite,tiefe).rotateZ(Math.atan2(dy,dx))
    .translate((x1+x2)/2,(y1+y2)/2,0);
}

function hallendach(B, S, { w,d,h }) {
  const dach = baugruppe(B,S.root,'Fachwerkbinder und Pfetten');
  const lack = mat('hallenBinderlack',{finish:'painted', color:0x586e7b, roughness:.54});
  const binder = [boxGeo(w,.115,.15,w/2,-.89,0), boxGeo(w,.10,.155,w/2,-.175,0)];
  for (let x=0; x<w; x+=1.5) {
    const steigt = Math.round(x/1.5)%2 === 0;
    binder.push(strebe(x,steigt?-.79:-.15,x+1.5,steigt?-.15:-.79,.075,.09));
    if (x%3===0) binder.push(boxGeo(.18,.18,.17,x,-.89,0));
  }
  baureihe(dach,bauform(binder),lack,[[0,h,5.5],[0,h,10.5]]);
  const pfette = bauform([boxGeo(.095,.023,d,0,0,0),boxGeo(.023,.132,d,.036,.023,0),
    boxGeo(.095,.021,d,.072,.15,0)]);
  const reihen = [];
  // Wechsel neben den beiden Lichtbändern, alle sechs Scheiben bleiben frei.
  for (let x=1; x<w; x+=2) {
    const band = [w*.32,w*.70].find(mitte => Math.abs(x-mitte) < .92);
    const achse = band === undefined ? x : band + Math.sign(x-band)*.98;
    reihen.push([achse,h-.18,d/2]);
  }
  baureihe(dach,pfette,lack,reihen);

  // Die Blechtafeln enden an den sechs Öffnungen von roofWindows().
  const bandZ=d*.44, bandX=[w*.32,w*.70], radius=.795;
  const tafeln=[];
  function blech(a,b,von,bis) {
    const schritte = Math.max(1,Math.round((b-a)/.25));
    const g = new THREE.PlaneGeometry(b-a,bis-von,schritte*4,Math.ceil((bis-von)/2)).rotateX(Math.PI/2);
    const {position,uv} = g.attributes, farben=[];
    for (let i=0;i<position.count;i++) {
      const spalte = i%(schritte*4+1), phase=spalte%4;
      const x = a+(Math.floor(spalte/4)+[0,.13,.31,.78][phase])*(b-a)/schritte;
      const z = position.getZ(i)+(von+bis)/2;
      const falz = phase === 1 || phase === 2;
      position.setXYZ(i,x,h-(falz ? .062 : .006),z);
      uv.setXY(i,x,z);
      // Hellere Felder über den sechs Reflektoren, abgedunkelte Falze an den Überlappungen.
      const dx=x-(4+8*Math.round((x-4)/8)), dz=z-(4+8*Math.round((z-4)/8));
      const hof=Math.exp(-(dx*dx+dz*dz)*.33);
      const ton=(falz ? .76 : .85)+.15*hof;
      farben.push(ton,ton,ton+.014*hof);
    }
    g.setAttribute('color',new THREE.Float32BufferAttribute(farben,3));
    // Jede Falte hat ebene Flanken.
    const kanten = g.toNonIndexed();
    g.dispose(); kanten.computeVertexNormals(); tafeln.push(kanten);
  }
  blech(0,w,0,bandZ-.32); blech(0,w,bandZ+.32,d);
  let start=0;
  const zargen=[], scheiben=[];
  for (const x of bandX) {
    blech(start,x-radius,bandZ-.32,bandZ+.32); start=x+radius;
    for (const z of [bandZ-.352,bandZ+.352])
      zargen.push(boxGeo(1.71,.105,.064,x,h-.115,z));
    for (const dx of [-.825,-.27,.27,.825])
      zargen.push(boxGeo(Math.abs(dx)<.3 ? .026 : .06,.095,.64,x+dx,h-.105,bandZ));
    for (const dx of [-.54,0,.54])
      scheiben.push(new THREE.PlaneGeometry(.51,.64).rotateX(Math.PI/2).translate(x+dx,h-.015,bandZ));
  }
  blech(start,w,bandZ-.32,bandZ+.32);
  merged(dach,tafeln,mat('halleDachblech',{finish:'painted',color:0xb6bfc0,roughness:.69}),false).receiveShadow=true;
  merged(dach,zargen,M.aluDark(),false);
  // Auf Ultra sitzt das sonnengeführte Glas der Lichtschächte einen Zentimeter davor.
  const glas = mat('halleLichtband',{color:0xfff1dc,roughness:.43});
  glas.userData.day ??= glas.color.clone();
  glas.userData.night ??= new THREE.Color(0x536785);
  if (!nightGround.includes(glas)) nightGround.push(glas);
  merged(dach,scheiben,glas,false);
  S.ceil.attach(dach);
}

// shortcut: Feste LOD1 über sechs Metern. Bei einem begehbaren Dachsteg nach Entfernung staffeln.
export function deckenmodelle(B, S, typ, orte) {
  const vorlage = assetScene(typ,{lod:1});
  if (!vorlage) return false;
  const gruppe = new THREE.Group(), teile = new Map();
  const lampe = typ === 'lamp_highbay';
  const pendel = new THREE.Box3(), punkt = new THREE.Vector3();
  vorlage.updateMatrixWorld(true);
  vorlage.traverse(o => {
    if (!o.isMesh) return;
    const form = o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (lampe) {
      if (o.material === M.steel()) {
        const p = form.attributes.position;
        for (let i=0; i<p.count; i++) {
          punkt.fromBufferAttribute(p,i);
          if (Math.hypot(punkt.x,punkt.z) >= .02) continue;
          // 36-mm-Pendel ist auch vom anderen Hallenende lesbar.
          const r = Math.hypot(punkt.x,punkt.z);
          if (r > .002) {
            const faktor = Math.max(1,.018/r);
            punkt.x *= faktor; punkt.z *= faktor;
          }
          p.setXYZ(i,punkt.x,punkt.y,punkt.z);
          if (punkt.y >= -1.10) pendel.expandByPoint(punkt);
        }
      }
      form.scale(1,.55,1);
    }
    const material = lampe && o.name.startsWith('led_bulb') ? M.tube() : o.material;
    if (!teile.has(material)) teile.set(material,[]);
    teile.get(material).push(form);
  });
  for (const [material,formen] of teile) {
    const form = bauform(formen);
    if (material === M.tube()) {
      // Die Bodenspiegelung liest die tatsächlichen Positionen der Leuchtflächen.
      merged(gruppe,orte.map(([x,y,z])=>form.clone().translate(x,y,z)),material,false);
      form.dispose();
    } else baureihe(gruppe,form,material,orte);
  }
  const bbox = new THREE.Box3().setFromObject(gruppe);
  Object.assign(gruppe.userData,{asset:typ,bbox,dekoteile:orte.length});
  if (!pendel.isEmpty()) {
    const {x,y,z} = pendel.getSize(punkt);
    gruppe.userData.haengeteile = orte.map(([,h]) => ({ art:'Lampenpendel', breite:Math.min(x,z), laenge:y*.55, oben:h+pendel.max.y*.55 }));
  }
  S.root.add(gruppe); B.decor.push(gruppe);
  S.ceil.attach(gruppe);
  return true;
}

// Die Nachbarpaletten stehen im selben Regalfeld. Jede Detailstufe zeichnet ihre Hölzer und Kartons gemeinsam.
export function palettenpaar(B, erste, zweite) {
  if (!erste.isLOD || erste.levels.some(({object})=>object.children.some(m=>!m.isMesh))) return;
  const versatz = zweite.position.z-erste.position.z, matrix = new THREE.Matrix4().makeTranslation(0,0,versatz);
  for (const {object} of erste.levels) {
    for (const m of [...object.children]) {
      if (m.material.transparent) {
        const folie=m.clone(); folie.position.z+=versatz; object.add(folie);
      } else {
        const paar=new THREE.InstancedMesh(m.geometry,m.material,2);
        paar.setMatrixAt(0,m.matrix); paar.setMatrixAt(1,matrix);
        paar.castShadow=m.castShadow; paar.receiveShadow=m.receiveShadow;
        paar.computeBoundingSphere();
        object.remove(m); object.add(paar);
      }
    }
  }
  const box=erste.userData.bbox.clone();
  erste.userData.bbox=box.clone().union(box.translate(new THREE.Vector3(0,0,versatz)));
  erste.userData.dekoteile=2;
  B.decor.splice(B.decor.indexOf(zweite),1);
  zweite.removeFromParent(); disposeTree(zweite);
}

function prallschutz(B, S) {
  const g = baugruppe(B,S.root,'Anfahrschutz und Säulenköpfe');
  const orte = [];
  for (const x of [6,12,18]) for (const z of [5.5,10.5]) orte.push([x,0,z]);
  const wangen = [], streifen=[];
  // Zwei gekantete Eckschützer lassen die Fußanker und den Feuerlöscher sichtbar.
  for (const s of [-1,1]) {
    wangen.push(boxGeo(.042,.68,.38,s*.195,.025,0),boxGeo(.14,.68,.034,s*.145,.025,.173),
      boxGeo(.14,.68,.034,s*.145,.025,-.173),boxGeo(.14,.024,.43,s*.195,.001,0));
    for (const y of [.23,.52]) {
      streifen.push(boxGeo(.002,.063,.379,s*.217,y,0));
      for (const z of [-.191,.191]) streifen.push(boxGeo(.14,.063,.002,s*.145,y,z));
    }
  }
  baureihe(g,bauform(wangen),mat('halleRammschutz',{finish:'painted',color:0xc39c44,roughness:.68}),orte);
  baureihe(g,bauform(streifen),M.rubber(),orte);
}

function torruecklauf(B, S) {
  const g=baugruppe(B,S.root,'Torschienen und Antriebe');
  const schienen=[], antriebe=[];
  for (const x of [8,16]) {
    for (const s of [-1,1]) {
      const sx=x+s*2.045;
      // Die senkrechte Führung geht über einen Viertelkreis in die Laufschiene über.
      const kurve=new THREE.CurvePath();
      const p=(y,z)=>new THREE.Vector3(sx,y,z);
      kurve.add(new THREE.LineCurve3(p(.09,.15),p(4.22,.15)));
      kurve.add(new THREE.QuadraticBezierCurve3(p(4.22,.15),p(4.67,.15),p(4.67,.60)));
      kurve.add(new THREE.LineCurve3(p(4.67,.60),p(4.67,4.23)));
      schienen.push(new THREE.TubeGeometry(kurve,48,.032,6,false));
      for (const z of [1.32,3.98]) schienen.push(boxGeo(.047,2.24,.052,sx,4.68,z));
    }
    antriebe.push(boxGeo(.40,.21,.23,x+2.27,4.36,.18),boxGeo(.23,.27,.12,x+2.31,1.08,.088));
  }
  merged(g,schienen,M.aluDark(),false);
  merged(g,antriebe,M.darkMetal(),false);
}

function wandsockel(B, S, {w,d}, pdu, stapler) {
  const beton = mat('halleBetonfertigteil',{map:TEX.fineConcrete([2,1],185),color:0xb9b5a8,roughness:.88});
  const felder = [
    [S.left,stapler?[[0,d-3.3],[d-.3,d]]:[[0,d]]],
    [S.right,[[0,d]]], [S.front,[[0,5],[17,w]]],
    [S.back,pdu?[[0,3.7],[4.9,6],[10,14],[18,w]]:[[0,6],[10,14],[18,w]]],
  ];
  for (const [wand,abschnitte] of felder) {
    offeneFussleiste(wand,abschnitte,.25);
    const g=baugruppe(B,wand,'Betonsockel mit Stoßfugen'), platten=[];
    for (const [a,b] of abschnitte) {
      const n=Math.ceil((b-a)/3);
      for (let i=0;i<n;i++) {
        const breite=(b-a)/n;
        platten.push(boxGeo(breite-.012,.61,.038,a+(i+.5)*breite,.1,.14));
      }
    }
    merged(g,platten,beton,false).receiveShadow=true;
  }
}

export function hallenausbau(B,S,def,pdu,stapler,fenster) {
  hallendach(B,S,def);
  prallschutz(B,S);
  torruecklauf(B,S);
  wandsockel(B,S,def,pdu,stapler);
  const g=baugruppe(B,S.root,'Hallenverteilung und Lagerlicht');
  const hauben=[], installation=[];
  for (const x of [9.5,14.4,17.7]) {
    hauben.push(boxGeo(1.60,.047,.18,x,4.602,def.d+1.23));
    for (const s of [-1,1]) hauben.push(boxGeo(.042,.062,.18,x+s*.78,4.57,def.d+1.23));
  }
  // Hauptleitung vom Schrank zur ersten Hallentrasse, oberhalb der Bedienseite.
  if (pdu) {
    for (const x of [4.08,4.21,4.34,4.47])
      installation.push(boxGeo(.045,1.36,.052,x,2.45,.025));
    installation.push(boxGeo(.61,.20,.12,4.28,3.76,.045),boxGeo(.24,.12,2.57,4.28,3.8,1.30));
  }
  merged(g,[...hauben,...installation],M.aluDark(),false);
  const riegel = [], bandlack = mat('hallenWandriegel',{finish:'painted',color:0x788d99,roughness:.65});
  for (const x of [.058,def.w-.058]) {
    riegel.push(boxGeo(.11,.12,def.d,x,4.87,def.d/2));
    for (const z of [1.32,5.5,10.5,14.7])
      riegel.push(boxGeo(.105,1.93,.105,x,4.99,z),boxGeo(.13,.21,.23,x,4.79,z));
  }
  for (const {from,to,y0,y1} of fenster) {
    const x=(from+to)/2;
    riegel.push(boxGeo(to-from+.16,.065,.30,x,y0-.067,.005),
      boxGeo(to-from+.14,.105,.23,x,y1,.002));
    for (const ende of [from-.032,to+.032])
      riegel.push(boxGeo(.06,y1-y0,.23,ende,y0,.002));
  }
  merged(g,riegel,bandlack,false).receiveShadow=true;
}

export function containerfront(B,S,d,siding,trim) {
  const g=baugruppe(B,S.root,'Bürocontainer');
  // Vorgehängte Fassade mit zwei tiefen Fenstertaschen, innen gesenkten Jalousien.
  const front = d-3;
  const blech=[boxGeo(5,2.6,2.85,2.5,0,front+1.575),
    boxGeo(5,1.17,.15,2.5,0,front+.075),boxGeo(5,.56,.15,2.5,2.04,front+.075)];
  for (const [a,b] of [[0,.88],[2.12,2.88],[4.12,5]])
    blech.push(boxGeo(b-a,.87,.15,(a+b)/2,1.17,front+.075));
  merged(g,blech,siding,false).receiveShadow=true;
  const kanten=[boxGeo(5.04,.09,3.04,2.5,.04,d-1.5),boxGeo(5.04,.09,3.04,2.5,2.51,d-1.5)];
  const lamellen=[], glas=[];
  for (const x of [1.5,3.5]) {
    glas.push(boxGeo(1.24,.87,.012,x,1.17,front+.14));
    kanten.push(boxGeo(1.37,.045,.19,x,1.132,front+.04),boxGeo(1.34,.055,.16,x,2.04,front+.055),
      boxGeo(.033,.87,.11,x,1.17,front+.052));
    for (const s of [-1,1]) kanten.push(boxGeo(.048,.89,.16,x+s*.638,1.16,front+.055));
    const n=x<2?6:3;
    for (let i=0;i<n;i++) lamellen.push(new THREE.BoxGeometry(1.23,.016,.051)
      .rotateX(.49).translate(x,2.01-i*.064,front+.099));
  }
  for (const x of [.05,4.95]) kanten.push(boxGeo(.10,2.5,.12,x,.04,front+.031));
  merged(g,kanten,trim,false).receiveShadow=true;
  merged(g,glas,mat('officeContGlass',{color:0x354752,roughness:.23,metalness:.35}),false);
  merged(g,lamellen,M.offwhite(),false);
  // Wetterhaube und gestanzte Lüftungslamellen am Türende.
  const gitter=[colored(boxGeo(.047,.45,.60,5.013,1.73,d-.56),0x445157)];
  for (let i=0;i<7;i++) gitter.push(colored(new THREE.BoxGeometry(.061,.020,.55)
    .rotateZ(-.32).translate(5.044,1.77+i*.057,d-.56),0xa2adb0));
  merged(g,gitter,mat('hallenLueftungslack',{finish:'painted',roughness:.63}),false);
}
