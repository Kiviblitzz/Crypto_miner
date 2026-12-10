import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

export const LOOK = {
  kinder:    { exposure:1.26, warm:0.034, saturation:0.97 },
  keller:    { exposure:1.12, warm:-0.045, saturation:0.85 },
  werkstatt: { exposure:1.24, warm:0.042, saturation:0.94 },
  halle:     { exposure:1.20 * Math.SQRT2, warm:-0.006, saturation:0.93 },
  rz:        { exposure:1.16 * Math.SQRT2, warm:-0.037, saturation:0.90 },
  fjord:     { exposure:1.23, warm:-0.023, saturation:0.96 },
};

export const GradeShader = {
  uniforms: { tDiffuse:{value:null}, vignette:{value:0.14}, sat:{value:1}, warm:{value:0},
    detail:{value:1}, time:{value:0}, maskOut:{value:0}, pixel:{value:new THREE.Vector2()} },
  vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader:`uniform sampler2D tDiffuse; uniform float vignette, sat, warm, detail, time, maskOut; uniform vec2 pixel; varying vec2 vUv;
    void main() {
      vec4 c=texture2D(tDiffuse,vUv);
      if (c.a<0.01) { gl_FragColor=vec4(c.rgb,1.-maskOut); return; }
      vec2 d=vUv-.5; float edge=smoothstep(.22,.68,length(d));
      if (detail>.0 && edge>.0) {
        vec2 shift=detail*edge*d*pixel*1.35;
        vec4 r=texture2D(tDiffuse,vUv+shift), b=texture2D(tDiffuse,vUv-shift);
        c.r=mix(c.r,r.r,r.a); c.b=mix(c.b,b.b,b.a);
      }
      float l=dot(c.rgb,vec3(.2126,.7152,.0722));
      vec3 rgb=mix(vec3(l),c.rgb,sat)*vec3(1.+warm,1.,1.-warm);
      rgb*=1.-vignette*edge;
      if (detail>.0) {
        float grain=fract(52.9829*fract(dot(gl_FragCoord.xy+floor(time*18.),vec2(.06711056,.00583715))))-.5;
        rgb+=grain*detail*.005;
      }
      gl_FragColor=vec4(mix(c.rgb,rgb,c.a),1.);
    }`
};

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
  gtao.render = (r,write,read,...args) => { gtao.setGBuffer(read.depthTexture); ao.uniforms.sceneColor.value = read.texture; render(r,write,read,...args); };
  output.material.fragmentShader = output.material.fragmentShader.replace('gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );',
    'gl_FragColor.rgb = mix(gl_FragColor.rgb, AgXToneMapping(gl_FragColor.rgb), gl_FragColor.a);');
  smaa.materialBlend.fragmentShader = smaa.materialBlend.fragmentShader.replace(
    'gl_FragColor = SMAANeighborhoodBlendingPS( vUv, vOffset, tColor, tDiffuse );',
    'vec4 surface=texture2D(tColor,vUv); gl_FragColor=vec4(surface.a<.01 ? surface.rgb : SMAANeighborhoodBlendingPS(vUv,vOffset,tColor,tDiffuse).rgb,1.);');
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
