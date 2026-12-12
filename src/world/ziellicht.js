import * as THREE from 'three';

export const ZIELLICHT_LAYER = 1;
const MAX_DIST = 2.2, MIN_DOT = Math.cos(14 * Math.PI / 180);

// Die Säule ist das größere Ziel. Ein direkter Treffer hat Winkel null und geht vor.
export function zielhilfe(ursprung, richtung, fuss, hoehe, direkt) {
  if (direkt) return null;
  const x = fuss.x - ursprung.x, z = fuss.z - ursprung.z, quer = x * x + z * z;
  const unten = fuss.y - ursprung.y, oben = unten + hoehe;
  const nah = Math.max(unten, Math.min(0, oben));
  if (quer + nah * nah >= MAX_DIST ** 2) return null;

  const vor = x * richtung.x + z * richtung.z;
  const kosinus = (y) => (vor + y * richtung.y) / (Math.hypot(x, y, z) || 1);
  // Winkelminimum auf der senkrechten Strecke, sonst zählt ein Ende.
  const y = vor > 0 ? Math.max(unten, Math.min(oben, quer * richtung.y / vor)) : unten;
  const dot = Math.max(kosinus(y), kosinus(oben), kosinus(unten));
  return dot >= MIN_DOT ? Math.sqrt(quer + nah * nah) : null;
}

export class Ziellicht extends THREE.Group {
  constructor(reduziert) {
    super();
    this.name = 'Ziellicht'; this.reduziert = reduziert;
    this.aktiv = false; this.visible = false;
    const material = new THREE.ShaderMaterial({
      // Hauptaktion aus dem Werkstatt-Etikett-Look (--accent).
      uniforms: { farbe: { value: new THREE.Color(0xff8a1f) }, staerke: { value: .76 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `varying float vHoehe;
        void main() {
          vHoehe = uv.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `uniform vec3 farbe;
        uniform float staerke;
        varying float vHoehe;
        void main() {
          gl_FragColor = vec4(farbe, staerke * pow(max(0.0, 1.0 - vHoehe), 1.6));
          #include <colorspace_fragment>
        }`,
    });
    const geo = new THREE.CylinderGeometry(.035, .085, 1, 24, 1, true);
    geo.translate(0, .5, 0);
    const ring = new THREE.RingGeometry(.115, .143, 40);
    ring.rotateX(-Math.PI / 2);
    ring.translate(0, .007, 0);
    for (let i = 0; i < ring.attributes.uv.count; i++) ring.attributes.uv.setY(i, 0);
    this.saeule = new THREE.Mesh(geo, material);
    this.ring = new THREE.Mesh(ring, material);
    for (const mesh of [this.saeule, this.ring]) {
      mesh.layers.set(ZIELLICHT_LAYER); mesh.raycast = () => {};
    }
    this.add(this.saeule, this.ring);
  }

  set(pos, klein, spiel) {
    this.aktiv = pos != null;
    this.visible = spiel && this.aktiv;
    if (!pos) return;
    const [x, y, z] = pos, hoehe = klein ? .4 : 1.2;
    if (this.position.x !== x || this.position.y !== y || this.position.z !== z) this.position.set(x, y, z);
    if (this.saeule.scale.y !== hoehe) {
      this.saeule.scale.set(klein ? .65 : 1, hoehe, klein ? .65 : 1);
      this.ring.scale.set(klein ? .65 : 1, 1, klein ? .65 : 1);
    }
  }

  update(t) {
    if (this.visible) this.saeule.material.uniforms.staerke.value = this.reduziert?.matches ? .76 : .76 + .1 * Math.sin(t * 2.2);
  }
}
