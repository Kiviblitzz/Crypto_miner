import * as THREE from 'three';
import { M, TEX, mat } from '../materials.js';
import { lodMat, vcGeometry } from '../models.js';
import { boxGeo, merged, hofPane } from './gemeinsam.js';
import { furniture } from '../furniture.js';

// Starre Kleinteile teilen eine Zeichnung. Lackfarbe, Metall, Rauheit und Modell-AO
// kommen aus der Vorlage. Schrift, Glas, bewegte Teile und die großen PBR-Flächen bleiben separat.
export function kleinteile(gruppe, auswahl) {
  gruppe.updateWorldMatrix(true, true);
  const lokal = gruppe.matrixWorld.clone().invert();
  const teile = [];
  function sammeln(o) {
    if ((o !== gruppe && (o.userData.spin || /^(slot|led)_/.test(o.name))) || o.isLOD || o.isInstancedMesh) return;
    if (o.isMesh && o.children.length === 0 && o.material.isMeshStandardMaterial &&
        o.material.side === THREE.FrontSide && !o.material.transparent &&
        !o.material.emissive.getHex() && auswahl(o)) teile.push(o);
    else o.children.forEach(sammeln);
  }
  sammeln(gruppe);
  if (teile.length < 2) return;
  const daten = teile.map(m => {
    const matrix = new THREE.Matrix4().multiplyMatrices(lokal, m.matrixWorld);
    const geo = m.geometry.clone().applyMatrix4(matrix);
    if (matrix.determinant() < 0) {
      // Nach dem Einbacken einer Spiegelung zeigt die Vorderseite sonst nach innen.
      if (!geo.index) geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i));
      const index = geo.index.array;
      for (let i = 0; i < index.length; i += 3) [index[i+1], index[i+2]] = [index[i+2], index[i+1]];
    }
    return [geo, m.material];
  });
  const mesh = new THREE.Mesh(vcGeometry(daten), lodMat());
  mesh.castShadow = teile.some(m => m.castShadow);
  mesh.receiveShadow = true;
  gruppe.add(mesh);
  for (const [geo] of daten) geo.dispose();
  for (const m of teile) {
    m.removeFromParent();
    if (!m.geometry.userData.shared) m.geometry.dispose();
  }
  return mesh;
}

const hauptflaechen = new Set(['holz_hell', 'holz', 'karton', 'blech_weiss', 'stoff', 'leder_schwarz',
  'darkMetal', 'mattressOld', 'duvetOld', 'pillowOld', 'schlafdecke', 'kleiderstoff']);
export function wohnmoebel(type) {
  const f = furniture(type);
  const rotoren=[];
  f.traverse(o=>{ if (o.userData.spin) rotoren.push(o); });
  for (const rotor of rotoren) kleinteile(rotor, m=>!m.material.map);
  kleinteile(f, m => !hauptflaechen.has(m.material.name) && !m.material.map);
  return f;
}

export function moebeldeko(bauen) {
  return (type, x, z, opt = {}) => bauen(type, x, z, {
    ...opt, schluessel: 'altbau:' + type, vorlage: () => wohnmoebel(type),
  });
}

// Der Wandsockel endet beiderseits an der Zarge. Das Futter und die Schwelle baut das Haus.
export function tuersockel(wand, laenge, von, bis, oben) {
  const sockel = wand.children[1];
  const teile = [[0, von], [bis, laenge]].map(([a,b]) => boxGeo(b-a, .10, .02, (a+b)/2, 0, .085));
  if (oben) teile.push(boxGeo(laenge, .02, .026, laenge/2, oben-.02, .088));
  merged(wand, teile, sockel.material, false);
  sockel.removeFromParent();
  sockel.geometry.dispose();
}

// Wiederholte Leisten in Ortskoordinaten, etwa Lamellen oder Latten eines Verschlags.
export function leisten(parent, masse, positionen, material) {
  const geo = new THREE.BoxGeometry(...masse);
  const mesh = new THREE.InstancedMesh(geo, material, positionen.length);
  const matrix = new THREE.Matrix4();
  positionen.forEach(([x,y,z], i) => mesh.setMatrixAt(i, matrix.makeTranslation(x,y,z)));
  mesh.computeBoundingSphere();
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function fensterplatz(S, w, d, h) {
  const holz = mat('winFrameOld', { finish: 'painted', color: 0xe7dabe, roughness: .48 });
  const metall = mat('wohnBeschlag', { finish: 'brushed', color: 0xa39d90, roughness: .43 });
  const stoff = mat('wohnRollo', { finish: 'fabric', color: 0xb48b56, roughness: .89 });
  const g = S.back;
  const glas = new THREE.Mesh(new THREE.PlaneGeometry(.95,1.20), hofPane);
  glas.position.set(1.5,1.525,0); g.add(glas);
  merged(g, [
    boxGeo(1.20,.056,.25,1.5,.844,.104),
    boxGeo(1.20,.026,.034,1.5,.842,.224),
    boxGeo(.064,1.29,.12,.968,.888,.081), boxGeo(.064,1.29,.12,2.032,.888,.081),
    boxGeo(1.13,.052,.12,1.5,2.15,.081),
    boxGeo(.025,.11,.015,1.53,1.49,.104), boxGeo(.022,.082,.043,1.53,1.48,.124),
    boxGeo(1,.05,.17,1.5,.90,0), boxGeo(1,.05,.17,1.5,2.10,0),
    ...[1.025,1.975].map(x=>boxGeo(.05,1.15,.17,x,.95,0)),
    boxGeo(.03,1.15,.17,1.5,.95,0),
  ], holz);
  // Das Bambusrollo ist bis zum Sturz aufgezogen. Unter der Wicklung bleibt der Hof sichtbar.
  const rolle = new THREE.CylinderGeometry(.062,.062,1.17,20).rotateZ(Math.PI/2).translate(1.5,2.242,.168);
  merged(g,[rolle,boxGeo(1.15,.093,.017,1.5,2.125,.211)],stoff,false);
  leisten(g,[1.15,.006,.007],Array.from({length:6},(_,i)=>[1.5,2.13+i*.016,.223]),holz);
  merged(g,[
    ...[.898,2.102].map(x=>boxGeo(.028,.12,.14,x,2.185,.14)),
    ...[.951,.964].map(x=>boxGeo(.003,.40,.003,x,1.84,.182)),
    boxGeo(.016,.038,.015,.957,1.81,.182),
  ],metall,false);
  // Hohlkehle am Wand-Decken-Anschluss, mit abgestuftem Profil.
  for (const {group} of S.walls) {
    const laenge = group === S.back || group === S.front ? w : d;
    merged(group,[boxGeo(laenge,.045,.043,laenge/2,h-.065,.094),
      boxGeo(laenge,.025,.077,laenge/2,h-.027,.108)],holz,false);
  }
}

export function schreibtischwand(S) {
  const brett = mat('wohnEsche', { map: TEX.wood([2,.4]), roughness: .65 });
  merged(S.back, [boxGeo(.96,.025,.15,2.77,1.385,.145)], brett, false);
  merged(S.back, [2.41,3.13].flatMap(x=>[boxGeo(.022,.108,.018,x,1.277,.093),
    boxGeo(.022,.018,.128,x,1.367,.146)]), M.darkMetal(), false);
  // CD-Hüllen im flachen Wandbord, daneben die Spindel mit Rohlingen.
  const huellen = Array.from({length:8},(_,i)=>[2.43+i*.012,1.474,.147]);
  leisten(S.back,[.009,.127,.105],huellen,M.black());
  const papier = mat('wohnPapier', { finish:'paper',color:0xd9cdae,roughness:.83 });
  leisten(S.back,[.008,.089,.002],huellen.map(([x,y,z])=>[x,y+.01,z+.053]),papier);
  const scheibe = (r,height,y) => new THREE.CylinderGeometry(r,r,height,24).translate(3.094,y,.153);
  merged(S.back,[scheibe(.061,.007,1.4135),scheibe(.005,.076,1.454)],M.black(),false);
  merged(S.back,[scheibe(.057,.025,1.4295)],M.alu(),false);
}
