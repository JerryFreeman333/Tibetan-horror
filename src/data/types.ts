import * as THREE from 'three';

export type ActId = 0 | 1 | 2 | 3 | 4 | 5;
export type EnvironmentState = 'SnowCamp' | 'DryCave' | 'DarkRiver' | 'RedTemple' | 'OperaCourt' | 'BrightCliff' | 'SummitPalace';
export type OperaBeatPhase = 'DrumMove' | 'Warn' | 'CymbalFreeze' | 'Muted';
export type RightHandItem = 'none' | 'damaru' | 'phurba' | 'talisman' | 'mask';

export interface ElevationZone {
  minX: number; maxX: number; minZ: number; maxZ: number; minEntryY?: number;
  getFloorY: (x: number, z: number) => number;
}
export interface AABBCollider {
  minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number;
  isLowDoorHeader?: boolean; enabled?: boolean; id?: string;
}
export interface Interactable {
  id: string; mesh: THREE.Object3D; label: string; subLabel?: string; range?: number; enabled: boolean;
  getWorldPos?: () => THREE.Vector3; getPrompt?: () => string | null; onInteract: () => void;
}
export interface MantraGlyphDef {
  id: string; code: string; name: string; phonetic: string; meaning: string; act: ActId; note: string;
  strokes: Array<Array<[number, number]>>;
}
export interface InventoryState {
  hasLamp: boolean; lampLit: boolean; oxygenCharges: number; maxOxygenCharges: number;
  hasDamaru: boolean; phurbaHeld: number; phurbaOwned: number; dharaniStrips: number; khorloSeals: number;
  hasSungwa: boolean; sungwaBurned: boolean; hasWenbaMask: boolean; wearingMask: boolean;
  hasDeerMask: boolean; hasBuffaloMask: boolean; hasRedMask: boolean; tashiSeals: number;
  droppedRelicsForTrueEnding: boolean;
}
export interface PhysiologyState {
  bloodOxygen: number; avidyaThreat: number; isHoldingBreath: boolean; breathHoldTime: number;
  maskWearTime: number; overexposureFlash: number; sungwaSmokeTimer: number; paleScrollFactor: number; stiffFreezeFactor: number;
}
export interface DamaruWaveState {
  origin: THREE.Vector3; radius: number; active: boolean; intensity: number; timer: number;
}
export interface LevelContext {
  scene: THREE.Scene; camera: THREE.PerspectiveCamera; inventory: InventoryState; physiology: PhysiologyState; damaruWave: DamaruWaveState;
  addCollider: (c: AABBCollider) => void; addElevationZone: (zone: ElevationZone) => void;
  addInteractable: (it: Interactable) => void; removeInteractable: (id: string) => void;
  sayLine: (voId: string, delaySec?: number) => void; saySequence: (voIds: string[], gapSec?: number) => void;
  setObjective: (text: string) => void; showNote: (noteId: string) => void; unlockNote: (noteId: string) => void; unlockMantra: (mantraId: string) => void;
  startMantraTracing: (mantraId: string, onSuccess: () => void, onAbort?: () => void) => void;
  triggerDamaruWave: (origin: THREE.Vector3) => void; triggerSungwaOrDie: (deathReason: string) => boolean;
  transitionToAct: (act: ActId, whiteFlash?: boolean) => void; triggerEnding: (ending: 'A' | 'B') => void;
  setEnvironmentAudio: (env: EnvironmentState) => void; setOperaBeatAudio: (phase: OperaBeatPhase) => void;
  getPlayerPosition: () => THREE.Vector3; getPlayerForward: () => THREE.Vector3;
  isPlayerCrouching: () => boolean; isPlayerMoving: () => boolean; getPlayerTurnSpeed: () => number;
  setPlayerPosition: (x: number, y: number, z: number, yaw?: number) => void;
  setPlayerStiff: (factor: number) => void; addScreenShake: (amount: number) => void;
  playSound: (event: string, intensity?: number) => void;
  getRightHandItem: () => RightHandItem; setRightHandItem: (item: RightHandItem) => void;
  registerDamaruListener: (cb: (origin: THREE.Vector3) => void) => void;
  registerDropRelicsListener: (cb: () => void) => void;
  registerTalismanActionListener: (cb: (kind: 'strip' | 'khorlo') => boolean) => void;
}
export interface ActModule {
  id: ActId; name: string; subtitle: string;
  build: (ctx: LevelContext) => void;
  update: (dt: number, elapsed: number, steppedTime12: number, steppedTime10: number) => void;
  dispose: () => void;
}
