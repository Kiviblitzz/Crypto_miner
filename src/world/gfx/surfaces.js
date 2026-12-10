import { ClampToEdgeWrapping, DataTexture, LinearFilter, LinearMipmapLinearFilter, Matrix4, SRGBColorSpace, Vector2 } from 'three';

export const floorView = {
  roomSize: { value:new Vector2() }, mirrorMap: { value:null },
  mirrorMatrix: { value:new Matrix4() }, mirrorOn: { value:0 },
};

export function roomSurface(key) {
  if (/^floor(Lam|Raised|Epoxy|Fjord)$/.test(key)) return 'POLISHED';
  if (/^floor(Base|Work)$/.test(key)) return 'FLOOR';
  if (/^wall_/.test(key)) return 'WALL';
  if (/^ceil/.test(key)) return 'CEILING';
  if (/^(steelBeam|fjFrame)$/.test(key)) return 'BEAM';
}

// Meterkoordinaten der Flecken; Öl und Wasser glätten, Staub macht stumpf.
const floorWear = {
  floorLam: { spots: [[2.55,.65,.45,.32], [1.32,2.52,.38,.32], [2.4,2.85,.58,.35], [3.42,2.93,.44,.32]],
    paths: [[3.85,3.02,2.60,.65,.45]] },
  floorBase: { spots: [[1.7,.34,.92,.57,-.09], [4.1,.35,.64,.39,-.09], [.65,4.36,.62,.48], [5.3,1.08,.40,.32], [3.28,.72,.54,.32]],
    paths: [[6.92,3.85,3.2,.72,.58]] },
  floorWork: { spots: [[1.68,1.48,.76,.52,-.15], [.84,1.16,.43,.32,-.15], [2.54,1.88,.55,.36,-.15], [4.76,7.50,.68,.46], [8.36,.65,.44,.36]],
    paths: [[8.50,.16,2.14,1.42,.57], [9.98,3.58,5.86,3.70,.17], [9.98,4.94,5.86,5.06,.17]] },
  floorEpoxy: { spots: [[8.1,1.6,1.08,.58,-.15], [16.4,2.3,.73,.45,-.15], [4.9,13.8,.72,.45], [12.4,9.3,.84,.57], [21.7,14,.62,.52]],
    paths: [[7.35,.04,7.6,7.95,.19], [8.65,.04,8.90,7.95,.19], [5.3,14.55,11.8,8,.68]] },
  floorRaised: { spots: [[1.1,20,.61,.41], [7.6,3.76,.45,.35], [11.03,7.18,.52,.33], [21.5,15.2,.66,.42], [30.18,19.1,.48,.34]],
    paths: [[.25,20,10.7,18.9,.63]] },
  floorFjord: { spots: [[1.1,19.8,.81,.56], [4.2,12.1,.90,.63], [25.1,34.4,1.16,.6], [44.8,28.2,.80,.52], [62.5,17.4,.78,.46,-.15]],
    paths: [[.18,14.6,26,14.8,.21], [.18,16.0,26,16.2,.21], [.24,20.0,12.5,20.1,.65]] },
};

// Rot und Grün ersetzen die bisherige Bodenpatina im ohnehin gelesenen Rauheitskanal.
export function bakeFloorPatina(key, source, w, d, roughness) {
  const {spots,paths} = floorWear[key], n = w >= 32 ? 512 : 256;
  const bytes = new Uint8ClampedArray(n*n*4), {data,width} = source.image;
  const rep = source.repeat;
  for (let j = 0; j < n; j++) {
    const v = (j+.5)/n, z = (1-v)*d, sy = Math.floor(v*rep.y*width)%width;
    for (let i = 0; i < n; i++) {
      const u = (i+.5)/n, x = u*w, p = (j*n+i)*4;
      const edge = Math.min(x,z,w-x,d-z);
      bytes[p] = 255*(1-.18*Math.max(0,1-edge/.25));
      bytes[p+1] = roughness * data[(sy*width+Math.floor(u*rep.x*width)%width)*4+1];
      bytes[p+3] = 255;
    }
  }
  const stamp = (ax,az,bx,bz,rx,rz,shade,delta) => {
    const dx = (bx-ax)/rx, dz = (bz-az)/rz, length2 = dx*dx+dz*dz;
    const i0 = Math.max(0,Math.floor((Math.min(ax,bx)-rx)*n/w));
    const i1 = Math.min(n,Math.ceil((Math.max(ax,bx)+rx)*n/w));
    const j0 = Math.max(0,Math.floor((1-(Math.max(az,bz)+rz)/d)*n));
    const j1 = Math.min(n,Math.ceil((1-(Math.min(az,bz)-rz)/d)*n));
    for (let j=j0; j<j1; j++) for (let i=i0; i<i1; i++) {
      const x = ((i+.5)*w/n-ax)/rx, z = ((1-(j+.5)/n)*d-az)/rz;
      const t = length2 ? Math.min(1,Math.max(0,(x*dx+z*dz)/length2)) : 0;
      const rim = .91+.09*Math.sin(x*6+z*2)*Math.cos(z*5);
      const k = Math.min(1,Math.max(0,(rim-Math.hypot(x-t*dx,z-t*dz))*4));
      const p = (j*n+i)*4;
      bytes[p] = Math.min(bytes[p],255*(1-k*shade));
      bytes[p+1] += 255*k*delta;
    }
  };
  for (const [ax,az,bx,bz,width] of paths) stamp(ax,az,bx,bz,width/2,width/2,.10,-.04);
  spots.forEach(([x,z,width,depth,delta=.05],i) =>
    stamp(x,z,x,z,width/2,depth/2,.12+.02*(i%5),delta));
  const map = new DataTexture(new Uint8Array(bytes.buffer),n,n);
  map.userData.reflective = false;
  for (let i=1; i<bytes.length; i+=4) if (bytes[i] <= 127) {
    map.userData.reflective = true;
    break;
  }
  map.name = key+'-Patina'; map.generateMipmaps = true;
  map.minFilter = LinearMipmapLinearFilter; map.magFilter = LinearFilter;
  map.anisotropy = source.anisotropy; map.userData.shared = true; map.needsUpdate = true;
  return map;
}

// Hoch und Mittel lesen weiter die bisherigen drei PBR-Kanäle. Der Raum bekommt seine
// groben Spuren einmal beim Materialbau. Die fein gekachelte Normalkarte bleibt erhalten.
export function bakePatina(type, colorMap, roughMap) {
  let { data,width } = roughMap.image;
  const rep = roughMap.repeat, n = Math.min(256,width), coarse = 32, shades = [], gloss = [];
  // Die Farbkachel bleibt für engmaschige Fliesen und Wellblechwände in voller Dichte.
  const keepColor = Math.max(rep.x,rep.y)>4 || colorMap?.userData.surface === 'brick';
  while (width>n/Math.max(rep.x,rep.y)*2 && width>2) {
    const half=width/2, mip=new Uint8Array(half*half*4);
    for (let y=0;y<half;y++) for (let x=0;x<half;x++) {
      const i=(y*2*width+x*2)*4, j=(y*half+x)*4;
      for (let c=0;c<3;c++) mip[j+c]=(data[i+c]+data[i+c+4]+data[i+c+width*4]+data[i+c+width*4+4])/4;
    }
    data=mip; width=half;
  }
  for (let y=0; y<=coarse; y++) for (let x=0; x<=coarse; x++) {
    const u=x/coarse, v=y/coarse, edge=Math.min(u,v,1-u,1-v);
    const grain=.5 + .21*Math.sin(13*u+5*v) + .17*Math.sin(26*v-7*u) + .12*Math.cos(17*u+19*v);
    const side=type==='WALL', beam=type==='BEAM', floor=type==='FLOOR'||type==='POLISHED';
    const dirt=side ? .18*Math.max(0,1-v*5)*(1.2-grain)+.06*Math.max(0,1-Math.min(u,1-u)*12) :
      floor ? .10*Math.max(0,1-edge*16) : 0;
    const wear=beam ? .11*Math.max(0,1-edge*49)*grain : floor ? .12*grain*Math.max(0,1-Math.abs(u+.07*Math.sin(v*9)-.53)*5) : 0;
    shades.push(.95+.06*grain-dirt+wear*.35); gloss.push(.93+.12*grain+dirt-wear);
  }
  const color = colorMap && !keepColor && new Uint8ClampedArray(n*n*4), rough = new Uint8ClampedArray(n*n*4);
  const xs = new Int32Array(n);
  for (let x=0; x<n; x++) xs[x]=Math.floor((x+.5)/n*rep.x*width)%width;
  for (let y=0; y<n; y++) {
    const sy=Math.floor((y+.5)/n*rep.y*width)%width, v=(y+.5)*coarse/n, row=Math.floor(v)*(coarse+1), b=v%1;
    for (let x=0;x<n;x++) {
      const u=(x+.5)*coarse/n, a=u%1, i=row+Math.floor(u), j=i+coarse+1;
      const shade=(shades[i]*(1-a)+shades[i+1]*a)*(1-b)+(shades[j]*(1-a)+shades[j+1]*a)*b;
      const polish=(gloss[i]*(1-a)+gloss[i+1]*a)*(1-b)+(gloss[j]*(1-a)+gloss[j+1]*a)*b;
      const from=(sy*width+xs[x])*4, to=(y*n+x)*4;
      // pbr.js legt dieselbe Mikrofarbe im Rotkanal ab, auch bei Canvas-Farbkarten.
      rough[to]=data[from]*shade; rough[to+1]=data[from+1]*polish; rough[to+2]=data[from+2]; rough[to+3]=255;
      if (color) { color[to]=color[to+1]=color[to+2]=data[from]*shade; color[to+3]=255; }
    }
  }
  const texture=(bytes,name,srgb) => {
    const t=new DataTexture(new Uint8Array(bytes.buffer),n,n);
    t.name=name+'-Patina'; t.generateMipmaps=true; t.minFilter=LinearMipmapLinearFilter; t.magFilter=LinearFilter;
    t.wrapS=t.wrapT=ClampToEdgeWrapping; t.anisotropy=roughMap.anisotropy;
    if (srgb) t.colorSpace=SRGBColorSpace;
    t.userData.shared=true; t.needsUpdate=true; return t;
  };
  return { color:color ? texture(color,colorMap.name,true) : colorMap, ownsColor:!!color, rough:texture(rough,roughMap.name,false) };
}

export function surfaceShader(shader) {
  Object.assign(shader.uniforms, floorView);
  shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
    varying vec3 hwPos;
    #ifdef HW_BEAM
      varying vec2 hwFace;
    #endif`)
    .replace('#include <project_vertex>', `#include <project_vertex>
      hwPos = (modelMatrix*vec4(transformed,1.)).xyz;
      #ifdef HW_BEAM
        hwFace = uv;
      #endif`);
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
    varying vec3 hwPos;
    uniform vec2 roomSize;
    #ifdef HW_BEAM
      varying vec2 hwFace;
    #endif
    #ifdef HW_POLISHED
      uniform sampler2D mirrorMap; uniform mat4 mirrorMatrix; uniform float mirrorOn;
    #endif
    float hwHash(vec2 p) {
      vec3 q = fract(vec3(p.xyx)*.1031);
      q += dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float hwNoise(vec2 p) {
      vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hwHash(i),hwHash(i+vec2(1,0)),f.x),
                 mix(hwHash(i+vec2(0,1)),hwHash(i+1.),f.x),f.y);
    }`)
    .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      #if !defined(HW_FLOOR) && !defined(HW_POLISHED)
      vec2 plane = hwPos.xz + hwPos.y*vec2(.73,.41);
      float patina = hwNoise(plane*.61)*.71 + hwNoise(plane*1.73+8.4)*.29;
      float wear = 0.;
      #if defined(HW_WALL)
        vec2 ends = min(abs(hwPos.xz),abs(roomSize-hwPos.xz));
        float edge = min(hwPos.y,max(ends.x,ends.y));
        float dirt = .18*(1.-smoothstep(0.,.25,edge));
        diffuseColor.rgb *= (1.-dirt)*(.99+.02*patina);
      #elif defined(HW_BEAM)
        vec2 edge = min(hwFace,1.-hwFace)/max(fwidth(hwFace),vec2(.0001));
        float metersPerPixel = max(.0001,max(length(dFdx(hwPos)),length(dFdy(hwPos))));
        float rim = (1.-smoothstep(.3,1.8,min(edge.x,edge.y)))*min(1.,.008/metersPerPixel);
        wear = rim*smoothstep(.35,.8,hwNoise(plane*11.))*.65;
        metalnessFactor = mix(.12,.85,wear);
        diffuseColor.rgb = mix(diffuseColor.rgb*(.86+.25*patina),vec3(.29,.30,.31),wear);
      #else
        diffuseColor.rgb *= .91+.16*patina;
      #endif
      roughnessFactor = clamp(roughnessFactor + (patina-.5)*.24 - .14*wear,.17,.98);
      #endif`)
    .replace('#include <opaque_fragment>', `
      #ifdef HW_POLISHED
        if (mirrorOn>.5 && hwPos.y>-.025 && roughnessFactor<=.5) {
          vec4 projected = mirrorMatrix*vec4(hwPos,1.);
          vec2 uvMirror = projected.xy/projected.w*.5+.5;
          float facing = abs(normalize(cameraPosition-hwPos).y);
          float blur = 0.5 + 3.0*roughnessFactor;
          vec3 shine = textureLod(mirrorMap,clamp(uvMirror,0.,1.),blur).rgb;
          outgoingLight += shine*(.05+.19*pow(1.-facing,3.))*(1.-.65*roughnessFactor);
        }
      #endif
      #include <opaque_fragment>`);
}
