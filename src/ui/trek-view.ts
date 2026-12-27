/** Draws a trek: letters as floor, light around Wick, ink, embers, the lantern and the tide. */
import type { Trek } from '../content/types';
import type { TrekEvent, TrekRun } from '../game/trek';
import type { Spot } from '../engine/pane';
import { sfx } from './sound';
import { calm, drawFlame, drawInk, drawMoth, wobble, type Stage } from './stage';

const mix = (a: string, b: string, k: number) => {
  const p = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  const c = [0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * k));
  return `#${c.map((n) => n.toString(16).padStart(2, '0')).join('')}`;
};

const MOON = '#bfd8ff';

export class TrekView {
  private lines: string[];
  private cw = 20;
  private lh = 44;
  private ox = 0;
  private oy = 0;
  private lit: Float32Array[];
  private from: Spot;
  private hop = 1;
  private mood: 'ok' | 'ouch' | 'joy' = 'ok';
  private moodFor = 0;
  private moth = { x: 0, y: 0 };
  private gateGlow = 0;
  private floodAt = new Map<number, number>();
  private time = 0;
  /** First line on screen, easing towards where the pane says it is. */
  private top = 0;
  /** Set while a "/" search is being typed, to light up the matches. */
  query = '';

  constructor(
    private stage: Stage, private run: TrekRun, private level: Trek,
    private colors: [string, string, string], private heat: number,
  ) {
    this.lines = level.text.split('\n');
    this.lit = this.lines.map((l) => new Float32Array(Math.max(1, l.length)));
    this.from = run.pane.cursor;
    this.top = run.pane.top;
    this.layout();
    const at = this.xy(this.from);
    this.moth = { x: at.x + 40, y: at.y - 60 };
    this.light(this.from);
  }

  private get rows() { return this.level.view ?? this.lines.length; }
  private shown(line: number) { return line >= this.top - 0.5 && line <= this.top + this.rows - 0.5; }

  private layout() {
    const { w, h } = this.stage;
    const n = this.rows;
    const cols = Math.max(...this.lines.map((l) => l.length));
    const room = { w: w - 170, h: h - 330 };
    this.cw = Math.max(9, Math.min(34, room.w / cols, (room.h / n) / 1.5));
    this.lh = Math.min(this.cw * 2.2, Math.max(this.cw * 1.45, room.h / n));
    this.ox = (w - cols * this.cw) / 2 + 14;
    this.oy = 110 + Math.max(0, (room.h - n * this.lh) / 2) + this.lh * 0.5;
  }
  /** Centre of a cell. */
  private xy(s: Spot) { return { x: this.ox + (s.ch + 0.5) * this.cw, y: this.oy + (s.line - this.top) * this.lh }; }

  private light(at: Spot) { this.lit[at.line][at.ch] = 1; }

  apply(events: TrekEvent[]) {
    const { palette } = this.stage;
    for (const e of events) {
      if (e.type === 'move') {
        this.from = e.from;
        this.hop = 0;
        const cells = Math.abs(e.to.ch - e.from.ch) + Math.abs(e.to.line - e.from.line);
        if (cells > 1) {
          sfx.leap(Math.min(cells, 40));
          // Everything flown over catches a little light.
          if (e.from.line === e.to.line) {
            for (let c = Math.min(e.from.ch, e.to.ch); c <= Math.max(e.from.ch, e.to.ch); c++) this.lit[e.to.line][c] = Math.max(this.lit[e.to.line][c], 0.45);
          }
          if (cells >= 20) { const p = this.xy(e.to); this.stage.float(p.x, p.y - this.lh, `${cells} tiles!`, palette.glow, 17); }
        } else sfx.step();
        this.light(e.to);
      } else if (e.type === 'bump') {
        const p = this.xy(e.to);
        this.stage.burst(p.x, p.y, palette.accent, 10, 120);
        this.stage.shake(0.18);
        this.feel('ouch');
        sfx.bump();
      } else if (e.type === 'ember') {
        const p = this.xy(e.at);
        this.stage.burst(p.x, p.y, palette.glow, 22, 200);
        this.feel('joy');
        sfx.ember(this.level.map.embers.length - e.left);
      } else if (e.type === 'page') {
        const p = this.xy(e.at);
        this.stage.burst(p.x, p.y, '#fff3d6', 26, 220);
        this.stage.float(p.x, p.y - 20, 'A lost page!', '#fff3d6', 22);
        sfx.page();
      } else if (e.type === 'unlit' || e.type === 'locked' || e.type === 'cold') sfx.no();
      else if (e.type === 'scroll') sfx.leap(8);
      else if (e.type === 'flood') { this.floodAt.set(e.line, 0); sfx.flood(); this.stage.shake(0.12); }
      else if (e.type === 'win') {
        const p = this.xy(this.level.map.gate);
        this.stage.burst(p.x, p.y, palette.glow, 60, 380);
        this.feel('joy');
        this.lit.forEach((l) => l.fill(1));
      }
    }
  }
  private feel(m: 'ouch' | 'joy') { this.mood = m; this.moodFor = 0.7; }

  paint(g: CanvasRenderingContext2D, t: number, dt: number) {
    this.time = t;
    this.layout();
    const { run, level, stage } = this;
    const gap = run.pane.top - this.top;
    this.top = calm() || Math.abs(gap) < 0.02 ? run.pane.top : this.top + gap * Math.min(1, dt * 14);
    const { palette } = stage;
    const cur = run.pane.cursor;
    this.hop = Math.min(1, this.hop + dt / (calm() ? 0.001 : 0.13));
    if ((this.moodFor -= dt) < 0) this.mood = 'ok';
    const a = this.xy(this.from);
    const b = this.xy(cur);
    const k = 1 - (1 - this.hop) ** 3;
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const wick = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * Math.min(46, dist * 0.22) };

    // Light on the shelves around Wick.
    const pool = g.createRadialGradient(wick.x, wick.y, 0, wick.x, wick.y, 260);
    pool.addColorStop(0, palette.glow + '3a');
    pool.addColorStop(1, palette.glow + '00');
    g.fillStyle = pool;
    g.fillRect(0, 0, stage.w, stage.h);

    if (level.view) this.paintWindow(g, t);
    this.paintText(g, wick);
    this.paintInk(g, t);
    this.paintGate(g, t, dt);
    this.paintItems(g, t);
    this.paintTide(g, t, dt);

    const s = Math.min(this.lh * 0.95, this.cw * 2.1);
    const moving = this.hop < 1;
    drawFlame(g, wick.x, wick.y + this.lh * 0.36, s, t, this.colors, {
      lean: moving ? Math.sign(a.x - b.x) * 0.7 : 0, stretch: moving ? 1 + Math.sin(k * Math.PI) * 0.18 : 1, mood: this.mood, heat: this.heat,
    });
    if (moving && dist > this.cw * 1.5 && !calm()) {
      for (let i = 0; i < 3; i++) {
        stage.puff({ x: wick.x, y: wick.y, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, life: 0.4, max: 0.4, size: 3.5, color: this.colors[0], gravity: -40 });
      }
    } else if (Math.random() < dt * 5 && !calm()) {
      stage.puff({ x: wick.x + (Math.random() - 0.5) * 8, y: wick.y - s * 0.5, vx: (Math.random() - 0.5) * 14, vy: -26, life: 0.9, max: 0.9, size: 1.8, color: this.colors[2], gravity: -20 });
    }

    const want = { x: wick.x + 46 + Math.sin(t * 0.9) * 16, y: wick.y - this.lh * 0.9 - 22 + Math.sin(t * 1.7) * 9 };
    this.moth.x += (want.x - this.moth.x) * Math.min(1, dt * 3.2);
    this.moth.y += (want.y - this.moth.y) * Math.min(1, dt * 3.2);
    drawMoth(g, this.moth.x, this.moth.y, 13, t);
    if (level.boss) this.paintBoss(g, t);
  }

  private paintText(g: CanvasRenderingContext2D, wick: { x: number; y: number }) {
    const { palette } = this.stage;
    const size = Math.min(this.cw * 1.62, this.lh * 0.7);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const cur = this.run.pane.cursor.line;
    const hits = this.matches();
    const shades = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => mix(mix(palette.deep, '#a99fc6', 0.66), '#fff1d2', i / 8));
    this.lines.forEach((row, line) => {
      if (!this.shown(line)) return;
      const { y } = this.xy({ line, ch: 0 });
      // A shelf edge under each line.
      g.fillStyle = palette.deep;
      g.globalAlpha = 0.9;
      g.fillRect(this.ox - 6, y + this.lh * 0.4, Math.max(1, row.length) * this.cw + 12, 2);
      g.globalAlpha = 1;
      g.font = `400 ${Math.max(10, size * 0.62)}px "Commit Mono", monospace`;
      g.fillStyle = line === cur ? palette.glow : mix(palette.deep, '#a79cc8', 0.5);
      g.textAlign = 'right';
      g.fillText(String(line + 1), this.ox - 18, y);
      g.textAlign = 'center';
      g.font = `500 ${size}px "Commit Mono", monospace`;
      for (let ch = 0; ch < row.length; ch++) {
        if (row[ch] === ' ') continue;
        const x = this.ox + (ch + 0.5) * this.cw;
        const d = Math.hypot(x - wick.x, y - wick.y);
        const bright = Math.max(this.lit[line][ch] * 0.75, 1 - d / 250);
        if (hits.has(`${line}:${ch}`)) {
          g.fillStyle = palette.accent + '66';
          g.fillRect(x - this.cw / 2, y - this.lh * 0.38, this.cw, this.lh * 0.72);
        }
        g.fillStyle = shades[Math.round(Math.max(0, Math.min(1, bright)) * 8)];
        g.fillText(row[ch], x, y);
      }
    });
  }

  /** For pages taller than the window: its edges, what lies beyond them, and the moonbeam. */
  private paintWindow(g: CanvasRenderingContext2D, t: number) {
    const { glow } = this.stage.palette;
    const { level, run } = this;
    const cols = Math.max(...this.lines.map((l) => l.length));
    const left = this.ox - 64;
    const width = cols * this.cw + 100;
    const top = this.oy - this.lh * 0.5;
    const height = this.rows * this.lh;
    if (level.map.moons.length) {
      const y = top + Math.floor(this.rows / 2) * this.lh;
      const beam = g.createLinearGradient(left, 0, left + width, 0);
      const k = Math.round(46 + Math.sin(t * 1.4) * 10).toString(16).padStart(2, '0');
      beam.addColorStop(0, MOON + '10');
      beam.addColorStop(0.5, MOON + k);
      beam.addColorStop(1, MOON + '10');
      g.fillStyle = beam;
      g.fillRect(left, y, width, this.lh);
    }
    g.strokeStyle = glow + '55';
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(left, top - 6, width, height + 12, 10);
    g.stroke();
    const { pane } = run;
    const things = [...run.embers, ...(run.gateOpen ? [level.map.gate] : [])];
    const say = (n: number, lines: number, arrow: string, y: number) => {
      if (lines <= 0) return;
      const what = run.gateOpen ? 'the lantern' : n === 1 ? 'an ember' : `${n} embers`;
      g.font = '600 16px Alegreya, serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = n ? glow : '#b9b0d0';
      g.fillText(`${arrow} ${lines} more ${lines === 1 ? 'line' : 'lines'}${n ? `, and ${what}` : ''}`, left + width / 2, y);
    };
    say(things.filter((e) => e.line < pane.top).length, pane.top, '▲', top - 20);
    say(things.filter((e) => e.line >= pane.top + this.rows).length, this.lines.length - pane.top - this.rows, '▼', top + height + 22);
  }

  private matches(): Set<string> {
    const out = new Set<string>();
    if (this.query.length < 1) return out;
    const q = this.query;
    this.lines.forEach((row, line) => {
      for (let i = row.indexOf(q); i >= 0; i = row.indexOf(q, i + 1)) {
        for (let c = 0; c < q.length; c++) out.add(`${line}:${i + c}`);
      }
    });
    return out;
  }

  private paintInk(g: CanvasRenderingContext2D, t: number) {
    const { accent } = this.stage.palette;
    const cells = this.level.map.ink;
    const r = Math.min(this.cw * 0.72, this.lh * 0.44);
    const tall = this.lh * 0.4;
    for (const pass of [0, 1]) {
      g.fillStyle = pass ? '#07040d' : accent + '88';
      for (const c of cells) {
        const { x, y } = this.xy(c);
        const j = wobble(t * 0.8, c.ch * 1.3 + c.line * 2.1);
        g.beginPath();
        g.ellipse(x + j * 1.5, y + j * 2, r + (pass ? 0 : 1.6), tall + j * 1.5 + (pass ? 0 : 1.6), 0, 0, 7);
        g.fill();
      }
    }
    // A few puddles are watching.
    g.fillStyle = '#fff3d6';
    cells.forEach((c, i) => {
      if (i % 7 !== 3 || Math.sin(t * 0.6 + i) < -0.4) return;
      const { x, y } = this.xy(c);
      for (const side of [-1, 1]) {
        g.beginPath();
        g.ellipse(x + side * this.cw * 0.24, y - 1, 2.2, 3, 0, 0, 7);
        g.fill();
      }
    });
  }

  private paintItems(g: CanvasRenderingContext2D, t: number) {
    const { glow } = this.stage.palette;
    this.run.embers.forEach((e, i) => {
      if (!this.shown(e.line)) return;
      const { x, y } = this.xy(e);
      const moon = this.level.map.moons.some((m) => m.line === e.line && m.ch === e.ch);
      const tint = moon ? MOON : glow;
      const s = Math.min(15, this.cw * 0.72) * (1 + Math.sin(t * 4 + i) * 0.12);
      const halo = g.createRadialGradient(x, y, 0, x, y, s * 3);
      halo.addColorStop(0, tint + '99');
      halo.addColorStop(1, tint + '00');
      g.fillStyle = halo;
      g.fillRect(x - s * 3, y - s * 3, s * 6, s * 6);
      // A ring round the letter, so you can still read which one it is.
      g.strokeStyle = tint;
      g.lineWidth = 2.4;
      g.beginPath();
      if (moon) g.arc(x, y, s * 1.2, 0, 7);
      else { g.moveTo(x, y - s * 1.35); g.lineTo(x + s, y); g.lineTo(x, y + s * 1.35); g.lineTo(x - s, y); }
      g.closePath();
      g.stroke();
      this.letterOn(g, e, '#fff');
      this.distanceTag(g, e, y - s * 1.35 - 9);
    });
    for (const p of this.run.pages.filter((q) => this.shown(q.line))) {
      const { x, y } = this.xy(p);
      g.save();
      g.translate(x, y + Math.sin(t * 2) * 3);
      g.rotate(Math.sin(t * 1.3) * 0.15);
      g.fillStyle = '#fff3d6';
      g.fillRect(-8, -11, 16, 22);
      g.fillStyle = '#a58c6a';
      for (let i = 0; i < 4; i++) g.fillRect(-5, -7 + i * 4.5, i === 3 ? 6 : 10, 1.6);
      g.restore();
    }
  }

  /** f and / need you to read the letter under an ember. */
  private letterOn(g: CanvasRenderingContext2D, at: Spot, color: string) {
    const { x, y } = this.xy(at);
    g.font = `700 ${Math.min(this.cw * 1.3, this.lh * 0.56)}px "Commit Mono", monospace`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.fillText(this.lines[at.line][at.ch] ?? '', x, y);
  }

  /** While counts are new, show how far away things in your row or column are. */
  private distanceTag(g: CanvasRenderingContext2D, at: Spot, y: number) {
    if (this.level.unit !== 2 || !(this.level.cards.includes('count') || this.level.uses.includes('count'))) return;
    const cur = this.run.pane.cursor;
    const n = at.line === cur.line ? Math.abs(at.ch - cur.ch) : at.ch === cur.ch ? Math.abs(at.line - cur.line) : 0;
    if (n < 2) return;
    g.font = '700 17px "Commit Mono", monospace';
    g.textAlign = 'center';
    g.fillStyle = '#fff';
    g.fillText(String(n), this.xy(at).x, y);
  }

  private paintGate(g: CanvasRenderingContext2D, t: number, dt: number) {
    const open = this.run.gateOpen;
    this.gateGlow += ((open ? 1 : 0) - this.gateGlow) * Math.min(1, dt * 4);
    if (!this.shown(this.level.map.gate.line)) return;
    const { x, y } = this.xy(this.level.map.gate);
    const { glow } = this.stage.palette;
    const w = Math.max(24, this.cw * 1.5);
    const hh = this.lh * 0.98;
    const lit = this.gateGlow;
    if (lit > 0.05) {
      const halo = g.createRadialGradient(x, y, 0, x, y, 100 + Math.sin(t * 3) * 10);
      halo.addColorStop(0, glow + 'aa');
      halo.addColorStop(1, glow + '00');
      g.globalAlpha = lit;
      g.fillStyle = halo;
      g.fillRect(x - 120, y - 120, 240, 240);
      g.globalAlpha = 1;
    }
    g.strokeStyle = open ? glow : '#b9b0d0';
    g.lineWidth = 2.5;
    g.beginPath();
    g.roundRect(x - w / 2, y - hh / 2 + 4, w, hh - 6, 6);
    g.moveTo(x - w * 0.34, y - hh / 2 + 4);
    g.quadraticCurveTo(x, y - hh / 2 - 10, x + w * 0.34, y - hh / 2 + 4);
    g.stroke();
    this.letterOn(g, this.level.map.gate, open ? '#fff' : '#b9b0d0');
    this.distanceTag(g, this.level.map.gate, y - hh / 2 - 16);
    if (!open) {
      g.fillStyle = '#b9b0d0';
      g.font = '600 14px Alegreya, serif';
      g.textAlign = 'center';
      const label = `${this.run.embers.length} left`;
      const width = g.measureText(label).width + 12;
      const at = y + hh / 2 + 11;
      g.fillStyle = 'rgba(7,4,13,.85)';
      g.beginPath();
      g.roundRect(x - width / 2, at - 9, width, 18, 9);
      g.fill();
      g.fillStyle = '#d6cfe8';
      g.fillText(label, x, at);
    }
  }

  private paintTide(g: CanvasRenderingContext2D, t: number, dt: number) {
    const { tide } = this.level;
    if (!tide) return;
    const { accent } = this.stage.palette;
    const left = this.ox - 60;
    const right = this.ox + Math.max(...this.lines.map((l) => l.length)) * this.cw + 40;
    const top = tide.from === 'top';
    let depth = 0;
    for (const [line, p] of this.floodAt) {
      const v = Math.min(1, p + dt * 2.5);
      this.floodAt.set(line, v);
      depth += v;
    }
    const edge = top ? this.oy - this.lh * 0.5 + depth * this.lh : this.oy + (this.lines.length - 0.5) * this.lh - depth * this.lh;
    const back = top ? this.oy - this.lh * 0.5 - 26 : this.oy + (this.lines.length - 0.5) * this.lh + 26;
    g.beginPath();
    g.moveTo(left, back);
    for (let x = left; x <= right; x += 12) g.lineTo(x, edge + wobble(t * 1.3, x * 0.02) * 9 + (top ? 0 : -2));
    g.lineTo(right, back);
    g.closePath();
    g.fillStyle = 'rgba(7,4,13,.95)';
    g.fill();
    g.strokeStyle = accent;
    g.lineWidth = 2;
    g.stroke();
    // The line that goes next trembles.
    const soon = this.run.keysToFlood ?? 99;
    if (soon <= 4) {
      const next = top ? this.run.flooded : this.lines.length - 1 - this.run.flooded;
      if (next >= 0 && next < this.lines.length) {
        g.fillStyle = accent;
        g.globalAlpha = 0.1 + 0.12 * (Math.sin(t * 9) * 0.5 + 0.5) + (4 - soon) * 0.03;
        g.fillRect(left, this.oy + (next - 0.5) * this.lh, right - left, this.lh);
        g.globalAlpha = 1;
      }
    }
  }

  private paintBoss(g: CanvasRenderingContext2D, t: number) {
    const top = this.level.tide?.from === 'top';
    const y = top ? this.oy - this.lh * 0.5 + this.run.flooded * this.lh - 26 : this.oy + (this.lines.length - 0.5 - this.run.flooded) * this.lh + 30;
    drawInk(g, this.stage.w * 0.5 + Math.sin(t * 0.5) * 120, y, 44, t, { accent: this.stage.palette.accent, anger: 0.6, eyes: 4, seed: 3 });
  }

  /** Where Wick is on screen. */
  get spot() { return this.xy(this.run.pane.cursor); }
  get now() { return this.time; }
}
