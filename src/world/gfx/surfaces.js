import { ClampToEdgeWrapping, DataTexture, LinearFilter, LinearMipmapLinearFilter, Matrix4, Vector2 } from 'three';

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
  const sweep=Float32Array.from({length:n},(_,i)=>Math.sin((i+.5)*w/n*1.17));
  for (let j = 0; j < n; j++) {
    const v = (j+.5)/n, z = (1-v)*d, sy = Math.floor(v*rep.y*width)%width;
    for (let i = 0; i < n; i++) {
      const u = (i+.5)/n, x = u*w, p = (j*n+i)*4;
      const edge = Math.min(x,z,w-x,d-z);
      bytes[p] = 255*(1-.18*Math.max(0,1-edge/.25));
      bytes[p+1] = roughness * data[(sy*width+Math.floor(u*rep.x*width)%width)*4+1];
      // Breite, unregelmäßige Bänder vom Abziehen und Reinigen.
      bytes[p+2]=92+47*sweep[i]+38*Math.sin(z*.81+x*.43+sweep[i]);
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

// Die Grundkarte bleibt fein gekachelt. Rot trägt auf der gesamten Fläche die
// langsame Farbvariation, Grün die Rauheit. Beide kommen aus demselben Texturzugriff.
export function bakePatina(type,colorMap,roughMap) {
  const {data,width}=roughMap.image, n=Math.min(width,256), rep=roughMap.repeat;
  const bytes=new Uint8ClampedArray(n*n*4);
  const sx=Int32Array.from({length:n},(_,i)=>Math.floor((i+.5)*rep.x*width/n)%width);
  const wall=type==='WALL', beam=type==='BEAM';
  for (let y=0;y<n;y++) {
    const v=(y+.5)/n,row=Math.floor(v*rep.y*width)%width*width;
    for (let x=0;x<n;x++) {
      const u=(x+.5)/n, j=(row+sx[x])*4, i=(y*n+x)*4;
      const cloud=.5+.24*Math.sin(13*u+5*v)+.16*Math.sin(26*v-7*u)+.1*Math.cos(17*u+19*v);
      const rim=Math.max(0,1-Math.min(u,v,1-u,1-v)*48);
      const dust=wall?.10*Math.max(0,1-v*5)*(1.2-cloud):0;
      const wear=beam?rim*(.25+.75*cloud):0;
      bytes[i]=(colorMap?255:data[j])*(.92+.08*cloud-dust+.04*wear);
      bytes[i+1]=data[j+1]*(.95+.05*cloud-.18*wear);
      bytes[i+2]=data[j+2]; bytes[i+3]=data[j+3];
    }
  }
  const rough=new DataTexture(new Uint8Array(bytes.buffer),n,n);
  rough.name=roughMap.name+'-Patina'; rough.wrapS=rough.wrapT=ClampToEdgeWrapping;
  rough.anisotropy=roughMap.anisotropy; rough.generateMipmaps=true;
  rough.minFilter=LinearMipmapLinearFilter; rough.magFilter=LinearFilter;
  rough.userData.shared=true; rough.needsUpdate=true;
  return {color:colorMap,ownsColor:false,rough};
}

export function surfaceShader(shader) {
  Object.assign(shader.uniforms,floorView);
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 hwPos;')
    .replace('#include <project_vertex>','#include <project_vertex>\nhwPos=(modelMatrix*vec4(transformed,1.)).xyz;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
    varying vec3 hwPos;
    uniform sampler2D mirrorMap; uniform mat4 mirrorMatrix; uniform float mirrorOn;`)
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
