import * as THREE from 'three';
import { GlobalShaderUniforms } from '../shaders/celMaterial';
import { createIllustratedSpriteMaterial, createLiveFlameMaterial } from '../shaders/talismanShaders';
import { loadArtTexture } from '../textures/assetLibrary';
import { InventoryState, RightHandItem } from '../data/types';

/**
 * 博物馆级第一人称手绘法器视模 (60 FPS 流畅交互 × 12 FPS 动态酥油灯火苗)
 * 直接采用 Nano Banana 精绘重彩线稿透明 RGBA 手模（完全对标 01_TA_第一人称与血氧中阴Shader三阶段演进.png）：
 * - 左手：古法黄铜酥油灯（灯芯叠加实时 12 FPS 跃动暖金火苗 Shader）/ 便携高反氧气瓶
 * - 右手：达玛鲁双面手鼓 / 缠五色经线与小咒条青铜金刚橛 / 驱邪镇煞咒条 / 温巴蓝面具
 */
export class FirstPersonViewmodels {
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;

  private leftRig = new THREE.Group();
  private rightRig = new THREE.Group();

  private lampPlane!: THREE.Mesh;
  private flamePlane!: THREE.Mesh;
  private flameMat!: THREE.ShaderMaterial;
  private oxyPlane!: THREE.Mesh;

  private damaruPlane!: THREE.Mesh;
  private phurbaPlane!: THREE.Mesh;
  private stripPlane!: THREE.Mesh;
  private maskPlane!: THREE.Mesh;

  private damaruSwing = 0;
  private phurbaThrust = 0;
  private oxyRaiseTimer = 0;
  private swayPhase = 0;

  constructor(private globals: GlobalShaderUniforms, aspect: number) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(56, aspect, 0.05, 10);

    // Position left & right hands cleanly at bottom-left and bottom-right corners (like 01_TA!)
    this.leftRig.position.set(-0.48, -0.34, -1.12);
    this.rightRig.position.set(0.49, -0.34, -1.12);
    this.scene.add(this.leftRig);
    this.scene.add(this.rightRig);

    // Left Hand 1: Illustrated Brass Butter Lamp + Live 12 FPS Flame right on the wick!
    const lampMat = createIllustratedSpriteMaterial(globals, loadArtTexture('fp_butter_lamp'), {
      warmBoost: 0.45,
      goldRim: 0.65,
      depthWrite: false,
    });
    this.lampPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), lampMat);
    this.leftRig.add(this.lampPlane);

    this.flameMat = createLiveFlameMaterial(globals);
    this.flamePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.34), this.flameMat);
    // Align precisely atop the painted butter-lamp wick in fp_butter_lamp.png
    this.flamePlane.position.set(0.0, 0.145, 0.02);
    this.leftRig.add(this.flamePlane);

    // Left Hand 2: Portable Oxygen Cylinder (raises smoothly on F)
    const oxyMat = createIllustratedSpriteMaterial(globals, loadArtTexture('fp_oxygen'), {
      warmBoost: 0.3,
      goldRim: 0.5,
      depthWrite: false,
    });
    this.oxyPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.78), oxyMat);
    this.oxyPlane.visible = false;
    this.leftRig.add(this.oxyPlane);

    // Right Hand 1: Damaru Hourglass Hand Drum
    const damaruMat = createIllustratedSpriteMaterial(globals, loadArtTexture('fp_damaru'), {
      warmBoost: 0.42,
      goldRim: 0.72,
      depthWrite: false,
    });
    this.damaruPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), damaruMat);
    this.rightRig.add(this.damaruPlane);

    // Right Hand 2: Bronze Phurba wrapped in 5-color cords + mini talisman (TAL-06)
    const phurbaMat = createIllustratedSpriteMaterial(globals, loadArtTexture('fp_phurba'), {
      warmBoost: 0.42,
      goldRim: 0.78,
      depthWrite: false,
    });
    this.phurbaPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.82), phurbaMat);
    this.phurbaPlane.visible = false;
    this.rightRig.add(this.phurbaPlane);

    // Right Hand 3: Dharani Warding Strip (TAL-02)
    const stripMat = createIllustratedSpriteMaterial(globals, loadArtTexture('fp_talisman'), {
      warmBoost: 0.4,
      goldRim: 0.7,
      depthWrite: false,
    });
    this.stripPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), stripMat);
    this.stripPlane.visible = false;
    this.rightRig.add(this.stripPlane);

    // Right Hand 4: Wenba Blue Mask
    const maskMat = createIllustratedSpriteMaterial(globals, loadArtTexture('mask_wenba'), {
      warmBoost: 0.4,
      goldRim: 0.65,
      depthWrite: false,
    });
    this.maskPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.58), maskMat);
    this.maskPlane.position.set(0.02, 0.05, 0);
    this.maskPlane.visible = false;
    this.rightRig.add(this.maskPlane);
  }

  public triggerDamaruAnimation(): void {
    this.damaruSwing = 1.0;
  }

  public triggerPhurbaAnimation(): void {
    this.phurbaThrust = 1.0;
  }

  public triggerOxygenAnimation(): void {
    this.oxyRaiseTimer = 1.45;
  }

  public resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    // Adapt horizontal spread smoothly for narrow vs ultrawide viewports
    const spread = Math.max(0.38, Math.min(0.56, aspect * 0.34));
    this.leftRig.position.x = -spread;
    this.rightRig.position.x = spread;
  }

  public update(
    dt: number,
    _steppedTime12: number,
    isMoving: boolean,
    inventory: InventoryState,
    rightItem: RightHandItem
  ): void {
    this.swayPhase += dt * (isMoving ? 6.8 : 1.6);
    const swayX = Math.cos(this.swayPhase * 0.5) * (isMoving ? 0.022 : 0.006);
    const swayY = Math.sin(this.swayPhase) * (isMoving ? 0.018 : 0.008);

    const spread = Math.max(0.38, Math.min(0.56, this.camera.aspect * 0.34));

    // Left Hand: Oxygen raise overrides Butter Lamp momentarily
    if (this.oxyRaiseTimer > 0) {
      this.oxyRaiseTimer = Math.max(0, this.oxyRaiseTimer - dt);
      this.oxyPlane.visible = true;
      this.lampPlane.visible = false;
      this.flamePlane.visible = false;
      const lift = Math.sin(Math.min(1, this.oxyRaiseTimer / 1.45) * Math.PI);
      this.leftRig.position.set(-spread + lift * 0.16, -0.44 + lift * 0.24, -1.04);
      this.leftRig.rotation.z = -lift * 0.08;
    } else {
      this.oxyPlane.visible = false;
      this.lampPlane.visible = inventory.hasLamp;
      this.flamePlane.visible = inventory.hasLamp && inventory.lampLit;
      this.flameMat.uniforms.uIntensity.value = inventory.lampLit ? 1.0 : 0.0;
      this.leftRig.position.set(-spread + swayX, -0.35 + swayY, -1.12);
      this.leftRig.rotation.z = Math.sin(this.swayPhase * 0.5) * 0.02;
    }

    // Right Hand Item Visibility
    this.damaruPlane.visible = rightItem === 'damaru' && inventory.hasDamaru;
    this.phurbaPlane.visible = rightItem === 'phurba' && inventory.phurbaHeld > 0;
    this.stripPlane.visible = rightItem === 'talisman' && inventory.dharaniStrips > 0;
    this.maskPlane.visible = rightItem === 'mask' && inventory.hasWenbaMask && !inventory.wearingMask;

    // Tactile Ritual Strike & Thrust Animations
    if (this.damaruSwing > 0) {
      this.damaruSwing = Math.max(0, this.damaruSwing - dt * 2.5);
      const twist = Math.sin(this.damaruSwing * Math.PI * 5.0) * 0.34 * this.damaruSwing;
      this.damaruPlane.rotation.z = twist;
      this.rightRig.position.set(
        spread - this.damaruSwing * 0.10 - swayX,
        -0.31 + this.damaruSwing * 0.11 - swayY,
        -1.06
      );
    } else if (this.phurbaThrust > 0) {
      this.phurbaThrust = Math.max(0, this.phurbaThrust - dt * 3.2);
      const stab = Math.sin(this.phurbaThrust * Math.PI);
      this.phurbaPlane.rotation.z = stab * 0.18;
      this.rightRig.position.set(
        spread - stab * 0.16 - swayX,
        -0.34 + stab * 0.06 - swayY,
        -1.12 + stab * 0.15
      );
    } else {
      this.damaruPlane.rotation.z = 0;
      this.phurbaPlane.rotation.z = 0;
      this.rightRig.position.set(spread - swayX, -0.35 - swayY, -1.12);
    }
  }
}
