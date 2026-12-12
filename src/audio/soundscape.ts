import { EnvironmentState, OperaBeatPhase } from '../data/types';

/**
 * 《赤土无明》Web Audio 程序化藏地民俗声景与零 HUD 生理混音引擎
 * 完整实现 Wwise RTPC 规范：
 * - RTPC_BloodOxygen (0–100)：驱动 50–65Hz 密宗低音喉音唱诵、8000Hz 耳鸣、三档生理呼吸、环境低通
 * - RTPC_AvidyaThreat (0–100)：驱动不谐和金属压迫与低频震颤
 * - State_WearingMask：温巴蓝面具窄频木雕腔体共振滤波
 * - 含符咒扩展音频：朱砂石壁摩擦、法铃激活、贴符金线绷紧、松瓦自燃呛咳、无明倒放低语、真结局清澈水滴
 */
export class TibetanSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private envFilter: BiquadFilterNode | null = null;
  private maskFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Continuous RTPC nodes
  private chantGain: GainNode | null = null;
  private chantFormant1: BiquadFilterNode | null = null;
  private chantOverGain: GainNode | null = null;
  private tinnitusGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private threatDroneGain: GainNode | null = null;

  private initialized = false;
  private muted = false;
  private envState: EnvironmentState = 'DryCave';
  private wearingMask = false;
  private breathPhase = 0;
  private lastBreathSound = 0;
  private lastCorruptWhisper = 0;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.initialized = true;

    // Master chain: envFilter -> maskFilter -> masterGain -> destination
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.72;
    this.masterGain.connect(this.ctx.destination);

    this.maskFilter = this.ctx.createBiquadFilter();
    this.maskFilter.type = 'peaking';
    this.maskFilter.frequency.value = 620;
    this.maskFilter.Q.value = 1.0;
    this.maskFilter.gain.value = 0;
    this.maskFilter.connect(this.masterGain);

    this.envFilter = this.ctx.createBiquadFilter();
    this.envFilter.type = 'lowpass';
    this.envFilter.frequency.value = 14000;
    this.envFilter.connect(this.maskFilter);

    // Pre-generate 3 seconds of noise buffer
    const sr = this.ctx.sampleRate;
    const len = sr * 3;
    this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this.setupSubBassChant();
    this.setupTinnitus();
    this.setupWindAmbience();
    this.setupThreatDrone();
  }

  private setupSubBassChant(): void {
    if (!this.ctx || !this.envFilter) return;
    // 52Hz + 52.6Hz dual detuned sawtooth oscillators for Tibetan sub-bass vocal chest resonance
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    osc1.frequency.value = 54;
    osc2.frequency.value = 54.65;

    // Subtle vocal chord overtone at 108Hz (2nd harmonic) & 162Hz (3rd)
    const oscOver = this.ctx.createOscillator();
    oscOver.type = 'triangle';
    oscOver.frequency.value = 108.5;

    this.chantFormant1 = this.ctx.createBiquadFilter();
    this.chantFormant1.type = 'bandpass';
    this.chantFormant1.frequency.value = 210;
    this.chantFormant1.Q.value = 4.2;

    const formant2 = this.ctx.createBiquadFilter();
    formant2.type = 'bandpass';
    formant2.frequency.value = 460;
    formant2.Q.value = 5.5;

    // Slow throat breathing LFO modulating formant
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.14;
    lfoGain.gain.value = 55;
    lfo.connect(lfoGain);
    lfoGain.connect(this.chantFormant1.frequency);

    this.chantGain = this.ctx.createGain();
    this.chantGain.gain.value = 0.02;

    this.chantOverGain = this.ctx.createGain();
    this.chantOverGain.gain.value = 0.0;

    osc1.connect(this.chantFormant1);
    osc2.connect(this.chantFormant1);
    osc2.connect(formant2);
    this.chantFormant1.connect(this.chantGain);
    formant2.connect(this.chantGain);

    oscOver.connect(this.chantOverGain);
    this.chantOverGain.connect(formant2);

    this.chantGain.connect(this.envFilter);

    osc1.start();
    osc2.start();
    oscOver.start();
    lfo.start();
  }

  private setupTinnitus(): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 7850;
    this.tinnitusGain = this.ctx.createGain();
    this.tinnitusGain.gain.value = 0.0;
    osc.connect(this.tinnitusGain);
    this.tinnitusGain.connect(this.masterGain);
    osc.start();
  }

  private setupWindAmbience(): void {
    if (!this.ctx || !this.envFilter || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 320;
    this.windFilter.Q.value = 2.4;

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.18;
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain);
    lfoGain.connect(this.windFilter.frequency);

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.05;

    src.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.envFilter);
    src.start();
    lfo.start();
  }

  private setupThreatDrone(): void {
    if (!this.ctx || !this.envFilter) return;
    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscB.type = 'sine';
    oscA.frequency.value = 73.4;  // dissonant tritone cluster
    oscB.frequency.value = 103.8;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 240;

    this.threatDroneGain = this.ctx.createGain();
    this.threatDroneGain.gain.value = 0.0;

    oscA.connect(lp);
    oscB.connect(lp);
    lp.connect(this.threatDroneGain);
    this.threatDroneGain.connect(this.envFilter);
    oscA.start();
    oscB.start();
  }

  public setEnvironment(env: EnvironmentState): void {
    this.envState = env;
    if (!this.ctx || !this.windGain || !this.windFilter) return;
    const now = this.ctx.currentTime;
    const map: Record<EnvironmentState, { wind: number; freq: number }> = {
      SnowCamp: { wind: 0.24, freq: 520 },
      DryCave: { wind: 0.04, freq: 180 },
      DarkRiver: { wind: 0.07, freq: 240 },
      RedTemple: { wind: 0.06, freq: 280 },
      OperaCourt: { wind: 0.13, freq: 420 },
      BrightCliff: { wind: 0.30, freq: 680 },
      SummitPalace: { wind: 0.28, freq: 590 },
    };
    const cfg = map[env];
    this.windGain.gain.setTargetAtTime(cfg.wind, now, 0.4);
    this.windFilter.frequency.setTargetAtTime(cfg.freq, now, 0.4);
  }

  public setWearingMask(wearing: boolean): void {
    this.wearingMask = wearing;
    if (!this.ctx || !this.maskFilter) return;
    const now = this.ctx.currentTime;
    if (wearing) {
      // Narrow wooden cavity resonance (State_WearingMask = WenbaMask)
      this.maskFilter.type = 'bandpass';
      this.maskFilter.frequency.setTargetAtTime(640, now, 0.12);
      this.maskFilter.Q.setTargetAtTime(1.85, now, 0.12);
    } else {
      this.maskFilter.type = 'peaking';
      this.maskFilter.gain.setTargetAtTime(0, now, 0.15);
    }
  }

  public updateRTPC(
    dt: number,
    bloodOxygen: number,
    avidyaThreat: number,
    isHoldingBreath: boolean,
    paleScrollFactor: number
  ): void {
    if (!this.ctx || !this.initialized || this.muted) return;
    const now = this.ctx.currentTime;

    // If True Ending B pale scroll settles in, fade horror audio gently to serene breeze
    const calm = 1 - Math.min(1, paleScrollFactor);

    // 1. Sub-Bass 50Hz Tantric Chant driven by RTPC_BloodOxygen
    const critFactor = Math.max(0, Math.min(1, (48 - bloodOxygen) / 23));
    const severeFactor = Math.max(0, Math.min(1, (25 - bloodOxygen) / 18));
    const targetChant = (0.025 + critFactor * 0.22 + severeFactor * 0.18) * calm;
    this.chantGain?.gain.setTargetAtTime(targetChant, now, 0.18);
    this.chantOverGain?.gain.setTargetAtTime((severeFactor * 0.35) * calm, now, 0.2);

    // 2. 8000Hz Hypoxia Tinnitus (<45%)
    const targetTinnitus = (critFactor * 0.028 + severeFactor * 0.04) * calm;
    this.tinnitusGain?.gain.setTargetAtTime(targetTinnitus, now, 0.2);

    // 3. Environment Lowpass Muffling as O2 drops
    const cutoff = 14000 - critFactor * 8500 - severeFactor * 4500;
    this.envFilter?.frequency.setTargetAtTime(Math.max(750, cutoff), now, 0.2);

    // 4. Avidya Threat Dissonant Drone
    const threatNorm = Math.max(0, Math.min(1, avidyaThreat / 100));
    this.threatDroneGain?.gain.setTargetAtTime(threatNorm * 0.26 * calm, now, 0.15);

    // 5. Procedural Zero-HUD Physiological Breathing Cycle
    if (!isHoldingBreath && calm > 0.2) {
      const rate = 0.28 + critFactor * 0.35 + severeFactor * 0.45 + (this.wearingMask ? 0.22 : 0);
      this.breathPhase += dt * rate;
      if (this.breathPhase >= 1.0) {
        this.breathPhase -= 1.0;
        if (now - this.lastBreathSound > 0.45) {
          this.lastBreathSound = now;
          this.triggerBreathPuff(critFactor, severeFactor);
        }
      }
    }

    // 6. Severe Avidya (<20%) periodic reversed talisman corruption whisper
    if (bloodOxygen < 20 && calm > 0.5 && now - this.lastCorruptWhisper > 4.2) {
      this.lastCorruptWhisper = now;
      this.play('talisman_corrupt_whisper', 0.7);
    }
  }

  private triggerBreathPuff(crit: number, severe: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = this.wearingMask ? 460 : (760 + severe * 420);
    filter.Q.value = this.wearingMask ? 3.5 : 2.1;

    const gain = this.ctx.createGain();
    const vol = (0.018 + crit * 0.065 + severe * 0.085 + (this.wearingMask ? 0.04 : 0));
    const dur = Math.max(0.28, 0.72 - severe * 0.34);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + dur * 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.05);
  }

  public setOperaBeat(_phase: OperaBeatPhase): void {
    // Driven via explicit beat triggers from Act 3 controller
  }

  public play(event: string, intensity = 1.0): void {
    if (!this.ctx || !this.masterGain) {
      this.unlock();
      if (!this.ctx || !this.masterGain) return;
    }
    const now = this.ctx.currentTime;

    switch (event) {
      case 'damaru': {
        // Crisp dry twin-tap hand drum (哒—哒—) + golden resonance ripple
        this.drumHit(now, 295, 0.14, 0.42 * intensity);
        this.drumHit(now + 0.095, 340, 0.18, 0.38 * intensity);
        // Subtle ritual harmonic shimmer
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(528, now + 0.08);
        osc.frequency.exponentialRampToValueAtTime(264, now + 1.4);
        g.gain.setValueAtTime(0.10 * intensity, now + 0.08);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);
        osc.connect(g); g.connect(this.masterGain);
        osc.start(now + 0.08); osc.stop(now + 1.5);
        break;
      }

      case 'phurba_pin': {
        // Heavy bronze spike impact + luminous gold chord
        this.drumHit(now, 120, 0.25, 0.55 * intensity);
        [220, 330, 440, 659].forEach((f, idx) => {
          if (!this.ctx || !this.masterGain) return;
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = idx % 2 === 0 ? 'triangle' : 'sine';
          o.frequency.value = f;
          g.gain.setValueAtTime(0.09 * intensity, now);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
          o.connect(g); g.connect(this.masterGain);
          o.start(now); o.stop(now + 1.2);
        });
        break;
      }

      case 'phurba_pull': {
        // Stone-metal scrape
        this.noiseBurst(now, 0.32, 1800, 4.5, 0.22 * intensity);
        this.drumHit(now + 0.12, 180, 0.12, 0.25 * intensity);
        break;
      }

      case 'oxygen_inhale': {
        // High-pressure hiss + mask inhale
        this.noiseBurst(now, 0.65, 2900, 1.4, 0.22 * intensity);
        this.noiseBurst(now + 0.35, 0.75, 950, 2.2, 0.16 * intensity);
        break;
      }

      case 'oxygen_empty': {
        this.drumHit(now, 920, 0.04, 0.18);
        this.drumHit(now + 0.11, 860, 0.04, 0.16);
        break;
      }

      case 'lamp_toggle': {
        this.noiseBurst(now, 0.18, 1200, 1.8, 0.16 * intensity);
        break;
      }

      case 'kangling': {
        // Piercing Tibetan thighbone horn shriek (凄厉干哑骨号)
        const osc = this.ctx.createOscillator();
        const mod = this.ctx.createOscillator();
        const modGain = this.ctx.createGain();
        const bp = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(640, now);
        osc.frequency.exponentialRampToValueAtTime(1180, now + 0.35);
        osc.frequency.exponentialRampToValueAtTime(840, now + 1.9);

        mod.frequency.value = 34;
        modGain.gain.value = 48;
        mod.connect(modGain); modGain.connect(osc.frequency);

        bp.type = 'bandpass';
        bp.frequency.value = 1150;
        bp.Q.value = 3.2;

        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.28 * intensity, now + 0.16);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);

        osc.connect(bp); bp.connect(g); g.connect(this.masterGain);
        osc.start(now); mod.start(now);
        osc.stop(now + 2.15); mod.stop(now + 2.15);
        // Bone air rasp overlay
        this.noiseBurst(now, 1.6, 1500, 3.8, 0.14 * intensity);
        break;
      }

      case 'dungchen': {
        // Colossal 3m Tibetan bronze horn (山崩级次声铜钦轰鸣)
        const dur = 5.2;
        [62, 62.9, 124.2].forEach((freq, i) => {
          if (!this.ctx || !this.masterGain) return;
          const osc = this.ctx.createOscillator();
          const lp = this.ctx.createBiquadFilter();
          const g = this.ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq * 0.92, now);
          osc.frequency.linearRampToValueAtTime(freq, now + 0.8);
          osc.frequency.linearRampToValueAtTime(freq * 0.96, now + dur);

          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(180, now);
          lp.frequency.linearRampToValueAtTime(520, now + 1.5);
          lp.frequency.exponentialRampToValueAtTime(150, now + dur);

          g.gain.setValueAtTime(0.001, now);
          g.gain.linearRampToValueAtTime((i === 2 ? 0.12 : 0.24) * intensity, now + 0.9);
          g.gain.setValueAtTime((i === 2 ? 0.11 : 0.22) * intensity, now + dur * 0.72);
          g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

          osc.connect(lp); lp.connect(g); g.connect(this.masterGain);
          osc.start(now); osc.stop(now + dur + 0.1);
        });
        break;
      }

      case 'opera_drum': {
        // Single-headed Tibetan opera drum (咚—)
        this.drumHit(now, 118, 0.32, 0.48 * intensity);
        break;
      }

      case 'opera_drum_fast': {
        // Warning rapid roll (哒哒哒哒)
        this.drumHit(now, 156, 0.12, 0.44 * intensity);
        break;
      }

      case 'opera_cymbal': {
        // Explosive bronze Tibetan Rolmo cymbal crash (哐——！)
        const partials = [420, 612, 875, 1190, 1680, 2310, 3140];
        partials.forEach((p, idx) => {
          if (!this.ctx || !this.masterGain) return;
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = idx % 2 === 0 ? 'square' : 'triangle';
          o.frequency.setValueAtTime(p, now);
          o.frequency.exponentialRampToValueAtTime(p * 0.96, now + 2.3);
          g.gain.setValueAtTime((0.065 / (1 + idx * 0.25)) * intensity, now);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 2.35);
          o.connect(g); g.connect(this.masterGain);
          o.start(now); o.stop(now + 2.4);
        });
        this.noiseBurst(now, 1.8, 3400, 0.8, 0.28 * intensity);
        break;
      }

      case 'rolangs_rise': {
        // Dry bamboo-joint bone cracks
        [0, 0.12, 0.27, 0.44].forEach((offset, idx) => {
          this.drumHit(now + offset, 480 + idx * 110, 0.055, 0.34 * intensity);
          this.noiseBurst(now + offset, 0.06, 2200, 3.0, 0.18 * intensity);
        });
        break;
      }

      case 'rolangs_door_hit': {
        // Hollow wooden lintel slam + fingernail scrape
        this.drumHit(now, 88, 0.22, 0.56 * intensity);
        this.noiseBurst(now + 0.08, 0.28, 1600, 5.0, 0.16 * intensity);
        break;
      }

      case 'mantra_trace_tick': {
        // TAL-01 gritty cinnabar sand scraping on stone + rising resonant hum
        this.noiseBurst(now, 0.09, 2400, 3.5, 0.12 * intensity);
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.value = 110 + intensity * 260;
        g.gain.setValueAtTime(0.05, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        o.connect(g); g.connect(this.masterGain);
        o.start(now); o.stop(now + 0.16);
        break;
      }

      case 'mantra_activate': {
        // TAL-01 Ritual bronze bell chime + 50Hz bloom
        this.drumHit(now, 58, 0.85, 0.42);
        [523.25, 783.99, 1046.5, 1567.98].forEach((f, idx) => {
          if (!this.ctx || !this.masterGain) return;
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = 'sine';
          o.frequency.value = f;
          g.gain.setValueAtTime((0.14 / (idx + 1)) * intensity, now);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);
          o.connect(g); g.connect(this.masterGain);
          o.start(now); o.stop(now + 2.2);
        });
        break;
      }

      case 'talisman_ward_hit': {
        // TAL-02 Paper slap + gold wire vibration
        this.noiseBurst(now, 0.12, 1400, 1.5, 0.26 * intensity);
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(380, now);
        o.frequency.exponentialRampToValueAtTime(620, now + 0.35);
        g.gain.setValueAtTime(0.18 * intensity, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
        o.connect(g); g.connect(this.masterGain);
        o.start(now); o.stop(now + 0.58);
        break;
      }

      case 'sungwa_burn': {
        // TAL-05 Amulet spontaneous combustion burst + dry cough
        this.noiseBurst(now, 0.9, 900, 0.9, 0.48 * intensity);
        this.noiseBurst(now + 0.3, 0.18, 650, 3.0, 0.32);
        this.noiseBurst(now + 0.65, 0.22, 600, 2.8, 0.28);
        break;
      }

      case 'talisman_corrupt_whisper': {
        // Reversed envelope eerie sibilant whisper (血氧 <20% 符咒异化反噬)
        if (!this.noiseBuffer) return;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(420, now);
        bp.frequency.exponentialRampToValueAtTime(2200, now + 0.95);
        bp.Q.value = 6.0;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.exponentialRampToValueAtTime(0.18 * intensity, now + 0.88);
        g.gain.linearRampToValueAtTime(0.0001, now + 0.96);
        src.connect(bp); bp.connect(g); g.connect(this.masterGain);
        src.start(now); src.stop(now + 1.0);
        break;
      }

      case 'pure_water_drop': {
        // Ending B crystal-clear pure water droplet deep in the well!
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(640, now);
        o.frequency.exponentialRampToValueAtTime(1420, now + 0.14);
        g.gain.setValueAtTime(0.24 * intensity, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
        o.connect(g); g.connect(this.masterGain);
        o.start(now); o.stop(now + 0.9);
        break;
      }

      case 'step': {
        this.noiseBurst(now, 0.065, 360, 1.4, 0.08 * intensity);
        break;
      }

      case 'collapse': {
        this.drumHit(now, 65, 0.75, 0.65);
        this.noiseBurst(now, 1.1, 420, 0.9, 0.42);
        break;
      }

      case 'wrong_screech': {
        // Reversed off-key Tibetan opera screech
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(410, now);
        o.frequency.exponentialRampToValueAtTime(1450, now + 0.85);
        g.gain.setValueAtTime(0.002, now);
        g.gain.linearRampToValueAtTime(0.26, now + 0.78);
        g.gain.linearRampToValueAtTime(0.0001, now + 0.92);
        o.connect(g); g.connect(this.masterGain);
        o.start(now); o.stop(now + 0.95);
        break;
      }

      case 'pickup': {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(440, now);
        o.frequency.exponentialRampToValueAtTime(660, now + 0.16);
        g.gain.setValueAtTime(0.12, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
        o.connect(g); g.connect(this.masterGain);
        o.start(now); o.stop(now + 0.26);
        break;
      }
    }
  }

  private drumHit(startTime: number, freq: number, decay: number, volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.45, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(32, freq * 0.52), startTime + decay);
    g.gain.setValueAtTime(volume, startTime);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + decay + 0.04);
    osc.connect(g); g.connect(this.masterGain);
    osc.start(startTime); osc.stop(startTime + decay + 0.06);
  }

  private noiseBurst(startTime: number, dur: number, freq: number, q: number, volume: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(volume, startTime);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
    src.connect(f); f.connect(g); g.connect(this.masterGain);
    src.start(startTime); src.stop(startTime + dur + 0.03);
  }
}
