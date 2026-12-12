import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { M, TEX, mat } from '../materials.js';
import { lodMat, vcGeometry } from '../models.js';
import { boxGeo, cables, colored, lackGeo, merged, rohrGeo } from './gemeinsam.js';

// Eine Zeichnung für alle baugleichen Teile. Die Vorlage liegt in lokalen Metern.
export function baureihe(parent, form, material, orte) {
  const mesh = new THREE.InstancedMesh(form, material, orte.length);
  const matrix = new THREE.Matrix4();
  orte.forEach(([x, y, z, yaw = 0], i) => {
    matrix.makeRotationY(yaw).setPosition(x, y, z);
    mesh.setMatrixAt(i, matrix);
  });
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  parent.add(mesh);
  return mesh;
}

export function bauform(teile) {
  const form = mergeGeometries(teile);
  teile.forEach(g => g.dispose());
  return form;
}

export function baugruppe(B, parent, name) {
  const gruppe = new THREE.Group();
  gruppe.name = name;
  gruppe.userData.raumReich = true;
  B.decor.push(gruppe);
  parent.add(gruppe);
  return gruppe;
}

export function gewerbezarge(parent, x, breite, hoehe, wand, blatt, lack, side) {
  const rahmen = [];
  for (const s of [-1,1]) {
    rahmen.push(boxGeo(.062,hoehe+.066,.065,x+s*(breite/2+.031),0,wand),
      boxGeo(.021,hoehe,.026,x+s*(breite/2+.052),0,wand+.038));
  }
  rahmen.push(boxGeo(breite+.124,.066,.065,x,hoehe,wand));
  merged(parent,rahmen,lack,false).receiveShadow=true;
  const griff = x+side*(breite/2-.08);
  merged(parent,[boxGeo(.042,.18,.012,griff,.96,blatt+.006),
    rohrGeo(.012,.065,griff,1.05,blatt+.04),
    rohrGeo(.011,.13,griff-side*.056,1.05,blatt+.069,true)],M.alu(),false).receiveShadow=true;
}

// Der Sockel endet beidseits der Öffnungen, einschließlich der bodentiefen Nischen.
export function offeneFussleiste(wand, felder, dicke) {
  const leiste=wand.children[1];
  leiste.geometry.dispose();
  leiste.geometry=bauform(felder.map(([a,b])=>boxGeo(b-a,.10,.02,(a+b)/2,0,dicke/2+.01)));
}

// Kleine Beschläge teilen den vorhandenen Vertexfarben-Pass mit gebackener Rauheit und Metallwert.
// Große Materialflächen, Glas, Anzeigen und bewegliche Baugruppen behalten ihre eigenen Meshes.
export function beschlaegeBuendeln(dekor) {
  const mass = new THREE.Vector3();
  for (const objekt of dekor) {
    if (!objekt.isLOD) continue;
    const nah = objekt.levels[0].object;
    const teile = nah.children.filter(m => {
      if (!m.isMesh || m.isInstancedMesh || m.children.length || !m.material.isMeshStandardMaterial ||
          m.material.map || m.material.transparent ||
          m.material.side !== THREE.FrontSide || m.material.emissive?.getHex() || m.material === lodMat()) return false;
      m.geometry.computeBoundingBox();
      m.geometry.boundingBox.getSize(mass);
      return Math.max(mass.x, mass.y, mass.z) <= .34;
    });
    if (teile.length < 2) continue;
    const geo = vcGeometry(teile.map(m => [m.geometry, m.material]));
    const satz = new THREE.Mesh(geo,lodMat());
    satz.castShadow = teile[0].castShadow; satz.receiveShadow = true;
    nah.remove(...teile); nah.add(satz);
  }
}

// Dünner, unten verrußter Kalkputz. Ausbrüche an der Kante geben Ziegel frei.
function putzfeld(a, b, hue, phase) {
  const breite = b - a, n = Math.ceil(breite / .065);
  const g = new THREE.PlaneGeometry(breite, 1, n, 2);
  const { position, uv } = g.attributes;
  const farben = [];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) + (a + b) / 2;
    const u = position.getY(i) + .5;
    const ausbruch = Math.max(0, Math.sin(x * 2.3 + phase) * Math.sin(x * 1.7));
    const hoehe = 1.04 - ausbruch ** 3 * (.072 + .027 * Math.sin(x * 47 + phase));
    const y = .095 + u * (hoehe - .095);
    position.setXYZ(i, x, y, .081); uv.setXY(i, x, y);
    const ton = new THREE.Color(hue).multiplyScalar(.69 + .31 * u - .05 * ausbruch);
    farben.push(ton.r, ton.g, ton.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(farben, 3));
  return g;
}

function werkstattwaende(B, S, w, d, f, hof, fassnische) {
  const kalk = mat('werkSockelputz', { map: TEX.plaster([1, 1], '#f3eee1'), roughness: .91 });
  const segmente = [
    [S.back, [[0, 8], [9, w]]],
    [S.left, [[0, d - 4.85], [d - 2.25, d]]],
    [S.front, fassnische ? [[0, w - 5.7], [w - 3.7, w]] : [[0, w]]],
    [S.right, [[0, 2.5], [6, d]]],
  ];
  segmente.forEach(([wand, felder], i) => {
    offeneFussleiste(wand,felder,.15);
    const gruppe = baugruppe(B, wand, 'Kalksockel');
    const putz = felder.map(([a, b]) => putzfeld(a, b, 0xabb3a0, i));
    if (wand === S.back) {
      // Rest des hellen Altanstrichs hinter der Werkbank, an den Schraublöchern ausgebrochen.
      const kanten = [[.22,1.04],[2.99,1.04],[3.02,1.28],[2.94,1.32],[3.00,1.50],
        [3.00,2.24],[2.90,2.24],[2.87,2.30],[2.91,2.36],[2.64,2.36],[2.59,2.31],
        [2.41,2.37],[1.33,2.37],[1.29,2.34],[.54,2.36],[.50,2.31],[.22,2.31]];
      const rest = new THREE.ShapeGeometry(new THREE.Shape(kanten.map(([x,y])=>new THREE.Vector2(x,y))));
      putz.push(colored(rest.translate(0,0,.080),0xc9be9e));
    }
    merged(gruppe, putz, kalk, false).receiveShadow = true;
  });
  const rechts = baugruppe(B, S.right, 'Torführung und Laibung');
  const profile = [], stahl = mat('werkProfil', { finish: 'painted', color: 0x43554e, roughness: .58 });
  for (const x of [2.44, 6.06]) {
    profile.push(boxGeo(.09, 3.04, .11, x, 0, .11), boxGeo(.13, .065, .16, x, 2.96, .13));
  }
  profile.push(boxGeo(3.76, .23, .23, 4.25, 3.02, .13));
  if (hof) {
    const cx = (f.from + f.to) / 2;
    profile.push(boxGeo(1.74, .065, .30, cx, f.y0 - .075, .094),
      boxGeo(1.68, .095, .19, cx, f.y1, .075),
      boxGeo(f.to - f.from, .028, .064, cx, 1.99, .028));
    for (const x of [f.from + .39, f.to - .39])
      profile.push(boxGeo(.026, f.y1 - f.y0, .055, x, f.y0, .028));
  }
  merged(rechts, profile, stahl, false).receiveShadow = true;

  // Segmentbogen über der alten Durchreiche, jeder Stein schließt an den Nachbarn an.
  const bogen = baugruppe(B, S.left, 'Sturz der Pausennische');
  const keile = [], mitte = d - 3.55, halb = 1.38, stich = .21;
  const radius = (halb ** 2 + stich ** 2) / (2 * stich);
  const winkel = Math.asin(halb / radius), cy = 2.43 + stich - radius;
  for (let i = 0; i < 21; i++) {
    const a = -winkel + (i + .5) * 2 * winkel / 21;
    const g = new THREE.BoxGeometry(2 * radius * winkel / 21 - .006, .19, .085)
      .rotateZ(-a).translate(mitte + (radius + .095) * Math.sin(a), cy + (radius + .095) * Math.cos(a), .09);
    keile.push(colored(g, [0x985e47, 0xb77d5e, 0xa56850, 0x915a46][i % 4]));
  }
  merged(bogen, keile, mat('werkBogenstein', { map: TEX.plaster([1,1], '#e3d8c6'), roughness: .91 }), false).receiveShadow = true;
}

function kappendecke(B, S, w, d, h) {
  const decke = baugruppe(B, S.root, 'Kappendecke und Werkstattleuchten');
  const abstand = w / 5;
  const kappe = new THREE.PlaneGeometry(abstand, d, 14, 1).rotateX(Math.PI / 2);
  const { position, uv } = kappe.attributes, farben = [];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i), rand = (2 * x / abstand) ** 2;
    position.setY(i, -.012 - .16 * rand);
    uv.setXY(i, x, z);
    const ton = .99 - .24 * rand;
    farben.push(ton, ton * .97, ton * .91);
  }
  kappe.setAttribute('color', new THREE.Float32BufferAttribute(farben, 3));
  kappe.computeVertexNormals();
  baureihe(decke, kappe, mat('werkKappenkalk', { map: TEX.plaster([1,1], '#e8decb'), roughness: .88 }),
    Array.from({ length: 5 }, (_, i) => [(i + .5) * abstand, h, d / 2]));
  const eisen = mat('werkTraegerlack', { finish: 'painted', color: 0x4f6058, roughness: .60 });
  const profil = bauform([boxGeo(.13,.027,d,0,0,0), boxGeo(.027,.17,d,0,.027,0), boxGeo(.14,.025,d,0,.197,0)]);
  baureihe(decke, profil, eisen, [1,2,3,4].map(i => [i * abstand, h - .232, d / 2]));
  const wannen = [], ketten = [], roehren = [];
  for (let x = 2; x < w; x += 3) {
    wannen.push([x, h - .414, d / 2]);
    for (const dz of [-.055, .055]) roehren.push([x, h - .435, d / 2 + dz]);
    for (const dx of [-.53, .53]) ketten.push([x + dx, h - .34, d / 2]);
    B.lights.push({ pos: [x, h - .49, d / 2], shadow: x < 6, color: 0xffc98a, intensity: 5.5, dist: 9 });
  }
  const blech = [boxGeo(1.55, .045, .18, 0,.02,0)];
  for (const s of [-1,1]) {
    blech.push(new THREE.BoxGeometry(1.55,.058,.019).rotateX(s * .53).translate(0,.015,s*.095),
      boxGeo(.05,.074,.21,s*.756,-.012,0));
  }
  baureihe(decke, bauform(blech), M.offwhite(), wannen);
  baureihe(decke, rohrGeo(.017,1.46,0,0,0,true), M.tube(), roehren);
  const glieder = [boxGeo(.07,.022,.07,0,.31,0)];
  for (let i = 0; i < 10; i++) glieder.push(new THREE.TorusGeometry(.016,.0045,5,10)
    .scale(.72,1.30,1).rotateY(i % 2 * Math.PI / 2).translate(0,i*.033,0));
  baureihe(decke, bauform(glieder), M.aluDark(), ketten);
  S.ceil.attach(decke);
}

function druckluft(B, S) {
  const g = baugruppe(B, S.back, 'Druckluft und Aufputzelektrik');
  const leitung = mat('werkDruckluft', { finish: 'painted', color: 0x647f7d, roughness: .52 });
  const rohre = [rohrGeo(.026, 7.59, 3.91, 2.82, .138, true)];
  const schellen = [];
  for (const x of [.33,1.44,2.60,3.8,5.02,6.20,7.53])
    schellen.push(boxGeo(.043,.10,.060,x,2.77,.103), rohrGeo(.034,.031,x,2.82,.138,true));
  const zapfstelle = 2.90;
  for (const [x, y] of [[.35,1.48],[zapfstelle,1.59]]) {
    rohre.push(new THREE.CylinderGeometry(.018,.018,2.82-y,10).translate(x,(2.82+y)/2,.138));
    schellen.push(boxGeo(.095,.10,.075,x,y,.148), rohrGeo(.037,.045,x,y+.05,.17));
  }
  merged(g, rohre, leitung, false);
  merged(g, schellen, M.aluDark(), false);
  const porzellan = [boxGeo(.24,.09,.055,2.77,1.48,.108), boxGeo(.085,.085,.044,7.84,1.01,.106)];
  const kontakte = [boxGeo(.052,.047,.015,7.84,1.033,.135)];
  porzellan.push(rohrGeo(.049,.012,zapfstelle,1.78,.174));
  kontakte.push(rohrGeo(.055,.027,zapfstelle,1.78,.154),
    new THREE.BoxGeometry(.033,.004,.002).rotateZ(.69).translate(zapfstelle+.013,1.79,.182));
  for (const x of [2.70,2.77,2.84]) kontakte.push(rohrGeo(.023,.009,x,1.525,.139));
  merged(g, porzellan, M.offwhite(), false); merged(g, kontakte, M.darkMetal(), false);
  const schlauch = [];
  for (let i = 0; i <= 56; i++) {
    const a = i * Math.PI / 8;
    schlauch.push([zapfstelle + .07 * Math.sin(a), 1.58 - i * .004 + .063 * Math.cos(a), .19 + .025*Math.cos(a)]);
  }
  cables(g, [[schlauch, .009]], M.hose());
  cables(g, [[[[7.84,1.095,.11],[7.84,2.90,.11],[7.76,2.97,.11],[6.88,2.97,.11]],.012],
    [[[3.06,1.83,.112],[3.06,2.93,.112],[2.98,2.97,.112],[.12,2.97,.112]],.012]], M.aluDark());
}

export function werkstattausbau(B, S, def, fenster, hof, fassnische) {
  const { w, d, h } = def;
  werkstattwaende(B, S, w, d, fenster, hof, fassnische);
  kappendecke(B, S, w, d, h);
  druckluft(B, S);
  const g = baugruppe(B, S.root, 'Boden an der Werkbank');
  const gummi = mat('werkGummimatte', { finish: 'rubber', color: 0x403e36, roughness: .88 });
  merged(g, [lackGeo(2.07,.42,1.59,.98,.003)], gummi, false).receiveShadow = true;
  const rippen = Array.from({ length: 26 }, (_, i) => boxGeo(.018,.002,.38,.60+i*.079,.003,.98));
  merged(g, rippen, M.rubber(), false).receiveShadow = true;
  // Öltropfen unter dem Wagen und am Fass, mit unregelmäßigem, mattem Saum.
  const tropfen = [];
  for (const [x,z,r] of [[.62,1.26,.14],[.83,1.32,.044],[.91,1.37,.024],[4.57,7.76,.18],[4.81,7.62,.052]]) {
    const fleck = new THREE.CircleGeometry(r,15), p = fleck.attributes.position;
    for (let i=1;i<p.count;i++) {
      const k = .8+.19*Math.sin(i*2.7+x);
      p.setXY(i,p.getX(i)*k,p.getY(i)*k*.64);
    }
    tropfen.push(fleck.rotateX(-Math.PI/2).translate(x,.002,z));
  }
  merged(g,tropfen,mat('werkAltöl', { map:TEX.fineConcrete([1,1], 154), color:0x9b8165, roughness:.47 }),false).receiveShadow = true;
}

export function papasWohnplatz(B, S) {
  const g = baugruppe(B, S.root, 'Wolldecke und Bettablage');
  const decke = new THREE.PlaneGeometry(.72,.49,20,8).rotateX(-Math.PI/2);
  const {position,uv} = decke.attributes, farben = [];
  for (let i=0;i<position.count;i++) {
    const x=position.getX(i), z=position.getZ(i), rand=Math.max(0,Math.abs(x)-.27);
    position.setXYZ(i, .47+x-Math.sign(x)*rand*.53, .513-rand*1.22+.009*Math.cos(36*x+4*z),5.36+z);
    const band = Math.abs(z) > .16 && Math.abs(z) < .22;
    const c = new THREE.Color(band ? 0xb2a285 : 0x92725a);
    farben.push(c.r,c.g,c.b); uv.setXY(i,x,z);
  }
  decke.setAttribute('color',new THREE.Float32BufferAttribute(farben,3)); decke.computeVertexNormals();
  merged(g,[decke],mat('werkWolldecke',{ finish:'fabric', side:THREE.DoubleSide, roughness:.94 }),false).receiveShadow=true;
  const regalholz = mat('werkBettablage',{map:TEX.wood([2,1]), roughness:.78});
  merged(g, [boxGeo(.18,.024,.72,.09,.91,6.45)], regalholz,false);
  const metall = [boxGeo(.14,.025,.025,.07,.875,6.17),boxGeo(.14,.025,.025,.07,.875,6.73)];
  for (const z of [6.17,6.73]) metall.push(boxGeo(.02,.13,.025,.012,.76,z));
  merged(g,metall,M.aluDark(),false);
  const buecher = [];
  for (const [i,farbe] of [0x515e5c,0xa37e57,0x596573].entries())
    buecher.push(colored(boxGeo(.14,.024,.21,0,0,0).rotateY(i*.074).translate(.093,.935+i*.025,6.59),farbe));
  merged(g,buecher,mat('werkLeineneinband',{finish:'fabric',roughness:.86}),false);
}
