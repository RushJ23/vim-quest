/**
 * The canvas behind and in front of everything: the dark shelves, Wick, Tilde, sparks and ink.
 * Two layers share one animation loop. `back` sits under the page, `front` floats over it.
 */
import type { Unit } from '../content/types';

export interface Particle {
  x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; gravity: number;
}
export type Painter = (g: CanvasRenderingContext2D, t: number, dt: number) => void;

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Smooth pseudo-random wobble in -1..1. */
export const wobble = (t: number, seed: number) =>
  Math.sin(t * 1.7 + seed * 12.9) * 0.5 + Math.sin(t * 2.9 + seed * 4.1) * 0.3 + Math.sin(t * 5.3 + seed * 7.7) * 0.2;

const hash = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

export class Stage {
  readonly back = document.createElement('canvas');
  readonly front = document.createElement('canvas');
  w = 0;
  h = 0;
  palette: Unit['palette'] = { bg: '#1b1530', deep: '#2a2150', glow: '#ffb454', accent: '#ff7a59' };
  /** Draws the current screen. */
  painter: Painter | null = null;
  overlay: Painter | null = null;
  private particles: Particle[] = [];
  private floats: { x: number; y: number; text: string; life: number; color: string; size: number }[] = [];
  private shakeFor = 0;
  private last = 0;
  private scenery: HTMLCanvasElement | null = null;
  private sceneryKey = '';

  constructor() {
    this.back.className = 'stage back';
    this.front.className = 'stage front';
    document.body.append(this.back, this.front);
    addEventListener('resize', () => this.resize());
    this.resize();
    requestAnimationFrame((t) => this.frame(t));
  }

  private resize() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.w = innerWidth;
    this.h = innerHeight;
    for (const c of [this.back, this.front]) {
      c.width = this.w * dpr;
      c.height = this.h * dpr;
      c.getContext('2d')!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    this.sceneryKey = '';
  }

  private frame(ms: number) {
    const t = ms / 1000;
    const dt = Math.min(0.05, t - this.last || 0);
    this.last = t;
    const g = this.back.getContext('2d')!;
    const f = this.front.getContext('2d')!;
    f.clearRect(0, 0, this.w, this.h);
    this.drawScenery(g);
    g.save();
    if (this.shakeFor > 0) {
      this.shakeFor -= dt;
      g.translate((Math.random() - 0.5) * 24 * this.shakeFor, (Math.random() - 0.5) * 24 * this.shakeFor);
    }
    this.painter?.(g, t, dt);
    g.restore();
    this.overlay?.(f, t, dt);
    this.drawParticles(f, dt);
    requestAnimationFrame((n) => this.frame(n));
  }

  /** Shelves of books, almost lost in the dark. Drawn once per region. */
  private drawScenery(g: CanvasRenderingContext2D) {
    const { bg, deep } = this.palette;
    const key = `${bg}${this.w}x${this.h}`;
    if (key !== this.sceneryKey) {
      const c = document.createElement('canvas');
      c.width = this.w;
      c.height = this.h;
      const s = c.getContext('2d')!;
      s.fillStyle = bg;
      s.fillRect(0, 0, this.w, this.h);
      let n = [...bg].reduce((a, ch) => a + ch.charCodeAt(0), 0);
      const rowH = 120;
      for (let y = 30; y < this.h + rowH; y += rowH) {
        s.globalAlpha = 0.55;
        s.fillStyle = deep;
        s.fillRect(0, y, this.w, 6);
        let x = -20 + hash(n++) * 40;
        while (x < this.w) {
          const bw = 9 + hash(n++) * 20;
          const bh = 44 + hash(n++) * 52;
          const gap = hash(n++) > 0.9 ? 30 + hash(n) * 90 : 2;
          s.globalAlpha = 0.16 + hash(n++) * 0.3;
          if (hash(n) > 0.95) {
            // One book in twenty leans on its neighbour.
            s.save();
            s.translate(x + bw, y);
            s.rotate(0.18);
            s.fillRect(0, -bh, bw, bh);
            s.restore();
            x += bw * 1.6;
          } else s.fillRect(x, y - bh, bw, bh);
          x += bw + gap;
        }
      }
      s.globalAlpha = 1;
      const v = s.createRadialGradient(this.w / 2, this.h / 2, this.h * 0.2, this.w / 2, this.h / 2, this.w * 0.75);
      v.addColorStop(0, 'transparent');
      v.addColorStop(1, 'rgba(0,0,0,.55)');
      s.fillStyle = v;
      s.fillRect(0, 0, this.w, this.h);
      this.scenery = c;
      this.sceneryKey = key;
    }
    g.drawImage(this.scenery!, 0, 0);
  }

  shake(amount = 0.3) { if (!calm()) this.shakeFor = Math.max(this.shakeFor, amount); }

  burst(x: number, y: number, color: string, n = 14, speed = 160, gravity = 240) {
    if (calm()) n = Math.min(n, 4);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      const max = 0.35 + Math.random() * 0.5;
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3, life: max, max, size: 1.5 + Math.random() * 3, color, gravity });
    }
  }
  puff(p: Particle) { if (this.particles.length < 600) this.particles.push(p); }
  float(x: number, y: number, text: string, color = '#fff', size = 18) { this.floats.push({ x, y, text, color, size, life: 1 }); }

  private drawParticles(g: CanvasRenderingContext2D, dt: number) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    this.particles = this.particles.filter((p) => (p.life -= dt) > 0);
    for (const p of this.particles) {
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      g.globalAlpha = p.life / p.max;
      g.fillStyle = p.color;
      g.beginPath();
      g.arc(p.x, p.y, p.size * (0.4 + 0.6 * (p.life / p.max)), 0, 7);
      g.fill();
    }
    g.restore();
    this.floats = this.floats.filter((f) => (f.life -= dt * 1.1) > 0);
    g.textAlign = 'center';
    for (const f of this.floats) {
      f.y -= 38 * dt;
      g.globalAlpha = Math.min(1, f.life * 2);
      g.fillStyle = f.color;
      g.font = `700 ${f.size}px Alegreya, serif`;
      g.fillText(f.text, f.x, f.y);
    }
    g.globalAlpha = 1;
  }
}

/** Wick. `s` is the height of the body in pixels, `mood` widens or narrows the eyes. */
export function drawFlame(
  g: CanvasRenderingContext2D, x: number, y: number, s: number, t: number,
  colors: [string, string, string], opts: { lean?: number; stretch?: number; mood?: 'ok' | 'ouch' | 'joy'; heat?: number } = {},
) {
  const { lean = 0, stretch = 1, mood = 'ok', heat = 0 } = opts;
  const h = s * (1 + Math.min(heat, 10) * 0.025) * stretch;
  const w = (s * 0.62) / Math.sqrt(stretch);
  g.save();
  g.translate(x, y);
  const glow = g.createRadialGradient(0, -h * 0.4, 0, 0, -h * 0.4, s * 1.5);
  glow.addColorStop(0, colors[2] + '66');
  glow.addColorStop(1, colors[2] + '00');
  g.fillStyle = glow;
  g.fillRect(-s * 1.5, -h * 0.4 - s * 1.5, s * 3, s * 3);
  const body = (k: number, fill: string, seed: number) => {
    const tip = -h * k * (1 + wobble(t * 2.4, seed) * 0.09);
    const sway = lean * s * 0.5 + wobble(t * 2, seed + 3) * s * 0.09;
    const bw = w * k;
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(sway, tip);
    g.bezierCurveTo(sway + bw * 0.12, tip * 0.68, bw * 0.62, tip * 0.5, bw * 0.55, -h * 0.16 * k);
    g.bezierCurveTo(bw * 0.5, h * 0.05, -bw * 0.5, h * 0.05, -bw * 0.55, -h * 0.16 * k);
    g.bezierCurveTo(-bw * 0.62, tip * 0.45, sway - bw * 0.3, tip * 0.6, sway, tip);
    g.fill();
  };
  body(1, colors[0], 1);
  body(0.68, colors[1], 2);
  // Face.
  const blink = Math.sin(t * 0.9) > 0.985 || Math.sin(t * 0.37 + 2) > 0.995;
  const ey = -h * 0.23;
  const ex = w * 0.17;
  g.fillStyle = '#2b1220';
  g.strokeStyle = '#2b1220';
  g.lineWidth = Math.max(1.2, s * 0.045);
  g.lineCap = 'round';
  for (const side of [-1, 1]) {
    const cx = side * ex + lean * s * 0.1;
    if (mood === 'ok' && !blink) {
      g.beginPath();
      g.ellipse(cx, ey, s * 0.045, s * 0.075, 0, 0, 7);
      g.fill();
    } else {
      g.beginPath();
      if (mood === 'joy') g.arc(cx, ey + s * 0.03, s * 0.06, Math.PI, 0);
      else if (mood === 'ouch') { g.moveTo(cx - side * s * 0.05, ey - s * 0.05); g.lineTo(cx + side * s * 0.03, ey); g.lineTo(cx - side * s * 0.05, ey + s * 0.05); }
      else { g.moveTo(cx - s * 0.05, ey); g.lineTo(cx + s * 0.05, ey); }
      g.stroke();
    }
  }
  g.restore();
}

/** Tilde, the moth. Her wings are, of course, two tildes. */
export function drawMoth(g: CanvasRenderingContext2D, x: number, y: number, s: number, t: number) {
  const flap = Math.sin(t * 16) * 0.5 + 0.5;
  g.save();
  g.translate(x, y);
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side * (0.35 + flap * 0.65), 1);
    g.fillStyle = '#d9c7a8';
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(s * 0.5, -s * 0.9, s * 1.15, -s * 0.5, s * 0.95, -s * 0.05);
    g.bezierCurveTo(s * 0.8, s * 0.5, s * 0.3, s * 0.55, 0, s * 0.15);
    g.fill();
    g.fillStyle = '#7a5a4a';
    g.beginPath();
    g.arc(s * 0.62, -s * 0.22, s * 0.13, 0, 7);
    g.fill();
    g.restore();
  }
  g.fillStyle = '#5b4038';
  g.beginPath();
  g.ellipse(0, s * 0.08, s * 0.13, s * 0.42, 0, 0, 7);
  g.fill();
  g.strokeStyle = '#5b4038';
  g.lineWidth = Math.max(1, s * 0.07);
  g.beginPath();
  g.moveTo(0, -s * 0.28); g.quadraticCurveTo(-s * 0.12, -s * 0.6, -s * 0.34, -s * 0.62);
  g.moveTo(0, -s * 0.28); g.quadraticCurveTo(s * 0.12, -s * 0.6, s * 0.34, -s * 0.62);
  g.stroke();
  g.restore();
}

/** An ink creature. `life` 1..0 shrinks it, `hurt` flashes it, `anger` 0..1 narrows its eyes. */
export function drawInk(
  g: CanvasRenderingContext2D, x: number, y: number, r: number, t: number,
  opts: { accent: string; hurt?: number; anger?: number; eyes?: number; seed?: number },
) {
  const { accent, hurt = 0, anger = 0, eyes = 2, seed = 1 } = opts;
  g.save();
  g.translate(x, y);
  const points = 26;
  const ring = (k: number) => {
    g.beginPath();
    for (let i = 0; i <= points; i++) {
      const a = (i / points) * Math.PI * 2;
      const spike = 1 + wobble(t * (1 + anger), seed + (i % points) * 0.7) * (0.11 + anger * 0.12) + hurt * wobble(t * 30, i) * 0.2;
      const rr = r * k * spike;
      const px = Math.cos(a) * rr * 1.25;
      const py = Math.sin(a) * rr * 0.86;
      if (i) g.lineTo(px, py); else g.moveTo(px, py);
    }
    g.closePath();
  };
  g.lineJoin = 'round';
  g.shadowColor = accent;
  g.shadowBlur = 26;
  ring(1);
  g.fillStyle = hurt > 0.4 ? accent : '#07040d';
  g.fill();
  g.shadowBlur = 0;
  g.strokeStyle = accent + 'aa';
  g.lineWidth = 2;
  g.stroke();
  // Drips.
  g.fillStyle = '#07040d';
  for (let i = 0; i < 5; i++) {
    const dx = (i - 2) * r * 0.42;
    const len = r * (0.25 + 0.3 * ((t * 0.35 + hash(i + seed)) % 1));
    g.beginPath();
    g.ellipse(dx, r * 0.72 + len * 0.6, r * 0.06, len, 0, 0, 7);
    g.fill();
  }
  const look = Math.sin(t * 0.7) * r * 0.05;
  for (let i = 0; i < eyes; i++) {
    const row = i % 2 ? 1 : -1;
    const ex = row * r * (0.3 + Math.floor(i / 2) * 0.3) + look;
    const ey = -r * 0.1 - Math.floor(i / 2) * r * 0.26;
    const er = r * (0.15 - Math.floor(i / 2) * 0.03);
    g.fillStyle = '#fff3d6';
    g.beginPath();
    g.ellipse(ex, ey, er, er * (1 - anger * 0.35) * (Math.sin(t * 0.8 + i * 0.1) > 0.985 ? 0.1 : 1), 0, 0, 7);
    g.fill();
    g.fillStyle = accent;
    g.beginPath();
    g.arc(ex + look * 0.8, ey + er * 0.15, er * 0.45, 0, 7);
    g.fill();
    g.strokeStyle = '#07040d';
    g.lineWidth = er * 0.7;
    g.beginPath();
    g.moveTo(ex - er * 1.2, ey - er * (row < 0 ? 1.35 - anger * 0.2 : 1.35 - anger * 0.9));
    g.lineTo(ex + er * 1.2, ey - er * (row < 0 ? 1.35 - anger * 0.9 : 1.35 - anger * 0.2));
    g.stroke();
  }
  g.restore();
}
