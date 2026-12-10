import * as THREE from 'three';

// Pro Standort bleibt nur die aktuelle Tagesphase im Speicher. Die Würfelflächen werden wiederverwendet.
export class RoomProbes {
  constructor(renderer) {
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.cube = new THREE.WebGLCubeRenderTarget(64, { type: THREE.UnsignedByteType });
    this.camera = new THREE.CubeCamera(0.08, 700, this.cube);
    this.rooms = new Map();
  }
  update(w) {
    if (w.empire || !w.room || w.buildQueue?.length) return;
    const day = w.sunUp, phase = day < 0.06 ? 0 : day < 0.42 ? 1 : 2;
    const key = w.facId, prev = this.rooms.get(key);
    // Bei Stromausfall keine dauerhaft schwarze Reflexion aufnehmen.
    if (w.pwOff) { w.scene.environment = prev?.target.texture || null; return; }
    if (prev?.phase === phase && prev.dusty === w.dusty) {
      w.scene.environment = prev.target.texture; return;
    }
    const { scene, renderer, def } = w;
    // Gleiches Shaderlayout beim ersten und bei späteren Durchläufen. Kein Lesen aus dem Schreibziel.
    const environment = scene.environment, shadowUpdate = renderer.shadowMap.autoUpdate, needsShadow = renderer.shadowMap.needsUpdate;
    const hidden = [w.footprint, w.selBox, w.gridHelper, w.ghost, w.room.shafts].filter(o=>o?.visible);
    // Die Spielerkamera trägt die Taschenlampe. Ein leeres Licht behält die Programmvariante bei.
    const lamp = w.vm.lamp, intensity = lamp.intensity;
    try {
      for (const o of hidden) o.visible = false;
      lamp.intensity = 0;
      renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false;
      scene.environment = null;
      this.camera.position.set(def.w/2, Math.min(1.65,def.h/2), def.d/2);
      this.camera.updateMatrixWorld(); this.camera.update(renderer, scene);
      const target = this.pmrem.fromCubemap(this.cube.texture, prev?.target);
      this.rooms.set(key, { phase, dusty: w.dusty, target });
      scene.environment = target.texture;
      if (w.thumbScene) w.thumbScene.environment = target.texture;
    } catch (error) {
      scene.environment = environment; throw error;
    } finally {
      for (const o of hidden) o.visible = true;
      lamp.intensity = intensity;
      renderer.shadowMap.autoUpdate = shadowUpdate; renderer.shadowMap.needsUpdate = needsShadow;
    }
  }
}
