import * as THREE from 'three';
import {
  ActId,
  ActModule,
  DamaruWaveState,
  EnvironmentState,
  Interactable,
  InventoryState,
  LevelContext,
  OperaBeatPhase,
  PhysiologyState,
  RightHandItem,
} from './data/types';
import { READABLE_NOTES, VO_LINES } from './data/narrative';
import { createGlobalUniforms } from './shaders/celMaterial';
import { ChituPostProcessor } from './shaders/postProcess';
import { preloadCoreTextures, setTextureAnisotropy } from './textures/assetLibrary';
import { TibetanSoundscape } from './audio/soundscape';
import { FirstPersonController } from './engine/playerController';
import { FirstPersonViewmodels } from './engine/viewmodels';
import { MantraTracingMinigame } from './engine/tracingMinigame';
import { PattraCodexUI } from './engine/codexUI';
import { createAct0Prologue } from './levels/act0Prologue';
import { createAct1CaveAndRiver } from './levels/act1CaveAndRiver';
import { createAct2RedTemple } from './levels/act2RedTemple';
import { createAct3OperaStage } from './levels/act3OperaStage';
import { createAct4BrightCliff } from './levels/act4BrightCliff';
import { createAct5SummitPalace } from './levels/act5SummitPalace';

class ChituWumingGame {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private globals = createGlobalUniforms();
  private post: ChituPostProcessor;
  private sound = new TibetanSoundscape();
  private controller: FirstPersonController;
  private viewmodels: FirstPersonViewmodels;
  private tracing: MantraTracingMinigame;
  private codex: PattraCodexUI;

  private currentAct: ActModule | null = null;
  private currentActId: ActId = 0;
  private interactables: Interactable[] = [];
  private activeInteractable: Interactable | null = null;
  private damaruListeners: Array<(origin: THREE.Vector3) => void> = [];
  private dropRelicsListeners: Array<() => void> = [];
  private talismanListeners: Array<(kind: 'strip' | 'khorlo') => boolean> = [];

  private rightHandItem: RightHandItem = 'none';
  private operaWarnActive = false;
  private mode: 'title' | 'playing' | 'paused' | 'codex' | 'note' | 'tracing' | 'dead' | 'ending' = 'title';

  // Core Game State
  private inventory: InventoryState = this.createFreshInventory();
  private physiology: PhysiologyState = this.createFreshPhysiology();
  private damaruWave: DamaruWaveState = {
    origin: new THREE.Vector3(),
    radius: 0,
    active: false,
    intensity: 0,
    timer: 0,
  };

  // Dialogue queue & Bark cooldowns
  private voQueue: Array<{ id: string; waitBefore: number }> = [];
  private voTimer = 0;
  private barkCooldowns = new Map<string, number>();
  private lastLowOxyBark = -999;
  private lastCritOxyBark = -999;

  // DOM Elements
  private reticleEl = document.getElementById('reticle')!;
  private interactPromptEl = document.getElementById('interact-prompt')!;
  private interactTextEl = document.getElementById('interact-text')!;
  private actBannerEl = document.getElementById('act-banner')!;
  private actBannerSubEl = document.getElementById('act-banner-sub')!;
  private actBannerTitleEl = document.getElementById('act-banner-title')!;
  private objectiveWrapEl = document.getElementById('objective-whisper')!;
  private objectiveTextEl = document.getElementById('objective-text')!;
  private codexHintEl = document.getElementById('hud-codex-hint')!;
  private actionToastEl = document.getElementById('action-toast')!;
  private objectiveFadeTimer = 0;
  private actionToastTimer = 0;
  private subBoxEl = document.getElementById('subtitle-box')!;
  private subSpeakerEl = document.getElementById('subtitle-speaker')!;
  private subTextEl = document.getElementById('subtitle-text')!;
  private titleEl = document.getElementById('title-screen')!;
  private pauseEl = document.getElementById('pause-overlay')!;
  private noteModalEl = document.getElementById('note-modal')!;
  private noteTitleEl = document.getElementById('note-title')!;
  private noteBodyEl = document.getElementById('note-body')!;
  private deathEl = document.getElementById('death-screen')!;
  private deathReasonEl = document.getElementById('death-reason')!;
  private endingEl = document.getElementById('ending-screen')!;

  private lastFrameTime = performance.now();
  private elapsedTime = 0;
  private maskLerp = 0;

  constructor() {
    this.canvas = document.getElementById('gl-canvas') as HTMLCanvasElement;
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    setTextureAnisotropy(this.renderer.capabilities.getMaxAnisotropy());
    preloadCoreTextures();

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.08, 220);

    this.post = new ChituPostProcessor(
      this.renderer,
      Math.floor(window.innerWidth * dpr),
      Math.floor(window.innerHeight * dpr)
    );

    this.controller = new FirstPersonController(this.camera, this.canvas, () => {
      this.sound.play('step', this.controller.crouching ? 0.45 : 0.85);
    });
    this.viewmodels = new FirstPersonViewmodels(this.globals, window.innerWidth / window.innerHeight);
    this.tracing = new MantraTracingMinigame((ev, intensity) => this.sound.play(ev, intensity));
    this.codex = new PattraCodexUI(
      () => ({
        act: this.currentActId,
        inventory: this.inventory,
        physiology: this.physiology,
      }),
      (act) => this.startAct(act, false),
      (oxy) => {
        this.physiology.bloodOxygen = oxy;
      },
      () => {
        if (this.mode === 'codex') {
          this.mode = 'playing';
          this.controller.lockPointer();
        }
      }
    );

    this.bindUIEvents();
    this.bindGameplayKeys();
    window.addEventListener('resize', () => this.onResize());

    // Render subtle background scene on Title Screen
    this.loadActInternal(2, false, true);

    // Expose inspection hook for debugging & QA
    (window as unknown as Record<string, unknown>).__CHITU__ = {
      startAct: (id: ActId) => this.startAct(id, false),
      setOxygen: (v: number) => {
        this.physiology.bloodOxygen = v;
      },
      openCodex: () => this.openCodex(),
      getState: () => ({
        act: this.currentActId,
        mode: this.mode,
        oxygen: Math.round(this.physiology.bloodOxygen),
        avidya: Math.round(this.physiology.avidyaThreat),
        inventory: { ...this.inventory },
      }),
    };

    requestAnimationFrame((t) => this.loop(t));
  }

  private createFreshInventory(): InventoryState {
    return {
      hasLamp: false,
      lampLit: false,
      oxygenCharges: 6,
      maxOxygenCharges: 6,
      hasDamaru: false,
      phurbaHeld: 0,
      phurbaOwned: 0,
      dharaniStrips: 0,
      khorloSeals: 0,
      hasSungwa: false,
      sungwaBurned: false,
      hasWenbaMask: false,
      wearingMask: false,
      hasDeerMask: false,
      hasBuffaloMask: false,
      hasRedMask: false,
      tashiSeals: 0,
      droppedRelicsForTrueEnding: false,
    };
  }

  private createFreshPhysiology(): PhysiologyState {
    return {
      bloodOxygen: 92,
      avidyaThreat: 0,
      isHoldingBreath: false,
      breathHoldTime: 0,
      maskWearTime: 0,
      overexposureFlash: 0,
      sungwaSmokeTimer: 0,
      paleScrollFactor: 0,
      stiffFreezeFactor: 0,
    };
  }

  private bindUIEvents(): void {
    document.getElementById('btn-start-game')!.addEventListener('click', () => {
      this.sound.unlock();
      this.inventory = this.createFreshInventory();
      this.startAct(0, false);
    });

    const actDrawer = document.getElementById('act-drawer')!;
    const controlsDrawer = document.getElementById('controls-drawer')!;

    document.getElementById('btn-select-act')!.addEventListener('click', () => {
      controlsDrawer.classList.add('hidden');
      actDrawer.classList.toggle('hidden');
    });
    document.getElementById('btn-close-drawer')!.addEventListener('click', () => {
      actDrawer.classList.add('hidden');
    });
    document.getElementById('btn-open-controls')!.addEventListener('click', () => {
      actDrawer.classList.add('hidden');
      controlsDrawer.classList.toggle('hidden');
    });
    document.getElementById('btn-close-controls')!.addEventListener('click', () => {
      controlsDrawer.classList.add('hidden');
    });

    document.querySelectorAll('.chapter-row').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sound.unlock();
        actDrawer.classList.add('hidden');
        const actId = Number((btn as HTMLElement).dataset.act) as ActId;
        this.hydrateInventoryForAct(actId);
        this.startAct(actId, actId === 4);
      });
    });

    this.codexHintEl.addEventListener('click', () => {
      if (this.mode === 'playing') this.openCodex();
    });

    document.getElementById('btn-resume')!.addEventListener('click', () => {
      this.pauseEl.classList.add('hidden');
      this.mode = 'playing';
      this.controller.lockPointer();
    });

    document.getElementById('btn-open-codex')!.addEventListener('click', () => {
      this.pauseEl.classList.add('hidden');
      this.openCodex();
    });

    document.getElementById('btn-pause-title')!.addEventListener('click', () => {
      this.returnToTitle();
    });

    document.getElementById('note-close')!.addEventListener('click', () => {
      this.closeNoteModal();
    });

    document.getElementById('btn-respawn')!.addEventListener('click', () => {
      this.deathEl.classList.add('hidden');
      this.startAct(this.currentActId, false);
    });

    document.getElementById('btn-replay-act5')!.addEventListener('click', () => {
      this.endingEl.classList.add('hidden');
      this.hydrateInventoryForAct(5);
      this.startAct(5, false);
    });

    document.getElementById('btn-back-title')!.addEventListener('click', () => {
      this.returnToTitle();
    });

    // Click canvas to lock pointer while playing
    this.canvas.addEventListener('click', () => {
      if (this.mode === 'playing' && !this.controller.isPointerLocked()) {
        this.sound.unlock();
        this.controller.lockPointer();
      }
    });

    // Right click strikes Damaru hand drum!
    window.addEventListener('contextmenu', (e) => {
      if (this.mode === 'playing') {
        e.preventDefault();
        this.useDamaru();
      }
    });

    // Detect pointer unlock -> show gentle pause card unless in codex/tracing/note/ending
    document.addEventListener('pointerlockchange', () => {
      if (!this.controller.isPointerLocked() && this.mode === 'playing') {
        this.mode = 'paused';
        this.controller.clearKeys();
        this.pauseEl.classList.remove('hidden');
      }
    });
  }

  private bindGameplayKeys(): void {
    window.addEventListener('keydown', (e) => {
      if (this.mode === 'note') {
        if (e.code === 'KeyE' || e.code === 'Escape') this.closeNoteModal();
        return;
      }
      if (this.mode === 'codex') {
        if (e.code === 'KeyJ' || e.code === 'Tab' || e.code === 'Escape') {
          e.preventDefault();
          this.codex.close();
        }
        return;
      }
      if (this.mode === 'paused') {
        if (e.code === 'Escape') {
          this.pauseEl.classList.add('hidden');
          this.mode = 'playing';
          this.controller.lockPointer();
          return;
        }
        if (e.code === 'KeyJ' || e.code === 'Tab') {
          e.preventDefault();
          this.pauseEl.classList.add('hidden');
          this.openCodex();
        }
        return;
      }
      if (this.mode !== 'playing') return;

      if (e.code === 'Escape' && !this.controller.isPointerLocked()) {
        this.mode = 'paused';
        this.controller.clearKeys();
        this.pauseEl.classList.remove('hidden');
        return;
      }

      if (e.code === 'KeyJ' || e.code === 'Tab') {
        e.preventDefault();
        this.openCodex();
        return;
      }

      if (e.code === 'KeyE') {
        if (this.activeInteractable) {
          this.activeInteractable.onInteract();
        }
      } else if (e.code === 'KeyL') {
        if (this.inventory.hasLamp) {
          this.inventory.lampLit = !this.inventory.lampLit;
          this.sound.play('lamp_toggle', 0.9);
          this.showActionToast(this.inventory.lampLit ? '酥油灯已燃亮' : '酥油灯已吹灭');
        }
      } else if (e.code === 'KeyF') {
        this.useOxygen();
      } else if (e.code === 'KeyR') {
        this.useDamaru();
      } else if (e.code === 'KeyQ') {
        if (this.rightHandItem === 'phurba' && this.inventory.hasDamaru) {
          this.rightHandItem = 'damaru';
          this.showActionToast('手持 · 达玛鲁双面手鼓');
        } else if (this.inventory.phurbaHeld > 0) {
          this.rightHandItem = 'phurba';
          this.showActionToast(`手持 · 青铜金刚橛 (${this.inventory.phurbaHeld}/${this.inventory.phurbaOwned})`);
        } else if (this.inventory.dharaniStrips > 0) {
          this.rightHandItem = 'talisman';
          this.showActionToast(`手持 · 驱邪咒条 ×${this.inventory.dharaniStrips}`);
        }
      } else if (e.code === 'KeyT') {
        if (this.inventory.dharaniStrips > 0) {
          this.rightHandItem = 'talisman';
          for (const cb of this.talismanListeners) {
            if (cb('strip')) break;
          }
        }
      } else if (e.code === 'KeyK') {
        if (this.inventory.khorloSeals > 0) {
          for (const cb of this.talismanListeners) {
            if (cb('khorlo')) break;
          }
        }
      } else if (e.code === 'KeyM') {
        if (this.inventory.hasWenbaMask) {
          this.inventory.wearingMask = !this.inventory.wearingMask;
          this.sound.setWearingMask(this.inventory.wearingMask);
          this.sound.play('pickup', 0.7);
          this.showActionToast(this.inventory.wearingMask ? '已佩戴 · 温巴蓝面具' : '已摘下 · 温巴蓝面具');
        }
      } else if (e.code === 'KeyG') {
        for (const cb of this.dropRelicsListeners) cb();
      }
    });
  }

  private hydrateInventoryForAct(actId: ActId): void {
    this.inventory = this.createFreshInventory();
    if (actId >= 1) {
      this.inventory.oxygenCharges = 6;
    }
    if (actId >= 2) {
      this.inventory.hasLamp = true;
      this.inventory.lampLit = true;
      this.inventory.phurbaOwned = 2;
      this.inventory.phurbaHeld = 2;
      this.inventory.dharaniStrips = 2;
      this.inventory.hasSungwa = true;
    }
    if (actId >= 3) {
      this.inventory.hasDamaru = true;
    }
    if (actId >= 4) {
      this.inventory.hasWenbaMask = true;
      this.inventory.hasSungwa = true;
      this.inventory.sungwaBurned = false;
    }
    if (actId === 5) {
      this.inventory.oxygenCharges = 0;
    }
  }

  public startAct(actId: ActId, whiteFlash: boolean): void {
    this.titleEl.classList.add('hidden');
    this.pauseEl.classList.add('hidden');
    this.deathEl.classList.add('hidden');
    this.endingEl.classList.add('hidden');
    this.noteModalEl.classList.add('hidden');
    this.codex.close();
    this.tracing.abort();

    this.reticleEl.classList.remove('hidden');
    this.objectiveWrapEl.classList.remove('hidden');
    this.codexHintEl.classList.remove('hidden');

    this.mode = 'playing';
    this.loadActInternal(actId, whiteFlash, false);
    this.controller.lockPointer();
  }

  private loadActInternal(actId: ActId, whiteFlash: boolean, isTitlePreview: boolean): void {
    if (this.currentAct) {
      this.currentAct.dispose();
      this.currentAct = null;
    }
    this.currentActId = actId;
    this.interactables = [];
    this.activeInteractable = null;
    this.damaruListeners = [];
    this.dropRelicsListeners = [];
    this.talismanListeners = [];
    this.voQueue = [];
    this.voTimer = 0;
    this.subBoxEl.classList.add('hidden');
    this.operaWarnActive = false;
    this.controller.resetWorldGeometry();

    this.physiology = this.createFreshPhysiology();
    if (whiteFlash) {
      this.physiology.overexposureFlash = 1.0;
    }
    this.inventory.wearingMask = false;
    this.sound.setWearingMask(false);

    if (this.inventory.hasDamaru) this.rightHandItem = 'damaru';
    else if (this.inventory.phurbaHeld > 0) this.rightHandItem = 'phurba';
    else this.rightHandItem = 'none';

    const factories: Record<ActId, () => ActModule> = {
      0: () => createAct0Prologue(this.globals),
      1: () => createAct1CaveAndRiver(this.globals),
      2: () => createAct2RedTemple(this.globals),
      3: () => createAct3OperaStage(this.globals, (z) => this.controller.addElevationZone(z)),
      4: () => createAct4BrightCliff(this.globals, (z) => this.controller.addElevationZone(z)),
      5: () => createAct5SummitPalace(this.globals),
    };

    const act = factories[actId]();
    this.currentAct = act;
    act.build(this.createLevelContext());

    if (!isTitlePreview) {
      this.showActBanner(act.subtitle, act.name);
    }
  }

  private createLevelContext(): LevelContext {
    return {
      scene: this.scene,
      camera: this.camera,
      inventory: this.inventory,
      physiology: this.physiology,
      damaruWave: this.damaruWave,
      addCollider: (c) => this.controller.addCollider(c),
      addElevationZone: (zone) => this.controller.addElevationZone(zone),
      addInteractable: (it) => this.interactables.push(it),
      removeInteractable: (id) => {
        this.interactables = this.interactables.filter((x) => x.id !== id);
      },
      sayLine: (voId, delaySec = 0) => {
        if (!VO_LINES[voId]) return;
        this.voQueue = [{ id: voId, waitBefore: delaySec }];
        this.voTimer = 0;
      },
      saySequence: (voIds, gapSec = 0.35) => {
        this.voQueue = voIds
          .filter((id) => Boolean(VO_LINES[id]))
          .map((id, idx) => ({ id, waitBefore: idx === 0 ? 0.1 : gapSec }));
        this.voTimer = 0;
      },
      setObjective: (text) => {
        this.objectiveTextEl.textContent = text;
        this.objectiveWrapEl.classList.remove('faded');
        this.objectiveFadeTimer = 6.5;
      },
      showNote: (noteId) => this.openNoteModal(noteId),
      unlockNote: (noteId) => this.codex.unlockNote(noteId),
      unlockMantra: (mantraId) => this.codex.unlockMantra(mantraId),
      startMantraTracing: (mantraId, onSuccess, onAbort) => {
        this.mode = 'tracing';
        this.controller.unlockPointer();
        this.controller.clearKeys();
        this.tracing.start(
          mantraId,
          () => {
            this.mode = 'playing';
            this.controller.lockPointer();
            onSuccess();
          },
          () => {
            this.mode = 'playing';
            this.controller.lockPointer();
            onAbort?.();
          }
        );
      },
      triggerDamaruWave: (origin) => this.triggerDamaruWave(origin),
      triggerSungwaOrDie: (reason) => this.triggerSungwaOrDie(reason),
      transitionToAct: (nextAct, whiteFlash = false) => {
        this.startAct(nextAct, whiteFlash);
      },
      triggerEnding: (ending) => this.showEndingScreen(ending),
      setEnvironmentAudio: (env: EnvironmentState) => this.sound.setEnvironment(env),
      setOperaBeatAudio: (phase: OperaBeatPhase) => {
        this.operaWarnActive = phase === 'Warn' || phase === 'CymbalFreeze';
        this.sound.setOperaBeat(phase);
      },
      getPlayerPosition: () => this.controller.position,
      getPlayerForward: () => this.controller.getForward(),
      isPlayerCrouching: () => this.controller.crouching,
      isPlayerMoving: () => this.controller.isMoving,
      getPlayerTurnSpeed: () => this.controller.turnSpeed,
      setPlayerPosition: (x, y, z, yaw = 0) => this.controller.teleport(x, y, z, yaw, 0),
      setPlayerStiff: (factor) => {
        this.controller.stiffFactor = factor;
      },
      addScreenShake: (amt) => this.controller.addShake(amt),
      playSound: (ev, intensity) => this.sound.play(ev, intensity),
      getRightHandItem: () => this.rightHandItem,
      setRightHandItem: (item) => {
        this.rightHandItem = item;
      },
      registerDamaruListener: (cb) => this.damaruListeners.push(cb),
      registerDropRelicsListener: (cb) => this.dropRelicsListeners.push(cb),
      registerTalismanActionListener: (cb) => this.talismanListeners.push(cb),
    };
  }

  private useOxygen(): void {
    if (this.inventory.oxygenCharges <= 0) {
      this.sound.play('oxygen_empty');
      this.triggerBark('VO_LIN_SYS_OXY_EMPTY', 25);
      return;
    }
    this.inventory.oxygenCharges -= 1;
    this.physiology.bloodOxygen = Math.min(98, this.physiology.bloodOxygen + 48);
    this.physiology.avidyaThreat = Math.max(0, this.physiology.avidyaThreat - 35);
    this.viewmodels.triggerOxygenAnimation();
    this.sound.play('oxygen_inhale', 1.0);
    this.triggerBark('VO_LIN_SYS_OXY_RECOVER', 35);
  }

  private useDamaru(): void {
    if (!this.inventory.hasDamaru) return;
    this.rightHandItem = 'damaru';
    this.viewmodels.triggerDamaruAnimation();
    this.sound.play('damaru', 1.0);
    const origin = this.controller.position.clone().add(new THREE.Vector3(0, 1.3, 0));
    this.triggerDamaruWave(origin);
    for (const cb of this.damaruListeners) cb(origin);
  }

  private triggerDamaruWave(origin: THREE.Vector3): void {
    this.damaruWave.origin.copy(origin);
    this.damaruWave.radius = 0.2;
    this.damaruWave.active = true;
    this.damaruWave.intensity = 1.0;
    this.damaruWave.timer = 3.8;
  }

  private triggerSungwaOrDie(deathReason: string): boolean {
    // TAL-05 松瓦护身咒包：自动自燃抵消一次致命无明冲击，伴随 4 秒手绘浓黑烟与剧烈呛咳！
    if (this.inventory.hasSungwa && !this.inventory.sungwaBurned) {
      this.inventory.sungwaBurned = true;
      this.physiology.sungwaSmokeTimer = 4.0;
      this.physiology.avidyaThreat = 28;
      this.physiology.bloodOxygen = Math.max(36, this.physiology.bloodOxygen);
      this.sound.play('sungwa_burn', 1.0);
      this.controller.addShake(0.35);
      this.voQueue = [{ id: 'VO_LIN_ITEM_SUNGWA_BURN', waitBefore: 0.05 }];
      this.voTimer = 0;
      return true;
    }

    // Fatal Avidya overwhelm
    this.mode = 'dead';
    this.controller.unlockPointer();
    this.controller.clearKeys();
    this.deathReasonEl.textContent = deathReason;
    this.deathEl.classList.remove('hidden');
    this.sound.play('kangling', 1.0);
    return false;
  }

  private openCodex(): void {
    this.mode = 'codex';
    this.controller.unlockPointer();
    this.controller.clearKeys();
    this.codex.open();
  }

  private openNoteModal(noteId: string): void {
    const n = READABLE_NOTES[noteId];
    if (!n) return;
    this.mode = 'note';
    this.controller.unlockPointer();
    this.controller.clearKeys();
    this.noteTitleEl.textContent = n.title;
    this.noteBodyEl.textContent = n.body;
    this.noteModalEl.classList.remove('hidden');
  }

  private closeNoteModal(): void {
    this.noteModalEl.classList.add('hidden');
    this.mode = 'playing';
    this.controller.lockPointer();
  }

  private showActBanner(sub: string, title: string): void {
    this.actBannerEl.classList.add('hidden');
    void this.actBannerEl.offsetWidth;
    this.actBannerSubEl.textContent = sub;
    this.actBannerTitleEl.textContent = title;
    this.actBannerEl.classList.remove('hidden');
  }

  private showEndingScreen(ending: 'A' | 'B'): void {
    this.mode = 'ending';
    this.controller.unlockPointer();
    this.controller.clearKeys();
    const tag = document.getElementById('ending-tag')!;
    const title = document.getElementById('ending-title')!;
    const quote = document.getElementById('ending-quote')!;
    const summary = document.getElementById('ending-summary')!;

    if (ending === 'A') {
      tag.textContent = '执念结局 A · 循环未断';
      title.textContent = '《赤土守夜人》';
      quote.textContent = '“畏死而生障，镇魔者终成魔。象萨城第四十九日，永无日落。”';
      summary.textContent =
        '你顺从了恐惧的本能，再度以金刚橛与符咒将巨影拖回地底。顾怀安化作干尸随风散去，暴雪重新封锁象萨。你的颈椎与脊梁悄然僵冷——从今日起，换你守在第四十九日。';
    } else {
      tag.textContent = '破妄真结局 B · 中阴明光';
      title.textContent = '《无明尽处》';
      quote.textContent = '“凡所有相，皆是心造。既见净光，各归其途。”';
      summary.textContent =
        '你放下一切物理封印与符咒，迎面直视由全城执念凝结的愤怒威猛相，以三声平稳达玛鲁送灵。巨影化作漫天温暖金砂，顾怀安摘下碎裂面具失声痛哭，送别阳光尽头挥手的少女小满。浓重重彩褪为扎达白描长卷，枯井深处传来三百年后第一声清澈流水叮咚。';
    }
    this.endingEl.classList.remove('hidden');
  }

  private returnToTitle(): void {
    this.mode = 'title';
    this.controller.unlockPointer();
    this.pauseEl.classList.add('hidden');
    this.deathEl.classList.add('hidden');
    this.endingEl.classList.add('hidden');
    this.reticleEl.classList.add('hidden');
    this.objectiveWrapEl.classList.add('hidden');
    this.codexHintEl.classList.add('hidden');
    this.actionToastEl.classList.add('hidden');
    this.subBoxEl.classList.add('hidden');
    this.titleEl.classList.remove('hidden');
    this.loadActInternal(2, false, true);
  }

  private triggerBark(voId: string, cooldownSec: number): void {
    const last = this.barkCooldowns.get(voId) ?? -999;
    if (this.elapsedTime - last < cooldownSec) return;
    if (this.voQueue.length > 0) return; // Never interrupt main story dialogue
    this.barkCooldowns.set(voId, this.elapsedTime);
    this.voQueue.push({ id: voId, waitBefore: 0 });
    this.voTimer = 0;
  }

  private updateDialogue(dt: number): void {
    if (this.voQueue.length === 0) {
      this.subBoxEl.classList.add('hidden');
      return;
    }
    const head = this.voQueue[0];
    const line = VO_LINES[head.id];
    if (!line) {
      this.voQueue.shift();
      return;
    }
    this.voTimer += dt;
    if (this.voTimer < head.waitBefore) {
      this.subBoxEl.classList.add('hidden');
      return;
    }
    this.subBoxEl.classList.remove('hidden');
    this.subSpeakerEl.textContent = `${line.speaker} · [${line.fx}]`;
    this.subSpeakerEl.className = line.speaker === '顾怀安' ? 'subtitle-speaker gha' : 'subtitle-speaker';
    this.subTextEl.textContent = line.text;

    if (this.voTimer >= head.waitBefore + line.durationSec) {
      this.voQueue.shift();
      this.voTimer = 0;
    }
  }

  private updatePhysiology(dt: number): void {
    const isPlayingOrTracing = this.mode === 'playing' || this.mode === 'tracing';
    if (!isPlayingOrTracing) return;

    this.physiology.isHoldingBreath = this.controller.holdingBreath;

    // 1. Blood Oxygen Dynamics (Dual-track physiological-cognitive paradox!)
    let o2Delta = 0;
    if (this.controller.holdingBreath) {
      o2Delta -= 8.2; // Holding breath dives into Critical Hypoxia (45%-25%) quickly!
      this.physiology.breathHoldTime += dt;
    } else {
      this.physiology.breathHoldTime = Math.max(0, this.physiology.breathHoldTime - dt * 2);
      if (this.mode === 'tracing') {
        o2Delta -= 2.4; // Risk/reward tension during live cinnabar tracing!
      } else if (this.inventory.wearingMask) {
        o2Delta -= 3.1; // 2.0x suffocation drain wearing Wenba Blue Mask (~25s critical, ~40s severe)
        this.physiology.maskWearTime += dt;
      } else {
        this.physiology.maskWearTime = 0;
        const indoors = this.currentActId === 1 || this.currentActId === 2;
        if (indoors && this.inventory.hasLamp && this.inventory.lampLit) {
          o2Delta -= 0.75; // Butter lamp burns indoor oxygen gently!
        } else {
          o2Delta += 2.6; // Normal highland recovery when unmasked / lamp off / outdoor
        }
      }
    }

    this.physiology.bloodOxygen = Math.max(6, Math.min(100, this.physiology.bloodOxygen + o2Delta * dt));

    // Zero-HUD Barks when crossing hypoxia thresholds
    if (this.physiology.bloodOxygen < 45 && this.physiology.bloodOxygen >= 25 && this.elapsedTime - this.lastLowOxyBark > 45) {
      this.lastLowOxyBark = this.elapsedTime;
      this.triggerBark('VO_LIN_SYS_OXY_LOW_01', 45);
    } else if (this.physiology.bloodOxygen < 22 && this.elapsedTime - this.lastCritOxyBark > 45) {
      this.lastCritOxyBark = this.elapsedTime;
      this.triggerBark('VO_LIN_SYS_OXY_CRIT_01', 45);
    }

    // 2. Avidya Threat natural decay
    this.physiology.avidyaThreat = Math.max(0, this.physiology.avidyaThreat - dt * 14);

    // 3. Overexposure White Flash (2.0s decay when entering Act 4 Noon Cliff)
    if (this.physiology.overexposureFlash > 0) {
      this.physiology.overexposureFlash = Math.max(0, this.physiology.overexposureFlash - dt * 0.52);
    }

    // 4. TAL-05 Sungwa Auto-Burn 4-second Black Smoke decay
    if (this.physiology.sungwaSmokeTimer > 0) {
      this.physiology.sungwaSmokeTimer = Math.max(0, this.physiology.sungwaSmokeTimer - dt);
    }

    // 5. Damaru 3D Expanding Spherical Soundwave
    if (this.damaruWave.active) {
      this.damaruWave.radius += dt * 11.5;
      this.damaruWave.timer -= dt;
      this.damaruWave.intensity = Math.max(0, Math.min(1, this.damaruWave.timer / 1.4));
      if (this.damaruWave.timer <= 0) {
        this.damaruWave.active = false;
        this.damaruWave.intensity = 0;
      }
    }
  }

  private updateInteractableFocus(): void {
    if (this.mode !== 'playing') {
      this.interactPromptEl.classList.add('hidden');
      this.reticleEl.classList.remove('can-interact');
      this.activeInteractable = null;
      return;
    }

    const camPos = this.camera.position;
    const camFwd = this.controller.getForward();
    const tmpPos = new THREE.Vector3();

    let best: Interactable | null = null;
    let bestScore = -Infinity;
    let bestPrompt = '';

    for (const it of this.interactables) {
      if (!it.enabled) continue;
      if (it.getWorldPos) tmpPos.copy(it.getWorldPos());
      else it.mesh.getWorldPosition(tmpPos);

      const toObj = tmpPos.clone().sub(camPos);
      const dist = toObj.length();
      const maxRange = it.range ?? 3.0;
      if (dist > maxRange) continue;

      const dot = toObj.normalize().dot(camFwd);
      if (dot < 0.68) continue;

      const prompt = it.getPrompt ? it.getPrompt() : `按 E · ${it.label}`;
      if (!prompt) continue;

      const score = dot * 2.0 - dist * 0.25;
      if (score > bestScore) {
        bestScore = score;
        best = it;
        bestPrompt = prompt;
      }
    }

    this.activeInteractable = best;
    if (best) {
      this.reticleEl.classList.add('can-interact');
      this.interactTextEl.textContent = bestPrompt;
      this.interactPromptEl.classList.remove('hidden');
    } else {
      this.reticleEl.classList.remove('can-interact');
      this.interactPromptEl.classList.add('hidden');
    }
  }

  private showActionToast(msg: string): void {
    this.actionToastEl.textContent = msg;
    this.actionToastEl.classList.remove('hidden');
    this.actionToastTimer = 2.2;
  }

  private updateEphemeralUI(dt: number): void {
    if (this.objectiveFadeTimer > 0) {
      this.objectiveFadeTimer -= dt;
      if (this.objectiveFadeTimer <= 0) {
        this.objectiveWrapEl.classList.add('faded');
      }
    }
    if (this.actionToastTimer > 0) {
      this.actionToastTimer -= dt;
      if (this.actionToastTimer <= 0) {
        this.actionToastEl.classList.add('hidden');
      }
    }
  }

  private onResize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.viewmodels.resize(w / h);
    this.renderer.setSize(w, h);
    this.post.resize(Math.floor(w * dpr), Math.floor(h * dpr));
  }

  private loop(now: number): void {
    requestAnimationFrame((t) => this.loop(t));
    const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    this.elapsedTime += dt;

    // Stepped-Frame Uncanny Clocks (Visual Bible Pillar #3: 60 FPS Player vs 10–12 FPS Supernatural Entities!)
    const steppedTime12 = Math.floor(this.elapsedTime * 12) / 12;
    const steppedTime10 = Math.floor(this.elapsedTime * 10) / 10;

    if (this.mode === 'title') {
      // Gentle museum gallery camera admiring the illuminated Red Temple mural hall!
      this.camera.position.set(Math.sin(this.elapsedTime * 0.14) * 2.8, 2.35, 4.6 + Math.cos(this.elapsedTime * 0.14) * 1.4);
      this.camera.lookAt(1.8, 2.7, -3.5);
      // Keep Title Screen warm, bright, and museum-crisp (high oxygen ochre + golden altar glow)
      this.globals.uBloodOxygen.value = 78;
    } else {
      this.controller.update(dt, this.mode === 'playing');
      this.updatePhysiology(dt);
      this.updateDialogue(dt);
      this.updateInteractableFocus();
      this.updateEphemeralUI(dt);

      if (this.mode === 'playing' || this.mode === 'tracing') {
        this.currentAct?.update(dt, this.elapsedTime, steppedTime12, steppedTime10);
      }
      if (this.mode === 'tracing') {
        this.tracing.update(dt, this.elapsedTime, this.physiology.bloodOxygen, () => {
          this.physiology.bloodOxygen = Math.max(6, this.physiology.bloodOxygen - 10);
        });
      }

      this.viewmodels.update(
        dt,
        steppedTime12,
        this.controller.isMoving && this.mode === 'playing',
        this.inventory,
        this.rightHandItem
      );

      this.sound.updateRTPC(
        dt,
        this.physiology.bloodOxygen,
        this.physiology.avidyaThreat,
        this.physiology.isHoldingBreath,
        this.physiology.paleScrollFactor
      );

      this.globals.uBloodOxygen.value = this.physiology.bloodOxygen;
      this.globals.uAvidyaThreat.value = this.physiology.avidyaThreat;
    }

    // Update shared GLSL uniforms
    this.globals.uTime.value = this.elapsedTime;
    this.globals.uSteppedTime12.value = steppedTime12;
    this.globals.uSteppedTime10.value = steppedTime10;
    this.globals.uLampPos.value.copy(this.camera.position).add(new THREE.Vector3(0, -0.25, 0));

    // Flickering warm brass butter lamp light (12 FPS organic flicker)
    const lampActive = this.mode === 'title' ? 0.9 : (this.inventory.hasLamp && this.inventory.lampLit ? 1.0 : 0.0);
    const lampFlicker = 0.88 + Math.sin(steppedTime12 * 18.0) * 0.12;
    this.globals.uLampIntensity.value = lampActive * 1.45 * lampFlicker;

    this.globals.uWaveOrigin.value.copy(this.damaruWave.origin);
    this.globals.uWaveRadius.value = this.damaruWave.radius;
    this.globals.uWaveIntensity.value = this.damaruWave.intensity;

    // Smoothly transition Wenba Blue Mask eyehole overlay
    const targetMask = this.inventory.wearingMask && this.mode === 'playing' ? 1.0 : 0.0;
    this.maskLerp += (targetMask - this.maskLerp) * Math.min(1, dt * 9);

    this.post.updateUniforms({
      time: this.elapsedTime,
      steppedTime12,
      bloodOxygen: this.globals.uBloodOxygen.value,
      avidyaThreat: this.globals.uAvidyaThreat.value,
      maskFactor: this.maskLerp,
      operaWarn: this.operaWarnActive ? 1.0 : 0.0,
      overexposure: this.physiology.overexposureFlash,
      sungwaSmoke: Math.min(1.0, this.physiology.sungwaSmokeTimer / 1.8),
      paleScroll: this.physiology.paleScrollFactor,
      camera: this.camera,
    });

    this.post.render(
      this.scene,
      this.camera,
      this.mode === 'title' ? undefined : this.viewmodels.scene,
      this.mode === 'title' ? undefined : this.viewmodels.camera
    );
  }
}

new ChituWumingGame();
