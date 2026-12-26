/** An editing level: the page on the left, how it should read on the right, a boss on top. */
import { RangeSetBuilder, StateEffect, StateField, type Extension } from '@codemirror/state';
import { Decoration, EditorView, drawSelection, lineNumbers, type DecorationSet } from '@codemirror/view';
import type { Bench } from '../content/types';
import { pairLines, wrongLines, type BenchEvent, type BenchRun } from '../game/bench';
import { h } from './dom';
import { sfx } from './sound';
import { drawInk, type Stage } from './stage';

const setWrong = StateEffect.define<number[]>();
const wrongField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    for (const e of tr.effects) {
      if (!e.is(setWrong)) continue;
      const b = new RangeSetBuilder<Decoration>();
      for (const n of e.value) {
        if (n < tr.state.doc.lines) { const { from } = tr.state.doc.line(n + 1); b.add(from, from, Decoration.line({ class: 'wrong' })); }
      }
      return b.finish();
    }
    return deco.map(tr.changes);
  },
  provide: (f) => EditorView.decorations.from(f),
});

export const editorLook: Extension = [
  lineNumbers(), drawSelection({ cursorBlinkRate: 0 }), wrongField,
  EditorView.theme({ '&': { backgroundColor: 'transparent' } }, { dark: true }),
];

export class BenchView {
  readonly el: HTMLElement;
  private goalEl = h('div.goal-text');
  private hurt = 0;
  private hp: number;
  private readonly maxHp: number;
  private shownHp: number;
  private bossAt = { x: 0, y: 0, r: 0 };
  private dying = 0;

  constructor(private stage: Stage, private run: BenchRun, private level: Bench) {
    this.maxHp = Math.max(1, run.wrong());
    this.hp = this.maxHp;
    this.shownHp = this.maxHp;
    this.el = h('div.bench', { className: `bench${level.boss ? ' has-boss' : ''}` },
      h('section.page', { 'aria-label': 'The page you edit' }, h('h2', {}, 'The page'), run.work.root),
      h('section.goal', { 'aria-label': 'Goal' }, h('h2', {}, 'Should read'), this.goalEl));
    this.refresh();
  }

  /** Redraw the goal, marking exactly the part of each line that is still wrong. */
  refresh() {
    const { run, level } = this;
    const files = run.targets;
    this.goalEl.replaceChildren(...files.map((f) => {
      const goal = f.goal.split('\n');
      const have = f.text.split('\n');
      const pairs = new Map(pairLines(f.text, f.goal).map((p) => [p.goalLine, p.line]));
      const box = h('div.goal-file', {}, files.length > 1 || level.files ? h('div.goal-name', {}, f.name) : null);
      goal.forEach((line, i) => {
        const row = h('div.goal-line');
        if (!pairs.has(i)) row.append(line || ' ');
        else {
          row.classList.add('todo');
          const src = pairs.get(i) == null ? '' : have[pairs.get(i)!];
          let a = 0;
          while (a < line.length && a < src.length && line[a] === src[a]) a++;
          let z = 0;
          while (z < line.length - a && z < src.length - a && line[line.length - 1 - z] === src[src.length - 1 - z]) z++;
          const mid = line.slice(a, line.length - z);
          row.append(line.slice(0, a), h('mark', {}, mid || (line ? '' : ' ')), line.slice(line.length - z));
          if (!mid && line) row.querySelector('mark')!.classList.add('gap');
        }
        box.append(row);
      });
      return box;
    }));
    if (level.finish === 'q!' || level.finish === 'q') this.goalEl.replaceChildren(h('p.goal-note', {}, level.finish === 'q' ? 'Nothing to fix. Just get out.' : 'Leave without saving.'));
    const end: string[] = [];
    if (level.endWindows) end.push(level.endWindows === 1 ? 'with one window open' : `with ${level.endWindows} windows open`);
    if (level.endIn) end.push(`in ${level.endIn}`);
    if (end.length) this.goalEl.append(h('p.goal-note', {}, `Finish ${end.reverse().join(', ')}.`));
    if (level.finish === 'w' || level.finish === 'wq') this.goalEl.append(h('p.goal-note', {}, level.finish === 'w' ? 'Then save it.' : 'Then save and quit.'));
    for (const w of run.work.windows) {
      const target = files.find((f) => f.name === w.buffer);
      const wrong = target && !level.dirty ? wrongLines(target.text, target.goal) : [];
      w.pane.view.dispatch({ effects: setWrong.of(wrong) });
    }
  }

  apply(events: BenchEvent[]) {
    const { stage } = this;
    for (const e of events) {
      if (e.type === 'edit') {
        this.refresh();
        const c = this.spot;
        if (c) stage.burst(c.x, c.y, stage.palette.glow, 4, 70, 60);
      } else if (e.type === 'progress') {
        this.hp = Math.min(this.maxHp, e.wrong);
        const c = this.spot;
        if (e.wrong < e.was) {
          if (c) stage.burst(c.x, c.y, stage.palette.glow, 18, 200);
          if (this.level.boss) {
            this.hurt = 1;
            stage.shake(0.25);
            stage.burst(this.bossAt.x, this.bossAt.y, stage.palette.accent, 30, 320);
            stage.float(this.bossAt.x + 60, this.bossAt.y - 30, `-${e.was - e.wrong}`, stage.palette.glow, 30);
            sfx.hit();
          } else sfx.ember(Math.max(0, this.maxHp - e.wrong));
        }
      } else if (e.type === 'win') {
        this.hp = 0;
        this.dying = 1;
        if (this.level.boss) { stage.shake(0.6); stage.burst(this.bossAt.x, this.bossAt.y, stage.palette.accent, 110, 620); sfx.hit(); }
      }
    }
  }

  get spot(): { x: number; y: number } | null {
    const { view } = this.run.work.pane;
    try {
      const c = view.coordsAtPos(view.state.selection.main.head);
      return c && { x: c.left + 5, y: (c.top + c.bottom) / 2 };
    } catch { return null; }
  }

  paint(g: CanvasRenderingContext2D, t: number, dt: number) {
    const { stage, level } = this;
    const { palette } = stage;
    const c = this.spot;
    if (c) {
      const pool = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, 320);
      pool.addColorStop(0, palette.glow + '33');
      pool.addColorStop(1, palette.glow + '00');
      g.fillStyle = pool;
      g.fillRect(0, 0, stage.w, stage.h);
    }
    if (!level.boss) return;
    this.shownHp += (this.hp - this.shownHp) * Math.min(1, dt * 5);
    this.hurt = Math.max(0, this.hurt - dt * 2.4);
    if (this.dying) this.dying = Math.max(0.0001, this.dying - dt * 1.5);
    const k = this.shownHp / this.maxHp;
    const left = this.run.budgetLeft ?? 1;
    const anger = 1 - left / (level.budget ?? 1);
    const r = (34 + 30 * k) * (this.dying || 1);
    this.bossAt = { x: stage.w / 2 + Math.sin(t * 0.6) * 30, y: 148 + Math.sin(t * 1.1) * 6, r };
    if (r > 2) drawInk(g, this.bossAt.x, this.bossAt.y, r, t, { accent: palette.accent, hurt: this.hurt, anger, eyes: level.boss.startsWith('The Blot') ? 6 : 2 + (level.unit % 3), seed: level.unit });
  }

  get health() { return Math.max(0, this.hp / this.maxHp); }
}
