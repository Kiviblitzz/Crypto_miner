import * as THREE from 'three';

export function seeded(key) {
  let n = 2166136261;
  for (const c of key) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  return () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296; };
}

// Zentrale Differenz mit umlaufendem Rand. Grün zeigt in positive UV-Richtung.
export function heightToNormal(height, size, strength = 1) {
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const row = y * size, prev = ((y + size - 1) % size) * size, next = ((y + 1) % size) * size;
    for (let x = 0; x < size; x++) {
      const dx = strength * (height[row + (x + size - 1) % size] - height[row + (x + 1) % size]);
      const dy = strength * (height[prev + x] - height[next + x]);
      const k = 127.5 / Math.sqrt(1 + dx * dx + dy * dy), i = (row + x) * 4;
      out[i] = Math.round(127.5 + dx * k); out[i + 1] = Math.round(127.5 + dy * k);
      out[i + 2] = Math.round(127.5 + k); out[i + 3] = 255;
    }
  }
  return out;
}

// Alle Frequenzen schließen an den Kachelrändern. Die Gitter werden einmal je Größe abgetastet.
const grainFields = new Map();
function noiseField(size, cells, random) {
  const grid = Float32Array.from({ length: cells*cells }, random);
  const index = new Uint16Array(size), next = new Uint16Array(size), blend = new Float32Array(size);
  for (let x=0; x<size; x++) {
    const t = (x+.5)*cells/size, i = Math.floor(t), f = t-i;
    index[x] = i; next[x] = (i+1)%cells; blend[x] = f*f*(3-2*f);
  }
  const out = new Float32Array(size*size);
  for (let y=0; y<size; y++) {
    const a=index[y]*cells, b=next[y]*cells, fy=blend[y];
    for (let x=0; x<size; x++) {
      const i=index[x], j=next[x], fx=blend[x];
      const l=grid[a+i]+fx*(grid[a+j]-grid[a+i]), r=grid[b+i]+fx*(grid[b+j]-grid[b+i]);
      out[y*size+x]=l+fy*(r-l);
    }
  }
  return out;
}
function fields(size) {
  if (!grainFields.has(size)) {
    const random=seeded('Mineralkorn');
    grainFields.set(size,[noiseField(size,5,random),noiseField(size,47,random),
      Float32Array.from({length:size*size},random)]);
  }
  return grainFields.get(size);
}
const waveTable = Float32Array.from({length:2048},(_,i)=>Math.sin(i*Math.PI/1024));
const wave = turns => waveTable[Math.floor(turns*2048)&2047];
const edge = t => Math.abs(t-Math.round(t));
const clamp = t => Math.min(1,Math.max(0,t));

// Eine Funktion je Werkstoff. Höhe, Helligkeit und Glanz folgen derselben Stoffstruktur.
function sample(kind,u,v,n,f,g,out) {
  let h=.5, shade=241, polish=.80+.18*f, mask=0, patina=g, warmth=0;
  switch (kind) {
    case 'wood': case 'timber': case 'laminate': {
      const boards=kind==='laminate'?8:6, row=Math.floor(v*boards);
      const knot=wave(u+.17*row)*(.55+.4*n);
      const vein=wave(v*53+2.3*n+knot)+.32*wave(v*119+n*3);
      const seam=kind==='timber'?0:clamp(1-Math.min(edge(v*boards)*32,edge(u*2+row*.5)*95));
      h=.52+.09*vein+.055*f-.44*seam;
      warmth=4-3*vein; patina=clamp(.48+.23*vein+.15*f);
      shade=220+12*vein+14*n+8*f-42*seam; polish=.85+.10*f+.05*seam; break;
    }
    case 'fineConcrete': {
      const pore=clamp((.085-g)*14), scrape=Math.max(0,wave(v*19+.65*n+u*2)-.82);
      h=.47-.42*pore+.028*f+.035*scrape;
      shade=237-37*pore+5*(g-.5)+3*(n-.5); polish=.80+.12*f+.07*pore; break;
    }
    case 'concrete': {
      const grit=clamp((g-.83)*5), pit=clamp((.16-f)*7), sweep=wave(v*4+u+n*2);
      h=.43+.19*grit-.23*pit+.04*sweep;
      shade=218+20*n+14*grit-24*pit+4*sweep; warmth=4*n-2*grit; polish=.83+.11*g+.05*pit; break;
    }
    case 'asphalt': {
      const stone=clamp((f-.28)*2)*g;
      h=.31+.28*stone+.06*n; shade=193+42*stone+14*n; polish=.84+.15*stone; break;
    }
    case 'epoxy': {
      const chip=Math.max(0,g-.91)*9, joint=clamp(1-Math.min(edge(u),edge(v))*160);
      h=.51+.05*f+.065*chip-.3*joint; shade=225+15*n+11*chip-22*joint;
      polish=.90+.08*f-.045*chip; break;
    }
    case 'tiles': case 'cementTile': case 'acoustic': {
      const count=kind==='cementTile'?5:1, joint=clamp(1-Math.min(edge(u*count),edge(v*count))*160/count);
      const pit=kind==='acoustic'?clamp((.26-f)*4):0;
      h=.6-.50*joint-.18*pit+.035*g; shade=237+9*f-55*joint-35*pit;
      polish=.91+.075*f+.015*joint; break;
    }
    case 'plaster': case 'wallpaper': case 'lime': {
      const chip=clamp((f-.50)*3.1), knife=wave(v*6+n*2.7);
      h=.35+(kind==='wallpaper'?.48:.23)*chip+.10*g+.06*knife;
      shade=232+8*n+6*chip+4*g+(kind==='lime'?5:2)*knife; polish=.85+.12*f+.03*g; break;
    }
    case 'brick': case 'whiteBrick': {
      const row=Math.floor(v*(kind==='brick'?8:14)), joint=clamp(1-Math.min(
        edge(v*(kind==='brick'?8:14))*15,edge(u*4+row*.5+(kind==='brick'?.25:0))*33));
      h=.55+.19*f+.09*g-.48*joint; shade=226+15*f-35*joint; polish=.83+.12*f+.04*joint; break;
    }
    case 'corrugated': case 'fins': {
      const ridge=clamp((edge(u*(kind==='fins'?20:12))-.10)*5);
      const run=wave(u*31+.28*n);
      h=.16+.64*ridge+.025*f; shade=217+19*ridge+6*n+3*run;
      polish=.74+.12*n+.07*ridge+.05*f; break;
    }
    case 'carpet': case 'fabric': {
      const warp=wave(u*28+.13*n), weft=wave(v*32+.08*f);
      const yarn=kind==='fabric'?warp*weft:Math.abs(warp)*(.45+.55*f);
      h=.45+.19*yarn+.12*g+.1*f; shade=222+12*yarn+12*n+9*g; polish=.90+.09*f;
      patina=clamp(.42+.24*yarn+.30*g); break;
    }
    case 'alu': case 'steel': case 'brushed': case 'brass': case 'hair': {
      const stroke=wave(v*43+.32*n)+.36*wave(v*21+.43*f);
      const depth=kind==='hair'?.15:kind==='brushed'?.049:kind==='alu'?.025:.017;
      h=.50+depth*stroke+.008*g; shade=250+1.5*stroke+1.2*n;
      patina=clamp(.5+.32*stroke+.30*(g-.5)); polish=.81+.18*patina; break;
    }
    case 'painted': case 'plastic': case 'skin': {
      const bead=clamp((f-.32)*1.9);
      h=.48+(kind==='painted'?.037:kind==='skin'?.051:.057)*bead+.009*g;
      shade=249+3*bead+2*g; polish=.84+.14*bead; break;
    }
    case 'gloss': case 'chrome': case 'ceramic': case 'foil': case 'water': {
      const ripple=wave(u*4+v*2+n*.65);
      h=.50+(kind==='foil'?.16:kind==='water'?.24:kind==='ceramic'?.012:.003)*ripple+.002*f;
      shade=250+3*n+1.5*ripple; polish=.79+.17*n+.04*f; patina=clamp(.64*n+.36*f); break;
    }
    case 'rubber': case 'leather': {
      const pore=clamp((.38-f)*3), crease=clamp(1-Math.abs(f-.48)*13);
      h=.50-.16*pore+(kind==='leather'?-.13*crease:.04*g);
      shade=236-16*pore+8*g-5*crease; polish=.83+.16*f; patina=clamp(.28+.55*f+.21*crease); break;
    }
    case 'foam': {
      const cell=clamp((.50-f)*5), pin=clamp((.17-g)*7);
      h=.57-.32*cell-.12*pin; shade=235-38*cell-15*pin+8*n;
      polish=.91+.08*cell; patina=.39+.51*cell; break;
    }
    case 'cast': {
      const sand=clamp((g-.15)*1.6), pit=clamp((.20-f)*6);
      h=.42+.17*sand-.23*pit; shade=226+15*sand-18*pit;
      polish=.78+.18*sand; patina=.18+.69*sand; break;
    }
    case 'zinc': case 'rock': {
      const facet=wave(u*7+v*4+n*2)+.55*wave(v*13-u*3+f*.42);
      h=.47+(kind==='zinc'?.025:.15)*facet+.065*g;
      shade=229+9*facet+12*n+5*g; polish=.76+.13*n+.09*g;
      patina=clamp(.46+.22*facet+.16*g); break;
    }
    case 'snow': {
      const drift=wave(v*5+u+1.3*n), crystal=clamp((g-.93)*14);
      h=.51+.075*drift+.047*f+.06*crystal;
      shade=239+5*drift+7*n+4*crystal; polish=.89+.08*f-.12*crystal; break;
    }
    case 'display': {
      const gap=clamp(1-Math.min(edge(u*16),edge(v*12))*8);
      h=.52-.015*gap; shade=237-24*gap+6*n; polish=.89+.08*f; break;
    }
    case 'grill': {
      const ring=edge(Math.hypot(u-.5,v-.5)*8);
      const brace=Math.min(Math.abs(u-.5),Math.abs(v-.5));
      const wire=clamp(Math.max(1-ring*7,1-brace*78));
      h=.13+.55*wire; shade=34+199*wire+6*n; polish=.92-.14*wire+.05*f; break;
    }
    case 'perforated': case 'pegboard': case 'crate': {
      const row=Math.floor(v*12);
      const slot=kind==='crate'?Math.max(edge(u*5),edge(v*5)):
        Math.hypot(edge(u*12+(kind==='perforated'?row*.5:0)),edge(v*12-.5));
      const hole=clamp((.27-slot)*18);
      h=.67-.60*hole+.025*f; shade=238-165*hole+8*n; polish=.83+.12*f+.04*hole; break;
    }
    case 'pcb': {
      const lane=Math.floor(v*16);
      mask=edge(v*16+.28*wave(u+lane/16))<.075 && edge(u+lane/16)>.075 ? 1:0;
      h=.45+.25*mask+.03*f; shade=239+9*n-8*mask; polish=.85+.13*f-.12*mask; break;
    }
    case 'cardboard': case 'paper': case 'chipboard': {
      const fibre=wave(v*54+u*4+f*1.3), chip=clamp((f-.50)*3);
      h=.49+.038*fibre+.045*g+(kind==='chipboard'?.16*chip:kind==='cardboard'?.07*wave(u*23):0);
      shade=231+6*fibre+9*n+6*g-(kind==='chipboard'?27*chip:0); polish=.86+.13*f; break;
    }
    case 'leaf': {
      const vein=clamp(1-edge(v*9+Math.abs(u-.5)*4)*12);
      h=.46+.17*vein+.09*f; shade=227+14*n+10*vein; polish=.82+.17*f; break;
    }
    default: throw new Error('Unbekannte PBR-Oberfläche '+kind);
  }
  out[0]=h; out[1]=shade; out[2]=polish; out[3]=mask; out[4]=patina; out[5]=warmth;
}

export function surfacePixels(kind,size) {
  const [broad,fine,grain]=fields(size), count=size*size, random=seeded(kind);
  const offset=Math.floor(random()*size)*size, pel=new Float64Array(6);
  const height=new Float32Array(count), color=new Uint8ClampedArray(count*4), roughness=new Uint8ClampedArray(count*4);
  // Die Farbkachel enthält 288 Steine; das Relief wiederholt nur den Verband.
  const bricks=kind==='brick' && Float32Array.from({length:288},()=>random());
  for (let y=0; y<size; y++) for (let x=0; x<size; x++) {
    const p=y*size+x, i=p*4, j=(p+offset)%count, u=(x+.5)/size, v=(y+.5)/size;
    const n=broad[j], f=fine[j], g=grain[j];
    sample(kind,u,v,n,f,g,pel);
    height[p]=pel[0];
    color[i]=pel[1]+.5*pel[5]; color[i+1]=pel[1]; color[i+2]=pel[1]-pel[5]; color[i+3]=255;
    if (bricks) {
      const row=Math.floor(v*24), course=u*12+row*.5+.25, col=Math.floor(course)%12;
      const stone=bricks[row*12+col], fire=.80+.30*stone+.095*(n-.5)+.055*(g-.5);
      // Ein Pixel deckt einen Teil der schmalen Fuge ab.
      const mortar=clamp((.096-Math.min(edge(v*24),edge(course)*2))*25);
      color[i]=107*mortar+(1-mortar)*142*fire;
      color[i+1]=101*mortar+(1-mortar)*(86+8*stone)*fire;
      color[i+2]=93*mortar+(1-mortar)*(72+7*f)*fire;
    }
    roughness[i]=pel[1]; roughness[i+1]=255*pel[2]; roughness[i+2]=255*pel[3]; roughness[i+3]=255*pel[4];
  }
  return {color:new Uint8Array(color.buffer),normal:heightToNormal(height,size,size/96),roughness:new Uint8Array(roughness.buffer)};
}

const qualityLevels={low:[64,128,128,1],medium:[64,128,256,2],high:[128,256,512,4],ultra:[128,256,512,8]};
const large=new Set(['brick','laminate']);
const room=new Set(['wood','concrete','fineConcrete','epoxy','tiles','plaster','wallpaper','corrugated','acoustic','carpet','whiteBrick','cementTile','lime','rock','snow']);
let quality='low';
const families=new Map(), repeats=new Map(), tiles=new Map();
function resolution(kind) { return qualityLevels[quality][large.has(kind)?2:room.has(kind)?1:0]; }
export function textureAnisotropy() { return qualityLevels[quality][3]; }
function family(kind) {
  if (families.has(kind)) return families.get(kind);
  const size=resolution(kind), maps={};
  for (const [slot,data] of Object.entries(surfacePixels(kind,size))) {
    const t=new THREE.DataTexture(data,size,size);
    t.wrapS=t.wrapT=THREE.RepeatWrapping; t.generateMipmaps=true;
    t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter; t.anisotropy=textureAnisotropy();
    if (slot==='color') t.colorSpace=THREE.SRGBColorSpace;
    t.name=kind+'-'+slot; t.userData.shared=true; t.needsUpdate=true; maps[slot]=t;
  }
  families.set(kind,maps); return maps;
}
export function pbrTile(kind,repeat=[1,1],tint=0xffffff) {
  const uvKey=[kind,...repeat].join('/'), key=uvKey+'/'+tint;
  if (tiles.has(key)) return tiles.get(key);
  const base=family(kind);
  if (!repeats.has(uvKey)) {
    const normal=base.normal.clone(), roughness=base.roughness.clone();
    normal.repeat.set(...repeat); roughness.repeat.set(...repeat);
    repeats.set(uvKey,{normal,roughness});
  }
  const color=base.color.clone(); color.repeat.set(...repeat);
  if (kind==='brick') color.repeat.multiplyScalar(1/3);
  color.userData.surface=kind; color.userData.tint=tint; color.userData.tileRepeat=[...repeat];
  const tile={color,...repeats.get(uvKey)};
  tiles.set(key,tile); return tile;
}
export function setTextureQuality(q) {
  if (q===quality || !Object.hasOwn(qualityLevels,q)) return;
  quality=q;
  const filter=qualityLevels[q][3], resized=new Set();
  for (const [kind,base] of families) {
    const size=resolution(kind), pixels=base.normal.image.width!==size && surfacePixels(kind,size);
    if (pixels) resized.add(kind);
    for (const [slot,t] of Object.entries(base)) {
      if (pixels) t.image={data:pixels[slot],width:size,height:size};
      t.anisotropy=filter; t.needsUpdate=true;
    }
  }
  const updated=new Set();
  for (const tile of tiles.values()) for (const t of Object.values(tile)) {
    if (!updated.has(t) && (t.anisotropy!==filter || resized.has(tile.color.userData.surface))) {
      updated.add(t);
      t.dispose(); t.anisotropy=filter; t.needsUpdate=true;
    }
  }
}
