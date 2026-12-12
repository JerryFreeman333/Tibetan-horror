import * as THREE from 'three'; import { AABBCollider, ElevationZone } from '../data/types';
export type { ElevationZone } from '../data/types';
const MAX_STEP_UP = 0.42; const MAX_SUBSTEP = 0.12; const CELL_SIZE = 2; const gridCell = (coordinate: number) => Math.floor(coordinate / CELL_SIZE);
const crouchKey = (code: string) => code === 'KeyC' || code === 'ControlLeft' || code === 'ControlRight'; const breathKey = (code: string) => code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight';
const DYNAMIC_IDS = new Set(['patrol', 'cave_rolangs', 'wrathful_deity', 'wardrobe_rolangs']);
export class FirstPersonController {
  public position = new THREE.Vector3(); public yaw = 0; public pitch = 0; public crouching = false; public holdingBreath = false; public isMoving = false; public turnSpeed = 0; public stiffFactor = 0; public speedMultiplier = 1;
  private keys = new Set<string>(); private pointerLocked = false; private isDraggingFallback = false; private lastDragX = 0; private lastDragY = 0; private currentEyeHeight = 1.66; private stepTimer = 0; private bobPhase = 0;
  private shakeIntensity = 0; private colliders: AABBCollider[] = []; private dynamicColliders: AABBCollider[] = []; private grid = new Map<number, AABBCollider[]>(); private elevationZones: ElevationZone[] = [];
  private baseFloorY = 0; private tmpFwd = new THREE.Vector3(); private tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ'); private readonly STAND_HEIGHT = 1.66; private readonly CROUCH_HEIGHT = 0.92; private readonly PLAYER_RADIUS = 0.36;
  constructor(private camera: THREE.PerspectiveCamera, private domElement: HTMLElement, private onStepSound: () => void) {
    window.addEventListener('keydown', (e) => { this.keys.add(e.code); if (crouchKey(e.code)) this.crouching = true; if (breathKey(e.code)) this.holdingBreath = true; });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); if (crouchKey(e.code) && this.canStandUp()) this.crouching = false; if (breathKey(e.code)) this.holdingBreath = false; });
    window.addEventListener('mousemove', (e) => { if (!this.pointerLocked && !this.isDraggingFallback) return; const sens = 0.0021 * (1 - this.stiffFactor * 0.94);
      const dx = (this.pointerLocked ? e.movementX : e.clientX - this.lastDragX) * sens; const dy = (this.pointerLocked ? e.movementY : e.clientY - this.lastDragY) * sens; this.lastDragX = e.clientX; this.lastDragY = e.clientY;
      this.yaw -= dx; this.pitch = Math.max(-1.38, Math.min(1.38, this.pitch - dy)); this.turnSpeed = Math.min(10, (Math.abs(dx) + Math.abs(dy)) * 60); });
    this.domElement.addEventListener('mousedown', (e) => { if (e.button === 0 && !this.pointerLocked) { this.isDraggingFallback = true; this.lastDragX = e.clientX; this.lastDragY = e.clientY; } });
    window.addEventListener('mouseup', () => { this.isDraggingFallback = false; }); document.addEventListener('pointerlockchange', () => { this.pointerLocked = document.pointerLockElement === this.domElement; }); }
  public isPointerLocked(): boolean { return this.pointerLocked; }
  public lockPointer(): void { try { (this.domElement.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {}); } catch { /* drag fallback */ } }
  public unlockPointer(): void { if (document.pointerLockElement) document.exitPointerLock(); }
  public clearKeys(): void { this.keys.clear(); this.holdingBreath = false; }
  public setBaseFloorY(y: number): void { this.baseFloorY = y; }
  public addShake(amount: number): void { this.shakeIntensity = Math.min(0.45, this.shakeIntensity + amount); }
  public getColliders(): readonly Readonly<AABBCollider>[] { return this.colliders; }
  public getElevationZones(): readonly Readonly<ElevationZone>[] { return this.elevationZones; }
  public getPlayerRadius(): number { return this.PLAYER_RADIUS; }
  public addElevationZone(z: ElevationZone): void { this.elevationZones.push(z); }
  public resetWorldGeometry(): void { this.colliders = []; this.dynamicColliders = []; this.grid.clear(); this.elevationZones = []; this.baseFloorY = 0; }
  private cellKey(cx: number, cz: number): number { return ((cx + 512) << 11) | (cz + 512); }
  public addCollider(c: AABBCollider): void {
    if (c.enabled === undefined) c.enabled = true; this.colliders.push(c); if (c.id && DYNAMIC_IDS.has(c.id)) { this.dynamicColliders.push(c); return; }
    const x0 = gridCell(c.minX), x1 = gridCell(c.maxX), z0 = gridCell(c.minZ), z1 = gridCell(c.maxZ);
    for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) { const k = this.cellKey(gx, gz); let list = this.grid.get(k); if (!list) { list = []; this.grid.set(k, list); } list.push(c); } }
  public teleport(x: number, y: number, z: number, yaw = 0, pitch = 0): void {
    this.position.set(x, y, z); this.yaw = yaw; this.pitch = pitch; this.crouching = false; this.stiffFactor = 0; this.currentEyeHeight = this.STAND_HEIGHT; this.applyCamera(0); }
  public getForward(): THREE.Vector3 { this.tmpEuler.set(this.pitch, this.yaw, 0, 'YXZ'); return this.tmpFwd.set(0, 0, -1).applyEuler(this.tmpEuler).normalize(); }
  public canStandUp(): boolean { return !this.collidesAt(this.position.x, this.position.y, this.position.z, this.STAND_HEIGHT); }
  private hitsList(list: readonly AABBCollider[], x: number, z: number, feetY: number, headY: number): boolean {
    const r = this.PLAYER_RADIUS;
    for (let i = 0; i < list.length; i++) { const c = list[i]; if (c.enabled !== false && x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ && headY > c.minY && feetY < c.maxY) return true; } return false; }
  public collidesAt(x: number, y: number, z: number, height = this.crouching ? this.CROUCH_HEIGHT : this.STAND_HEIGHT): boolean {
    const r = this.PLAYER_RADIUS, feetY = y + 0.14, headY = y + height + 0.08; if (this.dynamicColliders.length && this.hitsList(this.dynamicColliders, x, z, feetY, headY)) return true;
    const x0 = gridCell(x-r), x1 = gridCell(x+r), z0 = gridCell(z-r), z1 = gridCell(z+r);
    for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) { const list = this.grid.get(this.cellKey(gx, gz)); if (list && this.hitsList(list, x, z, feetY, headY)) return true; } return false; }
  public computeFloorY(x: number, z: number): number {
    let bestY = -Infinity;
    for (let i = 0; i < this.elevationZones.length; i++) {
      const zone = this.elevationZones[i]; if (zone.minEntryY !== undefined && this.position.y < zone.minEntryY) continue;
      if (x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ) bestY = Math.max(bestY, zone.getFloorY(x, z)); }
    return bestY === -Infinity ? this.baseFloorY : bestY; }
  private tryStep(x: number, z: number): void {
    const floor = this.computeFloorY(x, z), delta = floor - this.position.y; if (delta > MAX_STEP_UP) return; const height = this.crouching ? this.CROUCH_HEIGHT : this.STAND_HEIGHT;
    if (this.collidesAt(x, Math.min(this.position.y, floor), z, height + Math.abs(delta))) return; this.position.set(x, floor, z); }
  public moveHorizontal(dx: number, dz: number): void {
    const count = Math.ceil(Math.hypot(dx, dz) / MAX_SUBSTEP);
    for (let step = 0; step < count; step++) { if (dx) this.tryStep(this.position.x + dx / count, this.position.z); if (dz) this.tryStep(this.position.x, this.position.z + dz / count); } }
  public update(dt: number, active: boolean): void {
    this.turnSpeed = Math.max(0, this.turnSpeed - dt * 18); if (this.crouching && !this.keys.has('KeyC') && !this.keys.has('ControlLeft') && !this.keys.has('ControlRight') && this.canStandUp()) { this.crouching = false; }
    const targetHeight = this.crouching ? this.CROUCH_HEIGHT : this.STAND_HEIGHT; this.currentEyeHeight += (targetHeight - this.currentEyeHeight) * Math.min(1, dt * 11); this.isMoving = false;
    if (active) {
      let fwd = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
      let rgt = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
      if (fwd !== 0 || rgt !== 0) {
        const len = Math.hypot(fwd, rgt); fwd /= len; rgt /= len; const speed = (this.crouching ? 2.15 : 3.75) * this.speedMultiplier * (1 - this.stiffFactor * 0.85); const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
        this.moveHorizontal((-s * fwd + c * rgt) * speed * dt, (-c * fwd - s * rgt) * speed * dt); this.isMoving = true; this.bobPhase += dt * (this.crouching ? 5.5 : 8.5); this.stepTimer += dt * (this.crouching ? 0.65 : 1);
        if (this.stepTimer >= 0.46) { this.stepTimer = 0; this.onStepSound(); }
      } else { this.tryStep(this.position.x, this.position.z); } }
    this.applyCamera(dt); }
  private applyCamera(dt: number): void {
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 0.8); const yawShake = (Math.random() - 0.5) * this.shakeIntensity; const pitchShake = (Math.random() - 0.5) * this.shakeIntensity;
    const bobY = this.isMoving ? Math.sin(this.bobPhase) * (this.crouching ? 0.025 : 0.042) : Math.sin(performance.now() * 0.002) * 0.008; let eye = this.currentEyeHeight + bobY + pitchShake * 0.08;
    const { x, y, z } = this.position, r = this.PLAYER_RADIUS, near = this.camera.near; const hh = near * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const clearance = Math.min(r - 0.04, Math.hypot(near, hh, hh * this.camera.aspect)); const x0 = gridCell(x-r), x1 = gridCell(x+r), z0 = gridCell(z-r), z1 = gridCell(z+r);
    for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
      const list = this.grid.get(this.cellKey(gx, gz)); if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const box = list[i]; if (box.enabled === false || box.minY < y + this.CROUCH_HEIGHT || box.minY > y + eye + clearance) continue;
        if (x + r > box.minX && x - r < box.maxX && z + r > box.minZ && z - r < box.maxZ) { eye = box.minY - y - clearance; this.currentEyeHeight = Math.min(this.currentEyeHeight, eye); } }
    }
    this.camera.position.set(x + yawShake * 0.12, y + eye, z); this.camera.rotation.set(this.pitch + pitchShake * 0.18, this.yaw + yawShake * 0.13, yawShake * 0.15 + (this.isMoving ? Math.cos(this.bobPhase * 0.5) * 0.012 : 0), 'YXZ'); }
}
