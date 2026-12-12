import * as THREE from 'three'; import { ActId, ActModule, DamaruWaveState, EnvironmentState, Interactable, InventoryState, LevelContext, OperaBeatPhase, PhysiologyState, RightHandItem, } from './data/types';
import { READABLE_NOTES, VO_LINES } from './data/narrative'; import { createGlobalUniforms, GlobalShaderUniforms } from './shaders/celMaterial'; import { ChituPostProcessor } from './shaders/postProcess';
import { releaseUnusedTextures, setTextureAnisotropy } from './textures/assetLibrary'; import { TibetanSoundscape } from './audio/soundscape'; import { FirstPersonController } from './engine/playerController';
import { FirstPersonViewmodels } from './engine/viewmodels'; import { MantraTracingMinigame } from './engine/tracingMinigame'; import { PattraCodexUI } from './engine/codexUI'; const $ = (id: string) => document.getElementById(id)!;
const click = (id: string, callback: () => void) => $(id).addEventListener('click',callback); const hide = (...ids: string[]) => ids.forEach(id => $(id).classList.add('hidden'));
const show = (...ids: string[]) => ids.forEach(id => $(id).classList.remove('hidden')); type Mode = 'title' | 'playing' | 'paused' | 'codex' | 'note' | 'tracing' | 'dead' | 'ending';
function renderSize(): [number, number] {
  const width = Math.max(1, innerWidth), height = Math.max(1, innerHeight); const ratio = Math.min(devicePixelRatio || 1, 1, Math.sqrt(921600 / (width * height)));
  return [Math.max(1, Math.floor(width * ratio)), Math.max(1, Math.floor(height * ratio))]; }
const ACT_LOADERS: Record<ActId, (g: GlobalShaderUniforms, c: FirstPersonController) => Promise<ActModule>> = {
  0: (g) => import('./levels/act0Prologue').then((m) => m.createAct0Prologue(g)), 1: (g) => import('./levels/act1CaveAndRiver').then((m) => m.createAct1CaveAndRiver(g)),
  2: (g) => import('./levels/act2RedTemple').then((m) => m.createAct2RedTemple(g)), 3: (g, c) => import('./levels/act3OperaStage').then((m) => m.createAct3OperaStage(g, (z) => c.addElevationZone(z))),
  4: (g, c) => import('./levels/act4BrightCliff').then((m) => m.createAct4BrightCliff(g, (z) => c.addElevationZone(z))), 5: (g) => import('./levels/act5SummitPalace').then((m) => m.createAct5SummitPalace(g)), };
const ENDINGS = {
  A: ['执念结局 A · 循环未断', '《赤土守夜人》', '“畏死而生障，镇魔者终成魔。象萨城第四十九日，永无日落。”', '你顺从了恐惧的本能，再度以金刚橛与符咒将巨影拖回地底。顾怀安化作干尸随风散去，暴雪重新封锁象萨。你的颈椎与脊梁悄然僵冷——从今日起，换你守在第四十九日。'],
  B: ['破妄真结局 B · 中阴明光', '《无明尽处》', '“凡所有相，皆是心造。既见净光，各归其途。”', '你放下一切物理封印与符咒，迎面直视由全城执念凝结的愤怒威猛相，以三声平稳达玛鲁送灵。巨影化作漫天温暖金砂，顾怀安摘下碎裂面具失声痛哭，送别阳光尽头挥手的少女小满。浓重重彩褪为扎达白描长卷，枯井深处传来三百年后第一声清澈流水叮咚。'],
} as const;
class ChituWumingGame {
  private canvas = $('gl-canvas') as HTMLCanvasElement; private renderer: THREE.WebGLRenderer; private scene = new THREE.Scene(); private camera: THREE.PerspectiveCamera; private globals = createGlobalUniforms();
  private post: ChituPostProcessor; private sound = new TibetanSoundscape(); private controller: FirstPersonController; private viewmodels: FirstPersonViewmodels; private tracing: MantraTracingMinigame; private codex: PattraCodexUI;
  private currentAct: ActModule | null = null; private currentActId: ActId = 0; private loadSeq = 0; private interactables: Interactable[] = []; private activeInteractable: Interactable | null = null;
  private damaruListeners: Array<(o: THREE.Vector3) => void> = []; private dropRelicsListeners: Array<() => void> = []; private talismanListeners: Array<(k: 'strip' | 'khorlo') => boolean> = [];
  private rightHandItem: RightHandItem = 'none'; private operaWarnActive = false; private currentMode: Mode = 'title'; private fKeyHeld = false; private inhaleMinBurst = 0; private recovering = false; private lastHudO2 = -1;
  private lastHudPsi = -1; private lastHudInhale = false;
  private get mode() { return this.currentMode; }
  private set mode(next: Mode) {
    this.currentMode = next; const frozen = next !== 'playing' && next !== 'tracing'; $('vital-hud').classList.toggle('hidden', frozen); if (next !== 'playing') this.releaseOxygen();
    if (frozen) { this.sound.stopSpeech(); if (this.lastSubId) { this.lastSubId = ''; this.voTimer = 0; $('subtitle-box').classList.add('hidden'); } } }
  private inventory = this.freshInv(); private physiology = this.freshPhys(); private damaruWave: DamaruWaveState = { origin: new THREE.Vector3(), radius: 0, active: false, intensity: 0, timer: 0 };
  private voQueue: Array<{ id: string; waitBefore: number }> = []; private voTimer = 0; private barkCooldowns = new Map<string, number>(); private lastLowOxyBark = -999; private lastCritOxyBark = -999; private objectiveFadeTimer = 0;
  private actionToastTimer = 0; private lastFrameTime = performance.now(); private elapsedTime = 0; private maskLerp = 0; private titleAccum = 0; private renderDirty = true; private lastPrompt = ''; private lastSubId = '';
  private tmpPos = new THREE.Vector3(); private tmpDiff = new THREE.Vector3();
  constructor() {
    this.scene.matrixAutoUpdate = false; this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' }); const size = renderSize(); this.renderer.setSize(...size, false);
    setTextureAnisotropy(this.renderer.capabilities.getMaxAnisotropy()); this.camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.08, 220); this.post = new ChituPostProcessor(this.renderer, ...size);
    this.controller = new FirstPersonController(this.camera, this.canvas, () => this.sound.play('step', this.controller.crouching ? 0.45 : 0.85));
    this.viewmodels = new FirstPersonViewmodels(this.globals, window.innerWidth / window.innerHeight); this.tracing = new MantraTracingMinigame((ev, k) => this.sound.play(ev, k)); this.codex = new PattraCodexUI(
      () => ({ act: this.currentActId, inventory: this.inventory, physiology: this.physiology }), (act) => this.startAct(act, false), (oxy) => { this.physiology.bloodOxygen = oxy; this.renderDirty = true; },
      () => { if (this.mode === 'codex') { this.mode = 'playing'; this.controller.lockPointer(); } } );
    this.bindUI(); this.bindKeys(); window.addEventListener('resize', () => this.onResize()); void this.loadAct(2, false, true);
    (window as unknown as Record<string, unknown>).__CHITU__ = {
      startAct: (id: ActId) => { this.sound.unlock(); this.hydrateInv(id); this.startAct(id, false); },
      setOxygen: (v: number) => { this.physiology.bloodOxygen = v; this.renderDirty = true; },
      openCodex: () => this.openCodex(),
      getState: () => ({ act: this.currentActId, mode: this.mode, inhaling: this.physiology.isInhalingOxygen, oxygen: Math.round(this.physiology.bloodOxygen), avidya: Math.round(this.physiology.avidyaThreat), inventory: { ...this.inventory } }),
      getPerf: () => ({ calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles, geometries: this.renderer.info.memory.geometries, textures: this.renderer.info.memory.textures }), };
    requestAnimationFrame((t) => this.loop(t)); }
  private freshInv(): InventoryState {
    return {
      hasLamp: false, lampLit: false, oxygenPressure: 100, oxygenCharges: 6, maxOxygenCharges: 6, hasDamaru: false, phurbaHeld: 0, phurbaOwned: 0, dharaniStrips: 0, khorloSeals: 0, hasSungwa: false, sungwaBurned: false,
      hasWenbaMask: false, wearingMask: false, hasDeerMask: false, hasBuffaloMask: false, hasRedMask: false, tashiSeals: 0, droppedRelicsForTrueEnding: false, };
  }
  private freshPhys(): PhysiologyState {
    return { bloodOxygen: 92, avidyaThreat: 0, isHoldingBreath: false, isInhalingOxygen: false, breathHoldTime: 0, maskWearTime: 0, overexposureFlash: 0, sungwaSmokeTimer: 0, paleScrollFactor: 0, stiffFreezeFactor: 0 }; }
  private bindUI(): void {
    const actDr = $('act-drawer'), ctlDr = $('controls-drawer'); click('btn-start-game', () => { this.sound.unlock(); this.inventory = this.freshInv(); this.startAct(0, false); });
    click('btn-select-act', () => { ctlDr.classList.add('hidden'); actDr.classList.toggle('hidden'); }); click('btn-close-drawer', () => actDr.classList.add('hidden'));
    click('btn-open-controls', () => { actDr.classList.add('hidden'); ctlDr.classList.toggle('hidden'); }); click('btn-close-controls', () => ctlDr.classList.add('hidden'));
    document.querySelectorAll('.chapter-row').forEach((b) => b.addEventListener('click', () => { this.sound.unlock(); actDr.classList.add('hidden'); const id = Number((b as HTMLElement).dataset.act) as ActId;
      this.hydrateInv(id); this.startAct(id, id === 4); }));
    click('hud-codex-hint', () => { if (this.mode === 'playing') this.openCodex(); }); click('btn-resume', () => this.resume()); click('btn-open-codex', () => { hide('pause-overlay'); this.openCodex(); });
    click('btn-pause-title', () => this.returnToTitle()); click('btn-back-title', () => this.returnToTitle()); click('note-close', () => this.closeNote()); click('btn-respawn', () => this.startAct(this.currentActId, false));
    click('btn-replay-act5', () => { this.hydrateInv(5); this.startAct(5, false); });
    this.canvas.addEventListener('click', () => { if (this.mode === 'playing' && !this.controller.isPointerLocked()) { this.sound.unlock(); this.controller.lockPointer(); } });
    window.addEventListener('contextmenu', (e) => { if (this.mode === 'playing') { e.preventDefault(); this.useDamaru(); } });
    document.addEventListener('pointerlockchange', () => { if (!this.controller.isPointerLocked() && this.mode === 'playing') { this.pause(); } }); }
  private pause() { this.mode = 'paused'; this.controller.clearKeys(); show('pause-overlay'); this.renderDirty = true; }
  private resume() { hide('pause-overlay'); this.mode = 'playing'; this.controller.lockPointer(); }
  private bindKeys(): void {
    window.addEventListener('keyup', event => { if (event.code === 'KeyF') this.fKeyHeld = false; }); window.addEventListener('blur', () => this.releaseOxygen());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.releaseOxygen(); });
    window.addEventListener('keydown', (e) => { if (this.mode === 'note') { if (e.code === 'KeyE' || e.code === 'Escape') this.closeNote(); return; }
      if (this.mode === 'codex') { if (e.code === 'KeyJ' || e.code === 'Tab' || e.code === 'Escape') { e.preventDefault(); this.codex.close(); } return; }
      if (this.mode === 'paused') { if (e.code === 'Escape') this.resume(); else if (e.code === 'KeyJ' || e.code === 'Tab') { e.preventDefault(); $('pause-overlay').classList.add('hidden'); this.openCodex(); } return; }
      if (this.mode !== 'playing') return; if (e.code === 'Escape' && !this.controller.isPointerLocked()) return this.pause(); if (e.code === 'KeyJ' || e.code === 'Tab') { e.preventDefault(); this.openCodex(); return; }
      const inv = this.inventory;
      switch (e.code) {
        case 'KeyE': this.activeInteractable?.onInteract(); break;
        case 'KeyL': if (inv.hasLamp) { inv.lampLit = !inv.lampLit; this.sound.play('lamp_toggle', 0.9); this.toast(inv.lampLit ? '酥油灯已燃亮' : '酥油灯已吹灭'); } break;
        case 'KeyF':
          if (e.repeat) return; if (inv.oxygenPressure <= 0.2) return this.emptyOxygen(); this.fKeyHeld = true; this.inhaleMinBurst = 0.22; break;
        case 'KeyR': this.useDamaru(); break;
        case 'KeyQ':
          if (this.rightHandItem === 'phurba' && inv.hasDamaru) { this.rightHandItem = 'damaru'; this.toast('手持 · 达玛鲁双面手鼓'); }
          else if (inv.phurbaHeld > 0) { this.rightHandItem = 'phurba'; this.toast(`手持 · 青铜金刚橛 (${inv.phurbaHeld}/${inv.phurbaOwned})`); }
          else if (inv.dharaniStrips > 0) { this.rightHandItem = 'talisman'; this.toast(`手持 · 驱邪咒条 ×${inv.dharaniStrips}`); } break;
        case 'KeyT': if (inv.dharaniStrips > 0) { this.rightHandItem = 'talisman'; this.talismanListeners.some((cb) => cb('strip')); } break;
        case 'KeyK': if (inv.khorloSeals > 0) this.talismanListeners.some((cb) => cb('khorlo')); break;
        case 'KeyM': if (inv.hasWenbaMask) { inv.wearingMask = !inv.wearingMask; this.sound.setWearingMask(inv.wearingMask); this.sound.play('pickup', 0.7); this.toast(inv.wearingMask ? '已佩戴 · 温巴蓝面具' : '已摘下 · 温巴蓝面具'); } break;
        case 'KeyG': this.dropRelicsListeners.forEach((cb) => cb()); break; }
    });
  }
  private hydrateInv(id: ActId): void {
    const inv = (this.inventory = this.freshInv()); if (id >= 2) Object.assign(inv, { hasLamp: true, lampLit: true, phurbaOwned: 2, phurbaHeld: 2, dharaniStrips: 2, hasSungwa: true }); if (id >= 3) inv.hasDamaru = true;
    if (id >= 4) Object.assign(inv, { hasWenbaMask: true, hasSungwa: true, sungwaBurned: false }); if (id === 5) inv.oxygenPressure = inv.oxygenCharges = 0; }
  public startAct(id: ActId, whiteFlash: boolean): void {
    hide('title-screen', 'pause-overlay', 'death-screen', 'ending-screen', 'note-modal'); this.codex.close(); this.tracing.abort(); show('reticle', 'objective-whisper', 'hud-codex-hint'); this.mode = 'playing';
    void this.loadAct(id, whiteFlash, false); this.controller.lockPointer(); }
  private async loadAct(id: ActId, whiteFlash: boolean, isTitle: boolean): Promise<void> {
    const seq = ++this.loadSeq; const summit = id === 5 && this.currentActId === 4 && this.voQueue[0]?.id === 'VO_LIN_ACT4_04'; this.releaseOxygen(); this.sound.stopSpeech(); this.recovering = false;
    this.currentAct?.dispose(); this.currentAct = null; this.currentActId = id; if (id === 5) this.inventory.oxygenPressure = this.inventory.oxygenCharges = 0; this.interactables = []; this.activeInteractable = null;
    this.damaruListeners = []; this.dropRelicsListeners = []; this.talismanListeners = []; this.voQueue = []; this.voTimer = 0; this.lastSubId = ''; this.lastPrompt = ''; $('subtitle-box').classList.add('hidden');
    $('interact-prompt').classList.add('hidden'); $('reticle').classList.remove('can-interact'); this.operaWarnActive = false; this.controller.resetWorldGeometry(); this.physiology = this.freshPhys();
    if (whiteFlash) this.physiology.overexposureFlash = 1; this.inventory.wearingMask = false; this.sound.setWearingMask(false);
    this.rightHandItem = this.inventory.hasDamaru ? 'damaru' : this.inventory.phurbaHeld > 0 ? 'phurba' : 'none'; const act = await ACT_LOADERS[id](this.globals, this.controller); if (seq !== this.loadSeq) { act.dispose(); return; }
    this.currentAct = act; act.build(this.makeContext()); releaseUnusedTextures(this.scene, this.viewmodels.scene); if (summit) this.voQueue.unshift({id:'VO_LIN_ACT4_04', waitBefore:0}); this.renderDirty = true;
    if (!isTitle) { const el = $('act-banner'); el.classList.add('hidden'); void el.offsetWidth; $('act-banner-sub').textContent = act.subtitle; $('act-banner-title').textContent = act.name; el.classList.remove('hidden'); } }
  private makeContext(): LevelContext {
    return {
      scene: this.scene, camera: this.camera, inventory: this.inventory, physiology: this.physiology, damaruWave: this.damaruWave,
      addCollider: (c) => this.controller.addCollider(c), addElevationZone: (z) => this.controller.addElevationZone(z), addInteractable: (it) => this.interactables.push(it),
      removeInteractable: (id) => { this.interactables = this.interactables.filter((x) => x.id !== id); },
      sayLine: (id, waitBefore = 0) => { if (VO_LINES[id]) this.queueDialogue([id], 0, waitBefore); },
      saySequence: (ids, gap = 0.35) => this.queueDialogue(ids, gap),
      setObjective: (text) => { $('objective-text').textContent = text; $('objective-whisper').classList.remove('faded'); this.objectiveFadeTimer = 6.5; },
      showNote: (id) => this.openNote(id), unlockNote: (id) => this.codex.unlockNote(id), unlockMantra: (id) => this.codex.unlockMantra(id),
      startMantraTracing: (id, ok, abort) => { this.mode = 'tracing'; this.controller.unlockPointer(); this.controller.clearKeys();
        this.tracing.start(id, () => { this.mode = 'playing'; this.controller.lockPointer(); ok(); }, () => { this.mode = 'playing'; this.controller.lockPointer(); abort?.(); }); },
      triggerDamaruWave: origin => this.startWave(origin), triggerSungwaOrDie: (r) => this.sungwaOrDie(r), transitionToAct: (next, flash = false) => this.startAct(next, flash), triggerEnding: (end) => this.showEnding(end),
      setEnvironmentAudio: (env: EnvironmentState) => this.sound.setEnvironment(env),
      setOperaBeatAudio: (p: OperaBeatPhase) => { this.operaWarnActive = p === 'Warn' || p === 'CymbalFreeze'; this.sound.setOperaBeat(p); },
      getPlayerPosition: () => this.controller.position, getPlayerForward: () => this.controller.getForward(), isPlayerCrouching: () => this.controller.crouching, isPlayerMoving: () => this.controller.isMoving,
      getPlayerTurnSpeed: () => this.controller.turnSpeed, setPlayerPosition: (x, y, z, yaw = 0) => this.controller.teleport(x, y, z, yaw, 0),
      setPlayerStiff: (f) => { this.controller.stiffFactor = f; }, addScreenShake: (a) => this.controller.addShake(a),
      playSound: (ev, k) => this.sound.play(ev, k), getRightHandItem: () => this.rightHandItem, setRightHandItem: (it) => { this.rightHandItem = it; }, registerDamaruListener: (cb) => this.damaruListeners.push(cb),
      registerDropRelicsListener: (cb) => this.dropRelicsListeners.push(cb), registerTalismanActionListener: (cb) => this.talismanListeners.push(cb), };
  }
  private releaseOxygen() { this.fKeyHeld = this.physiology.isInhalingOxygen = false; this.inhaleMinBurst = 0; this.sound.setOxygenInhale(false, 0); }
  private emptyOxygen() { this.inventory.oxygenPressure = this.inventory.oxygenCharges = 0; this.releaseOxygen(); this.sound.play('oxygen_empty'); this.bark('VO_LIN_SYS_OXY_EMPTY', 25); }
  private updateVitals() {
    const { bloodOxygen, isInhalingOxygen } = this.physiology, pressure = this.inventory.oxygenPressure; const oxygen = Math.round(bloodOxygen), psi = Math.round(pressure * 2);
    if (psi !== this.lastHudPsi) {
      this.lastHudPsi = psi; $('oxy-needle').style.transform = `rotate(${psi * 1.25 - 125}deg)`; $('oxy-mpa').textContent = `${(pressure * 0.15).toFixed(1)} MPa`; $('oxy-pct').textContent = `${Math.round(pressure)}%`; }
    if (oxygen === this.lastHudO2 && isInhalingOxygen === this.lastHudInhale) return; const phase = oxygen > 45 ? 'ok' : oxygen < 25 ? 'sev' : 'crit', hud = $('vital-hud'); const classes = phase + (isInhalingOxygen ? ' inhaling' : '');
    if (hud.className !== classes) { hud.className = classes; $('spo2-state').textContent = isInhalingOxygen ? '吸氧中' : phase === 'ok' ? '平稳' : phase === 'crit' ? '黑唐卡临界' : '重度无明'; } this.lastHudInhale = isInhalingOxygen;
    if (oxygen !== this.lastHudO2) { this.lastHudO2 = oxygen; $('spo2-val').textContent = `${oxygen}%`; $('spo2-bar').setAttribute('aria-valuenow', String(oxygen)); $('spo2-fill').style.transform = `scaleX(${oxygen / 100})`; } }
  private startWave(origin: THREE.Vector3) { const wave = this.damaruWave; wave.origin.copy(origin); wave.radius = 0.2; wave.active = true; wave.intensity = 1; wave.timer = 3.8; }
  private useDamaru(): void {
    if (!this.inventory.hasDamaru) return; this.rightHandItem = 'damaru'; this.viewmodels.triggerDamaruAnimation(); this.sound.play('damaru', 1);
    const origin = this.tmpPos.copy(this.controller.position).setY(this.controller.position.y + 1.3); this.startWave(origin); for (const cb of this.damaruListeners) cb(origin); }
  private sungwaOrDie(reason: string): boolean {
    if (this.inventory.hasSungwa && !this.inventory.sungwaBurned) {
      this.inventory.sungwaBurned = true; this.physiology.sungwaSmokeTimer = 4; this.physiology.avidyaThreat = 28; this.physiology.bloodOxygen = Math.max(36, this.physiology.bloodOxygen);
      this.sound.play('sungwa_burn', 1); this.controller.addShake(0.35); this.queueDialogue(['VO_LIN_ITEM_SUNGWA_BURN'], 0, 0.05); return true; }
    this.mode = 'dead'; this.controller.unlockPointer(); this.controller.clearKeys(); $('death-reason').textContent = reason; $('death-screen').classList.remove('hidden'); this.sound.play('kangling', 1); this.renderDirty = true;
    return false; }
  private openCodex(): void { this.mode = 'codex'; this.controller.unlockPointer(); this.controller.clearKeys(); this.codex.open(); this.renderDirty = true; }
  private openNote(id: string): void {
    const n = READABLE_NOTES[id]; if (!n) return; this.mode = 'note'; this.controller.unlockPointer(); this.controller.clearKeys(); $('note-title').textContent = n.title; $('note-body').textContent = n.body;
    $('note-modal').classList.remove('hidden'); this.renderDirty = true; }
  private closeNote(): void { $('note-modal').classList.add('hidden'); this.mode = 'playing'; this.controller.lockPointer(); }
  private showEnding(end: 'A' | 'B'): void {
    this.mode = 'ending'; this.controller.unlockPointer(); this.controller.clearKeys(); const [tag, title, quote, summary] = ENDINGS[end]; $('ending-tag').textContent = tag; $('ending-title').textContent = title;
    $('ending-quote').textContent = quote; $('ending-summary').textContent = summary; $('ending-screen').classList.remove('hidden'); this.renderDirty = true; }
  private returnToTitle(): void {
    this.mode = 'title'; this.controller.unlockPointer(); hide('pause-overlay', 'death-screen', 'ending-screen', 'reticle', 'objective-whisper', 'hud-codex-hint', 'action-toast', 'subtitle-box');
    $('title-screen').classList.remove('hidden'); void this.loadAct(2, false, true); }
  private bark(id: string, cd: number): void {
    if (this.elapsedTime - (this.barkCooldowns.get(id) ?? -999) < cd) return; if (this.voQueue.length && id !== 'VO_LIN_SYS_OXY_EMPTY' && id !== 'VO_LIN_SYS_OXY_RECOVER') return;
    this.barkCooldowns.set(id, this.elapsedTime); this.voQueue.push({ id, waitBefore: 0 }); }
  private toast(msg: string): void { const el = $('action-toast'); el.textContent = msg; el.classList.remove('hidden'); this.actionToastTimer = 2.2; }
  private queueDialogue(ids: string[], gap: number, delay = 0.1) {
    this.sound.stopSpeech(); this.voTimer = 0; this.lastSubId = ''; $('subtitle-box').classList.add('hidden'); this.voQueue = ids.filter(id => VO_LINES[id]).map((id, index) => ({ id, waitBefore: index ? gap : delay })); }
  private updateDialogue(dt: number): void {
    const box = $('subtitle-box'), head = this.voQueue[0], line = head && VO_LINES[head.id]; if (!head || !line) { if (head) this.voQueue.shift(); if (this.lastSubId) { box.classList.add('hidden'); this.lastSubId = ''; } return; }
    this.voTimer += dt; if (this.voTimer < head.waitBefore) { if (this.lastSubId) { box.classList.add('hidden'); this.lastSubId = ''; } return; }
    if (this.lastSubId !== head.id) {
      this.lastSubId = head.id; box.classList.remove('hidden'); const sp = $('subtitle-speaker'); sp.textContent = `${line.speaker} · [${line.fx}]`; sp.className = line.speaker === '顾怀安' ? 'subtitle-speaker gha' : 'subtitle-speaker';
      $('subtitle-text').textContent = line.text; this.sound.speakLine(line); }
    const extra = this.voTimer - head.waitBefore - line.durationSec;
    if (extra >= 0 && (!this.sound.speaking || extra >= 10)) { this.sound.stopSpeech(); this.voQueue.shift(); this.voTimer = 0; this.lastSubId = ''; box.classList.add('hidden'); } }
  private updatePhysiology(dt: number): void {
    if (this.mode !== 'playing' && this.mode !== 'tracing') return; const p = this.physiology, inv = this.inventory; p.isHoldingBreath = this.controller.holdingBreath;
    const wantsInhale = this.mode === 'playing' && (this.fKeyHeld || this.inhaleMinBurst > 0) && !p.isHoldingBreath; const flow = Math.min(this.fKeyHeld ? dt : Math.min(dt, this.inhaleMinBurst), inv.oxygenPressure / 13.5);
    this.inhaleMinBurst = Math.max(0, this.inhaleMinBurst - dt); if (p.bloodOxygen < 45) this.recovering = true; p.isInhalingOxygen = wantsInhale && inv.oxygenPressure > 0.2 && p.bloodOxygen < 99.5;
    if (p.isInhalingOxygen) {
      p.bloodOxygen = Math.min(100, p.bloodOxygen + 28 * flow); p.avidyaThreat = Math.max(0, p.avidyaThreat - 24 * flow);
      inv.oxygenPressure = Math.max(0, inv.oxygenPressure - 13.5 * flow); inv.oxygenCharges = Math.ceil(inv.oxygenPressure / 16.67); if (inv.oxygenPressure <= 0.2) this.emptyOxygen(); }
    this.sound.setOxygenInhale(p.isInhalingOxygen, inv.oxygenPressure / 100); let dO2 = 0; if (p.isHoldingBreath) { dO2 = -8.2; p.breathHoldTime += dt; }
    else {
      p.breathHoldTime = Math.max(0, p.breathHoldTime - dt * 2); if (this.mode === 'tracing') dO2 = -2.4; else if (inv.wearingMask) { dO2 = -3.1; p.maskWearTime += dt; }
      else { p.maskWearTime = 0; dO2 = (this.currentActId === 1 || this.currentActId === 2) && inv.hasLamp && inv.lampLit ? -0.75 : 2.6; } }
    p.bloodOxygen = Math.max(6, Math.min(100, p.bloodOxygen + dO2 * dt)); if (p.bloodOxygen >= 55 && this.recovering) { if (p.isInhalingOxygen) this.bark('VO_LIN_SYS_OXY_RECOVER', 35); this.recovering = false; }
    if (p.bloodOxygen < 45 && p.bloodOxygen >= 25 && this.elapsedTime - this.lastLowOxyBark > 45) { this.lastLowOxyBark = this.elapsedTime; this.bark('VO_LIN_SYS_OXY_LOW_01', 45); }
    else if (p.bloodOxygen < 22 && this.elapsedTime - this.lastCritOxyBark > 45) { this.lastCritOxyBark = this.elapsedTime; this.bark('VO_LIN_SYS_OXY_CRIT_01', 45); } p.avidyaThreat = Math.max(0, p.avidyaThreat - dt * 14);
    if (p.overexposureFlash > 0) p.overexposureFlash = Math.max(0, p.overexposureFlash - dt * 0.52); if (p.sungwaSmokeTimer > 0) p.sungwaSmokeTimer = Math.max(0, p.sungwaSmokeTimer - dt);
    if (this.damaruWave.active) {
      this.damaruWave.radius += dt * 11.5; this.damaruWave.timer -= dt; this.damaruWave.intensity = Math.max(0, Math.min(1, this.damaruWave.timer / 1.4));
      if (this.damaruWave.timer <= 0) { this.damaruWave.active = false; this.damaruWave.intensity = 0; } }
  }
  private updateInteractFocus(): void {
    const promptEl = $('interact-prompt'), retEl = $('reticle');
    if (this.mode !== 'playing') { if (this.lastPrompt) { promptEl.classList.add('hidden'); retEl.classList.remove('can-interact'); this.lastPrompt = ''; } this.activeInteractable = null; return; }
    const camPos = this.camera.position, camFwd = this.controller.getForward(); let best: Interactable | null = null, bestScore = -Infinity, bestPrompt = '';
    for (let i = 0; i < this.interactables.length; i++) {
      const it = this.interactables[i]; if (!it.enabled) continue; if (it.getWorldPos) this.tmpPos.copy(it.getWorldPos()); else it.mesh.getWorldPosition(this.tmpPos); this.tmpDiff.subVectors(this.tmpPos, camPos);
      const dist = this.tmpDiff.length(); if (dist > (it.range ?? 3)) continue; const dot = this.tmpDiff.multiplyScalar(1 / Math.max(0.0001, dist)).dot(camFwd); if (dot < 0.68) continue;
      const prompt = it.getPrompt ? it.getPrompt() : `按 E · ${it.label}`; if (!prompt) continue; const score = dot * 2 - dist * 0.25; if (score > bestScore) { bestScore = score; best = it; bestPrompt = prompt; } }
    this.activeInteractable = best;
    if (bestPrompt !== this.lastPrompt) {
      this.lastPrompt = bestPrompt; if (best) { retEl.classList.add('can-interact'); $('interact-text').textContent = bestPrompt; promptEl.classList.remove('hidden'); }
      else { retEl.classList.remove('can-interact'); promptEl.classList.add('hidden'); } }
  }
  private onResize(): void {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), size = renderSize(); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.viewmodels.resize(w / h); this.renderer.setSize(...size, false); this.post.resize(...size); this.renderDirty = true; }
  private loop(now: number): void {
    requestAnimationFrame((t) => this.loop(t)); if (document.hidden) { this.lastFrameTime = now; return; } const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000); this.lastFrameTime = now;
    const modalFrozen = this.mode === 'paused' || this.mode === 'codex' || this.mode === 'note' || this.mode === 'dead' || this.mode === 'ending'; if (modalFrozen && !this.renderDirty) return;
    if (this.mode === 'title') {
      this.titleAccum += dt; if (this.titleAccum < 1 / 30 && !this.renderDirty) return; this.elapsedTime += this.titleAccum; this.titleAccum = 0;
    } else this.elapsedTime += dt; this.renderDirty = false; const step12 = Math.floor(this.elapsedTime * 12) / 12, step10 = Math.floor(this.elapsedTime * 10) / 10;
    if (this.mode === 'title') {
      this.camera.position.set(Math.sin(this.elapsedTime * 0.14) * 2.8, 2.35, 4.6 + Math.cos(this.elapsedTime * 0.14) * 1.4); this.camera.lookAt(1.8, 2.7, -3.5); this.globals.uBloodOxygen.value = 78;
    } else if (!modalFrozen) {
      this.controller.update(dt, this.mode === 'playing'); this.updatePhysiology(dt); this.updateDialogue(dt); this.updateInteractFocus();
      if (this.objectiveFadeTimer > 0 && (this.objectiveFadeTimer -= dt) <= 0) $('objective-whisper').classList.add('faded');
      if (this.actionToastTimer > 0 && (this.actionToastTimer -= dt) <= 0) $('action-toast').classList.add('hidden'); this.currentAct?.update(dt, this.elapsedTime, step12, step10);
      if (this.mode === 'tracing') this.tracing.update(dt, this.elapsedTime, this.physiology.bloodOxygen, () => { this.physiology.bloodOxygen = Math.max(6, this.physiology.bloodOxygen - 10); });
      if (this.mode === 'playing' || this.mode === 'tracing') this.updateVitals(); this.viewmodels.update(dt, this.physiology.isInhalingOxygen, this.controller.isMoving && this.mode === 'playing', this.inventory, this.rightHandItem);
      this.sound.updateRTPC(dt, this.physiology.bloodOxygen, this.physiology.avidyaThreat, this.physiology.isHoldingBreath, this.physiology.paleScrollFactor); this.globals.uBloodOxygen.value = this.physiology.bloodOxygen;
      this.globals.uAvidyaThreat.value = this.physiology.avidyaThreat;
    } else { this.globals.uBloodOxygen.value = this.physiology.bloodOxygen; this.globals.uAvidyaThreat.value = this.physiology.avidyaThreat; } const g = this.globals, cp = this.camera.position;
    g.uTime.value = this.elapsedTime; g.uSteppedTime12.value = step12; g.uSteppedTime10.value = step10; g.uLampPos.value.set(cp.x, cp.y - 0.25, cp.z);
    g.uLampIntensity.value = (this.mode === 'title' ? 0.9 : this.inventory.hasLamp && this.inventory.lampLit ? 1 : 0) * 1.45 * (0.88 + Math.sin(step12 * 18) * 0.12);
    g.uWaveOrigin.value.copy(this.damaruWave.origin); g.uWaveRadius.value = this.damaruWave.radius; g.uWaveIntensity.value = this.damaruWave.intensity;
    this.maskLerp += ((this.inventory.wearingMask && this.mode === 'playing' ? 1 : 0) - this.maskLerp) * Math.min(1, dt * 9);
    this.post.updateUniforms({
      time: this.elapsedTime, steppedTime12: step12, bloodOxygen: g.uBloodOxygen.value, avidyaThreat: g.uAvidyaThreat.value,
      maskFactor: this.maskLerp, operaWarn: this.operaWarnActive ? 1 : 0, overexposure: this.physiology.overexposureFlash,
      sungwaSmoke: Math.min(1, this.physiology.sungwaSmokeTimer / 1.8), paleScroll: this.physiology.paleScrollFactor, camera: this.camera, });
    this.post.render(this.scene, this.camera, this.mode === 'title' ? undefined : this.viewmodels.scene, this.mode === 'title' ? undefined : this.viewmodels.camera); }
}
new ChituWumingGame();
