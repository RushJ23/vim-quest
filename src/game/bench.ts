/** The rules of an editing level: make the text match, in as few keys as you can. */
import type { Extension } from '@codemirror/state';
import { setRegister } from '../engine/pane';
import { Workspace } from '../engine/workspace';
import type { Bench } from '../content/types';

export type BenchEvent =
  | { type: 'edit' }
  | { type: 'progress'; wrong: number; was: number }
  | { type: 'message'; text: string }
  /** A ":" command Vim does not have, offered to the game: ":hint", ":map". */
  | { type: 'game'; command: string }
  | { type: 'leave' }
  | { type: 'win' }
  | { type: 'fail'; reason: string };

/** Pair up lines that differ, so the view can show which part of a line is wrong. */
export function pairLines(text: string, goal: string): { goalLine: number; line: number | null }[] {
  const wrongHere = wrongLines(text, goal);
  const wrongGoal = wrongLines(goal, text);
  // Match each goal line with the leftover line most like it.
  const left = new Set(wrongHere);
  const [a, b] = [text.split('\n'), goal.split('\n')];
  const alike = (x: string, y: string) => {
    let head = 0;
    while (head < Math.min(x.length, y.length) && x[head] === y[head]) head++;
    let tail = 0;
    while (tail < Math.min(x.length, y.length) - head && x[x.length - 1 - tail] === y[y.length - 1 - tail]) tail++;
    return (head + tail) / Math.max(1, x.length, y.length);
  };
  return wrongGoal.map((goalLine) => {
    let best: number | null = null;
    let score = 0.2;
    for (const line of left) {
      const k = alike(a[line], b[goalLine]);
      if (k > score) { score = k; best = line; }
    }
    if (best !== null) left.delete(best);
    return { goalLine, line: best };
  });
}

/** Lines that still differ from the goal. This is a boss's health. */
export function wrongLines(text: string, goal: string): number[] {
  const a = text.split('\n');
  const b = goal.split('\n');
  // Align by longest common subsequence so one missing line does not make the rest look wrong.
  const lcs = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const wrong: number[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length) {
    if (j < b.length && a[i] === b[j]) { i++; j++; }
    else if (j < b.length && lcs[i][j + 1] > lcs[i + 1][j]) j++;
    else wrong.push(i++);
  }
  return wrong;
}
/** Health is counted both ways, so missing lines hurt as much as extra ones. */
export function distance(text: string, goal: string): number {
  return Math.max(wrongLines(text, goal).length, wrongLines(goal, text).length);
}

export class BenchRun {
  readonly work: Workspace;
  keys: string[] = [];
  over = false;
  private events: BenchEvent[] = [];
  private lastText: string;
  private lastWrong: number;
  /** Key count when ":" was pressed, so game commands such as :hint cost nothing. */
  private beforeColon = 0;

  constructor(readonly level: Bench, extra?: Extension) {
    this.work = new Workspace({
      file: level.file, text: level.text, start: level.start, files: level.files, dirty: level.dirty, extra,
      onEx: (e) => {
        const { finish } = level;
        if (e.type === 'game') {
          this.events.push(e);
          return;
        }
        if (e.type === 'write') {
          if (level.dirty) this.fail('You saved the scribbles. :q! leaves without saving.');
          else if (finish === 'w') this.finishIf(this.matches(), 'Saved, but the page does not match yet.');
          return;
        }
        // Quit.
        if (finish === 'q!' && e.forced) this.finishIf(true);
        else if (finish === 'q' && !e.forced) this.finishIf(true);
        else if (finish === 'wq' && !e.forced) this.finishIf(this.matches(), 'You left before the page was right.', true);
        else if (finish === 'wq' || finish === 'w') this.fail('You left without saving.');
        else this.events.push({ type: 'leave' });
      },
    });
    for (const [name, text] of Object.entries(level.registers ?? {})) setRegister(name, text);
    this.lastText = this.allText();
    this.lastWrong = this.wrong();
  }

  get budgetLeft(): number | null { return this.level.budget ? this.level.budget - this.keys.length : null; }

  /** Files that have a goal, with their current text. */
  get targets(): { name: string; text: string; goal: string }[] {
    const { goalFiles, goal } = this.level;
    if (goalFiles) return Object.entries(goalFiles).map(([name, g]) => ({ name, text: this.work.textOf(name), goal: g }));
    const name = this.level.file ?? this.work.buffers.keys().next().value!;
    return [{ name, text: this.work.textOf(name), goal }];
  }
  matches(): boolean {
    const { endIn, endWindows } = this.level;
    return this.targets.every((t) => t.text === t.goal)
      && (!endIn || this.work.active.buffer === endIn)
      && (!endWindows || this.work.windows.length === endWindows);
  }
  wrong(): number { return this.targets.reduce((n, t) => n + distance(t.text, t.goal), 0); }
  private allText() { return this.targets.map((t) => t.text).join('\0'); }

  press(key: string): BenchEvent[] {
    if (this.over) return [];
    this.events = [];
    const { work } = this;
    if (key === ':' && work.pane.mode !== 'insert' && !work.pane.cmdline) this.beforeColon = this.keys.length;
    // A nervous Esc in Normal mode is a good habit, so it is free.
    if (key !== '<Esc>' || work.pane.mode !== 'normal' || work.isPending || work.pane.cmdline) this.keys.push(key);
    work.press(key);

    if (this.events.some((e) => e.type === 'game')) this.keys.length = this.beforeColon;
    if (work.message) this.events.push({ type: 'message', text: work.message });

    const text = this.allText();
    if (text !== this.lastText) {
      this.lastText = text;
      this.events.push({ type: 'edit' });
    }
    const settled = work.pane.mode === 'normal' && !work.isPending && !work.pane.cmdline;
    if (settled && !this.over) {
      const wrong = this.wrong();
      if (wrong !== this.lastWrong) {
        this.events.push({ type: 'progress', wrong, was: this.lastWrong });
        this.lastWrong = wrong;
      }
      if (!this.level.finish && this.matches()) this.finishIf(true);
    }
    if (!this.over && this.level.budget && this.keys.length >= this.level.budget) this.fail('Out of keystrokes.');
    return this.events;
  }

  private finishIf(ok: boolean, otherwise = '', fatal = false) {
    if (ok) { this.over = true; this.events.push({ type: 'win' }); }
    else if (fatal) this.fail(otherwise);
    else this.events.push({ type: 'message', text: otherwise });
  }
  private fail(reason: string) {
    if (this.over) return;
    this.over = true;
    this.events.push({ type: 'fail', reason });
  }

  destroy() { this.work.destroy(); }
}
