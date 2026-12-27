import type { Spot } from '../engine/pane';

/** Marks sitting on top of the text of a trek. */
export interface TrekMap {
  embers: Spot[];
  ink: Spot[];
  pages: Spot[];
  gate: Spot;
  /** Embers that only come loose while their line is in the middle of the window. */
  moons: Spot[];
}

/** Ink that floods the trek, one line for every `every` keystrokes. */
export interface Tide { from: 'top' | 'bottom'; every: number; delay: number }

interface Base {
  id: string;
  unit: number;
  title: string;
  /** What Tilde says when the level opens. */
  brief: string;
  /** Skills shown as intro cards first. */
  cards: string[];
  /** Skills this level practises, for the drill scheduler. */
  uses: string[];
  text: string;
  start: Spot;
  /** Keys that finish the level. Their count is par. Replayed in tests. */
  solution: string;
  /** Show the solution as keycaps, one key at a time. */
  guided: boolean;
  /** Shown when the player types :hint. */
  hint?: string;
}

export interface Trek extends Base {
  kind: 'trek';
  map: TrekMap;
  tide?: Tide;
  boss?: string;
  /** Lines on screen at once, when the page is taller than that. */
  view?: number;
}

export interface Bench extends Base {
  kind: 'bench';
  goal: string;
  /** An ex command that must be the last thing you do, e.g. "wq". */
  finish?: string;
  /** The buffer already has unsaved changes when the level opens. */
  dirty?: boolean;
  /** Registers filled before the level starts. */
  registers?: Record<string, string>;
  /** A boss fight: named creature, limited keystrokes. */
  boss?: string;
  budget?: number;
  /** Extra files for the buffers unit. The level's own text is `file`. */
  file?: string;
  files?: Record<string, string>;
  goalFiles?: Record<string, string>;
  /** For levels about looking, not editing: the file that must be in the active window. */
  endIn?: string;
  /** Number of windows that must be open at the end. */
  endWindows?: number;
}

export type Level = Trek | Bench;

export interface Unit {
  n: number;
  name: string;
  topic: string;
  story: string;
  /** Region colours: background, far shapes, text, accent. */
  palette: { bg: string; deep: string; glow: string; accent: string };
  levels: Level[];
}
