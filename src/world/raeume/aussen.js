import * as THREE from 'three';
import { TEX, M, mat } from '../materials.js';
import { furniture } from '../furniture.js';
import { buildHof } from '../house.js';
import { boxGeo, colored, merged, nightMats, nightGround } from './gemeinsam.js';
import { modulreihe } from './rz_teile.js';

function nachtfarbe(material, nacht) {
  if (!nightGround.includes(material)) {
    material.userData.day = material.color.clone();
    material.userData.night = new THREE.Color(nacht);
    nightGround.push(material);
  }
  return material;
}

const fassaden = new Map(), hofHimmel = { value:new THREE.Color() };
function aussenlicht(_renderer, scene) {
  if (scene.background?.isColor) hofHimmel.value = scene.background;
}

// Fensterachsen der Hofkachel stimmen mit der Nachtmaske des Vorderhauses überein.
function fassade(farbton, werk = false) {
  const key = 'aussenPutz'+farbton+(werk?'Werk':'Hof');
  if (fassaden.has(key)) return fassaden.get(key);
  const kachel = () => {
    const c=document.createElement('canvas');
    c.width=c.height=256;
    return c;
  };
  const bild=kachel(), maske=kachel(), g=bild.getContext('2d'), e=maske.getContext('2d');
  g.fillStyle=farbton; g.fillRect(0,0,256,256);
  e.fillStyle='#000'; e.fillRect(0,0,256,256);
  const rect=(farbe,x,y,b,h)=>{g.fillStyle=farbe; g.fillRect(x,y,b,h);};
  for (let j=0;j<3;j++) {
    rect(werk?'#738083':'#b4ab99',0,17+j*74,256,2);
    rect(werk?'#98a09c':'#dfd6bf',0,19+j*74,256,2);
    for (let i=0;i<4;i++) {
      const x=22+58*i, y=30+74*j, h=werk?22:44, b=werk?46:34;
      rect('#756f62',x-3,y-3,b+6,h+7);
      rect('#d0cbbb',x-2,y-2,b+4,h+4);
      const glas=g.createLinearGradient(x,y,x+b,y+h);
      glas.addColorStop(0,'#a5bac1'); glas.addColorStop(.54,'#82969c'); glas.addColorStop(1,'#455861');
      rect(glas,x,y,b,h);
      if ((i+2*j)%3===1) rect(werk?'#647579':'#b2aa99',x,y,b,werk?4:9);
      rect('#dedbd0',x+b/2-2,y,3,h); rect('#d0cec3',x,y+h*.34,b,3);
      rect('#8c8a80',x-3,y+h+3,b+6,3); rect('#e4dfd1',x-3,y+h,b+6,3);
      if ((i*3+j*2)%5<2) {
        e.fillStyle=(i+j)%2?'#e4ad70':'#f2cd96';
        for (const dx of [0,b/2+1]) {
          e.fillRect(x+dx,y+2,b/2-2,h*.34-2);
          e.fillRect(x+dx,y+h*.34+3,b/2-2,h*.66-3);
        }
      }
    }
  }
  const karte=c=>{
    const t=new THREE.CanvasTexture(c);
    t.colorSpace=THREE.SRGBColorSpace; t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.userData.shared=true; return t;
  };
  const m=mat(key,{map:karte(bild),emissiveMap:karte(maske),emissive:0xffe6c6,
    emissiveIntensity:0,finish:werk?'painted':'lime',roughness:.88});
  const oberflaeche=m.onBeforeCompile;
  m.onBeforeCompile=function(shader,renderer) {
    oberflaeche.call(this,shader,renderer);
    shader.uniforms.hofHimmel=hofHimmel;
    shader.fragmentShader='uniform vec3 hofHimmel;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight += diffuseColor.rgb * mix(vec3(dot(hofHimmel, vec3(.2126,.7152,.0722))), hofHimmel, .18) * 2.4;\n#include <opaque_fragment>');
  };
  m.onBeforeRender=aussenlicht; m.userData.fassadenlicht=true;
  fassaden.set(key,m); nightMats.push(m);
  return m;
}

function hofdetails(hof) {
  // Der Hausbauer klont die gekachelten Fassadenmaterialien der Seitenflügel.
  hof.traverse(o=>{
    if (o.material?.userData.fassadenlicht) o.material.onBeforeRender=aussenlicht;
  });
  const gesimse=[], gebrauch=[];
  const lack=(w,h,d,x,y,z,c)=>gebrauch.push(colored(boxGeo(w,h,d,x,y,z),c));
  for (const [x,z,b,h,t] of [[2,-16,30,17,10],[-12,-3,10,14,16],[17,-3,10,14,16]]) {
    gesimse.push(boxGeo(b+.38,.21,t+.38,x,h-1.12,z),boxGeo(b+.12,.42,t+.12,x,h-1.54,z));
    lack(b-.9,.53,t-.9,x,h-.91,z,0x69716f);
    lack(1.13,1.76,.88,x-2,h-.91,z+1.3,0x8e6957);
    for (const dx of [-b/2+.24,b/2-.24]) {
      lack(.14,h,.13,x+dx,-1.12,z+t/2+.08,0x788079);
      lack(.19,.16,.17,x+dx,.09,z+t/2+.08,0x555f60);
    }
  }
  // Eingefasste Baumscheibe und ein Ablauf neben der Tonnenreihe.
  for (const dx of [-1.4,1.4]) lack(.13,.14,2.8,7.5+dx,-1.12,-8,0x827c6f);
  for (const dz of [-1.4,1.4]) lack(2.8,.14,.13,7.5,-1.12,-8+dz,0x827c6f);
  for (let i=0;i<9;i++) lack(.40,.012,.024,-.9,-1.116,-2.62+i*.048,0x485353);
  merged(hof,gesimse,nachtfarbe(mat('hofTraufe',{finish:'lime',color:0xbdb6a4}),0x444755),false);
  merged(hof,gebrauch,nachtfarbe(mat('hofBlech',{finish:'painted'}),0x445363),false);
}

function flachland(g, kind, def) {
  const {w,d}=def, werk=kind==='industrial'||kind==='city'||kind==='yard';
  const boden=werk?mat('asphalt',{map:TEX.concrete([180,180],145),roughness:.90}):
    mat('grass',{color:0x72816b,roughness:.94});
  const grund=new THREE.Mesh(new THREE.PlaneGeometry(600,600),nachtfarbe(boden,0x374151));
  grund.rotation.x=-Math.PI/2; grund.position.set(w/2,-.12,d/2); grund.receiveShadow=true; g.add(grund);
  const farben=werk?['#a4aaa9','#9d9890','#92a2a3']:['#d2c8b7','#c5b5a2','#c0c6c2'];
  const bauk = farben.map(()=>[]), dach=[], baeume=[];
  // Die nähere Werkzeile lässt die GLB-Kulisse frei, versetzte Dachkanten schließen den Horizont.
  for (let ring=0;ring<2;ring++) for (let i=0;i<10;i++) {
    const a=2*Math.PI*(i+ring*.43)/10;
    const x=w/2+Math.cos(a)*(w/2+35+ring*43), z=d/2+Math.sin(a)*(d/2+35+ring*43);
    const b=werk?13+(i*11%14):6+i%4, t=werk?9+(i*5%7):6+i%3;
    const h=(kind==='city'?14:5.6)+(i*7%5)+(kind==='city'?18:5)*ring;
    const geo=boxGeo(b,h,t,x,-.12,z);
    const p=geo.attributes.position, uv=geo.attributes.uv, n=geo.attributes.normal;
    for(let k=0;k<p.count;k++) uv.setXY(k,(Math.abs(n.getX(k))>.5?p.getZ(k):p.getX(k))/12,p.getY(k)/8);
    bauk[i%3].push(geo);
    if (werk) {
      dach.push(colored(boxGeo(b+.28,.28,t+.28,x,h-.12,z),0x707c7f),
        colored(boxGeo(b*.34,1.05,t*.43,x-b*.19,h+.16,z),0x8f9b9e));
      if(i%3===0) dach.push(colored(new THREE.CylinderGeometry(.41,.57,h*.53,12)
        .translate(x+b*.38,h*1.265,z-t*.31),0x8d7e71));
    } else {
      for (const seite of [-1,1]) {
        dach.push(colored(new THREE.BoxGeometry(b*.61,.18,t+.46).rotateZ(-seite*.53)
          .translate(x+seite*b*.25,h+b*.145-.12,z),0x8d6351));
      }
      dach.push(colored(boxGeo(.53,1.48,.61,x-b*.19,h+b*.15,z+.41),0x897165));
      baeume.push([x+b*.72,-.12,z+2.6,i*1.41]);
    }
  }
  bauk.forEach((teile,i)=>merged(g,teile,fassade(farben[i],werk),false));
  merged(g,dach,nachtfarbe(mat('aussenDachlandschaft',{finish:'painted'}),0x47535d),false);
  if(baeume.length) {
    modulreihe(g,[new THREE.CylinderGeometry(.13,.21,2.7,7).translate(0,1.35,0)],
      mat('trunk',{color:0x5b4636}),baeume);
    modulreihe(g,[[-.64,3.2,.2,1.24],[.63,3.85,-.24,1.48],[.08,4.87,.17,1.05]].map(([x,y,z,r])=>
      new THREE.IcosahedronGeometry(r,1).scale(1,1,.85).translate(x,y,z)),
      nachtfarbe(mat('aussenLaub',{finish:'leaf',color:0x64795e}),0x35463d),baeume);
    if (def.style==='bedroom') {
      g.position.y=-4.6;
      merged(g,[boxGeo(w+.4,4.4,d+.4,w/2,0,d/2)],fassade('#d2c8b7'),false);
    }
  }
  if (kind!=='yard' && kind!=='industrial') return;
  const panorama=furniture('gewerbe_panorama');
  if (!panorama.userData.asset) return;
  panorama.traverse(o=>{
    if (!o.isMesh) return;
    nachtfarbe(o.material,0x171d37); o.castShadow=o.receiveShadow=false;
  });
  if(kind==='yard') { panorama.position.set(w+3.2,-.118,5.95); panorama.rotation.y=-Math.PI/2; }
  else panorama.position.set(5.91,-.118,-8.6);
  panorama.userData.raum42c=true; g.add(panorama);
  // Die Laderampe folgt der Ausrichtung des Tores, unterhalb der Sichtlinie durchs Fenster.
  const platz=new THREE.Group();
  platz.position.copy(panorama.position); platz.rotation.copy(panorama.rotation); g.add(platz);
  const teile=[colored(boxGeo(19,.10,.23,0,-.07,2.41),0x838981)];
  for(const x of [-7,-2.8,2.8,7]) teile.push(colored(boxGeo(.09,.008,.60,x,.003,2.83),0xc0ad77));
  merged(platz,teile,nachtfarbe(mat('aussenRampe',{finish:'concrete'}),0x344351),false);
  const fenster=mat('aussenSchichtfenster',{color:0xffffff,emissive:0xffbd83,emissiveIntensity:0,finish:'gloss'});
  fenster.userData.nightEmission=.76;
  if (!nightMats.includes(fenster)) nightMats.push(fenster);
  const scheiben=[];
  for (const x of [-7.29,-2.45]) for (const dx of [-.745,-.245]) {
    for (const [y,h] of [[2.585,.39],[2.943,.24]]) {
      scheiben.push(colored(new THREE.PlaneGeometry(.45,h).translate(x+dx,y,.055),0x869b9c));
    }
  }
  merged(platz,scheiben,fenster,false);
}

function fjordufer(g,w) {
  const platte=(b,t,x,y,z,m)=>{
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(b,t),m);
    mesh.rotation.x=-Math.PI/2; mesh.position.set(x,y,z); g.add(mesh);
    return mesh;
  };
  platte(600,300,w/2,-.12,130,nachtfarbe(mat('fjordVorplatz',{map:TEX.concrete([160,80],146),roughness:.88}),0x454e61)).receiveShadow=true;
  platte(1200,500,w/2,-1.6,-270,nachtfarbe(mat('fjordWater',{color:0x326474,roughness:.23}),0x1e3448));
  const teile=[colored(boxGeo(600,2,6,w/2,-2.1,-23),0x8d928e)];
  for(let x=-32;x<w+36;x+=4) teile.push(colored(boxGeo(3.96,.14,.39,x,-.10,-25.72),0x9ea398));
  merged(g,teile,nachtfarbe(mat('quay',{roughness:.88}),0x47545e),false);
  const poller=Array.from({length:8},(_,i)=>[-17+i*14,.04,-25.65]);
  modulreihe(g,[boxGeo(.67,.065,.37,0,0,0),new THREE.CylinderGeometry(.12,.15,.41,10).translate(0,.27,0),
    new THREE.CylinderGeometry(.20,.15,.085,10).translate(0,.51,0)],M.darkMetal(),poller);
  // Der Räumwagen schiebt den Schnee neben die verglaste Einfahrt und an die Kaikante.
  const schnee=[];
  for (const [x,z,b,t,h] of [[6.5,-1.12,2.5,.76,.32],[16.9,-1.32,2.0,.62,.27],
    [18.5,-1.70,1.3,.57,.18],[3.6,-22.3,4.2,1.13,.53],[8.4,-22.6,2.1,1.02,.37],
    [43,-21.5,5.1,1.34,.62],[49,-21.6,2.7,.93,.35]]) {
    schnee.push(new THREE.SphereGeometry(1,10,4,0,Math.PI*2,0,Math.PI/2)
      .scale(b,h,t).rotateY(.12*Math.sin(x)).translate(x,-.10,z));
  }
  merged(g,schnee,nachtfarbe(mat('fjordRaeumschnee',{finish:'snow',color:0xcad3d5,roughness:.77}),0x71819b),false);
  const panorama=furniture('fjord_panorama');
  const fels=nachtfarbe(mat('fjordLand',{finish:'rock',vertexColors:true,roughness:.88}),0x8497a9);
  if (panorama.userData.asset) {
    const lights=mat('fjordPanoramaLights',{color:0xffffff,emissive:0xffc98a,emissiveIntensity:0,roughness:.55});
    if (!nightMats.includes(lights)) nightMats.push(lights);
    panorama.traverse(o=>{
      if(!o.isMesh) return;
      const farbe=o.geometry.getAttribute('color_1');
      if(farbe) o.geometry.setAttribute('color',farbe);
      o.material=o.userData.led?lights:fels;
      o.castShadow=o.receiveShadow=false;
    });
    panorama.position.x=w/2; g.add(panorama);
  } else {
    const grate=[];
    for (let i=0;i<15;i++) {
      const seite=i%2?1:-1, z=-54-i*28, x=w/2+seite*(110+26*Math.sin(i));
      const h=78+i*5+19*Math.sin(i*1.45);
      grate.push(colored(new THREE.ConeGeometry(92,h,7).scale(1,1,1.23).translate(x,h/2-3,z),0x728481),
        colored(new THREE.ConeGeometry(27.6,h*.30,7).scale(1,1,1.23).translate(x,h*.85-2.8,z),0xccd8dc));
    }
    merged(g,grate,fels,false);
  }
}

export function buildOutside(kind, def, off = null) {
  const g=new THREE.Group();
  if (kind==='hof') {
    const hof=buildHof(nightMats,nightGround,fassade);
    hofdetails(hof);
    if(off) hof.position.set(-off[0],-off[1],-off[2]);
    g.add(hof);
    if(def.style==='bedroom') {
      const panorama=furniture('hof_fassade');
      if(panorama.userData.asset) {
        const farben=nachtfarbe(mat('hofPanorama',{color:0xffffff,vertexColors:true,roughness:.88}),0x171d37);
        panorama.traverse(o=>{
          if(!o.isMesh) return;
          const farbe=o.geometry.getAttribute('color_1');
          if(farbe) o.geometry.setAttribute('color',farbe);
          o.material=farben; o.castShadow=o.receiveShadow=false;
        });
        panorama.position.set(4.05,-1.11,-9.45); panorama.userData.raum42b=true; g.add(panorama);
      }
    }
  } else if (kind==='fjord') fjordufer(g,def.w);
  else flachland(g,kind,def);
  return g;
}
