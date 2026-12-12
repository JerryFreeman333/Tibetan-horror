import * as THREE from 'three';
import { AABBCollider, ElevationZone } from '../data/types';
export type { ElevationZone } from '../data/types';

const MAX_STEP_UP = 0.42;
const MAX_SUBSTEP = 0.12;

export class FirstPersonController {
  public position = new THREE.Vector3(0, 0, 0);
  public yaw = 0;
  public pitch = 0;
  public crouching = false;
  public holdingBreath = false;
  public isMoving = false;
  public turnSpeed = 0;
  public stiffFactor = 0; // 0 = normal, 1 = Ending A frozen spine
  public speedMultiplier = 1.0;

  private keys = new Set<string>();
  private pointerLocked = false;
  private isDraggingFallback = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private currentEyeHeight = 1.66;
  private stepTimer = 0;
  private bobPhase = 0;
  private shakeIntensity = 0;
  private colliders: AABBCollider[] = [];
  private elevationZones: ElevationZone[] = [];
  private baseFloorY = 0;
  private onStepSound: () => void;

  private readonly STAND_HEIGHT = 1.66;
  private readonly CROUCH_HEIGHT = 0.92; // Fits cleanly under 1.15m Tibetan Low Door!
  private readonly PLAYER_RADIUS = 0.36;

  constructor(private camera: THREE.PerspectiveCamera, private domElement: HTMLElement, onStepSound: () => void) {
    this.onStepSound = onStepSound;
    this.bindEvents();
  }

  private bindEvents(): void {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code === 'KeyC' || e.code === 'ControlLeft' || e.code === 'ControlRight') {
        this.crouching = true;
      }
      if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.holdingBreath = true;
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'KeyC' || e.code === 'ControlLeft' || e.code === 'ControlRight') {
        // Only uncrouch if overhead ceiling permits
        if (this.canStandUp()) {
          this.crouching = false;
        }
      }
      if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.holdingBreath = false;
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.pointerLocked && !this.isDraggingFallback) return;
      const damp = 1.0 - this.stiffFactor * 0.94;
      const sens = 0.0021 * damp;
      const movX = this.pointerLocked ? e.movementX : (e.clientX - this.lastDragX);
      const movY = this.pointerLocked ? e.movementY : (e.clientY - this.lastDragY);
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      const dx = movX * sens;
      const dy = movY * sens;
      this.yaw -= dx;
      this.pitch = Math.max(-1.38, Math.min(1.38, this.pitch - dy));
      this.turnSpeed = Math.min(10, Math.abs(dx) * 60 + Math.abs(dy) * 60);
    });

    this.domElement.addEventListener('mousedown', (e) => {
      if (e.button === 0 && !this.pointerLocked) {
        this.isDraggingFallback = true;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
      }
    });

    window.addEventListener('mouseup', () => {
      this.isDraggingFallback = false;
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.domElement;
    });
  }

  public isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  public lockPointer(): void {
    try {
      const res = this.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch {
      // Fallback drag-to-look remains seamlessly active
    }
  }

  public unlockPointer(): void {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  public clearKeys(): void {
    this.keys.clear();
    this.holdingBreath = false;
  }

  public resetWorldGeometry(): void {
    this.colliders = [];
    this.elevationZones = [];
    this.baseFloorY = 0;
  }

  public addCollider(c: AABBCollider): void {
    if (c.enabled === undefined) c.enabled = true;
    this.colliders.push(c);
  }

  public addElevationZone(z: ElevationZone): void {
    this.elevationZones.push(z);
  }

  public setBaseFloorY(y: number): void {
    this.baseFloorY = y;
  }

  public teleport(x: number, y: number, z: number, yaw = 0, pitch = 0): void {
    this.position.set(x, y, z);
    this.yaw = yaw;
    this.pitch = pitch;
    this.crouching = false;
    this.stiffFactor = 0;
    this.currentEyeHeight = this.STAND_HEIGHT;
    this.applyCamera(0);
  }

  public addShake(amount: number): void {
    this.shakeIntensity = Math.min(0.45, this.shakeIntensity + amount);
  }

  public getForward(): THREE.Vector3 {
    const fwd = new THREE.Vector3(0, 0, -1);
    fwd.applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
    return fwd.normalize();
  }

  public getColliders(): readonly Readonly<AABBCollider>[] {
    return this.colliders;
  }

  public getElevationZones(): readonly Readonly<ElevationZone>[] {
    return this.elevationZones;
  }

  public getPlayerRadius(): number {
    return this.PLAYER_RADIUS;
  }

  public canStandUp(): boolean {
    const { x, y, z } = this.position;
    return !this.collidesAt(x, y, z, this.STAND_HEIGHT);
  }

  public collidesAt(x: number, y: number, z: number, height = this.crouching ? this.CROUCH_HEIGHT : this.STAND_HEIGHT): boolean {
    const r = this.PLAYER_RADIUS;
    const feetY = y + 0.14;
    const headY = y + height + 0.08;
    for (const c of this.colliders) {
      if (c.enabled === false) continue;
      if (
        x + r > c.minX &&
        x - r < c.maxX &&
        z + r > c.minZ &&
        z - r < c.maxZ &&
        headY > c.minY &&
        feetY < c.maxY
      ) {
        return true;
      }
    }
    return false;
  }

  public computeFloorY(x: number, z: number): number {
    let bestY = -Infinity;
    for (const zone of this.elevationZones) {
      if (zone.minEntryY !== undefined && this.position.y < zone.minEntryY) continue;
      if (x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ) {
        bestY = Math.max(bestY, zone.getFloorY(x, z));
      }
    }
    return bestY === -Infinity ? this.baseFloorY : bestY;
  }

  private tryStep(x: number, z: number): void {
    const floor = this.computeFloorY(x, z);
    const delta = floor - this.position.y;
    if (delta > MAX_STEP_UP) return;
    const height = this.crouching ? this.CROUCH_HEIGHT : this.STAND_HEIGHT;
    if (this.collidesAt(x, Math.min(this.position.y, floor), z, height + Math.abs(delta))) return;
    this.position.set(x, floor, z);
  }

  public moveHorizontal(dx: number, dz: number): void {
    const count = Math.ceil(Math.hypot(dx, dz) / MAX_SUBSTEP);
    for (let step = 0; step < count; step++) {
      if (dx) this.tryStep(this.position.x + dx / count, this.position.z);
      if (dz) this.tryStep(this.position.x, this.position.z + dz / count);
    }
  }

  public update(dt: number, active: boolean): void {
    this.turnSpeed = Math.max(0, this.turnSpeed - dt * 18);

    // Auto-uncrouch when player released C and cleared low door lintel
    if (
      this.crouching &&
      !this.keys.has('KeyC') &&
      !this.keys.has('ControlLeft') &&
      !this.keys.has('ControlRight') &&
      this.canStandUp()
    ) {
      this.crouching = false;
    }

    const targetHeight = this.crouching ? this.CROUCH_HEIGHT : this.STAND_HEIGHT;
    this.currentEyeHeight += (targetHeight - this.currentEyeHeight) * Math.min(1, dt * 11);

    this.isMoving = false;
    if (active) {
      let forwardInput = 0;
      let rightInput = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forwardInput += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forwardInput -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) rightInput += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) rightInput -= 1;

      // Keyboard fallback look (Q/E? No, keep mouse primary, optional J/L not used)
      if (forwardInput !== 0 || rightInput !== 0) {
        const len = Math.hypot(forwardInput, rightInput);
        forwardInput /= len;
        rightInput /= len;

        const baseSpeed = this.crouching ? 2.15 : 3.75;
        const speed = baseSpeed * this.speedMultiplier * (1.0 - this.stiffFactor * 0.85);

        const sinY = Math.sin(this.yaw);
        const cosY = Math.cos(this.yaw);
        const vx = (-sinY * forwardInput + cosY * rightInput) * speed * dt;
        const vz = (-cosY * forwardInput - sinY * rightInput) * speed * dt;

        this.moveHorizontal(vx, vz);

        this.isMoving = true;
        this.bobPhase += dt * (this.crouching ? 5.5 : 8.5);
        this.stepTimer += dt * (this.crouching ? 0.65 : 1.0);
        if (this.stepTimer >= 0.46) {
          this.stepTimer = 0;
          this.onStepSound();
        }
      } else {
        this.tryStep(this.position.x, this.position.z);
      }
    }

    this.applyCamera(dt);
  }

  private applyCamera(dt: number): void {
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 0.8);
    const yawShake = (Math.random() - 0.5) * this.shakeIntensity;
    const pitchShake = (Math.random() - 0.5) * this.shakeIntensity;
    const bobY = this.isMoving ? Math.sin(this.bobPhase) * (this.crouching ? 0.025 : 0.042) : Math.sin(performance.now() * 0.002) * 0.008;
    let eye = this.currentEyeHeight + bobY + pitchShake * 0.08;
    const { x, y, z } = this.position;
    const radius = this.PLAYER_RADIUS;
    const near = this.camera.near;
    const halfHeight = near * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const clearance = Math.min(radius - 0.04, Math.hypot(near, halfHeight, halfHeight * this.camera.aspect));
    for (const box of this.colliders) {
      if (box.enabled === false || box.minY < y + this.CROUCH_HEIGHT || box.minY > y + eye + clearance) continue;
      if (x + radius > box.minX && x - radius < box.maxX && z + radius > box.minZ && z - radius < box.maxZ) {
        eye = box.minY - y - clearance;
        this.currentEyeHeight = Math.min(this.currentEyeHeight, eye);
      }
    }
    this.camera.position.set(
      this.position.x + yawShake * 0.12,
      this.position.y + eye,
      this.position.z
    );
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw + yawShake * 0.13;
    this.camera.rotation.x = this.pitch + pitchShake * 0.18;
    this.camera.rotation.z = yawShake * 0.15 + (this.isMoving ? Math.cos(this.bobPhase * 0.5) * 0.012 : 0);
  }
}
