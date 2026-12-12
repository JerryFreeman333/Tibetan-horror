import { EnvironmentState, OperaBeatPhase } from '../data/types';

const ENV_WIND: Record<EnvironmentState, [number, number]> = {
  SnowCamp: [0.24, 520], DryCave: [0.04, 180], DarkRiver: [0.07, 240], RedTemple: [0.06, 280],
  OperaCourt: [0.13, 420], BrightCliff: [0.3, 680], SummitPalace: [0.28, 590],
};

/** 《赤土无明》Web Audio 程序化藏地民俗声景与零 HUD 生理混音引擎 */
export class TibetanSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private envFilter: BiquadFilterNode | null = null;
  private maskFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private chantGain: GainNode | null = null;
  private chantOverGain: GainNode | null = null;
  private tinnitusGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private threatDroneGain: GainNode | null = null;
  private wearingMask = false;
  private breathPhase = 0;
  private lastBreathSound = 0;
  private lastCorruptWhisper = 0;
  private rtpcTimer = 0;

  public unlock(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = (this.ctx = new AudioCtx());

    this.masterGain = ctx.createGain(); this.masterGain.gain.value = 0.72; this.masterGain.connect(ctx.destination);
    this.maskFilter = this.mkFilter('peaking', 620, 1); this.maskFilter.gain.value = 0; this.maskFilter.connect(this.masterGain);
    this.envFilter = this.mkFilter('lowpass', 14000, 1); this.envFilter.connect(this.maskFilter);

    const len = ctx.sampleRate * 3;
    this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    // 54Hz Tantric sub-bass throat chant + formant LFO
    const f1 = this.mkFilter('bandpass', 210, 4.2), f2 = this.mkFilter('bandpass', 460, 5.5);
    this.chantGain = ctx.createGain(); this.chantGain.gain.value = 0.02;
    this.chantOverGain = ctx.createGain(); this.chantOverGain.gain.value = 0;
    const o1 = this.mkOsc('sawtooth', 54), o2 = this.mkOsc('sawtooth', 54.65), o3 = this.mkOsc('triangle', 108.5);
    const cLfo = this.mkOsc('sine', 0.14), cLfoG = ctx.createGain(); cLfoG.gain.value = 55;
    cLfo.connect(cLfoG); cLfoG.connect(f1.frequency);
    o1.connect(f1); o2.connect(f1); o2.connect(f2); f1.connect(this.chantGain); f2.connect(this.chantGain);
    o3.connect(this.chantOverGain); this.chantOverGain.connect(f2); this.chantGain.connect(this.envFilter);

    // 7850Hz hypoxia tinnitus
    this.tinnitusGain = ctx.createGain(); this.tinnitusGain.gain.value = 0;
    this.mkOsc('sine', 7850).connect(this.tinnitusGain); this.tinnitusGain.connect(this.masterGain);

    // Highland wind ambience
    const wSrc = ctx.createBufferSource(); wSrc.buffer = this.noiseBuffer; wSrc.loop = true;
    this.windFilter = this.mkFilter('bandpass', 320, 2.4);
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0.05;
    const wLfo = this.mkOsc('sine', 0.18), wLfoG = ctx.createGain(); wLfoG.gain.value = 140;
    wLfo.connect(wLfoG); wLfoG.connect(this.windFilter.frequency);
    wSrc.connect(this.windFilter); this.windFilter.connect(this.windGain); this.windGain.connect(this.envFilter);
    wSrc.start();

    // Avidya dissonant threat drone
    const lp = this.mkFilter('lowpass', 240, 1);
    this.threatDroneGain = ctx.createGain(); this.threatDroneGain.gain.value = 0;
    this.mkOsc('sawtooth', 73.4).connect(lp); this.mkOsc('sine', 103.8).connect(lp);
    lp.connect(this.threatDroneGain); this.threatDroneGain.connect(this.envFilter);
  }

  private mkFilter(type: BiquadFilterType, freq: number, q: number): BiquadFilterNode {
    const f = this.ctx!.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; return f;
  }
  private mkOsc(type: OscillatorType, freq: number): OscillatorNode {
    const o = this.ctx!.createOscillator(); o.type = type; o.frequency.value = freq; o.start(); return o;
  }

  public setEnvironment(env: EnvironmentState): void {
    if (!this.ctx || !this.windGain || !this.windFilter) return;
    const [wind, freq] = ENV_WIND[env], now = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(wind, now, 0.4);
    this.windFilter.frequency.setTargetAtTime(freq, now, 0.4);
  }

  public setWearingMask(wearing: boolean): void {
    this.wearingMask = wearing;
    if (!this.ctx || !this.maskFilter) return;
    const now = this.ctx.currentTime;
    if (wearing) {
      this.maskFilter.type = 'bandpass';
      this.maskFilter.frequency.setTargetAtTime(640, now, 0.12);
      this.maskFilter.Q.setTargetAtTime(1.85, now, 0.12);
    } else {
      this.maskFilter.type = 'peaking';
      this.maskFilter.gain.setTargetAtTime(0, now, 0.15);
    }
  }

  public setOperaBeat(_phase: OperaBeatPhase): void {}

  public updateRTPC(dt: number, o2: number, threat: number, holdingBreath: boolean, paleScroll: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime, calm = 1 - Math.min(1, paleScroll);
    const crit = Math.max(0, Math.min(1, (48 - o2) / 23));
    const sev = Math.max(0, Math.min(1, (25 - o2) / 18));

    // Throttle Web Audio param ramps to 10Hz (zero audible change, 6x fewer automation events!)
    this.rtpcTimer += dt;
    if (this.rtpcTimer >= 0.1) {
      this.rtpcTimer = 0;
      this.chantGain?.gain.setTargetAtTime((0.025 + crit * 0.22 + sev * 0.18) * calm, now, 0.18);
      this.chantOverGain?.gain.setTargetAtTime(sev * 0.35 * calm, now, 0.2);
      this.tinnitusGain?.gain.setTargetAtTime((crit * 0.028 + sev * 0.04) * calm, now, 0.2);
      this.envFilter?.frequency.setTargetAtTime(Math.max(750, 14000 - crit * 8500 - sev * 4500), now, 0.2);
      this.threatDroneGain?.gain.setTargetAtTime(Math.max(0, Math.min(1, threat / 100)) * 0.26 * calm, now, 0.15);
    }

    if (!holdingBreath && calm > 0.2) {
      this.breathPhase += dt * (0.28 + crit * 0.35 + sev * 0.45 + (this.wearingMask ? 0.22 : 0));
      if (this.breathPhase >= 1) {
        this.breathPhase -= 1;
        if (now - this.lastBreathSound > 0.45) {
          this.lastBreathSound = now;
          const dur = Math.max(0.28, 0.72 - sev * 0.34);
          const vol = 0.018 + crit * 0.065 + sev * 0.085 + (this.wearingMask ? 0.04 : 0);
          this.noise(now, dur, this.wearingMask ? 460 : 760 + sev * 420, this.wearingMask ? 3.5 : 2.1, vol, dur * 0.35);
        }
      }
    }
    if (o2 < 20 && calm > 0.5 && now - this.lastCorruptWhisper > 4.2) {
      this.lastCorruptWhisper = now;
      this.play('talisman_corrupt_whisper', 0.7);
    }
  }

  public play(event: string, k = 1): void {
    if (!this.ctx || !this.masterGain) { this.unlock(); if (!this.ctx || !this.masterGain) return; }
    const t = this.ctx.currentTime;
    switch (event) {
      case 'damaru':
        this.drum(t, 295, 0.14, 0.42 * k); this.drum(t + 0.095, 340, 0.18, 0.38 * k);
        this.tone(t + 0.08, 'sine', 528, 264, 1.35, 0.1 * k); break;
      case 'phurba_pin':
        this.drum(t, 120, 0.25, 0.55 * k);
        [220, 330, 440, 659].forEach((f, i) => this.tone(t, i % 2 ? 'sine' : 'triangle', f, f, 1.15, 0.09 * k)); break;
      case 'phurba_pull': this.noise(t, 0.32, 1800, 4.5, 0.22 * k); this.drum(t + 0.12, 180, 0.12, 0.25 * k); break;
      case 'oxygen_inhale': this.noise(t, 0.65, 2900, 1.4, 0.22 * k); this.noise(t + 0.35, 0.75, 950, 2.2, 0.16 * k); break;
      case 'oxygen_empty': this.drum(t, 920, 0.04, 0.18); this.drum(t + 0.11, 860, 0.04, 0.16); break;
      case 'lamp_toggle': this.noise(t, 0.18, 1200, 1.8, 0.16 * k); break;
      case 'opera_drum': this.drum(t, 118, 0.32, 0.48 * k); break;
      case 'opera_drum_fast': this.drum(t, 156, 0.12, 0.44 * k); break;
      case 'opera_cymbal':
        [420, 612, 875, 1190, 1680, 2310, 3140].forEach((p, i) => this.tone(t, i % 2 ? 'triangle' : 'square', p, p * 0.96, 2.3, (0.065 / (1 + i * 0.25)) * k));
        this.noise(t, 1.8, 3400, 0.8, 0.28 * k); break;
      case 'rolangs_rise':
        [0, 0.12, 0.27, 0.44].forEach((o, i) => { this.drum(t + o, 480 + i * 110, 0.055, 0.34 * k); this.noise(t + o, 0.06, 2200, 3, 0.18 * k); }); break;
      case 'rolangs_door_hit': this.drum(t, 88, 0.22, 0.56 * k); this.noise(t + 0.08, 0.28, 1600, 5, 0.16 * k); break;
      case 'mantra_trace_tick': this.noise(t, 0.09, 2400, 3.5, 0.12 * k); this.tone(t, 'sine', 110 + k * 260, 110 + k * 260, 0.14, 0.05); break;
      case 'mantra_activate':
        this.drum(t, 58, 0.85, 0.42);
        [523.25, 783.99, 1046.5, 1567.98].forEach((f, i) => this.tone(t, 'sine', f, f, 2.1, (0.14 / (i + 1)) * k)); break;
      case 'talisman_ward_hit': this.noise(t, 0.12, 1400, 1.5, 0.26 * k); this.tone(t, 'triangle', 380, 620, 0.55, 0.18 * k); break;
      case 'sungwa_burn':
        this.noise(t, 0.9, 900, 0.9, 0.48 * k); this.noise(t + 0.3, 0.18, 650, 3, 0.32); this.noise(t + 0.65, 0.22, 600, 2.8, 0.28); break;
      case 'talisman_corrupt_whisper': this.noise(t, 0.96, 420, 6, 0.18 * k, 0.88, 2200); break;
      case 'pure_water_drop': this.tone(t, 'sine', 640, 1420, 0.85, 0.24 * k, 0.14); break;
      case 'step': this.noise(t, 0.065, 360, 1.4, 0.08 * k); break;
      case 'collapse': this.drum(t, 65, 0.75, 0.65); this.noise(t, 1.1, 420, 0.9, 0.42); break;
      case 'wrong_screech': this.tone(t, 'sawtooth', 410, 1450, 0.92, 0.26, 0.85, 0.78); break;
      case 'pickup': this.tone(t, 'triangle', 440, 660, 0.24, 0.12, 0.16); break;
      case 'kangling': {
        const o = this.ctx.createOscillator(), m = this.ctx.createOscillator(), mg = this.ctx.createGain(), bp = this.mkFilter('bandpass', 1150, 3.2), g = this.ctx.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(640, t); o.frequency.exponentialRampToValueAtTime(1180, t + 0.35); o.frequency.exponentialRampToValueAtTime(840, t + 1.9);
        m.frequency.value = 34; mg.gain.value = 48; m.connect(mg); mg.connect(o.frequency);
        g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.28 * k, t + 0.16); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.1);
        o.connect(bp); bp.connect(g); g.connect(this.masterGain); o.start(t); m.start(t); o.stop(t + 2.15); m.stop(t + 2.15);
        this.noise(t, 1.6, 1500, 3.8, 0.14 * k); break;
      }
      case 'dungchen': {
        const dur = 5.2;
        [62, 62.9, 124.2].forEach((f, i) => {
          const o = this.ctx!.createOscillator(), lp = this.mkFilter('lowpass', 180, 1), g = this.ctx!.createGain();
          o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.92, t); o.frequency.linearRampToValueAtTime(f, t + 0.8); o.frequency.linearRampToValueAtTime(f * 0.96, t + dur);
          lp.frequency.linearRampToValueAtTime(520, t + 1.5); lp.frequency.exponentialRampToValueAtTime(150, t + dur);
          g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime((i === 2 ? 0.12 : 0.24) * k, t + 0.9);
          g.gain.setValueAtTime((i === 2 ? 0.11 : 0.22) * k, t + dur * 0.72); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          o.connect(lp); lp.connect(g); g.connect(this.masterGain!); o.start(t); o.stop(t + dur + 0.1);
        }); break;
      }
    }
  }

  private tone(t: number, type: OscillatorType, f0: number, f1: number, dur: number, vol: number, fDur = dur, attack = 0): void {
    const o = this.ctx!.createOscillator(), g = this.ctx!.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + fDur);
    if (attack > 0) { g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.linearRampToValueAtTime(0.0001, t + dur); }
    else { g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
    o.connect(g); g.connect(this.masterGain!); o.start(t); o.stop(t + dur + 0.05);
  }

  private drum(t: number, f: number, dec: number, vol: number): void { this.tone(t, 'sine', f * 1.45, Math.max(32, f * 0.52), dec + 0.04, vol, dec); }

  private noise(t: number, dur: number, f0: number, q: number, vol: number, attack = 0, f1 = f0): void {
    if (!this.noiseBuffer) return;
    const src = this.ctx!.createBufferSource(), f = this.mkFilter('bandpass', f0, q), g = this.ctx!.createGain();
    src.buffer = this.noiseBuffer;
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    if (attack > 0) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
    else { g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
    src.connect(f); f.connect(g); g.connect(this.masterGain!); src.start(t); src.stop(t + dur + 0.04);
  }
}
