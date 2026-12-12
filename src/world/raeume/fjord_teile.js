import * as THREE from 'three';
import { assetScene } from '../assets.js';
import { M, mat, TEX } from '../materials.js';
import { boxGeo, colored, merged, lackGeo, rohrGeo } from './gemeinsam.js';
import { deckenlicht, modulreihe } from './rz_teile.js';

// Gebrochene Schichtköpfe oberhalb des Spritzbetons. Die untere Kante bleibt über den Einbauten.
function felsband(breite, h, phase) {
  const punkte=[], farben=[], uv=[], zeilen=5, spalten=Math.ceil(breite/1.6);
  const punkt=(i,j)=>{
    const a=i/spalten, b=j/zeilen;
    const welle=Math.sin(i*.72+phase)+.47*Math.sin(i*1.83-.64*j);
    const x=breite*a+(i && i<spalten ? .39*Math.sin(i*1.56+j*.93) : 0);
    const fuss=6.9+.68*Math.sin(i*.42+phase)+.38*Math.cos(i*1.38);
    return [x,fuss+(h+.12-fuss)*b, .025+b*(.71+.30*welle)+.17*Math.sin(j*2.7+i*.82)*Math.sin(b*Math.PI)];
  };
  for (let i=0;i<spalten;i++) for (let j=0;j<zeilen;j++) {
    const a=punkt(i,j),b=punkt(i+1,j),c=punkt(i+1,j+1),d=punkt(i,j+1);
    for (const dreieck of [[a,b,d],[b,c,d]]) {
      const hell=.80+.13*Math.sin(i*1.4+j*.83)+.09*Math.cos(j*2.4+i*.52);
      for (const p of dreieck) {
        punkte.push(...p); uv.push(p[0]/3,p[1]/3);
        farben.push(.50*hell,.56*hell,.57*hell);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(punkte,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(farben,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.computeVertexNormals();
  return geo;
}

export function kavernenbau(S, w, d, h, frame) {
  const fels=mat('fjordGneis',{finish:'rock',roughness:.92});
  for (const [breite,wand,phase] of [[w,S.front,1.4],[d,S.right,3.8]]) {
    const mesh=new THREE.Mesh(felsband(breite,h,phase).translate(0,0,.15),fels);
    mesh.receiveShadow=true; wand.add(mesh);
  }
  // Schalungsstöße und Ankerkonen der unteren Betonwand enden an den Techniköffnungen.
  for (const [wand,abschnitte] of [[S.front,[[0,w]]],[S.left,[[0,d-23],[d-18.1,d-17.95],[d-7,d]]],
    [S.right,[[0,13],[23,24.5],[27.7,d]]]]) {
    const fugen=[];
    for (const [von,bis] of abschnitte) {
      for (const y of [1.68,3.36,5.04]) fugen.push(colored(boxGeo(bis-von,.025,.009,(von+bis)/2,y,.154),0x777e7e));
      for(let x=von+1.6;x<bis-.15;x+=3.2) {
        fugen.push(colored(boxGeo(.024,5.94,.01,x,0,.156),0x858b88));
        for(const y of [.44,2.1,3.78,5.46]) {
          fugen.push(colored(new THREE.CylinderGeometry(.036,.036,.012,8)
            .rotateX(Math.PI/2).translate(x+.11,y,.163),0x6a7475));
        }
      }
    }
    merged(wand,fugen,mat('fjordSchalanker',{finish:'concrete',roughness:.89}),false);
  }
  const kabel=[boxGeo(d-.5,.10,.12,d/2,4.81,.22),boxGeo(9.4,.22,.26,d-11.5,4.16,.22)];
  for(let z=1;z<d;z+=3.2) kabel.push(boxGeo(.09,.19,.16,z,4.77,.23));
  kabel.push(boxGeo(.17,.21,.08,d-20.83,1.05,.192),boxGeo(.08,.095,.03,d-20.83,1.11,.244));
  merged(S.left,kabel,M.aluDark(),false);
  const achsen=[];
  for (let x=0;x<=w;x+=8) achsen.push([x,0,0]);
  // Walzprofile mit Fußplatten, Kopfplatten, Kehlblechen und der Konsole für die Katzbahn.
  const rahmen=[], fuesse=[], bolzen=[];
  for (const z of [0,d]) {
    const innen=z===0?1:-1;
    rahmen.push(boxGeo(.15,h,.39,0,0,z));
    for (const dz of [-.20,.20]) rahmen.push(boxGeo(.40,h,.055,0,0,z+dz));
    fuesse.push(boxGeo(.76,.11,.73,0,0,z+innen*.08),boxGeo(.52,.08,.54,0,.11,z));
    for (const x of [-.29,.29]) for (const dz of [-.20,.20])
      bolzen.push(new THREE.CylinderGeometry(.042,.042,.055,6).translate(x,.137,z+dz+innen*.08));
    rahmen.push(boxGeo(.43,.16,1.62,0,8.00,z+innen*.56),
      new THREE.BoxGeometry(.14,.14,1.46).rotateX(-innen*.59).translate(0,7.56,z+innen*.61));
  }
  rahmen.push(boxGeo(.13,.56,d,0,h-.6,d/2),boxGeo(.43,.07,d,0,h-.64,d/2));
  modulreihe(S.root,rahmen,frame,achsen);
  modulreihe(S.root,[...fuesse,...bolzen],M.steel(),achsen);

  const dach=new THREE.Group();
  S.root.add(dach); S.ceil.attach(dach);
  const pfetten = [];
  for (let z=2; z<d; z+=4) pfetten.push(boxGeo(w,.19,.085,w/2,h-.22,z),
    boxGeo(w,.045,.18,w/2,h-.24,z));
  merged(dach,pfetten,frame,false);

  const bahn=[], kran=[], greifer=[];
  for (const z of [1.12,d-1.12]) {
    bahn.push(boxGeo(w,.48,.13,w/2,8.16,z),boxGeo(w,.075,.36,w/2,8.64,z),
      boxGeo(w,.06,.36,w/2,8.16,z));
  }
  for (const x of [30.7,32]) {
    kran.push(boxGeo(.31,.67,d-1.4,x,9.08,d/2),boxGeo(.42,.07,d-1.4,x,9.06,d/2));
    for (let z=1.5;z<d;z+=2.8) kran.push(boxGeo(.35,.54,.055,x,9.14,z));
  }
  for (const z of [1.12,d-1.12]) {
    kran.push(boxGeo(3.2,.34,.64,31.35,8.74,z));
    for (const x of [30.1,32.6]) bahn.push(new THREE.CylinderGeometry(.20,.20,.40,12)
      .rotateX(Math.PI/2).translate(x,8.91,z));
  }
  const hubZ=d-7.3;
  kran.push(boxGeo(2.04,.24,1.78,31.35,9.76,hubZ),boxGeo(.84,.43,1.18,31.35,10,hubZ));
  for (const x of [31.16,31.54]) greifer.push(boxGeo(.044,2.1,.044,x,7.68,hubZ));
  kran.push(boxGeo(.58,.31,.26,31.35,7.47,hubZ));
  const haken = new THREE.CatmullRomCurve3([[0,0],[0,-.17],[.13,-.34],[.10,-.49],
    [-.06,-.55],[-.20,-.44],[-.19,-.32]].map(([x,y])=>new THREE.Vector3(31.35+x,7.49+y,hubZ)));
  greifer.push(new THREE.TubeGeometry(haken,16,.061,7,false));
  merged(S.root,bahn,frame,false);
  merged(S.root,kran,mat('fjordKranlack',{finish:'painted',color:0xc89946,roughness:.52}),false);
  merged(S.root,greifer,M.darkMetal(),false);
  // Pfosten gliedern die bestehende Glasfront in Torfelder. Das Licht fällt durch die alte Öffnung.
  merged(S.back, [boxGeo(w,.16,.29,w/2,3.03,.15),boxGeo(w,.29,.26,w/2,8.02,.15),
    boxGeo(7.7,.32,.50,12,5.62,.21),...[8.24,15.76].map(x=>boxGeo(.09,5.62,.20,x,0,.15))],frame,false);
}

export function hallenlicht(B, S, w, d, h, decor) {
  const orte=[];
  for (let x=8;x<w;x+=16) for (let z=8;z<d;z+=12) {
    orte.push([x,0,z]);
    B.lights.push({pos:[x,h-1.3,z],shadow:true,color:0xdcebff,intensity:60,dist:30});
  }
  deckenlicht(S.ceil,w,d,B.lights,3.1);
  const lampe=assetScene('lamp_highbay',{lod:2});
  if (!lampe) {
    for (const [x,,z] of orte) decor('lamp_highbay',x,z,{y:h-.6,scale:[1,.4,1],overhead:true});
    return;
  }
  // Vom Boden sind die Strahler mindestens neun Meter entfernt.
  const gruppe=new THREE.Group();
  lampe.updateMatrixWorld(true);
  lampe.traverse(o=>{
    if (!o.isMesh) return;
    const geo=o.geometry.clone().applyMatrix4(o.matrixWorld).scale(1,.4,1);
    modulreihe(gruppe,[geo],o.userData.led?M.tube():o.material,orte);
  });
  modulreihe(gruppe,[boxGeo(.046,.40,.046,0,-.42,0)],M.steel(),orte);
  const bbox=new THREE.Box3().setFromObject(gruppe);
  Object.assign(gruppe.userData,{asset:'lamp_highbay',bbox,dekoteile:orte.length,
    haengeteile:orte.map(()=>({art:'Lampenpendel',breite:.046,laenge:.40,oben:h-.62}))});
  gruppe.position.y=h-.6;
  S.root.add(gruppe); B.decor.push(gruppe);
}

export function schleusentor(S) {
  const frost=[], nass=[], rippen=[];
  // Schneereste am Rolltor, abtropfende Schuhsohlen bis zum Gully.
  for (let i=0;i<11;i++) {
    const x=-2.78+i*.24, z=14.06+Math.sin(i*.8)*.11+(i%2?.13:-.13);
    for (let j=0;j<4;j++) {
      const spur=lackGeo(.032,.077,j*.045,0,.0025).rotateY(i%2?.18:-.17).translate(x,0,z);
      (i<3?frost:nass).push(spur);
    }
  }
  for (let i=0;i<24;i++) rippen.push(boxGeo(.13,.008,.018,-2.62,.004,12.85+i*.10));
  merged(S.root,nass,mat('fjordNass',{map:TEX.concrete([1,1],112),color:0x9caab2,roughness:.21}),false);
  merged(S.root,frost,mat('fjordSchneerand',{finish:'snow',color:0xd7e2e0,roughness:.78}),false);
  merged(S.root,rippen,M.darkMetal(),false);
  // Zweiköpfige Akkuleuchte neben dem Rettungszeichen, mit Prüftaste und Schutzbügeln.
  const leuchte=[colored(boxGeo(.12,.22,.46,.075,2.45,20.78),0x6f7776)];
  for (const dz of [-.15,.15]) leuchte.push(colored(boxGeo(.17,.18,.18,.13,2.63,20.78+dz),0xd2cfc0));
  merged(S.root,leuchte,mat('fjordNotlichtkasten',{finish:'painted'}),false);
  merged(S.root,[-.15,.15].map(dz=>boxGeo(.009,.12,.13,.22,2.66,20.78+dz)),
    mat('fjordAkkulinsen',{color:0xf0dcac,emissive:0xffbd68,emissiveIntensity:.65}),false);
}

export function druckrohr(S) {
  const x=-2.51, y=2.35, z=8.44;
  const bogen=new THREE.CatmullRomCurve3([[x,y,z+.48],[x+.07,y,z+.20],[x+.26,y,z+.045],
    [x+.48,y,z]].map(p=>new THREE.Vector3(...p)));
  const leitung=[rohrGeo(.32,3.98,x,y,z+2.47),new THREE.TubeGeometry(bogen,8,.32,16,false),
    rohrGeo(.32,.54,x+.75,y,z,true),new THREE.CylinderGeometry(.24,.24,1.39,16).translate(x+.77,1.65,z)];
  merged(S.root,leitung,mat('fjordDruckguss',{finish:'cast',color:0x647b79,roughness:.65}),false);
  const flansche=[], muttern=[];
  for (const zz of [9.17,10.85,12.85]) {
    for (const dz of [-.045,.045]) flansche.push(rohrGeo(.39,.072,x,y,zz+dz));
    for (let i=0;i<8;i++) {
      const a=i*Math.PI/4;
      muttern.push(new THREE.CylinderGeometry(.032,.032,.19,6).rotateX(Math.PI/2)
        .translate(x+.352*Math.cos(a),y+.352*Math.sin(a),zz));
    }
    // Wandkonsole trägt den Druckstrang hinter dem Ventil.
    flansche.push(boxGeo(.83,.095,.16,-2.62,y-.43,zz),boxGeo(.09,.46,.24,-2.95,y-.62,zz));
  }
  // Blinddeckel der Revisionsöffnung an der Turbine.
  flansche.push(rohrGeo(.39,.11,x+1.02,y,z,true));
  merged(S.root,flansche,M.aluDark(),false);
  merged(S.root,muttern,M.steel(),false);
}
