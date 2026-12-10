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

// Hoch und Mittel lesen weiter die bisherigen drei PBR-Kanäle. Der Raum bekommt seine
// groben Spuren einmal beim Materialbau. Die fein gekachelte Normalkarte bleibt erhalten.
export function bakePatina(type, colorMap, roughMap) {
  let { data,width } = roughMap.image;
  const rep = roughMap.repeat, n = Math.min(256,width), coarse = 32, shades = [], gloss = [];
  // Die Farbkachel bleibt für engmaschige Fliesen und Wellblechwände in voller Dichte.
  const keepColor = Math.max(rep.x,rep.y)>4;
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
      vec2 plane = hwPos.xz + hwPos.y*vec2(.73,.41);
      float patina = hwNoise(plane*.61)*.71 + hwNoise(plane*1.73+8.4)*.29;
      float wear = 0.;
      #if defined(HW_FLOOR) || defined(HW_POLISHED)
        vec2 edge = min(abs(hwPos.xz),abs(roomSize-hwPos.xz));
        float margin = 1.-smoothstep(.05,.70,min(edge.x,edge.y));
        float aisle = hwNoise(vec2(plane.x*.84,plane.y*.19)+patina);
        wear = smoothstep(.34,.79,aisle)*(1.-margin);
        diffuseColor.rgb *= .91 + .14*patina + .07*wear - .12*margin;
      #elif defined(HW_WALL)
        vec2 ends = min(abs(hwPos.xz),abs(roomSize-hwPos.xz));
        float corner = 1.-smoothstep(.08,.65,max(ends.x,ends.y));
        float dirt = (1.-smoothstep(.06,.68+patina*.65,hwPos.y))*(.12+.14*patina)+.07*corner;
        diffuseColor.rgb *= vec3(1.-dirt*.79,1.-dirt*.90,1.-dirt)*(.94+.12*patina);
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
      roughnessFactor = clamp(roughnessFactor + (patina-.5)*.24 - .14*wear,.17,.98);`)
    .replace('#include <opaque_fragment>', `
      #ifdef HW_POLISHED
        if (mirrorOn>.5 && hwPos.y>-.025) {
          vec4 projected = mirrorMatrix*vec4(hwPos,1.);
          vec2 uvMirror = projected.xy/projected.w*.5+.5;
          float facing = abs(normalize(cameraPosition-hwPos).y);
          float blur = 1.0 + 5.2*roughnessFactor + .55*(1.-facing);
          vec3 shine = textureLod(mirrorMap,clamp(uvMirror,0.,1.),blur).rgb;
          outgoingLight += shine*(.05+.19*pow(1.-facing,3.))*(1.-.65*roughnessFactor);
        }
      #endif
      #include <opaque_fragment>`);
}
