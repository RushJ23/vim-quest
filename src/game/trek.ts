/** The rules of a trek, with no drawing. The game, the tests and the solver all run this. */
import { Pane, type Spot } from '../engine/pane';
import type { Trek } from '../content/types';
import { isLit, type Allowed } from './moves';

export type TrekEvent =
  | { type: 'move'; from: Spot; to: Spot }
  | { type: 'bump'; from: Spot; to: Spot }
  | { type: 'ember'; at: Spot; left: number }
  | { type: 'page'; at: Spot }
  | { type: 'unlit'; key: string }
  | { type: 'locked' }
  /** Standing on a moon ember outside the moonlight. */
  | { type: 'cold' }
  | { type: 'scroll' }
  | { type: 'message'; text: string }
  | { type: 'game'; command: string }
  | { type: 'flood'; line: number }
  | { type: 'win' }
  | { type: 'fail'; reason: string };

const same = (a: Spot, b: Spot) => a.line === b.line && a.ch === b.ch;
const cell = (s: Spot) => `${s.line}:${s.ch}`;

export class TrekRun {
  readonly pane: Pane;
  keys: string[] = [];
  embers: Spot[];
  pages: Spot[];
  flooded = 0;
  over = false;
  private ink: Set<string>;
  private typed: string[] = [];
  private command: string | null = null;

  constructor(readonly level: Trek, private allowed: Allowed, parent?: HTMLElement) {
    this.pane = new Pane(level.text, level.start, parent);
    if (level.view) this.pane.showOnly(level.view);
    this.embers = [...level.map.embers];
    this.pages = [...level.map.pages];
    this.ink = new Set(level.map.ink.map(cell));
    // Every ":" command in a trek is for the game. :q walks out.
    this.pane.ex = { owns: () => true, run: (line) => { this.command = line.trim(); } };
  }

  get gateOpen(): boolean { return this.embers.length === 0; }

  isFlooded(line: number): boolean {
    const { tide } = this.level;
    if (!tide) return false;
    const total = this.pane.lines.length;
    return tide.from === 'top' ? line < this.flooded : line >= total - this.flooded;
  }
  isInk(s: Spot): boolean { return this.ink.has(cell(s)) || this.isFlooded(s.line); }
  /** Keys left until the ink takes another line. */
  get keysToFlood(): number | null {
    const { tide } = this.level;
    if (!tide) return null;
    const next = tide.delay + (this.flooded + 1) * tide.every;
    return next - this.keys.length;
  }

  press(key: string): TrekEvent[] {
    if (this.over) return [];
    const events: TrekEvent[] = [];
    const { pane } = this;
    const from = pane.cursor;
    const { top } = pane;

    if ((key === ':' && pane.atCommandStart) || pane.cmdline?.prefix === ':') {
      pane.press(key); // free of charge, and the ink waits
      if (this.command === null) return [];
      const command = /^q/.test(this.command) ? 'map' : this.command;
      this.command = null;
      return [{ type: 'game', command }];
    }
    if (key === '<Esc>' && !pane.isPending && !pane.cmdline) return [];

    if (pane.atCommandStart && key !== '<Esc>') {
      if (!pane.isPending) this.typed = [];
      const typing = [...this.typed.filter((k) => !/^\d$/.test(k) || this.typed.length === 0), key];
      if (!isLit(typing, this.allowed)) return [{ type: 'unlit', key }];
      this.typed.push(key);
    } else if (!pane.cmdline && key !== '<Esc>') {
      const word = this.typed.filter((k) => !/^\d$/.test(k));
      if (!isLit([...word, key], this.allowed)) {
        pane.press('<Esc>');
        this.typed = [];
        return [{ type: 'unlit', key: word.join('') + key }];
      }
    }

    pane.press(key);
    this.keys.push(key);
    if (!pane.isPending && !pane.cmdline) this.typed = [];

    const to = pane.cursor;
    if (!pane.cmdline && !same(from, to)) {
      if (this.isInk(to)) {
        pane.setCursor(from);
        pane.top = top;
        events.push({ type: 'bump', from, to });
      } else {
        events.push({ type: 'move', from, to });
        this.land(to, events);
      }
    } else if (pane.top !== top) {
      events.push({ type: 'scroll' });
      this.land(to, events);
    }
    if (pane.message) events.push({ type: 'message', text: pane.message });
    if (!this.over) this.rise(events);
    return events;
  }

  private land(at: Spot, events: TrekEvent[]) {
    const ember = this.embers.findIndex((e) => same(e, at));
    const cold = this.level.map.moons.some((m) => same(m, at)) && this.pane.middle !== at.line;
    if (ember >= 0 && cold) events.push({ type: 'cold' });
    else if (ember >= 0) {
      this.embers.splice(ember, 1);
      events.push({ type: 'ember', at, left: this.embers.length });
    }
    const page = this.pages.findIndex((e) => same(e, at));
    if (page >= 0) {
      this.pages.splice(page, 1);
      events.push({ type: 'page', at });
    }
    if (same(at, this.level.map.gate)) {
      if (this.gateOpen) { this.over = true; events.push({ type: 'win' }); }
      else events.push({ type: 'locked' });
    }
  }

  private rise(events: TrekEvent[]) {
    const { tide } = this.level;
    if (!tide) return;
    const level = Math.max(0, Math.floor((this.keys.length - tide.delay) / tide.every));
    while (this.flooded < level) {
      this.flooded++;
      const total = this.pane.lines.length;
      events.push({ type: 'flood', line: tide.from === 'top' ? this.flooded - 1 : total - this.flooded });
    }
    const drowned = this.isFlooded(this.pane.cursor.line);
    const lost = this.embers.some((e) => this.isFlooded(e.line)) || this.isFlooded(this.level.map.gate.line);
    if (drowned || lost) {
      this.over = true;
      events.push({ type: 'fail', reason: drowned ? 'The ink caught you.' : 'The ink swallowed an ember.' });
    }
  }

  destroy() { this.pane.destroy(); }
}
