/** Progress, kept in localStorage. No account, no server. */
import { LEVELS } from '../content';
import type { Level } from '../content/types';
import { grade, newCard, type CardState, type Grade } from './srs';

export interface Save {
  v: 2;
  levels: Record<string, { sparks: number; best: number; plays: number }>;
  skills: Record<string, CardState>;
  pages: number[];
  streak: { last: string; days: number; best: number };
  /** Three-spark finishes in a row. */
  heat: number;
  flame: number;
  mute: boolean;
  seen: string[];
  unlocked: boolean;
}

const KEY = 'vim-quest';
const fresh = (): Save => ({
  v: 2, levels: {}, skills: {}, pages: [], streak: { last: '', days: 0, best: 0 },
  heat: 0, flame: 0, mute: false, seen: [], unlocked: false,
});

/** Version 2 added levels in the middle of some units. Old number -> new number. */
const MOVED: Record<string, string> = {
  '4-5': '4-9', '4-6': '4-10',
  '6-2': '6-3', '6-3': '6-5', '6-4': '6-6', '6-5': '6-9',
  '12-6': '12-8', '15-4': '15-6', '16-5': '16-8',
};
const moveLevels = (levels: Save['levels']): Save['levels'] =>
  Object.fromEntries(Object.entries(levels).map(([id, r]) => [MOVED[id] ?? id, r]));

export function load(): Save {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (raw?.v === 1) return { ...fresh(), ...raw, v: 2, levels: moveLevels(raw.levels ?? {}) };
    if (raw?.v === 2) return { ...fresh(), ...raw };
  } catch { /* corrupted or blocked storage: start again */ }
  return fresh();
}
export function store(save: Save) {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode: play on without saving */ }
}

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function touchStreak(save: Save, now = new Date()) {
  const today = dayKey(now);
  if (save.streak.last === today) return;
  const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  save.streak.days = save.streak.last === yesterday ? save.streak.days + 1 : 1;
  save.streak.best = Math.max(save.streak.best, save.streak.days);
  save.streak.last = today;
}

/** Three sparks for par or better, two for close, one for getting there. */
export function sparksFor(keys: number, par: number): number {
  if (keys <= par) return 3;
  return keys <= Math.ceil(par * 1.5) + 1 ? 2 : 1;
}

export function finishLevel(save: Save, level: Level, keys: number, par: number, stumbles: number, now = new Date()) {
  const sparks = sparksFor(keys, par);
  const old = save.levels[level.id];
  save.levels[level.id] = {
    sparks: Math.max(sparks, old?.sparks ?? 0), best: Math.min(keys, old?.best ?? Infinity), plays: (old?.plays ?? 0) + 1,
  };
  save.heat = sparks === 3 ? save.heat + 1 : 0;
  const result: Grade = stumbles > 1 ? 'miss' : sparks === 3 && !stumbles ? 'good' : 'ok';
  for (const id of new Set([...level.cards, ...level.uses])) {
    save.skills[id] = grade(save.skills[id] ?? newCard(now), result, now);
  }
  touchStreak(save, now);
  return { sparks, firstTime: !old, improved: !!old && sparks > old.sparks };
}

export const isDone = (save: Save, id: string) => !!save.levels[id];
export function isOpen(save: Save, level: Level): boolean {
  if (save.unlocked) return true;
  const i = LEVELS.indexOf(level);
  return i <= 0 || isDone(save, LEVELS[i - 1].id) || isDone(save, level.id);
}
export const nextLevel = (save: Save): Level => LEVELS.find((l) => !isDone(save, l.id)) ?? LEVELS[LEVELS.length - 1];
export const totalSparks = (save: Save) => Object.values(save.levels).reduce((n, l) => n + l.sparks, 0);
export const learned = (save: Save) => Object.keys(save.skills);

/** Flame colours, earned with sparks. [outer, inner, glow] */
export const FLAMES: { name: string; need: number; colors: [string, string, string] }[] = [
  { name: 'Candle', need: 0, colors: ['#ff8a3d', '#ffe08a', '#ffb454'] },
  { name: 'Copper', need: 20, colors: ['#2fc48d', '#d6ffd9', '#5fe0a8'] },
  { name: 'Gas ring', need: 50, colors: ['#3f7bff', '#cfe4ff', '#6da5ff'] },
  { name: 'Rose', need: 90, colors: ['#ff4f87', '#ffd6e2', '#ff86ab'] },
  { name: 'Violet hour', need: 140, colors: ['#8a4dff', '#ecdcff', '#b38bff'] },
  { name: 'White heat', need: 200, colors: ['#cfd8ff', '#ffffff', '#f0f3ff'] },
  { name: 'Ink-proof', need: 260, colors: ['#1d1029', '#ff4f79', '#ff7a9a'] },
];
