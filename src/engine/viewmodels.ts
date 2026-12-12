import * as THREE from 'three';
import { GlobalShaderUniforms } from '../shaders/celMaterial';
import { createIllustratedSpriteMaterial, createLiveFlameMaterial } from '../shaders/talismanShaders';
import { ArtAssetKey, loadArtTexture } from '../textures/assetLibrary';
import { InventoryState, RightHandItem } from '../data/types';

/** 第一人称手绘法器视模 (60 FPS 交互 × 12 FPS 酥油灯火苗) */
export class FirstPersonViewmodels {
  public scene = new THREE.Scene();
  public camera: THREE.PerspectiveCamera;
  private leftRig = new THREE.Group();
  private rightRig = new THREE.Group();
  private flameMat: THREE.ShaderMaterial;
  private meshes: Record<string, THREE.Mesh> = {};
  private damaruSwing = 0;
  private phurbaThrust = 0;
  private oxyRaiseTimer = 0;
  private swayPhase = 0;
  private spread = 0.48;

  constructor(globals: GlobalShaderUniforms, aspect: number) {
    this.camera = new THREE.PerspectiveCamera(56, aspect, 0.05, 10);
    this.leftRig.position.set(-0.48, -0.34, -1.12);
    this.rightRig.position.set(0.49, -0.34, -1.12);
    this.scene.add(this.leftRig, this.rightRig);

    const defs: Array<[string, THREE.Group, ArtAssetKey, number, number, number, number, boolean]> = [
      ['lamp', this.leftRig, 'fp_butter_lamp', 0.76, 0.76, 0.45, 0.65, true],
      ['oxy', this.leftRig, 'fp_oxygen', 0.78, 0.78, 0.3, 0.5, false],
      ['damaru', this.rightRig, 'fp_damaru', 0.76, 0.76, 0.42, 0.72, true],
      ['phurba', this.rightRig, 'fp_phurba', 0.82, 0.82, 0.42, 0.78, false],
      ['strip', this.rightRig, 'fp_talisman', 0.76, 0.76, 0.4, 0.7, false],
      ['mask', this.rightRig, 'mask_wenba', 0.52, 0.58, 0.4, 0.65, false],
    ];
    for (const [id, rig, key, w, h, warmBoost, goldRim, vis] of defs) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), createIllustratedSpriteMaterial(globals, loadArtTexture(key), { warmBoost, goldRim, depthWrite: false }));
      m.visible = vis;
      rig.add(m);
      this.meshes[id] = m;
    }
    this.meshes.mask.position.set(0.02, 0.05, 0);
    this.flameMat = createLiveFlameMaterial(globals);
    const flame = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.34), this.flameMat);
    flame.position.set(0, 0.145, 0.02);
    this.leftRig.add(flame);
    this.meshes.flame = flame;
    this.resize(aspect);
  }

  public triggerDamaruAnimation(): void { this.damaruSwing = 1; }
  public triggerPhurbaAnimation(): void { this.phurbaThrust = 1; }
  public triggerOxygenAnimation(): void { this.oxyRaiseTimer = 1.45; }

  public resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.spread = Math.max(0.38, Math.min(0.56, aspect * 0.34));
    this.leftRig.position.x = -this.spread;
    this.rightRig.position.x = this.spread;
  }

  public update(dt: number, _step12: number, isMoving: boolean, inv: InventoryState, rightItem: RightHandItem): void {
    this.swayPhase += dt * (isMoving ? 6.8 : 1.6);
    const sx = Math.cos(this.swayPhase * 0.5) * (isMoving ? 0.022 : 0.006);
    const sy = Math.sin(this.swayPhase) * (isMoving ? 0.018 : 0.008);
    const sp = this.spread;

    if (this.oxyRaiseTimer > 0) {
      this.oxyRaiseTimer = Math.max(0, this.oxyRaiseTimer - dt);
      this.meshes.oxy.visible = true; this.meshes.lamp.visible = this.meshes.flame.visible = false;
      const lift = Math.sin(Math.min(1, this.oxyRaiseTimer / 1.45) * Math.PI);
      this.leftRig.position.set(-sp + lift * 0.16, -0.44 + lift * 0.24, -1.04);
      this.leftRig.rotation.z = -lift * 0.08;
    } else {
      this.meshes.oxy.visible = false;
      this.meshes.lamp.visible = inv.hasLamp;
      this.meshes.flame.visible = inv.hasLamp && inv.lampLit;
      this.flameMat.uniforms.uIntensity.value = inv.lampLit ? 1 : 0;
      this.leftRig.position.set(-sp + sx, -0.35 + sy, -1.12);
      this.leftRig.rotation.z = Math.sin(this.swayPhase * 0.5) * 0.02;
    }

    this.meshes.damaru.visible = rightItem === 'damaru' && inv.hasDamaru;
    this.meshes.phurba.visible = rightItem === 'phurba' && inv.phurbaHeld > 0;
    this.meshes.strip.visible = rightItem === 'talisman' && inv.dharaniStrips > 0;
    this.meshes.mask.visible = rightItem === 'mask' && inv.hasWenbaMask && !inv.wearingMask;

    if (this.damaruSwing > 0) {
      this.damaruSwing = Math.max(0, this.damaruSwing - dt * 2.5);
      this.meshes.damaru.rotation.z = Math.sin(this.damaruSwing * Math.PI * 5) * 0.34 * this.damaruSwing;
      this.rightRig.position.set(sp - this.damaruSwing * 0.1 - sx, -0.31 + this.damaruSwing * 0.11 - sy, -1.06);
    } else if (this.phurbaThrust > 0) {
      this.phurbaThrust = Math.max(0, this.phurbaThrust - dt * 3.2);
      const stab = Math.sin(this.phurbaThrust * Math.PI);
      this.meshes.phurba.rotation.z = stab * 0.18;
      this.rightRig.position.set(sp - stab * 0.16 - sx, -0.34 + stab * 0.06 - sy, -1.12 + stab * 0.15);
    } else {
      this.meshes.damaru.rotation.z = this.meshes.phurba.rotation.z = 0;
      this.rightRig.position.set(sp - sx, -0.35 - sy, -1.12);
    }
  }
}
