import * as THREE from 'three';
import { LIB } from '../materials.js';

// Pro Standort bleibt nur die aktuelle Tagesphase im Speicher. Die Würfelflächen werden wiederverwendet.
export class RoomProbes {
  #bounce;
  #sample;
  #warmed = new WeakMap();
  constructor(renderer) {
    this.pmrem = new THREE.PMREMGenerator(renderer);
    const hdr = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
    this.cube = new THREE.WebGLCubeRenderTarget(64, { type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType });
    this.camera = new THREE.CubeCamera(0.08, 700, this.cube);
    this.rooms = new Map();
  }
  // Ein konstantes weißes Lichtfeld für den ersten Reflex in der Aufnahme.
  // Gleiche PMREM-Größe wie der fertige Raum hält den Shader auch für blankes Metall warm.
  #bounceMap(renderer) {
    if (!this.#bounce) {
      const color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
      try {
        renderer.setClearColor(0xffffff, 1);
        this.cube.clear(renderer, true, false, false);
        this.#bounce = this.pmrem.fromCubemap(this.cube.texture);
      } finally { renderer.setClearColor(color, alpha); }
    }
    return this.#bounce.texture;
  }
  #warmMaterials(w, scene, camera, target) {
    const warm = this.#warmed.get(scene), environment = !!scene.environment;
    if (warm && warm.quality === w.quality && warm.environment === environment) return;
    // compile berücksichtigt jedes Material, auch ohne Dreiecke oder Upload einer Platzhalter-Geometrie.
    this.#sample ??= new THREE.Mesh(new THREE.BufferGeometry(), Object.values(LIB));
    const r = w.renderer, old = r.getRenderTarget();
    try {
      r.setRenderTarget(target); r.compile(this.#sample, camera, scene);
      this.#warmed.set(scene, { quality:w.quality, environment });
    } finally { r.setRenderTarget(old); }
  }
  #useRoom(w, texture) {
    w.scene.environment = texture;
    this.#warmMaterials(w, w.scene, w.camera, w.quality === 'low' ? null : w.composer.readBuffer);
    if (w.thumbScene) this.preparePreview(w);
  }
  preparePreview(w) {
    w.thumbScene.environment = w.scene.environment;
    this.#warmMaterials(w, w.thumbScene, w.thumbCam, w.thumbRT);
  }
  prime(w) { this.#useRoom(w, this.rooms.get(w.facId)?.target.texture || this.#bounceMap(w.renderer)); }
  update(w, incremental = false) {
    if (w.empire || !w.room) return;
    const day = w.sunUp, phase = day < 0.06 ? 0 : day < 0.42 ? 1 : 2;
    const key = w.facId, prev = this.rooms.get(key);
    // Bei Stromausfall keine dauerhaft schwarze Reflexion aufnehmen.
    if (w.pwOff) {
      this.face = 0;
      this.#useRoom(w, prev?.target.texture || this.#bounceMap(w.renderer)); return false;
    }
    if (w.buildQueue?.length) {
      w.scene.environment ??= this.#bounceMap(w.renderer);
      return;
    }
    if (prev?.phase === phase && prev.dusty === w.dusty) {
      this.face = 0; this.#useRoom(w, prev.target.texture); return false;
    }
    const { scene, renderer, def } = w;
    if (this.room !== w.room || this.phase !== phase || !incremental) this.face = 0;
    this.room = w.room; this.phase = phase;
    // Gleiches Shaderlayout beim ersten und bei späteren Durchläufen. Kein Lesen aus dem Schreibziel.
    const environment = scene.environment, shadowUpdate = renderer.shadowMap.autoUpdate, needsShadow = renderer.shadowMap.needsUpdate;
    const hidden = [w.footprint, w.selBox, w.gridHelper, w.ghost, w.room.shafts].filter(o=>o?.visible);
    // Die Spielerkamera trägt die Taschenlampe. Ein leeres Licht behält die Programmvariante bei.
    const lamp = w.vm.lamp, intensity = lamp.intensity;
    const strength = scene.environmentIntensity;
    try {
      for (const o of hidden) o.visible = false;
      lamp.intensity = 0;
      renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false;
      scene.environment = this.#bounceMap(renderer);
      scene.environmentIntensity = 2.4 * w.hemi.intensity;
      if (!this.face) {
        this.camera.position.set(def.w/2, Math.min(1.65,def.h/2), def.d/2);
        // Alle sechs Flächen vom selben beleuchteten Feld aus aufnehmen.
        const fixture = def.tier >= 3 && w.lightSpecs.find(l => l?.shadow && l.kind === 'room');
        if (fixture) { this.camera.position.x = fixture.pos[0]; this.camera.position.z = fixture.pos[2]; }
        this.camera.updateMatrixWorld();
      }
      if (incremental && this.face < 6) {
        const cam = this.camera;
        if (cam.coordinateSystem !== renderer.coordinateSystem) {
          cam.coordinateSystem = renderer.coordinateSystem; cam.updateCoordinateSystem();
        }
        const target = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), level = renderer.getActiveMipmapLevel();
        try {
          renderer.setRenderTarget(this.cube, this.face);
          renderer.render(scene, cam.children[this.face]);
        } finally { renderer.setRenderTarget(target, face, level); }
        this.face++;
        scene.environment = environment;
        return true;
      }
      if (!incremental) this.camera.update(renderer, scene);
      this.face = 0;
      const target = this.pmrem.fromCubemap(this.cube.texture, prev?.target);
      this.rooms.set(key, { phase, dusty: w.dusty, target });
      this.#useRoom(w, target.texture);
      this.room = null;
    } catch (error) {
      scene.environment = environment; throw error;
    } finally {
      for (const o of hidden) o.visible = true;
      lamp.intensity = intensity;
      scene.environmentIntensity = strength;
      renderer.shadowMap.autoUpdate = shadowUpdate; renderer.shadowMap.needsUpdate = needsShadow;
    }
    return true;
  }
}
