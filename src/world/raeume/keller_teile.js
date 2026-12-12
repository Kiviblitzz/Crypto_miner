import * as THREE from 'three';
import { mat, M, TEX } from '../materials.js';
import { boxGeo, lackGeo, merged, rohrGeo } from './gemeinsam.js';
import { leisten } from './kinder_teile.js';

// Flach gewölbte Kappen zwischen den Trägern. Die originale Decke bleibt der
// Schattenabschluss und lässt sich mitsamt Untergurten in der Bauansicht ausblenden.
export function kappendecke(S, w, d) {
  const felder=4, segmente=12, geo=new THREE.PlaneGeometry(w,d,felder*segmente,1);
  const p=geo.attributes.position, farben=[];
  for (let i=0; i<p.count; i++) {
    const u=(i%(felder*segmente+1))%segmente/segmente;
    const senkung=(2*u-1)**2;
    p.setZ(i,.085*senkung);
    const hell=.99-.12*senkung;
    farben.push(hell,hell,hell);
  }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(farben,3)); geo.computeVertexNormals();
  S.ceil.geometry.dispose(); S.ceil.geometry=geo; S.ceil.receiveShadow=true;
  const traeger=mat('kellerTraeger', { finish:'painted', color:0x65655e, roughness:.74 });
  const profile=[];
  // Im lokalen System der Decke zeigt +Z zum Boden.
  for (let i=1;i<felder;i++) {
    const x=w*(i/felder-.5);
    profile.push(new THREE.BoxGeometry(.091,d,.014).translate(x,0,.099),
      new THREE.BoxGeometry(.014,d,.078).translate(x,0,.059));
  }
  merged(S.ceil,profile,traeger,false).receiveShadow=true;
}

export function verschlag(S) {
  const mitte=2.40, breite=1.36, holz=mat('kellerLatten', { finish:'timber',color:0xa08a69,roughness:.88 });
  const g=S.front;
  // Rückwand und Leisten liegen in der Mauerstärke. Außen schließt der Falz bündig ab.
  merged(g,[boxGeo(breite,2.14,.025,mitte,.08,-.061)],
    mat('kellerNischenputz',{map:TEX.plaster([2,3],'#575249'),roughness:.94}),false);
  merged(g,[.27,1.89].map(y=>boxGeo(breite,.068,.035,mitte,y,-.012)),holz,false);
  const latten=Array.from({length:15},(_,i)=>[mitte-.63+i*.09,1.15,.032]);
  const mesh=leisten(g,[.065,2.13,.027],latten,holz);
  latten.forEach((_,i)=>mesh.setColorAt(i,new THREE.Color().setScalar(.69+.27*((i*7)%11)/10)));
  merged(g,[boxGeo(breite+.05,.047,.046,mitte,2.205,.054),
    ...[-1,1].map(s=>boxGeo(.042,2.135,.045,mitte+s*(breite/2-.014),.084,.055))],holz,false);
  merged(g,[...[-.56,.55].flatMap(x=>[.33,1.86].map(y=>boxGeo(.17,.032,.009,mitte+x,y,.056))),
    boxGeo(.12,.034,.016,mitte+.09,1.22,.058)],M.darkMetal(),false);
}

export function waschkueche(S,w,d,h,bundle) {
  const estrich=mat('kellerEstrichfuge',{finish:'concrete',color:0x696760,roughness:.85});
  merged(S.root,[lackGeo(.007,d,w*.50,d/2,.0015),
    ...[1.65,3.34].map(z=>lackGeo(w,.006,w/2,z,.0015))],estrich,false);
  const rost=mat('kellerGussrost',{finish:'cast',color:0x72746e,roughness:.72});
  merged(S.root,[lackGeo(.225,.225,.84,1.02,.002)],M.darkMetal(),false);
  leisten(S.root,[.013,.002,.212],Array.from({length:10},(_,i)=>[.742+i*.021,.004,1.02]),rost);
  // Aufputzleitung und zwei Hähne oberhalb der Maschinen, offen vor der Kalkwand.
  const vorlauf=[];
  for (const z of [.62,1.31]) {
    vorlauf.push(new THREE.CylinderGeometry(.013,.013,.33,10).translate(.046,1.025,z),
      rohrGeo(.035,.035,.067,1.17,z,true),
      rohrGeo(.016,.09,.093,1.15,z,true));
  }
  merged(S.root,vorlauf,M.copper(),false);
  merged(S.root,[.62,1.31].map(z=>boxGeo(.021,.028,.088,.135,1.16,z)),M.crimson(),false);
  merged(S.root,[rohrGeo(.018,1.58,.046,1.19,.79)],M.offwhite(),false);
  // Papierkaschierte Dämmung am Heizstrang, mit sichtbaren Stoßbändern.
  const huelsen=[],schellen=[];
  const [radius,y,z] = bundle ? [.083,h-.201,.468] : [.055,h-.25,.45];
  for (const [a,b] of [[.72,1.22],[2.30,2.83],[4.62,5.51],[5.60,6.51]]) {
    huelsen.push(rohrGeo(radius,b-a,(a+b)/2,y,z,true));
    for (const x of [a+.032,b-.032]) schellen.push(rohrGeo(radius+.003,.024,x,y,z,true));
  }
  merged(S.root,huelsen,mat('kellerIsolierung',{finish:'foil',color:0xc2b89e,roughness:.68}),false);
  merged(S.root,schellen,M.aluDark(),false);
}

export function geschirrtuch(mitte,breite,laenge,farbe) {
  const geo=new THREE.PlaneGeometry(1,1,16,16);
  const {position,uv}=geo.attributes, farben=[], ton=new THREE.Color();
  for (let i=0;i<position.count;i++) {
    const u=uv.getX(i), v=uv.getY(i), x=mitte+(u-.5)*breite;
    const falte=Math.abs(v*2-1), vorne=v>.5;
    const leine=2.05+.09*((x-1.45)/1.4)**2;
    position.setXYZ(i,x,leine+.005-falte*(vorne?laenge:.15),
      1.69+(vorne?1:-1)*(.004+falte*(.011+.012*Math.sin(u*11+falte*2))));
    const k=Math.round(u*16);
    ton.setHex(k===2 || k===4 || k===13 ? farbe : 0xd8d1b9).toArray(farben,farben.length);
  }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(farben,3));
  geo.computeVertexNormals();
  return geo;
}
