import { MANTRA_GLYPHS } from '../data/narrative';
import { MantraGlyphDef } from '../data/types';
import { PALETTE } from '../data/palette';

/**
 * TAL-01 临界缺氧「伏藏真言描摹」实机交互系统
 * 对照概念图 02_实机交互_第一人称伏藏咒轮描摹.png：
 * 在 3D 实时场景之上展开无现代进度条的发光虚线咒轮，鼠标按住蘸朱砂循迹描摹种子字；
 * 描摹期间血氧持续下滑，若跌破 20% 重度无明则笔画扭曲抖动，失败将倒扣 10% 血氧并响起倒放低语！
 */
export class MantraTracingMinigame {
  private overlay: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private titleEl: HTMLElement;
  private warnEl: HTMLElement;

  public active = false;
  private currentGlyph: MantraGlyphDef | null = null;
  private strokeIndex = 0;
  private waypointIndex = 0;
  private isDrawing = false;
  private paintedTrail: Array<[number, number]> = [];
  private completedStrokes: Array<Array<[number, number]>> = [];
  private onSuccess: (() => void) | null = null;
  private onAbort: (() => void) | null = null;
  private playSound: (ev: string, intensity?: number) => void;
  private lastTickSound = 0;
  private corruptFailAccum = 0;

  constructor(playSound: (ev: string, intensity?: number) => void) {
    this.playSound = playSound;
    this.overlay = document.getElementById('tracing-overlay')!;
    this.canvas = document.getElementById('tracing-canvas') as HTMLCanvasElement;
    this.ctx = this.canvas.getContext('2d')!;
    this.titleEl = document.getElementById('tracing-title')!;
    this.warnEl = document.getElementById('tracing-warning')!;

    this.bindInput();
  }

  private bindInput(): void {
    const getPos = (e: PointerEvent): [number, number] => {
      const rect = this.canvas.getBoundingClientRect();
      return [
        ((e.clientX - rect.left) / rect.width) * this.canvas.width,
        ((e.clientY - rect.top) / rect.height) * this.canvas.height,
      ];
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.active || !this.currentGlyph) return;
      this.isDrawing = true;
      const [x, y] = getPos(e);
      this.handleTracePoint(x, y);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.active || !this.isDrawing || !this.currentGlyph) return;
      const [x, y] = getPos(e);
      this.handleTracePoint(x, y);
    });

    window.addEventListener('pointerup', () => {
      if (!this.active) return;
      this.isDrawing = false;
    });

    window.addEventListener('keydown', (e) => {
      if (this.active && e.code === 'Escape') {
        this.abort();
      }
    });
  }

  public start(mantraId: string, onSuccess: () => void, onAbort?: () => void): void {
    const def = MANTRA_GLYPHS[mantraId] ?? MANTRA_GLYPHS.MANTRA_HUM;
    this.currentGlyph = def;
    this.strokeIndex = 0;
    this.waypointIndex = 0;
    this.paintedTrail = [];
    this.completedStrokes = [];
    this.isDrawing = false;
    this.corruptFailAccum = 0;
    this.onSuccess = onSuccess;
    this.onAbort = onAbort ?? null;
    this.active = true;

    this.titleEl.textContent = `${def.code} · ${def.name}`;
    this.warnEl.classList.add('hidden');
    this.overlay.classList.remove('hidden');
  }

  public abort(): void {
    if (!this.active) return;
    this.active = false;
    this.overlay.classList.add('hidden');
    const cb = this.onAbort;
    this.onAbort = null;
    this.onSuccess = null;
    cb?.();
  }

  private handleTracePoint(px: number, py: number): void {
    if (!this.currentGlyph) return;
    const stroke = this.currentGlyph.strokes[this.strokeIndex];
    if (!stroke) return;

    const wp = stroke[this.waypointIndex];
    const tx = wp[0] * this.canvas.width;
    const ty = wp[1] * this.canvas.height;
    const dist = Math.hypot(px - tx, py - ty);

    this.paintedTrail.push([px, py]);
    if (this.paintedTrail.length > 90) this.paintedTrail.shift();

    // Generous tactile hit radius so tracing feels fluid & ritualistic, not frustrating
    if (dist < 48) {
      this.waypointIndex++;
      const now = performance.now();
      if (now - this.lastTickSound > 85) {
        this.lastTickSound = now;
        const progress = (this.strokeIndex + this.waypointIndex / stroke.length) / this.currentGlyph.strokes.length;
        this.playSound('mantra_trace_tick', 0.4 + progress * 0.9);
      }

      if (this.waypointIndex >= stroke.length) {
        this.completedStrokes.push(stroke);
        this.strokeIndex++;
        this.waypointIndex = 0;
        this.paintedTrail = [];

        if (this.strokeIndex >= this.currentGlyph.strokes.length) {
          // Completed all seed syllable strokes!
          this.playSound('mantra_activate', 1.0);
          this.active = false;
          this.overlay.classList.add('hidden');
          const done = this.onSuccess;
          this.onSuccess = null;
          this.onAbort = null;
          done?.();
        }
      }
    }
  }

  public update(dt: number, time: number, bloodOxygen: number, onCorruptBacklash: () => void): void {
    if (!this.active || !this.currentGlyph) return;

    const isCorrupt = bloodOxygen < 20;
    this.warnEl.classList.toggle('hidden', !isCorrupt);

    if (isCorrupt) {
      this.corruptFailAccum += dt;
      if (this.corruptFailAccum > 2.8) {
        this.corruptFailAccum = 0;
        this.playSound('talisman_corrupt_whisper', 1.0);
        onCorruptBacklash();
        // Reset current stroke progress under Avidya corruption!
        this.waypointIndex = 0;
        this.paintedTrail = [];
      }
    } else {
      this.corruptFailAccum = Math.max(0, this.corruptFailAccum - dt * 1.5);
    }

    this.draw(time, isCorrupt);
  }

  private draw(time: number, isCorrupt: boolean): void {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const cx = W / 2, cy = H / 2;
    ctx.clearRect(0, 0, W, H);

    const jitter = isCorrupt ? (Math.sin(time * 28) * 6) : 0;

    ctx.save();
    ctx.translate(cx + jitter, cy + (isCorrupt ? Math.cos(time * 24) * 5 : 0));

    // Rotating luminous Black-Thangka outer Terma Mantra Wheel
    ctx.rotate(time * (isCorrupt ? -0.35 : 0.08));
    ctx.strokeStyle = isCorrupt ? 'rgba(200,50,38,0.85)' : 'rgba(224,168,59,0.78)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 275, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 232, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 178, 0, Math.PI * 2); ctx.stroke();

    // Decorative 16 outer geometric mantra notches
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, -236); ctx.lineTo(0, -270);
      ctx.moveTo(-10, -252); ctx.lineTo(10, -252);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    if (!this.currentGlyph) return;

    // Draw all ghost/upcoming strokes as subtle dashed gold lines
    this.currentGlyph.strokes.forEach((stroke, sIdx) => {
      if (sIdx < this.strokeIndex) return;
      ctx.save();
      ctx.strokeStyle = sIdx === this.strokeIndex
        ? (isCorrupt ? 'rgba(255,60,48,0.85)' : 'rgba(244,206,106,0.9)')
        : 'rgba(224,168,59,0.28)';
      ctx.lineWidth = sIdx === this.strokeIndex ? 8 : 5;
      ctx.setLineDash([12, 10]);
      ctx.lineDashOffset = -time * 28;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      stroke.forEach(([nx, ny], idx) => {
        const x = nx * W + jitter * 0.4;
        const y = ny * H;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    });

    // Draw completed strokes in blazing Cinnabar + Gold core
    for (const stroke of this.completedStrokes) {
      ctx.save();
      ctx.shadowColor = PALETTE.butterGold;
      ctx.shadowBlur = 18;
      ctx.strokeStyle = PALETTE.gugeCinnabar;
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      stroke.forEach(([nx, ny], idx) => {
        if (idx === 0) ctx.moveTo(nx * W, ny * H);
        else ctx.lineTo(nx * W, ny * H);
      });
      ctx.stroke();

      ctx.strokeStyle = PALETTE.brightGold;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.restore();
    }

    // Draw active partial stroke up to current waypoint
    const activeStroke = this.currentGlyph.strokes[this.strokeIndex];
    if (activeStroke && this.waypointIndex > 0) {
      ctx.save();
      ctx.shadowColor = PALETTE.gugeCinnabar;
      ctx.shadowBlur = 14;
      ctx.strokeStyle = PALETTE.gugeCinnabar;
      ctx.lineWidth = 16;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < this.waypointIndex; i++) {
        const [nx, ny] = activeStroke[i];
        if (i === 0) ctx.moveTo(nx * W, ny * H);
        else ctx.lineTo(nx * W, ny * H);
      }
      ctx.stroke();
      ctx.strokeStyle = PALETTE.brightGold;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();
    }

    // Draw live cinnabar finger ink trail
    if (this.paintedTrail.length > 1) {
      ctx.save();
      ctx.strokeStyle = 'rgba(210, 58, 42, 0.8)';
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      this.paintedTrail.forEach(([x, y], i) => {
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Highlight next glowing target waypoint bead
    if (activeStroke && activeStroke[this.waypointIndex]) {
      const [nx, ny] = activeStroke[this.waypointIndex];
      const tx = nx * W + jitter * 0.5;
      const ty = ny * H;
      const pulse = 14 + Math.sin(time * 9) * 5;
      ctx.save();
      ctx.fillStyle = PALETTE.brightGold;
      ctx.shadowColor = PALETTE.brightGold;
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(tx, ty, pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.gugeCinnabar;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(tx, ty, pulse + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}
