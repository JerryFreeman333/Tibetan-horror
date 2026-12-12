import { MANTRA_GLYPHS } from '../data/narrative';
import { MantraGlyphDef } from '../data/types';
import { PALETTE } from '../data/palette';

/** TAL-01 临界缺氧「伏藏真言描摹」实机交互系统 */
export class MantraTracingMinigame {
  private overlay = document.getElementById('tracing-overlay')!;
  private canvas = document.getElementById('tracing-canvas') as HTMLCanvasElement;
  private ctx = this.canvas.getContext('2d')!;
  private titleEl = document.getElementById('tracing-title')!;
  private warnEl = document.getElementById('tracing-warning')!;

  public active = false;
  private currentGlyph: MantraGlyphDef | null = null;
  private strokeIndex = 0;
  private waypointIndex = 0;
  private isDrawing = false;
  private paintedTrail: Array<[number, number]> = [];
  private completedStrokes: Array<Array<[number, number]>> = [];
  private onSuccess: (() => void) | null = null;
  private onAbort: (() => void) | null = null;
  private lastTickSound = 0;
  private corruptFailAccum = 0;

  constructor(private playSound: (ev: string, intensity?: number) => void) {
    const pos = (e: PointerEvent): [number, number] => {
      const r = this.canvas.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * this.canvas.width, ((e.clientY - r.top) / r.height) * this.canvas.height];
    };
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.active || !this.currentGlyph) return;
      this.isDrawing = true;
      this.handleTracePoint(...pos(e));
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.active && this.isDrawing && this.currentGlyph) this.handleTracePoint(...pos(e));
    });
    window.addEventListener('pointerup', () => { if (this.active) this.isDrawing = false; });
    window.addEventListener('keydown', (e) => { if (this.active && e.code === 'Escape') this.abort(); });
  }

  public start(mantraId: string, onSuccess: () => void, onAbort?: () => void): void {
    const def = MANTRA_GLYPHS[mantraId] ?? MANTRA_GLYPHS.MANTRA_HUM;
    this.currentGlyph = def;
    this.strokeIndex = this.waypointIndex = this.corruptFailAccum = 0;
    this.paintedTrail = []; this.completedStrokes = []; this.isDrawing = false;
    this.onSuccess = onSuccess; this.onAbort = onAbort ?? null; this.active = true;
    this.titleEl.textContent = `${def.code} · ${def.name}`;
    this.warnEl.classList.add('hidden');
    this.overlay.classList.remove('hidden');
  }

  public abort(): void {
    if (!this.active) return;
    this.active = false;
    this.overlay.classList.add('hidden');
    const cb = this.onAbort;
    this.onAbort = this.onSuccess = null;
    cb?.();
  }

  private handleTracePoint(px: number, py: number): void {
    const glyph = this.currentGlyph, stroke = glyph?.strokes[this.strokeIndex];
    if (!glyph || !stroke) return;
    const [wx, wy] = stroke[this.waypointIndex];
    this.paintedTrail.push([px, py]);
    if (this.paintedTrail.length > 90) this.paintedTrail.shift();
    if (Math.hypot(px - wx * this.canvas.width, py - wy * this.canvas.height) >= 48) return;

    this.waypointIndex++;
    const now = performance.now();
    if (now - this.lastTickSound > 85) {
      this.lastTickSound = now;
      this.playSound('mantra_trace_tick', 0.4 + ((this.strokeIndex + this.waypointIndex / stroke.length) / glyph.strokes.length) * 0.9);
    }
    if (this.waypointIndex >= stroke.length) {
      this.completedStrokes.push(stroke);
      this.strokeIndex++; this.waypointIndex = 0; this.paintedTrail = [];
      if (this.strokeIndex >= glyph.strokes.length) {
        this.playSound('mantra_activate', 1);
        this.active = false;
        this.overlay.classList.add('hidden');
        const done = this.onSuccess;
        this.onSuccess = this.onAbort = null;
        done?.();
      }
    }
  }

  public update(dt: number, time: number, bloodOxygen: number, onCorruptBacklash: () => void): void {
    if (!this.active || !this.currentGlyph) return;
    const corrupt = bloodOxygen < 20;
    this.warnEl.classList.toggle('hidden', !corrupt);
    if (corrupt) {
      this.corruptFailAccum += dt;
      if (this.corruptFailAccum > 2.8) {
        this.corruptFailAccum = 0; this.waypointIndex = 0; this.paintedTrail = [];
        this.playSound('talisman_corrupt_whisper', 1);
        onCorruptBacklash();
      }
    } else this.corruptFailAccum = Math.max(0, this.corruptFailAccum - dt * 1.5);
    this.draw(time, corrupt);
  }

  private drawPoly(pts: Array<[number, number]>, scaleX: number, scaleY: number, dx = 0, limit = pts.length): void {
    const ctx = this.ctx;
    ctx.beginPath();
    for (let i = 0; i < limit; i++) {
      const x = pts[i][0] * scaleX + dx, y = pts[i][1] * scaleY;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  private draw(time: number, corrupt: boolean): void {
    const ctx = this.ctx, W = this.canvas.width, H = this.canvas.height;
    ctx.clearRect(0, 0, W, H);
    const jitter = corrupt ? Math.sin(time * 28) * 6 : 0;

    ctx.save();
    ctx.translate(W / 2 + jitter, H / 2 + (corrupt ? Math.cos(time * 24) * 5 : 0));
    ctx.rotate(time * (corrupt ? -0.35 : 0.08));
    ctx.strokeStyle = corrupt ? 'rgba(200,50,38,0.85)' : 'rgba(224,168,59,0.78)';
    for (const [r, lw] of [[275, 4], [232, 2], [178, 2]] as const) {
      ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    }
    for (let i = 0; i < 16; i++) {
      ctx.save(); ctx.rotate((i / 16) * Math.PI * 2);
      ctx.beginPath(); ctx.moveTo(0, -236); ctx.lineTo(0, -270); ctx.moveTo(-10, -252); ctx.lineTo(10, -252); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    if (!this.currentGlyph) return;

    ctx.lineCap = ctx.lineJoin = 'round';
    this.currentGlyph.strokes.forEach((s, i) => {
      if (i < this.strokeIndex) return;
      ctx.save();
      ctx.strokeStyle = i === this.strokeIndex ? (corrupt ? 'rgba(255,60,48,0.85)' : 'rgba(244,206,106,0.9)') : 'rgba(224,168,59,0.28)';
      ctx.lineWidth = i === this.strokeIndex ? 8 : 5; ctx.setLineDash([12, 10]); ctx.lineDashOffset = -time * 28;
      this.drawPoly(s, W, H, jitter * 0.4);
      ctx.restore();
    });

    for (const s of this.completedStrokes) {
      ctx.save(); ctx.shadowColor = PALETTE.butterGold; ctx.shadowBlur = 18;
      ctx.strokeStyle = PALETTE.gugeCinnabar; ctx.lineWidth = 18; this.drawPoly(s, W, H);
      ctx.strokeStyle = PALETTE.brightGold; ctx.lineWidth = 6; this.drawPoly(s, W, H);
      ctx.restore();
    }

    const active = this.currentGlyph.strokes[this.strokeIndex];
    if (active && this.waypointIndex > 0) {
      ctx.save(); ctx.shadowColor = PALETTE.gugeCinnabar; ctx.shadowBlur = 14;
      ctx.strokeStyle = PALETTE.gugeCinnabar; ctx.lineWidth = 16; this.drawPoly(active, W, H, 0, this.waypointIndex);
      ctx.strokeStyle = PALETTE.brightGold; ctx.lineWidth = 5; this.drawPoly(active, W, H, 0, this.waypointIndex);
      ctx.restore();
    }
    if (this.paintedTrail.length > 1) {
      ctx.save(); ctx.strokeStyle = 'rgba(210,58,42,0.8)'; ctx.lineWidth = 12;
      this.drawPoly(this.paintedTrail, 1, 1);
      ctx.restore();
    }
    if (active?.[this.waypointIndex]) {
      const [nx, ny] = active[this.waypointIndex], pulse = 14 + Math.sin(time * 9) * 5;
      ctx.save(); ctx.fillStyle = PALETTE.brightGold; ctx.shadowColor = PALETTE.brightGold; ctx.shadowBlur = 20;
      ctx.beginPath(); ctx.arc(nx * W + jitter * 0.5, ny * H, pulse, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = PALETTE.gugeCinnabar; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(nx * W + jitter * 0.5, ny * H, pulse + 8, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }
}
