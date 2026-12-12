import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

export const LOOK = {
  kinder:    { exposure:1.26, warm:0.034, saturation:0.97, contrast:.30 },
  keller:    { exposure:1.12, warm:-0.02, saturation:0.95, contrast:.40, highlightWarm:-.045, highlightSat:.85 },
  werkstatt: { exposure:1.24, warm:0.042, saturation:0.94, contrast:.35 },
  halle:     { exposure:1.20 * Math.SQRT2, warm:-0.006, saturation:1, contrast:.40, highlightSat:.93 },
  rz:        { exposure:1.16 * Math.SQRT2, warm:-0.037, saturation:0.96, contrast:.35, highlightSat:.90 },
  fjord:     { exposure:1.23, warm:-0.023, saturation:0.96, contrast:.35 },
};

const GRADE_QUALITY = {
  low:    { blackPoint:0, contrast:0 },
  medium: { blackPoint:0, contrast:0 },
  high:   { blackPoint:.015, contrast:1 },
  ultra:  { blackPoint:.015, contrast:1 },
};

export function setGradeLook(pass, id, quality) {
  const look = LOOK[id] || LOOK.kinder, curve = GRADE_QUALITY[quality], u = pass.uniforms;
  const active = !!(curve.blackPoint || curve.contrast);
  if (active !== ('HW_CONTRAST' in pass.material.defines)) {
    if (active) pass.material.defines.HW_CONTRAST = '';
    else delete pass.material.defines.HW_CONTRAST;
    pass.material.needsUpdate = true;
  }
  u.highlights.value.set(look.highlightSat ?? look.saturation, look.highlightWarm ?? look.warm);
  u.blackPoint.value = curve.blackPoint;
  u.contrast.value = curve.contrast * look.contrast;
  u.warm.value = active ? look.warm : u.highlights.value.y;
  u.sat.value = active ? look.saturation : u.highlights.value.x;
}

export const GradeShader = {
  uniforms: { tDiffuse:{value:null}, vignette:{value:0.14}, sat:{value:1}, warm:{value:0},
    blackPoint:{value:0}, contrast:{value:0}, highlights:{value:new THREE.Vector2(1,0)},
    detail:{value:1}, time:{value:0}, maskOut:{value:0}, pixel:{value:new THREE.Vector2()} },
  vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader:`uniform sampler2D tDiffuse; uniform float vignette, sat, warm, detail, time, maskOut; uniform vec2 pixel; varying vec2 vUv;
    uniform float blackPoint, contrast; uniform vec2 highlights;
    void main() {
      vec4 c=texture2D(tDiffuse,vUv);
      if (c.a<0.01) { gl_FragColor=vec4(c.rgb,1.-maskOut); return; }
      #ifdef HW_SHARPEN
        if (detail>.0 && c.a>.99) {
          vec4 n=texture2D(tDiffuse,vUv+vec2(0.,pixel.y)), s=texture2D(tDiffuse,vUv-vec2(0.,pixel.y));
          vec4 e=texture2D(tDiffuse,vUv+vec2(pixel.x,0.)), w=texture2D(tDiffuse,vUv-vec2(pixel.x,0.));
          vec3 lo=min(min(n.rgb,s.rgb),min(e.rgb,w.rgb)), hi=max(max(n.rgb,s.rgb),max(e.rgb,w.rgb));
          vec3 sharpened=c.rgb+.16*(c.rgb-.25*(n.rgb+s.rgb+e.rgb+w.rgb));
          c.rgb=mix(c.rgb,clamp(sharpened,min(c.rgb,lo),max(c.rgb,hi)),n.a*s.a*e.a*w.a);
        }
      #endif
      vec2 d=vUv-.5; float edge=smoothstep(.22,.68,length(d));
      if (detail>.0 && edge>.0) {
        vec2 shift=detail*edge*d*pixel*1.35;
        vec4 r=texture2D(tDiffuse,vUv+shift), b=texture2D(tDiffuse,vUv-shift);
        c.r=mix(c.r,r.r,r.a); c.b=mix(c.b,b.b,b.a);
      }
      float l=dot(c.rgb,vec3(.2126,.7152,.0722));
      vec3 rgb=mix(vec3(l),c.rgb,sat)*vec3(1.+warm,1.,1.-warm);
      #ifdef HW_CONTRAST
        // Helle und gesättigte Lichtquellen behalten ihre bisherige Farbe.
        float peak=max(c.r,max(c.g,c.b));
        vec3 bright=mix(vec3(l),c.rgb,highlights.x)*vec3(1.+highlights.y,1.,1.-highlights.y);
        vec3 x=max(vec3(0.),(rgb-blackPoint)/(1.-blackPoint));
        vec3 curved=mix(x,min(x,x*x*(3.-2.*x)),contrast);
        rgb=mix(curved,bright,smoothstep(.55,.80,peak));
      #endif
      rgb*=1.-vignette*edge;
      if (detail>.0) {
        float grain=fract(52.9829*fract(dot(gl_FragCoord.xy+floor(time*18.),vec2(.06711056,.00583715))))-.5;
        rgb+=grain*detail*.005;
      }
      gl_FragColor=vec4(mix(c.rgb,rgb,c.a),1.);
    }`
};

// Die Abluft verzerrt nur den Hintergrund hinter dem Auslass. GTAO kopiert dieses Bild
// ohnehin vor Händen und HUD. Auf den kleineren Stufen entfällt der gesamte Shaderzweig.
export function exhaustShader(material) {
  Object.assign(material.uniforms,{ heatZone:{value:new THREE.Vector4()}, heatData:{value:new THREE.Vector3()}, heatDepth:{value:null} });
  material.fragmentShader = material.fragmentShader.replace('uniform float opacity;', `uniform float opacity;
    #ifdef HW_EXHAUST
      uniform vec4 heatZone;
      uniform vec3 heatData;
      uniform sampler2D heatDepth;
    #endif`)
    .replace('gl_FragColor = opacity * texel;', `
      #ifdef HW_EXHAUST
        if (heatZone.z > 0. && texel.a > .99) {
          vec2 offset = (vUv-heatZone.xy)/heatZone.zw;
          float weight = 1.-dot(offset,offset);
          if (weight>0. && texture2D(heatDepth,vUv).r >= heatData.x) {
            float wave=sin(offset.y*15.-heatData.z*5.+.8*sin(offset.x*4.+heatData.z));
            vec2 uv=clamp(vUv+vec2(wave*weight*weight*heatData.y,0.),0.,1.);
            vec4 source=texture2D(tDiffuse,uv);
            if (source.a>.99 && texture2D(heatDepth,uv).r >= heatData.x) texel.rgb=source.rgb;
          }
        }
      #endif
      gl_FragColor = opacity * texel;`);
}

// Bloom und Kontur werden nur über Weltpixel addiert. Beide lassen die Abdeckung stehen.
export function protectScreen(gtao, outlines, bloom, output, smaa) {
  for (const m of [...outlines.map(p=>p.overlayMaterial), bloom.blendMaterial]) {
    Object.assign(m,{ blending:THREE.CustomBlending, blendSrc:THREE.DstAlphaFactor, blendDst:THREE.OneFactor,
      blendSrcAlpha:THREE.ZeroFactor, blendDstAlpha:THREE.OneFactor });
  }
  const ao = gtao.blendMaterial;
  ao.blendSrcAlpha = THREE.ZeroFactor; ao.blendDstAlpha = THREE.OneFactor;
  ao.uniforms.sceneColor = { value:null };
  ao.fragmentShader = ao.fragmentShader.replace('uniform float intensity;', 'uniform float intensity; uniform sampler2D sceneColor;')
    .replace('texel.rgb, intensity', 'texel.rgb, intensity * texture2D(sceneColor,vUv).a');
  const render = gtao.render.bind(gtao);
  exhaustShader(gtao.copyMaterial);
  gtao.render = (r,write,read,dt,mask) => {
    const source = gtao.sceneTarget || read;
    gtao.copyMaterial.uniforms.heatDepth.value = source.depthTexture;
    if (gtao.depthTexture !== source.depthTexture) gtao.setGBuffer(source.depthTexture);
    ao.uniforms.sceneColor.value = source.texture;
    render(r,write,source,dt,mask);
  };
  output.material.fragmentShader = output.material.fragmentShader.replace('gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );',
    'gl_FragColor.rgb = mix(gl_FragColor.rgb, AgXToneMapping(gl_FragColor.rgb), gl_FragColor.a);');
  smaa.materialBlend.fragmentShader = smaa.materialBlend.fragmentShader.replace(
    'gl_FragColor = SMAANeighborhoodBlendingPS( vUv, vOffset, tColor, tDiffuse );',
    'vec4 surface=texture2D(tColor,vUv); gl_FragColor=vec4(surface.a<.01 ? surface.rgb : SMAANeighborhoodBlendingPS(vUv,vOffset,tColor,tDiffuse).rgb,1.);');
}

// Nur Geometrie mehrfach abtasten. GTAO liest das aufgelöste Bild samt Tiefe.
export function sceneAntialias(renderer) {
  const gl = renderer.getContext();
  const color = gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES);
  const depth = gl.getInternalformatParameter(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,gl.SAMPLES);
  const samples = [2,4].find(n => color?.includes(n) && depth?.includes(n));
  if (!samples) return null;
  return new THREE.WebGLRenderTarget(1,1,{ samples,type:THREE.HalfFloatType,
    depthTexture:new THREE.DepthTexture(1,1,THREE.UnsignedIntType) });
}

// Der Direktpfad kopiert das fertige AgX-Bild einmal in RGBA8. Kein HDR-Ziel, kein Composer.
export class DirectGrade {
  constructor() {
    this.pass = new ShaderPass(GradeShader); this.pass.renderToScreen = true;
    this.pass.material.depthTest = this.pass.material.depthWrite = false;
  }
  resize(width,height) {
    if (this.texture?.image.width === width && this.texture.image.height === height) return;
    this.texture?.dispose(); this.texture = new THREE.FramebufferTexture(width,height);
  }
  render(renderer) {
    renderer.copyFramebufferToTexture(this.texture);
    this.pass.render(renderer,null,this);
  }
  release() { this.texture?.dispose(); this.texture = null; }
}

export const skyFragment = `
uniform vec3 top,horizon,sunDir,sunCol; uniform float time,day; varying vec3 vDir;
float hash(vec2 p) { return fract(sin(dot(p,vec2(123.4,42.7)))*4375.16); }
float noise(vec2 p) { vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
void main(){ vec3 d=normalize(vDir); float h=clamp(d.y,0.,1.); vec3 c=mix(horizon,top,pow(h,.55));
 vec2 p=d.xz/(.25+h)*2.5+vec2(time*.004,0.); float cloud=smoothstep(.42,.78,noise(p)*.68+noise(p*3.1)*.32);
 cloud*=smoothstep(.0,.13,h); c=mix(c,mix(horizon,vec3(.92,.9,.87),day*.8),cloud*.52);
 float s=max(dot(d,sunDir),0.); c+=sunCol*day*(1.-cloud*.7)*(pow(s,600.)*2.+pow(s,12.)*.18);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
