import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, BufferAttribute, Color, Group, InstancedMesh, Mesh, PlaneGeometry, ShaderLib } from 'three';
import { assetScene, preloadAssets, setMaterialResolver } from '../src/world/assets.js';
import { LIB, M, TEX, dusty, libMaterial, mat, setSurfaceQuality, textTexture } from '../src/world/materials.js';
import { instance, lodMat, vcGeometry } from '../src/world/models.js';
import { compactGeometry } from '../src/world/gfx/lod.js';
import { sizeStatusLed } from '../src/world/instanzen.js';

const contract = {
  lack_rot:[0xc23b2e,.38], lack_blau:[0x2f5f9e,.38], lack_gelb:[0xe0b23a,.38],
  lack_gruen:[0x3f7a4e,.38], lack_orange:[0xd9772b,.38], lack_grau:[0x8c9399,.40],
  edelstahl:[0xb4b9bd,.28,1], chrom:[0xd8dcdf,.08,1], messing:[0xb99a52,.30,1],
  gusseisen:[0x3a3c3f,.70,1], zink:[0x9fa6aa,.50,1], holz_hell:[0xc9a674,.6],
  holz_dunkel:[0x5a3d28,.6], spanplatte:[0xc8b48c,.8], kunststoff_rot:[0xb8403a,.5],
  kunststoff_blau:[0x3b62a8,.5], kunststoff_gelb:[0xd8b13c,.5], kunststoff_beige:[0xcfc6b0,.52],
  stoff_blau:[0x4a5e7a,.9], stoff_rot:[0x8e4a42,.9], stoff_beige:[0xb9ae98,.9],
  leder_schwarz:[0x26231f,.55], papier:[0xe8e4d8,.85], keramik:[0xe9e7e0,.2],
  beton:[0x9a9a94,.85], schaumstoff:[0x3b3d40,.95], glas_dunkel:[0x2a3338,.15,0,.5],
  folie:[0xcfd8da,.15,0,.3],
};
test('Jeder Vertragslack und Werkstoff hat seine verbindlichen linearen PBR-Eigenschaften', () => {
  for (const [name,[hex,roughness,metalness=0,opacity=1]] of Object.entries(contract)) {
    const m=LIB[name];
    assert.deepEqual([m.color.getHex(),m.roughness,m.metalness,m.opacity],[hex,roughness,metalness,opacity],name);
    assert.equal(m.transparent,opacity<1);
    assert.ok(m.normalMap && m.roughnessMap && m.vertexColors,name);
  }
  for (const name of ['blatt','figur_haut','figur_haar','figur_hose','figur_oberteil','figur_helm','figur_weste','figur_streifen','figur_schuh']) {
    assert.ok(LIB[name].normalMap && LIB[name].roughnessMap,name);
  }
  assert.equal(LIB.lack_rot.normalMap.source,LIB.lack_gruen.normalMap.source);
  assert.notEqual(LIB.edelstahl.normalMap.source,LIB.gusseisen.normalMap.source);
});

test('Beim Qualitätswechsel behalten Materialklone ihre Texturen und erhalten den neuen Filter', t => {
  const m=LIB.alu, clone=dusty(m,.6), source=m.normalMap.source;
  t.after(()=>setSurfaceQuality('low'));
  for (const [q,filter,small,big] of [['low',1,64,128],['medium',2,64,256],['high',4,128,512],['ultra',8,128,512]]) {
    setSurfaceQuality(q);
    assert.equal(clone.normalMap,m.normalMap);
    assert.equal(clone.normalMap.source,source);
    assert.equal(clone.normalMap.anisotropy,filter);
    assert.equal(clone.normalMap.image.width,small);
    assert.equal(TEX.brick().image.width,big);
  }
  assert.deepEqual(clone.defines,m.defines);
  const brick=mat('wall_engine_test',{map:TEX.brick([9,6])});
  assert.deepEqual(brick.normalMap.repeat.toArray(),[9,6]);
  assert.deepEqual(brick.map.repeat.toArray(),[3,2]);
});

test('Gleiche Beschriftungen teilen die Textur; ein eigener Zeichenrückruf wird erneut ausgeführt', t => {
  const previous=globalThis.document, ctx={fillRect(){},fillText(){}};
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  t.after(()=>{ if (previous) globalThis.document=previous; else delete globalThis.document; });
  const lines=['Materialprobe'], stamp=textTexture(lines,{w:96,h:48});
  assert.equal(stamp,textTexture([...lines],{w:96,h:48}));
  assert.ok(stamp.userData.shared);
  const deco=t.mock.fn();
  for (let i=0;i<2;i++) textTexture(lines,{w:96,h:48,deco});
  assert.equal(deco.mock.callCount(),2);
});

function triangleFixture() {
  const data=Buffer.alloc(60);
  new Float32Array(data.buffer,data.byteOffset,9).set([0,0,0,1,0,0,0,1,0]);
  for (let i=0;i<3;i++) {
    data.fill(128+i*30,36+i*4,39+i*4); data[39+i*4]=255;
    data.fill(100,48+i*4,51+i*4); data[51+i*4]=255;
  }
  const attrs={POSITION:0,COLOR_0:1,COLOR_1:2};
  const nodes=['Teil','Teil_lod1','Teil_lod2','AltesTeil','FremdesTeil'].map((name,i)=>({name,mesh:i}));
  const gltf={asset:{version:'2.0'},scene:0,scenes:[{nodes:nodes.map((_,i)=>i)}],nodes,
    materials:[{name:'led_gruen'},{name:'folie'},{name:'engine_test_unbekannt'}],
    buffers:[{byteLength:60,uri:'data:application/octet-stream;base64,'+data.toString('base64')}],
    bufferViews:[{buffer:0,byteLength:36},...[36,48].map(byteOffset=>({buffer:0,byteOffset,byteLength:12,byteStride:4}))],
    accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[0,0,0],max:[1,1,0]},
      ...[1,2].map(bufferView=>({bufferView,componentType:5121,count:3,type:'VEC3',normalized:true}))],
    meshes:nodes.map((_,i)=>({primitives:[{attributes:i<3?attrs:{POSITION:0},material:i<3?0:i-2}]}))};
  return 'data:model/gltf+json;base64,'+Buffer.from(JSON.stringify(gltf)).toString('base64');
}
test('GLB-Lader erhält lineare AO, zweite Farbschicht, alte Primitive und gemeinsam animierte Materialien', async t => {
  const before=globalThis.ProgressEvent;
  globalThis.ProgressEvent??=class extends Event {};
  t.after(()=>{ if (!before) delete globalThis.ProgressEvent; setMaterialResolver(libMaterial); });
  const warnings=t.mock.method(console,'warn',()=>{});
  setMaterialResolver(undefined);
  await preloadAssets(null,{'engine_test.glb':triangleFixture()});
  const led=M.ledGreen(), intensity=led.emissiveIntensity;
  t.after(()=>{ led.emissiveIntensity=intensity; });
  for (const lod of [2,0,1]) {
    const meshes=assetScene('engine_test',{lod}).getObjectsByProperty('isMesh',true);
    const lit=meshes.find(mesh=>mesh.material===led);
    assert.ok(lit && lit.material.vertexColors);
    assert.equal(lit.geometry.attributes.color.getX(0),128/255);
    assert.ok(Math.abs(lit.geometry.attributes.color_1.getX(0)-128*100/255**2)<1e-6);
    const old=meshes.find(mesh=>mesh.material===LIB.folie);
    assert.equal(old.geometry.hasAttribute('color'),false);
    assert.deepEqual(old.material.defaultAttributeValues.color,[1,1,1]);
    led.emissiveIntensity=1+lod;
    assert.equal(lit.material.emissiveIntensity,1+lod);
    assert.equal(dusty(lit.material,.7).emissiveIntensity,1+lod);
    assert.equal(meshes.find(mesh=>mesh.name==='FremdesTeil').material.name,'engine_test_unbekannt');
  }
  assert.equal(warnings.mock.calls.filter(({arguments:args})=>args.join(' ').includes('engine_test_unbekannt')).length,1);
});

test('Nahstufe mischt farbige und alte Geometrien; LOD und Instanzfarbe erhalten die Verdeckung', () => {
  const m=M.alu(), rgb=m.color;
  const builder=()=>{
    const root=new Group(), g=new BoxGeometry(1,1,1);
    g.setAttribute('color',new BufferAttribute(new Uint8Array(g.attributes.position.count*3).fill(102),3,true));
    root.add(new Mesh(g,m),new Mesh(new PlaneGeometry(),m));
    return root;
  };
  const lod=instance('engine_test_gemischt',builder);
  const [near,mid,far]=lod.levels.map(l=>l.object.children[0]);
  assert.equal(near.material,m);
  assert.equal(near.geometry.attributes.color.getX(24),1);
  assert.ok(Math.abs(near.geometry.attributes.color.getX(0)-.4)<1e-6);
  for (const mesh of [mid,far]) {
    assert.equal(mesh.material,lodMat());
    const c=mesh.geometry.attributes.color;
    assert.ok(Math.abs(c.getX(0)-rgb.r*.4)<1e-6);
    assert.ok(Math.abs(c.getX(24)-rgb.r)<1e-6);
    const geo=compactGeometry(mesh.geometry,12), batch=new InstancedMesh(geo,mesh.material,1);
    const before=geo.attributes.color.array.slice();
    batch.setColorAt(0,new Color(0xff0000)); sizeStatusLed(geo);
    assert.deepEqual(geo.attributes.color.array,before);
    const twice=vcGeometry([[mesh.geometry,mesh.material]]);
    for (const key of ['color','emis','rm']) assert.deepEqual(twice.attributes[key].array,mesh.geometry.attributes[key].array);
  }
  const shader={...ShaderLib.standard,uniforms:{}};
  lodMat().onBeforeCompile(shader);
  assert.match(shader.vertexShader,/vColor\.xyz = color\.rgb/);
});

test('Gebündelte Fernstufe liest LED-Helligkeit und RGB-Farbe nach dem Backen erneut', t => {
  const rgb=M.rgb(), green=M.ledGreen(), saved=rgb.emissive.clone(), intensity=green.emissiveIntensity;
  t.after(()=>{ rgb.emissive.copy(saved); green.emissiveIntensity=intensity; });
  const tri=new PlaneGeometry(), geo=vcGeometry([[tri,rgb],[tri,green]]);
  const slot=i=>(geo.attributes.rm.getZ(i)-1)*4;
  const s=slot(0), g=slot(4);
  const shader={...ShaderLib.standard,uniforms:{}};
  lodMat().onBeforeCompile(shader);
  rgb.emissive.setRGB(.1,.4,.7); green.emissiveIntensity=0;
  const buffer=shader.uniforms.uLiveLights.value;
  assert.ok(Math.abs(buffer[s+2]-.7*rgb.emissiveIntensity)<1e-6);
  assert.equal(buffer[g+1],0);
  green.emissiveIntensity=2; rgb.emissive.setRGB(.6,.5,.4);
  assert.equal(shader.uniforms.uLiveLights.value,buffer);
  assert.ok(Math.abs(buffer[s]-.6*rgb.emissiveIntensity)<1e-6);
  assert.ok(Math.abs(buffer[g+1]-2*green.emissive.g)<1e-6);
  tri.dispose(); geo.dispose();
});
