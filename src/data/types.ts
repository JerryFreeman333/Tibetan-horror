import * as THREE from 'three';

export type ActId = 0 | 1 | 2 | 3 | 4 | 5;

export type EnvironmentState =
  | 'SnowCamp'
  | 'DryCave'
  | 'DarkRiver'
  | 'RedTemple'
  | 'OperaCourt'
  | 'BrightCliff'
  | 'SummitPalace';

export type OperaBeatPhase = 'DrumMove' | 'Warn' | 'CymbalFreeze' | 'Muted';

export type RightHandItem = 'none' | 'damaru' | 'phurba' | 'talisman' | 'mask';

export interface ElevationZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minEntryY?: number;
  getFloorY: (x: number, z: number) => number;
}

export interface AABBCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  /** Optional tag for low doors (requires crouch to pass under) */
  isLowDoorHeader?: boolean;
  /** Disabled dynamically when gate/door opens */
  enabled?: boolean;
  id?: string;
}

export interface Interactable {
  id: string;
  mesh: THREE.Object3D;
  label: string;
  subLabel?: string;
  range?: number;
  enabled: boolean;
  /** Optional custom world position getter (if mesh is nested) */
  getWorldPos?: () => THREE.Vector3;
  /** Optional condition check returning dynamic prompt string or null to hide */
  getPrompt?: () => string | null;
  onInteract: () => void;
}

export interface MantraGlyphDef {
  id: string;
  code: string;
  name: string;
  phonetic: string;
  meaning: string;
  act: ActId;
  note: string;
  /** Normalized 0..1 polyline waypoints for tracing */
  strokes: Array<Array<[number, number]>>;
}

export interface InventoryState {
  hasLamp: boolean;
  lampLit: boolean;
  oxygenCharges: number;
  maxOxygenCharges: number;
  hasDamaru: boolean;
  phurbaHeld: number;      // Currently in hand/pack (max 2)
  phurbaOwned: number;     // Total discovered (max 2)
  dharaniStrips: number;   // TAL-02 驱邪镇煞咒条
  khorloSeals: number;     // TAL-03 降魔镇伏咒轮
  hasSungwa: boolean;      // TAL-05 松瓦护身咒包 (active passive)
  sungwaBurned: boolean;
  hasWenbaMask: boolean;   // 温巴蓝面具
  wearingMask: boolean;
  // Act 3 masks & Tashi seals
  hasDeerMask: boolean;
  hasBuffaloMask: boolean;
  hasRedMask: boolean;
  tashiSeals: number;      // TAL-07 扎西送灵麻布符 (0..3)
  // Act 5 dropped weapons flag
  droppedRelicsForTrueEnding: boolean;
}

export interface PhysiologyState {
  bloodOxygen: number;     // 0..100 (RTPC_BloodOxygen)
  avidyaThreat: number;    // 0..100 (RTPC_AvidyaThreat)
  isHoldingBreath: boolean;
  breathHoldTime: number;
  maskWearTime: number;
  overexposureFlash: number; // 0..1 (2s white blind on Act 4)
  sungwaSmokeTimer: number;  // 0..4s black 2D smoke after Sungwa auto-burn
  paleScrollFactor: number;  // 0..1 True ending fade to serene ink-wash scroll
  stiffFreezeFactor: number; // 0..1 Ending A spine stiffening
}

export interface DamaruWaveState {
  origin: THREE.Vector3;
  radius: number;
  active: boolean;
  intensity: number;
  timer: number;
}

export interface LevelContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  inventory: InventoryState;
  physiology: PhysiologyState;
  damaruWave: DamaruWaveState;
  addCollider: (c: AABBCollider) => void;
  addElevationZone: (zone: ElevationZone) => void;
  addInteractable: (it: Interactable) => void;
  removeInteractable: (id: string) => void;
  sayLine: (voId: string, delaySec?: number) => void;
  saySequence: (voIds: string[], gapSec?: number) => void;
  setObjective: (text: string) => void;
  showNote: (noteId: string) => void;
  unlockNote: (noteId: string) => void;
  unlockMantra: (mantraId: string) => void;
  startMantraTracing: (mantraId: string, onSuccess: () => void, onAbort?: () => void) => void;
  triggerDamaruWave: (origin: THREE.Vector3) => void;
  triggerSungwaOrDie: (deathReason: string) => boolean; // returns true if Sungwa saved player
  transitionToAct: (act: ActId, whiteFlash?: boolean) => void;
  triggerEnding: (ending: 'A' | 'B') => void;
  setEnvironmentAudio: (env: EnvironmentState) => void;
  setOperaBeatAudio: (phase: OperaBeatPhase) => void;
  getPlayerPosition: () => THREE.Vector3;
  getPlayerForward: () => THREE.Vector3;
  isPlayerCrouching: () => boolean;
  isPlayerMoving: () => boolean;
  getPlayerTurnSpeed: () => number;
  setPlayerPosition: (x: number, y: number, z: number, yaw?: number) => void;
  setPlayerStiff: (factor: number) => void;
  addScreenShake: (amount: number) => void;
  playSound: (event: string, intensity?: number) => void;
  getRightHandItem: () => RightHandItem;
  setRightHandItem: (item: RightHandItem) => void;
  registerDamaruListener: (cb: (origin: THREE.Vector3) => void) => void;
  registerDropRelicsListener: (cb: () => void) => void;
  registerTalismanActionListener: (cb: (kind: 'strip' | 'khorlo') => boolean) => void;
}

export interface ActModule {
  id: ActId;
  name: string;
  subtitle: string;
  build: (ctx: LevelContext) => void;
  update: (dt: number, elapsed: number, steppedTime12: number, steppedTime10: number) => void;
  dispose: () => void;
}
